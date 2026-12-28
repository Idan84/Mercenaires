# Académie de la survie · images

- `fonds/01.webp` à `fonds/10.webp` : la vue extérieure, un décor par niveau du bâtiment (1920 × 1080).
- `four/`, `frigo/`, `decharge/`, `placard/`, `assommoir/` : `01.webp` à `10.webp`, un calque par niveau de la salle,
  en webp sans perte (pixels identiques aux PNG validés de Chatty, Idan84/Mercenaires#1117).
- `salles/<salle>-NN.webp` : le fond de chaque salle, par niveau (Idan84/Mercenaires#1119).

Placements, zones de clic, ombres et coupe : `data/reference/building-maps.json`, au format commun des cartes de
bâtiment (`data/reference/CATALOG.md`, § Cartes des bâtiments), lu par `prototype-web/building-map-ui.js`.

| Dossier | Code du jeu | Salle |
| --- | --- | --- |
| four | survival_fire | Le Four |
| decharge | survival_lightning | La Décharge |
| frigo | survival_cold | Le Frigo |
| placard | survival_stealth | Le Placard |
| assommoir | survival_poison | L’Assommoir |
