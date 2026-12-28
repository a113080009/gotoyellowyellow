(() => {
  const $ = id => document.getElementById(id);
  const form = $("profile-form"), login = $("player-login"), status = $("profile-status");
  const kind = $("avatar-kind"), card = $("avatar-card"), file = $("avatar-file"), preview = $("avatar-preview");
  const nickname = $("player-nickname"), save = $("profile-save"), google = $("google-login");
  const fallback = "assets/avatar-default.svg";
  let uid = null, loaded = false, generation = 0, previewRequest = 0, cards = [], photo = null, savedPath = null;
  let saving = false, selecting = false;
  function showReturn(ready) {
    const link = $("comment-return"); if (!link) return;
    link.hidden = true;
    try {
      const target = JSON.parse(sessionStorage.getItem("yellow_comment_return"));
      if (ready && ["index.html", "yellow.html"].includes(target?.page)
          && /^(y[0-9]{3,}|cloud-[0-9a-f-]{36})$/.test(target.cardId)) {
        link.href = `${target.page}?card=${encodeURIComponent(target.cardId)}`; link.hidden = false;
      }
    } catch { /* 沒有返回紀錄時維持原本頁面 */ }
  }
  function say(message, error = false) { status.textContent = message; status.classList.toggle("is-error", error); }
  function controls(disabled) { form.querySelectorAll("input, select").forEach(el => { el.disabled = disabled; }); save.disabled = disabled; }
  function clearPhoto() { if (photo) URL.revokeObjectURL(photo.url); photo = null; }
  async function updatePreview() {
    const request = ++previewRequest;
    $("photo-fields").hidden = kind.value !== "upload";
    $("card-fields").hidden = kind.value !== "card";
    preview.src = fallback;
    if (kind.value === "card") preview.src = cards.find(item => item.id === card.value)?.src || fallback;
    if (kind.value === "upload") {
      if (photo) preview.src = photo.url;
      else if (savedPath) {
        try {
          const src = await YellowAccount.avatarUrl(savedPath);
          if (request === previewRequest) preview.src = src;
        } catch { if (request === previewRequest) say("已儲存的頭像暫時無法讀取，可重新整理再試。", true); }
      }
    }
  }
  async function refresh(session) {
    const nextUid = session?.user?.id || null;
    if (loaded && uid === nextUid) return;
    const current = ++generation;
    uid = nextUid; loaded = false; previewRequest++;
    clearPhoto(); savedPath = null; form.reset(); preview.src = fallback;
    showReturn(false);
    login.hidden = !!uid; form.hidden = !uid; controls(true);
    if (!uid) { loaded = true; google.disabled = false; say("登入後即可設定自己的暱稱和頭像。"); return; }
    say("正在讀取個人設定…");
    let catalogFailed = false;
    try {
      const [profile, catalog] = await Promise.all([
        YellowAccount.profile(),
        YellowCloud.catalog(window.YELLOW_BUILTIN_GALLERY).catch(() => { catalogFailed = true; return window.YELLOW_BUILTIN_GALLERY; }),
      ]);
      if (current !== generation) return;
      cards = catalog;
      const unlocked = new Set(YellowAccount.unlockedIds());
      const choices = cards.filter(item => unlocked.has(item.id) || item.id === profile?.avatar_card_id);
      card.replaceChildren(new Option("請選擇一張黃黃", ""));
      for (const item of choices) card.add(new Option(`${item.quote} · ${item.rarity}`, item.id));
      if (profile?.avatar_card_id && !choices.some(item => item.id === profile.avatar_card_id))
        card.add(new Option("目前儲存的黃黃（圖片暫時無法讀取）", profile.avatar_card_id));
      if (profile) {
        nickname.value = profile.nickname; kind.value = profile.avatar_kind;
        card.value = profile.avatar_card_id || ""; savedPath = profile.avatar_path;
      }
      $("profile-title").textContent = profile ? "我的暱稱與頭像" : "第一次登入，設定你的暱稱與頭像";
      loaded = true; controls(false); showReturn(!!profile);
      say(catalogFailed ? "雲端黃黃暫時讀取不到，仍可設定暱稱或上傳照片。" : profile ? "" : "填寫暱稱、選擇頭像，再按儲存即可。", catalogFailed);
      void updatePreview();
    } catch (error) { if (current === generation) say(error.message, true); }
  }
  google.addEventListener("click", async () => {
    google.disabled = true; say("正在前往 Google 登入…");
    try { await YellowAccount.login(); }
    catch (error) { say(error.message, true); google.disabled = false; }
  });
  $("player-logout").addEventListener("click", async () => {
    if (saving || selecting) return;
    try { await YellowAccount.logout(); await refresh(null); }
    catch (error) { say(error.message, true); }
  });
  kind.addEventListener("change", () => void updatePreview());
  card.addEventListener("change", () => void updatePreview());
  file.addEventListener("change", async () => {
    const selected = file.files[0]; if (!selected || selecting || saving) return;
    const current = generation;
    selecting = true; controls(true); say("正在處理頭像…");
    try {
      const blob = await YellowAccount.preparePhoto(selected);
      if (current !== generation) return;
      clearPhoto(); photo = { blob, url: URL.createObjectURL(blob), path: null };
      await updatePreview(); say("這是頭像預覽，按儲存設定後才會保存。");
    } catch (error) { if (current === generation) say(error.message, true); }
    finally { selecting = false; if (current === generation && loaded) controls(false); file.value = ""; }
  });
  form.addEventListener("submit", async event => {
    event.preventDefault(); if (saving || selecting || !loaded || !uid) return;
    if (!nickname.value.trim()) return say("請填寫暱稱。", true);
    if (kind.value === "card" && !card.value) return say("請先選擇一張已抽到的黃黃。", true);
    if (kind.value === "upload" && !photo && !savedPath) return say("請先選擇照片。", true);
    const current = generation;
    const values = { nickname: nickname.value, kind: kind.value, cardId: card.value, ownerId: uid };
    saving = true; controls(true); say("儲存中…");
    try {
      if (values.kind === "upload") {
        if (photo && !photo.path) photo.path = await YellowAccount.uploadAvatar(photo.blob, uid);
        values.path = photo?.path || savedPath;
      }
      if (current !== generation) return;
      await YellowAccount.save(values);
      if (current !== generation) return;
      savedPath = values.kind === "upload" ? values.path : null;
      nickname.value = values.nickname.trim(); $("profile-title").textContent = "我的暱稱與頭像";
      showReturn(true);
      say("已儲存！下次用同一個 Google 帳號登入會沿用這組設定。");
    } catch (error) { if (current === generation) say(error.message, true); }
    finally { saving = false; if (current === generation && loaded) controls(false); }
  });
  preview.addEventListener("error", () => { if (!preview.src.endsWith("avatar-default.svg")) preview.src = fallback; });
  window.addEventListener("pagehide", event => { if (!event.persisted) clearPhoto(); });
  (async () => {
    try {
      const client = await YellowAccount.client();
      // 回呼中不執行 Supabase 請求，避免 auth 初始化鎖互相等待。
      client.auth.onAuthStateChange((event, session) => {
        if (["SIGNED_IN", "SIGNED_OUT", "USER_UPDATED"].includes(event)) setTimeout(() => void refresh(session), 0);
      });
      const session = await YellowAccount.session();
      const params = new URLSearchParams(window.location.search);
      const fragment = new URLSearchParams(window.location.hash.slice(1));
      const denied = params.has("error") || fragment.has("error");
      if (params.has("code") || denied) history.replaceState(null, "", window.location.pathname);
      await refresh(session);
      if (denied) say("Google 登入未完成，請再試一次。", true);
    } catch (error) { say(error.message, true); google.disabled = false; }
  })();
})();
