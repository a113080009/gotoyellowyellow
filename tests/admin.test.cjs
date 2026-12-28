// 輕量 DOM 替身：驗證後台非同步流程，不安裝瀏覽器或測試套件。
const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
class Element {
  constructor(tag = 'div') {
    this.tagName = tag; this.children = []; this.events = {}; this.value = ''; this._text = '';
    this.classList = { toggle() {} }; this.attrs = {}; this.disabled = false;
  }
  get textContent() { return this._text; }
  set textContent(value) { this._text = value; this.replaceChildren(); }
  append(...children) { for (const child of children) { child.parent = this; this.children.push(child); } }
  add(child) { this.append(child); if (!this.value) this.value = child.value; }
  replaceChildren(...children) { for (const child of this.children) child.parent = null; this.children = []; this.append(...children); }
  remove() { if (this.parent) { this.parent.children = this.parent.children.filter(child => child !== this); this.parent = null; } }
  get isConnected() { return this.parent ? this.parent.isConnected : !!this.root; }
  setAttribute(key, value) { this.attrs[key] = value; }
  addEventListener(name, fn) { (this.events[name] ||= []).push(fn); }
  async emit(name) { for (const fn of this.events[name] || []) await fn({ preventDefault() {} }); }
  querySelectorAll(selector) {
    return this.children.flatMap(child => [
      ...(selector.split(',').map(s => s.trim()).includes(child.tagName) ? [child] : []), ...child.querySelectorAll(selector),
    ]);
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0]; }
  reset() {}
}
const settle = () => new Promise(resolve => setImmediate(resolve));
async function page(overrides = {}, analyzerOverrides = {}) {
  const names = ['admin-login','review-panel','review-list','logout-btn','refresh-btn','admin-status','admin-tabs',
    'tab-pending','tab-catalog','catalog-panel','catalog-list','catalog-refresh','admin-email','admin-password'];
  const elements = Object.fromEntries(names.map(id => [id, new Element()]));
  for (const element of Object.values(elements)) element.root = true;
  elements['admin-login'].append(new Element('button'));
  const calls = { upload: 0, review: 0, save: 0, urls: 0, revoked: [], analyzedUrls: [], analyzedFiles: [], colors: [] };
  const analysis = { color: '#ffff00', s: 100, l: 50, yellowRatio: 25 };
  const analyzer = {
    analyzeUrl: async url => { calls.analyzedUrls.push(url); return analysis; },
    analyzeFile: async file => { calls.analyzedFiles.push(file); return analysis; },
    ...analyzerOverrides,
  };
  const api = {
    configured: true, hasSession: () => true, checkAdmin: async () => {},
    pending: async () => [{ id:'one', nickname:'朋友', tag:'物品', quote:'黃黃', src:'original.jpg', created_at:new Date().toISOString() }],
    catalog: async () => [{ id:'y005', tag:'交通', quote:'舊卡', rarity:'SR', src:'original.jpg' }],
    setCardDetails: async () => { calls.save++; },
    setColorAnalysis: async (id, value) => { calls.colors.push({ id, analysis: value }); },
    uploadCrop: async () => { calls.upload++; return 'reviewed/one/crop.jpg'; },
    reviewWithImage: async () => { calls.review++; }, ...overrides,
  };
  const context = vm.createContext({
    document: { getElementById: id => elements[id], createElement: tag => new Element(tag), createTextNode: text => { const el = new Element('text'); el.textContent = text; return el; } },
    window: { YELLOW_BUILTIN_GALLERY: [], confirm: () => true, YellowColorAnalysis: analyzer }, YellowCloud: api,
    YellowCrop: { open: async () => ({ blob: new Blob(['jpeg'], {type:'image/jpeg'}), rect:{x:0,y:0,width:10,height:20} }) },
    Option: function(text, value) { const el = new Element('option'); el.value = value; return el; },
    URL: { createObjectURL: () => `blob:${++calls.urls}`, revokeObjectURL: url => calls.revoked.push(url) },
  });
  vm.runInContext(fs.readFileSync('admin.js','utf8'), context);
  await settle();
  return { elements, calls, api };
}

test('未裁切直接發布不會上傳新檔，並阻止重複點擊', async () => {
  const { elements, calls } = await page();
  const card = elements['review-list'].children[0];
  await Promise.all([card.emit('submit'), card.emit('submit')]); await settle();
  assert.equal(calls.upload, 0); assert.equal(calls.review, 1);
  assert.deepEqual(calls.analyzedUrls, ['original.jpg']);
  assert.equal(calls.colors.length, 1);
  assert.equal(calls.colors[0].id, 'cloud-one');
  assert.equal(calls.colors[0].analysis.color, '#ffff00');
  assert.equal(elements['review-list'].children.length, 0);
});

test('裁切後發布失敗保留預覽，重試沿用已上傳路徑', async () => {
  let attempts = 0;
  const { elements, calls } = await page({ reviewWithImage: async () => { if (++attempts === 1) throw new Error('暫時斷線'); } });
  const list = elements['review-list'], card = list.children[0];
  await card.querySelectorAll('button').find(button => button.textContent === '裁切圖片').emit('click');
  assert.equal(card.querySelector('img').src, 'blob:1');
  await card.emit('submit'); await settle();
  assert.equal(list.children.length, 1);
  assert.equal(card.querySelector('img').src, 'blob:1');
  assert.match(elements['admin-status'].textContent, /暫時斷線/);
  await card.emit('submit'); await settle();
  assert.equal(calls.upload, 1); assert.equal(attempts, 2);
  assert.equal(calls.analyzedFiles.length, 2);
  assert.equal(calls.analyzedUrls.length, 0);
  assert.equal(calls.colors.length, 1);
  assert.equal(list.children.length, 0); assert.ok(calls.revoked.includes('blob:1'));
});

test('恢復原圖不保存裁切，切換頁籤不清除未發布預覽', async () => {
  const { elements, calls } = await page();
  const card = elements['review-list'].children[0];
  await card.querySelectorAll('button').find(button => button.textContent === '裁切圖片').emit('click');
  await elements['tab-catalog'].emit('click'); await settle();
  await elements['tab-pending'].emit('click');
  assert.equal(card.querySelector('img').src, 'blob:1');
  await card.querySelectorAll('button').find(button => button.textContent === '恢復原圖').emit('click');
  assert.equal(card.querySelector('img').src, 'original.jpg'); assert.equal(calls.upload, 0);
});

test('分類及稀有度儲存失敗保留選擇，成功可重試並更新標籤', async () => {
  let attempts = 0;
  const { elements } = await page({ setCardDetails: async (id, rarity, tag) => {
    assert.equal(id, 'y005'); assert.equal(rarity, 'SSR'); assert.equal(tag, '街景');
    if (++attempts === 1) throw new Error('暫時斷線');
  } });
  await elements['tab-catalog'].emit('click'); await settle();
  const card = elements['catalog-list'].children[0], [tag, rarity] = card.querySelectorAll('select');
  assert.equal(tag.value, '交通'); assert.equal(rarity.value, 'SR');
  tag.value = '街景'; rarity.value = 'SSR'; await card.emit('submit');
  assert.equal(tag.value, '街景'); assert.equal(rarity.value, 'SSR'); assert.equal(tag.disabled, false); assert.equal(rarity.disabled, false);
  await card.emit('submit'); assert.equal(attempts, 2);
  assert.match(card.children.at(-1).textContent, /已儲存/);
  assert.match(card.querySelector('p').textContent, /#街景/);
});

test('分類使用固定選項，內建黃黃保留原分類，雲端卡沿用六種投稿分類', async () => {
  const { elements } = await page({ catalog: async () => [
    {id:'y000',tag:'黃黃',rarity:'UR',quote:'本人',src:'a.jpg'},
    {id:'cloud-test',tag:'物品',rarity:'SR',quote:'新卡',src:'b.jpg'},
  ] });
  await elements['tab-catalog'].emit('click'); await settle();
  const [builtin, cloud] = elements['catalog-list'].children;
  assert.equal(builtin.querySelector('select').value, '黃黃');
  assert.equal(builtin.querySelector('select').children.length, 7);
  assert.equal(cloud.querySelector('select').value, '物品');
  assert.equal(cloud.querySelector('select').children.length, 6);
  assert.equal(cloud.querySelectorAll('input').length, 0);
});

test('色彩分析失敗時保留待審卡片，不上傳或發布，之後可以重試', async () => {
  let attempts = 0;
  const { elements, calls } = await page({}, {
    analyzeUrl: async () => {
      if (++attempts === 1) throw new Error('圖片讀取失敗');
      return { color: null, s: 0, l: 0, yellowRatio: 0 };
    },
  });
  const card = elements['review-list'].children[0];
  await card.emit('submit'); await settle();
  assert.equal(calls.review, 0);
  assert.equal(calls.upload, 0);
  assert.equal(elements['review-list'].children.length, 1);
  assert.match(elements['admin-status'].textContent, /圖片讀取失敗/);
  await card.emit('submit'); await settle();
  assert.equal(calls.review, 1);
  assert.equal(calls.colors[0].analysis.color, null);
});

test('發布成功但色彩回填失敗時移除待審卡片並提示補回填，不誤報成發布失敗', async () => {
  const { elements, calls } = await page({
    setColorAnalysis: async () => { throw new Error('暫時斷線'); },
  });
  await elements['review-list'].children[0].emit('submit'); await settle();
  assert.equal(calls.review, 1);
  assert.equal(elements['review-list'].children.length, 0);
  assert.match(elements['admin-status'].textContent, /已發布，但色彩資料回填失敗/);
  assert.match(elements['admin-status'].textContent, /色彩資料回填/);
});

test('拒絕投稿不分析圖片，也不寫入色彩資料', async () => {
  const { elements, calls } = await page();
  const card = elements['review-list'].children[0];
  await card.querySelectorAll('button').find(button => button.textContent === '拒絕').emit('click');
  await settle();
  assert.equal(calls.review, 1);
  assert.equal(calls.analyzedUrls.length, 0);
  assert.equal(calls.analyzedFiles.length, 0);
  assert.equal(calls.colors.length, 0);
});
