/* VITA, accueil : le logo est une porte.
   L'arbre est découpé dans un voile blanc posé sur la photo. À l'arrivée, on recule de la photo
   jusqu'au logo ; au défilement, on avance dans le tronc et la photo remplit l'écran. */
(() => {
  'use strict';
  const html = document.documentElement;
  if (html.classList.contains('calme') || !window.gsap || !window.ScrollTrigger) { html.classList.add('calme'); return; }
  gsap.registerPlugin(ScrollTrigger);
  const $ = (s) => document.querySelector(s);
  const vue = $('.hero-vue'), toile = $('.passage'), arbre = $('.arbre'), logo = $('.hero-logo'), fin = $('.hero-fin'), passer = $('.passer');
  const ctx = toile.getContext('2d'), forme = new Path2D($('.arbre-vif').getAttribute('d'));
  const TX = 298, TY = 570, R = 49;             // plus grand cercle plein du tronc
  const lisse = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const etat = { intro: 0, scroll: 0 };
  let W = 0, H = 0, D = 1, k0 = 1, k1 = 1, x0 = 0, y0 = 0, dernier = -1;

  const mesurer = () => {
    const v = vue.getBoundingClientRect(), a = arbre.getBoundingClientRect();
    D = Math.min(2, devicePixelRatio || 1); W = v.width; H = v.height;
    toile.width = Math.round(W * D); toile.height = Math.round(H * D);
    k0 = Math.min(a.width / 600, a.height / 960);
    k1 = Math.hypot(W, H) / 2 / R * 1.08;
    x0 = a.left - v.left + a.width / 2 + (TX - 300) * k0;
    y0 = a.top - v.top + a.height / 2 + (TY - 480) * k0;
    dernier = -1; dessiner();
  };
  const dessiner = () => {
    const p = Math.max(etat.intro, etat.scroll);
    if (p === dernier) return;
    dernier = p;
    // Zoom régulier à l'œil : l'échelle est multipliée, pas additionnée.
    const k = k0 * (k1 / k0) ** p, c = lisse(0, 0.6, p), x = x0 + (W / 2 - x0) * c, y = y0 + (H / 2 - y0) * c;
    const poser = (dx, dy) => ctx.setTransform(k * D, 0, 0, k * D, (x + (dx - TX) * k) * D, (y + (dy - TY) * k) * D);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, toile.width, toile.height);
    if (p < 0.999) {
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, toile.width, toile.height);
      const ombre = 1 - lisse(0, 0.35, p);
      if (ombre > 0) { ctx.globalAlpha = ombre; ctx.fillStyle = '#C6C6C6'; poser(-26, 15); ctx.fill(forme); ctx.globalAlpha = 1; }
      poser(0, 0);
      ctx.globalCompositeOperation = 'destination-out'; ctx.fill(forme);
      const encre = 1 - lisse(0.04, 0.5, p);           // l'arbre noir devient transparent
      if (encre > 0) { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = encre; ctx.fillStyle = '#262626'; ctx.fill(forme); ctx.globalAlpha = 1; }
    }
    const o = 1 - lisse(0, 0.16, p), f = etat.intro > 0 ? 0 : lisse(0.82, 1, p);
    logo.style.opacity = o; logo.style.visibility = o ? '' : 'hidden';
    fin.style.opacity = f; fin.style.visibility = f ? '' : 'hidden';
  };

  const voir = (() => { try { return !sessionStorage.getItem('vita-vu'); } catch { return true; } })() && scrollY < 40 && !location.hash;
  etat.intro = voir ? 1 : 0;
  mesurer();
  new ResizeObserver(mesurer).observe(vue);
  gsap.to(etat, { scroll: 1, ease: 'none', onUpdate: dessiner, scrollTrigger: { trigger: '.hero', start: 0, end: () => innerHeight * 0.9, scrub: 0.35, invalidateOnRefresh: true } });

  if (!voir) return;
  try { sessionStorage.setItem('vita-vu', '1'); } catch { /* tant pis : l'intro rejouera */ }
  passer.hidden = false;
  const finir = () => { recul.kill(); etat.intro = 0; dessiner(); passer.remove(); removeEventListener('wheel', finir); removeEventListener('touchmove', finir); removeEventListener('keydown', clavier); };
  const clavier = (e) => { if (['ArrowDown', 'PageDown', ' ', 'End', 'Escape'].includes(e.key) && e.target !== passer) finir(); };
  const recul = gsap.to(etat, { intro: 0, duration: 1.8, delay: 0.25, ease: 'power2.inOut', paused: true, onUpdate: dessiner, onComplete: finir });
  passer.addEventListener('click', finir);
  addEventListener('wheel', finir, { passive: true }); addEventListener('touchmove', finir, { passive: true }); addEventListener('keydown', clavier);
  // On attend la photo, mais jamais plus de 0,4 s.
  Promise.race([$('.hero-entree img').decode().catch(() => {}), new Promise((r) => setTimeout(r, 400))]).then(() => recul.play());
})();
