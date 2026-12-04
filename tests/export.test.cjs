const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
function walk(dir) { return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.name.startsWith('.') || ['node_modules', 'tests', 'docs'].includes(e.name) ? [] : e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]); }
const files = walk(root), pages = files.filter(f => f.endsWith('.html'));
test('all executable inline scripts parse', () => {
  for (const file of pages) for (const m of fs.readFileSync(file, 'utf8').matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const type = m[1].match(/type="([^"]*)"/)?.[1];
    if (type && !['text/javascript', 'application/javascript'].includes(type) || !m[2].trim()) continue;
    assert.doesNotThrow(() => new vm.Script(m[2]), path.relative(root, file) + ' ' + m[1]);
  }
});
test('standalone scripts parse and local imports exist', () => {
  for (const file of files.filter(f => /\.(mjs|js)$/.test(f))) {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
    for (const m of fs.readFileSync(file, 'utf8').matchAll(/(?:from\s*|import\s*\(|import\s*)["'`]([^"'`]+)["'`]/g)) if (m[1].startsWith('.')) assert.ok(fs.existsSync(path.resolve(path.dirname(file), m[1])), file + ': ' + m[1]);
  }
});
test('no public webhook, old form hijack or template origin remains', () => {
  for (const file of files.filter(f => /\.(html|mjs|js|json)$/.test(f))) {
    const source = fs.readFileSync(file, 'utf8');
    assert.ok(!/discord(?:app)?\.com\/api\/webhooks\//.test(source), file); assert.ok(!source.includes('formspark-hijack'), file); assert.ok(!source.includes('https://xtract.framer.ai'), file);
  }
});
test('canonical/social URLs and shared form script are correct', () => {
  for (const file of pages) {
    const source = fs.readFileSync(file, 'utf8'), tags = [...source.matchAll(/<link[^>]*rel="canonical"[^>]*>/g)];
    assert.equal(tags.length, 1, file); assert.match(tags[0][0], /href="https:\/\/www\.syncrotrex\.com\//);
    const og = source.match(/<meta[^>]*property="og:url"[^>]*>/)?.[0]; if (og) assert.match(og, /content="https:\/\/www\.syncrotrex\.com\//);
    assert.equal([...source.matchAll(/src="\/scripts\/site-forms.js"/g)].length, 1, file);
  }
});
test('mutable cache revalidation and basic security headers are configured', () => {
  const headers = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'))).headers.flatMap(r => r.headers);
  assert.ok(headers.some(h => h.key === 'X-Content-Type-Options' && h.value === 'nosniff'));
  assert.ok(headers.some(h => h.key === 'Content-Security-Policy' && h.value.includes("base-uri 'self'")));
  assert.ok(headers.filter(h => h.key === 'Cache-Control').every(h => !h.value.includes('immutable')));
});
