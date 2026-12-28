'use strict';

// Accès aux données : initialisation, réglages, catalogue, calcul et création des commandes.
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const db = require('./db');
const { config } = require('./config');
const seed = require('./data/seed');
const { CATEGORIES } = require('./data/categories');
const { t, money } = require('./i18n');

// ---------- Initialisation (une fois par processus) ----------
let ready = null;
function init() {
  if (!ready) ready = setup().catch((e) => { ready = null; throw e; });
  return ready;
}

async function setup() {
  await db.exec(db.SCHEMA);
  // Les exemples ne sont insérés qu'au tout premier démarrage : une fois
  // supprimés dans l'administration, ils ne reviennent jamais.
  const claimed = await db.run("INSERT INTO rb_settings (key, value) VALUES ('seeded', '1') ON CONFLICT (key) DO NOTHING");
  if (claimed.changes) {
    for (const p of [...seed.PRODUCTS, ...seed.RANGE]) await insert('rb_products', { ...p, created_at: db.now(), updated_at: db.now() });
    for (const v of seed.VIDEOS) await insert('rb_videos', v);
  }
  const n = await db.get('SELECT COUNT(*) AS n FROM rb_admins');
  if (!Number(n.n)) {
    let { adminEmail, adminPassword } = config;
    if (!adminPassword && !config.isProd && process.env.NODE_ENV !== 'test') {
      adminEmail = adminEmail || 'admin@rahmabio.local';
      adminPassword = crypto.randomBytes(9).toString('base64url');
      console.log(`\n  Compte administrateur créé (développement)\n    e-mail       : ${adminEmail}\n    mot de passe : ${adminPassword}\n`);
    }
    if (adminEmail && adminPassword) {
      await db.run('INSERT INTO rb_admins (email, password_hash, created_at) VALUES (?, ?, ?) ON CONFLICT (email) DO NOTHING', adminEmail, await bcrypt.hash(adminPassword, 11), db.now());
    }
  }
}

// Les noms de colonnes viennent toujours du code, jamais de la requête.
function insert(table, obj, c = db) {
  const k = Object.keys(obj);
  return c.get(`INSERT INTO ${table} (${k.join(', ')}) VALUES (${k.map(() => '?').join(', ')}) RETURNING id`, ...k.map((x) => obj[x]));
}
function update(table, id, obj, c = db) {
  const k = Object.keys(obj);
  return c.run(`UPDATE ${table} SET ${k.map((x) => `${x} = ?`).join(', ')} WHERE id = ?`, ...k.map((x) => obj[x]), id);
}

// ---------- Réglages ----------
async function getSettings(c = db) {
  const out = structuredClone(seed.SETTINGS);
  for (const r of await c.all('SELECT key, value FROM rb_settings')) {
    if (r.key in out) { try { out[r.key] = JSON.parse(r.value); } catch (_) { /* valeur illisible : défaut */ } }
  }
  return out;
}
const setSetting = (key, value) => db.run('INSERT INTO rb_settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', key, JSON.stringify(value));

// ---------- Catalogue ----------
function parse(p) {
  if (!p) return null;
  let images = [];
  try { images = JSON.parse(p.images); } catch (_) { /* aucune photo */ }
  return { ...p, images, needs: p.needs ? p.needs.split(',') : [] };
}
const listProducts = async () => (await db.all('SELECT * FROM rb_products WHERE active = 1 ORDER BY sort, id')).map(parse);
const getProduct = async (slug) => parse(await db.get('SELECT * FROM rb_products WHERE slug = ? AND active = 1', slug));
const name = (o, lang, f = 'name') => (lang === 'ar' && o[`${f}_ar`]) || o[`${f}_fr`] || '';

const listVideos = () => db.all('SELECT * FROM rb_videos WHERE active = 1 ORDER BY sort, id');
const listReviews = () => db.all('SELECT * FROM rb_reviews WHERE active = 1 ORDER BY id DESC');

// ---------- Panier : seul calcul des prix, partagé par le devis et la commande ----------
class UserError extends Error {
  constructor(message, field) { super(message); this.status = 400; this.field = field; }
}

function cleanItems(items) {
  const m = new Map();
  for (const it of Array.isArray(items) ? items.slice(0, 50) : []) {
    const id = Number(it && it.id); const qty = Math.floor(Number(it && it.qty));
    if (Number.isInteger(id) && id > 0 && id < 2 ** 31 && qty > 0) m.set(id, Math.min(99, (m.get(id) || 0) + qty));
  }
  return [...m].map(([id, qty]) => ({ id, qty }));
}

const today = () => new Date().toISOString().slice(0, 10);

async function findPromo(code, subtotal, lang, c = db) {
  const clean = String(code || '').trim().toUpperCase().slice(0, 40);
  if (!clean) return null;
  const p = await c.get('SELECT * FROM rb_promos WHERE code = ? AND active = 1', clean);
  const d = today();
  if (!p || (p.starts_on && p.starts_on > d) || (p.ends_on && p.ends_on < d) || (p.max_uses && p.uses >= p.max_uses)) throw new UserError(t(lang, 'e_promo'), 'promo');
  if (subtotal < p.min_total) throw new UserError(t(lang, 'e_promo_min', { n: money(lang, p.min_total) }), 'promo');
  return p;
}

async function quote({ items, promo, zone, lang }, c = db) {
  const settings = await getSettings(c);
  const wanted = cleanItems(items);
  const viaWa = settings.sales_mode === 'whatsapp'; // prix et stock facultatifs : ils se confirment sur WhatsApp
  const lines = []; const missing = [];
  for (const it of wanted) {
    const p = parse(await c.get('SELECT * FROM rb_products WHERE id = ? AND active = 1', it.id));
    if (!p || (!p.price && !viaWa)) { missing.push(it.id); continue; }
    lines.push({ id: p.id, slug: p.slug, name: name(p, lang), name_fr: p.name_fr, size: p.size, image: p.images[0] || '', price: p.price, stock: viaWa ? 99 : p.stock, qty: it.qty, total: p.price * it.qty });
  }
  const subtotal = lines.reduce((s, l) => s + l.total, 0);
  let discount = 0; let promoError = ''; let row = null;
  try { row = lines.length ? await findPromo(promo, subtotal, lang, c) : null; } catch (e) { if (!(e instanceof UserError)) throw e; promoError = e.message; }
  if (row && row.kind === 'percent') discount = Math.round((subtotal * Math.min(100, row.value)) / 100);
  if (row && row.kind === 'fixed') discount = Math.min(subtotal, row.value);
  const z = settings.zones.find((x) => x.id === zone) || null;
  let shipping = z && Number.isInteger(z.fee) ? z.fee : null;
  if ((row && row.kind === 'shipping') || (settings.free_shipping_from > 0 && subtotal - discount >= settings.free_shipping_from)) shipping = 0;
  return { lines, missing, subtotal, discount, shipping, total: subtotal - discount + (shipping || 0), promo: row ? row.code : '', promoId: row ? row.id : null, promoError, zone: z, settings };
}

// 8 chiffres (numéro mauritanien) ou format international.
function cleanPhone(v) {
  const s = String(v || '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  const d = s.replace(/\D/g, '').replace(/^00/, '');
  if (d.length === 8) return '222' + d;
  return d.length >= 10 && d.length <= 15 ? d : '';
}
const str = (v, max) => String(v === undefined || v === null ? '' : v).trim().slice(0, max);

async function createOrder(body, lang) {
  try { return await placeOrder(body, lang); } catch (e) {
    // Deux envois simultanés du même formulaire : le second retrouve la commande du premier.
    const key = !(e instanceof UserError) && str(body.key, 64);
    const twin = key && await db.get('SELECT ref, token FROM rb_orders WHERE client_key = ?', key);
    if (twin) return twin;
    throw e;
  }
}

async function placeOrder(body, lang) {
  const clientKey = str(body.key, 64) || null;
  const known = clientKey && await db.get('SELECT ref, token FROM rb_orders WHERE client_key = ?', clientKey);
  if (known) return known; // double envoi : on renvoie la même commande

  const nameV = str(body.name, 100); const phone = cleanPhone(body.phone); const address = str(body.address, 300);
  if (nameV.length < 2) throw new UserError(t(lang, 'e_name'), 'name');
  if (!phone) throw new UserError(t(lang, 'e_phone'), 'phone');
  if (!['cod', 'mobile'].includes(body.payment)) throw new UserError(t(lang, 'e_payment'), 'payment');

  return db.tx(async (c) => {
    const q = await quote({ items: body.items, promo: body.promo, zone: body.zone, lang }, c);
    if (q.settings.sales_mode === 'whatsapp') throw new UserError(t(lang, 'e_wa'), 'cart');
    if (!q.zone) throw new UserError(t(lang, 'e_zone'), 'zone');
    if (address.length < 3) throw new UserError(t(lang, 'e_address'), 'address');
    const provider = body.payment === 'mobile' ? q.settings.providers.find((x) => x.active && x.name === body.provider) : null;
    if (body.payment === 'mobile' && !provider) throw new UserError(t(lang, 'e_provider'), 'provider');
    if (q.missing.length) throw new UserError(t(lang, 'e_gone'), 'cart');
    if (!q.lines.length) throw new UserError(t(lang, 'e_cart'), 'cart');
    if (q.promoError) throw new UserError(q.promoError, 'promo');
    for (const l of q.lines) {
      // Décrément conditionnel : deux clients ne peuvent pas acheter la même dernière pièce.
      const r = await c.run('UPDATE rb_products SET stock = stock - ? WHERE id = ? AND stock >= ?', l.qty, l.id, l.qty);
      if (!r.changes) throw new UserError(t(lang, 'e_stock', { name: l.name, n: Math.max(0, l.stock) }), 'cart');
    }
    if (q.promoId) {
      const r = await c.run('UPDATE rb_promos SET uses = uses + 1 WHERE id = ? AND (max_uses = 0 OR uses < max_uses)', q.promoId);
      if (!r.changes) throw new UserError(t(lang, 'e_promo'), 'promo');
    }
    const token = crypto.randomBytes(18).toString('base64url');
    const ref = 'RB-' + Array.from(crypto.randomBytes(6), (b) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');
    await insert('rb_orders', {
      ref, token, client_key: clientKey, name: nameV, phone, zone: q.zone.id, zone_label: q.zone.fr, address, note: str(body.note, 500),
      promo_code: q.promo, provider: provider ? provider.name : '',
      items: JSON.stringify(q.lines.map(({ id, slug, name: n, name_fr, size, price, qty }) => ({ id, slug, name: n, name_fr, size, price, qty }))),
      subtotal: q.subtotal, discount: q.discount, shipping: q.shipping, total: q.total, payment: body.payment, lang, created_at: db.now(),
    }, c);
    return { ref, token };
  });
}

// Annuler remet les articles en stock ; réactiver les reprend.
async function setOrderStatus(id, status) {
  return db.tx(async (c) => {
    const o = await c.get('SELECT * FROM rb_orders WHERE id = ?', id);
    if (!o) return null;
    if (o.status !== status) {
      // La condition sur l'ancien statut évite de remettre deux fois les articles en stock.
      const moved = await c.run('UPDATE rb_orders SET status = ? WHERE id = ? AND status = ?', status, id, o.status);
      if (!moved.changes) throw new UserError('Cette commande vient d’être modifiée. Actualisez la page.');
      const back = status === 'annulee'; const again = o.status === 'annulee';
      if (back || again) {
        for (const l of JSON.parse(o.items)) {
          if (back) await c.run('UPDATE rb_products SET stock = stock + ? WHERE id = ?', l.qty, l.id);
          else {
            const r = await c.run('UPDATE rb_products SET stock = stock - ? WHERE id = ? AND stock >= ?', l.qty, l.id, l.qty);
            if (!r.changes) throw new UserError(`Stock insuffisant pour rétablir « ${l.name_fr} ».`);
          }
        }
        if (o.promo_code) await c.run(`UPDATE rb_promos SET uses = uses ${back ? '- 1' : '+ 1'} WHERE code = ? AND uses ${back ? '> 0' : '>= 0'}`, o.promo_code);
      }
    }
    return true;
  });
}

module.exports = {
  init, insert, update, getSettings, setSetting, parse, listProducts, getProduct, name, listVideos, listReviews,
  quote, createOrder, setOrderStatus, cleanPhone, str, UserError, CATEGORIES,
};
