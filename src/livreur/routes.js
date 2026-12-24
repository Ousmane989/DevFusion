'use strict';

// ------------------------------------------------------------------
// API Karat Logistique — /api/livreur
//   public      : infos, suivi de colis, contact, inscription partenaire
//   partenaire  : commandes, stock, reversements, relevés
//   coursier    : tournée du jour, statuts, caisse
//   agence      : back-office complet (centre d'appel, dispatch, caisse…)
// ------------------------------------------------------------------

const express = require('express');
const rateLimit = require('express-rate-limit');
const { config } = require('../config');
const { hashPassword, verifyPassword } = require('../auth');
const S = require('./store');
const { setLvSession, deviceToken, clearLvSession, normPhone, publicUser, loadLv, requireRole } = require('./auth');

const { db } = S;
const router = express.Router();

const limiter = (max, msg) => rateLimit({ windowMs: 60 * 1000, max, standardHeaders: true, legacyHeaders: false, message: { error: msg } });
const formLimiter = limiter(10, 'Trop de demandes. Réessayez dans une minute.');
const loginLimiter = limiter(15, 'Trop de tentatives. Réessayez dans une minute.');
const trackLimiter = limiter(60, 'Trop de requêtes.');

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const str = (v, max = 200) => String(v == null ? '' : v).trim().slice(0, max);
const int = (v) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n > 0 ? n : 0; };
const bad = (res, error, code = 400) => res.status(code).json({ error });

router.use(wrap(async (_req, _res, next) => { await S.ensureReady(); next(); }));
router.use(loadLv);

const ORDER_SELECT = `SELECT o.*, p.business_name AS partner_name, p.name AS partner_contact,
  c.name AS courier_name, c.phone AS courier_phone
  FROM lv_orders o
  LEFT JOIN lv_users p ON p.id = o.partner_id
  LEFT JOIN lv_users c ON c.id = o.courier_id`;

function decorate(o) {
  return o && { ...o, status_label: S.STATUSES[o.status] || o.status, collected: S.collectedAmount(o), net: S.partnerNet(o) };
}

// Données communes à la création d'une commande (partenaire, agence).
// Frais = tarif unique × nombre de produits (l'agence peut les ajuster).
async function buildOrder(b, { source, partnerId }) {
  const recipient_name = str(b.recipient_name, 120);
  const recipient_phone = normPhone(b.recipient_phone);
  if (!recipient_name) return { error: 'Le nom du destinataire est obligatoire.' };
  if (recipient_phone.length < 8) return { error: 'Le téléphone du destinataire est invalide.' };
  const zone = await S.findZone(int(b.zone_id));
  if (!zone) return { error: 'Choisissez une zone de livraison.' };
  const address = str(b.address, 300);
  if (!address) return { error: 'L\'adresse de livraison est obligatoire.' };
  const stockQty = int(b.stock_id) ? Math.max(1, int(b.stock_qty)) : 0;
  const items_count = Math.min(999, int(b.items_count) || stockQty || 1);
  const fee = b.fee != null && b.fee !== '' && source === 'agence' ? Math.max(0, Math.round(Number(b.fee) || 0)) : S.deliveryFee(items_count);
  return {
    code: S.newTrackingCode(),
    source,
    partner_id: partnerId || null,
    sender_name: str(b.sender_name, 120),
    sender_phone: normPhone(b.sender_phone),
    pickup_address: str(b.pickup_address, 300),
    recipient_name,
    recipient_phone,
    address,
    zone_id: zone.id,
    zone_name: zone.name,
    description: str(b.description, 500),
    stock_id: int(b.stock_id) || null,
    stock_qty: stockQty,
    items_count,
    cod_amount: Math.max(0, Math.round(Number(b.cod_amount) || 0)),
    fee,
    fee_payer: b.fee_payer === 'partenaire' || b.fee_payer === 'expediteur' ? 'partenaire' : 'destinataire',
    scheduled_for: str(b.scheduled_for, 10),
    note: str(b.note, 500),
  };
}

async function insertOrder(o, actor) {
  const t = S.now();
  const cols = Object.keys(o);
  const r = await db.prepare(`INSERT INTO lv_orders (${cols.join(', ')}, status, created_at, updated_at) VALUES (${cols.map(() => '?').join(', ')}, 'nouvelle', ?, ?)`)
    .run(...cols.map((k) => o[k]), t, t);
  await S.addEvent(r.lastInsertRowid, 'nouvelle', 'Commande enregistrée', actor);
  return db.prepare(ORDER_SELECT + ' WHERE o.id = ?').get(r.lastInsertRowid);
}

// Changement de statut + effets (tentatives, date de livraison). Le stock
// n'est jamais décompté automatiquement : il est saisi à la main.
async function setStatus(order, status, { actor, note, received_by } = {}) {
  if (!S.STATUSES[status]) throw Object.assign(new Error('Statut inconnu.'), { status: 400 });
  const t = S.now();
  const sets = ['status = ?', 'updated_at = ?'];
  const args = [status, t];
  if (status === 'livree') {
    sets.push('delivered_at = ?'); args.push(t);
    if (received_by != null) { sets.push('received_by = ?'); args.push(str(received_by, 120)); }
  }
  if (status === 'echec') sets.push('attempts = attempts + 1');
  args.push(order.id);
  await db.prepare(`UPDATE lv_orders SET ${sets.join(', ')} WHERE id = ?`).run(...args);
  await S.addEvent(order.id, status, note, actor);
}

function toCsv(rows) {
  const head = ['Code', 'Date', 'Destinataire', 'Téléphone', 'Zone', 'Adresse', 'Statut', 'Produits', 'Montant à encaisser', 'Frais', 'Payé par', 'Net partenaire'];
  const esc = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
  const lines = rows.map((o) => [o.code, o.created_at, o.recipient_name, o.recipient_phone, o.zone_name, o.address, S.STATUSES[o.status], o.items_count, o.cod_amount, o.fee, o.fee_payer, o.status === 'livree' ? S.partnerNet(o) : 0].map(esc).join(';'));
  return '﻿' + [head.map(esc).join(';'), ...lines].join('\n');
}

// ================================================================
// PUBLIC
// ================================================================
router.get('/info', wrap(async (_req, res) => {
  const zones = await db.prepare('SELECT id, name, region, kind, delay FROM lv_zones WHERE active = 1 ORDER BY sort, id').all();
  const { phone, whatsapp, email, address, lat, lng } = config.livreur;
  res.json({ contact: { phone, whatsapp, email, address, lat, lng }, zones, fee_per_item: config.livreur.feePerItem, city_pricing: config.livreur.cityPricing, statuses: S.STATUSES });
}));

// Position du livreur, visible par le client uniquement pendant la livraison
// (colis assigné, récupéré ou en route) et si elle date de moins de 15 min.
const LIVE_STATUSES = ['assignee', 'recuperee', 'en_cours'];
async function livePosition(o) {
  if (!o.courier_id || !LIVE_STATUSES.includes(o.status)) return null;
  const c = await db.prepare('SELECT last_lat, last_lng, last_seen FROM lv_users WHERE id = ?').get(o.courier_id);
  if (!c || c.last_lat == null || !c.last_seen) return null;
  const age = (Date.now() - Date.parse(String(c.last_seen).replace(' ', 'T') + 'Z')) / 1000;
  if (!(age >= -60 && age < 15 * 60)) return null;
  return { lat: Number(c.last_lat), lng: Number(c.last_lng), seen: c.last_seen, age: Math.max(0, Math.round(age)) };
}

router.get('/track/:code', trackLimiter, wrap(async (req, res) => {
  const c = str(req.params.code, 20).toUpperCase().replace(/[-\s]/g, '');
  const code = 'KL-' + (c.length === 8 && c.startsWith('KL') ? c.slice(2) : c);
  const o = await db.prepare(ORDER_SELECT + ' WHERE o.code = ?').get(code);
  if (!o) return bad(res, 'Aucun colis trouvé avec ce code.', 404);
  const events = await db.prepare('SELECT status, note, created_at FROM lv_events WHERE order_id = ? ORDER BY id').all(o.id);
  // Données publiques uniquement : pas d'adresse ni de numéro complet.
  res.json({
    code: o.code,
    status: o.status,
    status_label: S.STATUSES[o.status],
    zone: o.zone_name,
    items: o.items_count,
    recipient: (o.recipient_name || '').split(' ')[0],
    sender: o.partner_name || (o.sender_name || '').split(' ')[0],
    courier: o.courier_name ? o.courier_name.split(' ')[0] : null,
    courier_pos: await livePosition(o),
    amount: S.collectedAmount(o),
    created_at: o.created_at,
    delivered_at: o.delivered_at,
    events: events.map((e) => ({ ...e, label: S.STATUSES[e.status] })),
  });
}));

// Clients du site : ils créent un compte (nom, téléphone, mot de passe), puis
// commandent des livraisons et les suivent depuis /livreur/commander.
router.post('/client/inscription', formLimiter, wrap(async (req, res) => {
  const b = req.body || {};
  const name = str(b.name, 120);
  const phone = normPhone(b.phone);
  const password = String(b.password || '');
  if (str(b.website)) return bad(res, 'Demande refusée.'); // piège à robots
  if (!name) return bad(res, 'Votre nom est obligatoire.');
  if (phone.length < 8) return bad(res, 'Numéro de téléphone invalide.');
  if (password.length < 6) return bad(res, 'Le mot de passe doit contenir au moins 6 caractères.');
  // Le partage de la position est obligatoire : elle sert de point de départ
  // par défaut pour ses courses.
  const pos = geo(b.lat, b.lng);
  if (!pos) return bad(res, 'Autorisez le partage de votre position pour créer votre compte.');
  if (await db.prepare('SELECT id FROM lv_users WHERE phone = ?').get(phone)) return bad(res, 'Un compte existe déjà avec ce numéro : connectez-vous.', 409);
  await db.prepare(`INSERT INTO lv_users (role, name, phone, password_hash, status, city, geo_consent, last_lat, last_lng, last_acc, last_seen, created_at)
    VALUES ('client', ?, ?, ?, 'active', 'Nouakchott', 1, ?, ?, ?, ?, ?)`).run(name, phone, await hashPassword(password), pos.lat, pos.lng, Math.max(0, Math.round(Number(b.acc) || 0)), S.now(), S.now());
  const u = await db.prepare('SELECT * FROM lv_users WHERE phone = ?').get(phone);
  setLvSession(res, u);
  res.status(201).json({ user: publicUser(u) });
}));

const NKC = 'Nouakchott';
// Devis d'une course en ville (affiché pendant la saisie, recalculé à la commande).
function cityQuote(b) {
  const from = geo(b.pickup_lat, b.pickup_lng);
  const to = geo(b.drop_lat, b.drop_lng);
  if (!from) return { error: 'Placez le point de départ sur la carte.' };
  if (!to) return { error: 'Placez le point d\'arrivée sur la carte.' };
  const hq = { lat: config.livreur.lat, lng: config.livreur.lng };
  const max = config.livreur.cityPricing.max_km;
  if (S.cityDistanceKm(hq, from) > max || S.cityDistanceKm(hq, to) > max) return { error: 'Les deux points doivent être à Nouakchott. Pour une autre ville, choisissez « Vers une autre ville ».' };
  const km = S.cityDistanceKm(from, to);
  return { from, to, km, fee: S.cityFee(km) };
}
router.post('/quote', trackLimiter, (req, res) => {
  const q = cityQuote(req.body || {});
  if (q.error) return bad(res, q.error);
  res.json({ km: q.km, fee: q.fee });
});

const client = express.Router();
client.use(requireRole('client'));
client.get('/orders', wrap(async (req, res) => {
  const rows = await db.prepare(ORDER_SELECT + ' WHERE o.client_id = ? ORDER BY o.id DESC LIMIT 50').all(req.lv.id);
  res.json({ orders: rows.map((o) => ({
    code: o.code, status: o.status, status_label: S.STATUSES[o.status] || o.status, created_at: o.created_at,
    recipient: o.recipient_name, zone: o.zone_name, fee: o.fee, distance_km: o.distance_km, courier: o.courier_name ? o.courier_name.split(' ')[0] : null,
    recipient_phone: o.recipient_phone, address: o.address, zone_id: o.zone_id, drop_lat: o.drop_lat, drop_lng: o.drop_lng,
  })) });
}));
// Point de départ par défaut du client (« Adresses ») : sa position actuelle.
client.post('/position', wrap(async (req, res) => {
  const pos = geo(req.body && req.body.lat, req.body && req.body.lng);
  if (!pos) return bad(res, 'Position invalide.');
  await db.prepare('UPDATE lv_users SET last_lat = ?, last_lng = ?, last_acc = ?, last_seen = ?, geo_consent = 1 WHERE id = ?')
    .run(pos.lat, pos.lng, Math.max(0, Math.round(Number(req.body.acc) || 0)), S.now(), req.lv.id);
  res.json({ ok: true, lat: pos.lat, lng: pos.lng });
}));
// Changement du mot de passe par le client (« Sécurité »).
client.post('/password', formLimiter, wrap(async (req, res) => {
  const b = req.body || {};
  const u = await db.prepare('SELECT password_hash FROM lv_users WHERE id = ?').get(req.lv.id);
  if (!u || !(await verifyPassword(String(b.current || ''), u.password_hash))) return bad(res, 'Mot de passe actuel incorrect.');
  const pw = String(b.password || '');
  if (pw.length < 6) return bad(res, 'Le mot de passe doit contenir au moins 6 caractères.');
  await db.prepare('UPDATE lv_users SET password_hash = ? WHERE id = ?').run(await hashPassword(pw), req.lv.id);
  res.json({ ok: true });
}));
router.use('/client', client);

// Commande d'un client connecté. « ville » : course dans Nouakchott, prix selon
// la distance entre les deux points ; « wilaya » : tarif par produit.
router.post('/commander', formLimiter, requireRole('client'), wrap(async (req, res) => {
  const b = req.body || {};
  if (!str(b.pickup_address)) return bad(res, 'Indiquez où le livreur doit récupérer le colis (quartier, repère).');
  const zone = await S.findZone(int(b.zone_id));
  if (!zone) return bad(res, 'Choisissez la zone de livraison.');
  const city = b.mode !== 'wilaya';
  if (city !== (zone.region === NKC)) return bad(res, city ? 'Choisissez une commune de Nouakchott.' : 'Choisissez une ville hors de Nouakchott.');
  let q = null;
  if (city) { q = cityQuote(b); if (q.error) return bad(res, q.error); }
  const o = await buildOrder({
    sender_name: req.lv.name, sender_phone: req.lv.phone,
    pickup_address: b.pickup_address,
    recipient_name: b.recipient_name, recipient_phone: b.recipient_phone,
    address: b.address, zone_id: zone.id,
    description: b.description, items_count: b.items_count,
    cod_amount: b.cod_amount,
    fee_payer: b.fee_payer === 'expediteur' ? 'expediteur' : 'destinataire',
    note: b.note,
  }, { source: 'public' });
  if (o.error) return bad(res, o.error);
  o.client_id = req.lv.id;
  if (q) Object.assign(o, { fee: q.fee, distance_km: q.km, pickup_lat: q.from.lat, pickup_lng: q.from.lng, drop_lat: q.to.lat, drop_lng: q.to.lng });
  const created = await insertOrder(o, req.lv.name + ' (client)');
  res.status(201).json({ code: created.code, fee: created.fee, distance_km: created.distance_km, fee_payer: created.fee_payer, track_url: '/livreur/suivi?code=' + encodeURIComponent(created.code) });
}));

// Visites du site public (compteur par jour, page et provenance — aucune donnée personnelle).
const visitLimiter = limiter(30, 'Trop de requêtes.');
const VISIT_PAGES = ['/livreur', '/livreur/suivi', '/livreur/commander', '/livreur/inscription', '/livreur/inscription-livreur', '/livreur/connexion', '/livreur/agence/connexion'];
function visitSource(ref, host) {
  try {
    const h = new URL(String(ref)).hostname.replace(/^www\./, '').toLowerCase();
    if (!h || h === String(host || '').split(':')[0]) return 'direct';
    if (/(^|\.)(facebook|fb)\.com$/.test(h)) return 'facebook.com';
    if (/whatsapp/.test(h)) return 'whatsapp';
    if (/^(.*\.)?google\./.test(h)) return 'google';
    if (/instagram\.com$/.test(h)) return 'instagram.com';
    if (/tiktok\.com$/.test(h)) return 'tiktok.com';
    return h.slice(0, 60);
  } catch (e) { return 'direct'; }
}
router.post('/visit', visitLimiter, wrap(async (req, res) => {
  const b = req.body || {};
  let page = String(b.page || '').split(/[?#]/)[0].replace(/\/+$/, '') || '/livreur';
  if (!VISIT_PAGES.includes(page)) page = 'autre';
  const source = visitSource(b.referrer, req.headers.host);
  const day = S.today();
  const r = await db.prepare('UPDATE lv_visits SET n = n + 1 WHERE day = ? AND page = ? AND source = ?').run(day, page, source);
  if (!r || !r.changes) await db.prepare('INSERT INTO lv_visits (day, page, source, n) VALUES (?, ?, ?, 1)').run(day, page, source);
  res.json({ ok: true });
}));

router.post('/contact', formLimiter, wrap(async (req, res) => {
  const name = str(req.body.name, 120);
  const phone = normPhone(req.body.phone);
  const message = str(req.body.message, 2000);
  if (!name || phone.length < 8 || !message) return bad(res, 'Nom, téléphone et message sont obligatoires.');
  await db.prepare('INSERT INTO lv_messages (name, phone, subject, message, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(name, phone, str(req.body.subject, 120), message, S.now());
  res.status(201).json({ ok: true });
}));

// Inscription d'un e-commerçant partenaire (compte validé ensuite par l'agence).
router.post('/inscription', formLimiter, wrap(async (req, res) => {
  const b = req.body || {};
  const name = str(b.name, 120);
  const phone = normPhone(b.phone);
  const password = String(b.password || '');
  if (!name) return bad(res, 'Le nom est obligatoire.');
  if (phone.length < 8) return bad(res, 'Numéro de téléphone invalide.');
  if (password.length < 6) return bad(res, 'Le mot de passe doit contenir au moins 6 caractères.');
  if (!str(b.business_name)) return bad(res, 'Le nom de votre activité est obligatoire.');
  const ex = await db.prepare('SELECT id FROM lv_users WHERE phone = ?').get(phone);
  if (ex) return bad(res, 'Un compte existe déjà avec ce numéro.', 409);
  await db.prepare(`INSERT INTO lv_users (role, name, phone, email, password_hash, status, business_name, activity, city, address, created_at)
    VALUES ('partenaire', ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?)`)
    .run(name, phone, str(b.email, 160), await hashPassword(password), str(b.business_name, 120), str(b.activity, 120),
      str(b.city, 80) || 'Nouakchott', str(b.address, 300), S.now());
  res.status(201).json({ ok: true });
}));

// Position GPS valide (degrés) ou null.
function geo(lat, lng) {
  const a = Number(lat); const o = Number(lng);
  return Number.isFinite(a) && Number.isFinite(o) && Math.abs(a) <= 90 && Math.abs(o) <= 180 && (a || o) ? { lat: a, lng: o } : null;
}

// Inscription d'un livreur : le partage de sa position est obligatoire (accord
// donné dans le navigateur pendant l'inscription). Compte validé par l'agence.
// Version du contrat du livreur (page /livreur/contrat-livreur) : enregistrée
// avec la date d'acceptation à chaque inscription.
const COURIER_CONTRACT_VERSION = '2026-12';
// Photo envoyée en data URL (JPEG/PNG/WebP, réduite par le navigateur) : au plus ~1,5 Mo.
function idPhoto(v) {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(v || ''));
  if (!m || m[2].length < 2000 || m[2].length > 2100000) return null;
  return { mime: m[1], data: m[2] };
}
router.post('/inscription-livreur', formLimiter, wrap(async (req, res) => {
  const b = req.body || {};
  const name = str(b.name, 120);
  const phone = normPhone(b.phone);
  const password = String(b.password || '');
  const pos = geo(b.lat, b.lng);
  if (!name) return bad(res, 'Le nom est obligatoire.');
  if (phone.length < 8) return bad(res, 'Numéro de téléphone invalide.');
  if (password.length < 6) return bad(res, 'Le mot de passe doit contenir au moins 6 caractères.');
  const nni = String(b.nni || '').replace(/\D/g, '');
  if (!str(b.address)) return bad(res, 'Indiquez le quartier où vous livrez.');
  if (nni.length < 8 || nni.length > 12) return bad(res, 'Numéro de pièce d\'identité (NNI) invalide.');
  if (String(b.geo_consent) !== '1' || !pos) return bad(res, 'Autorisez le partage de votre position pour vous inscrire comme livreur.');
  // Photo de la carte d'identité (recto obligatoire, verso conseillé) et contrat accepté.
  const front = idPhoto(b.id_front);
  if (!front) return bad(res, 'Ajoutez la photo de votre carte d\'identité (recto).');
  const back = b.id_back ? idPhoto(b.id_back) : null;
  if (b.id_back && !back) return bad(res, 'La photo du verso de la carte d\'identité est invalide.');
  if (String(b.contract_accept) !== '1') return bad(res, 'Lisez et acceptez le contrat du livreur pour vous inscrire.');
  if (await db.prepare('SELECT id FROM lv_users WHERE phone = ?').get(phone)) return bad(res, 'Un compte existe déjà avec ce numéro.', 409);
  await db.prepare(`INSERT INTO lv_users (role, name, phone, password_hash, status, vehicle, city, address, note, geo_consent, last_lat, last_lng, last_acc, last_seen, contract_version, contract_accepted_at, created_at)
    VALUES ('coursier', ?, ?, ?, 'pending', ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?)`)
    .run(name, phone, await hashPassword(password), str(b.vehicle, 40) || 'Moto', str(b.city, 80) || 'Nouakchott', str(b.address, 120),
      'NNI ' + nni, pos.lat, pos.lng, Math.round(Number(b.acc) || 0), S.now(), COURIER_CONTRACT_VERSION, S.now(), S.now());
  const u = await db.prepare('SELECT id FROM lv_users WHERE phone = ?').get(phone);
  for (const [kind, img] of [['id_front', front], ['id_back', back]]) {
    if (img) await db.prepare('INSERT INTO lv_documents (user_id, kind, mime, data, created_at) VALUES (?, ?, ?, ?, ?)').run(u.id, kind, img.mime, img.data, S.now());
  }
  res.status(201).json({ ok: true });
}));

const HOME = { agence: '/livreur/agence', partenaire: '/livreur/partenaire', coursier: '/livreur/coursier', client: '/livreur/commander' };
// Page de connexion de chaque espace.
const LOGIN = { partenaire: '/livreur/connexion', agence: '/livreur/agence/connexion', coursier: '/livreur/agence/connexion', client: '/livreur/commander' };

router.post('/login', loginLimiter, wrap(async (req, res) => {
  const phone = normPhone(req.body.phone);
  const u = await db.prepare('SELECT * FROM lv_users WHERE phone = ?').get(phone);
  if (u && !u.password_hash) {
    return bad(res, 'Votre compte est prêt : créez d\'abord votre mot de passe depuis votre tableau de bord Karat, rubrique « Agence de livraison ».', 403);
  }
  if (!u || !(await verifyPassword(String(req.body.password || ''), u.password_hash))) {
    return bad(res, 'Téléphone ou mot de passe incorrect.', 401);
  }
  // Deux espaces séparés : partenaires d'un côté, agence (agents + livreurs) de l'autre.
  const space = req.body.space;
  if (space === 'partenaire' && u.role === 'client') return bad(res, 'Ce compte est un compte client : connectez-vous depuis la page « Commander ».', 403);
  if (space === 'partenaire' && u.role !== 'partenaire') return bad(res, 'Ce compte appartient à l\'équipe : connectez-vous depuis l\'espace agence.', 403);
  if (space === 'agence' && u.role === 'partenaire') return bad(res, 'Ce compte est un compte partenaire : connectez-vous depuis l\'espace partenaire.', 403);
  if (space === 'agence' && u.role === 'client') return bad(res, 'Ce compte est un compte client : connectez-vous depuis la page « Commander ».', 403);
  if (space === 'client' && u.role !== 'client') return bad(res, 'Ce numéro est un compte ' + (u.role === 'partenaire' ? 'partenaire' : 'de l\'équipe') + ' : utilisez votre espace habituel.', 403);
  if (u.status === 'pending') return bad(res, 'Votre compte est en cours de validation par l\'agence (24 h ouvrées).', 403);
  if (u.status !== 'active') return bad(res, 'Ce compte est suspendu. Contactez l\'agence.', 403);
  setLvSession(res, u);
  res.json({ user: publicUser(u), redirect: HOME[u.role] });
}));

router.post('/logout', (_req, res) => { clearLvSession(res); res.json({ ok: true }); });

// Première utilisation : tant qu'aucun compte agence n'existe, la page de
// connexion agence permet de créer le premier (une seule fois).
async function agencyExists() {
  const r = await db.prepare("SELECT COUNT(*) AS n FROM lv_users WHERE role = 'agence'").get();
  return Number(r && r.n) > 0;
}
router.get('/setup', wrap(async (_req, res) => {
  res.json({ needed: !(await agencyExists()) });
}));
router.post('/setup', loginLimiter, wrap(async (req, res) => {
  if (await agencyExists()) return bad(res, 'Le compte agence existe déjà : connectez-vous.', 409);
  const b = req.body || {};
  const name = str(b.name, 120);
  const phone = normPhone(b.phone);
  const password = String(b.password || '');
  if (!name) return bad(res, 'Le nom est obligatoire.');
  if (phone.length < 8) return bad(res, 'Numéro de téléphone invalide.');
  if (password.length < 8) return bad(res, 'Le mot de passe doit contenir au moins 8 caractères.');
  if (password !== String(b.password2 || '')) return bad(res, 'Les deux mots de passe ne correspondent pas.');
  if (await db.prepare('SELECT id FROM lv_users WHERE phone = ?').get(phone)) return bad(res, 'Ce numéro est déjà utilisé par un autre compte.', 409);
  await db.prepare(`INSERT INTO lv_users (role, name, phone, password_hash, status, business_name, created_at)
    VALUES ('agence', ?, ?, ?, 'active', 'Karat Logistique', ?)`).run(name, phone, await hashPassword(password), S.now());
  const u = await db.prepare('SELECT * FROM lv_users WHERE phone = ?').get(phone);
  setLvSession(res, u);
  res.status(201).json({ user: publicUser(u), redirect: HOME.agence });
}));

router.get('/me', (req, res) => {
  if (!req.lv) return bad(res, 'Non connecté.', 401);
  res.json({ user: req.lv, home: HOME[req.lv.role] });
});

// ================================================================
// PARTENAIRE (e-commerçant)
// ================================================================
const partner = express.Router();
partner.use(requireRole('partenaire'));

partner.get('/summary', wrap(async (req, res) => {
  const id = req.lv.id;
  const rows = await db.prepare('SELECT status, cod_amount, fee, fee_payer, cash_remit_id, payout_id, created_at FROM lv_orders WHERE partner_id = ?').all(id);
  const by = {};
  let pending = 0;
  let sales = 0;
  let todayCount = 0;
  const d = S.today();
  for (const o of rows) {
    by[o.status] = (by[o.status] || 0) + 1;
    if (o.status === 'livree') {
      sales += Number(o.cod_amount);
      if (!o.payout_id) pending += S.partnerNet(o);
    }
    if (String(o.created_at).startsWith(d)) todayCount++;
  }
  const paid = await db.prepare('SELECT COALESCE(SUM(amount), 0) AS s FROM lv_payouts WHERE partner_id = ?').get(id);
  // Empreinte du stock : change à chaque saisie (partenaire ou agence) pour le temps réel.
  const st = await db.prepare('SELECT COUNT(*) AS n, COALESCE(SUM(qty), 0) AS q, MAX(updated_at) AS u FROM lv_stock WHERE partner_id = ?').get(id);
  const delivered = by.livree || 0;
  const closed = delivered + (by.echec || 0) + (by.retournee || 0) + (by.annulee || 0);
  res.json({
    total: rows.length, today: todayCount, by, sales, pending_payout: pending, paid: Number(paid.s),
    rate: closed ? Math.round((delivered / closed) * 100) : null,
    in_progress: rows.length - closed - (by.reportee || 0),
    stock_stamp: [st.n, st.q, st.u || ''].join('|'),
  });
}));

partner.get('/orders', wrap(async (req, res) => {
  const args = [req.lv.id];
  let where = ' WHERE o.partner_id = ?';
  if (S.STATUSES[req.query.status]) { where += ' AND o.status = ?'; args.push(req.query.status); }
  if (req.query.q) {
    where += ' AND (LOWER(o.code) LIKE ? OR LOWER(o.recipient_name) LIKE ? OR o.recipient_phone LIKE ?)';
    const q = '%' + str(req.query.q, 60).toLowerCase() + '%';
    args.push(q, q, q);
  }
  const rows = await db.prepare(ORDER_SELECT + where + ' ORDER BY o.id DESC LIMIT 500').all(...args);
  res.json({ orders: rows.map(decorate) });
}));

partner.get('/orders/:id', wrap(async (req, res) => {
  const o = await db.prepare(ORDER_SELECT + ' WHERE o.id = ? AND o.partner_id = ?').get(int(req.params.id), req.lv.id);
  if (!o) return bad(res, 'Commande introuvable.', 404);
  const events = await db.prepare('SELECT * FROM lv_events WHERE order_id = ? ORDER BY id').all(o.id);
  res.json({ order: decorate(o), events: events.map((e) => ({ ...e, label: S.STATUSES[e.status] })) });
}));

partner.post('/orders', wrap(async (req, res) => {
  const b = req.body || {};
  if (int(b.stock_id)) {
    const st = await db.prepare('SELECT id FROM lv_stock WHERE id = ? AND partner_id = ?').get(int(b.stock_id), req.lv.id);
    if (!st) return bad(res, 'Article de stock introuvable.');
  }
  const o = await buildOrder({
    ...b,
    sender_name: req.lv.business_name || req.lv.name,
    sender_phone: req.lv.phone,
    pickup_address: str(b.pickup_address) || (int(b.stock_id) ? 'Entrepôt Karat Logistique' : req.lv.address),
  }, { source: 'partenaire', partnerId: req.lv.id });
  if (o.error) return bad(res, o.error);
  const saved = await insertOrder(o, req.lv.business_name || req.lv.name);
  res.status(201).json({ order: decorate(saved) });
}));

partner.post('/orders/:id/cancel', wrap(async (req, res) => {
  const o = await db.prepare('SELECT * FROM lv_orders WHERE id = ? AND partner_id = ?').get(int(req.params.id), req.lv.id);
  if (!o) return bad(res, 'Commande introuvable.', 404);
  if (!['nouvelle', 'confirmee', 'reportee'].includes(o.status)) return bad(res, 'Cette commande est déjà prise en charge : contactez l\'agence.');
  await setStatus(o, 'annulee', { actor: req.lv.business_name || req.lv.name, note: 'Annulée par le partenaire' });
  res.json({ ok: true });
}));

// Mouvements de chaque article : quantités réservées par les commandes en cours
// et quantités livrées. Le stock reste saisi à la main ; « disponible » =
// quantité en stock − réservé.
const ACTIVE = ['nouvelle', 'confirmee', 'assignee', 'recuperee', 'en_cours', 'reportee'];
async function withMovements(items) {
  if (!items.length) return items;
  const rows = await db.prepare(`SELECT stock_id, status, SUM(stock_qty) AS q FROM lv_orders WHERE stock_id IN (${items.map(() => '?').join(',')}) GROUP BY stock_id, status`)
    .all(...items.map((i) => i.id));
  const mv = {};
  for (const r of rows) {
    const m = mv[r.stock_id] || (mv[r.stock_id] = { reserved: 0, delivered: 0 });
    if (ACTIVE.includes(r.status)) m.reserved += Number(r.q) || 0;
    else if (r.status === 'livree') m.delivered += Number(r.q) || 0;
  }
  return items.map((i) => {
    const m = mv[i.id] || { reserved: 0, delivered: 0 };
    return { ...i, reserved: m.reserved, delivered: m.delivered, available: Math.max(0, Number(i.qty) - m.reserved) };
  });
}

// ------------------------------------------------------------------
// Bilan (clôture) d'une période : stock, livraisons effectuées, encaissements,
// partage des frais (livreur / agence), reliquat dû au partenaire, performances.
// Un partenaire voit le sien ; l'agence le voit par partenaire ou pour tous.
// ------------------------------------------------------------------
const DAY = /^\d{4}-\d{2}-\d{2}$/;
function bilanPeriod(q) {
  let from = DAY.test(q.from || '') ? q.from : S.today();
  let to = DAY.test(q.to || '') ? q.to : from;
  if (to < from) [from, to] = [to, from];
  return { from, to };
}
async function buildBilan({ from, to }, partnerId) {
  const start = from + ' 00:00:00';
  const end = to + ' 23:59:59';
  const only = partnerId ? ' AND o.partner_id = ?' : '';
  const args = partnerId ? [partnerId] : [];
  const delivered = await db.prepare(`SELECT o.*, c.name AS courier_name, p.business_name AS partner_name, s.name AS stock_name
    FROM lv_orders o LEFT JOIN lv_users c ON c.id = o.courier_id LEFT JOIN lv_users p ON p.id = o.partner_id LEFT JOIN lv_stock s ON s.id = o.stock_id
    WHERE o.status = 'livree' AND o.delivered_at >= ? AND o.delivered_at <= ?${only} ORDER BY o.delivered_at`).all(start, end, ...args);
  const created = await db.prepare(`SELECT o.status FROM lv_orders o WHERE o.created_at >= ? AND o.created_at <= ?${only}`).all(start, end, ...args);

  const totals = { orders: delivered.length, items: 0, sales: 0, collected: 0, fees: 0, courier: 0, agency: 0, partner_due: 0 };
  const couriers = {};
  const soldByStock = {};
  const orders = delivered.map((o) => {
    const fee = Number(o.fee || 0);
    const cShare = S.courierShare(o);
    const row = {
      code: o.code, date: o.delivered_at, recipient: o.recipient_name, phone: o.recipient_phone, zone: o.zone_name, address: o.address,
      products: [o.stock_name ? o.stock_name + ' × ' + (o.stock_qty || 1) : '', o.description || ''].filter(Boolean).join(' · '), items: Number(o.items_count || 1), partner: o.partner_name || o.sender_name || '',
      courier: o.courier_name || '', cod: Number(o.cod_amount || 0), collected: S.collectedAmount(o), fee, fee_payer: o.fee_payer,
      courier_share: cShare, agency_share: fee - cShare, partner_net: S.partnerNet(o),
    };
    totals.items += row.items; totals.sales += row.cod; totals.collected += row.collected; totals.fees += fee;
    totals.courier += cShare; totals.agency += fee - cShare; totals.partner_due += row.partner_net;
    if (o.stock_id) soldByStock[o.stock_id] = (soldByStock[o.stock_id] || 0) + Number(o.stock_qty || 0);
    const k = o.courier_id || 0;
    const c = couriers[k] || (couriers[k] = { name: o.courier_name || 'Sans livreur', orders: 0, items: 0, collected: 0, share: 0, remit: 0 });
    c.orders++; c.items += row.items; c.collected += row.collected; c.share += cShare; c.remit += S.cashToRemit(o);
    return row;
  });

  let stock = [];
  if (partnerId) {
    const items = await db.prepare('SELECT * FROM lv_stock WHERE partner_id = ? ORDER BY name').all(partnerId);
    stock = items.map((i) => {
      const sold = soldByStock[i.id] || 0;
      const left = Number(i.qty);
      return { name: i.name, sku: i.sku, initial: left + sold, delivered: sold, remaining: left, price: Number(i.price || 0), value: left * Number(i.price || 0) };
    });
  }

  const by = {};
  created.forEach((o) => { by[o.status] = (by[o.status] || 0) + 1; });
  const confirmed = created.filter((o) => !['nouvelle', 'annulee'].includes(o.status)).length;
  const closed = (by.livree || 0) + (by.echec || 0) + (by.retournee || 0) + (by.annulee || 0);
  return {
    from, to, generated_at: S.now(), orders, stock, totals,
    couriers: partnerId ? [] : Object.values(couriers),
    perf: {
      created: created.length, delivered: delivered.length,
      confirm_rate: created.length ? Math.round((confirmed / created.length) * 100) : null,
      delivery_rate: closed ? Math.round(((by.livree || 0) / closed) * 100) : null,
    },
  };
}

partner.get('/bilan', wrap(async (req, res) => {
  const b = await buildBilan(bilanPeriod(req.query), req.lv.id);
  res.json({ ...b, partner: { name: req.lv.business_name || req.lv.name, phone: req.lv.phone } });
}));

partner.get('/stock', wrap(async (req, res) => {
  res.json({ stock: await withMovements(await db.prepare('SELECT * FROM lv_stock WHERE partner_id = ? ORDER BY name').all(req.lv.id)) });
}));

// Stock saisi manuellement par le partenaire (l'agence peut aussi le corriger).
partner.post('/stock', wrap(async (req, res) => {
  const b = req.body || {};
  if (!str(b.name)) return bad(res, 'Le nom de l\'article est obligatoire.');
  await db.prepare('INSERT INTO lv_stock (partner_id, name, sku, qty, price, location, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(req.lv.id, str(b.name, 120), str(b.sku, 60), Math.max(0, Math.round(Number(b.qty) || 0)), Math.max(0, Math.round(Number(b.price) || 0)), '', S.now());
  res.status(201).json({ ok: true });
}));
partner.put('/stock/:id', wrap(async (req, res) => {
  const s = await db.prepare('SELECT * FROM lv_stock WHERE id = ? AND partner_id = ?').get(int(req.params.id), req.lv.id);
  if (!s) return bad(res, 'Article introuvable.', 404);
  const b = req.body || {};
  const qty = b.qty === undefined ? Number(s.qty) : Math.max(0, Math.round(Number(b.qty)));
  const price = b.price === undefined ? Number(s.price || 0) : Math.max(0, Math.round(Number(b.price) || 0));
  if (!Number.isFinite(qty)) return bad(res, 'Quantité invalide.');
  await db.prepare('UPDATE lv_stock SET qty = ?, price = ?, updated_at = ? WHERE id = ?').run(qty, price, S.now(), s.id);
  res.json({ ok: true });
}));

partner.get('/payouts', wrap(async (req, res) => {
  res.json({ payouts: await db.prepare('SELECT * FROM lv_payouts WHERE partner_id = ? ORDER BY id DESC').all(req.lv.id) });
}));

partner.get('/export.csv', wrap(async (req, res) => {
  const rows = await db.prepare('SELECT * FROM lv_orders WHERE partner_id = ? ORDER BY id DESC').all(req.lv.id);
  res.set('Content-Disposition', 'attachment; filename="releve-karat-logistique.csv"');
  res.type('text/csv; charset=utf-8').send(toCsv(rows));
}));

partner.put('/profile', wrap(async (req, res) => {
  const b = req.body || {};
  await db.prepare('UPDATE lv_users SET name = ?, email = ?, business_name = ?, address = ?, city = ?, payout_method = ?, payout_number = ? WHERE id = ?')
    .run(str(b.name, 120) || req.lv.name, str(b.email, 160), str(b.business_name, 120) || req.lv.business_name, str(b.address, 300),
      str(b.city, 80), str(b.payout_method, 40), str(b.payout_number, 40), req.lv.id);
  res.json({ ok: true });
}));

router.use('/partner', partner);

// ================================================================
// COURSIER (livreur)
// ================================================================
const courier = express.Router();
courier.use(requireRole('coursier'));

courier.get('/tour', wrap(async (req, res) => {
  const active = await db.prepare(ORDER_SELECT + " WHERE o.courier_id = ? AND o.status IN ('assignee', 'recuperee', 'en_cours', 'reportee') ORDER BY o.id").all(req.lv.id);
  const done = await db.prepare(ORDER_SELECT + " WHERE o.courier_id = ? AND o.status IN ('livree', 'echec') AND o.updated_at >= ? ORDER BY o.updated_at DESC").all(req.lv.id, S.today());
  const withGain = (o) => ({ ...decorate(o), gain: S.courierShare(o), held: S.cashHeld(o) });
  res.json({ active: active.map(withGain), done: done.map(withGain) });
}));

const COURIER_NEXT = { assignee: ['recuperee'], reportee: ['recuperee', 'en_cours'], recuperee: ['en_cours'], en_cours: ['livree', 'echec', 'reportee'] };

courier.post('/orders/:id/status', wrap(async (req, res) => {
  const o = await db.prepare('SELECT * FROM lv_orders WHERE id = ? AND courier_id = ?').get(int(req.params.id), req.lv.id);
  if (!o) return bad(res, 'Course introuvable.', 404);
  const status = req.body.status;
  if (!(COURIER_NEXT[o.status] || []).includes(status)) return bad(res, 'Action impossible à ce stade.');
  const note = str(req.body.note, 300);
  if (status === 'livree' && !str(req.body.received_by)) return bad(res, 'Indiquez le nom de la personne qui a reçu le colis.');
  if ((status === 'echec' || status === 'reportee') && !note) return bad(res, 'Indiquez le motif.');
  // Chaque étape de la course est horodatée avec la position du livreur, et
  // n'est possible que si sa position est partagée (l'agence le voit toujours).
  const pos = geo(req.body.lat, req.body.lng);
  if (pos) {
    await db.prepare('UPDATE lv_users SET last_lat = ?, last_lng = ?, last_acc = ?, last_seen = ? WHERE id = ?')
      .run(pos.lat, pos.lng, Math.round(Number(req.body.acc) || 0), S.now(), req.lv.id);
  } else {
    const me = await db.prepare('SELECT last_seen FROM lv_users WHERE id = ?').get(req.lv.id);
    if (!fresh(me)) return bad(res, 'Activez le partage de votre position pour mettre à jour la course.', 403);
  }
  await setStatus(o, status, { actor: req.lv.name, note: status === 'livree' ? ('Remis à ' + str(req.body.received_by, 120) + (note ? ' — ' + note : '')) : note, received_by: req.body.received_by });
  res.json({ ok: true });
}));

// Jeton pour l'application Android : la position y est envoyée par le code
// natif (en arrière-plan), sans passer par les cookies de la page.
courier.get('/device-token', wrap(async (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ token: deviceToken(req.lv) });
}));

// Position en temps réel envoyée par l'espace livreur (toutes les ~20 s).
courier.post('/location', wrap(async (req, res) => {
  const pos = geo(req.body && req.body.lat, req.body && req.body.lng);
  if (!pos) return bad(res, 'Position invalide.');
  await db.prepare('UPDATE lv_users SET last_lat = ?, last_lng = ?, last_acc = ?, last_seen = ?, geo_consent = 1 WHERE id = ?')
    .run(pos.lat, pos.lng, Math.round(Number(req.body.acc) || 0), S.now(), req.lv.id);
  res.json({ ok: true });
}));

// Commandes confirmées par le centre d'appel, pas encore attribuées : chaque
// livreur les reçoit et peut prendre une course.
const GEO_FRESH_MIN = 15;
const fresh = (u) => u && u.last_seen && (Date.now() - new Date(String(u.last_seen).replace(' ', 'T') + 'Z').getTime()) < GEO_FRESH_MIN * 60000;
courier.get('/available', wrap(async (req, res) => {
  const rows = await db.prepare(ORDER_SELECT + " WHERE o.status = 'confirmee' AND o.courier_id IS NULL ORDER BY o.updated_at").all();
  const me = await db.prepare('SELECT last_seen FROM lv_users WHERE id = ?').get(req.lv.id);
  res.json({ orders: rows.map((o) => ({ ...decorate(o), gain: S.courierShare(o) })), location_ok: Boolean(fresh(me)) });
}));
courier.post('/orders/:id/take', wrap(async (req, res) => {
  const pos = geo(req.body && req.body.lat, req.body && req.body.lng);
  if (pos) {
    await db.prepare('UPDATE lv_users SET last_lat = ?, last_lng = ?, last_acc = ?, last_seen = ? WHERE id = ?')
      .run(pos.lat, pos.lng, Math.round(Number(req.body.acc) || 0), S.now(), req.lv.id);
  }
  const me = await db.prepare('SELECT last_seen FROM lv_users WHERE id = ?').get(req.lv.id);
  if (!fresh(me)) return bad(res, 'Activez le partage de votre position pour prendre une course.', 403);
  const id = int(req.params.id);
  const r = await db.prepare("UPDATE lv_orders SET courier_id = ?, status = 'assignee', updated_at = ? WHERE id = ? AND status = 'confirmee' AND courier_id IS NULL")
    .run(req.lv.id, S.now(), id);
  if (!r.changes) return bad(res, 'Cette course vient d\'être prise par un autre livreur.', 409);
  await S.addEvent(id, 'assignee', 'Course prise par le livreur', req.lv.name);
  res.json({ ok: true });
}));

courier.get('/cash', wrap(async (req, res) => {
  const rows = await db.prepare("SELECT * FROM lv_orders WHERE courier_id = ? AND status = 'livree' AND cash_remit_id IS NULL ORDER BY delivered_at DESC").all(req.lv.id);
  const remits = await db.prepare('SELECT * FROM lv_cash WHERE courier_id = ? ORDER BY id DESC LIMIT 50').all(req.lv.id);
  res.json({
    held: rows.reduce((s, o) => s + S.cashToRemit(o), 0),
    gains: rows.reduce((s, o) => s + S.courierShare(o), 0),
    orders: rows.map((o) => ({ ...decorate(o), gain: S.courierShare(o), remit: S.cashToRemit(o), cash: S.cashHeld(o) })), remits,
  });
}));

router.use('/courier', courier);

// ================================================================
// AGENCE (back-office)
// ================================================================
const agency = express.Router();
agency.use(requireRole('agence'));

agency.get('/summary', wrap(async (req, res) => {
  const d = S.today();
  const all = await db.prepare('SELECT status, cod_amount, fee, fee_payer, distance_km, items_count, courier_id, cash_remit_id, payout_id, partner_id, created_at, delivered_at FROM lv_orders').all();
  const by = {};
  let todayNew = 0, todayDelivered = 0, cashOut = 0, payoutDue = 0, feesMonth = 0, unassigned = 0;
  const month = d.slice(0, 7);
  for (const o of all) {
    by[o.status] = (by[o.status] || 0) + 1;
    if (String(o.created_at).startsWith(d)) todayNew++;
    if (o.status === 'livree') {
      if (String(o.delivered_at).startsWith(d)) todayDelivered++;
      if (String(o.delivered_at).startsWith(month)) feesMonth += Number(o.fee);
      if (!o.cash_remit_id && o.courier_id) cashOut += S.cashToRemit(o);
      if (o.partner_id && o.cash_remit_id && !o.payout_id) payoutDue += S.partnerNet(o);
    }
    if (o.status === 'confirmee' && !o.courier_id) unassigned++;
  }
  const pend = await db.prepare("SELECT role, COUNT(*) AS n FROM lv_users WHERE status = 'pending' GROUP BY role").all();
  const couriers = await db.prepare("SELECT COUNT(*) AS n FROM lv_users WHERE role = 'coursier' AND status = 'active'").get();
  const partners = await db.prepare("SELECT COUNT(*) AS n FROM lv_users WHERE role = 'partenaire' AND status = 'active'").get();
  const msgs = await db.prepare('SELECT COUNT(*) AS n FROM lv_messages WHERE handled = 0').get();
  const collabReq = await db.prepare("SELECT COUNT(*) AS n FROM lv_collabs WHERE agency_id = ? AND status = 'pending'").get(req.lv.id);
  res.json({
    total: all.length, by, today_new: todayNew, today_delivered: todayDelivered, cash_out: cashOut, payout_due: payoutDue,
    fees_month: feesMonth, unassigned, to_confirm: by.nouvelle || 0,
    pending_users: Object.fromEntries(pend.map((p) => [p.role, Number(p.n)])),
    couriers: Number(couriers.n), partners: Number(partners.n), messages: Number(msgs.n),
    boutique_requests: Number(collabReq.n),
  });
}));

// Statistiques : visites du site et activité des N derniers jours (graphiques du tableau de bord).
agency.get('/stats', wrap(async (req, res) => {
  const n = Math.min(Math.max(parseInt(req.query.days, 10) || 14, 7), 90);
  const days = [];
  const d = new Date(S.today() + 'T00:00:00Z');
  for (let i = n - 1; i >= 0; i--) days.push(new Date(d.getTime() - i * 864e5).toISOString().slice(0, 10));
  const from = days[0];
  const visits = await db.prepare('SELECT day, page, source, SUM(n) AS n FROM lv_visits WHERE day >= ? GROUP BY day, page, source').all(from);
  const orders = await db.prepare('SELECT created_at, delivered_at, status, fee FROM lv_orders WHERE created_at >= ? OR delivered_at >= ?').all(from, from);
  const row = Object.fromEntries(days.map((k) => [k, { day: k, visits: 0, orders: 0, delivered: 0, fees: 0 }]));
  const pages = {}; const sources = {};
  let total = 0;
  for (const v of visits) {
    const k = Number(v.n) || 0;
    if (row[v.day]) row[v.day].visits += k;
    pages[v.page] = (pages[v.page] || 0) + k;
    sources[v.source] = (sources[v.source] || 0) + k;
    total += k;
  }
  for (const o of orders) {
    const c = String(o.created_at).slice(0, 10);
    if (row[c]) row[c].orders++;
    if (o.status === 'livree') {
      const l = String(o.delivered_at).slice(0, 10);
      if (row[l]) { row[l].delivered++; row[l].fees += Number(o.fee) || 0; }
    }
  }
  const top = (m) => Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => ({ key: k, n: v }));
  res.json({ days: days.map((k) => row[k]), visits_total: total, visits_today: row[S.today()] ? row[S.today()].visits : 0, pages: top(pages), sources: top(sources) });
}));

agency.get('/orders', wrap(async (req, res) => {
  const args = [];
  const cond = [];
  const st = String(req.query.status || '');
  if (st === 'actives') cond.push("o.status IN ('nouvelle', 'confirmee', 'assignee', 'recuperee', 'en_cours', 'reportee')");
  else if (S.STATUSES[st]) { cond.push('o.status = ?'); args.push(st); }
  if (int(req.query.partner)) { cond.push('o.partner_id = ?'); args.push(int(req.query.partner)); }
  if (int(req.query.courier)) { cond.push('o.courier_id = ?'); args.push(int(req.query.courier)); }
  if (req.query.q) {
    const q = '%' + str(req.query.q, 60).toLowerCase() + '%';
    cond.push('(LOWER(o.code) LIKE ? OR LOWER(o.recipient_name) LIKE ? OR o.recipient_phone LIKE ? OR LOWER(o.address) LIKE ?)');
    args.push(q, q, q, q);
  }
  const rows = await db.prepare(ORDER_SELECT + (cond.length ? ' WHERE ' + cond.join(' AND ') : '') + ' ORDER BY o.id DESC LIMIT 500').all(...args);
  res.json({ orders: rows.map(decorate) });
}));

agency.get('/orders/:id', wrap(async (req, res) => {
  const o = await db.prepare(ORDER_SELECT + ' WHERE o.id = ?').get(int(req.params.id));
  if (!o) return bad(res, 'Commande introuvable.', 404);
  const events = await db.prepare('SELECT * FROM lv_events WHERE order_id = ? ORDER BY id').all(o.id);
  res.json({ order: decorate(o), events: events.map((e) => ({ ...e, label: S.STATUSES[e.status] })) });
}));

agency.post('/orders', wrap(async (req, res) => {
  const b = req.body || {};
  const pid = int(b.partner_id) || null;
  let extra = {};
  if (pid) {
    const p = await db.prepare("SELECT * FROM lv_users WHERE id = ? AND role = 'partenaire'").get(pid);
    if (!p) return bad(res, 'Partenaire introuvable.');
    extra = { sender_name: p.business_name || p.name, sender_phone: p.phone, pickup_address: str(b.pickup_address) || p.address };
  }
  const o = await buildOrder({ ...b, ...extra }, { source: 'agence', partnerId: pid });
  if (o.error) return bad(res, o.error);
  const saved = await insertOrder(o, 'Agence');
  res.status(201).json({ order: decorate(saved) });
}));

const EDITABLE = ['recipient_name', 'recipient_phone', 'address', 'description', 'note', 'scheduled_for', 'pickup_address', 'sender_name', 'sender_phone'];

agency.put('/orders/:id', wrap(async (req, res) => {
  const o = await db.prepare('SELECT * FROM lv_orders WHERE id = ?').get(int(req.params.id));
  if (!o) return bad(res, 'Commande introuvable.', 404);
  const b = req.body || {};
  const actor = req.lv.name || 'Agence';
  const sets = [];
  const args = [];
  for (const k of EDITABLE) {
    if (b[k] !== undefined) { sets.push(k + ' = ?'); args.push(k.endsWith('phone') ? normPhone(b[k]) : str(b[k], k === 'scheduled_for' ? 10 : 500)); }
  }
  for (const k of ['cod_amount', 'fee']) {
    if (b[k] !== undefined) { sets.push(k + ' = ?'); args.push(Math.max(0, Math.round(Number(b[k]) || 0))); }
  }
  if (b.items_count !== undefined) { sets.push('items_count = ?'); args.push(Math.min(999, Math.max(1, int(b.items_count)))); }
  if (b.fee_payer !== undefined) { sets.push('fee_payer = ?'); args.push(b.fee_payer === 'partenaire' ? 'partenaire' : 'destinataire'); }
  if (b.zone_id !== undefined) {
    const z = await db.prepare('SELECT * FROM lv_zones WHERE id = ?').get(int(b.zone_id));
    if (!z) return bad(res, 'Zone inconnue.');
    sets.push('zone_id = ?', 'zone_name = ?'); args.push(z.id, z.name);
  }
  let assigned = false;
  if (b.courier_id !== undefined) {
    const cid = int(b.courier_id) || null;
    if (cid) {
      const c = await db.prepare("SELECT * FROM lv_users WHERE id = ? AND role = 'coursier' AND status = 'active'").get(cid);
      if (!c) return bad(res, 'Livreur introuvable.');
    }
    if (cid !== (o.courier_id || null)) { sets.push('courier_id = ?'); args.push(cid); assigned = !!cid; }
  }
  if (sets.length) {
    sets.push('updated_at = ?'); args.push(S.now(), o.id);
    await db.prepare(`UPDATE lv_orders SET ${sets.join(', ')} WHERE id = ?`).run(...args);
  }
  const fresh = await db.prepare('SELECT * FROM lv_orders WHERE id = ?').get(o.id);
  if (b.status && b.status !== fresh.status) {
    await setStatus(fresh, b.status, { actor, note: str(b.status_note, 300), received_by: b.received_by });
  } else if (assigned && ['nouvelle', 'confirmee', 'assignee', 'reportee', 'echec'].includes(fresh.status)) {
    const c = await db.prepare('SELECT name FROM lv_users WHERE id = ?').get(fresh.courier_id);
    await setStatus(fresh, 'assignee', { actor, note: 'Livreur : ' + c.name });
  } else if (b.status_note) {
    await S.addEvent(o.id, fresh.status, str(b.status_note, 300), actor);
  }
  res.json({ order: decorate(await db.prepare(ORDER_SELECT + ' WHERE o.id = ?').get(o.id)) });
}));

// --- Comptes (partenaires, livreurs, agents) ---
agency.get('/users', wrap(async (req, res) => {
  const args = [];
  const cond = [];
  if (['agence', 'partenaire', 'coursier'].includes(req.query.role)) { cond.push('role = ?'); args.push(req.query.role); }
  if (['pending', 'active', 'suspended'].includes(req.query.status)) { cond.push('status = ?'); args.push(req.query.status); }
  const rows = await db.prepare('SELECT * FROM lv_users' + (cond.length ? ' WHERE ' + cond.join(' AND ') : '') + ' ORDER BY id DESC').all(...args);
  const docs = await db.prepare('SELECT user_id, kind FROM lv_documents').all();
  const byUser = {};
  for (const d of docs) (byUser[d.user_id] || (byUser[d.user_id] = [])).push(d.kind);
  res.json({ users: rows.map((u) => ({ ...publicUser(u), docs: byUser[u.id] || [] })) });
}));
// Pièce d'identité d'un livreur (visible par l'agence uniquement).
agency.get('/users/:id/doc/:kind', wrap(async (req, res) => {
  if (!['id_front', 'id_back'].includes(req.params.kind)) return bad(res, 'Document inconnu.', 404);
  const d = await db.prepare('SELECT mime, data FROM lv_documents WHERE user_id = ? AND kind = ? ORDER BY id DESC LIMIT 1').get(int(req.params.id), req.params.kind);
  if (!d) return bad(res, 'Document introuvable.', 404);
  res.set('Cache-Control', 'private, no-store');
  res.type(d.mime).send(Buffer.from(d.data, 'base64'));
}));

agency.post('/users', wrap(async (req, res) => {
  const b = req.body || {};
  const role = ['agence', 'partenaire', 'coursier'].includes(b.role) ? b.role : null;
  const phone = normPhone(b.phone);
  if (!role || !str(b.name) || phone.length < 8) return bad(res, 'Rôle, nom et téléphone sont obligatoires.');
  if (String(b.password || '').length < 6) return bad(res, 'Mot de passe : 6 caractères minimum.');
  if (await db.prepare('SELECT id FROM lv_users WHERE phone = ?').get(phone)) return bad(res, 'Ce numéro est déjà utilisé.', 409);
  await db.prepare(`INSERT INTO lv_users (role, name, phone, email, password_hash, status, business_name, activity, city, address, vehicle, created_at)
    VALUES (?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?, ?)`)
    .run(role, str(b.name, 120), phone, str(b.email, 160), await hashPassword(String(b.password)), str(b.business_name, 120),
      str(b.activity, 120), str(b.city, 80) || 'Nouakchott', str(b.address, 300), str(b.vehicle, 60), S.now());
  res.status(201).json({ ok: true });
}));

agency.put('/users/:id', wrap(async (req, res) => {
  const u = await db.prepare('SELECT * FROM lv_users WHERE id = ?').get(int(req.params.id));
  if (!u) return bad(res, 'Compte introuvable.', 404);
  const b = req.body || {};
  if (u.id === req.lv.id && b.status && b.status !== 'active') return bad(res, 'Vous ne pouvez pas suspendre votre propre compte.');
  const sets = [];
  const args = [];
  if (['pending', 'active', 'suspended'].includes(b.status)) { sets.push('status = ?'); args.push(b.status); }
  for (const k of ['name', 'email', 'business_name', 'activity', 'city', 'address', 'vehicle', 'note', 'payout_method', 'payout_number']) {
    if (b[k] !== undefined) { sets.push(k + ' = ?'); args.push(str(b[k], 300)); }
  }
  if (b.password) {
    if (String(b.password).length < 6) return bad(res, 'Mot de passe : 6 caractères minimum.');
    sets.push('password_hash = ?'); args.push(await hashPassword(String(b.password)));
  }
  if (sets.length) { args.push(u.id); await db.prepare(`UPDATE lv_users SET ${sets.join(', ')} WHERE id = ?`).run(...args); }
  res.json({ ok: true });
}));

// Supprimer un partenaire (compte de test, partenaire parti…). Refusé tant
// qu'il a des commandes en cours ou de l'argent à lui reverser. Ses commandes
// annulées et son stock sont supprimés ; les commandes livrées ou échouées
// restent dans l'historique de l'agence (au nom de l'expéditeur).
agency.delete('/users/:id', wrap(async (req, res) => {
  const u = await db.prepare("SELECT * FROM lv_users WHERE id = ? AND role = 'partenaire'").get(int(req.params.id));
  if (!u) return bad(res, 'Partenaire introuvable.', 404);
  const active = await db.prepare(`SELECT COUNT(*) AS n FROM lv_orders WHERE partner_id = ? AND status IN (${ACTIVE.map(() => '?').join(',')})`).get(u.id, ...ACTIVE);
  if (Number(active.n)) return bad(res, 'Ce partenaire a ' + active.n + ' commande(s) en cours : terminez-les ou annulez-les avant de le supprimer.');
  const due = await db.prepare("SELECT COUNT(*) AS n FROM lv_orders WHERE partner_id = ? AND status = 'livree' AND payout_id IS NULL").get(u.id);
  if (Number(due.n)) return bad(res, 'Ce partenaire a encore de l\'argent à recevoir (' + due.n + ' livraison(s) non reversée(s)) : faites le reversement avant de le supprimer.');
  await db.prepare("DELETE FROM lv_events WHERE order_id IN (SELECT id FROM lv_orders WHERE partner_id = ? AND status = 'annulee')").run(u.id);
  await db.prepare("DELETE FROM lv_orders WHERE partner_id = ? AND status = 'annulee'").run(u.id);
  await db.prepare('UPDATE lv_orders SET partner_id = NULL WHERE partner_id = ?').run(u.id);
  await db.prepare('DELETE FROM lv_stock WHERE partner_id = ?').run(u.id);
  await db.prepare('UPDATE lv_collabs SET partner_id = NULL WHERE partner_id = ?').run(u.id);
  await db.prepare('DELETE FROM lv_users WHERE id = ?').run(u.id);
  res.json({ ok: true });
}));

// --- Stock déposé par les partenaires ---
agency.get('/stock', wrap(async (_req, res) => {
  res.json({ stock: await withMovements(await db.prepare('SELECT s.*, u.business_name AS partner_name FROM lv_stock s LEFT JOIN lv_users u ON u.id = s.partner_id ORDER BY u.business_name, s.name').all()) });
}));
agency.post('/stock', wrap(async (req, res) => {
  const b = req.body || {};
  const p = await db.prepare("SELECT id FROM lv_users WHERE id = ? AND role = 'partenaire'").get(int(b.partner_id));
  if (!p || !str(b.name)) return bad(res, 'Partenaire et article sont obligatoires.');
  await db.prepare('INSERT INTO lv_stock (partner_id, name, sku, qty, price, location, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(p.id, str(b.name, 120), str(b.sku, 60), Math.round(Number(b.qty) || 0), Math.max(0, Math.round(Number(b.price) || 0)), str(b.location, 60), S.now());
  res.status(201).json({ ok: true });
}));
agency.put('/stock/:id', wrap(async (req, res) => {
  const s = await db.prepare('SELECT * FROM lv_stock WHERE id = ?').get(int(req.params.id));
  if (!s) return bad(res, 'Article introuvable.', 404);
  const b = req.body || {};
  const qty = b.add !== undefined ? Number(s.qty) + Math.round(Number(b.add) || 0) : (b.qty !== undefined ? Math.round(Number(b.qty) || 0) : s.qty);
  const price = b.price !== undefined ? Math.max(0, Math.round(Number(b.price) || 0)) : Number(s.price || 0);
  await db.prepare('UPDATE lv_stock SET name = ?, sku = ?, qty = ?, price = ?, location = ?, updated_at = ? WHERE id = ?')
    .run(str(b.name ?? s.name, 120), str(b.sku ?? s.sku, 60), qty, price, str(b.location ?? s.location, 60), S.now(), s.id);
  res.json({ ok: true });
}));
agency.delete('/stock/:id', wrap(async (req, res) => {
  await db.prepare('DELETE FROM lv_stock WHERE id = ?').run(int(req.params.id));
  res.json({ ok: true });
}));

// --- Caisse : argent encaissé par les livreurs ---
agency.get('/cash', wrap(async (_req, res) => {
  const couriers = await db.prepare("SELECT id, name, phone FROM lv_users WHERE role = 'coursier' ORDER BY name").all();
  const rows = await db.prepare("SELECT * FROM lv_orders WHERE status = 'livree' AND cash_remit_id IS NULL AND courier_id IS NOT NULL").all();
  const held = {};
  for (const o of rows) {
    const h = held[o.courier_id] || (held[o.courier_id] = { amount: 0, count: 0 });
    h.amount += S.cashToRemit(o);
    h.count++;
  }
  const remits = await db.prepare('SELECT r.*, u.name AS courier_name FROM lv_cash r LEFT JOIN lv_users u ON u.id = r.courier_id ORDER BY r.id DESC LIMIT 100').all();
  res.json({ couriers: couriers.map((c) => ({ ...c, ...(held[c.id] || { amount: 0, count: 0 }) })), remits });
}));
agency.post('/cash/:courierId', wrap(async (req, res) => {
  const cid = int(req.params.courierId);
  const rows = await db.prepare("SELECT * FROM lv_orders WHERE status = 'livree' AND cash_remit_id IS NULL AND courier_id = ?").all(cid);
  if (!rows.length) return bad(res, 'Aucun encaissement à remettre pour ce livreur.');
  const amount = rows.reduce((s, o) => s + S.cashToRemit(o), 0);
  const r = await db.prepare('INSERT INTO lv_cash (courier_id, amount, orders_count, received_by, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(cid, amount, rows.length, req.lv.name || 'Agence', S.now());
  for (const o of rows) await db.prepare('UPDATE lv_orders SET cash_remit_id = ? WHERE id = ?').run(r.lastInsertRowid, o.id);
  res.json({ ok: true, amount, count: rows.length });
}));

// --- Reversements aux partenaires ---
agency.get('/payouts', wrap(async (_req, res) => {
  const partners = await db.prepare("SELECT id, name, business_name, phone, payout_method, payout_number FROM lv_users WHERE role = 'partenaire' ORDER BY business_name").all();
  const rows = await db.prepare("SELECT * FROM lv_orders WHERE status = 'livree' AND cash_remit_id IS NOT NULL AND payout_id IS NULL AND partner_id IS NOT NULL").all();
  const due = {};
  for (const o of rows) {
    const d = due[o.partner_id] || (due[o.partner_id] = { amount: 0, count: 0, fees: 0, collected: 0 });
    d.amount += S.partnerNet(o);
    d.collected += Number(o.cod_amount);
    d.fees += o.fee_payer === 'partenaire' ? Number(o.fee) : 0;
    d.count++;
  }
  const history = await db.prepare('SELECT p.*, u.business_name AS partner_name FROM lv_payouts p LEFT JOIN lv_users u ON u.id = p.partner_id ORDER BY p.id DESC LIMIT 100').all();
  res.json({ partners: partners.map((p) => ({ ...p, ...(due[p.id] || { amount: 0, count: 0, fees: 0, collected: 0 }) })), history });
}));
agency.post('/payouts/:partnerId', wrap(async (req, res) => {
  const pid = int(req.params.partnerId);
  const rows = await db.prepare("SELECT * FROM lv_orders WHERE status = 'livree' AND cash_remit_id IS NOT NULL AND payout_id IS NULL AND partner_id = ?").all(pid);
  if (!rows.length) return bad(res, 'Aucun montant à reverser pour ce partenaire.');
  const amount = rows.reduce((s, o) => s + S.partnerNet(o), 0);
  const fees = rows.reduce((s, o) => s + (o.fee_payer === 'partenaire' ? Number(o.fee) : 0), 0);
  const collected = rows.reduce((s, o) => s + Number(o.cod_amount), 0);
  const r = await db.prepare('INSERT INTO lv_payouts (partner_id, amount, collected, fees, orders_count, method, reference, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(pid, amount, collected, fees, rows.length, str(req.body.method, 40), str(req.body.reference, 80), S.now());
  for (const o of rows) await db.prepare('UPDATE lv_orders SET payout_id = ? WHERE id = ?').run(r.lastInsertRowid, o.id);
  res.json({ ok: true, amount, count: rows.length });
}));

// --- Zones desservies et délais ---
// Nombre de livraisons effectuées par livreur (jour, 7 jours, mois, total) et gains.
agency.get('/courier-stats', wrap(async (_req, res) => {
  const couriers = await db.prepare("SELECT id, name, phone, status, vehicle FROM lv_users WHERE role = 'coursier' ORDER BY name").all();
  const rows = await db.prepare("SELECT courier_id, status, delivered_at, updated_at, fee, distance_km, items_count FROM lv_orders WHERE courier_id IS NOT NULL").all();
  const day = S.today();
  const month = day.slice(0, 7);
  const week = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);
  const stats = {};
  for (const c of couriers) stats[c.id] = { ...c, today: 0, week: 0, month: 0, total: 0, failed: 0, active: 0, gains_month: 0, gains_total: 0, agency_today: 0, agency_month: 0, agency_total: 0, last: '' };
  for (const o of rows) {
    const st = stats[o.courier_id];
    if (!st) continue;
    if (o.status === 'livree') {
      const d = String(o.delivered_at || o.updated_at || '');
      const g = S.courierShare(o);
      const ag = Math.max(0, Number(o.fee || 0) - g);
      st.total++; st.gains_total += g; st.agency_total += ag;
      if (d.slice(0, 10) === day) { st.today++; st.agency_today += ag; }
      if (d.slice(0, 10) >= week) st.week++;
      if (d.slice(0, 7) === month) { st.month++; st.gains_month += g; st.agency_month += ag; }
      if (d > st.last) st.last = d;
    } else if (o.status === 'echec' || o.status === 'retournee') st.failed++;
    else if (['assignee', 'recuperee', 'en_cours'].includes(o.status)) st.active++;
  }
  const list = Object.values(stats).sort((a, b) => b.month - a.month || b.total - a.total || a.name.localeCompare(b.name));
  res.json({ couriers: list, month });
}));

agency.get('/zones', wrap(async (_req, res) => {
  res.json({ zones: await db.prepare('SELECT * FROM lv_zones ORDER BY sort, id').all() });
}));
agency.post('/zones', wrap(async (req, res) => {
  const b = req.body || {};
  if (!str(b.name)) return bad(res, 'Nom de zone obligatoire.');
  await db.prepare('INSERT INTO lv_zones (name, region, kind, delay, active, sort) VALUES (?, ?, ?, ?, 1, ?)')
    .run(str(b.name, 80), str(b.region, 80), b.kind === 'commune' ? 'commune' : 'ville', str(b.delay, 40), 999);
  res.status(201).json({ ok: true });
}));
agency.put('/zones/:id', wrap(async (req, res) => {
  const z = await db.prepare('SELECT * FROM lv_zones WHERE id = ?').get(int(req.params.id));
  if (!z) return bad(res, 'Zone introuvable.', 404);
  const b = req.body || {};
  await db.prepare('UPDATE lv_zones SET name = ?, region = ?, delay = ?, active = ? WHERE id = ?')
    .run(str(b.name ?? z.name, 80), str(b.region ?? z.region, 80), str(b.delay ?? z.delay, 40), b.active !== undefined ? (b.active ? 1 : 0) : z.active, z.id);
  res.json({ ok: true });
}));

// --- Messages du formulaire de contact ---
agency.get('/messages', wrap(async (_req, res) => {
  res.json({ messages: await db.prepare('SELECT * FROM lv_messages ORDER BY handled, id DESC LIMIT 200').all() });
}));
agency.put('/messages/:id', wrap(async (req, res) => {
  await db.prepare('UPDATE lv_messages SET handled = ? WHERE id = ?').run(req.body.handled ? 1 : 0, int(req.params.id));
  res.json({ ok: true });
}));

agency.get('/export.csv', wrap(async (_req, res) => {
  const rows = await db.prepare('SELECT * FROM lv_orders ORDER BY id DESC').all();
  res.set('Content-Disposition', 'attachment; filename="commandes-karat-logistique.csv"');
  res.type('text/csv; charset=utf-8').send(toCsv(rows));
}));

// --- Position des livreurs en temps réel ---
agency.get('/couriers/positions', wrap(async (_req, res) => {
  const rows = await db.prepare(`SELECT u.id, u.name, u.phone, u.vehicle, u.status, u.geo_consent, u.last_lat, u.last_lng, u.last_acc, u.last_seen,
    (SELECT COUNT(*) FROM lv_orders o WHERE o.courier_id = u.id AND o.status IN ('assignee', 'recuperee', 'en_cours', 'reportee')) AS active
    FROM lv_users u WHERE u.role = 'coursier' AND u.status <> 'suspended' ORDER BY u.name`).all();
  const now = Date.now();
  res.json({
    now: S.now(),
    couriers: rows.map((u) => {
      const seen = u.last_seen ? new Date(String(u.last_seen).replace(' ', 'T') + 'Z').getTime() : 0;
      const ago = seen ? Math.round((now - seen) / 1000) : null;
      return {
        id: u.id, name: u.name, phone: u.phone, vehicle: u.vehicle, status: u.status, consent: Boolean(u.geo_consent),
        lat: u.last_lat == null ? null : Number(u.last_lat), lng: u.last_lng == null ? null : Number(u.last_lng), acc: u.last_acc,
        last_seen: u.last_seen || null, ago, online: ago != null && ago < 120, active: Number(u.active),
        // En course mais plus de position depuis plus de 3 min : l'agence est alertée.
        lost: Number(u.active) > 0 && (ago == null || ago >= 180),
      };
    }),
  });
}));

// --- Bilan de la période (par partenaire ou toute l'agence) ---
agency.get('/bilan', wrap(async (req, res) => {
  const pid = int(req.query.partner_id) || null;
  const p = pid ? await db.prepare("SELECT business_name, name, phone FROM lv_users WHERE id = ? AND role = 'partenaire'").get(pid) : null;
  if (pid && !p) return bad(res, 'Partenaire introuvable.', 404);
  const b = await buildBilan(bilanPeriod(req.query), pid);
  res.json({ ...b, partner: p ? { name: p.business_name || p.name, phone: p.phone } : null, shares: { fee_per_item: config.livreur.feePerItem, courier_per_item: config.livreur.courierPerItem, city_agency_pct: config.livreur.cityPricing.agency_pct, city_agency_min: config.livreur.cityPricing.agency_min } });
}));

// --- Collaborations avec les boutiques Karat (demande / acceptation) ---
agency.get('/collabs', wrap(async (req, res) => {
  const rows = await db.prepare(
    "SELECT c.*, p.business_name AS partner_name, p.phone AS partner_phone FROM lv_collabs c LEFT JOIN lv_users p ON p.id = c.partner_id " +
    "WHERE c.agency_id = ? ORDER BY CASE WHEN c.status = 'pending' THEN 0 ELSE 1 END, c.id DESC"
  ).all(req.lv.id);
  res.json({ collabs: rows });
}));

// Accepter une boutique Karat en la liant à un compte partenaire (existant ou
// créé ici) : ses commandes arrivent alors chez l'agence ET chez le partenaire.
// Rappelé sur une collaboration déjà acceptée, change simplement le compte lié.
agency.post('/collabs/:id/accept', wrap(async (req, res) => {
  const c = await db.prepare('SELECT * FROM lv_collabs WHERE id = ? AND agency_id = ?').get(int(req.params.id), req.lv.id);
  if (!c) return bad(res, 'Demande introuvable.', 404);
  const b = req.body || {};
  let partnerId = null;
  let created = null;
  // Acceptation directe (aucun compte choisi) ou création demandée : on relie le
  // compte partenaire qui a le même numéro, sinon on le crée.
  if (b.partner_id === 'new' || !b.partner_id) {
    const phone = normPhone(b.phone || c.phone);
    if (phone.length < 8) return bad(res, 'Numéro de téléphone invalide.');
    const ex = await db.prepare('SELECT id, role, status FROM lv_users WHERE phone = ?').get(phone);
    if (ex && ex.role !== 'partenaire') return bad(res, 'Ce numéro appartient déjà à un compte de l\'agence ou d\'un livreur.', 409);
    if (ex) {
      if (ex.status !== 'active') await db.prepare("UPDATE lv_users SET status = 'active' WHERE id = ?").run(ex.id);
      partnerId = ex.id;
    } else {
      // Compte sans mot de passe : seul le commerçant le choisit, depuis son
      // tableau de bord Karat (où il est déjà authentifié). L'agence ne le connaît pas.
      const shop = str(b.business_name, 120) || c.shop_name || 'Boutique';
      const r = await db.prepare(`INSERT INTO lv_users (role, name, phone, password_hash, status, business_name, activity, city, created_at)
        VALUES ('partenaire', ?, ?, '', 'active', ?, 'Boutique Karat', ?, ?)`)
        .run(shop, phone, shop, c.city || 'Nouakchott', S.now());
      partnerId = r.lastInsertRowid;
      created = { name: shop, phone };
    }
  } else {
    const p = await db.prepare("SELECT id, status FROM lv_users WHERE id = ? AND role = 'partenaire'").get(int(b.partner_id));
    if (!p) return bad(res, 'Choisissez le compte partenaire de cette boutique (ou créez-en un).');
    if (p.status !== 'active') await db.prepare("UPDATE lv_users SET status = 'active' WHERE id = ?").run(p.id);
    partnerId = p.id;
  }
  await db.prepare("UPDATE lv_collabs SET status = 'accepted', responded_at = ? WHERE id = ?").run(S.now(), c.id);
  await S.linkCollabPartner(c, partnerId);
  res.json({ ok: true, created });
}));

agency.post('/collabs/:id/reject', wrap(async (req, res) => {
  const c = await db.prepare('SELECT * FROM lv_collabs WHERE id = ? AND agency_id = ?').get(int(req.params.id), req.lv.id);
  if (!c) return bad(res, 'Demande introuvable.', 404);
  await db.prepare("UPDATE lv_collabs SET status = 'rejected', responded_at = ? WHERE id = ?").run(S.now(), c.id);
  res.json({ ok: true });
}));

router.use('/agency', agency);

// Erreurs « métier » (statut inconnu, etc.) renvoyées proprement.
// eslint-disable-next-line no-unused-vars
router.use((err, _req, res, next) => {
  if (err && err.status && err.status < 500) return res.status(err.status).json({ error: err.message });
  next(err);
});

module.exports = { router, HOME, LOGIN };
