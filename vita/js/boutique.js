/* VITA : panier, menu, apparition des photos. Chargé sur toutes les pages. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const { produits, devise, whatsapp } = window.VITA;
  window.VITA_PRET = true;

  /* ---------- tiroirs ---------- */
  const tiroir = (bouton, dialogue) => {
    bouton.addEventListener('click', () => dialogue.showModal());
    dialogue.addEventListener('click', (e) => { if (e.target === dialogue || e.target.closest('.fermer') || e.target.closest('a')) dialogue.close(); });
  };
  const panier = $('.panier');
  tiroir($('.menu-bouton'), $('.menu'));
  tiroir($('.panier-bouton'), panier);

  /* ---------- panier, gardé dans ce navigateur ---------- */
  const CLE = 'vita-panier';
  let lignes = [];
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
    $('.panier-bouton .sr').textContent = total > 1 ? `${total} articles` : `${total} article`;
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

  /* ---------- fiche ---------- */
  const fiche = $('.fiche');
  if (fiche) {
    const ajout = $('.ajout'), erreur = $('.erreur');
    ajout.addEventListener('change', () => { if (erreur) erreur.textContent = ''; });
    ajout.addEventListener('submit', (e) => {
      e.preventDefault();
      const { id } = fiche.dataset, taille = new FormData(ajout).get('taille');
      if (produits[id].tailles.length && !taille) { erreur.textContent = 'Choisissez une taille.'; $('input', ajout).focus(); return; }
      lire();
      const deja = lignes.find((l) => l.id === id && (l.taille || null) === taille);
      if (deja) deja.n = Math.min(99, deja.n + 1); else lignes.push({ id, taille, n: 1 });
      sauver(); afficher();
      const c = $('.compte');
      c.classList.remove('bond'); void c.offsetWidth; c.classList.add('bond');
      panier.showModal();
    });
  }

  /* ---------- la photo touchée grandit jusqu'à sa fiche ---------- */
  document.addEventListener('click', (e) => {
    const img = e.target.closest?.('.grille .piece a')?.querySelector('img');
    if (!img) return;
    $$('.photos .cadre:first-child img').forEach((i) => { i.style.viewTransitionName = 'none'; });
    $$('.piece img').forEach((i) => { i.style.viewTransitionName = ''; });
    img.style.viewTransitionName = 'piece';
  });
  addEventListener('pageshow', (e) => { if (e.persisted) $$('.photos img, .piece img').forEach((i) => { i.style.viewTransitionName = ''; }); });

  /* ---------- les photos poussent du bas vers le haut ---------- */
  // On observe la carte : le cadre, lui, est entièrement rogné au départ.
  const vus = new IntersectionObserver((es) => {
    es.filter((e) => e.isIntersecting).forEach((e, i) => {
      const c = $('.cadre', e.target);
      c.style.setProperty('--i', i);
      c.classList.add('vu');
      vus.unobserve(e.target);
    });
  }, { threshold: 0.08 });
  $$('.piece').forEach((p) => vus.observe(p));
})();
