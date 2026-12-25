# Socle double V2 · vue ISO

Idan a validé cette composition pour les mercenaires montés sur deux cases. Six PNG transparents de 1320 × 660 px couvrent les quatre orientations et les trois métaux. Ils contiennent la plaque seule, déjà projetée à 19°. Les pions, leurs portraits, les jauges et les ombres restent des calques dynamiques.

## Sélection et placement pour JC

- Dans prototype-web/mission.js, vérifier le lien actif avec la monture vivante sur le plateau. Lire les deux cases adjacentes de missionFootprint du couple long. La tête est en (q, r) du cavalier, la croupe est l’autre case. Ne pas déduire le sens du camp. À pied, après séparation ou sur une autre taille, garder le rendu approprié sans cette plaque.
- Projeter les centres au sol avant le décalage habituel des pions. T désigne la tête, C la croupe et M leur milieu. Les coordonnées écran augmentent vers la droite et vers le bas. L est la largeur projetée d'une case au zoom courant. Poser s = L / 292.
- Si (C.x − T.x) × (C.y − T.y) est positif, choisir **descendant** (croupe en haut à gauche ou en bas à droite). Sinon choisir **montant**. Utiliser socle-{sens}-{métal}.png, avec bronze, argent ou or selon la réputation du cavalier. Les trois pièces partagent le métal. Ne pas appliquer de miroir ou une seconde palette.
- Dans scripts/build-pions.js, prévoir la conversion WebP en gardant les marges. La taille cible à l’écran est indépendante de la résolution de conversion.

| Calque | Point de pose à l’écran | Dimensions affichées |
| --- | --- | --- |
| Plaque | coin haut gauche en M + (−220, −94) × s | (440, 220) × s |
| Monture | milieu du pied en T + (0, 21) × s | largeur 161 × s |
| Cavalier | milieu du pied en C + (0, 21) × s | largeur 202 × s |

Le milieu M correspond au pixel (660, 282) du master. Pour les deux pions V2 de 1040 × 1760, aligner (520, 1758) sur le point de pose et conserver le ratio. Ces décalages remplacent ceux du pion à pied. Utiliser le cadre simple pour la monture, l’ornement de réputation pour le cavalier. Garder les portraits 9:16 face caméra.

## Ordre et interactions

1. Poser une ombre sous la plaque puis la plaque. Dessiner ensuite les deux pions par profondeur croissante, en tenant compte des voisins. Le pion sur la case la plus basse passe devant.
2. Conserver les PV et les états de chacun. La maquette place chaque jauge au centre de la fente (520, 1706), taille 573 × 68 dans le repère du pion. Vert pour le cavalier et ambre pour la monture dans la maquette. Les niveaux de PV restent dynamiques.
3. Ne pas intercepter les événements. Les deux cases sélectionnent le couple, la cible des coups suit les règles du doc 04. Les coordonnées du cavalier dans le moteur restent inchangées.

## Recette à faire en jeu

Tester les deux diagonales dans les deux sens et les trois métaux, puis un virage, un voisin devant, un survol de chaque case, les PV indépendants, une descente, une remontée et les deux cas de KO. Vérifier la disparition du socle et l’absence de doublon après séparation. Les montures sur une seule case et les grandes créatures ne font pas partie de cette livraison.
