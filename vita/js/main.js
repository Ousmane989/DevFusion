/* VITA : des racines à la cime.
   Tout le contenu est dans le HTML ; ce fichier ne fait qu'ajouter le mouvement. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const html = document.documentElement;
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const souris = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const borne = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  // Si l'on change le réglage « animations réduites » en cours de visite, on repart proprement.
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => location.reload());

  /* ---------- formes : feuille et cœur échantillonnés depuis les mêmes courbes que le logo ---------- */
  const bezier = (c, t) => [0, 1].map((i) => (1 - t) ** 3 * c[0][i] + 3 * (1 - t) ** 2 * t * c[1][i] + 3 * (1 - t) * t * t * c[2][i] + t ** 3 * c[3][i]);
  const COEUR_D = [[[0, 606], [45, 560], [200, 528], [200, 667]], [[200, 667], [200, 782], [94, 858], [0, 946]]];
  const coeur = (pas) => {                       // points normalisés, centre (0,0), demi-largeur 1
    const d = COEUR_D.flatMap((c) => Array.from({ length: pas }, (_, i) => bezier(c, i / pas)));
    d.push([0, 946]);
    const g = d.slice(1, -1).reverse().map(([x, y]) => [-x, y]);
    return [...d, ...g].map(([x, y]) => [x / 200, (y - 738) / 200]);
  };

  /* ---------- menu ---------- */
  const menu = $('#menu'), bMenu = $('.menu-bouton'), entete = $('.entete');
  const dehors = [$('main'), $('.pied'), $('.marque')];
  let yEntete = scrollY, lenis = null, ouvert = false, animMenu = null;
  $('.menu-secours').remove();
  bMenu.hidden = false;
  const clipCoeur = (x, y, r) => `polygon(${coeur(14).map(([a, b]) => `${(x + a * r).toFixed(1)}px ${(y + b * r).toFixed(1)}px`).join(',')})`;
  const basculeMenu = (oui, rendFocus = true) => {
    if (oui === ouvert) return;
    ouvert = oui;
    bMenu.setAttribute('aria-expanded', oui);
    $('.menu-libelle').textContent = oui ? 'Fermer' : 'Menu';
    dehors.forEach((e) => { e.inert = oui; });
    html.style.overflow = oui ? 'hidden' : '';
    if (lenis) oui ? lenis.stop() : lenis.start();
    entete.classList.toggle('menu-ouvert', oui);
    accorde();
    if (oui) menu.hidden = false;
    else if (rendFocus) bMenu.focus({ preventScroll: true });
    if (calme) { menu.hidden = !oui; return; }
    const b = bMenu.getBoundingClientRect(), W = innerWidth, H = innerHeight;
    const petit = clipCoeur(b.left + b.width / 2, b.top + b.height / 2, 0.1);
    const grand = clipCoeur(W / 2, H / 2, Math.hypot(W, H) * 1.05);
    const depart = animMenu ? getComputedStyle(menu).clipPath : null;
    if (animMenu) animMenu.cancel();
    animMenu = menu.animate({ clipPath: oui ? [depart || petit, grand] : [depart || grand, petit] }, { duration: oui ? 950 : 650, easing: oui ? 'cubic-bezier(.6,0,.2,1)' : 'cubic-bezier(.5,0,.3,1)', fill: 'both' });
    const a = animMenu;
    a.onfinish = () => { a.cancel(); if (animMenu === a) { animMenu = null; menu.hidden = !ouvert; } };
    if (oui) $$('.lien', menu).forEach((l, i) => l.animate([{ transform: 'translateY(70%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 800, delay: 260 + i * 70, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' }));
  };
  bMenu.addEventListener('click', () => basculeMenu(!ouvert));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && ouvert) basculeMenu(false); });

  /* ---------- en-tête clair sur fond sombre ---------- */
  const sombres = $$('.sombre');
  function accorde() {
    const surNoir = sombres.some((s) => { const r = s.getBoundingClientRect(); return r.top < 42 && r.bottom > 42; });
    entete.classList.toggle('clair', ouvert || surNoir);
    // L'en-tête s'efface en descendant et revient dès que l'on remonte.
    const d = scrollY - yEntete;
    if (Math.abs(d) > 6) { entete.classList.toggle('replie', d > 0 && scrollY > 120 && !ouvert); yEntete = scrollY; }
    if (ouvert) entete.classList.remove('replie');
  }
  addEventListener('scroll', accorde, { passive: true });
  accorde();

  /* ---------- contact : les feuilles forment le cœur ---------- */
  const toile = $('.contact-feuilles'), ctx = toile.getContext('2d'), contact = $('#contact');
  const FEUILLE = new Path2D('M-16 0C-10-10 4-11 16 0C4 11-10 10-16 0Z');
  let pluie = [], tW = 0, tH = 0, chute = { p: calme ? 1 : 0 };
  const prepareChute = () => {
    tW = contact.clientWidth; tH = contact.clientHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    toile.width = tW * dpr; toile.height = tH * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const R = Math.min(tW * 0.435, tH * 0.4, 470), pts = coeur(40), N = tW < 700 ? 64 : 104;
    const cum = [0];
    for (let i = 1; i <= pts.length; i++) { const a = pts[i - 1], b = pts[i % pts.length]; cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const total = cum[pts.length], h = (i) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
    let j = 1;
    pluie = Array.from({ length: N }, (_, i) => {
      const L = (i / N) * total;
      while (cum[j] < L) j++;
      const a = pts[j - 1], b = pts[j % pts.length], t = (L - cum[j - 1]) / (cum[j] - cum[j - 1]);
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), cote = i % 2 ? 1 : -1;
      const s = (tW < 700 ? 0.82 : 1.25) * (0.85 + h(i) * 0.35), e = cote * 7 * s;
      return {
        x: tW / 2 + (a[0] + (b[0] - a[0]) * t) * R - Math.sin(ang) * e, y: tH * 0.5 + (a[1] + (b[1] - a[1]) * t) * R + Math.cos(ang) * e,
        a: ang + cote * 0.55, s, x0: h(i + 300) * tW, y0: -40 - h(i + 500) * tH * 0.35,
        a0: (h(i + 700) - 0.5) * 9, d: h(i + 900), ph: h(i + 1100) * 6.28,
      };
    });
    dessineChute(0);
  };
  const adoucit = (t) => t * t * (3 - 2 * t);
  function dessineChute(temps) {
    ctx.clearRect(0, 0, tW, tH);
    const pos = pluie.map((f) => {
      const q = borne((chute.p * 1.55 - f.d * 0.55)), k = adoucit(q), air = 1 - k;
      return [f.x0 + (f.x - f.x0) * adoucit(borne(q * 1.15 - 0.15)) + Math.sin(q * 9 + f.ph) * 46 * air,
        f.y0 + (f.y - f.y0) * k, f.a + (f.a0 + Math.sin(q * 11 + f.ph) * 0.8) * air + Math.sin(temps * 1.3 + f.ph) * 0.07 * k, f.s];
    });
    for (const [c, o] of [['#C6C6C6', 7], ['#262626', 0]]) {
      ctx.fillStyle = c;
      for (const [x, y, a, s] of pos) { ctx.save(); ctx.translate(x + o, y + o); ctx.rotate(a); ctx.scale(s, s); ctx.fill(FEUILLE); ctx.restore(); }
    }
  }
  prepareChute();
  let largeur = innerWidth;
  new ResizeObserver(() => { if (contact.clientWidth !== tW || contact.clientHeight !== tH) prepareChute(); }).observe(contact);

  /* ---------- ancres ---------- */
  const vaA = (cible, direct) => {
    const y = cible.getBoundingClientRect().top + scrollY;
    if (lenis) lenis.resize();                  // la page a pu s’allonger depuis la dernière mesure
    if (lenis && direct) {                      // saut immédiat : on coupe d'abord l'élan en cours
      const arrete = lenis.isStopped;
      lenis.stop(); scrollTo(0, y);
      if (!arrete) lenis.start();
    } else if (lenis) lenis.scrollTo(y, { duration: 1.6, force: true });
    else scrollTo({ top: y, behavior: calme || direct ? 'auto' : 'smooth' });
  };
  document.addEventListener('click', (e) => {
    const l = e.target.closest('a[href^="#"]');
    if (!l || l.classList.contains('evitement')) return;
    const cible = $(l.getAttribute('href'));
    if (!cible) return;
    e.preventDefault();
    if (ouvert) basculeMenu(false, false);
    if (l.getAttribute('href') !== '#pied') history.replaceState(null, '', l.getAttribute('href'));
    vaA(cible);
    cible.setAttribute('tabindex', '-1');
    cible.style.outline = 'none';
    cible.focus({ preventScroll: true });
  });

  window.VITA_PRET = true;
  if (calme || !window.gsap || !window.ScrollTrigger) { html.classList.remove('js'); chute.p = 1; dessineChute(0); return; }

  /* =====================================================================
     À partir d'ici : version animée
     ===================================================================== */
  html.classList.add('js');            // au cas où la sécurité de 4 s serait passée avant
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });

  if (window.Lenis && souris) {
    lenis = new Lenis({ lerp: 0.11 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
  }

  /* Mise en place des sections longues avant tout calcul de position */
  const histoire = $('#histoire'), collection = $('#collection'), galerie = $('.galerie');
  histoire.classList.add('epinglee');
  const mm = gsap.matchMedia();

  /* ---------- feuilles du logo : éclosion, souffle, réaction au pointeur ---------- */
  const accueil = $('#accueil'), vif = $('.arbre-vif'), ombre = $('.arbre-ombre');
  const feuilles = $$('[data-part=feuilles] path').map((el, i) => {
    const [x, y, a, s] = el.getAttribute('transform').match(/-?[\d.]+/g).map(Number);
    const [mx, my] = el.dataset.c.split(' ').map(Number);
    return { el, x, y, a, s, mx, my, k: 0, rot: 0, v: 0, dx: 0, dy: 0, vx: 0, vy: 0, ph: i * 1.7, actif: true };
  });
  const pose = (f, extra = 0) => f.el.setAttribute('transform', `translate(${(f.x + f.dx).toFixed(1)} ${(f.y + f.dy).toFixed(1)}) rotate(${(f.a + f.rot + extra).toFixed(1)}) scale(${(f.s * f.k).toFixed(3)})`);
  let pointeur = null, accueilVisible = true, introFinie = false;
  const RAYON = 170;
  const versArbre = (x, y) => { const m = vif.getScreenCTM(); if (!m) return null; const p = new DOMPoint(x, y).matrixTransform(m.inverse()); return p; };
  const souffle = (t) => {
    if (!accueilVisible || !introFinie) return;
    for (const f of feuilles) {
      let cr = 0, cx = 0, cy = 0;
      if (pointeur) {
        const ex = f.mx - pointeur.x, ey = f.my - pointeur.y, d = Math.hypot(ex, ey);
        if (d < RAYON) { const g = (1 - d / RAYON) ** 1.4; cx = ex / (d || 1) * g * 20; cy = ey / (d || 1) * g * 20; cr = (ex >= 0 ? 1 : -1) * g * 52; f.actif = true; }
      }
      if (!f.actif && !souris) continue;            // téléphone : seules les feuilles touchées bougent
      f.v = (f.v + (cr - f.rot) * 0.055) * 0.86; f.rot += f.v;
      f.vx = (f.vx + (cx - f.dx) * 0.06) * 0.82; f.dx += f.vx;
      f.vy = (f.vy + (cy - f.dy) * 0.06) * 0.82; f.dy += f.vy;
      if (!pointeur && Math.abs(f.rot) + Math.abs(f.v) + Math.abs(f.dx) + Math.abs(f.dy) < 0.05) { f.rot = f.dx = f.dy = 0; f.actif = false; }
      pose(f, souris ? Math.sin(t * 1.15 + f.ph) * 3.5 : 0);
    }
  };
  gsap.ticker.add(souffle);
  new IntersectionObserver(([e]) => { accueilVisible = e.isIntersecting; }).observe(accueil);

  // Ombre : décalage propre au logo + parallaxe du pointeur et du scroll.
  const om = { x: 0, y: 0, sx: 0, sy: 0, ps: 0, on: 0 };
  // Le décalage du logo (-26, +15) est déjà dans le SVG : l'intro part de zéro, d'où (1 - on).
  const poseOmbre = () => { const k = Math.min(ombre.clientWidth / 600, ombre.clientHeight / 960); gsap.set(ombre, { x: (1 - om.on) * 26 * k + om.sx, y: (om.on - 1) * 15 * k + om.sy + om.ps }); };
  const ombreX = gsap.quickTo(om, 'sx', { duration: 0.9, ease: 'power3', onUpdate: poseOmbre });
  const ombreY = gsap.quickTo(om, 'sy', { duration: 0.9, ease: 'power3', onUpdate: poseOmbre });
  const suit = (x, y) => {
    if (!accueilVisible || !introFinie) return;
    pointeur = versArbre(x, y);
    ombreX((0.5 - x / innerWidth) * 40); ombreY((0.5 - y / innerHeight) * 28);
  };
  const lache = () => { pointeur = null; };
  if (souris) {
    accueil.addEventListener('pointermove', (e) => suit(e.clientX, e.clientY));
    accueil.addEventListener('pointerleave', lache);
  } else {
    for (const ev of ['touchstart', 'touchmove']) accueil.addEventListener(ev, (e) => suit(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
    for (const ev of ['touchend', 'touchcancel']) accueil.addEventListener(ev, lache);
  }

  /* ---------- 1. intro : 2,35 s ---------- */
  const passer = $('.passer');
  const origine = (_, el) => el.dataset.o;
  feuilles.forEach((f) => pose(f));
  const finIntro = () => {
    if (introFinie) return;
    introFinie = true;
    clearTimeout(secours);
    passer.remove();
    $('.coeur-plein').removeAttribute('mask');      // le masque ne sert qu'au tracé
    html.style.overflow = '';
    if (lenis && !ouvert) lenis.start();
    // Respiration : deux calques entiers, donc uniquement du transform composité.
    gsap.to([vif, ombre], { scaleY: 1.014, scaleX: 1.006, duration: 3.2, ease: 'sine.inOut', yoyo: true, repeat: -1 });
    gsap.to(om, { ps: 46, ease: 'none', onUpdate: poseOmbre, scrollTrigger: { trigger: accueil, start: 'top top', end: 'bottom top', scrub: true } });
  };
  const intro = gsap.timeline({ paused: true, onComplete: finIntro });
  const g = (n) => $(`[data-part=${n}]`);
  intro
    .fromTo($$('path', g('coeur')), { strokeDashoffset: 1020 }, { strokeDashoffset: 0, duration: 0.6, ease: 'power2.inOut' }, 0)
    .fromTo(g('tronc'), { scaleY: 0, svgOrigin: '300 612' }, { scaleY: 1, duration: 0.5, ease: 'power2.out' }, 0.45)
    .to(feuilles, { k: 1, duration: 0.3, ease: 'back.out(2)', stagger: 0.02, onUpdate: () => feuilles.forEach((f) => pose(f)) }, 1.25)
    .fromTo(ombre, { opacity: 0 }, { opacity: 1, duration: 0.4, ease: 'none' }, 1.75)
    .to(om, { on: 1, duration: 0.55, ease: 'power3.out', onUpdate: poseOmbre }, 1.75)
    .fromTo('.nom span', { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.4, ease: 'power3.out', stagger: 0.11 }, 1.55)
    .fromTo('.slogan,.appel', { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out' }, 1.95);
  // Chaque morceau de bois pousse depuis son pied, quand la sève l'atteint.
  const seve = (part, debut, duree) => $$('path', g(part)).forEach((p) => {
    const [a, b] = p.dataset.t.split(' ').map(Number);
    intro.fromTo(p, { scale: 0, svgOrigin: p.dataset.o }, { scale: 1, duration: Math.max(0.1, (b - a) * duree), ease: 'power1.out' }, debut + a * duree);
  });
  seve('racines', 0.3, 0.55);
  seve('branches', 0.95, 0.5);
  accueil.classList.remove('attente');
  const termine = () => { intro.progress(1); finIntro(); };
  let secours = 0;
  poseOmbre();
  const direct = scrollY > 40 || location.hash.length > 1;
  if (direct) termine();
  else {
    passer.hidden = false;
    passer.addEventListener('click', termine);
    if (lenis) lenis.stop();
    html.style.overflow = 'hidden';
    intro.play(0);
    secours = setTimeout(termine, 2500);   // appareil lent : jamais plus de 2,5 s
  }

  /* ---------- barre de progression ---------- */
  gsap.to('.progression path', { strokeDashoffset: 0, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } });

  /* ---------- titres : chaque lettre sort de terre ---------- */
  const decoupe = (t) => {
    const mots = t.textContent.trim().split(/\s+/);
    t.setAttribute('aria-label', mots.join(' '));
    t.innerHTML = mots.map((m) => `<span class="m" aria-hidden="true">${[...m].map((c) => `<span class="l"><span>${c}</span></span>`).join('')}</span>`).join(' ');
    return $$('.l>span', t);
  };
  $$('.titre').forEach((t) => {
    if (t.closest('.histoire')) return;
    gsap.from(decoupe(t), { yPercent: 110, duration: 1, ease: 'expo.out', stagger: 0.05, scrollTrigger: { trigger: t, start: 'top 88%' } });
  });

  /* ---------- 3. histoire : descente ---------- */
  const scene = $('.profondeur'), vue = $('.histoire-vue');
  const temps = $$('.temps');
  temps.forEach((p) => {
    const hote = $('.a-completer', p) || p;
    hote.innerHTML = hote.textContent.trim().split(/[ \n]+/).map((m) => `<span class="mot">${m.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</span>`).join(' ');
  });
  gsap.fromTo(scene, { xPercent: -50, x: 0, y: 0 }, { y: () => vue.clientHeight - scene.getBoundingClientRect().height, ease: 'none', scrollTrigger: { trigger: histoire, start: 'top top', end: 'bottom bottom', scrub: true, invalidateOnRefresh: true } });
  const pousse = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: histoire, start: 'top 80%', end: 'bottom bottom', scrub: true } });
  $$('path', scene).forEach((p) => {
    const [a, b] = p.dataset.y.split(' ').map((v) => v / 3000);
    gsap.set(p, { strokeDasharray: '1000 1100', strokeDashoffset: 1020 });
    pousse.to(p, { strokeDashoffset: 0, duration: Math.max(0.03, b - a) }, a);
  });
  pousse.to({}, { duration: 0.01 }, 0.99);
  const lettres = decoupe($('#t-histoire'));
  gsap.from(lettres, { yPercent: 110, duration: 1, ease: 'expo.out', stagger: 0.03, scrollTrigger: { trigger: histoire, start: 'top 45%' } });
  const recit = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: histoire, start: 'top top', end: 'bottom bottom', scrub: 0.4 } });
  recit.to('#t-histoire', { opacity: 0, y: -60, duration: 0.07 }, 0.07);
  const part = 0.86 / temps.length;
  temps.forEach((p, i) => {
    const d = 0.13 + i * part, mots = $$('.mot', p);
    recit.fromTo(p, { autoAlpha: 0, y: 50 }, { autoAlpha: 1, y: 0, duration: 0.05 }, d);
    recit.to(mots, { opacity: 1, duration: 0.03, stagger: (part * 0.55) / mots.length }, d + 0.03);
    if (i < temps.length - 1) recit.to(p, { autoAlpha: 0, y: -50, duration: 0.05 }, d + part - 0.05);
  });
  recit.to({}, { duration: 0.01 }, 0.99);

  /* ---------- 4. collection ---------- */
  mm.add('(min-width: 900px) and (min-height: 560px) and (hover: hover)', () => {
    collection.classList.add('horizontale');
    galerie.removeAttribute('tabindex');
    galerie.scrollLeft = 0;
    const course = () => Math.max(0, galerie.scrollWidth - innerWidth);
    const regle = () => { collection.style.height = `${course() + innerHeight}px`; };
    regle();
    ScrollTrigger.addEventListener('refreshInit', regle);
    gsap.fromTo(galerie, { x: 0 }, { x: () => -course(), ease: 'none', scrollTrigger: { trigger: collection, start: 'top top', end: 'bottom bottom', scrub: true, invalidateOnRefresh: true } });
    return () => { ScrollTrigger.removeEventListener('refreshInit', regle); collection.classList.remove('horizontale'); collection.style.height = ''; galerie.tabIndex = 0; };
  });

  // Masque : une feuille pousse depuis son pied, puis s'ouvre jusqu'aux bords de la photo.
  const contour = (() => {
    const haut = [[0, 0], [6, -10], [20, -11], [32, 0]], bas = [[32, 0], [20, 11], [6, 10], [0, 0]], n = 20;
    const pts = [haut, bas].flatMap((c) => Array.from({ length: n }, (_, i) => bezier(c, i / n)));
    const feuille = pts.map(([x, y]) => { const u = (x - 16) / 32, v = y / 32, r = -Math.PI / 2 + 0.35; return [u * Math.cos(r) - v * Math.sin(r), u * Math.sin(r) + v * Math.cos(r)]; });
    const poly = (f) => `polygon(${feuille.map(f).map(([x, y]) => `${x.toFixed(2)}% ${y.toFixed(2)}%`).join(',')})`;
    const pied = [50 + feuille[0][0] * 125, 50 + feuille[0][1] * 100];
    return {
      graine: poly(() => pied),
      feuille: poly(([x, y]) => [50 + x * 125, 50 + y * 100]),
      // projection de chaque point sur le rectangle, en passant par les quatre coins
      cadre: (() => {
        const q = feuille.map(([x, y]) => { const m = Math.max(Math.abs(x), Math.abs(y)) || 1; return [50 + (x / m) * 50, 50 + (y / m) * 50]; });
        for (const c of [[0, 0], [100, 0], [100, 100], [0, 100]]) { let k = 0, best = 1e9; q.forEach((p, i) => { const d = Math.hypot(p[0] - c[0], p[1] - c[1]); if (d < best) { best = d; k = i; } }); q[k] = c; }
        return `polygon(${q.map(([x, y]) => `${x.toFixed(2)}% ${y.toFixed(2)}%`).join(',')})`;
      })(),
    };
  })();
  const ouvre = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    ouvre.unobserve(e.target);
    const cadre = $('.cadre', e.target), img = $('img', cadre);
    const lance = () => {
      cadre.classList.remove('ferme');
      cadre.animate([
        { clipPath: contour.graine, easing: 'cubic-bezier(.2,.8,.2,1)' },
        { clipPath: contour.feuille, offset: 0.55, easing: 'cubic-bezier(.7,0,.2,1)' },
        { clipPath: contour.cadre },
      ], { duration: 1700 });
      img.animate([{ transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { duration: 1900, easing: 'cubic-bezier(.16,1,.3,1)' });
    };
    img.decode ? img.decode().then(lance, lance) : lance();
  }), { threshold: 0.25 });
  $$('.produit').forEach((p) => { $('.cadre', p).classList.add('ferme'); ouvre.observe(p); });

  /* ---------- 5. valeurs : trois branches ---------- */
  $$('.valeur').forEach((v) => {
    const tl = gsap.timeline({ scrollTrigger: { trigger: $('svg', v), start: 'top 88%', end: 'top 35%', scrub: 0.6 } });
    $$('.bois', v).forEach((b, i) => tl.fromTo(b, { scale: 0, svgOrigin: b.dataset.o }, { scale: 1, duration: i ? 0.3 : 0.9, ease: 'power1.out' }, i ? +b.dataset.t * 0.75 : 0));
    $$('.feuille', v).forEach((f) => tl.fromTo(f, { scale: 0, svgOrigin: '0 0' }, { scale: +f.dataset.s, duration: 0.18, ease: 'back.out(1.8)' }, +f.dataset.t * 0.8 + 0.08));
    gsap.from($$('.valeur-texte>*', v), { y: 50, opacity: 0, duration: 1, ease: 'expo.out', stagger: 0.1, scrollTrigger: { trigger: $('.valeur-texte', v), start: 'top 85%' } });
  });

  /* ---------- 6. bandeau : la vitesse suit le scroll ---------- */
  const bandeau = $('.bandeau'), piste = $('.bandeau-piste'), mot = $('.bandeau-mot');
  let bx = 0, elan = 0, dernierY = scrollY, sens = 1, bVisible = false, pas = mot.offsetWidth;
  new IntersectionObserver(([e]) => { bVisible = e.isIntersecting; dernierY = scrollY; }).observe(bandeau);
  gsap.ticker.add((_, dt) => {
    if (!bVisible) return;
    const v = (scrollY - dernierY) / Math.max(dt, 1);      // px par ms
    dernierY = scrollY;
    if (Math.abs(v) > 0.02) sens = Math.sign(v);
    elan += (borne(v, -6, 6) - elan) * 0.1;
    bx -= (sens * 0.09 + elan * 0.55) * Math.min(dt, 50);
    bx = ((bx % pas) - pas) % pas;
    piste.style.transform = `translate3d(${bx.toFixed(1)}px,0,0)`;
  });

  /* ---------- 7. contact ---------- */
  let cVisible = false;
  new IntersectionObserver(([e]) => { cVisible = e.isIntersecting; }).observe(contact);
  gsap.to(chute, { p: 1, ease: 'none', scrollTrigger: { trigger: contact, start: 'top 75%', end: 'top 2%', scrub: 0.8 } });
  gsap.ticker.add((t) => { if (cVisible) dessineChute(t); });
  gsap.from('.contact-texte p', { opacity: 0, y: 30, duration: 0.9, ease: 'expo.out', stagger: 0.12, scrollTrigger: { trigger: contact, start: 'top 45%' } });

  /* ---------- curseur feuille et boutons magnétiques ---------- */
  if (souris) {
    const c = $('.curseur');
    gsap.set(c, { transformOrigin: '0% 50%', rotation: 50 });
    const rx = gsap.quickTo(c, 'rotation', { duration: 0.5, ease: 'power3' });
    let surLien = false;
    let px = 0;
    addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      html.classList.add('curseur-actif');
      gsap.set(c, { x: e.clientX, y: e.clientY - 12 });     // la pointe de la feuille désigne
      rx(50 - borne((e.clientX - px) * 2.2, -38, 38)); px = e.clientX;
      const sur = e.target.closest && e.target.closest('a,button');
      if (!!sur !== surLien) { surLien = !!sur; gsap.to(c, { scale: surLien ? 1.3 : 1, duration: 0.4, ease: 'power3' }); }
    });
    html.addEventListener('pointerleave', () => html.classList.remove('curseur-actif'));

    $$('.bouton,.menu-bouton,.marque').forEach((b) => {
      const dedans = b.classList.contains('bouton') ? b.firstElementChild : null;
      const x = gsap.quickTo(b, 'x', { duration: 0.7, ease: 'elastic.out(1,.5)' }), y = gsap.quickTo(b, 'y', { duration: 0.7, ease: 'elastic.out(1,.5)' });
      b.addEventListener('pointermove', (e) => {
        const r = b.getBoundingClientRect(), ex = e.clientX - (r.left + r.width / 2), ey = e.clientY - (r.top + r.height / 2);
        x(ex * 0.32); y(ey * 0.42);
        if (dedans) gsap.to(dedans, { x: ex * 0.14, y: ey * 0.16, duration: 0.5 });
      });
      b.addEventListener('pointerleave', () => { x(0); y(0); if (dedans) gsap.to(dedans, { x: 0, y: 0, duration: 0.5 }); });
    });
  }

  /* ---------- mesures après chargement des caractères et rotation de l'écran ---------- */
  const mesure = () => { pas = mot.offsetWidth; ScrollTrigger.refresh(); accorde(); };
  document.fonts.ready.then(() => { mesure(); if (location.hash.length > 1) { const c = $(location.hash); if (c) vaA(c, true); } });
  addEventListener('hashchange', () => { const c = location.hash.length > 1 && $(location.hash); if (c) vaA(c, true); });
  addEventListener('resize', () => { if (innerWidth !== largeur) { largeur = innerWidth; pas = mot.offsetWidth; } });
})();
