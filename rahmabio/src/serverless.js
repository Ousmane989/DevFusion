'use strict';

// Vérification commune aux hébergements sans disque durable (Netlify, Vercel) :
// les commandes doivent y être enregistrées dans PostgreSQL.
const { validate } = require('./config');

module.exports = () => {
  const { errors } = validate();
  if (!process.env.DATABASE_URL) errors.push('DATABASE_URL est obligatoire sur cet hébergement.');
  errors.forEach((e) => console.error('Configuration :', e));
  return errors.length === 0;
};
