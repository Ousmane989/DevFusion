'use strict';

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const crypto = require('crypto');

const env = process.env.NODE_ENV || 'development';
const isProd = env === 'production';

const config = {
  env,
  isProd,
  port: Number(process.env.PORT || 3100),
  // Adresse publique du site (liens canoniques, sitemap, partages). Netlify et
  // Render la fournissent automatiquement ; sinon on la déduit de la requête.
  siteUrl: (process.env.SITE_URL || process.env.URL || process.env.RENDER_EXTERNAL_URL || '').replace(/\/+$/, ''),
  // Hors production, un secret aléatoire suffit (les sessions tombent au redémarrage).
  jwtSecret: process.env.JWT_SECRET || (isProd ? '' : crypto.randomBytes(32).toString('hex')),
  adminEmail: (process.env.ADMIN_EMAIL || '').trim().toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD || '',
  trustProxy: process.env.TRUST_PROXY !== undefined && process.env.TRUST_PROXY !== '' ? Number(process.env.TRUST_PROXY) : (isProd ? 1 : 0),
};

function validate() {
  const errors = [];
  const warnings = [];
  if (isProd && config.jwtSecret.length < 32) errors.push('JWT_SECRET doit contenir au moins 32 caractères.');
  if (isProd && !process.env.DATABASE_URL) warnings.push('DATABASE_URL absent : données dans le fichier SQLite local (à placer sur un disque persistant).');
  if (config.adminPassword && config.adminPassword.length < 10) errors.push('ADMIN_PASSWORD doit contenir au moins 10 caractères.');
  return { errors, warnings };
}

module.exports = { config, validate };
