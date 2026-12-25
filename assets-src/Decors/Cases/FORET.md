# Forêt occupée · placement pour JC

Les arbres de fond de #1056 restent en place à leur taille validée. Fixer la variante de chaque case à la création du terrain. Le premier plan suit le même numéro, sans nouveau tirage.

| Fond | Premier plan | Essence |
| --- | --- | --- |
| foret-1.png | foret-1-avant.png | Chêne |
| foret-2.png | foret-2-avant.png | Pin |
| foret-3.png | foret-3-avant.png | Arbre tortueux |
| foret-4.png | foret-4-avant.png | Bouleaux |

## Dessin

- Parcourir les cases par profondeur comme pour #1058. Dessiner l’arbre de fond puis le pion visible à sa position habituelle. Si ce pion occupe cette case de forêt, poser le premier plan associé juste après le pion, avant les cases plus proches. Les ronces, les fougères et le tronc de gauche sont déjà réunis dans ce PNG.
- Pour une case vide ou un occupant invisible du point de vue du joueur, conserver le fond seul. Ne jamais déclencher le premier plan pour une unité simplement derrière l’arbre à l’écran. La transparence des obstacles devant un pion est un sujet distinct.
- Lors d’un déplacement, associer le calque à la case occupée à l’écran. Le retirer au départ. Ne pas déplacer le décor avec le pion. Préserver les clics sur le plateau, les pictos, le nom et les jauges en surimpression.
- Le master mesure 3200 × 2600 px. L’ancrage (1600, 2404.5) se place au centre de la case, sans le décalage du pion. Respecter les marges, le débordement à gauche et la perspective déjà dessinée. Échelle commune de 1200 px par largeur de losange. Si les WebP sont rognés, conserver le décalage du recadrage.

```js
// x, y = centre projeté de la case. Les dimensions restent celles du master.
const s = largeurLosange / 1200
ctx.drawImage(avant, x - 1600 * s, y - 2404.5 * s, 3200 * s, 2600 * s)
```

Vérifier aux différents zooms le visage dégagé, le tronc à gauche et les jambes dans le sous-bois. Tester les deux camps, deux voisins, le départ et le retour sur la même case, ainsi qu’un ennemi non détecté. Aucun changement de règle de vue ou de camouflage.
