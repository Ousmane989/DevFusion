# VITA, site vitrine

Site statique, sans étape de build : publiez le dossier `vita/` tel quel.
Pour le voir en local : `python3 -m http.server 8000` dans ce dossier, puis http://localhost:8000.

## À compléter

Chaque texte manquant est entre crochets, entouré de pointillés sur la page et marqué
`<span class="a-completer">` dans `index.html`. Remplacez tout le `<span>` par le vrai texte.

| Élément | Où |
| --- | --- |
| Slogan | `index.html`, `.slogan` |
| Histoire (trois temps) | `index.html`, `.temps` ; on peut ajouter ou retirer des paragraphes |
| Produits : nom, prix | `index.html`, `.produit` ; on peut dupliquer un bloc |
| Photos | écrasez `img/produit-1.webp` à `produit-5.webp` (1200 × 1500 px), puis corrigez les `alt` |
| Valeurs et leur phrase | `index.html`, `.valeur` |
| WhatsApp | bouton de `#contact` : `href="https://wa.me/NUMERO"`, et numéro affiché dessous |
| Réseaux sociaux | pied de page : nom et `href` |
| Nom de domaine | commentaire « À COMPLÉTER » dans le `<head>` (canonical, `og:url`, `og:image`) |

Vérification : `grep -n "a-completer\|VOTRE-DOMAINE" index.html` ne doit plus rien renvoyer.

## Le logo

L'arbre est produit par `outils/generer-arbre.mjs` : tronc, cœur, branches maîtresses et racines y
sont des courbes modifiables. Après un réglage : `node outils/generer-arbre.mjs`. Le script réécrit
uniquement les zones `<!-- gen:… -->` de `index.html` et `img/feuille.svg`.
Les points du cœur sont repris dans `COEUR_D` (`js/main.js`) pour le menu et la section Contact.
`img/og.jpg` et les emplacements photo sont des images fixes, à refaire si le logo change.

## Bibliothèques (dans `js/vendor/`)

GSAP 3.15.0 et ScrollTrigger, Lenis 1.3.17. Police : Jost (licence OFL).
