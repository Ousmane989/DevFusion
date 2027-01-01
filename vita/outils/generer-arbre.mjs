// Assemble l'arbre du logo (logo.json) et génère tous les dessins végétaux du site, puis les insère dans index.html,
// entre les repères <!-- gen:nom --> et <!-- /gen:nom -->.
// Usage : node outils/generer-arbre.mjs
// Repère de dessin : x = 0 est l'axe du tronc, décalé de CX dans le SVG.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const CX = 300;                       // viewBox de l'arbre : 0 0 600 960
const logo = JSON.parse(readFileSync(new URL('logo.json', import.meta.url), 'utf8'));   // tracé du vrai logo, voir tracer-logo.py
let graine = 11;
const alea = () => { graine = (graine * 16807) % 2147483647; return graine / 2147483647; };
const entre = (a, b) => a + (b - a) * alea();
const n = (v) => String(Math.round(v * 10) / 10);

/* ---------- outils de courbe ---------- */
const pt = (c, t) => {
  const u = 1 - t, [a, b, d, e] = c;
  return [0, 1].map((i) => u * u * u * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * d[i] + t * t * t * e[i]);
};
const angle = (c, t) => {
  const [x1, y1] = pt(c, Math.max(0, t - 0.01)), [x2, y2] = pt(c, Math.min(1, t + 0.01));
  return Math.atan2(y2 - y1, x2 - x1);
};
const lisse = (p) => {                // Catmull-Rom vers Bézier
  let d = '';
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c;
    d += `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (e[0] - b[0]) / 6)} ${n(c[1] - (e[1] - b[1]) / 6)} ${n(c[0])} ${n(c[1])}`;
  }
  return d;
};
// Forme pleine qui s'affine de w0 à w1 le long de la courbe.
const effile = (c, w0, w1, dx = 0, pas = 6) => {
  const g = [], r = [];
  for (let i = 0; i <= pas; i++) {
    const t = i / pas, [x, y] = pt(c, t), a = angle(c, t), w = (w0 + (w1 - w0) * Math.pow(t, 0.8)) / 2;
    g.push([x + dx + Math.sin(a) * w, y - Math.cos(a) * w]);
    r.unshift([x + dx - Math.sin(a) * w, y + Math.cos(a) * w]);
  }
  return `M${n(g[0][0])} ${n(g[0][1])}${lisse(g)}L${n(r[0][0])} ${n(r[0][1])}${lisse(r)}Z`;
};
// Rameau courbe : part d'un point avec un angle et une longueur.
const rameau = (o, a, l, courbure) => {
  const f = (k, da) => [o[0] + Math.cos(a + da) * l * k, o[1] + Math.sin(a + da) * l * k];
  return [o, f(0.35, 0), f(0.7, courbure * 0.5), f(1, courbure)];
};

/* ---------- feuille ---------- */
const FEUILLE = 'M0 0C6-10 20-11 32 0C20 11 6 10 0 0Z';

/* ---------- arbre du logo ---------- */
const coeurD = [[[0, 606], [45, 560], [200, 528], [200, 667]], [[200, 667], [200, 782], [94, 858], [0, 946]]];
const coeurG = coeurD.map((c) => c.map(([x, y]) => [-x, y]));
const trace = (cs, dx = CX) => `M${n(cs[0][0][0] + dx)} ${n(cs[0][0][1])}` + cs.map((c) => 'C' + c.slice(1).map((p) => `${n(p[0] + dx)} ${n(p[1])}`).join(' ')).join('');
const morceau = (p) => `<path data-o="${p.o.join(' ')}" data-t="${p.t0} ${p.t1}" d="${p.d}"/>`;
const arbre = [
  // Le cœur est une forme pleine, dévoilée par un trait qui le parcourt.
  `<mask id="trace-coeur" maskUnits="userSpaceOnUse" x="0" y="500" width="600" height="460"><g data-part="coeur" fill="none" stroke="#fff" stroke-width="60"><path pathLength="1000" d="${trace(coeurG)}l8 8"/><path pathLength="1000" d="${trace(coeurD)}l-8 8"/></g></mask>`,
  `<g class="coeur-plein" mask="url(#trace-coeur)"><path d="${logo.coeur}"/></g>`,
  `<g data-part="racines"><path data-o="300 590" data-t="0 0.1" d="${logo.souche}"/>${logo.pieces.filter((p) => !p.cime).map(morceau).join('')}</g>`,
  `<g data-part="tronc"><path d="${logo.tronc}"/></g>`,
  `<g data-part="branches">${logo.pieces.filter((p) => p.cime).map(morceau).join('')}</g>`,
  `<g data-part="feuilles">${logo.feuilles.map((f) => `<path d="${f.d}" data-c="${f.c.join(' ')}" transform="translate(${f.x} ${f.y}) rotate(0) scale(1)"/>`).join('')}</g>`,
].join('\n');
// Lettres du logo, relevées point par point (hauteur 149).
const LETTRES = { V: [147, 'M0 0H24L74 123 123 0H147L85 149H61Z'], I: [22, 'M0 0H22V149H0Z'], T: [124, 'M0 0H124V20H73V149H51V20H0Z'], A: [152, 'M65 0H88L152 149H127L114 116H37L24 149H0ZM76 23L45 98H107Z'] };
let avance = 0;
const mot = Object.values(LETTRES).map(([l, d]) => { const g = `<path fill-rule="evenodd" transform="translate(${avance} 0)" d="${d}"/>`; avance += l + 79; return g; }).join('');
const symboles = `<symbol id="arbre-plein" viewBox="0 0 600 960"><path d="${logo.silhouette}"/></symbol>
<symbol id="feuille" viewBox="0 -11 32 22"><path d="${FEUILLE}"/></symbol>
<symbol id="vita" viewBox="0 0 ${avance - 79} 149">${mot}</symbol>
${Object.entries(LETTRES).map(([k, [l, d]]) => `<symbol id="lettre-${k}" viewBox="0 0 ${l} 149"><path fill-rule="evenodd" d="${d}"/></symbol>`).join('')}
<symbol id="coeur" viewBox="96 555 408 396"><path fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round" d="${trace(coeurG)}${trace(coeurD)}"/></symbol>`;

/* ---------- descente dans les racines (viewBox 0 0 1000 3000) ---------- */
graine = 29;
const brins = [];
const profondeur = [];
const ligne = (p, w, y0, y1, op) => profondeur.push(`<path pathLength="1000" data-y="${Math.round(y0)} ${Math.round(y1)}" stroke-width="${n(w)}"${op ? ` opacity="${op}"` : ''} d="M${n(p[0][0])} ${n(p[0][1])}${lisse(p)}"/>`);
for (let i = 0; i < 9; i++) {
  const s = i - 4, p = [], ph = entre(0, 6), amp = entre(60, 150), fond = i % 2;
  for (let k = 0; k <= 14; k++) {
    const t = k / 14, ecart = Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5) * (1 - Math.pow(t, 5));
    p.push([500 + s * 112 * ecart + s * 5 * (1 - t) + Math.sin(t * 9 + ph) * amp * ecart * (1 - t * 0.4), -20 + t * 2540]);
  }
  brins.push({ p, fond });
  ligne(p, fond ? 3.5 : 12 - Math.abs(s) * 1.4, 0, 2520, fond ? 0.5 : 0);
  for (let k = 2; k < 13; k++) {
    if (alea() < 0.3) continue;
    const o = p[k], a = Math.PI / 2 + (alea() > 0.5 ? 1 : -1) * entre(0.5, 1.05), l = entre(90, 240), c = rameau(o, a, l, (Math.PI / 2 - a) * 0.3);
    ligne([0, 0.33, 0.66, 1].map((t) => pt(c, t)), entre(1.2, 3), o[1], o[1] + l, 0.6);
  }
}
const grand = (cs) => cs.map((c) => c.map(([x, y]) => [x + 500, (y - 606) * 1.1 + 2520]));
for (const cs of [coeurG, coeurD]) profondeur.push(`<path pathLength="1000" data-y="2520 2780" stroke-width="9" d="${trace(grand(cs), 0)}"/>`);

/* ---------- branches des valeurs (viewBox 0 0 600 200) ---------- */
const valeur = (g, c) => {
  graine = g;
  const bois = [[c, 9, 1.6, 0]], f = [], L = 560;
  let k = 1;
  for (let t = 0.2; t < 0.97; t += 0.125, k *= -1) {
    const o = pt(c, t), a = angle(c, t) + k * entre(0.45, 0.75), l = 104 - t * 56, r = rameau(o, a, l, -k * 0.4);
    bois.push([r, 3.6, 1, t]);
    f.push([...pt(r, 1), angle(r, 1), entre(0.85, 1.05), t + 0.1]);
    for (const q of [0.45, 0.75]) for (const s of [1, -1]) f.push([...pt(r, q), angle(r, q) + s * 0.8, entre(0.65, 0.85), t + 0.06]);
  }
  f.push([...pt(c, 1), angle(c, 1), 1.15, 1]);
  return bois.map(([b, a, z, t]) => `<path class="bois" data-o="${n(b[0][0])} ${n(b[0][1])}" data-t="${t.toFixed(2)}" d="${effile(b, a, z)}"/>`).join('')
    + f.map(([x, y, a, s, t]) => `<g transform="translate(${n(x)} ${n(y)}) rotate(${n((a * 180) / Math.PI)})"><path class="feuille" data-t="${Math.min(1, t).toFixed(2)}" data-s="${s.toFixed(2)}" transform="scale(${s.toFixed(2)})" d="${FEUILLE}"/></g>`).join('');
};
const sorties = {
  arbre, symboles,
  profondeur: profondeur.join(''),
  valeur1: valeur(3, [[-10, 130], [150, 150], [330, 40], [560, 92]]),
  valeur2: valeur(8, [[-10, 80], [140, 40], [320, 170], [560, 96]]),
  valeur3: valeur(21, [[-10, 150], [160, 90], [350, 120], [560, 60]]),
};

const fichier = fileURLToPath(new URL('../index.html', import.meta.url));
let html = readFileSync(fichier, 'utf8');
for (const [nom, svg] of Object.entries(sorties)) {
  const re = new RegExp(`(<!-- gen:${nom} -->)[\\s\\S]*?(<!-- /gen:${nom} -->)`);
  if (!re.test(html)) throw new Error('repère manquant : ' + nom);
  html = html.replace(re, (_, a, b) => a + '\n' + svg + '\n' + b);
}
writeFileSync(fichier, html);
const coul = '<style>path{fill:#262626}@media(prefers-color-scheme:dark){path{fill:#fff}}</style>';
writeFileSync(fileURLToPath(new URL('../img/feuille.svg', import.meta.url)), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -18 36 36">${coul}<path transform="rotate(-35 16 0)" d="${FEUILLE}"/></svg>\n`);
console.log(`${logo.pieces.length} rameaux et racines, ${logo.feuilles.length} feuilles, ${Math.round(html.length / 1024)} Ko`);
