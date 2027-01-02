> Principes validés par Idan. Les coefficients marqués **PLAYTEST** peuvent être équilibrés sans changer la règle.

# Taverne — recrutement V1

La Taverne est le cœur du recrutement en début de partie. Les candidats sont de vrais mercenaires persistants, déjà
générés, qui occupent une place de candidat tant qu'ils ne sont ni recrutés par le joueur ni engagés ailleurs.

## 1 — Candidats persistants

Un candidat est un mercenaire complet, généré **avant** son recrutement. Il garde le même profil d'un jour à l'autre ; il
n'est jamais régénéré quand on ouvre sa fiche ou qu'on lui parle. Voulu : un candidat médiocre peut occuper longtemps une
place qui aurait pu accueillir un meilleur profil.

## 2 — Capacité de la Taverne

**Places = 3 + niveau de renommée de la compagnie** (Idan, 2026-11-04 ; niveau de 1 à 15 : 1 à 5 étoiles de bronze,
puis d'argent, puis d'or), soit **4 à 18 places**. Une compagnie neuve démarre le plus souvent au niveau 2 : 5 places
(sur 200 compagnies simulées : niveau 1 pour 15, 2 pour 185 ; renommée 345 à 490, médiane 415).

- Les places sont recalculées chaque matin, avant le remplissage : une place gagnée se remplit le lendemain matin.
- Si la renommée baisse, **personne n'est chassé** : aucun nouveau candidat tant que la Taverne est au-dessus de ses
  places.
- Écran « Recruter » : les candidats **défilent en carrousel** (flèches grisées au bout, molette ou doigt) ; si tout
  tient à l'écran, la rangée est centrée, sans flèches.

Ces places n'ont rien à voir avec le **Dortoir** (les membres de la compagnie) : un candidat n'y occupe aucune place.

- Dortoir initial : **25 places** (Idan, 2026-11-01) ; le capitaine n'en prend pas (l'intendant, le médecin et les
  maîtres, si : Idan, 2026-12-01).
- Un ogre prend deux places ; un halfling, un gnome ou un gobelin une demie ; tout autre mercenaire une ; le capitaine
  aucune (Idan, 2026-10-24 ; l'intendant en prend une depuis le 2026-12-01). Sans assez de places pour le candidat, la signature est impossible (« Il me faut
  deux lits, capitaine » pour un ogre).

## 3 — Boucle quotidienne

Chaque matin (horloge commune, §11) : chaque candidat fait son test **Engagé ailleurs** ; ceux recrutés par une autre
compagnie partent ; on génère exactement assez de nouveaux mercenaires pour remplir les places libres ; les autres
candidats restent sans changement. Pas de « N nouveaux par jour », donc : des places, remplies si besoin.

Une place se libère quand le joueur recrute le candidat ou qu'une autre compagnie le recrute au test du matin.
Expulsion, refus définitif ou retour d'un candidat : plus tard, si utile.

## 4 — Test quotidien « Engagé ailleurs »

Une forte Réputation personnelle attire les compagnies concurrentes ; un salaire demandé élevé les rebute ; même
« Marcel le Pignouf » doit finir par partir.

### Formule PLAYTEST V1

```
P_EngageAilleurs (%) =
Clamp(
  2
  + 0.10 × ReputationPerso
  - 0.10 × SalaireDemande,
  2,
  35
)
```

Un `D100` par candidat chaque matin : il part si `D100 <= P_EngageAilleurs`. Plancher **2 % par jour**, plafond **35 %**.

| Réputation | Salaire demandé | P/jour | Médiane de présence approximative |
|---:|---:|---:|---:|
| 40 | 20 PO | 4 % | 17 jours |
| 150 | 50 PO | 12 % | 5,4 jours |
| 300 | 100 PO | 22 % | 2,8 jours |
| cas au plancher | — | 2 % | 34 jours |

Le plancher garantit qu'un candidat peu séduisant finit par partir au bout de quelques semaines. Le principe (Réputation
en plus, salaire en moins) est validé ; les coefficients sont à playtester.

## 5 — Qualité des nouveaux candidats

**Le tavernier présente le meilleur de N prétendants** (Idan, 2026-10-20) : pour chaque place libre, le jeu génère N
mercenaires et garde celui qui a la meilleure réputation personnelle. Les formules de génération ne changent pas : la
réputation résume déjà caractéristiques et compétences.

```
N = Clamp(1 + ⌊(RenommeeCompagnie − 500) / 250⌋, 1, 5)
```

| Renommée | Prétendants |
|---|---|
| moins de 750 | 1 |
| 750 à 999 | 2 |
| 1000 à 1249 | 3 |
| 1250 à 1499 | 4 |
| 1500 et plus | 5 |

Pour une compagnie neuve (§2), rien ne change au début. Sur 600 candidats :
réputation médiane 140 avec 1 prétendant, 156 avec 3, 165 avec 5 ; les profils exceptionnels deviennent plus fréquents,
et de meilleures recrues demandent un meilleur salaire. L'écran Taverne affiche le nombre de prétendants.

## 6 — Informations visibles avant entretien

L'écran Recruter montre seulement le **portrait en pied**, le **nom**, le **peuple**, la **culture**, l'**ascendance**
s'il en a une (ajoutée par Idan le 2026-11-19), la **réputation** et le **nombre de jours** à l'auberge (Idan, 2026-10-21).
Le reste se découvre dans le dialogue (§6 bis) : la fiche du candidat se remplit avec les réponses du candidat et de
l'aubergiste.

- L'alignement du candidat reste caché ; le détail peuple / culture / alignement de l'affinité (doc 02, de −100 à +100)
  ne s'affiche que sur la fiche, après l'embauche.
- Les autres caractéristiques et compétences ne sont pas montrées.

## 6 bis — Dialogue de recrutement : la fiche et la discussion (conception, Idan, 2026-11-19 ; codé le 2026-11-22)

« Lui parler » (Idan, 2026-12-28 : le bouton rouge commun, aux proportions de son image ; avant « Aller lui parler »)
ouvre le dialogue : la **fiche du candidat**, sur le modèle de la fiche au survol, à côté d'une
**discussion** (un chat, qui remplace la fenêtre actuelle). On peut partir à tout moment.

- **La salutation** reste : 20 phrases selon l'affinité avec le capitaine, de franchement hostile (−100) à admirative
  (+100), une par tranche de 10 points. Ce n'est qu'un indice.
- **On ne pose que des questions dont la réponse remplit une case de la fiche.** La fiche garde ce qu'on a appris.
- **Deux sources** : le **candidat** et l'**aubergiste**. L'Intendant est laissé de côté (§7), sauf pour les tags
  (Idan, 2026-11-24 : une option du dialogue, ci-dessous).
- Le candidat répond à toutes les questions, sans limite ; une question posée disparaît. L'aubergiste : **1 PO** la
  question (rien n'est gratuit dans ce bas monde), sans limite.
- Une réponse reste figée : reposer la question redonne la même réponse (chez l'aubergiste, elle se paie encore).

| Case de la fiche | Au départ | Question | Source | Réponse | Biais (§7) |
|---|---|---|---|---|---|
| Titre | ligne vide | « Et dans le métier, on vous appelle comment ? » | Candidat | son titre | vantardise : le titre recalculé sur ses valeurs telles qu'il les annonce |
| Titre | ligne vide | « Qu'est-ce qu'on dit de lui ? » | Aubergiste | son titre | précision de l'aubergiste : le titre recalculé sur ses estimations |
| Titre | ligne vide | « Demander l'avis de l'intendant » | Intendant | le titre de ses tags tels qu'il les voit (Idan, 2026-11-28) | biais de l'intendant, comme pour ses tags |
| Origines | visibles | — | — | — | — |
| Réputation | visible | — | — | — | — |
| Affinité | vide | « Il m'apprécierait, à ton avis ? » | Aubergiste seul | un mot à la place des cœurs : Hostile, Neutre ou Amical | précision de l'aubergiste, comme pour le titre |
| Salaire et part du butin | vides | « Quelles sont vos prétentions salariales ? » | Candidat | sa demande, puis ses contre-propositions | aucun |
| Set 1, set 2 | vides | « Quelle arme de corps à corps maniez-vous ? » | Candidat | ses armes de corps à corps portées (pas sa meilleure), dans le set où elles sont | aucun |
| Set 1, set 2 | vides | « Quelle arme de tir avez-vous ? » | Candidat | ses armes de tir portées, dans le set où elles sont | aucun |
| Armure | vide | « Quelle armure portez-vous ? » | Candidat | son armure | aucun |
| Magie | vide | « Connaissez-vous des sorts ? » | Candidat | il liste ses écoles : leurs pictos s'affichent | aucun : réponse exacte |
| Tags | « ? » | « Quels sont vos points forts ? » | Candidat | les tags qu'il annonce | vantardise (doc 20 §12) |
| Tags | « ? » | « Il est doué pour quoi ? » | Aubergiste | ses tags | précision de l'aubergiste, comme pour le titre |
| Tags | « ? » | « Demander l'avis de l'intendant » | Intendant | ses tags | biais de l'intendant (doc 20 §12) |

Le capitaine **vouvoie** les candidats (Idan, 2026-11-22 : « on a un langage décalé presque corporate ») ; le tavernier
et lui se tutoient. **Le ton** (Idan, 2026-11-22) : « le capitaine est corporate... les mercenaires pas trop ! » ; les
textes sont un détail pour la v2. La question du salaire reste « Quelles sont vos prétentions salariales ? » (Idan, 2026-11-22 : « Tu
repasses à la bonne version »). La magie : une seule question, il répond en listant ses écoles (Idan, 2026-11-22 : « on
lui demande s'il connait des sorts, il répond en listant les écoles »). **Le titre sur la fiche : priorité au
tavernier** (Idan, 2026-11-22) ; sinon celui que le candidat se donne. Depuis que l'intendant donne aussi le titre
(Idan, 2026-11-28), l'ordre est celui des tags : l'intendant, puis le tavernier, puis le candidat (Idan,
2026-11-28 : « Oui pour l'ordre »).

**Les armes (Idan, 2026-11-28 : « Arme de tir → Aucune. Arme de CAC → Arc »)** : le set 1 porte l'arme principale, de
corps à corps ou de tir, le set 2 l'autre sorte (doc 05, arme secondaire). Les deux questions répondent donc sur la sorte
d'arme demandée, où qu'elle soit rangée : une archère répond « l'arc » à la question du tir. La case du set qui porte
cette arme se dévoile ; un set vide, quand il répond n'avoir rien de l'une des deux sortes.

**La fiche du candidat** (Idan, 2026-11-22) : « C'est normalement la fiche au survol avec des ? quand on ne connait pas
les infos. En lui parlant, en parlant à l'aubergiste ou à l'intendant, on doit remplir les cases... » Ses tags, tels qu'il
se décrit, sont calculés par le jeu (doc 20 §12, `candidateTags`) ; ce que chaque source remplit : ci-dessous
(Idan, 2026-11-24).

**Fait (2026-11-22, pas encore en ligne)** : « Aller lui parler » ouvre sa fiche (la fiche au survol, son portrait en pied
compris) à côté de la discussion, sur un fond noir flou (Idan : « reprendre le contenu de la fiche au survol, d'ajouter son
portrait, une boite de dialogue et de mettre un fond noir et flou pour cacher le reste »). Visibles : ses origines et sa
réputation ; sa part du butin une fois ses prétentions dites (la dernière demande). Le reste est un « ? » (titre,
affinité, tags, armes et armure, magie ; la monture n'est pas montrée). Les questions du tableau ci-dessus remplissent
les cases (fait le même jour, ci-dessous). La mise en page de la boîte de dialogue viendra ensuite (Idan : « On fait
simple »).

**La boîte de dialogue, première mise en page (Idan, 2026-11-24, d'après une maquette de Chatty : « Commence une vraie
mise en page », avec les éléments existants ; pas encore en ligne)** : la discussion à côté de la fiche, à la même hauteur,
dans un cadre sombre aux coins du menu, une croix pour fermer. En haut, la conversation sur le parchemin d'Idan, et elle
seule défile : devant chaque réplique, la vignette et le nom de qui parle (le candidat, l'intendant ; à droite, le
capitaine, « Vous », avec son portrait), la réplique dans une bulle ; le récit, centré, sans bulle. En bas, les réponses,
sans barre de défilement : quand il y en a trop, un tiroir, comme « Puis-je en savoir plus sur vous ? » (Idan : « on peut
faire du tiroir comme on fait maintenant ») ; la réponse survolée prend le bouton d'Idan. Les éléments graphiques propres
à la boîte (cadre, bulle, cartouche du nom, bouton de réponse, croix) pourront venir d'Idan ensuite.

**Fait (2026-11-22, pas encore en ligne) : les questions du tableau.** Idan : « fais les questions du tableau et il faut
ajouter absolument le salaire dans cette fiche. On va regrouper toutes les questions pour mieux le comprendre comme Puis-je
en savoir plus sur vous ? (on aura donc 3 choix en menu 1) ».

- **Le menu** : « Puis-je en savoir plus sur vous ? », « Quelles sont vos prétentions salariales ? » (puis Négocier et
  Signer), Partir.
- **« Puis-je en savoir plus sur vous ? »** ouvre ses questions sur lui : son titre, son set 1, son set 2, son armure, ses
  sorts (il liste ses écoles), et Retour. Quand il n'y a plus rien à demander, on revient au menu et le choix disparaît.
  Deux armes identiques (Idan, 2026-11-24 : « On met les deux, ça rend les dialogues plus vivants ! ») : « deux
  nunchakus » ou « un nunchaku dans chaque main », une chance sur deux, toujours la même pour un candidat
  (`tavern-dialogue.json`, weapons : deux, chaque_main) ; sur la fiche au survol, « Nunchaku × 2 ».
- **Sa fiche** : la ligne **Salaire** à côté de la part du butin (sur la fiche du candidat seulement) ; chaque case de
  l'équipement se remplit à part ; les pictos de ses écoles une fois qu'il les a dites.
- **Son titre** : recalculé sur ses capacités vantées, avec le même tirage que ses tags (×1,10 à ×3,00, une fois par
  candidat, doc 20 §12) ; s'il n'annonce qu'un tag, ce tag est son titre (Idan, 2026-11-24 ; doc 20 §11).
- **Le tavernier** : « Demander des conseils », puis qui ?, puis ses deux questions (« Qu'est-ce qu'on dit de lui ? »,
  « Il m'apprécierait, à ton avis ? »), 1 PO chacune, réponse figée. Le titre : recalculé sur ses capacités estimées une à
  une à ±10 %. L'affinité : estimée à ±10 %, puis le mot. Ses réponses vont sur la fiche du candidat ; son titre passe
  devant celui du candidat.
- **Ses tags** (Idan, 2026-11-24 : « tes suggestions sont parfaites. Pour l'intendant, branche le comme une option de
  dialogue pour l'instant, mais je pense que j'ai une idée avec l'intendant pour après ») : trois sources.
  - **Le candidat** : « Quels sont vos points forts ? » (dans « Puis-je en savoir plus sur vous ? ») ; il liste les tags
    qu'il annonce en se vantant (`candidateTags`).
  - **Le tavernier** : « Il est doué pour quoi ? » (1 PO, réponse figée) ; ses tags sur ses capacités estimées une à une à
    ±10 % (`describedTags`), comme son titre.
  - **L'intendant** : « Demander l'avis de l'intendant » au menu du candidat, une fois ; il répond dans la discussion
    (« Cruxor, qu'en pensez-vous ? ») avec son biais, comme pour nos mercenaires (`stewardCandidateTags`). Sans intendant,
    pas d'option. Il donne aussi le titre de ces tags (Idan, 2026-11-28 : « il devrait donner aussi le titre avec sa
    marge d'erreur ») : un seul tag devient le titre, plusieurs font le titre composé ; son biais passe ainsi dans le
    titre. Il ne le dit à voix haute que s'il diffère de son seul tag (`tavern-dialogue.json`, steward.answers_title).
  - **Sur la fiche**, les tags de la source la plus fiable : l'intendant, puis le tavernier, puis le candidat (même une
    liste vide : sa consolation, doc 20 §11). La source s'affiche au survol des plaques (« D'après le tavernier ») ; une
    mention visible attend le choix d'Idan.
- **Ce qu'on a appris reste sur le candidat** tant qu'il est à la taverne : on peut fermer la fenêtre et revenir.
- Les anciennes questions et les conseils du tavernier sur les caractéristiques sont retirés du jeu. Les groupes de
  caractéristiques restent pour l'Intendant (laissé de côté, §7).
- Les textes des réponses sont des propositions de JC (`data/reference/tavern-dialogue.json`), à retoucher librement.
- Constantes : `tavern.keeper.precision_min` / `precision_max` (0,90 / 1,10), `tavern.affinity_word.threshold` (33,3).

Le titre (doc 19) se calcule sur les notes de ses rôles : avec un biais, on recalcule ces notes sur les valeurs annoncées
ou estimées, d'où des titres justes et des titres faux (« Mage Légendaire Omnipotent »). La fiche montre le **salaire**
à côté de la part du butin.

**Le salaire et la part du butin** : « Pour devenir votre combattant, je demande X PO par jour et Y du butin. » Ensuite
seulement apparaissent **Négocier** et **Signer** ; les cases suivent la dernière contre-proposition.

- **Négocier** : le joueur saisit un salaire et une part (au 0,1 % près) ; les règles du §9 s'appliquent, la réponse
  est dialoguée : contre-proposition (« Disons X et Y, non ? »), refus d'une offre plus basse qu'une offre déjà
  refusée, ou départ (il renverse la table, la fenêtre se ferme).
- **Signer** accepte les conditions sur la table (demande initiale ou dernière contre-proposition) : acceptation
  garantie (§9), il rejoint la compagnie (« Parfait. Ravi de faire partie de la compagnie… »). Dortoir plein : il
  accepte, mais la signature attend une place (§10).

Retirées (Idan, 2026-11-19 : « y'en a beaucoup trop ») : arme de prédilection, style de combat préféré, arme de tir de
prédilection, magie de prédilection, métier avant d'être mercenaire, et les conseils du tavernier sur les
caractéristiques (physique, mental, résistances, magie). Textes : `data/reference/tavern-dialogue.json`.

**La fiche du tavernier, un faux easter egg** (Idan, 2026-11-26 : « une fiche au survol du tavernier quand on va lui
parler. Par défaut, elle est repliée » ; « C'est un faux easter egg… »). Sa boîte de dialogue a la fiche repliée des
candidats. Dépliée, elle montre une situation tirée au hasard à chaque conversation : à la place de l'avatar, une des 20
images d'Idan (le tavernier en homard, en banane, dans son bain…) ; à la place du nom, un titre de la photo ; à la place
du titre, un sous-titre de l'histoire ; à la place du contenu, 3 ou 4 paragraphes, esprit Monty Python, qui essaient de
justifier le sérieux d'une image que le joueur n'aurait jamais dû voir. Aucun effet en jeu. Les 20 sont écrites (Idan :
« écris les 20 ! »). Un cadre fixe, sans culture (Idan : « juste une baguette du bouton capitaine pour que ça soit
propre ») : la baguette dorée du kit, le cartouche au velours brun des boutons. Textes et images :
`data/reference/tavern-keeper-scenes.json`. Dans sa boîte, une réponse longue (la demande à l'usurier) prend deux
colonnes (Idan : « Bouton sur 2 colonnes »).

**La passe de design de Chatty (PR 982, 2026-12-22)** sur la fiche au survol, la fiche du candidat et les deux pop-ups.
Les origines (pictos, peuple et culture, l'ascendance en italique dessous) passent au bas du portrait, en ivoire sur un
dégradé sombre. La page porte des intertitres : Points forts, Magie, Monture. Les armes et l'armure gardent leur nom et
prennent leur illustration, dans le même cadre de tier que l'onglet Équipement, sur le cuir de la culture. Une case
encore inconnue reste un « ? » sans image. La monture montre son portrait dans un médaillon, ou son espèce s'il n'en a
pas ; le survol ne tire jamais d'avatar. Sur les pop-ups, le portrait porte « Nouvelle recrue » ou « Départ », et le
salaire quotidien et la part du butin sont sur le même cuir.

## 7 — La précision des réponses (Idan, 2026-11-19)

Le « facteur de précision » : le candidat se vante, l'aubergiste estime.

**Vantardise du candidat** (PLAYTEST), volontairement peu fiable :

```
EstimationCandidate =
Arrondi(
  ValeurReelle × Rand(1.10 ; 3.00)
)
```

Il se survend toujours ; ce mensonge reste simple : Charisme, Intelligence ou autre n'affinent pas encore
l'auto-évaluation.

**Précision de l'aubergiste** : l'échelle de l'Intendant ci-dessous, figée à **50 d'Intendance**, soit **±10 %** :

```
EstimationAubergiste =
Arrondi(
  ValeurReelle × Rand(0.90 ; 1.10)
)
```

**L'affinité** (Idan, 2026-11-19) : l'aubergiste la calcule comme le jeu (doc 02 : de −100 à +100, que la fiche au survol
montre en 0 à 10 cœurs), puis y ajoute son biais, comme pour le titre. Sur la fiche du candidat, les cœurs deviennent un
mot, chacun pour un tiers de l'échelle : **Hostile** (le premier tiers, sous −33,3), **Neutre** (le tiers du milieu),
**Amical** (le dernier tiers, au-dessus de +33,3).

### Retiré : 3 questions au candidat

Les « 3 questions » par candidat (et leur estimation par l'Intendant) sont retirées (Idan, 2026-12-01 : « On retire tout
ça, c'est vieux »). L'intendant chiffre encore un candidat quand on lui parle à l'Intendance (doc 11 §16, « Évaluer les
candidats de la Taverne »).

## 8 — Salaire quotidien et part du butin

Le recrutement négocie **deux montants à la fois** : le salaire quotidien (formule du doc 09) et la **part du butin**,
qui remplace la prime de mission (Idan, 2027-01-01 ; doc 09 §6).

### Part du butin demandée — PLAYTEST V1

```
FacteurCourage =
Clamp(1.5 - Courage / 100, 0.5, 1.5)

FacteurPretentions =
1 + (PretentionsSalariales - 35) / 200

PartDemandee (%) =
Max(0.1, Arrondi au 0.1 près(
  Etoiles / 3
  × FacteurCourage
  × FacteurPretentions
))
```

Idan : « formule variable mais qui tourne autour de nombre d'étoiles /3 % . Mais ça peut etre plus ou moins en fonction
de nos criteres habituels » ; « Il n'y a pas de limite fixe à 5%. Ca peut etre plus... ». Un mercenaire courageux exige
moins (les facteurs de l'ancienne prime). Le diviseur : `tavern.mission_share.stars_divisor`.

Exemple, prétentions 35 : 3 étoiles, Courage 20 → **1,3 %** ; 50 → **1 %** ; 100 → **0,5 %** ; 6 étoiles, Courage 50 →
**2 %**.

- La part est payée seulement si le mercenaire **revient** de mission, sur la récompense, l'or du coffre et la valeur
  du butin (doc 09 §6 ; règles de fin de mission). Pas de part sur une garde du corps ni sur une chasse.
- Elle se négocie **au 0,1 % près, à partir de 0,1 %** (Idan : « Elles se négocient au 0.1% prêt à partir de 0.1 ») ;
  sur la fiche et dans les dialogues : « 1,5 % » (`recruit-dialogue.js`, `shareText`).

## 9 — Négociation du contrat

Le candidat part de sa demande : `SalaireCourant = SalaireDemande`, `PartCourante = PartDemandee`. Le joueur accepte ce
package ou propose un autre salaire et une autre part. Une négociation interrompue reprend au package courant.
La même offre, et le même écran, servent aux renégociations : une augmentation (doc 09 §6) et une nomination d'officier
(doc 11 §4), au plancher du contrat actuel (Idan, 2027-01-02 : « on garde ce qu'on a réussi à négocier avant »).

### Valeur de l'offre

Une part plus grosse fait baisser le salaire, et réciproquement (Idan, 2027-01-01 : « Augmenter le montant de la
prime permet de faire baisser le salaire quotidien dans la nego et reciproquement (un joueur intelligent pourrait
promettre des grosses prime à quelqu'un qu'il voit cantonner à la forge... ou l'inverse...A lui de bien négocier !) ») :

```
RatioSalaire =
si SalaireCourant <= 0 : 1
sinon Min(SalairePropose / SalaireCourant, 2)

RatioPart =
si PartCourante <= 0 : 1
sinon Min(PartProposee / PartCourante, 2)

RatioPackage =
0.65 × RatioSalaire
+ 0.35 × RatioPart

ConcessionDemandee =
100 × (1 - RatioPackage)
```

Le salaire pèse plus, car il se paie chaque jour. Chaque montant compte au plus **double** de ce qu'il demande
(`tavern.negotiation.component_ratio_max`, choix de JC) : doubler sa part vaut au plus 35 % de plus.

### Acceptation garantie

`RatioPackage >= 1` : il accepte. Exemple, demande 50 PO et 1 % : 50 PO et 1 %, 25 PO et 2 %, 80 PO et 0,5 % passent ;
20 PO et 5 % non (la part compte au plus double). Le package demandé reste donc toujours recrutable si le joueur peut le
payer et a une place au Dortoir.

### Résistance à la négociation

Formule PLAYTEST :

```
ResistanceNegociation =
Clamp(
  0.50 × PretentionsSalariales
  + 0.25 × Intelligence
  + 0.25 × Volonte
  - 0.25 × Affinite,
  0,
  100
)
```

`Affinite` : celle du candidat avec le capitaine qui négocie (doc 02, de −100 à +100 ; Idan, 2026-10-20). Une bonne
affinité le rend plus facile à convaincre et ses contre-offres plus souples : une offre 10 % sous la demande, acceptée à
75 % avec une affinité nulle, passe à environ 81 % avec +56 et 68 % avec −71. La chance de partir après un refus n'en
dépend pas.

### Probabilité d'accepter une offre basse

Si `RatioPackage < 1` :

```
P_Accepter (%) =
Clamp(
  95
  - 2.0 × ConcessionDemandee
  - 0.4 × (ResistanceNegociation - 50),
  5,
  95
)
```

Avec une résistance de 50 : package à 90 % → 75 % d'acceptation ; 80 % → 55 % ; 70 % → 35 % ; 60 % → 15 %.

### Après un refus : départ ou contre-proposition

```
P_QuitterNegociation (%) =
Clamp(
  5
  + 1.5 × ConcessionDemandee
  + 0.10 × PretentionsSalariales
  + 0.10 × Volonte,
  5,
  95
)
```

Réussite : il quitte aussitôt la Taverne ; échec : il fait une contre-proposition. Coefficient 1,5 et plafond 95 % (Idan,
2026-10-03) : les offres très basses ne doivent pas devenir une loterie. Mesure sur 3 000 mercenaires (première offre à
une fraction de la demande, puis contre-proposition acceptée) :

| Première offre | Résultat |
|---:|---|
| 90 % | 93 % signés, à 91 % du salaire demandé |
| 80 % | 82 % signés, à 84 % |
| 50 % | 17 % signés, à 71 % |
| 2 % | 10 % signés, à 25 % |

Les 10 % des offres extrêmes viennent du plancher de 5 % de `P_Accepter` et de la contre-proposition, qui part de l'offre
du joueur.

### Contre-proposition

```
Tenacite = Clamp(ResistanceNegociation / 100, 0, 1)

FacteurContre =
Clamp(
  0.35
  + 0.45 × Tenacite
  + Rand(-0.10 ; +0.10),
  0.25,
  0.90
)

ValeurVisee =
RatioPackage + FacteurContre × (1 - RatioPackage)
```

- Les deux montants sous sa demande : chacun remonte de `FacteurContre` de l'écart,
  `Max(Propose, ArrondiSup(Propose + FacteurContre × (Courant - Propose)))` (la part au 0,1 % supérieur).
- Un montant offert au-dessus de sa demande (« et reciproquement ») : il le **garde tel quel** et remonte l'autre juste
  assez pour que l'offre vaille `ValeurVisee` ; ce montant reste sous sa demande.

Un personnage difficile reste plus près de ses exigences. **Règle absolue : une contre-proposition n'est jamais
inférieure à l'offre que le joueur vient de faire, sur aucun montant.** On recommence jusqu'à l'acceptation,
l'acceptation d'une contre-proposition par le joueur, ou le départ du candidat.

### Règle anti-spam

Après un refus, la nouvelle offre ne peut pas être inférieure à l'offre refusée, **montant par montant** :

```
SalaireNouveau >= SalaireRefuse
PartNouvelle >= PartRefusee
```

On ne martèle pas des offres de plus en plus insultantes en espérant un bon jet ; la compensation entre salaire et part
se fait dans la valeur de l'offre (ci-dessus), pas en redescendant sur un montant déjà refusé.

## 10 — Dortoir plein

Le joueur peut consulter le candidat, lui parler et négocier, mais pas finaliser le recrutement si le Dortoir est plein.
Licenciement, indemnités et moyens plus… créatifs de libérer une place : hors V1.

## 10 bis — Arrivée le lendemain matin (Idan, 2026-11-02)

« On recrute immédiatement, mais on paye le salaire à j+1 […]. Seul l'équipement est immédiat. »

- Signée au jour J, la recrue est **dans la compagnie** (et au Dortoir) tout de suite ; son contrat court à partir de
  J + 1.
- On peut l'**équiper** et l'inscrire pour une **mission qui part le lendemain matin**.
- Son **premier salaire** est payé le lendemain matin, avec les autres.
- **Aucun poste avant le lendemain matin** : intendant, médecin, directeur de l'École, maître (Doctore, Vétéran, Maître
  des lames), lieutenant (« Il rejoint la compagnie demain matin. ») ; grisée dans les listes de nomination ; effectif :
  « Disponible demain ».
- Règle générale : doc 16, « Au jour J, on organise J+1 ».

## 11 — Temps stratégique commun

Une seule horloge stratégique, en jours. Les jours se résolvent **l'un après l'autre**, dans un ordre déterministe :
avancer de 5 jours, c'est résoudre 5 fois un jour, jamais un saut opaque.

Elle cadence notamment : Taverne, salaires, départs / loyauté, missions et délais avant départ, trajets et retours,
soins, fatigue, constructions, entraînements, renouvellement des missions. Pour la Taverne : **départs du matin, puis
remplissage des places libres**.

## 12 — Dépendances techniques

La Taverne s'appuie sur la génération des mercenaires, l'horloge commune (§11), un état de partie persistant (sans lui,
les candidats ne restent pas plusieurs jours), la renommée, la capacité du Dortoir et les contrats.

## 13 — Points à arbitrer / playtester

1. constantes du test « Engagé ailleurs » ;
2. coefficients de la part du butin ;
3. coefficients de négociation ;
4. qualité du mensonge du candidat (`Rand 1.10–3.00`) ;
5. les questions sur les tags, avec leurs biais de niveau et de précision (§6 bis, refonte des tags du doc 20) ;
6. licenciement / indemnités ;
7. **prime de risque** éventuelle, séparée de la part du butin.

Ces points s'équilibrent sans remettre en cause la boucle.
