# Biographies de mercenaires — banque taguée V0

Chaque mercenaire doit sembler avoir vécu avant d'arriver, sans génération IA en direct. Comme pour les avatars : une
**grande banque de biographies** écrites à l'avance, chacune avec des **tags** ; le jeu choisit le texte le plus
compatible et le fige sur le mercenaire. Ton contrôlé, aucun coût IA ni réseau, textes relisibles et traduisibles.

## Décisions d'Idan (2026-10-04)

- **Principe validé** : banque de packs tagués, choisis selon le profil, **jamais réutilisés dans une partie**, même
  après la mort du mercenaire (le Mémorial garde sa bio sans la voir réapparaître ailleurs).
- **La bio se découvre au recrutement**, pas à la Taverne : seuls les membres de la compagnie en ont une (capitaine et
  escouade initiale à la création de la partie, puis chaque recrue à la signature).
- **Textes V0 acceptés tels quels pour l'instant** ; Idan relira le fond plus tard.
- Affichage : `short`, `rumor` et `motto` en tête de l'onglet Profil de la fiche.

## Un pack, pas une phrase Frankenstein

Un pack est **un petit ensemble cohérent**, pas assemblé mot par mot : `short` (le texte de la fiche), `rumor` (pour la
Taverne, une infobulle ou un événement), `motto` (cosmétique), ses tags, son genre (`any` le plus souvent) et un poids.
Ses textes sont des **modèles** (`{nom}`, `{Il|Elle}`), accordés à l'affichage. Une V2 pourra assembler des fragments.

Catalogue : `data/reference/biographies.json` (30 packs, `proposal-v0` : matériau de test et direction éditoriale).

## Tags

**Contraintes dures** (le pack est exclu si elles ne correspondent pas) : un ou plusieurs **peuples** ; un **genre** si
le texte est genré (le genre vient de l'avatar : la bio s'attribue **après l'avatar**) ; une **culture** si l'anecdote en
dépend vraiment. Sans contrainte, le pack est générique.

**Tags souples** (pour le score) : origine sociale, culture, profil `melee / ranged / magic`, les **deux**
caractéristiques les plus hautes et les deux plus basses, école magique dominante, arme ou famille, alignement,
réputation, courage, chance et prétentions faibles ou élevées. Trois tags utiles valent mieux que dix-sept inutiles.

## Choix du pack

1. retirer les packs incompatibles et ceux déjà utilisés dans la partie ;
2. calculer le score souple, plus un petit bruit aléatoire ;
3. le meilleur gagne (le poids est réservé à un futur tirage parmi les finalistes).

Poids de départ, à tester :

| Correspondance | Score |
|---|---:|
| Origine sociale | +15 |
| Culture | +12 |
| Profil combat | +10 |
| Caractéristique forte | +8 |
| Caractéristique faible | +8 |
| École magique | +8 |
| Famille d'arme | +6 |
| Alignement | +4 |
| Réputation / courage / chance / prétentions | +3 |
| Bruit aléatoire | 0 à +5 |

Un pack sans tag spécifique reste un excellent repli. Avec 500 à 1 000 packs, l'unicité ne coûte presque rien.

## Ton

**Dark fantasy adulte, sec, drôle, parfois triste ; jamais « lol random ».** Le jeu peut être absurde ; le narrateur
garde son sérieux.

- Bon : « A servi dans trois armées. Deux n'existent plus. Il refuse de préciser si c'est une coïncidence. »
- Moins bon : « MDR il adore les licornes et les patates explosives !!! »
- Autre exemple, hors banque (Nécromancie) : « Soutient que parler aux morts est une compétence sociale comme une autre.
  Les morts n'ont pas encore déposé de plainte. »

## L'onglet Bio de la fiche complète (Idan, 2026-12-05)

« Ça sera court et ça regroupe son passé avant la compagnie et pendant » ; « il faut hiérarchiser les infos. Savoir qu'il
a accepté une arme y'a 6 mois, c'est cool mais pas indispensable ». Trois niveaux ; l'onglet montre les deux premiers.

1. **L'essentiel, toujours visible.**
   - *Avant la compagnie* : sa **devise** (`motto`) en exergue ; sa **phrase d'origine** (peuple, culture, ascendance,
     origine sociale) ; sa **bio courte** (`short`) ; **ce qu'on dit de lui** (`rumor`) ; son **alignement** et son petit
     schéma (la roue des neuf alignements ; « À terme, je voudrais qu'il évolue », doc 93).
   - *Dans la compagnie* : quatre chiffres (jours dans la compagnie, missions, adversaires abattus, blessures) et **trois
     à cinq faits marquants**, datés.
2. **Les faits marquants**, choisis par le jeu (`game-core/history-highlights.js`) : chaque fait du journal a un poids de
   0 à 100 (`data/reference/history-highlights.json` ; « fais les poids, je te fais confiance ») ; les plus lourds
   d'abord, à égalité le plus récent ; au plus deux d'une même sorte (cinq chefs). En tête : la fin (mort, départ), **les
   chefs abattus** (« Les boss, c'est super important » : notés au combat, le chef du camp mis hors combat), la survie
   (« Survit à une attaque qui aurait tué n'importe qui » quand sa chance de mourir était d'au moins 50 %, « Survit à une
   grave blessure » sinon ; **on ne parle pas de jet de mort**), être fait lieutenant, un duel ou une mutinerie, un poste,
   une désertion ratée, le cachot, une grave blessure (30 jours de convalescence ou plus), sa mission la plus sanglante (3
   adversaires abattus ou plus : une seule), un sort appris, une monture apprivoisée, une augmentation.
3. **Le quotidien**, jamais affiché d'office (poids 0) : un échange d'objet, une mission ordinaire, un apprentissage
   commencé ou arrêté ; le **journal complet**, derrière un bouton, par pages.

**Les mémoires du mercenaire (Chatty, maquette validée par Idan le 2026-12-22)**, après le registre à double page du
2026-12-05. L'onglet Historique ouvre un livre illustré de 1 566 × 940 px sur la toile ; les deux blocs (`bio` et
`h-journal`) partagent la même image, le ruban à 678 px du bord gauche du livre. Titres en Cinzel (Idan, 2026-12-06 :
« Garde le cinzel »), récit en EB Garamond.

- **Avant la compagnie** : la gravure de son ancien métier (une par métier, dessinée par Idan :
  `media/pictos/origines/<métier>.png`, 450 × 300), le métier accordé (« Commerçante »), sa culture et son ascendance
  s'il en a une ; le récit en lettrine, la rumeur en italique, la devise en exergue ; l'alignement, son nom et la roue
  avec ses **quatre repères** (Bon, Mauvais, Chaotique, Loyal : « il faut impérativement »). Une page trop pleine efface
  d'abord la gravure, puis rapetisse le texte ; une gravure absente ne laisse pas de cadre vide.
- **États de service** : sur le cuir de sa culture, quatre chiffres (jours de service, missions, adversaires abattus,
  missions terminées blessé ou blessée) ; tant qu'il n'a fait aucune mission, sa date d'arrivée (« A rejoint la
  compagnie le 12 Soldehaut » ; le capitaine : « A pris la tête de la compagnie le … »).
- **Faits marquants** : par pages de cinq, les plus lourds d'abord, puis du plus récent au plus ancien sur la page ;
  deux faits du même jour partagent leur date ; un sceau sur le plus marquant de tous ; sans fait, une gravure de
  livre et « Rien à raconter pour l'instant. ». **Pas de barre de défilement** (Idan : « Ce que je veux pas, c'est une
  scroll bar mini et dur à utiliser ») : les flèches et « 1 / 2 », ou la molette.
- **Journal complet** : le bouton dit le nombre d'entrées (absent si le journal est vide) ; le journal s'ouvre dans le
  **volet de droite** (Idan, 2026-12-06 : « Je valide tout »), qui prend la place de l'avatar en pied et du bouton
  Discuter (« l'un ou l'autre ») : « Journal de Morga » (« Journal d'Aelindra »), le nombre d'entrées, dix par page, du
  plus récent au plus ancien ; flèches, « 1 / 2 » ou la molette ; ✕ ou Échap le ferment, la page des faits reste.
- **Discuter** (Idan, 2026-12-06) : « Quand on clique sur discuter, la bulle (la même que celle du recrutement) descend.
  La fiche complète se décale sur la gauche pour qu'on puisse voir la colonne du centre. Le menu discuter, c'est la partie
  basse de la bulle avec les questions. Cette bulle va tomber souvent : quand on donne une arme à un mercenaire qu'il ne
  veut pas par exemple. » La boîte de dialogue des candidats descend à sa place, à droite ; la fiche glisse de 414 px, la
  colonne du centre finissant sous la boîte. La languette du recrutement la déplie en grand (« Il manque la flèche pour
  déplier en grand la partie discussion ») : elle glisse par-dessus la fiche, qui dépasse ; un clic sur ce qui dépasse la
  replie. Échap, ✕, « Partir » ou un clic à côté la remontent ; le volet se ferme (l'un ou l'autre).
  - **Les questions** (« tout ! ») : « Les discussions qui l'attendent passent en premier et bloquent les autres
    conversations » : sa scène s'ouvre directement (« Si on doit donner une réponse sur une augmentation, seul le menu lié
    à l'augmentation apparaît ») ; « Sinon, toutes les actions », rangées en menus et sous-menus. « Pas de bouton grisé
    ici. Simplement les options » : ce qui n'est pas possible aujourd'hui n'apparaît pas. L'arbre (validé par Idan ;
    « Vas y tu peux tout faire ! ») :
    1. **Proposer un poste** : les postes libres qu'il peut prendre (Lieutenant, Intendant, Médecin, Directeur de l'École,
       Doctore, Vétéran, Maître des lames, Alchimiste, Maître des plaisirs, Dresseur) et **Professeur d'un sort** (un élève
       de l'École qui apprend un sort qu'il connaît), puis Retour ; le lieutenant renégocie son salaire dans la bulle.
    2. **{Le|La} renvoyer sur le terrain**, s'il tient un poste.
    3. **L'affecter à une salle** (Idan, 2026-12-30 : le conseil devient un ordre) : « L'en retirer » s'il en a une,
       puis par bâtiment, la salle où il reste une place (la règle : doc 11 §7).
    4. **À un lieutenant** : « Rends quelqu’un un peu plus courageux. » ou « … plus respectueux. », puis qui ; une
       demande par jour, sa réponse le lendemain matin (« en faire la cible d'un lieutenant » se demande au lieutenant).
    5. **Corvées** : bûcheronner, la mine, le Palais des plaisirs, ou l'en retirer.
    6. **Lui proposer un compagnon** : ceux de l'Intendance, avec sa chance de l'apprivoiser en un jour ; il accepte ou
       refuse dans la bulle, comme tout échange.
    7. **Apprendre** : un sort (un manuel de l'Intendance : l'apprendre ou le perfectionner), un port d'armure,
       l'empoisonnement, apprivoiser sa monture ; ou arrêter son apprentissage (la question dans la bulle).
    8. **Rembourser sa dette**. 9. **L'envoyer au cachot**, ou {le|la} libérer. 10. **Défier**. 11. Partir.
    Chaque entrée passe par l'action de l'écran du jeu (la même règle, les mêmes textes) ; ce qu'elle écrit au journal
    s'écrit aussi dans la bulle. Les objets restent dans l'onglet Équipement (« equipement uniquement ») ; la monture et
    la demande au lieutenant rejoignent le menu (Idan, 2026-12-20 : « Oui, ajoute les deux »).
  - **Les échanges dans la bulle** (« Cette bulle va tomber souvent : quand on donne une arme à un mercenaire qu'il ne veut
    pas par exemple ») : toute réponse d'un mercenaire (un objet donné, retiré ou troqué, un poste, un apprentissage, une
    corvée, le cachot, la relance : Intimider, Convaincre, Défier) tombe dans la bulle de sa fiche complète, d'où qu'on
    l'ait demandée (l'Intendance, Ma Compagnie, un bâtiment, la fiche) ; la fiche ouverte pour l'échange se referme avec
    lui. Pas de bouton grisé : ce qui n'est pas possible n'apparaît pas. Défier après un refus (Idan, 2026-12-06 :
    « Defier : dans la bulle ») : la question s'écrit dans la bulle, avec Défier et Retour (Retour remet les relances).
  - **Les scènes qui l'attendent** (l'augmentation, la désertion) se jouent dans la bulle, sur sa fiche complète, d'où
    qu'elles s'ouvrent (le matin, le picto Discussions, Discuter) : « C'est important que ça s'affiche avec la fiche
    complète, ça permet au joueur de voir qui est qui ». ✕, Échap ou un clic à côté la remettent à plus tard ; négocier
    son salaire : le champ au cadre doré entre les flèches, comme à la Taverne. Réglée, elle rejoint l'historique.
  - **Le capitaine** : pas de bouton Discuter sur sa fiche (« Le capitaine ne se parle pas à lui-même ») ; le bouton
    n'est grisé que si c'est impossible en ce moment (hors du camp).
  - **L'historique** : « l'onglet discuter doit garder l'historique des discussions » : la bulle garde ses répliques, un
    repère par jour. Il dit d'abord « Bonjour Capitaine, vous souhaitiez me parler ? », une fois par jour ; ses variantes
    (affinité, culture, façon de nommer le capitaine) : [doc 93](/design/#doc=93-pending-and-parked.md), optimisation V2.
- Le fait « grave blessure » tiré des retours de mission s'appelle « Longue convalescence : 34 jours. » (Idan) : il ne se
  confond plus avec « Survit à une grave blessure. »

## Encore ouvert

- Des biographies évolutives : une ligne ajoutée après un exploit, une blessure, une trahison ?
