# États de combat · repères pour JC

Cette livraison complète la PR #1052. Les deux lots peuvent être fusionnés dans les deux ordres. Aucun changement du moteur dans cette PR.

## Palette proposée

Appliquer la teinte au masque alpha des PNG blancs de 256 × 256 px. Garder la silhouette comme premier repère. La couleur décrit l'effet pour le porteur, quel que soit son camp.

| Famille | Teinte | Fichier et sens |
| --- | --- | --- |
| Nature ou visibilité | Blanc `#FFFFFF` | `summoned` invocation, plus `flying`, `undead`, `hidden` de #1052 |
| Situation tactique | Jaune `#FFD65A` | `sentry` sentinelle, `surrounded` encerclé, `prone` au sol, `fleeing` en fuite, `fatigued` fatigué ou essoufflé |
| Effet néfaste | Rouge `#FF5148` | `poisoned` empoisonné, `burning` en feu, `immobilized` mouvement bloqué, `incapacitated` incapacité à agir, `asleep` endormi, `debuff` autres malus |
| Effet bénéfique | Vert `#82E66B` | `buff` autres bonus, `regeneration` régénération, `enchanted_weapon` arme améliorée ou enduite de poison |

Filtrer selon les informations visibles du joueur avant de grouper. Un effet avec un picto dédié ne compte pas une seconde fois dans les chevrons. Par exemple, deux bénédictions et une régénération donnent un buff avec une pastille 2 et un cœur sans pastille. Compter les effets actifs distincts, pas les caractéristiques modifiées ni les tours restants.

## Placement validé des compteurs

Les fichiers `pastilles/0.png` à `pastilles/9.png` (128 × 128 px) contiennent le disque blanc et le chiffre gris foncé `#262629`. Les dessiner au premier plan, sans teinte, après le récepteur et son picto. Garder exactement les mêmes dimensions et coordonnées du picto avec ou sans compteur. Autoriser le débordement du disque sans modifier l’espacement ni la zone de clic.

Origine en haut à gauche de **l’image du récepteur** avant rognage, attache comprise. Les coordonnées désignent le **centre** de la pastille, en proportion de la largeur W et de la hauteur H du récepteur. Diamètre proportionnel à W sur les deux axes.

| Support | Centre X | Centre Y | Diamètre |
| --- | ---: | ---: | ---: |
| Mercenaire, rond | 85 % de W | 13,81 % de H | 40,42 % de W |
| Ennemi, hexagonal | 96,04 % de W | 16,12 % de H | 40,42 % de W |

```js
// x, y, w, h = rectangle utilisé pour dessiner le récepteur
function drawStack(ctx, badges, count, { x, y, w, h }, hex) {
  if (count < 2 || count > 9) return
  const d = w * 194 / 480
  const cx = x + w * (hex ? 461 / 480 : 408 / 480)
  const cy = y + h * (hex ? 89 / 552 : 71 / 514)
  ctx.drawImage(badges[count], cx - d / 2, cy - d / 2, d, d)
}
```

À zéro, retirer le récepteur de cet état. À un, garder le picto seul. De deux à neuf, superposer la pastille. Au-delà, le format à deux chiffres reste à valider. Afficher le total exact et le détail au survol.

Vérifier au zoom initial et avec quatre récepteurs côte à côte que les pastilles restent lisibles et ne sont pas coupées. Comparer les captures à un et trois buffs sur le rond, puis à un et deux débuffs sur l’hexagone. Seule la zone de la pastille doit changer.
