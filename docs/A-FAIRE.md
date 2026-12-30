# À faire — l'index de JC

Tenu par JC (Claude Code), mis à jour à chaque étape (Idan, 2026-12-27 : « Fais toi peut etre un index quelque part de
tout ce qui doit etre fait pour ne pas oublier »). Ce n'est pas une source de règles : les décisions de jeu vivent dans
`docs/design/`. Une case cochée part de la liste à l'étape suivante.

Dernière mise à jour : 2026-12-28 (le ménage : les cases cochées du 27 sont parties, les restes techniques notés).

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
- [ ] Un « Happiness Manager » dans la compagnie (Idan, 2026-12-28 : « Ca manque vraiment je crois... ») ; Idan y
  réfléchit encore, avec le tableau « Architecture des bâtiments ».

## Fait le 2026-12-28

- [x] Types de dégâts : les dix types d'Idan ; plus de dégâts corrosifs, ni de protection à l'acide sur les armures.
- [x] Matière cachée de chaque objet (Métal, Tissu, Bois, Cuir, Bijoux, Poudre), la même du T1 au T4.
- [x] Tier et qualité : une seule notion (Idan : « En fait Tier et qualité, c'est la même chose ») ; les valeurs
  finales des objets n'ont pas bougé.
- [x] Issues déjà réglées, fermées : Idan84/Mercenaires#283 (l'ancienne nomination de l'Intendant n'existe plus),
  Idan84/Mercenaires#656 (les 20 images d'Illusion et de Télékinésie sont en place), Idan84/Mercenaires#60 (le jeu
  est sur Hostinger).

## Technique (JC)

Des bugs et des restes sans règle à trancher ; rien ne change dans les règles validées.

- [x] Idan84/Mercenaires#508, l'annulation : le second de deux contrats signés le même jour revient dans sa case (la
  case garde l'identifiant du contrat pris ; `missions.test.js`).
- [x] Idan84/Mercenaires#508, le professeur (Idan, 2026-12-28 : « Aide dès le lendemain ») : accepté au jour J, il
  compte dès le test de J+1 (sa Transmission, son niveau du sort, son XP) ; doc 12.
- [x] Idan84/Mercenaires#308 : l'Historique garde aussi les demandes ratées du lieutenant (« N'a rien voulu entendre
  de … » ; Idan, 2026-12-29 : « Une phrase pour tout »).
- [ ] `enemy-archetypes.json` garde une colonne `qualite` que le jeu ne lit plus ; le bestiaire de la Design Lab et
  `asset-coverage.js` s'en servent encore : leur faire prendre le nom du tier.

## Factorisation (audit du 2026-12-27)

Fait : étape 1 (les règles écrites deux fois), étape 2 (les textes et les mots), étape 3 (le design commun : grisé,
bouton rouge, croix, bulle du jeu, parchemin du camp, cartouche du nom, cuirs ; `prototype-web/commun.css`,
`.cap-btn`), sauf ce qui attend un choix d'Idan (« À trancher »). L'étape 4 se fait au fil de l'eau, en touchant chaque
zone. Le détecteur de doublons tourne dans la CI (`scripts/doublons.js`, 218 doublons connus).

Nouvel inventaire (2026-12-29), au-delà des copies exactes : `docs/inventaire-uniformisation.md` (75 familles, le plan
en trois étapes et les décisions d'Idan).

### Je peux le faire seul

Étape 3, les grosses retouches du design (une planche avant / après à chaque fois) :

- [ ] Air sous l'en-tête des parchemins : 24 px sous la carte du maître, 14 sous un menu, 16 au hall de l'École, environ
  32 au Dortoir (l'écart de grille de chaque feuille). Un seul jeton, à proposer à Idan avec une planche.
- [ ] Bulles : une seule bulle pour le jeu et la fiche complète, avec le nouveau design d'Idan (« encore ancien
  design ») ; la fiche en a trois à elle (graphe d'Évolution, roue de Magie, traits).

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
- [ ] Réduire les doublons connus en touchant chaque zone.

### À trancher par Idan

- [ ] Cartouche du nom : Idan voulait y régler le voile sombre (dans la Design Lab) ; « On n'y touche pas pour
  l'instant ». Ses réglages du 28/11 pour les Elfes noirs (voile 15 %, grain 260) ne sont plus lus (D4).
- [ ] Le tri des objets s'appelle encore « Qualité » à l'écran (c'est le tier) : garder ce mot ou le changer.
- [ ] Potions, manuels et montures : sans matière (proposition de JC, à confirmer).

## À peaufiner avant la sortie

Pas prioritaire (Idan, 2026-12-27 : « questions à peaufiner avant de commercialiser le jeu »).

- [ ] Répliques du lieutenant : « Je veux faire de toi {mon lieutenant|ma lieutenante} » passe au masculin, comme le
  grade (Idan : « Masculin ») ; `lieutenant-dialogue.json`.

## Chatty

Rien n'est fusionné sans la validation d'Idan ; JC vérifie d'abord le code, les images et ce que dit la PR.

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
  au-dessus des pions (faits le 2026-12-29 : les récepteurs, les pictos teints, les pastilles 2 à 9, 9 au-delà, et le
  détail au survol).
- Le cadre du combat, à refaire sur le fond et la forme (Idan, 2026-12-27, doc 21) : le plateau à 100 % de l'écran en
  hauteur et en largeur, les menus flottants ou semi-transparents par-dessus (« là, on perd trop de place »).
- Détails des travailleurs du Palais ; Cabane, Guilde, Cave ; titres et phrases des cinq salles de la Grange (Chatty) ;
  picto des montures ; unité graphique de tous les parchemins.
- Mise en ligne : tout est en ligne depuis le 2026-12-27 soir (396868de) ; la suite part sur un feu vert d'Idan.
