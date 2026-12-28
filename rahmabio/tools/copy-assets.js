'use strict';

// Copie dans public/ les polices et GSAP installés par npm (hébergés sur le
// site : rien n'est chargé depuis un serveur tiers). À relancer après une mise à jour.
const fs = require('fs');
const path = require('path');
const nm = path.join(__dirname, '..', 'node_modules');
const pub = path.join(__dirname, '..', 'public');
const files = {
  '@fontsource/cormorant-garamond/files/cormorant-garamond-latin-500-normal.woff2': 'fonts/cormorant-500.woff2',
  '@fontsource/cormorant-garamond/files/cormorant-garamond-latin-600-normal.woff2': 'fonts/cormorant-600.woff2',
  '@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2': 'fonts/figtree.woff2',
  '@fontsource-variable/figtree/files/figtree-latin-ext-wght-normal.woff2': 'fonts/figtree-ext.woff2',
  '@fontsource-variable/markazi-text/files/markazi-text-arabic-wght-normal.woff2': 'fonts/markazi-arabic.woff2',
  '@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-400-normal.woff2': 'fonts/plex-arabic-400.woff2',
  '@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-600-normal.woff2': 'fonts/plex-arabic-600.woff2',
  'gsap/dist/gsap.min.js': 'vendor/gsap.min.js',
  'gsap/dist/ScrollTrigger.min.js': 'vendor/ScrollTrigger.min.js',
};
for (const [from, to] of Object.entries(files)) {
  fs.mkdirSync(path.dirname(path.join(pub, to)), { recursive: true });
  fs.copyFileSync(path.join(nm, from), path.join(pub, to));
}
console.log(`${Object.keys(files).length} fichiers copiés.`);
