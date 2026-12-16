const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../scripts/site-forms.js'), 'utf8');
async function submit(apiResult, providerResult) {
  let listener; const calls = [];
  const fields = [
    { placeholder: 'Jane', type: 'text', value: 'Jane' }, { placeholder: 'Smith', type: 'text', value: 'Smith' },
    { placeholder: 'Jane@mail.com', type: 'email', value: 'jane@example.invalid' },
    { placeholder: '+1', type: 'tel', value: '123456' }, { placeholder: 'Message', type: 'textarea', value: 'A project enquiry' },
  ].map(f => ({ ...f, getAttribute: () => null }));
  const button = { tagName: 'BUTTON', disabled: false, value: '', textContent: 'Submit' };
  class Form {
    reportValidity() { return true; }
    querySelector(s) { return s === 'textarea' ? fields[4] : s === 'input[type="email"]' ? fields[2] : s === '[data-form-status]' ? this.status : null; }
    querySelectorAll(s) { return s === 'input,textarea' ? fields : [button]; }
    setAttribute() {} removeAttribute() {}
    appendChild(node) { this.status = node; }
    reset() { fields.forEach(f => { f.value = ''; }); }
  }
  const form = new Form();
  const document = { documentElement: { getAttribute: () => 'light' }, body: { appendChild(node) { this.modal = node; } },
    getElementById: id => id === 'syncrotrex-success-close' ? { addEventListener() {} } : null,
    querySelectorAll: () => [], addEventListener: (_, fn) => { listener = fn; },
    createElement: () => ({ style: {}, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } }) };
  const context = { window: {}, document,
    MutationObserver: class { observe() {} }, requestAnimationFrame: fn => fn(), HTMLFormElement: Form,
    crypto: require('node:crypto').webcrypto, AbortController, setTimeout, clearTimeout,
    fetch: async (url, options) => { calls.push({ url, payload: JSON.parse(options.body) }); const value = calls.length === 1 ? apiResult : providerResult; if (value instanceof Error) throw value; return { status: value.status, ok: value.status >= 200 && value.status < 300, json: async () => value.body }; },
  };
  vm.runInNewContext(source, context);
  await listener({ target: form, preventDefault() {}, stopImmediatePropagation() {} });
  return { calls, form, fields, button, document };
}
const perimeter = { status: 502, body: { ok: false, code: 'PROVIDER_HTTP_ERROR', providerStatus: 403 } };
test('browser fallback only follows confirmed provider perimeter rejection and checks acceptance', async () => {
  const r = await submit(perimeter, { status: 200, body: { success: 'true' } });
  assert.equal(r.calls.length, 2); assert.equal(r.calls[1].url, 'https://formsubmit.co/ajax/support@syncrotrex.com');
  assert.equal(r.calls[1].payload['First Name'], 'Jane'); assert.equal(r.calls[1].payload.Email, 'jane@example.invalid');
  assert.equal(r.document.body.modal.attrs.role, 'dialog'); assert.equal(r.fields[4].value, ''); assert.equal(r.button.disabled, true);
});
test('browser fallback rejection preserves data and enables retry', async () => {
  for (const provider of [{ status: 200, body: { success: 'false' } }, { status: 500, body: { success: 'true' } }, new Error('Provider offline')]) {
    const r = await submit(perimeter, provider); assert.equal(r.form.status.attrs.role, 'alert'); assert.equal(r.fields[4].value, 'A project enquiry'); assert.equal(r.button.disabled, false);
  }
});
test('validation, rate-limit and uncertain delivery failures never trigger a second provider send', async () => {
  for (const api of [{ status: 400, body: { ok: false, error: 'Invalid form' } }, { status: 429, body: { ok: false, error: 'Too many requests' } }, { status: 502, body: { ok: false, code: 'PROVIDER_UNREACHABLE' } }, { status: 502, body: { ok: false, code: 'PROVIDER_HTTP_ERROR', providerStatus: 500 } }]) {
    const r = await submit(api); assert.equal(r.calls.length, 1); assert.equal(r.form.status.attrs.role, 'alert');
  }
});
