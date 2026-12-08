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
    Headers, FormData, AbortSignal,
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
    { data: [{ id: 'abc', tag: '物品', rarity: 'SSR', quote: '<img onerror=alert(1)>', image_path: 'abc.jpg' }] },
    { data: [{ path: 'abc.jpg', signedURL: '/object/sign/yellow-images/abc.jpg?token=example' }] },
  ]);
  const cards = await api.gallery();
  assert.equal(cards[0].id, 'cloud-abc');
  assert.equal(cards[0].quote, '<img onerror=alert(1)>');
  assert.equal(cards[0].src, 'https://example.supabase.co/storage/v1/object/sign/yellow-images/abc.jpg?token=example');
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
