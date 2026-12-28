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
