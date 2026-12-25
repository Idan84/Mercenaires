# Portraits des créatures invoquées

Le champ `portrait` de `data/reference/summon-archetypes.json` donne le chemin sous `prototype-web/assets/`.
Le combat et le Design Lab utilisent le même WebP. Le zombie garde le portrait du mort relevé.

- Nécromancie — `specter.jpg`, `skeleton.jpg`
- Invocation — `raven.jpg`, `wolf.jpg`, `bear.jpg`, `crocodile.jpg`, `boar.jpg`, `giant_spider.jpg`

Pour régénérer les portraits carrés depuis la racine du dépôt avec ImageMagick, exécuter

```bash
mkdir -p prototype-web/assets/invocations
for src in assets-src/Invocations/*.jpg; do
  code=$(basename "$src" .jpg)
  convert "$src" -resize 640x640 -strip -quality 92 "prototype-web/assets/invocations/$code.webp"
done
```
