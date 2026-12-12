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
    const overlay = document.createElement('div');
    overlay.id = 'syncrotrex-success-modal';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'syncrotrex-success-title');
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.72);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);z-index:999999;display:flex;align-items:center;justify-content:center;padding:20px;opacity:0;transition:opacity 0.2s ease;';

    const boxBg = isLight ? '#ffffff' : '#0f0f12';
    const boxBorder = isLight ? '#e3ddea' : 'rgba(255,255,255,0.12)';
    const boxShadow = isLight ? '0 24px 60px rgba(48,28,80,0.18)' : '0 24px 60px rgba(0,0,0,0.85),0 0 35px rgba(129,74,200,0.28)';
    const titleColor = isLight ? '#211a2b' : '#ffffff';
    const subColor = isLight ? '#63596e' : 'rgba(255,255,255,0.68)';
    const closeColor = isLight ? '#63596e' : 'rgba(255,255,255,0.5)';

    const title = kind === 'contact' ? 'Message Sent' : 'You are Subscribed';
    const desc = kind === 'contact'
      ? 'Thanks for reaching out. Our team has received your inquiry and will reply within 24 hours.'
      : 'Thanks for subscribing to Syncrotrex updates. We will keep you posted.';

    overlay.innerHTML =
      '<div id="syncrotrex-success-box" style="background:' + boxBg + ';border:1px solid ' + boxBorder + ';border-radius:14px;box-shadow:' + boxShadow + ';width:100%;max-width:420px;padding:30px 28px 26px;position:relative;font-family:\'Figtree\',sans-serif;color:' + titleColor + ';text-align:center;transform:scale(0.95);transition:transform 0.2s ease;">' +
        '<button id="syncrotrex-success-close" aria-label="Close" style="position:absolute;top:16px;right:16px;background:transparent;border:none;color:' + closeColor + ';font-size:18px;cursor:pointer;line-height:1;padding:4px 8px;border-radius:6px;">&#10005;</button>' +
        '<div style="width:52px;height:52px;margin:0 auto 18px;border-radius:50%;background:rgba(129,74,200,0.16);border:1px solid rgba(189,78,255,0.4);display:flex;align-items:center;justify-content:center;color:#c96ef0;">' +
          '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>' +
        '</div>' +
        '<h3 id="syncrotrex-success-title" style="margin:0 0 8px;font-size:22px;font-weight:700;letter-spacing:-0.02em;color:' + titleColor + ';">' + title + '</h3>' +
        '<p style="margin:0 0 22px;font-size:14px;line-height:1.55;color:' + subColor + ';">' + desc + '</p>' +
        '<button id="syncrotrex-success-done" style="width:100%;background:rgb(129,74,200);color:#ffffff;border:1px solid rgba(255,255,255,0.15);border-radius:8px;padding:12px 20px;font-size:14px;font-weight:600;font-family:\'Figtree\',sans-serif;cursor:pointer;box-shadow:0 4px 16px rgba(129,74,200,0.35);">Done</button>' +
      '</div>';

    document.body.appendChild(overlay);
    requestAnimationFrame(() => {
      overlay.style.opacity = '1';
      const box = document.getElementById('syncrotrex-success-box');
      if (box) box.style.transform = 'scale(1)';
    });

    function close() {
      overlay.style.opacity = '0';
      const box = document.getElementById('syncrotrex-success-box');
      if (box) box.style.transform = 'scale(0.95)';
      setTimeout(() => overlay.remove(), 200);
      document.removeEventListener('keydown', onKey);
    }
    function onKey(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
    document.getElementById('syncrotrex-success-close').addEventListener('click', close);
    document.getElementById('syncrotrex-success-done').addEventListener('click', close);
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
