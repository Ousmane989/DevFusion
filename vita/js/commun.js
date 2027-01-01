/* VITA : ce que partagent toutes les pages. Menu en cœur, panier, photos qui s'ouvrent en feuille, curseur. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const html = document.documentElement;
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const souris = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const borne = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const { produits, devise, whatsapp } = window.VITA;
  const estAccueil = !!$('#accueil');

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
  // Une feuille pousse depuis son pied, puis s'ouvre jusqu'aux bords de la photo.
  const contour = (() => {
    const haut = [[0, 0], [6, -10], [20, -11], [32, 0]], bas = [[32, 0], [20, 11], [6, 10], [0, 0]], n = 20;
    const pts = [haut, bas].flatMap((c) => Array.from({ length: n }, (_, i) => bezier(c, i / n)));
    const feuille = pts.map(([x, y]) => { const u = (x - 16) / 32, v = y / 32, r = -Math.PI / 2 + 0.35; return [u * Math.cos(r) - v * Math.sin(r), u * Math.sin(r) + v * Math.cos(r)]; });
    const poly = (q) => `polygon(${q.map(([x, y]) => `${x.toFixed(2)}% ${y.toFixed(2)}%`).join(',')})`;
    const pied = [50 + feuille[0][0] * 125, 50 + feuille[0][1] * 100];
    // Cadre : chaque point projeté sur le rectangle, en passant par les quatre coins.
    const cadre = feuille.map(([x, y]) => { const m = Math.max(Math.abs(x), Math.abs(y)) || 1; return [50 + (x / m) * 50, 50 + (y / m) * 50]; });
    for (const c of [[0, 0], [100, 0], [100, 100], [0, 100]]) { let k = 0, best = 1e9; cadre.forEach((p, i) => { const d = Math.hypot(p[0] - c[0], p[1] - c[1]); if (d < best) { best = d; k = i; } }); cadre[k] = c; }
    return { graine: poly(feuille.map(() => pied)), feuille: poly(feuille.map(([x, y]) => [50 + x * 125, 50 + y * 100])), cadre: poly(cadre) };
  })();
  const eclore = (el, duree) => el.animate([
    { clipPath: contour.graine, easing: 'cubic-bezier(.2,.8,.2,1)' },
    { clipPath: contour.feuille, offset: 0.5, easing: 'cubic-bezier(.7,0,.2,1)' },
    { clipPath: contour.cadre },
  ], { duration: duree });

  /* ---------- menu : un cœur qui s'ouvre ---------- */
  const menu = $('#menu'), bMenu = $('.menu-bouton'), bPanier = $('.panier-bouton'), entete = $('.entete');
  const dehors = [$('main'), $('.pied'), $('.marque'), bPanier];
  let yEntete = scrollY, ouvert = false, animMenu = null;
  const pause = (oui) => document.dispatchEvent(new CustomEvent('vita-pause', { detail: oui }));
  $('.menu-secours').hidden = true;
  bMenu.hidden = bPanier.hidden = false;
  const clipCoeur = (x, y, r) => `polygon(${coeur(14).map(([a, b]) => `${(x + a * r).toFixed(1)}px ${(y + b * r).toFixed(1)}px`).join(',')})`;
  const basculeMenu = (oui, rendFocus = true) => {
    if (oui === ouvert) return;
    ouvert = oui;
    bMenu.setAttribute('aria-expanded', oui);
    $('.menu-libelle').textContent = oui ? 'Fermer' : 'Menu';
    dehors.forEach((e) => { e.inert = oui; });
    html.style.overflow = oui ? 'hidden' : '';
    pause(oui);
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
    if (oui) $$('.lien', menu).forEach((l, i) => l.animate([{ transform: 'translateY(70%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 800, delay: 260 + i * 60, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' }));
  };
  bMenu.addEventListener('click', () => basculeMenu(!ouvert));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && ouvert) basculeMenu(false); });
  addEventListener('pageshow', (e) => { if (e.persisted) basculeMenu(false, false); });

  /* ---------- en-tête : clair sur fond sombre, s'efface en descendant ---------- */
  const sombres = $$('.sombre');
  function accorde() {
    const surNoir = sombres.some((s) => { const r = s.getBoundingClientRect(); return r.top < 42 && r.bottom > 42; });
    entete.classList.toggle('clair', ouvert || surNoir);
    const d = scrollY - yEntete;
    if (Math.abs(d) > 6) { entete.classList.toggle('replie', d > 0 && scrollY > 120 && !ouvert); yEntete = scrollY; }
    if (ouvert) entete.classList.remove('replie');
  }
  addEventListener('scroll', accorde, { passive: true });
  accorde();

  /* ---------- titres : chaque lettre sort de terre ---------- */
  const decoupe = (t) => {
    const mots = t.textContent.trim().split(/\s+/);
    t.setAttribute('aria-label', mots.join(' '));
    t.innerHTML = mots.map((m) => `<span class="m" aria-hidden="true">${[...m].map((c) => `<span class="l"><span>${c}</span></span>`).join('')}</span>`).join(' ');
    return $$('.l>span', t);
  };
  if (!estAccueil && !calme) {
    const lu = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      lu.unobserve(e.target);
      decoupe(e.target).forEach((l, i) => l.animate([{ transform: 'translateY(110%)' }, { transform: 'none' }], { duration: 900, delay: i * 28, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' }));
    }));
    $$('.titre').forEach((t) => lu.observe(t));
  }

  /* ---------- photos : chacune s'ouvre comme une feuille ---------- */
  const ouvre = new IntersectionObserver((es) => es.filter((e) => e.isIntersecting).forEach((e, i) => {
    ouvre.unobserve(e.target);
    const cadre = e.target.matches('.cadre') ? e.target : $('.cadre', e.target), img = $('img', cadre);
    if (cadre.classList.contains('vu')) return;
    const lance = () => setTimeout(() => {
      cadre.classList.add('vu');
      if (calme) return;
      eclore(cadre, estAccueil ? 1700 : 1150);
      img.animate([{ transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { duration: estAccueil ? 1900 : 1400, easing: 'cubic-bezier(.16,1,.3,1)' });
    }, estAccueil ? 0 : i * 90);
    img.decode().then(lance, lance);
  }), { threshold: 0.06 });
  $$('.pousse').forEach((c) => ouvre.observe(c.closest('li,.photo')));

  // Au survol, la deuxième photo pousse par-dessus la première.
  if (souris && !calme) $$('.piece a').forEach((a) => {
    const d = $('.dessus', a);
    if (d) a.addEventListener('pointerenter', () => eclore(d, 800));
  });

  /* ---------- panier, gardé dans ce navigateur ---------- */
  const panier = $('.panier'), CLE = 'vita-panier';
  let lignes = [];
  const ouvrir = (d) => { html.classList.remove('curseur-actif'); d.showModal(); pause(true); };
  $$('dialog').forEach((d) => {
    d.addEventListener('close', () => pause(false));
    d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('.fermer') || e.target.closest('a')) d.close(); });
  });
  bPanier.addEventListener('click', () => ouvrir(panier));
  const lire = () => {
    try { lignes = JSON.parse(localStorage.getItem(CLE)) || []; } catch { /* stockage refusé : panier le temps de la page */ }
    lignes = Array.isArray(lignes) ? lignes.filter((l) => l && Object.hasOwn(produits, l.id) && l.n > 0) : [];
  };
  const sauver = () => { try { localStorage.setItem(CLE, JSON.stringify(lignes)); } catch { /* idem */ } };
  const montant = (v) => `${v.toLocaleString('fr-FR')} ${devise}`;
  const el = (tag, props = {}, ...enfants) => { const e = Object.assign(document.createElement(tag), props); e.append(...enfants); return e; };
  const bouton = (texte, nom, action, className = '') => {
    const b = el('button', { type: 'button', textContent: texte, className });
    b.setAttribute('aria-label', nom);
    b.addEventListener('click', action);
    return b;
  };
  const afficher = () => {
    const total = lignes.reduce((s, l) => s + l.n, 0);
    $('.compte').textContent = total;
    $('.sr', bPanier).textContent = total > 1 ? `${total} articles` : `${total} article`;
    $('.panier-vide').hidden = total > 0;
    $('.panier-pied').hidden = $('.lignes').hidden = total === 0;
    $('.lignes').replaceChildren(...lignes.map((l, i) => {
      const p = produits[l.id];
      const changer = (d) => () => {
        l.n = Math.min(99, l.n + d);
        if (l.n < 1) lignes.splice(i, 1);
        sauver(); afficher();
        // Le bouton utilisé vient d'être redessiné : on garde la position au clavier.
        ($$('.ligne')[i]?.querySelectorAll('.quantite button')[d > 0 ? 1 : 0] || $('.panier .fermer')).focus();
      };
      return el('li', { className: 'ligne' },
        el('img', { src: `img/${l.id}-1-s.webp`, alt: '', width: 84, height: 105 }),
        el('h3', {}, el('a', { href: `${l.id}.html`, textContent: p.nom })),
        el('span', { className: 'l-prix', textContent: p.prix == null ? '[Prix]' : montant(p.prix * l.n) }),
        el('p', { textContent: l.taille ? `Taille ${l.taille}` : 'Taille unique' }),
        el('div', { className: 'quantite' }, bouton('−', `Un de moins : ${p.nom}`, changer(-1)), el('output', { textContent: l.n }), bouton('+', `Un de plus : ${p.nom}`, changer(1))),
        bouton('Retirer', `Retirer ${p.nom}`, () => { lignes.splice(i, 1); sauver(); afficher(); $('.panier .fermer').focus(); }, 'retirer'));
    }));
    const complet = lignes.every((l) => produits[l.id].prix != null);
    const somme = complet ? montant(lignes.reduce((s, l) => s + produits[l.id].prix * l.n, 0)) : '';
    $('.total').replaceChildren(el('span', { textContent: 'Total' }), el('span', { textContent: somme || 'à confirmer sur WhatsApp' }));
    const message = ['Bonjour VITA, je souhaite commander :', ...lignes.map((l) => `- ${l.n} × ${produits[l.id].nom}${l.taille ? `, taille ${l.taille}` : ''}`), ...(somme ? [`Total : ${somme}`] : [])].join('\n');
    $('.panier-pied .bouton').href = `https://wa.me/${whatsapp}?text=${encodeURIComponent(message)}`;
  };
  lire(); afficher();
  addEventListener('storage', (e) => { if (e.key === CLE) { lire(); afficher(); } });
  addEventListener('pageshow', (e) => { if (e.persisted) { lire(); afficher(); } });

  /* ---------- fiche : ajouter au panier, une feuille s'envole ---------- */
  const fiche = $('.fiche');
  if (fiche) {
    const ajout = $('.ajout'), erreur = $('.erreur');
    ajout.hidden = false;
    const envol = async (depart) => {
      if (calme) return;
      entete.classList.remove('replie');
      const a = depart.getBoundingClientRect(), b = $('.compte').getBoundingClientRect();
      const x0 = a.left + a.width / 2, y0 = a.top, x1 = b.left + b.width / 2, y1 = Math.max(30, b.top + b.height / 2);
      const f = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      f.setAttribute('viewBox', '0 -11 32 22'); f.setAttribute('class', 'envol'); f.setAttribute('aria-hidden', 'true');
      f.innerHTML = '<path d="M0 0C6-10 20-11 32 0C20 11 6 10 0 0Z"/>';
      document.body.append(f);
      const cx = (x0 + x1) / 2 - Math.min(160, innerWidth * 0.3), cy = Math.min(y0, y1) + Math.abs(y0 - y1) * 0.35;
      await f.animate(Array.from({ length: 21 }, (_, i) => {
        const t = i / 20, u = 1 - t, x = u * u * x0 + 2 * u * t * cx + t * t * x1, y = u * u * y0 + 2 * u * t * cy + t * t * y1;
        return { transform: `translate(${x - 24}px,${y - 16}px) rotate(${-50 + Math.sin(t * 9) * 46 * u}deg) scale(${0.3 + Math.sin(Math.min(1, t * 1.25) * Math.PI) * 0.9})` };
      }), { duration: 850, easing: 'cubic-bezier(.45,0,.3,1)' }).finished;
      f.remove();
      $('.compte').animate([{ transform: 'scale(1.8)' }, { transform: 'none' }], { duration: 500, easing: 'cubic-bezier(.16,1,.3,1)' });
    };
    ajout.addEventListener('change', () => { if (erreur) erreur.textContent = ''; });
    let occupe = false;
    ajout.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (occupe) return;
      const { id } = fiche.dataset, taille = new FormData(ajout).get('taille');
      if (produits[id].tailles.length && !taille) { erreur.textContent = 'Choisissez une taille.'; $('input', ajout).focus(); return; }
      lire();
      const deja = lignes.find((l) => l.id === id && (l.taille || null) === taille);
      if (deja) deja.n = Math.min(99, deja.n + 1); else lignes.push({ id, taille, n: 1 });
      sauver();
      occupe = true;
      await envol($('.bouton', ajout));
      occupe = false;
      afficher();
      if (!panier.open) ouvrir(panier);
    });

    /* ---------- photos en plein écran ---------- */
    const vis = $('.visionneuse'), grande = $('img', vis), photos = $$('.photo');
    let n = 0;
    const montrer = (i, anime = true) => {
      n = (i + photos.length) % photos.length;
      const s = $('img', photos[n]);
      grande.src = s.getAttribute('src'); grande.alt = s.alt;
      $('.rang', vis).textContent = `${n + 1} / ${photos.length}`;
      if (anime && !calme) grande.decode().catch(() => {}).then(() => eclore(grande, 750));
    };
    photos.forEach((p, i) => p.addEventListener('click', (e) => { e.preventDefault(); montrer(i); ouvrir(vis); }));
    $('.avant', vis).addEventListener('click', () => montrer(n - 1));
    $('.apres', vis).addEventListener('click', () => montrer(n + 1));
    vis.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') montrer(n - 1); if (e.key === 'ArrowRight') montrer(n + 1); });
    let tx = null;
    vis.addEventListener('touchstart', (e) => { tx = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
    vis.addEventListener('touchend', (e) => { if (tx === null) return; const d = e.changedTouches[0].clientX - tx; if (Math.abs(d) > 50) montrer(n - Math.sign(d)); tx = null; });
  }

  /* ---------- la photo touchée grandit jusqu'à sa fiche ---------- */
  document.addEventListener('click', (e) => {
    const img = e.target.closest?.('.piece a,.produit a,.mur a')?.querySelector('img');
    if (!img) return;
    $$('.photo img,.piece img,.produit img,.mur img').forEach((i) => { i.style.viewTransitionName = 'none'; });
    img.style.viewTransitionName = 'piece';
  });
  addEventListener('pageshow', (e) => { if (e.persisted) $$('.photo img,.piece img,.produit img,.mur img').forEach((i) => { i.style.viewTransitionName = ''; }); });

  // Transition sautée par le navigateur : la page change simplement.
  addEventListener('pageswap', (e) => { if (e.viewTransition) for (const p of ['ready', 'finished']) e.viewTransition[p].catch(() => {}); });

  /* ---------- curseur feuille et boutons magnétiques ---------- */
  if (souris && !calme && window.gsap) {
    const c = $('.curseur');
    gsap.set(c, { transformOrigin: '0% 50%', rotation: 50 });
    const rx = gsap.quickTo(c, 'rotation', { duration: 0.5, ease: 'power3' });
    let surLien = false, px = 0;
    addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch' || $('dialog[open]')) return;     // un tiroir ouvert passe au-dessus de la feuille
      html.classList.add('curseur-actif');
      gsap.set(c, { x: e.clientX, y: e.clientY - 12 });     // la pointe de la feuille désigne
      rx(50 - borne((e.clientX - px) * 2.2, -38, 38)); px = e.clientX;
      const sur = e.target.closest && e.target.closest('a,button,label');
      if (!!sur !== surLien) { surLien = !!sur; gsap.to(c, { scale: surLien ? 1.3 : 1, duration: 0.4, ease: 'power3' }); }
    });
    html.addEventListener('pointerleave', () => html.classList.remove('curseur-actif'));
    $$('main .bouton,.menu-bouton,.marque').forEach((b) => {
      if (b.closest('.achat')) return;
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

  window.VITA_UI = { $, $$, borne, coeur, decoupe, calme, souris, accorde, menuOuvert: () => ouvert, fermerMenu: () => basculeMenu(false, false) };
  if (!estAccueil) window.VITA_PRET = true;
})();
