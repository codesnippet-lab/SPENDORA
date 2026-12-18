import { formatCurrency } from './constants.js';

/**
 * Animates a numeric KPI element from 0 (or previous value) to target smoothly.
 */
export function animateCurrencyCounter(el, targetValue, currencySymbol, duration = 620) {
  if (!el) return;
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const startValue = Number(el.dataset.currentValue || 0);
  const endValue = Number(targetValue) || 0;
  el.dataset.currentValue = String(endValue);

  if (prefersReduced || Math.abs(endValue - startValue) < 0.01) {
    el.textContent = formatCurrency(endValue, currencySymbol);
    return;
  }

  const startTime = performance.now();
  function step(now) {
    const t = Math.min((now - startTime) / duration, 1);
    const eased = 1 - Math.pow(1 - t, 3);
    const val = startValue + (endValue - startValue) * eased;
    el.textContent = formatCurrency(val, currencySymbol);
    if (t < 1) {
      requestAnimationFrame(step);
    } else {
      el.textContent = formatCurrency(endValue, currencySymbol);
    }
  }
  requestAnimationFrame(step);
}

/**
 * Adds subtle 3D perspective tilt to .tilt-card elements.
 */
export function initTiltCards() {
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) return;

  const cards = document.querySelectorAll('.tilt-card');
  cards.forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const rect = card.getBoundingClientRect();
      const x = (e.clientX - rect.left) / Math.max(rect.width, 1);
      const y = (e.clientY - rect.top) / Math.max(rect.height, 1);
      const rotateY = (x - 0.5) * 7.5;
      const rotateX = (0.5 - y) * 7.5;
      card.style.transform = `perspective(900px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateY(-2px)`;
    });

    card.addEventListener('pointerleave', () => {
      card.style.transform = '';
    });
  });
}

/**
 * Adds gentle magnetic pull to primary action buttons.
 */
export function initMagneticButtons() {
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) return;

  document.querySelectorAll('.magnetic-btn').forEach((btn) => {
    btn.addEventListener('pointermove', (e) => {
      const rect = btn.getBoundingClientRect();
      const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.14;
      const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.18;
      btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
    });

    btn.addEventListener('pointerleave', () => {
      btn.style.transform = '';
    });
  });
}

/**
 * Depth-based pointer parallax on ambient background gradient orbs.
 */
export function initAmbientParallax() {
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) return;

  const orbs = document.querySelectorAll('[data-parallax]');
  if (!orbs.length) return;

  window.addEventListener('pointermove', (e) => {
    const cx = e.clientX - window.innerWidth / 2;
    const cy = e.clientY - window.innerHeight / 2;
    orbs.forEach((orb) => {
      const factor = Number(orb.getAttribute('data-parallax') || 0.02);
      orb.style.transform = `translate3d(${(cx * factor).toFixed(1)}px, ${(cy * factor).toFixed(1)}px, 0)`;
    });
  });
}

/**
 * Subtle ambient particle field canvas in the background.
 */
export function initBackgroundParticles() {
  const canvas = document.getElementById('bg-particles-canvas');
  if (!canvas) return () => {};
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let width = 0;
  let height = 0;
  let rafId = 0;

  const dots = Array.from({ length: 38 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 0.8 + Math.random() * 1.6,
    vx: (Math.random() - 0.5) * 0.00018,
    vy: (Math.random() - 0.5) * 0.00018,
    alpha: 0.16 + Math.random() * 0.34,
  }));

  function resize() {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener('resize', resize);

  function renderFrame() {
    ctx.clearRect(0, 0, width, height);
    const isLight = document.documentElement.classList.contains('light');
    const dotColor = isLight ? '4, 120, 87' : '110, 231, 183';

    for (const d of dots) {
      if (!prefersReduced) {
        d.x += d.vx;
        d.y += d.vy;
        if (d.x < 0) d.x = 1;
        if (d.x > 1) d.x = 0;
        if (d.y < 0) d.y = 1;
        if (d.y > 1) d.y = 0;
      }
      ctx.beginPath();
      ctx.arc(d.x * width, d.y * height, d.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${dotColor}, ${d.alpha})`;
      ctx.fill();
    }

    if (!prefersReduced) {
      rafId = requestAnimationFrame(renderFrame);
    }
  }

  renderFrame();

  return () => {
    cancelAnimationFrame(rafId);
    window.removeEventListener('resize', resize);
  };
}
