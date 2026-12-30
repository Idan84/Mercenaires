# Inventaire d'uniformisation (2026-12-29)

Demande d'Idan : « Sur l'aspect technique, des fonctions ou des règles proches qui devraient être les mêmes. Sur le
design, des éléments assez proches qui en fait devraient être les mêmes ou partager une partie. Ça nous permettra,
quand on avancera sur les règles et le design, d'aller beaucoup plus vite. »

Trois lectures du code (règles, CSS, gabarits de l'interface), vérifiées sur pièces ; les copies exactes, déjà
suivies par `scripts/doublons.js`, n'y sont pas. « Écran » : le rendu changerait (une planche avant / après d'abord).
« Décision » : un choix d'Idan. « Déjà noté » : dans `docs/A-FAIRE.md`, Factorisation.

## Déjà faux aujourd'hui

- Pour un candidat, la fiche montre deux primes de mission différentes : la prime demandée dans l'en-tête, 0 dans
  l'onglet Contrat (A24).
- Un mercenaire sans magie apparaît « Eau 1 » dans la liste des directeurs (A21).
- La même mercenaire est « Blessée » sur un écran, « Blessé · 3 j » sur un autre (A3).
- « de Hideo » au Mémorial, « d'Hideo » sur la fiche (A13) ; « -3 » ici, « −3 » là (A14).
- Deux réglages de `formula-constants.json` ne sont lus par personne (leur code commence par « http:// ») (A1).
- Des panneaux et des menus de l'ancienne interface ne s'affichent plus en jeu (médecin, directeur, intendant,
  anciens menus d'étude) : du code mort à retirer (C2).

## A — Règles et fonctions proches

- **A1 Coefficients de combat en dur** (`combat-engine.js`, `odds.js`, `equipment-effects.js`) alors qu'ils sont dans
  `formula-constants.json` : même résultat aujourd'hui, mais changer le JSON ne change rien. Deux codes cassés à
  réparer. Source : `constant()` du moteur. Petit.
- **A2 Courbes de chance et D100** : une logistique recopiée douze fois ; deux dés, entier de 1 à 100 et réussite si
  jet ≤ chance, ou décimal de 0 à 100 et réussite si jet < chance (études, corvées, dressage). Source : `odds.js`.
  Moyen. Décision : le dé.
- **A3 Disponibilité et état d'un mercenaire** : `awayOf` recopié trois fois, « au camp » réécrit trois fois,
  l'interface refait la liste des activités (et cherche le mot « demain » dans un texte). Libellés différents.
  Source : une fonction `statusOf` dans le cœur, sur l'agenda. Moyen à gros.
- **A4 Tests du camp, avec ou sans l'équipement** : avec pour la mutinerie, la désertion et le lieutenant ; sans pour
  Intimider et Convaincre, le Palais, le dressage, les études, les salaires. La Culotte de la Terreur aide contre une
  mutinerie, pas quand on intimide. Petit. Décision : l'équipement compte-t-il au camp ?
- **A5 Trois modules de poste presque identiques** (intendant, médecin, directeur) ; l'intendant et le médecin sont
  hors de la liste des postes. Source : un seul module de poste, la sauvegarde gardée. Moyen.
- **A6 Lieux dans une phrase** (« à l'École », « de la Grange ») : deux tables dans les données, une quinzaine de
  phrases en dur. Source : `camp-buildings.json`. Moyen. Décision mineure : « l'École » ou « l'école ».
- **A7 L'aperçu d'attaque** recalcule le dos, le blocage et la charge du moteur. Source : le moteur. Moyen.
- **A8 Choix de la cible et IA dans l'interface**, seuils de soin et de potion en dur ; un ennemi caché compte dans un
  test, pas dans l'autre. Source : un module d'IA dans le cœur. Gros. Décision : l'ennemi caché.
- **A9 Noms des états** : la table dit « À terre » et « Caché », l'écran « Au sol » et « Camouflé ». Source : la table,
  avec l'accord. Petit. Décision : le vocabulaire.
- **A10 Effets qui durent** (brûlure, malédiction, torche, régénération, poison), gérés à la main dans `mission.js`.
  Source : `magic.js`. Moyen.
- **A11 Relance après un refus** : la corvée a sa propre mécanique ; un refus de corvée ne coûte pas d'affinité, un
  refus d'apprentissage oui. Source : `persuasion.js`. Petit. Décision : écart voulu ?
- **A12 Le féminin** : une trentaine d'endroits (et non trois) ; une quinzaine de fonctions qui remplissent une phrase
  pour un mercenaire. Source : `isFemale` et `fill` (`recruit-dialogue.js`). Petit.
- **A13 Élision** : quatre règles ; des apostrophes droites. Source : `recruit-dialogue.js`. Petit. Décision : élider
  devant h ?
- **A14 Nombres et signes** : `fmt` écrit « -3 » (trait d'union), d'autres « −3 » ; la virgule décimale est réécrite
  une dizaine de fois. Source : un module de format. Petit.
- **A15 Lecture des constantes** recopiée dans 36 fichiers, avec des secours différents ; l'interface relit ce que le
  moteur expose déjà. Source : un fichier commun. Petit.
- **A16 Familles d'objets** (type, table, dossier d'images) en sept copies. Source : `equipment-slots.json`. Petit.
- **A17 Classes d'armure** (déjà noté) : quatre tables dans l'interface, trois dans le cœur. Petit.
- **A18 Dépenses du matin** (déjà noté) : le PO/j du HUD ne compte pas les animaux ; l'entretien est recalculé deux
  fois. Petit. Décision : le HUD compte-t-il les animaux ?
- **A19 Nomination** (déjà noté) : des tris sans départage. Avec A5. Petit.
- **A20 Tirages aléatoires** : sept tirages pondérés, huit tirages simples, sept hachages ; une ligne sans poids pèse
  1, 0 ou rien selon l'endroit. Source : un fichier commun. Petit.
- **A21 Meilleure école et valeur d'une arme** recopiées (d'où le « Eau 1 »). Petit.
- **A22 Tri des listes de mercenaires** en deux versions (le capitaine en tête dans une seule). Petit.
- **A23 Dates, « N jours », pluriels, listes avec « et »** : six secours de date, une soixantaine de pluriels écrits
  sur place. Source : des fonctions de langue communes. Petit.
- **A24 Prime de mission et salaire affichés** : deux calculs dans la même fiche. Petit.
- **A25 Petits doublons** : les slugs, la normalisation des textes, une vingtaine d'écritures directes de l'affinité
  (deux épargnent le capitaine, deux non), le titre d'un mercenaire en deux versions. Petit.

## B — Design proche

- **B1 Bouton rouge, ses états** : quatre recettes ; ombre, appui (1 ou 2 px), focus, police (Cinzel ou Garamond) ;
  la recette du survol écrite sept fois. Écran.
- **B2 Bouton rouge, taille et texte** : trois formules, treize réglages ; la classe commune n'est utilisée que deux
  fois. Écran (Avant-combat, Journal).
- **B3 Boutons bruns et anciens « primary »** : environ onze recettes, 44 boutons (« Il n'y a pas de bouton brun
  normalement ! »). Gros. Écran.
- **B4 Lien « ‹ Retour »** : sept recettes, lien ou bouton. Petit. Décision : lien ou bouton.
- **B5 En-tête des parchemins** (déjà noté) : douze recettes de titre, six bordeaux en dur, une cinquantaine de
  couleurs de filet. Écran.
- **B6 Ligne choisie sur cuir rouge** (déjà noté) : six recettes, plus une en bouton rouge. Écran.
- **B7 Onglets** : neuf recettes (souligné, pastille, pilule, cuir, bouton, fanion). Écran.
- **B8 Croix** : « Revenir au menu » en double, deux croix rondes dans la fiche. Petit. Écran léger.
- **B9 Flèches précédent / suivant** : la même image posée quatre fois avec quatre ombres. Petit. Sans écran pour
  celles du kit.
- **B10 Contours dorés redessinés en CSS** : cinq cadres de portrait et 39 règles (la charte dit de ne pas le
  redessiner). Gros. Écran.
- **B11 Fenêtres et panneaux sombres de l'ancienne interface** : quatre rayons, trois ombres, 52 panneaux, quatorze
  voiles derrière les fenêtres. Gros. Écran.
- **B12 Folio et parchemin des recettes** posés de huit façons (coins déformés une fois étirés). Moyen. Écran.
- **B13 Couleurs** : les jetons redéclarés sept fois, un même nom pour deux valeurs, des valeurs de jeton écrites en
  dur des dizaines de fois. Un seul `:root` tiré de `charte/tokens.json` : petit, sans écran.
- **B14 Bulles** (déjà noté) : cinq recettes, plus la fiche de survol du combat. On attend le design d'Idan.
- **B15 Menus et listes flottants** : onze recettes. Moyen.
- **B16 Jauges** : quatre recettes pour les PV en combat, en aplat ou en dégradé. Décision : aplat ou dégradé.
- **B17 Petite étiquette en capitales** (déjà noté) : Georgia, police système ou Cinzel ; la charte veut Cinzel.
- **B18 Carte claire et titulaire d'un poste** (déjà noté). Écran.
- **B19 Cadre de tier des objets** (déjà noté) : trois recettes, plus une bordure hors charte.
- **B20 Pastilles de nombre** : six recettes. Petit. Écran.
- **B21 Cas vides** : huit recettes. Petit. Écran léger.
- **B22 Polices** (déjà noté) : des graisses utilisées mais non chargées, une police jamais chargée, le nom écrit en
  dur une centaine de fois.
- **B23 Survol, focus, inactif** : treize intensités de survol, une vingtaine de couleurs de focus, treize opacités
  pour l'inactif. Petit. Écran léger.
- **B24 Échelles** : 174 ombres de boîte, 108 ombres portées, 48 rayons, cinq angles coupés, deux durées.
- **B25 Barres de défilement** : cinq politiques, dont neuf conteneurs en barre native.

## C — Gabarits d'interface proches

- **C1 L'échange** (déjà noté) : la réplique recopiée quinze fois, « Partir » huit fois, la fonction entière sept fois,
  cinq relances. Un composant d'échange. Moyen. Sans écran.
- **C2 Nomination et titulaire** (déjà noté) : candidats, offre et retrait recopiés trois fois ; deux composants de
  titulaire ne s'affichent plus. Avec A5. Moyen.
- **C3 Choisir un mercenaire** : quatre sélecteurs (menu déroulant, registre, cartes, galerie de mission). Le registre
  pour tous. Écran à la Cabane et à la Guilde.
- **C4 Petite fiche d'un mercenaire** : quatre variantes, deux systèmes de survol et d'ouverture. Moyen.
- **C5 Cartouche d'état** : plusieurs libellés pour la même activité (« Apprend un sort » ou « À l'École »). Avec A3.
- **C6 Remplir une phrase pour un mercenaire** : avec A12. Petit. Sans écran.
- **C7 Module « Mercenaires présents »** : cinq copies ; il sortirait la Cabane et la Guilde de l'ancienne page. Petit.
  Sans écran.
- **C8 Apprentissage en cours** (« Jour N », « Annuler ») : cinq versions ; la Grange ignore la pause. Petit. Écran.
- **C9 Fenêtre parchemin et croix** : six fenêtres, sept classes de croix. Petit. Écran léger.
- **C10 Carte claire** (déjà noté) : trois gabarits. Petit.
- **C11 Briques de parchemin sœurs** (sous-titre, « Construire une salle », le maître). Petit.
- **C12 Prix et état d'un chantier** : trois affichages du prix, « prêt dans N jours » ou « fin au jour N ». Petit.
- **C13 Nombres, jours, dates** : avec A14 et A23.
- **C14 Choix de dialogue numérotés** : trois écouteurs de touches. Petit. Sans écran.
- **C15 Journal** (déjà noté) : trois formats des dépenses, l'historique trié et rendu deux fois. Moyen.
- **C16 Combat** : sept jauges de PV ; la liste d'états de « Votre équipe » à part. Petit.
- **C17 Plaques de tags** : le même découpage dans les deux fiches. Petit. Sans écran.
- **C18 Cœurs d'affinité** : cinq variantes (texte, images, « N/10 »). Décision de design.
- **C19 Cartes de bâtiment et lignes de registre** : trois cartes de construction, quatre lignes « en livre ». Petit.
- **C20 Objets** : trois cadres de tier, le stock regroupé trois fois. Moyen.
- **C21 Pagination** : six barres, une douzaine de découpes en pages. Petit.
- **C22 Rangée de visages** : sept variantes, avec ou sans survol. Petit.
- **C23 Onglets** : six façons de marquer l'onglet choisi. Avec B7.
- **C24 Cas vides et comptes** : point final ou non, « 0 objet en réserve ». Avec B21.
- **C25 Petits utilitaires** : l'échappement HTML redéfini, les initiales, les espaces insécables, les icônes au trait
  recopiées huit fois. Petit.

## Plan proposé

1. **Rien ne change à l'écran, aucune décision** : A1, A15, A12 et C6, A20, A7, A16, A22, C1, C7, C14, C17, C21, B13,
   B9 ; puis A14, A23 et C13, dont le seul effet visible est le vrai signe moins et la virgule partout.
2. **Les règles, après les réponses d'Idan** : A2, A4, A3 et C5, A5 avec A19 et C2 (et le code mort), A6, A9, A11,
   A13, A18, A21, A24, A8.
3. **Le design, une planche avant / après à chaque fois** : B1 et B2, B4, B7 et C23, B8 et C9, B16 et C16, B6, B5, B17
   et B22, B20, B21 et C24, B18 et C10, C18, B3, B10, B11, B12, B14.

## Avancement

- Étape 1 : A1 fait (les constantes du combat lues dans les données) ; A12 et C6 faits (isFemale et fillFor dans
  game-core/recruit-dialogue.js, tests/feminin-unique.test.js). Restent duelFill (plusieurs personnages),
  historyEntryText, keeperLine, sexOf des noms et des avatars.
- A15 fait : les constantes se lisent dans game-core/reference-tables.js (le cœur, l'interface, la Design Lab),
  tests/constantes-uniques.test.js. Doublons : 215 → 191.
- A20 fait : les dés, le D100 entier, les tirages simples et pondérés, le hachage et les hasards fixés se font dans
  game-core/random.js, tests/hasard-unique.test.js. Doublons : 191 → 180. Le poids par défaut d'une ligne reste
  celui de chaque appelant (0, 1 ou le poids brut) ; tranché depuis (décision 9). Reste le D100 décimal des études,
  des corvées, du dressage et de l'armure. Restent à part : l'illustration d'une annonce (contract-ui.js, un autre
  hachage : le changer change les images), le hasard fixé des mesures d'avatars, une vingtaine de tirages écrits en
  ligne. La Design Lab compte les chefs sans poids à 0, le tirage à 1 (aucun chef sans poids aujourd'hui).

## Décisions pour l'étape 2

Réponses d'Idan (2026-12-29) :

1. Le D100 : **entier** (« Entier le D100, je crois »), réussite si jet ≤ chance.
2. L'équipement dans les tests du camp (les jets faits au camp : mutinerie, désertion, demandes du lieutenant,
   Intimider ou Convaincre, Palais, dressage, études, salaires) : **il compte partout** (« OUI »).
3. Les états : **« À terre »** et **« Camouflé »**.
4. L'élision devant h : **« d'Hideo »**.
5. Un refus d'apprentissage **ne coûte plus d'affinité**, comme un refus de corvée.
6. Le PO/j du HUD **compte les animaux**.
7. L'IA (un fuyard se reprend face à l'ennemi le plus proche, qui peut être un ennemi caché) : l'ennemi caché est
   **ignoré** (« Ok »).
8. « l'École » ou « l'école » : **au peaufinage**.
9. Une ligne tirée au sort sans poids : **elle compte 1**, et un test la signale (« Compte 1 et test ») ; à 0, elle
   ne sort jamais. Fait : `MercenairesRandom.weight`, tests/poids.test.js, data/reference/CATALOG.md.
