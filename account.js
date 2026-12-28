// 玩家帳號獨立於後台登入；個人設定與評論共用官方 SDK。
window.YellowAccount = (() => {
  const config = window.YELLOW_CLOUD_CONFIG || {};
  let clientPromise;
  const sdkUrl = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js";
  function checked(result) {
    if (result.error) {
      const missing = ["42P01", "PGRST205"].includes(result.error.code);
      throw new Error(missing ? "個人設定尚未開放，請先完成帳號設定教學中的 SQL。" : "操作未完成，請稍後重試。");
    }
    return result.data;
  }
  async function client() {
    if (!config.url || !config.publishableKey) throw new Error("帳號功能準備中。");
    if (!clientPromise) clientPromise = (async () => {
      if (!window.supabase?.createClient) await new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = sdkUrl; script.async = true;
        const timer = setTimeout(() => reject(new Error("登入服務連線逾時，請重新整理。")), 15000);
        script.onload = () => { clearTimeout(timer); resolve(); };
        script.onerror = () => { clearTimeout(timer); reject(new Error("登入服務無法載入，請重新整理。")); };
        document.head.append(script);
      });
      return window.supabase.createClient(config.url, config.publishableKey, {
        auth: { storageKey: "yellow_player_auth", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" },
      });
    })().catch(error => { clientPromise = null; throw error; });
    return clientPromise;
  }
  async function user() {
    const api = await client();
    const data = checked(await api.auth.getUser());
    if (!data.user) throw new Error("請先使用 Google 登入。");
    return data.user;
  }
  return {
    client,
    async login() {
      const api = await client();
      checked(await api.auth.signInWithOAuth({ provider: "google", options: {
        redirectTo: new URL("profile.html", window.location.href).href.split("?")[0].split("#")[0],
      } }));
    },
    async logout() { checked(await (await client()).auth.signOut({ scope: "local" })); },
    async session() { return checked(await (await client()).auth.getSession()).session; },
    async profile() {
      const owner = await user(), api = await client();
      return checked(await api.from("player_profiles").select("nickname,avatar_kind,avatar_card_id,avatar_path").eq("user_id", owner.id).maybeSingle());
    },
    async avatarUrl(path) {
      const data = checked(await (await client()).storage.from("player-avatars").createSignedUrl(path, 3600));
      return data.signedUrl;
    },
    async uploadAvatar(blob, expectedUid) {
      if (blob.type !== "image/jpeg" || !blob.size || blob.size > 1024 * 1024) throw new Error("頭像處理失敗，請重新選圖。");
      const owner = await user();
      if (expectedUid && owner.id !== expectedUid) throw new Error("登入帳號已切換，請重新整理後再儲存。");
      const path = `${owner.id}/${crypto.randomUUID()}.jpg`;
      checked(await (await client()).storage.from("player-avatars").upload(path, blob, { contentType: "image/jpeg", upsert: false }));
      return path;
    },
    async save({ nickname, kind, cardId = null, path = null, ownerId }) {
      nickname = nickname.trim();
      if (!nickname || [...nickname].length > 30) throw new Error("請填寫 1～30 字的暱稱。");
      if (!["default", "upload", "card"].includes(kind) || (kind === "card" && !cardId) || (kind === "upload" && !path))
        throw new Error("請先選擇頭像。");
      const owner = await user();
      if (ownerId && owner.id !== ownerId) throw new Error("登入帳號已切換，請重新整理後再儲存。");
      checked(await (await client()).from("player_profiles").upsert({
        user_id: owner.id, nickname, avatar_kind: kind,
        avatar_card_id: kind === "card" ? cardId : null, avatar_path: kind === "upload" ? path : null,
      }, { onConflict: "user_id" }));
    },
    async preparePhoto(file) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 10 * 1024 * 1024)
        throw new Error("請選擇 10 MB 以內的 JPG、PNG 或 WebP 照片。");
      const image = await createImageBitmap(file);
      try {
        if (image.width * image.height > 40000000) throw new Error("圖片尺寸過大，請先縮小。");
        const edge = Math.min(image.width, image.height), size = Math.min(512, edge);
        const canvas = document.createElement("canvas"); canvas.width = canvas.height = size;
        const ctx = canvas.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, size, size);
        ctx.drawImage(image, (image.width - edge) / 2, (image.height - edge) / 2, edge, edge, 0, 0, size, size);
        const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", 0.85));
        if (!blob || blob.size > 1024 * 1024) throw new Error("頭像無法處理，請換一張圖片。");
        return blob;
      } finally { image.close(); }
    },
    unlockedIds() {
      try {
        const ids = JSON.parse(localStorage.getItem("yellow_unlocked_ids"));
        return Array.isArray(ids) ? ids.filter(id => typeof id === "string") : [];
      } catch { return []; }
    },
  };
})();
