# Blood & Wages · Décors de combat · V1 pour JC

25 PNG validés par Idan. Les variantes des sols et les décors sans placement actuel (tonneaux, tournesols, murailles à meurtrière) restent pour plus tard. Cette livraison complète les six sols, les quatre forêts et les cinq végétations du document 22.

## Placement

Projection orthographique à 19°, éclairage haut gauche déjà intégré. Ne pas reprojeter ces sprites. Les ombres de contact restent à dessiner par le moteur. placement.json donne le chemin, le type d’ancrage et les coordonnées locales x et y avant toute réduction WebP. Pour une largeur de losange L, multiplier les dimensions et les coordonnées locales par L / 1200.

- Cases (9 PNG de 1200 × 2400) : placer le point (600, 2204.5) sur le centre de la case. Les murs et portes remplissent le losange jusqu’au bord de la toile afin de se raccorder. La porte reprend un bloc de mur pour cette étude. Sa case doit rester franchissable selon la règle du plan Maison.
- Aretes (16 PNG de 1800 × 2700) : marge supplémentaire pour les débords. Placer (900, 2300) au centre de la case de référence, sauf pour le pilier et le poteau où ce point se pose sur le sommet commun. Les arêtes montantes occupent le côté sud (bas droit) et les descendantes le côté ouest (bas gauche). Si le moteur ne connaît que le milieu de l’arête, le point local à poser dessus est (1200, 2397.75) en montant et (600, 2397.75) en descendant.
- Trier chaque segment par profondeur du milieu de son arête. Les cases opposées partagent une seule arête. Pour les enceintes, poser un seul pilier ou poteau par sommet, aux raccords, aux extrémités et aux coins. La face dedans porte les traverses et la face dehors montre les pieux. Les caisses et tombes se posent seules.
- Conserver les marges ou reporter leur décalage. Ne pas appliquer de rotation ou de miroir supplémentaire. Le décor ne doit pas intercepter les événements du plateau.

## Repaire

Dans prototype-web/mission.js, conserver pour le rendu l’origine et les dimensions w, h à la création du plan accepté, ainsi qu’un identifiant commun aux cases du bâtiment. Dans game-core/combat-grid.js, housePlan renvoie des cases q, r, code. La porte est la case de plancher sur le périmètre, hors coin. Un mur de côté nord ou sud utilise porte-montant, est ou ouest porte-descendant. Ne pas changer le code de terrain pour choisir l’image. Pour un éventuel toit, utiliser le plan complet, sans regrouper les murs voisins par leur seul nombre. Le toit reste une proposition séparée.

## Points de test

Essais sur maquettes uniquement. La maquette de validation montre deux orientations de porte sur le même exemple pour comparaison. Le jeu en choisit une selon le plan. Les murs de devant cachent une partie de l’intérieur. Prévoir un essai en coupe ou un masquage local pour les occupants visibles. Vérifier les ouvertures de deux cases, les raccords à fort zoom, les angles et le survol dans le moteur. Les rendus des caisses et des palissades réutilisent les mêmes matières. Les variantes graphiques supplémentaires sont reportées.
