# VITA, site vitrine

Site statique, sans étape de build : publiez le dossier `vita/` tel quel.
Pour le voir en local : `python3 -m http.server 8000` dans ce dossier, puis http://localhost:8000.

## À compléter

Chaque texte manquant est entre crochets, entouré de pointillés sur la page et marqué
`<span class="a-completer">` dans `index.html`. Remplacez tout le `<span>` par le vrai texte.

| Élément | Où |
| --- | --- |
| Produits : prix (et noms à confirmer) | `index.html`, `.produit` ; on peut dupliquer un bloc |
| Photos | écrasez `img/produit-1.webp` à `produit-6.webp` (1200 × 1500 px), puis corrigez les `alt` |
| WhatsApp | bouton de `#contact` : `href="https://wa.me/NUMERO"`, et numéro affiché dessous |
| Réseaux sociaux | pied de page : nom et `href` |
| Nom de domaine | commentaire « À COMPLÉTER » dans le `<head>` (canonical, `og:url`, `og:image`) |

Vérification : `grep -n "a-completer\|VOTRE-DOMAINE" index.html` ne doit plus rien renvoyer.

## Les photos de la collection

Ce sont des **maquettes** : de vraies photos de vêtements vierges (licence Unsplash, usage commercial permis),
sur lesquelles le logo a été ajouté. Remplacez-les par les photos des vrais vêtements avant de vendre.

| Image | Photographe, page d'origine |
| --- | --- |
| produit-1 | Mediamodifier, https://unsplash.com/photos/bcRtywoae40 |
| produit-2 | Joshua Rawson-Harris, https://unsplash.com/photos/-4kwwL-iZ2Q |
| produit-3 | Mediamodifier, https://unsplash.com/photos/Cglj4LP4GTQ |
| produit-4 | Mediamodifier, https://unsplash.com/photos/DT7ercyDWjs |
| produit-5 | Ryan Hoffman, https://unsplash.com/photos/Cs4GVbMqKGY |
| produit-6 | Brando Makes Branding, https://unsplash.com/photos/AFCo5H6rFEE |

## Le logo

`outils/logo-vita.jpg` est le fichier d'origine. `outils/tracer-logo.py` le vectorise et le découpe en
tronc, souche, cœur, 98 rameaux et racines, 33 feuilles (`outils/logo.json`). Puis
`node outils/generer-arbre.mjs` réécrit les zones `<!-- gen:… -->` de `index.html` et `img/feuille.svg`.
Les lettres V, I, T, A sont relevées point par point dans ce second script. Le contour du cœur y figure
aussi ; il est repris dans `COEUR_D` (`js/main.js`) pour le menu et la section Contact.
`img/og.jpg` et les maquettes sont des images fixes, à refaire si le logo change.
Le dossier `outils/` n'est pas nécessaire en ligne.

## Bibliothèques (dans `js/vendor/`)

GSAP 3.15.0 et ScrollTrigger, Lenis 1.3.17. Police : Montserrat (licence OFL).
