"use strict";

// École de magie (Idan, 2026-11-01) : à construire, puis 10 niveaux ; une salle par école de magie, 10 niveaux, au plus
// au niveau atteint par l'École (le niveau en chantier ne compte pas). Même barème que les autres bâtiments du camp
// (Idan, 2026-12-24 : niveau n = prix_base × 1,6^(n−1) PO, 1 000 pour l'École, le savoir, la moitié pour une salle ; du
// bois et de la pierre en plus ; 2 × n jours), un chantier par bâtiment et par salle. Pas encore d'effet.
// Encart dans Ma Compagnie, les salles dedans (prototype-web/camp-buildings-ui.js). Doc 11 §7.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createGenerator}=require("../game-core/mercenary-generator.js");
const {createTavernRules}=require("../game-core/tavern.js");
const {createCampaignRules,serializeCampaign,restoreCampaign}=require("../game-core/campaign.js");

const ROOT=path.resolve(__dirname,"..");
const source=fs.readFileSync(path.join(ROOT,"prototype-web","reference-data.js"),"utf8");
const block=source.slice(source.indexOf("REFERENCE_FILES"),source.indexOf("};",source.indexOf("REFERENCE_FILES")));
const files=Object.fromEntries([...block.matchAll(/^\s*(\w+):\s*"([\w.-]+\.json)"/gm)].map(m=>[m[1],m[2]]));
const reference=Object.fromEntries(Object.entries(files).map(([k,f])=>[k,JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference",f),"utf8"))]));
let seed=5;
const random=()=>((seed=(seed*16807)%2147483647)/2147483647);
const generator=createGenerator(reference,{random,nameGenerator:(people,id)=>people+" "+id});
const rules=createCampaignRules({generator,tavern:createTavernRules({random:()=>0.999,reference}),reference});
const captain=generator.createCaptain({id:1});
const state=rules.createCampaign({captain,squad:[2,3].map(id=>generator.createMercenary({id,captain}))});

// Données : l'École, puis une salle par école de magie (les neuf de skills.json).
const rows=reference.campBuildings.rows;
const school=rows.find(r=>r.code==="magic_school");
assert.deepEqual([school.nom,school.niveaux,school.prix_base,school.jours_base,school.requiert],["École de magie",10,1000,2,null]);
const rooms=rows.filter(r=>r.requiert==="magic_school"&&r.ecole);
// Et la Salle du Bâton (Idan, 2026-11-04 : « On va mettre l'entraînement aux bâtons dans l'école de magie »).
const staff=rows.find(r=>r.code==="magic_room_staff");
assert.deepEqual([staff.nom,staff.requiert,staff.ecole,staff.entraine],["Salle du Bâton","magic_school",null,"Bâtons"]);
const schools=reference.skills.rows.filter(r=>r.domaine==="Magie"&&r.ecoles_opposees).map(r=>r.nom);
assert.equal(schools.length,9);
assert.deepEqual(rooms.map(r=>r.ecole).sort(),[...schools].sort(),"une salle par école de magie");
assert.deepEqual(rooms.map(r=>r.nom),["Salle du Feu","Salle de l’Eau","Salle de la Foudre","Salle de la Vie","Salle de la Nécromancie",
  "Salle de l’Illusion","Salle de l’Invocation","Salle de la Transmutation","Salle de la Télékinésie"]);
for(const r of rooms) assert.deepEqual([r.niveaux,r.prix_base,r.jours_base,r.soins_par_niveau,r.fatigue_jours_par_niveau,r.mana_par_niveau],[10,500,2,0,0,0],r.nom);
for(const r of rows) assert.deepEqual(Object.keys(r),reference.campBuildings.columns.map(c=>c.key),r.code+" : toutes les colonnes");
assert.equal(reference.campBuildings.row_count,rows.length);
assert.deepEqual(rules.campRoomCodes("magic_school"),[...rooms.map(r=>r.code),"magic_room_staff"]);
assert.deepEqual(rules.campRoomCodes("dispensary"),[]);

// Barème de l'École : 1 000 × 1,6^(n−1) PO (arrondi à 10), le bois et la pierre (40 % de l'or, de 80 % à 20 % de bois), et
// 2 × n jours, jusqu'au niveau 10.
const at=(code,level)=>{ state.company.camp.buildings={...state.company.camp.buildings,[code]:{level,construction:null}}; };
const costs=[];
for(let n=1;n<=10;n++){ at("magic_school",n-1); costs.push(rules.nextBuildingLevel(state,"magic_school")); }
assert.deepEqual(costs.map(c=>[c.level,c.gold,c.wood,c.stone,c.days]),[[1,1000,320,80,2],[2,1600,470,170,4],[3,2560,680,340,6],
  [4,4100,980,660,8],[5,6550,1400,1220,10],[6,10490,1960,2240,12],[7,16780,2680,4030,14],[8,26840,3580,7160,16],
  [9,42950,4580,12600,18],[10,68720,5500,21990,20]]);
assert.equal(costs[0].requires,undefined,"l'École ne dépend de rien");
at("magic_school",10);
assert.equal(rules.nextBuildingLevel(state,"magic_school"),null);

// Une salle monte au plus jusqu'au niveau de l'École.
state.company.camp.buildings={};
state.company.gold=1e6;state.company.wood=1e6;state.company.stone=1e6;
assert.deepEqual(rules.nextBuildingLevel(state,"magic_room_fire"),
  {code:"magic_room_fire",name:"Salle du Feu",level:1,gold:500,wood:160,stone:40,days:2,requires:{code:"magic_school",name:"École de magie",level:1},locked:true});
assert.deepEqual(rules.startBuilding(state,"magic_room_fire"),{ok:false,reason:"Salle du Feu : il faut d’abord École de magie au niveau 1.",
  cost:rules.nextBuildingLevel(state,"magic_room_fire")});
assert.equal(state.company.gold,1e6,"rien n'est payé");
// L'École en chantier ne compte pas encore.
const day=state.day;
assert.equal(rules.startBuilding(state,"magic_school").ok,true);
assert.equal(rules.nextBuildingLevel(state,"magic_room_fire").locked,true);
rules.advanceTime(state,2);
assert.equal(rules.buildingLevel(state,"magic_school"),1);
assert.equal(rules.nextBuildingLevel(state,"magic_room_fire").locked,false);
// Une salle à la fois (Idan, 2026-12-26 : « on ne peut construire qu'une salle à la fois, comme le dortoir »), en
// parallèle de l'École ; le chantier ne garde ni requires, ni locked, ni busy.
const gold=state.company.gold;
const fire=rules.startBuilding(state,"magic_room_fire");
assert.deepEqual(fire,{ok:true,construction:{kind:"building",code:"magic_room_fire",name:"Salle du Feu",level:1,gold:500,wood:160,stone:40,days:2,startDay:day+2,endDay:day+4}});
assert.deepEqual(rules.roomInWork(state,"magic_school"),{code:"magic_room_fire",name:"Salle du Feu",construction:fire.construction});
assert.deepEqual(rules.nextBuildingLevel(state,"magic_room_water").busy,{code:"magic_room_fire",name:"Salle du Feu"});
assert.equal(rules.nextBuildingLevel(state,"magic_room_fire").busy,undefined,"pas pour elle-même");
assert.deepEqual(rules.startBuilding(state,"magic_room_water"),{ok:false,reason:"Une salle est déjà en chantier : Salle du Feu."});
assert.equal(rules.startBuilding(state,"magic_school").ok,true,"l'École monte en même temps");
assert.equal(rules.nextBuildingLevel(state,"ludus_force").busy,undefined,"un autre bâtiment ne compte pas");
assert.equal(state.company.gold,gold-500-1600);
assert.deepEqual(rules.startBuilding(state,"magic_room_fire"),{ok:false,reason:"Un chantier est déjà en cours : Salle du Feu."});
const restored=restoreCampaign(serializeCampaign(state)).state;
assert.equal(restored.company.camp.buildings.magic_room_fire.construction.endDay,day+4);
const reports=rules.advanceTime(state,2);
assert.deepEqual(reports[1].buildings.map(b=>[b.code,b.level]),[["magic_room_fire",1]]);
assert.equal(rules.roomInWork(state,"magic_school"),null,"la salle finie, une autre peut commencer");
// Salle au niveau de l'École : bloquée jusqu'à ce que l'École monte.
assert.equal(rules.buildingLevel(state,"magic_school"),1);
assert.equal(rules.nextBuildingLevel(state,"magic_room_fire").locked,true);
assert.equal(rules.startBuilding(state,"magic_room_fire").reason,"Salle du Feu : il faut d’abord École de magie au niveau 2.");
rules.advanceTime(state,2);
assert.equal(rules.buildingLevel(state,"magic_school"),2);
assert.deepEqual(rules.nextBuildingLevel(state,"magic_room_fire"),
  {code:"magic_room_fire",name:"Salle du Feu",level:2,gold:800,wood:230,stone:90,days:4,requires:{code:"magic_school",name:"École de magie",level:2},locked:false});
at("magic_school",10); at("magic_room_fire",10);
assert.equal(rules.nextBuildingLevel(state,"magic_room_fire"),null,"niveau 10 au plus");
// Places (Idan, 2026-12-30 : « Le gain de niveau ne donne pas +1 place, mais +n places (n étant le niveau) ») : 1 + 2 +
// … + niveau, pour l'École (salle généraliste) comme pour chaque salle ; 550 places quand tout est au niveau 10.
assert.equal(school.places,true);
for(const r of rooms) assert.equal(r.places,true,r.nom);
// Ludus, Académie de la survie, Cercle des Fines Lames (Idan, 2026-11-03) : les places viendront avec leur entraînement.
// La Grange du dresseur et ses Écuries (Idan, 2026-11-07) : des places pour les montures (places_par_niveau), pas pour des élèves.
// Les ateliers du Village (Idan, 2026-12-30) : sans prix, ou avec leur métier (lumber.js), sans salle d'entraînement.
for(const r of rows.filter(r=>!r.places)) assert.ok(["dispensary","baths","pleasure_palace","dungeon","trainer_barn","trainer_stables","trainer_kennel","canteen","cellar"].includes(r.code)||r.entraine||r.prix_base==null||r.metier,r.code);
const places=[];
for(let n=0;n<=10;n++){ at("magic_room_water",n); places.push(rules.buildingPlaces(state,"magic_room_water")); }
assert.deepEqual(places,[0,1,3,6,10,15,21,28,36,45,55]);
assert.deepEqual([0,1,2,3,10].map(rules.placesAt),[0,1,3,6,55],"la règle de tous les lieux");
assert.equal(rules.buildingPlaces(state,"dispensary"),0);
for(const code of ["magic_school",...rooms.map(r=>r.code)]) at(code,10);
assert.equal(["magic_school",...rooms.map(r=>r.code)].reduce((sum,code)=>sum+rules.buildingPlaces(state,code),0),550);
// Pas encore d'effet : les bâtiments de soins ne bougent pas.
assert.deepEqual(rules.campBuildingEffects(state),{woundFactor:1,medicFactor:1,fatigueRelief:0,manaBonus:0,bodyguardPay:0,stablePlaces:0,kennelPlaces:0,greenhousePlaces:0,wallowPlaces:0,watchtowerSpot:0});

// Interface : l'encart de l'École dans Ma Compagnie, ses salles dedans une fois construite.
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
globalThis.parcheminUi=new Function("game","campaignRules","esc","fmt","slavesToggle",
  fs.readFileSync(path.join(ROOT,"prototype-web","parchemin-ui.js"),"utf8")+"\nreturn parcheminUi;")(game,()=>rules,esc,fmt,(...a)=>uiRef.slavesToggle(...a));
const ui=new Function("game","$","fmt","esc","campaignRules","dormitoryPlacesText","tavernLog","saveGame","renderGame","document",
  js+"\nreturn {renderCampBuildings,buildCampBuilding,logCampBuildings,campBuildingCard,captainTrainingButton,chooseConstructionList,constructionListEntries,slavesToggle};")(
  game,$,fmt,esc,()=>rules,places=>String(places),(message,kind)=>log.push({message,kind}),()=>{},()=>{},documentStub);
uiRef=ui;
// La gestion d'un bâtiment passe par sa page (Idan, 2026-12-01) : ses encarts (l'encart de chaque bâtiment, ses salles
// dedans, et le choix du capitaine) sont ceux des pages de bâtiment.
const pages=()=>rules.campBuildingCodes().map(code=>ui.campBuildingCard(game.campaign,code)).join("");
const company=pages;
game.campaign.company.gold=10000;
ui.renderCampBuildings();
assert.match(company(),/<strong data-bulle="Grimoires[^"]*">École de magie<\/strong><span>À construire<\/span>/);
assert.match(company(),/data-camp-build="magic_school">Construire<\/button>\s*<span class="building-cost">1 000 PO · 320 bois · 80 pierre · 2 jours<\/span>/);
assert.doesNotMatch(company(),/Salle du Feu/,"pas de salle avant l'École");
// Construction en parchemin (Idan, 2026-12-31) : les bâtiments à construire (le Dortoir, la Cabane et la Guilde sont là
// dès le début ; les ateliers du Village sont à construire, Idan, 2027-01-01 : « On va remettre au niveau 0 toutes les
// salles sauf la cabane et la guilde ») ; les salles de la Taverne avec les salles, aucune autre avant son bâtiment.
assert.deepEqual(ui.constructionListEntries(game.campaign,"build").map(e=>e.code),["dispensary","baths","magic_school","ludus",
  "survival_academy","blade_circle","watchtower","alchemy_lab","terror_cave","pleasure_palace","dungeon","trainer_barn",
  "cabinetmaker","blacksmith","pyrotechnist","tailor","enchanter","jeweler","tanner"]);
assert.deepEqual(ui.constructionListEntries(game.campaign,"rooms").map(e=>[e.code,e.group]),[["canteen","Taverne"],["cellar","Taverne"]]);
ui.buildCampBuilding("magic_room_fire");
assert.deepEqual(log.at(-1),{message:"Salle du Feu : il faut d’abord École de magie au niveau 1.",kind:"bad"});
game.campaign.company.camp.buildings={magic_school:{level:2,construction:null},magic_room_fire:{level:2,construction:null},
  magic_room_water:{level:1,construction:{kind:"building",code:"magic_room_water",name:"Salle de l’Eau",level:2,gold:4000,days:8,startDay:1,endDay:game.campaign.day+3}}};
ui.renderCampBuildings();
// Ses salles : à construire, sous le nom de l'École ; celles qui sont bâties, à améliorer, une à la fois.
assert.ok(ui.constructionListEntries(game.campaign,"rooms").some(e=>e.code==="magic_room_lightning"&&e.group==="École de magie"));
assert.deepEqual(ui.constructionListEntries(game.campaign,"room_upgrade").map(e=>e.code),["magic_room_fire","magic_room_water"]);
ui.chooseConstructionList("room_upgrade");
// Les salles par bâtiment (Idan, 2026-12-31 : « un mini menu à onglet ») : l'onglet de l'École, ses salles en grand.
assert.match(elements["construction-list"].innerHTML,/<nav class="construction-onglets" aria-label="Bâtiments"><button type="button" data-construction-tab="École de magie" aria-pressed="true">École de magie<\/button><\/nav>/);
assert.match(elements["construction-list"].innerHTML,/src="assets\/magic-school\/interiors\/Feu-10\.webp"[^>]*><div class="construction-texte"><h3>Salle du Feu<\/h3><p>École de magie : niveau 3 requis<\/p>[\s\S]*?data-camp-build="magic_room_fire" disabled>Améliorer<\/button>[\s\S]*?<h3>Salle de l’Eau<\/h3><p>En chantier : niveau 2, prêt dans 3 jours<\/p>/);
// Pas assez de bois (1 000 au départ, Idan, 2026-12-30) : grisé, le montant en rouge.
game.campaign.company.wood=500;
ui.chooseConstructionList("upgrade");
assert.match(elements["construction-list"].innerHTML,/<h3>École de magie<\/h3><p>Niveau 3 · \+3 places · Progrès plus rapides<\/p><\/div><div class="construction-prix">[^]*?dorm-cost--wood is-short[^]*?data-camp-build="magic_school" disabled>Améliorer<\/button>/);
ui.chooseConstructionList(null);
// Ses salles bâties restent sur son parchemin : un état, pas un effet du niveau (parchemin-ui.js, effectLines).
assert.match(company(),/École de magie<\/strong><span>Niveau 2 · 3 places<\/span>/);
assert.equal((company().match(/class="building-room /g)||[]).length,10,"les neuf salles des écoles et la Salle du Bâton");
assert.match(company(),/<strong data-bulle="Elle monte au plus jusqu’au niveau de l’École de magie\.">Salle du Feu<\/strong><span>Niveau 2 · 3 places<\/span><\/div>\s*<div class="building-action"><button type="button" class="primary" data-camp-build="magic_room_fire" disabled>Améliorer : niveau 3<\/button>\s*<span class="building-cost">1 280 PO · 340 bois · 170 pierre · 6 jours · École de magie niveau 3 requise<\/span>/);
assert.match(company(),/Salle de l’Eau<\/strong><span>Niveau 1 · 1 place<\/span><\/div>\s*<span class="building-work">Chantier en cours : niveau 2, prêt dans 3 jours\.<\/span>/);
// Une salle à la fois : la Salle de l’Eau en chantier, la Salle de la Foudre attend.
assert.match(company(),/Salle de la Foudre<\/strong><span>À construire<\/span><\/div>\s*<div class="building-action"><button type="button" class="primary" data-camp-build="magic_room_lightning" disabled>Construire<\/button>\s*<span class="building-cost">500 PO · 160 bois · 40 pierre · 2 jours · Salle de l’Eau en chantier<\/span>/);
ui.buildCampBuilding("magic_room_lightning");
assert.deepEqual(log.at(-1),{message:"Une salle est déjà en chantier : Salle de l’Eau.",kind:"bad"});
game.campaign.company.camp.buildings.magic_room_water.construction=null;
assert.match(company(),/data-camp-build="magic_room_lightning">Construire<\/button>\s*<span class="building-cost">500 PO · 160 bois · 40 pierre · 2 jours<\/span>/);
ui.buildCampBuilding("magic_room_lightning");
assert.deepEqual(log.at(-1),{message:"Construction lancée : Salle de la Foudre (niveau 1), 500 PO, 160 bois, 40 pierre, prêt dans 2 jours.",kind:"gear"});
ui.logCampBuildings([{kind:"building",code:"magic_room_lightning",name:"Salle de la Foudre",level:1},{kind:"building",code:"magic_school",name:"École de magie",level:3}]);
assert.deepEqual(log.slice(-2).map(l=>l.message),["Salle de la Foudre : niveau 1 terminé.","École de magie : niveau 3 terminé."]);
console.log("École de magie : 10 niveaux, 9 salles au plus au niveau de l'École, chantiers, Ma Compagnie — OK");
