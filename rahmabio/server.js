'use strict';

// Serveur classique (local, Render, Docker). Sur Netlify : netlify/functions/site.js.
const { config, validate } = require('./src/config');
const { errors, warnings } = validate();
warnings.forEach((w) => console.warn('  ⚠ ' + w));
if (errors.length) { errors.forEach((e) => console.error('  ✖ ' + e)); process.exit(1); }

const app = require('./src/app');
const store = require('./src/store');

store.init().then(() => {
  const server = app.listen(config.port, () => console.log(`  Rahmabio : http://localhost:${config.port}`));
  for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => server.close(() => process.exit(0)));
}).catch((e) => { console.error('Base de données inaccessible :', e.message); process.exit(1); });
