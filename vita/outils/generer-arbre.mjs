// Génère tous les dessins végétaux du site et les insère dans index.html,
// entre les repères <!-- gen:nom --> et <!-- /gen:nom -->.
// Usage : node outils/generer-arbre.mjs
// Repère de dessin : x = 0 est l'axe du tronc, décalé de CX dans le SVG.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const CX = 300;                       // viewBox de l'arbre : 0 0 600 960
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
const miroir = (c, j = 0) => c.map(([x, y], i) => [-x + (i === 3 ? entre(-j, j) : 0), y + (i === 3 ? entre(-j, j) : 0)]);

/* ---------- feuille ---------- */
const FEUILLE = 'M0 0C6-10 20-11 32 0C20 11 6 10 0 0Z';
const feuilleEn = (x, y, deg, s) => {   // même feuille, coordonnées absolues (silhouette)
  const r = (deg * Math.PI) / 180, k = (px, py) => `${n(x + s * (px * Math.cos(r) - py * Math.sin(r)))} ${n(y + s * (px * Math.sin(r) + py * Math.cos(r)))}`;
  return `M${k(0, 0)}C${k(6, -10)} ${k(20, -11)} ${k(32, 0)}C${k(20, 11)} ${k(6, 10)} ${k(0, 0)}Z`;
};

/* ---------- ramure ---------- */
const maitresses = [
  [[[4, 520], [60, 470], [150, 470], [222, 402]], 17],
  [[[3, 490], [45, 410], [130, 385], [243, 292]], 17],
  [[[2, 465], [25, 350], [110, 300], [206, 160]], 16],
  [[[0, 440], [8, 310], [70, 210], [112, 62]], 14],
];
const branches = [], feuilles = [];
const dansCime = (x, y, m = 0) => Math.hypot(x, (y - 268) * 1.02) < 272 - m;
const ajouteFeuille = (x, y, a, s) => {
  const r = a * Math.PI / 180, mx = x + Math.cos(r) * 17 * s, my = y + Math.sin(r) * 17 * s;
  if (!dansCime(x + Math.cos(r) * 30 * s, y + Math.sin(r) * 30 * s)) return;
  if (my > 462 || (Math.abs(mx) < 26 && my > 400)) return;
  if (feuilles.some((f) => Math.hypot(f.mx - mx, f.my - my) < 19)) return;
  feuilles.push({ x, y, a, s, mx, my });
};
const pousse = (c, w, rang, t0) => {
  branches.push({ c, w, rang });
  const L = Math.hypot(c[3][0] - c[0][0], c[3][1] - c[0][1]);
  if (rang < 2) {
    let cote = alea() > 0.5 ? 1 : -1;
    for (let t = t0; t < 0.95; t += rang ? 0.24 : 0.115) {
      const o = pt(c, t), a = angle(c, t) + cote * entre(0.6, 0.95);
      let l = L * (rang ? 0.42 : 0.36) * (1.15 - t * 0.55);
      while (l > 12 && !dansCime(o[0] + Math.cos(a - cote * 0.35) * l, o[1] + Math.sin(a - cote * 0.35) * l, 26)) l -= 6;
      if (l > 24) pousse(rameau(o, a, l, -cote * 0.45), w * (rang ? 0.55 : 0.4) * (1.1 - t * 0.5), rang + 1, 0.4);
      cote *= -1;
    }
  }
  ajouteFeuille(...pt(c, 1), (angle(c, 1) * 180) / Math.PI, entre(0.92, 1.05));
  for (let t = 0.94, k = 1; t > (rang ? 0.25 : 0.5); t -= 13 / L, k *= -1)
    ajouteFeuille(...pt(c, t), (angle(c, t) * 180) / Math.PI + k * entre(38, 56), entre(0.78, 0.98));
};
pousse([[0, 450], [-7, 310], [9, 180], [0, 38]], 15, 0, 0.32);
for (const [c, w] of maitresses) { pousse(c, w, 0, 0.34); pousse(miroir(c, 5), w, 0, 0.34); }

/* ---------- tronc, cœur, racines ---------- */
const TRONC = 'M289 430C290 500 289 545 278 585C268 612 238 606 202 604C240 622 266 640 285 668L300 690L315 668C334 640 360 622 398 604C362 606 332 612 322 585C311 545 310 500 311 430Z'; // déjà décalé de CX
const coeurD = [[[0, 672], [30, 578], [196, 570], [196, 704]], [[196, 704], [196, 800], [78, 868], [0, 948]]];
const coeurG = coeurD.map((c) => miroir(c));
const trace = (cs, dx = CX) => `M${n(cs[0][0][0] + dx)} ${n(cs[0][0][1])}` + cs.map((c) => 'C' + c.slice(1).map((p) => `${n(p[0] + dx)} ${n(p[1])}`).join(' ')).join('');
const racinesD = [
  [[[5, 660], [34, 715], [12, 800], [46, 876]], 10],
  [[[8, 655], [62, 690], [62, 760], [98, 828]], 10],
  [[[12, 650], [90, 655], [112, 715], [146, 772]], 9],
  [[[20, 642], [90, 612], [150, 625], [171, 696]], 8],
];
const racines = [{ c: [[0, 660], [-9, 740], [10, 830], [0, 930]], w: 13, rang: 0 }];
const ajouteRacine = (c, w) => {
  racines.push({ c, w, rang: 0 });
  const s = c[3][0] > 0 ? 1 : -1;
  [[0.36, 1], [0.6, -1], [0.78, 1]].forEach(([t, k]) => racines.push({ c: rameau(pt(c, t), angle(c, t) + s * k * 0.6, 58 - t * 30, -s * k * 0.15), w: w * 0.42, rang: 1 }));
};
for (const [c, w] of racinesD) { ajouteRacine(c, w); ajouteRacine(miroir(c, 3), w); }

/* ---------- SVG de l'arbre ---------- */
const dec = (c) => c.map(([x, y]) => [x + CX, y]);
const forme = (b, cls) => `<path class="${cls}" data-o="${n(b.c[0][0] + CX)} ${n(b.c[0][1])}" d="${effile(dec(b.c), b.w, b.rang ? 1 : 1.8)}"/>`;
const ordre = [...feuilles].sort((a, b) => Math.hypot(a.mx, a.my - 440) - Math.hypot(b.mx, b.my - 440));
const arbre = [
  `<g data-part="racines">${racines.map((r) => forme(r, 'racine r' + r.rang)).join('')}</g>`,
  `<g data-part="coeur" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"><path pathLength="1000" d="${trace(coeurG)}"/><path pathLength="1000" d="${trace(coeurD)}"/></g>`,
  `<g data-part="tronc"><path d="${TRONC}"/></g>`,
  `<g data-part="branches">${[0, 1, 2].map((k) => branches.filter((b) => b.rang === k).map((b) => forme(b, 'branche b' + k)).join('')).join('')}</g>`,
  `<g data-part="feuilles">${ordre.map((f) => `<path d="${FEUILLE}" transform="translate(${n(f.x + CX)} ${n(f.y)}) rotate(${n(f.a)}) scale(${n(f.s * 10) / 10})"/>`).join('')}</g>`,
].join('\n');
const silhouette = [...racines, ...branches].map((b) => effile(dec(b.c), b.w, b.rang ? 1 : 1.8, 0, 3)).join('') + TRONC
  + ordre.map((f) => feuilleEn(f.x + CX, f.y, f.a, f.s)).join('');
const symboles = `<symbol id="arbre-plein" viewBox="0 0 600 960"><path d="${silhouette}"/><path fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" d="${trace(coeurG)}${trace(coeurD)}"/></symbol>
<symbol id="feuille" viewBox="0 -11 32 22"><path d="${FEUILLE}"/></symbol>
<symbol id="coeur" viewBox="96 590 408 366"><path fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round" d="${trace(coeurG)}${trace(coeurD)}"/></symbol>`;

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
const grand = (cs) => cs.map((c) => c.map(([x, y]) => [x * 1.02 + 500, (y - 672) * 1.3 + 2520]));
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
console.log(`${branches.length} branches, ${feuilles.length} feuilles, ${racines.length} racines, ${Math.round(html.length / 1024)} Ko`);
