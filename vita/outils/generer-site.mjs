// Fabrique toutes les pages à partir de produits.json, logo.json et accueil.html (le modèle de l'accueil).
// Usage : node outils/generer-site.mjs     (ne modifiez pas les .html de la racine : ils sont réécrits)
import { readFileSync, writeFileSync } from 'node:fs';

const lire = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
const ecrire = (f, t) => writeFileSync(new URL('../' + f, import.meta.url), t);
const D = JSON.parse(lire('produits.json')), logo = JSON.parse(lire('logo.json'));
const { produits: P, collections: C } = D;
const de = (id) => P.find((p) => p.id === id);
const numero = '+222\u00a037\u00a099\u00a014\u00a031';

ecrire('img/arbre-noir.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 960"><path fill="#262626" d="${logo.silhouette}"/></svg>`);

/* ---------- morceaux ---------- */
const trou = (t) => `<span class="a-completer">${t}</span>`;
const prix = (p) => p.prix == null ? trou('[Prix]') : `${p.prix.toLocaleString('fr-FR')} ${D.devise}`;
const wa = (t) => `https://wa.me/${D.whatsapp}?text=${encodeURIComponent(t)}`;
const image = (nom, alt, sizes, plus = 'loading="lazy"') =>
  `<img src="img/${nom}.webp" srcset="img/${nom}-s.webp 900w, img/${nom}.webp 1440w" sizes="${sizes}" width="1440" height="1800" decoding="async" ${plus} alt="${alt}">`;
const ici = (a, b) => a === b ? ' aria-current="page"' : '';
const rayons = [['boutique', 'Tout'], ...C.map((c) => [c.id, c.nom]), ['photos', 'Photos']];
const filtre = (page) => `<nav class="filtres" aria-label="Collections">${rayons.map(([id, nom]) => `<a class="lien" href="${id}.html"${ici(id, page)}>${nom}</a>`).join('')}</nav>`;

const carte = (p, sizes, h) => `
      <li class="piece"><a href="${p.id}.html">
        <div class="cadre pousse">${image(p.id + '-1', p.photos[0], sizes)}${image(p.id + '-2', '', sizes, 'loading="lazy" class="dessus"')}</div>
        <${h}>${p.nom}</${h}><p>${prix(p)}</p>
      </a></li>`;
const grille = (liste, h = 'h3', cl = '') => `<ul class="grille ${cl}">${liste.map((p, i) => carte(p, `(min-width:900px) ${cl ? 40 : 25}vw, ${cl === 'n3' && !i ? 100 : 50}vw`, h)).join('')}
    </ul>`;
const tuiles = (liste) => `<ul class="tuiles n${liste.length}">${liste.map((c) => `
      <li class="piece"><a href="${c.id}.html"><div class="cadre pousse">${image(c.image, c.alt, '(min-width:900px) 60vw, 100vw')}</div><h3>${c.nom}</h3></a></li>`).join('')}
    </ul>`;

// « base » : vide sur l'accueil (ancres douces), index.html ailleurs.
const entete = (base, page) => `<header class="entete">
  <a class="marque" href="${base || '#accueil'}" aria-label="VITA, accueil"><span class="marque-arbre"></span></a>
  <div class="outils">
    <a class="menu-secours lien" href="#pied">Menu</a>
    <button class="panier-bouton" type="button" aria-haspopup="dialog" hidden>Panier <span class="compte" aria-hidden="true">0</span><span class="sr"></span></button>
    <button class="menu-bouton" type="button" aria-expanded="false" aria-controls="menu" hidden><span class="menu-libelle">Menu</span><svg class="menu-feuille" viewBox="0 -11 32 22" aria-hidden="true"><path d="M0 0C6-10 20-11 32 0C20 11 6 10 0 0Z"/></svg></button>
  </div>
</header>

<div class="menu" id="menu" hidden>
  <nav aria-label="Menu principal">
    <ul>
${rayons.map(([id, nom]) => `      <li><a class="lien" href="${id}.html"${ici(id, page)}>${nom === 'Tout' ? 'Boutique' : nom}</a></li>`).join('\n')}
      <li><a class="lien" href="${base}#histoire">Histoire</a></li>
      <li><a class="lien" href="${base}#contact">Contact</a></li>
    </ul>
  </nav>
</div>

<dialog class="panier" aria-labelledby="t-panier">
  <div class="panier-tete"><h2 id="t-panier">Panier</h2><button class="fermer" type="button">Fermer</button></div>
  <ul class="lignes"></ul>
  <div class="panier-vide"><p>Votre panier est vide.</p><a class="bouton" href="boutique.html"><span>Voir la boutique</span></a></div>
  <div class="panier-pied"><p class="total"></p><a class="bouton" target="_blank" rel="noopener" href="${wa('Bonjour VITA')}"><span>Commander sur WhatsApp</span></a>
  <p class="note">Votre commande s’ouvre dans WhatsApp, prête à envoyer. Rien n’est payé en ligne.</p></div>
</dialog>`;

const pied = (base) => `<footer class="pied" id="pied">
  <nav aria-label="Plan du site">${rayons.map(([id, nom]) => `<a class="lien" href="${id}.html">${nom === 'Tout' ? 'Boutique' : nom}</a>`).join('')}<a class="lien" href="${base}#histoire">Histoire</a><a class="lien" href="${base}#valeurs">Valeurs</a><a class="lien" href="${base}#contact">Contact</a></nav>
  <!-- Réseaux : remplacez chaque nom par un lien. -->
  <p>${[1, 2, 3].map((i) => trou(`[Réseau ${i}]`)).join('\u2002 ')}</p>
</footer>`;

/* ---------- accueil ---------- */
let accueil = lire('accueil.html');
const galerie = D.accueil.map(de).map((p) => `          <li class="produit"><a href="${p.id}.html">
            <figure>
              <div class="cadre pousse">${image(p.id + '-1', p.photos[0], '(min-width:900px) 36vw, 84vw')}</div>
              <figcaption><h3>${p.nom}</h3><p>${prix(p)}</p></figcaption>
            </figure>
          </a></li>`).join('\n') + '\n          <li class="suite"><a class="bouton" href="boutique.html"><span>Toute la boutique</span></a></li>';
for (const [nom, t] of Object.entries({ entete: entete('', ''), pied: pied(''), galerie })) {
  const re = new RegExp(`<!-- gen:${nom} -->[\\s\\S]*?<!-- /gen:${nom} -->`);
  if (!re.test(accueil)) throw new Error('repère manquant : ' + nom);
  accueil = accueil.replace(re, () => t);
}
// Retour depuis une fiche : la photo reprend sa place au lieu de s'ouvrir à nouveau.
const retour = `<script>
addEventListener('pagereveal', function (e) {
  if (e.viewTransition) e.viewTransition.ready.catch(function () {});   // transition sautée : la page change simplement
  if (!e.viewTransition || !window.navigation || !navigation.activation || !navigation.activation.from) return;
  var f = navigation.activation.from.url.split('/').pop().split(/[?#]/)[0];
  var i = f && !document.querySelector('.fiche') && document.querySelector('.pousse img[src^="img/' + f.replace('.html', '') + '-"]');
  if (i) { i.style.viewTransitionName = 'piece'; i.parentNode.classList.add('vu'); e.viewTransition.finished.then(function () { i.style.viewTransitionName = ''; }, function () {}); }
});
</script>
`;
accueil = accueil.replace('<link rel="stylesheet" href="css/style.css">', retour + '<link rel="stylesheet" href="css/style.css">');
ecrire('index.html', accueil);
const sym = accueil.match(/<symbol id="feuille"[\s\S]*?<\/symbol>/)[0];
const tete = accueil.slice(0, accueil.indexOf('<body'));

/* ---------- autres pages ---------- */
const page = ({ fichier, titre, desc, corps, plus = '' }) => {
  const nom = fichier.replace('.html', '');
  let t = tete.replace(/<title>.*<\/title>/, `<title>${titre}</title>`).replace(/<script type="application\/ld\+json">.*<\/script>\n/, plus);
  for (const [a, v] of [['name="description"', desc], ['property="og:title"', titre], ['property="og:description"', desc]]) t = t.replace(new RegExp(`(<meta ${a} content=")[^"]*`), (_, x) => x + v);
  ecrire(fichier, `${t}<body class="page">
<svg class="symboles" aria-hidden="true" focusable="false">${sym}</svg>
<a class="evitement" href="#contenu">Aller au contenu</a>
${entete('index.html', nom)}

<main id="contenu">
${corps}
</main>

${pied('index.html')}
<svg class="curseur" viewBox="0 -11 32 22" aria-hidden="true" focusable="false"><use href="#feuille" x="0" y="-11" width="32" height="22"/></svg>
<script src="js/vendor/gsap.min.js" defer></script>
<script src="js/produits.js" defer></script>
<script src="js/commun.js" defer></script>
</body>
</html>
`);
};

page({
  fichier: 'boutique.html', titre: 'Boutique VITA : toutes les pièces',
  desc: 'Toutes les pièces VITA femme et homme : t-shirts, robe, ensembles, hoodies et vestes à l’arbre aux racines en cœur.',
  corps: `  <section class="rayon" aria-labelledby="t-rayon"><h1 class="titre" id="t-rayon">Toutes les pièces</h1>${filtre('boutique')}
    ${grille(P, 'h2')}</section>`,
});

for (const c of C) {
  const L = P.filter((p) => p.collection === c.id);
  page({
    fichier: c.id + '.html', titre: `${c.nom} VITA`, desc: `Collection ${c.nom} de VITA : ${L.map((p) => p.nom).join(', ')}.`,
    corps: `  <section class="rayon" aria-labelledby="t-rayon"><h1 class="titre" id="t-rayon">${c.nom}</h1>${filtre(c.id)}
    ${grille(L, 'h2', 'n' + L.length)}</section>
  <section class="bloc" aria-labelledby="t-autres"><h2 class="titre" id="t-autres">Autres collections</h2>${tuiles(C.filter((d) => d !== c))}</section>`,
  });
}

// Mur de photos : toutes les images, mélangées pour que deux vues d'une même pièce ne se suivent pas.
const mur = [0, 1, 2].flatMap((i) => P.filter((p) => p.photos[i]).map((p) => [p, i]));
page({
  fichier: 'photos.html', titre: 'Photos VITA', desc: 'La collection VITA en images : chaque photo mène à sa pièce.',
  corps: `  <section class="rayon" aria-labelledby="t-rayon"><h1 class="titre" id="t-rayon">Photos</h1>${filtre('photos')}
    <ul class="mur">${mur.map(([p, i]) => `
      <li><a href="${p.id}.html"><div class="cadre pousse">${image(`${p.id}-${i + 1}`, `${p.photos[i]}. Voir la pièce : ${p.nom}`, '(min-width:900px) 25vw, 50vw')}</div></a></li>`).join('')}${D.details.map((d) => `
      <li><div class="cadre pousse">${image(d.image, d.alt, '(min-width:900px) 25vw, 50vw')}</div></li>`).join('')}
    </ul></section>`,
});

for (const p of P) {
  const col = C.find((c) => c.id === p.collection), autre = p.autre_couleur && de(p.autre_couleur);
  const suite = [...P.filter((q) => q !== p && q.collection === p.collection), ...P.filter((q) => q.collection !== p.collection)].slice(0, 4);
  page({
    fichier: p.id + '.html', titre: `${p.nom} VITA`, desc: `${p.nom} VITA, imprimé de l’arbre aux racines en cœur. Commande sur WhatsApp.`,
    plus: p.prix == null ? '' : `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Product', name: `${p.nom} VITA`, brand: 'VITA', offers: { '@type': 'Offer', price: p.prix, priceCurrency: D.devise } })}</script>\n`,
    corps: `  <nav class="fil" aria-label="Fil d’Ariane"><a class="lien" href="boutique.html">Boutique</a> / <a class="lien" href="${col.id}.html">${col.nom}</a> / <span aria-current="page">${p.nom}</span></nav>
  <article class="fiche" data-id="${p.id}">
    <div class="photos n${p.photos.length}">
      <!-- Visuels détourés : à remplacer par les photos du vrai vêtement dès qu'elles existent (1440 × 1800 px, et 900 × 1125 px pour les fichiers -s). -->
${p.photos.map((a, i) => `      <a class="photo" href="img/${p.id}-${i + 1}.webp" aria-label="Agrandir : ${a}"><div class="cadre${i ? ' pousse' : ''}">${image(`${p.id}-${i + 1}`, a, p.photos.length < 3 ? '(min-width:900px) 32vw, 86vw' : `(min-width:900px) ${i ? 22 : 43}vw, 86vw`, i ? 'loading="lazy"' : 'fetchpriority="high"')}</div></a>`).join('\n')}
    </div>
    <div class="achat">
      <h1 class="titre">${p.nom}</h1>
      <p class="prix">${prix(p)}</p>
      ${autre ? `<div class="choix"><p>Couleur</p><div class="options"><a aria-current="true">${p.couleur}</a><a href="${autre.id}.html">${autre.couleur}</a></div></div>` : ''}
      <form class="ajout" hidden>
        ${p.tailles.length ? `<fieldset class="choix"><legend>Taille${p.tailles_a_confirmer ? ` ${trou('[à confirmer]')}` : ''}</legend><div class="options">${p.tailles.map((t) => `<label><input type="radio" name="taille" value="${t}"><span>${t}</span></label>`).join('')}</div><p class="erreur" role="alert"></p></fieldset>` : ''}
        <button class="bouton" type="submit"><span>Ajouter au panier</span></button>
      </form>
      <a class="bouton clair" target="_blank" rel="noopener" href="${wa(`Bonjour VITA, je suis intéressé(e) par : ${p.nom}.`)}"><span>Poser une question</span></a>
      <dl><div><dt>Matière et coupe</dt><dd>${trou('[À compléter]')}</dd></div><div><dt>Livraison</dt><dd>${trou('[Zones, délais et tarif]')}</dd></div><div><dt>Commande</dt><dd>Sur WhatsApp, au ${numero}.</dd></div></dl>
    </div>
  </article>
  <dialog class="visionneuse" aria-label="Photos : ${p.nom}">
    <div><span class="rang" aria-live="polite"></span><button class="fermer" type="button">Fermer</button></div>
    <figure><img src="img/${p.id}-1-s.webp" width="1200" height="1500" loading="lazy" alt=""></figure>
    <div><button class="avant" type="button">Précédente</button><button class="apres" type="button">Suivante</button></div>
  </dialog>
  <section class="bloc" aria-labelledby="t-suite"><h2 class="titre" id="t-suite">À voir aussi</h2>${grille(suite)}</section>`,
  });
}

ecrire('js/produits.js', `// Fichier généré par outils/generer-site.mjs à partir de outils/produits.json.\nwindow.VITA = ${JSON.stringify({ devise: D.devise, whatsapp: D.whatsapp, produits: Object.fromEntries(P.map((p) => [p.id, { nom: p.nom, prix: p.prix, tailles: p.tailles }])) }, null, 1)};\n`);
console.log(`${3 + C.length + P.length} pages écrites`);
