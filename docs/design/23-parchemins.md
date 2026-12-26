# 23 — Les parchemins : template, briques et conditions

Idan, 2026-12-26 : « Tu dois avoir in fine un template avec des briques et des valeurs conditionnelles. On va mettre ça
sur toutes les pages du jeu et on en rajoutera. »

## Le principe

- **Une page** dit pour quels lieux elle sert, son gabarit visuel (ses classes) et ses **briques**, dans l'ordre :
  `data/reference/parchemins.json`. Une liste dans la liste est **un menu** : ses briques sont groupées.
- **Le moteur** (`prototype-web/parchemin-ui.js`) écrit l'en-tête commun, puis chaque brique, puis ce qu'elles
  ouvrent à côté : **les panneaux** (à droite du parchemin) et **les fenêtres** (par-dessus).
- **Chaque brique porte ses conditions** : sans objet, elle ne s'affiche pas ; un menu vide disparaît. Une page ne
  dit donc que l'ordre ; ce qui s'affiche dépend du lieu et de la partie.
- **Les valeurs** viennent des données (`camp-buildings.json` : nom, phrase, ce qu'apporte le niveau, titre et image
  de l'amélioration) et des règles (`game-core/`) : niveau, places, prix, chantiers. Aucune brique n'écrit en dur le
  nom d'un lieu.
- **Ajouter une brique** : une fonction dans le moteur (`parcheminUi.brique`), une ligne dans le tableau ci-dessous.
  **Ajouter une page** : une ligne dans `parchemins.json`.

## L'en-tête commun

Le titre du lieu ; le sous-titre de niveau (le titre du niveau, « Niveau N ») et, dessous, ce que fait le niveau
(« Repère 16 % des déserteurs (Discrétion moyenne) », « Garde du corps +10 % ») ; pour une salle pas encore bâtie,
« À construire » ou « En chantier ».

## Les briques

| Brique | Ce qu'elle affiche | Quand elle ne s'affiche pas | D'où viennent ses valeurs |
|---|---|---|---|
| `maitre` | La carte du maître ; vacant, « Proposer le poste » (le registre des candidats) | Le lieu n'a pas de poste (Tour de guet, Caverne) | Le poste du lieu (camp-posts.js), son titulaire |
| `phrase` | La phrase du lieu, en italique | Le lieu n'en a pas | `camp-buildings.json`, `description` |
| `construire_salle` | « Construire une salle » (« Chantier en cours » et la salle pendant un chantier) ; ouvre la fenêtre Construction des salles | Plus aucune salle à bâtir | Les salles du lieu, leur chantier ; la fenêtre : vignettes, prix, esclaves |
| `entrainement` | « À l'entraînement » et le nombre d'élèves ; ouvre le panneau des mercenaires présents | Le lieu n'est pas encore bâti | Les élèves du jour, les places |
| `ameliorer` | La brique « Améliorer » : image, titre, ligne, prix, esclaves (doc 11) | Jamais : sa ligne dit le chantier en cours ou le niveau maximal | `camp-buildings.json` (`dans_la_phrase`, `image_amelioration`, `amelioration`), les règles |

## Les pages

| Page | Pour | Briques |
|---|---|---|
| `batiment_entrainement` | Ludus, Cercle des Fines Lames, Tour de guet, Caverne de la terreur | `maitre`, menu (`construire_salle`, `entrainement`), `ameliorer` |
| `salle_entrainement` | Les salles de ces quatre bâtiments | `phrase`, menu (`entrainement`), `ameliorer` |

## À venir

Les autres parchemins passeront sur le template un par un, sans changer leur rendu, puis les bâtiments qui gardent
leur ancienne page, avec une brique nouvelle chacun : le Dispensaire (la carte du médecin, « Voir les blessés »), les
Bains et le Sauna, l'École de magie et ses salles (la bibliothèque, apprendre un sort, assigner un professeur), la
Cantine (le menu, les boissons), le Dortoir ; l'Académie et le Labo (les apprentissages), la Cabane, la Guilde et le
Palais (les corvées), le Cachot, la Grange.
