# 23 — Les parchemins : template, briques et conditions

Idan, 2026-12-26 : « Tu dois avoir in fine un template avec des briques et des valeurs conditionnelles. On va mettre ça
sur toutes les pages du jeu et on en rajoutera. »

## Le principe

- **Une page** dit pour quels lieux elle sert, son gabarit visuel (ses classes) et ses **briques**, dans l'ordre :
  `data/reference/parchemins.json`. Une liste dans la liste est **un menu** : ses briques sont groupées ; un menu peut
  aussi donner sa classe et son nom (`{menu, classe, nom}` : « Gestion de l'école » à l'École).
- **Le moteur** (`prototype-web/parchemin-ui.js`) écrit les briques d'avant l'en-tête (`avant` : le bandeau replié de
  l'École), l'en-tête, chaque brique, puis ce qu'elles ouvrent à côté : **les panneaux** (à droite du parchemin) et
  **les fenêtres** (par-dessus).
- **Chaque brique porte ses conditions** : sans objet, elle ne s'affiche pas ; un menu vide disparaît. Une page ne
  dit donc que l'ordre ; ce qui s'affiche dépend du lieu et de la partie.
- **Les valeurs** viennent des données (`camp-buildings.json` : nom, ce qu'apporte le niveau suivant, titre et image
  de l'amélioration) et des règles (`game-core/`) : niveau, places, prix, chantiers. Aucune brique n'écrit en dur le
  nom d'un lieu.
- **La forme** : la page donne sa balise (`aside` pour les bâtiments, `article` à la Cantine, `div` au Dortoir), toutes
  ses classes (`dorm-sheet parchemin` et les siennes), et l'en-tête dans une balise `header` ou non (`entete`). Un
  groupe peut aussi donner sa balise (`{menu, balise, classe, nom}` : la `section` des boissons à la Cantine).
- **L'écran** donne au moteur le lieu montré et ses états à lui (la fenêtre Construction des salles ouverte ; à
  l'École, le hall replié ; à la Cantine, le plat montré et le choix en cours), et ses classes d'état (replié, en train
  de se déplier, salle avec son décor, en train de choisir). Le lieu vient de `camp-buildings.json`, ou de l'écran
  quand il a ses propres données (`lieu` : le Dortoir et `dormitory-quality.json`).
- **Ajouter une brique** : une fonction (`parcheminUi.brique`, ou `parcheminBrique` dans un fichier chargé avant le
  moteur, comme le Dortoir), dans le moteur si elle sert partout, dans l'écran du lieu sinon (le médecin au
  Dispensaire, la bibliothèque à l'École) ; une ligne dans le tableau ci-dessous.
  **Ajouter une page** : une ligne dans `parchemins.json`.

## L'en-tête

Le titre : celui de la page s'il en a un (`titre` : « Sauna » plutôt que « Le Sauna »), sinon le nom du lieu. Puis le
sous-titre que la page choisit (`sous_titre` ; vide : aucun, le parchemin Construction du Dortoir),
`sous_titre_niveau` par défaut : le sous-titre de niveau (le titre du
niveau, « Niveau N »). Pour un lieu pas encore bâti, « À construire » ou « En chantier » à la place du sous-titre.

**Rien sous le nom** (Idan, 2026-12-27 : « Vire la ligne sous le nom. Elle ne doit jamais etre là » ; « Sous le titre,
on retire toutes les descriptions ») : ni ce que fait le niveau, ni la description du lieu, ni ligne vide. Ce que le
niveau suivant apporte est la phrase de la brique « Améliorer », toujours remplie ; la description du lieu reste à la
Construction (sa carte, la bulle de son nom). Ne pas tout dire est un choix (Idan : « Je suis plutot du genre à ce stade
à mettre des principes, surtout que des valeurs peuvent encore changer ») : les chiffres iront dans des bulles ou une
encyclopédie.

**L'accroche**, seule exception : une phrase de la page (`accroche`), en italique fin, sous le titre ; aujourd'hui,
Construction (Idan, 2026-12-31 : « Alors Capitaine, on bâtit quoi aujourd'hui ? - Police fine en italique »). Le
conseil de l'intendant prend la même forme sous le titre d'une liste de Construction (brique `conseil_construction`).

Les lignes d'effet du lieu (`camp-buildings.json`, `effets_niveau`) restent hors des parchemins : la ligne d'état des
salles (Construction) et le journal du matin. Leurs variables, tirées des règles (une ligne dont une variable n'a pas
de valeur, une fatigue de 0, ne s'affiche pas) :

| Variable | Ce qu'elle vaut | Exemple |
|---|---|---|
| `{fatigue}` | Les jours de fatigue en moins (Bains chauds) | « Fatigue réduite de 2 jours » |
| `{mana}` | Le mana récupéré en plus par jour, en % (Bains chauds) | « Mana récupéré par jour +10 % » |
| `{garde}` | La paie en plus d'une garde du corps, en % (Cercle des Fines Lames) | « Garde du corps +10 % » |
| `{deserteurs}` | Les déserteurs repérés, en %, pour une Discrétion moyenne (Tour de guet) | « Repère 16 % des déserteurs » |

## Les briques

| Brique | Ce qu'elle affiche | Quand elle ne s'affiche pas | D'où viennent ses valeurs |
|---|---|---|---|
| `sous_titre_niveau` | Le sous-titre de niveau, rien dessous ; pas encore bâti, son état | Jamais (sous-titre par défaut) | Le titre du niveau (`camp-building-level-titles.json`), le niveau |
| `maitre` | La carte du maître ; vacant, « Proposer le poste » (le registre des candidats) | Le lieu n'a pas de poste (Tour de guet, Caverne) | Le poste du lieu (camp-posts.js), son titulaire |
| `construire_salle` | « Construire une salle » (« Chantier en cours » et la salle pendant un chantier) ; ouvre la fenêtre Construction des salles | Plus aucune salle à bâtir | Les salles du lieu, leur chantier ; la fenêtre : vignettes, prix, esclaves |
| `entrainement` | « À l'entraînement » et le nombre d'élèves ; ouvre le panneau des mercenaires présents | Le lieu n'est pas encore bâti ; il n'apprend rien et personne n'y est (hall de la Grange, du Palais) | Les élèves du jour, les places |
| `ouvriers` | Ceux qui travaillent au lieu (« Au Palais ») et leur nombre ; ouvre le panneau des mercenaires présents | Le lieu n'est pas bâti, ou n'a pas de Travail | Le Travail du lieu (lumber.js), ses places, ses ouvriers |
| `fabriquer` | « Fabriquer » : ce qui est prévu pour demain ; ouvre le panneau de la fabrication (les artisans, la file de chacun, puis les cinq cases et les objets acceptés, ou « Ajouter un emplacement » de gemme ; Idan, 2026-12-31, doc 11) | Le lieu n'a pas de métier ou n'a pas de place | La fabrication (lumber.js : craftChoices, planCraft, cancelCraft), craft-dialogue.json |
| `garde_du_corps` | « Garde du corps » ouvre le parchemin du Cercle. L'annonce « Poste à pourvoir » réunit l'illustration, le récit, les exigences au survol ou au clavier, la paie quotidienne et « Affecter » (filtre « Disponibles »), avec « Mes contrats » dès qu'un contrat court. Sans annonce, il s'ouvre sur « Mes contrats » (les contrats en carrés) ; un contrat montre l'encart du garde et « Terminer le contrat » (Idan, 2026-12-31, doc 11). | Ailleurs qu'au Cercle des Fines Lames ou avant sa construction | L'offre du jour et les contrats (campaign.js, guard-ui.js) |
| `prisonniers` | « Au cachot » et le nombre de prisonniers ; ouvre le panneau des mercenaires présents (depuis quand) | Le Cachot n'est pas bâti | Les prisonniers (dungeon.js), les cellules |
| `discussion_approfondie` | « Avoir une discussion approfondie », grisé : à venir | Le Cachot n'est pas bâti | — |
| `montures` | « Compagnons animaux » et leur nombre à l'Intendance ; ouvre leur registre (barn-ui.js) | Jamais (« Aucun à l'Intendance ») | Les montures de l'Intendance, leur avatar, leur entretien |
| `montures_salle` | « Compagnons animaux » de la famille de la salle, grisé sans compagnon ; ouvre le registre réduit à eux | Salle pas bâtie, ou sans famille | `entraine` de la salle, les montures de l'Intendance |
| `apprivoiser` | « Apprivoiser » et le nombre de compagnons qu'un mercenaire a reçus sans les avoir apprivoisés, grisé sans compagnon ; ouvre leur registre : son mercenaire, sa chance d'un jour, « Apprivoiser », « Annuler » ou « Le faire sortir » (barn-ui.js ; Idan, 2026-12-29 : « comme les sorts ») | Jamais | Les compagnons des mercenaires, game-core/taming.js |
| `apprivoiser_salle` | « Apprivoiser » réduit à la famille de la salle, grisé sans compagnon | Salle pas bâtie, ou sans famille | `entraine` de la salle, les compagnons des mercenaires |
| `medecin` | La carte du médecin ; vacant, « Nommer » (la grille des candidats) | Jamais | Le médecin, sa Médecine |
| `blesses` | « Voir les blessés » et leur nombre ; ouvre le panneau des blessés | Jamais (« Aucun blessé ») | Les blessés et leurs jours de convalescence |
| `fatigues` | « Voir les fatigués » et leur nombre ; ouvre le panneau des fatigués | Jamais (« Aucun fatigué ») | Les fatigués et leurs jours de repos |
| `repli` | Le bandeau « École de magie » du hall replié, ou la flèche qui le replie | Hors du hall | L'état du hall (replié ou non) |
| `sous_titre_salle_ecole` | Le niveau de la salle ; pas encore bâtie, ce qu'elle travaille et son état | Jamais | Le niveau, `entraine` |
| `directeur` | La carte du directeur de l'École ; vacant, « Nommer un directeur » (le registre) | Jamais | Le directeur, son école |
| `construire_salle_ecole` | « Construire une salle » de l'École ; ouvre la Construction des salles en registre | Plus aucune salle à bâtir | Les salles de l'École, leur chantier |
| `bibliotheque` | « Bibliothèque » et le nombre de manuels de sorts | Jamais (« Aucun manuel ») | Les manuels de l'Intendance |
| `apprendre_sort` | « Apprendre un sort » et les manuels de l'école de la salle, grisé sans manuel | Salle pas bâtie, ou sans école | Les manuels de cette école |
| `assigner_professeur` | « Assigner un professeur » et ses élèves sans professeur ; ouvre son panneau | Salle pas bâtie, ou sans école | Les apprentissages de la salle, ceux qui savent le sort |
| `offre_salle_ecole` | La brique « Améliorer » d'une salle qui a son décor ; sinon le bouton du prochain niveau | Jamais | Comme `ameliorer` |
| `plat_nom` | Le nom du plat montré, sur deux lignes réservées | Jamais | `canteen-dishes.json` |
| `plat_image` | L'image du plat dans le cadre or ; pendant le choix, les flèches de part et d'autre | Jamais | `canteen-dishes.json` |
| `plat_phrase` | La phrase du plat | Jamais | `canteen-dishes.json` |
| `changer_menu` | « Changer le menu » ; pendant le choix, « Certain de manger ça ? » | Aucun autre plat disponible | Les plats goûtés, celui du tavernier |
| `boissons` | « Les boissons », grisé : à venir | Jamais | — |
| `sous_titre_dortoir` | La qualité du Dortoir et son niveau, une ligne vide dessous | Jamais | `dormitory-quality.json` |
| `jauge_dortoir` | La jauge des places occupées | Jamais | Les places, l'effectif |
| `quartiers_dortoir` | « Quartiers du lieutenant : N » | Jamais | Les quartiers bâtis |
| `lieutenants_dortoir` | Les lieutenants et les cases pour en nommer | Aucun quartier | Les lieutenants |
| `mes_mercenaires` | « Mes mercenaires » et leur nombre (sans le capitaine) ; ouvre la galerie | Jamais | L'effectif |
| `construction_dortoir` | « Construction », chantier en cours ou non ; ouvre le parchemin Construction | Jamais | Le chantier du Dortoir |
| `fermer_construction` | La croix du parchemin Construction | Jamais | — |
| `chantier_dortoir` | Le chantier en cours et sa fin | Aucun chantier | Le chantier du Dortoir |
| `agrandir_dortoir` | « Agrandir », les places en plus et le prix | Jamais (grisé pendant un chantier) | Les règles du Dortoir |
| `ameliorer_dortoir` | « Améliorer », « Réduit la fatigue », le prix ; « Qualité maximale » | Jamais | `dormitory-quality.json` |
| `quartier_dortoir` | « Quartier du lieutenant », sa condition, le prix ; « Tous construits » | Jamais | Les règles du Dortoir |
| `chambre_vip` | « Construire une chambre VIP », grisé : à venir | Jamais | — |
| `construction_batiments` | « Bâtiments à construire », leur nombre ; ouvre sa liste à droite | Jamais (grisée sans bâtiment, « Aucun ») | Les bâtiments qui ont un prix, pas encore bâtis |
| `amelioration_batiments` | « Bâtiments à améliorer », leur nombre (le Dortoir compris) ; ouvre sa liste | Jamais | Les bâtiments bâtis, sauf au niveau maximal |
| `construction_salles` | « Salles à construire », leur nombre ; ouvre sa liste | Jamais (grisée sans salle, « Aucune ») | Les salles des bâtiments bâtis, la Cantine et la Cave |
| `amelioration_salles` | « Salles à améliorer », leur nombre ; ouvre sa liste | Jamais (grisée sans salle) | Les salles bâties, sauf au niveau maximal |
| `conseil_intendant` | « Demander conseil à son intendant » (Idan, 2026-12-31) ; dessous, le nom de l'intendant, ou « Rien ne presse, Capitaine. » quand c'est son conseil ; au clic, la liste de la carte qu'il conseille s'ouvre à sa page et à son onglet | Jamais ; grisée « Aucun intendant » sans intendant | `building-advice.json`, les règles (`game-core/building-advice.js`, doc 11) |
| `conseil_construction` | La raison de son conseil, sous le titre de la liste, comme l'accroche : « **Conseil de Marcel** — Construisons le dispensaire : 30 % de la compagnie est blessée. » ; la carte conseillée, dans le cadre capitaine | Pas de conseil demandé aujourd'hui, ou une autre liste ouverte | `building-advice.json`, `character-sheet-copy.json` (`camp.conseil.titre`) |
| `fermer_liste_construction` | La croix de la liste de Construction | Jamais | — |
| `liste_construction` | La liste ouverte en grand : trois grandes cartes par page entre deux flèches ; chacune, l'image du lieu à son dernier niveau (l'effet Big Mac), son nom, ce que le niveau apporte (à améliorer, le niveau visé devant), son prix ou son chantier, le bouton capitaine (« Construire », « Améliorer ») ; les salles, un onglet par bâtiment ; le Dortoir en tête des bâtiments à améliorer, qui ouvre son parchemin Construction | Aucune liste ouverte | `camp-buildings.json` (`image_construction`), les règles (chantier, prix, condition) |
| `filet` | Le filet de la charte, effilé aux deux bouts | Jamais | — |
| `esclaves` | « Faire venir des esclaves » (or +50 %, durée divisée par 2) | Jamais | La case des chantiers |
| `ameliorer` | La brique « Améliorer » : image, titre, ligne (toujours une : la phrase du bâtiment, un principe sans chiffre), prix, esclaves (doc 11) | Jamais : sa ligne dit le chantier en cours ou le niveau maximal | `camp-buildings.json` (`dans_la_phrase`, `image_amelioration`, `amelioration`), les règles |

## Les pages

| Page | Pour | Briques |
|---|---|---|
| `batiment_entrainement` | Ludus, Cercle des Fines Lames, Tour de guet, Caverne de la terreur, Académie de la survie, Labo d'alchimie, Palais des plaisirs, Cabane du bûcheron, Guilde des mineurs | `maitre`, menu (`construire_salle`, `entrainement`, `ouvriers`), `ameliorer` |
| `salle_entrainement` | Les salles de ces neuf bâtiments | menu (`entrainement`), `ameliorer` |
| `grange` | La Grange du dresseur | `maitre`, menu (`construire_salle`, `montures`, `apprivoiser`, `entrainement`), `ameliorer` |
| `salle_grange` | Les salles de la Grange (Écuries, Chenil, Serre, Souille, Volière…) | menu (`entrainement`, `montures_salle`, `apprivoiser_salle`), `ameliorer` |
| `cachot` | Le Cachot | menu (`prisonniers`, `discussion_approfondie`), `ameliorer` |
| `dispensaire` | Dispensaire | `medecin`, `blesses`, `ameliorer` |
| `bains` | Bains chauds | `fatigues`, `ameliorer` |
| `sauna` | Le Sauna (titre « Sauna ») | `entrainement`, `ameliorer` |
| `ecole` | École de magie, le hall | avant `repli` ; menu « Gestion de l'école » (`directeur`, `construire_salle_ecole`, `bibliotheque`, `entrainement`), `ameliorer` |
| `salle_ecole` | Les salles de l'École (sous-titre `sous_titre_salle_ecole`) | menu « La salle » (`entrainement`, `apprendre_sort`, `assigner_professeur`), `offre_salle_ecole` |
| `cantine` | La Cantine (article, titre « Cantine », sans header) | `plat_nom`, `plat_image`, `plat_phrase`, `changer_menu`, section « Amélioration de la Cantine » (`boissons`, `ameliorer`) |
| `dortoir` | Le Dortoir (div, sans header ; sous-titre `sous_titre_dortoir`) | `jauge_dortoir`, `quartiers_dortoir`, `lieutenants_dortoir`, `filet`, groupe (`mes_mercenaires`, `construction_dortoir`) |
| `construction_dortoir` | Le parchemin Construction du Dortoir (sans sous-titre) | `fermer_construction`, `chantier_dortoir`, `esclaves`, groupe (`agrandir_dortoir`, `ameliorer_dortoir`, `quartier_dortoir`, `chambre_vip`) |
| `construction` | Construction (div, titre « Construction », sans sous-titre ; l'accroche « Alors, Capitaine, on bâtit quoi aujourd'hui ? »), sur le fond de Chatty | groupe (`construction_batiments`, `amelioration_batiments`, `construction_salles`, `amelioration_salles`, `conseil_intendant`) |
| `construction_liste` | La liste ouverte en grand, sur toute la largeur à droite (son titre : celui de la liste ; sans sous-titre) | `fermer_liste_construction`, `conseil_construction`, `esclaves`, groupe (`liste_construction`) |
| `atelier` | L'atelier du Village sans métier : l'Enchanteur (sans sous-titre) | aucune pour l'instant |
| `atelier_metier` | Les six ateliers de métier du Village : Ébéniste, Forgeron, Pyrotechnicien, Couturier, Bijoutier, Tanneur (au gabarit des bâtiments d'entraînement, doc 11) | menu (`ouvriers` : « À l’atelier », `fabriquer`), `ameliorer` |
| `village` | Le Village (titre « Village », sans sous-titre) ; tableau : la Cabane du bûcheron, la Guilde des mineurs, le Labo d'alchimie, puis les sept ateliers | aucune pour l'instant |

## Le tableau du centre

En attendant la carte d'un lieu (Idan, 2026-12-30 : « On crée la vue pré carte interactive : Fond noir / Parchemin à
gauche avec ses boutons. Au centre, un tableau pour naviguer vers les salles. On remplacera ce tableau par les vues de
chatty petit à petit ») : sur le fond noir, à droite du parchemin, une carte par lieu, avec sa vignette 16:9 (la case
d'attente), son nom et son état (« Niveau N », « En chantier », « À construire ») ; un clic ouvre la salle dans le même
parchemin, ou le bâtiment lui-même. Une salle pas encore bâtie est grisée, comme à l'École ; celle où l'on est est
marquée. Le tableau s'efface quand un panneau s'ouvre à droite du parchemin (les mercenaires présents, la fenêtre
Construction des salles).

- Les bâtiments au template `batiment_entrainement`, `grange` et `cachot` qui n'ont pas de carte (le Ludus et
  l'Académie en ont une) : le bâtiment et ses salles ; rien pour un bâtiment sans salle (le Cachot).
- Le Village (le picto Village de la barre du bas) : ses bâtiments (la colonne `tableau` de sa page) ; un clic ouvre la
  page du bâtiment. Ils ne sont plus dans le menu du Château.
- Les visuels de Chatty par niveau (validés par Idan le 31 décembre 2026) : la Cabane du bûcheron et la Guilde des
  mineurs ont leur fond (`assets/village/fonds/<code>-NN.webp`, 1664 × 936) et leur vignette au tableau
  (`assets/village/cartes/<code>-NN.webp`, 480 × 270), de 01 à 10, selon le niveau du bâtiment, même pendant une
  amélioration (`parchemin-ui.js`, `levelArt`). Sans salle (des lieux de travail, doc 11), elles n'ont pas de tableau
  à elles : leur vignette est au tableau du Village. Une salle a son propre niveau et n'hérite jamais du décor de son
  bâtiment.

## À venir

L'Académie, le Labo, la Grange, le Palais et le Cachot sont passés sur le template (Idan, 2026-12-26 : « Ici rien de
particulier, comme le Ludus ») ; leurs actions (apprendre, apprivoiser, corvées, cachot) passent par le menu Discuter
de la fiche. La Cabane du bûcheron et la Guilde des mineurs y sont passées (Idan, 2026-12-30). Reste la Cave ; ceux
qui travaillent au Palais (des
détails à voir, une variante des mercenaires présents) ; les animaux interactifs de la Grange ; puis les autres pages
du jeu (l'Intendance, le Marchand, les mercenaires présents).

La Grange a ses pages (Idan, 2026-12-26 : « On fait l'équivalent de la bibliothèque de l'école de Magie avec les
avatars des montures, puis on choisit un mercenaire. Pour les salles de la grange, on fait comme les salles des
écoles ») : « Compagnons animaux » (Idan, 2026-12-27 : « On remplace Monture par compagnon animal.. Personne ne monte
certains papillons ») ouvre le registre de ceux de l'Intendance, comme la Bibliothèque (leur avatar, sinon la case
d'attente ; leur famille, leur entretien) ; « Proposer à… » ouvre la liste des mercenaires par niveau décroissant dans
la famille de l'animal, avec leur chance de l'apprivoiser en un jour, et le lui propose comme l'Intendance (il accepte
ou refuse). Chaque salle bâtie a son raccourci vers les compagnons de sa famille. Échap revient de la liste au
registre, puis au parchemin.
