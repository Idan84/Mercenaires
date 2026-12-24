> Source de vérité Git. Migré depuis l'export Notion figé du 2026-10-03.
>
> Remplacée le 2026-12-24 (Idan : plus d'étape Blesser ni de pénétration d'armure) par
> [Dégâts et résistances V2](/design/#doc=formulas/degats-et-resistances-v2.md).

# Blesser distance V1

Code: combat.ranged.wound_probability
Domaine: Combat
Expression: delta_wound = attacker.perception + (weapon.force_au_tir ? combat.ranged.force_share*attacker.strength : 0) + 0.2*(attacker.weapon_category_mastery + attacker.weapon_mastery) + selected_damage_matchup - defender.endurance; p_wound = 10 + 80/(1 + exp(-delta_wound/20))
Maximum: 90
Minimum: 10
Notes: À distance, la Force de l'attaquant n'intervient pas, sauf avec une arme de tir marquée force_au_tir (weapons.json : la fronde ; Idan, 2026-12-20 : « Perception + Force/5 pour blesser ») : + combat.ranged.force_share (0,2) × Force. Perception représente le placement du projectile ; la puissance intrinsèque reste portée par l'arme et le matchup dégâts/armure.
Statut: Remplacée (2026-12-24)
Type attaque: Distance
Version: V1
Étape: Blesser

## Formule

$$
DeltaBlesserDistance=Perception+PartForce\times Force+0.2\times(MaitriseCategorie+MaitriseArme)+MatchupDegats-Endurance_{def}
$$

$$
P_{blesser}=10+\frac{80}{1+e^{-DeltaBlesserDistance/20}}
$$

`MatchupDegats` conserve la logique arme contre résistance d'armure du type physique sélectionné.

La **Force est exclue** du Blesser à distance (`PartForce` = 0), sauf avec une arme de tir marquée `force_au_tir`
(weapons.json) : la **fronde** (Idan, 2026-12-20 : « Perception + Force/5 pour blesser ») ; `PartForce` =
`combat.ranged.force_share` (0,2).