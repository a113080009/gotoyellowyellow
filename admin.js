(() => {
  const login = document.getElementById("admin-login");
  const panel = document.getElementById("review-panel");
  const list = document.getElementById("review-list");
  const logout = document.getElementById("logout-btn");
  const refresh = document.getElementById("refresh-btn");
  const status = document.getElementById("admin-status");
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
    list.replaceChildren();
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
    refresh.disabled = true;
    say("正在讀取投稿…");
    try {
      const rows = await YellowCloud.pending();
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
        card.append(image, info, field("分類", tag), field("簡介", quote), field("等級", rarity), approve, reject);
        if (!row.src) {
          const warning = document.createElement("p");
          warning.textContent = "圖片讀取失敗，請重新整理後再審核。";
          card.append(warning);
        }
        let reviewing = false;
        async function review(accept) {
          if (reviewing) return;
          if (accept && !quote.value.trim()) return say("簡介不能是空白。", true);
          if (!accept && !window.confirm("確定拒絕這張投稿嗎？")) return;
          reviewing = true;
          approve.disabled = reject.disabled = true;
          try {
            await YellowCloud.review(row.id, accept, tag.value, quote.value.trim(), rarity.value);
            card.remove();
            say(accept ? "已發布！重新開啟首頁就能抽到這張黃黃。" : "已拒絕，這張圖片不會公開。");
            if (!list.children.length) list.textContent = "目前沒有待審核的投稿。";
          } catch (error) {
            say(`${error.message} 若已由其他管理員審核，請按重新整理。`, true);
            approve.disabled = !row.src;
            reject.disabled = false;
          } finally { reviewing = false; }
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
  async function openPanel() {
    await YellowCloud.checkAdmin();
    login.hidden = true;
    panel.hidden = false;
    logout.hidden = false;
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
  if (!YellowCloud.configured) {
    login.querySelector("button").disabled = true;
    say("管理功能準備中，請聯絡協助設定網站的人。");
  } else if (YellowCloud.hasSession()) openPanel().catch(error => { showLogin(); say(error.message, true); });
})();
