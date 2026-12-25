# Sources graphiques et audio

Dépôt des fichiers **bruts** (masters) d'Idan et de Jean-Mimi. Ce dossier n'est **pas mis en ligne** : JC3 en tire des versions optimisées pour le jeu dans `prototype-web/assets/`.

| Dossier | Contenu |
|---|---|
| `fonds/` | Fonds d'écran : château du camp (menu principal et home du camp), autres décors. `fonds/Dortoirs/` : un fond par niveau de qualité du dortoir (Jean-Mimi, `dortoir-0.jpg` à `dortoir-10.jpg`) ; `scripts/build-dormitory.sh` régénère les versions du jeu (`prototype-web/assets/dormitory/`) |
| `logo/` | Logo Blood & Wages : master sur fond blanc, variantes |
| `avatars/` | Vocabulaire des mots-clés Bridge des avatars (`avatars/mots-cles-bridge.txt`). **Les avatars eux-mêmes sont sur Hostinger, dans `media/avatars/`** (voir `docs/DEPLOYMENT.md`) : depuis le 2026-10-21, c'est leur seul emplacement (décision d'Idan) ; les anciens avatars de Git ont été retirés. |
| `Picto/Peuple/`, `Picto/Ascendance/` | Pictos des peuples (PNG détourés par Idan, voir `Picto/Peuple/README.md`) et des ascendances. Après un ajout ou une retouche, `scripts/build-pictos.sh` régénère les versions du jeu (`prototype-web/assets/pictos/`) |
| `Kits/<culture>/` | Kits graphiques par culture (Chatty, Idan) : logo, cuir, coins, bordures, raccords, ornements, pièces des barres (voir `Kits/elfes-noirs/README.md`, mesures comprises). `scripts/build-culture-kit.sh` régénère les pièces de la fiche au survol (`prototype-web/assets/fiche/kits/<culture>/`) ; `scripts/build-pictos.sh` fait du logo le picto de la culture |
| `Kits/registre/` | Kit « Registre » (Chatty, Idan, 2026-12-10) : ornements dorés (coins, volutes, anneau, filet à la croix, lauriers) et panneau de cuir rouge à coins de laiton ; copies WebP dans `prototype-web/assets/kit/ornements/` et `kit/cuirs/`. Aussi les images de l'onglet Contrat (parchemin des recettes, bandeau du bilan, disques de cuir du camembert) ; copies dans `prototype-web/assets/fiche/contrat/` (voir `Kits/registre/README.md`) |
| `Equipements/Armures/`, `Equipements/Armes/`, `Equipements/Frames/` | Images des objets par tier (T1 à T4, fond noir, ou PNG transparent : la transparence est gardée ; le jeu pose les objets sur un fond sombre) et cadres de tier. Noms : `<Nom>_<tier>.jpg` (voir `Equipements/README.md`). Après un ajout, `node scripts/build-equipment.js` régénère les versions du jeu (`prototype-web/assets/equipment/`) |
| `Taverne/` | Les images de la taverne déposées depuis la Design Lab (2026-12-21), rangées comme `media/background/Taverne/` sur Hostinger : elles y passent devant (`scripts/build-tavern.js`). `depots-integres.json` : les dépôts de la Design Lab déjà traités par `scripts/integrer-depots.js` (voir `docs/DEPLOYMENT.md`) |
| `Sorts/<École>/` | Icônes des sorts (Idan, 2026-10-25) : un parchemin par sort, nommé par le code du sort (`quick_heal.jpg`…, voir `data/reference/spells.json`), et `cadre.jpg`, le cadre commun de l'école. `scripts/build-spells.sh` régénère les versions du jeu (`prototype-web/assets/spells/`) et détoure le centre du cadre |
| `intendance/` | Cruxor Limortel en guerrier (Idan, 2026-12-24) : `cruxor-guerrier.jpg` (carré) et `cruxor-guerrier-pied.jpg` (9:16) ; les versions du jeu, en WebP aux mêmes dimensions, dans `prototype-web/assets/intendance/` |
| `marchands/` | Portraits des marchands (Idan) : `serge-quivantou.jpg`, le marchand du village (2026-12-23) ; la version du jeu, en WebP 640 × 640, dans `prototype-web/assets/marchands/` |
| `Potions/` | Icônes des potions et fioles, nommées par leur code (voir son README) |
| `Ennemis/` | Portraits des ennemis types, nommés par leur code. Affichage à brancher à leur arrivée. |
| `Pions/mercenaires/` | Pions des mercenaires V2 pour la future vue isométrique (Chatty, Idan, 2026-12-25) : cadre, ornements des niveaux II à V, disque des médaillons, palettes bronze, argent et or, et un configurateur local (voir son README). Pas encore branchés au jeu (doc 21) |
| `Pions/ennemis/defaut/` | [Écu V4](Pions/ennemis/defaut/README.md), socle par défaut des ennemis sans variante spécifique. Cinq rangs visuels, zéro à quatre hexagones et configurateur local pour la future vue du combat. |
| `Invocations/` | Portraits des créatures invoquées, nommés par leur code. Voir le README du dossier. |
| `audio/` | Musiques, ambiances, bruitages |
| `divers/` | Tout le reste, ou en cas de doute |

Ce qui manque (hors avatars) : Design Lab, onglet **Images**.

## Déposer des fichiers depuis le site GitHub

1. Ouvrir le dossier voulu sur la branche `test`, par exemple https://github.com/Idan84/Mercenaires/tree/test/assets-src/fonds
2. **Add file** → **Upload files**, puis glisser les fichiers (ou un dossier entier).
3. En bas de la page, choisir **Create a new branch for this commit and start a pull request**. Le nom de branche n'a pas d'importance.
4. **Propose changes**, puis **Create pull request**. JC3 prend le relais : vérification, optimisation, intégration, fusion.

Bon à savoir :
- 25 Mo maximum par fichier depuis le site.
- Images : PNG, JPG ou WEBP. Audio : WAV, MP3 ou OGG.
- Les noms de fichiers peuvent rester tels quels. Pour les avatars, des tags (peuple, sexe, profil…) dans le nom ou dans un petit fichier texte à côté font gagner du temps ; sinon JC3 trie.
