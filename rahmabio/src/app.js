'use strict';

const path = require('path');
const express = require('express');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const { config } = require('./config');
const store = require('./store');
const { EARLY_HASH } = require('./views/layout');
const { favicon } = require('./brand');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', config.trustProxy);
app.use(compression());

app.use((_req, res, next) => {
  res.setHeader('Content-Security-Policy', [
    "default-src 'self'", `script-src 'self' ${EARLY_HASH}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:",
    'frame-src https://www.tiktok.com', "connect-src 'self'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'", "object-src 'none'",
  ].join('; '));
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (config.isProd) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
  next();
});

const FAVICON = favicon();
app.get('/favicon.svg', (_req, res) => res.type('image/svg+xml').set('Cache-Control', 'public, max-age=86400').send(FAVICON));
app.use(express.static(path.join(__dirname, '..', 'public'), {
  index: false,
  setHeaders(res, file) {
    // css/js portent une empreinte (?v=) ; polices et bibliothèques ne changent pas de contenu.
    const long = /[\\/](css|js|fonts|vendor)[\\/]/.test(file);
    res.setHeader('Cache-Control', config.isProd ? (long ? 'public, max-age=31536000, immutable' : 'public, max-age=604800') : 'no-cache');
  },
}));

app.get('/healthz', (_req, res) => res.json({ ok: true }));
app.use((_req, _res, next) => { store.init().then(() => next(), next); });
app.use(cookieParser());

app.use('/api/admin', require('./routes/admin'));
app.use('/api', require('./routes/api'));
app.use(require('./routes/pages'));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  const status = err.status || err.statusCode || 500;
  if (status >= 500) console.error('Erreur :', err);
  if (res.headersSent) return;
  const message = err instanceof store.UserError ? err.message : (status === 413 ? 'Fichier trop lourd.' : 'Une erreur est survenue. Réessayez dans un instant.');
  if (req.originalUrl.startsWith('/api')) res.status(status).json({ error: message, field: err.field });
  else res.status(status).type('html').send(`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Rahmabio</title><body style="font:18px/1.6 system-ui;background:#FAFAFA;color:#24452F;padding:15vh 8vw"><p>${message}</p><p><a href="/" style="color:inherit">Rahmabio</a></p>`);
});

module.exports = app;
