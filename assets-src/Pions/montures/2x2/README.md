# Grandes montures · 2 × 2 · composition A

Idan a retenu la vue normale, à pleine opacité, y compris au survol et si un autre pion se trouve derrière. La lisibilité se teste en jeu avant toute décision de V2. Ne pas ajouter de découpe ou de transparence automatique dans cette version.

## Sélection pour JC

- Vue ISO des mercenaires sur une monture active de taille grande, actuellement le mammouth de guerre et le tricératops. Vérifier le lien cavalier-monture et les quatre cases de missionFootprint. Le gabarit de monte ne détermine pas les cases.
- Un seul groupe pour le couple. Conserver les règles de ciblage, les coordonnées du moteur et la vue tactique. Après séparation ou KO, retirer le socle commun et suivre les états individuels.
- Trois PNG transparents de 1320 × 660 déjà projetés à 19°. Choisir socle-bronze.png, socle-argent.png ou socle-or.png selon la réputation du cavalier. Appliquer le même métal aux deux cadres V2. Conserver leur toile 1040 × 1760, les portraits indépendants en pied 9:16 et les ornements du cavalier. La monture utilise le cadre simple.
- Prévoir la conversion WebP dans scripts/build-pions.js avec les marges transparentes. Les dimensions de rendu ci-dessous restent les mêmes après conversion.

## Placement

Projeter les quatre centres des cases occupées avant tout décalage graphique. M est leur moyenne, L la largeur projetée d’un seul losange et s = L / 230. Axe x vers la droite, axe y vers le bas. Les décalages remplacent ceux des pions isolés. Ne pas appliquer en plus le multiplicateur ×2 des grandes créatures.

| Calque | Position à l’écran | Taille |
| --- | --- | --- |
| Plaque | coin haut gauche en M + (−220, −106) × s | (440, 220) × s |
| Monture | pied en M + (−58, 17) × s | largeur 259 × s |
| Cavalier | pied en M + (100, 31) × s | largeur 161 × s |

M correspond au pixel (660, 318) de la plaque originale. Le pied de chaque cadre est au pixel (520, 1758). Garder les proportions et la même orientation face caméra pendant les virages. Utiliser les quatre cases réelles après chaque mouvement.

Dessiner l’ombre, la plaque, la monture puis le cavalier au premier plan à droite. Trier le groupe par profondeur avec les autres unités. Chaque jauge suit ses propres PV, centrée en (520, 1706) sur sa toile, dimensions 573 × 68. Ambre pour la monture et vert pour le cavalier dans la maquette. Les événements restent sur les cases du jeu.

## Recette en jeu

Contrôler les deux espèces, trois finitions et quatre directions. Vérifier zoom, virages, survol et clic sur les quatre cases, PV indépendants, descente, remontée et KO. Tester un allié derrière au centre puis sur le côté. Relever les occultations pour la V2 en gardant la vue normale.