'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { T, money } = require('../src/i18n');
const { CATEGORIES, NEEDS } = require('../src/data/categories');
const { PRODUCTS } = require('../src/data/seed');

test('chaque texte existe en français et en arabe, avec les mêmes variables', () => {
  for (const [k, v] of Object.entries(T)) {
    assert.equal(v.length, 2, k); assert.ok(v[0] && v[1], k);
    const vars = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
    assert.equal(vars(v[0]), vars(v[1]), k);
  }
});
test('catégories, besoins et produits d’exemple sont complets', () => {
  assert.equal(CATEGORIES.length, 6); assert.equal(PRODUCTS.length, 8);
  for (const x of [...CATEGORIES, ...NEEDS]) assert.match(x.ar, /[\u0600-\u06ff]/);
  for (const p of PRODUCTS) { assert.equal(p.is_example, 1); assert.match(p.name_ar, /[\u0600-\u06ff]/); assert.match(p.cert_fr, /compléter/i); }
});
test('montants', () => {
  assert.equal(money('fr', 1290), '1\u00a0290\u00a0MRU');
  assert.match(money('ar', 1290), /^\u2066.*\u2069$/);
});
