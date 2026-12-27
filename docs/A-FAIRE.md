# À faire — l'index de JC

Tenu par JC (Claude Code), mis à jour à chaque étape (Idan, 2026-12-27 : « Fais toi peut etre un index quelque part de
tout ce qui doit etre fait pour ne pas oublier »). Ce n'est pas une source de règles : les décisions de jeu vivent dans
`docs/design/`. Une case cochée part de la liste à l'étape suivante.

Dernière mise à jour : 2026-12-27 (nuit : la feuille de route partagée d'Idan).

## Feuille de route partagée

Idan, 2026-12-27 : « Tiens pour la task list à faire, on va se le partager ! ». Le nom entre parenthèses dit qui s'en
charge ; sans nom, c'est encore à répartir.

### Idan

- [ ] Finir les cultures (11 sur 32).
- [ ] Revoir la génération des personnages (l'artefact est en place).
- [ ] Avancer sur les gemmes.

### À plusieurs

- [ ] Refonte de la carte de survol de l'équipement : contenu et design (JC et Idan).
- [ ] Avancer sur les graphismes des pages (Chatty et Idan).

### Combat

- [ ] Faire l'interface (voir aussi le cadre du combat, dans les chantiers en attente).

### Missions

- [ ] Faire quelques missions en pur génératif.
- [ ] Commencer à penser les campagnes.

### Bestiaire

- [ ] Étoffer le bestiaire.
- [ ] Ajouter les autres montures (Idan : « beaucoup... »).

### Avatars

- [ ] Continuer à avancer tranquillement dessus.

### Idées (pas encore des règles)

- [ ] Faire une revue des vieilles idées.
- [ ] Une salle de torture dans le cachot.
- [ ] Un village au camp : des taxes (assurance incendie) ; le recrutement de désignés volontaires parmi les
  villageois ; y placer les bûcherons et les mineurs, et des artisans pour les gemmes et la fabrication d'objets.

## Factorisation (audit du 2026-12-27)

Fait : étape 1 (les règles écrites deux fois), étape 2 (les textes et les mots), étape 3 (le design commun : grisé,
bouton rouge, croix, bulle du jeu, parchemin du camp, cartouche du nom, cuirs ; `prototype-web/commun.css`,
`.cap-btn`), sauf ce qui attend un choix d'Idan (« À trancher »). L'étape 4 se fait au fil de l'eau, en touchant chaque
zone. Le détecteur de doublons tourne dans la CI (`scripts/doublons.js`, 219 doublons connus).

### Je peux le faire seul

Étape 3, les grosses retouches du design (une planche avant / après à chaque fois) :

- [x] Bouton brun et rouge dans le jeu : `.cap-btn`, coins préservés, survol rouge, même couleur de texte, texte
  placé comme le « Discuter » de la bible (galerie, Mémorial, Journal, arrivée en mission, Intendance, marchés).
- [x] Galerie : l'onglet choisi (« Tous ») est le bouton rouge commun, coins préservés.
- [x] Bouton commun toujours rouge (Idan, 2026-12-27 : « Il n'y a pas de bouton brun normalement ! ») ; au survol et à
  l'appui, l'effet du bouton de la charte. Le texte du bouton n'hérite plus du parchemin (galerie).
- [x] Bible : `.bouton-eq` (tiroir Équipement) découpé en neuf morceaux, coins préservés.
- [x] Croix de fermeture : `.croix` pour tous les parchemins (Dortoir, Construction, salles, Dispensaire, galerie).
- [x] Cadre du parchemin du camp : une seule règle (Dortoir et salles, avant-combat, Cantine), `--parchemin-bord` et
  `--parchemin-ombre` ; rien n'a bougé à l'écran.
- [x] Gabarit des parchemins (Idan, 2026-12-27) : rien sous le nom (« Vire la ligne sous le nom. Elle ne doit jamais
  etre là » : ni effet du niveau, ni description du lieu, ni ligne vide) ; sous « Améliorer », toujours une phrase, un
  principe sans chiffre (27 écrites ; `parchemins.test.js` y veille).
- [ ] Air sous l'en-tête des parchemins : 24 px sous la carte du maître, 14 sous un menu, 16 au hall de l'École, environ
  32 au Dortoir (l'écart de grille de chaque feuille). Un seul jeton, à proposer à Idan avec une planche.
- [x] Parchemins : une seule règle pour tous (Idan, 2026-12-27 : « l'harmonisation, c'est pas qu'un probleme visuel,
  c'est aussi un probleme de maintenance. On change un truc, ça doit changer partout ») : `commun.css`, bord 80 px et
  ombre du camp en jetons ; création (100 → 80) et École (68 → 80, ombre du camp) suivent ; recrues, discussions,
  bande de l'École et bulle des tags lisent le jeton (leur part du bord).
- [x] Rouge : #7a1f1c partout, bordeaux et titres (Idan, 2026-12-27 : « On met partout 7a1F1c ») : un seul jeton,
  `--bordeaux` dans `commun.css`, lu par le jeu, la création, la fiche complète et la charte.
- [x] Fiche complète dans le jeu (Idan, 2026-12-27 : « Bible : 1 ») : ses sources dans `prototype-web/fiche-complete/`
  (un CSS, un HTML, des textes par bloc), rassemblées par `scripts/build-fiche-complete.js` ; la bible n'est plus lue.
- [ ] Bulles : une seule bulle pour le jeu et la fiche complète, avec le nouveau design d'Idan (« encore ancien
  design ») ; la fiche en a trois à elle (graphe d'Évolution, roue de Magie, traits).
- [x] Cartouche du nom identique sur la fiche complète, la fiche au survol et la fiche pop-up (réponse D4) : la fiche
  complète passe par `CultureCuirs.cartouche`, avec les réglages du kit.
- [x] La section `cuirs` de l'export (recopiée à la main dans `build-fiche-complete.js`) est retirée : plus rien
  ne la lisait.
- [x] Recette des cuirs : plus de copie dans `styles.css` (`.hc-leather` lit les seules variables du module).
- [x] Bible : la recette des cuirs dans `css_commun` reste ; c'est le repli de la page de la bible (le jeu pose les
  variables de `culture-cuirs.js` sur chaque bloc).
- [x] Bible : `.bouton--off` (Discuter grisé) lit le grisé commun (`--grise-*`, valeurs en repli pour la page).
- [x] Fiche complète : le CSS recopié de bloc en bloc mis en commun (`prototype-web/fiche-complete/familles/` :
  Équipement, En bref, Compagnon, registre, Journal ; 146 copies en moins). Chaque bloc garde ses règles dans le même
  ordre (vérifié bloc par bloc). Restent quelques coïncidences d'une règle et les trois de l'Évolution, placées après
  une règle propre à chaque bloc.
- [x] Infobulles du jeu : plus aucun `title=` natif, la bulle du jeu partout (`pictos.test.js` y veille).
- [x] Fiche complète : les `title` des blocs de la bible deviennent la bulle du jeu à l'affichage (sauf s'ils répètent
  le texte, comme « Discuter » au camp) ; la bulle se trouve dans le shadow DOM des blocs.
- [x] Marché de Serge et marchands : « Pas assez d’or », le mot commun, en bulle.
- [x] Images en double : l'arrivée en mission lit les images du kit, des pictos et de la fiche (cinq copies, octet pour
  octet ; les variantes, fonds et bêtes, restent).

Étape 4, au fil de l'eau (ce qui ne casse rien aujourd'hui) :

- [ ] Grisé : les anciens boutons « primary », les cartes de directeur grisées et les réponses en texte seul.
- [ ] Polices : chaque page charge d'autres graisses.
- [ ] Titulaire d'un poste : trois composants ; carte claire (icône, titre, sous-titre, chevron) : trois gabarits.
- [ ] Titres des parchemins et des registres ; filets (le jeton « trait » de la charte n'est pas utilisé).
- [ ] Portrait sur parchemin (cinq cadres dorés en CSS) ; cadre de tier des objets (trois recettes).
- [ ] Ligne choisie sur cuir rouge (six recettes) ; scène plein écran et centrage entre les barres.
- [ ] Ligne d'état, case des esclaves, hauteur maximale ; anneau de focus et opacité « inactif ».
- [ ] Petite étiquette en capitales (huit réglages) ; barres de défilement (trois politiques).
- [ ] Réplique de dialogue (« Vous » et les guillemets) recopiée quinze fois ; bouton « Partir » : un seul helper.
- [ ] Nomination : titres, légendes et cas vide (« Aucun candidat disponible », avec ou sans point).
- [ ] Classes d'armure : quatre tables en code, une seule dans les données.
- [ ] Dépenses du matin et lignes du journal.
- [ ] Le féminin d'un mercenaire est encore testé à trois endroits (`missionFeminine`, `directorFill`, `isFemale`).
- [x] Audit des règles, points 12 à 17 (Idan, 2026-12-27 : « Les 17 règles ») : une seule source chacune, rien n'a
  changé en jeu. La courbe des jets (`odds.js`), l'appui de l'intendant (`old-steward.js`), le Toucher d'un sort
  (celui du tir), le tour de négociation (`tavern.js`), le gabarit (`body-size.js`), la pause et la place des élèves
  (`agenda.js`, `roomLearners`), le recul des écoles opposées (`progression.js`). `regles-uniques.test.js` y veille.
- [x] Audit des règles, points 9 à 11 et 18 à 25 (Idan, 2026-12-27) : une source chacune, rien n'a changé en jeu. La
  puissance de charge (`combat-engine.js`, chargePower), qui peut partir (`canJoinExpedition`), les armes, leur
  catégorie, les styles, le bouclier et les deux mains (`martial.js`), le tier et la qualité d'un objet
  (`item-rules.js`), l'accès aux ailes (`school-training.js`, allows ; le conseil vers l'aile d'un autre est refusé),
  l'aura (`auraFormula`), la monture prête (`stables.js`, readyFor), le salaire du contrat et le salaire affiché
  (`tavern.js`). Points 9, 10, 11, 19 et 24 vérifiés avant : rien à trancher.
- [ ] Réduire les doublons connus en touchant chaque zone.

### À trancher par Idan

- [ ] Cartouche du nom : Idan voulait y régler le voile sombre (dans la Design Lab) ; « On n'y touche pas pour
  l'instant ». Ses réglages du 28/11 pour les Elfes noirs (voile 15 %, grain 260) ne sont plus lus (D4).

## À peaufiner avant la sortie

Pas prioritaire (Idan, 2026-12-27 : « questions à peaufiner avant de commercialiser le jeu »).

- [ ] Répliques du lieutenant : « Je veux faire de toi {mon lieutenant|ma lieutenante} » passe au masculin, comme le
  grade (Idan : « Masculin ») ; `lieutenant-dialogue.json`.

## Chatty

Rien n'est fusionné sans la validation d'Idan ; JC vérifie d'abord le code, les images et ce que dit la PR.

- [x] Idan84/Mercenaires#1110 et Idan84/Mercenaires#1111 — Ludus : les 10 cours interactives (zoom de 10 % vers la
  salle), les 50 fonds de salles selon leur niveau, les titres 1 et 2 du Réfectoire inversés (Idan : « ça vient de
  moi »). CI réparée par JC, fusionnées dans `test` (Idan, 2026-12-27). La règle du fond de la cour, identique à celle
  du hall de l'École, est mise en commun dans `training-building.css`.
- [ ] Idan84/Mercenaires#1112 — commande à Chatty : les images des cartes « Améliorer » des salles (Ludus d'abord,
  puis Académie de la survie, Fines Lames, Grange, salles uniques) et de la Cave ; 31 cases vides en attendant.
  Idan84/Mercenaires#1093 (les 14 images de bâtiments) est livrée et fermée.

## Autres chantiers en attente

- Retours de combat d'Idan (2026-12-27) : le socle et l'écu d'un allié caché, réglés ; le Crachat de venin sur un
  allié aussi (avec « Sorts (test) », le bouton du tir tombait sous le bord de la barre de sorts : il passe en tête des
  sorts ; l'IA crache désormais le venin reçu). Restent deux
  chantiers du doc 21 : les décors en vue ISO (images de Chatty, `assets-src/Decors/` ; les sept choix du doc 22, § 8,
  validés à titre provisoire, à juger en partie ; les quatre étapes faites : les sols, les décors sur case, les arêtes,
  la maison avec sa porte, son toit et sa vue en coupe. Un arbre devant un pion le cache, jauge comprise : Idan
  le juge d'abord en partie ; phase B, les décors transparents au survol de ce qui est derrière) et les pictos d'état
  au-dessus des pions.
- Le cadre du combat, à refaire sur le fond et la forme (Idan, 2026-12-27, doc 21) : le plateau à 100 % de l'écran en
  hauteur et en largeur, les menus flottants ou semi-transparents par-dessus (« là, on perd trop de place »).
- Détails des travailleurs du Palais ; Cabane, Guilde, Cave ; titres et phrases des cinq salles de la Grange (Chatty) ;
  picto des montures ; unité graphique de tous les parchemins.
- Mise en ligne : tout est en ligne depuis le 2026-12-27 soir (396868de) ; la suite part sur un feu vert d'Idan.
