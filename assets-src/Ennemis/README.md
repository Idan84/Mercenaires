# Portraits des ennemis

Le fichier `goblin.jpg` sert aux lanciers, frondeurs, archers, guerriers et assassins gobelins.
Le champ `portrait` de `data/reference/enemy-archetypes.json` indique le WebP sous `prototype-web/assets/`.
Le Design Lab comptabilise chaque archétype couvert par le portrait commun.

En combat, `renderMissionPortrait` superpose un cartouche SVG. Le champ `ligne` sélectionne le picto dans
`MISSION_WEAPONS` et `tier` donne le rang I à IV. Les deux sont indépendants du JPEG.
Les chefs sont réservés à des portraits individuels. Le chevaucheur reste à illustrer séparément.

Pour régénérer le WebP depuis la racine du dépôt avec ImageMagick, exécuter

```bash
convert assets-src/Ennemis/goblin.jpg -resize 640x640 -strip -quality 92 prototype-web/assets/ennemis/goblin.webp
```
