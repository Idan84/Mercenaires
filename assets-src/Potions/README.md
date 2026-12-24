# Potions et fioles

Un PNG transparent par code de `data/reference/potions.json`, sans tier.

- `healing_potion.png` — Potion de soins
- `mana_potion.png` — Potion de mana
- `poison_vial.png` — Fiole de poison

`node scripts/build-equipment.js` produit les WebP de 256 et 512 px dans
`prototype-web/assets/{equipment,equipment-large}/potions/` et met à jour le catalogue
`prototype-web/equipment-art.js` utilisé par le jeu et le Design Lab.
