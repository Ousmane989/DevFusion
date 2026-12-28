# Rahmabio

Boutique en ligne de cosmétiques bio, en français et en arabe (droite à gauche).
Projet autonome : Node 20+, Express, sans étape de compilation.

## Démarrer

```bash
cd rahmabio
npm install
npm run dev        # http://localhost:3100, administration sur /admin
npm test
```

Au premier démarrage en local, le compte administrateur et son mot de passe
s'affichent dans la console. En production, ils viennent de `ADMIN_EMAIL` et
`ADMIN_PASSWORD` (voir `.env.example`).

## Logo

Le logo officiel est vectorisé dans `src/brand.js` ; toutes les pages, les animations et
l'icône du navigateur l'utilisent. Avec le fichier d'origine (SVG, PDF ou AI), il suffit
d'y remplacer les tracés.

## À compléter

La page d'accueil de `/admin` liste ce qui manque : prix et stock, ingrédients, numéros de
paiement mobile, frais et délais de livraison, certification, vidéos TikTok, avis,
histoire, mentions légales. Tant qu'une information manque, le site affiche un
emplacement « à compléter ».

- **Gamme Rahmabio** : 5 produits réels, sans prix. Ils s'affichent avec « Prix à confirmer »
  et ne peuvent être commandés qu'une fois le prix et le stock saisis.
- **Exemples** : les 8 autres fiches sont marquées « Exemple ». Les modifier ou les
  supprimer dans `/admin`. Les exemples ne sont pas proposés aux moteurs de recherche.
- **Photos** : celles fournies sont des images de synthèse provisoires. Les photos de
  produits se remplacent dans `/admin` ; celles de l'accueil et des catégories dans
  `public/img` (mêmes noms, en 480 et 1000 pixels de large).

## Paiement mobile

Le client voit le numéro à créditer après sa commande, puis envoie la référence de
son paiement. La boutique la vérifie dans son application et passe la commande en
« Payée ». Il n'y a pas de liaison automatique avec Bankily, Masrvi ou Sedad.

## Mise en ligne

**Netlify** : importer le dépôt avec *Base directory* = `rahmabio`, puis définir
`DATABASE_URL` (PostgreSQL, obligatoire), `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`.

**Vercel** (essai) : importer le dépôt avec *Root Directory* = `rahmabio` et les mêmes
variables, plus `SITE_URL`. L'offre gratuite est réservée aux usages non commerciaux.

**Serveur classique** : `npm ci --omit=dev && npm start`, avec les mêmes variables.
Sans `DATABASE_URL`, les données vont dans `data/rahmabio.sqlite`, à placer sur un
disque durable.

## Organisation

| Dossier | Contenu |
| --- | --- |
| `src/views` | pages (gabarits HTML) |
| `src/i18n.js`, `src/data` | textes français et arabes, catégories, exemples |
| `src/store.js`, `src/db.js` | commandes, stock, promotions ; SQLite ou PostgreSQL |
| `src/routes` | pages, API publique, API d'administration |
| `public/js/anim.js` | animations GSAP et ScrollTrigger |
| `tools/copy-assets.js` | recopie polices et GSAP depuis `node_modules` |
