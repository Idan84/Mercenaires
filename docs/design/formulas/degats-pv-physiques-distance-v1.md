> Source de vérité Git. Migré depuis l'export Notion figé du 2026-10-03.
>
> Le 2026-12-24 : la force du coup ne change pas ; la Résistance physique et sa variation D3 sont remplacées par la
> résistance de la cible au type, armure comprise :
> [Dégâts et résistances V2](/design/#doc=formulas/degats-et-resistances-v2.md).

# Dégâts PV physiques distance V1

Code: combat.ranged.physical_hp_damage
Domaine: Combat
Expression: effective_weapon_damage_roll = weapon_damage_roll  item_tier.bonus_multiplier; strength_factor = weapon.force_au_tir ? 2*attacker.strength/100 : 1; hp_loss = ceil(10  effective_weapon_damage_roll  strength_factor  (1 - (defender.physical_resistance/100)  ((d3+8)/10)))
Minimum: 0
Notes: Pas de facteur Force à distance, sauf avec une arme de tir marquée force_au_tir (weapons.json : la fronde ; Idan, 2026-12-20) : × 2 × Force / 100, comme au corps à corps. Les dés de dégâts de l'arme encodent l'énergie propre du projectile. La résistance physique conserve sa variation D3.
Statut: Validée
Type attaque: Distance
Version: V1
Étape: Dégâts

## Formule

$$
DegatsArmeEffectifs=JetDegatsArme\times MultiplicateurBonusTier
$$

$$
PVPerdus=\left\lceil 10\times DegatsArmeEffectifs\times FacteurForce\times\left(1-\frac{ResistancePhysique}{100}\times\frac{D3+8}{10}\right)\right\rceil
$$

La Force de l'attaquant n'intervient pas dans les dégâts physiques d'un tir (`FacteurForce` = 1), sauf avec une arme de tir
marquée `force_au_tir` (weapons.json) : la **fronde** (Idan, 2026-12-20), `FacteurForce` = 2 × Force / 100, comme au
corps à corps.