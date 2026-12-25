# Blood & Wages · Décors de combat · V1 pour JC

25 décors, 4 toitures et un soubassement de coupe. Les variantes des sols et les décors sans placement actuel (tonneaux, tournesols, murailles à meurtrière) restent pour plus tard. Cette livraison complète les six sols, les quatre forêts et les cinq végétations du document 22.

## Placement

Projection orthographique à 19°, éclairage haut gauche déjà intégré. Ne pas reprojeter ces sprites. Les ombres de contact restent à dessiner par le moteur. placement.json donne le chemin, le type d’ancrage et les coordonnées locales x et y avant toute réduction WebP. Pour une largeur de losange L, multiplier les dimensions et les coordonnées locales par L / 1200.

- Cases (9 PNG de 1200 × 2400) : placer le point (600, 2204.5) sur le centre de la case. Les murs et portes remplissent le losange jusqu’au bord de la toile afin de se raccorder. La porte reprend un bloc de mur pour cette étude. Sa case doit rester franchissable selon la règle du plan Maison.
- Aretes (16 PNG de 1800 × 2700) : marge supplémentaire pour les débords. Placer (900, 2300) au centre de la case de référence, sauf pour le pilier et le poteau où ce point se pose sur le sommet commun. Les arêtes montantes occupent le côté sud (bas droit) et les descendantes le côté ouest (bas gauche). Si le moteur ne connaît que le milieu de l’arête, le point local à poser dessus est (1200, 2397.75) en montant et (600, 2397.75) en descendant.
- Trier chaque segment par profondeur du milieu de son arête. Les cases opposées partagent une seule arête. Pour les enceintes, poser un seul pilier ou poteau par sommet, aux raccords, aux extrémités et aux coins. La face dedans porte les traverses et la face dehors montre les pieux. Les caisses et tombes se posent seules.
- Conserver les marges ou reporter leur décalage. Ne pas appliquer de rotation ou de miroir supplémentaire. Le décor ne doit pas intercepter les événements du plateau.

## Repaire

Dans prototype-web/mission.js, conserver pour le rendu l’origine et les dimensions w, h à la création du plan accepté, ainsi qu’un identifiant commun aux cases du bâtiment. Dans game-core/combat-grid.js, housePlan renvoie des cases q, r, code. La porte est la case de plancher sur le périmètre, hors coin. Un mur de côté nord ou sud utilise porte-montant, est ou ouest porte-descendant. Ne pas changer le code de terrain pour choisir l’image. Poser une seule toiture par plan complet accepté. Ne pas regrouper les murs voisins par leur seul nombre.

## Toitures et coupe

Les cinq PNG de [Toitures](Toitures/) ont leur propre [fichier d’ancrages](Toitures/ancrages.json). Ils sont déjà projetés, avec une largeur de case de **600 px**. Conserver les marges transparentes.

- Choisir `toit-${w}x${h}` pour les formats 3×3, 3×4, 4×3 et 4×4. Le premier axe descend à droite et le second descend à gauche. Si la projection du moteur inverse ces axes, permuter w et h à la sélection. Aucun miroir.
- Prendre pour centre C la moyenne des centres projetés des deux cases opposées du plan au sol, sans arrondir. Avec s = L / cellWidth, dessiner en (C.x − anchorX × s, C.y − anchorY × s), aux dimensions (width × s, height × s). Le point (1344, 1392) du toit se pose sur C. La hauteur des murs est déjà incluse.
- Dessiner le toit après les murs de sa maison, avant les unités situées devant elle. Ignorer les événements de souris sur le PNG. Sans plan fiable, laisser la maison découverte.
- Au survol du plan ou si un occupant visible se trouve dedans, seuil compris, retirer le toit et les deux façades proches de la caméra. Conserver les murs arrière. Remplacer chaque mur avant, coin commun compris une seule fois, par `soubassement` centré sur sa case avec le même calcul et le point (320, 192). Laisser la porte libre. Rétablir la maison quand les deux conditions cessent.
- Un ennemi caché ne doit jamais provoquer la coupe. Le rendu ne modifie ni collisions, ni couverture, ni visibilité. Tester deux maisons jointives, les deux formats rectangulaires et un pion sur le seuil.

## Points de test

Essais sur maquettes uniquement. La maquette de validation montre deux orientations de porte sur le même exemple pour comparaison. Le jeu en choisit une selon le plan. Les murs de devant cachent une partie de l’intérieur. Vérifier la coupe sur les quatre formats. Vérifier les ouvertures de deux cases, les raccords à fort zoom, les angles et le survol dans le moteur. Les rendus des caisses et des palissades réutilisent les mêmes matières. Les variantes graphiques supplémentaires sont reportées.
