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

  function showSuccessPopup(kind, firstName) {
    const existing = document.getElementById('syncrotrex-success-modal');
    if (existing) existing.remove();
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';

    const overlay = document.createElement('div');
    overlay.id = 'syncrotrex-success-modal';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'syncrotrex-success-title');

    const bg = isLight
      ? 'radial-gradient(ellipse 70% 45% at 50% 0%, rgba(7,51,125,0.09), transparent), #ffffff'
      : 'radial-gradient(ellipse 70% 45% at 50% 0%, rgba(129,74,200,0.18), transparent), #050507';
    const titleColor = isLight ? '#12213b' : '#ffffff';
    const subColor = isLight ? '#4c5870' : 'rgba(255,255,255,0.68)';
    const iconBg = isLight ? 'rgba(7,51,125,0.08)' : 'rgba(255,255,255,0.04)';
    const iconBorder = isLight ? 'rgba(7,51,125,0.22)' : 'rgba(255,255,255,0.1)';
    const pillBg = isLight ? 'rgba(0,0,0,0.03)' : 'rgba(255,255,255,0.03)';
    const pillBorder = isLight ? '#d9e0eb' : 'rgba(255,255,255,0.12)';
    const pillColor = isLight ? '#12213b' : 'rgba(255,255,255,0.85)';

    overlay.style.cssText =
      'position:fixed;inset:0;background:' + bg + ';z-index:999999;display:flex;align-items:center;justify-content:center;' +
      'padding:24px;opacity:0;transition:opacity 0.22s ease;font-family:\'Figtree\',sans-serif;';

    const safeName = (firstName || '').replace(/[<>&"']/g, '').trim();
    const title = kind === 'contact'
      ? (safeName ? 'Thanks ' + safeName + ', we\'ve<br>got your details.' : 'Thanks, we\'ve<br>got your details.')
      : 'You\'re on the list.';
    const desc = kind === 'contact'
      ? 'Our team will review what you\'re looking to build and reach out personally within 24 hours.'
      : 'We\'ll keep you posted with Syncrotrex updates, launches, and insights.';

    overlay.innerHTML =
      '<style>' +
        '@keyframes stxPopIn{0%{opacity:0;transform:scale(0.8)}70%{transform:scale(1.06)}100%{opacity:1;transform:scale(1)}}' +
        '@keyframes stxDrawTick{0%{stroke-dashoffset:28}100%{stroke-dashoffset:0}}' +
        '.stx-tick-box{animation:stxPopIn 0.4s cubic-bezier(0.22,1,0.36,1) forwards}' +
        '.stx-tick-path{stroke-dasharray:28;stroke-dashoffset:28;animation:stxDrawTick 0.45s cubic-bezier(0.22,1,0.36,1) 0.16s forwards}' +
        '@media(prefers-reduced-motion:reduce){.stx-tick-box,.stx-tick-path{animation:none;stroke-dashoffset:0;opacity:1}}' +
      '</style>' +
      '<canvas id="syncrotrex-success-stars" aria-hidden="true" style="position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:0;"></canvas>' +
      '<button id="syncrotrex-success-close" aria-label="Close" style="position:fixed;top:24px;right:24px;z-index:2;background:transparent;border:1px solid ' + pillBorder + ';color:' + subColor + ';font-size:15px;cursor:pointer;line-height:1;width:36px;height:36px;border-radius:8px;display:flex;align-items:center;justify-content:center;">&#10005;</button>' +
      '<div id="syncrotrex-success-box" style="position:relative;z-index:1;width:100%;max-width:520px;text-align:center;transform:translateY(10px);transition:transform 0.22s ease;">' +
        '<div class="stx-tick-box" style="width:44px;height:44px;margin:0 auto 24px;border-radius:11px;background:' + iconBg + ';border:1px solid ' + iconBorder + ';display:flex;align-items:center;justify-content:center;color:' + (isLight ? '#07337d' : '#9d7af0') + ';">' +
          '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline class="stx-tick-path" points="20 6 9 17 4 12"></polyline></svg>' +
        '</div>' +
        '<h2 id="syncrotrex-success-title" style="margin:0 0 16px;font-size:clamp(28px,5vw,40px);font-weight:700;letter-spacing:-0.03em;line-height:1.12;color:' + titleColor + ';">' + title + '</h2>' +
        '<p style="margin:0 auto 28px;max-width:440px;font-size:15px;line-height:1.6;color:' + subColor + ';">' + desc + '</p>' +
        '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:10px;">' +
          '<a href="mailto:support@syncrotrex.com" style="display:inline-flex;align-items:center;gap:8px;background:' + pillBg + ';border:1px solid ' + pillBorder + ';color:' + pillColor + ';text-decoration:none;font-size:13px;font-weight:500;padding:10px 18px;border-radius:8px;">' +
            '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>' +
            '<span>support@syncrotrex.com</span>' +
          '</a>' +
          '<a href="/#services" id="syncrotrex-success-done" style="display:inline-flex;align-items:center;background:' + pillBg + ';border:1px solid ' + pillBorder + ';color:' + pillColor + ';text-decoration:none;font-size:13px;font-weight:500;padding:10px 18px;border-radius:8px;">See what we\'ve built</a>' +
        '</div>' +
      '</div>';

    document.body.appendChild(overlay);
    requestAnimationFrame(() => {
      overlay.style.opacity = '1';
      const box = document.getElementById('syncrotrex-success-box');
      if (box) box.style.transform = 'translateY(0)';
    });

    // Subtle starry background matching homepage particle aesthetic
    const canvas = document.getElementById('syncrotrex-success-stars');
    const ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
    let rafId = 0;
    if (ctx) {
      const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const resize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
      resize();
      window.addEventListener('resize', resize);
      const stars = Array.from({ length: 70 }, () => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: Math.random() * 1.3 + 0.4,
        a: Math.random() * 0.55 + 0.15,
        vy: -(Math.random() * 0.22 + 0.06),
        purple: Math.random() < 0.28,
      }));
      const draw = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        for (const s of stars) {
          if (!reduced) {
            s.y += s.vy;
            if (s.y < -4) { s.y = canvas.height + 4; s.x = Math.random() * canvas.width; }
          }
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fillStyle = s.purple
            ? (isLight ? 'rgba(7,51,125,' + s.a + ')' : 'rgba(201,110,240,' + s.a + ')')
            : (isLight ? 'rgba(18,33,59,' + (s.a * 0.45) + ')' : 'rgba(255,255,255,' + s.a + ')');
          ctx.fill();
        }
        if (!reduced) rafId = requestAnimationFrame(draw);
      };
      draw();
    }

    function close() {
      if (rafId) cancelAnimationFrame(rafId);
      overlay.style.opacity = '0';
      const box = document.getElementById('syncrotrex-success-box');
      if (box) box.style.transform = 'translateY(10px)';
      setTimeout(() => overlay.remove(), 220);
      document.removeEventListener('keydown', onKey);
    }
    function onKey(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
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
      showSuccessPopup(kind, payload.firstName);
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
