# VITA, site vitrine

Site statique, sans étape de build : publiez le dossier `vita/` tel quel (le dossier `outils/` n'est pas nécessaire en ligne).
Pour le voir en local : `python3 -m http.server 8000` dans ce dossier, puis http://localhost:8000.

## À compléter

Chaque texte manquant est entre crochets, entouré de pointillés sur la page et marqué
`<span class="a-completer">` dans `index.html`. Remplacez tout le `<span>` par le vrai texte.

| Élément | Où |
| --- | --- |
| Produits : nom, prix | `index.html`, `.produit` |
| Photos | écrasez `img/produit-1.webp` à `produit-5.webp` (1200 × 1500 px), puis corrigez les `alt` |
| WhatsApp | bouton de `#contact` : `href="https://wa.me/NUMERO"`, et numéro affiché dessous |
| Réseaux sociaux | pied de page : nom et `href` |
| Nom de domaine | commentaire « À COMPLÉTER » dans le `<head>` (canonical, `og:url`, `og:image`) |

Vérification : `grep -n "a-completer\|VOTRE-DOMAINE" index.html` ne doit plus rien renvoyer.

## Style

Trois couleurs (#262626, #C6C6C6, #FFFFFF), filets de 2 px, aucun angle arrondi, Archivo très gras et étroit.
Mouvement : l'intro du logo, puis les grands titres qui montent une fois. Rien d'autre.

## Le logo

`outils/logo-vita.jpg` est le fichier d'origine. `outils/tracer-logo.py` le vectorise et le découpe en parties
(`outils/logo.json`), puis `node outils/generer-arbre.mjs` réécrit les zones `<!-- gen:… -->` de `index.html`.

Bibliothèque : GSAP 3.15.0 (`js/vendor/`), pour l'intro seulement. Police : Archivo (licence OFL).
