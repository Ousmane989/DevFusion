// Fabrique toutes les pages de la boutique à partir de produits.json et logo.json.
// Usage : node outils/generer-site.mjs     (ne modifiez pas les .html à la main : ils sont réécrits)
import { readFileSync, writeFileSync } from 'node:fs';

const lire = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const ecrire = (f, t) => writeFileSync(new URL('../' + f, import.meta.url), t);
const D = lire('produits.json'), logo = lire('logo.json');
const { produits: P, collections: C } = D;
const de = (id) => P.find((p) => p.id === id);

// Lettres du logo, relevées point par point (hauteur 149) : [largeur, tracé]
const LETTRES = {
  V: [147, 'M0 0H24L74 123 123 0H147L85 149H61Z'], I: [22, 'M0 0H22V149H0Z'], T: [124, 'M0 0H124V20H73V149H51V20H0Z'],
  A: [152, 'M65 0H88L152 149H127L114 116H37L24 149H0ZM76 23L45 98H107Z'],
};
let x = 0;
const MOT = Object.values(LETTRES).map(([l, d]) => { const g = `<path fill-rule="evenodd" transform="translate(${x} 0)" d="${d}"/>`; x += l + 79; return g; }).join('');
const mot = (cl) => `<svg class="${cl}" viewBox="0 0 682 149" aria-hidden="true">${MOT}</svg>`;
const svgArbre = (c) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 960"><path fill="${c}" d="${logo.silhouette}"/></svg>`;
ecrire('img/arbre-noir.svg', svgArbre('#262626'));
ecrire('img/arbre-blanc.svg', svgArbre('#FFFFFF'));

const trou = (t) => `<span class="a-completer">${t}</span>`;
const prix = (p) => p.prix == null ? trou('[Prix]') : `${p.prix.toLocaleString('fr-FR')} ${D.devise}`;
const wa = (t) => `https://wa.me/${D.whatsapp}?text=${encodeURIComponent(t)}`;
const numero = '+222\u00a037\u00a099\u00a014\u00a031';
const image = (nom, alt, sizes, plus = 'loading="lazy"') =>
  `<img src="img/${nom}.webp" srcset="img/${nom}-s.webp 600w, img/${nom}.webp 1200w" sizes="${sizes}" width="1200" height="1500" decoding="async" ${plus} alt="${alt}">`;

const liensBoutique = (ici) => [['boutique', 'Tout'], ...C.map((c) => [c.id, c.nom])]
  .map(([id, nom]) => `<a href="${id}.html"${ici === id ? ' aria-current="page"' : ''}>${nom}</a>`).join('');

const carte = (p, sizes) => `
      <li class="piece"><a href="${p.id}.html">
        <div class="cadre">${image(p.id + '-1', p.photos[0], sizes)}${image(p.id + '-2', '', sizes, 'loading="lazy" class="dessus"')}</div>
        <h3>${p.nom}</h3><p>${prix(p)}</p>
      </a></li>`;
const grille = (liste, cl = '') => `<ul class="grille ${cl}">${liste.map((p) => carte(p, '(min-width:900px) 25vw, 50vw')).join('')}
    </ul>`;
const tuiles = (liste) => `<ul class="tuiles" style="--n:${liste.length}">${liste.map((c) => `
      <li class="piece"><a href="${c.id}.html"><div class="cadre">${image(c.image, c.alt, '(min-width:900px) 33vw, 100vw')}</div><h3>${c.nom}</h3></a></li>`).join('')}
    </ul>`;

const page = ({ fichier, titre, desc, ici = '', corps, tete = '', scripts = '', classe = '' }) => ecrire(fichier, `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titre}</title>
<meta name="description" content="${desc}">
<meta name="theme-color" content="#FFFFFF">
<meta property="og:type" content="website">
<meta property="og:locale" content="fr_FR">
<meta property="og:site_name" content="VITA">
<meta property="og:title" content="${titre}">
<meta property="og:description" content="${desc}">
<!-- À COMPLÉTER avant la mise en ligne, dans outils/generer-site.mjs : https://VOTRE-DOMAINE/ devant img/og.jpg, plus og:url et canonical. -->
<meta property="og:image" content="img/og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="L’arbre de vie VITA, dont les racines forment un cœur">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="img/feuille.svg" type="image/svg+xml">
<link rel="preload" href="fonts/montserrat.woff2" as="font" type="font/woff2" crossorigin>
<script>
// Sans JavaScript, tout reste visible. Si les scripts ne démarrent pas, on réaffiche tout.
(function (h) {
  h.classList.add('js');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) h.classList.add('calme');
  setTimeout(function () { if (!window.VITA_PRET) h.classList.remove('js'); }, 4000);
  // Retour depuis une fiche : la photo reprend sa place dans la grille.
  addEventListener('pagereveal', function (e) {
    if (!e.viewTransition || !window.navigation || !navigation.activation || !navigation.activation.from) return;
    var f = navigation.activation.from.url.split('/').pop().split(/[?#]/)[0];
    var i = f && !document.querySelector('.fiche') && document.querySelector('.piece a[href="' + f + '"] img');
    if (i) { i.style.viewTransitionName = 'piece'; i.parentNode.classList.add('vu'); e.viewTransition.finished.then(function () { i.style.viewTransitionName = ''; }); }
  });
})(document.documentElement);
</script>
<link rel="stylesheet" href="css/style.css">
${tete}</head>
<body${classe ? ` class="${classe}"` : ''}>
<a class="evitement" href="#contenu">Aller au contenu</a>
<header class="entete">
  <button class="menu-bouton" type="button" aria-haspopup="dialog">Menu</button>
  <a class="marque" href="index.html" aria-label="VITA, accueil"><img src="img/arbre-noir.svg" width="25" height="40" alt="">${mot('marque-mot')}</a>
  <nav class="nav" aria-label="Boutique">${liensBoutique(ici).replace('>Tout<', '>Boutique<')}<a href="index.html#histoire">Histoire</a></nav>
  <button class="panier-bouton" type="button" aria-haspopup="dialog">Panier <span class="compte" aria-hidden="true">0</span><span class="sr"></span></button>
</header>

<dialog class="tiroir menu" aria-label="Menu">
  <button class="fermer" type="button">Fermer</button>
  <nav aria-label="Menu">${liensBoutique(ici).replace('>Tout<', '>Boutique<')}<a href="index.html#histoire">Histoire</a><a href="index.html#contact">Contact</a></nav>
</dialog>
<dialog class="tiroir panier" aria-labelledby="t-panier">
  <div class="panier-tete"><h2 id="t-panier">Panier</h2><button class="fermer" type="button">Fermer</button></div>
  <ul class="lignes"></ul>
  <div class="panier-vide"><p>Votre panier est vide.</p><a class="bouton" href="boutique.html">Voir la boutique</a></div>
  <div class="panier-pied"><p class="total"></p><a class="bouton" target="_blank" rel="noopener" href="${wa('Bonjour VITA')}">Commander sur WhatsApp</a>
  <p class="note">Votre commande s’ouvre dans WhatsApp, prête à envoyer. Rien n’est payé en ligne.</p></div>
</dialog>

<main id="contenu">
${corps}
</main>

<footer class="pied">
  <nav aria-label="Boutique, pied de page"><h2>Boutique</h2>${liensBoutique('').replace('>Tout<', '>Toutes les pièces<')}</nav>
  <nav aria-label="La marque"><h2>La marque</h2><a href="index.html#histoire">Notre histoire</a><a href="index.html#valeurs">Valeurs</a><a href="index.html#contact">Contact</a></nav>
  <div><h2>Commander</h2><a href="${wa('Bonjour VITA')}" target="_blank" rel="noopener">WhatsApp : ${numero}</a><p>${trou('[Livraison : zones et délais]')}</p></div>
  <div><h2>Réseaux</h2><p>${trou('[Réseau 1]')}</p><p>${trou('[Réseau 2]')}</p></div>
  ${mot('pied-mot')}
</footer>
<script src="js/produits.js" defer></script>
${scripts}<script src="js/boutique.js" defer></script>
</body>
</html>
`);

/* ---------- accueil ---------- */
const lettres = Object.values(LETTRES).map(([l, d]) => `<svg viewBox="0 0 ${l} 149"><path fill-rule="evenodd" d="${d}"/></svg>`).join('');
page({
  fichier: 'index.html', classe: 'accueil',
  titre: 'VITA, boutique de vêtements : des racines à la cime',
  desc: 'La boutique VITA : t-shirts, sweats et accessoires d’une marque qui incarne la force, la vie et les racines. Commande simple sur WhatsApp.',
  tete: `<link rel="preload" as="image" href="img/hero-large.webp" media="(min-aspect-ratio:1/1)">
<link rel="preload" as="image" href="img/hero-haut.webp" media="(max-aspect-ratio:1/1)">
<script type="application/ld+json">{"@context":"https://schema.org","@type":"ClothingStore","name":"VITA","description":"Marque de vêtements qui incarne la force, la vie et les racines","telephone":"+${D.whatsapp}","founder":{"@type":"Person","name":"El Yonel Ousmane Niang"}}</script>
`,
  scripts: '<script src="js/vendor/gsap.min.js" defer></script>\n<script src="js/vendor/ScrollTrigger.min.js" defer></script>\n<script src="js/accueil.js" defer></script>\n',
  corps: `
  <section class="hero" aria-label="VITA">
    <div class="hero-vue">
      <div class="hero-logo">
        <svg class="arbre" viewBox="0 0 600 960" aria-hidden="true"><path class="arbre-ombre" transform="translate(-26 15)" d="${logo.silhouette}"/><path class="arbre-vif" d="${logo.silhouette}"/></svg>
        <h1 class="nom"><span class="sr">VITA</span><span class="lettres" aria-hidden="true">${lettres}</span></h1>
        <p class="slogan">Vivre pleinement, connecté à ses racines.</p>
        <a class="bouton" href="boutique.html">Voir la boutique</a>
      </div>
      <canvas class="passage" aria-hidden="true"></canvas>
      <div class="hero-entree">
        <picture><source media="(max-aspect-ratio:1/1)" srcset="img/hero-haut.webp" width="1000" height="1700"><img src="img/hero-large.webp" width="2000" height="1250" fetchpriority="high" alt="Femme en ville portant le sweat noir VITA"></picture>
        <div class="hero-fin"><p class="titre">Sweat noir</p><a class="bouton clair" href="sweat-noir.html">Voir la pièce</a></div>
      </div>
      <button class="passer" type="button" hidden>Passer</button>
    </div>
  </section>

  <section class="bloc" aria-labelledby="t-collections">
    <div class="bloc-tete"><h2 class="titre" id="t-collections">Collections</h2></div>
    ${tuiles(C)}
  </section>

  <section class="bloc" aria-labelledby="t-pieces">
    <div class="bloc-tete"><h2 class="titre" id="t-pieces">Les pièces</h2><a class="lien" href="boutique.html">Tout voir</a></div>
    ${grille(['t-shirt-blanc', 'hoodie-blanc', 'casquette-blanche', 'sweat-blanc'].map(de))}
  </section>

  <section class="histoire" id="histoire" aria-labelledby="t-histoire">
    <img class="histoire-arbre" src="img/arbre-blanc.svg" width="600" height="960" loading="lazy" alt="L’arbre VITA, dont les racines forment un cœur">
    <div class="histoire-texte">
      <h2 class="titre" id="t-histoire">Notre histoire</h2>
      <p>VITA est une marque qui incarne la force, la vie et les racines. Créée par El Yonel Ousmane Niang.</p>
      <p>Son logo, un arbre enraciné dans un cœur, symbolise la connexion entre la nature, l’équilibre et l’humain.</p>
      <p>VITA n’est pas seulement une marque, c’est un état d’esprit&nbsp;: celui de vivre pleinement, de rester connecté à ses racines et d’avancer avec force et harmonie.</p>
    </div>
  </section>

  <section class="valeurs" id="valeurs" aria-labelledby="t-valeurs">
    <h2 class="sr" id="t-valeurs">Nos valeurs</h2>
    <ul>
      <li><h3>La vitalité</h3><p>L’énergie et la croissance, comme un arbre qui s’élève.</p></li>
      <li><h3>L’authenticité</h3><p>Des valeurs fortes, humaines et sincères.</p></li>
      <li><h3>L’enracinement</h3><p>Un retour aux sources, à la nature et à ce qui nous unit.</p></li>
    </ul>
  </section>

  <section class="contact" id="contact" aria-labelledby="t-contact">
    <h2 class="titre" id="t-contact">Contact</h2>
    <p>Une question sur une pièce ou une taille&nbsp;? Écrivez-nous.</p>
    <a class="bouton" href="${wa('Bonjour VITA')}" target="_blank" rel="noopener">Écrire sur WhatsApp</a>
    <p>${numero}</p>
  </section>`,
});

/* ---------- collections ---------- */
const filtre = (ici) => `<nav class="filtres" aria-label="Collections">${liensBoutique(ici)}</nav>`;
page({
  fichier: 'boutique.html', ici: 'boutique', titre: 'Boutique VITA : toutes les pièces',
  desc: 'Toutes les pièces VITA : t-shirts, sweats, hoodie, casquette et tote bag, imprimés de l’arbre aux racines en cœur.',
  corps: `  <section class="rayon" aria-labelledby="t-rayon"><h1 class="titre" id="t-rayon">Toutes les pièces</h1>${filtre('boutique')}
    ${grille(P).replaceAll('<h3>', '<h2>').replaceAll('</h3>', '</h2>')}</section>`,
});
for (const c of C) page({
  fichier: c.id + '.html', ici: c.id, titre: `${c.nom} VITA`,
  desc: `Collection ${c.nom} de VITA : ${P.filter((p) => p.collection === c.id).map((p) => p.nom.toLowerCase().replace('t-shirt', 'T-shirt')).join(', ')}.`,
  corps: `  <section class="rayon" aria-labelledby="t-rayon"><h1 class="titre" id="t-rayon">${c.nom}</h1>${filtre(c.id)}
    ${grille(P.filter((p) => p.collection === c.id), 'large').replace('class="grille large"', `class="grille large" style="--n:${P.filter((p) => p.collection === c.id).length}"`).replaceAll('25vw', '33vw').replaceAll('<h3>', '<h2>').replaceAll('</h3>', '</h2>')}</section>
  <section class="bloc" aria-labelledby="t-autres"><div class="bloc-tete"><h2 class="titre" id="t-autres">Autres collections</h2></div>${tuiles(C.filter((d) => d !== c))}</section>`,
});

/* ---------- fiches ---------- */
for (const p of P) {
  const col = C.find((c) => c.id === p.collection), autre = p.autre_couleur && de(p.autre_couleur);
  const suite = [...P.filter((q) => q !== p && q.collection === p.collection), ...P.filter((q) => q.collection !== p.collection)].slice(0, 4);
  const offre = p.prix == null ? '' : `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Product', name: `${p.nom} VITA`, brand: 'VITA', offers: { '@type': 'Offer', price: p.prix, priceCurrency: D.devise } })}</script>\n`;
  page({
    fichier: p.id + '.html', titre: `${p.nom} VITA`, desc: `${p.nom} VITA, imprimé de l’arbre aux racines en cœur. Commande sur WhatsApp.`, tete: offre,
    corps: `  <nav class="fil" aria-label="Fil d’Ariane"><a href="boutique.html">Boutique</a> / <a href="${col.id}.html">${col.nom}</a> / <span aria-current="page">${p.nom}</span></nav>
  <article class="fiche" data-id="${p.id}">
    <div class="photos n${p.photos.length}" tabindex="0" role="group" aria-label="Photos : ${p.nom}">
      <!-- Maquettes : à remplacer par les photos du vrai vêtement (1200 × 1500 px, et 600 × 750 px pour les fichiers -s). -->
${p.photos.map((a, i) => `      <div class="cadre">${image(`${p.id}-${i + 1}`, a, '(min-width:900px) 32vw, 100vw', i ? 'loading="lazy"' : 'fetchpriority="high"')}</div>`).join('\n')}
    </div>
    <div class="achat">
      <h1>${p.nom}</h1>
      <p class="prix">${prix(p)}</p>
      ${autre ? `<div class="choix"><p>Couleur</p><div class="options"><a aria-current="true">${p.couleur}</a><a href="${autre.id}.html">${autre.couleur}</a></div></div>` : ''}
      <form class="ajout">
        ${p.tailles.length ? `<fieldset class="choix"><legend>Taille${D.tailles_a_confirmer ? ` ${trou('[à confirmer]')}` : ''}</legend><div class="options">${p.tailles.map((t) => `<label><input type="radio" name="taille" value="${t}"><span>${t}</span></label>`).join('')}</div><p class="erreur" role="alert"></p></fieldset>` : ''}
        <button class="bouton" type="submit">Ajouter au panier</button>
      </form>
      <a class="bouton clair" target="_blank" rel="noopener" href="${wa(`Bonjour VITA, je suis intéressé(e) par : ${p.nom}.`)}">Poser une question</a>
      <dl><div><dt>Matière et coupe</dt><dd>${trou('[À compléter]')}</dd></div><div><dt>Livraison</dt><dd>${trou('[Zones, délais et tarif]')}</dd></div><div><dt>Commande</dt><dd>Sur WhatsApp, au ${numero}.</dd></div></dl>
    </div>
  </article>
  <section class="bloc" aria-labelledby="t-suite"><div class="bloc-tete"><h2 class="titre" id="t-suite">À voir aussi</h2></div>${grille(suite)}</section>`,
  });
}
ecrire('js/produits.js', `// Fichier généré par outils/generer-site.mjs à partir de outils/produits.json.\nwindow.VITA = ${JSON.stringify({ devise: D.devise, whatsapp: D.whatsapp, produits: Object.fromEntries(P.map((p) => [p.id, { nom: p.nom, prix: p.prix, tailles: p.tailles }])) }, null, 1)};\n`);
console.log(`${1 + 1 + C.length + P.length} pages écrites`);
