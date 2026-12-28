const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

function client(responses, configured = true) {
  const calls = [];
  const saved = new Map();
  const context = vm.createContext({
    window: { YELLOW_CLOUD_CONFIG: configured ? { url: 'https://example.supabase.co', publishableKey: 'sb_publishable_test' } : {} },
    sessionStorage: { getItem: key => saved.get(key) || null, setItem: (key, value) => saved.set(key, value), removeItem: key => saved.delete(key) },
    Headers, FormData, Blob, AbortSignal, crypto,
    fetch: async (url, options) => {
      calls.push({ url, options });
      assert.ok(responses.length, 'Unexpected request');
      const response = responses.shift();
      return Response.json(response.data, { status: response.status || 200 });
    },
  });
  vm.runInContext(fs.readFileSync('cloud.js', 'utf8'), context);
  return { api: context.window.YellowCloud, calls, saved };
}

test('設定未完成時不連線', async () => {
  const { api, calls } = client([], false);
  assert.equal(api.configured, false);
  await assert.rejects(api.gallery(), /尚未開放/);
  assert.equal(calls.length, 0);
});

test('公開卡片取得已簽發圖片網址；不包含管理員 token', async () => {
  const { api, calls } = client([
    { data: [{ id: 'abc', tag: '物品', rarity: 'SSR', quote: '<img onerror=alert(1)>', image_path: 'abc.jpg', color: '#ffe254', s: 100, l: 50, yellow_ratio: 24.5 }] },
    { data: [{ path: 'abc.jpg', signedURL: '/object/sign/yellow-images/abc.jpg?token=example' }] },
  ]);
  const cards = await api.gallery();
  assert.equal(cards[0].id, 'cloud-abc');
  assert.equal(cards[0].quote, '<img onerror=alert(1)>');
  assert.equal(cards[0].src, 'https://example.supabase.co/storage/v1/object/sign/yellow-images/abc.jpg?token=example');
  assert.equal(cards[0].color, '#ffe254');
  assert.equal(cards[0].s, 100);
  assert.equal(cards[0].l, 50);
  assert.equal(cards[0].yellowRatio, 24.5);
  assert.equal(cards[0].imagePath, 'abc.jpg');
  assert.ok(calls.every(call => !call.options.headers.has('Authorization')));
});

test('非管理員登入後會清除 session', async () => {
  const { api, saved } = client([
    { data: { access_token: 'user-token', refresh_token: 'refresh', expires_in: 3600 } },
    { data: [] },
  ]);
  await assert.rejects(api.login('friend@example.com', 'password'), /沒有管理員權限/);
  assert.equal(api.hasSession(), false);
  assert.equal(saved.size, 0);
});

test('管理員審核使用登入 token，公開讀取仍不帶登入資訊', async () => {
  const { api, calls } = client([
    { data: { access_token: 'admin-token', refresh_token: 'refresh', expires_in: 3600 } },
    { data: [{ user_id: 'admin' }] },
    { data: null },
    { data: [] },
    { data: {} },
  ]);
  await api.login('admin@example.com', 'password');
  await api.review('submission', true, '街景', '可愛', 'SR');
  assert.equal(calls[2].options.headers.get('Authorization'), 'Bearer admin-token');
  assert.deepEqual(JSON.parse(calls[2].options.body), {
    submission_id: 'submission', approve: true, new_tag: '街景', new_quote: '可愛', new_rarity: 'SR',
  });
  await api.gallery();
  assert.equal(calls[3].options.headers.has('Authorization'), false);
  await api.logout();
  assert.equal(api.hasSession(), false);
});

test('未登入不能讀取待審投稿', async () => {
  const { api, calls } = client([]);
  await assert.rejects(api.pending(), /先登入/);
  assert.equal(calls.length, 0);
});

test('匿名投稿用 FormData 且不需要玩家登入', async () => {
  const { api, calls } = client([{ data: { ok: true } }]);
  const body = new FormData();
  body.set('nickname', '朋友');
  await api.submit(body);
  assert.equal(calls[0].options.body, body);
  assert.equal(calls[0].options.headers.has('Authorization'), false);
  assert.equal(calls[0].options.headers.has('Content-Type'), false);
});

test('共用圖庫套用舊卡稀有度覆寫，保留所有 ID、來源與預設資料', async () => {
  const defaults = [{ id: 'y005', rarity: 'SR', tag: '交通', quote: '黃黃', src: 'assets/images/a.jpg' }];
  const { api } = client([
    { data: [{ id: 'abc', rarity: 'SSR', image_path: 'abc.jpg' }] },
    { data: [{ card_id: 'y005', rarity: 'SSR' }] },
    { data: [{ path: 'abc.jpg', signedURL: '/object/sign/yellow-images/abc.jpg' }] },
  ]);
  const cards = await api.catalog(defaults);
  assert.equal(cards.length, 2);
  assert.equal(cards[0].id, 'y005');
  assert.equal(cards[0].rarity, 'SSR');
  assert.equal(cards[0].src, defaults[0].src);
  assert.equal(defaults[0].rarity, 'SR');
  assert.equal(cards[0].tag, '交通');
  assert.equal(cards[1].id, 'cloud-abc');
});

test('共用圖庫套用分類覆寫，首頁與圖鑑共用相同結果且不改內建資料', async () => {
  const defaults = [{id:'y005',tag:'交通',rarity:'SR',src:'a.jpg'}];
  const { api } = client([{data:[]}, {data:[{card_id:'y005',tag:'街景',rarity:'SSR'}]}]);
  const cards = await api.catalog(defaults);
  assert.equal(cards[0].tag, '街景'); assert.equal(cards[0].rarity, 'SSR');
  assert.equal(cards[0].id, 'y005'); assert.equal(defaults[0].tag, '交通');
});

test('舊卡及雲端卡的分類與等級以同一次管理員 RPC 儲存', async () => {
  const { api, calls } = client([
    {data:{access_token:'admin',expires_in:3600}}, {data:[{user_id:'admin'}]}, {data:null}, {data:null},
  ]);
  await api.login('admin@example.com','password');
  await api.setCardDetails('y005','SSR','街景');
  await api.setCardDetails('cloud-abc','SR','食物');
  assert.deepEqual(JSON.parse(calls[2].options.body), {card_id:'y005',new_rarity:'SSR',new_tag:'街景'});
  assert.deepEqual(JSON.parse(calls[3].options.body), {card_id:'cloud-abc',new_rarity:'SR',new_tag:'食物'});
  assert.ok(calls.slice(2).every(call => call.options.headers.get('Authorization') === 'Bearer admin'));
  const guest = client([]);
  await assert.rejects(guest.api.setCardDetails('y005','SSR','街景'), /先登入/);
  assert.equal(guest.calls.length, 0);
});

test('修改舊卡與雲端卡均要求管理員 session', async () => {
  const { api, calls } = client([
    { data: { access_token: 'admin', refresh_token: 'refresh', expires_in: 3600 } },
    { data: [{ user_id: 'admin' }] }, { data: null }, { data: null },
  ]);
  await api.login('admin@example.com', 'password');
  await api.setRarity('y005', 'SSR');
  await api.setRarity('cloud-abc', 'UR');
  assert.equal(JSON.parse(calls[2].options.body).card_id, 'y005');
  assert.equal(JSON.parse(calls[3].options.body).card_id, 'cloud-abc');
  assert.ok(calls.slice(2).every(call => call.options.headers.get('Authorization') === 'Bearer admin'));
});

test('裁切上傳維持 JPEG Content-Type，發布呼叫包含獨立路徑', async () => {
  const { api, calls } = client([
    { data: { access_token: 'admin', expires_in: 3600 } }, { data: [{ user_id: 'admin' }] },
    { data: {} }, { data: null },
  ]);
  await api.login('admin@example.com', 'password');
  const blob = new Blob(['jpeg'], { type: 'image/jpeg' });
  const path = await api.uploadCrop('abc', blob);
  assert.match(path, /^reviewed\/abc\/[0-9a-f-]+\.jpg$/);
  assert.equal(calls[2].options.headers.get('Content-Type'), 'image/jpeg');
  assert.equal(calls[2].options.body, blob);
  await api.reviewWithImage('abc', true, '物品', '黃黃', 'SR', path);
  assert.equal(JSON.parse(calls[3].options.body).reviewed_image_path, path);
});

test('未登入不能修改等級、裁切上傳或使用新審核 API', async () => {
  const { api, calls } = client([]);
  await assert.rejects(api.setRarity('y005', 'SSR'), /先登入/);
  await assert.rejects(api.uploadCrop('abc', new Blob(['jpeg'], { type: 'image/jpeg' })), /先登入/);
  await assert.rejects(api.reviewWithImage('abc', true, '物品', '黃黃', 'SR'), /先登入/);
  assert.equal(calls.length, 0);
});

test('雲端色彩分析只能由管理員以 UUID 寫入', async () => {
  const { api, calls } = client([
    { data: { access_token: 'admin', expires_in: 3600 } },
    { data: [{ user_id: 'admin' }] },
    { data: null },
  ]);
  await api.login('admin@example.com', 'password');
  await api.setColorAnalysis('cloud-00000000-0000-4000-8000-000000000001', {
    color: '#ffe254', s: 100, l: 50, yellowRatio: 24.5,
  });
  assert.equal(calls[2].url, 'https://example.supabase.co/rest/v1/rpc/set_yellow_color_analysis');
  assert.deepEqual(JSON.parse(calls[2].options.body), {
    card_id: '00000000-0000-4000-8000-000000000001',
    new_color: '#ffe254', new_s: 100, new_l: 50, new_yellow_ratio: 24.5,
  });
  assert.equal(calls[2].options.headers.get('Authorization'), 'Bearer admin');

  const guest = client([]);
  assert.throws(() => guest.api.setColorAnalysis('y001', { color: null, s: 0, l: 0, yellowRatio: 0 }), /無效/);
  assert.equal(guest.calls.length, 0);
});

test('未裁切仍可發布，新 RPC 傳入 null 圖片路徑', async () => {
  const { api, calls } = client([
    { data: { access_token: 'admin', expires_in: 3600 } }, { data: [{ user_id: 'admin' }] }, { data: null },
  ]);
  await api.login('admin@example.com', 'password');
  await api.reviewWithImage('abc', true, '物品', '黃黃', 'SR');
  assert.equal(JSON.parse(calls[2].options.body).reviewed_image_path, null);
});
