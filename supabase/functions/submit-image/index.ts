// 可直接貼入 Supabase Dashboard 的 Edge Function editor；不需安裝套件。
// 不信任瀏覽器的檔名、MIME、稀有度或審核狀態。
const MAX_IMAGE = 3 * 1024 * 1024;
const MAX_BODY = MAX_IMAGE + 8192;
const TAGS = ["交通", "食物", "街景", "網路", "物品", "吉祥物"];

function validJpeg(bytes: Uint8Array) {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8 ||
      bytes[bytes.length - 2] !== 0xff || bytes[bytes.length - 1] !== 0xd9) return false;
  let pos = 2;
  while (pos + 3 < bytes.length) {
    if (bytes[pos++] !== 0xff) return false;
    while (bytes[pos] === 0xff) pos++;
    const marker = bytes[pos++];
    if (marker === 0xda || marker === 0xd9) return false;
    const length = (bytes[pos] << 8) | bytes[pos + 1];
    if (length < 2 || pos + length > bytes.length) return false;
    if ([0xc0, 0xc1, 0xc2].includes(marker)) {
      if (length < 8) return false;
      const height = (bytes[pos + 3] << 8) | bytes[pos + 4];
      const width = (bytes[pos + 5] << 8) | bytes[pos + 6];
      return width > 0 && height > 0 && width <= 1600 && height <= 1600;
    }
    pos += length;
  }
  return false;
}

async function boundedBody(request: Request) {
  if (!request.body || Number(request.headers.get("content-length")) > MAX_BODY) throw new Error("too_large");
  const reader = request.body.getReader();
  const chunks: BlobPart[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > MAX_BODY) { await reader.cancel(); throw new Error("too_large"); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  return new Blob(chunks);
}

Deno.serve(async request => {
  // 這是刻意開放的匿名投稿入口；管理員權限由資料庫另外檢查。
  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
  const reply = (data: unknown, status = 200) => Response.json(data, { status, headers: cors });
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (request.method !== "POST") return reply({ error: "請使用投稿表單。" }, 405);
  if (!(request.headers.get("content-type") || "").startsWith("multipart/form-data;"))
    return reply({ error: "請使用投稿表單選擇圖片。" }, 400);

  const base = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!base || !key) return reply({ error: "投稿功能設定中，請稍後再來。" }, 503);
  const service = async (path: string, options: RequestInit = {}) => {
    const headers = new Headers(options.headers);
    headers.set("apikey", key);
    headers.set("Authorization", `Bearer ${key}`);
    return fetch(`${base}${path}`, { ...options, headers, signal: AbortSignal.timeout(15000) });
  };
  try {
    // IP header 依平台代理提供，非強身分驗證；全站上限仍獨立生效。
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
    const hmac = await crypto.subtle.importKey("raw", new TextEncoder().encode(key),
      { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const digest = await crypto.subtle.sign("HMAC", hmac, new TextEncoder().encode(`yellow-upload:${ip}`));
    const fingerprint = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
    const reserved = await service("/rest/v1/rpc/reserve_yellow_submission", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ client_fingerprint: fingerprint }),
    });
    if (!reserved.ok) {
      const error = await reserved.json().catch(() => ({}));
      return error.message === "rate_limited"
        ? reply({ error: "投稿次數已達上限，請晚一點再來。" }, 429)
        : reply({ error: "投稿暫時無法使用，請稍後再試。" }, 503);
    }
    const id = await reserved.json();
    const body = await boundedBody(request);
    let form: FormData;
    // 使用原始 header，避免 Blob.type 將 WebKit 的大小寫敏感 boundary 轉成小寫。
    try { form = await new Response(body, { headers: { "Content-Type": request.headers.get("content-type")! } }).formData(); }
    catch { return reply({ error: "投稿格式不正確，請重新選圖。" }, 400); }
    const nickname = form.get("nickname");
    const quote = form.get("quote");
    const tag = form.get("tag");
    const image = form.get("image");
    if (typeof nickname !== "string" || !nickname.trim() || nickname.trim().length > 30 ||
        typeof quote !== "string" || !quote.trim() || quote.trim().length > 80 || typeof tag !== "string" || !TAGS.includes(tag))
      return reply({ error: "請確認暱稱、分類和簡介都有正確填寫。" }, 400);
    if (!(image instanceof File) || image.type !== "image/jpeg" || !image.size || image.size > MAX_IMAGE)
      return reply({ error: "圖片處理失敗，請重新選圖後再試。" }, 400);
    const bytes = new Uint8Array(await image.arrayBuffer());
    if (!validJpeg(bytes)) return reply({ error: "圖片格式不正確，請換一張圖片。" }, 400);
    const imagePath = `${id}.jpg`;
    const upload = await service(`/storage/v1/object/yellow-images/${imagePath}`, {
      method: "POST", headers: { "Content-Type": "image/jpeg", "x-upsert": "false" }, body: bytes,
    });
    if (!upload.ok) return reply({ error: "圖片上傳失敗，請稍後重試。" }, 503);
    const saved = await service("/rest/v1/gallery_submissions", {
      method: "POST", headers: { "Content-Type": "application/json", "Prefer": "return=minimal" },
      body: JSON.stringify({ id, nickname: nickname.trim(), tag, quote: quote.trim(), image_path: imagePath }),
    });
    if (!saved.ok) {
      // 只清除此請求剛建立、且尚未登記成功的單一圖片。
      await service("/storage/v1/object/yellow-images", {
        method: "DELETE", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prefixes: [imagePath] }),
      }).catch(() => {});
      return reply({ error: "投稿儲存失敗，請稍後再試。" }, 503);
    }
    return reply({ ok: true }, 201);
  } catch (error) {
    const tooLarge = error instanceof Error && error.message === "too_large";
    return reply({ error: tooLarge ? "圖片太大，請選較小的圖片。" : "連線未完成，請稍後再試。" }, tooLarge ? 413 : 503);
  }
});
