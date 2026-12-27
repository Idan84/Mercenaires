"use strict";
// node tests/barn-ui.test.js
// La Grange du dresseur (Idan, 2026-12-26 : « On fait l'équivalent de la bibliothèque de l'école de Magie avec les
// avatars des montures, puis on choisit un mercenaire. Pour les salles de la grange, on fait comme les salles des
// écoles ») : la ligne Montures du hall, le registre des montures sans cavalier, « Proposer à… », le raccourci des salles.
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const web=path.join(__dirname,"../prototype-web");
const rows=require("../data/reference/camp-buildings.json").rows;
const levels={trainer_barn:2,trainer_stables:1,trainer_kennel:1},classes={},events={};
const box={innerHTML:"",classList:{toggle(key,on){classes[key]=on;},contains:key=>Boolean(classes[key])},
  style:{setProperty(key,value){this[key]=value;}},
  addEventListener(type,fn){events[type]=fn;},querySelector(){return null;}};
const rules={
  expeditionOf:()=>null,campBuildingRow:code=>rows.find(r=>r.code===code),campBuildingCodes:()=>rows.map(r=>r.code),
  buildingLevel:(c,key)=>levels[key]||0,buildingWork:()=>null,campBuildingEffects:()=>({}),
  buildingPlaces:(c,key)=>levels[key]?2*levels[key]:0,buildingPlacesAt:(key,level)=>2*level,
  trainingRooms:()=>[],captainTraining:()=>null,roomInWork:()=>null,
  nextBuildingLevel:(c,key)=>({level:(levels[key]||0)+1,gold:100,days:2,locked:false,requires:{name:"Grange"}})
};
// Les montures de l'Intendance : deux Équidés (l'un sans avatar), un Canidé ; une monture à vendre ne compte pas.
const SHEETS={destrier:{espece:"Équidés"},licorne:{espece:"Équidés"},loup:{espece:"Canidés"}};
const mount=(id,code,name,petName,avatar)=>({id,itemType:"mount",mountCode:code,name,petName,avatar});
const stock=[mount("m1","destrier","Destrier","Comète","a1"),mount("m2","licorne","Licorne","Clarté",null),mount("m3","loup","Loup","Saignée","a3"),
  {...mount("m4","destrier","Destrier","Vendu","a4"),forSale:true},{id:"x",itemType:"manual",name:"Manuel"}];
const roster=[{id:"r1",name:"Ragash",skills:{animal:{Équidés:20,Canidés:50}}},{id:"r2",name:"Thurka",skills:{animal:{Équidés:39}}},
  {id:"r3",name:"Goruk",skills:{animal:{Équidés:30}},busy:true}];
const game={campaign:{day:1,company:{gold:500,wood:500,stone:500,roster,stock}},
  referenceData:{characterSheetCopy:{discussion:{postes:{}}},parchemins:require("../data/reference/parchemins.json")}};
const deals=[];
const stable={isMount:i=>i.itemType==="mount",sheetOf:i=>SHEETS[i.mountCode]||null,avatarOf:i=>i.avatar?{carre:"media/"+i.avatar+".webp"}:null,
  upkeepOf:i=>i.mountCode==="licorne"?30:10};
const ctx=vm.createContext({game,campaignRules:()=>rules,esc:String,fmt:String,openCampScene(){},pageWheel:fn=>fn,
  MercenairesCampPosts:{postOf:()=>null},MercenairesSchoolDirector:{POSTS:[]},
  $:id=>id==="building-view"?box:null,stockGroups:()=>[],renderStockTile:String,
  stableRules:()=>stable,mountName:i=>i.petName||i.name,renderAvatar:m=>`<i data-avatar="${m.id}"></i>`,
  mountOfferOdds:(c,m,i)=>({label:"à apprivoiser : "+m.name+" "+i.id}),
  dealRules:()=>({INVENTORY:"inventory",canDeal:(c,m)=>m.busy?{ok:false,reason:"Il est en mission."}:{ok:true}}),
  runDeal:args=>deals.push(args)});
const run=source=>vm.runInContext(source,ctx);
for(const file of ["camp-buildings-ui","parchemin-ui","dispensary-ui","training-building-ui","barn-ui"]) run(fs.readFileSync(path.join(web,file+".js"),"utf8"));
ctx.currentSchoolDirector=()=>null;
run('trainingBuildingUi.bind($("building-view"));barnUi.bind($("building-view"))');
assert.match(fs.readFileSync(path.join(web,"index.html"),"utf8"),/<script src="training-building-ui\.js"><\/script>\s*<script src="barn-ui\.js"><\/script>/);
// Un clic sur un élément marqué d'attributs data-* (son dataset).
const click=attrs=>events.click({stopPropagation(){},target:{closest:()=>({disabled:false,dataset:attrs})}});

// Le hall : « Compagnons animaux » (Idan, 2026-12-27 : « On remplace Monture par compagnon animal ») et ceux de
// l'Intendance (sans celui à vendre), la case d'attente pour picto.
run('openBuildingPage("trainer_barn")');
assert.equal(classes["training-building"],true,"la Grange est au gabarit (page « grange »)");
let html=box.innerHTML;
assert.match(html,/data-barn-mounts="" aria-pressed="false"[^>]*>\s*<span class="dorm-row-icon"><span class="image-attente"[^>]*><\/span><\/span>\s*<span class="dorm-row-text"><b>Compagnons animaux<\/b><small>3 à l’Intendance<\/small>/);
assert.doesNotMatch(html,/plans ledger/,"le registre fermé");
// Le registre : l'avatar de chaque monture (la case d'attente sans avatar), son nom, sa famille, son entretien.
click({barnMounts:""});
html=box.innerHTML;
assert.match(html,/<section class="dorm-sheet plans ledger"[^>]*>[\s\S]*?<h2 id="plans-title">Compagnons animaux<\/h2><\/header>/);
assert.match(html,/<img class="barn-avatar" src="media\/a1\.webp" alt=""><div><strong>Comète<\/strong>\s*<em>Destrier · Équidés<\/em><\/div>\s*<span>10 PO par jour<\/span>\s*<button type="button" class="cap-btn" data-barn-offer="m1">Proposer à…<\/button>/);
assert.match(html,/<span class="image-attente barn-avatar" aria-hidden="true"><\/span><div><strong>Clarté<\/strong>/,"sans avatar : la case d'attente");
assert.match(html,/Saignée/);
assert.doesNotMatch(html,/Vendu|Manuel/,"ni la monture à vendre ni les autres objets");
// « Proposer à… » : par niveau décroissant dans la famille ; celui qui ne peut rien recevoir, grisé avec la raison.
click({barnOffer:"m1"});
html=box.innerHTML;
assert.match(html,/<h2>Proposer « Comète »<\/h2>Par niveau décroissant en Équidés/);
const order=[...html.matchAll(/data-barn-give="(\w+)"/g)].map(m=>m[1]);
assert.deepEqual(order,["r2","r3","r1"],"Équidés 39, 30, 20");
assert.match(html,/data-barn-give="r2"[^>]*>[\s\S]*?<em>à apprivoiser : Thurka m1<\/em><b>Équidés 39<\/b>/,"sa chance d'un jour");
assert.match(html,/data-barn-give="r3" disabled[^>]*>[\s\S]*?<em>Il est en mission\.<\/em>/);
// Échap : de la liste au registre, puis au parchemin.
assert.equal(run("trainingBuildingUi.back()"),true);
assert.match(box.innerHTML,/Compagnons animaux<\/h2>/);
assert.equal(run("trainingBuildingUi.back()"),true);
assert.doesNotMatch(box.innerHTML,/plans ledger/);
assert.equal(run("trainingBuildingUi.back()"),false,"plus rien à fermer");
// Proposer : la monture lui est proposée comme à l'Intendance (deal-ui.js, runDeal) ; le registre se ferme.
click({barnMounts:""});click({barnOffer:"m3"});click({barnGive:"r1"});
assert.deepEqual(JSON.parse(JSON.stringify(deals)),[{member:"r1",slot:"inventory",stock:"m3"}]);
run("renderBuildingPage()");
assert.doesNotMatch(box.innerHTML,/plans ledger|disp-register/,"le registre fermé (runDeal redessine le jeu)");

// Une salle : son raccourci vers les montures de sa famille ; grisé sans monture.
run('trainingBuildingUi.go("trainer_stables")');
html=box.innerHTML;
assert.match(html,/<p class="titre-carte" tabindex="-1">Les Écuries<\/p>/);
assert.match(html,/data-barn-mounts="Équidés" aria-pressed="false"[^>]*>[\s\S]*?<b>Compagnons animaux<\/b><small>2 à l’Intendance<\/small>/);
click({barnMounts:"Équidés"});
html=box.innerHTML;
assert.match(html,/Compagnons animaux<\/h2><p>Équidés<\/p>/,"le registre réduit à sa famille");
assert.match(html,/Comète[\s\S]*Clarté/);
assert.doesNotMatch(html,/Saignée/);
run('trainingBuildingUi.go("trainer_kennel")');
assert.doesNotMatch(box.innerHTML,/plans ledger/,"changer de salle ferme le registre");
stock.splice(stock.findIndex(i=>i.id==="m3"),1);
run("renderBuildingPage()");
assert.match(box.innerHTML,/data-barn-mounts="Canidés" aria-pressed="false" disabled[^>]*>[\s\S]*?<small>Aucun à l’Intendance<\/small>/,"grisé sans compagnon");
// Les autres bâtiments d'entraînement n'ont pas la ligne.
run('openBuildingPage("ludus")');
assert.doesNotMatch(box.innerHTML,/data-barn-mounts/);
console.log("Grange : la ligne Compagnons animaux, leur registre, Proposer à…, le raccourci des salles, Échap OK");
