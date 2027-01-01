# VITA, boutique

Site statique : publiez le dossier `vita/` tel quel (le dossier `outils/` n'est pas nécessaire en ligne).
Pour le voir en local : `python3 -m http.server 8000` dans ce dossier, puis http://localhost:8000.

## Pages

Accueil, boutique (toutes les pièces), une page par collection (T-shirts, Sweats, Accessoires),
une page Photos (toutes les images), une fiche par pièce avec photos en plein écran.
Le panier est gardé dans le navigateur du client. La commande part sur WhatsApp, déjà rédigée. Rien n'est payé en ligne.

## Changer un prix, une taille, une pièce

Tout est dans `outils/produits.json`. Modifiez, puis lancez `node outils/generer-site.mjs` : toutes les pages sont
réécrites (ne modifiez donc pas les `.html` à la main).

- `prix` : un nombre, par exemple `500`. Tant qu'il vaut `null`, la page affiche `[Prix]`. La monnaie est `devise`.
- `tailles` : liste vide = taille unique. Passez `tailles_a_confirmer` à `false` une fois les tailles validées.
- `photos` : une description par photo. Fichiers `img/<id>-1.webp`, `-2`, `-3` (1800 × 2250 px), plus une copie
  `-s.webp` (900 × 1125 px) de chacune. Il en faut au moins deux par pièce.
- Nouvelle pièce : ajoutez un bloc avec un `id` nouveau et ses photos.

## Encore à compléter (texte entre crochets, pointillés sur la page)

Prix, tailles, matière et coupe, livraison, réseaux sociaux, nom de domaine. Les textes communs sont dans
`outils/generer-site.mjs` et `outils/accueil.html`. Vérification : `grep -l "a-completer\|VOTRE-DOMAINE" *.html`.

## Animations

- Accueil (`js/main.js`) : l'arbre pousse des racines à la cime (2 s, bouton « Passer »), puis des rafales traversent
  le feuillage et détachent des feuilles. Racines dessinées au défilement, galerie horizontale où les pièces se
  balancent, branches des valeurs, bandeau, feuilles qui forment le cœur du contact.
- Toutes les pages (`js/commun.js`) : menu qui s'ouvre en cœur, photos qui s'ouvrent comme une feuille, photo plein
  écran, feuille qui s'envole vers le panier, photo touchée qui grandit jusqu'à sa fiche (View Transitions).
- Tout est coupé si l'appareil demande moins d'animations.

Bibliothèques : GSAP 3.15.0, ScrollTrigger et Lenis (accueil). Police : Montserrat (licence OFL).

## L'accueil

Son texte est dans `outils/accueil.html` ; relancez ensuite `node outils/generer-site.mjs`. Les tracés de l'arbre et des
racines y sont écrits par `node outils/generer-arbre.mjs`, utile seulement si le logo change.

## Le logo

`outils/logo-vita.jpg` est le fichier d'origine, vectorisé par `outils/tracer-logo.py` dans `outils/logo.json`.

## Les photos

Ce sont des **maquettes** : de vraies photos de vêtements vierges (licence Unsplash, usage commercial permis),
sur lesquelles le logo a été ajouté. Remplacez-les par les photos des vrais vêtements avant de vendre.

| Images | Photographe, page d'origine |
| --- | --- |
| t-shirt-blanc-1, -2, -3 | Mediamodifier, https://unsplash.com/photos/bcRtywoae40, /0UBg7jhsSxs, /PGWXzt21X64 |
| t-shirt-noir-1, -3 | Luis Quintero, https://unsplash.com/photos/3qqiMT2LdR8 |
| t-shirt-noir-2, manches-longues-noir | Ryan Hoffman, https://unsplash.com/photos/Cs4GVbMqKGY |
| sweat-noir | Joshua Rawson-Harris, https://unsplash.com/photos/-4kwwL-iZ2Q |
| sweat-blanc-1 | Kelli McClintock, https://unsplash.com/photos/sIxousexlrc |
| sweat-blanc-2 | Mediamodifier, https://unsplash.com/photos/7cERndkOyDw |
| hoodie-blanc-1, -3 | Mediamodifier, https://unsplash.com/photos/Cglj4LP4GTQ |
| hoodie-blanc-2 | shohan hridoy, https://unsplash.com/photos/NezSr__TVFQ |
| casquette-blanche-1, -2 | Mediamodifier, https://unsplash.com/photos/DT7ercyDWjs, /ogmenj2NGho |
| tote-bag-blanc-1, -3 | Brando Makes Branding, https://unsplash.com/photos/AFCo5H6rFEE |
| tote-bag-blanc-2 | Mediamodifier, https://unsplash.com/photos/pIWp-tFT0zA |
