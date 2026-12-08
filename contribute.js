(() => {
  const form = document.getElementById("contribute-form");
  const input = document.getElementById("image-input");
  const preview = document.getElementById("image-preview");
  const status = document.getElementById("submit-status");
  const button = form.querySelector("button[type=submit]");
  let previewUrl;
  function say(message, error = false) {
    status.textContent = message;
    status.classList.toggle("is-error", error);
  }
  if (!YellowCloud.configured) {
    button.disabled = true;
    say("圖片投稿準備中，稍後開放。");
  }
  input.addEventListener("change", () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const file = input.files[0];
    preview.hidden = true;
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 10 * 1024 * 1024) {
      input.value = "";
      say("請選擇 10 MB 以內的 JPG、PNG 或 WebP 圖片。", true);
      return;
    }
    previewUrl = URL.createObjectURL(file);
    preview.src = previewUrl;
    preview.hidden = false;
    say("");
  });

  async function prepareImage(file) {
    const image = await createImageBitmap(file);
    try {
      if (image.width * image.height > 40000000) throw new Error("圖片尺寸過大，請先縮小再投稿。");
      const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", 0.85));
      if (!blob || blob.size > 3 * 1024 * 1024) throw new Error("圖片無法處理，請換一張較小的圖片。");
      return blob;
    } finally { image.close(); }
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (button.disabled) return;
    const file = input.files[0];
    if (!file) return say("請先選一張圖片。", true);
    const nickname = document.getElementById("sender-name").value.trim();
    const quote = document.getElementById("quote-input").value.trim();
    if (!nickname || !quote) return say("請填寫暱稱和簡介。", true);
    const body = new FormData();
    body.set("nickname", nickname);
    body.set("tag", document.getElementById("tag-select").value);
    body.set("quote", quote);
    button.disabled = true;
    button.textContent = "投稿中…";
    say("正在處理圖片，請稍候…");
    try {
      body.set("image", await prepareImage(file), "yellow.jpg");
      await YellowCloud.submit(body);
      form.reset();
      preview.hidden = true;
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      say("投稿成功！審核通過後就會加入抽卡圖庫，謝謝你來黃黃！");
    } catch (error) {
      say(error.name === "TypeError" || error.name === "TimeoutError"
        ? "連線中斷，暫時無法確認投稿結果，請稍後再試。"
        : error.message, true);
    } finally {
      button.disabled = false;
      button.textContent = "送出黃黃";
    }
  });
})();
