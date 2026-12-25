# Montures sur une case · composition A, V2

Trois socles transparents 960 × 480, déjà projetés à 19°. Les portraits, ombres, jauges et pictos restent dynamiques. Idan a validé cette composition pour les mercenaires sur un loup, un papillon géant ou un sanglier de combat.

## Sélection

Dans la vue ISO, vérifier le lien actif entre le cavalier et sa monture vivante sur le plateau. Retenir la taille normale et une seule case occupée selon missionFootprint. Un compagnon à pied garde son propre pion. Le gabarit ne détermine pas l’emprise. Pour deux cases, voir la PR #1070.

Dans scripts/build-pions.js, prévoir la conversion WebP sans recadrage des marges transparentes. Choisir socle-bronze.png, socle-argent.png ou socle-or.png selon la réputation du cavalier. Les deux cadres V2 prennent ce même métal. Conserver l’ornement du cavalier et utiliser le cadre simple pour la monture.

## Pose de référence

Prendre C, centre projeté de la case avant les décalages du pion à pied. Prendre P, largeur affichée du pion normal, ornements compris (doc 21 et MISSION_ISO.size("normale")). Au zoom 1,9 sur 1920 × 1080, P = **120 px**. À un autre zoom z, P = 120 × z / 1,9. Dans le repère avant zoom, P = 120 / 1,9 et la caméra applique ensuite le zoom une seule fois.

Poser **s = P / 187** pour le couple. La toile du cavalier mesure donc P. Les 270 px de largeur de case de la maquette ne servent plus à calculer s. La plaque ronde a des marges transparentes. Pour une largeur métallique de P, poser **b = P / 196** pour la plaque seule (784 px visibles sur 960 dans le master). Les décalages ci-dessous partent de C, vers la droite et vers le bas. Ils remplacent ceux de la pose à pied.

| Calque | Position à l’écran | Dimensions |
| --- | --- | --- |
| Socle | coin haut gauche en C + (−120, −43) × b | (240, 120) × b |
| Cavalier | milieu du pied en C + (29, 15) × s | largeur 187 × s |
| Monture | milieu du pied en C + (−58, 29) × s | largeur 104 × s |

C correspond au pixel (480, 172) du PNG original. Le pied de chaque cadre est au point (520, 1758) de la toile 1040 × 1760. Garder son ratio, la découpe des avatars 9:16 et le même ordre de pose quel que soit le mouvement.

1. Dessiner l’ombre puis le socle, le cavalier et enfin la monture au premier plan à gauche. Trier le groupe par profondeur avec les voisins.
2. Chaque jauge suit ses propres PV. Dans le repère écran relatif à C, placer la verte en (38, 5.65) × s, dimensions (81.81, 12.23) × s, et l’ambre en (−58, 23.8) × s, dimensions (57.3, 10) × s. Ces positions désignent les centres. Le décalage de la verte évite le cadre de la monture.
3. Conserver les événements sur la case et les règles de ciblage du doc 04. Supprimer la composition dès la séparation. Réutiliser les pions individuels selon leur état.

Les neuf combinaisons ont été vues en maquette. Vérifier en jeu les PV indépendants, les états, un voisin derrière à gauche, le zoom, le survol, la descente, la remontée et les deux cas de KO.