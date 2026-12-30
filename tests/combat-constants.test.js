"use strict";
// node tests/combat-constants.test.js
// Les coefficients du combat se règlent dans les données (inventaire d'uniformisation, A1 ; docs/inventaire-uniformisation.md) :
// changer une ligne de formula-constants.json change le moteur, et aucun code de formule n'est cassé (« http:// »).
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createGenerator}=require("../game-core/mercenary-generator.js");
const {createCombatEngine}=require("../game-core/combat-engine.js");

const ROOT=path.resolve(__dirname,"..");
const read=file=>JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference",file),"utf8"));
const files={
  peoples:"peoples.json",cultures:"cultures.json",socialOrigins:"social-origins.json",alignments:"alignments.json",
  ancestries:"ancestries.json",ancestryCompatibility:"ancestry-compatibility.json",
  cultureOriginCompatibility:"culture-origin-compatibility.json",ancestryLevels:"ancestry-levels.json",
  d6Scale:"d6-generation-scale.json",generationMatrix:"generation-matrix.json",skills:"skills.json",
  characteristics:"characteristics.json",formulaConstants:"formula-constants.json",weapons:"weapons.json",
  baseArmors:"base-armors.json",itemTiers:"item-tiers.json",equipmentSlots:"equipment-slots.json",
  startingEquipmentGeneration:"starting-equipment-generation.json",binaryAptitudeGrants:"binary-aptitude-grants.json",
  alignmentGeneration:"alignment-generation.json"
};
const reference=Object.fromEntries(Object.entries(files).map(([key,file])=>[key,read(file)]));

// Aucun code cassé dans les tables des formules.
for(const file of ["formula-constants.json","game-formulas.json"]){
  const broken=read(file).rows.filter(r=>/^https?:\/\//.test(String(r.code||"")));
  assert.deepEqual(broken.map(r=>r.code),[],file+" : un code de formule ne commence pas par http://");
}

// Le même mercenaire, avec un moteur dont une constante change.
const generator=createGenerator(reference,{random:()=>0,nameGenerator:(people,id)=>people+" "+id});
const hero=generator.createMercenary({id:1,forcedPeople:"Humain",forcedCulture:"Cités libres",
  forcedOrigin:"Soldat / Guerrier / Combattant",forcedAscendance:null,forcedAlignment:"Neutre"});
const unit=()=>({character:hero,q:0,r:0,hp:hero.pvMax,alive:true,activeSet:1,prone:false});
const engineWith=changes=>createCombatEngine({...reference,formulaConstants:{...reference.formulaConstants,
  rows:reference.formulaConstants.rows.map(r=>r.code in changes?{...r,valeur:changes[r.code]}:r)}},{random:()=>0});
const base=createCombatEngine(reference,{random:()=>0});
const u=unit();

// Mouvement : le diviseur des hexagones.
assert.ok(engineWith({"combat.movement.hex_divisor":1}).movementBase(u)>base.movementBase(u),"le diviseur du mouvement");
// Initiative : le poids de l'Intelligence.
assert.ok(engineWith({"combat.initiative.intelligence_coefficient":1}).initiative(u)>base.initiative(u),"l'initiative");
// Courage : les bornes du test de tenue.
assert.equal(engineWith({"combat.courage.max_hold_probability":50}).courageHold(u,u,0,0)<=50,true,"la borne haute du Courage");
// La fuite sans blessure : le multiplicateur réparé (ancien code « http://… »).
assert.ok(read("formula-constants.json").rows.some(r=>r.code==="combat.courage.no_wound_flee_multiplier"));
assert.ok(read("formula-constants.json").rows.some(r=>r.code==="combat.ranged.free_range_fraction"));
// La fiche lit les coefficients du moteur : mêmes valeurs qu'avant.
assert.deepEqual(base.INITIATIVE,{intelligence:0.25,courage:0.1,will:0.05});
assert.deepEqual(base.HP,{factor:3,endurance:0.2,will:0.1});
// Le moteur ne garde plus ces coefficients en dur.
const source=fs.readFileSync(path.join(ROOT,"game-core","combat-engine.js"),"utf8");
for(const old of ["/400)","+0.25*statWithGear(unit,\"Endurance\")","+0.25*statWithGear(unit,\"Intelligence\")",
  "context.opportunity?0.5:1","Math.ceil(max/4)","-10*surplus,5,95)","+10*fleeTurn,5,95)"])
  assert.ok(!source.includes(old),"encore en dur : "+old);
const effects=fs.readFileSync(path.join(ROOT,"game-core","equipment-effects.js"),"utf8");
assert.ok(!effects.includes("[\"Endurance\",0.6]")&&!effects.includes("0.10*(engine.statWithGear"),"la fiche recopie les coefficients");
console.log("Constantes du combat : lues dans les données, codes réparés, la fiche suit le moteur — OK");
