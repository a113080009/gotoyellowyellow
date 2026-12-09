// 裁切只使用瀏覽器 Canvas；幾何運算獨立，方便測試不同圖片比例。
window.YellowCrop = (() => {
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  function fit(width, height, ratio = 0) {
    const w = ratio ? Math.min(width, height * ratio) : width;
    const h = ratio ? w / ratio : height;
    return { x: (width - w) / 2, y: (height - h) / 2, width: w, height: h };
  }
  function fromPoints(anchor, pointer, ratio, width, height) {
    const x = clamp(pointer.x, 0, width), y = clamp(pointer.y, 0, height);
    const dx = x - anchor.x, dy = y - anchor.y;
    let w = Math.abs(dx), h = Math.abs(dy);
    if (ratio) { w = Math.min(w, h * ratio); h = w / ratio; }
    return { x: dx < 0 ? anchor.x - w : anchor.x, y: dy < 0 ? anchor.y - h : anchor.y, width: w, height: h };
  }
  function move(rect, dx, dy, width, height) {
    return { ...rect, x: clamp(rect.x + dx, 0, width - rect.width), y: clamp(rect.y + dy, 0, height - rect.height) };
  }
  const corners = rect => [
    { x: rect.x, y: rect.y }, { x: rect.x + rect.width, y: rect.y },
    { x: rect.x + rect.width, y: rect.y + rect.height }, { x: rect.x, y: rect.y + rect.height },
  ];
  let active = false;

  async function open(src, previousRect = null) {
    if (active) throw new Error("請先完成目前的裁切。");
    active = true;
    let bitmap;
    try {
      const response = await fetch(src, { signal: AbortSignal.timeout(20000), credentials: "omit" });
      if (!response.ok) throw new Error("圖片連結已過期，請重新整理後再裁切。");
      bitmap = await createImageBitmap(await response.blob());
    } catch (error) { active = false; throw error; }

    return new Promise(resolve => {
      const root = document.createElement("div");
      root.className = "crop-backdrop";
      root.innerHTML = `
        <section class="crop-dialog" role="dialog" aria-modal="true" aria-labelledby="crop-title">
          <h2 id="crop-title">裁切圖片</h2>
          <p class="form-note">拖曳拉框、拖動框內移動，或拉動四角調整。套用後仍需按「通過並發布」。</p>
          <label class="form-group">圖片比例
            <select class="crop-ratio">
              <option value="0">自由</option><option value="original">原圖比例</option>
              <option value="1">1:1 正方形</option><option value="1.3333333333333333">4:3 橫式</option>
              <option value="0.75">3:4 直式</option><option value="1.7777777777777777">16:9 橫式</option>
              <option value="0.5625">9:16 直式</option>
            </select>
          </label>
          <div class="crop-stage"><canvas tabindex="0" aria-label="圖片裁切範圍，可拖曳調整；方向鍵移動範圍"></canvas></div>
          <p class="crop-status status-message" role="status"></p>
          <div class="crop-actions">
            <button type="button" class="action-btn crop-reset">重設</button>
            <button type="button" class="action-btn crop-cancel">取消</button>
            <button type="button" class="action-btn crop-apply">套用裁切</button>
          </div>
        </section>`;
      const canvas = root.querySelector("canvas"), ctx = canvas.getContext("2d");
      const select = root.querySelector("select"), status = root.querySelector(".crop-status");
      const apply = root.querySelector(".crop-apply");
      const width = bitmap.width, height = bitmap.height;
      canvas.width = width; canvas.height = height;
      let rect = previousRect ? { ...previousRect } : fit(width, height);
      let ratio = 0, drag = null, exporting = false, closed = false;
      const events = new AbortController();
      const on = (target, name, callback) => target.addEventListener(name, callback, { signal: events.signal });
      const oldFocus = document.activeElement, oldOverflow = document.body.style.overflow;
      document.body.append(root);
      document.body.style.overflow = "hidden";
      select.focus();
      function finish(result) {
        if (closed) return;
        closed = true;
        events.abort(); root.remove(); bitmap.close(); active = false;
        document.body.style.overflow = oldOverflow;
        if (oldFocus?.isConnected) oldFocus.focus();
        resolve(result);
      }
      const unit = () => width / Math.max(1, canvas.getBoundingClientRect().width);
      function render() {
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(bitmap, 0, 0);
        ctx.fillStyle = "rgba(0,0,0,0.55)";
        ctx.fillRect(0, 0, width, rect.y);
        ctx.fillRect(0, rect.y + rect.height, width, height - rect.y - rect.height);
        ctx.fillRect(0, rect.y, rect.x, rect.height);
        ctx.fillRect(rect.x + rect.width, rect.y, width - rect.x - rect.width, rect.height);
        ctx.strokeStyle = "#ffe254"; ctx.lineWidth = 2 * unit();
        ctx.strokeRect(rect.x, rect.y, rect.width, rect.height);
        ctx.fillStyle = "#ffe254";
        for (const point of corners(rect)) ctx.fillRect(point.x - 5 * unit(), point.y - 5 * unit(), 10 * unit(), 10 * unit());
        status.textContent = `選取範圍 ${Math.round(rect.width)} × ${Math.round(rect.height)} px`;
        apply.disabled = rect.width < 1 || rect.height < 1 || exporting;
      }
      function point(event) {
        const box = canvas.getBoundingClientRect();
        return { x: clamp((event.clientX - box.left) * width / box.width, 0, width),
          y: clamp((event.clientY - box.top) * height / box.height, 0, height) };
      }
      on(canvas, "pointerdown", event => {
        if (exporting || drag || (event.pointerType === "mouse" && event.button !== 0)) return;
        event.preventDefault(); canvas.focus();
        const p = point(event), points = corners(rect);
        const corner = points.findIndex(c => Math.hypot(c.x - p.x, c.y - p.y) <= 16 * unit());
        const inside = p.x >= rect.x && p.x <= rect.x + rect.width && p.y >= rect.y && p.y <= rect.y + rect.height;
        const full = rect.x === 0 && rect.y === 0 && rect.width === width && rect.height === height;
        drag = { id: event.pointerId, mode: corner >= 0 ? "resize" : inside && !full ? "move" : "draw",
          start: p, before: { ...rect }, anchor: corner >= 0 ? points[(corner + 2) % 4] : p };
        canvas.setPointerCapture(event.pointerId);
      });
      on(canvas, "pointermove", event => {
        if (!drag || event.pointerId !== drag.id) return;
        const p = point(event);
        rect = drag.mode === "move"
          ? move(drag.before, p.x - drag.start.x, p.y - drag.start.y, width, height)
          : fromPoints(drag.anchor, p, ratio, width, height);
        render();
      });
      function endDrag(event) {
        if (!drag || event.pointerId !== drag.id) return;
        if (event.type === "pointercancel" || rect.width < 1 || rect.height < 1) rect = drag.before;
        if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
        drag = null; render();
      }
      on(canvas, "pointerup", endDrag); on(canvas, "pointercancel", endDrag);
      on(select, "change", () => {
        ratio = select.value === "original" ? width / height : Number(select.value);
        rect = fit(width, height, ratio); render();
      });
      on(root.querySelector(".crop-reset"), "click", () => { ratio = 0; select.value = "0"; rect = fit(width, height); render(); });
      on(root.querySelector(".crop-cancel"), "click", () => finish(null));
      on(root, "keydown", event => {
        if (event.key === "Escape") { event.preventDefault(); finish(null); }
        if (event.target === canvas && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
          event.preventDefault();
          const step = event.shiftKey ? 10 : 1;
          rect = move(rect, event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0,
            event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0, width, height); render();
        }
        if (event.key === "Tab") {
          const targets = [...root.querySelectorAll("button:not(:disabled), select, canvas")];
          const first = targets[0], last = targets[targets.length - 1];
          if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
          else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        }
      });
      on(apply, "click", async () => {
        if (exporting || rect.width < 1 || rect.height < 1) return;
        exporting = true; render();
        try {
          const selection = { ...rect };
          const result = document.createElement("canvas");
          const scale = Math.min(1, 1600 / Math.max(selection.width, selection.height));
          result.width = Math.max(1, Math.round(selection.width * scale));
          result.height = Math.max(1, Math.round(selection.height * scale));
          result.getContext("2d").drawImage(bitmap, selection.x, selection.y, selection.width, selection.height, 0, 0, result.width, result.height);
          const blob = await new Promise(done => result.toBlob(done, "image/jpeg", 0.85));
          if (closed) return;
          if (!blob || blob.size > 3 * 1024 * 1024) throw new Error("裁切圖片過大，請縮小選取範圍。");
          finish({ blob, rect: selection });
        } catch (error) { if (!closed) { exporting = false; render(); status.textContent = error.message; } }
      });
      render();
    });
  }
  return { open, geometry: { fit, fromPoints, move } };
})();
