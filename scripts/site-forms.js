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

  function showSuccessPopup(kind) {
    const existing = document.getElementById('syncrotrex-success-modal');
    if (existing) existing.remove();
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';

    const toast = document.createElement('div');
    toast.id = 'syncrotrex-success-modal';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');

    const bg = isLight ? '#ffffff' : '#0d0d0f';
    const border = isLight ? '#e3ddea' : 'rgb(34, 34, 34)';
    const titleColor = isLight ? '#211a2b' : '#ffffff';
    const subColor = isLight ? '#63596e' : 'rgba(255,255,255,0.6)';
    const closeColor = isLight ? '#63596e' : 'rgba(255,255,255,0.45)';

    toast.style.cssText =
      'position:fixed;right:24px;bottom:80px;z-index:999999;max-width:340px;width:calc(100vw - 48px);' +
      'background:' + bg + ';border:1px solid ' + border + ';border-left:3px solid rgb(129,74,200);' +
      'border-radius:8px;padding:14px 16px;font-family:\'Figtree\',sans-serif;' +
      'box-shadow:0 8px 24px rgba(0,0,0,0.35);display:flex;align-items:flex-start;justify-content:space-between;gap:12px;' +
      'opacity:0;transform:translateY(8px);transition:opacity 0.18s ease,transform 0.18s ease;';

    const title = kind === 'contact' ? 'Message sent' : 'Subscribed';
    const desc = kind === 'contact'
      ? 'We received your inquiry and will reply within 24 hours.'
      : 'You are on the list for Syncrotrex updates.';

    toast.innerHTML =
      '<div style="min-width:0;">' +
        '<div style="font-size:14px;font-weight:600;color:' + titleColor + ';line-height:1.3;margin-bottom:3px;">' + title + '</div>' +
        '<div style="font-size:13px;color:' + subColor + ';line-height:1.4;">' + desc + '</div>' +
      '</div>' +
      '<button id="syncrotrex-success-close" aria-label="Dismiss" style="background:transparent;border:none;color:' + closeColor + ';font-size:16px;line-height:1;padding:2px 4px;cursor:pointer;flex-shrink:0;">&#10005;</button>';

    document.body.appendChild(toast);
    requestAnimationFrame(() => {
      toast.style.opacity = '1';
      toast.style.transform = 'translateY(0)';
    });

    let timer = setTimeout(close, 5000);
    function close() {
      clearTimeout(timer);
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      setTimeout(() => toast.remove(), 180);
    }
    document.getElementById('syncrotrex-success-close').addEventListener('click', close);
  }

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
      const oldStatus = form.querySelector('[data-form-status]');
      if (oldStatus) oldStatus.remove();
      showSuccessPopup(kind);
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
