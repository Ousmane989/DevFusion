'use strict';

// Point d'entrée Netlify : l'application Express, enveloppée par serverless-http.
process.env.NODE_ENV = process.env.NODE_ENV || 'production';

const serverless = require('serverless-http');

exports.handler = require('../../src/serverless')()
  ? serverless(require('../../src/app'), { binary: ['image/*', 'font/*', 'application/octet-stream'] })
  : async () => ({ statusCode: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }, body: 'Site en cours de configuration.' });
