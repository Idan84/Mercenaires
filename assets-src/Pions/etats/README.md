# Pictogrammes d’état des combattants

Trois masters validés par Idan pour les supports alliés et ennemis. Chaque PNG est blanc sur fond transparent, au format 256 × 256 px. Les récepteurs sont séparés. La planche illustre les deux formes à différentes tailles.

| Fichier | Sens | Repère pour le futur affichage dans `prototype-web/mission.js` |
| --- | --- | --- |
| `flying.png` | Volant | `missionFlies(unit)` tient compte du personnage, de sa monture et des compétences. |
| `undead.png` | Mort-vivant | `magic.isUndead(unit)` (`game-core/magic.js`) : `unit.character.undead` ou la faction « Morts-vivants ». Une invocation n’est pas systématiquement un mort-vivant. |
| `hidden.png` | Caché / camouflé | `unit.camouflaged` sur un pion visible. Respecter `missionShownToPlayer(unit)` pour ne jamais révéler un ennemi caché. `unit.hiding` (l’action Se cacher) renforce la discrétion. |

![Aperçu sur les disques et hexagones](planche.png)

Ces fichiers ne changent pas le combat. Les couleurs des prochains effets et leur ordre de priorité restent à décider.
