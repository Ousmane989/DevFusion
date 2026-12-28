'use strict';

// API de l'espace administrateur. Session : jeton signé dans un cookie
// HttpOnly + SameSite=Strict, révoqué au changement de mot de passe.
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const rateLimit = require('express-rate-limit');
const db = require('../db');
const store = require('../store');
const { config } = require('../config');
const seed = require('../data/seed');
const { CATEGORIES, NEEDS, ORDER_STATUS, PAYMENT_STATUS } = require('../data/categories');

const { str, UserError } = store;
const COOKIE = 'rb_admin';
const cookie = { httpOnly: true, sameSite: 'strict', secure: config.isProd, path: '/' };
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);
const router = express.Router();

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  // Défense supplémentaire contre les requêtes venues d'un autre site.
  const origin = req.get('origin');
  if (req.method !== 'GET' && origin && new URL(origin === 'null' ? 'http://null' : origin).host !== req.get('host')) return res.status(403).json({ error: 'Origine refusée.' });
  next();
});
router.use('/media', express.json({ limit: '5mb' }));
router.use(express.json({ limit: '200kb' }));

// ---------- Connexion ----------
const DUMMY = bcrypt.hashSync(crypto.randomBytes(8).toString('hex'), 11);
const loginLimit = rateLimit({ windowMs: 15 * 60000, limit: 8, skipSuccessfulRequests: true, standardHeaders: true, legacyHeaders: false, handler: (_q, res) => res.status(429).json({ error: 'Trop de tentatives. Réessayez dans 15 minutes.' }) });
const open = (res, a) => res.cookie(COOKIE, jwt.sign({ id: a.id, v: a.token_version }, config.jwtSecret, { expiresIn: '12h' }), { ...cookie, maxAge: 12 * 3600 * 1000 });

router.post('/login', loginLimit, wrap(async (req, res) => {
  const a = await db.get('SELECT * FROM rb_admins WHERE email = ?', str(req.body.email, 200).toLowerCase());
  // Même durée de réponse que le compte existe ou non.
  const ok = await bcrypt.compare(str(req.body.password, 200), a ? a.password_hash : DUMMY);
  if (!a || !ok) return res.status(401).json({ error: 'E-mail ou mot de passe incorrect.' });
  open(res, a);
  res.json({ email: a.email });
}));
router.post('/logout', (_req, res) => { res.clearCookie(COOKIE, cookie); res.json({ ok: true }); });

router.use(wrap(async (req, res, next) => {
  let p = null;
  try { p = jwt.verify(req.cookies[COOKIE] || '', config.jwtSecret, { algorithms: ['HS256'] }); } catch (_) { /* pas de session */ }
  const a = p && await db.get('SELECT * FROM rb_admins WHERE id = ?', p.id);
  if (!a || a.token_version !== p.v) return res.status(401).json({ error: 'Connexion requise.' });
  req.admin = a;
  next();
}));

router.get('/me', wrap(async (req, res) => res.json({ email: req.admin.email, salesMode: (await store.getSettings()).sales_mode, categories: CATEGORIES, needs: NEEDS, orderStatus: ORDER_STATUS, paymentStatus: PAYMENT_STATUS })));
router.post('/password', loginLimit, wrap(async (req, res) => {
  if (!(await bcrypt.compare(str(req.body.current, 200), req.admin.password_hash))) throw new UserError('Le mot de passe actuel est incorrect.');
  const next = String(req.body.next || '');
  if (next.length < 10 || next.length > 72) throw new UserError('Le nouveau mot de passe doit contenir entre 10 et 72 caractères.');
  await store.update('rb_admins', req.admin.id, { password_hash: await bcrypt.hash(next, 11), token_version: req.admin.token_version + 1 });
  open(res, { id: req.admin.id, token_version: req.admin.token_version + 1 });
  res.json({ ok: true });
}));

// ---------- Vue d'ensemble ----------
router.get('/overview', wrap(async (_req, res) => {
  const n = async (q, ...a) => Number((await db.get(q, ...a)).n);
  const s = await store.getSettings();
  const month = db.now().slice(0, 7);
  const products = await db.all('SELECT id, name_fr, stock, price, ingredients, is_example, cert_fr FROM rb_products WHERE active = 1 ORDER BY stock, id');
  const videos = await db.all('SELECT video_id FROM rb_videos WHERE active = 1');
  const checks = [
    [products.some((p) => !p.price), `Fixer le prix de ${products.filter((p) => !p.price).length} produit(s)${s.sales_mode === 'whatsapp' ? ' : le site affiche « Prix sur WhatsApp »' : ' : ils ne peuvent pas encore être commandés'}`, 'produits/sans-prix'],
    [products.some((p) => /\[/.test(p.ingredients)), 'Compléter ou vérifier les listes d’ingrédients marquées entre crochets', 'produits/ingredients'],
    [products.some((p) => p.is_example), `Remplacer les produits d’exemple (${products.filter((p) => p.is_example).length} en ligne)`, 'produits'],
    [!s.whatsapp, 'Ajouter le numéro WhatsApp', 'reglages/coordonnees'],
    [!s.phone || !s.email || !s.address_fr, 'Compléter le téléphone, l’e-mail et l’adresse', 'reglages/coordonnees'],
    [s.sales_mode !== 'whatsapp' && s.providers.some((p) => p.active && !p.number), 'Ajouter les numéros de paiement mobile', 'reglages/paiement'],
    [s.zones.some((z) => !Number.isInteger(z.fee)), 'Fixer les frais de livraison', 'reglages/livraison'],
    [!s.returns_days, 'Indiquer le délai de retour', 'reglages/livraison'],
    [videos.filter((v) => v.video_id).length < 4, 'Coller les liens de 4 à 6 vidéos TikTok', 'tiktok'],
    [!(await n('SELECT COUNT(*) AS n FROM rb_reviews WHERE active = 1')), 'Publier de vrais avis clients, avec leur accord', 'avis'],
    [!s.story_fr, 'Raconter votre histoire (page À propos)', 'reglages/histoire'],
    [!s.legal_name || !s.legal_id || !s.legal_manager || !s.legal_host, 'Compléter les mentions légales', 'reglages/mentions'],
  ];
  const todo = checks.filter((x) => x[0]).map(([, label, tab]) => ({ label, tab }));
  res.json({
    newOrders: await n("SELECT COUNT(*) AS n FROM rb_orders WHERE status = 'nouvelle'"),
    toCheck: await n("SELECT COUNT(*) AS n FROM rb_orders WHERE payment_status = 'a_verifier' AND status <> 'annulee'"),
    monthOrders: await n("SELECT COUNT(*) AS n FROM rb_orders WHERE status <> 'annulee' AND created_at LIKE ?", month + '%'),
    monthTotal: await n("SELECT COALESCE(SUM(total), 0) AS n FROM rb_orders WHERE status <> 'annulee' AND created_at LIKE ?", month + '%'),
    unread: await n('SELECT COUNT(*) AS n FROM rb_messages WHERE is_read = 0'),
    products: products.length,
    noPrice: products.filter((p) => !p.price).length,
    hidden: await n('SELECT COUNT(*) AS n FROM rb_products WHERE active = 0'),
    salesMode: s.sales_mode,
    done: checks.length - todo.length,
    checks: checks.length,
    low: s.sales_mode === 'whatsapp' ? [] : products.filter((p) => p.price && p.stock <= 5).map(({ id, name_fr, stock }) => ({ id, name_fr, stock })),
    todo,
  });
}));

// ---------- Outils de saisie ----------
const int = (v, max = 10_000_000) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.max(0, Math.min(max, n)) : 0; };
const flag = (v) => (v === true || v === 1 || v === '1' ? 1 : 0);
const idOf = (req) => { const n = Number(req.params.id); if (!Number.isInteger(n) || n < 1 || n > 2 ** 31) throw new UserError('Identifiant invalide.'); return n; };
const slugify = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
const day = (v) => { const s = str(v, 10); if (s && !/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new UserError('Date invalide.'); return s; };

// Lien TikTok -> identifiant de la vidéo. Les liens courts sont suivis côté
// serveur, vers les seuls domaines de TikTok.
async function tiktok(url) {
  const u = str(url, 500);
  if (!u) return { url: '', video_id: '' };
  let cur;
  try { cur = new URL(u); } catch (_) { throw new UserError('Ce lien TikTok n’est pas valide.'); }
  const allowed = (x) => x.protocol === 'https:' && /^(www\.|m\.|vm\.|vt\.)?tiktok\.com$/.test(x.hostname);
  for (let i = 0; i < 4; i += 1) {
    if (!allowed(cur)) throw new UserError('Collez un lien https://www.tiktok.com/…');
    const m = /^\/(@[\w.-]+)\/(video|photo)\/(\d{5,25})/.exec(cur.pathname);
    if (m) return { url: `https://www.tiktok.com/${m[1]}/${m[2]}/${m[3]}`, video_id: m[3] };
    let loc = null;
    try { loc = (await fetch(cur, { redirect: 'manual', signal: AbortSignal.timeout(6000) })).headers.get('location'); } catch (_) { /* réseau */ }
    if (!loc) break;
    cur = new URL(loc, cur);
  }
  throw new UserError('Vidéo introuvable. Ouvrez-la sur TikTok, touchez Partager puis Copier le lien.');
}

async function productFrom(b, id) {
  const p = {};
  for (const k of ['name_fr', 'name_ar', 'size']) p[k] = str(b[k], 150);
  for (const k of ['short_fr', 'short_ar', 'cert_fr', 'cert_ar']) p[k] = str(b[k], 400);
  for (const k of ['benefits_fr', 'benefits_ar', 'usage_fr', 'usage_ar', 'caution_fr', 'caution_ar', 'ingredients']) p[k] = str(b[k], 4000);
  if (p.name_fr.length < 2) throw new UserError('Donnez un nom au produit (français).', 'name_fr');
  if (!CATEGORIES.some((c) => c.slug === b.category)) throw new UserError('Choisissez une catégorie.', 'category');
  p.category = b.category;
  p.needs = (Array.isArray(b.needs) ? b.needs : []).filter((x) => NEEDS.some((n) => n.slug === x)).join(',');
  p.price = int(b.price); p.compare_price = int(b.compare_price); p.stock = int(b.stock, 1_000_000); p.sort = int(b.sort, 100000);
  p.featured = flag(b.featured); p.active = flag(b.active); p.is_example = flag(b.is_example);
  p.images = JSON.stringify((Array.isArray(b.images) ? b.images : []).filter((x) => typeof x === 'string' && /^\/(img|media)\/[\w/-]+$/.test(x)).slice(0, 8));
  p.tiktok_url = (await tiktok(b.tiktok_url)).url;
  let slug = slugify(b.slug || p.name_fr) || 'produit'; const root = slug;
  for (let i = 2; await db.get('SELECT id FROM rb_products WHERE slug = ? AND id <> ?', slug, id || 0); i += 1) slug = `${root}-${i}`;
  p.slug = slug; p.updated_at = db.now();
  return p;
}

// ---------- Produits et stock ----------
router.get('/products', wrap(async (_req, res) => res.json((await db.all('SELECT * FROM rb_products ORDER BY sort, id')).map(store.parse))));
router.post('/products', wrap(async (req, res) => res.status(201).json(await store.insert('rb_products', { ...(await productFrom(req.body)), created_at: db.now() }))));
router.put('/products/:id', wrap(async (req, res) => { const id = idOf(req); await store.update('rb_products', id, await productFrom(req.body, id)); res.json({ ok: true }); }));
router.patch('/products/:id/stock', wrap(async (req, res) => { await store.update('rb_products', idOf(req), { stock: int(req.body.stock, 1_000_000), updated_at: db.now() }); res.json({ ok: true }); }));
// Modification rapide depuis la liste : prix et mise en vente, sans toucher au reste.
router.patch('/products/:id', wrap(async (req, res) => {
  const set = {}; const b = req.body;
  if (b.price !== undefined) set.price = int(b.price);
  if (b.active !== undefined) set.active = flag(b.active);
  if (!Object.keys(set).length) throw new UserError('Rien à modifier.');
  const id = idOf(req);
  if (!(await db.get('SELECT id FROM rb_products WHERE id = ?', id))) throw new UserError('Produit introuvable.');
  await store.update('rb_products', id, { ...set, updated_at: db.now() });
  res.json({ ok: true });
}));
router.delete('/products/:id', wrap(async (req, res) => { await db.run('DELETE FROM rb_products WHERE id = ?', idOf(req)); res.json({ ok: true }); }));

// Photos : déjà redimensionnées par le navigateur, le type réel est vérifié ici.
router.post('/media', wrap(async (req, res) => {
  const read = (v) => {
    const buf = Buffer.from(String(v || '').replace(/^data:[^,]*,/, ''), 'base64');
    const h = buf.subarray(0, 12);
    const mime = h.toString('latin1', 0, 4) === 'RIFF' && h.toString('latin1', 8, 12) === 'WEBP' ? 'image/webp' : h[0] === 0xff && h[1] === 0xd8 ? 'image/jpeg' : h.toString('latin1', 1, 4) === 'PNG' ? 'image/png' : '';
    if (!mime || buf.length > 3_000_000) throw new UserError('Photo illisible ou trop lourde.');
    return { mime, data: buf.toString('base64') };
  };
  const small = read(req.body.small); const large = read(req.body.large);
  const key = crypto.randomBytes(9).toString('hex');
  for (const [w, f] of [[480, small], [1000, large]]) await db.run('INSERT INTO rb_media (key, mime, data, created_at) VALUES (?, ?, ?, ?)', `${key}-${w}`, f.mime, f.data, db.now());
  res.status(201).json({ base: `/media/${key}` });
}));

// ---------- Commandes ----------
router.get('/orders', wrap(async (req, res) => {
  const s = ORDER_STATUS[req.query.status] ? req.query.status : '';
  const rows = s ? await db.all('SELECT * FROM rb_orders WHERE status = ? ORDER BY id DESC LIMIT 300', s) : await db.all('SELECT * FROM rb_orders ORDER BY id DESC LIMIT 300');
  res.json(rows.map(({ token, client_key, ...o }) => ({ ...o, items: JSON.parse(o.items) }))); // eslint-disable-line no-unused-vars
}));
router.patch('/orders/:id', wrap(async (req, res) => {
  const id = idOf(req); const b = req.body;
  const o = await db.get('SELECT * FROM rb_orders WHERE id = ?', id);
  if (!o) throw new UserError('Commande introuvable.');
  if (b.status !== undefined) { if (!ORDER_STATUS[b.status]) throw new UserError('Statut inconnu.'); await store.setOrderStatus(id, b.status); }
  const set = {};
  if (b.payment_status !== undefined) { if (!PAYMENT_STATUS[b.payment_status]) throw new UserError('Statut de paiement inconnu.'); set.payment_status = b.payment_status; }
  if (b.admin_note !== undefined) set.admin_note = str(b.admin_note, 1000);
  if (b.shipping !== undefined) { set.shipping = b.shipping === '' || b.shipping === null ? null : int(b.shipping); set.total = o.subtotal - o.discount + (set.shipping || 0); }
  if (Object.keys(set).length) await store.update('rb_orders', id, set);
  res.json({ ok: true });
}));
// Export tableur. Les cellules qui commencent par = + - @ sont neutralisées (injection de formule).
const cell = (v) => { let s = String(v === null || v === undefined ? '' : v); if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; };
const csv = (res, file, head, rows) => res.type('text/csv').attachment(file).send('\ufeff' + [head, ...rows].map((r) => r.map(cell).join(';')).join('\r\n'));
router.get('/orders.csv', wrap(async (_req, res) => {
  const rows = await db.all('SELECT * FROM rb_orders ORDER BY id DESC');
  csv(res, 'commandes-rahmabio.csv', ['Référence', 'Date', 'Statut', 'Client', 'Téléphone', 'Zone', 'Adresse', 'Articles', 'Sous-total', 'Remise', 'Livraison', 'Total', 'Paiement', 'État du paiement', 'Référence du paiement'],
    rows.map((o) => [o.ref, o.created_at, ORDER_STATUS[o.status], o.name, o.phone, o.zone_label, o.address, JSON.parse(o.items).map((l) => `${l.qty} x ${l.name_fr}`).join(', '), o.subtotal, o.discount, o.shipping, o.total, o.payment === 'cod' ? 'À la livraison' : o.provider, PAYMENT_STATUS[o.payment_status], o.payment_ref]));
}));

// ---------- Promotions, vidéos, avis : même gestion ----------
function crud(path, table, order, clean) {
  router.get(path, wrap(async (_req, res) => res.json(await db.all(`SELECT * FROM ${table} ORDER BY ${order}`))));
  router.post(path, wrap(async (req, res) => res.status(201).json(await store.insert(table, await clean(req.body, 0)))));
  router.put(`${path}/:id`, wrap(async (req, res) => { const id = idOf(req); const o = await clean(req.body, id); delete o.created_at; await store.update(table, id, o); res.json({ ok: true }); }));
  router.delete(`${path}/:id`, wrap(async (req, res) => { await db.run(`DELETE FROM ${table} WHERE id = ?`, idOf(req)); res.json({ ok: true }); }));
}
crud('/promos', 'rb_promos', 'id DESC', async (b, id) => {
  const o = { code: str(b.code, 40).toUpperCase().replace(/\s+/g, ''), kind: str(b.kind, 10), value: int(b.value), min_total: int(b.min_total), starts_on: day(b.starts_on), ends_on: day(b.ends_on), max_uses: int(b.max_uses, 1_000_000), active: flag(b.active), created_at: db.now() };
  if (!/^[A-Z0-9_-]{3,40}$/.test(o.code)) throw new UserError('Le code doit contenir au moins 3 lettres ou chiffres, sans accent.', 'code');
  if (!['percent', 'fixed', 'shipping'].includes(o.kind)) throw new UserError('Choisissez un type de remise.', 'kind');
  if (o.kind === 'percent' && (o.value < 1 || o.value > 100)) throw new UserError('Le pourcentage doit être compris entre 1 et 100.', 'value');
  if (o.kind === 'fixed' && !o.value) throw new UserError('Indiquez le montant de la remise.', 'value');
  if (o.starts_on && o.ends_on && o.ends_on < o.starts_on) throw new UserError('La date de fin précède la date de début.', 'ends_on');
  if (await db.get('SELECT id FROM rb_promos WHERE code = ? AND id <> ?', o.code, id)) throw new UserError('Ce code existe déjà.', 'code');
  return o;
});
crud('/videos', 'rb_videos', 'sort, id', async (b) => ({ ...(await tiktok(b.url)), title_fr: str(b.title_fr, 150), title_ar: str(b.title_ar, 150), sort: int(b.sort, 1000), active: flag(b.active) }));
crud('/reviews', 'rb_reviews', 'id DESC', async (b) => {
  const o = { name: str(b.name, 80), city: str(b.city, 80), text_fr: str(b.text_fr, 800), text_ar: str(b.text_ar, 800), active: flag(b.active), created_at: db.now() };
  if (!o.name || !(o.text_fr || o.text_ar)) throw new UserError('Indiquez le prénom et le texte de l’avis.');
  return o;
});

// ---------- Messages et inscrits ----------
router.get('/messages', wrap(async (_req, res) => res.json({ messages: await db.all('SELECT * FROM rb_messages ORDER BY id DESC LIMIT 200'), subscribers: Number((await db.get('SELECT COUNT(*) AS n FROM rb_subscribers')).n) })));
router.patch('/messages/:id', wrap(async (req, res) => { await store.update('rb_messages', idOf(req), { is_read: flag(req.body.is_read) }); res.json({ ok: true }); }));
router.delete('/messages/:id', wrap(async (req, res) => { await db.run('DELETE FROM rb_messages WHERE id = ?', idOf(req)); res.json({ ok: true }); }));
router.get('/subscribers.csv', wrap(async (_req, res) => csv(res, 'inscrits-rahmabio.csv', ['E-mail', 'Langue', 'Date'], (await db.all('SELECT * FROM rb_subscribers ORDER BY id DESC')).map((s) => [s.email, s.lang, s.created_at]))));

// ---------- Réglages ----------
router.get('/settings', wrap(async (_req, res) => res.json(await store.getSettings())));
router.put('/settings', wrap(async (req, res) => {
  const b = req.body; const out = {};
  for (const k of Object.keys(seed.SETTINGS)) {
    if (b[k] === undefined) continue;
    if (k === 'zones') {
      out.zones = (Array.isArray(b.zones) ? b.zones : []).slice(0, 40).map((z) => ({ id: slugify(z.id || z.fr) || crypto.randomBytes(3).toString('hex'), fr: str(z.fr, 80), ar: str(z.ar, 80) || str(z.fr, 80), fee: z.fee === null || z.fee === '' || z.fee === undefined ? null : int(z.fee, 1_000_000), delay_fr: str(z.delay_fr, 80), delay_ar: str(z.delay_ar, 80) })).filter((z) => z.fr);
      if (!out.zones.length) throw new UserError('Gardez au moins une zone de livraison.');
      if (new Set(out.zones.map((z) => z.id)).size !== out.zones.length) throw new UserError('Deux zones portent le même nom.');
    } else if (k === 'providers') out.providers = (Array.isArray(b.providers) ? b.providers : []).slice(0, 12).map((p) => ({ name: str(p.name, 40), number: str(p.number, 40), active: !!p.active })).filter((p) => p.name);
    else if (k === 'sales_mode') out[k] = b[k] === 'site' ? 'site' : 'whatsapp';
    else if (k === 'free_shipping_from') out[k] = int(b[k]);
    else if (k === 'returns_days') out[k] = b[k] === '' ? '' : String(int(b[k], 365) || '');
    else if (k === 'whatsapp') { const s = str(b[k], 30); out[k] = s ? store.cleanPhone(s) : ''; if (s && !out[k]) throw new UserError('Numéro WhatsApp invalide.'); }
    else if (k === 'tiktok_page') { const s = str(b[k], 200); if (!/^https:\/\/www\.tiktok\.com\/@[\w.-]+$/.test(s)) throw new UserError('La page TikTok doit ressembler à https://www.tiktok.com/@nom'); out[k] = s; }
    else out[k] = str(b[k], 4000);
  }
  for (const [k, v] of Object.entries(out)) await store.setSetting(k, v);
  res.json(await store.getSettings());
}));

router.use((_req, res) => res.status(404).json({ error: 'Adresse inconnue.' }));
module.exports = router;
