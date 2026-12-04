(function () {
  'use strict';
  if (window.__syncrotrexForms) return;
  window.__syncrotrexForms = true;
  const states = new WeakMap();

  function labelNewsletter() {
    document.querySelectorAll('input[type="email"][placeholder="name@email.com"]').forEach(input => {
      if (!input.getAttribute('aria-label') && !input.labels?.length) input.setAttribute('aria-label', 'Email address for newsletter signup');
    });
  }
  labelNewsletter();
  let scheduled = false;
  new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => { scheduled = false; labelNewsletter(); });
  }).observe(document.documentElement, { childList: true, subtree: true });

  function status(form, message, error) {
    let node = form.querySelector('[data-form-status]');
    if (!node) {
      node = document.createElement('p');
      node.setAttribute('data-form-status', '');
      node.style.cssText = 'width:100%;margin:12px 0 0;color:inherit;font:inherit;';
      if (!form.querySelector('textarea')) {
        // Newsletter forms use a single flex row. Keep feedback out of its flow.
        node.style.cssText = 'position:absolute;left:0;top:100%;width:100%;margin:8px 0 0;color:inherit;font:inherit;font-size:13px;line-height:1.4;';
      }
      form.appendChild(node);
    }
    node.setAttribute('role', error ? 'alert' : 'status');
    node.setAttribute('aria-live', error ? 'assertive' : 'polite');
    node.textContent = message;
  }

  document.addEventListener('submit', async function (event) {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    const kind = form.querySelector('textarea') ? 'contact' : form.querySelector('input[type="email"]') ? 'newsletter' : null;
    if (!kind) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (states.get(form)?.busy || states.get(form)?.done) return;
    if (!form.reportValidity()) return;
    const fields = Array.from(form.querySelectorAll('input,textarea'));
    const field = (placeholder) => fields.find(input => input.type !== 'email' && (input.placeholder || '').toLowerCase().includes(placeholder))?.value.trim() || '';
    const honeypots = fields.filter(input => input.getAttribute('aria-hidden') === 'true' && input.type !== 'hidden');
    if (honeypots.some(input => input.value.trim())) {
      status(form, 'Unable to submit this form. Please refresh and try again.', true);
      return;
    }
    const payload = { kind, email: form.querySelector('input[type="email"]')?.value.trim() || '', website: '' };
    if (kind === 'contact') Object.assign(payload, { firstName: field('jane'), lastName: field('smith'), phone: field('+1'), message: form.querySelector('textarea').value.trim() });
    const fingerprint = JSON.stringify(payload);
    const prior = states.get(form);
    const state = { busy: true, fingerprint, requestId: prior?.fingerprint === fingerprint ? prior.requestId : crypto.randomUUID() };
    states.set(form, state);
    payload.requestId = state.requestId;
    const buttons = Array.from(form.querySelectorAll('button[type="submit"],input[type="submit"],button:not([type])'));
    const original = buttons.map(button => ({ button, disabled: button.disabled, value: button.value, text: button.textContent }));
    form.setAttribute('aria-busy', 'true');
    buttons.forEach(button => { button.disabled = true; if (button.tagName === 'INPUT') button.value = 'Sending...'; });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      let response = await fetch('/api/forms', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: controller.signal });
      let result = await response.json();
      if (kind === 'contact' && response.status === 502 && result.code === 'PROVIDER_HTTP_ERROR' && result.providerStatus === 403) {
        // FormSubmit's perimeter can reject datacenter requests. Only after the
        // server has validated this submission and confirmed an upstream 403,
        // use its documented public AJAX endpoint from the visitor's browser.
        // This endpoint contains the agency's public email, never a secret.
        response = await fetch('https://formsubmit.co/ajax/support@syncrotrex.com', {
          method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ 'First Name': payload.firstName, 'Last Name': payload.lastName,
            Email: payload.email, Phone: payload.phone, Message: payload.message,
            _subject: 'New Syncrotrex website inquiry', _replyto: payload.email, _template: 'table',
            _captcha: 'false', _url: 'https://www.syncrotrex.com/contact/' }),
          signal: controller.signal,
        });
        const delivered = await response.json();
        result = { ok: delivered.success === true || delivered.success === 'true', error: 'We could not confirm delivery. Please retry or email support@syncrotrex.com.' };
      }
      if (!response.ok || result.ok !== true) throw new Error(result.error || 'Unable to send. Please try again.');
      state.done = true;
      form.reset();
      status(form, kind === 'contact' ? 'Message sent successfully! We will get back to you shortly.' : 'Thank you! Your signup request was received.', false);
    } catch (error) {
      const message = error.name === 'AbortError' ? 'Delivery could not be confirmed. Please try again or email support@syncrotrex.com.'
        : error instanceof TypeError || error instanceof SyntaxError ? 'Unable to connect. Please try again or email support@syncrotrex.com.' : error.message;
      status(form, message, true);
    } finally {
      clearTimeout(timer);
      state.busy = false;
      form.removeAttribute('aria-busy');
      original.forEach(({ button, disabled, value }) => { button.disabled = state.done || disabled; if (button.tagName === 'INPUT') button.value = value; });
    }
  }, true);
})();
