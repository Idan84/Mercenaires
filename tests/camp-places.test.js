"use strict";
// Les places des lieux du camp (Idan, 2026-12-30 : « Le gain de niveau ne donne pas +1 place, mais +n places (n étant
// le niveau) » ; « Tu peux affecter les deux ! ») : 1 + 2 + … + niveau, la même règle partout (camp-places.js) ; les
// salles d'entraînement, le travail, les ailes de la Grange (animaux et élèves) et le Cachot ; ni le Dortoir ni le
// Dispensaire.
const assert=require("assert");
const fs=require("fs");
const path=require("path");
const ROOT=path.join(__dirname,"..");
const {placesAt}=require("../game-core/camp-places.js");
const {createGenerator}=require("../game-core/mercenary-generator.js");
const {createTavernRules}=require("../game-core/tavern.js");
const {createCampaignRules}=require("../game-core/campaign.js");

assert.deepEqual([0,1,2,3,4,5,6,7,8,9,10].map(placesAt),[0,1,3,6,10,15,21,28,36,45,55]);
assert.deepEqual([-1,null,undefined,"x",2.7].map(placesAt),[0,0,0,0,3],"un niveau mal formé : 0 ; un niveau arrondi en dessous");

const source=fs.readFileSync(path.join(ROOT,"prototype-web","reference-data.js"),"utf8");
const block=source.slice(source.indexOf("REFERENCE_FILES"),source.indexOf("};",source.indexOf("REFERENCE_FILES")));
const files=Object.fromEntries([...block.matchAll(/^\s*(\w+):\s*"([\w.-]+\.json)"/gm)].map(m=>[m[1],m[2]]));
const reference=Object.fromEntries(Object.entries(files).map(([k,f])=>[k,JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference",f),"utf8"))]));
let seed=7;
const random=()=>((seed=(seed*16807)%2147483647)/2147483647);
const generator=createGenerator(reference,{random,nameGenerator:(people,id)=>people+" "+id});
const rules=createCampaignRules({generator,tavern:createTavernRules({random:()=>0.999,reference}),reference,random:()=>0.999});
const captain=generator.createCaptain({id:1});
const state=rules.createCampaign({captain,squad:[2,3].map(id=>generator.createMercenary({id,captain}))});
const at=(code,level)=>{ state.company.camp.buildings[code]={level,construction:null}; };
// Une salle d'entraînement, une aile de la Grange (ses animaux et ses élèves), le travail, le Cachot : 55 au niveau 10.
at("ludus",10); at("trainer_barn",10); at("trainer_stables",10); at("lumber_camp",10); at("dungeon",10);
assert.equal(rules.buildingPlaces(state,"ludus"),55);
assert.equal(rules.buildingPlaces(state,"trainer_stables"),55,"les élèves de l'aile");
assert.equal(rules.stableRules.places(state,"trainer_stables"),55,"les animaux de l'aile");
assert.equal(rules.lumberjacks.slots(state),55,"les bûcherons");
assert.equal(rules.dungeonRules.cells(state),55,"les cellules du Cachot");
// Ni le Dortoir ni le Dispensaire.
at("dispensary",5);
assert.equal(rules.buildingPlaces(state,"dispensary"),0);
// La règle n'est écrite qu'une fois.
for(const f of ["campaign.js","lumber.js","stables.js","dungeon.js"])
  assert.doesNotMatch(fs.readFileSync(path.join(ROOT,"game-core",f),"utf8"),/\*\s*\(\s*\w+\s*\+\s*1\s*\)\s*\/\s*2/,f+" : pas de copie de la formule");
const index=fs.readFileSync(path.join(ROOT,"prototype-web","index.html"),"utf8");
assert.ok(index.indexOf('src="/core/camp-places.js"')>0&&index.indexOf('src="/core/camp-places.js"')<index.indexOf('src="/core/lumber.js"'),"chargé avant ceux qui le lisent");
console.log("Places des lieux du camp : 1 + 2 + … + niveau, partout (entraînement, travail, Grange, Cachot) — OK");
