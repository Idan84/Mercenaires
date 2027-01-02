> Source de vérité Git. Migré depuis l'export Notion figé du 2026-10-03.

# Camp & château en ruines

<aside>
🏰

**Camp = château en ruines à restaurer.** La couche stratégique est une interface **2D cliquable**, façon XCOM / jeu de
gestion mobile. Le joueur ne se promène pas librement en 3D dans le château.

</aside>

## 1 — État initial

Le château en ruines est la future base de la compagnie. Au départ : la **Taverne**, « au coin de la rue » ; un
**dortoir de 25 places** ; **10 000 pièces d'or** (or de départ et revenus seront recalés ensemble plus tard) ;
l'**Initial Squad**. Constructions et améliorations progressent en **jours**.

### Construction (Idan, 2026-12-23 ; en parchemin le 2026-12-31)

- **Le parchemin commun, à gauche** (Idan, 2026-12-31 : « On le passe en mode parchemin, comme les autres »), sur le
  fond de Chatty, Cruxor sur le chantier (`assets/construction/fond.webp`). Son bouton de la barre du bas : le casque de
  chantier de Chatty. La fenêtre s'appelle **Construction**, comme son bouton. Sous le titre, l'accroche « Alors,
  Capitaine, on bâtit quoi aujourd'hui ? », en italique fin (doc 23).
- **Cinq cartes** (Idan : « On y met 4 boutons à gauche ») : **Bâtiments à construire**, **Bâtiments à améliorer**,
  **Salles à construire**, **Salles à améliorer**, chacune avec son nombre ; une liste vide est grisée. Puis
  **Demander conseil** (« On ajoute un 5ème bouton à gauche »), voir plus bas.
- **Chaque liste s'ouvre en grand**, sur toute la largeur à droite (« Les s'ouvrent en grand sur tout la largeur ») ;
  un second clic ou la croix la referme. **Trois grandes cartes par page**, une flèche de chaque côté (« On fait 3
  grandes cartes par page avec des fleches de slider »). Chaque carte : en haut, **l'image du lieu à son dernier
  niveau** (« Chaque grande vue a toujours en haut une image 16:9 du batiment au dernier niveau (effet Big Mac !) » ;
  `camp-buildings.json`, `image_construction`, sinon la case d'attente) ; son nom et ce que le niveau apporte (à
  améliorer, le niveau visé devant) ; en dessous, **le prix** (« En dessous de l'image les infos de prix »), ou le
  chantier en cours ; et **le bouton capitaine**, « Construire » ou « Améliorer » (« un gros bouton capitaine avec
  construite »). Le chantier en cours, une condition de niveau ou la salle du même bâtiment en chantier le grisent. La
  case « Faire venir des esclaves » est en tête.
- **Le chantier terminé, la blague « Big Mac »** (Idan, 2027-01-01 : « Quand un batiment ou un salle est construit ou
  ameilloré dans les notifications ou dans le journal, on ajoute, là où on a de la place : La construction est terminée.
  Ca ne ressemble pas totalement à ce qu'on avait commandé mais ça fera l'affaire. Avec l'idée de remettre la vignette
  lvl10 et la version actuelle. Bien entendu, pour le dernier niveau, on change la blague ! On marque Enfin un
  entrepreneur qui va survivre au chantier ! »). Dans les nouvelles du jour, sous « La Meule niveau 3 », la phrase
  (`day-news.json`, `chantier_termine`) ; au dernier niveau du lieu, l'autre (`chantier_dernier_niveau`). Le Dortoir
  aussi : sa qualité a un dernier niveau, ses places et les quartiers des lieutenants non. Le journal de bord reprend
  la ligne et, sur sa page, **les deux vignettes** : le lieu à son dernier niveau (ce qu'on avait commandé), puis sa
  version actuelle (`camp-buildings.json`, `image_niveau`, l'image de chaque niveau) ; une seule au dernier niveau,
  aucune pour un lieu sans image (le Dortoir, la Cave…). Le bulletin montre le casque de chantier de Chatty, celui de la
  barre du bas (Idan, 2027-01-01 : « Picto de Chatty »).
- **Les salles, par bâtiment** (« il faut qu'on fasse un mini menu à onglet ou autre pour les batiments, pour voir les
  salles uniquement dans la page de leur batiment ») : un onglet par bâtiment, ses salles seules.
- **Les bâtiments** : ceux qui ont un prix, ateliers du Village compris. **Le Dortoir**, en tête des bâtiments à
  améliorer, ouvre son propre parchemin Construction (§4).
- **Les salles** : celles des bâtiments construits ; **la Cantine et la Cave**, salles de la Taverne, sous l'onglet
  « Taverne ».
- **La page d'un bâtiment garde ce qui lui est propre** (Idan, 2026-12-23 : « tout ce qui est propre aux salles devrait
  pas aller dans les salles ? Comme pour le dortoir ? ») : son amélioration et ses salles s'y font aussi, son poste s'y
  nomme. La Cantine s'améliore aussi sur son écran.
- **Les nominations quittent la fenêtre** : chaque poste se nomme sur la page de son bâtiment, l'intendant à
  l'Intendance (§16) ; **les lieutenants**, au Dortoir (§4).

#### Le conseil de construction de l'intendant (Idan, 2026-12-31)

« Pour l'intendant, faudrait qu'il puisse nous conseiller le meilleur batiment ou salle à consturire » ; sur les quatre
idées proposées : « J'aime bien 1+2+3+4. Et ça nous echaufferas pour les conseils du Comex que je veux en plus » ; les
seuils : « Oui, code avec ces seuils ». Règles : `game-core/building-advice.js` (un module à part, que les conseils du
Comex reprendront) ; seuils : `formula-constants.json` (`camp.advice.*`) ; besoins, lieux et phrases :
`building-advice.json`.

- **Parmi quoi** : les cartes des quatre listes qu'on peut lancer aujourd'hui : ni chantier en cours, ni niveau du
  bâtiment requis, ni autre salle du même bâtiment en chantier. Le Dortoir n'en fait pas partie.
- **1. Les besoins du camp d'abord**, dans cet ordre ; la compagnie compte sans les prisonniers du Cachot :

  | Besoin | Seuil | Il conseille |
  |---|---|---|
  | Blessés | au moins 20 % de la compagnie | le Dispensaire |
  | Fatigués | au moins 30 % | les Bains chauds |
  | Désertion | une désertion ces 15 derniers jours | la Tour de guet |
  | Caisse | moins de 10 jours de solde (l'or ÷ la solde d'une journée) | ce qui rapporte, le moins cher en or d'abord : le Palais, la Cabane, la Guilde, les ateliers |

  Un lieu au niveau maximal ou en chantier ne se conseille pas : il passe au besoin suivant.
- **2. Les talents sans salle ensuite.** Chacun a sa meilleure salle d'entraînement, comme pour le conseil de la fiche
  (rang dans la compagnie × valeur, voir « Le conseil de l'intendant », §16), parmi les salles construites et celles
  qu'on peut lancer ; les ailes des animaux et le Mémorial n'en sont pas. Il compte s'il n'y est pas déjà et qu'elle
  n'est pas construite, ou qu'elle est pleine ; une place libre, il n'y a qu'à l'y mettre. Le capitaine ne compte pas
  comme talent. La carte qui en attend le plus l'emporte, et compte au plus les places que son niveau ajoute (une
  salle neuve : une place) ; à égalité, celle qui en attend le plus sans ce plafond, puis l'ordre des cartes.
- **3. Les comptes** : parmi ce qui précède, la première carte qu'on peut payer (avec ou sans esclaves, selon la
  case). S'il n'y en a aucune, la première quand même, et ce qu'il faut mettre de côté : « Mettons de côté : il nous
  manque 295 PO. »
- **4. Le flair, par son Intendance** : sous 40, les besoins seulement ; dès 40, les talents aussi ; dès 70, les
  comptes. Sous 70, il peut conseiller ce qu'on ne peut pas payer.
- **Rien de tout ça** : « Rien ne presse, Capitaine. »
- **La carte** (Idan, 2026-12-31 : « En bas à gauche, on met l'avatar de notre intendant. On marque Demander Conseil et
  en dessous, le nom de l'intendant ») : son portrait, **Demander conseil**, son nom. **Sans intendant**, elle est
  grisée : « Aucun intendant », avec le picto du conseil à la place du portrait (Chatty, Idan84/Mercenaires#1165) ;
  loin du camp, grisée aussi (la règle du bouton Discuter).
- **Son dialogue** (« Ca ouvre la fenetre de dialogue avec 4 choix (batiment neuf / upgrade salle neuve / upgrade.) ») :
  la fenêtre de l'intendant (celle de l'Intendance) ; il demande « Que voulez-vous bâtir, Capitaine ? » ; quatre
  choix, une liste chacun : **Un bâtiment neuf**, **Améliorer un bâtiment**, **Une salle neuve**, **Améliorer une
  salle** ; il conseille parmi les cartes de cette liste seulement, et répond dans la bulle : « Construisons le
  dispensaire : 29 % de la compagnie est blessée. » Puis **Montre-moi** (la fenêtre se ferme, la liste s'ouvre à la
  page de sa carte, et à l'onglet de son bâtiment pour une salle, la carte dans le cadre capitaine : la baguette du
  bouton capitaine), **Autre chose** (les quatre choix) ou **Partir**. Aucune salle ne répond à un besoin du camp :
  pour les salles, il ne regarde que les talents ; sous 40 d'Intendance, rien ne presse.
- Le cadre vaut pour le jour où on a demandé, jusqu'au prochain chantier ou au choix d'une autre liste. Les phrases et
  les répliques (`building-advice.json`) sont à réécrire par Idan ou Chatty.

### Le prix des chantiers (Idan, 2026-12-24)

Idan : « Je voulais revoir tous les prix justement ! C'est trop linéaire et trop identique partout... » ; « on differe
par la logique... mais au debut plutot du bois, quand on monte, plus de pierres ».

- **Un prix de départ par famille** (`prix_base` de `camp-buildings.json`, l'or du niveau 1) : **le nécessaire**
  (Cantine, Cave, Dispensaire, Bains chauds, Cabane du bûcheron, Guilde des mineurs) **300 PO** ; **l'entraînement**
  (Ludus, Cercle des Fines Lames, Académie de la survie, Tour de guet, Caverne de la terreur, Grange du dresseur)
  **600 PO** ; **le vice** (Palais des plaisirs, Cachot) **800 PO** ; **le savoir** (École de magie, Labo d'alchimie)
  **1 000 PO**. **Une salle**, Sauna compris : **la moitié** de son bâtiment.
- **Chaque niveau coûte 60 % de plus que le précédent** : niveau n = `prix_base` × 1,6^(n−1), arrondi à 10.
- **Du bois et de la pierre en plus de l'or**, pour **40 % du prix en or**, comptés en unités. **80 % de bois au
  premier niveau, 20 % au dernier** ; entre les deux, la part du bois baisse d'autant à chaque niveau. **Le penchant**
  du bâtiment la décale de 15 points (colonne `penchant`, une salle suit son bâtiment) : plus de pierre pour la Guilde
  des mineurs, le Cachot et la Tour de guet ; plus de bois pour la Cabane du bûcheron, la Grange du dresseur et le
  Palais des plaisirs ; les autres sont équilibrés. Arrondis à 10.
- **Le dortoir** garde son or et ses jours (§4) et prend aussi du bois et de la pierre : l'agrandissement penche vers
  le bois (sa part baisse jusqu'au dixième, puis reste), la qualité est équilibrée, le quartier du lieutenant penche
  vers la pierre.
- **La durée** : **2 × n jours** pour un bâtiment ou une salle (Idan : « La durée initiale de 4 jours peut passer à
  2 »).
- L'or, le bois et la pierre sont **payés au lancement** ; s'il en manque, le chantier ne se lance pas et le prix
  manquant s'affiche en rouge.
- **Faire venir des esclaves** (Idan : « augmente le prix en or de 50% mais réduit le temps de construction par
  2 ») : **l'or × 1,5** (arrondi à 10), **la durée ÷ 2** (arrondie au-dessus, au moins un jour) ; le bois et la pierre
  ne changent pas. Une case « Faire venir des esclaves », en tête des listes de Construction et au-dessus des chantiers
  du Dortoir, du Dispensaire, des Bains, du Sauna et de la Cantine, vaut pour les prix montrés et les chantiers lancés.
  Sa case : celle du kit doré (`kit/icones/case-vide.webp`, `case-cochee.webp`) ; cochée, le texte passe en bordeaux.
- Constantes : `camp.build.*` (croissance, part et penchant, arrondi, esclaves), `camp.dormitory.expansion_lean`,
  `camp.dormitory.expansion_material_steps`, `camp.dormitory.quality_lean`, `camp.lieutenant_quarter.lean`.

| Exemple : le Ludus | Or | Bois | Pierre | Jours |
|---:|---:|---:|---:|---:|
| Niveau 1 | 600 | 190 | 50 | 2 |
| Niveau 3 | 1 540 | 410 | 210 | 6 |
| Niveau 5 | 3 930 | 840 | 730 | 10 |
| Niveau 7 | 10 070 | 1 610 | 2 420 | 14 |
| Niveau 10 | 41 230 | 3 300 | 13 190 | 20 |

**Le mode dieu** (Idan : « pour des raisons de designs, dans le godmode, pouvoir constuire instantannément et sans or
chaque batiment ») : le panneau du mode dieu (`?godmode` dans l'adresse) choisit un bâtiment ou une salle et son
niveau ; « Construire » l'y met tout de suite, sans or, bois ni pierre, chantier annulé. Une salle au-dessus de son
bâtiment le monte avec elle ; un bâtiment qui descend ramène ses salles à son niveau. Un outil de test, pas une règle.

### Le bulletin du matin et le journal de bord (Idan, 2026-12-23)

Le pigeon rouvre les nouvelles du jour. Le bulletin place en tête les affaires qui bloquent réellement le lendemain.
Une journée sans nouvelle laisse le camp visible. Fermer le bulletin ne fait pas avancer le temps. La caisse indique le
solde actuel, les dépenses et les impayés du matin sont datés.

Le bulletin s'ouvre avant les scènes du matin (déserteur, mutins, usurier, demande de salaire) et avant la fenêtre du
combat : elles viennent à sa fermeture. Choisir une destination dans le bulletin (les recrues, une fiche, les comptes)
les remet toutes à plus tard, comme dans Discussions ; elles restent dans « À traiter » (Idan, 2026-12-23 : « Garder
les deux »).

Le livre de la barre ouvre le journal de la compagnie. On peut rechercher un nom ou un lieu, marquer une entrée à
suivre et retrouver les obligations du jour. Le journal garde le fait et, quand elle est connue, son issue. Une
ancienne visite, un combat passé ou une décision prise ne redéclenchent aucune action. Une entrée peut mener à la
discussion, aux comptes de l’intendant, au marchand présent, à une recrue encore à la taverne ou à la fiche d’un membre.
Le parcours lie les faits par l’identifiant du mercenaire, même après un changement de nom.

Les archives accompagnent la sauvegarde. Sur une ancienne partie, on conserve le dernier bulletin disponible.
On ne reconstitue pas de journées fictives. Les entrées marquées sont prioritaires en cas de manque de place.

## 2 — Taverne

Le **cœur du début de partie**, tenue par un **vieux nain caustique** : personnage récurrent et aide volontaire, pas un
assistant omniprésent ; on vient lui parler quand on veut. On y recrute, on y trouve les missions, on y achète des
renseignements. Ses places de candidats et de missions suivent la renommée de la compagnie (doc 14 ; Idan, 2026-12-01 :
plus d'amélioration de la Taverne).

**Interface** (Idan, 2026-11-14) : le décor, en calques d'Idan, a ses zones cliquables : **tableau des primes** (Trouver
une mission), **menu** (La Cantine), **deux tables de clients** (Recruter), **trappe** (La Cave), **tavernier** (lui
parler). Le tavernier et les tables changent au hasard à chaque entrée (variantes d'Idan). Pas de vidéo pour l'instant.

<aside>
🍺

**Un candidat est généré avant son recrutement** : déjà généré, il peut rester disponible plusieurs jours / semaines,
d'où les candidats qui traînent longtemps à la taverne faute de succès.

</aside>

### La Cantine (Idan, 2026-11-08)

- **Une salle de la Taverne**, où cuisine le tavernier. **10 niveaux** au prix du nécessaire (§1 : 300 × 1,6^(n−1) PO,
  du bois et de la pierre, 2 × n jours ; 500 × n² PO et 4 × n jours avant le 2026-12-24).
- **Elle se construit dans la fenêtre Construction** (Idan, 2026-11-26). Tant qu'elle n'est pas construite, **le menu
  n'est pas au mur** de la taverne : ni image, ni zone cliquable, ni ligne dans le bouton du lieu.
- **Son écran** a un fond plein écran par niveau (Idan, 2026-11-26 ; `assets/cantine/cantine-<niveau>.webp`) : la cuisine
  et le tavernier s'embellissent du niveau 1 au niveau 10.
- **Le menu** (Idan, 2026-11-26) : un petit parchemin « Au menu », le nom du plat du jour, son image dans un cadre or, une
  phrase sans chiffres ; le bouton « Changer le menu » n'apparaît que si un autre plat est disponible (un autre plat
  goûté, ou celui que propose le tavernier). Au clic, il devient « Certain de manger ça ? » et des flèches apparaissent de
  part et d'autre du plat : on fait tourner les plats disponibles (celui du tavernier aussi, avec sa phrase), puis on
  valide (le plat du tavernier est alors goûté). Le niveau et l'amélioration de la salle sont sur son écran (Idan,
  2026-12-23).
- **Les boissons** (Idan, 2026-12-26) : une carte grisée au-dessus d'Améliorer, à venir (« On pourra saouler à mort
  nos mercenaires, mais ça sera pour plus tard ») ; sa règle reste à définir.
- **Chaque matin**, le **plat du jour** donne **40 × niveau XP** dans sa caractéristique à **chaque mercenaire au camp**
  (blessés et fatigués compris ; pas ceux partis en contrat, chasse ou garde du corps, ni les prisonniers du Cachot :
  Idan, 2026-12-27 : « Il ne compte nulle part, ne mange pas à la cantine »). Pas de multiplicateur.
- **Dix plats**, un par peuple (`data/reference/canteen-dishes.json`) : Force — Ragoût de Mamie Ogresse (Ogre) ;
  Endurance — Fromage au lait de poule (Nain) ; Vitesse — Hérisson rôti à la sauce des bois (Reptilien) ; Perception —
  Poêlée de champignons (Gnome) ; Esquive — Lapin rôti et ses carottes confites (Gobelin) ; Chance — Tourte aux trèfles
  (Halfling) ; Constitution — Soupe de Géant Vert (Orc) ; Intelligence — Têtes de harengs (Elfe) ; Courage — Chili aux
  piments doux (Homme-bête) ; Dextérité — Tataki d'hirondelle (Humain).
- **À l'ouverture**, le plat du **peuple du capitaine**. Puis **un nouveau plat par niveau du Labo d'alchimie à partir
  du niveau 2** : le tavernier en propose un au hasard, dont on ne voit que le nom ; on le **goûte gratuitement** et son
  effet est connu. Le plat du jour se choisit parmi les plats goûtés et ne change pas tout seul.

### La Cave (Idan, 2026-11-10)

« On peut décider de les arrêter ? Non. De parier sur le vainqueur ! »

- **Une salle de la Taverne** : **un niveau** ; 300 PO, 100 bois, 20 pierre, 2 jours (le nécessaire, §1 ; 500 PO et
  4 jours avant le 2026-12-24).
- **Elle se construit dans la fenêtre Construction** (Idan, 2026-12-23). Tant qu'elle n'est pas construite, **la
  trappe n'est pas dans la taverne** : ni image, ni zone cliquable, ni ligne dans le bouton du lieu.
- **À la première visite du jour**, le tavernier annonce la bagarre du soir (une par jour) : un mercenaire **au hasard**
  parmi ceux **au camp** (ni parti, ni sur le départ, ni au Cachot), **pas blessés** (fatigués, si), **pas le
  capitaine** ; contre l'un de ceux dont **l'alignement est le plus éloigné** du sien (grille 3 × 3). Moins de deux :
  pas de bagarre.
- **Les cotes** : le tavernier joue la bagarre **100 fois en coulisses** ; chance = (victoires + 1) ÷ (simulations +
  2) ; **cote = 0,9 ÷ chance** (il garde 10 %), au centième, jamais sous ×1,01 ; recalculée si l'un des deux change
  d'équipement ou de valeurs. 75 % → ×1,20 ; 25 % → ×3,60.
- **Le pari** : de 1 PO à tout l'or de la compagnie ; gagné, on empoche **mise × cote** (mise comprise). On peut aussi
  regarder sans parier.
- **La bagarre** : **cave de 9 × 9** sans relief, **tonneaux** contre les murs (couverture partielle), les deux au
  centre à **2 cases**. **Personne ne commande** (l'IA). **Avec leurs armes, jusqu'à ce que l'un tombe** ; **fuir, c'est
  perdre**. Ni aura de capitaine ni de lieutenant. Un fatigué se bat à 80 % (doc 10 §5). Après 60 tours, le tavernier
  les sépare : le plus frais (PV restants) gagne.
- **Après** : les deux gagnent **l'XP de combat** ; **le perdant fait un jet de blessure** (sans jet de mort ; évité, il
  est fatigué) ; **le gagnant** n'est ni blessé ni fatigué et gagne **+50 XP d'Intimidation**. Ni part du butin ni
  réputation.
- **Pas regardée**, elle a lieu quand même avant le lendemain, en coulisses, sans pari.

### Renseignements sur les missions

Pas de salle des cartes : **un vieux type louche qui connaît un mec qui connaît un mec…** Payants, les renseignements
révèlent peu à peu ce qui est caché d'une mission (ennemis, terrain, effectifs, danger, objectif secondaire, butin…).
Liste exacte et tarifs à définir.

## 3 — Bureau du Capitaine

Gestion administrative : budget, affectation des mercenaires, politiques de compagnie, éventuellement une partie des
trophées.

## 4 — Dortoir

Le dortoir fixe la **capacité maximale de mercenaires**. Données : `data/reference/dormitory-quality.json`.

- **Capacité initiale : 25** (l'escouade initiale en prend 22 au plus).
- **Places** : **ogre 2** ; **halfling, gnome, gobelin ½** ; les autres **1** ; le capitaine **0** (l'intendant, le
  médecin et les maîtres dorment au dortoir : Idan, 2026-12-01).
- **Plein** (moins de places libres que n'en demande le candidat) : **impossible de recruter**.
- **Un chantier à la fois** au dortoir (agrandissement, qualité ou quartier) ; l'or, le bois et la pierre sont payés au
  lancement (§1) ; c'est prêt le matin du dernier jour.
- **Agrandissement** (Idan, 2026-10-25) : **+5 places**, **sans limite**. Le k-ième (k = 1 : de 25 à 30) coûte **100 ×
  1,2^(k−1) PO**, arrondi à 10, et dure **2 + ⌊(k−1)/3⌋ jours**.

  | Places | Ce palier | Total depuis 25 places |
  |---:|---|---|
  | 30 | 100 PO, 2 jours | 100 PO, 2 jours |
  | 40 | 140 PO, 2 jours | 360 PO, 6 jours |
  | 60 | 300 PO, 4 jours | 1 290 PO, 19 jours |
  | 80 | 620 PO, 5 jours | 3 220 PO, 37 jours |
  | 100 | 1 280 PO, 6 jours | 7 200 PO, 60 jours |
  | 150 | 7 950 PO, 10 jours | 47 180 PO, 142 jours |
  | 200 | 49 220 PO, 13 jours | 294 820 PO, 257 jours |

- **Qualité** : **dix niveaux** au-dessus du niveau 0 ; le niveau n coûte **500 × n² PO** (et son bois et sa pierre,
  §1) et **3 × n jours**. Chaque
  niveau donne **+50 de Renommée** pour de bon (doc 09 §2), **+5 d'affinité** avec le capitaine à chaque membre ce
  jour-là (expédition comprise, capitaine exclu) et retire **10 % des jours de fatigue** au retour d'une mission ou
  d'une garde du corps (doc 10 §5), arrondi au jour supérieur : **au niveau 10, plus de fatigue**. Puis les Bains chauds
  (§9) retirent 1 jour par niveau, au moins 1 jour : 7 jours, dortoir 3 et Bains 2 → ⌈7 × 0,7⌉ − 2 = 3. Nos animaux
  n'ont que les Bains.

  | Niveau | Nom | Prix | Jours | Total investi | Renommée |
  |---:|---|---:|---:|---:|---:|
  | 0 | Paille humide | — | — | — | — |
  | 1 | Paillasses | 500 | 3 | 500 | +50 |
  | 2 | Châlits de bois | 2 000 | 6 | 2 500 | +100 |
  | 3 | Lits et couvertures | 4 500 | 9 | 7 000 | +150 |
  | 4 | Chambrées | 8 000 | 12 | 15 000 | +200 |
  | 5 | Chambrées chauffées | 12 500 | 15 | 27 500 | +250 |
  | 6 | Matelas de laine | 18 000 | 18 | 45 500 | +300 |
  | 7 | Bains et chambrées | 24 500 | 21 | 70 000 | +350 |
  | 8 | Chambres de quatre | 32 000 | 24 | 102 000 | +400 |
  | 9 | Quartiers de vétérans | 40 500 | 27 | 142 500 | +450 |
  | 10 | Quartiers de seigneur | 50 000 | 30 | 192 500 | +500 |

- Non retenu : un prix de qualité qui dépend aussi de la taille du dortoir.
- **Quartiers du lieutenant** : **un par niveau pair de qualité** (dès le niveau 0) ; le k-ième coûte **1 000 × k² PO**
  et dure **5 × k jours**. Un quartier loge un lieutenant.

  | Quartier | Dortoir requis | Prix | Jours |
  |---:|---:|---:|---:|
  | 1 | 0 | 1 000 | 5 |
  | 2 | 2 | 4 000 | 10 |
  | 3 | 4 | 9 000 | 15 |
  | 4 | 6 | 16 000 | 20 |
  | 5 | 8 | 25 000 | 25 |
  | 6 | 10 | 36 000 | 30 |

- **Écran** (maquette d'Idan, 2026-11-14) : fond selon la qualité (une image par niveau) ; Agrandir, Améliorer, Quartier
  du lieutenant, Mes mercenaires.
- **Construction** (Idan, 2026-12-26) : sous Mes mercenaires, la carte Construction ouvre à droite un second parchemin
  avec la case des esclaves, Agrandir, Améliorer (« Réduit la fatigue »), Quartier du lieutenant et Construire une
  chambre VIP, grisé : la chambre VIP est à venir, sa fonction reste à définir.
- **Tous les mercenaires, dans le dortoir** (Idan, 2026-12-22 : « C'est une partie qui devrait être dans le dortoir » ;
  « un truc à la Facet ! … savoir à qui donner l'arc… donc beaucoup de choix » ; liste validée le même jour). La
  ligne Mes mercenaires et le compteur de la barre du haut l'ouvrent. La page ne défile jamais (« pas la scroll du
  navigateur, c'est pas très unreal ! »).
  - La galerie de Chatty (PR 988, 2026-12-23) : plein écran, les barres du camp s'effacent ; le bouton Dortoir et
    Échap y ramènent (Échap annule d'abord une comparaison en cours). Le nom de la compagnie ouvre sa page. Neuf cartes
    par page, avec les numéros de page : le portrait, l'état, le titre de la fiche (sans intendant, pas de points
    forts : la ligne garde l'équipement) et les armes du premier jeu ; les deux jeux au survol. Le retour de la fiche
    rouvre la même page, à jour.
  - L'emblème de la carte suit le premier tag du titre et ses ancêtres, par identifiant (PR 991, 2026-12-23) : une
    arme, une école ou le blason du commandement ; la pierre tombale pour les huit titres de consolation ; un objet par
    trait de « Ce qu'il est », dont ses descendants héritent ; la longue-vue, le piège à mâchoires et la pince pour les
    éclaireurs, le terrain et les démineurs. Un titre sans motif n'a pas d'image (Idan : « mieux vaut ne rien mettre
    que mettre un élément qui va pas »). Images : `prototype-web/assets/fiche/emblemes/`.
  - En haut de la liste, les raccourcis d'état (Tous, Disponibles, Fatigués, Blessés, En mission) puis Classer par ; à
    droite, la recherche par nom et les filtres, en groupes (Effectif, Combat, Origines, Contrat). Les filtres actifs
    se retirent d'un clic ; « Tout effacer ».
  - Comparer : deux résultats se comparent d'un bouton ; sinon « Comparer deux membres », puis deux portraits, même sur
    des pages différentes. Côte à côte : en main, arme de prédilection, armure portée, écoles, rôle, monture, et la
    valeur du classement. Avec un seul filtre d'école, les sorts, le mana et la puissance.
  - Les filtres ne gardent que des faits, oui ou non (Idan, 2026-12-23 : « Un filtre Arc, ça correspond à quoi ? … les
    filtres sont pas clairs ») : État, Rôle, En main (l'arme qu'il porte), Arme de prédilection (celle de son style de
    combat, onglet Compétences), Armure portée, Sait porter (ses ports d'armure), Écoles (où il connaît au moins un
    sort), Compagnons animaux, Aptitudes, Points forts, Peuple, Culture, Ascendance, Réputation, Affinité, Salaire (par
    tranche de 10 PO). Dans une facette, une valeur ou une autre ; d'une facette à l'autre, toutes. Chaque valeur
    montre son nombre de mercenaires ; à 0, elle est grisée. L'arme de prédilection, longue à mesurer, ne se calcule
    qu'à l'ouverture de sa facette, une fois par jour.
  - Classer par ne filtre rien : réputation, salaire, affinité (le capitaine en premier), ou une compétence : une
    arme (par famille), une école, un métier du camp. Classé par compétence, du meilleur au moins bon, le capitaine
    compris ; sous chaque nom, sa valeur et son rang dans la compagnie (« Arc 93 · 1er sur 21 » ; à 1, non classé,
    comme la fiche). « À qui donner l'arc » : Classer par Arc, et cocher Disponible.
  - La sélection n'est pas sauvegardée : c'est un réglage d'écran. Logique : `game-core/roster-facets.js`.

### Le lieutenant (Idan, 2026-10-25)

- **Où** : au Dortoir (Idan, 2026-12-23), où l'on construit leurs quartiers. Dès le premier quartier, un petit lien du
  parchemin, « Mes lieutenants », ouvre une fenêtre au centre, au design de Mes mercenaires : les lieutenants seuls (un
  clic ouvre la fiche, où l'on fait sa demande du jour), et un carré « + » par quartier libre pour en nommer un. Un
  carré s'ouvre si les mercenaires suffisent (10 par lieutenant), sinon la fenêtre dit pourquoi ; le choix montre six
  cartes par page, une carte propose le poste. Sous le titre, le nombre de quartiers seul (Idan, 2026-12-24).
- **Combien** : **10 mercenaires par lieutenant** (20 pour le deuxième…) et **un quartier** chacun. Le capitaine et
  l'intendant ne comptent pas dans les 10, ni les prisonniers du Cachot (Idan, 2026-12-27) ; les lieutenants, oui. Si
  l'effectif baisse, il garde son grade, mais on n'en nomme pas d'autre. Ni le capitaine ni l'intendant ne peuvent être lieutenant ; un lieutenant ne peut pas devenir
  intendant (à confirmer).
- **Promotion** : il accepte forcément, mais demande **son contrat actuel × (1 + Intelligence / 100)** : le salaire et
  la part du butin (Idan, 2027-01-02 : « La renégociation doit aussi concerné la part en mission, aussi bien les
  mercenaires que les officiers. Dans les deux cas, on garde ce qu'on a réussi à négocier avant » ; la part au 0,1 %
  près, choix de JC). On négocie comme avec une recrue (doc 14 §9 : le salaire et la part), sans offrir moins que son
  salaire ni que sa part d'aujourd'hui ; là où une recrue partirait, il reste mais **refuse définitivement** le poste.
  Affinité : **+10** promu, **−10** s'il refuse.
- **Tous les officiers** (Idan, 2027-01-01 : « Tous les officiers, quand ils sont nommés renegocient leur salaires ») :
  l'intendant, le médecin, le directeur de l'École et les maîtres suivent la même règle à leur nomination (choix de JC :
  celle du lieutenant) : demande **contrat actuel × (1 + Intelligence / 100)**, salaire et part (pas ce qu'il vaudrait
  dans l'absolu : « sinon, le ga in sur la nego ne dure pas... »), négociation sur les deux, plancher au contrat
  actuel, rupture = **refus définitif de ce poste** et **−10** d'affinité (une ligne dans son Historique). Nommé, son
  contrat est le point de départ de ses prochaines augmentations (doc 09 §6). Un salaire fixe
  (Cruxor) ne se renégocie pas : nommé tout de suite. Code : `game-core/officer-pay.js` ; textes :
  `lieutenant-dialogue.json` (`post_pay`).
- **Aura** : la moitié de celle du capitaine, sur ses propres valeurs : **17,5 % de son Courage + 12,5 % de son
  Charisme**, équipement compris, aux alliés à 10 cases ou moins. Les auras **ne s'additionnent pas** : un allié prend
  la plus forte à portée.
- **Demandes** (au camp, **une par jour**) : rendre un mercenaire « un peu plus courageux » ou « un peu plus
  respectueux ». Chance = **10 + 80 / (1 + e^(−Δ/20))**, Δ = moyenne (Charisme, Intelligence) du lieutenant − Volonté du
  mercenaire (25 % à −30, 50 % à 0, 75 % à +30). Gain = **20 % de l'écart** de Courage (ou d'affinité avec le capitaine)
  entre eux, de +1 à +10 ; **sans écart en faveur du lieutenant, échec forcé**. Résultat le lendemain (pour l'affinité,
  seulement « il vous respecte un peu plus »). **30 jours** entre deux demandes du même type pour un même mercenaire.
  L'Historique du mercenaire garde la réussite et l'échec (Idan, 2026-12-29, pour l'échec : « Une phrase pour tout » :
  « N'a rien voulu entendre de … »).
- À confirmer : la cible est tout membre au camp sauf le capitaine et le lieutenant ; valeurs **équipement compris** ;
  le Courage gagné est le Courage de base, pour de bon ; un échec compte pour les 30 jours.

## 5 — Salle de sport / terrain d’entraînement / cour intérieure

Un **seul bâtiment** pour les entraînements physiques, techniques et martiaux / maîtrise d'armes, avec une partie de
l'XP choisie au camp.

## 6 — Petit salon

Entraînement des **capacités mentales**. Le décor peut assumer le gag du beau canapé / divan de psychanalyse.

## 7 — Tours de magie

Apprentissage des sorts, entraînement des écoles de magie, développement des capacités magiques.

**L'École de magie** (Idan, 2026-11-01 ; `data/reference/camp-buildings.json`) :

- **un bâtiment** à construire puis **10 niveaux**, et **une salle par école** (Feu, Eau, Foudre, Vie, Nécromancie,
  Illusion, Invocation, Transmutation, Télékinésie), **10 niveaux** chacune, **au plus au niveau de l'École** (un niveau
  en chantier ne compte pas) ;
- **barème des bâtiments du camp** : le prix des chantiers (§1, Idan, 2026-12-24 ; avant : 500 × n² PO et 4 × n
  jours pour tous) ; **une seule salle en chantier à la fois par bâtiment** (Idan, 2026-12-26 : « Que ce soit pour la
  magie ou le ludus, on ne peut construire qu'une salle à la fois, comme le dortoir »), construction ou amélioration,
  les autres attendent ; le bâtiment lui-même monte en parallèle de sa salle, et les bâtiments en parallèle entre eux
  et avec le dortoir ; or payé au lancement, niveau atteint le matin du dernier jour ;
- **places** : **1 + 2 + … + niveau** (Idan, 2026-12-30 : « Le gain de niveau ne donne pas +1 place, mais +n places
  (n étant le niveau) » ; 1, 3, 6, 10… **55 au niveau 10**), pour l'École elle-même (la salle généraliste : Puissance
  magique ; la Réserve de mana se travaille au Sauna) comme pour chaque salle ; **605 places** quand tout est au
  niveau 10, Salle du Bâton comprise. La même règle pour tous les lieux à places (salles d'entraînement, travail), sauf
  le Dortoir et le Dispensaire ;
- chaque niveau de l'École réduira le temps d'apprentissage (par exemple −10 %).

**Directeur de l'École** : nommé comme l'intendant (§16 : il accepte toujours), une fois l'École construite ; un seul ; ni
le capitaine, ni un lieutenant, ni l'intendant, ni le médecin. Il ne devient pas lieutenant et ne compte pas pour les
10 mercenaires d'un lieutenant. Il agit sur l'entraînement à l'École, sur la chance d'apprendre un sort et sur
l'XP de Perfectionner (doc 12). Comme les autres maîtres et l'intendant, il
**peut partir en mission** et en garde du corps et **dort au dortoir** (Idan, 2026-12-01, §16), mais n'a pas d'autre
occupation : ni salle d'entraînement, ni corvée.

**Entraînement par affectation** (Idan, 2026-12-30 : « L'entrainement : Ils n'y vont plus seul. Il faut les affecter.
Par contre, quand ils y sont, ils restent jusqu'à nouvel ordre ») ; il remplace l'entraînement libre du 2026-11-02
(ordre tiré au hasard, test d'entrée, conseil du capitaine) :

- on **affecte** un mercenaire à une salle ou une aile construite, de n'importe quel bâtiment d'entraînement : dans la
  salle, le bouton **Affecter** (à la place de « S'entraîner personnellement ») ; dans Discuter (doc 15), **L'affecter
  à une salle** (le conseil devient un ordre) ; il y reste **jusqu'à nouvel ordre** ;
- **l'ordre est suivi** s'il reste une place (seuls les affectés en prennent une) ; sinon le bouton est grisé : **Plus
  de place** ; dans Discuter, une salle pleine n'est pas proposée ;
- le **capitaine** s'affecte comme les autres ; un intendant, un médecin, un directeur ou un maître **ne quitte pas son
  poste** ; nommé à un poste, il quitte sa salle ;
- **chaque matin, sans test** : tout affecté au camp, ni blessé ni fatigué, ni en train d'apprendre, s'entraîne dans sa
  salle ; **blessé, fatigué, en mission** (même programmée) ou **en train d'apprendre**, il ne gagne rien ce jour-là
  et **garde sa place** ; il la reprend à son retour ;
- **sans affectation, il se repose** et ne progresse pas ;
- on le **retire** d'une salle par la petite croix de sa carte (ou « L'en retirer » dans Discuter) : il se repose dès
  le lendemain ;
- une **corvée** (Cabane, Guilde, Palais) ou une salle, pas les deux : l'envoyer à la corvée le retire de sa salle, et
  l'affecter à une salle le retire de sa corvée ;
- au Cachot, il perd sa salle ;
- **gain par jour à l'École** = **80 × Intelligence / 50 × (1 + 0,1 × niveau de la salle) × (1 + niveau du directeur /
  100) × (1 + Transmission du savoir du directeur / 100)**, arrondi ; niveau du directeur : son école (sa Puissance
  magique en salle généraliste) ; sans directeur, ces facteurs valent 1. Salle 1 sans directeur (Intelligence 54)
  **95 XP** ; salle 3, directeur à 100, Transmission 48 **332 XP** ; salle 10, directeur à 120, Transmission 70,
  Intelligence 70 **838 XP** ;
- **gain ailleurs** : 80 × carac / 50 × (1 + 0,1 × niveau) × (1 + niveau du maître / 100) × (1 + Transmission du maître
  / 100), la carac selon le bâtiment (**Endurance** au Ludus, **Volonté** à l'Académie, **Dextérité** au Cercle…) ;
- à l'École, l'XP va à l'école de la salle, dont les **deux écoles opposées perdent chacune un quart** (doc 12) ; en
  salle généraliste, à la **Puissance magique** ; ailleurs, caractéristiques et résistances montent, et une arme, une
  catégorie ou un style fait reculer les autres comme en combat (doc 08) ;
- chaque maître gagne 20 XP de Transmission du savoir par élève de son bâtiment et par jour ;
- un affecté reste disponible pour une mission ;
- **les apprentissages sont parallèles à l'entraînement** (Idan, 2026-12-30 : « Pendant qu'il apprend, il ne gagne
  rien à l'entraînement, mais conserve son affectation ») : un sort, un port d'armure ou l'empoisonnement **ne prend pas
  de place** dans la salle où il s'apprend, et n'est plus limité par les places ; l'élève garde sa salle
  d'entraînement, sans y rien gagner tant qu'il apprend ; sa carte y dit ce qu'il apprend.

**Apprendre un sort** : avec le manuel, dans la salle de l'école du sort (sans y prendre de place), jusqu'à ce que
l'élève sache ; s'il part en mission, son apprentissage est en pause (§16) ; professeur facultatif ; règles au doc 12.

**Le hall de l'École, replié** (Idan, 2026-12-26 : « un bouton retractable : à l'ouverture, on a à un bandeau à gauche
avec marqué sur le côté Ecole de Magie. Au clic, il s'ouvre et met le bandeau actuel ») : à l'arrivée dans l'École, le
parchemin du hall est replié en un bandeau de sa hauteur, « École de magie » écrit de bas en haut, qui part du bord
gauche de la fenêtre de jeu, sans marge (« 0 pixel de marge »), coupé par elle ; on voit tout le hall et ses dix portes. Au clic, le parchemin se déplie depuis le bandeau en un quart de seconde ; ouvert, il le
reste pendant la visite (une salle, puis le retour au hall) ; sa languette « ‹ », au bord droit, ou Échap le replient.
Les salles gardent leur parchemin ouvert.

### Bâtiments d'entraînement (Idan, 2026-11-02 et 2026-11-03)

Sur le modèle de l'École : un bâtiment, un maître, une **salle principale** (ce qu'on y travaille sans aile) et des
**ailes**. Sauf mention contraire, chaque bâtiment se construit puis monte de 1 à 10 au barème habituel, ses ailes au
plus à son niveau, avec les places de l'École (1 + 2 + … + niveau, par salle) et l'entraînement par affectation.

**Les maîtres** : **le Doctore** (Ludus), **le Vétéran** (Académie), **le Maître des lames** (Cercle) ; plus bas, le
Maître des plaisirs (Palais) et le Dresseur (§8). Plus d'Alchimiste : le Labo d'alchimie est un lieu de travail
(ci-dessous). Nommés **comme le directeur**, une fois le bâtiment construit ; ils dorment au dortoir et partent en
mission (Idan, 2026-12-01, §16). Un mercenaire ne tient qu'un poste (intendant, médecin, directeur, maître, lieutenant).
**Niveau du maître** : sa valeur dans ce que travaille la salle (sa Force à la Meule…). Le directeur et ces trois
maîtres gagnent **20 XP de Transmission du savoir par élève de leur bâtiment et par jour**.

**Le gabarit des bâtiments d'entraînement** (Idan, 2026-12-26 : « Gabarit sur le Ludus »), sur un fond noir uni en
attendant leurs décors : à gauche, le parchemin du bâtiment, avec son titre, le sous-titre de niveau, la carte de son
maître (vacant : « Proposer le poste »), « Construire une salle » (« Chantier en cours » et le nom de la salle pendant
un chantier), « À l'entraînement » pour la salle principale (les mercenaires présents, §9) et l'amélioration. Ses salles
n'y sont pas, comme à l'École et aux Bains : le second bouton de la barre du bas mène au bâtiment et à ses salles
construites. « Construire une salle » ouvre la fenêtre « Construction des salles » de l'École, à droite du parchemin :
chaque salle à bâtir en vignette 16:9 à son dernier niveau, même pour le premier (Idan : « c'est l'effet Big Mac »), ce
qu'elle entraîne, son prix ou la fin de son chantier, les esclaves en pied ; pendant un chantier, les autres salles
attendent et le pied le dit. Une salle s'ouvre dans le même parchemin : son titre, son niveau, sa phrase, « À
l'entraînement » et son amélioration (« Ludus : niveau 4 requis » au-delà du bâtiment). Échap ferme la fenêtre, puis
ramène d'une salle au bâtiment ; plus de « Retour au camp ». Une image ou un picto attendu a sa case d'attente, hachurée
(l'image de l'amélioration d'une salle ; les bâtiments ont la leur, Idan84/Mercenaires#1103). Les vignettes des salles
sont celles des listes de Construction, pour tous les bâtiments à salles (Idan, 2027-01-01 : « Les miniatures des salles
derniers niveaux partout ou on peut construire ou ameillorer » ; `camp-buildings.json`, `image_construction`) : l'École,
le Ludus, l'Académie de la survie et le Cercle des Fines Lames ; la case d'attente pour une salle encore sans image.
Rien sous le nom du parchemin (Idan, 2026-12-27 : « Vire la ligne sous le nom ») : ce que fait le niveau (les
déserteurs repérés par la Tour de guet, la paie des gardes du corps au Cercle) reste au journal et à la ligne d'état de
la Construction. Sous « Améliorer », ce que le niveau suivant apporte (la brique « Améliorer », ci-dessous). Le Ludus d'abord, puis ceux qui n'ont que des salles (Idan, 2026-12-26 : « On étend le gabarit du Ludus aux
autres bâtiments ») : le Cercle des Fines Lames, la Tour de guet, la Caverne de la terreur. Puis (Idan, 2026-12-26 :
« Ici rien de particulier, comme le Ludus ») l'Académie de la survie, le Labo d'alchimie, la Grange du dresseur et le
Palais des plaisirs, avec ceux qui y travaillent (« Au Palais », une variante des mercenaires présents) ; et le Cachot :
les prisonniers (« Au cachot ») et « Avoir une discussion approfondie », grisé, à venir. Leurs actions (apprendre,
apprivoiser, corvées, cachot) passent par le menu Discuter de la fiche ; les montures restent à l'Intendance. La Cave
garde son ancienne page pour l'instant. Ces parchemins sont écrits par le template des parchemins (doc 23).

**La carte du bâtiment** (Idan, 2026-12-28 : « un module commun au Ludus et à l'Académie ») : la cour du Ludus,
l'Académie de la survie et le Cercle des Fines Lames (Chatty, 2026-12-31 : dix palais et quarante calques ; les salles
dessinées dans l'ordre Miroirs, Bal masqué, Boudoir, Salon de thé) ont leur décor à la place du fond noir. Le décor suit
le niveau du bâtiment ; ses salles construites y sont posées, chacune à son propre niveau, et une salle à 0 n'y est pas.
Au survol, la salle s'éclaire et sa bulle dit son nom, son niveau et le titre de ce niveau ; au clic, un léger zoom vers
elle, puis la salle, sur le fond de son niveau (Cercle : les quarante fonds de Chatty, Idan84/Mercenaires#1152). Le
blason de la compagnie est teint dans la bannière du Ludus, pas sur le bouclier de l'Académie (Idan, 2026-12-28 : « Si
tu vois que le blason marche pas, on ne le met pas »). Les autres bâtiments gardent le fond noir en attendant leur
carte. Un seul format de données pour toutes les cartes : `building-maps.json` (catalogue des données).

**La brique « Améliorer »** (Idan, 2026-12-26 : « un template avec des briques et des valeurs conditionnelles. On va
mettre ça sur toutes les pages du jeu »), la même sur tous les parchemins (Dispensaire, Bains et Sauna, École et ses
salles, Cantine, bâtiments d'entraînement et leurs salles) ; un écran ne lui donne que le bâtiment, tout le reste vient
des données (`camp-buildings.json`) et des règles. **Son image** : la vignette du dernier niveau, `image_construction`
(Idan, 2027-01-01 : « Vignette 10 »), sinon l'icône `image_amelioration`, sinon la case d'attente. **Son titre** :
« Améliorer », ou « Construire » s'il n'est pas bâti, puis `dans_la_phrase` (« le Ludus », « les bains »,
« l’école »), sinon « la salle ». **Sa ligne**, jamais « Niveau N », selon le cas : l'amélioration en cours, le niveau
maximal, la condition, la même partout (« Ludus : niveau 4 requis », « Bains chauds : niveau 2 requis » : sans accord à
faire), la salle du même bâtiment en chantier, sinon ce que le niveau suivant apporte, comme au Dortoir (« Réduit la
fatigue ») : les places qu'il ajoute, calculées (« +2 places »), puis `amelioration` : « Progrès plus rapides » pour une
salle d'entraînement, « Blessures plus courtes » au Dispensaire, « Moins de fatigue, plus de mana » aux Bains,
« Permet d’avoir plus de contrats » au Cercle, « Repère mieux les déserteurs » à la Tour de guet, « Bien manger est
une vraie expérience » à la Cantine. **Toujours une phrase** (Idan, 2026-12-27 : « Dans le composant améliorer, il
doit toujours y en avoir une et on doit la remplir » ; « Court, compréhensible sans donner de chiffres précis sur les
progres ») : un principe, jamais un chiffre (« Plus de bois, progrès plus rapides » à la Cabane, « Plus de cellules »
au Cachot, « Ses salles peuvent monter d’un niveau » à la Grange). Rien sous le nom du parchemin (doc 23). **Puis**
le prix (or, bois, pierre, jours) et les esclaves ; grisée s'il manque de quoi payer, si le bâtiment parent est trop
bas ou si une autre salle est en chantier.

**Ludus** — maître : **le Doctore**.

| Aile | Travaille | Info-bulle |
|---|---|---|
| **La Cour** (salle principale) | Résistance physique (les trois : tranchant, perforant, contondant ; 2026-12-24) | « Le Doctore frappe. On encaisse. Jusqu'à ce que ça ne fasse plus mal. » |
| **La Meule** | Force | « On pousse la meule à la place de l'âne. L'âne, lui, se repose. » |
| **La Longue Piste** | Endurance | « Dix tours du camp en armure. Le onzième, c'est pour avoir demandé combien il en restait. » |
| **La Course au Cochon** | Vitesse | « Le cochon est graissé. Le vainqueur le garde. Personne n'a encore gagné. » |
| **La Quintaine** | Esquive | « On frappe le mannequin, il tourne et rend le coup. On apprend vite à se baisser. » |
| **Le Réfectoire du Doctore** | Constitution | « Six œufs crus au réveil, bouillie et viande de cheval. Le corps suit, ou pas. » |

**Académie de la survie** — maître : **le Vétéran** ; salle principale, sans aile à construire : les **Boucliers** et
l'**apprentissage des armures** (ci-dessous).

| Aile | Travaille | Info-bulle |
|---|---|---|
| **Le Four** | Résistance au feu | « On y entre en armure. On en ressort cuit à point, ou endurci. » |
| **Le Frigo** | Résistance au froid | « Une nuit dans la glacière. Le Vétéran appelle ça “se rafraîchir les idées”. » |
| **La Décharge** | Résistance à la foudre | « Un mage en colère, une flaque d'eau, et vous dedans. » |
| **L'Assommoir** | Résistance au poison | « Le plat du jour est toujours un test. Personne n'a jamais su lequel. » |
| **Le Placard** | Discrétion | « On s'y cache pendant que le Vétéran vous cherche. Il cherche encore le dernier. » |

**Apprendre une armure à l'Académie** (Idan, 2026-11-03 : « comme un sort » ; sans le port, pas d'armure : doc 03) :

- **dans l'ordre** : légère, intermédiaire, lourde ; **ni manuel ni professeur** : le seul coût est le temps ;
- **le convaincre**, comme pour un sort : 10 + 80 / (1 + e^(−Δ/20)), **Δ = 0,5 × affinité avec le capitaine** + l'appui
  de l'intendant (50 % à affinité 0) ; une tentative par jour ; le capitaine sans test ;
- il entre le lendemain matin (annulable d'ici là), apprend dans la salle principale **sans y prendre de place** (Idan,
  2026-12-30) et n'a pas d'autre apprentissage ni corvée jusqu'à ce qu'il sache (une mission le met en pause : voir
  « Partir en mission », §16) ;
- **chaque matin** : chance = **100 / (1 + e^(−(X − 100)/20)) × (1 + 0,1 × niveau de l'Académie)**, au plus 95 %, **X =
  (Force + Endurance) / 2 − 10 par cran** (0 légère, 10 intermédiaire, 20 lourde) **+ Transmission du Vétéran / 5** s'il
  a lui-même ce port ; réussi : ce port et ceux d'en dessous. Moyen (Force 54, Endurance 59), Académie 1 : légère 11 %
  (**9 jours**), intermédiaire 7 % (14), lourde 4 % (23) ; avec un Vétéran à 48 de Transmission : légère 17 %
  (6 jours) ;
- **affinité**, comme pour un sort : +5 à l'entrée, −2 s'il refuse, +10 quand il sait, −10 si on le fait sortir avant
  (rien n'est acquis).

**Le Cercle des Fines Lames** — maître : **le Maître des lames** ; salle principale : **Dextérité**.

| Aile | Travaille | Info-bulle |
|---|---|---|
| **La Salle des Miroirs** | Lames longues | « On s'y bat contre son reflet. Il triche. » |
| **Le Boudoir** | Lames courtes | « Les dagues, les confidences et les coups bas. » |
| **Le Bal masqué** | Combat à deux armes | « Une rapière, une main-gauche, et surtout ne pas marcher sur les pieds. » |
| **Le Salon de thé** | Combat à une main | « La tasse dans une main, l'épée dans l'autre. Ne rien renverser. » |

Deuxième fonction : **les contrats de garde du corps** (Idan, 2026-12-30 : « On va brancher des missions de garde du
corps via le cercle des fines lames » ; règles : `game-core/guard-contracts.js`, constantes `guard.*`). Ils remplacent
l'ancienne garde du corps du tableau et son bonus de paie du Cercle (+ 5 % par niveau).

- **Un client chaque matin, peut-être** : P = 0,1 + niveau du Cercle ÷ 100 + niveau du Village ÷ 100 + (Dextérité +
  étoiles du Maître des lames) ÷ 1000 ; jamais si le Cercle n'est pas bâti ; sans Maître, sa part vaut 0. Le Village
  est au niveau 1 au début d'une partie (`village.level.start`). L'offre arrive en notification et ne vaut que ce
  jour-là (« Aujourd'hui ou c'est trop tard ») : on peut affecter un mercenaire qui a déjà une corvée ou une salle, ou
  courir recruter à la Taverne.
- **Son niveau** (1 à 10) : tiré entre ⌈étoiles du Maître ÷ 2⌉ − 3 et ⌈étoiles du Maître ÷ 2⌉ + 3, chaque valeur avec la
  même chance (« je garde l'arrondi à entier supérieur »), puis ramené entre 1 et le niveau du Cercle.
- **Le montant du contrat**, par jour : 20 × 1,5^niveau × 1D3, le dé tiré à l'arrivée, arrondi (niveau 1 : 30, 60 ou
  90 PO ; niveau 10 : 1 153, 2 307 ou 3 460 PO). Il suit le salaire moyen d'une étoile à l'autre : à × 1, un contrat
  de niveau n paie à peu près le salaire d'un mercenaire de n étoiles.
- **Ses prérequis, des tags** (Idan, 2026-12-30), tous dans `requirement-tags.json` (« on va les enregistrer dans un
  table large ») : le **genre** (Sexiste, Libidineux) ; un **préjugé** (Nanophobie, un Supremaciste par peuple,
  Chlorophilie, Chlorophobie, Oxiotophilie, Herpétophobie, Thériophilie, Snob, Esclavagiste, Pègre, Bourgeois,
  Sang-mêlé, Pur-sang, Démonophile, Dévot, Crapule, Procédurier) ; des tags **physiques** (Fort, Endurant, Souple,
  Rapide, Habile, Discret, Fouet, Arbalète, Estoc, Dague, Pistolet, Détecteur de pièges), **mentaux** (Intelligent,
  Courageux, Séduisant, Effrayant : l'Intimidation) et **spéciaux** (Armure lourde : il sait la porter ; Magicien : au
  moins N sorts ; Guérisseur : un sort de soin ou Médecine ≥ 25 × N ; Pyromancien, Télékinésiste : au moins ⌊N ÷ 2⌋
  sorts de l'école ; Professeur : Transmission du savoir). Un tag de valeur est validé à **25 × N**, N étant le niveau
  du contrat (de 25 à 250), lu sur la fiche avec l'équipement, sans les effets temporaires. Par niveau : 1, aucun ;
  2, genre ; 3, préjugé ; 4, genre et préjugé ; 5, genre et un tag physique, mental ou spécial ; 6, genre, préjugé et
  un tag physique, mental ou spécial ; 7, genre, préjugé, physique et mental ; 8, genre, préjugé, physique ou mental,
  et spécial ; 9, genre, préjugé, deux physiques ou deux mentaux, et spécial ; 10, genre, préjugé, physique, mental et
  spécial. Soit 1 268 combinaisons des niveaux 2 à 6, et 46 196 en tout. Les tags d'une offre sont **tirés à chances
  égales** (« avec un tirage à chances égales ? Oui »), case par case, selon `guard-contract-levels.json` ; la
  vérification les relit chaque matin et avant un changement d'équipement (`guard.tag.per_level` = 25).
- **L'offre à l'écran** (Idan, 2026-12-30 : « L'image d'illustration en carré le texte à côté. Je pense quelque chose
  de court et un petit texte drôle qui "justifie" les tags (qu'on ne verra pas) » ; « 30 / 300 / 1:1 ») : une image
  carrée, un titre de 30 caractères au plus et un texte de 300 caractères au plus. Chaque variante porte le chemin de
  son illustration. Plusieurs annonces peuvent partager la même scène. Les WebP sont déposés sur Hostinger dans
  `media/gardes/` (voir `docs/DEPLOYMENT.md`) : 720 scènes pour les 1 776 annonces (Chatty, lots 01 à 08). Si le
  fichier manque, la case hachurée reste visible. Les textes des niveaux 1 à 6 sont dans
  `guard-contract-texts.json` (Chatty) :
  une ligne par combinaison (1 269, dont `g1` pour le niveau 1, sans tag), plus ses **variantes** (Idan, 2026-12-30 :
  « un systeme de description alternatives » ; « pour les niveau 1 à 5, je vais lui en faire faire un peu plus ») :
  d'autres lignes de la même combinaison (`variante` 2, 3…, juste après la première) ; à l'arrivée du client, le jeu en
  tire une au hasard, à chances égales, parmi celles qui sont écrites, et l'offre la garde. Les niveaux 7 à 10
  reprennent le texte et l'image du niveau 6 (genre, préjugé, première aptitude) puis ajoutent une phrase par aptitude
  restante. Le jeu tire indépendamment une des dix variantes écrites pour chaque aptitude
  (`guard-contract-phrases.json`, 22 séries de 10 phrases de 60 caractères au plus). Au niveau 9, les deux aptitudes de
  même famille peuvent chacune fournir le texte de base. Le jeu choisit à chances égales entre les deux ordres de
  présentation disponibles, sans changer les prérequis du contrat. La phrase du tag spécial reste en dernier.
  Branchés même vides (« Branche les textes et les images, même vides ») : sans image, sa place ; sans titre, « Un
  client attend » ; sans texte, « Descriptif en cours de rédaction ».
- **Le parchemin de garde du corps** (V5 validée le 31 décembre 2026) porte la mention « Poste à pourvoir » juste
  au-dessus du titre de l'annonce, uniquement en présence d'une offre. Sous le récit, les « Exigences de la maison »
  utilisent les 50 libellés courts de `guard-contract-copy.json`. Le survol ou le focus au clavier révèle les conditions
  exactes et les seuils du contrat. Au niveau 1, toute cette rubrique disparaît. Quand le genre et un peuple précis sont
  exigés ensemble, une seule étiquette les résume (« Gobeline recherchée »). Les 20 formulations possibles conservent
  les deux critères de sélection. Sans genre imposé, le peuple seul suffit (« Gobelins uniquement »). Le montant
  quotidien et le bouton Capitaine « Affecter » restent côte à côte. « Affecter » ne montre que ceux qui remplissent
  les prérequis (« pour le bouton affecter, on peut directement filtrer les mercenaires qui répondent aux
  critères ? ») ; une carte grisée dit pourquoi (en mission) ; personne : « Personne à affecter. ».
- **Trois vues** (validées le 31 décembre 2026 ; Idan : « Si contrat en attente, vue de chatty avec un bouton à
  ajouter : Mes contrats. Si pas de contrat en attente : On arrive sur tout mes contrats ») :
  - **l'offre** (V5) et, dès qu'un contrat court, « Mes contrats » et leur nombre dans le coin haut gauche ;
  - **Mes contrats** : l'en-tête de Chatty, puis les contrats « en carré », dix par page : l'illustration du contrat,
    l'avatar du garde au coin, son nom et sa paie par jour ; sans offre, le Cercle s'ouvre sur cette vue ;
  - **le contrat**, au clic : la vue réduite de l'offre (« Contrat en cours ») avec, dans la colonne de droite,
    l'encart du garde (« L'avatar du mercenaire, son nom, son titre. Deux lignes : en poste depuis X jours. Chiffre
    d'affaires généré : XXX PO. Un bouton terminer le contrat ») ; « Terminer le contrat » prend la place
    d'« Affecter ». En poste depuis : les matins depuis le premier (« En poste dès demain » la veille) ; le chiffre
    d'affaires : ce que le contrat a payé (pas les matins où il était blessé).
  - La croix revient du contrat à « Mes contrats », puis de « Mes contrats » à l'offre.
- **Le mercenaire affecté** reste au camp (« c'est juste un boulot dans le village ») : il garde son lit et son salaire
  et, chaque matin payé, gagne **+1 de réputation** (`guard.daily.reputation` ; Idan, 2026-12-30 : « C'est pas
  beaucoup, mais c'est pas non plus une mission ou on tue des dragons ! ») et **10 XP** (`guard.daily.xp`) dans un
  domaine tiré à chances égales : ce que demandent les tags du contrat (Fort : la Force ; Dague : la Dague ;
  Guérisseur : la Médecine ; Pyromancien, Télékinésiste : l'école), sinon **Courage, Intimidation, Volonté ou
  Charisme** (`guard-contract-levels.json`, colonne `xp` : « pour les niveaux 1 à 4, ils gagnent en courage,
  intimidation, volonté ou charisme avant tout ! » ; de même aux niveaux 5 et 6 quand le seul autre tag est Armure
  lourde ou Magicien). L'onglet Évolution note la cause « Garde du corps ». Il quitte sa salle d'entraînement et sa
  corvée ; un maître perd son poste (« C'est l'un ou l'autre »). La compagnie touche le montant chaque matin.
- **On le retire quand on veut**, mais le contrat est perdu ; de même s'il ne remplit plus un prérequis, par exemple
  après un changement d'équipement (on prévient avant), ou s'il quitte la compagnie ou va au Cachot.
- **Sous contrat**, il ne part pas en mission et ne prend ni salle, ni corvée, ni apprentissage, ni poste : on le retire
  d'abord. Le capitaine, l'intendant, le médecin et les lieutenants ne prennent pas de contrat, ni un mercenaire en
  plein apprentissage (en attendant l'avis d'Idan). La recrue du jour, si : le contrat commence le lendemain matin.

**La Tour de guet** — salle principale **La Vigie** : **Perception** (« Là-haut, on voit venir les ennuis. Et la
pluie. ») ; une aile, **Le Créneau** : **Armes de tir** (« On tire sur tout ce qui approche. Le facteur ne passe
plus. ») ; apprises avec la **Perception**. Ni Armes à feu, ni Pièges, ni Courage, ni Volonté. **Pas d'instructeur**
(trop peu pour immobiliser un mercenaire ; peut-être un chef pour plusieurs bâtiments, plus tard). Elle repère les
déserteurs (§11) ; anticiper les attaques viendra avec la défense du camp.

**Le Labo d'alchimie** — un **lieu de travail** comme la Cabane du bûcheron (Idan, 2027-01-01 : « Le poste n'est plus
un poste de maître, mais juste un travail comme bûcherons ou mineurs » ; « On retire les salles du labo, c'est
certain ») : plus d'Alchimiste, plus de Poudrière ni de Cave, plus d'entraînement de la Résistance au poison. « Ça
bout, ça fume, ça sent le chou. Personne ne sait ce que c'est. » **Les alchimistes** :

- **1 + 2 + … + niveau** places, envoyés et retirés comme les bûcherons, sans refus ni perte d'affinité (un rôle de
  Travail, game-core/roles.js ; lumber.js, course `alchemy` ; textes : `alchemy-dialogue.json`).
- **De l'XP chaque matin de travail** (Idan, 2027-01-01 : « Rajoute simplement de l'xp en resistance au poison pour
  les alchimistes. 5xp / par jour ») : **+5** en Résistance au poison (camp-buildings.json, `xp_travail`).
- **Des potions pour l'Intendance**, comme un atelier (Idan, 2027-01-01 : « Ils fabriquent des potions et remplissent
  l'intendance » ; « calque les fonctionnements pour que ça soit harmonisé entre les salles ») : son métier est
  l'**Alchimie** (camp-buildings.json, `metier`, sans matière). Chaque matin, chacun prépare **100 × (valeur ÷ 100)²**
  PO, la valeur étant Alchimie + Artisanat ; au plus les **débouchés** d'un atelier (50 × 1,5^niveau du Village + 100,
  et 100 %, 150 %, 175 %… selon le nombre d'alchimistes), au prorata. Tout va dans **une cagnotte commune** (« ils se
  cumulent... Le total de l'or rapporté permet de faire des potions »). Dès qu'elle atteint la valeur de la potion qu'on
  prépare, la potion va à l'Intendance et la cagnotte en perd la valeur. Cette potion est **tirée au hasard et en
  secret** (« On ne choisit rien sur les potions et les poisons, c'est au hasard ») : l'une des 15 potions et fioles, à
  chances égales, d'un **tier au hasard entre 1 et ⌈niveau du Labo ÷ 2⌉** (« Tier pas fixe. Un haut labo peut faire tous
  les tiers, au hasard »), T4 au plus pour l'instant. Un alchimiste médian (Alchimie + Artisanat 97) prépare 94 PO par
  jour : deux ou trois petites potions.
- **L'XP de l'Alchimie** : 0,5 par PO qu'il prépare, autant à Artisanat, comme un atelier ; sa part compte dans son
  livre de comptes (Artisanat). Le journal du matin dit les potions de la journée.
- **Ce que montre le Labo** (Idan, 2027-01-01 : « on marque % de fabriquer un potion (on calcule en T1) ») : le
  module des mercenaires présents dit ses chances de fabriquer une potion demain, sa part sur la valeur moyenne d'une
  potion T1 (les 15 à chances égales, 50,4 PO), au plus 100 %. L'alchimiste médian (88 PO) : 100 % ; sans Artisanat
  (22 PO) : 44 %.
- Pièges n'est plus entraîné nulle part ; Armes à feu progresse chez le Pyrotechnicien (son XP du travail).

**Apprendre l'Empoisonnement des armes au Labo** (Idan, 2027-01-01 : « on le reserve à un mec qui bosse dans le labo »,
« en fonction de leur intelligence et de leur niveau d'alchimie ») : **seul un alchimiste du Labo** l'apprend, et il
continue d'y travailler pendant ce temps (son travail ne le retient pas ; agenda.js, `elsewhere` sans son travail ni
son apprentissage). Pour le reste, comme un port d'armure à l'Académie (même conviction, début le lendemain matin, sans
place prise, même affinité, rien d'acquis s'il arrête), **sans maître** (« on n'a plus de maitre à présent »). Chaque
matin, chance = 100 / (1 + e^(−(X − 100)/20)) × (1 + 0,1 × niveau du Labo), au plus 95 %, **X = (Intelligence +
Alchimie) / 2**, l'Alchimie étant sa valeur montrée (Alchimie + Artisanat, skill-categories.js). Intelligence 51,
Alchimie 40 + Artisanat 30 : 13 % au Labo 1. **Un seul apprentissage à la fois** (sort, armure ou empoisonnement).

**Le Village** (Idan, 2026-12-30 : « On ajoute une icone Village en bas à gauche […] elle ouvre justement vers une vue
avec guilde des mineurs et cabane du bucheron. On va les mettre au niveau 1 lors d'une nouvelle partie ») : le picto
Village de la barre du bas (le petit village, l'ancienne icône de Construction, qui a son casque de chantier : Chatty,
2026-12-31) ouvre sa vue : le fond noir, son parchemin, et au centre le tableau de ses bâtiments (doc 23), la Cabane du
bûcheron et la Guilde des mineurs. Toutes deux sont **au niveau 1 dès le début d'une partie** (`camp-buildings.json`,
`niveau_depart`) et ne sont plus dans le menu du Château. Le **Labo d'alchimie** y passe aussi (Idan, 2026-12-30 : « Tu
peux déplacer le labo d'alchimie dans le village ») ; il reste à construire, comme avant. Puis **les sept ateliers**
(Idan, 2026-12-30 : « ajouter les pages Ebeniste / Forgeron / Pyrotechnicien / Couturier / Enchanteur/ Bijoutier /
Tanneur ») : avec le Labo (l'Alchimie), un lieu par métier de l'Artisanat, dans cet ordre Travail du bois, Forge, Armes
à feu & Explosifs, Couture, Enchantement, Joaillerie et Travail du cuir. Ils sont **à construire** (Idan, 2027-01-01 :
« On va remettre au niveau 0 toutes les salles sauf la cabane et la guilde » ; avant, « Niveau 1 d'office »). Les sept
ont leur métier (ci-dessous) ; l'Enchanteur a en plus la copie des manuels.

**Se déplacer et affecter dans le Village** (Idan, 2027-01-01 : « il manque le bouton en bas à droite, à côté du
chateau du village pour se balader dans les différentes salles. Il manque un bouton Assigner dans toutes les salles du
village ! »). Dans le Village et dans chacun de ses bâtiments, le bouton du lieu, à côté de « Château » dans la barre du
bas, s'appelle « Village » : la vue du Village, puis ses bâtiments construits, dans l'ordre de son tableau
(`screen-ui.js`, `hudPlaceOf`). Le parchemin de leurs ouvriers a au pied le bouton « Affecter » des salles
d'entraînement, grisé quand c'est plein ; il ouvre le registre de la compagnie dans le même parchemin, le capitaine
d'abord, puis du meilleur au moins bon (le bois ou la pierre qu'il rapporterait, sinon son métier) ; une carte grisée
dit pourquoi. Il y va sans refus. La petite croix d'un ouvrier l'en retire (`lumber-ui.js`, `campWorkPresence`). Le
Palais des plaisirs, qui a le même parchemin, l'a aussi.

**La boutique de l’Enchanteur** (`enchanter`, décors et titres validés par Idan le 1er janvier 2027 ; Chatty,
Idan84/Mercenaires#1174). Du pupitre du copiste à la chaîne de presses impériales, le chat accompagne chaque étape. Les
dix fonds laissent le côté gauche au parchemin ; le fond et la vignette suivent le niveau de la boutique
(`image_niveau`, doc 23). Les titres sont dans `camp-building-level-titles.json` ; celui du niveau 3, raccourci pour
tenir en 26 caractères (Idan, 2027-01-01 : « En quatre exemplaires »).

| Niveau | Titre du décor | Fichier du fond et de la vignette |
| --- | --- | --- |
| 1 | Le Copiste sans le sou | `enchanter-01.webp` |
| 2 | La Plume buissonnière | `enchanter-02.webp` |
| 3 | En quatre exemplaires | `enchanter-03.webp` |
| 4 | Le Démon de l'encrier | `enchanter-04.webp` |
| 5 | Un sacré coup de presse | `enchanter-05.webp` |
| 6 | La Relieuse à huit pattes | `enchanter-06.webp` |
| 7 | Les Neuf Plumes du paon | `enchanter-07.webp` |
| 8 | La Rotative des arcanes | `enchanter-08.webp` |
| 9 | Le Palais des copies | `enchanter-09.webp` |
| 10 | L'Imprimerie impériale | `enchanter-10.webp` |

**Les métiers des ateliers** (Idan, 2026-12-30 : « je voudrais une formule ou le forgeron rapporte en Or, environ 75 Po
à la creation avec un systeme qui bloque autant par son niveau que par le niveau de la ville » ; « On va même
généraliser ça à tous les métiers : Tanneur / Bijoutier / Couturier / Pyrotechnicien / Ebeniste, chacun avec sa
"matière" et sa compétence ») ; règles : `game-core/lumber.js`, données : `camp-buildings.json` (`metier`) :

| Atelier | Compétence | Matière |
|---|---|---|
| Forgeron | Forge | Métal |
| Tanneur | Travail du cuir | Cuir |
| Bijoutier | Joaillerie | Bijoux |
| Couturier | Couture | Tissu |
| Pyrotechnicien | Armes à feu & Explosifs | Poudre |
| Ébéniste | Travail du bois | Bois |
| Enchanteur | Enchantement | — (des fragments de gemmes) |

- **10 niveaux** (« L'atelier a 10 niveaux »), au prix de la Cabane et de la Guilde (« Le prix des 10 niveaux :
  parfait ») : plutôt de la pierre pour le Forgeron, le Bijoutier et le Pyrotechnicien, plutôt du bois pour les trois
  autres. Ses places : la règle de tous les lieux (1 + 2 + … + niveau). Un rôle de Travail, sans refus (Forgeron,
  Tanneuse…) ; le capitaine, non.
- **Ce que forge chaque ouvrier**, chaque matin : **100 × (valeur ÷ 100)²** PO (« Soit il est mauvais et ça marche
  pas (comme les bucherons) »). La **valeur du métier** est le métier + **Artisanat**, comme une arme + sa catégorie
  (Idan, 2026-12-31 : « Oui, on aligne. On fait comme pour les armes ») : 52 PO à 72 (les 10 % les plus faibles), 90 à
  95 (la médiane), 149 à 122 (les 10 % les meilleurs). La fiche montre cette valeur ; Artisanat n'y a plus de chiffre
  (« on cache le chiffre […] on s'en servira certainement pour le bonheur » ; doc 03).
- **Les débouchés** de l'atelier : **50 × 1,5^niveau du Village + 100** PO (« On prend 50 × 1,5^niveau + 100 ») : 175
  au Village 1, 353 au 4, 480 au 5, 954 au 7, 2 983 au 10. Puis chaque ouvrier en plus en ajoute la moitié de ce qu'a
  ajouté le précédent (« chaque forgeron a en partie sa propre clientèle » ; « 3 Forgeron c'est 175%. 4, 187,5% ») :
  100 %, 150 %, 175 %, 187,5 %… vers 200 %.
- **L'or** : ce qu'ils forgent, au plus les débouchés, partagé au prorata de ce que chacun forge. Au début, un forgeron
  médian rapporte ce qu'il forge (88 PO) ; il faut une Forge de 66 pour buter sur les 175 PO du Village 1.
- **Le surplus** (ce qu'il forge au-delà de sa part) : **divisé par 2** (« on divise le surplus/2 »), il
  s'accumule ; dès qu'il atteint la valeur d'un objet de la matière tiré au hasard (toutes familles d'objets), au
  tier **⌈niveau de l'atelier ÷ 2⌉** (« le T = Niveau de la forge / 2 » ; « il y aura des T5 […] un fall back sur
  T4 »), l'objet va dans **son sac**. Retiré de l'atelier, il perd ce qu'il avait accumulé.
- Son livre de comptes note l'or sous « Artisanat ».
- **Son XP** (Idan, 2026-12-31 : « 0,5 XP par PO ») : chaque matin de travail, son métier gagne **0,5 XP par PO
  qu'il forge**, avant les débouchés, et Artisanat autant (comme Compagnon animal reçoit l'XP de chaque famille) :
  44 XP pour un forgeron médian (88 PO), un point tous
  les 8 jours environ, au rythme d'une salle d'entraînement sur l'année (47 → 98 en 365 jours). L'onglet Évolution
  note « Travail ». En plus, chaque matin (Idan, 2026-12-31 ; `xp_travail`), **+5** :

  | Atelier | +5 en |
  |---|---|
  | Forgeron | Marteau de guerre |
  | Pyrotechnicien | Armes à feu (la catégorie) |
  | Ébéniste | Bâtons (la catégorie) |
  | Couturier | Dextérité |
  | Tanneur | Fouet |
  | Bijoutier | Perception |
  | Enchanteur | Puissance magique |

  L'Alchimiste a des règles à part (Idan, 2026-12-31 : « on va faire des regles un peu différentes ») : les
  alchimistes travaillent au Labo d'alchimie (plus haut). L'Enchanteur, d'abord mis de côté avec lui, a les règles
  des ateliers (Idan, 2027-01-01, plus bas).
- **La fabrication** (Idan, 2026-12-31 : « le craft par destruction d'objets ! […] avoir des objets qualitatifs avec
  un peu de chance. De monter en tier, de faire en sorte que la compétence de l'artisan donne des objets avec plus de
  gemmes et de vider les stocks » ; « Tout me va ! ») ; règles : `game-core/lumber.js` (planCraft), constantes
  `camp.craft.recipe_*`, `gem_skill_cap`, `masterpiece_divisor` :
  - **cinq objets pour un du tier au-dessus** (« on peut faire 5 objet de T1 pour un T2 ») : de sa matière, de même
    tier, pris dans le stock de la compagnie (ni équipés, ni en vente). La matière reste cachée : l'écran ne montre que
    les objets que l'artisan accepte. Le T2 valant 5 T1, la recette est neutre en valeur ;
  - **le modèle** : celui d'un des cinq, tiré au hasard (« avec 5 différents ou 5 identiques ») : cinq identiques
    donnent le même au tier au-dessus ; 3 épées et 2 haches, l'épée 3 fois sur 5 ;
  - **le tier au plus** : un de plus que le surplus (⌈niveau ÷ 2⌉ + 1 : T2 aux niveaux 1 et 2, T3 aux niveaux 3 et 4,
    T4 aux niveaux 5 et 6, T5 dès le niveau 7), et jamais au-dessus du plus haut tier connu (« le jeu aura de maniere
    certain des objets T5 ») : le T5 s'ouvre dès qu'il a son multiplicateur de valeur ;
  - **les gemmes** : la règle de la création (doc 05), mais quand le nombre varie, il monte avec une chance égale à la
    valeur du métier ÷ 2 (au plus 95 %) ; un **chef-d'œuvre** une fois sur (Chance ÷ 10) % : le maximum
    d'emplacements (tier + 3) ;
  - **comme un apprentissage** : un objet par artisan et par jour, organisé au plus tard la veille ; les cinq objets
    sortent du stock (on peut annuler : ils reviennent), sont détruits le matin, et l'objet fabriqué va au stock de la
    compagnie. Ce jour-là, il ne travaille pas à l'atelier : ni or, ni XP. Absent (mission, blessure), il attend ;
  - **du travail d'avance** (Idan, 2026-12-31 : « il faut qu'on puisse lui donner du travail d'avance sur plusieurs
    jours... On vient avec 50 items, il a du boulot pour 10 jours ! ») : chaque artisan a sa file, la première chaque
    matin où il est là ; on annule n'importe laquelle. On choisit qui fabrique (« si on a plusieurs forgerons ») ;
  - **l'écran** (pré-maquette, Idan, 2026-12-31 : « Oui, l'écran » ; `prototype-web/craft-ui.js`, doc 23,
    brique `fabriquer`) : « Fabriquer » sur le parchemin de l'atelier ouvre le panneau des artisans ; pour l'un d'eux,
    sa file (« Demain », « Après-demain », « Dans 3 jours »…, chacune avec ses objets et « Annuler ») et « Ajouter » :
    les cinq cases, puis les objets qu'il accepte rangés comme à l'Intendance (dès le premier choisi, les autres tiers
    se grisent) et le bouton rouge « Fabriquer ». Le journal du matin dit l'objet fabriqué (et le chef-d'œuvre).
- **Ajouter un emplacement de gemme** (Idan, 2026-12-31 : « On continue avec nos 6 métiers... avec une fonction
  d'upgrade d'un objet. On veut pouvoir lui ajouter un emplacement de gemmes. Peu importe le tier, le max est de 12. Les
  chances de succès diminuent en fonction du nombre de gemmes déjà présentes et du tier élevé de l'objet. Ça doit nous
  coûter quelque chose » ; « ok » aux propositions de JC) :
  - un objet **de sa matière**, à moins de **12 emplacements** (`camp.craft.socket_max`), quel que soit son tier ;
  - **chance** = min(95, valeur du métier) × (1 − emplacements ÷ 12) × (6 − tier) ÷ 6 (`camp.craft.socket_chance_cap`,
    `socket_tier_ref`) : avec un métier à 95, 73 % pour un T1 à 1 emplacement, 53 % pour un T2 à 2, 32 % pour un T3 à
    4, 16 % pour un T4 à 6, 3 % pour un T5 à 10 ; tirée le matin ;
  - **coût** : une journée de sa file, comme une fabrication (ni or ni XP ce jour-là), et de l'or : ce que l'emplacement
    ajoute à la valeur de l'objet (valeur × 0,2, `gems.slots.value_factor`), payé en le prévoyant, rendu si on
    l'annule (ou si on le retire de l'atelier) ;
  - **échec** : l'or et la journée sont perdus, l'objet garde ses emplacements ; il revient au stock dans tous les cas ;
  - **l'écran** : dans sa file, « Ajouter un emplacement » : l'objet à choisir parmi ceux qu'il peut améliorer, sa
    chance et son coût, le bouton rouge « Ajouter l'emplacement » (grisé sans assez d'or) ; le journal du matin dit
    l'emplacement ajouté ou manqué. Une file vide montre « Rien de prévu » et les deux boutons.
- **La page** (pré-maquette, Idan, 2026-12-30 : « je te laisse faire les pages en mode premaquette ») : le gabarit
  de la Cabane (doc 23, page `atelier_metier`) : « À l’atelier » (ceux qui y travaillent et ce que chacun
  rapportera demain, sa part des débouchés avec l'équipe de demain ; Idan, 2026-12-31 : « Ce qu'il rapporte ») et
  « Améliorer ». On l'y envoie par le menu Discuter de sa fiche (« Chez le Forgeron »…),
  sans refus ; le journal du matin dit l'or de l'atelier. Les objets du surplus ne sont annoncés nulle part (Idan,
  2026-12-31 : « C'est un peu une surprise au joueur s'il fait attention ») : on les trouve dans son sac. Textes :
  `craft-dialogue.json`, un seul pour les sept (`{chez}`, `{atelier}`). Titres de niveau : ceux de Chatty
  (Idan84/Mercenaires#1164), dans `camp-building-level-titles.json` ; ceux de l'Enchanteur aussi (Chatty,
  Idan84/Mercenaires#1174).

**L'Enchanteur** (Idan, 2027-01-01 : « C'est une salle de travail dont la fonction est de recopier des manuels de sorts
de faire des petits enchantements pour la population. Ils travaillent avec les mêmes règles que les forgerons, avec la
compétence Enchantement. Ils gagnent aussi en xp en puissance magique, 5/jour » ; « Oui code ») ; règles :
`game-core/lumber.js`, données : `camp-buildings.json` (`metier.copie`), constantes `camp.craft.copy_*`,
`gems.fragment_value` :

- **Son travail** : les règles des ateliers, avec **Enchantement + Artisanat** (10 niveaux au prix de la Cabane,
  places, or plafonné par les débouchés et partagé au prorata, 0,5 XP par PO à Enchantement et à Artisanat) et
  **+5 XP de Puissance magique** par jour. Il ne fabrique rien et n'ajoute pas d'emplacement de gemme : il n'a pas de
  matière.
- **Son surplus** : divisé par 2, comme aux ateliers, il devient des **fragments de gemmes magiques** (« Il devient du
  fragment de gemmes magiques. Note le pour l'instant à 1 fragment = 1 PO. On définira ça après »), au stock de la
  compagnie comme le bois et la pierre (`company.gemFragments`). Ils ne se voient nulle part pour l'instant.
- **Copier un manuel de sort** (« On peut leur demander de dupliquer un manuel de sort. Cela prend du temps calculé en
  fonction de leur compétence dans l'école de magie et de leur capacité d'enchantement. Il faut bien entendu leur
  laisser le manuel pour qu'ils le copient. On en récupère deux ») :
  - un manuel du stock de la compagnie (pas à vendre), qu'on lui laisse : il sort du stock ; au bout, **le manuel et
    sa copie** y reviennent. La copie est un manuel ordinaire : elle **se revend** (« Oui ça se revend ») ;
  - il lui faut **au moins 1 dans l'école du sort** (« Un sort à forcement une école. L'enchanteur qui doit le copié à
    à minima 1 dans l'école ») ; il n'a pas besoin de connaître le sort ;
  - **la durée**, fixée en la prévoyant : **40 × (50 ÷ X)³ ÷ (1 + 0,1 × niveau de l'atelier)** jours, au jour
    supérieur, entre 1 et 40, où X = (Enchantement + Artisanat + école du sort) ÷ 2 (« Je verrais bien un délais de
    1jours pour les meilleurs à 15 - 20 jours pour les moins bons » ; « Le niveau de l'atelier raccourci la copie.
    Par contre, la copie est trop rapide […] on peut multiplier par 2 le temps de copie ») :

    | Enchanteur (Enchantement + Artisanat / école) | Niveau 1 | Niveau 5 | Niveau 10 |
    |---|---|---|---|
    | École à 1 (96 / 1) | 40 | 30 | 22 |
    | Recrue moyenne (96 / 31) | 18 | 14 | 10 |
    | Bonne recrue (122 / 47) | 8 | 6 | 5 |
    | Meilleure recrue (145 / 65) | 4 | 3 | 3 |
    | Maître (190 / 100) | 2 | 2 | 1 |

  - **comme une fabrication** : elle prend sa file, un jour de présence après l'autre ; absent (mission, blessure), elle
    attend. Ces jours-là, il ne travaille pas à l'atelier : ni or, ni XP du travail. Annulée, ou l'enchanteur retiré de
    l'atelier, le manuel revient et la copie commencée est perdue ;
  - **l'écran** (pré-maquette ; `prototype-web/craft-ui.js`, brique `fabriquer`, textes `craft-dialogue.json`,
    `copie`) : « Copier » à la place de « Fabriquer » (son image attend : la case d'attente) ; la file de l'enchanteur
    dit quand commence chaque copie et ses jours restants (« Demain · 11 jours », « Dans 12 jours · 11 jours »),
    chacune avec « Annuler » ; « Copier un manuel » : les manuels du stock, grisés quand il ne connaît pas l'école (la
    raison au survol), la durée pour lui (« 11 jours de copie ») et le bouton rouge « Copier ». Sur la page, sa carte
    dit « copie un manuel » ; le journal du matin dit le manuel copié.

**La Cabane du bûcheron** — un **lieu de travail**, sans salle ni entraînement (Idan, 2026-12-31 : « Tu peux virer les
salles, on retire le merlin et la masse... Ça devient juste un lieu de travail » ; avant, Le Billot y entraînait les
Haches). « On fend du bois toute la journée. Le bois, lui, ne se défend pas. » Pas de chef. **Les bûcherons** (Idan,
2026-11-04) :

- **1 + 2 + … + niveau** places à la Cabane (Idan, 2026-12-30 ; 55 au niveau 10). Envoyé au jour J, il commence le
  lendemain matin et continue chaque jour **jusqu'à ce qu'on le retire** ; retiré, il est libre le lendemain.
- **Un rôle de Travail, sans refus** (Idan, 2026-12-30 : « pas de refus de corvées. D'ailleurs, il faut retirer le terme
  corvée, mais mettre Travail ») : il y va sans test et quitte son rôle d'avant (sa salle d'entraînement, son poste
  d'officier ; game-core/roles.js) ; le capitaine ne travaille pas. En mission ou blessé, il garde sa place sans y
  travailler et la reprend à son retour (Idan, 2026-12-30) ; un fatigué travaille (Idan, 2026-12-04 : « Le travail,
  c'est la santé »).
- **Ni perte d'affinité, ni curseur de salaire** (Idan, 2026-12-30 : « On vire la perte d'affinité, on remplacera par
  le bonheur après » ; « tu peux aussi virer la politique sociale » ; « non pardon, pas les blessés ») : il touche son
  salaire entier ; seul le curseur des blessés reste à l'Intendance (doc 09 §7).
- **De l'XP chaque matin de travail** (Idan, 2026-12-30 : « Les bûcherons et les mineurs gagnent de l'xp ! ») :
  **+5** en Force, Haches (la catégorie), Hachette et Endurance (camp-buildings.json, `xp_travail`). L'arme et la
  catégorie gagnées font reculer les autres, comme au combat et à l'entraînement ; l'onglet Évolution note « Travail ».
- **Effet : du bois** (ci-dessous).

**Bois et pierre** (Idan, 2026-11-18 ; règle revue le 2026-12-30) :

- **Stock de départ** : 1 000 bois, 1 000 pierre, affichés à côté de l'or.
- **Rien tant que personne ne bosse** : le bâtiment seul ne rapporte rien.
- **Chaque matin**, chaque ouvrier rapporte **40 × (Force ÷ 50)²**, la Force **avec l'équipement**, du bois à la
  Cabane, de la pierre à la Guilde des mineurs : Force 10 → 2, 35 → 20, 50 → 40, 55 → 48, 77 → 95, 110 → 194.
- **L'outil** (Idan, 2027-01-01 : « un bonus / malus en fonction de la hachette et du pic de guerre. Genre au dessus /
  dessous de 50 ») : × **1 + (valeur − 50) ÷ 100**, la Hachette du bûcheron, le Pic de guerre du mineur, leur valeur
  montrée (arme + catégorie ; camp-buildings.json, `outil_travail` ; `camp.resources.tool_*`) : 0 → × 0,5, 25 → × 0,75,
  50 → × 1, 100 → × 1,5. Ils gagnent de l'XP dans leur outil en travaillant : le bonus monte avec le temps.
- **Le bâtiment multiplie** ce qu'il rapporte par **1 + (niveau du bâtiment + niveau du village) ÷ 100** : × 1,02 aux
  niveaux 1 et 1, × 1,2 aux niveaux 10 et 10. Arrondi par ouvrier.
- **Usages** : les chantiers (§1, Idan, 2026-12-24) ; le marchand du village les achète et les vend au cours du jour
  (doc 18 §13).

**Relance après un refus** (Idan, 2026-11-04), pour tout test de refus :

- apprentissages, échanges d'équipement (doc 05) : **une seule relance**, **Intimider** ou
  **Convaincre**, ou « Laisser tomber » ; puis c'est non pour aujourd'hui ;
- **Intimider** refait le test en ajoutant l'**Intimidation du capitaine** (médiane 38) ; **Convaincre**, son **Charisme
  ÷ 2** (médiane 27) : un test à 50 % passe à ~77 % ou 70 % ;
- la perte d'affinité qui suit est **× 2** si on l'a intimidé, **× 0,5** si on l'a convaincu : celle du refus si la
  relance échoue, celle de l'accord si elle réussit ; échange d'équipement : le gain est annulé s'il a été intimidé ;
- **apprentissages** (sort, professeur, port d'armure, empoisonnement) : refus −2 d'affinité ; relance ratée −4
  (intimidé) ou −1 (convaincu) en tout ; réussie, il entre le lendemain, mais **intimidé, il perd les +5 du premier
  matin ; convaincu, il les garde** (de même pour le professeur et ses +3) ;
- **postes** et **travail** (Cabane, Guilde, Palais) : plus de refus, donc plus de relance (Idan, 2026-12-01 ; §16 ;
  2026-12-30) ;
- **relance échouée** : en plus de « Partir », « **Au cachot !** », s'il reste une cellule (§11).

**La Guilde des mineurs** — un **lieu de travail**, sans salle ni entraînement, comme la Cabane (Idan, 2026-12-31 ;
avant, Le Puits y entraînait les Armes contondantes). « On y descend avec une lanterne, on en remonte avec un
marteau. » Pas de chef. **Les mineurs**, comme les bûcherons : mêmes places, sans test non plus, sans perte ; **+5 XP**
chaque matin de travail en Force, Pic de guerre et Constitution (Idan, 2026-12-30) ; **effet : de la pierre**. **Un
seul travail à la fois** : l'envoyer à la mine le retire de la Cabane (mine dès le lendemain).

**Les dernières armes** (l'Ermitage et le Hall des Berserkers sont abandonnés) :

- **La Caverne de la terreur** — salle principale **La Gueule** : **Courage** (« On y entre en héros. On en ressort en
  courant. ») ; aile **Le Hérisson** : **Armes d'hast** (« Des piques partout, et quelque chose de gros derrière. ») ;
  apprises avec le **Courage** ; pas de chef ; peut-être des cristaux plus tard.
- **Haches, Combat à deux mains, Armes contondantes** : plus de salle depuis que la Cabane et la Guilde sont de simples
  lieux de travail (Idan, 2026-12-31 : « on retire le merlin et la masse »). Le tableau « Architecture des bâtiments »
  les place ailleurs (« on évolue vers ça ») : Le Billot (Haches) et Le Merlin (Combat à deux mains) au Cachot,
  « L'atelier de gestion de la colère » (Armes contondantes) au Centre de bien-être. À brancher.
- **Bâtons** : la **Salle du Bâton** de l'École de magie (« Un bâton de mage, c'est d'abord un bâton. Demandez au
  gobelin qui a ri. »), comme une salle d'école.
- **Le Sauna** des Bains chauds : **Réserve de mana** (« On transpire, on médite, on remplit sa réserve. Surtout de
  vapeur. »), appris avec la **Volonté** ; au plus au niveau des Bains (5) ; les Bains eux-mêmes n'ont pas de places.
- **Armes articulées** : au Palais des plaisirs. **Combat à mains nues** : désactivé (doc 03). L'artisanat attendra les
  bâtiments de fabrication.

**Le Palais des plaisirs** (« Il faut que ça soit rentable d'y faire travailler des mercenaires ») :

- salle principale **Le Grand Salon** (« Sourire, écouter, ne jamais annoncer son prix en premier. ») : on y travaille,
  on ne s'y entraîne pas (le Charisme ne s'entraîne pas) ; une aile, **L'Arrière-salle** : **Armes articulées** (« On y
  apprend le fouet. Officiellement, pour le dressage. »), apprises avec le **Charisme** ;
- **le Maître des plaisirs**, nommé comme les autres maîtres et choisi sur son Charisme, aide
  l'Arrière-salle et **multiplie l'or de chacun par 1 + son Charisme ÷ 200** (Charisme 60 : +30 %) ;
- **le travail**, comme à la Cabane (mêmes places, un seul travail à la fois, sans test ni refus, ni perte d'affinité) ;
- **or de chaque journée = Charisme × (1 + 0,2 × niveau de réputation)** (1 à 15), arrondi : ~55 PO pour un faible
  (Charisme 39, niveau 2), ~86 pour un moyen (54, niveau 3), ~124 pour un très bon (69, niveau 4) ; le salaire médian
  est de 48 PO.

**Sur la fiche complète** (Idan, 2026-12-20 : « court. Pas de montant d'xp. Juste "A la meule du ludus" ») : libre et
affecté à une salle, sa pastille d'état dit où il est, sans l'XP : la salle puis son bâtiment (« À la Meule du
Ludus », « À l'Assommoir de l'Académie ») ; la salle principale, le bâtiment seul (« Au Ludus ») ; une salle d'une école de
magie, la salle seule (« À la Salle du Feu »). Les noms des bâtiments : `character-sheet-copy.json`, `camp.entrainement`.

## 8 — Bâtiments pour animaux et montures

Des structures selon les espèces (écuries, souille, antre pour dragon, autres à définir), pour des unités montées, y
compris volontairement extravagantes : une troupe sur plusieurs dragons.

### La Grange du dresseur et les Écuries (Idan, 2026-11-07)

Données : `data/reference/mounts.json` ; fiches des animaux : doc 04.

- **Grange du dresseur** : à construire, puis 10 niveaux au barème habituel. Son maître, le **Dresseur** (Animal,
  Intelligence, Charisme, Intimidation), nommé comme les autres maîtres et choisi sur son Compagnon animal, aide à
  apprivoiser.
- **Ses ailes**, au plus au niveau de la Grange, mêmes prix et durées, chacune avec **les places de tous les lieux**
  (1 + 2 + … + niveau, 55 au niveau 10 ; Idan, 2026-12-30 : « Je veux pleins de dragons »), pour les animaux qui y
  logent comme pour ceux qui s'y entraînent ; chaque animal loge dans la sienne : **Écuries** (chevaux, licorne,
  Pégase), **Chenil** (loup, cerbère, molosse), **Serre** (les papillons), **Souille** (les bêtes à cornes,
  2026-11-16). On s'entraîne à la Serre avec son papillon
  (Papillons et Compagnon animal), à la Souille avec sa bête (**Bêtes à cornes** et Compagnon animal). Le Nid de griffon
  viendra avec le griffon. Cinq ailes de plus (Idan, 2026-12-26), mêmes prix, durées et places, chacune avec sa
  compétence : la **Volière** (les rapaces, Rapaces), la **Tanière** (les dragons, Dragons), la **Toile** (les
  araignées, Araignées géantes), la **Fauverie** (les félins, Félins), la **Fosse** (les grands monstres, Grands
  monstres). Pas encore d'animal pour elles ; leur phrase reste à écrire. Leurs titres de niveau sont ceux de Chatty
  (Idan84/Mercenaires#1164).
- **Ses compagnons animaux dans la Grange** (Idan, 2026-12-26 : « On fait l'équivalent de la bibliothèque de l'école
  de Magie avec les avatars des montures, puis on choisit un mercenaire. Pour les salles de la grange, on fait comme
  les salles des écoles » ; 2026-12-27 : « On remplace Monture par compagnon animal.. Personne ne monte certains
  papillons ») : au hall, « Compagnons animaux » ouvre le registre de ceux de l'Intendance, avec leur avatar, leur
  famille et leur entretien ; « Proposer à… » range les mercenaires par niveau dans la famille de l'animal, avec leur
  chance de l'apprivoiser en un jour, et le lui propose comme l'Intendance. Chaque aile bâtie a son raccourci vers les
  compagnons de sa famille, grisé quand il n'y en a pas (doc 23 ; `barn-ui.js`). « Apprivoiser » (Idan, 2026-12-29 :
  « Tu peux le mettre dans la grange et dans les salles de la grange, comme les sorts ? »), au hall et dans chaque aile
  pour sa famille, grisé sans compagnon : ceux qu'un mercenaire a reçus sans les avoir apprivoisés, son nom, sa chance
  d'un jour (ou ce qui l'en empêche) ; « Apprivoiser » l'inscrit pour le lendemain, comme le menu Discuter de sa fiche,
  puis « Annuler » ou « Le faire sortir ».

| Animal | Aile | Entretien | Rang d'échange | Alignement | Entêtement | Places | Vendu par | Capture (doc 17 §23) |
|---|---|---:|---:|---|---:|---:|---|---|
| **Pégase** (2026-11-09) | Écuries | 40 PO | 4 | neutre bon | 75 | 1 | Aymeric Belcomptoir (doc 18) | Chasse au pégase, dès 3★ bronze |
| **Cerbère** | Chenil | 35 PO | 4 | loyal mauvais | 40 | 1 | Bruga Roc-Fendu, Ogres des montagnes | |
| **Molosse de guerre** | Chenil | 5 PO | 1 | neutre mauvais | 25 | ½ | Kippa Ressortdor, Gnomes des villes | |
| **Papillon télépathe** | Serre | 3 PO | | chaotique bon | | ½ | Callie Loincompas, Explorateurs | non |
| **Papillon vénéneux** | Serre | 4 PO | | chaotique neutre | | ½ | Jasper Bonnebourse, Halflings des cités humaines | Chasse aux papillons |
| **Papillon géant** | Serre | 10 PO | | neutre bon | | 1 | Dottie Mielbruyère, Halflings des villages isolés | non, seulement vendu |
| **Sanglier de combat** | Souille | 15 PO | 3 | chaotique neutre | | 1 | Draz Crinsauvage, Orcs des steppes | Chasse au sanglier |
| **Mammouth de guerre** | Souille | 50 PO | 4 | neutre | | 2 | Hroska Crocs-de-Neige, Tribus nordiques | Chasse au mammouth |
| **Tricératops** (2026-11-17) | Souille | 70 PO | 4 | neutre | | 2 | Azhiss Kaal'Thesh, Reptiliens des cités-temples | Chasse au tricératops |

Cases vides : voir les fiches (doc 04). Entêtement du Pégase (Intelligence 80 + Volonté 70) ÷ 2 : un cran d'écart, 25 %
par jour ; trois, 1,6 %. Cerbère : (20 + 60) ÷ 2. Le rang 3 est celui du destrier et du loup. Valeur : mammouth
15 000 PO, tricératops 21 000 PO. Titres « à dos de … » : pégase, cerbère, sanglier, mammouth, tricératops, papillon
(géant, pour un petit qui le monte). Les places prises comptent les demi-places (« 1,5 / 2 »).

- **Capture** : les ennemis ont des montures, mises KO au combat. Après une victoire, chaque monture **capturable**
  restée KO, et chaque **loup de la Cour de sang**, passe le **test de survie** : le jet de mort de nos mercenaires (doc
  10 §3 : à 0 PV ou plus, elle vit ; sous 0, mort = −500 × PV ÷ PV max − Volonté ÷ 20 %, au plus 90 %). Un cheval qui a fui, ou qui
  est parti avec son cavalier, est perdu.
- **Arrivée** : après un contrat, les montures rentrent **avec l'escouade** et prennent une place dans leur aile
  (tableau), sinon elles sont **relâchées**.
- **Entretien** : chaque matin, par animal (destrier 10 PO, licorne 30 PO, loup 10 PO ; les autres : tableau), avec les
  salaires. Si la caisse ne suffit pas (Idan, 2026-11-10) : celui d'une monture est dû à son cavalier ; sans propriétaire ou à celle du capitaine,
  au Dresseur ; sans Dresseur, elle est relâchée (les dettes, doc 09). Relâcher une monture sans propriétaire libère sa
  place.
- **Une monture est un objet**, qui s'achète et se vend, sans tier ; sans propriétaire, à l'Intendance ; où
  qu'elle soit, elle loge dans son aile (sa place, son entretien). Achat et vente : doc 18 §12 bis.
- **Son nom** : tiré de la liste de son animal (24 noms chacun), qu'aucun autre de nos animaux ne porte (liste épuisée :
  suivi d'un numéro) ; **renommable**. Elle garde son espèce (« Destrier ») pour les marchands ; en combat, celles d'en
  face restent « Destrier de … ».
- **La proposer à un mercenaire** : il accepte ou refuse, au jet des échanges d'équipement (doc 05), à son **rang
  d'échange** (le destrier comme un T3, la licorne comme un T4). Acceptée, elle est **dans son inventaire, non
  équipable** tant qu'il ne l'a pas apprivoisée. Celle d'un mercenaire ne se vend ni ne se relâche ; s'il meurt, elle
  revient à l'Intendance. Après une mission, elle se repose comme un mercenaire (blessée ou fatiguée ; doc 04, « Combat
  à cheval »). Plusieurs montures possibles, une seule équipée.

### S'entraîner avec son compagnon (Idan, 2026-11-07)

Les **Écuries** (Équidés) et le **Chenil** (Canidés) entrent dans l'**entraînement par affectation** (§7), avec le
Dresseur comme maître ; **seulement pour celui qui y a son animal apprivoisé**, pas au
repos ; leurs places sont celles des animaux. **Gain** : la formule de l'entraînement, avec la **moyenne de ses
Charisme, Intelligence et Intimidation** ; la famille de l'animal et **Compagnon animal** montent chacune du gain, sans
recul des autres familles. Le Dresseur gagne 20 XP de Transmission du savoir par élève et par jour.

### Apprivoiser (Idan, 2026-11-07)

- **Qui** : le mercenaire à qui est la monture, s'il peut la monter (« un ogre ne peut pas monter sur un cheval » : sa
  taille, les places du dortoir de son peuple, sous le gabarit de la monture). Un compagnon (le loup) s'apprivoise par
  tout le monde : qui ne peut pas le monter l'emmène à pied (doc 04). Il faut la Grange. **Par monture**, pas par
  catégorie : s'il perd un cheval, il doit en apprivoiser un autre.
- **Quand** : il entre à la Grange le lendemain matin (annulable d'ici là) ; ni autre apprentissage ni corvée jusqu'à la
  fin ; une mission le met en pause (§16). Une monture à la fois.
- **Chaque matin**, dès le matin qui suit son entrée, deux tests à réussir le même jour :
  1. **Dressage** : X = moyenne de ses Intelligence, Charisme, Intimidation, Compagnon animal et compétence de la
     famille de la monture (Équidés…) + **bonus du Dresseur** (s'il n'est pas l'élève) = (Compagnon animal +
     Intelligence + Charisme + Intimidation du Dresseur) ÷ 20, environ +10 ; chance = 100 / (1 + e^(−(X − 60) / 10)) :
     50 % à X = 60. Le Chapeau du dresseur de l'élève ajoute son pourcentage à Compagnon animal + la famille (doc 05,
     Idan, 2026-12-31).
  2. **Alignement** : écart = crans sur l'axe Loyal–Chaotique + crans sur l'axe Bon–Mauvais (0 à 4) ; sans écart, réussi
     d'office ; sinon chance = 100 × ((100 − entêtement) ÷ 100)^écart, **entêtement** = (Intelligence + Volonté de
     l'animal) ÷ 2, sans autre caractéristique (« je veux qu'on evite au max d'ajouter des caractéristiques »). La
     licorne (82,5) : 17,5 % pour un cran, 3 % pour deux, 0,5 % pour trois, **0,09 % pour quatre** (un orc chaotique
     mauvais : environ 1 pour 1000). Le destrier (20), neutre : 80 % pour un cran, 64 % pour deux (au plus).
- **Réussi** : il peut l'équiper (emplacement Monture) et sort de la Grange ; une monture apprivoisée par un autre ne
  s'équipe pas. Le Dresseur gagne 20 XP de Transmission par élève et par jour.
- **Le faire sortir**, la monture qui n'est plus à lui, le Cachot : rien n'est acquis.

### Les avatars des montures (Idan, 2026-12-21)

« Les montures vont avoir des avatars carrés et 9:16 » ; « j'en ferai plusieurs par type de monture ». Idan,
2026-12-22 : « comme les avatars de mercenaires, un dossier sur le FTP dans lequel le jeu va piocher un truc dispo ».
Les images sont sur Hostinger, dans `media/Avatars_Montures/`, nommées par Flow comme les mercenaires :
`Destrier_12.jpg` (le 9:16) et `Destrier_12_square.jpg` (le carré). Le type se lit dans le nom ou dans un sous-dossier
(son nom ou son code dans `mounts.json`, sans souci d'accents ni de pluriel). Index : `api/montures.php` ; catalogue :
`game-core/avatar-catalog.js` (`buildMountAvatarCatalog`), réuni à `data/reference/mount-avatars.json` (Git, vide). Un
type sans avatar : un cadre provisoire sur la fiche. La mise en ligne crée le dossier avec un `LISEZ-MOI.txt`.

- **À son arrivée** (capture, achat), avec son nom : un avatar de son type jamais donné ; à court, de préférence celui
  d'une **monture morte** ; puis un qu'aucune des nôtres ne porte plus ; puis un au hasard. Une monture d'avant les
  avatars en reçoit un dès qu'il en existe pour son type. Règle : `game-core/stables.js`, `giveAvatar`.
- « On pourra utiliser aussi ses avatars pour le combat » : pas encore branché.
- **Partout** (Idan, 2027-01-01 : « Tu peux aussi brancher son avatar partout.. Je le voyais pas dans les min de
  l'intendance ») : sa case d'objet (Réserves de l'Intendance, marchands, échanges, fiche) montre son avatar carré,
  sans cadre de tier, comme un manuel ; sa carte aussi. Sans avatar, le picto. On n'en tire jamais à l'affichage.

### Le sexe des compagnons animaux (Idan, 2027-01-01)

« Tu peux rajouter à chaque animal compagnon un attribut sexe (F ou M) » ; « mais pas des anges ». F ou M, à chances
égales, dès sa création (`game-core/mercenary-generator.js`, `sex`) ; les invocations n'en ont pas. Gardé en base, pas
affiché (Idan, 2027-01-01 : « On les mets en base... Ca aidera à gérer la reproduction..mais plus tard ? ») : la
reproduction n'a pas encore de règle.

### L'onglet Compagnon de la fiche complète (Idan, 2026-12-21)

« Donc faut ses compétences. Ses montures et quand on clique sur une des montures, on a le détail de la monture » ;
« Affichons les neufs ». En mode contenu (la passe de design viendra) ; blocs de la bible `k-animal`, `mo-montures`,
`mo-detail` ; mots : `character-sheet-copy.json`, `monture`.

Le mot (Idan, 2026-12-27 : « On remplace Monture par compagnon animal.. Personne ne monte certains papillons » ; « Si
Compagnon animal ne rentre pas (trop long, on met Compagnon ») : l'animal d'un mercenaire est son **compagnon animal**,
« Compagnon » quand la place manque (l'onglet de la fiche et de l'Intendance, l'emplacement de l'Équipement, la fiche
au survol, l'En bref), ses statuts au masculin (Équipé, Apprivoisé, Blessé). « Monture » reste là où l'on monte
vraiment : les cultures cavalières, la monture volante, les cavaliers ennemis, le combat à cheval. La particularité
de l'animal qu'on ne monte pas et qui se bat à côté (le loup d'un humain) s'appelle **Non montable** (Idan,
2026-12-27).

- **En haut** : Compagnon animal, puis ses neuf familles (`skills.json`) ; au survol, la compagnie (la moyenne des
  autres, de min à max). Une famille montre **famille + Compagnon animal** ; Compagnon animal, en tête, n'a plus ni
  chiffre ni survol (Idan, 2026-12-31 : « Idem pour compagnon animal » ; doc 03).
- **À gauche, ses montures** : l'avatar carré, son nom, son espèce, son statut (Équipé, Apprivoisé, À apprivoiser,
  À la Grange, Au repos). Un clic la montre à droite ; beaucoup de montures : les flèches du kit.
- **À droite, la monture choisie** : l'avatar 9:16 ; son nom (le crayon pour la renommer) ; espèce et famille ; son
  statut et son repos ; alignement, entretien, logement ; sa chance d'être apprivoisée en un jour ; « Trop grand pour la
  monter » ; son attaque (dégâts, type ; plus de pénétration depuis le 2026-12-24) ; ses particularités (Vol, Charge
  aérienne, Vision nocturne, Régénération, Non montable, Empoisonne, plusieurs attaques) ; ses compétences et ses
  sorts ; ses caractéristiques (dans l'ordre de la fiche d'un mercenaire) et ses résistances.

**La passe de design de Chatty** (PR 978, 2026-12-22 ; maquette validée par Idan). Le bandeau suit le cuir de sa
culture et met en avant la famille de la monture choisie ; au survol, la compagnie reste. Sans monture : l'écurie
(`assets/fiche/monture/ecurie.webp`), « Aucune monture ». Une seule : l'aperçu et les caractéristiques côte à côte.
Plusieurs : les vignettes, quatre par page (flèches, molette) ; au-delà de quatre, un filtre par famille si plusieurs
sont représentées ; à droite, Aperçu ou Caractéristiques. Les portraits viennent des avatars (9:16 et carré) ; sans
image, l'écurie dans la fiche et le picto dans la vignette. La légende descend pour les Dragons et les Grands monstres ;
un avatar peut préciser `legende` (`haut` ou `bas`). Aucune espèce ni règle ajoutée.

## 9 — Soins & mémorial

### Soins

Ils améliorent la qualité / vitesse de guérison, la récupération de fatigue et les capacités soignantes utilisées dans
la durée des blessures.

**Dispensaire et Bains chauds** (Idan, 2026-11-01) : à construire, puis **5 niveaux**, au prix du nécessaire (§1 :
300 × 1,6^(n−1) PO, du bois et de la pierre, 2 × n jours) ; un chantier par bâtiment, en parallèle du dortoir.

| Niveau | Prix | Jours | Total |
|---:|---:|---:|---:|
| 1 | 500 | 4 | 500 |
| 2 | 2 000 | 8 | 2 500 |
| 3 | 4 500 | 12 | 7 000 |
| 4 | 8 000 | 16 | 15 000 |
| 5 | 12 500 | 20 | 27 500 |

- **Dispensaire** : la durée d'une blessure (doc 10 §6, de 7 à 60 jours) est multipliée par **1 − 0,1 × niveau** (au
  moins 1 jour), pour les blessures reçues après la construction. Niveau 5 : 7 → 4 jours, 27 → 14, 48 → 24, 60 → 30.
- **Bains chauds** : la fatigue (doc 10 §5) dure **1 jour de moins par niveau**, au moins 1 jour (5 à 7 jours → 1 à 2 au
  niveau 5), après la réduction du dortoir (§4) ; la recharge du mana au camp (doc 12) gagne **+5 % de la Réserve par
  jour et par niveau** (Volonté 52 : 36 % → 61 % par jour au niveau 5) ; une salle, **Le Sauna** (§7).

**Médecin** (Idan, 2026-11-01) :

- nommé comme l'intendant (§16 : il accepte toujours), **une fois le Dispensaire construit** ; un seul ; ni le capitaine, ni
  un lieutenant, ni l'intendant ; ne devient pas lieutenant ; comme l'intendant et les maîtres, il **part en mission**
  et dort au dortoir (Idan, 2026-12-01 : « oui le médecin, en première ligne ! » ; §16) ;
- **blessures** : durée × **1 − Médecine / 250**, en plus du Dispensaire (au moins 1 jour), pour les blessures reçues
  pendant qu'il est en poste. Médecine 46 (recrue moyenne) : −18 % ; 63 : −25 % ; 100 : −40 %. Dispensaire 1 et médecin
  à 50 : 10 jours → 8 ;
- **Renommée** : + sa Médecine tant qu'il est en poste (+46 pour un médecin moyen) ;
- **XP** : chaque blessé guéri pendant qu'il est en poste lui donne **40 XP de Médecine par jour** de blessure.

**La page du Dispensaire** (maquettes de Chatty validées par Idan, 2026-12-23 ; Idan84/Mercenaires#1010) : un fond par
niveau (`assets/dispensary/level-1.webp` à `level-5.webp`). Un parchemin d'accueil : le niveau, le médecin (le nommer ou
lui retirer le poste), « Voir les blessés » et l'amélioration. Les blessés : le module des mercenaires présents
(ci-dessous), du plus près de guérir au plus loin. « Nommer un médecin » montre les candidats dans le registre (20 par
page, 4 × 5), par Médecine décroissante ; la croix et Échap reviennent à l'accueil ; le bouton Château de la barre du
bas mène aux bâtiments. Sans blessé, la phrase de Chatty reste (Idan, 2026-12-23 : « On garde la phrase ! ») : « Aucun
blessé. Soit vous êtes remarquablement compétent, soit personne n'est rentré. » Son parchemin, comme ceux des Bains et
du Sauna, est écrit par le template des parchemins (doc 23).

**La page des Bains chauds** (maquettes de Chatty validées par Idan, 2026-12-23 ; Idan84/Mercenaires#1011) : un fond par
niveau (`assets/baths/baths-1.webp` à `baths-5.webp`) ; le parchemin : le niveau, la fatigue réduite, le mana récupéré,
« Voir les fatigués » (les mercenaires présents, du plus près d'être reposé au plus loin) et l'amélioration. Le sauna
se construit depuis cette page ; construit, sa porte (une par niveau du sauna, `door-1.webp` à `door-5.webp`) s'ouvre
d'un zoom sur son intérieur, un par niveau (`sauna-1.webp` à `sauna-5.webp`) : places, « À l'entraînement » (le
capitaine s'y inscrit, ci-dessous) et amélioration (au plus le niveau des bains). Le second bouton de la barre du bas
(Bains chauds, Sauna) et Échap ramènent aux bains ; plus de croix en haut du sauna (Idan, 2026-12-26).

**Les mercenaires présents** (Idan, 2026-12-26), le même module au Dispensaire, aux Bains, au Sauna et dans les salles
de l'École. La Salle généraliste n'est qu'un bouton du parchemin de l'École (« À l'entraînement »), qui ouvre le
module. Ailleurs, dans le parchemin du lieu, le bouton du dispensaire, dont l'intitulé varie (« Voir les blessés »,
« Voir les fatigués », « À l'entraînement »). Il ouvre à droite un parchemin de la taille de celui du marchand : le
titre en rouge (« Les mercenaires blessés », « Les mercenaires fatigués », « À l'entraînement »), la jauge du Dortoir
pour les lieux à places limitées, deux lignes sur le lieu, puis les cartes du registre du Dispensaire, sans filets
(portrait, nom, titre, et selon le lieu les jours restants, l'XP du jour, ce qu'il apprend ou « En pause »), dix par
page (5 × 2), flèches et molette ; un clic ouvre sa fiche. Dans les salles d'entraînement (Idan, 2026-12-30), en bas
du parchemin, centré, le bouton **Affecter** (grisé quand la salle est pleine) ouvre le registre de la compagnie dans le
même parchemin, le capitaine d'abord, puis du meilleur au moins bon dans ce que travaille la salle ; chaque élève
affecté (« Dès demain » avant son premier jour) a une petite croix en haut à droite pour le retirer de l'entraînement.
La croix du parchemin et Échap le referment, changer de lieu aussi. Les deux lignes sont validées (Idan, 2026-12-26) :
celle du Dispensaire est d'Idan, les autres reprennent la compétence travaillée par la salle. Dans le parchemin d'une
salle (Sauna, salles de l'École), sous le titre de niveau, ni les places (la jauge du module les montre) ni ce
qu'entraîne la salle ; pas de picto de l'école pour l'instant ; un peu d'air au-dessus de « Faire venir des esclaves » ;
pas de croix en haut : le second bouton de la barre du bas (le lieu et ses salles) et Échap (Idan, 2026-12-26).
Le parchemin du Dispensaire, des Bains et du Sauna est centré en hauteur entre la barre du haut et la chaîne de la
barre du bas (Idan, 2026-12-24), à la hauteur de son contenu, avec un peu d'air au-dessus de « Faire venir des
esclaves », comme les salles (Idan, 2026-12-26 : « Version ajustée »).

### Mémorial

**Le Mémorial** (Idan, 2026-11-09 : « un bâtiment souvenir ») est **là dès le début** (ni construction, ni niveau, ni
entretien) et a une **capacité illimitée**. Textes : `data/reference/memorial.json`.

- **Qui y entre** : tous les mercenaires morts dans la compagnie (jet de mort de fin de mission, éclaireur prisonnier
  jamais revenu (doc 04), déserteur tué en combat singulier (§11)) ; **pas les animaux**.
- **La galerie** (Chatty, PR 994, 2026-12-23) : plein écran, les barres du camp s'effacent ; dix portraits par page,
  du plus récent au plus ancien, en gris, en couleur au survol. Au clic, l'hommage : l'**avatar complet**, la **date du
  décès**, les jours dans la compagnie, la **cause** et l'**épitaphe** ; puis **son historique** (les pages de la
  fiche), arrêté au jour de sa mort, et son journal complet. Le bouton en haut à gauche et Échap remontent d'un cran,
  jusqu'au Château. La place de Nécromancie s'affiche sous les portraits.
- **Le fond** : la Veilleuse de la culture du capitaine, une par culture (les 32, validées par Idan,
  `prototype-web/assets/memorial/`) ; une culture inconnue ou une image qui ne charge pas : la chapelle.
- **La cause** (« un peu drôle, c'est mieux ! ») : un coup (corps à corps, tir, charge, contre la contre-charge, attaque
  d'opportunité, en fuite, dans le dos), sa propre arme (échec critique), un sort (feu, froid, foudre ou autre), son
  propre sort, le poison, une malédiction, le relevé en zombie, un camarade (« tir ami ») ; avec le tueur et l'arme ou
  le sort (« Arme du crime : Hache de guerre. ») ; une tournure drôle tirée une fois pour toutes.
- **L'épitaphe** : une centaine, délirantes (« Mort comme il a vécu : en retard sur l'initiative. »), au hasard,
  **jamais deux fois dans une même partie** tant qu'il en reste ; au masculin ou au féminin.

**Étudier la Nécromancie au Mémorial** (un mini bonus gratuit) : une salle d'entraînement (§7), ouverte **dès
le premier mort**, **une place**, le capitaine compris ; elle travaille la **Nécromancie** (ses écoles opposées
reculent, comme à l’École). **Niveau = morts ÷ 10**, sans arrondi ni plafond. Gain d’une salle de l’École,
**sans directeur** : 80 × Intelligence / 50 × (1 + 0,1 × niveau) ; Intelligence 50 : 81 XP par jour à 1 mort, 88 à 10,
160 à 100, 320 à 300.

## 10 — Grande salle du château

Lieu de vie et de discussions : conversations calmes, disputes / négociations, décisions sociales importantes, peut-être
les trophées.

## 11 — Prison

**Le Cachot** (Idan, 2026-11-04) — 10 niveaux, barème habituel, **1 + 2 + … + niveau cellules** (55 au niveau 10 ;
Idan, 2026-12-30 : « et de prisonniers (pour les nourrir..) ») :

- **qui** : tout membre, sauf le capitaine et ceux qui partent ou sont partis en mission ; depuis le Cachot, ou quand
  une relance a échoué (« Au cachot ! ») ;
- **tout de suite, jusqu'à ce qu'on le libère** ; il ne compte pas au dortoir (Idan, 2026-12-27 : « Il ne compte nulle
  part, ne mange pas à la cantine. D'ailleurs, il ne compte pas au dortoir non plus ») ;
- **à sa libération, sans lit** si le dortoir s'est rempli entre-temps (Idan, 2026-12-27 : « On accepte le débordement,
  mais on empêche le recrutement. S'il n'y a pas de lit pour lui, il reste en permanence dans un état fatigué ») : le
  dortoir déborde, on ne recrute plus, et il reste **fatigué** (« Fatigué · sans lit ») jusqu'au matin où un lit se
  libère (une place libérée, un dortoir agrandi) ; blessé, sa blessure passe d'abord ;
- il **perd son poste** (intendant, médecin, directeur, maître, lieutenant) et quitte sa corvée et son apprentissage
  (comme une sortie ordinaire) ;
- **affinité −10** en entrant, **−2 chaque matin**, qui **ne reviennent pas** à la libération ;
- **pas de salaire** ; ni mission, ni garde du corps, ni entraînement, ni corvée, ni apprentissage, ni poste ;
- les autres membres ne réagissent pas, pour l'instant.

Plus tard : les prisonniers ennemis, l'interrogatoire, les événements internes.

### La désertion (Idan, 2026-11-04)

- **Le test du matin**, après tout ce qui fait bouger l'affinité : chaque membre au camp, sauf le capitaine, dont
  l'affinité avec le capitaine a **baissé depuis la veille** (bilan sur 24 heures : −2 puis +5, pas de test). Chance de
  rester = **100 / (1 + e^(−(affinité + 60) / 10))**, de 1 à 99 % : 99 % à 0, 98 % à −20, 88 % à −40, 50 % à −60, 12 % à
  −80. D'abord avec le capitaine, puis avec **chaque lieutenant présent** (son affinité envers lui). Tous ratés : il
  part cette nuit.
- **Au cachot**, il ne part pas : il **veut partir** (plus de test) et tente de filer le matin qui suit sa libération.
- **La Tour de guet** le repère : **100 / (1 + e^(−Δ/15))**, **Δ = 10 × niveau − 55 − (Discrétion − 30)** (équipement
  compris), de 5 à 95 % ; sans Tour, jamais. Discrétion 30 (la moyenne) : 5 % au niveau 1, 42 % au niveau 5, 95 % au
  niveau 10.
- **Passé inaperçu** : il part avec ce qu'il porte **et son sac** ; on l'apprend au matin (par l'intendant s'il y en a
  un : « Brak a filé cette nuit, avec son sac. »). Son profil est gardé, pour plus tard.
- **Repéré** : une scène **au début de la journée**, une par repéré ; le jour suivant attend sa réponse, qu'on peut
  remettre à plus tard (Discussions, doc 16) :
  - **Intimider** ou **Convaincre** : une seule tentative, **dure** : 10 + 80 / (1 + e^(−Δ/20)), **Δ = 0,5 × affinité +
    Intimidation (ou Charisme ÷ 2) du capitaine − 60** ; capitaine moyen, mercenaire à −20 : 23 % ou 18 %. **Il
    reste** : **+20** d'affinité et **15 jours sans test**. Raté : restent les deux choix suivants ;
  - **le défier en combat singulier** (ci-dessous ; grisé si l'un des deux ne peut pas se battre) : gagné (il tombe ou
    fuit l'arène), **mis à mort** (Mémorial §9 ; héritage de renommée, doc 09) ou **épargné : il reste**, 15 jours sans
    test ; **perdu** (ou le capitaine se rend), **il part avec son sac** ;
  - **le laisser partir** : **+10** d'affinité (gardée dans son profil), et il part avec son sac.
- **En partant ou en mourant**, il quitte son poste, sa corvée et son apprentissage.

### Le Défi du capitaine

Idan, 2026-11-09 : « On va la faire gladiateur ! »

- **Défier** : depuis la fiche, à tout moment, sans limite par jour ; le capitaine et le défié au camp, ni blessés, ni
  fatigués, ni au cachot.
- **L'arène** : **15 × 15 cases**, un peu de décor, les deux au centre, face à face, à **3 cases** ; un contre un, avec
  l'équipement porté, sans monture ni compagnon ; personne n'est caché. Le combat des missions : on joue le capitaine,
  l'IA le défié.
- Le capitaine peut **se rendre** ; le défié non, mais il peut paniquer : **fuir l'arène est une victoire du capitaine**
  (« Il court, mais se fait rattraper par les autres »).
- **Le capitaine perd** (il tombe, ou se rend) : la fin de mission habituelle (jet de mort sous 0 PV, sa mort met fin à
  la partie ; sinon blessure ou fatigue).
- **Nous gagnons** : **Mise à mort** (Mémorial §9, cause « Défié par son capitaine », héritage de renommée) ou
  **Épargner** (pas de jet de mort, le **jet de blessure** comme à 0 PV s'il est tombé, et **+50** d'affinité).
- **La compagnie**, si nous gagnons : chaque mercenaire gagne **+5 d'affinité par case d'écart** entre son alignement et
  celui du défié (grille 3 × 3, 0 à 4 cases) ; **+10** aux alignements mauvais s'il est mis à mort, **+10** aux bons
  s'il est épargné.
- **Dans tous les cas** : **+150 XP d'Intimidation** et **+50 XP de Charisme** pour le capitaine, l'XP normale du combat
  pour les deux ; ni part du butin, ni réputation ; puis fatigue ou blessure de fin de mission, pour les deux.
- **Après un refus** (apprentissage, échange) : « Défier » est la troisième relance (grisée si l'un des
  deux ne peut pas se battre) et compte comme la relance du jour ; le duel compte comme depuis la fiche (verdict, XP,
  affinité de la compagnie). **Gagné et épargné, il cède** ; **perdu, le refus tient**, sans perte ni gain d'affinité en
  plus ; mis à mort, plus rien à demander. L'issue s'applique avant le bilan du duel.

## 12 — Embellissement / prestige kitsch

Un **gold sink** assumé : des améliorations surtout prestigieuses, qui alimentent la **renommée de la compagnie**
(immense statue dorée à l'effigie du capitaine, tapis érotiques, décorations volontairement excessives / ridicules).

## 13 — Forge

Travail du métal ; fabrication / modification d'équipement métallique ; enchantement magique associé.

## 14 — Atelier de couture

Cuir, vêtements, équipements textiles ; enchantement magique associé.

## 15 — Joaillerie

Bagues, amulettes, bijoux ; futurs systèmes d'enchantement / gemmes.

## 16 — Armurerie / Intendance

Stockage d'un **nombre limité** de matériels (capacité à définir) ; gestion de l'équipement mis à disposition ;
**échanges** à proposer pour récupérer un objet donné : le matériel attribué ne se récupère pas sans interaction. Un
onglet par grande catégorie, ses catégories en accordéon.

**L'écran, V4 de Chatty (PR 987, validée par Idan le 2026-12-23).** Le fond est l'une des 15 salles illustrées, choisie
par le niveau de renommée de la compagnie ; il ne dépend pas du stock. À gauche, un parchemin comme celui du dortoir :
l'intendant (Cruxor dès le jour 1), « Lui parler », « Nommer un intendant », puis Réserves, Salaires et travail et
Réunion du Comex (à venir, inactive). Pas de bouton retour (Idan, 2026-12-23 : « on peut le retirer vu qu'on a la barre
de menu ») ; une fenêtre ouverte prend toute la place, parchemin compris (« en grand ça le va »). Ses lignes ouvrent
des fenêtres :

- **Réserves** : une catégorie illustrée par onglet, des pages de trois rangées de sept objets, la fiche détaillée de
  l'objet choisi, « Donner à… » (la proposition d'équipement) et « À vendre ».
- **À vendre** : une étiquette réversible posée sur un exemplaire du stock et gardée par la sauvegarde. Tant qu'il la
  porte, il n'est plus proposé (équipement, échanges, manuels à l'École, montures à la Grange) et il passe en tête de
  « Vendre » chez le marchand ([doc 18](/design/#doc=18-merchants.md) §8). Seule la vente le retire du stock.
- **Salaires et travail** : le registre de la Politique sociale, le seul curseur des blessés
  ([doc 09](/design/#doc=09-reputation-renown-and-salaries.md) §7).
- **La discussion** avec l'intendant prend la boîte des conversations de la fiche. « Quelles sont nos dettes ? » donne
  le reste à verser et un remboursement par créancier ; les évaluations et le retrait du poste restent.

### Stock d'armes de départ (Idan, 2026-10-23)

À sa création, la compagnie reçoit un stock de rechange, sans propriétaire, à l'Intendance :

- **armes** : **2D20** (2 à 40), tirées parmi toutes les armes du référentiel, **boucliers compris**, doublons
  possibles, avec un poids **max(0,25 ; 1 + 2 × A)** : `A` additionne les intensités de la matrice de génération du
  **peuple** et de la **culture** du capitaine, sur l'arme et sur sa catégorie. Nain du chaos : Arquebuse 2 + 2 + 1 + 1
  = 6, poids 13 ; Hache de guerre 2 + 1 = 3, poids 7 ; Fouet 0, poids 1 ;
- **tier** : table de l'équipement de départ des mercenaires (doc 05), lue à la réputation du capitaine ; à la création
  (≈ 110 à 165) : environ 77 % T1, 20 % T2, 3 % T3 ;
- **armures** : **1D6 par type** (Vêtement, Légère, Intermédiaire, Lourde), tirées parmi les armures du type ; même
  table de tier ;
- **1D6** de chacun de ces objets, chacun d'un type tiré au hasard (doc 05) : **paires de bottes** (vitesse, esquive,
  perception ; même table de tier), **ceintures** (mana, endurance, courage), **amulettes** (puissance magique, volonté,
  chance), **capes** (résistance physique, esquive, discrétion), **paires de gants** (pièges, dextérité, force),
  **culottes** (charisme, intimidation, affinité), **bagues** (parmi onze : chance, courage, une par école de magie),
  **casques ou chapeaux** (constitution, intelligence, dresseur) ;
- **potions et fioles** : **1D6 de chaque sorte** (les douze potions et la fiole de poison, doc 05), chaque potion au
  tier de la réputation du capitaine (même table de tier) ; elles se donnent et se reprennent librement, sans
  négociation.

### L'intendant (Idan, 2026-10-24)

Le capitaine **nomme** l'intendant. Un seul intendant, jamais le capitaine. On lui parle à l'Intendance.

**Nommer et retirer le poste** (Idan, 2026-12-01), pour tous les postes (intendant, médecin, directeur de l'École,
maîtres) : le test d'acceptation « n'a plus trop de sens » depuis qu'ils partent en mission.

- **Nommé, il accepte toujours** (« oui mais on gagne de l'affinité ») : **+10 d'affinité** avec le capitaine.
- **« Lui retirer le poste »** : toujours possible (« on supprime mais on perd de l'affinité ») : **−10 d'affinité**.
- Les deux valeurs sont de JC, comme pour un lieutenant promu ou qui refuse (`camp_post.affinity.*`).
- Les nominations se font sur la page du bâtiment de chaque poste (Idan, 2026-12-01), plus dans la fenêtre
  Construction (Idan, 2026-12-23).
- **Qui** : une seule règle pour tous les postes et le lieutenant (`camp-posts.js`, `blocker`) : ni le capitaine, ni
  un prisonnier du cachot, ni une recrue du jour (grisée jusqu'au lendemain matin), ni le titulaire d'un autre poste.
  **On peut toujours nommer, même en mission** (Idan, 2026-12-27 : « On peut toujours nommé. Meme en mission. »). Les
  listes « Nommer un… » des bâtiments et le menu Discuter → Proposer un poste lisent cette même règle.

**Partir en mission** (Idan, 2026-12-01 : « Les maîtres des écoles ou même l'intendant peuvent partir en mission. C'est
trop coûteux sinon et ça permet de naturellement tourner. La seule contrainte pour eux, c'est qu'ils ne peuvent pas avoir
une occupation autre… le maître peut s'absenter pour aller se battre mais pas s'entraîner ») : l'intendant, le médecin
(« oui le médecin, en première ligne ! ») et les maîtres (directeur de l'École, Doctore, Vétéran, Maître des lames,
Maître des plaisirs, Dresseur) partent en contrat et en garde du corps en gardant leur poste :

- **leur poste compte pendant leur absence** (« comme si de rien n'était. Ils bossent en remote depuis la forêt ! ») ;
- ni salle d'entraînement, ni corvée ; ils peuvent **apprendre** un sort, une armure, l'empoisonnement, ou apprivoiser
  (le bloquer serait « trop restrictif ») ;
- ils **dorment au dortoir** (« On va les laisser en dortoir. J'ai trop de places actuellement ») ; seul le capitaine
  n'y prend pas de place.

**Occupé au camp, il part quand même** (Idan, 2026-12-01 : « les mecs qui sont en entraînement, en domptage, bref qui
sont au camp, faut qu'ils puissent partir le lendemain sans les retirer pour lancer la mission » ; « On a le petit
cartouche qui permet justement de choisir ») : sur l'écran de mission, son cartouche dit où il est (« À l'École », « Au
dressage », « À la Cabane »…), le survol ce que devient son activité. Seul le **Cachot** retient un mercenaire.

- **Apprentissage** (sort, port d'armure, empoisonnement, perfectionner) et **dressage** : **en pause** ; il reprend à son
  retour **une fois reposé** (ni blessé ni fatigué : « Une fois reposé »), là où il en était. Inscrit pour le
  lendemain, il entre à son retour, une fois reposé. Un **professeur** parti n'aide pas l'élève tant qu'il n'est pas
  rentré ; le directeur et les maîtres, à leur poste, aident toujours.
- **Il ne revient pas** (mort, capturé) : son apprentissage s'arrête le lendemain matin ; inscrit mais pas encore
  entré, son manuel revient à l'Intendance, comme pour une annulation ; une monture en dressage retourne à l'enclos.
- **Corvée** (Cabane, Guilde, Palais) et **salle d'entraînement** : il les **garde** et les reprend à son retour, sans
  rien y faire pendant la mission (Idan, 2026-12-30).

- **Évaluer les candidats de la Taverne** : comme le tavernier (candidat → catégorie → caractéristique), mais il répond
  par un chiffre, à ±20 % × (1 − Intendance/100) près (doc 14 §7) ; gratuit, et la réponse ne change pas si l'on repose
  la question.
- **Appuyer les échanges d'équipement** : Δ + 0,2 × son Intendance + 0,25 × l'affinité du mercenaire envers lui (peuple,
  culture, alignement). Intendance 50 et affinité +40 : « Troquer son T1 contre un T3 » (Int 20) passe de 42 à 62 %. Pas
  d'appui quand c'est à lui qu'on parle.
- **Détection des objets** (Idan, 2027-01-01 : « Chaque objet du coffre a son niveau d'intendance / 10 % de chance de
  gagner un tier (sauf s'il n'existe pas de tier supérieur pour cet objet) ») : seulement s'il est de la mission
  (Idan, 2027-01-02 : « la compétence de l'intendance, c'est seulement s'il fait partie de la mission »). Au retour
  d'une escouade dont il revient, chaque objet du coffre de la mission a Intendance ÷ 10 % de chance de gagner un tier
  (`steward.detection.divisor`). Intendance 50 : 5 % par objet. Pas le butin des morts, ni un manuel (sans tier), ni un
  objet déjà au plus haut tier connu (T4 ; le T5 viendra). Resté au camp ou mort en mission : rien. Rien ne l'annonce :
  le joueur ne voit jamais le tier. Sa fiche le dit (Idan, 2027-01-02 : « on doit voir une ligne avec l'explication
  sur la fiche de l'intendant ») : dans l'onglet Camp, à la place du conseil, « Détection des objets · Au retour d'une
  mission où il part, chaque objet du coffre a 3 % de chances d'être de meilleure qualité » (Intendance 30), sans tier.
- **5 XP d'Intendance par jour** (Idan, 2027-01-01 : « Il gagne 5xp d'intendance par jour ») : chaque matin
  (`steward.xp.per_day`), notées « Travail » dans l'onglet Évolution. Blessé, il ne les gagne pas (un officier blessé
  garde son poste sans son effet).

#### Le conseil de l'intendant (Idan, 2026-12-20)

« Une petite case qui serait le conseil de notre intendant qui dirait, Marcel, son meilleur fit, c'est ça. » Sur la fiche
complète (onglet Camp), une phrase, sans chiffre (« Il ferait un bon Doctore suffit ») : « Conseil de Marcel —
Celandor ferait un bon Doctore. » (« d’ » devant une voyelle : « Conseil d’Elrion ».)

- **Parmi quoi** : ce qu'on peut lui proposer aujourd'hui, les choix du menu Discuter : les **postes libres** (lieutenant
  compris), les **corvées** où il reste une place (Cabane, Guilde, Palais), les **apprentissages** (un sort, le
  perfectionner, un port d'armure, l'empoisonnement, apprivoiser sa monture) et **enseigner un sort**.
- **Sa valeur pour un choix** (« toutes les stats qui influent sur une fonction / corvée ») : la moyenne des valeurs qui
  jouent dans les formules de ce choix, chacune comptant pareil.

  | Choix | Valeurs |
  |---|---|
  | Intendant | Intendance, Intelligence |
  | Médecin | Médecine |
  | Lieutenant | Charisme, Intelligence, Courage |
  | Directeur, Doctore, Vétéran, Maître des lames | les salles construites du bâtiment, Transmission du savoir, Charisme |
  | Maître des plaisirs | Charisme, les salles construites (l'Arrière-salle), Transmission du savoir |
  | Dresseur | Compagnon animal, Intelligence, Charisme, Intimidation, les ailes construites, Transmission du savoir |
  | Cabane, Guilde | Force |
  | Palais (y travailler) | Charisme, réputation (son niveau sur 100 : niveau ÷ 15 × 100 ; « faut le prendre en compte ») |
  | Apprendre un sort | Intelligence, école du sort |
  | Perfectionner un sort | Intelligence |
  | Port d'armure | Force, Endurance |
  | Labo (y travailler) | Alchimie, Artisanat |
  | Empoisonnement | Intelligence, Alchimie (montrée : Alchimie + Artisanat) |
  | Apprivoiser sa monture | Intelligence, Charisme, Intimidation, Compagnon animal, famille de la monture |
  | Enseigner un sort | Transmission du savoir |

  Les salles d'un bâtiment (sa valeur dans ce que chacune travaille) comptent ensemble pour une valeur, leur moyenne :
  le niveau dans la salle et la Transmission du savoir multiplient le gain des élèves de la même façon (« pour le Doctore
  ou autre, il faut aussi prendre transmission du savoir, sinon, ça sert à rien »).
- **Son rang** : la part de ses camarades qu'il dépasse sur cette valeur (égalité : la moitié ; seul : 0,5), comme pour
  choisir une salle d'entraînement.
- **Note = rang × valeur** (« A pondéré par B ») : la plus haute donne le conseil ; à égalité, la plus haute valeur, puis
  l'ordre des choix. Une grosse valeur dans la moyenne ne passe pas devant un vrai talent ; un premier de la compagnie
  avec une valeur faible non plus.
- **Quand** : avec un intendant nommé (comme les conseils de l'onglet Magie) ; ni pour l'intendant lui-même, ni pour le
  capitaine ; rien à lui proposer : pas de case.
- Les phrases (`character-sheet-copy.json`, `camp.conseil`) : « ferait un bon {poste} » (un titre, au masculin pour
  tous), « ferait {un bon bûcheron|une bonne bûcheronne} », « ferait des merveilles au Palais des plaisirs », « devrait
  apprendre {sort} », « devrait apprendre à porter une armure intermédiaire », « devrait apprivoiser {monture} »,
  « pourrait enseigner {sort} à {élève} ».

Règle : `game-core/steward-advice.js` ; les choix et leurs valeurs : `prototype-web/full-sheet-ui.js`
(`ficheConseilCamp`).

#### L'onglet Camp de la fiche complète (Idan, 2026-12-20)

« Une roue pour les compétences de camp. Une roue pour l'artisanat. et une ligne en dessous pour le conseil de
l'intendant. Dans la roue, on met aussi les stats des autres (moyenne, max, min...) » ; le jet 1 validé tel quel (« On
laisse comme ca et on met en ligne ! »). Après l'onglet Contrat (bible : « Contrat et postes », puis « Camp »).

Le jet 1 (deux roues sur le cuir de sa culture) est remplacé par **l'établi de Chatty** (2026-12-20 ; Idan : « Fait
ça propre pour que ça reste fidèle à son graphisme et que ça soit propre dans la bible et partout et corrige ses
infobulles ») : un seul panneau peint (`assets/fiche/camp/etabli.webp`).

- **En haut**, les trois compétences de camp (Transmission du savoir, Intendance, Médecine), chacune avec son objet
  peint, sa valeur et son rang dans la compagnie.
- **Au centre**, l'Artisanat (en titre, sans chiffre depuis le 2026-12-31 : chaque métier montre métier + Artisanat,
  le bord du cadran est 200 ; doc 03) et le cadran octogonal de ses 8 métiers : la valeur et le rang de
  chacun, sa surface, la **moyenne** des autres en pointillés, leur **étendue** (du min au max) en voile. Sans les
  membres à 1 ou moins, comme l'onglet Magie (« ça fausse la lecture sinon »).
- **Au survol** d'une valeur, la moyenne et l'étendue des autres remplacent le rang, sur place : pas de bulle (rien que
  le cadre puisse couper), pas d'infobulle du navigateur.
- **La légende** (son prénom, « Moyenne des autres ») en haut, de part et d'autre du titre, pour tout le monde.
- **Le conseil de l'intendant** en bas de l'établi (voir plus haut) ; pas de conseil, pas de ligne. Sur la fiche
  de l'intendant lui-même, sa Détection des objets à la place (voir plus haut).
- Plus de « Point fort au camp » ni de « Meilleur métier » (« les roues suffisent ») ; plus d'« Aujourd'hui » : la
  pastille d'état dit où il s'entraîne (§7).

Rendu : bible (`a-camp`, un seul bloc ; les anciennes cases `a-artisanat` et `a-conseil` sont retirées) ; données :
`prototype-web/full-sheet-ui.js` (`ficheCamp`) et `full-sheet-view.js` (`ficheAtelier`).

#### Cruxor Limortel, l'intendant du premier jour (Idan, 2026-11-12 et 2027-01-01)

« Un vieux qui […] veut juste partir à la retraite, et qui demande en permanence à être remplacé. » Données :
`data/reference/old-steward.json`.

- **Mercenaire et intendant dès le jour 1** (Idan, 2027-01-01 : « L'intendant est un officier et cruxor rejoint
  toutes les compagnies dès le jour 1 ! Salaire à 10 PO et 1% ! »), avec **30 d'Intendance** (Idan, 2026-11-22 ; 10
  avant). Il fait tout ce que fait un intendant (candidats, échanges, apprentissages, prix des marchands, et il décrit
  les mercenaires pour leurs tags, doc 20 §12). Officier, il peut mener une mission (doc 17 §11).
- **Avant le 2027-01-01**, il n'était pas un mercenaire (ni salaire, ni place au dortoir, ni fiche, ni mission) ;
  chaque mercenaire l'appréciait comme le capitaine, et il ne rejoignait la compagnie qu'une fois remplacé. Ses
  répliques de retraite (« Vous savez, je pensais à ma retraite et… ») et d'adieu (`talk`, validées par Idan le
  2026-12-24) restent dans les données, mais ne s'affichent plus : à décider.
- **Remplacé, il reste comme mercenaire** (Idan, 2026-12-24 : « Je l'aime bien ! […] si on le retire de
  l'intendance, on le garde comme mercenaire ! ») : on lui retire le poste, puis on nomme le nouvel intendant ; lui
  reste dans la compagnie, sans poste.
  - **Son identité** : Humain des Cités libres, Érudit, Loyal neutre ; son nom ; son avatar en guerrier (Idan :
    « L'avatar de Cruxor en guerrier ! » ; `assets/intendance/cruxor-guerrier.webp`, carré, et
    `cruxor-guerrier-pied.webp`, 9:16) ; pas de biographie tirée. L'intendant garde son portrait (`cruxor.webp`).
  - **Son titre, partout : « L'immortel »** (Idan : « quoi d'autre ? (ça fera une répétition, ça m'amuse ! :) »).
  - **Son équipement**, à la place de celui de la recrue : une **Armure de plates**, une **Épée courte** et un
    **Pavois**, **T3** (Idan : « Il a une armure lourde, un pavois et une épée courte, le tout en T3 ! »).
  - **« Une fiche de soldat très mauvais »** : une recrue de niveau 1 tirée normalement, puis **toutes ses valeurs
    divisées par 2** (caractéristiques, compétences, résistances ; « La moitié d'une recrue ») ; il garde **30
    d'Intendance**. PV, mana et réputation suivent ces valeurs.
  - **10 PO de salaire**, fixe : jamais renégocié, ni aux augmentations ni à une nomination ; **1 % de part du butin**
    (`part_du_butin` ; doc 09 §6).
  - **L'aptitude Immortel** et son tag (Idan, 2026-12-24 : « On crée un tag lié à une compétence Immortel. On ajoute
    cette compétence chez Cruxor et le tag qui va avec ») ; doc 03, « Physiologie », et doc 20.
  - **Il réussit tous ses jets de mort en mission**, même relevé en zombie (« Il survit quand même ») : il rentre
    blessé. **Ses blessures durent deux fois plus longtemps** que celles des autres (après les bornes de 7 à 60 jours ;
    en mission, à la Cave, au Défi et à la mutinerie). Hors mission (Défi, mutinerie), il peut mourir comme les autres.
  - Données : `old-steward.json`, `mercenaire` (`aptitudes`) ; code : `campaign.js` (`enlistOldSteward`),
    `mission-end.js` (`immortalTraits`).

## 17 — Laboratoire d’alchimie

Potions, poisons, recettes ; fabrication / recherche alchimique. Aujourd'hui : un lieu de travail qui remplit
l'Intendance de potions (§ Le Labo d'alchimie, plus haut).

## 18 — Cuisine / Réfectoire

Lieu de vie quotidien : récupération, fatigue, satisfaction / ambiance de compagnie, relations entre mercenaires ; les
conflits que l'Arène n'a pas réglés peuvent y dégénérer.

## 19 — Bibliothèque

Un **lieu d'aide intégré au jeu** : formules, explications, règles, informations de référence ; peut-être aussi la
formation / Intelligence / Transmission du savoir, plus tard.

## 20 — Arène / fosse d’entraînement

Riche en événements : duels, entraînement réel, paris, règlements de compte « encadrés », progression plus rapide de
certaines compétences, **risque réel de blessure**. Une soupape sociale avant que deux mercenaires ne se poignardent au
réfectoire.

## 21 — Atelier bois / ingénierie

Arcs, hampes, boucliers / éléments en bois, pièges, objets techniques et ingénierie non métallique.

## 22 — Salle des trophées

Concept validé, emplacement ouvert (Bureau du Capitaine, Grande salle ou Bibliothèque) ; les trophées peuvent contribuer
au prestige / à la renommée.

## 23 — Muraille / tours de garde

Le château pourra être **attaqué** : murailles et tours se réparent / s'améliorent et défendent le camp. Règles de siège
à définir.

## 24 — Principe de design des bâtiments

Les bâtiments doivent autant que possible **ouvrir des actions, des choix ou des capacités**, pas seulement fournir des
bonus passifs : Taverne → plus de candidats, missions et renseignements ; Dortoir → capacité de roster ; soins → moins
d'indisponibilité ; salles d'entraînement → actions de formation ; Forge / ateliers → production et modification
d'objets ; Arène → duels, paris, progression risquée ; Armurerie → stockage et négociation de récupération d'équipement.

## 25 — Non retenu pour l’instant

Les idées non validées restent hors de cette page. La carte du château et le découpage des ailes / tours / sous-sols
viendront plus tard.
