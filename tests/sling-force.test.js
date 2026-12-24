"use strict";

// La Force à la fronde (Idan, 2026-12-20 : « pour la fronde, on fait Perception + Force/5 pour blesser. et B pour les
// dégâts » ; « Il faut que ce changement se perçoive aussi dans les tags et les conseils de l'arme ») : une arme de tir
// marquée force_au_tir (weapons.json) ajoute combat.ranged.force_share × Force à la Perception pour blesser, et multiplie
// ses dégâts par 2 × Force / 100, comme au corps à corps. Les autres armes de tir ne changent pas.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createCombatEngine}=require("../game-core/combat-engine.js");
const {createEquipmentEffects}=require("../game-core/equipment-effects.js");
const {createItemCards}=require("../game-core/item-card.js");

const ROOT=path.resolve(__dirname,"..");
const source=fs.readFileSync(path.join(ROOT,"prototype-web","reference-data.js"),"utf8");
const block=source.slice(source.indexOf("REFERENCE_FILES"),source.indexOf("};",source.indexOf("REFERENCE_FILES")));
const files=Object.fromEntries([...block.matchAll(/^\s*(\w+):\s*"([\w.-]+\.json)"/gm)].map(m=>[m[1],m[2]]));
const reference=Object.fromEntries(Object.entries(files).map(([k,f])=>[k,JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference",f),"utf8"))]));
const read=p=>fs.readFileSync(path.join(ROOT,p),"utf8");

// 1. Les données : la fronde seule, et la part de la Force (Force / 5).
const weapons=reference.weapons.rows;
assert.ok(reference.weapons.columns.some(c=>c.key==="force_au_tir"),"la colonne est déclarée");
assert.deepEqual(weapons.filter(w=>w.force_au_tir).map(w=>w.nom),["Fronde"]);
assert.equal(reference.formulaConstants.rows.find(r=>r.code==="combat.ranged.force_share")?.valeur,0.2);

// 2. Le moteur.
const engine=createCombatEngine(reference,{});
const shooter=(weapon,{Force=50,Perception=60}={})=>({character:{id:"t",name:"Tireur",
  stats:{Force,Perception,Dextérité:60,Vitesse:50,Endurance:50,Constitution:50},resistances:{},
  skills:{martial:{"Armes de tir":40,Fronde:30,Arc:30}},
  items:[{id:"w",name:weapon,itemType:"weapon",tier:1,qualityCode:"standard",slot:"weapon_set_1_main",category:"Armes de tir"}],
  equipment:{slots:{weapon_set_1_main:"w"}}},activeSet:1});
assert.equal(engine.forceAtRange(engine.weaponTemplate({name:"Fronde"})),true);
assert.equal(engine.forceAtRange(engine.weaponTemplate({name:"Arc"})),false);
// Blesser : Perception + 0,2 × Force + 0,2 × (catégorie + arme).
assert.equal(Math.round(engine.attackPower(shooter("Fronde",{Force:80}),"ranged")*10)/10,60+16+0.2*(40+30));
assert.equal(Math.round(engine.attackPower(shooter("Arc",{Force:80}),"ranged")*10)/10,60+0.2*(40+30),"l'arc : la Perception seule");
assert.ok(engine.attackPower(shooter("Fronde",{Force:90}),"ranged")>engine.attackPower(shooter("Fronde",{Force:40}),"ranged"));
// Dégâts : × 2 × Force / 100 (jet maximum, sans résistance : 10 × 4 × facteur).
const target={character:{stats:{},resistances:{}},activeSet:1};
const max=(weapon,Force)=>engine.physicalDamage(shooter(weapon,{Force}),target,"ranged",0,{roll:"max"}).damage;
assert.equal(max("Fronde",50),40,"à 50 de Force, rien ne change");
assert.equal(max("Fronde",80),64);
assert.equal(max("Fronde",30),24,"un frondeur chétif fait moins");
assert.equal(max("Arc",80),max("Arc",30),"l'arc ne dépend pas de la Force");

// 3. La fiche : le facteur « Force » dans le tableau des dégâts, la ligne sur la carte de l'objet.
const {attacks}=createEquipmentEffects({engine});
const factors=weapon=>attacks(shooter(weapon,{Force:70}).character)[0].strikes[0].factors.map(f=>f.label+" "+f.factor);
assert.ok(factors("Fronde").includes("Force 1.4"),factors("Fronde").join(", "));
assert.ok(!factors("Arc").some(f=>f.startsWith("Force")));
const cards=createItemCards({reference});
assert.equal(cards.card({id:"f",name:"Fronde",itemType:"weapon",tier:1,qualityCode:"standard"}).forceAtRange,true);
assert.equal(cards.card({id:"a",name:"Arc",itemType:"weapon",tier:1,qualityCode:"standard"}).forceAtRange,false);
// Plus d'étape Blesser (Idan, 2026-12-24) : la Force compte pour les dégâts.
assert.match(read("prototype-web/item-card-ui.js"),/card\.forceAtRange\?"La Force du tireur compte pour les dégâts":""/);

// 4. Les tags lisent la Puissance au tir du moteur (Puissance au tir, tir.puissance) et l'arme la plus efficace par ses
//    dégâts : la règle y entre d'elle-même.
assert.match(read("game-core/tag-engine.js"),/put\("tir\.puissance",[^\n]*engine\.attackPower\(tirUnit,"ranged"\)/);

// 5. Les formules et les docs le disent.
const formulas=JSON.parse(read("data/reference/game-formulas.json")).rows;
assert.match(formulas.find(f=>f.code==="combat.ranged.wound_probability").expression,/force_au_tir \? combat\.ranged\.force_share\*attacker\.strength/);
assert.match(formulas.find(f=>f.code==="combat.ranged.physical_hp_damage").expression,/strength_factor = weapon\.force_au_tir \? 2\*attacker\.strength\/100 : 1/);
assert.match(read("docs/design/formulas/blesser-distance-v1.md"),/la \*\*fronde\*\*/);
assert.match(read("docs/design/formulas/degats-pv-physiques-distance-v1.md"),/la \*\*fronde\*\*/);
assert.match(read("docs/design/05-equipment.md"),/\| Fronde \| \*\*la Force compte\*\*/);

console.log("sling-force.test.js : OK");
