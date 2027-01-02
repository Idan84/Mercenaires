"use strict";

// Bâtiments de soins (Idan, 2026-11-01) : Dispensaire (blessures −10 % par niveau, après le minimum de 7 jours) et Bains
// chauds (fatigue −1 jour par niveau, au moins 1 ; mana +5 % de la Réserve par jour et par niveau). À construire, puis
// 5 niveaux : niveau n = 300 × 1,6^(n−1) PO (Idan, 2026-12-24 : le nécessaire), plus du bois et de la pierre (40 % de l'or,
// du bois au début, de la pierre en montant), et 2 × n jours ; un chantier par bâtiment, en parallèle de celui du dortoir.
// Encarts dans Ma Compagnie (prototype-web/camp-buildings-ui.js).
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createGenerator}=require("../game-core/mercenary-generator.js");
const {createTavernRules}=require("../game-core/tavern.js");
const {createCampaignRules,serializeCampaign,restoreCampaign}=require("../game-core/campaign.js");
const {createCombatEngine}=require("../game-core/combat-engine.js");
const {createMagicRules}=require("../game-core/magic.js");

const ROOT=path.resolve(__dirname,"..");
const source=fs.readFileSync(path.join(ROOT,"prototype-web","reference-data.js"),"utf8");
const block=source.slice(source.indexOf("REFERENCE_FILES"),source.indexOf("};",source.indexOf("REFERENCE_FILES")));
const files=Object.fromEntries([...block.matchAll(/^\s*(\w+):\s*"([\w.-]+\.json)"/gm)].map(m=>[m[1],m[2]]));
assert.equal(files.campBuildings,"camp-buildings.json","le jeu charge les bâtiments de soins");
const reference=Object.fromEntries(Object.entries(files).map(([k,f])=>[k,JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference",f),"utf8"))]));
let seed=11;
const random=()=>((seed=(seed*16807)%2147483647)/2147483647);
const generator=createGenerator(reference,{random,nameGenerator:(people,id)=>people+" "+id});
const engine=createCombatEngine(reference,{});
const magic=createMagicRules({reference,combat:engine});
const rules=createCampaignRules({generator,tavern:createTavernRules({random:()=>0.999,reference}),reference,magic});
const captain=generator.createCaptain({id:1});
const state=rules.createCampaign({captain,squad:[2,3].map(id=>generator.createMercenary({id,captain}))});

// Données.
// (L'École de magie et ses salles suivent : tests/magic-school.test.js.)
const rows=reference.campBuildings.rows.slice(0,2);
assert.deepEqual(rows.map(r=>[r.code,r.nom,r.niveaux,r.prix_base,r.jours_base,r.requiert]),[["dispensary","Dispensaire",5,300,2,null],["baths","Bains chauds",5,300,2,null]]);
assert.deepEqual(rows.map(r=>[r.soins_par_niveau,r.fatigue_jours_par_niveau,r.mana_par_niveau]),[[0.1,0,0],[0,1,5]]);
assert.equal(reference.campBuildings.row_count,reference.campBuildings.rows.length);
assert.deepEqual(rules.campBuildingCodes().slice(0,2),["dispensary","baths"]);

// Barème : niveau n = 300 × 1,6^(n−1) PO, arrondi à 10, et 2 × n jours ; le bois, de 80 % à 20 % du bois et de la pierre.
const at=(code,level)=>{ state.company.camp.buildings={...state.company.camp.buildings,[code]:{level,construction:null}}; };
assert.equal(rules.buildingLevel(state,"dispensary"),0,"à construire");
const costs=[];
for(let n=1;n<=5;n++){ at("dispensary",n-1); costs.push(rules.nextBuildingLevel(state,"dispensary")); }
assert.deepEqual(costs.map(c=>[c.level,c.gold,c.days]),[[1,300,2],[2,480,4],[3,770,6],[4,1230,8],[5,1970,10]]);
assert.deepEqual(costs.map(c=>[c.wood,c.stone]),[[100,20],[120,70],[150,150],[170,320],[160,630]]);
at("dispensary",5);
assert.equal(rules.nextBuildingLevel(state,"dispensary"),null);
assert.deepEqual(rules.startBuilding(state,"dispensary"),{ok:false,reason:"Dispensaire : niveau maximal."});
state.company.camp.buildings={};

// Chantiers : l'or part au lancement ; un par bâtiment, en parallèle du dortoir.
state.company.gold=30000;
const day=state.day;
const started=rules.startBuilding(state,"dispensary");
assert.equal(started.ok,true);
assert.equal(state.company.gold,29700);
assert.deepEqual([state.company.wood,state.company.stone],[900,980],"le bois et la pierre aussi");
assert.deepEqual(started.construction,{kind:"building",code:"dispensary",name:"Dispensaire",level:1,gold:300,wood:100,stone:20,days:2,startDay:day,endDay:day+2});
assert.deepEqual(rules.startBuilding(state,"dispensary"),{ok:false,reason:"Un chantier est déjà en cours : Dispensaire."});
assert.equal(rules.startBuilding(state,"baths").ok,true,"les bains en même temps");
assert.equal(rules.startDormitoryExpansion(state).ok,true,"et le dortoir aussi");
state.company.gold=250;
state.company.camp.buildings.baths.construction=null;
assert.deepEqual(rules.startBuilding(state,"baths"),{ok:false,reason:"Pas assez d’or.",cost:{code:"baths",name:"Bains chauds",level:1,gold:300,wood:100,stone:20,days:2}});
assert.equal(state.company.gold,250);
// Des esclaves (Idan, 2026-12-24) : 450 PO, un jour.
state.company.gold=1000;
assert.equal(rules.startBuilding(state,"baths",{slaves:true}).construction.endDay,day+1);
assert.deepEqual([state.company.gold,state.company.camp.buildings.baths.construction.gold],[550,450]);
state.company.camp.buildings.baths.construction=null;
// Sauvegarde, puis le niveau arrive le matin du dernier jour.
const restored=restoreCampaign(serializeCampaign(state)).state;
assert.equal(restored.company.camp.buildings.dispensary.construction.endDay,day+2);
const reports=rules.advanceTime(state,2);
assert.deepEqual(reports.slice(0,1).map(r=>r.buildings),[[]]);
assert.deepEqual(reports[1].buildings,[{kind:"building",code:"dispensary",name:"Dispensaire",level:1}]);
assert.equal(rules.buildingLevel(state,"dispensary"),1);
assert.equal(rules.buildingWork(state,"dispensary"),null);

// Dispensaire : × (1 − 0,1 × niveau), après le minimum de 7 jours ; ce qui est en cours ne bouge pas.
const m=state.company.roster.find(x=>x.id!==state.company.captainId);
const wound=(level,days)=>{ at("dispensary",level); return rules.woundDaysFor(m,days,state); };
assert.deepEqual([7,27,48,60].map(d=>wound(0,d)),[7,27,48,60]);
assert.deepEqual([7,27,48,60].map(d=>wound(1,d)),[7,25,44,54]);
assert.deepEqual([7,27,48,60].map(d=>wound(3,d)),[5,19,34,42]);
assert.deepEqual([7,27,48,60].map(d=>wound(5,d)),[4,14,24,30]);
assert.equal(rules.campBuildingEffects(state).woundFactor,0.5);
// Bains chauds : −1 jour de fatigue par niveau, au moins 1 ; +5 % de mana par niveau.
const fatigue=(level,days)=>{ at("baths",level); return rules.fatigueDaysFor(days,state); };
assert.deepEqual([5,6,7].map(d=>fatigue(0,d)),[5,6,7]);
assert.deepEqual([5,6,7].map(d=>fatigue(2,d)),[3,4,5]);
assert.deepEqual([5,6,7].map(d=>fatigue(5,d)),[1,1,2]);
// Qualité du dortoir (Idan, 2026-11-08) : −10 % de jours de fatigue par niveau, arrondi au jour supérieur ; au niveau 10,
// plus de fatigue du tout ; puis les Bains chauds (−1 jour par niveau, au moins 1 jour).
const rested=(quality,baths,days)=>{ state.company.camp.dormitoryQuality=quality; return fatigue(baths,days); };
assert.deepEqual([1,3,5,7,10].map(d=>rested(1,0,d)),[1,3,5,7,9],"niveau 1 : −10 %, arrondi au jour supérieur");
assert.deepEqual([1,3,5,7,10].map(d=>rested(5,0,d)),[1,2,3,4,5],"niveau 5 : −50 %");
assert.deepEqual([1,3,5,7,10].map(d=>rested(9,0,d)),[1,1,1,1,1],"niveau 9 : −90 %");
assert.deepEqual([1,3,5,7,10].map(d=>rested(10,0,d)),[0,0,0,0,0],"niveau 10 : plus de fatigue");
assert.deepEqual([5,7,10].map(d=>rested(3,2,d)),[2,3,5],"niveau 3 puis Bains 2 : ⌈7 × 0,7⌉ − 2 = 3");
assert.deepEqual([5,7,10].map(d=>rested(10,5,d)),[0,0,0],"niveau 10 : rien à retrancher");
assert.equal(rules.dormitoryFatigueCut(state),100);
// Nos animaux ne dorment pas au dortoir : les Bains seulement.
assert.equal(rules.fatigueDaysFor(7,state,{dormitory:false}),2);
state.company.camp.dormitoryQuality=0;
// Le bilan de fin de mission et l'historique : les jours au camp, pas les jours bruts (recoveryDaysFor).
at("dispensary",5); at("baths",2); state.company.camp.dormitoryQuality=3;
assert.equal(rules.recoveryDaysFor(state,m,{wounded:true,woundDays:27}),14,"blessé 27 j : 14 j au Dispensaire 5");
assert.equal(rules.recoveryDaysFor(state,m,{wounded:false,fatigueDays:7}),3,"fatigué 7 j : 3 j (dortoir 3, Bains 2)");
assert.equal(rules.recoveryDaysFor(state,m,{dead:true}),0);
rules.applyMissionAftermath(state,{results:[{id:m.id,dead:false,wounded:false,fatigueDays:7}]});
assert.equal(m.recovery.daysLeft,3);
assert.equal(m.history.log.filter(e=>e.kind==="mission").at(-1).days,3,"l'historique note la fatigue au camp");
delete m.recovery;
at("baths",5);
assert.equal(rules.campBuildingEffects(state).manaBonus,25);
const mage={...m,mana:0};
const plain=magic.rechargeMana({...mage}).gained,warm=magic.rechargeMana({...mage},{bonusPercent:25}).gained;
const max=magic.manaMax({character:mage,activeSet:1});
assert.ok(warm>plain||warm===max,"plus de mana avec les bains");
// La recharge du matin au camp passe par les bains.
for(const x of state.company.roster) x.mana=0;
at("baths",0); const low=rules.advanceTime(state,1)[0].mana.reduce((s,x)=>s+x.gained,0);
for(const x of state.company.roster) x.mana=0;
at("baths",5); const high=rules.advanceTime(state,1)[0].mana.reduce((s,x)=>s+x.gained,0);
assert.ok(high>low,"recharge du camp : "+low+" → "+high);

// Interface : un encart par bâtiment dans Ma Compagnie.
const elements={};
const $=id=>elements[id]||(elements[id]={innerHTML:""});
const fmt=value=>String(Math.round(Number(value)||0)).replace(/\B(?=(\d{3})+(?!\d))/g," ");
const esc=value=>String(value??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
const log=[];
const game={campaign:rules.createCampaign({captain,squad:[]})};
const js=fs.readFileSync(path.join(ROOT,"prototype-web","camp-buildings-ui.js"),"utf8");
const documentStub={baseURI:"https://jeu.test/",body:{style:{setProperty:()=>{}}}};
// Le template des parchemins (parchemin-ui.js) : le Dortoir, affiché avec les bâtiments, en est une page.
game.referenceData={...game.referenceData,parchemins:require("../data/reference/parchemins.json")};
let uiRef=null;
globalThis.parcheminUi=new Function("game","campaignRules","esc","fmt","campDays","slavesToggle",
  fs.readFileSync(path.join(ROOT,"prototype-web","parchemin-ui.js"),"utf8")+"\nreturn parcheminUi;")(game,()=>rules,esc,fmt,(...a)=>uiRef.campDays(...a),(...a)=>uiRef.slavesToggle(...a));
const ui=new Function("game","$","fmt","esc","campaignRules","dormitoryPlacesText","tavernLog","saveGame","renderGame","document",
  js+"\nreturn {renderCampBuildings,buildCampBuilding,logCampBuildings,campBuildingCard,captainTrainingButton,campDays,chooseConstructionList,slavesToggle};")(
  game,$,fmt,esc,()=>rules,places=>String(places),(message,kind)=>log.push({message,kind}),()=>{},()=>{},documentStub);
uiRef=ui;
// La gestion d'un bâtiment passe par sa page (Idan, 2026-12-01) : ses encarts (l'encart de chaque bâtiment, ses salles
// dedans, et le choix du capitaine) sont ceux des pages de bâtiment.
const pages=()=>rules.campBuildingCodes().map(code=>ui.campBuildingCard(game.campaign,code)).join("");
const company=pages,construction=()=>elements["camp-buildings"].innerHTML;
game.campaign.company.gold=10000;
ui.renderCampBuildings();
// Construction en parchemin (Idan, 2026-12-31) : la liste « Bâtiments à construire », une ligne par bâtiment : son nom,
// ce que le niveau apporte, son prix ; un clic lance le chantier.
const liste=()=>elements["construction-list"].innerHTML;
assert.match(construction(),/data-construction-list="build" aria-pressed="false">[\s\S]*?<small>\d+ bâtiments<\/small>/);
ui.chooseConstructionList("build");
assert.match(liste(),/<article class="construction-carte"><img class="construction-image" src="assets\/dispensary\/level-5\.webp"[^>]*><div class="construction-texte"><h3>Dispensaire<\/h3><p>Blessures plus courtes<\/p><\/div><div class="construction-prix"><span class="dorm-costs">[\s\S]*?alt="">300<span class="sr-only"> PO[\s\S]*?<button type="button" class="cap-btn cap-btn--plein construction-bouton" data-camp-build="dispensary">Construire<\/button>/);
// L'image de chaque lieu à son dernier niveau (camp-buildings.json, image_construction) : toutes présentes.
for(const row of reference.campBuildings.rows) if(row.image_construction) assert.ok(fs.existsSync(path.join(ROOT,"prototype-web",row.image_construction)),row.image_construction);
assert.doesNotMatch(liste(),/building-info/,"la gestion passe par la page du bâtiment");
assert.match(company(),/<strong data-bulle="On y recoud[^"]*">Dispensaire<\/strong><span>À construire<\/span>/);
assert.match(company(),/data-camp-build="dispensary">Construire<\/button>\s*<span class="building-cost">300 PO · 100 bois · 20 pierre · 2 jours<\/span>/);
assert.match(company(),/<strong data-bulle="Vapeur[^"]*">Bains chauds<\/strong><span>À construire<\/span>/);
ui.buildCampBuilding("dispensary");
assert.deepEqual(log.at(-1),{message:"Construction lancée : Dispensaire (niveau 1), 300 PO, 100 bois, 20 pierre, prêt dans 2 jours.",kind:"gear"});
ui.renderCampBuildings();
assert.match(company(),/Dispensaire<\/strong><span>À construire<\/span><\/div>\s*<span class="building-work">Chantier en cours : niveau 1, prêt dans 2 jours\.<\/span>/);
assert.match(liste(),/<h3>Dispensaire<\/h3><p>En chantier : niveau 1, prêt dans 2 jours<\/p><\/div><div class="construction-prix"><\/div><button type="button" class="cap-btn cap-btn--plein construction-bouton" data-camp-build="dispensary" disabled>/,"le chantier, dans la liste");
game.campaign.company.camp.buildings={dispensary:{level:2,construction:null},baths:{level:3,construction:null}};
game.campaign.company.gold=100;
ui.renderCampBuildings();
assert.match(company(),/Dispensaire<\/strong><span>Niveau 2 · blessures −20 %<\/span>/);
// Les lignes d'effet des données (camp-buildings.json, effets_niveau), les mêmes que sur le parchemin (audit, Idan,
// 2026-12-27).
assert.match(company(),/Bains chauds<\/strong><span>Niveau 3 · fatigue réduite de 3 jours · mana récupéré par jour \+15 %<\/span>/);
assert.match(company(),/data-camp-build="baths" disabled>Améliorer : niveau 4<\/button>\s*<span class="building-cost"><span class="camp-amount is-short">1 230<\/span> PO · 170 bois · 320 pierre · 8 jours<\/span>/,
  "ce qui manque, en rouge (Chatty, 2026-12-24 : plus de « pas assez d’or »)");
game.campaign.company.gold=10000;game.campaign.company.stone=300;
ui.renderCampBuildings();
assert.match(company(),/data-camp-build="baths" disabled>Améliorer : niveau 4<\/button>\s*<span class="building-cost">1 230 PO · 170 bois · <span class="camp-amount is-short">320<\/span> pierre · 8 jours<\/span>/);
ui.logCampBuildings([{kind:"building",code:"baths",name:"Bains chauds",level:3}]);
assert.deepEqual(log.at(-1),{message:"Bains chauds : niveau 3 terminé (fatigue réduite de 3 jours · mana récupéré par jour +15 %).",kind:"turn"});
const news=fs.readFileSync(path.join(ROOT,"prototype-web","day-news-ui.js"),"utf8");
// Avec la blague « Big Mac » (Idan, 2027-01-01 ; tests/build-joke.test.js) et le lieu pour ses vignettes.
assert.match(news,/for\(const b of report\.buildings\|\|\[\]\) entries\.push\(\{tone:"good",icon:"build",text:b\.name\+" niveau "\+fmt\(b\.level\),/);
console.log("Dispensaire et Bains chauds : barème, chantiers, blessures, fatigue, mana, Ma Compagnie — OK");
