'use strict';
// Parcours complet sur une base neuve. SQLite en mémoire par défaut ;
// PostgreSQL si TEST_DATABASE_URL est défini (base vide dédiée aux tests).
process.env.NODE_ENV = 'test';
process.env.ADMIN_EMAIL = 'admin@test.local'; process.env.ADMIN_PASSWORD = 'motdepasse-test';
if (process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
else { delete process.env.DATABASE_URL; process.env.SQLITE_FILE = ':memory:'; }

const test = require('node:test');
const assert = require('node:assert');
const app = require('../src/app');
const db = require('../src/db');
let base; let server; let cookie = '';

const call = async (method, url, body, auth = true) => {
  const r = await fetch(base + url, { method, redirect: 'manual', headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(auth && cookie ? { cookie } : {}) }, body: body && JSON.stringify(body) });
  const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch (_) { /* html */ }
  return { status: r.status, text, json, headers: r.headers };
};
const A = '/api/admin';
const order = (x = {}) => ({ name: 'Aïcha', phone: '22334455', address: 'Tevragh Zeina', zone: 'nouakchott', payment: 'cod', items: [{ id: 1, qty: 2 }], ...x });
const stock = async (id) => (await db.get('SELECT stock FROM rb_products WHERE id = ?', id)).stock;
let zone;

test.before(async () => { server = app.listen(0); await new Promise((r) => server.once('listening', r)); base = `http://127.0.0.1:${server.address().port}`; await call('GET', '/'); zone = (await require('../src/store').getSettings()).zones[0].id; await require('../src/store').setSetting('sales_mode', 'site'); });
test.after(async () => { server.close(); server.closeAllConnections(); if (db.close) await db.close(); });

test('toutes les pages répondent dans les deux langues', async () => {
  for (const p of ['', '/boutique', '/boutique/visage', '/panier', '/commande', '/a-propos', '/contact', '/faq', '/livraison-retours', '/mentions-legales']) {
    for (const l of ['', '/ar']) {
      const r = await call('GET', (l + p) || '/'); assert.equal(r.status, 200, l + p);
      assert.match(r.text, l ? /<html[^>]*dir="rtl"/ : /<html[^>]*lang="fr"/); assert.doesNotMatch(r.text, /undefined|\[object/, l + p);
    }
  }
  assert.equal((await call('GET', '/nexiste-pas')).status, 404);
});

test('les textes des produits ne promettent rien de médical', () => {
  for (const p of [...require('../src/data/seed').PRODUCTS, ...require('../src/data/seed').RANGE]) assert.doesNotMatch(JSON.stringify(p), /guéri|garanti|maladie|eczéma|psoriasis|anti-?rides|efface|élimine/i, p.slug);
});

test('l’administration est fermée sans connexion', async () => {
  for (const [m, u] of [['GET', '/me'], ['GET', '/overview'], ['GET', '/orders'], ['GET', '/orders.csv'], ['PATCH', '/orders/1'], ['GET', '/products'], ['POST', '/products'], ['DELETE', '/products/1'], ['PATCH', '/products/1/stock'], ['PATCH', '/products/1'], ['POST', '/media'], ['GET', '/promos'], ['POST', '/promos'], ['POST', '/videos'], ['POST', '/reviews'], ['GET', '/messages'], ['GET', '/subscribers.csv'], ['GET', '/settings'], ['PUT', '/settings'], ['POST', '/password']]) {
    assert.equal((await call(m, A + u, m === 'GET' ? undefined : {}, false)).status, 401, `${m} ${u}`);
  }
  assert.equal((await call('POST', A + '/login', { email: 'admin@test.local', password: 'faux' })).status, 401);
  const r = await call('POST', A + '/login', { email: 'admin@test.local', password: 'motdepasse-test' }); assert.equal(r.status, 200);
  const c = r.headers.get('set-cookie'); assert.match(c, /HttpOnly/i); assert.match(c, /SameSite=Strict/i); cookie = c.split(';')[0];
  assert.equal((await call('GET', A + '/me')).status, 200);
});

test('modification rapide : seul le prix ou la mise en vente change', async () => {
  const row = () => db.get('SELECT * FROM rb_products WHERE id = 1'); const { updated_at: _u, ...old } = await row();
  assert.equal((await call('PATCH', A + '/products/1', { price: 777 })).status, 200);
  assert.equal((await call('PATCH', A + '/products/1', { active: false })).status, 200);
  const { updated_at: _v, ...cur } = await row(); assert.deepEqual(cur, { ...old, price: 777, active: 0 });
  assert.equal((await call('PATCH', A + '/products/1', { name_fr: 'x' })).status, 400);
  assert.equal((await call('PATCH', A + '/products/999999', { price: 1 })).status, 400);
  await call('PATCH', A + '/products/1', { price: old.price, active: true });
});

test('commande : prix du serveur, stock décompté, double envoi sans doublon', async () => {
  const before = await stock(1); const price = (await db.get('SELECT price FROM rb_products WHERE id = 1')).price;
  const body = order({ zone, key: 'cle-unique-1', items: [{ id: 1, qty: 2, price: 1 }], total: 1 });
  const both = await Promise.all([call('POST', '/api/orders', body), call('POST', '/api/orders', body), call('POST', '/api/orders', body)]);
  assert.deepEqual(both.map((r) => r.status), [201, 201, 201]); assert.equal(new Set(both.map((r) => r.json.ref)).size, 1);
  assert.equal(await stock(1), before - 2);
  const [o] = (await call('GET', A + '/orders')).json; assert.equal(o.subtotal, price * 2);
  await call('PATCH', `${A}/orders/${o.id}`, { status: 'annulee' }); assert.equal(await stock(1), before);
  await call('PATCH', `${A}/orders/${o.id}`, { status: 'annulee' }); assert.equal(await stock(1), before);
  await call('PATCH', `${A}/orders/${o.id}`, { status: 'confirmee', shipping: 150 }); assert.equal(await stock(1), before - 2);
  assert.equal((await call('GET', A + '/orders')).json[0].total, price * 2 + 150);
});

test('la dernière pièce n’est vendue qu’une fois', async () => {
  await call('PATCH', `${A}/products/2/stock`, { stock: 1 });
  const rs = await Promise.all([1, 2, 3].map(() => call('POST', '/api/orders', order({ zone, items: [{ id: 2, qty: 1 }] }))));
  assert.deepEqual(rs.map((r) => r.status).sort(), [201, 400, 400]); assert.equal(await stock(2), 0);
});

test('saisies refusées', async () => {
  for (const [x, f] of [[{ name: '' }, 'name'], [{ phone: '123' }, 'phone'], [{ zone: 'lune' }, 'zone'], [{ address: '' }, 'address'], [{ payment: 'or' }, 'payment'], [{ payment: 'mobile', provider: 'Autre' }, 'provider'], [{ items: [] }, 'cart'], [{ items: [{ id: 1, qty: -4 }] }, 'cart']]) {
    const r = await call('POST', '/api/orders', order({ zone, ...x })); assert.equal(r.status, 400, f); assert.equal(r.json.field, f);
  }
});

test('un produit sans prix est visible mais pas commandable', async () => {
  const p = await db.get("SELECT * FROM rb_products WHERE slug = 'chantilly-karite'");
  const r = await call('GET', '/produit/chantilly-karite'); assert.match(r.text, /Prix à confirmer/); assert.doesNotMatch(r.text, /"price":|data-add="\d+" data-qty/);
  assert.equal((await call('POST', '/api/orders', order({ zone, items: [{ id: p.id, qty: 1 }] }))).status, 400);
});

test('codes promo : remise, limite d’utilisation', async () => {
  assert.ok([200, 201].includes((await call('POST', A + '/promos', { code: 'douceur10', kind: 'percent', value: 10, max_uses: 1, active: true })).status));
  const q = (await call('POST', '/api/cart', { items: [{ id: 3, qty: 1 }], promo: 'DOUCEUR10' })).json; assert.equal(q.discount, Math.round(q.subtotal * 0.1));
  assert.equal((await call('POST', '/api/orders', order({ zone, items: [{ id: 3, qty: 1 }], promo: 'douceur10' }))).status, 201);
  assert.ok((await call('POST', '/api/cart', { items: [{ id: 3, qty: 1 }], promo: 'DOUCEUR10' })).json.promoError);
});

test('TikTok : seuls les liens TikTok passent', async () => {
  for (const url of ['https://evil.example/@a/video/123456', 'http://127.0.0.1/', 'https://tiktok.com.evil.example/@a/video/123456', 'javascript:alert(1)']) assert.equal((await call('POST', A + '/videos', { url })).status, 400, url);
  await call('POST', A + '/videos', { url: 'https://www.tiktok.com/@rahmabiocosmetique1/video/7301234567890123456?x=1', active: true, sort: 0 });
  assert.match((await call('GET', '/')).text, /7301234567890123456/);
});

test('un produit sans prix se modifie mais ne se commande pas', async () => {
  const p = (await call('GET', A + '/products')).json.find((y) => y.slug === 'chantilly-karite-200-ml');
  assert.equal((await call('PUT', A + `/products/${p.id}`, { ...p, price: '', stock: 5, name_fr: 'Chantilly karité, grand pot' })).status, 200);
  assert.match((await call('GET', '/produit/' + p.slug)).text, /grand pot/);
  assert.notEqual((await call('POST', '/api/orders', order({ zone, items: [{ id: p.id, qty: 1 }] }))).status, 201);
});

test('ventes par WhatsApp : tout se met au panier, rien ne se commande sur le site', async () => {
  assert.equal((await call('PUT', A + '/settings', { sales_mode: 'whatsapp' })).json.sales_mode, 'whatsapp');
  const p = (await call('GET', A + '/products')).json.find((y) => y.slug === 'lait-corps-nourrissant');
  const q = (await call('POST', '/api/cart', { items: [{ id: p.id, qty: 2 }] })).json;
  assert.equal(q.lines.length, 1); assert.equal(q.lines[0].price, 0); assert.deepEqual(q.missing, []);
  assert.equal((await call('POST', '/api/orders', order({ zone, items: [{ id: p.id, qty: 1 }] }))).status, 400);
  for (const l of ['', '/ar']) {
    const r = await call('GET', l + '/commande'); assert.equal(r.status, 302); assert.equal(r.headers.get('location'), l + '/panier');
    assert.match((await call('GET', `${l}/produit/${p.slug}`)).text, /wa\.me\/22231405124\?text=/);
    for (const u of ['/faq', '/livraison-retours', '/boutique', '/panier']) assert.equal((await call('GET', l + u)).status, 200);
  }
  assert.equal((await call('PUT', A + '/settings', { sales_mode: 'site' })).json.sales_mode, 'site');
});

test('le contenu saisi est échappé', async () => {
  const x = '<script>alert(1)</script>';
  await call('POST', A + '/reviews', { name: x, text_fr: x, active: true });
  const p = (await call('GET', A + '/products')).json.find((y) => y.id === 4);
  assert.equal((await call('PUT', A + '/products/4', { ...p, name_fr: x })).status, 200);
  for (const u of ['/', '/boutique', `/produit/${p.slug}`]) { const r = await call('GET', u); assert.equal(r.status, 200, u); assert.ok(!r.text.includes(x), u); }
});

test('changer le mot de passe ferme les autres sessions', async () => {
  const old = cookie; const r = await call('POST', A + '/password', { current: 'motdepasse-test', next: 'nouveau-mot-de-passe' }); assert.equal(r.status, 200);
  cookie = old; assert.equal((await call('GET', A + '/me')).status, 401);
});
