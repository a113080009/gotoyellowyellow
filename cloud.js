// 原生 fetch 即可使用，不需要 npm、SDK 或額外的 build 步驟。
window.YellowCloud = (() => {
  const config = window.YELLOW_CLOUD_CONFIG || {};
  const base = (config.url || "").replace(/\/$/, "");
  const configured = /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(base) && !!config.publishableKey;
  const sessionKey = `yellow_admin_session:${base}`;
  let session = null;
  try { session = JSON.parse(sessionStorage.getItem(sessionKey)); } catch { /* 未登入 */ }
  let refreshing;

  function saveSession(value) {
    session = value;
    if (value) sessionStorage.setItem(sessionKey, JSON.stringify(value));
    else sessionStorage.removeItem(sessionKey);
  }

  async function request(path, options = {}, admin = false) {
    if (!configured) throw new Error("投稿功能尚未開放，請稍後再來。");
    if (admin) await ensureSession();
    const headers = new Headers(options.headers);
    headers.set("apikey", config.publishableKey);
    if (admin) headers.set("Authorization", `Bearer ${session.access_token}`);
    if (options.body && !(options.body instanceof FormData) && !(options.body instanceof Blob)) headers.set("Content-Type", "application/json");
    const response = await fetch(`${base}${path}`, { ...options, headers, signal: AbortSignal.timeout(20000) });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      if (admin && response.status === 401) saveSession(null);
      const message = path.startsWith("/functions/") && data?.error
        ? data.error
        : response.status === 401 ? "登入已失效或帳號密碼不正確，請重新登入。"
        : response.status === 403 ? "這個帳號沒有管理員權限。"
        : data?.code === "PGRST202" || data?.code === "PGRST205" ? "新功能尚未設定，請先依升級說明執行升級 SQL。"
        : "操作未完成，請稍後重試；若持續發生，請通知網站管理員。";
      throw new Error(message);
    }
    return data;
  }

  async function ensureSession() {
    if (!session?.access_token) throw new Error("請先登入管理員帳號。");
    if (session.expires_at > Date.now() / 1000 + 60) return;
    if (!refreshing) refreshing = (async () => {
      try {
        const data = await request("/auth/v1/token?grant_type=refresh_token", {
          method: "POST", body: JSON.stringify({ refresh_token: session.refresh_token }),
        });
        saveSession({ ...data, expires_at: Date.now() / 1000 + data.expires_in });
      } catch {
        saveSession(null);
        throw new Error("登入已失效，請重新登入。");
      } finally { refreshing = null; }
    })();
    await refreshing;
  }

  async function signImages(paths, admin = false) {
    if (!paths.length) return new Map();
    const signed = await request("/storage/v1/object/sign/yellow-images", {
      method: "POST", body: JSON.stringify({ paths, expiresIn: admin ? 600 : 3600 }),
    }, admin);
    const result = new Map();
    for (const item of signed) {
      const url = item.signedURL || item.signedUrl;
      if (url && !item.error) result.set(item.path, `${base}/storage/v1${url}`);
    }
    return result;
  }

  return {
    configured,
    hasSession: () => !!session?.access_token,
    async login(email, password) {
      const data = await request("/auth/v1/token?grant_type=password", {
        method: "POST", body: JSON.stringify({ email, password }),
      });
      saveSession({ ...data, expires_at: Date.now() / 1000 + data.expires_in });
      try { await this.checkAdmin(); } catch (error) { saveSession(null); throw error; }
    },
    async logout() {
      try { if (session) await request("/auth/v1/logout", { method: "POST" }, true); }
      finally { saveSession(null); }
    },
    async checkAdmin() {
      const rows = await request("/rest/v1/gallery_admins?select=user_id&limit=1", {}, true);
      if (!rows.length) throw new Error("這個帳號沒有管理員權限。");
    },
    async gallery() {
      const rows = await request("/rest/v1/gallery_cards?select=id,tag,rarity,quote,image_path,color,s,l,yellow_ratio&order=published_at.asc");
      const images = await signImages(rows.map(row => row.image_path));
      return rows.filter(row => images.has(row.image_path)).map(row => ({
        id: `cloud-${row.id}`, tag: row.tag, rarity: row.rarity, quote: row.quote, src: images.get(row.image_path),
        imagePath: row.image_path, color: row.color, s: row.s || 0, l: row.l || 0, yellowRatio: row.yellow_ratio || 0,
      }));
    },
    async catalog(builtins) {
      if (!configured) return builtins.map(card => ({ ...card }));
      const [cards, overrides] = await Promise.all([
        this.gallery(), request("/rest/v1/gallery_rarity_overrides?select=card_id,rarity,tag"),
      ]);
      const settings = new Map(overrides.map(row => [row.card_id, row]));
      return [...builtins.map(card => ({ ...card,
        rarity: settings.get(card.id)?.rarity || card.rarity,
        tag: settings.get(card.id)?.tag || card.tag,
      })), ...cards];
    },
    setCardDetails: (id, rarity, tag) => request("/rest/v1/rpc/set_yellow_card_details", {
      method: "POST", body: JSON.stringify({ card_id: id, new_rarity: rarity, new_tag: tag }),
    }, true),
    setColorAnalysis: (id, analysis) => {
      const match = /^cloud-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.exec(id);
      if (!match) throw new Error("無效的雲端卡片 ID。");
      return request("/rest/v1/rpc/set_yellow_color_analysis", {
        method: "POST",
        body: JSON.stringify({
          card_id: match[1],
          new_color: analysis.color,
          new_s: analysis.s,
          new_l: analysis.l,
          new_yellow_ratio: analysis.yellowRatio,
        }),
      }, true);
    },
    setRarity: (id, rarity) => request("/rest/v1/rpc/set_yellow_rarity", {
      method: "POST", body: JSON.stringify({ card_id: id, new_rarity: rarity }),
    }, true),
    async uploadCrop(id, blob, path = `reviewed/${id}/${crypto.randomUUID()}.jpg`) {
      if (blob.type !== "image/jpeg" || blob.size > 3 * 1024 * 1024 || !blob.size) throw new Error("裁切圖片無法處理，請重新裁切。");
      await request(`/storage/v1/object/yellow-images/${path}`, {
        method: "POST", headers: { "Content-Type": "image/jpeg", "x-upsert": "false" }, body: blob,
      }, true);
      return path;
    },
    reviewWithImage: (id, approve, tag, quote, rarity, imagePath = null) => request("/rest/v1/rpc/review_yellow_submission_with_image", {
      method: "POST", body: JSON.stringify({ submission_id: id, approve, new_tag: tag, new_quote: quote, new_rarity: rarity, reviewed_image_path: imagePath }),
    }, true),
    submit: body => request("/functions/v1/submit-image", { method: "POST", body }),
    async pending() {
      const rows = await request("/rest/v1/gallery_submissions?select=id,nickname,tag,quote,image_path,created_at&status=eq.pending&order=created_at.asc&limit=50", {}, true);
      const images = await signImages(rows.map(row => row.image_path), true);
      return rows.map(row => ({ ...row, src: images.get(row.image_path) }));
    },
    review: (id, approve, tag, quote, rarity) => request("/rest/v1/rpc/review_yellow_submission", {
      method: "POST", body: JSON.stringify({ submission_id: id, approve, new_tag: tag, new_quote: quote, new_rarity: rarity }),
    }, true),
  };
})();
