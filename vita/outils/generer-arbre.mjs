// Assemble l'arbre du logo (logo.json, produit par tracer-logo.py) et l'insère dans index.html,
// entre les repères <!-- gen:nom --> et <!-- /gen:nom -->.   Usage : node outils/generer-arbre.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const CX = 300;                       // axe du tronc ; viewBox de l'arbre : 0 0 600 960
const logo = JSON.parse(readFileSync(new URL('logo.json', import.meta.url), 'utf8'));
const n = (v) => String(Math.round(v * 10) / 10);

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
<symbol id="vita" viewBox="0 0 ${avance - 79} 149">${mot}</symbol>
${Object.entries(LETTRES).map(([k, [l, d]]) => `<symbol id="lettre-${k}" viewBox="0 0 ${l} 149"><path fill-rule="evenodd" d="${d}"/></symbol>`).join('')}`;

const fichier = fileURLToPath(new URL('../index.html', import.meta.url));
let html = readFileSync(fichier, 'utf8');
for (const [nom, svg] of Object.entries({ arbre, symboles })) {
  const re = new RegExp(`(<!-- gen:${nom} -->)[\\s\\S]*?(<!-- /gen:${nom} -->)`);
  if (!re.test(html)) throw new Error('repère manquant : ' + nom);
  html = html.replace(re, (_, a, b) => a + '\n' + svg + '\n' + b);
}
writeFileSync(fichier, html);
console.log(`${logo.pieces.length} rameaux et racines, ${logo.feuilles.length} feuilles, ${Math.round(html.length / 1024)} Ko`);
