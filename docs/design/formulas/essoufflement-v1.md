# Essoufflement V1

Code: combat.speed_fatigue
Domaine: Combat
Expression: hold = floor(endurance / 10); loss = clamp((combat_turn - hold) × 5, 0, 100);
effective_speed = max(1, fresh_effective_speed × (1 - loss / 100)); movement >= 1
Statut: Validée
Type attaque: N/A
Version: V1
Étape: Vitesse

## Décision

Idan, 2026-12-24 : « Ce qui serait bien, c'est qu'elle serve à maintenir la vitesse en fonction des tours... La vitesse
devrait décroître à chaque tour en fonction de l'endurance du mercenaire » ; puis, entre deux propositions : « B mais
avec 5% par tour. Le plancher, c'est que le mercenaire puisse avancer d'une case minimum ».

## Règle

- Pendant **Endurance / 10 tours** (arrondi en dessous), la Vitesse ne bouge pas : 5 tours avec 50 d'Endurance, 12
  avec 120.
- Ensuite, elle perd **5 % par tour** (de la Vitesse au combat, armure et objets tenus comptés) : −5 % au tour
  suivant, −10 % au d'après, et ainsi de suite.
- **Plancher** : jamais sous 1 de Vitesse, et le déplacement reste d'au moins **une case** (Mouvement hexagonal V1).
- Elle compte partout où compte la Vitesse au combat : le déplacement, le Toucher (attaquant et défenseur),
  l'enchaînement d'attaques, l'initiative.
- Le tour est celui du combat (1 au premier) ; hors combat (la fiche, la préparation), personne n'est essoufflé.
- À cheval, c'est la monture qui marche : son Endurance à elle.
- La fenêtre du tour l'affiche : « Essoufflé −10 % de Vitesse ».

## Données

`formula-constants.json` : `combat.speed_fatigue.hold_divisor` (10), `combat.speed_fatigue.loss_per_turn` (5).
Code : `game-core/combat-engine.js` (speedFatigue, effectiveSpeed), `prototype-web/mission.js` (missionCombatTurn).
