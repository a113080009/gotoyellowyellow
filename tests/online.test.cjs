const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const source = fs.readFileSync('online.js', 'utf8');
const settle = () => new Promise(resolve => setImmediate(resolve));

async function page({ storage = new Map(), sdk = true, configured = true, track = async () => 'ok' } = {}) {
  const badge = { textContent: '' }, events = {}, rooms = [], scripts = [], timers = new Map();
  let disconnects = 0, serial = 0;
  const library = { createClient(url, key, options) {
    assert.equal(options.auth.persistSession, false);
    return {
      channel(name) {
        assert.equal(name, 'yellow-online');
        const room = { state: {}, presenceState() { return this.state; },
          on(type, filter, callback) { this.sync = callback; return this; },
          subscribe(callback) { this.status = callback; return this; },
          async track(payload) { this.payload = payload; return track(); },
        }; rooms.push(room); return room;
      }, removeChannel: async () => {}, realtime: { disconnect() { disconnects++; } },
    };
  } };
  const context = vm.createContext({
    window: { YELLOW_CLOUD_CONFIG: configured ? { url: 'https://example.supabase.co', publishableKey: 'public-test' } : {},
      supabase: sdk ? library : undefined, addEventListener: (name, fn) => { events[name] = fn; } },
    document: { getElementById: () => badge, createElement: () => ({}), head: { append: script => scripts.push(script) } },
    localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
    crypto: { randomUUID: () => 'browser-test-id' }, navigator: { onLine: true },
    setTimeout: callback => { timers.set(++serial, callback); return serial; }, clearTimeout: id => timers.delete(id),
  });
  vm.runInContext(source, context); await settle();
  return { badge, events, rooms, scripts, timers, context, get disconnects() { return disconnects; } };
}

test('同瀏覽器多分頁去重、別的瀏覽器加入與離開時更新總數', async () => {
  const storage = new Map();
  const a = await page({storage}), b = await page({storage});
  const ra = a.rooms[0], rb = b.rooms[0];
  await ra.status('SUBSCRIBED'); await rb.status('SUBSCRIBED');
  assert.equal(ra.payload.browser_id, rb.payload.browser_id);
  ra.state = { tab1: [ra.payload], tab2: [rb.payload], friend: [{browser_id:'friend'}] }; ra.sync();
  assert.equal(a.badge.textContent, '在線：2 人');
  delete ra.state.friend; ra.sync(); assert.equal(a.badge.textContent, '在線：1 人');
  delete ra.state.tab2; ra.sync(); assert.equal(a.badge.textContent, '在線：1 人');
});

test('尚未同步自己的連線時不顯示假的零人；連線錯誤後重新訂閱可恢復', async () => {
  const p = await page(), room = p.rooms[0];
  await room.status('SUBSCRIBED'); room.sync(); assert.equal(p.badge.textContent, '在線：連線中…');
  await room.status('CHANNEL_ERROR'); assert.equal(p.badge.textContent, '在線人數暫不可用');
  room.state = { one: [room.payload] }; room.sync(); assert.equal(p.badge.textContent, '在線人數暫不可用');
  await room.status('SUBSCRIBED'); assert.equal(p.badge.textContent, '在線：1 人');
});

test('離線時清理連線，恢復網路及 bfcache 返回時重新加入', async () => {
  const p = await page();
  p.events.offline(); assert.equal(p.disconnects, 1); assert.equal(p.badge.textContent, '在線人數暫不可用');
  p.events.online(); await settle(); assert.equal(p.rooms.length, 2);
  p.events.pagehide(); assert.equal(p.disconnects, 2);
  p.events.pageshow({persisted:true}); await settle(); assert.equal(p.rooms.length, 3);
  p.events.pageshow({persisted:false}); assert.equal(p.rooms.length, 3);
});

test('SDK 載入失敗顯示暫不可用，恢復網路後可重試且不阻擋其他程式', async () => {
  const p = await page({sdk:false}); assert.equal(p.scripts.length, 1);
  assert.equal(p.scripts[0].async, true);
  p.scripts[0].onerror(); await settle(); assert.equal(p.badge.textContent, '在線人數暫不可用');
  p.events.online(); await settle(); assert.equal(p.scripts.length, 2);
});

test('設定空白不發起 SDK 或即時連線；逾時也不回報零人', async () => {
  const empty = await page({configured:false,sdk:false});
  assert.equal(empty.scripts.length, 0); assert.equal(empty.badge.textContent, '在線人數暫不可用');
  const pending = await page(); [...pending.timers.values()].forEach(callback => callback());
  assert.equal(pending.badge.textContent, '在線人數暫不可用');
});
