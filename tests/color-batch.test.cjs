const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

function page(cards, { analyzeUrl, setColorAnalysis } = {}) {
  const ids = ['color-batch-login', 'color-batch-panel', 'color-batch-run',
    'color-batch-logout', 'color-batch-status', 'color-batch-results'];
  const elements = Object.fromEntries(ids.map(id => [id, {
    disabled: false, hidden: false, textContent: '', events: {},
    classList: { add() {}, remove() {} },
    addEventListener(name, handler) { this.events[name] = handler; },
  }]));
  const calls = { urls: [], saved: [], galleries: 0 };
  const context = vm.createContext({
    document: { getElementById: id => elements[id] },
    window: {
      YellowCloud: {
        configured: true, hasSession: () => true, checkAdmin: async () => {},
        gallery: async () => { calls.galleries++; return cards; },
        setColorAnalysis: async (id, analysis) => {
          if (setColorAnalysis) await setColorAnalysis(id, analysis);
          calls.saved.push({ id, analysis });
        },
      },
      YellowColorAnalysis: {
        analyzeUrl: async url => {
          calls.urls.push(url);
          return analyzeUrl ? analyzeUrl(url) : { color: '#ffff00', s: 100, l: 50, yellowRatio: 25 };
        },
      },
    },
  });
  vm.runInContext(fs.readFileSync('color-batch.js', 'utf8'), context);
  return { elements, calls, run: () => elements['color-batch-run'].events.click() };
}

const card = id => ({ id: `cloud-${id}`, src: `https://example.test/${id}.jpg?token=signed`, imagePath: `${id}.jpg` });

test('直接分析雲端網址並回填，不需要本機檔案；執行期間阻止重複點擊', async () => {
  let finish;
  const pending = new Promise(resolve => { finish = resolve; });
  const { elements, calls, run } = page([card('one'), card('two')], {
    analyzeUrl: async () => { await pending; return { color: '#ffff00', s: 100, l: 50, yellowRatio: 25 }; },
  });
  const running = run();
  assert.equal(elements['color-batch-run'].disabled, true);
  assert.equal(elements['color-batch-logout'].disabled, true);
  await run();
  assert.equal(calls.galleries, 1);
  finish(); await running;
  assert.deepEqual(calls.urls, [card('one').src, card('two').src]);
  assert.deepEqual(calls.saved.map(item => item.id), ['cloud-one', 'cloud-two']);
  assert.equal(calls.saved[0].analysis.color, '#ffff00');
  assert.match(elements['color-batch-status'].textContent, /已回填 2 張/);
  assert.equal(elements['color-batch-run'].disabled, false);
  assert.equal(elements['color-batch-logout'].disabled, false);
});

test('個別圖片讀取或回填失敗仍繼續處理，列出失敗項目；無黃色的結果也會儲存', async () => {
  const { elements, calls, run } = page([card('bad-image'), card('bad-save'), card('no-yellow')], {
    analyzeUrl: async url => {
      if (url.includes('bad-image')) throw new Error('圖片讀取失敗');
      return { color: null, s: 0, l: 0, yellowRatio: 0 };
    },
    setColorAnalysis: async id => { if (id === 'cloud-bad-save') throw new Error('回填失敗'); },
  });
  await run();
  assert.equal(calls.urls.length, 3);
  assert.deepEqual(calls.saved.map(item => item.id), ['cloud-no-yellow']);
  assert.equal(calls.saved[0].analysis.color, null);
  assert.match(elements['color-batch-status'].textContent, /已回填 1 張/);
  assert.match(elements['color-batch-results'].textContent, /bad-image.jpg：圖片讀取失敗/);
  assert.match(elements['color-batch-results'].textContent, /bad-save.jpg：回填失敗/);
  assert.equal(elements['color-batch-results'].hidden, false);
});
