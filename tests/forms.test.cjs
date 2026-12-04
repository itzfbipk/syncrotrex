const { test, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const handler = require('../api/forms.js');
const realFetch = global.fetch;
let calls, serial = 0;
beforeEach(() => { calls = []; delete process.env.NEWSLETTER_FORMSPARK_ID; global.fetch = async (url, options) => { calls.push({ url, body: JSON.parse(options.body), headers: options.headers }); return { ok: true, json: async () => ({ success: 'true' }) }; }; });
after(() => { global.fetch = realFetch; });
function request(overrides = {}, headers = {}) {
  return { method: 'POST', headers: { origin: 'https://www.syncrotrex.com', 'content-type': 'application/json', 'x-vercel-forwarded-for': '192.0.2.' + (++serial), ...headers }, body: { kind: 'contact', firstName: 'Jane', lastName: 'Smith', email: 'jane@example.invalid', phone: '+123456789', message: 'A project enquiry', website: '', requestId: 'test-request-' + String(serial).padStart(16, '0'), ...overrides } };
}
function response() { return { headers: {}, setHeader(key, value) { this.headers[key] = value; }, status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } }; }
async function run(req) { const res = response(); await handler(req, res); return res; }
test('confirmed delivery uses only email and returns no personal data', async () => {
  const res = await run(request()); assert.equal(res.code, 200); assert.deepEqual(res.body, { ok: true });
  assert.equal(calls.length, 1); assert.equal(calls[0].url, 'https://formsubmit.co/ajax/support@syncrotrex.com');
  assert.equal(calls[0].body.Message, 'A project enquiry'); assert.equal(res.headers['Cache-Control'], 'no-store');
  assert.equal(calls[0].body._url, 'https://www.syncrotrex.com/contact/');
  assert.equal(calls[0].headers.Origin, 'https://www.syncrotrex.com');
  assert.equal(calls[0].headers.Referer, 'https://www.syncrotrex.com/contact/');
});
test('network, HTTP, invalid JSON and provider refusal never report success', async () => {
  for (const mock of [async () => { throw Error('offline'); }, async () => ({ ok: false, json: async () => ({ success: true }) }), async () => ({ ok: true, json: async () => { throw Error('invalid JSON'); } }), async () => ({ ok: true, json: async () => ({ success: 'false' }) }), async () => ({ ok: true, json: async () => ({}) })]) {
    global.fetch = mock; const res = await run(request()); assert.equal(res.code, 502); assert.equal(res.body.ok, false);
  }
});
test('upstream perimeter rejection provides only a safe browser-fallback category', async () => {
  global.fetch = async () => ({ ok: false, status: 403, json: async () => { throw Error('Private HTML block page'); } });
  const res = await run(request()); assert.equal(res.code, 502);
  assert.equal(res.body.code, 'PROVIDER_HTTP_ERROR'); assert.equal(res.body.providerStatus, 403);
  assert.ok(!JSON.stringify(res.body).includes('Private HTML'));
});
test('cross-origin and cross-site requests cannot send leads', async () => {
  assert.equal((await run(request({}, { origin: 'https://attacker.invalid' }))).code, 403);
  assert.equal((await run(request({}, { 'sec-fetch-site': 'cross-site' }))).code, 403);
  const req = request(); delete req.headers.origin; assert.equal((await run(req)).code, 403); assert.equal(calls.length, 0);
});
test('accepts preview origin only when configured server-side', async () => {
  process.env.VERCEL_URL = 'preview.example.invalid';
  try { assert.equal((await run(request({}, { origin: 'https://preview.example.invalid' }))).code, 200); }
  finally { delete process.env.VERCEL_URL; }
});
test('requires POST, JSON, supported kind and bounded valid fields', async () => {
  const get = request(); get.method = 'GET'; assert.equal((await run(get)).code, 405);
  assert.equal((await run(request({}, { 'content-type': 'text/plain' }))).code, 415);
  for (const body of [{ kind: 'other' }, { email: 'bad' }, { firstName: 'Jane\r\nInjected' }, { message: 'x'.repeat(5001) }, { lastName: null }, { website: 'spam.invalid' }, { website: null }, { requestId: '../../bad' }]) assert.equal((await run(request(body))).code, 400);
  assert.equal((await run(request({ message: 'x'.repeat(20000) }))).code, 413);
  const invalid = request(); invalid.body = '{'; assert.equal((await run(invalid)).code, 400);
  const array = request(); array.body = []; assert.equal((await run(array)).code, 400); assert.equal(calls.length, 0);
});
test('rate limits repeated requests on the same instance', async () => {
  const req = request();
  for (let i = 0; i < 5; i++) { req.body.requestId = 'rate-request-' + String(i).padStart(16, '0'); assert.equal((await run(req)).code, 200); }
  const blocked = await run(req); assert.equal(blocked.code, 429); assert.ok(Number(blocked.headers['Retry-After']) > 0); assert.equal(calls.length, 5);
});
test('duplicate successful request sends once; conflicting payload is rejected', async () => {
  const req = request(); assert.equal((await run(req)).code, 200); assert.equal((await run(req)).code, 200); assert.equal(calls.length, 1);
  req.body.message = 'Different message'; assert.equal((await run(req)).code, 409); assert.equal(calls.length, 1);
});
test('in-flight duplicate cannot send again', async () => {
  let release; global.fetch = () => new Promise(resolve => { release = resolve; });
  const req = request(); const first = run(req); await new Promise(resolve => setImmediate(resolve)); assert.equal((await run(req)).code, 409);
  release({ ok: true, json: async () => ({ success: true }) }); assert.equal((await first).code, 200);
});
test('newsletter is separate and fails honestly without configuration', async () => {
  assert.equal((await run(request({ kind: 'newsletter' }))).code, 503); assert.equal(calls.length, 0);
});
test('newsletter requires provider acknowledgement', async () => {
  process.env.NEWSLETTER_FORMSPARK_ID = 'newsletter-test';
  global.fetch = async (url, options) => { calls.push({ url, body: JSON.parse(options.body) }); return { ok: true, json: async () => ({ email: 'jane@example.invalid' }) }; };
  assert.equal((await run(request({ kind: 'newsletter' }))).code, 200); assert.equal(calls[0].url, 'https://submit-form.com/newsletter-test'); assert.deepEqual(calls[0].body, { email: 'jane@example.invalid' });
  global.fetch = async () => ({ ok: true, json: async () => ({}) }); assert.equal((await run(request({ kind: 'newsletter' }))).code, 502);
});
