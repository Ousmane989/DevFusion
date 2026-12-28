'use strict';

const { t } = require('../i18n');
const { symbol } = require('../brand');
const { esc, href, pic, btn, leafSvg, card } = require('./ui');
const { layout } = require('./layout');
const { bottle, INGREDIENTS } = require('./bottle');

// Feuilles flottantes : [x %, y % sur grand écran], [x %, y % sur mobile], taille, angle, profondeur 0-1, couleur.
// Sur mobile, elles restent sous le texte et autour de la photo pour ne jamais gêner la lecture.
const FLOAT = [
  [[4, 12], [84, 31], 34, -28, 0.25, '#B0CD88'], [[44, 8], [70, 37], 26, 40, 0.15, '#84A074'], [[90, 14], [82, 56], 58, 24, 0.8, '#5A8A3C'],
  [[38, 72], [3, 42], 44, -52, 0.4, '#B0CD88'], [[56, 58], [8, 74], 74, -18, 1, '#24452F'], [[12, 86], [54, 95], 60, 62, 0.7, '#84A074'],
];
const words = (s) => esc(s).split(' ').map((w) => `<span class="w">${w}</span>`).join(' ');

function videoCard(lang, v, i) {
  const title = (lang === 'ar' ? v.title_ar : v.title_fr) || `${t(lang, 'video_label')} ${i + 1}`;
  if (!v.video_id) return `<li class="tt"><div class="tt-frame tt-empty">${symbol()}<p>[${t(lang, 'video_slot')} ${i + 1}]</p></div></li>`;
  return `<li class="tt"><div class="tt-frame" data-tiktok="${esc(v.video_id)}" data-title="${esc(title)}"><a href="${esc(v.url)}" target="_blank" rel="noopener">${esc(title)}</a></div><a class="tt-open" href="${esc(v.url)}" target="_blank" rel="noopener">${t(lang, 'tiktok_open')}</a></li>`;
}

function home(ctx, { featured, videos, reviews, categories, oil }) {
  const { lang, settings, base } = ctx;
  const T = (k) => t(lang, k);
  const steps = [1, 2, 3].map((n) => `<li class="cap" data-step="${n}"><h3>${T(`bottle_${n}_t`)}</h3><p>${T(`bottle_${n}`)}</p></li>`).join('');
  const body = `
<section class="hero">
  <div class="hero-text">
    <h1>${words(T('hero_title'))}</h1>
    <p class="hero-lead">${T('hero_text')}</p>
    <div class="hero-cta">${btn(T('hero_cta'), { to: href(lang, '/boutique') })}</div>
  </div>
  <div class="hero-photo"><div class="hero-mask">${pic('/img/hero', { alt: T('hero_alt'), sizes: '(min-width: 900px) 55vw, 100vw', eager: true, w: 1000, h: 1250 })}</div></div>
  <div class="float" aria-hidden="true">${FLOAT.map(([[x, y], [mx, my], s, a, d, c]) => `<span class="fl" data-depth="${d}" style="--x:${x}%;--y:${y}%;--mx:${mx}%;--my:${my}%;--s:${s}px;--a:${a}deg">${leafSvg(c, 'fl-in')}</span>`).join('')}</div>
</section>

<section class="wrap block">
  <h2 data-reveal>${T('cats_title')}</h2>
  <ul class="cats${categories.length < 6 ? ' is-few' : ''}" data-stagger>${categories.map((c) => `<li><a href="${href(lang, '/boutique/' + c.slug)}"><span class="cat-photo">${pic(c.photo || '/img/categories/' + c.slug, { sizes: '(min-width: 1000px) 15vw, 45vw', w: 480, h: 600 })}</span><span class="cat-name">${c[lang]}</span></a></li>`).join('')}</ul>
</section>

<section class="wrap block">
  <div class="split-head" data-reveal><div><h2>${T('best_title')}</h2><p>${T('best_text')}</p></div><a class="link" href="${href(lang, '/boutique')}">${T('see_all')}</a></div>
  <ul class="grid" data-stagger>${featured.map((p) => card(lang, p, { settings })).join('')}</ul>
</section>

<section class="scene" aria-labelledby="scene-t">
  <div class="scene-pin">
    <div class="scene-text"><h2 id="scene-t">${T('bottle_title')}</h2><ol class="caps">${steps}</ol></div>
    <div class="stage" aria-hidden="true">${bottle()}${INGREDIENTS}</div>
    <p class="scene-end">${btn(T('bottle_end'), { to: href(lang, oil ? '/produit/' + oil.slug : '/boutique') })}</p>
  </div>
</section>

<section class="wrap block">
  <h2 data-reveal>${T('commit_title')}</h2>
  <ul class="commit" data-stagger>${[1, 2, 3].map((n) => `<li>${leafSvg(['#24452F', '#5A8A3C', '#84A074'][n - 1], 'commit-leaf')}<h3>${T(`commit_${n}_t`)}</h3><p>${T(`commit_${n}`)}</p></li>`).join('')}</ul>
</section>

<section class="wrap block story">
  <div class="story-photo" data-reveal>${pic('/img/histoire', { sizes: '(min-width: 900px) 42vw, 90vw' })}</div>
  <div class="story-text" data-reveal><h2>${T('story_title')}</h2><p>${T('story_1')}</p><p>${T('story_2')}</p>${btn(T('story_cta'), { to: href(lang, '/a-propos'), cls: 'btn-line' })}</div>
</section>

<section class="block tiktok">
  <div class="wrap split-head" data-reveal><div><h2>${T('tiktok_title')}</h2><p>${T('tiktok_text')}</p></div>${btn(T('tiktok_cta'), { to: settings.tiktok_page, cls: 'btn-line', attrs: 'target="_blank" rel="noopener"' })}</div>
  <ul class="tt-row" data-stagger tabindex="0" aria-label="${T('tiktok_title')}">${(videos.some((v) => v.video_id) ? videos.filter((v) => v.video_id) : videos).slice(0, 6).map((v, i) => videoCard(lang, v, i)).join('')}</ul>
</section>

<section class="wrap block">
  <h2 data-reveal>${T('reviews_title')}</h2>
  ${reviews.length
    ? `<ul class="reviews" data-stagger>${reviews.slice(0, 6).map((r) => `<li><blockquote>${esc((lang === 'ar' && r.text_ar) || r.text_fr || r.text_ar)}</blockquote><p>${esc(r.name)}${r.city ? `, ${esc(r.city)}` : ''}</p></li>`).join('')}</ul>`
    : `<p class="reviews-empty" data-reveal>${T('reviews_empty')}</p>`}
  ${settings.whatsapp ? `<div class="reviews-cta" data-reveal>${btn(T('reviews_cta'), { to: `https://wa.me/${settings.whatsapp}?text=${encodeURIComponent(T('wa_review'))}`, attrs: 'target="_blank" rel="noopener"' })}<p class="small">${T('reviews_note')}</p></div>` : ''}
</section>

<section class="news">
  <div class="wrap" data-reveal><div><h2>${T('news_title')}</h2><p>${T('news_text')}</p></div>
  <form data-form="newsletter" novalidate><label for="news-mail">${T('news_label')}</label><div class="news-row"><input id="news-mail" name="email" type="email" autocomplete="email" required dir="ltr">${btn(T('news_cta'), { attrs: 'type="submit"' })}</div><p class="form-msg" role="status"></p></form></div>
</section>`;
  return layout(ctx, {
    title: `Rahmabio · ${T('site_tagline')}`, fullTitle: true, description: T('hero_text'), path: '/', page: 'home', body,
    preload: '<link rel="preload" as="image" type="image/webp" imagesrcset="/img/hero-480.webp 480w, /img/hero-1000.webp 1000w" imagesizes="(min-width: 900px) 55vw, 100vw">',
    ld: [{ '@context': 'https://schema.org', '@type': 'OnlineStore', name: 'Rahmabio', url: base + href(lang), logo: base + '/favicon.svg', description: T('site_tagline'), sameAs: [settings.tiktok_page], areaServed: 'MR' }],
  });
}

module.exports = { home, videoCard };
