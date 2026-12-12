// 只有在線總數；不登入、不寫資料表，也不保存進出歷史。
(() => {
  const badge = document.getElementById("online-count");
  if (!badge) return;
  const config = window.YELLOW_CLOUD_CONFIG || {};
  const sdkUrl = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js";
  const idKey = "yellow_browser_id";
  let sdkPromise, client, channel, timer, generation = 0;
  let browserId;
  try {
    browserId = localStorage.getItem(idKey);
    if (!browserId) { browserId = crypto.randomUUID(); localStorage.setItem(idKey, browserId); }
  } catch { browserId = crypto.randomUUID(); } // 禁用儲存時，退回每頁一個匿名 ID。

  const unavailable = () => { badge.textContent = "在線人數暫不可用"; };
  function loadSdk() {
    if (window.supabase?.createClient) return Promise.resolve(window.supabase);
    if (!sdkPromise) sdkPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = sdkUrl; script.async = true;
      const timeout = setTimeout(() => reject(new Error("SDK timeout")), 10000);
      script.onload = () => {
        clearTimeout(timeout);
        if (window.supabase?.createClient) resolve(window.supabase);
        else reject(new Error("SDK unavailable"));
      };
      script.onerror = () => { clearTimeout(timeout); reject(new Error("SDK unavailable")); };
      document.head.append(script);
    });
    return sdkPromise.catch(error => { sdkPromise = null; throw error; });
  }

  function stop() {
    generation++;
    clearTimeout(timer);
    if (client) {
      if (channel) Promise.resolve(client.removeChannel(channel)).catch(() => {});
      client.realtime.disconnect();
    }
    client = channel = null;
  }

  async function start() {
    stop();
    const current = generation;
    if (!config.url || !config.publishableKey || navigator.onLine === false) return unavailable();
    badge.textContent = "在線：連線中…";
    timer = setTimeout(() => { if (current === generation) unavailable(); }, 12000);
    try {
      const sdk = await loadSdk();
      if (current !== generation) return;
      client = sdk.createClient(config.url, config.publishableKey, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      });
      // 每個連線使用獨立 Presence key，依共用 browser_id 合併多分頁。
      const room = client.channel("yellow-online", { config: { private: false } });
      channel = room;
      let tracked = false, subscription = 0;
      function sync() {
        if (current !== generation || !tracked) return;
        const ids = new Set(Object.values(room.presenceState()).flat()
          .map(presence => presence.browser_id).filter(id => typeof id === "string" && id.length > 0));
        // 等待自己的 Presence 同步完成，避免尚未同步時顯示假的 0 人。
        if (!ids.has(browserId)) return;
        clearTimeout(timer);
        badge.textContent = `在線：${ids.size} 人`;
      }
      room.on("presence", { event: "sync" }, sync).subscribe(async status => {
        if (current !== generation) return;
        const attempt = ++subscription;
        if (status === "SUBSCRIBED") {
          try {
            const result = await room.track({ browser_id: browserId });
            if (current !== generation || attempt !== subscription) return;
            tracked = result === "ok";
            if (tracked) sync(); else unavailable();
          } catch { if (current === generation) { tracked = false; unavailable(); } }
        } else if (["CHANNEL_ERROR", "TIMED_OUT", "CLOSED"].includes(status)) {
          tracked = false; unavailable();
        }
      });
    } catch { if (current === generation) unavailable(); }
  }

  window.addEventListener("pagehide", stop);
  window.addEventListener("pageshow", event => { if (event.persisted) void start(); });
  window.addEventListener("offline", () => { stop(); unavailable(); });
  window.addEventListener("online", () => void start());
  void start();
})();
