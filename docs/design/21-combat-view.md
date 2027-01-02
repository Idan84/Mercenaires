# Vue du combat : isométrique, fiche technique des images

> État : **maquette validée par Idan (2026-12-25 : « Cette dernière vue me semble parfaite »)**, pas encore dans le jeu.
> La maquette interactive est une page privée d'Idan (Claude, « Plateau isométrique ») ; ses chiffres sont repris ici.
> Rien ne change dans les règles ni dans la logique du combat : la grille reste carrée (doc 04), seule la caméra bouge.

## 1 — La décision

- Idan, 2026-12-25 : « je voudrais passer à autre chose que le top view ». Après plusieurs essais (plateau incliné,
  léger biais, isométrique classique), il retient l'**angle B** : une vue isométrique plus basse que l'habituelle.
- **Plus de socle** sous les pions (« virons le rond ou l'hexagone en dessous ») : une ombre douce au sol suffit.
- **Les pions suivent la diagonale de leur case** et sont centrés dedans (Idan : « que le pion en bois et l'image suive
  la diagonale de la case et soit bien centrée dedans »).
- **Le pion en bois** sera un vrai PNG (Idan : « Pour la partie pion en bois, on fera un vrai PNG ») ; l'avatar y est
  collé par le code.
- On peut **zoomer** (molette, pincement) et **se déplacer** (glisser) ; on ne tourne pas autour du plateau.

## 2 — La caméra

| Réglage | Valeur |
| --- | --- |
| Rotation du plateau | 45° (les cases deviennent des losanges) |
| Hauteur de la caméra | 19° au-dessus du sol (plateau incliné de 71°) |
| Projection | Orthographique : pas de point de fuite, une case du fond est aussi grande qu'une case de devant |
| Lumière | Venant d'en haut à gauche de l'écran, pour toutes les images |
| Sur Unreal | Caméra orthographique, tangage −19°, lacet 45° |

## 3 — La case à l'écran

Une case carrée de 60 unités devient un losange **environ 3 fois plus large que haut** (et non 2 fois, comme dans la vue
isométrique habituelle, vue à 30°) :

- largeur du losange = 60 × √2 ≈ 84,9 unités ;
- hauteur du losange = largeur × cos 71° ≈ 0,326 × largeur ≈ 27,6 unités ;
- au cadrage de départ (zoom 1,9 sur un écran de 1920 × 1080) : **environ 161 × 52 px** par case.

Tout ce qui se dessine directement en perspective respecte ce rapport de 3 pour 1.

## 4 — Les familles d'images

### Avatars des combattants

**Rien ne change** : les avatars restent des images plates en 9:16 (768 × 1376, ceux de `media/avatars/`). Le code les
colle sur la face du pion, qui regarde la caméra ; à 19°, la déformation est invisible.

### Le pion en bois (un seul PNG)

> **Ennemis : socle par défaut** (Chatty, validé par Idan, 2026-12-25) : l'écu en acier martelé V4, dans
> `assets-src/Pions/ennemis/defaut/` (voir son README), s'applique à tout ennemi sans socle spécifique ; une variante
> de créature ou de famille pourra le remplacer en priorité. Le pied rond fait partie du visuel. Les cinq rangs
> d'ornement et les zéro à quatre récepteurs d'état sont indépendants. Sa taille et sa pose : « L'écu des ennemis sur le
> plateau », plus bas. Cette maquette reste à brancher au plateau.

> **Nos mercenaires : pions V2** (Chatty, visuels validés par Idan, 2026-12-25), dans `assets-src/Pions/mercenaires/`
> (voir son README) : un cadre de métal, un ornement par niveau (II à V), de zéro à quatre médaillons et trois
> finitions (bronze, argent, or), assemblés par le code avec l'avatar. Leur taille et leur pose sur la case sont plus
> bas (« Le pion de nos mercenaires sur le plateau »). Ce qui suit reste la base de la maquette.

- **Dessiné sous l'angle B** : on voit la face, et une fine bande du dessus du bois (à 19°, le dessus paraît environ
  3 fois moins épais qu'il ne l'est vraiment).
- **Une fenêtre transparente au format 9:16** dans la face : le code y place l'avatar, en entier.
- **Proportions de la maquette** : face de 44 de large pour 78 de haut (presque du 9:16), bois de 10 d'épaisseur, marge
  de bois de 5 autour de l'image ; au départ, la face fait environ 84 × 148 px à l'écran.
- **Point d'appui** : le milieu du bas de la face se pose au centre de la case ; le bas de la face suit la diagonale
  horizontale du losange.
- **Sans couleur de camp** : le filet bleu (mercenaires), doré (capitaine) ou rouge (ennemis) est ajouté par le code ;
  un seul PNG sert à tous.
- **Sans ombre au sol** : le code la pose sous le pion.

### Le pion de nos mercenaires sur le plateau (Idan, 2026-12-25)

Pour **le pion de nos mercenaires uniquement** (les pions V2) ; l'écu des ennemis a sa propre section, juste après
(Idan : « c'est le pion uniquement de nos mercenaires »).

- **Taille** : 120 px de large au départ (zoom 1,9 sur un écran de 1920 × 1080), ornements compris (Idan : « 120,
  c'est très bien »). Deux pions sur des cases voisines en diagonale (80,6 px entre leurs centres) se chevauchent un
  peu ; le code les range par profondeur.
- **Pose sur la case**, à la place du point d'appui ci-dessus (Idan : « le socle est trop en arrière de la case, on a
  l'impression qu'il flotte » ; « Il faut le décaler un peu vers la gauche ») :
  - le bord avant du socle descend sous le centre de la case de **0,38 hauteur de losange** (environ 20 px au départ) ;
  - le pion glisse vers la gauche de **0,05 largeur de losange** (environ 8 px au départ).
- **Ombre** : posée par le code, sous tous les pions : un trait sombre juste sous le bord avant du socle (le contact)
  et une ombre portée vers le bas à droite, la lumière venant d'en haut à gauche. Pas d'ombre décalée sous le dessin :
  elle fait flotter le pion.

### L'écu des ennemis sur le plateau (Idan, 2026-12-25)

- **Taille** : 120 px de large au départ, toute la toile de l'écu (650 px) comprise, comme nos mercenaires (Idan :
  « Ecu à 120px »).
- **Pose sur la case** : le bord avant du pied rond descend sous le centre de la case de **0,22 hauteur de losange**
  (environ 12 px au départ) : le pied est alors centré sur la case (Idan : « On garde 0,22 »). Le décalage vers la
  gauche (0,05 largeur de losange) et l'ombre sont ceux de nos mercenaires.
- **Rang** : l'ornement de l'écu montre le rang ; la plaque en chiffres romains disparaît. Le rang V servira pour de
  futurs ennemis (Idan : « On fera certainement des ennemis rang 5 par la suite »).
- **Vie** : la jauge se place dans la fente du pied.

### Décors en volume (arbres, rochers, murs, maisons, caisses…)

La liste complète, les sens des arêtes, les dimensions et les gabarits : doc 22.

- **PNG détourés, dessinés sous l'angle B**, posés debout par le code, comme les pions.
- **Point d'appui** : le centre de la case qu'ils occupent ; pour un décor de plusieurs cases, le centre de sa case la
  plus en avant (la plus basse à l'écran), qui décide de ce qui passe devant ou derrière.
- **Largeur** : celle des losanges qu'ils couvrent ; ils débordent librement vers le haut.
- **Murs et palissades entre deux cases** : les lignes de la grille sont en diagonale à l'écran, donc deux versions,
  une pour chaque sens de ligne (« / » et « \ »).
- **Ombre** : dessinée dans l'image en semi-transparence, vers le bas à droite (lumière d'en haut à gauche), ou laissée
  au code ; à décider sur les premiers essais.

### Le sol

- **Textures vues de dessus**, carrées, **raccordables** sur leurs quatre bords, sans relief ni lumière marquée : herbe,
  boue, eau peu profonde, eau profonde, plancher, blé, éboulis… Le code les met en perspective.
- 1024 × 1024 px suffisent pour une texture qui couvre plusieurs cases.
- **Dans le jeu** (étape 1 des décors, doc 22, 2026-12-27) : en vue ISO, `mission-sol.js` peint une fois par carte les
  six sols de Chatty et leurs bords (rive, gravier, poutres, parois de falaise), avec son calcul
  (`Raccords/raccords.js`), à 96 px par case ; l'image se pose à plat sous les cases et la vue la met en perspective.
  Les cases colorées de l'eau, du marais, des éboulis, du plancher et du gouffre s'effacent devant elle. La vue
  tactique ne change pas. Images : `node scripts/build-decors.js`.
- **Les cases en vue ISO** (Idan, 2026-12-27 : « Allège les couleurs ») : déplacement, portée et cibles en liseré et
  teinte légère ; le chemin, la zone d'un sort et les cibles restent nets.
- **Les décors debout** (étape 2, `mission-decors.js`) : forêt, buissons, blé, rochers, murs et murs de maison, dressés
  face à la caméra comme les pions, le milieu du bas de l'image sur la pointe avant de la case, à la profondeur du
  centre de la case. Variante fixée par la place de la case. Le premier plan de Chatty (feuillage, sous-bois) ne vient
  que si un pion que le joueur voit occupe la case. Tout ce qui se dresse (pions, décors, chiffres) est avancé vers la
  caméra (`--iso-avance`) : sans perspective, rien ne bouge à l'écran, mais le sol ne coupe plus le bas des images.
  La jauge et le nom font partie du pion : un décor devant les cache avec lui (Idan, 2026-12-27 : « La barre de vie qui
  passe à moitié à travers, c'est pas possible… faisons travailler les yeux des joueurs »). Images à moitié de taille
  (600 px par case).
- **Les décors d'arête** (étape 3, `mission-decors.js`) : muret, palissade, tombes et caisses, chaque arête ramenée au
  côté sud ou ouest de sa case (doc 22 § 2) et posée au milieu de ce côté ; un poteau ou un pilier par sommet des lignes
  de palissade et de muret. La palissade montre la face que voit la caméra : les traverses vues de l'intérieur du camp,
  les pieux de l'extérieur (l'intérieur est la case où mission-terrain.js enregistre l'arête). Les tonneaux gardent
  leur trait coloré en attendant leurs images.
- **La maison** (étape 4, `mission-decors.js`) : les cases gardent leur plan (coin nord-ouest, largeur, hauteur ;
  `housePlan`, game-core). Les murs de Chatty, la porte (`porte-montant` dans le mur nord ou sud, `porte-descendant`
  dans l'est ou l'ouest) et le toit du plan (3 × 3 à 4 × 4). En coupe, quand un pion que le joueur voit est dedans
  (seuil compris ; un ennemi caché ne la déclenche jamais) ou au survol de la maison, le toit et les façades sud et
  ouest s'effacent, chaque mur avant remplacé par le soubassement ; la porte reste libre, les murs du fond restent. Les
  règles ne changent pas. Une maison sans plan (ancienne partie) reste sans toit.
- **Profondeur** : chaque image dressée prend celle de ce qu'elle représente, le centre de sa case pour un pion ou un
  décor (son pied en recule d'autant), le milieu de son côté pour une arête, son sommet pour un poteau ; un muret au sud
  d'une case passe donc devant le pion qui s'y tient, derrière celui de la case d'en face.
- **À juger en partie** (Idan, 2026-12-27 : « Je veux le tester d'abord en jeu. On verra. On pourra aussi jouer sur la
  transparence au survol de la souris ») : un grand arbre devant un pion peut le cacher. **Phase B** : les décors
  deviennent transparents au survol de ce qui se trouve derrière eux.

### Les pictos

- **Au sol** (case ciblée, zone d'un sort, marque de terrain) : dessinés **vus de dessus**, carrés, sur fond
  transparent ; le code les déforme pour suivre la perspective, comme les dessins actuels des décors.
- **À lire** (rang I à IV, barre de vie, états, nom) : plats, **face à la caméra**, jamais déformés, sur le pion ou
  au-dessus de lui. Les quatre rangs existants (`assets/enemy-ranks/`) servent tels quels.

## 5 — Dans le jeu : deux vues (Idan, 2026-12-25)

Idan : « C'est possible de garder deux vues ? Le mode tactique et le mode ISO ? ».

- **La vue tactique** (de dessus) reste telle quelle. **La vue ISO** s'y ajoute : bouton « ISO » sous le zoom de la
  carte, ou la touche V ; le choix reste dans le navigateur.
- **La caméra ISO est plus près** des combattants (Idan : « Je veux qu'on soit bien plus près des combattants. On est
  toujours trop loin. C'est un jeu d'escarmouche, pas un wargame lointain. ») : au début de chaque tour, environ
  **5 cases** dans la largeur de la zone de combat. La molette et les boutons zooment jusqu'à × 5 ; « carte entière »
  recule.
- **La taille des pions ne change pas par rapport à la case** : 0,745 largeur de losange (les 120 px du zoom 1,9). La
  caméra plus proche les agrandit à l'écran : environ 190 px de large sur un écran de 1920 × 1080.
- **Ce qui marche** : le plateau incliné, les pions V2 de nos mercenaires et l'écu des ennemis (rang de leur archétype),
  l'avatar plein pied, la vie dans la fente du pied, les ombres, le survol, le clic, les déplacements, les chiffres de
  dégâts, le glisser du déploiement.
- **Le pion V2 suit la réputation** (Idan : « Bronze / Argent / Or pour la réputation. Les ornements 1 à 5 pour le
  nombre d'étoiles de réputation (1, pas d'ornement) ») : le métal de la réputation donne la finition, ses étoiles
  l'ornement (à une étoile, pas d'ornement).
- **Les avatars des ennemis** viennent de Hostinger (Idan : « On peut faire Gobelin_Lancier_T1 ») : un 9:16 et un
  carré par ligne et par tier, dans `media/Avatars_Ennemis/` (règles de noms : `docs/DEPLOYMENT.md`). Le 9:16 va dans
  l'écu, le carré dans le pion de la vue tactique. Un ennemi sans avatar à son tier garde ses initiales.
- **Nos mercenaires montés** (compositions de Chatty validées par Idan, `assets-src/Pions/montures/*/README.md`) : le
  socle commun couché sur le plateau, la monture dans le cadre simple, le cavalier avec l'ornement de sa réputation, la
  même finition pour les trois. Une case (loup, sanglier, papillons), deux cases (destrier, licorne, pégase, cerbère :
  la monture sur la tête, le cavalier sur la croupe, la plaque montante ou descendante) ou 2 × 2 (mammouth,
  tricératops). Chaque jauge suit ses PV, le cavalier en vert, la monture en ambre ; la monture porte son avatar
  d'écurie. À pied, à terre ou sa monture tombée, chacun reprend son pion. Les cavaliers ennemis gardent leur écu.
  Sur une case, le cavalier fait la taille d'un pion à pied, 120 px au départ (V2 de Chatty ; Idan, 2026-12-25 :
  « les 1 case oui, pas les deux cases ») ; les poses deux cases et 2 × 2 gardent leurs cotes.
- **Défaut connu** : un pion très haut (troll géant, mammouth) qui dépasse le haut de l'écran peut perdre le bas de son
  image (tri des plans 3D du navigateur). À corriger avec les décors, en posant pions et décors dans un calque trié par
  profondeur.
- **Pictos d'état** (Chatty, `assets-src/Pions/etats/` ; tableau validé par Idan, 2026-12-29 : « Valider le tableau ») :
  chaque état allumé prend un récepteur de Chatty au-dessus du socle (le médaillon du pion V2, dans sa finition ;
  l'hexagone de l'écu), le picto blanc teint dans la couleur de sa famille : rouge pour le néfaste (empoisonné, endormi,
  incapable d'agir, immobilisé, en feu, malus), jaune pour la situation (sentinelle, encerclé, à terre, en fuite,
  fatigué ou essoufflé), vert pour le bénéfique (bonus, régénération, arme enchantée ou empoisonnée), blanc pour la
  nature (volant, mort-vivant, caché, invocation). Sauf les poisons (Idan, 2027-01-01) : un picto par poison, car les
  trois se cumulent, chacun dans la couleur du sien (paralysant en jaune, démanaïsant en bleu, affaiblissant en vert ;
  Chatty, `combat-states.json`, colonne `couleur`). Quatre au plus, dans cet ordre de familles ; le reste au survol.
  Table : `combat-states.json` ; règles : `game-core/combat-states.js`. Le malus et le bonus comptent leurs effets
  distincts : de 2 à 9, la pastille de Chatty au premier plan, à la place de son `INTEGRATION.md` ; au-delà, 9 (Idan,
  2026-12-29 : « Garder 9 »), le survol donnant la liste exacte. Un bonus de caractéristique négatif est un malus (la
  Nuée d'insectes) ; la Frénésie compte une fois, dans le malus. La fiche de survol et la page du tour donnent la même
  liste : tous les états des pictos, dans leur ordre, avec les sorts du malus et du bonus (« Bonus : Bénédiction, Peau
  de pierre »).
- **Reste à faire** : les sols et les décors en images, avec le fondu des bords ; la transparence d'un décor ou d'un
  pion qui en cache un autre ; les murs et les arêtes en volume. Les grandes créatures ont un pion agrandi (× 2 pour la
  taille grande, × 3 pour l'énorme), à revoir sur les premiers essais.
- **Technique** : la projection et la pose des cavaliers sont dans `prototype-web/mission-iso.js` ; les images des
  pions et des socles sortent des masters de Chatty par `scripts/build-pions.js` (`prototype-web/assets/pions/`).
  Les pictos d'état : les masters de Chatty en WebP sans perte, pixels identiques (`prototype-web/assets/pions/etats/`).
- **Pion caché, au sol ou glissé** (Idan, 2026-12-27 : « Socle qui marche pas lorsqu'un allié est caché ») : leur
  transparence va sur les pièces du pion (ombre, écu, socle), jamais sur le pion entier, qui perdrait sa 3D (l'écu se
  coucherait sur le plateau).

### Chargement, placement et caméra (Idan, 2026-12-27)

- **Chargement** : « commencer à calculer avant que ça charge […] avec une barre de chargement ». En vue ISO, la carte
  reste cachée sous une barre tant que le sol peint et toutes ses images (décors, maisons, arêtes, pions) ne sont pas
  prêts ; la bannière de phase et la fenêtre du premier tour attendent la fin. Le sol et les décors se préparent déjà
  pendant le récit de l'éclaireur. Au bout de 15 secondes, la carte s'affiche quand même.
- **Placement** : « on voit pas les limites d'où on peut se placer ». Hors de la bande de déploiement, les cases
  s'assombrissent, qu'un homme soit choisi ou non, dans les deux vues.
- **Caméra** : « Au chargement de la carte », elle zoome sur celui de nos hommes qui jouera le premier ; l'assaut lancé,
  elle repart sur celui qui joue.
- **Modes** : un second clic sur le bouton du mode choisi (Attaquer à distance, Se déplacer…) l'annule (« je ne peux
  pas dé-cliquer »).

### Le cadre du combat, à refaire (Idan, 2026-12-27)

- Idan : « tout le cadre du moteur est à refaire (aussi bien dans le fond et la forme) et je voudrais dans tous les cas
  que le plateau soit à 100% en hauteur et largeur (avec des menus flottants par dessus ou semi-transparent, mais là,
  on perd trop de place) ».
- Le plateau prend tout l'écran ; les panneaux du combat (tour, combattant, sorts, journal…) flottent par-dessus ou
  sont semi-transparents. Le contenu et la forme de ces panneaux sont à revoir avec Idan : un chantier à part, après
  les décors.

## 6 — Formats

- **Masters** : PNG transparents (fond détouré), dans `assets-src/` ; le jeu les convertit en WebP.
- **Noms de fichiers** sans accents ni espaces (Hostinger).
- Les pions des mercenaires sont dans `assets-src/Pions/mercenaires/` ; le dossier des décors reste à fixer (doc 22).

## 7 — Limites

- **La caméra est figée** : ces images ne valent que pour l'angle B. Changer d'angle oblige à les redessiner.
- **À 19°, ce qui est devant cache ce qui est derrière** : un pion ou un décor haut pourra devenir transparent quand il
  en cache un autre (à régler dans le jeu).
- La logique du combat ne lit aucune de ces images : elles ne servent qu'à l'affichage.
