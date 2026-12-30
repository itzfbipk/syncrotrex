const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const init = fs.readFileSync(path.join(root, 'scripts/theme-init.js'), 'utf8');
const source = fs.readFileSync(path.join(root, 'scripts/theme.js'), 'utf8');

function boot(stored, blocked = false, search = '') {
  const attrs = {}, events = {}, writes = [];
  const html = { getAttribute: k => attrs[k], setAttribute: (k,v) => { attrs[k] = v; } };
  const create = () => ({ attrs: {}, children: [], addEventListener(k,v) { this[k] = v; }, setAttribute(k,v) { this.attrs[k] = v; }, append(...children) { this.children.push(...children); } });
  const meta = { content: '#000000' }; let button;
  const body = { querySelectorAll: () => [], appendChild: node => { if (!button) button = node; } };
  const context = { document: { documentElement: html, body, getElementById: () => null, createElement: create, querySelector: () => meta, querySelectorAll: () => [], addEventListener: () => {} },
    URLSearchParams, window: { location: { search }, addEventListener: (key, value) => { events[key] = value; } }, localStorage: { getItem() { if (blocked) throw Error('Storage denied'); return stored; }, setItem(key,value) { if (blocked) throw Error('Storage denied'); writes.push({key,value}); } },
    requestAnimationFrame: fn => fn(), MutationObserver: class { observe() {} }, HTMLElement: class {},
  };
  vm.runInNewContext(init, context); vm.runInNewContext(source, context);
  return { attrs, events, writes, meta, button };
}
test('first visit starts dark and has an accessible light-mode action', () => {
  const r = boot(null); assert.equal(r.attrs['data-theme'], 'dark'); assert.equal(r.button.attrs['aria-label'], 'Switch to light mode'); assert.equal(r.meta.content, '#000000');
});
test('explicit dark preference is applied before paint and can be toggled back', () => {
  const r = boot('dark'); assert.equal(r.attrs['data-theme'], 'dark'); assert.equal(r.meta.content, '#000000');
  r.button.click(); assert.equal(r.attrs['data-theme'], 'light'); assert.equal(r.writes[0].value, 'light'); assert.equal(r.button.attrs['aria-label'], 'Switch to dark mode');
});
test('invalid storage values default to dark', () => { assert.equal(boot('system').attrs['data-theme'], 'dark'); });
test('shared theme links override saved preferences', () => {
  assert.equal(boot('light', false, '?theme=dark').attrs['data-theme'], 'dark');
  const r = boot('dark', false, '?theme=light');
  assert.equal(r.attrs['data-theme'], 'light');
  assert.equal(r.writes[0].value, 'light');
});
test('storage denial never prevents theme switching', () => {
  const r = boot(null, true); assert.equal(r.attrs['data-theme'], 'dark'); assert.doesNotThrow(() => r.button.click()); assert.equal(r.attrs['data-theme'], 'light');
});
test('theme selection synchronizes across tabs without reacting to other keys', () => {
  const r = boot('light'); r.events.storage({ key: 'unrelated', newValue: 'dark' }); assert.equal(r.attrs['data-theme'], 'light');
  r.events.storage({ key: 'syncrotrex-theme', newValue: 'dark' }); assert.equal(r.attrs['data-theme'], 'dark'); assert.equal(r.button.attrs['aria-label'], 'Switch to light mode');
  r.events.storage({ key: 'syncrotrex-theme', newValue: null }); assert.equal(r.attrs['data-theme'], 'dark');
});
test('all exported pages load theme initialization before styles and hydration', () => {
  function walk(d) { return fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.name.startsWith('.')||['node_modules','tests','docs'].includes(e.name)?[]:e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]); }
  for (const file of walk(root).filter(f=>f.endsWith('.html'))) {
    const html=fs.readFileSync(file,'utf8');
    assert.equal([...html.matchAll(/src="\/scripts\/theme-init.js"/g)].length,1,file);
    assert.equal([...html.matchAll(/src="\/scripts\/theme.js"/g)].length,1,file);
    assert.ok(html.indexOf('/scripts/theme-init.js')<html.indexOf('/assets/theme.css'),file);
    assert.ok(html.includes('<meta name="theme-color"'),file);
  }
});
