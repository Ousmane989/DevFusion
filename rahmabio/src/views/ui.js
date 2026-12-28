'use strict';

// Petits éléments partagés par toutes les pages : échappement, icônes, images, liens.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { t, money } = require('../i18n');
const { name } = require('../store');
const { NEEDS } = require('../data/categories');

const stroke = (d) => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const solid = (attr) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path${attr}/></svg>`;
const ICON = {
  tiktok: solid(' d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"'),
  whatsapp: solid(' d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"'),
  cart: stroke('<path d="M4 9h16l-1.6 9.2A2.2 2.2 0 0 1 16.2 20H7.8a2.2 2.2 0 0 1-2.2-1.8L4 9Z"/><path d="M8 9c0-3 1.6-5 4-5s4 2 4 5"/>'),
  search: stroke('<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>'),
  menu: stroke('<path d="M4 8h16M4 16h16"/>'),
  close: stroke('<path d="m6 6 12 12M18 6 6 18"/>'),
  filter: stroke('<path d="M4 7h16M7 12h10M10 17h4"/>'),
  minus: stroke('<path d="M6 12h12"/>'),
  plus: stroke('<path d="M6 12h12M12 6v12"/>'),
};

const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, '');
const lines = (s) => String(s || '').split('\n').map((x) => x.trim()).filter(Boolean);
const href = (lang, p = '/') => (lang === 'ar' ? (p === '/' ? '/ar' : '/ar' + p) : p);

// Empreinte des fichiers : cache d'un an, renouvelé à chaque modification.
const PUBLIC = path.join(__dirname, '..', '..', 'public');
const hashes = new Map();
function asset(p) {
  if (!hashes.has(p) || process.env.NODE_ENV !== 'production') {
    let h = '0';
    try { h = crypto.createHash('sha1').update(fs.readFileSync(path.join(PUBLIC, p))).digest('hex').slice(0, 8); } catch (_) { /* fichier absent */ }
    hashes.set(p, h);
  }
  return `${p}?v=${hashes.get(p)}`;
}

// Chaque image existe en deux largeurs : <base>-480.webp et <base>-1000.webp.
function pic(base, { alt = '', sizes = '50vw', eager = false, cls = '', w = 800, h = 1000, lazySrc = false } = {}) {
  if (!base) return `<span class="no-photo ${cls}" aria-hidden="true"></span>`;
  const b = esc(base);
  const s = lazySrc ? 'data-' : '';
  return `<img class="${cls}" ${s}src="${b}-480.webp" ${s}srcset="${b}-480.webp 480w, ${b}-1000.webp 1000w" sizes="${sizes}" width="${w}" height="${h}" alt="${esc(alt)}" decoding="async" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'}>`;
}

const btn = (label, { to, cls = '', attrs = '' } = {}) => {
  const inner = `<span class="btn-fill" aria-hidden="true"></span><span class="btn-label">${label}</span>`;
  return to ? `<a class="btn ${cls}" href="${esc(to)}" ${attrs}>${inner}</a>` : `<button class="btn ${cls}" ${attrs}>${inner}</button>`;
};

// Feuille décorative (inspirée de celles du logo).
const leafSvg = (color, cls = '', attrs = '') => `<svg class="${cls}" ${attrs} viewBox="0 0 60 140" aria-hidden="true" focusable="false"><path fill="${color}" d="M30 138C2 108-2 48 30 2c32 46 28 106 0 136Z"/><path d="M30 134C31 92 31 58 30 26" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="1.6"/></svg>`;

// Prix à 0 : pas encore fixé. Le produit est visible mais ne peut pas être commandé.
function priceHtml(lang, p, viaWa) {
  if (!p.price) return `<span class="price todo">${t(lang, viaWa ? 'price_wa' : 'price_todo')}</span>`;
  const was = p.compare_price > p.price ? `<s>${money(lang, p.compare_price)}</s> ` : '';
  return `<span class="price">${was}<strong>${money(lang, p.price)}</strong></span>`;
}

// Vente par WhatsApp : tout produit en ligne se commande, même sans prix ni stock saisis.
const viaWhatsapp = (settings) => settings.sales_mode === 'whatsapp';
const waOrder = (lang, wa, p, qty = 1) => `https://wa.me/${wa}?text=${encodeURIComponent(`${t(lang, 'wa_order')}\n• ${qty} × ${name(p, lang)}${p.size ? ` (${p.size})` : ''}`)}`;
const askPrice = (lang, wa, n) => `https://wa.me/${wa}?text=${encodeURIComponent(t(lang, 'wa_price', { name: n }))}`;

function card(lang, p, { settings, sizes = '(min-width: 1000px) 22vw, 46vw' } = {}) {
  const n = name(p, lang); const wa = settings.whatsapp; const viaWa = viaWhatsapp(settings);
  const url = href(lang, '/produit/' + p.slug);
  const needs = p.needs.map((x) => NEEDS.find((y) => y.slug === x)).filter(Boolean).map((x) => x[lang]).join(' ');
  const data = `data-id="${p.id}" data-cat="${esc(p.category)}" data-needs="${esc(p.needs.join(' '))}" data-price="${p.price}" data-sort="${p.sort}" data-name="${esc(n)}" data-text="${esc(`${n} ${name(p, lang, 'short')} ${p.ingredients} ${needs}`.toLowerCase())}"`;
  return `<li class="card" ${data}>
    <a class="card-media" href="${url}" tabindex="-1" aria-hidden="true">${pic(p.images[0], { sizes })}${p.images[1] ? pic(p.images[1], { sizes, cls: 'alt-photo', lazySrc: true }) : ''}
      ${p.is_example ? `<span class="tag">${t(lang, 'example')}</span>` : ''}</a>
    <h3><a href="${url}">${esc(n)}</a></h3>
    ${p.size ? `<p class="card-size"><bdi>${esc(p.size)}</bdi></p>` : ''}
    <div class="card-foot">${priceHtml(lang, p, viaWa)}${!p.price && !viaWa
      ? btn(t(lang, 'ask_price'), { to: askPrice(lang, wa, n), cls: 'btn-small', attrs: `target="_blank" rel="noopener" aria-label="${esc(`${t(lang, 'ask_price')} : ${n} (WhatsApp)`)}"` })
      : p.stock > 0 || viaWa
      ? btn(t(lang, 'add'), { cls: 'btn-small', attrs: `type="button" data-add="${p.id}" aria-label="${esc(t(lang, 'add_cart'))} : ${esc(n)}"` })
      : `<span class="sold">${t(lang, 'sold_out')}</span>`}</div>
  </li>`;
}

module.exports = { ICON, esc, json, lines, href, asset, pic, btn, leafSvg, priceHtml, askPrice, viaWhatsapp, waOrder, card };
