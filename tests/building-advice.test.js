"use strict";
// node tests/building-advice.test.js
// Le conseil de construction de l'intendant (Idan, 2026-12-31 : « J'aime bien 1+2+3+4 » ; « Oui, code avec ces seuils » ;
// règles : game-core/building-advice.js) : les besoins du camp d'abord (20 % de blessés, 30 % de fatigués, une désertion
// depuis 15 jours, moins de 10 jours de solde), les talents sans salle ensuite (dès 40 d'Intendance), les comptes dès 70 ;
// dans la campagne (buildingAdvice) et sur l'écran de Construction (camp-buildings-ui.js).
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const Advice=require("../game-core/building-advice.js");
const {createGenerator}=require("../game-core/mercenary-generator.js");
const {createTavernRules}=require("../game-core/tavern.js");
const {createCampaignRules}=require("../game-core/campaign.js");
const {createProgressionRules}=require("../game-core/progression.js");

const ROOT=path.resolve(__dirname,"..");
const read=file=>fs.readFileSync(path.join(ROOT,file),"utf8");
const source=read("prototype-web/reference-data.js");
const block=source.slice(source.indexOf("REFERENCE_FILES"),source.indexOf("};",source.indexOf("REFERENCE_FILES")));
const files=Object.fromEntries([...block.matchAll(/^\s*(\w+):\s*"([\w.-]+\.json)"/gm)].map(m=>[m[1],m[2]]));
assert.equal(files.buildingAdvice,"building-advice.json","chargé avec les autres tables");
const reference=Object.fromEntries(Object.entries(files).map(([k,f])=>[k,JSON.parse(read("data/reference/"+f))]));

// Les données : les besoins dans l'ordre, leurs lieux existent, les phrases ; les seuils validés par Idan.
const data=reference.buildingAdvice;
assert.equal(data.row_count,data.rows.length);
assert.deepEqual(data.rows.map(r=>r.code),["wounded","fatigued","desertion","cash","talent","talents","save","none","no_intendant",
  "ask","choice_build","choice_upgrade","choice_rooms","choice_room_upgrade","show","other"]);
const codes=new Set(reference.campBuildings.rows.map(r=>r.code));
for(const row of data.rows) for(const code of row.lieux) assert.ok(codes.has(code),code+" : un lieu du camp");
assert.deepEqual(data.rows.find(r=>r.code==="cash").lieux,["pleasure_palace","lumber_camp","miners_guild","cabinetmaker","blacksmith",
  "pyrotechnist","tailor","jeweler","tanner"],"ce qui rapporte : le Palais, la Cabane, la Guilde, les ateliers");
assert.match(read("data/reference/CATALOG.md"),/\| building-advice\.json \| 16 \| code, besoin, lieux, phrase : /);
const rules0=Advice.createBuildingAdviceRules({reference});
assert.deepEqual(rules0.constants,{woundedShare:0.2,fatiguedShare:0.3,desertionDays:15,cashDays:10,talentsFrom:40,accountsFrom:70});

// 1. Les besoins : chacun à son seuil, dans l'ordre des données.
const camp=(extra={})=>({count:10,wounded:0,fatigued:0,daysSinceDesertion:null,gold:10000,payroll:100,...extra});
const needs=c=>rules0.needsOf(camp(c)).map(n=>n.code);
assert.deepEqual(needs(),[]);
assert.deepEqual(needs({wounded:1}),[],"10 % de blessés : rien");
assert.deepEqual(needs({wounded:2}),["wounded"],"20 % : le Dispensaire");
assert.deepEqual(needs({fatigued:2}),[]);
assert.deepEqual(needs({fatigued:3}),["fatigued"],"30 % de fatigués : les Bains");
assert.deepEqual(needs({daysSinceDesertion:15}),["desertion"],"une désertion il y a 15 jours");
assert.deepEqual(needs({daysSinceDesertion:16}),[]);
assert.deepEqual(needs({gold:999}),["cash"],"moins de 10 jours de solde");
assert.deepEqual(needs({gold:1000}),[]);
assert.deepEqual(needs({gold:0,payroll:0}),[],"pas de solde, pas de besoin d'or");
assert.deepEqual(needs({wounded:5,fatigued:5,daysSinceDesertion:0,gold:0}),["wounded","fatigued","desertion","cash"]);

// Les cartes qu'on peut lancer (dans l'ordre des listes).
const card=(code,gold,{affordable=true,adds=0,missing={gold:0,wood:0,stone:0}}={})=>({code,gold,affordable,adds,missing});
const candidates=[card("dispensary",300),card("baths",300),card("watchtower",600,{adds:1}),card("blacksmith",500),card("lumber_camp",300,{adds:2}),
  card("ludus",600,{adds:1}),card("ludus_force",300,{adds:2})];
const advise=(input)=>rules0.advise({intendance:80,candidates,camp:camp(),places:[],members:[],...input});
assert.deepEqual(advise({}),{reason:"none"},"rien ne presse");
assert.equal(advise({camp:camp({wounded:3})}).code,"dispensary");
assert.equal(advise({camp:camp({wounded:3})}).share,0.3);
assert.equal(advise({camp:camp({fatigued:3})}).code,"baths");
assert.deepEqual([advise({camp:camp({daysSinceDesertion:2})}).code,advise({camp:camp({daysSinceDesertion:2})}).days],["watchtower",15]);
assert.deepEqual([advise({camp:camp({gold:5})}).code,advise({camp:camp({gold:5})}).days],["lumber_camp",10],
  "la caisse : ce qui rapporte, le moins cher en or");
assert.equal(advise({camp:camp({wounded:3,fatigued:5})}).code,"dispensary","les blessés avant les fatigués");
assert.equal(advise({candidates:candidates.filter(c=>c.code!=="dispensary"),camp:camp({wounded:3,fatigued:5})}).code,"baths",
  "le Dispensaire au maximum ou en chantier : le besoin suivant");

// 2. Les talents : sa meilleure salle (rang × valeur) ; il compte s'il n'y est pas et qu'elle n'est pas construite ou
// pleine ; au plus les places que le niveau ajoute.
const places=[{code:"ludus",open:true},{code:"ludus_force",open:false},{code:"watchtower",open:false}];
const member=(id,values,{room=null,counts=true}={})=>({id,room,counts,values});
const members=[
  member(1,{ludus:90,ludus_force:90,watchtower:90},{counts:false}),
  member(2,{ludus:10,ludus_force:80,watchtower:5}),
  member(3,{ludus:12,ludus_force:70,watchtower:4}),
  member(4,{ludus:11,ludus_force:75,watchtower:6},{room:"ludus_force"}),
  member(5,{ludus:60,ludus_force:5,watchtower:7}),
  member(6,{ludus:5,ludus_force:4,watchtower:70})
];
const waiting=rules0.waitingTalents({places,members});
assert.deepEqual(Object.fromEntries(waiting),{ludus_force:2,watchtower:1},
  "la Meule : deux talents (le troisième y est déjà) ; le Ludus a une place libre ; le capitaine ne compte pas");
assert.deepEqual(advise({places,members}),{code:"ludus_force",talents:2,share:null,days:null,save:false,reason:"talents",missing:null});
const oneEach=candidates.map(c=>c.code==="ludus_force"?{...c,adds:1}:c);
assert.deepEqual([advise({places,members,candidates:oneEach}).code,advise({places,members,candidates:oneEach}).talents],["ludus_force",1],
  "à égalité après le plafond (1 place chacune) : celle qui en attend le plus sans le plafond (2 contre 1)");
const tie=members.filter(m=>m.id!==3);
assert.equal(advise({places,members:tie,candidates:oneEach}).code,"watchtower","puis l'ordre des cartes");
assert.equal(advise({places,members,camp:camp({wounded:2})}).code,"dispensary","les besoins avant les talents");

// 4. Le flair : sous 40, les besoins seulement ; sous 70, sans les comptes.
assert.deepEqual(advise({intendance:39,places,members}),{reason:"none"},"39 d'Intendance : il ne voit pas les talents");
assert.equal(advise({intendance:40,places,members}).code,"ludus_force");
const poor=candidates.map(c=>c.code==="dispensary"?{...c,affordable:false,missing:{gold:200,stone:20}}:c);
assert.equal(advise({intendance:69,candidates:poor,camp:camp({wounded:2}),places,members}).code,"dispensary",
  "sous 70, il conseille ce qu'on ne peut pas payer");
// 3. Les comptes : la première qu'on peut payer ; aucune : la première, et ce qu'il faut mettre de côté.
assert.equal(advise({intendance:70,candidates:poor,camp:camp({wounded:2}),places,members}).code,"ludus_force");
const broke=candidates.map(c=>({...c,affordable:false,missing:{gold:100,wood:0,stone:0}}));
assert.deepEqual(advise({intendance:70,candidates:broke,camp:camp({wounded:2}),places,members}),
  {code:"dispensary",talents:0,share:0.2,days:null,save:true,reason:"wounded",missing:{gold:100,wood:0,stone:0}});

// Dans la campagne : les cartes qu'on peut lancer, la compagnie, l'intendant et son Intendance.
let seed=11;
const genRandom=()=>((seed=(seed*16807)%2147483647)/2147483647);
const generator=createGenerator(reference,{random:genRandom,nameGenerator:(people,id)=>people+" "+id});
const rules=createCampaignRules({generator,tavern:createTavernRules({random:()=>0.999,reference}),reference,random:()=>0.999,
  progression:createProgressionRules({reference})});
const captain=generator.createCaptain({id:1});
// Sans Cruxor, mercenaire et intendant dès le jour 1 (Idan, 2027-01-01) : ce test compte la compagnie de départ.
const withoutCruxor=s=>{ s.company.roster=s.company.roster.filter(m=>m.unique!=="cruxor"); s.company.intendantId=null; delete s.company.intendantSince; return s; };
const state=withoutCruxor(rules.createCampaign({captain,squad:[2,3,4,5,6,7,8,9,10].map(id=>generator.createMercenary({id,captain}))}));
const company=state.company,[,steward,a,b]=company.roster;
company.gold=50000;company.wood=5000;company.stone=5000;
const all=rules.campBuildingCodes().filter(code=>rules.campBuildingRow(code).prix_base!=null);
assert.equal(rules.buildingAdvice(state,all),null,"sans intendant, pas de conseil");
company.intendantId=steward.id;steward.skills.camp.Intendance=20;
assert.deepEqual(rules.buildingAdvice(state,all),{reason:"none"},"20 d'Intendance et rien ne presse");
a.recovery={kind:"wounded",days:3,total:3};b.recovery={kind:"wounded",days:3,total:3};
assert.deepEqual(rules.buildingAdvice(state,all),{code:"dispensary",talents:0,share:0.2,days:null,save:false,reason:"wounded",missing:null},
  "2 blessés sur 10 : le Dispensaire");
b.dungeon={since:1};
assert.deepEqual(rules.buildingAdvice(state,all),{reason:"none"},"au cachot, il ne compte pas : 1 blessé sur 9");
delete b.dungeon;
company.camp.buildings.dispensary={level:1,construction:{kind:"building",level:1,endDay:3}};
assert.deepEqual(rules.buildingAdvice(state,all),{reason:"none"},"le Dispensaire en chantier : on ne le conseille pas");
a.recovery=null;b.recovery=null;delete company.camp.buildings.dispensary;
company.deserters=[{id:99,day:state.day}];
assert.equal(rules.buildingAdvice(state,all).code,"watchtower","une désertion aujourd'hui : la Tour de guet");
company.deserters=[];
company.gold=10;
const cash=rules.buildingAdvice(state,all);
assert.equal(cash.reason,"cash");
const revenue=data.rows.find(r=>r.code==="cash").lieux.map(code=>rules.nextBuildingLevel(state,code)).filter(Boolean);
assert.equal(rules.nextBuildingLevel(state,cash.code).gold,Math.min(...revenue.map(n=>n.gold)),"le moins cher de ce qui rapporte");
steward.skills.camp.Intendance=80;
const saved=rules.buildingAdvice(state,all),price=rules.nextBuildingLevel(state,cash.code).gold;
assert.deepEqual([saved.code,saved.save,saved.missing.gold],[cash.code,true,price-10],"rien à payer : mettons de côté, et ce qu'il manque");
assert.equal(rules.buildingAdvice(state,all,{slaves:true}).missing.gold,rules.withSlaves(rules.nextBuildingLevel(state,cash.code)).gold-10,
  "avec des esclaves, l'or × 1,5");
company.gold=50000;
// Les talents : sa meilleure salle n'est pas construite.
// Tout à 0 (une valeur nulle ne fait pas de talent), sauf la Perception de l'un.
for(const m of company.roster) for(const g of [m.stats,m.resistances,m.skills.martial,m.skills.magic,m.skills.animal])
  for(const k of Object.keys(g||{})) g[k]=0;
a.stats.Perception=95;
const talent=rules.buildingAdvice(state,all);
assert.deepEqual([talent.code,talent.reason,talent.talents],["watchtower","talents",1],"la Perception de l'un : la Tour de guet");
steward.skills.camp.Intendance=39;
assert.deepEqual(rules.buildingAdvice(state,all),{reason:"none"},"sous 40, il ne voit pas les talents");

// L'écran de Construction (Idan, 2026-12-31 : « En bas à gauche, on met l'avatar de notre intendant. On marque Demander
// Conseil et en dessous, le nom de l'intendant. Ca ouvre la fenetre de dialogue avec 4 choix ») : la carte, le dialogue
// de l'intendant (steward-ui.js), sa réponse, « Montre-moi » (la liste à la page de sa carte, le cadre capitaine).
const noop=()=>{};
const elements={};
const $=id=>elements[id]||(elements[id]={innerHTML:"",textContent:"",open:false,addEventListener:noop,showModal(){ this.open=true; },
  close(){ this.open=false; },querySelectorAll:()=>[]});
const fmt=value=>String(Math.round(Number(value)||0)).replace(/\B(?=(\d{3})+(?!\d))/g," ");
const esc=value=>String(value??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
require("../game-core/recruit-dialogue.js");
const {createStewardRules}=require("../game-core/steward.js");
const game={campaign:state,referenceData:{...reference}};
const documentStub={baseURI:"https://jeu.test/",body:{style:{setProperty:noop}},addEventListener:noop};
let uiRef=null;
const parcheminUi=new Function("game","campaignRules","esc","fmt","slavesToggle",
  read("prototype-web/parchemin-ui.js")+"\nreturn parcheminUi;")(game,()=>rules,esc,fmt,(...x)=>uiRef.slavesToggle(...x));
const ui=new Function("game","$","fmt","esc","campaignRules","dormitoryPlacesText","tavernLog","saveGame","renderGame","document","parcheminUi",
  "renderAvatar","MercenairesSteward","pageWheel","variantPhrase",
  read("prototype-web/camp-buildings-ui.js")+"\n"+read("prototype-web/steward-ui.js")+
  "\nreturn {renderCampBuildings,chooseConstructionList,constructionAdviceFor,showConstructionAdvice,openConstructionAdviceTalk,stewardTalk,slavesToggle};")(
  game,$,fmt,esc,()=>rules,p=>String(p),noop,noop,noop,documentStub,parcheminUi,
  m=>`<figure class="avatar-frame avatar-frame--compact">${m.id}</figure>`,{createStewardRules},()=>noop,list=>list[0]);
uiRef=ui;
const menu=()=>elements["camp-buildings"].innerHTML,list=()=>$("construction-list").innerHTML;
const adviceRow=()=>menu().match(/<button type="button" class="dorm-row[^"]*" data-construction-advice[^>]*>[\s\S]*?<\/button>/)[0];
// La réplique passe par la typographie des répliques (espaces fines avant « ? », « : ») : ramenées à des espaces.
const talk=()=>({line:$("steward-talk-line").textContent.replace(/[\u00a0\u202f]/g," "),open:$("steward-talk-dialog").open,
  options:[...$("steward-talk-options").innerHTML.matchAll(/data-steward-choice="(\w+)"(?: data-arg="(\w+)")?[^>]*>\s*<span class="talk-num"[^>]*>\d<\/span><span class="talk-choice">([^<]+)</g)]
    .map(m=>[m[1],m[2]||null,m[3]])});
steward.skills.camp.Intendance=80;
company.intendantId=null;
ui.renderCampBuildings();
assert.match(adviceRow(),/data-construction-advice disabled>\s*<span class="dorm-row-icon"><img class="dorm-icon dorm-icon--conseil" src="assets\/dormitory\/icones\/conseil.webp"[^>]*><\/span>[\s\S]*<b>Demander conseil<\/b><small>Aucun intendant<\/small>/,
  "sans intendant : grisée, le picto du conseil (Chatty, Idan84/Mercenaires#1165)");
assert.equal(ui.openConstructionAdviceTalk(),false);
company.intendantId=steward.id;
ui.renderCampBuildings();
assert.match(adviceRow(),new RegExp(`<span class="dorm-row-icon"><figure class="avatar-frame avatar-frame--compact">${steward.id}</figure></span>\\s*`+
  `<span class="dorm-row-text"><b>Demander conseil</b><small>${steward.name}</small></span>`),"son portrait, « Demander conseil », son nom");
assert.doesNotMatch(adviceRow(),/disabled/);
// Le dialogue : sa question, les quatre listes, Partir.
assert.equal(ui.openConstructionAdviceTalk(),true);
assert.deepEqual(talk(),{line:"« Que voulez-vous bâtir, Capitaine ? »",open:true,options:[["advise","build","Un bâtiment neuf"],
  ["advise","upgrade","Améliorer un bâtiment"],["advise","rooms","Une salle neuve"],["advise","room_upgrade","Améliorer une salle"],["leave",null,"Partir"]]});
ui.stewardTalk("advise","build");
assert.deepEqual(talk(),{line:"« Construisons la Tour de guet : un de nos mercenaires y serait à sa place. »",open:true,
  options:[["advice_show",null,"Montre-moi"],["advice_other",null,"Autre chose"],["leave",null,"Partir"]]});
ui.stewardTalk("advice_show");
assert.equal($("steward-talk-dialog").open,false,"Montre-moi ferme le dialogue");
assert.equal((list().match(/construction-carte--conseil/g)||[]).length,1,"une seule carte dans le cadre capitaine");
assert.match(list(),/<article class="construction-carte construction-carte--conseil">[\s\S]*?<h3>Tour de guet<\/h3>/,
  "la liste s'ouvre à la page de la carte conseillée");
assert.doesNotMatch(list(),/construction-conseil"|accroche/,"plus de phrase sous le titre : il l'a dite");
// Une salle : l'onglet de son bâtiment ; une place libre, il n'y a qu'à l'y mettre ; pleine, on l'améliore.
company.camp.buildings.ludus={level:2,construction:null};
company.camp.buildings.ludus_force={level:1,construction:null};
a.stats.Perception=0;a.stats.Force=95;
ui.openConstructionAdviceTalk();
ui.stewardTalk("advise","room_upgrade");
assert.deepEqual(talk(),{line:"« Rien ne presse, Capitaine. »",open:true,options:[["advice_other",null,"Autre chose"],["leave",null,"Partir"]]},
  "la Meule a une place libre : rien ne presse, pas de Montre-moi");
ui.stewardTalk("advice_other");
assert.equal(talk().line,"« Que voulez-vous bâtir, Capitaine ? »","Autre chose : les quatre choix");
assert.equal(rules.assignTraining(state,b.id,"ludus_force").ok,true);
ui.stewardTalk("advise","room_upgrade");
assert.equal(talk().line,"« Améliorons la Meule : un de nos mercenaires y serait à sa place. »");
ui.stewardTalk("advice_show");
assert.match(list(),/<button type="button" data-construction-tab="Ludus" aria-pressed="true">Ludus<\/button>/);
assert.match(list(),/<article class="construction-carte construction-carte--conseil">[\s\S]*?<h3>La Meule<\/h3>/);
ui.chooseConstructionList("build");
assert.doesNotMatch(list(),/construction-carte--conseil/,"une autre liste : le conseil s'efface");
ui.chooseConstructionList(null);
// Il manque de quoi payer : la somme, le nombre et son unité sur la même ligne.
a.stats.Force=0;
a.recovery={kind:"wounded",days:3,total:3};b.recovery={kind:"wounded",days:3,total:3};
company.gold=100;company.stone=0;
assert.equal(ui.constructionAdviceFor("build").text,
  "Construisons le dispensaire : 20 % de la compagnie est blessée. Mettons de côté : il nous manque 200\u00a0PO et 20\u00a0pierres.");
assert.equal(ui.constructionAdviceFor("nope"),null);
// Loin du camp, on ne lui parle pas : la règle du bouton Discuter (full-sheet-ui.js, ficheParlable).
globalThis.ficheParlable=()=>({ok:false,raison:"Il est en mission."});
ui.renderCampBuildings();
assert.match(adviceRow(),/data-construction-advice disabled data-bulle="Il est en mission\.">/);
assert.equal(ui.openConstructionAdviceTalk(),false);
delete globalThis.ficheParlable;

// Le module dans la page, avant la campagne ; les styles du cadre capitaine et du portrait.
assert.match(read("prototype-web/index.html"),/<script src="\/core\/steward-advice\.js"><\/script>\n  <script src="\/core\/building-advice\.js"><\/script>/);
const css=read("prototype-web/styles.css");
assert.match(css,/\.hc-baguette,\.construction-carte--conseil::after\{position:absolute;z-index:3;inset:-\.8px;[^}]*border-image:url\("assets\/kit\/boutons\/bouton-cadre\.webp"\)/);
assert.match(css,/\.dorm-row-icon>:is\(\.avatar-frame,\.old-steward-portrait\)\{[^}]*aspect-ratio:1;[^}]*border:3px ridge #be944e;border-radius:7px/);
assert.deepEqual(reference.parchemins.rows.find(r=>r.cle==="construction_liste").briques.slice(0,2),["fermer_liste_construction","esclaves"]);
assert.ok(!read("prototype-web/camp-buildings-ui.js").includes("conseil_construction"),"la brique de la phrase sous le titre est retirée");

console.log("building-advice.test.js : OK");
