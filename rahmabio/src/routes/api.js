'use strict';

const express = require('express');
const rateLimit = require('express-rate-limit');
const store = require('../store');
const db = require('../db');
const { t } = require('../i18n');

const router = express.Router();
router.use(express.json({ limit: '50kb' }));
router.use((req, _res, next) => { req.lang = req.body && req.body.lang === 'ar' ? 'ar' : 'fr'; next(); });
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);
const limit = (max, minutes) => rateLimit({
  windowMs: minutes * 60000, limit: max, standardHeaders: true, legacyHeaders: false,
  handler: (req, res) => res.status(429).json({ error: t(req.lang || 'fr', 'e_many') }),
});

// Panier : prix, stock, remise et livraison recalculés par le serveur.
router.post('/cart', limit(300, 5), wrap(async (req, res) => {
  const q = await store.quote({ items: req.body.items, promo: req.body.promo, zone: req.body.zone, lang: req.lang });
  res.json({ lines: q.lines, missing: q.missing, subtotal: q.subtotal, discount: q.discount, shipping: q.shipping, total: q.total, promo: q.promo, promoError: q.promoError });
}));

router.post('/orders', limit(20, 60), wrap(async (req, res) => res.status(201).json(await store.createOrder(req.body, req.lang))));

// Le client transmet la référence de son paiement mobile ; la boutique la vérifie.
router.post('/payref', limit(20, 60), wrap(async (req, res) => {
  const ref = store.str(req.body.reference, 80);
  if (ref.length < 3) throw new store.UserError(t(req.lang, 'e_ref'));
  const r = await db.run("UPDATE rb_orders SET payment_ref = ?, payment_status = 'a_verifier' WHERE token = ? AND payment = 'mobile' AND payment_status IN ('a_payer', 'a_verifier')", ref, store.str(req.body.token, 60));
  if (!r.changes) throw new store.UserError(t(req.lang, 'e_generic'));
  res.json({ ok: true });
}));

router.post('/newsletter', limit(10, 60), wrap(async (req, res) => {
  const email = store.str(req.body.email, 200).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new store.UserError(t(req.lang, 'e_email'));
  await db.run('INSERT INTO rb_subscribers (email, lang, created_at) VALUES (?, ?, ?) ON CONFLICT (email) DO NOTHING', email, req.lang, db.now());
  res.json({ ok: true });
}));

router.post('/contact', limit(10, 60), wrap(async (req, res) => {
  const name = store.str(req.body.name, 100); const contact = store.str(req.body.contact, 200); const body = store.str(req.body.body, 3000);
  if (contact.length < 5 || body.length < 2) throw new store.UserError(t(req.lang, 'e_message'));
  await store.insert('rb_messages', { name, contact, body, created_at: db.now() });
  res.json({ ok: true });
}));

router.use((_req, res) => res.status(404).json({ error: 'Adresse inconnue.' }));
module.exports = router;
