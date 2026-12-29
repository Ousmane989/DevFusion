'use strict';

const express = require('express');
const store = require('../store');
const db = require('../db');
const { config } = require('../config');
const { CATEGORIES } = require('../data/categories');
const { href } = require('../views/ui');
const { home } = require('../views/home');
const pages = require('../views/pages');

const router = express.Router();
// Rayons proposés : ceux qui contiennent au moins un produit en ligne.
const stocked = (products) => CATEGORIES.filter((c) => products.some((p) => p.category === c.slug));
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);
const base = (req) => config.siteUrl || `${req.protocol}://${req.get('host')}`;

async function ctx(req) { return { lang: req.lang, settings: await store.getSettings(), base: base(req) }; }
function send(res, html, { cache = true, status = 200 } = {}) {
  res.status(status).type('html').set('Cache-Control', cache && config.isProd ? 'public, max-age=0, s-maxage=60, stale-while-revalidate=300' : 'no-store').send(html);
}

const site = express.Router({ mergeParams: true });
site.get('/', wrap(async (req, res) => {
  const [c, all, videos, reviews] = await Promise.all([ctx(req), store.listProducts(), store.listVideos(), store.listReviews()]);
  const star = all.filter((p) => p.featured);
  send(res, home(c, { featured: (star.length ? star : all).slice(0, 4), videos, reviews, categories: stocked(all) }));
}));
site.get(['/boutique', '/boutique/:cat'], wrap(async (req, res, next) => {
  const cat = req.params.cat ? CATEGORIES.find((x) => x.slug === req.params.cat) : null;
  if (req.params.cat && !cat) return next();
  const products = await store.listProducts();
  send(res, pages.shop(await ctx(req), { cat, products, query: req.query, categories: stocked(products) }));
}));
site.get('/produit/:slug', wrap(async (req, res, next) => {
  const p = await store.getProduct(req.params.slug);
  // Anciennes adresses « marque-huile-… » déjà partagées.
  const moved = /^[a-z]+-huile-(carotte|ricin|argan|coco|karite|jojoba|amande)$/.exec(req.params.slug);
  if (!p && moved) return res.redirect(301, href(req.lang, `/produit/huile-beaute-${moved[1]}`));
  if (!p) return next();
  const all = (await store.listProducts()).filter((x) => x.id !== p.id);
  // Produits similaires : même catégorie d'abord, puis besoins communs.
  const score = (x) => (x.category === p.category ? 10 : 0) + x.needs.filter((n) => p.needs.includes(n)).length;
  send(res, pages.product(await ctx(req), { p, similar: all.sort((a, b) => score(b) - score(a)).slice(0, 4) }));
}));
site.get('/panier', wrap(async (req, res) => send(res, pages.cart(await ctx(req)))));
site.get('/commande', wrap(async (req, res) => {
  const c = await ctx(req);
  if (c.settings.sales_mode === 'whatsapp') return res.set('Cache-Control', 'no-store').redirect(302, href(req.lang, '/panier'));
  send(res, pages.checkout(c));
}));
site.get('/commande/merci/:token', wrap(async (req, res, next) => {
  const o = await db.get('SELECT * FROM rb_orders WHERE token = ?', String(req.params.token));
  if (!o) return next();
  res.set('Referrer-Policy', 'no-referrer');
  send(res, pages.thanks(await ctx(req), o), { cache: false });
}));
for (const [path, view] of [['/a-propos', 'about'], ['/contact', 'contact'], ['/faq', 'faq'], ['/livraison-retours', 'shipping'], ['/mentions-legales', 'legal']]) {
  site.get(path, wrap(async (req, res) => send(res, pages[view](await ctx(req)))));
}

router.get('/robots.txt', (req, res) => res.type('text').send(`User-agent: *\nDisallow: /api/\nDisallow: /admin\nDisallow: /commande\nDisallow: /ar/commande\nSitemap: ${base(req)}/sitemap.xml\n`));
router.get('/sitemap.xml', wrap(async (req, res) => {
  const b = base(req);
  // Les produits d'exemple ne sont pas proposés aux moteurs de recherche.
  const products = (await store.listProducts()).filter((p) => !p.is_example);
  const paths = ['/', '/boutique', ...stocked(products).map((c) => '/boutique/' + c.slug), ...products.map((p) => '/produit/' + p.slug), '/a-propos', '/contact', '/faq', '/livraison-retours', '/mentions-legales'];
  const alt = (p) => ['fr', 'ar'].map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${b}${href(l, p)}"/>`).join('');
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${paths.flatMap((p) => ['fr', 'ar'].map((l) => `<url><loc>${b}${href(l, p)}</loc>${alt(p)}</url>`)).join('')}</urlset>`);
}));
router.get('/media/:file', wrap(async (req, res, next) => {
  const m = /^([a-z0-9]+-(?:480|1000))\.webp$/.exec(req.params.file);
  const row = m && await db.get('SELECT mime, data FROM rb_media WHERE key = ?', m[1]);
  if (!row) return next();
  res.type(row.mime).set('Cache-Control', 'public, max-age=31536000, immutable').send(Buffer.from(row.data, 'base64'));
}));
router.get(['/admin', '/admin/*'], (_req, res) => res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }).type('html').send(require('../views/admin').shell()));

router.use('/ar', (req, _res, next) => { req.lang = 'ar'; next(); }, site);
router.use((req, _res, next) => { req.lang = 'fr'; next(); }, site);
router.use(wrap(async (req, res) => { req.lang = /^\/ar(\/|$)/.test(req.path) ? 'ar' : 'fr'; send(res, pages.notFound(await ctx(req)), { status: 404, cache: false }); }));

module.exports = router;
