# Déploiement

## GitHub

Le dépôt GitHub est la source de vérité du code.

- `main` : la version officielle, en ligne sur https://bloodandwages.idanwizen.com.
- `test` : l'atelier d'intégration.
- Branches de travail : une par chantier, créées à partir de `test`.

## Hostinger

Le prototype est un site statique (HTML, JS, JSON, images, sons) : pas de base de données, pas de code serveur.

### Assemblage

`scripts/build-site.sh` assemble le site dans `site/`, sans aucun traitement des fichiers :

| Source | En ligne |
|---|---|
| `prototype-web/` | racine du site |
| `data/reference/` | `data/` |
| `docs/design/` | `docs/` |
| `game-core/` | `core/` |

Le jeu charge ses fichiers depuis la racine (`/core/`, `/data/`) : il doit être servi à la racine d'un domaine ou d'un sous-domaine, pas dans un sous-dossier.

`prototype-web/.htaccess` porte les en-têtes de sécurité (Apache) et demande de toujours revérifier les pages HTML.

Le CDN de Hostinger et les navigateurs gardent les scripts et les styles 7 jours. Pour que chaque mise en ligne soit vue tout de suite, le script ajoute dans les pages HTML un numéro de version aux scripts et styles locaux (`ui.js?v=<commit>`) : une nouvelle version a une nouvelle adresse.

### Mise en ligne automatique

Le workflow `.github/workflows/deploy-hostinger.yml` se lance à chaque mise à jour de `main`, ou à la main depuis l'onglet **Actions** de GitHub (« Mise en ligne Hostinger » → **Run workflow**). Il :

1. assemble le site ;
2. l'envoie par FTP chiffré dans le dossier du sous-domaine, **seulement ce qui a changé** depuis le dernier envoi réussi
   (`scripts/deploy-ftp.sh`, Idan, 2026-11-04) ;
3. vérifie que le site répond.

L'envoi **ajoute et remplace** des fichiers. Il **n'efface que ce qu'il avait lui-même envoyé** et qui a quitté le site (Idan, 2026-11-15 : « Tu peux virer des dossiers ou des fichiers inutiles ? » — « Go ») : les fichiers du manifeste du dernier envoi absents du site assemblé, et ceux de `scripts/deploy-obsolete.txt` (les restes d'avant ce nettoyage), puis leurs dossiers s'ils sont vides (`scripts/deploy-obsolete.sh`). Un fichier déposé directement sur Hostinger (`media/`, un média, la musique de la Taverne) n'est jamais dans le manifeste : il n'est jamais touché. Un effacement raté est signalé (avertissement dans Actions) sans arrêter l'envoi.

**Seulement ce qui a changé.** Chaque envoi réussi laisse dans le dossier du site un manifeste, `.deploy-manifest` :
l'empreinte (SHA-1) de chaque fichier envoyé. L'envoi suivant le lit, compare avec le site assemblé
(`scripts/deploy-changes.sh`) et n'envoie que les fichiers nouveaux ou modifiés ; le manifeste n'est remplacé qu'une fois
tous les fichiers passés : après un envoi raté, le suivant renvoie ce qui manquait. Sans manifeste (le premier envoi), tout
part. Chaque fichier est **remplacé sans être effacé d'abord** (`mirror --overwrite`) : un envoi interrompu laisse
l'ancienne version en place, au lieu d'un fichier manquant. Avant, chaque mise en ligne renvoyait les quelque 950 fichiers
du site ; quand le FTP de Hostinger ralentissait, un gros fichier pouvait dépasser le délai, l'envoi réessayait et Hostinger
gardait un fichier temporaire caché (`.in.<nom>.`) qui bloquait les envois suivants de ce fichier (2026-11-04).

**Tout renvoyer.** Si un fichier a disparu chez Hostinger (le manifeste ne le sait pas) : Actions → « Mise en ligne
Hostinger » → **Run workflow**, case « complet » cochée.

### Prérequis

- hPanel : sous-domaine `bloodandwages.idanwizen.com`, dossier `public_html/bloodandwages`.
- hPanel → Comptes FTP : un compte FTP limité à ce dossier.
- GitHub → Settings → Secrets and variables → Actions → **Secrets** :
  - `HOSTINGER_FTP_HOST` : serveur FTP (affiché dans hPanel) ;
  - `HOSTINGER_FTP_USER` : identifiant du compte FTP ;
  - `HOSTINGER_FTP_PASSWORD` : son mot de passe.
- Facultatif, dans **Variables** :
  - `HOSTINGER_FTP_DIR` : dossier distant, si le compte FTP ne s'ouvre pas directement dans le dossier du site ;
  - `HOSTINGER_SITE_URL` : adresse du site, si elle change.

Les identifiants ne s'écrivent jamais dans le dépôt, une Issue ou une conversation : seuls les secrets GitHub les contiennent.

## Médias déposés sur Hostinger

Idan dépose ses médias directement sur Hostinger (gestionnaire de fichiers de hPanel, ou un client FTP avec le compte du site), dans `public_html/bloodandwages/media/`. Ce dossier n'est pas dans Git et la mise en ligne automatique n'y touche jamais. Les fichiers sont servis tels quels : aucun redimensionnement, aucune compression.

### Illustrations de garde du corps · `media/gardes/`

Décompresser chaque lot et déposer directement les fichiers WebP dans `public_html/bloodandwages/media/gardes/`
en conservant les minuscules et les quatre chiffres du nom, sans sous-dossier par lot. Le premier lot va de
`gdc-0001.webp` à `gdc-0100.webp`. Les PNG originaux restent hors du serveur de jeu et de Git.

Dans `data/reference/guard-contract-texts.json`, le champ `image` de chaque couple `code` et `variante` contient
un chemin relatif tel que `media/gardes/gdc-0001.webp`. Une même image peut servir à plusieurs annonces.
Le jeu lit ce chemin directement et affiche la case d’attente si le champ est vide ou si le fichier manque.

### Avatars : `media/avatars/`

- Majuscules indifférentes : `Media/Avatars/` convient aussi. S'il existe plusieurs variantes, celle qui contient des images l'emporte ; `api/avatars.php` indique dans `base` le dossier retenu.
- Un sous-dossier par peuple, au choix (`Ogres/`, `Halflings/`…).
- Un avatar = deux images de même peuple et même numéro : le plein pied `Ogre_12_….jpg` et le portrait carré `Ogre_12_Square_….jpg`. Le tiret bas avant le numéro est facultatif : `Halfling001.jpg` et `Halfling001_square.jpg` conviennent aussi. JPG, PNG ou WEBP.
- Les tags sont les mots-clés Bridge (IPTC / XMP), avec le vocabulaire de `assets-src/avatars/mots-cles-bridge.txt`. Les mots-clés des deux images s'additionnent : **taguer le plein pied suffit**.
- Attention aux exports (Photoshop « Exporter sous », « Enregistrer pour le web »…) : ils peuvent retirer les mots-clés. Vérifier dans Bridge que l'image exportée les a gardés.

Comment le jeu les trouve :

1. `api/avatars.php` liste `media/avatars/` et lit les dimensions et les mots-clés de chaque image. Un cache (`api/.cache/`) évite de relire les images inchangées. Il ne modifie aucun fichier.
2. Le jeu en tire son catalogue avec `game-core/avatar-catalog.js` (même logique que `scripts/build-avatars.js`). Depuis le 2026-10-21, `media/avatars/` est le **seul emplacement des avatars** (décision d'Idan) : les anciens avatars de Git ont été retirés et `data/reference/avatars.json` est vide. Le jeu sait toujours le réunir avec le catalogue de Hostinger ; à identifiant égal (`ogre-012`), Hostinger l'emporte.
3. Une image ajoutée, retaguée ou supprimée est prise en compte au prochain chargement du jeu. Une partie sauvegardée garde ses visages ; leurs fichiers suivent le catalogue.

Pour vérifier un dépôt : https://bloodandwages.idanwizen.com/api/avatars.php montre chaque image vue par le serveur, avec ses mots-clés.

Pour savoir quoi retaguer : en haut du même onglet, la liste **« Affiner les tags »** donne la référence et le fichier de chaque avatar dont les tags gênent l'attribution (aucun tag, sexe, profil, arme ou école de magie manquants). Une ligne disparaît d'elle-même quand l'image retaguée est redéposée ; le bouton « Fait » la masque tout de suite, dans ce navigateur.

Pour savoir quoi produire : l'onglet **Avatars** du Design Lab (https://bloodandwages.idanwizen.com/design/#avatars) donne, **culture par culture**, le besoin en avatars (`game-core/avatar-demand.js`, doc 02 ; Idan, 2026-10-30) : pour 50 mercenaires d'une culture, les avatars nécessaires par culture × ascendance × arme tenue en main ou école, en vert, orange ou rouge, et la liste **à produire**. Les remarques (mot-clé inconnu, portrait manquant…) s'affichent dans la console du navigateur au chargement du jeu. Le besoin en avatars par culture (`game-core/avatar-demand.js`, doc 02) repose sur des mesures figées du générateur, `data/reference/avatar-demand.json` : quand la génération change (matrice, armes, compétences, ascendances), les refaire avec `node scripts/build-avatar-demand.js` (un quart d'heure environ, un processus par cœur).

### Le Design Lab, base d'administration du jeu (Idan, 2026-11-22)

« Je veux que le jeu lise les datas de l'atelier, que l'atelier soit une sorte de base admin de gestion du jeu. » Le
principe, domaine par domaine : Idan règle les données dans un onglet du Design Lab ; ses enregistrements sont rangés sur
Hostinger (`media/…`, par une API de `design/api/`) ; le jeu les lit au chargement et, sans eux (serveur local, tests),
garde la copie du dépôt (`data/reference/`). En place : l'atelier des tags (ci-dessous, doc 20 §12). Ensuite : le
bestiaire et les constantes de formules. (L'onglet Cultures et ses réglages, `media/reglages/`, sont retirés : Idan,
2026-11-27, « vire la partie culture du design lab. Elle sert à rien ». Le dossier peut être effacé sur Hostinger.)

### Atelier des tags : `media/atelier/` (en ligne depuis le 2026-11-23, basculé le 2026-11-24)

Le bouton **Atelier des tags** du Design Lab ouvre `design/atelier/` : la page de l'artefact « Atelier des tags »
(`scripts/atelier-tags/`), assemblée par `scripts/build-site.sh` avec le moteur des tags (`game-core/tag-engine.js`) et
des recrues tirées par le générateur du jeu. Elle lit la dernière version, `media/atelier/actuel.json`, ou, s'il n'y en a
pas, la copie du dépôt (`data/reference/tag-workshop.json`). Chaque modification est enregistrée 2,5 s après par
`design/api/atelier.php` (mêmes gardes que les dépôts d'images) : une nouvelle version, qui doit partir de la dernière
(sinon refusée : deux onglets ne s'écrasent pas ; la page le dit et garde les modifications refusées dans le
navigateur). Chaque version est gardée dans `media/atelier/<id>/atelier.json` (les 200 dernières, puis la dernière de
chaque jour) ; `media/atelier/index.json` liste l'historique. Le jeu lit `actuel.json` au chargement (`prototype-web/reference-data.js`, doc 20 §12).

### Images par culture : `media/cultures/`

Idan y range les images de chaque culture, un dossier par culture (2026-11-27 : « Je veux que le jeu aille chercher directement dedans ») : `media/cultures/<peuple>/<culture>/`, par exemple `media/cultures/elfes/elfes_sylvains/`. Les 32 dossiers et les noms de fichiers sont dans `data/reference/culture-media.json` : ce qu'exporte l'Atelier des cultures, `Barre_haut.png` et `Barre_bas.png` (les deux barres du camp, chacune sur l'écran entier ; il faut les deux), `play.png` (le bouton Jour suivant), `Fiche_survol.png` et `Fiche_popup.png` (le cadre des deux fiches, la carte et son débord), et `picto.png`, le picto de la culture (pas encore affiché). Majuscules indifférentes. La mise en ligne crée les 32 dossiers (Idan, 2026-11-28 : « comme ça on est certain qu'il n'y a pas de faute de frappes ») : `scripts/build-culture-folders.js` pose dans chacun un `LISEZ-MOI.txt` qui rappelle ces noms ; elle n'écrase et n'efface jamais rien d'autre dans `media/`. Contrairement aux pictos et aux barres ci-dessous, le jeu lit ces fichiers **directement**, sans étape de conversion : `api/cultures.php` liste le dossier (chemin, date, taille réelle sur le disque : https://bloodandwages.idanwizen.com/api/cultures.php), et `prototype-web/culture-media.js` ajoute la date à l'adresse de l'image, pour qu'une image remplacée sous le même nom soit relue malgré le cache de 7 jours. Une image absente : le jeu gardera la sienne (le picto du jeu, la barre du kit). Attention au CDN (ci-dessous) : une image de plus de 1600 px de large est servie réduite à 1600 px.

### Pictos : `media/pictos/`

Idan y dépose ses masters de pictos sur fond blanc, rangés par famille : `media/pictos/Culture/` (une image par culture, 2026-10-22). `api/pictos.php` liste le dossier et ses sous-dossiers (même bibliothèque que les avatars) : https://bloodandwages.idanwizen.com/api/pictos.php. Les masters sont ensuite copiés dans `assets-src/Picto/Culture/` sous le nom de leur culture (le fichier d'origine est noté dans le `README.md` du dossier), détourés par `scripts/build-pictos.sh`, comme ceux des peuples et des ascendances, et les versions web vont dans `prototype-web/assets/pictos/culture-<culture>.webp`. Le dossier Hostinger n'est lu que pour cette étape : le jeu n'en dépend pas.

### Barres du camp : `media/hud-pack/`

Idan y dépose les packs de la barre du haut du camp (2026-11-13) : un pack par culture du capitaine, 32 en tout, qui arrivent petit à petit (doc 16). Le dossier n'est pas listable de l'extérieur (403) : `api/hud-pack.php` le liste, sous-dossiers compris, avec la même bibliothèque que les avatars : https://bloodandwages.idanwizen.com/api/hud-pack.php

Rangement : `media/hud-pack/<Peuple>/<culture>/` avec `left`, `center`, `right` (et `full`, l'aperçu d'Idan, que le jeu n'utilise pas), et `ornement_central` quand Idan a dessiné l'anneau de la barre du bas pour cette culture (2026-11-14) ; une autre version de la barre va dans un sous-dossier `v2`, `v3`… du pack (sans anneau, c'est celui du pack qui sert), et `scripts/hud-bars-reglages.json` dit laquelle le jeu prend ; à la racine, `next.png`, le bouton Jour suivant, et les pictos de la barre du bas (`<nom>-<n>.png`, reconnus par un mot de leur nom : à gauche les six lieux, château, chope (Taverne), lit (Dortoir), balance (Marchand), caisse (Intendance), maison (Construction) ; à droite les quatre actions, épée (Combat), pigeon (Nouvelles), journal, bulle (Discussions)), communs à toutes les cultures. Quand des packs arrivent, `node scripts/build-hud-bars.js` les télécharge, reconnaît leur culture (le dossier du peuple, puis les mots du dossier ; les cas ambigus sont fixés dans `PACK_CULTURE`), les mesure (pour l'anneau : son trou, où se loge le bouton, et son bord, contre lequel se rangent les pictos), les convertit en WebP dans `prototype-web/assets/hud/barres/<culture>/` (l'anneau : `ornement.webp`), recadre le bouton sur son disque (`prototype-web/assets/hud/next.webp`) et les pictos (`prototype-web/assets/hud/pictos-bas/`), applique les réglages d'Idan par culture (`scripts/hud-bars-reglages.json`, exportés de l'Atelier des barres) et réécrit `prototype-web/hud-bars.js`. Comme pour les pictos, le dossier Hostinger n'est lu que pour cette étape : le jeu n'en dépend pas.

### Décors : `media/background/`

Idan y dépose les décors des lieux (2026-11-14) : `media/background/Taverne/`, dont les dossiers des variantes, sur un fond uni de n'importe quelle couleur vive (« alternate tavernier », « alternate table 1 », « alternate table 2 »). Le dossier n'est pas listable de l'extérieur (403) : `api/background.php` le liste, sous-dossiers compris, avec la même bibliothèque que les avatars : https://bloodandwages.idanwizen.com/api/background.php ; `node scripts/build-tavern.js` télécharge tout `Taverne/` (le décor, les calques, les variantes), les détoure, les range dans le jeu en WebP qualité 95 (`prototype-web/assets/taverne/`) et écrit `prototype-web/tavern-layers.js` (Playwright pour le détourage et le WebP — ImageMagick ignorait la qualité du WebP —, ImageMagick pour les ombres). Une image déposée en plusieurs tailles (`…_2K.jpg`) : la plus grande compte. Les images déposées depuis la Design Lab et intégrées par `scripts/integrer-depots.js` (2026-12-21) sont dans Git, `assets-src/Taverne/` (même arborescence) : elles passent devant celles de Hostinger (un calque ; une variante du même nom), déjà détourées si ce sont des PNG transparents ; un calque plus grand ou ailleurs que l'original est ramené à sa place ; une variante dont la source n'est plus nulle part reste telle qu'elle est dans le jeu. Les gravures des annonces de mission (2026-11-14) sont dans `media/background/Taverne/Missions/` (ignoré par `build-tavern.js`) : on les trie à la main (gardées et écartées, avec la raison, en tête de `scripts/build-mission-art.js`), puis `node scripts/build-mission-art.js` les télécharge, rogne les marges, ramène le fond au blanc et les range en WebP dans `prototype-web/assets/missions/` ; les camps les déclarent dans `data/reference/one-shot-missions.json` (`camps[].illustrations`). Comme pour les barres, le dossier Hostinger n'est lu que pour cette étape.

**Le CDN de Hostinger réduit les grandes images** (constaté le 2026-11-14) : une image de plus de 1600 px de large est servie en 1600 px (en-tête `server: hcdn`), aussi bien pour les téléchargements des scripts que pour les joueurs. Pour la haute définition (AGENTS.md : « la qualité avant le poids »), l'optimisation des images du CDN doit être coupée dans hPanel ; sinon, les images du jeu restent à 1600 px au plus. Les calques de la taverne eux-mêmes viennent de `media/video/Taverne.zip`, détourés dans l'artefact « Taverne en calques » (doc 11).

### Images d'équipement : `media/equipements/`

Premier dépôt des images des objets (2026-10-23) : `media/equipements/armures/` (une image par armure et par tier, T1 à T4 ; le T4 n'est pas encore en jeu) et `media/equipements/Frames/` (les cadres de tier). Le dossier n'est pas listable de l'extérieur (403) : `api/equipment.php` le liste, sous-dossiers compris, avec la même bibliothèque que les avatars : https://bloodandwages.idanwizen.com/api/equipment.php. **Le jeu ne lit pas ce dossier** : depuis le même jour, les masters sont dans Git (`assets-src/Equipements/`, plus simple pour Idan comme pour JC3) et les versions du jeu sont tirées par `scripts/build-equipment.js`.

### PNG d'équipement : `media/Equipements_PNG/`

Idan, 2026-12-22 : « Comment je fais pour remplacer rapidement tous les JPEG d'équipement par des PNG ? » Pour des
centaines d'images, le FTP plutôt que la Design Lab (un « Remplacer » par image). Idan dépose ses PNG transparents dans
`media/Equipements_PNG/` (FTP ou gestionnaire de fichiers de hPanel), en vrac ou dans un sous-dossier par famille
(`Armes/`, `Casques/`…), nommés comme les masters : l'objet et son tier (`Hache_guerre_2.png`), reconnus par
`build-equipment.js` comme les JPEG. La mise en ligne pose dans le dossier un `LISEZ-MOI.txt`
(`scripts/build-equipment-png-folder.js`, un exemple par famille) ; `api/equipements-png.php` le liste (chemin, taille,
date) : https://bloodandwages.idanwizen.com/api/equipements-png.php. Quand Idan dit « regarde les PNG »,
`node scripts/integrer-depots.js <rapport.png>` les traite avec les dépôts : chaque PNG est un dépôt « remplacer » de
son objet, mêmes vérifications, le master PNG prend la place du JPEG dans `assets-src/Equipements/`, puis
`build-equipment.js --only`. Le registre retient le chemin, la taille et la date : un PNG laissé dans le dossier n'est
repris que s'il change. Un nom non reconnu, ou ambigu hors de son sous-dossier, reste « à voir ». Le rapport montre
ceux à voir d'abord, en pages de 30 (`rapport-1.png`, `rapport-2.png`…). Le jeu ne lit pas ce dossier.

### Silhouettes d'équipement : `media/Avatars_Equipements/`

Décision d'Idan du 2026-10-21. Il s'agit d'une silhouette par peuple et par sexe, soit 20 images. Elle remplace le mannequin de l'onglet Équipement de la fiche et s'affiche en multiply : le blanc disparaît sur le fond beige, sans détourage.

- Majuscules indifférentes, comme pour les avatars.
- Le peuple et le sexe se lisent dans le nom du fichier, un sous-dossier ou les mots-clés Bridge. Pour les images générées dont le nom ne les donne pas (« Gnome_character_sketch_….jpg »), ils sont dans `data/reference/equipment-silhouettes.json`. Exemples : `Orc_Femme.jpg`, `Homme-bete_H.jpg`, `Nains/Nain_M.png`. Sexe : `F`, `Femme`, `H`, `M` ou `Homme`.
- `api/silhouettes.php` liste le dossier, et `game-core/avatar-catalog.js` (`buildSilhouetteCatalog`) range chaque image.
- Une image dont le peuple ou le sexe manque est ignorée et signalée dans la console du navigateur. Un mercenaire sans sexe connu, ou dont la silhouette manque, garde l'ancien mannequin.

Pour vérifier un dépôt : https://bloodandwages.idanwizen.com/api/silhouettes.php

### Avatars des montures : `media/Avatars_Montures/`

Décision d'Idan du 2026-12-22 : « comme les avatars de mercenaires, un dossier sur le FTP dans lequel le jeu va piocher
un truc dispo ». La mise en ligne crée le dossier, avec un `LISEZ-MOI.txt` (`scripts/build-mount-avatar-folder.js`).

- Majuscules indifférentes, comme pour les avatars.
- Un avatar = deux images du même type et du même numéro, nommées par Flow comme les mercenaires : `Destrier_12.jpg`
  (le 9:16) et `Destrier_12_square.jpg` (le carré, reconnu à sa forme). JPG, PNG ou WEBP.
- Le type se lit dans le nom, ou dans un sous-dossier (`Destriers/12.jpg`) : son nom ou son code dans `mounts.json`,
  accents, majuscules, tirets et pluriel indifférents (`Papillon-telepathe_3.jpg`, `Sanglier_2.jpg`).
- `api/montures.php` liste le dossier, et `game-core/avatar-catalog.js` (`buildMountAvatarCatalog`) range chaque
  image ; le jeu les réunit à `data/reference/mount-avatars.json` (Git, vide). Une image sans type connu, ou sans sa
  sœur, est ignorée et signalée dans la console du navigateur.
- Le jeu donne à chaque nouvelle monture un avatar de son type que personne n'a encore eu (`game-core/stables.js`,
  `giveAvatar`) ; une monture d'avant reçoit le sien quand on ouvre sa fiche.

Pour vérifier un dépôt : https://bloodandwages.idanwizen.com/api/montures.php

### Avatars des ennemis : `media/Avatars_Ennemis/`

Décision d'Idan du 2026-12-25 : « J'ai fait des 9:16 et des carrés… On peut les intégrer comme les PNG equipement ? Je
mets tout sur Hostinger et tu fais ta tambouille ? » ; « On peut faire Gobelin_Lancier_T1 ». Idan crée le dossier.

- Majuscules indifférentes, comme pour les avatars.
- Un avatar = deux images de la même ligne et du même tier : `Gobelin_Lancier_T1.jpg` (le 9:16) et
  `Gobelin_Lancier_T1_square.jpg` (le carré, reconnu à sa forme). JPG, PNG ou WEBP. Un numéro après le tier en fait
  une variante : `Gobelin_Lancier_T1_2.jpg` et `Gobelin_Lancier_T1_2_square.jpg`.
- La ligne se lit avec son peuple ou sa faction (`enemy-archetypes.json`), ou seule quand une seule faction l'a
  (`Troll_T4.jpg`) ; accents, majuscules, tirets et pluriel indifférents (`Homme-bete_Traqueur_T2.jpg`). Elle peut
  aussi se nommer par ses armes, comme les premiers dépôts d'Idan : `Gobelin_dagues_T1.jpg` (l'Assassin),
  `Orc_epee_bouclier_T1.jpg` (le Guerrier). Le suffixe ajouté au dépôt (`_9fac6cec`) est ignoré.
- Le chef humain existe dans trois factions : il se nomme par la sienne (`Voleurs_Chef_T3.jpg`, `Culte_Chef_T3.jpg`,
  `Cour_Chef_T3.jpg`) ; `Humain_Chef_T3.jpg` est ignoré. Les chefs 2 à 4 sont tous au tier 4.
- Un chef a un avatar par nom (Idan, 2026-12-25 : « Nom dans le fichier ») : le nom après le tier,
  `Gobelin_Chef_T3_Garm_le_Balafre.jpg` (ou `Gobelin_Chef_T3_Garm.jpg`). Le nom se lit dans la liste des noms de chefs
  de sa faction (`one-shot-missions.json`), accents rétablis ; un nom absent de la liste est gardé tel quel et signalé.
  Le chef qui porte ce nom dans la lettre prend cet avatar, à son tier ; sans le sien, un avatar de chef sans nom,
  jamais celui d'un autre chef. Le Design Lab liste un fichier par nom.
- `api/ennemis.php` liste le dossier, et `game-core/avatar-catalog.js` (`buildEnemyAvatarCatalog`) range chaque image.
  Une image sans ligne connue, sans tier, ou sans sa sœur, est ignorée et signalée dans la console du navigateur.
- À sa création, un ennemi reçoit un avatar de sa ligne et de son tier, un autre que ceux de ses compagnons tant qu'il
  en reste (`enemyAvatarFor`, `prototype-web/mission.js` : `missionEnemyBase`). Sans avatar à son tier, son pion garde
  ses initiales. Le carré sert au pion de la vue tactique, le 9:16 à l'écu de la vue ISO.
- Le Design Lab (onglet Images, Ennemis types) liste les noms attendus et ceux déjà reconnus.

Pour vérifier un dépôt : https://bloodandwages.idanwizen.com/api/ennemis.php

### Musique de la Taverne : `assets/audio/tavern.mp3`

Déposée par Idan le 2026-10-21 directement dans `public_html/bloodandwages/assets/audio/`, à côté des musiques suivies par Git. La mise en ligne automatique n'efface que ce qu'elle avait elle-même envoyé (son manifeste) : ce fichier, qui n'existe que sur Hostinger, ne risque donc rien. Le jeu la joue en boucle à la Taverne (`prototype-web/music-ui.js`, qui gère aussi la musique du menu et le thème du camp) ; sans fichier, la Taverne reste silencieuse.

### Thèmes des cultures : `assets/audio/`

Un thème par culture et par sexe du capitaine (64 à terme ; Idan, 2026-11-16), déposé au même endroit que `tavern.mp3`. Au camp, ils jouent au hasard avec le thème et la musique du menu ; celui de la culture et du sexe du capitaine passe en premier. Chaque thème est déclaré dans `MUSIC_TRACKS.camp` (`prototype-web/music-ui.js`) avec sa culture et son sexe. Un fichier manquant (pas encore déposé, nom différent) est sauté : le jeu passe au morceau suivant.

- Elfes noirs, capitaine homme : `Filthy Velvet Theme Elfe Noir M.mp3`
- Elfes noirs, capitaine femme : `Double Wages - Theme Elfe Noir F.mp3`
- Elfes sylvains : `Oh my sweet wood _ Theme Elfe Sylvain M.mp3`, `Take your boot off _ Theme Elfe Sylvain F.mp3`
- Cités libres : `Glorious Gold _ Theme Cites Libres M.mp3`, `Dogaresse _ Theme Cites Libres F.mp3`
- Terres des Deux Fleuves : `Bring Me Dragons _ No master no chain _ Theme La terre des deux fleuves M.mp3`, `No master no chain _ Theme La terre des deux fleuves F.mp3`
- Royaumes du Soleil Levant, capitaine femme : `Slaying monster bosses is so much fun! _ Theme Soleil levant F.mp3`

Pas d'accent dans les noms de fichiers (2026-11-28) : FileZilla les envoyait dans l'encodage de Windows, et le navigateur ne retrouvait pas le fichier (« Cités » est devenu « Cites »).

## Netlify (abandonné)

Netlify a hébergé le prototype jusqu'au 2026-10-05 et a été abandonné faute de crédits (décision d'Idan, voir `docs/TEAM.md`). `netlify.toml` a été retiré le 2026-10-20 à la demande d'Idan, et le projet Netlify `mercenaires-s708` a été supprimé par Idan le 2026-11-21 ([issue #64](https://github.com/Idan84/Mercenaires/issues/64)) : plus de build ni d'aperçu Netlify sur les PR.

## Dépôts de la Design Lab : intégration automatique (Idan, 2026-12-21)

« Ça peut pas se retraiter de manière auto ? Y'a besoin que tu regardes à chaque fois ? » Les dépôts de l'onglet Images
(`media/depots/`, plusieurs variantes d'un coup possibles) s'intègrent avec une commande :
`node scripts/integrer-depots.js <rapport.png>` (`--essai` : vérifie et fait le rapport, n'intègre rien ;
`--ecarter <id> [raison]` : un dépôt qu'on ne veut pas). Le script prend les dépôts pas encore traités (registre :
`assets-src/depots-integres.json` ; d'un « remplacer » sur une même image, le plus récent) et les vérifie seul :
image lisible, proportions (celles de l'image du jeu, ou de la scène de sa famille : `images.json`, `repere`), fond
transparent ou uni, cadrage d'un objet remplacé. Ceux qui passent s'intègrent : objets
(`assets-src/Equipements/`, transparence gardée, `build-equipment.js --only`), taverne
(`assets-src/Taverne/`, `build-tavern.js`). Les autres familles, et un dépôt qui ne passe pas, restent « à voir » dans
le rapport (avant, dépôt, après, vérifications). Il reste à relire le rapport et à mettre en ligne. Les fichiers sont
lus à travers le CDN de Hostinger, qui sert les grandes images réduites à 1600 px de large : c'est la taille du master.
Le registre est publié avec le site (`data/depots-integres.json`, `build-site.sh`) : l'onglet Images n'affiche que
les dépôts en attente (Idan, 2026-12-22 : « j'ai toujours ça ? C'est fait, non ? »). Un dépôt intégré quitte la liste
à la mise en ligne qui publie son image.

