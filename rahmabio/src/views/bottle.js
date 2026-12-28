'use strict';

// Le « moment fort » : un flacon au centre et ses ingrédients autour.
// Tout est vectoriel (quelques Ko) et net sur tous les écrans.
const { symbol } = require('../brand');

const bottle = () => `<div class="bottle"><svg viewBox="0 0 220 470" focusable="false">
<defs>
  <linearGradient id="g-glass" x1="0" x2="1"><stop offset="0" stop-color="#4a2410"/><stop offset=".12" stop-color="#8a4a1c"/><stop offset=".3" stop-color="#b56a2a"/><stop offset=".55" stop-color="#8f4c1d"/><stop offset=".85" stop-color="#6b3514"/><stop offset="1" stop-color="#3c1c0c"/></linearGradient>
  <linearGradient id="g-shade" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ffd9a0" stop-opacity=".28"/><stop offset=".4" stop-color="#ffd9a0" stop-opacity="0"/><stop offset="1" stop-color="#2a1206" stop-opacity=".45"/></linearGradient>
  <linearGradient id="g-cap" x1="0" x2="1"><stop offset="0" stop-color="#16291c"/><stop offset=".25" stop-color="#3f6a4c"/><stop offset=".5" stop-color="#24452F"/><stop offset="1" stop-color="#13241a"/></linearGradient>
  <linearGradient id="g-bulb" x1="0" x2="1"><stop offset="0" stop-color="#1b3324"/><stop offset=".3" stop-color="#4c7a59"/><stop offset="1" stop-color="#1b3324"/></linearGradient>
  <linearGradient id="g-label" x1="0" x2="1"><stop offset="0" stop-color="#e3dfd3"/><stop offset=".22" stop-color="#fdfcf8"/><stop offset=".7" stop-color="#f7f4ea"/><stop offset="1" stop-color="#d3cdbd"/></linearGradient>
  <radialGradient id="g-ground"><stop offset="0" stop-color="#24452F" stop-opacity=".34"/><stop offset="1" stop-color="#24452F" stop-opacity="0"/></radialGradient>
</defs>
<ellipse cx="110" cy="452" rx="108" ry="15" fill="url(#g-ground)"/>
<path d="M92 14c0-8 8-12 18-12s18 4 18 12l4 56H88Z" fill="url(#g-bulb)"/>
<rect x="76" y="68" width="68" height="54" rx="7" fill="url(#g-cap)"/>
<path d="M84 76v38M92 76v38M100 76v38M108 76v38M116 76v38M124 76v38M132 76v38" stroke="#0f1f15" stroke-opacity=".45" stroke-width="1.6"/>
<path d="M84 120h52v18c0 12 58 20 58 66v216c0 18-12 30-30 30H56c-18 0-30-12-30-30V204c0-46 58-54 58-66Z" fill="url(#g-glass)"/>
<path d="M84 120h52v18c0 12 58 20 58 66v216c0 18-12 30-30 30H56c-18 0-30-12-30-30V204c0-46 58-54 58-66Z" fill="url(#g-shade)"/>
<path d="M106 122v108" stroke="#ffe6bd" stroke-opacity=".28" stroke-width="7" stroke-linecap="round"/>
<path d="M44 196c4-22 26-32 40-42" stroke="#fff" stroke-opacity=".5" stroke-width="5" stroke-linecap="round" fill="none"/>
<path d="M36 214v206" stroke="#fff" stroke-opacity=".26" stroke-width="5" stroke-linecap="round"/>
<rect x="26" y="238" width="168" height="158" fill="url(#g-label)"/>
<path d="M26 244h168M26 390h168" stroke="#84A074" stroke-opacity=".6"/>
<text x="110" y="366" text-anchor="middle" font-family="'Cormorant Garamond', serif" font-size="33" font-weight="600" fill="#24452F">Rahmabio</text>
</svg>${symbol({ cls: 'bottle-mark', leafCls: 'bl' })}</div>`;

const veined = (c, vein) => `<svg viewBox="0 0 60 140"><path fill="${c}" d="M30 138C2 108-2 48 30 2c32 46 28 106 0 136Z"/><path fill="#fff" fill-opacity=".1" d="M30 138C2 108-2 48 30 2Z"/><path d="M30 134V20M30 112 14 92M30 112l16-20M30 88 11 66M30 88l19-22M30 64 15 46M30 64l15-18" stroke="${vein}" stroke-opacity=".5" stroke-width="1.4" fill="none"/></svg>`;
const aloe = '<svg viewBox="0 0 60 140"><path fill="#6f9a56" d="M12 138C4 90 16 34 46 2c4 40 8 92-6 136Z"/><path fill="#9cc07c" d="M24 138C18 92 26 44 46 2c-2 44 0 92-8 136Z"/><path d="m13 104-6-3M14 82l-6-4M19 60l-6-4M27 38l-5-5" stroke="#52793d" stroke-width="2.4" stroke-linecap="round"/></svg>';
const drop = (id) => `<svg viewBox="0 0 60 80"><defs><radialGradient id="${id}" cx=".38" cy=".62" r=".7"><stop offset="0" stop-color="#ffe9ad"/><stop offset=".45" stop-color="#e9b44c"/><stop offset="1" stop-color="#a86a1c"/></radialGradient></defs><path fill="url(#${id})" d="M30 2c10 20 26 34 26 50a26 26 0 0 1-52 0C4 36 20 22 30 2Z"/><path d="M15 50c0 9 5 15 11 17" stroke="#fff" stroke-opacity=".75" stroke-width="3.5" stroke-linecap="round" fill="none"/></svg>`;
const seed = (c, hi) => `<svg viewBox="0 0 50 70"><path fill="${c}" d="M25 2c16 14 22 30 20 44-2 14-10 22-20 22S7 60 5 46C3 32 9 16 25 2Z"/><path fill="${hi}" fill-opacity=".55" d="M21 14C13 25 10 36 12 48c-6-10-3-24 9-34Z"/><path d="M25 8c4 18 4 36 0 54" stroke="#000" stroke-opacity=".18" stroke-width="1.8" fill="none"/></svg>`;

// [étape, x %, y %, taille % de la scène, angle, dessin]
const ITEMS = [
  [1, 19, 24, 13, -48, veined('#24452F', '#B0CD88')], [1, 80, 18, 12, 38, veined('#5A8A3C', '#eaf3dc')], [1, 11, 60, 14, -76, aloe],
  [1, 88, 55, 13, 70, veined('#84A074', '#24452F')], [1, 27, 89, 10, -112, veined('#B0CD88', '#5A8A3C')], [1, 78, 88, 11, 118, veined('#24452F', '#B0CD88')],
  [2, 29, 44, 7, 0, drop('d1')], [2, 72, 36, 8.5, 0, drop('d2')], [2, 64, 10, 5.5, 0, drop('d3')], [2, 25, 72, 5, 0, drop('d4')], [2, 74, 69, 6.5, 0, drop('d5')],
  [3, 34, 11, 5, -30, seed('#7A4B2E', '#e0b48e')], [3, 91, 33, 4.5, 28, seed('#3d2415', '#a87a55')], [3, 5, 40, 5, -62, seed('#a97445', '#f1d3ae')], [3, 17, 78, 4.5, 40, seed('#3d2415', '#a87a55')],
  [3, 87, 76, 5.5, -18, seed('#7A4B2E', '#e0b48e')], [3, 38, 27, 3.8, 14, seed('#a97445', '#f1d3ae')], [3, 95, 45, 4.2, 64, seed('#7A4B2E', '#e0b48e')], [3, 90, 93, 4, 8, seed('#a97445', '#f1d3ae')],
];
const INGREDIENTS = ITEMS.map(([s, x, y, w, a, svg]) => `<span class="ing" data-step="${s}" data-a="${a}" style="--x:${x}%;--y:${y}%;--w:${w}%;--a:${a}deg">${svg}</span>`).join('');

module.exports = { bottle, INGREDIENTS };
