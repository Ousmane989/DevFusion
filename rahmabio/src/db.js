'use strict';

// ------------------------------------------------------------------
// Base de données : PostgreSQL si DATABASE_URL est défini, sinon SQLite.
// Même interface asynchrone pour les deux : get / all / run(sql, ...args)
// avec des marqueurs `?`, et tx(fn) pour une transaction.
// Tables préfixées « rb_ » : la base peut être partagée avec un autre site.
// ------------------------------------------------------------------
const path = require('path');
const fs = require('fs');

const usePg = !!process.env.DATABASE_URL;
let db;

if (usePg) {
  const postgres = require('postgres');
  const sql = postgres(process.env.DATABASE_URL, {
    ssl: process.env.PGSSL === 'off' ? false : 'require',
    prepare: false, // compatible avec les poolers « transaction »
    max: Number(process.env.PG_POOL_MAX || 3),
    idle_timeout: 20,
    connect_timeout: 15,
    onnotice: () => {},
  });
  const text = (q) => { let i = 0; return q.replace(/\?/g, () => '$' + (++i)); };
  const wrap = (c) => ({
    async get(q, ...a) { return (await c.unsafe(text(q), a))[0]; },
    async all(q, ...a) { return Array.from(await c.unsafe(text(q), a)); },
    async run(q, ...a) { return { changes: (await c.unsafe(text(q), a)).count }; },
  });
  db = { ...wrap(sql), exec: (q) => sql.unsafe(q), tx: (fn) => sql.begin((c) => fn(wrap(c))), driver: 'postgres', close: () => sql.end() };
} else {
  const Database = require('better-sqlite3');
  const file = process.env.SQLITE_FILE || path.join(__dirname, '..', 'data', 'rahmabio.sqlite');
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const s = new Database(file);
  s.pragma('journal_mode = WAL');
  const raw = {
    async get(q, ...a) { return s.prepare(q).get(...a); },
    async all(q, ...a) { return s.prepare(q).all(...a); },
    async run(q, ...a) { return { changes: s.prepare(q).run(...a).changes }; },
  };
  // SQLite n'a qu'une connexion : pendant une transaction, les autres requêtes
  // attendent, sinon elles s'exécuteraient à l'intérieur de celle-ci.
  let lock = null;
  const free = async () => { while (lock) await lock; };
  db = {
    async get(...a) { await free(); return raw.get(...a); },
    async all(...a) { await free(); return raw.all(...a); },
    async run(...a) { await free(); return raw.run(...a); },
    async exec(q) { await free(); s.exec(q); },
    async tx(fn) {
      await free();
      let release;
      lock = new Promise((r) => { release = r; });
      try {
        s.exec('BEGIN IMMEDIATE');
        const out = await fn(raw);
        s.exec('COMMIT');
        return out;
      } catch (e) {
        if (s.inTransaction) s.exec('ROLLBACK');
        throw e;
      } finally {
        lock = null;
        release();
      }
    },
    driver: 'sqlite',
    close: async () => s.close(),
  };
}

const ID = usePg ? 'SERIAL PRIMARY KEY' : 'INTEGER PRIMARY KEY AUTOINCREMENT';
const T = (n) => `${n} TEXT NOT NULL DEFAULT ''`;
const N = (n, d = 0) => `${n} INTEGER NOT NULL DEFAULT ${d}`;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS rb_products (
  id ${ID}, slug TEXT NOT NULL UNIQUE, category TEXT NOT NULL,
  ${['name_fr', 'name_ar', 'short_fr', 'short_ar', 'benefits_fr', 'benefits_ar', 'ingredients', 'usage_fr', 'usage_ar',
    'caution_fr', 'caution_ar', 'cert_fr', 'cert_ar', 'size', 'needs', 'tiktok_url'].map(T).join(', ')},
  images TEXT NOT NULL DEFAULT '[]',
  ${N('price')}, ${N('compare_price')}, ${N('stock')}, ${N('is_example')}, ${N('featured')}, ${N('active', 1)}, ${N('sort')},
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS rb_orders (
  id ${ID}, ref TEXT NOT NULL UNIQUE, token TEXT NOT NULL UNIQUE, client_key TEXT UNIQUE,
  ${['name', 'phone', 'zone', 'zone_label', 'address', 'note', 'promo_code', 'provider', 'payment_ref', 'admin_note'].map(T).join(', ')},
  items TEXT NOT NULL, ${N('subtotal')}, ${N('discount')}, shipping INTEGER, ${N('total')},
  payment TEXT NOT NULL, payment_status TEXT NOT NULL DEFAULT 'a_payer', status TEXT NOT NULL DEFAULT 'nouvelle',
  lang TEXT NOT NULL DEFAULT 'fr', created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS rb_promos (
  id ${ID}, code TEXT NOT NULL UNIQUE, kind TEXT NOT NULL, ${N('value')}, ${N('min_total')},
  ${T('starts_on')}, ${T('ends_on')}, ${N('max_uses')}, ${N('uses')}, ${N('active', 1)}, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS rb_videos (
  id ${ID}, ${T('url')}, ${T('video_id')}, ${T('title_fr')}, ${T('title_ar')}, ${N('sort')}, ${N('active', 1)}
);
CREATE TABLE IF NOT EXISTS rb_reviews (
  id ${ID}, ${T('name')}, ${T('city')}, ${T('text_fr')}, ${T('text_ar')}, ${N('rating', 5)}, ${N('active', 1)}, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS rb_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS rb_media (key TEXT PRIMARY KEY, mime TEXT NOT NULL, data TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS rb_subscribers (id ${ID}, email TEXT NOT NULL UNIQUE, ${T('lang')}, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS rb_messages (id ${ID}, ${T('name')}, ${T('contact')}, ${T('body')}, ${N('is_read')}, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS rb_admins (id ${ID}, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, ${N('token_version')}, created_at TEXT NOT NULL);
`;

db.now = () => new Date().toISOString().slice(0, 19).replace('T', ' ');
db.SCHEMA = SCHEMA;
module.exports = db;
