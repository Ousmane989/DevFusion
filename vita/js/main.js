/* VITA. Trois choses seulement : l'intro du logo, les titres qui montent, le menu mobile. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const html = document.documentElement;
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.VITA_PRET = true;
  html.classList.add('js');

  /* ---------- menu mobile ---------- */
  const menu = $('#menu'), bouton = $('.menu-bouton'), dehors = [$('main'), $('.pied')];
  const bascule = (oui) => {
    menu.classList.toggle('ouvert', oui);
    bouton.setAttribute('aria-expanded', oui);
    bouton.textContent = oui ? 'Fermer' : 'Menu';
    html.style.overflow = oui ? 'hidden' : '';
    dehors.forEach((e) => { e.inert = oui; });
  };
  const ouvert = () => menu.classList.contains('ouvert');
  bouton.addEventListener('click', () => bascule(!ouvert()));
  menu.addEventListener('click', (e) => { if (e.target.closest('a') && ouvert()) bascule(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && ouvert()) { bascule(false); bouton.focus(); } });
  matchMedia('(min-width: 800px)').addEventListener('change', () => bascule(false));

  /* ---------- titres ---------- */
  const titres = $$('.geant'), accueil = $('#accueil');
  if (calme || !window.gsap) {
    titres.forEach((t) => t.classList.add('vu'));
    accueil.classList.remove('attente');
    return;
  }
  const vus = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('vu'); vus.unobserve(e.target); } }), { threshold: 0.2 });
  titres.forEach((t) => vus.observe(t));

  /* ---------- intro du logo : 2,2 s, une seule fois ---------- */
  const ombre = $('.arbre-ombre'), passer = $('.passer'), g = (n) => $(`[data-part=${n}]`);
  const feuilles = $$('path', g('feuilles')).map((el) => ({ el, pos: el.getAttribute('transform').split(' rotate')[0], k: 0 }));
  const pose = () => feuilles.forEach((f) => f.el.setAttribute('transform', `${f.pos} scale(${f.k.toFixed(3)})`));
  let fini = false, secours = 0;
  const fin = () => {
    if (fini) return;
    fini = true;
    clearTimeout(secours);
    passer.remove();
    $('.coeur-plein').removeAttribute('mask');        // le masque ne sert qu'au tracé
  };
  const intro = gsap.timeline({ paused: true, onComplete: fin });
  const k = Math.min(ombre.clientWidth / 600, ombre.clientHeight / 960);
  intro
    .fromTo($$('path', g('coeur')), { strokeDashoffset: 1020 }, { strokeDashoffset: 0, duration: 0.6, ease: 'power2.inOut' }, 0)
    .fromTo(g('tronc'), { scaleY: 0, svgOrigin: '300 612' }, { scaleY: 1, duration: 0.5, ease: 'power2.out' }, 0.45)
    .to(feuilles, { k: 1, duration: 0.2, ease: 'power2.out', stagger: 0.018, onUpdate: pose }, 1.2)
    .fromTo(ombre, { x: 26 * k, y: -15 * k, opacity: 0 }, { x: 0, y: 0, opacity: 1, duration: 0.3, ease: 'power3.out' }, 1.85)
    .fromTo('.nom svg', { opacity: 0 }, { opacity: 1, duration: 0.01, stagger: 0.12 }, 1.6);
  // Chaque morceau de bois pousse depuis son pied, quand la sève l'atteint.
  const seve = (part, debut, duree) => $$('path', g(part)).forEach((p) => {
    const [a, b] = p.dataset.t.split(' ').map(Number);
    intro.fromTo(p, { scale: 0, svgOrigin: p.dataset.o }, { scale: 1, duration: Math.max(0.1, (b - a) * duree), ease: 'power1.out' }, debut + a * duree);
  });
  seve('racines', 0.3, 0.55);
  seve('branches', 0.9, 0.5);
  pose();
  accueil.classList.remove('attente');
  const termine = () => { intro.progress(1); fin(); };
  if (scrollY > 40 || location.hash.length > 1) termine();
  else {
    passer.hidden = false;
    passer.addEventListener('click', termine);
    intro.play(0);
    secours = setTimeout(termine, 2500);              // appareil lent : jamais plus de 2,5 s
  }
})();
