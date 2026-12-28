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

## Mettre le vrai logo

Le logo actuel est un **dessin provisoire**. Tout est dans `src/brand.js` : en-tête,
pied de page, icône du navigateur, animation d'ouverture et page de remerciement.

1. Remplacer les cinq tracés de feuilles, le point et leurs couleurs par ceux du
   fichier d'origine (SVG de préférence), sans rien modifier d'autre.
2. Si le nom est dessiné dans le logo, remplacer aussi le texte par son tracé.
3. Passer `PROVISIONAL` à `false`.

## À compléter

La page d'accueil de `/admin` liste ce qui manque : numéro WhatsApp, numéros de
paiement mobile, frais et délais de livraison, certification, vidéos TikTok, avis,
histoire, mentions légales. Tant qu'une information manque, le site affiche un
emplacement « à compléter ».

- **Produits** : les 8 fiches sont marquées « Exemple ». Les modifier ou les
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
