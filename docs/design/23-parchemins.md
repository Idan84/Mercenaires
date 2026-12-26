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
- **Les valeurs** viennent des données (`camp-buildings.json` : nom, phrase, lignes sous le sous-titre, ce qu'apporte
  le niveau, titre et image de l'amélioration) et des règles (`game-core/`) : niveau, places, prix, chantiers. Aucune
  brique n'écrit en dur le nom d'un lieu.
- **L'écran** donne au moteur le lieu montré et ses états à lui (la fenêtre Construction des salles ouverte ; à
  l'École, le hall replié), et ses classes d'état (replié, en train de se déplier, salle avec son décor).
- **Ajouter une brique** : une fonction (`parcheminUi.brique`), dans le moteur si elle sert partout, dans l'écran
  du lieu sinon (le médecin au Dispensaire, la bibliothèque à l'École) ; une ligne dans le tableau ci-dessous.
  **Ajouter une page** : une ligne dans `parchemins.json`.

## L'en-tête

Le titre : celui de la page s'il en a un (`titre` : « Sauna » plutôt que « Le Sauna »), sinon le nom du lieu. Puis le
sous-titre que la page choisit (`sous_titre`), `sous_titre_niveau` par défaut : le sous-titre de niveau (le titre du
niveau, « Niveau N ») et, dessous, les lignes du lieu (`camp-buildings.json`, `effets_niveau`) avec leurs variables,
tirées des règles ; une ligne dont une variable n'a pas de valeur (une fatigue de 0) ne s'affiche pas. Pour un lieu
pas encore bâti, « À construire » ou « En chantier » à la place du sous-titre.

| Variable | Ce qu'elle vaut | Exemple |
|---|---|---|
| `{fatigue}` | Les jours de fatigue en moins (Bains chauds) | « Fatigue réduite de 2 jours » |
| `{mana}` | Le mana récupéré en plus par jour, en % (Bains chauds) | « Mana récupéré par jour +10 % » |
| `{garde}` | La paie en plus d'une garde du corps, en % (Cercle des Fines Lames) | « Garde du corps +10 % » |
| `{deserteurs}` | Les déserteurs repérés, en %, pour une Discrétion moyenne (Tour de guet) | « Repère 16 % des déserteurs » |
| `{salles_baties}` | Les salles du lieu déjà bâties (0 s'affiche) | « 3 / 10 salles » à l'École |
| `{salles}` | Les salles du lieu en tout | « 3 / 10 salles » à l'École |

## Les briques

| Brique | Ce qu'elle affiche | Quand elle ne s'affiche pas | D'où viennent ses valeurs |
|---|---|---|---|
| `sous_titre_niveau` | Le sous-titre de niveau et ses lignes ; pas encore bâti, son état | Jamais (sous-titre par défaut) | Le niveau, `effets_niveau` et ses variables |
| `maitre` | La carte du maître ; vacant, « Proposer le poste » (le registre des candidats) | Le lieu n'a pas de poste (Tour de guet, Caverne) | Le poste du lieu (camp-posts.js), son titulaire |
| `phrase` | La phrase du lieu, en italique | Le lieu n'en a pas | `camp-buildings.json`, `description` |
| `construire_salle` | « Construire une salle » (« Chantier en cours » et la salle pendant un chantier) ; ouvre la fenêtre Construction des salles | Plus aucune salle à bâtir | Les salles du lieu, leur chantier ; la fenêtre : vignettes, prix, esclaves |
| `entrainement` | « À l'entraînement » et le nombre d'élèves ; ouvre le panneau des mercenaires présents | Le lieu n'est pas encore bâti | Les élèves du jour, les places |
| `medecin` | La carte du médecin ; vacant, « Nommer » (la grille des candidats) | Jamais | Le médecin, sa Médecine |
| `blesses` | « Voir les blessés » et leur nombre ; ouvre le panneau des blessés | Jamais (« Aucun blessé ») | Les blessés et leurs jours de convalescence |
| `fatigues` | « Voir les fatigués » et leur nombre ; ouvre le panneau des fatigués | Jamais (« Aucun fatigué ») | Les fatigués et leurs jours de repos |
| `repli` | Le bandeau « École de magie » du hall replié, ou la flèche qui le replie | Hors du hall | L'état du hall (replié ou non) |
| `sous_titre_salle_ecole` | Le niveau de la salle ; pas encore bâtie, ce qu'elle travaille et son état | Jamais | Le niveau, `entraine` |
| `directeur` | La carte du directeur de l'École ; vacant, « Nommer un directeur » (le registre) | Jamais | Le directeur, son école |
| `construire_salle_ecole` | « Construire une salle » de l'École ; ouvre la Construction des salles en registre | Plus aucune salle à bâtir | Les salles de l'École, leur chantier |
| `bibliotheque` | « Bibliothèque » et le nombre de manuels de sorts | Jamais (« Aucun manuel ») | Les manuels de l'Intendance |
| `description_salle` | La phrase d'une salle sans école (la Salle du Bâton) | La salle a une école | `camp-buildings.json`, `description` |
| `apprendre_sort` | « Apprendre un sort » et les manuels de l'école de la salle, grisé sans manuel | Salle pas bâtie, ou sans école | Les manuels de cette école |
| `assigner_professeur` | « Assigner un professeur » et ses élèves sans professeur ; ouvre son panneau | Salle pas bâtie, ou sans école | Les apprentissages de la salle, ceux qui savent le sort |
| `offre_salle_ecole` | La brique « Améliorer » d'une salle qui a son décor ; sinon le bouton du prochain niveau | Jamais | Comme `ameliorer` |
| `ameliorer` | La brique « Améliorer » : image, titre, ligne, prix, esclaves (doc 11) | Jamais : sa ligne dit le chantier en cours ou le niveau maximal | `camp-buildings.json` (`dans_la_phrase`, `image_amelioration`, `amelioration`), les règles |

## Les pages

| Page | Pour | Briques |
|---|---|---|
| `batiment_entrainement` | Ludus, Cercle des Fines Lames, Tour de guet, Caverne de la terreur | `maitre`, menu (`construire_salle`, `entrainement`), `ameliorer` |
| `salle_entrainement` | Les salles de ces quatre bâtiments | `phrase`, menu (`entrainement`), `ameliorer` |
| `dispensaire` | Dispensaire | `medecin`, `blesses`, `ameliorer` |
| `bains` | Bains chauds | `fatigues`, `ameliorer` |
| `sauna` | Le Sauna (titre « Sauna ») | `entrainement`, `ameliorer` |
| `ecole` | École de magie, le hall | avant `repli` ; menu « Gestion de l'école » (`directeur`, `construire_salle_ecole`, `bibliotheque`, `entrainement`), `ameliorer` |
| `salle_ecole` | Les salles de l'École (sous-titre `sous_titre_salle_ecole`) | `description_salle`, menu « La salle » (`entrainement`, `apprendre_sort`, `assigner_professeur`), `offre_salle_ecole` |

## À venir

Les autres parchemins passeront sur le template un par un, sans changer leur rendu, puis les bâtiments qui gardent
leur ancienne page, avec une brique nouvelle chacun : la Cantine (le menu, les boissons), le Dortoir ; l'Académie et
le Labo (les apprentissages), la Cabane, la Guilde et le Palais (les corvées), le Cachot, la Grange.
