# Instructions agents — Mercenaires

Lire ensuite `docs/TEAM.md` : rôles, zones, chantiers en cours et circuit de travail de l'équipe.

## Source de vérité

Git est la source de vérité du game design. **Ne pas utiliser Notion.**

Avant toute modification de logique métier :
1. lire `docs/design/README.md` puis le document de domaine concerné ;
2. lire les tables correspondantes dans `data/reference/` ;
3. consulter `docs/design/formulas/` pour les formules détaillées ;
4. consulter `archive/notion-export/` uniquement pour lever une ambiguïté historique.

## Priorités

1. Ne pas inventer de règle manquante.
2. Préserver les formules et valeurs validées.
3. Marquer explicitement tout élément provisoire ou à définir.
4. Garder logique métier, données et interface séparées.
5. Préférer des changements petits, testables et lisibles.
6. La qualité visuelle avant le poids des fichiers (Idan, 2026-11-14 : « l'idée c'est de faire un jeu Unreal, pas de
   gagner sur Google Speed ») : images en haute définition, compression légère ; le prototype web prépare le jeu Unreal.

## Architecture cible

- `docs/design/` : règles humaines canoniques.
- `data/reference/` : référentiels structurés canoniques.
- `game-core/` : génération, RNG, réputation, progression, combat abstrait.
- `prototype-web/` : prototype UI et Design Lab.
- `archive/notion-export/` : archive figée, jamais source active.
- `unreal/` : futur projet Unreal.

## Règles de contribution

- Une formule modifiée doit mettre à jour la documentation et les données concernées.
- Une valeur de table utilisée par le code doit provenir de `data/reference/` ou d'une donnée dérivée documentée.
- Le HTML/CSS ne doit pas contenir de règle de gameplay.
- Interface joueur (Idan, 2026-10-30) : jamais de tier (T1, T2…) ; un objet s'affiche sous son nom public (`item-titles.json`) et son cadre de couleur dit le nom de son tier. Peu de texte : ce qui est évident ne s'écrit pas.
- Interface joueur (Idan, 2026-11-15, choix global pour tout le jeu) : jamais de défilement ni de barre de défilement. Une liste se lit par pages de contenus entiers (jamais de portrait ni de carte coupés), tournées par des flèches de clic et par la molette (un cran, une page) ; quand tout doit rester visible (l'escouade choisie, par exemple), les éléments rétrécissent pour tenir plutôt que de passer en pages. « Le défilement ne fait pas très jeux. » Exception (Idan, 2026-11-25 : « on a une scrollbar pour parchemin qu'on peut
  réutiliser… il faut que t'y penses quand on fait un autre écran et qu'on en a besoin ») : quand un parchemin doit
  défiler, comme la conversation de la boîte de dialogue, on reprend la barre de défilement du parchemin (charte,
  composants réutilisables ; `scripts/build-parchment-scrollbar.py`).
- Interface joueur (Idan, 2026-12-26 : « si on attend des images ou des pictos, on met un placeholder. Toujours. Ça
  nous rappelle qu'on doit le faire ») : une image ou un picto attendu a toujours sa case d'attente, hachurée
  (`imageWaiting()` dans `prototype-web/camp-buildings-ui.js`, `.image-attente` dans `styles.css`), jamais une case
  vide.
- Design et interface (Idan, 2026-11-15 : « quand on code ou on design, tu aies le réflexe d'aller regarder et proposer des
  choses sur les bibliothèques CC BY 3.0 ! … il faut que tu passes du temps à chercher ») : avant de dessiner ou de coder
  un picto, un ornement, une icône ou un élément d'interface, chercher d'abord dans les bibliothèques libres —
  game-icons.net (4 133 icônes de jeu monochromes, CC BY 3.0, via l'API Iconify `api.iconify.design`, préfixe
  `game-icons`), puis les autres collections libres d'Iconify (MIT, Apache, CC BY) — et proposer des candidats à Idan.
  Une icône retenue garde son auteur et sa licence (crédits à afficher dans le jeu). Budget : 0 €, pas de kit payant.
- Charte graphique (Idan, 2026-11-15 : « tu regardes avant de coder la moindre interface ») : avant de dessiner ou de
  coder un écran, lire `charte/README.md` et partir de ses jetons (`charte/tokens.json` : palette, polices, styles de
  texte, ombres, 3 tons par culture), de ses composants (bouton, parchemin, filets, fiche au survol) et de ses images
  (`charte/assets.json`). Ce qui manque se propose à Idan (après la recherche dans les bibliothèques libres) avant d'être
  inventé. La page Design System d'Idan (adresse dans `charte/publication.json`) montre la même charte. Après un
  changement d'une valeur que la charte recopie : `node scripts/build-charte.js`, puis republier la page.
- Pas de doublon (Idan, 2026-12-27 : « quand tu codes un bout de truc, on vérifie si ça existe deja ? que ce soit en
  CSS ou en fonction ? ») : avant d'écrire une fonction, une règle CSS ou un texte, chercher ce qui existe et le
  réutiliser (`node scripts/doublons.js --fichier <fichier touché>`). La CI refuse un nouveau doublon
  (`tests/doublons.test.js` : fonction globale déclarée deux fois, code ou règle CSS recopiés, texte en dur recopié ou
  déjà dans `data/reference/`). Un doublon voulu s'accepte avec `node scripts/doublons.js --maj`, en le disant à Idan.
- Éviter les dépendances externes inutiles.
- Ne jamais réimporter automatiquement Notion par-dessus Git.
