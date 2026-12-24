> Source de vérité Git. Migré depuis l'export Notion figé du 2026-10-03.
>
> Le 2026-12-24 : la Dextérité effective compte le malus de Dextérité de l'armure (= son malus d'Esquive) :
> [Dégâts et résistances V2](/design/#doc=formulas/degats-et-resistances-v2.md). Avec une arme réellement tenue à deux
> mains, Combat à deux mains entre dans la Précision (Idan, « A »).

# Toucher CAC V1

Code: combat.melee.hit_probability
Domaine: Combat
Expression: delta = attacker.effective_dexterity + 0.2(attacker.weapon_category_mastery + attacker.weapon_mastery + attacker.perception + attacker.effective_speed + attacker.two_handed_mastery_if_two_handed) - defender.effective_dodge - 0.2(defender.perception + defender.effective_speed); p_hit = 10 + 80/(1 + exp(-delta/20))
Maximum: 90
Minimum: 10
Notes: Formule V1. effective_dexterity = Dextérité normale sauf combat à deux armes. effective_speed = Vitesse combat effective après armure et objets tenus. Les caractéristiques sauvegardées ne sont jamais modifiées.
Statut: Validée
Type attaque: CAC
Version: V1
Étape: Toucher

## Principe

Cette formule répond uniquement à la question : **l’attaque de corps-à-corps touche-t-elle la cible ?** Elle ne détermine ni la blessure ni les dégâts.

## Delta

$$
\Delta = DexteriteEffective_{att} + 0.2(MaitriseCategorieArme + MaitriseArme + Perception_{att} + VitesseCombatEffective_{att} + CombatADeuxMains_{att}) - EsquiveEffective_{def} - 0.2(Perception_{def} + VitesseCombatEffective_{def})
$$

## Probabilité de toucher

$$
P_{touche}=10+\frac{80}{1+e^{-\Delta/20}}
$$

La probabilité reste comprise entre **10 % et 90 %**. `DexteriteEffective` est égale à la Dextérité normale sauf en combat à deux armes. `VitesseCombatEffective` intègre les malus d’armure et des objets tenus, notamment le poids/inertie des armes. Les critiques sont traités par leurs règles dédiées.

## État : Au Sol

Si le défenseur possède l’état [Au Sol](https://github.com/Idan84/Mercenaires/blob/main/archive/notion-export/Priv%C3%A9%20et%20partag%C3%A9/Jeu%20de%20Mercenaires/03%20%E2%80%94%20Combat/%C3%89tats/Au%20Sol%203ebc799da3d1815fa0b3fe7c48c39602.md), alors `EsquiveEffective_def = 0` pour le calcul du toucher. Sa Perception et sa Vitesse effective restent utilisées normalement dans le score de défense.

## Bouclier

Un bouclier ne modifie pas directement $P_{touche}$. Après un Toucher réussi, [Blocage bouclier physique V1](/design/#doc=formulas/blocage-bouclier-physique-v1.md) effectue un jet de sauvegarde basé sur la Dextérité du défenseur et ses maîtrises de bouclier. Un blocage réussi transforme le Toucher en **coup bloqué** avant le critique positif de Toucher.