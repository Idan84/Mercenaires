"use strict";
// node tests/dispensary-ui.test.js
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const web=path.join(__dirname,"../prototype-web");
const events={};
const handlers={},opened=[];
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
const game={campaign:{company,day:1},referenceData:{parchemins:require("../data/reference/parchemins.json")}};
const rules={
  campBuildingRow:code=>require("../data/reference/camp-buildings.json").rows.find(r=>r.code===code)||{nom:"Dispensaire"},buildingLevel:()=>level,buildingWork:()=>work,
  nextBuildingLevel:()=>level===5?null:{level:level+1,gold:2000,days:8},
  campBuildingEffects:()=>({woundFactor:.65}),expeditionOf:()=>null
};
const context=vm.createContext({
  game,campaignRules:()=>rules,$:()=>box,esc:String,fmt:String,openCampScene(){},MercenairesAgenda:require("../game-core/agenda.js"),
  MercenairesRecruitDialogue:require("../game-core/recruit-dialogue.js"),
  pageWheel:fn=>event=>fn(Math.sign(event.deltaY)),
  document:{body:{style:{setProperty(key,value){background=value;}}},addEventListener(type,fn){events[type]=fn;}},
  medicCopy:()=>({}),currentMedic:()=>null,medicCandidates:()=>company.roster,medicSkill:()=>47,medicRules:()=>({canOffer:()=>({ok:true})}),
  mercenaryTagLists:()=>new Map(),renderAvatar:()=>"",characterTitle:()=>({name:"Oracle"}),
  showCharacter:m=>opened.push(m.id),
  // Le nom des postes (la table de camp-posts.js), comme dans le jeu.
  MercenairesCampPosts:require("../game-core/camp-posts.js")
});
// merc-card-ui.js d'abord, comme dans le jeu (le filtre « Disponibles » des nominations).
for(const f of ["merc-card-ui.js","camp-buildings-ui.js","parchemin-ui.js","dispensary-ui.js","baths-ui.js"])
  vm.runInContext(fs.readFileSync(path.join(web,f),"utf8"),context);
const ui=vm.runInContext("dispensaryUi",context);
context.initializeCampBuildingsUi();
const click=dataset=>handlers.click({target:{closest:()=>({dataset})}});
// Les mercenaires présents (camp-buildings-ui.js) : ouvrir, tourner les pages, fermer, comme le ferait un clic.
const presence=dataset=>events.click({target:{closest:sel=>sel.includes("data-presence")?{dataset}:null}});
const sheet=()=>box.innerHTML.split('<section class="dorm-sheet presence-sheet"')[1]||"";
const ids=()=>Array.from(sheet().matchAll(/data-character-id="(\d+)"/g),m=>Number(m[1]));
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
// Le bouton du dispensaire, puis le parchemin des blessés à droite (Idan, 2026-12-26) : le titre rouge, deux lignes sur le
// lieu, les cartes du registre (portrait, nom, titre, jours restants), dix par page, du plus court au plus long ; la
// croix referme.
for(const n of [1,9,10,11,20,21,41]){
  load(n);
  assert.match(box.innerHTML,new RegExp('data-presence-open="dispensary" aria-pressed="false"[\\s\\S]*<b>Voir les blessés</b><small>'+n+' en convalescence</small>'));
  assert.equal(sheet(),"","fermé à l'arrivée");
  presence({presenceOpen:"dispensary"});
  assert.match(sheet(),/<h2 class="presence-titre">Les mercenaires blessés<\/h2>/);
  assert.match(sheet(),/<p class="presence-texte">Un meilleur médecin et un meilleur dispensaire réduisent le temps de convalescence\.<\/p>/);
  assert.doesNotMatch(sheet(),/presence-jauge/,"pas de places au dispensaire");
  assert.equal(sheet().includes("<nav"),n>10);
  const seen=ids();
  for(let i=1;i<Math.ceil(n/10);i++){ presence({presenceStep:"1"}); seen.push(...ids()); }
  assert.deepEqual(seen,Array.from({length:n},(_,i)=>n-1-i));
  presence({presenceClose:""});
  assert.equal(sheet(),"");
}
load(41);
presence({presenceOpen:"dispensary"});
presence({presenceStep:"1"});
assert.match(sheet(),/2 \/ 5/);
assert.match(sheet(),/class="disp-grid presence-cartes"/);
assert.match(sheet(),/<button type="button" class="disp-entry"  data-character-id="30">[\s\S]*?<strong>M30<\/strong><em>Oracle<\/em><b>11 jours<\/b>/);
assert.doesNotMatch(sheet(),/data-bulle="Voir|title=/,"ni infobulle native ni phrase");
context.renderBuildingPage();
assert.match(sheet(),/2 \/ 5/,"la page reste au rendu suivant");
events.wheel({deltaY:100,target:{closest:sel=>sel===".presence-sheet"?{}:null},preventDefault(){}});
assert.match(sheet(),/3 \/ 5/,"la molette tourne les pages");
context.openBuildingPage("baths");
context.openBuildingPage("dispensary");
assert.equal(sheet(),"","changer de lieu referme le parchemin");
presence({presenceOpen:"dispensary"});
company.roster.forEach(m=>delete m.recovery);
context.renderBuildingPage();
assert.match(box.innerHTML,/<small>Aucun blessé<\/small>/);
assert.match(sheet(),/<p class="presence-vide">Aucun blessé\. Soit vous êtes remarquablement compétent, soit personne n’est rentré\.<\/p>/);
// Poste vacant : le carré + et « Proposer le poste » ouvrent le choix du médecin.
assert.match(box.innerHTML,/<button type="button" class="cd-avatar cd-plus" data-disp="appoint" aria-label="Proposer le poste">/);
assert.match(box.innerHTML,/<span class="cd-titre">Médecin<\/span><span class="cd-nom">Proposer le poste<\/span>/);
click({disp:"appoint"});
assert.match(box.innerHTML,/1 \/ 3/);
assert.equal(sheet(),"","nommer un médecin referme le parchemin");
click({disp:"close"});
assert.match(box.innerHTML,/Voir les blessés/);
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
assert.match(box.innerHTML,/<img class="dorm-vignette" src="assets\/dispensary\/level-5\.webp"/,"la vignette du dernier niveau (Idan, 2027-01-01)");
// Sous « Améliorer », ce que le niveau suivant apporte (camp-buildings.json), pas « Niveau N » (Idan, 2026-12-26).
assert.match(box.innerHTML,/<b>Améliorer le dispensaire<\/b><small>Blessures plus courtes<\/small>/);
console.log("Dispensaire : cinq fonds, mercenaires présents (blessés), pagination et nominations OK");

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
      locked:!!def.requiert&&next>levels[def.requiert],...(def.requiert?{requires:{code:def.requiert,name:row(def.requiert).nom,level:next}}:{})};
  },
  campBuildingEffects:()=>({fatigueRelief:levels.baths,manaBonus:5*levels.baths}),
  buildingPlaces:()=>1+Math.floor(levels[sauna]/2),schoolDayOf:()=>day,
  trainingRooms:()=>[{building:"baths",code:sauna,label:"Le Sauna",trains:"Réserve de mana",places:1+Math.floor(levels[sauna]/2)}],
  captainTraining:()=>sauna,
  // L'affectation (Idan, 2026-12-30) : m.trainingRoom ; un poste au camp refuse.
  trainingRoomOf:(c,m)=>m?.trainingRoom||null,roomAssignees:(c,code)=>company.roster.filter(m=>m.trainingRoom===code),
  roomPlacesUsed:(c,code)=>company.roster.filter(m=>m.trainingRoom===code).length,
  schoolEntryOf:(c,id)=>day.entries.find(e=>e.id===id)||null,
  canAssignTraining:(c,m)=>m.id===900?{ok:false,reason:"Il ne quitte pas son poste au camp."}:{ok:true}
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
    assert.match(box.innerHTML,/<img class="dorm-vignette" src="assets\/baths\/baths-5\.webp"/,"la vignette du dernier niveau");
    if(i<5) assert.match(box.innerHTML,/<small>Moins de fatigue, plus de mana<\/small>/,"Bains "+i+" : ce que le niveau apporte");
    assert.ok(box.innerHTML.includes("baths-"+i+".webp"));
    assert.equal(box.innerHTML.includes('data-disp="sauna"'),j>0);
    assert.match(box.innerHTML,/<b>Voir les fatigués<\/b><small>Aucun fatigué<\/small>/);
    if(!j){
      assert.doesNotMatch(box.innerHTML,/door-|bath-hit/);
      assert.match(box.innerHTML,/data-camp-build="baths_sauna"/);
      continue;
    }
    assert.ok(box.innerHTML.includes("door-"+j+".webp"));
    click({disp:"sauna"});
    assert.match(box.innerHTML,/is-entering/);
    assert.match(box.innerHTML,new RegExp("sauna-"+j+"[.]webp"));
    assert.match(box.innerHTML,/<img class="dorm-vignette" src="assets\/baths\/sauna-5\.webp"/,"la vignette du dernier niveau");
    if(j>=i&&j<5){
      assert.ok(box.innerHTML.includes("Bains chauds : niveau "+(j+1)+" requis"),"la condition, la même partout");
      assert.match(box.innerHTML,/dorm-cost is-short/);
    }
    // Ni ce que la salle entraîne, ni « Aujourd’hui au sauna » (Idan, 2026-12-25 : la version de la Salle de la Vie).
    assert.doesNotMatch(box.innerHTML,/Réserve de mana|Entraînement par la|Aujourd’hui au sauna/);
    assert.match(box.innerHTML,/data-presence-open="baths_sauna"[\s\S]*<b>À l’entraînement<\/b><small>Personne<\/small>/);
    assert.doesNotMatch(box.innerHTML,/data-captain-train=/,"le capitaine s'entraîne depuis le module");
    assert.equal(box.innerHTML.includes("Bains chauds : niveau"),j>=i&&j<5);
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
// Les fatigués : le même module, dix par page.
for(const n of [1,10,11,20,41]){
  fill(n);
  presence({presenceOpen:"baths"});
  assert.match(sheet(),/<h2 class="presence-titre">Les mercenaires fatigués<\/h2>/);
  assert.match(sheet(),/De meilleurs bains réduisent la fatigue et font récupérer plus de mana chaque jour\./);
  assert.equal(sheet().includes("<nav"),n>10);
  const seen=ids();
  for(let i=1;i<Math.ceil(n/10);i++){ presence({presenceStep:"1"}); seen.push(...ids()); }
  assert.deepEqual(seen,Array.from({length:n},(_,i)=>n-i));
  presence({presenceClose:""});
}
fill(2);
delete company.roster[0].recovery;
// Blessé : en pause. Fatigué, il s'entraîne (Idan, 2026-12-30 : « Fatigué nuit à ses carac en mission »).
company.roster[1].recovery={kind:"wounded",daysLeft:2};
for(const m of company.roster.slice(0,2)) m.trainingRoom=sauna;
day.entries=[{code:sauna,id:2,xp:4},{code:sauna,id:1,xp:7}];
click({disp:"sauna"});
assert.match(box.innerHTML,/<b>À l’entraînement<\/b><small>2 mercenaires<\/small>/);
presence({presenceOpen:"baths_sauna"});
// La salle d'entraînement : la jauge du Dortoir, ce qu'on y travaille, l'XP du jour ou « En pause » (blessé).
assert.match(sheet(),/<h2 class="presence-titre">À l’entraînement<\/h2>/);
assert.match(sheet(),/<div class="presence-jauge"><div class="dorm-places">[\s\S]*<strong>2 \/ 2 places<\/strong><span>0 place libre<\/span>/);
assert.match(sheet(),/L’entraînement permet de progresser en réserve de mana\./);
assert.match(sheet(),/data-busy data-bulle="[^"]+" data-character-id="2"[\s\S]*?<b>En pause<\/b>/);
assert.match(sheet(),/<b>\+7 XP par jour<\/b>/);
// L'affectation (Idan, 2026-12-30 : « on change le bouton pour les affecter et on peut les retirer ») : une croix sur chaque
// élève ; « Affecter » en bas du parchemin, grisé quand la salle est pleine.
assert.match(sheet(),/<button type="button" class="presence-retirer" data-training-remove="1" aria-label="Retirer Merc 0 de l’entraînement">×<\/button>/);
assert.match(sheet(),/<div class="presence-pied"><button type="button" class="cap-btn cap-btn--plein presence-affecter" data-training-pick="baths_sauna" disabled data-bulle="Plus de place\.">Affecter<\/button><\/div>/);
assert.doesNotMatch(sheet(),/S’entraîner personnellement/);
let removed;
context.removeTrainingOrder=id=>{removed=id;};
events.click({target:{closest:s=>s==="[data-training-remove]"?{dataset:{trainingRemove:"1"}}:null}});
assert.equal(removed,1);
// Une place libre : le registre de la compagnie, le capitaine d'abord ; une carte grisée dit pourquoi.
delete company.roster[1].trainingRoom;
company.roster.push({id:0,name:"Aldric"});
context.renderBuildingPage();
assert.match(sheet(),/data-training-pick="baths_sauna">Affecter<\/button>/);
events.click({target:{closest:s=>s==="[data-training-pick]"?{dataset:{trainingPick:sauna}}:null}});
assert.match(sheet(),/<h2 class="presence-titre">Affecter<\/h2>/);
assert.match(sheet(),/data-training-pick="" aria-label="Fermer">×/,"la croix revient aux élèves");
const picks=[...sheet().matchAll(/data-training-room="baths_sauna" data-training-assign="(\d+)"/g)].map(m=>Number(m[1]));
assert.deepEqual(picks,[0,2,900,901],"le capitaine d'abord ; pas celui qui y est déjà");
assert.match(sheet(),/data-training-assign="900" disabled data-bulle="Affecter Merc[^"]*|data-training-assign="900" disabled/);
assert.match(sheet(),/<em>Il ne quitte pas son poste au camp\.<\/em>/);
let assigned;
context.assignTrainingOrder=(id,code)=>{assigned=[id,code];};
events.click({target:{closest:s=>s==="[data-training-assign]"?{dataset:{trainingAssign:"0",trainingRoom:sauna}}:null}});
assert.deepEqual(assigned,[0,sauna]);
events.click({target:{closest:s=>s==="[data-training-pick]"?{dataset:{trainingPick:""}}:null}});
assert.match(sheet(),/<h2 class="presence-titre">À l’entraînement<\/h2>/);
presence({presenceClose:""});
context.openBuildingPage("dispensary");
assert.doesNotMatch(box.innerHTML,/bath-world/);
console.log("Bains : 25 raccords, chantier, sauna, mercenaires présents (fatigués, élèves) OK");
