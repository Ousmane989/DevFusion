'use strict';

const { t, money } = require('../i18n');
const { symbol } = require('../brand');
const { name } = require('../store');
const { CATEGORIES, NEEDS } = require('../data/categories');
const { ICON, esc, lines, href, pic, btn, card, priceHtml, askPrice, viaWhatsapp, waOrder, asset } = require('./ui');
const { layout } = require('./layout');
const { videoCard } = require('./home');
const TEXT = require('../data/texts');

const todo = (lang, v) => (v ? esc(v) : `<span class="todo">[${t(lang, 'todo')}]</span>`);
const script = (p) => `<script defer src="${asset(p)}"></script>`;
const crumbs = (lang, items) => `<nav aria-label="${lang === 'ar' ? 'مسار الصفحة' : 'Fil d’Ariane'}"><ol class="crumbs">${items.map(([label, to]) => `<li>${to ? `<a href="${href(lang, to)}">${esc(label)}</a>` : `<span aria-current="page">${esc(label)}</span>`}</li>`).join('')}</ol></nav>`;
const crumbsLd = (ctx, items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([label, to], i) => ({ '@type': 'ListItem', position: i + 1, name: label, ...(to ? { item: ctx.base + href(ctx.lang, to) } : {}) })) });
const options = (list, selected) => list.map(([v, label]) => `<option value="${esc(v)}"${v === selected ? ' selected' : ''}>${esc(label)}</option>`).join('');

// ---------- Boutique ----------
function shop(ctx, { cat, products, query, categories }) {
  const { lang } = ctx; const T = (k) => t(lang, k);
  const q = { search: String(query.q || '').slice(0, 80), need: String(query.type || ''), max: Number(query.max) || 0, sort: String(query.tri || '') };
  const top = Math.max(100, Math.ceil(Math.max(0, ...products.map((p) => p.price)) / 100) * 100);
  const low = Math.min(top, Math.floor(Math.min(top, ...products.filter((p) => p.price).map((p) => p.price)) / 100) * 100);
  // Filtres sans objet (aucun prix saisi, aucun type de peau renseigné) : masqués.
  const priced = products.some((p) => p.price); const typed = products.some((p) => p.needs.length);
  const title = cat ? cat[lang] : T('shop_title');
  const path = cat ? '/boutique/' + cat.slug : '/boutique';
  const groups = ['peau', 'cheveux'].map((g) => `<optgroup label="${g === 'peau' ? (lang === 'ar' ? 'البشرة' : 'Peau') : (lang === 'ar' ? 'الشعر' : 'Cheveux')}">${options(NEEDS.filter((n) => n.group === g).map((n) => [n.slug, n[lang]]), q.need)}</optgroup>`).join('');
  const body = `<div class="wrap page-head block" style="margin-top:0">
  <h1 id="shop-title">${esc(title)}</h1><p id="shop-text">${esc(cat ? cat['desc_' + lang] : T('shop_text'))}</p>
  <nav class="chips" aria-label="${T('category')}">${[{ slug: '', fr: T('all'), ar: T('all'), desc_fr: T('shop_text'), desc_ar: T('shop_text') }, ...categories].map((c) => `<a href="${href(lang, c.slug ? '/boutique/' + c.slug : '/boutique')}" data-cat="${c.slug}" data-title="${esc(c.slug ? c[lang] : T('shop_title'))}" data-desc="${esc(c['desc_' + lang])}"${(cat ? cat.slug : '') === c.slug ? ' aria-current="true"' : ''}>${esc(c[lang])}</a>`).join('')}</nav>
  <form class="filters" id="filters" role="search" action="${href(lang, path)}">
    <div class="field f-search" id="recherche"><label for="f-q">${T('search')}</label><input id="f-q" name="q" type="search" value="${esc(q.search)}" placeholder="${T('search_ph')}" autocomplete="off"></div>
    <div class="field"${typed ? '' : ' hidden'}><label for="f-type">${T('need')}</label><select id="f-type" name="type"><option value="">${T('need_any')}</option>${groups}</select></div>
    <div class="field"><label for="f-tri">${T('sort')}</label><select id="f-tri" name="tri">${options([['', T('sort_reco')], ...(priced ? [['prix', T('sort_asc')], ['-prix', T('sort_desc')]] : []), ['nom', T('sort_name')]], q.sort)}</select></div>
    <div class="field f-price"${priced ? '' : ' hidden'}><label for="f-max">${T('price_max')} <output for="f-max">${money(lang, q.max || top)}</output></label><input id="f-max" name="max" type="range" min="${low}" max="${top}" step="10" value="${q.max || top}"></div>
    <noscript><button class="btn btn-small">${T('apply')}</button></noscript>
  </form>
  <p class="shop-status"><span role="status" id="shop-count"></span><button class="text-btn" type="button" id="shop-reset" hidden>${T('reset')}</button></p>
  <ul class="grid shop-grid is-new" id="shop-grid">${products.filter((p) => !p._hide).map((p) => {
    // Sans script, le serveur filtre déjà ; avec script, tout est présent et filtré sur place.
    const text = `${name(p, lang)} ${name(p, lang, 'short')} ${p.ingredients}`.toLowerCase();
    const hide = (cat && p.category !== cat.slug) || (q.need && !p.needs.includes(q.need)) || (q.max && p.price > q.max) || (q.search && !text.includes(q.search.toLowerCase()));
    const c = card(lang, p, { settings: ctx.settings });
    return hide ? c.replace('<li ', '<li hidden ') : c;
  }).join('')}</ul>
  <p class="empty" id="shop-empty" hidden>${T('empty_shop')}</p>
</div>${script('/js/shop.js')}`;
  const crumb = [[T('home'), '/'], [T('shop'), cat ? '/boutique' : ''], ...(cat ? [[cat[lang], '']] : [])];
  return layout(ctx, { title, description: cat ? `${cat['desc_' + lang]} ${T('site_tagline')}.` : `${T('shop_text')} ${T('site_tagline')}.`, path, page: 'shop', body, ld: [crumbsLd(ctx, crumb)] });
}

// ---------- Fiche produit ----------
function product(ctx, { p, similar }) {
  const { lang, base } = ctx; const T = (k, v) => t(lang, k, v);
  const viaWa = viaWhatsapp(ctx.settings); const max = viaWa ? 99 : Math.min(99, p.stock);
  const n = name(p, lang); const short = name(p, lang, 'short');
  const cat = CATEGORIES.find((c) => c.slug === p.category);
  const needs = p.needs.map((x) => NEEDS.find((y) => y.slug === x)).filter(Boolean).map((x) => x[lang]);
  const path = '/produit/' + p.slug;
  const crumb = [[T('home'), '/'], [T('shop'), '/boutique'], ...(cat ? [[cat[lang], '/boutique/' + cat.slug]] : []), [n, '']];
  const list = (s, cls, tag = 'ul') => `<${tag} class="${cls}">${lines(s).map((x) => `<li>${esc(x)}</li>`).join('')}</${tag}>`;
  const video = /\/(?:video|photo)\/(\d+)/.exec(p.tiktok_url || '');
  const body = `<div class="wrap">
  ${crumbs(lang, crumb)}
  <div class="product">
    <ul class="gallery" tabindex="0" aria-label="${T('photo')}">${(p.images.length ? p.images : ['']).map((im, i) => `<li>${pic(im, { alt: `${n}, ${T('photo')} ${i + 1}`, sizes: '(min-width: 900px) 27vw, 88vw', eager: i === 0 })}</li>`).join('')}</ul>
    <div class="p-info">
      <h1>${esc(n)}</h1>
      <p class="lead">${esc(short)}</p>
      <div class="p-price">${priceHtml(lang, p, viaWa)}${p.size ? `<span>${T('size')}${lang === 'fr' ? '\u00a0' : ''}: <bdi>${esc(p.size)}</bdi></span>` : ''}</div>
      ${p.price || viaWa ? '' : `<div class="buy">${btn(T('ask_price'), { to: askPrice(lang, ctx.settings.whatsapp, n), attrs: 'target="_blank" rel="noopener"' })}</div>`}
      ${!p.price || viaWa ? '' : `<p class="p-stock${p.stock > 0 && p.stock <= 5 ? ' is-low' : ''}">${p.stock <= 0 ? T('sold_out') : p.stock <= 5 ? T('low_stock', { n: p.stock }) : T('in_stock')}</p>`}
      ${viaWa || (p.price && p.stock > 0) ? `<div class="buy"><div class="qty"><button type="button" data-step-qty="-1" aria-label="${T('less')}">${ICON.minus}</button><input id="qty" type="number" inputmode="numeric" value="1" min="1" max="${max}" aria-label="${T('qty')}"><button type="button" data-step-qty="1" aria-label="${T('more')}">${ICON.plus}</button></div>${btn(T('add_cart'), { attrs: `type="button" data-add="${p.id}" data-qty="#qty"` })}</div>${viaWa ? `<div class="buy">${btn(`${ICON.whatsapp}${T('order_wa')}`, { to: waOrder(lang, ctx.settings.whatsapp, p), cls: 'btn-line btn-wa', attrs: 'target="_blank" rel="noopener" data-wa-qty="#qty"' })}</div>` : ''}` : ''}
      <div class="p-notes">${needs.length ? `<p>${T('suits')}${lang === 'fr' ? '\u00a0' : ''}: ${needs.map(esc).join(lang === 'ar' ? '، ' : ', ')}</p>` : ''}<p>${T(viaWa ? 'pay_line_wa' : 'pay_line')}</p></div>
      <div class="share"><span>${T('share')}</span><a class="icon-btn" data-share-wa href="https://wa.me/?text=${encodeURIComponent(base + href(lang, path))}" target="_blank" rel="noopener" aria-label="${T('share_wa')}">${ICON.whatsapp}</a><button class="icon-btn" type="button" data-share-tt aria-label="${T('share_tt')}">${ICON.tiktok}</button></div>
      ${p.is_example ? `<p class="ex-note">${T('example_note')}</p>` : ''}
    </div>
  </div>
  <div class="p-detail block">
    <section data-reveal><h2>${T('benefits')}</h2>${list(name(p, lang, 'benefits'), 'leafy')}<p class="small">${T('cosmetic_note')}</p></section>
    <section data-reveal><h2>${T('usage')}</h2>${list(name(p, lang, 'usage'), 'steps', 'ol')}</section>
    <section data-reveal><h2>${T('ingredients')}</h2>${lines(p.ingredients).map((x) => `<p class="inci" lang="la">${esc(x)}</p>`).join('')}${/\*/.test(p.ingredients) ? `<p class="small">${T('ingredients_note')}</p>` : ''}</section>
    <section data-reveal><h2>${T('caution')}</h2>${list(name(p, lang, 'caution'), 'leafy')}</section>
    ${name(p, lang, 'cert') && !/^\[/.test(name(p, lang, 'cert')) ? `<section data-reveal><h2>${T('certification')}</h2><p>${esc(name(p, lang, 'cert'))}</p></section>` : ''}
    ${video ? `<section class="p-video"><h2>${T('video_label')}</h2><ul>${videoCard(lang, { video_id: video[1], url: p.tiktok_url, title_fr: n, title_ar: n }, 0)}</ul></section>` : ''}
  </div>
  ${similar.length ? `<section class="block"><h2 data-reveal>${T('similar')}</h2><ul class="grid" data-stagger>${similar.map((x) => card(lang, x, { settings: ctx.settings })).join('')}</ul></section>` : ''}
</div>`;
  return layout(ctx, {
    title: n, description: `${short}${p.size ? ` ${p.size}` : ''}${p.price ? `, ${money(lang, p.price)}` : ''}.`, path, page: 'product', body, noindex: !!p.is_example,
    image: p.images[0] || '/img/hero',
    ld: p.is_example ? [] : [crumbsLd(ctx, crumb), { '@context': 'https://schema.org', '@type': 'Product', name: n, description: short, sku: `RB${p.id}`, image: p.images.map((i) => `${base}${i}-1000.webp`), ...(p.slug.startsWith('huile-beaute-') ? {} : { brand: { '@type': 'Brand', name: 'Rahmabio' } }), ...(p.price ? { offers: { '@type': 'Offer', url: base + href(lang, path), price: p.price, priceCurrency: 'MRU', availability: `https://schema.org/${p.stock > 0 ? 'InStock' : 'OutOfStock'}` } } : {}) }],
  });
}

// ---------- Panier ----------
function cart(ctx) {
  const { lang } = ctx; const T = (k) => t(lang, k);
  const body = `<div class="wrap page-head block" style="margin-top:0"><h1>${T('cart_title')}</h1><div class="cart" id="cart" aria-live="polite" aria-busy="true"></div><noscript><p>JavaScript</p></noscript></div>${script('/js/cart.js')}`;
  return layout(ctx, { title: T('cart'), description: T('cart_title'), path: '/panier', page: 'cart', body, noindex: true });
}

// ---------- Commande ----------
function checkout(ctx) {
  const { lang, settings } = ctx; const T = (k) => t(lang, k);
  const providers = settings.providers.filter((p) => p.active);
  const field = (id, label, input, help = '') => `<div class="field" data-field="${id}"><label for="c-${id}">${label}</label>${input}${help ? `<small id="h-${id}">${help}</small>` : ''}</div>`;
  const body = `<div class="wrap page-head block" style="margin-top:0"><h1>${T('checkout_title')}</h1><p>${T('checkout_text')}</p>
  <div class="cart" id="checkout">
    <form class="form" id="order" novalidate>
      <div class="two">${field('name', T('f_name'), '<input id="c-name" name="name" autocomplete="name" required maxlength="100">')}
      ${field('phone', T('f_phone'), '<input id="c-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" required dir="ltr" maxlength="25" aria-describedby="h-phone">', T('f_phone_help'))}</div>
      ${field('zone', T('f_zone'), `<select id="c-zone" name="zone" required>${settings.zones.map((z) => `<option value="${esc(z.id)}">${esc(z[lang])}</option>`).join('')}</select>`)}
      ${field('address', T('f_address'), `<textarea id="c-address" name="address" rows="3" autocomplete="street-address" required maxlength="300" placeholder="${T('f_address_ph')}"></textarea>`)}
      <fieldset data-field="payment"><legend class="legend">${T('f_pay')}</legend>
        <label class="choice"><input type="radio" name="payment" value="cod" checked><strong>${T('pay_cod')}</strong><small>${T('pay_cod_d')}</small></label>
        ${providers.length ? `<label class="choice"><input type="radio" name="payment" value="mobile"><strong>${T('pay_mobile')}</strong><small>${T('pay_mobile_d')}</small></label>` : ''}
      </fieldset>
      <fieldset data-field="provider" id="apps" hidden><legend class="legend">${T('provider')}</legend><div class="apps">${providers.map((p) => `<label class="choice"><input type="radio" name="provider" value="${esc(p.name)}"><strong dir="ltr">${esc(p.name)}</strong></label>`).join('')}</div></fieldset>
      ${field('note', T('f_note'), '<textarea id="c-note" name="note" rows="2" maxlength="500"></textarea>')}
      <p class="form-msg" role="alert"></p>
      ${btn(T('confirm'), { attrs: 'type="submit"' })}
    </form>
    <aside class="sum" id="sum" aria-live="polite" aria-busy="true"></aside>
  </div></div>${script('/js/cart.js')}`;
  return layout(ctx, { title: T('checkout_title'), description: T('checkout_text'), path: '/commande', page: 'checkout', body, noindex: true, data: { promoLabel: T('f_promo'), apply: T('apply'), recap: T('recap') } });
}

function totals(lang, o) {
  const T = (k) => t(lang, k);
  return `<dl><dt>${T('subtotal')}</dt><dd>${money(lang, o.subtotal)}</dd>${o.discount ? `<dt>${T('discount')} (${esc(o.promo_code)})</dt><dd>−${money(lang, o.discount)}</dd>` : ''}<dt>${T('delivery')}</dt><dd>${o.shipping === null ? T('fee_tbd') : o.shipping ? money(lang, o.shipping) : T('free')}</dd><dt class="tot">${o.shipping === null ? T('total_ex') : T('total')}</dt><dd class="tot">${money(lang, o.total)}</dd></dl>`;
}

// ---------- Remerciement ----------
function thanks(ctx, o) {
  const { lang, settings } = ctx; const T = (k, v) => t(lang, k, v);
  const items = JSON.parse(o.items);
  const prov = settings.providers.find((p) => p.name === o.provider);
  const wa = [`${T('wa_placed')} ${o.ref} :`, ...items.map((l) => `• ${l.qty} × ${l.name}${l.size ? ` (${l.size})` : ''} : ${money(lang, l.price * l.qty)}`), ...(o.discount ? [`${T('discount')} : -${money(lang, o.discount)}`] : []), `${o.shipping === null ? T('total_ex') : T('total')} : ${money(lang, o.total)}`, `${o.name}, ${o.zone_label}, ${o.address}`].join('\n');
  const pay = o.payment === 'mobile' ? `<section class="panel" data-thanks><h2>${esc(T('pay_steps', { p: o.provider }))}</h2>
    ${o.shipping === null ? `<p>${T('pay_wait')}</p>` : `<p>${esc(T('pay_send', { total: money(lang, o.total) }))}</p>`}
    <p class="paynum" dir="ltr">${prov && prov.number ? esc(prov.number) : `<span class="todo">${T('number_todo')}</span>`}</p>
    ${o.payment_status === 'payee' ? '' : `<form data-form="payref" novalidate style="margin-top:1.2rem"><input type="hidden" name="token" value="${esc(o.token)}"><div class="field"><label for="pr">${T('pay_ref')}</label><input id="pr" name="reference" maxlength="80" dir="ltr" autocomplete="off" value="${esc(o.payment_ref)}"></div><p class="form-msg" role="status"></p>${btn(T('pay_ref_send'), { cls: 'btn-line', attrs: 'type="submit" style="margin-top:.9rem"' })}</form>`}</section>` : '';
  const body = `<div class="wrap thanks block" style="margin-top:0">
  <div class="bloom">${symbol({ cls: 'bloom-mark', leafCls: 'bl' })}</div>
  <h1 data-thanks>${esc(T('thanks_title', { name: o.name.split(' ')[0] }))}</h1>
  <p data-thanks>${T('thanks_text')}</p><p class="ref" data-thanks>${T('order_ref')} <span dir="ltr">${esc(o.ref)}</span></p>
  <div class="after">${pay}
    <section class="sum" data-thanks><h2>${T('recap')}</h2><ul class="mini">${items.map((l) => `<li><span>${l.qty} × ${esc(l.name)}</span><span>${money(lang, l.price * l.qty)}</span></li>`).join('')}</ul>${totals(lang, o)}
    ${btn(T('send_wa'), { to: `https://wa.me/${settings.whatsapp}?text=${encodeURIComponent(wa)}`, attrs: 'target="_blank" rel="noopener"' })}${btn(T('continue'), { to: href(lang, '/boutique'), cls: 'btn-line' })}</section>
  </div></div>`;
  return layout(ctx, { title: T('order_ref') + ' ' + o.ref, description: T('thanks_text'), path: '/commande/merci/' + o.token, page: 'thanks', body, noindex: true });
}

// ---------- Pages de texte ----------
function about(ctx) {
  const { lang, settings } = ctx; const T = (k) => t(lang, k); const X = TEXT[lang].about;
  const own = lang === 'ar' ? settings.story_ar : settings.story_fr;
  const body = `<div class="wrap page-head block" style="margin-top:0"><div class="about"><div class="prose"><h1>${T('story_title')}</h1><p class="lead">${T('story_1')}</p><p>${T('story_2')}</p>
  <section data-reveal><h2>${TEXT[lang].founders}</h2>${own ? lines(own).map((p) => `<p>${esc(p)}</p>`).join('') : `<p class="slot">${TEXT[lang].founders_todo}</p>`}</section>
  ${X.map(([h, p]) => `<section data-reveal><h2>${h}</h2><p>${p}</p></section>`).join('')}
  <p style="margin-top:2.4rem">${btn(T('hero_cta'), { to: href(lang, '/boutique') })}</p></div>
  <div class="story-photo">${pic('/img/histoire', { sizes: '(min-width: 900px) 42vw, 90vw' })}</div></div></div>`;
  return layout(ctx, { title: T('about'), description: T('story_2'), path: '/a-propos', page: 'about', body, image: '/img/histoire' });
}

function contact(ctx) {
  const { lang, settings: s } = ctx; const T = (k) => t(lang, k);
  const tel = (v) => (v ? `<a href="tel:+${esc(v.replace(/\D/g, ''))}" dir="ltr">${esc(v)}</a>` : todo(lang));
  const body = `<div class="wrap page-head block" style="margin-top:0"><h1>${T('contact_title')}</h1><p>${T('contact_text')}</p>
  <div class="contact"><form class="form" data-form="contact" novalidate>
    <div class="field"><label for="k-name">${T('f_name')}</label><input id="k-name" name="name" autocomplete="name" maxlength="100"></div>
    <div class="field"><label for="k-contact">${T('c_contact')}</label><input id="k-contact" name="contact" required maxlength="200" dir="auto"></div>
    <div class="field"><label for="k-body">${T('c_body')}</label><textarea id="k-body" name="body" rows="6" required maxlength="3000"></textarea></div>
    <p class="form-msg" role="status"></p>${btn(T('c_send'), { attrs: 'type="submit"' })}</form>
  <div><dl><div><dt>WhatsApp</dt><dd>${s.whatsapp ? `<a data-wa href="https://wa.me/${esc(s.whatsapp)}" target="_blank" rel="noopener" dir="ltr">+${esc(s.whatsapp.replace(/^(222)(\d\d)(\d\d)(\d\d)(\d\d)$/, '$1 $2 $3 $4 $5'))}</a>` : `<span class="todo">${T('number_todo')}</span>`}</dd></div>
    <div><dt>${T('phone')}</dt><dd>${tel(s.phone)}</dd></div>
    <div><dt>${T('email')}</dt><dd>${s.email ? `<a href="mailto:${esc(s.email)}" dir="ltr">${esc(s.email)}</a>` : todo(lang)}</dd></div>
    <div><dt>${T('address')}</dt><dd>${todo(lang, s['address_' + lang])}</dd></div><div><dt>${T('hours')}</dt><dd>${todo(lang, s['hours_' + lang])}</dd></div>
    <div><dt>TikTok</dt><dd><a href="${esc(s.tiktok_page)}" target="_blank" rel="noopener" dir="ltr">${esc(s.tiktok_page.replace(/^https:\/\/www\.tiktok\.com\//, ''))}</a></dd></div></dl></div></div></div>`;
  return layout(ctx, { title: T('contact'), description: T('contact_text'), path: '/contact', page: 'contact', body });
}

function faq(ctx) {
  const { lang } = ctx; const X = viaWhatsapp(ctx.settings) ? [...TEXT.wa[lang].faq, ...TEXT[lang].faq.slice(3)] : TEXT[lang].faq;
  const body = `<div class="wrap page-head block" style="margin-top:0"><div class="prose"><h1>${TEXT[lang].faq_title}</h1><div class="faq" style="margin-top:2rem">${X.map(([q, a]) => `<details name="faq"><summary>${q}</summary><p>${a}</p></details>`).join('')}</div><p style="margin-top:2.4rem">${TEXT[lang].faq_more} <a class="link" href="${href(lang, '/contact')}">${t(lang, 'contact_title')}</a></p></div></div>`;
  return layout(ctx, { title: TEXT[lang].faq_title, description: X.slice(0, 3).map((x) => x[0]).join(' '), path: '/faq', page: 'faq', body, ld: [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: X.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }] });
}

function shipping(ctx) {
  const { lang, settings: s } = ctx; const T = (k) => t(lang, k); const X = { ...TEXT[lang].shipping, ...(viaWhatsapp(s) ? TEXT.wa[lang].shipping : {}) };
  const body = `<div class="wrap page-head block" style="margin-top:0"><div class="prose"><h1>${T('shipping')}</h1><p class="lead">${X.lead}</p>
  <section><h2>${X.zones}</h2><table class="zones"><thead><tr><th scope="col">${X.zone}</th><th scope="col">${X.fee}</th><th scope="col">${X.delay}</th></tr></thead><tbody>${s.zones.map((z) => `<tr><td>${esc(z[lang])}</td><td>${Number.isInteger(z.fee) ? (z.fee ? money(lang, z.fee) : T('free')) : `<span class="todo">[${T('todo')}]</span>`}</td><td>${todo(lang, z['delay_' + lang])}</td></tr>`).join('')}</tbody></table>${s.free_shipping_from > 0 ? `<p>${X.free.replace('{n}', money(lang, s.free_shipping_from))}</p>` : ''}</section>
  <section><h2>${X.how}</h2><ol class="steps">${X.steps.map((x) => `<li>${x}</li>`).join('')}</ol></section>
  <section><h2>${X.returns}</h2><p>${s.returns_days ? X.returns_ok.replace('{n}', esc(s.returns_days)) : `<span class="todo">${X.returns_todo}</span>`}</p><p>${X.hygiene}</p><p>${X.broken}</p></section></div></div>`;
  return layout(ctx, { title: T('shipping'), description: X.lead, path: '/livraison-retours', page: 'shipping', body });
}

function legal(ctx) {
  const { lang, settings: s } = ctx; const X = TEXT[lang].legal;
  const row = (k, v) => `<tr><th scope="row">${k}</th><td>${todo(lang, v)}</td></tr>`;
  const body = `<div class="wrap page-head block" style="margin-top:0"><div class="prose"><h1>${t(lang, 'legal')}</h1>
  <section><h2>${X.editor}</h2><table class="zones"><tbody>${row(X.name, s.legal_name)}${row(X.id, s.legal_id)}${row(X.manager, s.legal_manager)}${row(t(lang, 'address'), s['address_' + lang])}${row(t(lang, 'email'), s.email)}${row(X.host, s.legal_host)}</tbody></table></section>
  ${X.sections.map(([h, p]) => `<section><h2>${h}</h2>${p.map((x) => `<p>${x}</p>`).join('')}</section>`).join('')}</div></div>`;
  return layout(ctx, { title: t(lang, 'legal'), description: X.sections[0][1][0], path: '/mentions-legales', page: 'legal', body });
}

function notFound(ctx) {
  const T = (k) => t(ctx.lang, k);
  const body = `<div class="wrap thanks block" style="margin-top:0"><div class="bloom">${symbol({ cls: 'bloom-mark', leafCls: 'bl' })}</div><h1 data-thanks>${T('e404_title')}</h1><p data-thanks>${T('e404_text')}</p><p data-thanks>${btn(T('hero_cta'), { to: href(ctx.lang, '/boutique') })}</p></div>`;
  return layout(ctx, { title: T('e404_title'), description: T('e404_text'), path: '/', page: '404', body, noindex: true });
}

module.exports = { shop, product, cart, checkout, thanks, about, contact, faq, shipping, legal, notFound };
