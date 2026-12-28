'use strict';

// Point d'entrée Netlify : l'application Express, enveloppée par serverless-http.
process.env.NODE_ENV = process.env.NODE_ENV || 'production';

const serverless = require('serverless-http');
const { validate } = require('../../src/config');

const { errors } = validate();
// Pas de disque durable sur Netlify : les commandes doivent aller dans PostgreSQL.
if (!process.env.DATABASE_URL) errors.push('DATABASE_URL est obligatoire sur Netlify.');

if (errors.length) {
  errors.forEach((e) => console.error('Configuration :', e));
  exports.handler = async () => ({ statusCode: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }, body: 'Site en cours de configuration.' });
} else {
  exports.handler = serverless(require('../../src/app'), { binary: ['image/*', 'font/*', 'application/octet-stream'] });
}
