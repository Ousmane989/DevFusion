'use strict';

// ------------------------------------------------------------------
// Traductions d'un produit (arabe, anglais), saisies par le commerçant.
// Le français reste dans les colonnes name / subtitle / description ;
// les autres langues sont stockées en JSON dans products.translations :
//   { "ar": { "name": "", "subtitle": "", "description": "" }, "en": { … } }
// Un champ vide = la page affiche le texte français.
// ------------------------------------------------------------------
const db = require('./db');

const LANGS = ['ar', 'en'];
const LIMITS = { name: 160, subtitle: 160, description: 5000 };

function cleanTranslations(input) {
  const out = {};
  for (const lang of LANGS) {
    const src = input && typeof input === 'object' ? input[lang] : null;
    if (!src || typeof src !== 'object') continue;
    const fields = {};
    for (const [key, max] of Object.entries(LIMITS)) {
      const text = typeof src[key] === 'string' ? src[key].trim().slice(0, max) : '';
      if (text) fields[key] = text;
    }
    if (Object.keys(fields).length) out[lang] = fields;
  }
  return out;
}

// Ajoute la colonne aux bases créées avant cette fonctionnalité (une seule fois).
let ready = null;
function ensureColumn() {
  if (!ready) {
    ready = (async () => {
      try { await db.prepare('SELECT translations FROM products LIMIT 1').get(); return; } catch (_) { /* absente */ }
      await db.exec("ALTER TABLE products ADD COLUMN translations TEXT NOT NULL DEFAULT ''");
    })().catch((e) => { ready = null; throw e; });
  }
  return ready;
}

// Enregistre les traductions. Renvoie false en cas d'échec, sans jamais
// empêcher l'enregistrement du produit lui-même.
async function saveTranslations(productId, input) {
  try {
    await ensureColumn();
    await db.prepare('UPDATE products SET translations = ? WHERE id = ?').run(JSON.stringify(cleanTranslations(input)), productId);
    return true;
  } catch (e) {
    console.error('Traductions produit :', e && e.message);
    return false;
  }
}

module.exports = { saveTranslations };
