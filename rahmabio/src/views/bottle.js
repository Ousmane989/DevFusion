'use strict';

// Le « moment fort » : le flacon du Mélange d'huiles précieuses au centre,
// redessiné d'après le dépliant, et des plantes, gouttes et graines autour.
// Les dessins sont décoratifs : ils n'annoncent pas la composition du produit.
// Tout est vectoriel (quelques Ko) et net sur tous les écrans.
const { logo } = require('../brand');

const BODY = 'M58 104h104v10c0 8 50 8 50 48v272c0 16-10 26-26 26H34c-16 0-26-10-26-26V162c0-40 50-40 50-48Z';
const text = (y, size, weight, s, fill = '#24452F') => `<text x="110" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="middle">${s}</text>`;
const bottle = () => `<div class="bottle"><svg viewBox="0 0 220 472" focusable="false" direction="ltr">
<defs>
  <linearGradient id="g-oil" x1="0" x2="1"><stop offset="0" stop-color="#a86f06"/><stop offset=".1" stop-color="#dba21a"/><stop offset=".3" stop-color="#f6cf4e"/><stop offset=".6" stop-color="#ecb92c"/><stop offset=".9" stop-color="#cf930f"/><stop offset="1" stop-color="#9a6404"/></linearGradient>
  <linearGradient id="g-shade" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff6d0" stop-opacity=".55"/><stop offset=".3" stop-color="#fff6d0" stop-opacity="0"/><stop offset="1" stop-color="#7a4b00" stop-opacity=".35"/></linearGradient>
  <linearGradient id="g-cap" x1="0" x2="1"><stop offset="0" stop-color="#cfd1cd"/><stop offset=".22" stop-color="#ffffff"/><stop offset=".65" stop-color="#f3f4f1"/><stop offset="1" stop-color="#bfc3bd"/></linearGradient>
  <linearGradient id="g-label" x1="0" x2="1"><stop offset="0" stop-color="#f3e2b0"/><stop offset=".2" stop-color="#fffaea"/><stop offset=".75" stop-color="#fff6dc"/><stop offset="1" stop-color="#eed9a0"/></linearGradient>
  <radialGradient id="g-drop" cx=".4" cy=".65" r=".7"><stop offset="0" stop-color="#ffe9ad"/><stop offset=".5" stop-color="#e9b44c"/><stop offset="1" stop-color="#b97a14"/></radialGradient>
  <radialGradient id="g-ground"><stop offset="0" stop-color="#24452F" stop-opacity=".34"/><stop offset="1" stop-color="#24452F" stop-opacity="0"/></radialGradient>
</defs>
<ellipse cx="110" cy="457" rx="110" ry="14" fill="url(#g-ground)"/>
<path d="${BODY}" fill="url(#g-oil)"/><path d="${BODY}" fill="url(#g-shade)"/>
<path d="M22 172c2-24 24-30 44-38" stroke="#fff" stroke-opacity=".7" stroke-width="5" stroke-linecap="round" fill="none"/>
<path d="M52 98h116v9H52Z" fill="#c58a12"/>
<rect x="42" y="4" width="136" height="96" rx="11" fill="url(#g-cap)"/>
<path d="M56 18v72M68 18v72M80 18v72M92 18v72M104 18v72M116 18v72M128 18v72M140 18v72M152 18v72M164 18v72" stroke="#8f958d" stroke-opacity=".28" stroke-width="1.6"/>
<rect x="18" y="166" width="184" height="258" rx="20" fill="url(#g-label)"/>
<rect x="25" y="173" width="170" height="244" rx="15" fill="none" stroke="#C9A46A" stroke-opacity=".7"/>
${logo('bottle-mark').replace('<svg ', '<svg x="55" y="186" width="110" height="63" ')}
<g class="bottle-text">${text(286, 21, 700, 'Mélange')}${text(309, 17.5, 700, 'd’Huiles Précieuses')}${text(334, 12.5, 500, 'Nourrissant', '#7A4B2E')}</g>
<path fill="url(#g-drop)" d="M110 350c8 15 19 25 19 37a19 19 0 0 1-38 0c0-12 11-22 19-37Z"/><path d="M99 387c0 6 4 10 8 11" stroke="#fff" stroke-opacity=".8" stroke-width="2.6" stroke-linecap="round" fill="none"/>
</svg></div>`;

const veined = (c, vein) => `<svg viewBox="0 0 60 140"><path fill="${c}" d="M30 138C2 108-2 48 30 2c32 46 28 106 0 136Z"/><path fill="#fff" fill-opacity=".1" d="M30 138C2 108-2 48 30 2Z"/><path d="M30 134V20M30 112 14 92M30 112l16-20M30 88 11 66M30 88l19-22M30 64 15 46M30 64l15-18" stroke="${vein}" stroke-opacity=".5" stroke-width="1.4" fill="none"/></svg>`;
const PETAL = 'M60 62C40 50 28 26 42 10c8-8 16-2 18 2 3-5 12-9 19-1 13 16 1 40-19 51Z';
const hibiscus = `<svg viewBox="0 0 120 120">${[0, 72, 144, 216, 288].map((a, i) => `<g transform="rotate(${a} 60 62)"><path d="${PETAL}" fill="${i % 2 ? '#c8283c' : '#d93a4c'}"/><path d="M60 58C58 42 58 30 60 18M58 54c-6-10-9-18-9-28M62 54c6-10 9-18 9-28" stroke="#8f1526" stroke-opacity=".45" stroke-width="1.5" fill="none"/></g>`).join('')}<circle cx="60" cy="62" r="9" fill="#8f1526"/><path d="M60 62c8-8 14-18 24-24" stroke="#f3a27f" stroke-width="3.4" stroke-linecap="round" fill="none"/><g fill="#ffd25e"><circle cx="84" cy="38" r="3.4"/><circle cx="78" cy="38" r="2.6"/><circle cx="85" cy="45" r="2.6"/><circle cx="76" cy="46" r="2.3"/></g></svg>`;
const drop = (id) => `<svg viewBox="0 0 60 80"><defs><radialGradient id="${id}" cx=".38" cy=".62" r=".7"><stop offset="0" stop-color="#ffe9ad"/><stop offset=".45" stop-color="#e9b44c"/><stop offset="1" stop-color="#a86a1c"/></radialGradient></defs><path fill="url(#${id})" d="M30 2c10 20 26 34 26 50a26 26 0 0 1-52 0C4 36 20 22 30 2Z"/><path d="M15 50c0 9 5 15 11 17" stroke="#fff" stroke-opacity=".75" stroke-width="3.5" stroke-linecap="round" fill="none"/></svg>`;
const seed = (c, hi) => `<svg viewBox="0 0 50 70"><path fill="${c}" d="M25 2c16 14 22 30 20 44-2 14-10 22-20 22S7 60 5 46C3 32 9 16 25 2Z"/><path fill="${hi}" fill-opacity=".55" d="M21 14C13 25 10 36 12 48c-6-10-3-24 9-34Z"/><path d="M25 8c4 18 4 36 0 54" stroke="#000" stroke-opacity=".18" stroke-width="1.8" fill="none"/></svg>`;

// [étape, x %, y %, taille % de la scène, angle, dessin]
const G = ['#3f7d2f', '#cfe6b4']; const L = ['#5A8A3C', '#eaf3dc']; const N = ['#a9682f', '#e8b888']; const P = ['#d9b27a', '#fbeccd'];
const ITEMS = [
  [1, 19, 24, 12, -48, veined(...G)], [1, 81, 17, 11, 38, veined(...L)], [1, 11, 61, 17, -14, hibiscus],
  [1, 90, 56, 12, 70, veined(...G)], [1, 21, 90, 10, -112, veined(...L)], [1, 82, 87, 19, 12, hibiscus],
  [2, 23, 43, 7, 0, drop('d1')], [2, 79, 37, 8.5, 0, drop('d2')], [2, 72, 6, 5.5, 0, drop('d3')], [2, 22, 74, 5, 0, drop('d4')], [2, 79, 70, 6.5, 0, drop('d5')],
  [3, 30, 9, 6, -30, seed(...N)], [3, 92, 34, 4.5, 28, seed(...P)], [3, 5, 40, 6, -62, seed(...N)], [3, 9, 78, 4.5, 40, seed(...P)],
  [3, 94, 73, 6, -18, seed(...N)], [3, 17, 10, 4, 14, seed(...P)], [3, 95, 22, 4.2, 64, seed(...N)], [3, 32, 96, 4.4, 80, seed(...P)],
];
const INGREDIENTS = ITEMS.map(([s, x, y, w, a, svg]) => `<span class="ing" data-step="${s}" data-a="${a}" style="--x:${x}%;--y:${y}%;--w:${w}%;--a:${a}deg">${svg}</span>`).join('');

module.exports = { bottle, INGREDIENTS };
