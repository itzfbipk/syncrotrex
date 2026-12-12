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
    overlay.style.cssText =
      'position:fixed;inset:0;background:rgba(0,0,0,0.68);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);' +
      'z-index:999999;display:flex;align-items:center;justify-content:center;padding:20px;opacity:0;transition:opacity 0.18s ease;';

    const bg = isLight ? '#ffffff' : '#0d0d0f';
    const border = isLight ? '#e3ddea' : 'rgb(34, 34, 34)';
    const titleColor = isLight ? '#211a2b' : '#ffffff';
    const subColor = isLight ? '#63596e' : 'rgba(255,255,255,0.65)';
    const mutedColor = isLight ? '#756a80' : 'rgba(255,255,255,0.45)';
    const shadow = isLight ? '0 20px 50px rgba(48,28,80,0.16)' : '0 20px 50px rgba(0,0,0,0.75)';

    const label = kind === 'contact' ? 'INQUIRY RECEIVED' : 'NEWSLETTER';
    const title = kind === 'contact' ? 'Your message has been sent.' : 'You are subscribed.';
    const desc = kind === 'contact'
      ? 'Thank you for reaching out to Syncrotrex. Our team has received your details and will get back to you within 24 hours.'
      : 'Thank you for subscribing. You will receive Syncrotrex updates directly in your inbox.';

    overlay.innerHTML =
      '<div id="syncrotrex-success-box" style="background:' + bg + ';border:1px solid ' + border + ';border-top:3px solid rgb(129,74,200);border-radius:10px;box-shadow:' + shadow + ';width:100%;max-width:440px;padding:28px 28px 24px;position:relative;font-family:\'Figtree\',sans-serif;color:' + titleColor + ';text-align:left;transform:translateY(8px);transition:transform 0.18s ease;">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">' +
          '<span style="font-size:11px;font-weight:600;letter-spacing:0.08em;color:#a878e4;">' + label + '</span>' +
          '<button id="syncrotrex-success-close" aria-label="Close" style="background:transparent;border:none;color:' + mutedColor + ';font-size:16px;cursor:pointer;line-height:1;padding:4px 6px;border-radius:4px;">&#10005;</button>' +
        '</div>' +
        '<h3 id="syncrotrex-success-title" style="margin:0 0 10px;font-size:21px;font-weight:600;letter-spacing:-0.02em;line-height:1.25;color:' + titleColor + ';">' + title + '</h3>' +
        '<p style="margin:0 0 22px;font-size:14px;line-height:1.55;color:' + subColor + ';">' + desc + '</p>' +
        '<div style="display:flex;align-items:center;justify-content:flex-end;">' +
          '<button id="syncrotrex-success-done" style="background:rgb(129,74,200);color:#ffffff;border:1px solid rgba(255,255,255,0.12);border-radius:6px;padding:10px 20px;font-size:14px;font-weight:600;font-family:\'Figtree\',sans-serif;cursor:pointer;">Close</button>' +
        '</div>' +
      '</div>';

    document.body.appendChild(overlay);
    requestAnimationFrame(() => {
      overlay.style.opacity = '1';
      const box = document.getElementById('syncrotrex-success-box');
      if (box) box.style.transform = 'translateY(0)';
    });

    function close() {
      overlay.style.opacity = '0';
      const box = document.getElementById('syncrotrex-success-box');
      if (box) box.style.transform = 'translateY(8px)';
      setTimeout(() => overlay.remove(), 180);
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
