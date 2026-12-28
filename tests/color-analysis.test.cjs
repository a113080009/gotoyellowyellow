const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

function analyzer() {
  const context = vm.createContext({ window: {} });
  vm.runInContext(fs.readFileSync('color-analysis.js', 'utf8'), context);
  return context.window.YellowColorAnalysis;
}

test('只平均符合 HSL 黃色範圍的像素，並回傳代表色與佔比', () => {
  const pixels = new Uint8ClampedArray([
    255, 255, 0, 255,
    0, 0, 255, 255,
  ]);
  assert.deepEqual(JSON.parse(JSON.stringify(analyzer().analyzePixels(pixels, 2, 1))), {
    color: '#ffff00', s: 100, l: 50, yellowRatio: 50,
  });
});

test('沒有合格黃色（包含透明黃色）時回傳空分析結果', () => {
  const pixels = new Uint8ClampedArray([
    255, 255, 0, 0,
    51, 51, 0, 255,
    128, 128, 128, 255,
    0, 0, 255, 255,
  ]);
  assert.deepEqual(JSON.parse(JSON.stringify(analyzer().analyzePixels(pixels, 4, 1))), {
    color: null, s: 0, l: 0, yellowRatio: 0,
  });
});

test('排除 H、S、L 範圍外像素，並保留各門檻內像素', () => {
  const pixels = new Uint8ClampedArray([
    255, 150, 0, 255,
    255, 143, 0, 255,
    213, 255, 0, 255,
    212, 255, 0, 255,
    153, 153, 102, 255,
    153, 153, 103, 255,
    77, 77, 0, 255,
    76, 76, 0, 255,
    255, 255, 214, 255,
    255, 255, 215, 255,
  ]);
  const result = analyzer().analyzePixels(pixels, 10, 1);
  assert.equal(result.yellowRatio, 50);
  assert.notEqual(result.color, null);
});

function imageLoader() {
  let image, timeout;
  const cleared = [];
  const context = vm.createContext({
    window: {},
    Image: class {
      constructor() { image = this; this.naturalWidth = this.naturalHeight = 1; }
      set src(value) { this.url = value; this.corsAtLoad = this.crossOrigin; }
    },
    document: { createElement: () => ({ getContext: () => ({
      drawImage() {}, getImageData: () => ({ data: [255, 255, 0, 255] }),
    }) }) },
    setTimeout: (callback, ms) => { assert.equal(ms, 20000); timeout = callback; return 1; },
    clearTimeout: id => cleared.push(id),
  });
  vm.runInContext(fs.readFileSync('color-analysis.js', 'utf8'), context);
  return { api: context.window.YellowColorAnalysis, image: () => image, expire: () => timeout(), cleared };
}

test('雲端圖片先設定 anonymous CORS，再載入並分析像素', async () => {
  const { api, image, cleared } = imageLoader();
  const result = api.analyzeUrl('https://example.test/image.jpg?token=signed');
  assert.equal(image().corsAtLoad, 'anonymous');
  image().onload();
  assert.equal((await result).color, '#ffff00');
  assert.deepEqual(cleared, [1]);
});

test('圖片失敗或逾時會結束分析，不會讓批次處理永久等待', async () => {
  const failed = imageLoader();
  const failure = failed.api.analyzeUrl('https://example.test/expired.jpg');
  failed.image().onerror();
  await assert.rejects(failure, /圖片載入失敗/);
  assert.deepEqual(failed.cleared, [1]);
  const timedOut = imageLoader();
  const timeout = timedOut.api.analyzeUrl('https://example.test/slow.jpg');
  timedOut.expire();
  await assert.rejects(timeout, /逾時/);
  assert.equal(timedOut.image().url, '');
  assert.equal(timedOut.image().onload, null);
});
