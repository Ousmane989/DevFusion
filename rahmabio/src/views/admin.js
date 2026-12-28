'use strict';

const { logo } = require('../brand');
const { asset } = require('./ui');

exports.shell = () => `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><title>Administration · Rahmabio</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="${asset('/css/admin.css')}"><script defer src="${asset('/js/admin.js')}"></script></head>
<body><template id="logo">${logo()}</template><div id="app"></div><div class="toast" role="status" aria-live="polite"></div><noscript>JavaScript est nécessaire pour l’administration.</noscript></body></html>`;
