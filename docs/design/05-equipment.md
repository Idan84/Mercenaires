# 04 — Équipement

Les **multiplicateurs du tier** sont communs à tous les objets ; résistances, malus de mobilité et altération magique
sont portés par chaque type d’armure. Données : `data/reference/item-tiers.json`, `base-armors.json`, `weapons.json`.

## Règles d'équipement actives

- **Tier** : son multiplicateur bonus sur les valeurs positives, son multiplicateur malus sur les handicaps, malus
  vitesse d’arme compris (« Tier », ci-dessous).
- Prise et bonus `1 main / 2 mains / Au choix` : [Prise d'arme et mode deux mains V1](/design/#doc=formulas/prise-d-arme-et-mode-deux-mains-v1.md) ;
  malus vitesse réel : [Malus vitesse arme effectif V1](/design/#doc=formulas/malus-vitesse-arme-effectif-v1.md).
- **La fronde se tient à deux mains** (Idan, 2026-10-25) : une main la fait tourner, l’autre recharge ; ni bouclier ni
  arme en main secondaire.

## Portée, tir et charge

- Mêlée sans portée explicite : **1–1** ; armes d’hast : **1–2**, et elles peuvent contre-charger.
- Cadence `Répétable` (arc, arbalète, fronde, sarbacane) ou `Tir unique` (armes à feu).
- Le **Tromblon** est une attaque de zone ; sa géométrie viendra avec les attaques de zone.
- `Bonus charge base` : **1**, ou **2** pour les armes d’hast et les armes `2 mains`.

## Sets d'armes & armes à feu

- Deux sets ; **changer de set = 1 Action rapide** ([Permutation de set d'armes V1](/design/#doc=formulas/permutation-de-set-d-armes-v1.md)).
- Épée + pistolet ou deux pistolets : combat à deux armes (inerties cumulées, une attaque de base par arme utilisable).
- **Recharger une arme à feu = 1 Action rapide** ; déchargée, elle est indisponible sans gêner l’autre arme du set
  ([Armes à feu — recharge et double pistolet V1](/design/#doc=formulas/armes-a-feu-recharge-et-double-pistolet-v1.md)).

## Boucliers

- Même jet de blocage au **CAC et contre les projectiles physiques**, Frappe dans le dos comprise : un jet de sauvegarde
  après un Toucher réussi ([Blocage bouclier physique V1](/design/#doc=formulas/blocage-bouclier-physique-v1.md)).
- Pas des armures ; leur propre **malus de vitesse**.
- **Altération magique** (Idan, 2026-11-09) : Rondache **10**, Écu **15**, Pavois **20**, × le malus du tier,
  seulement pour le bouclier du set actif ; elle se retire de la réussite des sorts avec celle de l’armure et du casque
  (doc 12, « Magie en armure »).

## Équipement de départ — V1 active

Un mercenaire généré reçoit du **matériel personnel persistant** : chaque objet a un seul propriétaire, lui. Le joueur
ne le déplace pas librement : voir « Échanges d’équipement ».

### Slots canoniques

- Casque / Chapeau ; Amulette ; Armure ; Gants ; Ceinturon ; Culotte ; Bottes ; Cape ;
- **6 bagues** ;
- **2 sets d’armes** (arme principale + main secondaire) ;
- **4 équipements de ceinture** (potions, consommables, petits objets actifs) ;
- **1 Monture / Animal de combat**.

À la création, seuls l’**armure**, le **set d’armes 1** (arme principale, parfois la main secondaire) et éventuellement le
**set d’armes 2** sont remplis. Les autres slots restent vides.

### Profil temporaire d’équipement

Trois scores non persistants orientent le matériel initial :

- `CAC = 0,6 × (meilleure arme CAC / 2) + 0,4 × moyenne(Force, Dextérité, Endurance, Courage)` ;
- `Distance = 0,6 × (meilleure arme Distance / 2) + 0,4 × moyenne(Dextérité, Perception, Vitesse)` ;
- `Magie = 0,6 × meilleure école + 0,4 × moyenne(Intelligence, Puissance magique, Réserve de mana)` (école déjà à
  l’échelle d’une arme, doc 02).

Meilleure arme : `Maîtrise catégorie + Maîtrise arme précise`. Un profil Magie reçoit pour l’instant sa meilleure arme
réelle.

### Arme secondaire

**50 % de chance**, dans le set 2 : la meilleure arme Distance si la principale est CAC, et inversement. Seulement une
arme **pratiquée** (au-dessus de 1).

### Main secondaire (Idan, 2026-11-04)

Seulement avec une arme principale de **corps à corps à une main** (« 1 main » ou « Au choix ») :

- **Boucliers ≥ 50** : le bouclier qu’il maîtrise le mieux (Écu, Rondache ou Pavois ; même score que les armes) ;
- **Combat à deux armes ≥ 50** : sa meilleure **arme légère** pratiquée (au-dessus de 1), sinon la **Dague**. Arme
  légère : malus de vitesse de base ≤ 8 (Dague, Sai, Fouet, Bâton court, Kukri, Épée courte, Nunchaku, Estoc,
  Hachette) ;
- les deux : la meilleure des deux compétences décide (à égalité, le bouclier) ;
- même table de tier, tirée en dernier (après la fiole) ; capitaine compris.

### Armure

Une armure au hasard dans la catégorie la plus lourde qu’il sait porter : **Lourde → Intermédiaire → Légère →
Vêtement** (catégorie propre, sans aptitude). **Sans le port, pas d’armure** (doc 03, « Sans le port, pas d’armure »).

Ce que fait l’armure (Idan, 2026-12-24) : elle ajoute ses valeurs aux résistances du porteur, type par type, en %
(base-armors.json ; tier compris). Ses valeurs physiques sont 40 % des anciennes (plates : 36 tranchant,
28 perforant, 15 contondant) ; ses valeurs élémentaires ne changent pas. Un critique au Toucher l’ignore, un coup dans
le dos n’en compte que la moitié ; ses malus comptent toujours. Elle donne aussi un **malus de Dextérité**, les mêmes
points que son malus d’Esquive (« on met le malus de dextérité partout »). Voir
[Dégâts et résistances V2](/design/#doc=formulas/degats-et-resistances-v2.md).

### Tier

Chaque objet tire son tier **indépendamment**, selon la réputation personnelle du mercenaire (interpolation linéaire) :

| Réputation | T1 | T2 | T3 |
|---:|---:|---:|---:|
| 0 | 90 % | 9 % | 1 % |
| 100 | 82 % | 16 % | 2 % |
| 200 | 65 % | 30 % | 5 % |
| 300 | 45 % | 40 % | 15 % |
| 400+ | 25 % | 45 % | 30 % |

**Le tier et son nom** (Idan, 2026-11-01 ; 2026-12-28 : « En fait Tier et qualité, c'est la même chose » ; « C'est juste
un nom ») : **T1 Usée**, **T2 Correcte**, **T3 De bonne facture**, **T4 De luxe** (`item-tiers.json`). Le tier multiplie
les valeurs bénéfiques de l’objet (T1 × 0,8, T2 × 1, T3 × 1,2, T4 × 1,4) et ses malus (T1 × 1,2, T2 × 1, T3 × 0,8, T4
× 0,6). Une potion, un manuel ou une monture n’en ont pas (une potion a ses propres tiers : Potions et
fioles). T5, T6 et les cristaux sur les armes viendront.

**Le joueur ne voit jamais le tier** (Idan, 2026-10-30) : un **cadre de couleur** dit son nom, et un **nom public**
subtil, drôle et décalé dit le niveau (« Pétoire rafistolée » pour une arquebuse T1 ; `item-titles.json`), avec le nom de
base en petit quand il diffère.

**Piste (rien de décidé)** : des tiers jusqu’au **T6** au moins, et des **cristaux** qui ajoutent des caractéristiques à
tous les objets, proche des matérias de Final Fantasy VII.

### Valeur d’un objet (Idan, 2026-10-24)

**Valeur cachée en PO = prix de base × multiplicateur du tier × 1,2 par emplacement de gemme**, arrondie ; elle sert aux
marchands (prix : doc 18).

- **Prix de base** (colonne `prix_base`) :
  - armes : 40 + 10 × dégât maximal, × 1,5 pour les armes à feu, arrondi à 5 (Dague 80, Épée longue 120, Épée à deux
    mains 200, Pistolet 180, Arquebuse 240) ;
  - armures : Vêtements 20, Gambison 60, Armure de cuir 90, Cuir renforcé 160, Brigandine 220, Cotte de mailles 260,
    Armure d’écailles 380, Armure de plates 600 ;
  - bottes, ceintures, capes, gants, culottes, casques et chapeaux 100 ; amulettes et bagues 150.
- **Tier** : T1 × 0,6, T2 × 3, T3 × 12, T4 × 62,5 (Idan, 2026-12-28 : un seul multiplicateur par tier, les valeurs
  d’avant inchangées).
- **Emplacements de gemme** : × 1,2 chacun, multipliés (3 emplacements : × 1,728) ; ci-dessous, « Gemmes magiques ».

Épée longue : T1 72 PO, T2 360, T3 1 440, T4 7 500. Sans prix de base, pas de
valeur.

### Matière d’un objet (Idan, 2026-12-28)

**Une matière cachée par objet** (« une propriété unique (non-visible) sur chaque item du jeu » ; « C'est la même
propriété du T1 au T4 ») : Métal, Tissu, Bois, Cuir, Bijoux ou Poudre (« Arme à feu, c'est le 6 que j'avais oublié !
Poudre ! »). Elle suit la grande famille de l'objet, pas son image (« C'est pas tant les images que les grandes
familles ») ; rien ne l'affiche ni ne s'en sert encore.

- **Métal** : lames, haches, armes contondantes (sauf la massue), fléau d'armes, armes d'hast, Écu et Pavois ; armure
  de plates, armure d'écailles, cotte de mailles ; casque.
- **Bois** : arc, arbalète, sarbacane, bâtons, massue, nunchaku, Rondache.
- **Cuir** : fouet, fronde ; armure de cuir, cuir renforcé, brigandine ; bottes, ceintures, gants.
- **Tissu** : vêtements, gambison ; chapeaux, capes, culottes.
- **Bijoux** : amulettes, bagues.
- **Poudre** : armes à feu.

Les potions, les manuels et les montures n'en ont pas (à confirmer).

### Gemmes magiques : les emplacements (Idan, 2026-12-24)

« Gemmes magiques. (Système proche de FF7). Aléatoire à la création d’un équipement. » D’abord les emplacements :

- **Nombre = tier de l’objet ; une fois sur deux, ± 1D3** (pile ou face pour le signe ; « 1 fois sur 2 »), **jamais
  moins de 0** (« 0 possible »). Un T2 : 2 emplacements la moitié du temps, sinon de 0 à 5.
- **Tous les objets à tier** : armes et boucliers, armures, casques, accessoires (bagues, amulettes, capes, gants,
  bottes, ceinturons, culottes). Ni potions, ni manuels, ni montures.
- **Liés deux à deux** : le 1er avec le 2e, le 3e avec le 4e ; un nombre impair laisse le dernier seul.
- **Valeur** : × 1,2 par emplacement, multiplié (« Se multiplie »).
- Tirés à la création de l’objet (recrues, coffres, marchands, stock de départ) ; un objet créé puis mis à un autre tier
  (coffre, marchand) les tire pour ce tier.
- **Sur la carte de l’objet** : de petites cases vides, les paires reliées par une barrette (Idan : « faut aussi faire
  des petites cases vides sur la fiche de l'equipement »).
- Constantes `gems.slots.*` (`formula-constants.json`) ; code : `gems.js`, `mercenary-generator.js`, `item-value.js`,
  `item-card.js`.

### Gemmes magiques : les effets (Idan, 2026-12-24 ; en cours)

- **Trois tailles** : Petite gemme × 0,5, Gemme × 1, Puissante gemme × 2 (par défaut).
- **L’effet dépend de l’équipement où elle est sertie** : arme de corps à corps, de tir, à feu, bouclier, armure,
  casque, cape, amulette, gants, ceinturon, culotte, bottes, bague. Le tableau d’Idan (artefact « Gemmes magiques »)
  donne l’effet × 1 de chaque gemme dans chacun ; certaines sont fourbes.
- **Le joueur n’en sait presque rien** : « On n’indique rien ou très peu de choses au joueur. C’est une partie qu’il
  doit découvrir. »
- **Elles s’ajoutent à la magie propre de l’objet** (un trident et sa magie de l’Eau) : elles ne la changent pas.
- **« +X % de résistance »** : X % de sa résistance actuelle (Idan : « Sinon, c’est trop puissant »).
- **Une gemme élémentaire ajoute un choix, elle ne transforme pas** (Idan, 2026-12-24 : « On passe à "ajoute un
  choix" ») : l’arme garde ses types et gagne le feu (le froid, la foudre) ; l’Intelligence choisit à chaque
  coup (doc 04 ; formule « Sélection du type de dégâts par Intelligence »).
- **La taille ne change que les pourcentages** : le choix ajouté reste entier ; une petite gemme de Feu sur une arme
  donne +5 % et ajoute le feu.
- **Plusieurs gemmes identiques sur un objet** : les pourcentages s’additionnent ; un choix ajouté compte une fois.
- **Gants** : un choix ajouté vaut pour les deux armes, dans les deux sets.
- À venir : comment obtenir, sertir, fusionner et retirer les gemmes ; puis les combos secrets des emplacements liés.

### Carte d’objet (Idan, 2026-10-24)

Au survol, une carte de jeu : l’image dans le cadre du tier, un **titre selon le tier** (Vieille lance / Lance basique /
Lance de guerrier / Lance luxueuse) et les **effets réels**, tier compris, tels que le combat les applique.
Handicap d’une armure : Esquive, Vitesse, **Discrétion** et **Magie** (gêne aux sorts) ; un casque : Vitesse et
**Magie**, × le malus de son tier (Idan, 2026-12-21 : « Ajoute ce qu’il manque sur les
cartes d’objets »).

### L’onglet Équipement de la fiche complète (Idan, 2026-12-21)

« Intègre cet onglet au jeu », après trois maquettes. Pas de phrase à l’écran (« Faut virer le phrasé ») : des titres
courts et des chiffres.

- **À gauche, la tenue** (Chatty, 2026-12-22 ; Idan : « Remplacer la silhouette ») : plus de silhouette ; les 23
  emplacements sur le cuir teinté de sa culture : Tenue (tête, armure, cape, amulette, gants, ceinturon, culotte,
  bottes), Bagues (6, rondes), Set 1 et Set 2 avec le bouton ⇄ pour les permuter, Ceinture (4 fioles) et Monture. Une
  arme à deux mains se voit aussi, estompée, dans la main secondaire. Un clic sur une case : retirer, troquer, donner,
  réaménager (les échanges d’avant). La place des cases est dans le CSS du rendu e-silhouette de la bible ; le nom
  sous chaque case, dans character-sheet-copy.json (courts).
- **Le bilan, en gros** (« Grille + bilan ») : les dégâts de chaque set (son arme, précision, critique, dégâts et
  leur type, portée ; plus de puissance ni de pénétration depuis le 2026-12-24), puis Résistances (tranchant, perforant
  et contondant, armure comprise, puis feu, froid, foudre ; Idan, 2026-12-24 : la Protection de l’armure y est
  fusionnée, « On fusionne ») et Handicap (Vitesse, Esquive, Discrétion, Initiative, Magie) ; le petit chiffre en
  couleur : ce que son équipement ajoute ou retire. Le critique (« On ajoute une ligne Critique % ») : la meilleure
  chance parmi les types de l’arme ; si elle change selon le type (le perforant au contact compte la Dextérité), ce
  type devant, en italique, et chaque type au survol.
- **Le tiroir** (« des tiroirs qui s’étalent et permettent de mettre les infos en gros » ; « Toute la page ») : les
  boutons Inventaire et Comparer sous le bilan ; ouvert, il couvre la tenue et le bilan ; le bouton Équipement le
  referme.
- **Inventaire** : l’Intendance ou le sac personnel (ce qu’il possède sans le porter) ; trois menus : le type, la carac
  (ce que la carte de l’objet améliore) et le tri (tier, affiché « Qualité » ; nom ; type) ; 16 objets par page, avec
  les flèches du kit ou la molette, sans barre. L’objet choisi face à ce qu’il porte, seules les lignes qui changent, et
  ce qu’il faudrait ranger (un bouclier sous une arme à deux mains) ; Équiper ouvre le menu de l’objet (son inventaire
  ou un emplacement ; il peut refuser) ; Épingler le garde pour Comparer.
- **Comparer** (« pouvoir épingler 2 ou 3 items identiques ») : ce qu’il porte et jusqu’à trois objets épinglés, du
  même emplacement, en pages si c’est long ; un objet d’un autre emplacement recommence la comparaison.
- **Les menus et la carte de l’objet**, dans cet onglet, prennent le cuir de la fiche (styles.css).

Les lignes de la comparaison, par groupe : Dégâts (« il manque une partie comparaison des dégâts »), Maniement (portée,
prise, charge, blocage, parade, aura, bouclier adverse, contre-charge, tirs enchaînés, recharge, attaque de zone,
poison, force au tir), Résistances (la protection de l’armure comprise), Handicap, Caractéristiques (« On est certain
que toutes les caracs sont bien listées dans la comparaison ? » : chaque objet des données est vérifié,
tests/equipment-compare.test.js). Magie : la gêne aux sorts de l’armure, du bouclier et du casque, moins sa Magie en
armure. Plus de Corrosif (Idan, 2026-12-28 : « On vire les dégats corrosifs »). Une arme s’essaie en main principale du
set 1, un bouclier en main secondaire, une bague ou une fiole à la première place libre. Code :
game-core/equipment-compare.js (les calculs, sur une copie), full-sheet-ui.js (ficheEquipement), rendus de la bible
e-silhouette, e-bilan, e-tiroir ; les mots : character-sheet-copy.json (equipement).

### Caractéristiques équipées (Idan, 2026-10-24)

L’onglet Caractéristiques montre les valeurs **au combat**, équipement compris (set 1 en main) : rouge si elles
baissent, vert si elles montent, détail au survol (Vitesse : handicap de l’armure et poids des objets tenus ; Esquive :
handicap de l’armure ; Initiative ; Dextérité : malus de l’armure, combat à deux armes). Les résistances comptent
l’armure portée et l’Endurance : / 10 pour les trois types physiques, / 20 pour le feu, le froid et la foudre (Idan,
2026-12-24 : « l’armure donne simplement des bonus de résistances physiques et élémentaires »). La Taverne compare sans
équipement. Trois colonnes (Idan, 2026-10-31) : **Attaque**, **Défense** ; **Vitesse**, **Magie**, **Moral et
commandement** ; **Résistances** (tranchant, perforant, contondant, feu, froid, foudre, poison), armure portée
comprise : le groupe Protection de l’armure y est fusionné (Idan, 2026-12-24 : « On fusionne »).

### Bottes (Idan, 2026-10-24)

Règle des **accessoires à bonus**, ici et plus bas : trois types par emplacement ; **+5 / 10 / 15 / 20 %** (T1 à T4) de
la **caractéristique de base** ; les multiplicateurs du tier ne changent pas le bonus ; au combat, la valeur bonifiée
remplace la base ; la fiche la montre en vert, avec la ligne de l’objet ; **5 %** de chance d’en avoir un à la création
(type au hasard, tier selon la réputation) ; **1D6** au stock de départ (doc 11 §16).

Bottes (`boots.json`) : **de vitesse**, **d’esquive**, **de perception**. Vitesse au combat = Vitesse × (1 + bonus) −
handicaps (Initiative et déplacement en profitent) ; Esquive au combat = Esquive × (1 + bonus) − handicap de l’armure ;
Perception : Toucher, Perception défensive.

### Ceintures (Idan, 2026-10-24)

Emplacement **Ceinturon** (pas les poches ; `belts.json`) : **de mana** (Réserve de mana), **d’endurance**, **de
courage**. Endurance : déplacement, résistances (+ Endurance / 10 aux physiques, / 20 au feu, au froid et à la
foudre), et en fin de mission blessure et
convalescence ; Courage :
Initiative, tests de Courage ; Réserve de mana : magie.

### Amulettes (Idan, 2026-10-24)

**De puissance magique**, **de volonté**, **de chance** (`amulets.json`). Volonté : déplacement, Initiative, tests de
Courage, et en fin de mission le risque de mort ; Chance : probabilité de critique et test qui confirme un échec
critique.

### Capes (Idan, 2026-10-24)

(`capes.json`) **D’esquive** (Toucher) et **de discrétion** (camouflage, doc 04 « Discrétion et camouflage ») en
pourcentage ; **de résistance physique** : **+5 / 10 / 15 / 20 points** aux trois résistances physiques, tranchant,
perforant et contondant (Idan, 2026-12-24) ; elle compte aussi pour le contrecoup d’un échec critique.

### Gants (Idan, 2026-10-24)

(`gloves.json`) **De pièges** (Pièges, sans règle de jeu pour l’instant), **de dextérité** (Toucher, blocage au
bouclier ; le combat à deux armes la divise ensuite), **de force** (dégâts au corps à corps). L’XP de Force
(charge portée) se calcule sans les gants.

### Culottes (Idan, 2026-10-24)

(`pants.json`) **String du Charisme** et **Culotte d’Intimidation** en pourcentage ; **Slip d’Affinité** : **+5 / 10 /
15 / 20 points** d’affinité avec le capitaine.

- L’Intimidation bonifiée de l’adversaire pèse sur les tests de Courage et les reprises de contrôle (−0,25 ×
  Intimidation). Le Charisme du capitaine, String compris, compte dans son aura (25 %, doc 13).
- Les points du Slip porté s’ajoutent au score total d’affinité (borné à ±100) : cœurs, négociation à la Taverne, échanges
  d’équipement. Retirer le Slip retire ses points ; l’affinité acquise ne change pas. Sur la fiche, pas de score : « Avec
  son Slip d’Affinité ».

### Bagues (Idan, 2026-10-24)

Douze bagues (`rings.json`), **six emplacements** ; **des bagues identiques se cumulent**. À la création, la bague va dans
le premier emplacement.

- **De la chance** (critiques et échecs critiques), **du courage** (tests de Courage, reprises de contrôle) et **de mana**
  (Réserve de mana ; Idan, 2026-11-21 : « une bague de Mana qui fait +5 / 10 / 15 / 20 % ») : en pourcentage,
  +5 / 10 / 15 / 20 %. Image de la Bague de mana : à dessiner (Idan).
- **Une par école de magie** : Bague de Feu, de l’Eau, de la Foudre, de l’invocation, de la transmutation, du
  nécromancien (Nécromancie), du soigneur (Vie), de l’illusionniste (Illusion), de la télékinésie :
  **+10 / 15 / 20 / 25 %** de la maîtrise de base de l’école, **−15 / 10 / 5 / 0 %** de celle des **deux écoles opposées**
  (doc 12) ; l’onglet Magie les montre en vert ou en rouge.

### Casques et chapeaux (Idan, 2026-10-25)

Emplacement **Casque / Chapeau** (`helmets.json`) ; ils tombent aussi du coffre d’un camp.

- **Casque de constitution** : Constitution en pourcentage ; en contrepartie **−20 / 15 / 10 / 5 %** de Puissance magique
  et **−4 / 3 / 2 / 1 de Vitesse** (son poids, avec l’armure et les armes tenues), sans multiplicateur du tier. Il gêne
  les sorts : **5 d’Altération magique** × le malus du tier (Idan, 2026-11-09 : T1 × 1,2, T2 × 1, T3 × 0,8, T4 × 0,6 ;
  doc 12). Les chapeaux ne gênent pas.
- **Chapeau d’intelligence** (Initiative, choix du type de dégâts) ; **Chapeau du dresseur** (compétence Compagnon
  animal, en pourcentage). Depuis le 2026-12-31 (Idan : « on transforme en bonus pour chaque type d'animal. On garde
  l'intitulé sur le chapeau, mais ça s'applique 9 fois ») : + son pourcentage de **chacune des neuf familles**
  d'animaux, Compagnon animal compris (doc 03) ; Compagnon animal seul n'en reçoit rien. Il compte au combat (la part
  du cavalier, doc 04), à l'apprivoisement (doc 11) et sur la fiche.
- La Vitesse compte pour le déplacement et l’Initiative.
- La Constitution compte dans les **PV max**, qui suivent Constitution, Endurance et Volonté équipées
  (`formulas/pv-maximum-v1.md`).

### Potions et fioles (Idan, 2026-10-29 ; tiers et nouvelles potions, 2027-01-01)

Treize consommables (`potions.json` ; règles : `game-core/potions.js`) dans les **4 emplacements de ceinture**.
Douze potions ont **4 tiers**, au nom de Petite, normale, Grande et Énorme (« Petite potion de soins », « Potion de
soins »…) ; la Fiole de poison n'en a pas encore (les poisons viendront ensuite). Le tier d'une potion règle son effet,
pas le multiplicateur des objets.

| Potion | T1 | T2 | T3 | T4 | Durée | Valeur de base |
|---|---|---|---|---|---|---|
| Soins (PV max) | 5 % | 10 % | 15 % | 20 % | — | 50 PO |
| Mana (mana max) | 5 % | 10 % | 15 % | 20 % | — | 50 PO |
| Force, Dextérité, Perception, Puissance magique | +30 | +60 | +120 | +250 | 2 tours | 100 PO |
| Vitesse | +15 | +30 | +60 | +125 | 2 tours | 100 PO |
| Résistance au feu, au froid, à la foudre | 25 | 50 | 75 | 100 | 1 tour | 60 PO |
| Peau de pierre (tranchant, perforant, contondant) | 25 | 50 | 75 | 100 | 1 tour | 100 PO |
| Téléportation (cases) | 3 | 5 | 8 | 12 | — | 80 PO |
| Fiole de poison | — | — | — | — | 3 tours | 20 PO |

- **Soins** : arrondi au supérieur, sans dépasser le maximum ; rien pour un flétri. **Mana** : de même.
- **Caractéristiques** : le bonus s'ajoute à tout le reste, un sort compris (Idan : « potions + sort ok »). Deux tours :
  cette activation et la suivante.
- **Résistances** (Idan : « Ça monte jusqu'à 25 / 50 / 75 / 100. C'est à dire, peu importe l'armure qu'il a déjà de
  base ») : la résistance totale (corps, armure, bonus) **monte au moins à cette valeur**, sans s'y ajouter ; 100 rend
  **immunisé**. Une résistance déjà plus haute ne change pas. Un tour : jusqu'à sa prochaine activation.
- **Téléportation** (Idan : « sans ldv. Libre. Pas de restriction et pas d'attaque d'opportunités ») : vers une case
  libre à portée (tout le socle doit tenir, hors obstacles, décors et autres unités), sans ligne de vue ni attaque
  d'opportunité. Un cavalier emmène sa monture.
- **Fiole de poison** : l'**arme active** est enduite **3 tours** ; chaque coup qui **blesse**, mêlée ou tir, empoisonne
  (poison du doc 12 : **15 PV par tour** depuis le 2026-12-24, 3 tours, jet de résistance à chaque activation).
  **Seulement une arme tranchante ou perforante, jamais une arme à feu** (Idan, 2026-11-12) : ni bâtons, fléau, fronde,
  marteau, masse, massue, nunchaku, boucliers ; le Pic de guerre s'empoisonne. **Il faut l'aptitude Empoisonnement des
  armes** (Idan, 2026-11-03 ; Labo d'alchimie, doc 11 §7) : sinon la fiole reste à la ceinture et ne compte pas dans le
  profil. La sarbacane empoisonne d'elle-même.
- **Usage** : en combat, **action rapide**, **sur soi seulement** ; consommée. Les autres repartent avec le mercenaire.
- **Distribution libre** : elles se donnent et se reprennent sans jet, sans affinité, sans limite, sans historique
  (première poche libre).
- **Génération** : **1D6 de chaque sorte** au stock de départ (doc 11 §16), au tier de la réputation du capitaine
  (même table que l'équipement) ; **5 %** de chance qu'une recrue porte une potion, n'importe laquelle, **T1 ou T2**
  (Idan, 2027-01-01 : « n'importe quelle potion t1 ou 2 pour une recrue »), jamais la fiole.
- **Valeur** : valeur de base × multiplicateur du tier (× 0,6, × 3, × 12, × 62,5 : `economy.item_value`) ; le marchand
  vend × 1,5. Soins : 30, 150, 600, 3 125 PO. La fiole reste à 20 PO.
- **Vente** : les marchands gardent les potions de soins et de mana et la fiole, à leur tier ; les autres potions
  existent sans être vendues (Idan, 2027-01-01 : « On peut déjà les faire exister sans les vendre ? »).
- **IA et combat automatique** : soins sous 30 % des PV ; mana quand il ne suffit plus pour aucun sort connu ; poison au
  premier contact, juste avant de frapper. Elle ne boit pas encore les autres potions. Pas de potions pour les ennemis.
- **XP** : les PV rendus comptent pour la Constitution (doc 08).

### Bâtons (Idan, 2026-10-29)

Tenus dans le set actif, en main principale ou secondaire : **Bâton long** +5 / 10 / 15 / 20 % (T1 à T4) de Puissance
magique, **Bâton court** autant de Réserve de mana ; deux bâtons se cumulent. Le multiplicateur du tier ne change rien ;
dans l’autre set, rien. Le combat et la magie (effet des sorts, mana maximum) lisent la valeur bonifiée.

### Traits des armes (Idan, 2026-10-29)

Chaque arme a sa raison d’être, « un choix de construction » : un trait (`weapons.json`), sur la carte d’objet, actif
tant qu’elle est tenue dans le set actif. Le multiplicateur du tier ne le change pas ; seuls les bonus de
caractéristique et l’aura du fouet varient avec le tier (Idan, 2026-11-05).

| Arme | Trait |
|---|---|
| Bâton long, Bâton court | voir « Bâtons » |
| Saï | **pare 5 %** des coups tranchants de mêlée, **10 %** avec deux saïs (doc 04, « Parade du saï ») |
| Fouet | **+5 / 10 / 15 / 20 % de Charisme** (T1 à T4) ; **allonge 2** ; **+5 / 10 / 15 / 20 % du Courage** de base des autres alliés à **3 cases** ou moins (en plus de l'aura du capitaine ou du lieutenant ; plusieurs fouets ne se cumulent pas : le plus fort compte) |
| Fléau d'armes | le bouclier adverse bloque **deux fois moins** souvent (−50 % de sa chance de blocage) |
| Trident | **+5 / 10 / 15 / 20 %** en magie de l'**Eau** (T1 à T4) |
| Marteau de guerre | **+3 / 6 / 9 / 12 %** en magie de la **Foudre** (T1 à T4) |
| Épée à deux mains | **+3 / 6 / 9 / 12 %** en magie du **Feu** (T1 à T4 ; la « flamberge ») |
| Nunchaku | en attaquant avec lui, **+10 % de sa Télékinésie** en Dextérité (Toucher et enchaînements) |
| Fronde | **la Force compte** (Idan, 2026-12-20 : « Sur une fronde, ça joue, non ? ») : dégâts × 2 × Force / 100, comme au corps à corps (weapons.json, `force_au_tir`) ; la part « Perception + Force / 5 pour blesser » n'a plus d'effet depuis la fin de l'étape Blesser (2026-12-24) |
| Sarbacane | une fléchette qui **blesse** (qui retire des PV après la résistance de la cible, comme une flèche) **empoisonne** la cible : le poison du doc 12, 3 tours, 15 PV par tour (× le multiplicateur bonus du tier ; 10 avant le 2026-12-24), jet de résistance à chaque activation |

### Échanges d’équipement : Donner, Retirer, Troquer (Idan, 2026-10-24)

Depuis la fiche ou l’Intendance, le capitaine peut **Donner** un objet du stock, **Retirer** un objet au mercenaire (il
part au stock) ou **Troquer** (les deux). Le mercenaire accepte ou refuse, dans une boîte de dialogue.

**Valeur perçue** (le tier seul pour l’instant, T1 = 1 … T4 = 4) :

- objet qu’il possède : tier × Int/100 + **3,5** × (1 − Int/100) — plus il est bête, plus il tient à ce qu’il a ;
- objet proposé : tier × Int/100 + **2,5** × (1 − Int/100) — plus il est bête, moins il voit la différence.

**Jet** : Δ = **20** × (valeur reçue − valeur cédée) + **0,5** × Affinité ; chance d’accord = 10 + 80 / (1 + e^(−Δ/20))
(10 à 90 %, cachée) ; D100, accord si le jet ne la dépasse pas.

| Situation (affinité 0) | Int 80 | Int 20 |
|---|---|---|
| Donner un T2 | 81 % | 83 % |
| Troquer son T1 contre un T3 | 74 % | 42 % |
| Troquer son T4 contre un T1 | 16 % | 26 % |
| Retirer son T3 | 13 % | 13 % |

**Affinité** : accord ou refus, l’affinité acquise change de **2 × (valeur reçue − valeur cédée)**, arrondi (Donner un
T2 : +4 ou +5 ; Retirer son T3 : −6 ou −7). Reprendre ce qu’on vient de donner coûte plus qu’on n’a gagné.

**Après un refus** (Idan, 2026-11-04) : **Intimider**, **Convaincre** ou **Laisser tomber**, une seule relance (doc 11
§7). L’affinité de l’échange est revue : une perte × 2 (intimidé) ou × 0,5 (convaincu) ; un gain accordé, rien s’il a été
intimidé. Exemple : lui reprendre un sabre (−6) ; refus, intimidation, refus : −12 ; refus, conviction, il le rend : −3.
Plus tard peut-être : défier en combat singulier.

**Règles** : pas de limite par jour (Idan, 2026-11-04) ; le capitaine s’équipe librement, sans jet ni dialogue ; un objet
donné appartient au mercenaire, un objet retiré retourne au stock sans propriétaire ; les armes se placent selon leur
prise (une arme à deux mains libère la main secondaire, un bouclier va en main secondaire).

**Inventaire** (Idan, 2026-10-30) :

- chaque mercenaire a un **inventaire sans limite**, au dortoir : ce qu’il possède sans le porter. **Donner** l’y met
  (même jet) ; depuis la fiche, on peut donner directement sur un emplacement ;
- entre ses propres objets (emplacements, **set 1, set 2**, inventaire), tout est **libre** : ni jet, ni affinité (bouton
  ⇄ pour échanger les sets). L’objet déplacé prend la place libérée s’il y va, sinon l’inventaire ;
- **Retirer** peut reprendre un objet de l’inventaire (même jet) ; les fioles restent dans les poches de ceinture ;
- au camp, mission programmée comprise ; pas pendant une mission ;
- s’il **meurt en mission**, son inventaire retourne à l’Intendance ; ce qu’il portait reste avec lui (butin d’une
  victoire, perdu sur une défaite).

**Interface** : un clic sur une case de la fiche (**Retirer**, **Troquer contre**, **Donner**) ou sur une ligne du stock
de l’Intendance (**Donner à…**, avec ce que l’objet remplacerait). Le mercenaire répond selon l’action, l’accord ou le
refus et son humeur (`equipment-dialogue.json`).

### Dégâts des sets d’armes (Idan, 2026-10-24)

L’onglet Équipement montre, pour chaque set et chaque arme qui frappe, **des scores pour comparer les mercenaires**
(Idan, 2026-10-30 : des scores, pas des chances) :

- **Précision** (sa part du Toucher, face à l’Esquive) : Dextérité effective + 0,2 × (maîtrises de catégorie et d’arme +
  Perception + Vitesse au combat, + Combat à deux mains avec une arme tenue à deux mains au contact) ;
- **Critique** (Idan, 2026-12-24 : « On ajoute une ligne Critique % ») : la chance qu’un coup qui touche trouve le
  défaut de l’armure, Chance / 10, + Dextérité sous armure / 10 pour un coup perforant au contact ; la meilleure parmi
  les types de l’arme, et ce type en petit s’il change ; le seul pourcentage de la case ;
- **Dégâts** : du plus petit au plus grand coup, en PV, avec le type ; avant la résistance de la cible, sans la
  charge.

Plus de **Puissance** ni de **Pénétration d’armure** (Idan, 2026-12-24 : plus d’étape Blesser, l’arme garde ses types ;
[Dégâts et résistances V2](/design/#doc=formulas/degats-et-resistances-v2.md)).
Infobulles : usage et écart (extrêmes de 3 000 recrues). Sur les armures, les valeurs par type s’appellent
**Protection** (Idan, 2026-10-30) : ce que l’armure ajoute aux résistances du porteur.

La fiche affiche tous les slots autour d’une silhouette ; au survol, la fiche de l’objet. Pas de glisser-déposer.
