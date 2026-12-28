'use strict';

// Point d'entrée Vercel (voir vercel.json).
process.env.NODE_ENV = process.env.NODE_ENV || 'production';
module.exports = require('../src/serverless')()
  ? require('../src/app')
  : (_req, res) => { res.statusCode = 503; res.setHeader('Content-Type', 'text/plain; charset=utf-8'); res.end('Site en cours de configuration.'); };
