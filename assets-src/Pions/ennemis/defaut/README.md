# Socle ennemi par défaut — Écu en acier martelé V4

Visuel validé par Idan pour le futur plateau isométrique. **Tous les ennemis peuvent utiliser ce socle**, quels que soient leur peuple et leur type. Le gobelin de démonstration illustre seulement le cadrage.

Un socle spécifique à une créature ou à une famille pourra prendre la priorité sur ce modèle. En l’absence de variante applicable, conserver le rendu de référence complet. Les variantes pourront vivre dans des dossiers voisins sans écraser les fichiers de `defaut/`. Cette maquette ne modifie ni le moteur de combat ni les règles de rang.

![Comparaison des cinq rangs et formation serrée](planche.png)

## Configurateur

Depuis ce dossier, lancer `python3 -m http.server 8075 --bind 127.0.0.1` et ouvrir [le configurateur](http://127.0.0.1:8075/). Les cinq rangs et les cinq nombres de récepteurs sont indépendants. On peut importer un avatar local 9:16, le masquer, rétablir l’exemple et exporter le résultat en PNG.

## Six calques de référence

- `ecu-acier.png` à (49, 76) sur un canevas transparent de 650 × 1100. Point d’appui au milieu du bas du pied rond.
- Avatar projeté à 19° et découpé par le contour dans `rendu.js`. Les bords de la photo sont masqués, surtout vers la pointe. Centrer le sujet.
- Rang I sans ornement. Pour II à V, superposer uniquement le PNG du rang à (0, 0). Le cinquième rang visuel n’ajoute aucune catégorie de jeu.
- `acier-noir-hex.png` en 110 × 126, de zéro à quatre fois selon les états. Pour i de 0 à N−1, décalage d = 116 × (i − (N−1)/2). Centre en (325 + d, 80 + 0,39 × |d|).

Les pictos de la planche sont illustratifs. Le moteur fournira les états, la jauge de vie et l’ombre au sol. En jeu, utiliser 120 px pour la toile entière de l’écu au zoom 1,9 sur 1920 × 1080 (doc 21). Le pas diagonal de 80,6 px implique un tri par profondeur. Les 76 px de la planche correspondent à un ancien essai.
