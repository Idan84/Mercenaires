> Source de vérité Git. Migré depuis l'export Notion figé du 2026-10-03.
>
> Le 2026-12-24 : chaque type est noté sur les dégâts d'un coup moyen qui passent la résistance de la cible, armure
> comprise : [Dégâts et résistances V2](/design/#doc=formulas/degats-et-resistances-v2.md).

# Sélection du type de dégâts par Intelligence

Code: http://combat.weapon.select_damage_matchup
Domaine: Combat
Expression: roll = d100(); if (roll < attacker.intelligence) selected_matchup = MAX(matchups); else if ((roll / 2) > attacker.intelligence) selected_matchup = MIN(matchups); else selected_matchup = AVERAGE(matchups)
Notes: Pour une arme disposant de plusieurs modes de dégâts alternatifs. D100 de 1 à 100. Si résultat < Intelligence : meilleur matchup (MAX). Sinon si résultat/2 > Intelligence : pire matchup (MIN). Sinon : moyenne des matchups. Les égalités tombent donc dans MOYENNE. Les dégâts magiques simultanés seront traités séparément.
Statut: Validée
Type attaque: CAC
Version: V1
Étape: Blesser
## Types ajoutés à l'arme (Idan, 2026-12-24)

« On passe à "ajoute un choix" » ; « tu peux déjà coder le choix des armes avec les autres types de dégats ».

- Une gemme de Feu, de Glace, de Foudre ou d'Acide **ajoute son élément aux choix de l'arme** (`item.addedDamageTypes` :
  `feu`, `froid`, `foudre`, `corrosif`) : l'arme garde ses types physiques.
- **Un coup élémentaire** : à l'étape Blesser, l'armure ne s'y oppose pas (matchup = la plus forte puissance physique de
  l'arme) ; aux dégâts, la **protection contre l'élément** (résistance + armure + bonus, comme pour un sort) remplace la
  Résistance physique ; au-delà de 100 %, il **soigne** la cible de ce qui dépasse. L'acide : seule l'armure protège.
  Critique : l'armure ne compte pas ; dans le dos : la moitié de l'armure.
- **Le choix**, avec des types ajoutés : la même règle (meilleur, pire, moyen), sur **ce qui passe vraiment** : chance
  de Blesser × part des dégâts qui reste (Résistance physique, ou protection contre l'élément, négative quand il soigne)
  × facteur de la cible pour ce type. Sans type ajouté, rien ne change.
- Un mercenaire malin frappe au feu le chevalier en plaques ; un bête frappe au feu la salamandre, et la soigne.
- Code : `combat-engine.js` (`elementalMatchups`, `selectAmongChoices`, `elementalWeaponDamage`) ; le soin, l'écran de
  combat (`mission.js`, `onMissionAttack`).
