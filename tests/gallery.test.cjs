const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

class Element {
  constructor(tag = 'div') {
    this.tagName = tag;
    this.children = [];
    this.events = {};
    this.dataset = {};
    this.style = { setProperty() {} };
    this.attributes = {};
    this.hidden = false;
    this.textContent = '';
    this.value = '';
    this.classList = {
      add: name => this.classes.add(name),
      remove: name => this.classes.delete(name),
      toggle: (name, force) => force ? this.classes.add(name) : this.classes.delete(name),
      contains: name => this.classes.has(name),
    };
    this.classes = new Set();
  }
  set className(value) { this.classes = new Set(value.split(/\s+/).filter(Boolean)); }
  get className() { return [...this.classes].join(' '); }
  set innerHTML(value) {
    this._innerHTML = value;
    this.replaceChildren();
    if (value.includes('badge-rarity')) {
      const header = new Element('div');
      header.className = 'card-header';
      const rarity = new Element('span'); rarity.className = 'badge-rarity';
      const tag = new Element('span'); tag.className = 'badge-tag';
      header.appendChild(rarity); header.appendChild(tag);
      this.appendChild(header);
      this.appendChild(new Element('img'));
      const quote = new Element('p'); quote.className = 'card-quote';
      this.appendChild(quote);
    }
  }
  get innerHTML() { return this._innerHTML || ''; }
  appendChild(child) { child.parent = this; this.children.push(child); return child; }
  append(...children) { children.forEach(child => this.appendChild(child)); }
  replaceChildren(...children) { this.children = []; this.append(...children); }
  addEventListener(name, callback) { (this.events[name] ||= []).push(callback); }
  async emit(name, event = {}) {
    for (const callback of this.events[name] || []) await callback({ target: this, ...event });
  }
  setAttribute(name, value) { this.attributes[name] = value; }
  querySelectorAll(selector) {
    const matches = element => selector.split(',').some(part => {
      const key = part.trim();
      if (key.startsWith('.')) return element.classes.has(key.slice(1));
      return element.tagName === key;
    });
    return this.children.flatMap(child => [...(matches(child) ? [child] : []), ...child.querySelectorAll(selector)]);
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0]; }
}

async function loadGallery() {
  const ids = ['gallery-grid', 'unlock-count', 'sort-by', 'sort-dir', 'clear-color-filter',
    'color-analysis-status', 'img-modal', 'modal-box'];
  const elements = Object.fromEntries(ids.map(id => [id, new Element()]));
  elements['sort-by'].value = 'rarity';
  const filters = [new Element('button')];
  filters[0].dataset.tag = 'ALL';
  const swatches = ['#ffe254', '#f0e5b2'].map(color => {
    const button = new Element('button');
    button.dataset.color = color;
    return button;
  });
  const handlers = {};
  const cards = [
    { id: 'a', rarity: 'R', tag: '黃黃', quote: 'a', src: 'a.jpg', color: '#ffe254', s: 80, l: 40 },
    { id: 'b', rarity: 'R', tag: '黃黃', quote: 'b', src: 'b.jpg', color: '#f0e5b2', s: 20, l: 65 },
    { id: 'c', rarity: 'R', tag: '黃黃', quote: 'c', src: 'c.jpg', color: null, s: 0, l: 0 },
  ];
  const context = vm.createContext({
    window: { YELLOW_BUILTIN_GALLERY: cards, location: { search: '' } },
    document: {
      getElementById: id => elements[id],
      querySelectorAll: selector => selector === '#tag-filters .filter-btn' ? filters : swatches,
      createElement: tag => new Element(tag),
      addEventListener: (name, callback) => { handlers[name] = callback; },
    },
    localStorage: { getItem: () => JSON.stringify(['a', 'b', 'c']) },
    URLSearchParams, console,
  });
  vm.runInContext(fs.readFileSync('script.js', 'utf8'), context);
  await handlers.DOMContentLoaded();
  const order = () => elements['gallery-grid'].children.map(card => card.dataset.cardId);
  return { elements, filters, swatches, order };
}

test('支援彩度／明度正反序，色盤依距離排序且無代表色在末尾', async () => {
  const { elements, swatches, order } = await loadGallery();

  elements['sort-by'].value = 'saturation';
  await elements['sort-by'].emit('change', { target: elements['sort-by'] });
  assert.deepEqual(order(), ['c', 'b', 'a']);
  await elements['sort-dir'].emit('click');
  assert.deepEqual(order(), ['a', 'b', 'c']);

  elements['sort-by'].value = 'lightness';
  await elements['sort-by'].emit('change', { target: elements['sort-by'] });
  assert.deepEqual(order(), ['b', 'a', 'c']);

  await swatches[0].emit('click');
  assert.deepEqual(order(), ['a', 'b', 'c']);
  assert.equal(swatches[0].attributes['aria-pressed'], 'true');
  await swatches[0].emit('click');
  assert.equal(swatches[0].attributes['aria-pressed'], 'false');
});
