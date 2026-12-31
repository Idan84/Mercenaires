# Personnage & compétences

Ce qui décrit un mercenaire après sa génération : **caractéristiques fondamentales → états temporaires → valeurs
dérivées** ; résistances, identité, morphologie et attributs cachés restent à part des valeurs calculées.

Données : `data/reference/skills.json` (compétences et fiches d'armes : maîtrise, dés et puissances de blessure, Prise
`1 main / 2 mains / Au choix`, malus vitesse, portée, cadence, recharge, contre-charge, zone, bonus de charge) et
`characteristics.json`. Idée non développée : les [titres
acquis](https://github.com/Idan84/Mercenaires/blob/main/archive/notion-export/Priv%C3%A9%20et%20partag%C3%A9/Jeu%20de%20Mercenaires/02%20%E2%80%94%20Personnage%20%26%20comp%C3%A9tences/Titres%20acquis%203eac799da3d181b58ccceb1fbb60d42f.md)
(archive Notion). Voir aussi les docs 08 (progression), 09 (réputation) et 12 (magie).

## Identité descriptive / cosmétique

**Nom**, **Âge**, **Taille**, **Corpulence** et **Biographie courte** n'entrent dans aucune formule. Ils sont générés
**après** le profil mécanique, pour s'en inspirer sans boucle : une grande Force peut rendre une grande taille plus
probable, jamais l'inverse. La biographie est drôle et marquée (doc 15).

## Génération V1 — Camp, compétences de terrain et styles martiaux

### Camp

**Médecine** et la catégorie **Artisanat** appartiennent au domaine **Camp** :

`Valeur = (1 + (Charisme + Intelligence) / 100) × 6D6`

Sous-compétences d'Artisanat (Forge, Alchimie, Couture…) :

`Sous-compétence Artisanat = (1 + (Dextérité + Intelligence) / 100) × 6D6`

### Martial — compétences dérivées

L'**Agilité** du design est la caractéristique **Dextérité**.

- **Pièges** = `Moyenne(Intelligence, Perception) × Rand(0,8 ; 1,2) × 0,5`
- **Discrétion** = `Moyenne(Dextérité, Perception, Esquive) × Rand(0,8 ; 1,2) × 0,5`
- **Combat à deux armes** = `Max(arme de mêlée utilisable à 1 main) × Rand(0,8 ; 1,2)`
- **Combat à une main** = `Max(arme de mêlée utilisable à 1 main) × Rand(0,8 ; 1,2)` (Idan, 2026-11-02 ; effet : doc 04)
- **Combat à deux mains** = `Max(arme de mêlée utilisable à 2 mains) × Rand(0,8 ; 1,2)`
- **Combat à mains nues** : **désactivé** (Idan, 2026-11-02 : rien ne s'en sert en combat ; à reprendre avec un
  équipement et de vraies techniques) : ni tiré ni affiché. Ancienne formule : `Moyenne(Force, Dextérité) × Rand(0,8 ;
  1,2) × 0,5`.
- **Armes naturelles** : **retirées des mercenaires** (Idan, 2026-11-02) ; seules les créatures invoquées les gardent
  (griffes, crocs).

Le facteur **× 0,5** ramène Pièges et Discrétion, tirés des caractéristiques (≈ 60 en moyenne), à l'échelle des armes
(1D20 / 2D20) (Idan, 2026-10-21).

Pour les styles à une / deux mains, les armes à distance et les boucliers sont exclus. Une arme **Au choix** compte dans
les deux calculs.

### Armes de prédilection

Après tous les modificateurs, chaque mercenaire reçoit trois armes de prédilection : **Une main**, **Deux mains**,
**Distance**. Dans chaque famille, l'arme au plus haut `ScorePredilection = MaîtriseCatégorieMartiale +
MaîtriseArmePrécise`. Elle s'affiche sur la fiche et peut guider l'équipement initial.

## Aptitudes binaires V1

Elles valent **vrai / faux**, hors des maîtrises numériques.

### Physiologie

**Vision nocturne** (automatique) si au moins une condition : cultures Elfes noirs, Gobelins des cavernes, Gnomes des
cavernes, Reptiliens des marécages, Tribus des forêts anciennes ; ascendance Sang de démon. Aucun peuple entier ne l'a.

**Vol** : à la création pour le sang féerique, le sang divin et le sang de dragon bâtard ; règles en combat : doc 04 (« Capacités de terrain »).

**Immortel** (Idan, 2026-12-24) : réservée aux **personnages spéciaux de campagne**, jamais tirée à la génération
(`binary-aptitude-grants.json`, `disabled`) ; Cruxor Limortel l'a (doc 11). Il **réussit tous ses jets de mort en
mission**, même relevé en zombie ; **ses blessures durent deux fois plus longtemps** (constante
`aptitude.immortel.wound_factor`, 2 ; en mission, à la Cave, au Défi et à la mutinerie). Hors mission, il peut mourir.
Son tag : Immortel (doc 20). Code : `mission-end.js` (`immortalTraits`).

### Martial

#### Empoisonnement des armes

Somme des bonus en **points de pourcentage**, bornée de 0 à 100 %, puis jet. Les bonus se cumulent.

- Origine Hors-la-loi : +25 pp
- Elfes noirs : +45 pp ; Reptiliens des marécages : +30 pp ; Tribus de la jungle : +25 pp ; Gobelins des cavernes :
  +20 pp ; Reptiliens des cités-temples : +10 pp

### Ports d'armure

Les chances se cumulent en points de pourcentage.

| Origine ou culture | Légère | Intermédiaire | Lourde |
|---|---:|---:|---:|
| Soldat / Guerrier / Combattant | +90 | +55 | +15 |
| Noble | +20 | +10 | +10 |
| Orcs noirs | +25 | +30 | +30 |
| Nains des montagnes | +25 | +35 | +40 |
| Empire de la nuit blanche | +15 | +20 | +25 |
| Tribus nordiques | +15 | +20 | +20 |
| Ogres des cités humaines | +10 | +15 | +15 |

### Profil magique et armures

Après la génération finale des écoles de magie :

- si **aucune école ne dépasse 25** : +50 pp légère, +30 pp intermédiaire, +20 pp lourde ;
- si **au moins une école dépasse 37,5** : chaque probabilité finale de port × `0,8` (malus relatif, pas −20 points).

Probabilité finale plafonnée à 100 %.

### Hiérarchie des ports

Port lourde ⇒ intermédiaire ⇒ légère. Les trois jets peuvent être faits, puis la hiérarchie s'applique au résultat.

### Sans le port, pas d'armure

Idan, 2026-11-03 : « le mercenaire ne devrait pas pouvoir l'équiper du tout ». Une armure demande le port de son type (ou
d'un plus lourd) ; les Vêtements, rien. L'Intendance ne la propose pas ; il peut la garder dans son inventaire, sans la
porter. Recrues et ennemis partent avec une armure qu'ils savent porter.

### Magie en armure

Compétence martiale de 0 à l'infini, tirée à la fin de la création : **2D6** pour un nain, **1** pour tous les autres,
ennemis compris (Idan, 2026-11-09). Elle retire la moitié de sa valeur au malus magique de l'armure, du bouclier et du
casque (doc 12) et gagne 80 XP par sort raté tant que l'équipement gêne (doc 08). Fiche : onglet Magie.

## Fiche : la valeur des armes (Idan, 2026-11-23)

« Le problème, c'est un problème de lecture […] on touche à rien, mais on affiche uniquement l'arme avec la valeur
arme+cat. » Les règles ne changent pas : la catégorie et l'arme restent deux compétences, additionnées au combat
(doc 04). Sur la fiche (onglet Compétences) :

- une arme montre sa valeur au combat, **arme + catégorie** ; un bouclier, bouclier + Boucliers ;
- une catégorie d'armes montre la valeur de sa **meilleure arme** et, dans sa fenêtre, plus de valeur à elle ;
- les styles (une main, deux mains, deux armes, Boucliers) gardent leur valeur.

Une arme jamais pratiquée montre **1** (arme 1 + catégorie 0 : doc 02, « Compétences non pratiquées », Idan,
2026-11-23) ; une perte d'XP ne fait pas descendre une compétence sous 1 (doc 08).

## Fiche : la valeur des métiers et des familles d'animaux (Idan, 2026-12-31)

« Oui, on aligne. On fait comme pour les armes, on cache le chiffre, on le reporte dans la valeur affichée du métier et
on s'en servira certainement pour le bonheur. Idem pour compagnon animal. Mais c'est vrai que ces chiffres de catégories
sont confus pour le joueur et ça fera deux chiffres en moins sur la fiche mercenaire ! » Partout où le joueur les voit
(la fiche, l'Évolution, l'En bref, la Grange, « Classer par ») :

- un métier montre **métier + Artisanat**, la valeur des ateliers (doc 11) ;
- une famille d'animaux montre **famille + Compagnon animal**, la valeur du cavalier au combat (doc 04) ; le Chapeau du
  dresseur y ajoute son pourcentage, pour chacune des neuf familles (doc 05, Idan, 2026-12-31) ;
- Artisanat et Compagnon animal restent deux compétences, avec leur valeur et leur XP, mais la fiche ne montre plus leur
  chiffre ; leur valeur servira sans doute au bonheur.

Les deux montent jusqu'à 200 : le bord de la roue des métiers (onglet Camp) est 200, comme pour une arme. Les règles ne
changent pas. Les postes et les salles montrent la même valeur que la fiche (Idan, 2026-12-31 : « faut changé ! ») :
une famille ou un métier avec sa catégorie ; une catégorie cachée (Compagnon animal pour le Dresseur, une catégorie
d'armes pour une salle du Ludus ou du Cercle) montre sa meilleure famille, sa meilleure arme (ui.js, shownNamedValue).
Codé : `game-core/skill-categories.js` (lu par `lumber.js` et `progress-history.js`) ;
fiche : `ui.js` (`shownSkillValue`), `full-sheet-ui.js` (`ficheCamp`, `ficheMonture`).

## Fiche : onglet Compétences, le style de combat (Idan, 2026-12-20)

« L'objectif ici va être de pouvoir déterminer en un clin d'œil, comment on l'équipe, quels sont ses points forts et ses
points faibles, le positionner par rapport aux autres, voir là où il doit progresser. » Beaucoup de tiroirs. Les
compétences animales vont dans l'onglet Compagnon. Première ligne : son **style de combat**, puis son **arme
préférée**, qui découle du style.

- **Sa nature, pas son équipement** (« ici on ne se base pas sur les mêmes calculs que les tags qui prend en compte
  l'équipement. Ici, c'est sa nature ») : chaque matin, le domaine est recalculé **comme à la naissance** (doc 02,
  « Domaine du mercenaire » : les scores Corps à corps, Distance et Magie, et le sort qui pousse vers Mage), avec ses
  valeurs du jour ; « ça n'a d'impact que dans l'onglet compétences » : le domaine du jeu, l'anneau du combat et le
  titre ne changent pas.
- **Trois branches** : **Magicien**, **Tireur**, **Guerrier**. Le Guerrier : léger, sans mot (intermédiaire) ou lourd ;
  à deux armes, à deux mains, au bouclier, ou à une main (« il peut avec certaines armes taper à deux mains ou à une »).
  Une armure qu'il ne sait pas porter ne compte pas, et la fiche n'en dit rien ici : les conseils iront dans une case de
  l'écran (« C'est pas un onglet conseil, ça va être une case / partie de l'écran »).

### La branche Magie

- **Un nom par école**, au masculin pour tous (les noms du doc 19) : Feu **Pyromancien**, Eau **Hydromancien**, Foudre
  **Mage de Foudre**, Vie **Mage de Vie**, Transmutation **Transmutateur**, Télékinésie **Télékinésiste**, Illusion
  **Illusionniste**, Nécromancie **Nécromancien**, Invocation **Invocateur**. Moins précis que l'onglet Magie, c'est
  voulu.
- **L'école** : la plus haute parmi celles où il a au moins un sort qui compte ; à égalité, celle où il en a le plus.
- **Un sort qui compte** : les garde-fous des tags (réussite, mana), mais « ce qui compte ici, ce ne sont pas les
  compétence, mais le potentiel ! Nos garde fous sont bons mais attention ». Pour l'instant, la formule de la naissance
  et les garde-fous des tags restent tels quels (« On touche pas pour l'instant, on verra en test »).
- **L'armure** (« Garder cette mesure ») : pour chaque armure qu'il sait porter, les sorts qu'il réussit avant de
  tomber, soit la réussite moyenne de ses sorts (avec la gêne qui reste après Magie en armure) divisée par les dégâts
  qu'il prend par attaque (toucher × dégâts, formules du combat), face aux vrais ennemis du jeu de niveau
  normal, vétéran et élite (enemy-archetypes.json) : de mêlée s'il a un sort de contact (portée 1 sur un ennemi ou une
  case, ou une arme enchantée), de tir sinon. La meilleure armure gagne.
- **Mesure** (2026-12-20 ; 200 mages du générateur, 132 ennemis) : sans armure, il prend moins de dégâts au-dessus de
  **80 d'Esquive** face à la mêlée, **85** face au tir, de normal à élite (les novices font exception : l'armure gagne
  toujours) ; les armures légères et intermédiaires n'évitent presque aucun dégât à un mage (l'Esquive et la Vitesse
  perdues coûtent autant que leur protection), les écailles 2 à 5 %, les plates 7 à 15 % ; une armure vaut le coup tant
  qu'elle lui fait perdre une moins grande part de ses réussites qu'elle ne lui évite de dégâts. Sur la fiche, presque
  toujours un mage sans armure ; en armure lourde avec environ 70 de Magie en armure (plates) ou 20 (écailles), sous 80
  d'Esquive.
- **L'arme préférée du mage** : jamais une arme de tir (elle n'apporte rien à sa magie et il frappe déjà de loin).
- **Mage de contact** (« On fait la règle 1, mais on donne un coefficient de boost au baton et aux armes de l'école. On
  peut faire arbitrairement 30% en plus pour les armes "magiques" ») : sa meilleure arme de contact, à la valeur de la
  fiche (arme + catégorie), les armes magiques comptant **30 % de plus** : les bâtons (long : Puissance magique ; court
  : Réserve de mana) et l'arme de son école (Feu : épée à deux mains ; Eau : trident ; Foudre : marteau de guerre ;
  Invocation et Nécromancie : le fouet, pour le Charisme qui tient ses invocations et renforce ses morts relevés).
- **Mage à distance** (« Valider, mesure la durée ») : **deux bâtons courts** (+5 % de Réserve de mana chacun au niveau
  1 : des sorts en plus quand il tombe à sec), sauf si son mana tient tout un combat : sa Réserve divisée par le coût
  moyen de ses sorts, **au moins 8 sorts** (« c'est arbitraire, mais ça me semble plus juste parce qu'il peut être hors
  de portée, ne pas avoir de sort utile à ce moment-là etc. ») : alors le **bâton long** (+5 % d'effet sur chaque sort).
  Au niveau 1, les autres armes rapportent moins (trident : +3 % d'effet et +0,5 point de réussite ; épée à deux mains
  et marteau de guerre, moins ; fouet : 1 à 2 points pour garder une invocation).
- **Mesure** (2026-12-20) : une réserve pleine lui permet de lancer 4 sorts (médiane de 300 mages du générateur ; 2 pour
  les 10 % les plus faibles, 7 pour les 10 % les plus forts). Combat automatique, escouades de 5 recrues (1 mage, 1
  tireur, 3 au contact) contre les camps tirés par le jeu : au niveau 1 (29 victoires sur 40), **15 tours** de médiane
  (9 à 27) ; aux niveaux 2 à 4, les recrues perdent presque toujours (8 à 11 tours). Le combat automatique fait peu
  lancer nos mages (il écarte les sorts sous 40 % de réussite et ne soigne pas) : il donne la durée, pas leur rythme.
- **Mesure** (2026-12-20 ; un mage de l'Eau du générateur, face aux ennemis de mêlée normal à élite) : le trident T1 lui
  donne +0,5 point de réussite et +3 % d'effet (T4 : +2 points, +11 %) ; au contact, sans l'avoir jamais pratiqué, 8
  dégâts par coup, contre 16 à la hache de guerre (Haches 38) et 26 (Haches 80). On regarde sa nature : les armes se
  comparent au niveau 1.

### La branche Tireur

- **Son arme, son nom** (« On part sur A ») : sa meilleure arme de tir à la valeur de la fiche (arme + catégorie), comme
  le mage de contact ; elle donne son nom (doc 19) : Archer, Arbalétrier, Frondeur, Souffleur de dards, Arquebusier,
  Tireur au tromblon, Canonnier, Pistolier.
- **Mesure** (2026-12-20 ; 150 tireurs du générateur, armes au niveau 1, à mi-portée, contre les vrais ennemis normal à
  élite) : choisie par les dégâts par tour, l'arme serait presque toujours l'arbalète (101 sur 150), puis le canon à
  main (38) et l'arquebuse (11), jamais l'arc, la fronde ni la sarbacane ; un archer à 113 à l'arc fait 18,9 dégâts par
  tour, 27,4 à l'arbalète où il n'a que 81 (l'arbalète fait 1D10, l'arc 1D6, la fronde 1D4, toutes en rafale). Par la
  valeur de la fiche : arc 52, arbalète 41, arquebuse 20, fronde 11, canon 10, pistolet 9, sarbacane 5, tromblon 2. À
  regarder plus tard : l'équilibre de l'arc et de la fronde.
- **Le pistolet** (« Garde le pistolier ») : un seul. Deux pistolets font moins bien qu'un (2026-12-20, 150 tireurs,
  médiane : 14,4 dégâts par tour avec un pistolet ; 9,0 avec deux sur un combat de 15 tours ; 17,0 si les deux tiraient
  à chaque tour ; 20,9 avec sa meilleure autre arme) : à deux armes, sa Dextérité baisse à chaque tir (Combat à deux
  armes), et une Action rapide ne recharge qu'une arme par tour (doc armes-a-feu-recharge-et-double-pistolet-v1). Seul,
  le pistolet tient : chez les 9 tireurs dont c'est la meilleure arme, il bat leur arme suivante 5 fois sur 9.
- **L'armure** (« On garde la discrétion ») : la mesure du mage, adaptée au tir : parmi les armures qu'il sait porter,
  celle qui donne le plus de dégâts faits pour les dégâts pris, face aux ennemis de tir normal à élite. Avec la
  Discrétion (doc 04, « Discrétion et camouflage ») : tant qu'il est caché, il ne prend rien et ses tirs sont des
  frappes dans le dos ; au début de chaque tour, 5 ennemis (un camp au niveau 1) tentent de le repérer, à la mi-portée
  de son arme, sur un combat de 15 tours (la durée mesurée) ; l'armure retire sa Discrétion comme son Esquive. Ni « Se
  cacher » ni les bonus de case.
- **Mesure** (2026-12-20 ; 120 tireurs du générateur) : l'armure ne lui retire presque rien au tir (−6 % en plates), les
  plates lui évitent environ 27 % des dégâts, les armures légères et intermédiaires presque rien. Avec ses ports (84
  tireurs sur 120 n'en ont aucun) : sans armure 103, plates 9, brigandine 7, gambison 1. Les recrues (Discrétion 20 à
  40, Perception des ennemis 61 en médiane) sont repérées dès le premier tour ; vers 100 de Discrétion, rester caché
  vaut plus que les plates (caché 73 % des tours sans armure, 18 % en plates) : sans armure.

### La branche Guerrier

- **Son style d'abord** (« Le style de combat. Il déterminera l'arme et pas l'inverse » ; « Oui, A ») : sa valeur de
  style la plus haute, celle que montre la fiche : Combat à deux armes, Combat à deux mains, Combat à une main,
  Boucliers.
- **Mesure** (2026-12-20 ; 150 guerriers du générateur) : par la valeur de style, deux armes 64, deux mains 47, bouclier
  34, une main 5. Par les dégâts faits pour les dégâts pris (chaque style avec sa meilleure arme, sans armure, contre
  les vrais ennemis de mêlée normal à élite), seulement le bouclier (71) et les deux mains (79) : le bouclier divise
  presque par deux les coups reçus, les deux mains frappent le plus fort, deux armes ne gagnent presque rien (la
  Dextérité baisse à deux armes) et une main n'apporte que +0,2 × sa valeur en Esquive. À regarder plus tard :
  l'équilibre de deux armes et d'une main.
- **Son arme** (« Valider les armes ») : la meilleure valeur de la fiche (arme + catégorie) parmi les armes que son
  style permet. Deux mains : une arme à deux mains ou « au choix » ; une main : une arme à une main ou « au choix »
  tenue d'une main ; bouclier : la meilleure arme à une main et son meilleur bouclier (écu, rondache, pavois ; bouclier
  + Boucliers) ; deux armes : la meilleure arme à une main, et en main secondaire sa meilleure arme légère pratiquée
  (malus de vitesse de base de 8 au plus), sinon la dague, la règle de l'équipement de départ (doc 05, « Main secondaire
  »).
- **Son armure** : la mesure du tireur, au contact : parmi les armures qu'il sait porter, celle qui donne le plus de
  dégâts faits pour les dégâts pris, avec son style et son arme, contre les vrais ennemis de mêlée normal à élite (le
  bouclier bloque, le saï pare).
- **Ce qu'on lit** : **Guerrier léger** (sans armure ou en armure légère : « J'avais même pas envisagé le sans armure !
  On va les mettre dans les légers »), **Guerrier** (intermédiaire), **Guerrier lourd**, puis son style : à deux armes,
  à deux mains, au bouclier, à une main.
- **Mesure** (2026-12-20 ; 150 guerriers du générateur) : 7 recrues de mêlée sur 10 n'ont aucun port d'armure (400
  recrues : 285 sans port, 40 léger, 35 intermédiaire, 40 lourd ; seule l'origine Soldat / Guerrier / Combattant en
  donne souvent) ; armure retenue : sans armure 118, plates 15, brigandine 14, cuir 3. L'armure ne lui retire presque
  rien en attaque (−1 %) ; les plates lui évitent environ 9 % des dégâts (deux mains, Esquive 64 : 48,7 sans armure,
  44,2 en plates), l'armure légère rien (49,2 en cuir). À regarder plus tard, avec l'arc et deux armes : l'armure légère
  sert à peu de chose, chez les mages, les tireurs et les guerriers.

### Ce qui est codé

- **L'équilibrage, plus tard** (Idan, 2026-12-20) : l'arc, « flèches magiques et enflammées » (doc 90) ; deux armes :
  « quand les armes magiques et les cristaux d'armes seront là, ça compensera je pense » ; une main : « c'est un peu
  logique cela dit ! ».
- **Le calcul** : game-core/combat-style.js (module pur ; le domaine de la naissance, chooseDomain, exporté par le
  générateur), refait à chaque fiche ; constantes fiche.style.* (formula-constants.json) ; textes :
  character-sheet-copy.json, competences ; les tireurs prennent le nom de leur arme (mercenary-titles.json, armes) ;
  deux armes pareilles : tavern-dialogue.json (« Deux bâtons courts »). Sur la fiche (« Code le calcul et intègre cette
  carte dans l'onglet avec une mise en page minimaliste. On va faire tout le contenu puis le design ») : en tête de
  l'onglet, deux cases, **Style de combat** et **Arme préférée** (bible : carte, bloc et rendu k-predilection).

### La liste et la roue (Idan, 2026-12-20)

Sous les deux cases du haut (« Je verrais bien une liste de grandes catégories à gauche et à droite une roue avec les
valeurs précises et comparées. Par exemple Lames longues, on clique et la roue avec les différentes lames longues
apparaît ») : à gauche, la liste ; un clic sur une ligne ouvre sa roue à droite, comme dans l'onglet Camp.

- **Les groupes de caractéristiques en tête** (« les groupes de caractéristiques doivent être en haut de la liste ») :
  Attaque (Force, Dextérité, Perception, Chance) ; Défense (PV, Constitution, Endurance, Esquive ; la Résistance
  physique est devenue trois résistances, dans Résistances, le 2026-12-24) ;
  Vitesse (Vitesse, Initiative, **Mouvement**, les cases parcourues par tour, pour une roue à trois axes) ; Moral
  (Courage, Volonté, Charisme, Intimidation) ; Magie (Puissance magique, Réserve de mana, Intelligence, comme dans
  l'onglet Magie) ; Résistances (Feu, Froid, Foudre, Poison : pas la Régénération, que seul le sang de troll donne) ;
  Protection (Tranchant, Perforant, Contondant, ceux de l'armure portée).
- **Puis** : les Styles de combat (Deux armes, Deux mains, Une main, Boucliers) ; les catégories d'armes, chacune avec
  ses armes ; les bâtons rejoignent les armes contondantes (« Le B me semble bien » : **Armes contondantes et bâtons**,
  six armes ; leur catégorie seule n'en a que deux, trop peu pour une roue) ; Discrétion et Pièges, avec la Perception
  (« Parfait pour la perception »).
- **Les valeurs** : celles de la fiche, équipement compris (la partie sert aussi à voir comment l'équiper ; seules les
  deux cases du haut regardent sa nature) ; une arme : l'arme plus sa catégorie. La roue : sa valeur, la moyenne de la
  compagnie, la bande entre le min et le max ; au survol, le détail des autres. Elle s'ouvre sur la catégorie de son
  arme préférée.
- **Son rang au survol** (Idan, 2026-12-22 : « Il manque au survol le rang dans la compagnie ») : sous la moyenne
  et l'étendue des autres, « Rang : 3e sur 14 », comme dans l'onglet Magie. Seuls les membres au-dessus de 1 sont
  classés, lui compris ; les ex aequo partagent leur rang. À 1, pas de rang.
- **Présentation V2** (Idan, 2026-12-21). Les lignes de `character-sheet-copy.json` (`competences.liste`) occupent le
  parchemin de gauche. Le cadran central sur métal montre le mercenaire en turquoise, la moyenne des autres en
  pointillés et leur étendue en hachures quand tous les axes ont une comparaison. Le bord
  de la roue : 100, une arme 200 (arme + catégorie), ou la plus haute valeur de la compagnie si elle va au-delà ; pour
  les PV et le Mouvement, qui n'ont pas d'échelle sur 100, la plus haute valeur de la compagnie. La ligne **Boucliers**
  (écu, rondache, pavois : bouclier + Boucliers) suit les catégories de corps à corps.

### Les autres cases de l'onglet (Idan, 2026-12-20)

La culture teinte le cuir du bandeau et la catégorie sélectionnée depuis `culture-colors.json` à chaque rendu.
Ces couleurs se règlent dans la Design Lab (Idan, 2026-12-26 : Charte → Couleurs des cultures) : une couleur par
culture, enregistrée sur Hostinger (`media/couleurs-cultures/actuel.json`, avec un historique ; deux onglets ne
s'écrasent pas), qui prime sur celle du dépôt au chargement du jeu. Le style du HUD de la culture se règle au même
endroit ([doc 16](/design/#doc=16-camp-calendar.md)).
Le cuir de chaque culture aussi (Idan, 2026-12-26 : « Taille du cuir. Voile sur le cuir. et couleur qui va teinter les
cuirs de la culture ») : sa taille (25 à 400 %) et son voile (une couleur et son opacité), enregistrés au même endroit
(« cuirs »). Tous les cuirs de la culture suivent une seule recette, celle de l'onglet Équipement (Idan, 2026-12-27 :
« On valide la methode » ; « On passe tout en mode couleur », `culture-cuirs.js`) : le centre du panneau de cuir rouge
du kit donne la lumière et le grain, la couleur de la culture posée en mode « color » à 94 % donne la teinte, le voile
se pose par-dessus. Une culture claire donne donc un cuir foncé de sa teinte ; si ça ne marche pas, une variante de
méthode ou de texture, comme pour le HUD. Par défaut : taille 100 % (le cuir à 160 % de la largeur du bloc), aucun
voile. Le jeu pose la recette et le réglage en variables CSS sur chaque bloc de la fiche complète et sur la fiche au
survol ; la bible garde une recette par défaut dans son CSS commun. Elle vaut pour l'En bref (équipement, période),
les Compétences (bandeau, catégorie choisie, ligne choisie), la Magie, la Monture, l'Historique, l'onglet actif, la
page de gauche d'Évolution (le registre sur la teinte posée sur un gris moyen) et les armes et la solde de la fiche au
survol. Le panneau de laiton de l'onglet Équipement la prend sur son seul cuir, sans la taille. Les cartouches du nom
gardent la texture de leur kit, sans la couleur (Idan, 2026-12-27 : « Les cartouches suivent la texture du kit »). La
barre des onglets reste brune.
La dorure reste indépendante. L’emblème central suit le style de combat. Les mages partagent le grimoire et
portent le picto de leur école sur les pages, avec la même couleur que dans Magie.
À droite, les ports d’armure et les aptitudes restent visibles jusqu’à l’ouverture du volet de l’intendant.
Le bouton indique le nombre de conseils disponibles et disparaît quand il n’y en a aucun.
Emblèmes et textures en webp (`assets/fiche/competences/`) ; les rendus dans la bible (k-predilection, k-liste,
k-aptitudes, k-conseils), la palette des écoles dans le CSS commun.

- **Aptitudes** (« C'est indispensable ») : ses ports d'armure, oui ou non ; ses aptitudes (Empoisonnement des armes,
  Vision nocturne, Vol) et ses capacités de terrain (déplacements aquatique et sylvain, respiration aquatique), au
  survol ce qu'elles donnent ; l'**aura du capitaine**, et celle d'un **lieutenant** (« c'est une case dans la
  partie 1 - 2 ») : ce que ses alliés à portée gagnent en Courage. Les **séquelles** y viendront plus tard.
- **Le détail de l'équipement**, « au survol sur la roue » : avec la moyenne et l'écart des autres, sa base, ce que
  chaque objet ajoute ou retire, le total ; la bulle s'ouvre vers le centre de la roue. Ni médiane ni rang : « la
  bulle suffit ».
- **Ouvrir la fiche du meilleur ou du moins bon** : « Je sais pas encore. On fera dans tous les cas des filtres et tri »
  dans la liste de tous les mercenaires ; puis « Non, c'est pas important » : retiré.
- **Les actions** (apprendre un port d'armure, l'empoisonnement, la salle du capitaine) : « Non, tout part dans
  Discuter ». Le capitaine n'a pas de bouton Discuter : sa salle se choisit depuis les cartes des bâtiments (« Oui, on
  garde ça »).
- **Le compagnon animal** (ses 9 familles : équidés, canidés, rapaces, félins, dragons…) : onglet Compagnon ; chaque
  famille avec Compagnon animal (« Fiche : la valeur des métiers et des familles d'animaux »).
- **Les conseils de l'intendant** (« très bien, un peu comme Magie » ; pas d'intendant, pas de conseils) :
  - **Armure** : « Il serait meilleur en armure lourde s'il l'apprenait. » La mesure de son style (plus haut), sur
    toutes les armures : la meilleure, si c'est une armure qu'il ne sait pas porter, d'un autre type ; l'Académie de la
    survie si elle est construite. Presque tous les guerriers qui ne portent pas la lourde l'ont : les plates restent la
    seule vraie protection.
  - **Arme** : son arme préférée, s'il ne l'a pas en main, seulement si on peut l'avoir (Intendance : le stock ;
    Marchand : celui du jour).
  - **Point faible** : son moins bon rang sous le milieu de la compagnie, parmi son style, la catégorie de son arme
    préférée, l'Attaque et la Défense ; les objets qui le servent (deux au plus, seulement ceux qu'on peut avoir) et la
    salle construite qui l'entraîne ; rien de tout cela : pas de conseil.
- **Codé** : full-sheet-ui.js (ficheAptitudes, ficheConseilsCompetences, ficheDetailEquipement) ; combat-style.js
  (armure.ideale) ; bible : cartes, blocs et rendus k-aptitudes et k-conseils, le rendu k-liste (la bulle).

## Fiche : onglets Camp et Historique (Idan, 2026-10-24)

- **Camp** : Transmission du savoir, Intendance, Médecine, et l'Artisanat avec ses huit métiers (métier + Artisanat,
  Artisanat sans chiffre depuis le 2026-12-31), du meilleur au moins bon ; en tête, le point fort au camp et le
  meilleur métier.
- **Historique** : compteurs (jours dans la compagnie, missions, adversaires abattus par ses coups, retours blessé,
  coups encaissés, coups critiques) et journal daté, du plus récent au plus ancien : arrivée (fondation, escouade de
  départ, contrat), retours de mission (adversaires abattus, blessure et convalescence), échanges d'équipement
  (acceptés ou refusés).
- **Flèches ‹ ›** à côté du nom (et flèches du clavier) : mercenaire précédent ou suivant, dans l'ordre de « Mes
  mercenaires », capitaine en tête (Idan, 2026-10-24).
