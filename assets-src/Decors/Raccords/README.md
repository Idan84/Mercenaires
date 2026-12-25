# Blood & Wages · Raccords de terrain V1

Depuis ce dossier, lancer node build.cjs avec sharp installé et les six PNG de #1054 dans ../Sols. Ouvrir ensuite Plateau.html hors ligne, choisir une texture et cliquer sur une case. La grille et la perspective se désactivent indépendamment. Les images WebP sont intégrées dans le HTML.

## Pour JC

Les six PNG de ../Sols viennent de la PR #1054. Les quatre bandes de Matieres complètent ces textures.

Le prototype raccords.js expose terrain(grille, pixelsParCase, images). La grille est une matrice de lignes de même longueur, numéros de 0 à 5 dans l’ordre herbe, marais, éboulis, eau, plancher, gouffre. Les dix images RGBA suivent l'ordre de fichiers. Le résultat RGBA couvre la carte à plat avant projection. La démo autonome utilise 96 px par case. Pour la reconstruire avec Node et sharp installés, exécuter node build.cjs dans ce dossier.

Les découpes irrégulières suivent les coordonnées globales. La matière de bord dépend du voisin le plus proche parmi les huit directions. Pour trois terrains au même coin, deux sont mélangés par pixel. Les poutres suivent les bords rectilignes du bois. La paroi du gouffre se calcule le long des diagonales de la vue à 19°, du fond vers l'avant, avant la projection. Une rotation de caméra nécessiterait de modifier ce parcours. Les bords de carte n'ajoutent pas de sol extérieur.

Préparer le sol une seule fois à la génération de la carte, le mettre en cache, puis poser grille, surbrillances, décors et pions normalement. Ne pas recalculer à chaque image ni à chaque déplacement. Les limites de cases des règles restent inchangées. Sur grande carte, prévoir un calcul hors du fil principal et une résolution bornée. Éviter un double fondu avec le rendu existant.

À valider en jeu : jonctions triples, gouffres étroits, zoom élevé et grande carte. La jonction eau–gouffre utilise une paroi sombre sans cascade. Les six sols de base restent en 1024 px.
