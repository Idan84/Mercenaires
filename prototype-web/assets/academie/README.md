# Académie de la survie · carte du bâtiment

Ces images composent la vue extérieure. JC peut reprendre le fonctionnement de la cour du Ludus pour entrer dans chaque salle.

## Assemblage

Utiliser le même repère 1920 × 1080 pour le décor et les calques. Les fonds incluent le bouclier vierge et les marges couvertes par les barres. Le jeu ajoute le blason de la compagnie, le parchemin et les deux barres. Le bouclier et le blason restent décoratifs.

Dans `positions.json`, sélectionner `levels[A - 1]` pour une Académie de niveau A. Dessiner `background`, puis le blason, puis les salles construites. Utiliser les chemins relatifs à ce dossier.

| Clé dans rooms | Code du jeu | Salle |
| --- | --- | --- |
| four | survival_fire | Le Four |
| decharge | survival_lightning | La Décharge |
| frigo | survival_cold | Le Frigo |
| placard | survival_stealth | Le Placard |
| assommoir | survival_poison | L’Assommoir |

Chaque salle suit son niveau propre N. Si N vaut zéro, supprimer image, ombre et cible de clic. Sinon lire `rooms[clé][N - 1]`. Le fichier contient les 55 couples A/N de progression normale pour chaque salle. Les corrections de placement sont déjà incluses.

- Dessiner `file` en `x, y` (coin supérieur gauche) avec les dimensions `w, h`. Ne pas recentrer les PNG.
- Les trois salles du fond contiennent leurs effets de lumière et de contact. Le champ facultatif `body` décrit le rectangle du dessin avant le détourage des effets, en coordonnées locales. Il peut dépasser les bords transparents. Pour le clic, échantillonner le canal alpha du PNG et ignorer les ombres et halos. Faire un léger zoom vers la salle avant la transition.
- Le Placard reçoit une ombre de contact elliptique centrée en (x + 0,48 w, y + h − 14), de rayons 0,57 w et 21 px, brun noir à 83 % au centre et transparent au bord. Ombre de silhouette de décalage (−4, 3) et flou 6 px. Pour l’Assommoir, utiliser (−8, 5) et 13 px. Les deux ombres de silhouette utilisent rgba(15,9,6,0.68).
- Le plateau de l’Assommoir sort du cadre à droite et passe sous la barre basse. Conserver la coupe à y = 970 et rendre le bouton central par-dessus les calques.

## Blason de compagnie

Les niveaux 3 à 9 portent le blason choisi à la création. Aux niveaux 1, 2 et 10, conserver la rondache brute ou le bouclier magique tel quel. Aucun emblème de démonstration n’est incrusté.

Pour reproduire la perspective de la maquette, `crest.origin` donne le coin supérieur gauche du bouclier. `crest.warp` contient [X, Y, largeur, hauteur, inclinaison, pente, courbure, déformation]. Pour un pixel local (i, j), échantillonner le blason en coordonnées normalisées selon les formules suivantes. Ignorer les points hors de [0, 1]².

```text
dy = j - Y
dx = i - X - inclinaison * dy
u = dx / largeur
relief = (niveau == 7) ? abs(u) : u²
v = (dy - pente * dx + hauteur * courbure * relief) / hauteur
s = 0.5 + u * (1 + 3 * déformation * u² + 0.06 * v)
t = 0.5 + v
```

## Recette visuelle

Vérifier le décor vide, les cinq salles au même niveau et les niveaux décalés. Sur l’Académie 10, essayer Placard 1 et Assommoir 8. Vérifier les lames devant les Placards 7 et 8 et la jonction de la grotte du Frigo 10 avec le pont. Le Frigo 10 est la version à trois marches. La légère différence de teinte a été conservée comme validé.
