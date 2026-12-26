"use strict";
// node tests/training-building-ui.test.js
// Le gabarit des bâtiments d'entraînement (Idan, 2026-12-26 : « Gabarit sur le Ludus ») : le parchemin du bâtiment, sa
// fenêtre Construction des salles, ses salles par le menu du lieu en bas à droite, Échap ; le Ludus d'abord, les autres
// gardent leur page.
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const web=path.join(__dirname,"../prototype-web");
const rows=require("../data/reference/camp-buildings.json").rows;
const levels={ludus:3,ludus_force:2},work={},classes={},events={};
const box={innerHTML:"",classList:{toggle(key,on){classes[key]=on;},contains:key=>Boolean(classes[key])},
  addEventListener(type,fn){events[type]=fn;},querySelector(){return null;}};
const rules={
  expeditionOf:()=>null,campBuildingRow:code=>rows.find(r=>r.code===code),campBuildingCodes:()=>rows.map(r=>r.code),
  buildingLevel:(c,key)=>levels[key]||0,buildingWork:(c,key)=>work[key],campBuildingEffects:()=>({}),
  buildingPlaces:(c,key)=>levels[key]?1+Math.floor(levels[key]/2):0,
  trainingRooms:()=>Object.keys(levels).filter(k=>levels[k]).map(code=>({code,building:"ludus",label:code})),captainTraining:()=>null,
  nextBuildingLevel(c,key){
    const level=(levels[key]||0)+1;
    return level>10?null:{level,gold:100,days:2,locked:key!=="ludus"&&level>levels.ludus,requires:{name:"Ludus"}};
  }
};
const game={campaign:{day:1,company:{gold:500,wood:500,stone:500,roster:[],stock:[]}},
  referenceData:{characterSheetCopy:{discussion:{postes:{doctore:"Doctore"}}}}};
const ctx=vm.createContext({game,campaignRules:()=>rules,esc:String,fmt:String,openCampScene(){},pageWheel:fn=>fn,
  MercenairesCampPosts:{postOf:()=>null},MercenairesSchoolDirector:{POSTS:[{key:"doctore",building:"ludus"}]},
  $:id=>id==="building-view"?box:null,stockGroups:()=>[],renderStockTile:String});
const run=source=>vm.runInContext(source,ctx);
for(const file of ["camp-buildings-ui","dispensary-ui","training-building-ui"]) run(fs.readFileSync(path.join(web,file+".js"),"utf8"));
ctx.currentSchoolDirector=()=>null;
run('trainingBuildingUi.bind($("building-view"))');
const click=selector=>events.click({stopPropagation(){},target:{closest:s=>s===selector?{dataset:{}}:null}});
const room=code=>run(`trainingBuildingUi.go(${JSON.stringify(code)})`);

// Le parchemin du Ludus : le titre, le sous-titre de niveau, la carte du Doctore, « Construire une salle »,
// « À l'entraînement », l'amélioration ; pas ses salles (« On marque pas les salles sur ce parchemin ») ; plus de
// « Retour au camp » ; un fond noir uni (training-building.css).
run('openBuildingPage("ludus")');
assert.equal(classes["training-building"],true);
let html=box.innerHTML;
assert.match(html,/<aside class="dorm-sheet parchemin batiment-sheet">\s*<header><p class="titre-carte" tabindex="-1">Ludus<\/p><div class="sous-titre-niveau">[\s\S]*?<span class="stn-niveau">Niveau 3<\/span>/);
assert.match(html,/<span class="cd-titre">Doctore<\/span><span class="cd-nom">Proposer le poste<\/span>/,"la carte du maître");
assert.match(html,/data-post-picker="doctore"/,"le registre des candidats");
assert.match(html,/data-training-plans aria-pressed="false"[^>]*>[\s\S]*?<b>Construire une salle<\/b><small>Plans et chantiers<\/small>[\s\S]*?data-presence-open="ludus"[^>]*>[\s\S]*?<b>À l’entraînement<\/b>/,
  "Construire une salle, puis la salle principale");
assert.doesNotMatch(html,/data-training-room|La Meule|La Quintaine/,"pas les salles");
assert.match(html,/<b>Améliorer le Ludus<\/b>/);
assert.doesNotMatch(html,/Retour|building-card|plans-grid/,"plus l'ancienne page ; la fenêtre fermée");
const css=fs.readFileSync(path.join(web,"training-building.css"),"utf8");
assert.match(css,/\.building-scene:has\(>\.training-building\) \.camp-scene-nav\{display:none\}/);
assert.match(css,/:has\(#building-view\.training-building\)::before\{background:#000;opacity:1\}/,"le fond noir uni");

// La fenêtre Construction des salles, celle de l'École : les quatre salles à bâtir, ce qu'elles entraînent, leur prix ;
// un chantier en cours ; la croix, le voile et Échap la ferment.
work.ludus_speed={level:1,endDay:4};
click("[data-training-plans]");
html=box.innerHTML;
assert.match(html,/data-training-plans aria-pressed="true"/);
assert.match(html,/<div class="plans-veil" data-training-plans-close aria-hidden="true"><\/div><section class="dorm-sheet plans"/);
assert.match(html,/<h2 id="plans-title">Construction des salles<\/h2>/);
assert.deepEqual([...html.matchAll(/<strong>([^<]+)<\/strong>/g)].map(m=>m[1]),
  ["La Longue Piste","La Course au Cochon","La Quintaine","Le Réfectoire du Doctore"],"les salles à bâtir, pas La Meule");
assert.match(html,/<article class="plan"><div><strong>La Quintaine<\/strong><small>Esquive<\/small><div class="price">/,"sans image");
assert.match(html,/data-camp-build="ludus_dodge" aria-label="Construire · La Quintaine">Construire<\/button>/);
assert.match(html,/<article class="plan working"><div><strong>La Course au Cochon<\/strong><small>Vitesse<\/small>[\s\S]*?Fin des travaux au jour 4[\s\S]*?<em>En chantier<\/em>/);
assert.match(html,/class="build-slaves[\s\S]*?Coût en or \+50 % · Durée divisée par deux/,"les esclaves en pied");
click("[data-training-plans-close]");
assert.doesNotMatch(box.innerHTML,/plans-grid/,"la croix ou le voile");
click("[data-training-plans]");
assert.equal(run("trainingBuildingUi.back()"),true,"Échap");
assert.doesNotMatch(box.innerHTML,/plans-grid/);
assert.equal(run("trainingBuildingUi.back()"),false);
// Tout est bâti ou en chantier : « Chantiers en cours » ; tout est bâti : plus de carte.
for(const key of ["ludus_endurance","ludus_dodge","ludus_constitution"]) work[key]={level:1,endDay:5};
run("renderBuildingPage()");
assert.match(box.innerHTML,/<b>Chantiers en cours<\/b><small>Plans et chantiers<\/small>/);
for(const key of ["ludus_endurance","ludus_speed","ludus_dodge","ludus_constitution"]){ delete work[key];levels[key]=1; }
run("renderBuildingPage()");
assert.doesNotMatch(box.innerHTML,/data-training-plans/);
for(const key of ["ludus_endurance","ludus_speed","ludus_dodge","ludus_constitution"]) delete levels[key];

// Une salle construite, dans le même parchemin : son titre, son niveau, sa phrase, « À l'entraînement », l'amélioration.
room("ludus_force");
html=box.innerHTML;
assert.match(html,/<p class="titre-carte" tabindex="-1">La Meule<\/p>/);
assert.match(html,/<span class="stn-niveau">Niveau 2<\/span>/);
assert.match(html,/<p class="batiment-phrase">« On pousse la meule à la place de l'âne\. L'âne, lui, se repose\. »<\/p>/);
assert.match(html,/data-presence-open="ludus_force"/);
assert.match(html,/<b>Améliorer la salle<\/b><small>Niveau 3<\/small>/);
// Échap ramène au bâtiment, puis ne fait plus rien ici.
assert.equal(run("trainingBuildingUi.back()"),true);
assert.match(box.innerHTML,/<p class="titre-carte" tabindex="-1">Ludus<\/p>/);
assert.equal(run("trainingBuildingUi.back()"),false);

// La condition d'une salle plus haute que le Ludus : grisée.
levels.ludus=0;levels.ludus_force=0;
run("renderBuildingPage()");
assert.equal(classes["training-building"],false,"pas encore construit : l'ancienne page");
levels.ludus=1;levels.ludus_dodge=1;
room("ludus_dodge");
assert.match(box.innerHTML,/data-camp-build="ludus_dodge" disabled[^>]*>[\s\S]*?<b>Améliorer la salle<\/b><small>Ludus : niveau 2 requis<\/small>/);
levels.ludus=3;levels.ludus_force=2;levels.ludus_dodge=0;
run('trainingBuildingUi.go("hall")');

// Le menu du lieu, en bas à droite : le Ludus, puis ses salles construites ; il ouvre la salle choisie.
assert.deepEqual(JSON.parse(run('JSON.stringify(trainingBuildingUi.places(game.campaign,"ludus"))')),
  [{key:"hall",label:"Ludus"},{key:"ludus_force",label:"La Meule"}]);
run('trainingBuildingUi.go("ludus_force")');
assert.match(box.innerHTML,/<p class="titre-carte" tabindex="-1">La Meule<\/p>/);
run('trainingBuildingUi.go("hall")');
assert.match(box.innerHTML,/<p class="titre-carte" tabindex="-1">Ludus<\/p>/);
assert.deepEqual(JSON.parse(run('JSON.stringify(trainingBuildingUi.places(game.campaign,"blade_circle"))')),[],"les autres bâtiments : pas encore");
assert.equal(run('trainingBuildingUi.handles("blade_circle")'),false);
// Changer de bâtiment repart de son parchemin.
room("ludus_force");
run('openBuildingPage("ludus")');
assert.match(box.innerHTML,/<p class="titre-carte" tabindex="-1">Ludus<\/p>/);
console.log("Gabarit des bâtiments d'entraînement : Ludus, Construction des salles, salles, menu du lieu, Échap OK");
