# Pions des mercenaires · V2

Maquette validée pour le futur plateau isométrique (doc 21). Les neuf PNG sont les masters. Le rendu de référence conserve le panneau plein et le pied métallique de cette version. Il concerne les mercenaires uniquement.

![Les cinq niveaux, les trois finitions et le test de proximité](planche.png)

## Essayer les 75 combinaisons

Depuis ce dossier, lancer `python3 -m http.server 8075 --bind 127.0.0.1` puis ouvrir [le configurateur](http://127.0.0.1:8075/). Le navigateur charge les masters directement. L’import d’avatar reste local. Le bouton d’export produit le pion assemblé en PNG.

## Assemblage

1. Canevas 1040 × 1760 transparent. Poser l'ornement du niveau (aucun au niveau I) en (0,160) puis cadre.png exactement au même endroit, devant les attaches.
2. Poser chaque disque à 192 × 206 en y=87, x=424+203×(i−(N−1)/2), i de 0 à N−1 pour N disques.
3. Appliquer la finition sur le métal uniquement. Chaque PNG bronze, argent ou or est une palette. Utiliser la valeur de gris comme coordonnée x et la ligne 128 comme coordonnée y. Conserver l'alpha.
4. Avatar plein pied 9:16 sur le panneau plein, centré en (520,932). Largeur 738, hauteur 1312 × cos(19°) ≈ 1240,5. Les quatre coins sont masqués sur 49 px en diagonale pour conserver les rivets. Ne pas appliquer une seconde projection. Ajouter pictos et jauge en dernier.
5. En jeu, utiliser 120 px pour la toile entière, ornements compris, au zoom 1,9 sur 1920 × 1080 (doc 21). Les centres voisins en diagonale sont espacés de 80,6 px. Trier les pions par profondeur. La planche historique montre un essai à 76 px.

Les médaillons sont indépendants du niveau. Le jeu fournira les pictos, la jauge de vie, le filet de camp et l’ombre au sol. Le point d’appui est le milieu du bord inférieur du socle. Le rendu de référence utilise les palettes sans compression destructive afin de préserver les correspondances de gris.
