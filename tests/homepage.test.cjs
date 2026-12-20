const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('supplied vector logo is used across both site layouts', () => {
  const original = read('images/syncrotrex-provided-logo.svg');
  const horizontal = read('images/syncrotrex-horizontal.svg');
  const mobile = read('images/syncrotrex-mobile.svg');
  const dark = read('images/syncrotrex-mobile-dark.svg');
  const paths = svg => [...svg.matchAll(/<path\b[^>]*\/>/g)].map(match => match[0]);
  assert.deepEqual(paths(horizontal), paths(original).slice(1));
  assert.deepEqual(paths(mobile), paths(original).slice(1));
  const darkPaths = paths(dark);
  const geometry = paths(original).slice(1).map(item => item.match(/d="([^"]+)"/)[1]);
  assert.equal(darkPaths.length, geometry.length * 2);
  assert.deepEqual(darkPaths.slice(0, geometry.length).map(item => item.match(/d="([^"]+)"/)[1]), geometry);
  assert.deepEqual(darkPaths.slice(geometry.length).map(item => item.match(/d="([^"]+)"/)[1]), geometry);
  const wordmark = dark.match(/<g id="wordmark">([\s\S]*?)<\/g>/)[1];
  for (const [, hex] of wordmark.matchAll(/fill="#([0-9a-f]{6})"/gi)) {
    assert.equal(hex.slice(0, 2), hex.slice(2, 4));
    assert.equal(hex.slice(2, 4), hex.slice(4, 6));
  }
  assert.match(dark.match(/<g id="symbol">([\s\S]*?)<\/g>/)[1], /fill="#[0-9a-f]{6}"/i);
  assert.notEqual(dark, mobile);
  assert.match(mobile, /viewBox="245 510 1120 135"/);
  assert.match(read('assets/theme.css'), /syncrotrex-horizontal\.svg/);
  assert.match(read('assets/theme.css'), /syncrotrex-mobile\.svg/);
  assert.match(read('assets/theme.css'), /syncrotrex-mobile-dark\.svg/);
  assert.match(read('scripts/theme.js'), /syncrotrex-horizontal\.svg/);
  assert.match(read('scripts/theme.js'), /syncrotrex-mobile\.svg/);
  assert.equal((read('social-media-marketing/index.html').match(/syncrotrex-horizontal\.svg/g) || []).length, 2);
  assert.equal((read('social-media-marketing/index.html').match(/syncrotrex-mobile\.svg/g) || []).length, 2);
  assert.equal((read('social-media-marketing/index.html').match(/syncrotrex-mobile-dark\.svg/g) || []).length, 2);
});

test('homepage renders the social media service and no pricing section', () => {
  const page = read('index.html');
  const runtime = read('scripts/xELU-v33.mjs');
  const entry = read('scripts/main-v25.mjs');
  assert.match(entry, /xELU-v33\.mjs/);
  assert.match(page, /href="\/scripts\/xELU-v33\.mjs"/);
  assert.match(runtime, /id: `social-media-marketing`/);
  assert.match(runtime, /children: _\(SocialMediaVisual/);
  assert.doesNotMatch(page, /data-framer-name="Pricing"|id="pricing"/);
  assert.doesNotMatch(runtime, /"data-framer-name": `Pricing`/);
});

test('footer links to social media marketing on every exported page', () => {
  const files = ['index.html', 'about/index.html', 'contact/index.html', 'blog/index.html',
    'privacy/index.html', 'terms/index.html', 'cookies/index.html', '404/index.html', 'animation.html',
    ...fs.readdirSync(path.join(root, 'blog'), { withFileTypes: true })
      .filter(entry => entry.isDirectory()).map(entry => `blog/${entry.name}/index.html`)];
  for (const file of files) {
    const html = read(file);
    assert.match(html, /href="[^"]*#social-media-marketing">Social Media Marketing<\/a>/, file);
    assert.doesNotMatch(html, /href="[^"]*#pricing"|>Pricing<\/a>/, file);
  }
  assert.match(read('scripts/main-v25.mjs'), /children:`Social Media Marketing`/);
  assert.match(read('scripts/chunk-04.mjs'), /qizyG_qil: `social-media-marketing`/);
});

test('social media navigation opens a dedicated service page', () => {
  const page = read('social-media-marketing/index.html');
  const nav = read('scripts/theme.js');
  assert.match(nav, /social\.href = '\/social-media-marketing\/'/);
  assert.match(page, /<h1>Grow Your Brand Online<\/h1>/);
  assert.match(page, /Content Strategy/);
  assert.match(page, /Account Management/);
  assert.match(page, /Paid Social &amp; Growth/);
  assert.match(page, /Influencer Promotions/);
  for (const name of ['content', 'management', 'growth', 'influencer']) {
    assert.match(page, new RegExp(`src="/images/social-${name}-photo\\.jpg"`));
    assert.ok(fs.existsSync(path.join(root, `images/social-${name}-photo.jpg`)));
  }
  for (const heading of ['Links', 'Pages', 'Legal', 'Socials']) assert.match(page, new RegExp(`<h2>${heading}</h2>`));
  assert.match(page, /Join our newsletter/);
  assert.match(page, /href="\/social-media-marketing\/" aria-current="page"/);
  assert.match(read('sitemap.xml'), /https:\/\/www\.syncrotrex\.com\/social-media-marketing\//);
});
