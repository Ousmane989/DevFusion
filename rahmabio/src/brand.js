'use strict';

// ------------------------------------------------------------------
// LOGO — SOURCE UNIQUE
// ⚠ PROVISOIRE : le fichier du logo Rahmabio n'a pas été reçu. Ce tracé suit
// seulement la description (5 feuilles vertes, un point brun, le nom).
// Pour installer le vrai logo, remplacez les 5 tracés, le point et le nom
// ci-dessous : en-tête, pied de page, ouverture, remerciement et favicon
// se mettent à jour partout.
// Ordre des feuilles = ordre d'ouverture. Toutes partent du point (DOT).
// ------------------------------------------------------------------
const PROVISIONAL = true;
const VIEWBOX = '0 0 200 164';
const DOT = { x: 100, y: 148, r: 7, color: '#7A4B2E' };

// Une feuille : base au point, pointe à `len`, largeur `w`, inclinée de `a` degrés.
function leaf(a, len, w, color) {
  const base = 13; // petit espace entre le point et la feuille
  const t = (a * Math.PI) / 180;
  const at = (x, y) => {
    const px = DOT.x + x * Math.cos(t) - y * Math.sin(t);
    const py = DOT.y + x * Math.sin(t) + y * Math.cos(t);
    return `${px.toFixed(1)} ${py.toFixed(1)}`;
  };
  const d = `M${at(0, -base)}C${at(-w, -base - len * 0.22)} ${at(-w * 0.92, -len * 0.7)} ${at(0, -len)}C${at(w * 0.92, -len * 0.7)} ${at(w, -base - len * 0.22)} ${at(0, -base)}Z`;
  return { d, color };
}

const LEAVES = [
  leaf(0, 128, 40, '#24452F'),
  leaf(-40, 116, 37, '#5A8A3C'),
  leaf(40, 116, 37, '#5A8A3C'),
  leaf(-78, 100, 30, '#B0CD88'),
  leaf(78, 100, 30, '#84A074'),
];

function symbol({ cls = 'logo-mark', leafCls = 'lf', title = '' } = {}) {
  return `<svg class="${cls}" viewBox="${VIEWBOX}" ${title ? `role="img" aria-label="${title}"` : 'aria-hidden="true"'} focusable="false">`
    + LEAVES.map((l, i) => `<path class="${leafCls} ${leafCls}-${i + 1}" fill="${l.color}" d="${l.d}"/>`).reverse().join('')
    + `<circle class="dot" cx="${DOT.x}" cy="${DOT.y}" r="${DOT.r}" fill="${DOT.color}"/></svg>`;
}

const logo = () => `<span class="logo" dir="ltr">${symbol()}<span class="logo-name">Rahmabio</span></span>`;

function favicon() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -18 200 200">${LEAVES.map((l) => `<path fill="${l.color}" d="${l.d}"/>`).reverse().join('')}<circle cx="${DOT.x}" cy="${DOT.y}" r="${DOT.r + 3}" fill="${DOT.color}"/></svg>`;
}

module.exports = { PROVISIONAL, VIEWBOX, DOT, LEAVES, symbol, logo, favicon };
