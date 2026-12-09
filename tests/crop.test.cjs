const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const context = vm.createContext({ window: {} });
vm.runInContext(fs.readFileSync('crop.js', 'utf8'), context);
const { fit, fromPoints, move } = context.window.YellowCrop.geometry;

test('長圖、橫圖、直圖所有常用比例保持在原圖內', () => {
  for (const [w, h] of [[1600, 300], [300, 1600], [1200, 1600], [1600, 1200]]) {
    for (const ratio of [0, 1, 4/3, 3/4, 16/9, 9/16, w/h]) {
      const rect = fit(w, h, ratio);
      assert.ok(rect.x >= 0 && rect.y >= 0);
      assert.ok(rect.x + rect.width <= w + 1e-8);
      assert.ok(rect.y + rect.height <= h + 1e-8);
      if (ratio) assert.ok(Math.abs(rect.width / rect.height - ratio) < 1e-8);
      else assert.equal(rect.width * rect.height, w * h);
    }
  }
});

test('四方向自由拉框與固定比例不超出邊界', () => {
  for (const point of [{x:-100,y:-100}, {x:2000,y:2000}, {x:2000,y:-100}, {x:-100,y:2000}]) {
    for (const ratio of [0, 1, 16/9, 9/16]) {
      const rect = fromPoints({x:150,y:200}, point, ratio, 300, 400);
      assert.ok(rect.x >= -1e-8 && rect.y >= -1e-8);
      assert.ok(rect.x + rect.width <= 300 + 1e-8 && rect.y + rect.height <= 400 + 1e-8);
      if (ratio) assert.ok(Math.abs(rect.width / rect.height - ratio) < 1e-8);
    }
  }
});

test('移動裁切框保持尺寸與比例，並限制在圖片內', () => {
  const original = { x: 20, y: 20, width: 100, height: 80 };
  const result = move(original, 999, -999, 300, 400);
  assert.equal(result.x, 200); assert.equal(result.y, 0);
  assert.equal(result.width, 100); assert.equal(result.height, 80);
  assert.equal(original.x, 20);
});

test('共用內建圖庫保留 45 張卡片和所有唯一 ID、圖片路徑', () => {
  const data = vm.createContext({ window: {} });
  vm.runInContext(fs.readFileSync('gallery-data.js', 'utf8'), data);
  const cards = data.window.YELLOW_BUILTIN_GALLERY;
  assert.equal(cards.length, 45);
  assert.equal(new Set(cards.map(card => card.id)).size, 45);
  for (const card of cards) assert.ok(fs.existsSync(card.src), card.src);
  assert.equal(cards[0].id, 'y000'); assert.equal(cards.at(-1).id, 'y044');
});
