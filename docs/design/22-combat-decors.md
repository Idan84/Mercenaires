# Décors du combat : la liste des images à faire

> État : **proposition de JC (2026-12-25), validée à titre provisoire par Idan (2026-12-27, § 8)**. Elle suit la
> fiche technique de la vue (doc 21, angle B) et les décors du jeu (doc 04, « Étape 4 : les objets du décor »). Rien ne
> change dans les règles.
> Données : `terrain-decors.json`, `combat-cells.json`, `combat-edges.json`, `mission-landscapes.json`.

## 1 — L'échelle et les gabarits

- **L'échelle des masters** :
  - une case est un losange de **1200 × 391 px** ;
  - « une case de haut » (un objet aussi haut que le côté de la case) fait **802 px** à l'écran ;
  - le pion de nos mercenaires (120 px au départ, doc 21) y fait environ 890 × 1510 px, presque 2 cases de haut.
- Le jeu en tire des WebP plus légers : au zoom maximal (× 4) sur un écran Retina, une case fait environ 680 px.
- **Trois gabarits** à poser sous le dessin, dans `docs/design/gabarits/` (SVG) :
  - `decor-case.svg` : un décor posé sur une case ;
  - `decor-arete-montant.svg` : une arête « / » ;
  - `decor-arete-descendant.svg` : une arête « \ ».
- **La toile** : 1200 × 2400 px, le losange de la case en bas, le **point d'appui** au centre du losange
  (600 ; 2204,5). Un décor plus haut agrandit la toile vers le haut ; un décor plus large, des deux côtés à la fois.
  Le point d'appui reste au milieu, à 195,5 px du bas.
- **Repère** : le socle d'un pion descend dans sa case (doc 21). Un décor qui monte à plus d'environ **240 px**
  au-dessus du centre de sa case commence donc à cacher le socle du pion de la case de derrière ; le jeu le rendra
  transparent (doc 21).

## 2 — Les côtés d'une case à l'écran

La grille reste carrée (doc 04). Tournée de 45°, chaque case devient un losange :

| Côté de la case | À l'écran | Trait |
| --- | --- | --- |
| Nord | en haut à gauche | « / » |
| Est | en haut à droite | « \ » |
| Sud | en bas à droite | « / » |
| Ouest | en bas à gauche | « \ » |

- **Deux sens d'arête seulement** : « / » (montante : les côtés nord et sud) et « \ » (descendante : les côtés est et
  ouest). Le côté nord d'une case est le côté sud de sa voisine : le code ramène chaque arête au côté sud ou ouest
  d'une case, ceux que dessinent les gabarits.
- **On ne voit qu'une face** de chaque arête : celle tournée vers le bas de l'écran.
- **La lumière** vient d'en haut à gauche : la face d'une arête « \ » est éclairée, celle d'une arête « / » est à
  l'ombre. Les deux sens se dessinent donc chacun ; un miroir mettrait la lumière à l'envers.

## 3 — Les sols, vus de dessus

Textures carrées, raccordables sur leurs quatre bords, sans relief (doc 21) ; le code les met en perspective.

**À faire en premier** (les paysages d'aujourd'hui s'en servent) :

| Sol | Case (règle) | Où |
| --- | --- | --- |
| Herbe rase | Terrain par défaut | partout, sous les décors debout |
| Plancher | Plancher | l'intérieur de la maison et sa porte (Repaire) |
| Marais | Boue, marais, neige | 9 paysages |
| Eau peu profonde | Eau peu profonde | 8 paysages |
| Éboulis | Éboulis, pierraille | 7 paysages |
| Gouffre (le vide) | Gouffre, vide, lave | Gorge rocheuse, Hauts plateaux |

**Prévus par les données, pas encore placés** : terre, champs, chemins, sol de camp (terrain par défaut) ; dallage,
route (Plancher) ; neige, bords de rivière (Boue) ; gués, mares, torrents (Eau peu profonde) ; rivières, lacs (Eau
profonde) ; lave (Gouffre, la Flaque de magma).

## 4 — Les décors debout sur une case

Gabarit `decor-case.svg`. Dessinés sous l'angle B et détourés, ils couvrent le losange de leur case et débordent vers
le haut (doc 21). Plusieurs variantes évitent qu'une forêt de six cases répète le même arbre.

| Décor | Case (règle) | Paysages | Variantes | Hauteur proposée |
| --- | --- | --- | --- | --- |
| Forêt (un arbre ou un bouquet) | Forêt | 9 | 4 | 2 à 3 cases |
| Buissons | Végétation souple | 15 | 3 | sous le repère (240 px) |
| Blé haut | Végétation souple | 4 | 2 | le repère (240 px) |
| Gros rocher | Mur | 12 | 3 | 1 case |
| Mur | Mur | 3, dont l'enceinte du Château en ruine | 2 | 1 à 1,5 case |
| Mur de maison | Mur (plan Maison) | Repaire | 2 | comme le mur |
| Porte de maison | Plancher, dans le mur | Repaire | 1 par sens | comme le mur |
| Champ de tournesols | Végétation souple | aucun pour l'instant | 2 | le repère (240 px) |

- **Les hauteurs suivent la vue** : ce qui bloque la vue dans les règles (forêt, rocher, mur) monte au-dessus du
  repère ; ce qui laisse voir (buissons, blé) reste dessous, sans cacher les pions.
- **Un mur a de l'épaisseur** (doc 04) : c'est un bloc qui remplit tout le losange. Ses faces se raccordent, pour que
  deux murs voisins fassent une ligne continue, coins compris (l'enceinte du Château en ruine, les murs de la maison).
- **La maison** : un plan de 3 à 4 cases de côté, des cases de mur autour de cases de plancher, et une porte (une case
  de plancher dans le mur). Une porte dans le mur nord ou sud se dessine « / », dans le mur est ou ouest « \ ».
  La fenêtre est à voir plus tard (doc 04).

## 5 — Les décors sur une arête

Gabarits `decor-arete-montant.svg` et `decor-arete-descendant.svg`. Une arête sépare deux cases ; le décor est centré
sur le trait. Les arêtes viennent en lignes de quelques arêtes (les groupes du paysage) ou en anneau : l'enceinte d'un
camp, avec ses coins et ses ouvertures de 2 cases.

| Décor | Arête (règle) | Paysages | Images |
| --- | --- | --- | --- |
| Muret | Muret | Camp, Friches ; l'enceinte du Cimetière | 2 sens, un pilier |
| Palissade | Palissade | enceinte : Vieille carrière, Camp, Repaire, Carrière | 2 sens × 2 faces, un poteau |
| Muraille avec meurtrière | Muraille | aucun pour l'instant (châteaux, remparts, forts) | 2 sens × 2 faces, un pilier |
| Tombe | Muret | Cimetière, Château en ruine | 2 sens × 2 variantes |
| Caisses | Muret | Vieille carrière, Camp, Repaire | 2 sens × 2 variantes |
| Tonneaux | Muret | aucun pour l'instant | 2 sens × 2 variantes |

- **Les deux faces** : la palissade et la muraille se défendent d'un seul côté (la vue « un seul sens », doc 04).
  Selon la case, la caméra voit la face du dedans ou celle du dehors : si les deux diffèrent, il faut les deux, dans
  chaque sens.
- **Les bouts et les coins** : un segment s'arrête net aux deux bouts du trait. Le code pose un poteau (bois) ou un
  pilier (pierre) à chaque bout de ligne, à chaque coin et à chaque raccord ; une image par matière suffit.
- **Les objets** (tombe, caisses, tonneaux) n'ont pas besoin de poteau : chaque segment est un petit groupe posé le
  long du trait.
- **Hauteurs proposées** : muret environ 400 px, juste assez pour s'y baisser (« mi-hauteur », doc 04) ; palissade
  environ 800 px, elle cache la moitié du pion de derrière. À la hauteur du pion (environ 1500 px), elle le cacherait
  en entier.

## 6 — Le compte

Pour les 16 paysages d'aujourd'hui, environ **40 images** :

- 6 sols ;
- 18 décors debout (2 de plus si la porte a deux faces) ;
- 16 pièces d'arête : muret (2) et son pilier, palissade (4) et son poteau, tombes (4), caisses (4).

Plus tard : la muraille (4 et un pilier), les tonneaux (4), les tournesols (2) et les sols prévus.

## 7 — Noms et dépôt

- **Noms** : le code du décor (`terrain-decors.json`), puis le sens, la face et la variante, sans accents ni
  espaces : `foret-1.png`, `muret-montant.png`, `palissade-descendant-dedans.png`, `porte-montant.png`,
  `sol-herbe-rase.png`.
- **Masters** : PNG transparents ; le jeu les convertit en WebP (doc 21).
- **Dépôt** : à fixer avec Idan. Proposition : `assets-src/Decors/`, à côté de `assets-src/Pions/`, avec `Sols/`,
  `Cases/` et `Aretes/`.

## 8 — À décider (Idan)

**Validé à titre provisoire** (Idan, 2026-12-27 : « Je valide de manière temporaire ! Faut que je vois dans une partie
pour trancher.. L'idée, c'est que ça soit beau. Si on perd trop de jouabilité, on avisera ») : les réponses de la
livraison de Chatty (`assets-src/Decors/PLACEMENT.md`, `Raccords/README.md`).

- Hauteurs : celles des images de Chatty.
- Palissade : deux faces (dedans les traverses, dehors les pieux) ; la muraille plus tard.
- Maison : un toit ; au survol, ou si un de nos pions est dedans, le toit et les deux murs de devant s'effacent pour un
  soubassement (vue en coupe) ; un ennemi caché ne la déclenche jamais.
- Entre deux sols : des bords dessinés (rive, gravier, poutres), posés par le code selon les cases voisines.
- Gouffre : des parois de falaise selon les cases voisines.
- Sol par défaut : l'herbe partout pour l'instant (seul sol par défaut livré).
- Ombres de contact : posées par le jeu.

Les questions d'origine :

1. Les hauteurs proposées ci-dessus.
2. Palissade et muraille : une seule face (2 images) ou deux faces (4 images) ?
3. La maison n'a pas de toit, puisqu'on y entre (doc 04). Ses murs de devant cachent l'intérieur : murs coupés bas
   (vue en coupe) ou murs entiers, rendus transparents par le jeu ?
4. Entre deux sols (l'eau et l'herbe) : un fondu fait par le code au début, ou des pièces de rive ?
5. Le gouffre : un sol sombre au début, ou des bords de falaise selon les cases voisines ?
6. Un sol par défaut par paysage (de la neige pour la Toundra, de la terre pour les carrières) ou l'herbe partout ?
7. Les ombres : dessinées dans l'image ou posées par le code (déjà ouvert au doc 21).
