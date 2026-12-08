const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const { stripTypeScriptTypes } = require('node:module');

const id = '00000000-0000-4000-8000-000000000001';
// 測試 header/尺寸檢查的最小 JPEG 結構；不是完整的可顯示圖片。
const jpeg = new Uint8Array([255,216,255,192,0,11,8,0,1,0,1,1,1,17,0,255,217]);
function server(responses) {
  let handler;
  const calls = [];
  const context = vm.createContext({
    Deno: { serve: fn => { handler = fn; }, env: { get: key => ({ SUPABASE_URL: 'https://example.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'server-only' })[key] } },
    Request, Response, Headers, FormData, File, Blob, TextEncoder, crypto, AbortSignal, Uint8Array,
    fetch: async (url, options) => {
      calls.push({ url, options });
      assert.ok(responses.length, 'Unexpected server request');
      const response = responses.shift();
      return Response.json(response.data, { status: response.status || 200 });
    },
  });
  const source = stripTypeScriptTypes(fs.readFileSync('supabase/functions/submit-image/index.ts', 'utf8'));
  vm.runInContext(source, context);
  return { handler, calls };
}
function submission(bytes = jpeg, type = 'image/jpeg') {
  const body = new FormData();
  body.set('nickname', '朋友');
  body.set('tag', '物品');
  body.set('quote', '一隻黃黃');
  body.set('image', new Blob([bytes], { type }), 'untrusted-name.jpg');
  // 額外欄位應被忽略，朋友不能自己發布。
  body.set('status', 'approved');
  body.set('rarity', 'UR');
  return new Request('https://example.supabase.co/functions/v1/submit-image', { method: 'POST', body });
}

test('匿名投稿寫入私人圖庫，忽略使用者指定的審核狀態與檔名', async () => {
  const { handler, calls } = server([{ data: id }, { data: {} }, { data: null }]);
  const response = await handler(submission());
  assert.equal(response.status, 201);
  const saved = JSON.parse(calls[2].options.body);
  assert.equal(saved.image_path, `${id}.jpg`);
  assert.equal(saved.status, undefined);
  assert.equal(saved.rarity, undefined);
  assert.match(calls[1].url, /storage\/v1\/object\/yellow-images/);
  assert.ok(calls.every(call => call.options.headers.get('Authorization') === 'Bearer server-only'));
});

test('支援瀏覽器大小寫混合的 multipart boundary', async () => {
  const original = submission();
  const boundary = original.headers.get('content-type').split('boundary=')[1];
  const mixedCaseBoundary = '----WebKitFormBoundaryTestABCxyz';
  const raw = Buffer.from(await original.arrayBuffer()).toString('latin1').replaceAll(boundary, mixedCaseBoundary);
  const request = new Request(original.url, {
    method: 'POST', headers: { 'content-type': `multipart/form-data; boundary=${mixedCaseBoundary}` },
    body: Buffer.from(raw, 'latin1'),
  });
  const { handler } = server([{ data: id }, { data: {} }, { data: null }]);
  assert.equal((await handler(request)).status, 201);
});

test('SVG 和偽裝 JPEG 不會上傳至 Storage', async () => {
  for (const type of ['image/svg+xml', 'image/jpeg']) {
    const { handler, calls } = server([{ data: id }]);
    const response = await handler(submission(new TextEncoder().encode('<svg onload="alert(1)"/>'), type));
    assert.equal(response.status, 400);
    assert.equal(calls.length, 1);
  }
});

test('超出伺服器端額度時不會上傳', async () => {
  const { handler, calls } = server([{ status: 400, data: { message: 'rate_limited' } }]);
  const response = await handler(submission());
  assert.equal(response.status, 429);
  assert.equal(calls.length, 1);
});

test('Storage 失敗時不登記投稿，也不回傳內部錯誤', async () => {
  const { handler, calls } = server([{ data: id }, { status: 500, data: { secret: 'internal detail' } }]);
  const response = await handler(submission());
  assert.equal(response.status, 503);
  assert.equal(calls.length, 2);
  assert.doesNotMatch(await response.text(), /internal detail|server-only/);
});

test('資料庫明確拒絕登記時，只清理剛上傳的單一圖片', async () => {
  const { handler, calls } = server([{ data: id }, { data: {} }, { status: 400, data: {} }, { data: {} }]);
  const response = await handler(submission());
  assert.equal(response.status, 503);
  assert.equal(calls[3].options.method, 'DELETE');
  assert.deepEqual(JSON.parse(calls[3].options.body), { prefixes: [`${id}.jpg`] });
});

test('不合規尺寸與過大 request 會被拒絕', async () => {
  const tooWide = jpeg.slice();
  tooWide[9] = 0x10;
  const first = server([{ data: id }]);
  assert.equal((await first.handler(submission(tooWide))).status, 400);
  const second = server([{ data: id }]);
  const request = new Request('https://example.supabase.co', {
    method: 'POST', headers: { 'content-type': 'multipart/form-data; boundary=x', 'content-length': '5000000' }, body: 'x',
  });
  assert.equal((await second.handler(request)).status, 413);
});
