'use strict';

// ------------------------------------------------------------------
// Karat Logistique — schéma et données de référence.
// Tables préfixées « lv_ » (indépendantes des boutiques Karat). Le schéma est
// créé au premier appel, pour SQLite comme pour PostgreSQL. Les horodatages
// sont fournis par l'application (now()) pour rester identiques sur les deux
// moteurs.
// ------------------------------------------------------------------

const crypto = require('crypto');
const db = require('../db');
const { hashPassword } = require('../auth');
const { config } = require('../config');

const isPg = db._driver === 'postgres';
const ID = isPg ? 'SERIAL PRIMARY KEY' : 'INTEGER PRIMARY KEY AUTOINCREMENT';

function now() {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}
function today() {
  return now().slice(0, 10);
}

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS lv_users (
    id ${ID},
    role TEXT NOT NULL,
    name TEXT NOT NULL,
    phone TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL DEFAULT '',
    password_hash TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    business_name TEXT NOT NULL DEFAULT '',
    activity TEXT NOT NULL DEFAULT '',
    city TEXT NOT NULL DEFAULT 'Nouakchott',
    address TEXT NOT NULL DEFAULT '',
    vehicle TEXT NOT NULL DEFAULT '',
    payout_method TEXT NOT NULL DEFAULT '',
    payout_number TEXT NOT NULL DEFAULT '',
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS lv_zones (
    id ${ID},
    name TEXT NOT NULL,
    region TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'commune',
    price INTEGER NOT NULL DEFAULT 0,
    delay TEXT NOT NULL DEFAULT '',
    active INTEGER NOT NULL DEFAULT 1,
    sort INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS lv_stock (
    id ${ID},
    partner_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    sku TEXT NOT NULL DEFAULT '',
    qty INTEGER NOT NULL DEFAULT 0,
    location TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS lv_orders (
    id ${ID},
    code TEXT NOT NULL UNIQUE,
    source TEXT NOT NULL DEFAULT 'partenaire',
    partner_id INTEGER,
    service TEXT NOT NULL DEFAULT 'ecommerce',
    sender_name TEXT NOT NULL DEFAULT '',
    sender_phone TEXT NOT NULL DEFAULT '',
    pickup_address TEXT NOT NULL DEFAULT '',
    recipient_name TEXT NOT NULL,
    recipient_phone TEXT NOT NULL,
    address TEXT NOT NULL DEFAULT '',
    zone_id INTEGER,
    zone_name TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    stock_id INTEGER,
    stock_qty INTEGER NOT NULL DEFAULT 0,
    items_count INTEGER NOT NULL DEFAULT 1,
    cod_amount INTEGER NOT NULL DEFAULT 0,
    fee INTEGER NOT NULL DEFAULT 0,
    fee_payer TEXT NOT NULL DEFAULT 'destinataire',
    status TEXT NOT NULL DEFAULT 'nouvelle',
    courier_id INTEGER,
    scheduled_for TEXT NOT NULL DEFAULT '',
    received_by TEXT NOT NULL DEFAULT '',
    note TEXT NOT NULL DEFAULT '',
    attempts INTEGER NOT NULL DEFAULT 0,
    cash_remit_id INTEGER,
    payout_id INTEGER,
    stock_applied INTEGER NOT NULL DEFAULT 0,
    delivered_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_lv_orders_partner ON lv_orders(partner_id);
  CREATE INDEX IF NOT EXISTS idx_lv_orders_courier ON lv_orders(courier_id, status);
  CREATE INDEX IF NOT EXISTS idx_lv_orders_status ON lv_orders(status);
  CREATE TABLE IF NOT EXISTS lv_events (
    id ${ID},
    order_id INTEGER NOT NULL,
    status TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    actor TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_lv_events_order ON lv_events(order_id);
  CREATE TABLE IF NOT EXISTS lv_documents (
    id ${ID},
    user_id INTEGER NOT NULL,
    kind TEXT NOT NULL,
    mime TEXT NOT NULL DEFAULT 'image/jpeg',
    data TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_lv_documents_user ON lv_documents (user_id);
  CREATE TABLE IF NOT EXISTS lv_cash (
    id ${ID},
    courier_id INTEGER NOT NULL,
    amount INTEGER NOT NULL DEFAULT 0,
    orders_count INTEGER NOT NULL DEFAULT 0,
    received_by TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS lv_payouts (
    id ${ID},
    partner_id INTEGER NOT NULL,
    amount INTEGER NOT NULL DEFAULT 0,
    collected INTEGER NOT NULL DEFAULT 0,
    fees INTEGER NOT NULL DEFAULT 0,
    orders_count INTEGER NOT NULL DEFAULT 0,
    method TEXT NOT NULL DEFAULT '',
    reference TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS lv_messages (
    id ${ID},
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    subject TEXT NOT NULL DEFAULT '',
    message TEXT NOT NULL DEFAULT '',
    handled INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS lv_collabs (
    id ${ID},
    merchant_id INTEGER NOT NULL,
    agency_id INTEGER NOT NULL,
    shop_name TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    city TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL,
    responded_at TEXT NOT NULL DEFAULT ''
  );
  CREATE INDEX IF NOT EXISTS idx_lv_collabs_merchant ON lv_collabs(merchant_id);
  CREATE INDEX IF NOT EXISTS idx_lv_collabs_agency ON lv_collabs(agency_id, status);
  CREATE TABLE IF NOT EXISTS lv_visits (
    day TEXT NOT NULL,
    page TEXT NOT NULL DEFAULT '',
    source TEXT NOT NULL DEFAULT '',
    n INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS idx_lv_visits_day ON lv_visits(day, page, source);
`;

// Villes desservies et délais : public/livreur/defaults.json, fichier partagé
// avec la page d'accueil (qui s'en sert si l'API est injoignable). Les zones
// restent modifiables ensuite depuis l'espace agence.
const DEFAULTS = require('../../public/livreur/defaults.json');

const STATUSES = {
  nouvelle: 'Nouvelle',
  confirmee: 'Confirmée',
  assignee: 'Livreur assigné',
  recuperee: 'Colis récupéré',
  en_cours: 'En cours de livraison',
  livree: 'Livrée',
  echec: 'Échec de livraison',
  reportee: 'Reportée',
  annulee: 'Annulée',
  retournee: 'Retournée à l\'expéditeur',
};

let ready = null;

async function seed() {
  const z = await db.prepare('SELECT COUNT(*) AS n FROM lv_zones').get();
  if (!Number(z && z.n)) {
    let i = 0;
    for (const { name, region, kind, delay } of DEFAULTS.zones) {
      await db.prepare('INSERT INTO lv_zones (name, region, kind, delay, active, sort) VALUES (?, ?, ?, ?, 1, ?)')
        .run(name, region, kind, delay, i++);
    }
  }

  // Compte agence d'amorçage via l'environnement (LIVREUR_ADMIN_PHONE / _PASSWORD).
  const { adminPhone, adminPassword } = config.livreur;
  if (adminPhone && adminPassword) {
    const ex = await db.prepare('SELECT id FROM lv_users WHERE phone = ?').get(adminPhone);
    if (!ex) {
      await db.prepare('INSERT INTO lv_users (role, name, phone, password_hash, status, created_at) VALUES (?, ?, ?, ?, ?, ?)')
        .run('agence', 'Agence Karat Logistique', adminPhone, await hashPassword(adminPassword), 'active', now());
    }
  }

  // Comptes de démonstration — uniquement hors production.
  if (!config.isProd) {
    const demo = [
      ['agence', 'Agence (démo)', '22200000001', 'Karat Logistique'],
      ['partenaire', 'Boutique Démo', '22200000002', 'Boutique Démo'],
      ['coursier', 'Sidi (démo)', '22200000003', ''],
    ];
    for (const [role, name, phone, biz] of demo) {
      const ex = await db.prepare('SELECT id FROM lv_users WHERE phone = ?').get(phone);
      if (!ex) {
        await db.prepare('INSERT INTO lv_users (role, name, phone, password_hash, status, business_name, vehicle, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
          .run(role, name, phone, await hashPassword('demo1234'), 'active', biz, role === 'coursier' ? 'Moto' : '', now());
      }
    }
  }
}

function ensureReady() {
  if (!ready) {
    ready = (async () => {
      // On exécute chaque instruction séparément et on tolère les échecs de DDL
      // « redondant ». En production (Supabase), les tables appartiennent au rôle
      // propriétaire (karat_app) et le rôle applicatif ne peut pas relancer
      // CREATE INDEX / ALTER dessus (« must be owner of table … ») — or, en
      // Postgres, CREATE INDEX IF NOT EXISTS vérifie la propriété AVANT de voir
      // que l'index existe déjà. Les tables/index existent donc déjà : on ignore
      // l'échec et on continue. (Sur une base vierge, chaque instruction réussit.)
      const stmts = SCHEMA.split(';').map((s) => s.trim()).filter(Boolean);
      for (const stmt of stmts) {
        try { await db.exec(stmt); } catch (_) { /* déjà en place sous un autre rôle */ }
      }
      // Bases créées avant le tarif par produit : ajout de la colonne.
      try { await db.exec('ALTER TABLE lv_orders ADD COLUMN items_count INTEGER NOT NULL DEFAULT 1'); } catch (_) { /* déjà présente */ }
      // Liaison boutique Karat ↔ compte partenaire : les commandes de la boutique
      // arrivent à la fois chez l'agence et dans l'espace du partenaire lié.
      try { await db.exec('ALTER TABLE lv_collabs ADD COLUMN partner_id INTEGER'); } catch (_) { /* déjà présente */ }
      try { await db.exec('ALTER TABLE lv_orders ADD COLUMN merchant_id INTEGER'); } catch (_) { /* déjà présente */ }
      // Position des livreurs (partagée avec leur accord, suivie en temps réel par l'agence).
      for (const col of ['last_lat REAL', 'last_lng REAL', 'last_acc INTEGER', "last_seen TEXT NOT NULL DEFAULT ''", 'geo_consent INTEGER NOT NULL DEFAULT 0']) {
        try { await db.exec('ALTER TABLE lv_users ADD COLUMN ' + col); } catch (_) { /* déjà présente */ }
      }
      // Commandes des clients du site : compte client + course en ville (points GPS, distance).
      for (const col of ['client_id INTEGER', 'pickup_lat REAL', 'pickup_lng REAL', 'drop_lat REAL', 'drop_lng REAL', 'distance_km REAL']) {
        try { await db.exec('ALTER TABLE lv_orders ADD COLUMN ' + col); } catch (_) { /* déjà présente */ }
      }
      // Contrat du livreur accepté à l'inscription (version et date).
      for (const col of ["contract_version TEXT NOT NULL DEFAULT ''", "contract_accepted_at TEXT NOT NULL DEFAULT ''"]) {
        try { await db.exec('ALTER TABLE lv_users ADD COLUMN ' + col); } catch (_) { /* déjà présente */ }
      }
      // Prix unitaire des articles (valeur du stock dans le bilan).
      try { await db.exec('ALTER TABLE lv_stock ADD COLUMN price INTEGER NOT NULL DEFAULT 0'); } catch (_) { /* déjà présente */ }
      await seed();
    })().catch((e) => { ready = null; throw e; });
  }
  return ready;
}

// Code de suivi lisible : KL-XXXXXX (sans caractères ambigus).
function newTrackingCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 6; i++) s += alphabet[crypto.randomInt(0, alphabet.length)];
  return 'KL-' + s;
}

function findZone(zoneId) {
  return zoneId ? db.prepare('SELECT * FROM lv_zones WHERE id = ? AND active = 1').get(zoneId) : null;
}

// Tarif unique : un prix fixe par produit livré.
function deliveryFee(itemsCount) {
  return config.livreur.feePerItem * Math.max(1, itemsCount || 1);
}

// Course en ville : distance routière estimée (km) entre deux points GPS.
function cityDistanceKm(a, b) {
  const R = 6371; const rad = (x) => x * Math.PI / 180;
  const dLat = rad(b.lat - a.lat); const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)) * config.livreur.cityPricing.road_factor * 10) / 10;
}
// Prix d'une course en ville : base jusqu'à base_km, puis per_km par km (arrondi à 10 MRU).
function cityFee(km) {
  const p = config.livreur.cityPricing;
  const extra = Math.max(0, km - p.base_km);
  return Math.max(p.base, Math.round((p.base + extra * p.per_km) / 10) * 10);
}

// Montant que le livreur encaisse auprès du destinataire.
function collectedAmount(o) {
  return Number(o.cod_amount || 0) + (o.fee_payer === 'destinataire' ? Number(o.fee || 0) : 0);
}
// Part du livreur sur les frais d'une commande ; le reste revient à l'agence.
// - Course en ville (prix selon la distance) : l'agence prend 20 % du prix,
//   au moins 20 MRU (arrondi à 10 MRU) ; le livreur garde le reste (80 %).
// - Livraison au produit (boutiques, autres villes) : 100 MRU par produit sur
//   150 pour le livreur, 50 pour l'agence (au prorata si les frais sont ajustés).
function isCityCourse(o) { return o && o.distance_km != null && o.distance_km !== ''; }
function agencyCityCut(fee) {
  const p = config.livreur.cityPricing;
  const cut = Math.max(p.agency_min || 0, Math.round(fee * (p.agency_pct || 0) / 100 / 10) * 10);
  return Math.min(fee, cut);
}
function courierShare(o) {
  const fee = Number(o.fee || 0);
  if (isCityCourse(o)) return fee - agencyCityCut(fee);
  const per = config.livreur.feePerItem;
  return per ? Math.round(fee * config.livreur.courierPerItem / per) : 0;
}
// Argent que le livreur a en main pour une commande livrée : ce qu'il encaisse
// chez le destinataire, plus le prix de la course payé par le client au départ.
function cashHeld(o) {
  return collectedAmount(o) + (o.fee_payer === 'expediteur' ? Number(o.fee || 0) : 0);
}
// Le livreur garde son gain et remet le reste à l'agence.
function cashToRemit(o) {
  return cashHeld(o) - courierShare(o);
}
// Montant net reversé au partenaire pour une commande livrée.
function partnerNet(o) {
  return Number(o.cod_amount || 0) - (o.fee_payer === 'partenaire' ? Number(o.fee || 0) : 0);
}

async function addEvent(orderId, status, note, actor) {
  await db.prepare('INSERT INTO lv_events (order_id, status, note, actor, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(orderId, status, note || '', actor || '', now());
}

// ------------------------------------------------------------------
// Collaboration boutique Karat ↔ agence de livraison.
// Un commerçant Karat demande ; l'agence accepte ; ses commandes boutique
// sont alors transmises automatiquement à l'agence (temps réel).
// ------------------------------------------------------------------

// Agences actives disponibles (pour que le commerçant choisisse).
async function listActiveAgencies() {
  await ensureReady();
  return db.prepare("SELECT id, name, business_name, city, phone FROM lv_users WHERE role = 'agence' AND status = 'active' ORDER BY id").all();
}

// Collaboration ACCEPTÉE d'un commerçant (ou null).
async function acceptedCollabFor(merchantId) {
  if (!merchantId) return null;
  await ensureReady();
  return db.prepare("SELECT * FROM lv_collabs WHERE merchant_id = ? AND status = 'accepted' ORDER BY id DESC").get(merchantId);
}

// Toutes les collaborations d'un commerçant (pour afficher l'état côté boutique).
async function collabsForMerchant(merchantId) {
  await ensureReady();
  return db.prepare('SELECT * FROM lv_collabs WHERE merchant_id = ? ORDER BY id DESC').all(merchantId);
}

// Crée une commande de livraison à partir d'une commande boutique Karat.
// Non bloquant pour la boutique : l'appelant protège toujours par try/catch.
// La commande est rattachée au compte partenaire lié à la collaboration, pour
// apparaître aussi dans son espace.
async function createBoutiqueOrder({ merchant, order, collab }) {
  await ensureReady();
  const itemsCount = Math.min(999, Math.max(1, Math.round(Number(order.items_count) || 1)));
  const t = now();
  const o = {
    code: newTrackingCode(),
    source: 'boutique',
    partner_id: (collab && collab.partner_id) || null,
    merchant_id: merchant.id || null,
    service: 'ecommerce',
    sender_name: String(merchant.shop_name || 'Boutique').slice(0, 120),
    sender_phone: String(merchant.pickup_phone || merchant.phone || '').replace(/[^0-9]/g, ''),
    pickup_address: String(merchant.pickup_address || '').slice(0, 300),
    recipient_name: String(order.customer || '').slice(0, 120),
    recipient_phone: String(order.phone || '').replace(/[^0-9]/g, ''),
    address: String(order.address || order.city || '').slice(0, 300),
    zone_id: null,
    zone_name: String(order.city || '').slice(0, 120),
    description: String(order.description || '').slice(0, 500),
    stock_id: null,
    stock_qty: 0,
    items_count: itemsCount,
    cod_amount: Math.max(0, Math.round(Number(order.total) || 0)),
    fee: deliveryFee(itemsCount),
    fee_payer: 'destinataire',
    scheduled_for: '',
    received_by: '',
    note: 'Commande boutique Karat' + (order.ref ? ' · Réf ' + order.ref : ''),
  };
  const cols = Object.keys(o);
  const r = await db.prepare(`INSERT INTO lv_orders (${cols.join(', ')}, status, created_at, updated_at) VALUES (${cols.map(() => '?').join(', ')}, 'nouvelle', ?, ?)`)
    .run(...cols.map((k) => o[k]), t, t);
  await addEvent(r.lastInsertRowid, 'nouvelle', 'Commande reçue depuis la boutique Karat', o.sender_name);
  return r.lastInsertRowid;
}

// Rattache une collaboration à un compte partenaire et lui transfère les
// commandes boutique déjà reçues qui n'avaient pas encore de partenaire.
async function linkCollabPartner(collab, partnerId) {
  await ensureReady();
  await db.prepare('UPDATE lv_collabs SET partner_id = ? WHERE id = ?').run(partnerId, collab.id);
  await db.prepare("UPDATE lv_orders SET partner_id = ? WHERE partner_id IS NULL AND source = 'boutique' AND (merchant_id = ? OR (merchant_id IS NULL AND sender_name = ?))")
    .run(partnerId, collab.merchant_id, collab.shop_name || '');
}

module.exports = {
  db, now, today, ensureReady, newTrackingCode, findZone, deliveryFee, cityDistanceKm, cityFee, collectedAmount, partnerNet, courierShare, cashHeld, cashToRemit, addEvent,
  STATUSES, listActiveAgencies, acceptedCollabFor, collabsForMerchant, createBoutiqueOrder, linkCollabPartner,
};
