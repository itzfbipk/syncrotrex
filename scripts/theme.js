(function () {
  'use strict';
  if (document.getElementById('syncrotrex-theme-toggle')) return;
  const root = document.documentElement;
  if (typeof Image === 'function') {
    let loaded = 0;
    for (const source of ['/images/syncrotrex-horizontal.svg', '/images/syncrotrex-mobile.svg',
      '/images/syncrotrex-logo-horizontal-darkmode.png']) {
      const logo = new Image();
      logo.onload = () => {
        if (++loaded === 3) root.setAttribute('data-theme-logo-ready', 'true');
      };
      logo.src = source;
    }
  }
  const button = document.createElement('button');
  button.id = 'syncrotrex-theme-toggle';
  button.type = 'button';
  const icon = document.createElement('span');
  icon.setAttribute('aria-hidden', 'true');
  const label = document.createElement('span');
  button.append(icon, label);
  const inspected = new WeakSet();
  function channels(value) {
    const numbers = value.match(/[\d.]+/g);
    return numbers && numbers.length >= 3 ? numbers.map(Number) : null;
  }
  function onAccent(element) {
    for (let node = element; node && node !== document.body; node = node.parentElement) {
      const color = channels(getComputedStyle(node).backgroundColor);
      if (color && (color[3] === undefined || color[3] > .8)) {
        return Math.max(...color.slice(0, 3)) - Math.min(...color.slice(0, 3)) > 40;
      }
    }
    return false;
  }
  function adaptIllustrations(container) {
    if (root.getAttribute('data-theme') !== 'light') return;
    const nodes = container.querySelectorAll ? [container, ...container.querySelectorAll('div,span,a,button,section,nav,footer,h1,h2,h3,h4,h5,h6,p,strong,b,li,label')] : [];
    const updates = [];
    for (const node of nodes) {
      if (!(node instanceof HTMLElement) || node === document.body || inspected.has(node) || node.closest('#syncrotrex-theme-toggle') || node.closest('#light-home')) continue;
      inspected.add(node);
      const style = getComputedStyle(node);
      const bg = channels(style.backgroundColor);
      if (node.id !== 'syncrotrex-email-modal' && bg && (bg[3] === undefined || bg[3] > .1) && Math.max(...bg.slice(0, 3)) < 85 && Math.max(...bg.slice(0, 3)) - Math.min(...bg.slice(0, 3)) < 20) {
        updates.push(() => node.setAttribute('data-theme-surface', 'soft'));
      }
      const fg = channels(style.color);
      if (node.childElementCount === 0 && fg && Math.min(...fg.slice(0, 3)) > 160 && Math.max(...fg.slice(0, 3)) - Math.min(...fg.slice(0, 3)) < 25 && !onAccent(node)) {
        updates.push(() => node.setAttribute('data-theme-ink', 'true'));
      } else if (node.childElementCount === 0 && fg && (.2126 * fg[0] + .7152 * fg[1] + .0722 * fg[2]) / 255 > .6 && !onAccent(node)) {
        const color = style.color;
        updates.push(() => { node.style.setProperty('--theme-original-color', color); node.setAttribute('data-theme-bright', 'true'); });
      }
    }
    // Batch writes after reads so adapting illustration colors does not force a
    // fresh style calculation for each node. Dark mode never runs this scan.
    updates.forEach(update => update());
  }
  const sun = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>';
  const moon = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20.9 13.1A9 9 0 0 1 10.9 3.1 9 9 0 1 0 20.9 13.1Z"/></svg>';
  function refresh() {
    const light = root.getAttribute('data-theme') === 'light';
    const action = light ? 'Switch to dark mode' : 'Switch to light mode';
    button.setAttribute('aria-label', action);
    button.setAttribute('title', action);
    button.setAttribute('aria-pressed', String(light));
    icon.innerHTML = light ? moon : sun;
    label.textContent = light ? 'Dark' : 'Light';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = light ? '#faf9fc' : '#000000';
    if (light) requestAnimationFrame(() => adaptIllustrations(document.body));
  }
  button.addEventListener('click', function () {
    const theme = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    root.setAttribute('data-theme', theme);
    try { localStorage.setItem('syncrotrex-theme', theme); } catch (_) {}
    refresh();
  });
  window.addEventListener('storage', function (event) {
    if (event.key !== 'syncrotrex-theme') return;
    root.setAttribute('data-theme', event.newValue === 'dark' ? 'dark' : 'light');
    refresh();
  });
  document.body.appendChild(button);
  const whatsapp = document.createElement('a');
  whatsapp.className = 'syncrotrex-whatsapp';
  whatsapp.href = 'https://wa.me/923206489293?text=' + encodeURIComponent('Hi Syncrotrex! I would like to enquire about your services.');
  whatsapp.target = '_blank';
  whatsapp.rel = 'noopener noreferrer';
  whatsapp.setAttribute('aria-label', 'Chat with Syncrotrex on WhatsApp (opens in a new tab)');
  whatsapp.title = 'Chat on WhatsApp';
  whatsapp.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M20.5 3.5A11.8 11.8 0 0 0 1.9 17.7L.3 23.6l6.1-1.6A11.8 11.8 0 0 0 20.5 3.5ZM12 21a9.7 9.7 0 0 1-4.9-1.3l-.4-.2-3.6.9 1-3.5-.3-.5A9.8 9.8 0 1 1 12 21Zm5.4-7.3c-.3-.1-1.7-.8-2-.9-.3-.1-.5-.1-.7.2l-.9 1.1c-.2.2-.4.2-.7.1-1.7-.8-2.9-1.8-3.9-3.5-.3-.5.3-.5.8-1.6.1-.2.1-.4 0-.6l-.9-2.1c-.2-.5-.5-.5-.7-.5h-.6c-.3 0-.7.1-1 .5-.4.4-1.3 1.3-1.3 3.1s1.3 3.5 1.5 3.7c.2.3 2.6 4 6.4 5.6 2.4 1 3.4 1.1 4.6.9 1.4-.2 2.2-1 2.5-1.8.3-.8.3-1.5.2-1.7-.2-.2-.5-.3-.8-.4Z" transform="translate(1 1) scale(.92)"/></svg>';
  document.body.appendChild(whatsapp);
  const lightMenu = document.querySelector('#light-home .lh-mobile-menu');
  if (lightMenu?.tagName === 'DETAILS') {
    lightMenu.addEventListener('click', event => {
      if (event.target.closest('nav a')) lightMenu.open = false;
    });
    button.addEventListener('click', () => { lightMenu.open = false; });
  }
  function addSocialMediaNavLink() {
    for (const links of document.querySelectorAll('nav [data-framer-name="Links"]')) {
      if (links.querySelector('a[href="/social-media-marketing/"]')) continue;
      const blog = [...links.querySelectorAll('a')].find(link => link.textContent.trim() === 'Blog');
      if (!blog) continue;
      const item = blog.parentElement === links ? blog : blog.parentElement;
      const copy = item.cloneNode(true);
      const social = copy.matches('a') ? copy : copy.querySelector('a');
      social.href = '/social-media-marketing/';
      social.setAttribute('data-framer-name', 'Social Media Marketing');
      social.removeAttribute('data-framer-page-link-current');
      const label = social.querySelector('p');
      if (label) label.textContent = 'Social Media Marketing';
      const inner = social.querySelector('[data-framer-name]');
      if (inner) inner.setAttribute('data-framer-name', 'Social Media Marketing');
      item.after(copy);
    }
  }
  addSocialMediaNavLink();
  document.addEventListener('click', function (event) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest?.('nav a[href="/social-media-marketing/"]');
    if (!link) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    window.location.assign(link.href);
  }, true);
  const pending = new Set();
  let scheduled = false;
  new MutationObserver(records => {
    if (records.some(record => record.target.closest?.('nav') || [...record.addedNodes].some(node => node.nodeType === 1 && (node.matches?.('nav') || node.querySelector?.('nav'))))) {
      addSocialMediaNavLink();
    }
    if (root.getAttribute('data-theme') !== 'light') return;
    for (const record of records) for (const node of record.addedNodes) if (node.nodeType === 1) pending.add(node);
    if (scheduled || !pending.size) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      for (const node of pending) if (node.isConnected) adaptIllustrations(node);
      pending.clear();
    });
  }).observe(document.body, { childList: true, subtree: true });
  refresh();
})();
