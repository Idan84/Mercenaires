# Dégâts et résistances V2

Code: combat.damage.type_resistance
Domaine: Combat
Expression: r = body[type] + floor(endurance / 10) (types physiques) ou floor(endurance / 20) (feu, froid, foudre)
+ armor[type] × armor_factor (malus en entier) + bonus;
applied = max(r, -50); if applied >= 100: 0; fixed = applied > 0 ? 0.5 × applied : 0;
hp_loss = ceil(max(0, blow - fixed) × (1 - applied / 100))
Statut: Validée
Type attaque: CAC, distance, sorts
Version: V2
Étape: Dégâts

## Décision

Idan, 2026-12-24 : « On touche, puis on blesse, puis on fait des dégâts » ; l'étape Blesser disparaît : « On peut
peut-être sauter cette étape. Soit on touche là où il n'y a pas d'armures, soit on frappe dans l'armure qui amortit avec
ses résistances ». La pénétration d'armure disparaît aussi : « La PA d'une arme... bah, ça devrait pas exister ? Elle a
un type de dégât, ça oui ». Les chiffres sont un point de départ : « je fais toujours primer la logique avant
l'équilibrage des valeurs ».

Elle remplace [Blesser CAC V1](/design/#doc=formulas/blesser-cac-v1.md),
[Blesser distance V1](/design/#doc=formulas/blesser-distance-v1.md) et la réduction par la Résistance physique de
[Dégâts PV physiques V1](/design/#doc=formulas/degats-pv-physiques-v1.md).

## Déroulé d'une attaque

1. **Toucher** : [Toucher CAC V1](/design/#doc=formulas/toucher-cac-v1.md) ou
   [Toucher distance V1](/design/#doc=formulas/toucher-distance-v1.md), puis le blocage du bouclier et la parade du saï,
   sans changement.
2. **Choix du type** par l'Intelligence :
   [Sélection du type de dégâts](/design/#doc=formulas/selection-du-type-de-degats-par-intelligence.md), sur les dégâts
   qui passent vraiment la résistance de la cible.
3. **Critique au Toucher** : le coup trouve le défaut de l'armure, qui ne compte pas (ses malus comptent toujours).
4. **Jet du coup** : un D100 ; sous la chance de critique, les dégâts de l'arme sont au maximum ; un naturel 96 à 100
   puis un test de Chance raté, c'est l'échec critique : l'attaquant encaisse le minimum de son propre coup, la cible
   rien.
5. **Dégâts** : la force du coup (dés × multiplicateur du tier × prise × élan × Force, inchangée), puis la résistance de
   la cible au type.

## La résistance à un type de dégâts

Les types de dégâts (Idan, 2026-12-28 : « On refait les types de dégats et les résistances » ; « On vire les dégats
corrosifs ») :

- **Contondant, tranchant, perforant, feu, foudre, froid, poison** : chacun sa résistance, une seule valeur par type.
- **Psychique** : « la résistance, c'est la volonté » (la Volonté de l'attaquant contre celle de la cible).
- **Nécrotique** : pas de résistance.
- **Lumière** : « Uniquement aux Morts-Vivants » (Restitution, Lumière sacrée).

Plus d'acide : ni dégâts corrosifs, ni valeur corrosive sur les armures (« On retire sur les armures les protection
corrosive de partout... Ca fera de la place ! »).

$$
R = Corps_{type} + Endurance/n + Armure_{type} \times part + Bonus
$$

- **Corps** : les trois résistances physiques du personnage (Résistance au tranchant, au perforant, au contondant), qui
  remplacent la Résistance physique, ou ses résistances élémentaires. « Résistance physique » reste le nom du groupe :
  ce qui la donne (la cape, Peau de pierre, la salle d'entraînement) monte les trois, et c'est la valeur des trois pour
  une créature qui n'en précise pas une seule.
- **Endurance** : + Endurance / 10 (arrondi en dessous) aux trois résistances physiques (« L'endurance ajoute aux
  trois ») ; + Endurance / 20 au feu, au froid et à la foudre (« On peut ajouter également Endurance / 20 aux
  résistances magiques. On est endurant, on résiste aux petits coups de froid, ou à un coup de jus ! ») ; rien au
  poison.
- **Armure** : sa valeur pour le type, tier compris (T1 × 0,8 si positive, ÷ 0,8 si négative). Les valeurs
  physiques des armures sont 40 % des anciennes (plates : 36 tranchant, 28 perforant, 15 contondant).
- **Part de l'armure** : 1 ; 0 après un critique au Toucher ; 0,5 dans le dos (« On peut laisser 50 % des valeurs de
  l'armure au jet de dégâts ? »). Un malus d'armure (les plates en foudre) compte toujours en entier.
- **Bonus** : les sorts en cours (Armure de feu, Armure de froid).
- **Plancher d'une potion** (Idan, 2027-01-01 : « Ça monte jusqu'à 25 / 50 / 75 / 100. C'est à dire, peu importe
  l'armure qu'il a déjà de base ») : une potion de résistance ou de Peau de pierre (doc 05) fait monter R **au moins** à
  sa valeur, sans s'y ajouter : R = max(R, plancher). 100 : immunité. Une résistance déjà plus haute ne change pas.

## Les dégâts qui passent

$$
PV = \lceil \max(0, Coup - R/2) \times (1 - R/100) \rceil
$$

- Une résistance positive retire d'abord la moitié de sa valeur en PV (« Les valeurs des résistances peuvent donner une
  formule Fixe + % ? »), puis son % du reste : un coup faible contre une armure lourde peut faire 0.
- À 100 % ou plus, immunisé à ce type (« Un mec qui a 100%, il est immunisé à ce type de dégâts ») ; l'absorption, qui
  soignait au-delà de 100 %, reviendra par une compétence.
- Négative : pas de part fixe, les dégâts augmentent du %, jamais sous −50.
- La magie suit la même règle (« On traite la magie comme les 3 dégâts physiques ») : sorts physiques (Télékinésie),
  sorts élémentaires, coups d'arme élémentaires (gemmes), poison par tour. Le malus de caractéristiques du Gel, qui
  n'est pas un dégât, baisse du % seulement.

## Critiques

- Chance de critique : Chance / 10, au moins 1 %, sans plafond (« Ça me va très bien qu'un mec chanceux et bien équipé
  fasse plein de critiques »).
- Pour un coup perforant au corps à corps, la Dextérité s'ajoute à la Chance pour le critique au Toucher (le défaut de
  l'armure) : (Chance + Dextérité) / 10.

## Malus de Dextérité des armures

Le malus d'Esquive de chaque armure, repris en malus de Dextérité (base-armors.json, malus_dexterite_base), suivant le
tier comme l'Esquive : partout où la Dextérité compte au combat (Toucher, enchaînements, critiques, blocage du
bouclier ; « on met le malus de dextérité partout »).

## Créatures

- Squelettes : Résistance au tranchant = Résistance physique + 50, Résistance au contondant = Résistance physique − 50
  (au lieu des dégâts subis × 0,5 et × 1,5).
- Spectre : 100 dans les trois résistances physiques (au lieu de l'immunité physique) ; le Toucher spectral, psychique,
  n'a ni armure ni résistance.

## Constantes

- `combat.resistance.fixed_share` : 0,5 ; `combat.resistance.endurance_divisor` : 10 ;
  `combat.resistance.immunity` : 100 ; `combat.elemental.protection_min` : −50 ;
  `combat.backstab.damage_type_resistance_multiplier` : 0,5 (data/reference/formula-constants.json).
