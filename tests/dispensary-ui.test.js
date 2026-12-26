"use strict";
// node tests/dispensary-ui.test.js
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const web=path.join(__dirname,"../prototype-web");
const events={};
const handlers={},opened=[],talks=[];
let background,level=1,work=null;
const box={
  classList:{toggle(){}},
  addEventListener(type,fn){handlers[type]=fn;},
  querySelector(selector){
    if(selector.includes("nav")&&!this.innerHTML.includes("<nav")) return null;
    const match=selector.match(/data-disp="(next|prev)"/);
    if(match&&!new RegExp('data-disp="'+match[1]+'"[^>]* >').test(this.innerHTML)) return null;
    return {focus(){}};
  }
};
const company={gold:4000,roster:[],captainId:0};
const game={campaign:{company,day:1}};
const rules={
  campBuildingRow:()=>({nom:"Dispensaire"}),buildingLevel:()=>level,buildingWork:()=>work,
  nextBuildingLevel:()=>level===5?null:{level:level+1,gold:2000,days:8},
  campBuildingEffects:()=>({woundFactor:.65}),expeditionOf:()=>null
};
const context=vm.createContext({
  game,campaignRules:()=>rules,$:()=>box,esc:String,fmt:String,openCampScene(){},
  pageWheel:fn=>event=>fn(Math.sign(event.deltaY)),
  document:{body:{style:{setProperty(key,value){background=value;}}},addEventListener(type,fn){events[type]=fn;}},
  medicCopy:()=>({}),currentMedic:()=>null,medicCandidates:()=>company.roster,medicSkill:()=>47,
  mercenaryTagLists:()=>new Map(),renderAvatar:()=>"",characterTitle:()=>({name:"Oracle"}),
  showCharacter:m=>opened.push(m.id),ficheDiscuter:m=>talks.push(m.id)
});
for(const f of ["camp-buildings-ui.js","dispensary-ui.js","baths-ui.js"])
  vm.runInContext(fs.readFileSync(path.join(web,f),"utf8"),context);
const ui=vm.runInContext("dispensaryUi",context);
context.initializeCampBuildingsUi();
const click=dataset=>handlers.click({target:{closest:()=>({dataset})}});
const ids=()=>Array.from(box.innerHTML.matchAll(/data-disp-patient="(\d+)"/g),m=>Number(m[1]));
const load=n=>{
  company.roster=Array.from({length:n},(_,i)=>({id:i,name:"M"+i,recovery:{kind:"wounded",daysLeft:n-i}}));
  company.roster.push({id:900,recovery:{kind:"fatigued",daysLeft:1}},{id:901});
  context.openBuildingPage("dispensary");
};
for(level=1;level<=5;level++){
  load(0);
  assert.equal(background,'url("assets/dispensary/level-'+level+'.webp")');
  assert.ok(fs.existsSync(path.join(web,"assets/dispensary/level-"+level+".webp")));
  assert.match(box.innerHTML,/Aucun blessé/);
  assert.doesNotMatch(box.innerHTML,/Convalescence/,"plus de convalescence sous le niveau (Idan, 2026-12-26)");
  assert.equal(box.innerHTML.includes("Niveau maximal"),level===5);
}
level=1;
work={level:2,endDay:4};
load(1);
assert.match(box.innerHTML,/prêt dans 3 jours/);
work=null;
for(const n of [1,19,20,21,40,41,100]){
  load(n);
  click({disp:"patients"});
  assert.equal(box.innerHTML.includes("<nav"),n>20);
  const seen=ids();
  for(let i=1;i<Math.ceil(n/20);i++){
    if(i===1) click({disp:"next"}); else handlers.wheel({deltaY:100});
    seen.push(...ids());
  }
  assert.deepEqual(seen,Array.from({length:n},(_,i)=>n-1-i));
  assert.equal(company.roster[0].id,0);
  assert.ok(ui.back());
}
load(41);
click({disp:"patients"});
click({disp:"next"});
click({dispPatient:"18"});
assert.deepEqual(opened,[18]);
assert.deepEqual(talks,[18]);
context.renderBuildingPage();
assert.match(box.innerHTML,/2 \/ 3/);
handlers.wheel({deltaY:-100});
assert.match(box.innerHTML,/1 \/ 3/);
click({disp:"next"});
click({disp:"next"});
assert.deepEqual(ids(),[0]);
click({dispPatient:"0"});
assert.deepEqual(talks,[18]);
delete company.roster[0].recovery;
context.renderBuildingPage();
assert.match(box.innerHTML,/2 \/ 2/);
assert.equal(ids().length,20);
company.roster.forEach(m=>delete m.recovery);
context.renderBuildingPage();
assert.match(box.innerHTML,/Aucun blessé/);
// Poste vacant : le carré + et « Proposer le poste » ouvrent le choix du médecin.
assert.match(box.innerHTML,/<button type="button" class="cd-avatar cd-plus" data-disp="appoint" aria-label="Proposer le poste">/);
assert.match(box.innerHTML,/<span class="cd-titre">Médecin<\/span><span class="cd-nom">Proposer le poste<\/span>/);
click({disp:"appoint"});
assert.match(box.innerHTML,/1 \/ 3/);
click({disp:"close"});
assert.match(box.innerHTML,/Voir les blessés|Aucun blessé/);
context.currentMedic=()=>({id:42,name:"Mechtild"});
context.medicEffectDetail=()=>"Soins";
context.renderReputationStars=()=>"★★★";
context.medicFill=()=>"Médecin";
company.gold=0;
load(21);
assert.match(box.innerHTML,/Mechtild/);
// La carte du directeur (Idan, 2026-12-26) : son nom et son avatar ouvrent sa fiche, l'icône sa discussion (on l'y renvoie).
assert.match(box.innerHTML,/<div class="carte-directeur" data-bulle="Soins">[\s\S]*?<span class="cd-titre">Médecin<\/span><span class="cd-nom">Mechtild<\/span>/);
assert.match(box.innerHTML,/class="cd-avatar" data-character-id="42"/);
assert.match(box.innerHTML,/class="cd-parler" data-character-talk="42"/);
assert.match(box.innerHTML,/data-camp-build="dispensary" disabled/);
assert.match(box.innerHTML,/dorm-cost is-short/);
assert.doesNotMatch(box.innerHTML,/pas assez d’or/);
assert.ok(box.innerHTML.includes("upgrade-dispensary.webp"));
console.log("Dispensaire : cinq fonds, convalescence, pagination, discussions et nominations OK");

// Les bains partagent le registre mais n'affichent que les fatigués.
const defs=require("../data/reference/camp-buildings.json").rows;
const sauna="baths_sauna";
const levels={baths:3,[sauna]:0};
const row=code=>defs.find(x=>x.code===code);
const day={entries:[]};
let construction=null;
context.updateHudContext=()=>{};
context.recoveryLabel=m=>"Fatigué · "+m.recovery.daysLeft+" j";
company.gold=50000;
Object.assign(rules,{
  campBuildingRow:row,buildingLevel:(_,code)=>levels[code],
  buildingWork:(_,code)=>code===sauna?construction:null,
  nextBuildingLevel:(_,code)=>{
    const def=row(code),next=levels[code]+1;
    return next>def.niveaux?null:{level:next,gold:def.prix_base*next**2,days:def.jours_base*next,
      locked:!!def.requiert&&next>levels[def.requiert]};
  },
  campBuildingEffects:()=>({fatigueRelief:levels.baths,manaBonus:5*levels.baths}),
  buildingPlaces:()=>1+Math.floor(levels[sauna]/2),schoolDayOf:()=>day,
  trainingRooms:()=>[{building:"baths",code:sauna,label:"Le Sauna"}],captainTraining:()=>sauna
});
const fill=n=>{
  company.roster=Array.from({length:n},(_,i)=>({id:i+1,name:"Merc "+i,recovery:{kind:"fatigued",daysLeft:n-i}}));
  company.roster.push({id:900,recovery:{kind:"wounded",daysLeft:1}},{id:901});
  context.openBuildingPage("baths");
};
for(let i=1;i<=5;i++){
  levels.baths=i;
  for(let j=0;j<=5;j++){
    levels[sauna]=j;
    company.gold=j>=i?0:50000;
    fill(0);
    assert.ok(box.innerHTML.includes("upgrade-baths.webp"));
    assert.ok(box.innerHTML.includes("baths-"+i+".webp"));
    assert.equal(box.innerHTML.includes('data-disp="sauna"'),j>0);
    assert.match(box.innerHTML,/Aucun mercenaire fatigué/);
    if(!j){
      assert.doesNotMatch(box.innerHTML,/door-|bath-hit/);
      assert.match(box.innerHTML,/data-camp-build="baths_sauna"/);
      continue;
    }
    assert.ok(box.innerHTML.includes("door-"+j+".webp"));
    click({disp:"sauna"});
    assert.match(box.innerHTML,/is-entering/);
    assert.match(box.innerHTML,new RegExp("sauna-"+j+"[.]webp"));
    assert.ok(box.innerHTML.includes("upgrade-baths_sauna.webp"));
    if(j>=i&&j<5){
      assert.ok(box.innerHTML.includes("Bains de niveau "+(j+1)+" requis"));
      assert.match(box.innerHTML,/dorm-cost is-short/);
    }
    // Ni ce que la salle entraîne, ni « Aujourd’hui au sauna » (Idan, 2026-12-25 : la version de la Salle de la Vie).
    assert.doesNotMatch(box.innerHTML,/Réserve de mana|Entraînement par la|Aujourd’hui au sauna/);
    assert.match(box.innerHTML,/<b>Aujourd’hui<\/b>/);
    assert.match(box.innerHTML,/data-captain-train=/);
    assert.equal(box.innerHTML.includes("Bains de niveau"),j>=i&&j<5);
    context.renderBuildingPage();
    assert.doesNotMatch(box.innerHTML,/is-entering/);
    assert.ok(ui.back());
    assert.match(box.innerHTML,/bath-hit/);
  }
  for(const file of ["baths-"+i+".webp","door-"+i+".webp","sauna-"+i+".webp"])
    assert.ok(fs.existsSync(path.join(web,"assets/baths",file)));
}
company.gold=50000;
levels[sauna]=0;
construction={level:1,endDay:3};
fill(0);
assert.match(box.innerHTML,/Sauna en construction/);
assert.doesNotMatch(box.innerHTML,/door-|bath-hit/);
construction=null;
levels[sauna]=3;
for(const n of [1,19,20,21,40,41,100]){
  fill(n);
  click({disp:"rest"});
  assert.match(box.innerHTML,/Les fatigués/);
  assert.equal(box.innerHTML.includes("<nav"),n>20);
  const seen=ids();
  for(let i=1;i<Math.ceil(n/20);i++){
    if(i===1) click({disp:"next"}); else handlers.wheel({deltaY:100});
    seen.push(...ids());
  }
  assert.deepEqual(seen,Array.from({length:n},(_,i)=>n-i));
  assert.ok(ui.back());
}
fill(21);
click({disp:"rest"});
click({disp:"next"});
click({dispPatient:"1"});
assert.equal(talks.at(-1),1);
context.renderBuildingPage();
assert.deepEqual(ids(),[1]);
delete company.roster[0].recovery;
context.renderBuildingPage();
assert.equal(ids().length,20);
assert.doesNotMatch(box.innerHTML,/<nav/);
click({disp:"close"});
rules.captainTraining=()=>null;
day.entries=[{code:sauna,id:2,xp:4},{code:sauna,id:1,xp:7}];
click({disp:"sauna"});
assert.match(box.innerHTML,/En pause/);
assert.match(box.innerHTML,/\+7 XP/);
// Le même bouton que partout (Idan, 2026-12-25 : « Bouton seul ») ; choisi, le bouton rouge, qui libère la place.
assert.ok(box.innerHTML.includes('data-captain-train="'+sauna+'">Entraîner le capitaine ici</button>'));
assert.doesNotMatch(box.innerHTML,/Dès demain matin/);
let choice;
context.chooseCaptainTraining=code=>{choice=code;};
events.click({target:{closest:s=>s==="[data-captain-train]"?{dataset:{captainTrain:sauna}}:null}});
assert.equal(choice,sauna);
rules.captainTraining=()=>choice;
context.renderBuildingPage();
assert.ok(box.innerHTML.includes('is-chosen" data-captain-train="" aria-pressed="true">Entraînement du capitaine</button>'));
events.click({target:{closest:s=>s==="[data-captain-train]"?{dataset:{captainTrain:""}}:null}});
assert.equal(choice,"");
context.openBuildingPage("dispensary");
assert.doesNotMatch(box.innerHTML,/bath-world/);
console.log("Bains : 25 raccords, chantier, sauna, entraînement et pagination de 0 à 100 fatigués OK");
