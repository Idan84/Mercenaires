# Créatures énormes · 3 × 3 · vue normale

Idan a validé l’écu A pour l’ennemi et deux portraits indépendants sur un socle commun pour la monture d’un mercenaire. Le dragon illustre la composition. Ce lot ne crée aucune espèce ni règle de monte.

![En haut, ennemi puis bronze. En bas, argent puis or.](apercu.jpg)

## Ressources et sélection

- Prévoir les masters 2 × 2 de #1075, repris par JC dans #1077, avant de brancher cette composition. Une seule des deux livraisons suffit. Les [trois plaques du 2 × 2](../2x2/) sont exactement celles de la maquette 3 × 3. Les convertir une seule fois en WebP sans recadrage. Les chemins de [placement.json](placement.json) partent du présent dossier.
- Dans la vue ISO, prendre la taille effective du moteur, y compris pour un cavalier. Pour `enorme`, la case centrale et ses huit voisines forment un carré sans orientation. Le centre projeté M est celui de la case centrale avant tout décalage. Conserver les neuf cases pour le survol, le clic et le ciblage.
- Ennemi seul, y compris le troll de test énorme : garder le rendu ennemi existant, écu acier à l’échelle ×3, un portrait 9:16, une jauge et l’ornement de son rang réel. Le rang V de l’illustration est un exemple. Aucune plaque carrée sous cet écu.
- Mercenaire monté : vérifier le lien actif et la monture vivante sur le plateau. Remplacer le pion individuel par le groupe ci-dessous. Reprendre le métal de réputation du cavalier pour les deux cadres et la plaque. Seul le cavalier reçoit les ornements de ses étoiles.

## Échelle commune

Au zoom 1,9 sur 1920 × 1080, la toile d’un pion normal fait 120 px, ornements compris. L’écu ennemi énorme mesure donc 360 px. Pour la composition montée, les 156 px ci-dessous désignent la largeur de la case de maquette. La largeur de case au zoom de référence vaut 60 × √2 × 1,9 ≈ 161,22 px.

## Cotes du groupe monté

L est la largeur projetée d’une seule case. Multiplier les valeurs du tableau par s = L / 156. Les décalages partent de M, vers la droite et vers le bas. Ne pas cumuler ces valeurs avec le ×3 automatique ni avec les décalages du pion à pied.

| Calque | Position relative à M | Dimensions |
| --- | --- | --- |
| Plaque | coin haut gauche (−220, −106) | 440 × 220 |
| Monture | pied (−34, 19) | largeur 316 |
| Cavalier | pied (123, 40) | largeur 123 |

M correspond à (660, 318) dans le PNG de 1320 × 660. Chaque pied est au point (520, 1758) du cadre V2 de 1040 × 1760. Garder les proportions et la découpe 9:16 existante. Les deux jauges sont centrées sur (520, 1706) dans leur cadre respectif, dimensions 573 × 68. Ambre pour la monture, vert pour le cavalier dans la maquette.

Dessiner l’ombre, la plaque, la monture et le cavalier. Trier le groupe par profondeur avec les voisins. Garder la pleine opacité, y compris au survol. Pour la V2, relever quand un pion derrière disparaît ou qu’un voisin devant cache une jauge.

## Recette pour JC

Vérifier quatre présentations à plusieurs zooms, puis une mêlée et un allié derrière. Tester les PV indépendants et la séparation après descente ou KO. Revenir aux pions individuels selon leur état. Le troll non monté permet de tester l’écu. Pour la monte, utiliser une situation de test avec une monture énorme, absente du catalogue actuel.
