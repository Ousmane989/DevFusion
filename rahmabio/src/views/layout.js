'use strict';

const crypto = require('crypto');
const { t } = require('../i18n');
const { logo, symbol, LEAVES } = require('../brand');
const { ICON, esc, json, href, asset, btn } = require('./ui');

// Seul script intégré à la page : il décide, avant le premier affichage, si
// l'ouverture est jouée (une fois par visite) et libère les textes si les
// animations n'ont pas démarré après 3 s (réseau lent, script bloqué).
const EARLY = `(function(d,w){var c=d.documentElement.classList;c.add('js');try{if(!sessionStorage.rbIntro){sessionStorage.rbIntro=1;if(d.documentElement.dataset.intro)c.add('with-intro')}}catch(e){}w.addEventListener('pagereveal',function(e){var v=e.viewTransition;if(v){v.ready.catch(function(){});v.finished.catch(function(){});v.updateCallbackDone.catch(function(){})}});setTimeout(function(){if(!w.rbAnim)c.remove('js')},3000)})(document,window)`;
const EARLY_HASH = `'sha256-${crypto.createHash('sha256').update(EARLY).digest('base64')}'`;

const NAV = [['/boutique', 'shop'], ['/a-propos', 'about'], ['/livraison-retours', 'shipping'], ['/faq', 'faq'], ['/contact', 'contact']];
const CLIENT_KEYS = ['added', 'copied', 'e_generic', 'e_network', 'wa_hello', 'wa_order', 'wa_placed', 'count_one', 'count_many', 'remove', 'less', 'more', 'fee_tbd', 'free', 'total', 'total_ex', 'subtotal', 'discount', 'delivery', 'sending', 'promo_ok', 'e_gone', 'currency', 'checkout', 'cart_empty', 'shop', 'news_ok', 'c_ok', 'pay_ref_ok', 'order_wa', 'close'];

function layout(ctx, { title, description, path, body, page = '', noindex = false, image = '/img/hero', ld = [], data = {}, fullTitle = false, preload = '' }) {
  const { lang, settings, base } = ctx;
  const T = (k, v) => t(lang, k, v);
  const other = lang === 'ar' ? 'fr' : 'ar';
  const full = fullTitle ? title : `${title} · Rahmabio`;
  const url = base + href(lang, path);
  const tiktok = `<a class="icon-btn" href="${esc(settings.tiktok_page)}" target="_blank" rel="noopener" aria-label="${T('tiktok_page')} (${T('new_tab')})">${ICON.tiktok}</a>`;
  const client = { lang, page, t: Object.fromEntries(CLIENT_KEYS.map((k) => [k, T(k)])), wa: settings.whatsapp, leaves: LEAVES.map((l) => l.color), urls: { cart: href(lang, '/panier'), checkout: href(lang, '/commande'), shop: href(lang, '/boutique'), product: href(lang, '/produit/') }, ...data };
  const announcement = lang === 'ar' ? settings.announcement_ar : settings.announcement_fr;
  return `<!doctype html>
<html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}"${page === 'home' ? ' data-intro="1"' : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(full)}</title>
<meta name="description" content="${esc(description)}">
${noindex ? '<meta name="robots" content="noindex, follow">' : `<link rel="canonical" href="${esc(url)}">
<link rel="alternate" hreflang="fr" href="${esc(base + href('fr', path))}">
<link rel="alternate" hreflang="ar" href="${esc(base + href('ar', path))}">
<link rel="alternate" hreflang="x-default" href="${esc(base + href('fr', path))}">`}
<meta property="og:site_name" content="Rahmabio">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(full)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(base + image)}-1000.webp">
<meta property="og:locale" content="${lang === 'ar' ? 'ar_MR' : 'fr_FR'}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#FAFAFA">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preload" as="font" type="font/woff2" crossorigin href="${lang === 'ar' ? '/fonts/markazi-arabic.woff2' : '/fonts/cormorant-500.woff2'}">
${preload}
<script>${EARLY}</script>
<link rel="stylesheet" href="${asset('/css/site.css')}">
<script defer src="/vendor/gsap.min.js"></script>
<script defer src="/vendor/ScrollTrigger.min.js"></script>
<script defer src="${asset('/js/app.js')}"></script>
<script defer src="${asset('/js/anim.js')}"></script>
${ld.map((x) => `<script type="application/ld+json">${json(x)}</script>`).join('\n')}
</head>
<body class="page-${page}">
<a class="skip" href="#contenu">${T('skip')}</a>
${page === 'home' ? `<div class="intro" aria-hidden="true">${symbol({ cls: 'intro-mark' })}<span class="logo-name" dir="ltr">Rahmabio</span></div>` : ''}
${announcement ? `<p class="announce">${esc(announcement)}</p>` : ''}
<header class="top">
  <button class="icon-btn only-mobile" type="button" data-open="menu" aria-expanded="false" aria-controls="menu" aria-label="${T('menu')}">${ICON.menu}</button>
  <a class="top-logo" href="${href(lang)}" aria-label="Rahmabio, ${T('home')}">${logo()}</a>
  <nav class="top-nav" aria-label="${T('menu')}">${NAV.map(([p, k]) => `<a href="${href(lang, p)}"${path === p ? ' aria-current="page"' : ''}>${T(k)}</a>`).join('')}</nav>
  <div class="top-tools">
    <a class="lang" href="${href(other, path)}" hreflang="${other}" lang="${other}">${T('other_lang')}</a>
    <a class="icon-btn only-desktop" href="${href(lang, '/boutique')}#recherche" aria-label="${T('search')}">${ICON.search}</a>
    <span class="only-desktop">${tiktok}</span>
    <a class="icon-btn cart-link" href="${href(lang, '/panier')}" aria-label="${T('cart')}">${ICON.cart}<span class="cart-count" hidden>0</span></a>
  </div>
</header>
<dialog class="menu" id="menu" aria-label="${T('menu')}">
  <div class="menu-head">${logo()}<button class="icon-btn" type="button" data-close aria-label="${T('close')}">${ICON.close}</button></div>
  <nav>${[['/', 'home'], ...NAV].map(([p, k]) => `<a href="${href(lang, p)}">${T(k)}</a>`).join('')}</nav>
  <div class="menu-foot">${tiktok}<a class="lang" href="${href(other, path)}" hreflang="${other}" lang="${other}">${T('other_lang')}</a></div>
</dialog>
<main id="contenu">${body}</main>
<footer class="foot">
  <div class="wrap foot-grid">
    <div class="foot-brand"><span class="logo-plate">${logo()}</span><p>${T('footer_note')}</p></div>
    <nav aria-label="${T('footer_house')}"><h2>${T('footer_house')}</h2><a href="${href(lang, '/boutique')}">${T('shop')}</a><a href="${href(lang, '/a-propos')}">${T('about')}</a><a href="${href(lang, '/mentions-legales')}">${T('legal')}</a></nav>
    <nav aria-label="${T('footer_help')}"><h2>${T('footer_help')}</h2><a href="${href(lang, '/livraison-retours')}">${T('shipping')}</a><a href="${href(lang, '/faq')}">${T('faq')}</a><a href="${href(lang, '/contact')}">${T('contact')}</a></nav>
    <div class="foot-social">${tiktok}</div>
  </div>
  <p class="wrap foot-end">© ${new Date().getFullYear()} <span dir="ltr">Rahmabio</span>. ${T('rights')}</p>
</footer>
<a class="wa" data-wa="float" href="https://wa.me/${esc(settings.whatsapp)}?text=${encodeURIComponent(T('wa_hello'))}" target="_blank" rel="noopener" aria-label="${T('whatsapp_us')} (${T('new_tab')})">${ICON.whatsapp}</a>
<div class="toast" role="status" aria-live="polite"></div>
<script type="application/json" id="rb">${json(client)}</script>
</body></html>`;
}

module.exports = { layout, EARLY_HASH, btn };
