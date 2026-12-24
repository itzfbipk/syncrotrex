(function () {
  'use strict';

  const root = document.getElementById('light-home');
  if (!root) return;

  const prefersReduced =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Enable progressive reveal animations only when JS is active.
  if (!prefersReduced) {
    root.classList.add('lh-anim-ready');
  }

  // Sticky header elevation on scroll.
  const header = root.querySelector('.lh-header');
  if (header) {
    const syncHeader = () => {
      header.toggleAttribute('data-scrolled', window.scrollY > 24);
    };
    syncHeader();
    window.addEventListener('scroll', syncHeader, { passive: true });
  }

  // Scroll-to-close mobile menu on Escape.
  const mobileMenu = root.querySelector('.lh-mobile-menu');
  if (mobileMenu) {
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && mobileMenu.open) mobileMenu.open = false;
    });
    document.addEventListener('click', event => {
      if (mobileMenu.open && !mobileMenu.contains(event.target)) {
        mobileMenu.open = false;
      }
    });
  }

  // Reveal elements smoothly as they enter the viewport.
  const revealEls = [...root.querySelectorAll('[data-lh-reveal]')];
  const revealNow = el => el.classList.add('is-visible');

  if (prefersReduced || typeof IntersectionObserver !== 'function') {
    revealEls.forEach(revealNow);
  } else {
    const io = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          revealNow(entry.target);
          io.unobserve(entry.target);
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -36px 0px' }
    );
    revealEls.forEach(el => io.observe(el));

    // Ensure elements already above the fold appear cleanly on first paint.
    requestAnimationFrame(() => {
      const vh = window.innerHeight || 900;
      for (const el of revealEls) {
        const rect = el.getBoundingClientRect();
        if (rect.top < vh * 0.96) {
          revealNow(el);
          io.unobserve(el);
        }
      }
    });
  }

  // Subtle count-up animation for verified metrics.
  const counters = [...root.querySelectorAll('[data-lh-count]')];
  function runCounter(el) {
    if (el.dataset.counted === 'true') return;
    el.dataset.counted = 'true';
    const target = Number(el.dataset.lhCount);
    if (!Number.isFinite(target)) return;
    const suffix = el.dataset.lhSuffix || '';
    const startVal = Number(el.dataset.lhStart || 0);
    if (prefersReduced) {
      el.textContent = String(target) + suffix;
      return;
    }
    const duration = Math.min(1200, Math.max(650, Math.abs(target - startVal) * 40));
    const startTime = performance.now();
    const step = now => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const value = Math.round(startVal + (target - startVal) * eased);
      el.textContent = String(value) + suffix;
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  if (counters.length) {
    if (prefersReduced || typeof IntersectionObserver !== 'function') {
      counters.forEach(runCounter);
    } else {
      const cio = new IntersectionObserver(
        entries => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            runCounter(entry.target);
            cio.unobserve(entry.target);
          }
        },
        { threshold: 0.35 }
      );
      counters.forEach(c => cio.observe(c));
    }
  }

  // Animated progress bar inside the How We Work timeline.
  const approach = root.querySelector('#lh-approach');
  if (approach && !prefersReduced && typeof IntersectionObserver === 'function') {
    const aio = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            approach.classList.add('is-animated');
            aio.unobserve(approach);
          }
        }
      },
      { threshold: 0.25 }
    );
    aio.observe(approach);
  } else if (approach) {
    approach.classList.add('is-animated');
  }

  // Gentle mouse parallax for hero visual on fine-pointer desktop screens.
  const heroVisual = root.querySelector('.lh-hero-visual');
  const hero = root.querySelector('.lh-hero');
  if (
    hero &&
    heroVisual &&
    !prefersReduced &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: fine)').matches
  ) {
    let raf = 0;
    let tx = 0;
    let ty = 0;
    const apply = () => {
      raf = 0;
      heroVisual.style.setProperty('--px', tx.toFixed(2) + 'px');
      heroVisual.style.setProperty('--py', ty.toFixed(2) + 'px');
    };
    hero.addEventListener(
      'pointermove',
      event => {
        const rect = hero.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        tx = ((event.clientX - rect.left) / rect.width - 0.5) * 18;
        ty = ((event.clientY - rect.top) / rect.height - 0.5) * 14;
        if (!raf) raf = requestAnimationFrame(apply);
      },
      { passive: true }
    );
    hero.addEventListener(
      'pointerleave',
      () => {
        tx = 0;
        ty = 0;
        if (!raf) raf = requestAnimationFrame(apply);
      },
      { passive: true }
    );
  }
})();
