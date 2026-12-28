(() => {
  const login = document.getElementById("admin-login");
  const panel = document.getElementById("review-panel");
  const list = document.getElementById("review-list");
  const logout = document.getElementById("logout-btn");
  const refresh = document.getElementById("refresh-btn");
  const status = document.getElementById("admin-status");
  const tabs = document.getElementById("admin-tabs");
  const pendingTab = document.getElementById("tab-pending");
  const catalogTab = document.getElementById("tab-catalog");
  const catalogPanel = document.getElementById("catalog-panel");
  const catalogList = document.getElementById("catalog-list");
  const catalogRefresh = document.getElementById("catalog-refresh");
  const drafts = new Map();
  let pendingLoad = 0, catalogLoad = 0;
  const tags = ["交通", "食物", "街景", "網路", "物品", "吉祥物"];
  const say = (message, error = false) => {
    status.textContent = message;
    status.classList.toggle("is-error", error);
    if (!YellowCloud.hasSession()) showLogin();
  };
  function showLogin() {
    login.hidden = false;
    panel.hidden = true;
    logout.hidden = true;
    tabs.hidden = catalogPanel.hidden = true;
    pendingLoad++; catalogLoad++;
    clearDrafts(); catalogList.replaceChildren();
    list.replaceChildren();
  }
  function clearDrafts() {
    for (const draft of drafts.values()) URL.revokeObjectURL(draft.preview);
    drafts.clear();
  }
  function field(labelText, element) {
    const label = document.createElement("label");
    label.className = "form-group";
    label.append(document.createTextNode(labelText), element);
    return label;
  }
  function select(values, value) {
    const element = document.createElement("select");
    for (const text of values) element.add(new Option(text, text));
    element.value = value;
    return element;
  }
  async function load() {
    const loadId = ++pendingLoad;
    refresh.disabled = true;
    say("正在讀取投稿…");
    try {
      const rows = await YellowCloud.pending();
      if (loadId !== pendingLoad || !YellowCloud.hasSession()) return;
      clearDrafts();
      list.replaceChildren();
      for (const row of rows) {
        const card = document.createElement("form");
        card.className = "review-card";
        const image = document.createElement("img");
        image.alt = "待審核圖片";
        if (row.src) image.src = row.src;
        const info = document.createElement("p");
        info.textContent = `${row.nickname} · ${new Date(row.created_at).toLocaleString("zh-TW")}`;
        const tag = select(tags, row.tag);
        const rarity = select(["R", "SR", "SSR", "UR"], "R");
        const quote = document.createElement("input");
        quote.type = "text";
        quote.maxLength = 80;
        quote.required = true;
        quote.value = row.quote;
        const approve = document.createElement("button");
        approve.className = "submit-btn";
        approve.type = "submit";
        approve.textContent = "通過並發布";
        approve.disabled = !row.src;
        const reject = document.createElement("button");
        reject.className = "action-btn reject-btn";
        reject.type = "button";
        reject.textContent = "拒絕";
        const crop = document.createElement("button");
        crop.type = "button"; crop.className = "action-btn"; crop.textContent = "裁切圖片"; crop.disabled = !row.src;
        const restore = document.createElement("button");
        restore.type = "button"; restore.className = "action-btn"; restore.textContent = "恢復原圖"; restore.hidden = true;
        const cropNote = document.createElement("p");
        cropNote.className = "form-note";
        card.append(image, info, crop, restore, cropNote, field("分類", tag), field("簡介", quote), field("等級", rarity), approve, reject);
        if (!row.src) {
          const warning = document.createElement("p");
          warning.textContent = "圖片讀取失敗，請重新整理後再審核。";
          card.append(warning);
        }
        let reviewing = false, editing = false;
        function busy(value) {
          card.querySelectorAll("button, input, select").forEach(control => { control.disabled = value; });
          if (!value) approve.disabled = crop.disabled = !row.src;
        }
        crop.addEventListener("click", async () => {
          if (reviewing || editing) return;
          editing = true; busy(true);
          cropNote.textContent = "正在開啟圖片…";
          try {
            const result = await YellowCrop.open(row.src, drafts.get(row.id)?.rect);
            if (result && card.isConnected && YellowCloud.hasSession()) {
              const old = drafts.get(row.id);
              if (old) URL.revokeObjectURL(old.preview);
              const draft = { ...result, preview: URL.createObjectURL(result.blob), path: null };
              drafts.set(row.id, draft); image.src = draft.preview; restore.hidden = false;
            }
            cropNote.textContent = drafts.has(row.id) ? "已套用裁切預覽，按「通過並發布」後才會保存。" : "";
          } catch (error) { cropNote.textContent = `圖片無法開啟：${error.message}`; }
          finally { editing = false; busy(false); }
        });
        restore.addEventListener("click", () => {
          const old = drafts.get(row.id);
          if (old) URL.revokeObjectURL(old.preview);
          drafts.delete(row.id); image.src = row.src; restore.hidden = true; cropNote.textContent = "";
        });
        async function review(accept) {
          if (reviewing || editing) return;
          if (accept && !quote.value.trim()) return say("簡介不能是空白。", true);
          if (!accept && !window.confirm("確定拒絕這張投稿嗎？")) return;
          reviewing = true;
          busy(true);
          try {
            const draft = accept ? drafts.get(row.id) : null;
            let analysis;
            if (accept) {
              say("正在分析圖片色彩…");
              analysis = draft
                ? await window.YellowColorAnalysis.analyzeFile(draft.blob)
                : await window.YellowColorAnalysis.analyzeUrl(row.src);
            }
            if (draft && !draft.path) draft.path = await YellowCloud.uploadCrop(row.id, draft.blob);
            await YellowCloud.reviewWithImage(row.id, accept, tag.value, quote.value.trim(), rarity.value, draft?.path || null);
            // 發布已完成後，回填失敗不能讓管理員誤以為投稿尚未發布。
            let colorError;
            if (accept) {
              try { await YellowCloud.setColorAnalysis(`cloud-${row.id}`, analysis); }
              catch (error) { colorError = error; }
            }
            const old = drafts.get(row.id);
            if (old) URL.revokeObjectURL(old.preview);
            drafts.delete(row.id);
            card.remove();
            say(colorError
              ? `已發布，但色彩資料回填失敗：${colorError.message} 請到「色彩資料回填」重新分析。`
              : accept ? "已發布並完成色彩分析！重新開啟首頁就能抽到這張黃黃。" : "已拒絕，這張圖片不會公開。", !!colorError);
            if (!list.children.length) list.textContent = "目前沒有待審核的投稿。";
          } catch (error) {
            say(`${error.message} 若已由其他管理員審核，請按重新整理。`, true);
          } finally { reviewing = false; busy(false); }
        }
        card.addEventListener("submit", event => { event.preventDefault(); void review(true); });
        reject.addEventListener("click", () => void review(false));
        list.append(card);
      }
      if (!rows.length) list.textContent = "目前沒有待審核的投稿。";
      say("");
    } catch (error) { say(error.message, true); }
    finally { refresh.disabled = false; }
  }
  async function loadCatalog() {
    const loadId = ++catalogLoad;
    catalogRefresh.disabled = true; say("正在讀取圖庫…");
    try {
      const rows = await YellowCloud.catalog(window.YELLOW_BUILTIN_GALLERY);
      if (loadId !== catalogLoad || !YellowCloud.hasSession()) return;
      catalogList.replaceChildren();
      for (const row of rows) {
        const card = document.createElement("form"); card.className = "review-card";
        const image = document.createElement("img"); image.src = row.src; image.alt = row.quote; image.loading = "lazy";
        const info = document.createElement("p"); info.textContent = `${row.quote} · #${row.tag}`;
        // GitHub 內建卡片另有既有的「黃黃」分類；新投稿沿用原本六種分類。
        const tag = select(row.id.startsWith("cloud-") ? tags : [...tags, "黃黃"], row.tag);
        const rarity = select(["R", "SR", "SSR", "UR"], row.rarity);
        const save = document.createElement("button"); save.type = "submit"; save.className = "submit-btn"; save.textContent = "儲存";
        const result = document.createElement("p"); result.className = "card-status"; result.setAttribute("role", "status");
        let saving = false;
        card.addEventListener("submit", async event => {
          event.preventDefault(); if (saving) return;
          saving = true; save.disabled = rarity.disabled = tag.disabled = true; result.textContent = "儲存中…";
          try {
            await YellowCloud.setCardDetails(row.id, rarity.value, tag.value);
            info.textContent = `${row.quote} · #${tag.value}`;
            result.textContent = "已儲存，玩家重新整理網站後就會更新。";
          } catch (error) { result.textContent = error.message; if (!YellowCloud.hasSession()) showLogin(); }
          finally { saving = false; save.disabled = rarity.disabled = tag.disabled = false; }
        });
        card.append(image, info, field("分類", tag), field("等級", rarity), save, result); catalogList.append(card);
      }
      say(`共 ${rows.length} 張黃黃。`);
    } catch (error) { say(error.message, true); }
    finally { catalogRefresh.disabled = false; }
  }
  function switchTab(catalog) {
    panel.hidden = catalog; catalogPanel.hidden = !catalog;
    pendingTab.setAttribute("aria-pressed", String(!catalog)); catalogTab.setAttribute("aria-pressed", String(catalog));
    say("");
    if (catalog) void loadCatalog();
  }
  async function openPanel() {
    await YellowCloud.checkAdmin();
    login.hidden = true;
    panel.hidden = false;
    logout.hidden = false;
    tabs.hidden = false; switchTab(false);
    await load();
  }
  login.addEventListener("submit", async event => {
    event.preventDefault();
    const button = login.querySelector("button");
    button.disabled = true;
    try {
      await YellowCloud.login(document.getElementById("admin-email").value.trim(), document.getElementById("admin-password").value);
      login.reset();
      await openPanel();
    } catch (error) { say(error.message, true); }
    finally { button.disabled = false; }
  });
  logout.addEventListener("click", async () => {
    try { await YellowCloud.logout(); } catch { /* 本機登入資訊已清除 */ }
    showLogin();
    say("已登出。");
  });
  refresh.addEventListener("click", () => void load());
  pendingTab.addEventListener("click", () => switchTab(false));
  catalogTab.addEventListener("click", () => switchTab(true));
  catalogRefresh.addEventListener("click", () => void loadCatalog());
  if (!YellowCloud.configured) {
    login.querySelector("button").disabled = true;
    say("管理功能準備中，請聯絡協助設定網站的人。");
  } else if (YellowCloud.hasSession()) openPanel().catch(error => { showLogin(); say(error.message, true); });
})();
