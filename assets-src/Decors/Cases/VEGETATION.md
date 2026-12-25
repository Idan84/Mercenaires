# Végétation souple · intégration des pions

Les noms reprennent les codes de terrain-decors.json. Les PNG de base restent en place à l’arrivée du pion. Le suffixe -avant désigne le feuillage qui passe devant les jambes jusqu’à mi-cuisse.

| Décor | Base | Premier plan pour une case occupée |
| --- | --- | --- |
| Roncier | buissons-1.png | buissons-1-avant.png |
| Églantier | buissons-2.png | buissons-2-avant.png |
| Fougères | buissons-3.png | buissons-3-avant.png |
| Blé droit | ble_haut-1.png | ble_haut-avant.png |
| Blé sous le vent | ble_haut-2.png | ble_haut-avant.png |

## Ordre de dessin

1. Trier les cases de l’arrière vers l’avant. Conserver la variante de base de chaque case pendant toute la bataille. Dessiner la base même si la case est vide.
2. Si un pion visible pour le joueur occupe exactement cette case, dessiner le pion avec son ancrage habituel, puis le premier plan associé à la base. Même règle pour les mercenaires et les ennemis. Utiliser la visibilité effective du pion. Une unité dissimulée encore visible de son propriétaire conserve le feuillage.
3. Passer à la case suivante. Éviter une passe globale des premiers plans qui recouvrirait les voisins. Garder les jauges et pictos lisibles et ignorer les clics sur le feuillage.

Un pion derrière le décor, même aligné avec lui à l’écran, ne déclenche aucun calque supplémentaire. Une unité invisible ne doit laisser aucun indice visuel. Au départ du pion, retirer le premier plan. Pour les déplacements animés, synchroniser ce changement avec la case affichée, sans faire suivre le feuillage au pion.

## Placement selon le document 22

Les deux PNG ont le même point d’appui au centre de la case, indépendamment du décalage visuel du socle. Leurs marges transparentes font partie du placement. Les bases mesurent 1280 × 2400 et les premiers plans 2000 × 2400. L’emprise plus large permet le raccord avec les cases voisines. Aucune deuxième projection, aucun découpage aux bords du losange.

```js
// Dimensions des masters, même si les WebP livrés sont réduits.
function vegetation(ctx, image, cx, cy, largeurCase, avant) {
  const s = largeurCase / 1200
  const w = avant ? 2000 : 1280
  ctx.drawImage(image, cx - w * s / 2, cy - 2204.5 * s, w * s, 2400 * s)
}
```

Si le pipeline rogne les marges, conserver et appliquer le décalage du recadrage. À 161 px par case, vérifier que le socle est masqué, que le buste reste lisible et que les plantes se raccordent. Tester également une case isolée et deux pions voisins. Ces calques sont purement visuels et ne changent aucune règle de combat.
