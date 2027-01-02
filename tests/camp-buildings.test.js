"use strict";

// Dortoir (Idan, 2026-10-25). Agrandir : +5 places par agrandissement, sans limite ; 100 PO et 2 jours au début, puis
// chaque agrandissement coûte plus d'or (× 1,2) et de jours (+1 tous les trois). Qualité : dix niveaux (500 × n² PO,
// 3 × n jours, +50 de Renommée, +5 d'affinité pour chaque membre de la compagnie). Quartiers du lieutenant : un par
// niveau pair de qualité, 1 000 × k² PO et 5 × k jours. Un chantier à la fois au dortoir. En plus de l'or, du bois et de
// la pierre (Idan, 2026-12-24) : 40 % de l'or, du bois au début, de la pierre en montant, selon le penchant du chantier ;
// des esclaves pour aller deux fois plus vite, l'or × 1,5.
// Panneau « Constructions » de Ma Compagnie (prototype-web/camp-buildings-ui.js).
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createGenerator}=require("../game-core/mercenary-generator.js");
const {createTavernRules}=require("../game-core/tavern.js");
const {createCampaignRules,serializeCampaign,restoreCampaign}=require("../game-core/campaign.js");

const ROOT=path.resolve(__dirname,"..");
const files={
  peoples:"peoples.json",cultures:"cultures.json",socialOrigins:"social-origins.json",alignments:"alignments.json",
  ancestries:"ancestries.json",ancestryCompatibility:"ancestry-compatibility.json",
  cultureOriginCompatibility:"culture-origin-compatibility.json",ancestryLevels:"ancestry-levels.json",
  d6Scale:"d6-generation-scale.json",generationMatrix:"generation-matrix.json",skills:"skills.json",
  characteristics:"characteristics.json",formulaConstants:"formula-constants.json",weapons:"weapons.json",
  baseArmors:"base-armors.json",boots:"boots.json",belts:"belts.json",amulets:"amulets.json",capes:"capes.json",
  gloves:"gloves.json",pants:"pants.json",rings:"rings.json",itemTiers:"item-tiers.json",
  equipmentSlots:"equipment-slots.json",startingEquipmentGeneration:"starting-equipment-generation.json",
  binaryAptitudeGrants:"binary-aptitude-grants.json",alignmentGeneration:"alignment-generation.json",
  dormitoryQuality:"dormitory-quality.json"
};
const reference=Object.fromEntries(Object.entries(files).map(([key,file])=>[
  key,JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference",file),"utf8"))]));
let seed=7;
const random=()=>((seed=(seed*16807)%2147483647)/2147483647);
const generator=createGenerator(reference,{random,nameGenerator:(people,id)=>people+" "+id});
const rules=createCampaignRules({generator,tavern:createTavernRules({random:()=>0.999,reference}),reference});
const captain=generator.createCaptain({id:1});
const state=rules.createCampaign({captain,squad:[2,3].map(id=>generator.createMercenary({id,captain}))});

// Le barème : 100 PO et 2 jours, puis × 1,2 (arrondi à 10) et un jour de plus tous les trois agrandissements.
const cost=k=>rules.dormitoryExpansionCost(k);
assert.deepEqual(cost(1),{number:1,places:5,gold:100,wood:40,stone:0,days:2});
// Bois et pierre : penchant bois (95 % de bois au premier, 35 % à partir du dixième).
assert.deepEqual([1,2,10,11,12].map(k=>[cost(k).wood,cost(k).stone]),[[40,0],[40,10],[70,140],[90,160],[100,190]]);
assert.deepEqual([1,2,3,4,5,6,7].map(k=>cost(k).gold),[100,120,140,170,210,250,300]);
assert.deepEqual([1,2,3,4,6,7,10,12].map(k=>cost(k).days),[2,2,2,3,3,4,5,5]);
const total=n=>Array.from({length:n},(_,i)=>cost(i+1)).reduce((sum,c)=>({gold:sum.gold+c.gold,days:sum.days+c.days}),{gold:0,days:0});
assert.deepEqual(total(12),{gold:3960,days:42},"100 places : environ 4 000 PO et 42 jours");
assert.equal(cost(32).gold,28490,"le dernier palier avant 200 places");
assert.equal(total(32).days,219);

// Lancer un chantier : l'or part tout de suite, les places arrivent le jour de la fin du chantier.
assert.deepEqual(rules.nextDormitoryExpansion(state),cost(1));
const gold=state.company.gold;
let started=rules.startDormitoryExpansion(state);
assert.equal(started.ok,true);
assert.equal(state.company.gold,gold-100);
assert.deepEqual([state.company.wood,state.company.stone],[960,1000],"le bois part avec l'or");
assert.deepEqual(state.company.camp.construction,{kind:"dormitory",number:1,places:5,gold:100,wood:40,stone:0,days:2,startDay:1,endDay:3});
assert.deepEqual(rules.startDormitoryExpansion(state),{ok:false,reason:"Un chantier est déjà en cours au dortoir."},"un chantier à la fois");
let [day2,day3]=rules.advanceTime(state,2);
assert.equal(day2.built,null);
assert.equal(state.company.camp.dormitoryCapacity,30);
assert.deepEqual(day3.built,{kind:"dormitory",places:5,capacity:30});
assert.equal(state.company.camp.construction,null);
assert.equal(state.company.camp.dormitoryExpansions,1);
assert.deepEqual(rules.nextDormitoryExpansion(state),cost(2),"le suivant coûte plus");

// Pas assez d'or : rien ne se passe.
state.company.gold=119;
assert.deepEqual(rules.startDormitoryExpansion(state),{ok:false,reason:"Pas assez d’or.",cost:cost(2)});
assert.equal(state.company.gold,119);
assert.equal(state.company.camp.construction,null,"pas de chantier lancé");
// Pas assez de bois ou de pierre : rien non plus.
state.company.gold=5000;state.company.wood=30;
assert.deepEqual(rules.startDormitoryExpansion(state),{ok:false,reason:"Pas assez de bois : il en faut 40.",cost:cost(2)});
state.company.wood=500;state.company.stone=5;
assert.deepEqual(rules.startDormitoryExpansion(state),{ok:false,reason:"Pas assez de pierre : il en faut 10.",cost:cost(2)});
assert.deepEqual([state.company.gold,state.company.wood,state.company.stone,state.company.camp.construction],[5000,500,5,null]);
state.company.stone=500;
// Faire venir des esclaves (Idan, 2026-12-24) : l'or × 1,5, la durée ÷ 2 (au-dessus, au moins un jour) ; bois et pierre
// pareils.
assert.deepEqual(rules.withSlaves(cost(2)),{...cost(2),gold:180,days:1,slaves:true});
assert.deepEqual(rules.withSlaves(rules.lieutenantQuarterCost(1)),{...rules.lieutenantQuarterCost(1),gold:1500,days:3,slaves:true});
{
  const fast=rules.createCampaign({captain,squad:[]});
  assert.equal(rules.startDormitoryExpansion(fast,{slaves:true}).ok,true);
  assert.deepEqual(fast.company.camp.construction,{kind:"dormitory",number:1,places:5,gold:150,wood:40,stone:0,days:1,slaves:true,startDay:1,endDay:2});
  assert.equal(fast.company.gold,rules.STARTING_GOLD-150);
  assert.deepEqual(rules.advanceTime(fast,1)[0].built,{kind:"dormitory",places:5,capacity:30},"prêt en un jour");
}

// Le chantier est sauvegardé avec la partie.
state.company.gold=5000;
rules.startDormitoryExpansion(state);
const restored=restoreCampaign(serializeCampaign(state)).state;
assert.equal(restored.company.camp.construction.endDay,state.day+2);
rules.advanceTime(restored,2);
assert.equal(restored.company.camp.dormitoryCapacity,35);

// Qualité : dix niveaux au-dessus du niveau 0, 500 × n² PO et 3 × n jours, +50 de Renommée et +5 d'affinité.
const levels=reference.dormitoryQuality.rows;
assert.equal(levels.length,11);
assert.deepEqual(levels.map(l=>l.nom),["Paille humide","Paillasses","Châlits de bois","Lits et couvertures","Chambrées",
  "Chambrées chauffées","Matelas de laine","Bains et chambrées","Chambres de quatre","Quartiers de vétérans","Quartiers de seigneur"]);
for(const l of levels.slice(1)) assert.deepEqual([l.prix,l.jours,l.renommee,l.affinite],[500*l.niveau**2,3*l.niveau,50,5],l.nom);
// Fatigue (Idan, 2026-11-08 : « La qualité du dortoir réduit la fatigue de 10 % par niveau ») : 0 à 100 %.
assert.deepEqual(levels.map(l=>l.fatigue),[0,10,20,30,40,50,60,70,80,90,100]);
assert.equal(levels.reduce((sum,l)=>sum+l.prix,0),192500);
const q=rules.createCampaign({captain,squad:[4,5,6].map(id=>generator.createMercenary({id,captain}))});
assert.deepEqual(rules.dormitoryQuality(q),levels[0],"niveau 0 au départ");
assert.deepEqual(rules.nextDormitoryQuality(q),{level:1,name:"Paillasses",gold:500,wood:160,stone:40,days:3,renown:50,affinity:5,fatigue:10});
const renownBefore=rules.companyRenown(q).total;
const [away,home]=q.company.roster.filter(m=>m.id!==captain.id);
away.affinityAcquired=-10;
q.expeditions=[{id:"x",memberIds:[away.id],status:"outbound"}];
const goldBefore=q.company.gold;
assert.equal(rules.startDormitoryQuality(q).ok,true);
assert.equal(q.company.gold,goldBefore-500);
assert.deepEqual(rules.startDormitoryExpansion(q),{ok:false,reason:"Un chantier est déjà en cours au dortoir."},"un chantier à la fois au dortoir");
assert.deepEqual(rules.startDormitoryQuality(q),{ok:false,reason:"Un chantier est déjà en cours au dortoir."});
const reports=rules.advanceTime(q,3);
assert.equal(reports[1].built,null);
assert.deepEqual(reports[2].built,{kind:"dormitory_quality",level:1,name:"Paillasses",renown:50,affinity:5,members:3});
assert.equal(rules.dormitoryQuality(q).nom,"Paillasses");
assert.equal(rules.companyRenown(q).parts.camp,50);
assert.equal(Math.round(rules.companyRenown(q).total-renownBefore),50,"la Renommée gagnée reste");
assert.equal(away.affinityAcquired,-5,"en expédition : dans la compagnie, il gagne aussi");
assert.equal(home.affinityAcquired,5);
assert.equal(Number(q.company.roster.find(m=>m.id===captain.id).affinityAcquired)||0,0,"pas le capitaine");
q.expeditions=[];
// Pas assez d'or ; puis le dernier niveau ; puis plus rien.
q.company.gold=1999;
assert.deepEqual(rules.startDormitoryQuality(q),{ok:false,reason:"Pas assez d’or.",
  cost:{level:2,name:"Châlits de bois",gold:2000,wood:590,stone:210,days:6,renown:50,affinity:5,fatigue:20}});
// Bois et pierre de la qualité : équilibré, de 80 % de bois aux Paillasses à 20 % aux Quartiers de seigneur.
assert.deepEqual([1,5,10].map(l=>{ q.company.camp.dormitoryQuality=l-1; const n=rules.nextDormitoryQuality(q); return [n.wood,n.stone]; }),
  [[160,40],[2670,2330],[4000,16000]]);
q.company.camp.dormitoryQuality=9;
q.company.gold=60000;q.company.wood=20000;q.company.stone=20000;
rules.startDormitoryQuality(q);
rules.advanceTime(q,30);
assert.equal(rules.dormitoryQuality(q).nom,"Quartiers de seigneur");
assert.equal(rules.companyRenown(q).parts.camp,500);
assert.equal(rules.nextDormitoryQuality(q),null);
assert.deepEqual(rules.startDormitoryQuality(q),{ok:false,reason:"Le dortoir est déjà au niveau de qualité maximal."});

// Quartiers du lieutenant (Idan, 2026-10-25) : le k-ième coûte 1 000 × k² PO, dure 5 × k jours et demande un dortoir de
// niveau 2 × (k−1) ; six en tout, le dernier au niveau 10. Même chantier que le dortoir.
// Bois et pierre : penchant pierre.
assert.deepEqual([1,2,3,4,5,6].map(k=>rules.lieutenantQuarterCost(k)),[
  {number:1,gold:1000,wood:260,stone:140,days:5,quality:0},{number:2,gold:4000,wood:850,stone:750,days:10,quality:2},
  {number:3,gold:9000,wood:1480,stone:2120,days:15,quality:4},{number:4,gold:16000,wood:1860,stone:4540,days:20,quality:6},
  {number:5,gold:25000,wood:1700,stone:8300,days:25,quality:8},{number:6,gold:36000,wood:720,stone:13680,days:30,quality:10}]);
const lq=rules.createCampaign({captain,squad:[]});
assert.equal(rules.lieutenantQuarters(lq),0,"aucun au départ");
assert.deepEqual(rules.nextLieutenantQuarter(lq),rules.lieutenantQuarterCost(1));
lq.company.gold=999;
assert.deepEqual(rules.startLieutenantQuarter(lq),{ok:false,reason:"Pas assez d’or.",cost:rules.lieutenantQuarterCost(1)});
lq.company.gold=10000;
assert.equal(rules.startLieutenantQuarter(lq).ok,true,"le premier dès le niveau 0");
assert.equal(lq.company.gold,9000);
assert.deepEqual(lq.company.camp.construction,{kind:"lieutenant_quarter",number:1,gold:1000,wood:260,stone:140,days:5,quality:0,startDay:1,endDay:6});
assert.deepEqual(rules.startDormitoryQuality(lq),{ok:false,reason:"Un chantier est déjà en cours au dortoir."},"même chantier");
const quarterDays=rules.advanceTime(lq,5);
assert.equal(quarterDays[3].built,null);
assert.deepEqual(quarterDays[4].built,{kind:"lieutenant_quarter",number:1});
assert.equal(rules.lieutenantQuarters(lq),1);
assert.deepEqual(rules.startLieutenantQuarter(lq),{ok:false,reason:"Il faut un dortoir de niveau 2.",cost:rules.lieutenantQuarterCost(2)},
  "le deuxième attend le niveau 2");
lq.company.camp.dormitoryQuality=2;
lq.company.wood=5000;lq.company.stone=5000;
assert.equal(rules.startLieutenantQuarter(lq).ok,true);
assert.equal(restoreCampaign(serializeCampaign(lq)).state.company.camp.construction.kind,"lieutenant_quarter","sauvegardé");
rules.advanceTime(lq,10);
assert.equal(rules.lieutenantQuarters(lq),2);
lq.company.camp.lieutenantQuarters=6;
assert.equal(rules.nextLieutenantQuarter(lq),null);
assert.deepEqual(rules.startLieutenantQuarter(lq),{ok:false,reason:"Tous les quartiers du lieutenant sont construits."});
for(const [code,value] of [["camp.lieutenant_quarter.gold_base",1000],["camp.lieutenant_quarter.days_base",5],["camp.lieutenant_quarter.quality_step",2],
  ["camp.lieutenant_quarter.lean",-1],["camp.dormitory.expansion_lean",1],["camp.dormitory.expansion_material_steps",10],["camp.dormitory.quality_lean",0],
  ["camp.build.gold_growth",1.6],["camp.build.material_share",0.4],["camp.build.wood_share_first",0.8],["camp.build.wood_share_last",0.2],
  ["camp.build.lean",0.15],["camp.build.round",10],["camp.build.slaves_gold_factor",1.5],["camp.build.slaves_time_divisor",2]]){
  assert.equal(reference.formulaConstants.rows.find(r=>r.code===code)?.valeur,value,code);
}

// Interface (Idan, 2026-10-25) : Ma Compagnie montre le dortoir et un bouton pour y aller ; l'écran Dortoir, sur le fond
// de son niveau de qualité, propose d'agrandir ou d'améliorer. Sa forme : la maquette d'Idan (2026-11-14), le parchemin à
// gauche, l'état du dortoir et quatre lignes (agrandir, améliorer, quartier du lieutenant, mes mercenaires).
const elements={};
const $=id=>elements[id]||(elements[id]={innerHTML:""});
const fmt=value=>String(Math.round(Number(value)||0)).replace(/\B(?=(\d{3})+(?!\d))/g," ");
const esc=value=>String(value??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
const log=[],styles={};
let saved=0,rendered=0;
const documentStub={baseURI:"https://jeu.test/",body:{style:{setProperty:(key,value)=>{ styles[key]=value; }}}};
const game={campaign:rules.createCampaign({captain,squad:[]}),referenceData:{parchemins:require("../data/reference/parchemins.json")}};
const js=fs.readFileSync(path.join(ROOT,"prototype-web","camp-buildings-ui.js"),"utf8");
// La ligne des quartiers lit les textes des lieutenants (lieutenant-dialogue.json) et les mots communs.
require("../game-core/recruit-dialogue.js");
game.referenceData.lieutenantDialogue=require("../data/reference/lieutenant-dialogue.json");
// Le template des parchemins (parchemin-ui.js) : le Dortoir et son parchemin Construction en sont des pages ; ses
// briques à lui sont rangées par camp-buildings-ui.js (la case des esclaves vient de ce fichier).
let uiRef=null;
const parcheminUi=new Function("game","campaignRules","esc","fmt","slavesToggle",
  fs.readFileSync(path.join(ROOT,"prototype-web","parchemin-ui.js"),"utf8")+"\nreturn parcheminUi;")(game,()=>rules,esc,fmt,(...a)=>uiRef.slavesToggle(...a));
const ui=new Function("game","$","fmt","esc","campaignRules","dormitoryPlacesText","tavernLog","saveGame","renderGame","document","parcheminUi",
  js+"\nreturn {renderCampBuildings,renderDormitory,setDormitoryBuild,expandDormitory,improveDormitory,buildLieutenantQuarter,logDormitoryWork,chooseConstructionList,chooseBuildSlaves,slavesToggle};")(
  game,$,fmt,esc,()=>rules,places=>String(places),(message,kind)=>log.push({message,kind}),()=>saved++,()=>rendered++,documentStub,parcheminUi);
uiRef=ui;
// Le Dortoir et son parchemin Construction, à droite (Idan, 2026-12-26).
const company=()=>elements["camp-buildings"].innerHTML,sheet=()=>elements["dormitory-view"].innerHTML,build=()=>$("dormitory-build").innerHTML;
// Construction en parchemin (Idan, 2026-12-31) : la liste ouverte à droite.
const list=()=>$("construction-list").innerHTML;
const dormitory=()=>sheet()+build();
{
  // Les manuels à l'École, les montures à la Grange (Idan, 2026-12-01 : « on doit avoir l'action dans l'école de magie.
  // Montures idem ») : les cases de l'Intendance ; un clic ouvre son menu (« Apprendre à… », « Proposer à… »).
  const stockUi=new Function("esc","stockGroups","renderStockTile",js+"\nreturn {buildingStockHtml};")(esc,
    items=>items.length?[{category:"Vie",rows:items.map(item=>({item,count:1}))}]:[],({item})=>`<li data-stock-deal="${item.id}"></li>`);
  const camp={company:{stock:[{id:"m1",itemType:"manual"},{id:"h1",itemType:"mount"},{id:"w1",itemType:"weapon"}]}};
  assert.match(stockUi.buildingStockHtml(camp,"magic_school"),/data-building-stock="manual"><h4>Manuels<\/h4>[\s\S]*<h3>Vie<\/h3>[\s\S]*data-stock-deal="m1"/);
  assert.doesNotMatch(stockUi.buildingStockHtml(camp,"magic_school"),/"h1"|"w1"/);
  assert.match(stockUi.buildingStockHtml(camp,"trainer_barn"),/<h4>Compagnons animaux<\/h4>[\s\S]*data-stock-deal="h1"/);
  assert.match(stockUi.buildingStockHtml({company:{stock:[]}},"trainer_barn"),/Aucun compagnon animal à l’Intendance\./);
  camp.company.stock[0].forSale=true;
  assert.doesNotMatch(stockUi.buildingStockHtml(camp,"magic_school"),/data-stock-deal="m1"/);
  assert.equal(stockUi.buildingStockHtml(camp,"ludus"),"");
  assert.match(js,/\$\{buildingStockHtml\(c,buildingPageCode\)\}/,"sur la page du bâtiment");
}
// Qui s'entraîne aujourd'hui, sous chaque salle (Idan, 2026-12-01 : « dans les bâtiments, on voit qui s'y entraîne ») :
// sous le bâtiment et sous chacune de ses salles ; leur petite fiche avec la fiche au survol (Idan, 2026-12-04).
assert.match(js,/\?renderMercMini\(m,\{state:state\(e\)\}\)/);
{
  const cardJs=fs.readFileSync(path.join(ROOT,"prototype-web","merc-card-ui.js"),"utf8");
  const card=new Function("esc","renderReputationStars","renderAvatar",cardJs+"\nreturn {renderMercMini,renderMercMinis};")(esc,()=>"<stars>",m=>`<avatar ${m.id}>`);
  const html=card.renderMercMini({id:7,name:"Vark Sangnoir"},{state:{kind:"ready",label:"+115 XP"}});
  // Toute la fiche s'ouvre au clic vers la fiche complète (Idan, 2026-12-04 : « Au click on doit pouvoir aller sur la
  // fiche complète »).
  assert.match(html,/<div class="merc-mini" data-merc-hover="7" data-character-id="7">\s*<span class="merc-mini-portrait"><avatar 7><\/span>\s*<button type="button" class="merc-mini-name" data-character-id="7" data-bulle="Voir la fiche complète">Vark Sangnoir<\/button>\s*<stars><span class="merc-mini-state merc-mini-state--ready">\+115 XP<\/span>/);
  assert.equal(card.renderMercMinis([]),"");
  assert.match(fs.readFileSync(path.join(ROOT,"prototype-web","index.html"),"utf8"),/<script src="full-sheet-ui\.js"><\/script>\s*<script src="merc-card-ui\.js"><\/script>/);
}
assert.equal((js.match(/<\/span>\$\{campTraineesLine\(c,(room|code),level\)\}<\/div>/g)||[]).length,2);
ui.renderCampBuildings();
// Construction en parchemin (Idan, 2026-12-31 : « On y met 4 boutons à gauche […] Chacun ouvre un parchemin ») : les
// quatre cartes, leur compte ; une liste vide est grisée ; aucune liste ouverte au départ.
assert.match(company(),/^<div class="dorm-sheet parchemin construction-sheet">\s*<p class="titre-carte" tabindex="-1">Construction<\/p>/);
assert.deepEqual([...company().matchAll(/data-construction-list="(\w+)" aria-pressed="false"/g)].map(m=>m[1]),["build","upgrade","rooms","room_upgrade"]);
// Ici, sans bâtiment dans les données : rien à construire (grisé), le Dortoir seul à améliorer.
assert.match(company(),/data-construction-list="build" aria-pressed="false" disabled>[\s\S]*?<b>Bâtiments à construire<\/b><small>Aucun<\/small>/);
assert.match(company(),/data-construction-list="upgrade" aria-pressed="false">[\s\S]*?<b>Bâtiments à améliorer<\/b><small>1 bâtiment<\/small>/);
assert.match(company(),/data-construction-list="room_upgrade" aria-pressed="false" disabled>[\s\S]*?<b>Salles à améliorer<\/b><small>Aucune<\/small>/,"rien à améliorer : grisé");
assert.equal($("construction-list").hidden,true);
assert.equal(list(),"");
game.referenceData={...game.referenceData,dormitoryQuality:reference.dormitoryQuality};
// Bâtiments à améliorer : le Dortoir en tête, qui ouvre son propre parchemin Construction ; un second clic ferme.
ui.chooseConstructionList("upgrade");
assert.equal($("construction-list").hidden,false);
assert.match(company(),/data-construction-list="upgrade" aria-pressed="true"/);
assert.match(list(),/^<div class="dorm-sheet parchemin dorm-build-sheet construction-liste">\s*<p class="titre-carte" tabindex="-1">Bâtiments à améliorer<\/p>\s*<button type="button" class="sheet-close croix" data-construction-list-close aria-label="Fermer la liste">×<\/button>\s*<label class="build-slaves"/);
// En grand (Idan, 2026-12-31) : le Dortoir, l'image de sa dernière qualité (« effet Big Mac »), le bouton capitaine.
assert.match(list(),/<article class="construction-carte"><img class="construction-image" src="assets\/dormitory\/dortoir-10\.jpg"[^>]*><div class="construction-texte"><h3>Dortoir<\/h3><p>Niveau 0 · 0 \/ 25 places occupées<\/p><\/div><div class="construction-prix"><\/div><button type="button" class="cap-btn cap-btn--plein construction-bouton" data-open-dormitory-build>Améliorer<\/button><\/article>/);
// Les flèches dorées du kit (Idan, 2027-01-01 : « On reprend les fleches dorées qu'on utilise partout ! »).
assert.match(list(),/data-construction-step="-1" aria-label="Précédents" disabled><img src="assets\/kit\/fleches\/gauche\.webp" alt=""><\/button>[\s\S]*data-construction-step="1" aria-label="Suivants" disabled><img src="assets\/kit\/fleches\/droite\.webp" alt=""><\/button>/,"une seule page : les deux flèches grisées");
assert.doesNotMatch(list(),/data-dorm-expand|data-dorm-quality/,"les chantiers du Dortoir se lancent au Dortoir");
ui.chooseConstructionList("upgrade");
assert.equal($("construction-list").hidden,true,"un second clic la ferme");
assert.equal(styles["--dormitory-bg"],'url("https://jeu.test/assets/dormitory/dortoir-0.jpg")',"niveau 0 : son image");
// Le Dortoir : Mes mercenaires puis Construction, qui ouvre à droite les chantiers et la chambre VIP, grisée (à venir).
assert.equal(build(),"","le parchemin Construction est fermé");
assert.equal($("dormitory-build").hidden,true);
assert.match(sheet(),/data-destination="Mes mercenaires">[\s\S]*?data-dorm-build aria-pressed="false">\s*<span class="dorm-row-icon"><img class="dorm-icon dorm-icon--construction" src="assets\/dormitory\/icones\/construction.webp"[^>]*><\/span>\s*<span class="dorm-row-text"><b>Construction<\/b><small>Aucun chantier<\/small><\/span>/);
assert.doesNotMatch(sheet(),/data-dorm-expand|data-dorm-quality|data-dorm-quarter|data-build-slaves/,"les chantiers sont dans le parchemin Construction");
ui.setDormitoryBuild(true);
assert.equal($("dormitory-build").hidden,false);
// Le parchemin commun (Idan, 2026-12-26 : « fais une classe CSS pour tout harmoniser d'un coup plus tard ») : largeur,
// marges intérieures et écart entre les cartes dans :root, appliqués par .parchemin, jamais redéfinis par les lieux.
{
  const web=f=>fs.readFileSync(path.join(ROOT,"prototype-web",f),"utf8");
  const styles=web("styles.css");
  assert.match(styles,/--parchemin-pad:40px;--parchemin-pad-bas:40px;--parchemin-ecart:10px;/);
  assert.match(styles,/\.parchemin\{box-sizing:border-box;width:var\(--parchemin-w\);padding:var\(--parchemin-pad\) var\(--parchemin-pad\) var\(--parchemin-pad-bas\)\}/);
  assert.match(styles,/\.parchemin \.dorm-rows\{gap:var\(--parchemin-ecart\)\}/);
  for(const [f,markup] of [["index.html",'<nav id="merchant-home" class="dorm-sheet parchemin"'],
    ["parchemin-ui.js",'return `<${tag} class="${esc(classes)}">']])
    assert.ok(web(f).includes(markup),f+" : la classe commune");
  // Le Dispensaire, les Bains et le Sauna : le template des parchemins écrit la classe commune, leur page la leur.
  const pagesParchemins=require("../data/reference/parchemins.json").rows;
  for(const [cle,classe] of [["dispensaire","disp-home"],["bains","disp-home bath-home"],["sauna","disp-home bath-room"],
    ["ecole","magic-sheet"],["salle_ecole","magic-sheet"],["dortoir",""],["construction_dortoir","dorm-build-sheet"]])
    assert.equal(pagesParchemins.find(p=>p.cle===cle).classe,("dorm-sheet parchemin "+classe).trim(),cle+" : sa classe");
  assert.equal(pagesParchemins.find(p=>p.cle==="cantine").classe,"canteen-menu parchemin","la Cantine : sa classe");
  assert.ok(web("index.html").includes('<div class="dormitory-panel qm-menu">\n          <div class="dorm-sheet parchemin">'),"l'Intendance");
  // Les mercenaires présents : sa feuille, Échap qui le referme d'abord, la jauge du Dortoir partagée.
  assert.ok(web("index.html").includes('<link rel="stylesheet" href="presence.css" />'));
  assert.match(web("screen-ui.js"),/typeof campPresence!=="undefined"&&campPresence\.open\)\{\s*event\.preventDefault\(\);\s*presenceReset\(\);\s*renderBuildingPage\(\);/);
  assert.match(web("presence.css"),/\.dorm-sheet\.presence-sheet\{--presence-h:640px;position:fixed;/);
  assert.match(web("camp-buildings-ui.js"),/placesGauge\(used,capacity,\{count:dormitoryPlacesText\}\)/);
  for(const f of ["intendance.css","merchant-home.css","dispensary.css","baths.css","magic-school.css"])
    assert.doesNotMatch(web(f),/padding:40px 40px \d+px/,f+" : pas de marge intérieure locale");
}
assert.match(build(),/^<div class="dorm-sheet parchemin dorm-build-sheet">\s*<p class="titre-carte" tabindex="-1">Construction<\/p>\s*<button type="button" class="sheet-close croix" data-dorm-build-close/);
assert.match(build(),/data-dorm-vip disabled>[\s\S]*?<b>Construire une chambre VIP<\/b><small>À venir<\/small>/);
assert.match(sheet(),/data-dorm-build aria-pressed="true"/);
assert.doesNotMatch(dormitory(),/← Ma Compagnie/,"pas de bouton retour : la barre du bas mène partout");
// Rien sous le nom, comme sur tous les parchemins (Idan, 2026-12-27 : « Vire la ligne sous le nom. Elle ne doit jamais
// etre là »).
assert.match(dormitory(),/<p class="titre-carte" tabindex="-1">Dortoir<\/p>\s*<div class="sous-titre-niveau"><span class="stn-nom">Paille humide<\/span><span class="stn-niveau">Niveau 0<\/span><\/div>/);
assert.doesNotMatch(dormitory(),/stn-detail/);
assert.match(dormitory(),/<strong>0 \/ 25 places<\/strong><span>25 places libres<\/span>/);
assert.match(dormitory(),/<div class="dorm-bar" role="meter"[^>]*aria-valuemax="25" aria-valuenow="0"><i style="width:0%"><\/i><\/div>/);
assert.match(dormitory(),/Quartiers du lieutenant : aucun<\/p>/,"pas de quartier : « aucun » (Idan, 2026-12-27), pas de lien");
const row=(attr,body)=>new RegExp('<button type="button" class="dorm-row(?: dorm-row--action)?" '+attr+'>[\\s\\S]*?'+body);
// L'or, puis le bois et la pierre (Idan, 2026-12-24), puis les jours.
const chip=(kind,picto,n,label)=>`<span class="dorm-cost dorm-cost--${kind}"><img src="assets/hud/${picto}.webp" alt="">${n}<span class="sr-only"> ${label}</span></span>`;
const costs=(gold,days,wood=0,stone=0)=>`<img src="assets/hud/picto-or.webp" alt="">${gold}<span class="sr-only"> PO</span></span>${wood?chip("wood","picto-bois",wood,"bois"):""}${stone?chip("stone","picto-pierre",stone,"pierre"):""}</span><span class="dorm-days"><svg[^]*?</svg>${days}<span aria-hidden="true"> j</span><span class="sr-only"> jour${days>1?"s":""}</span>`;
assert.match(dormitory(),row("data-dorm-expand",'<b>Agrandir</b><small>\\+5 places</small>[\\s\\S]*?'+costs(100,2,40)));
// La case des esclaves, au-dessus des chantiers.
assert.match(dormitory(),/data-dorm-build-close aria-label="Fermer la construction">×<\/button>\s*<label class="build-slaves" data-bulle="Or du chantier \+50 %, durée divisée par 2"><input type="checkbox" data-build-slaves><i class="build-slaves-box" aria-hidden="true"><\/i><span>Faire venir des esclaves<\/span><\/label>\s*<div class="dorm-rows">/);
// La case du kit doré d'Idan (Idan, 2026-12-24 : « un peu plus joli »), vide ou cochée ; la vraie case cachée dessous.
{
  const css=fs.readFileSync(path.join(ROOT,"prototype-web","styles.css"),"utf8");
  assert.match(css,/\.build-slaves input\{position:absolute;width:1px;height:1px;margin:0;opacity:0;pointer-events:none\}/);
  assert.match(css,/\.build-slaves-box\{[^}]*background:url\("assets\/kit\/icones\/case-vide\.webp"\)/);
  assert.match(css,/\.build-slaves input:checked\+\.build-slaves-box\{background:url\("assets\/kit\/icones\/case-cochee\.webp"\)/);
  for(const icon of ["case-vide","case-cochee"]) assert.ok(fs.existsSync(path.join(ROOT,"prototype-web","assets","kit","icones",icon+".webp")),icon);
}
assert.match(dormitory(),row("data-dorm-quality",'<b>Améliorer<i class="dorm-info" data-bulle="Renommée \\+50, affinité \\+5, fatigue −10 %">i</i></b><small>Réduit la fatigue</small>[\\s\\S]*?'+costs(500,3,160,40)));
assert.match(dormitory(),row('data-dorm-quarter data-bulle="Quartier du lieutenant n° 1"','<b>Quartier du lieutenant</b><small>Construire</small>[\\s\\S]*?'+costs("1 000",5,260,140)));
// Sans le capitaine, comme le titre de la liste à côté (Idan, 2026-12-22) : ici, le capitaine seul.
assert.match(dormitory(),row('data-open-camp-scene="mercenaries" data-destination="Mes mercenaires"','<b>Mes mercenaires</b><small>0 mercenaire</small>'));
for(const icon of ["agrandir","ameliorer","quartier","mercenaires","lit","chevrons"]){
  assert.match(dormitory(),new RegExp(`src="assets/dormitory/icones/${icon}\\.webp"`),icon);
  assert.ok(fs.existsSync(path.join(ROOT,"prototype-web","assets","dormitory","icones",icon+".webp")),icon);
}
// La case cochée : les prix avec des esclaves ; décochée, ceux d'avant.
ui.chooseBuildSlaves(true);
assert.match(dormitory(),/<input type="checkbox" data-build-slaves checked><i class="build-slaves-box" aria-hidden="true"><\/i><span>Faire venir des esclaves<\/span>/);
assert.match(dormitory(),row("data-dorm-expand",'<b>Agrandir</b>[\\s\\S]*?'+costs(150,1,40)));
ui.chooseConstructionList("build");
assert.match(list(),/<label class="build-slaves"[^>]*><input type="checkbox" data-build-slaves checked><i class="build-slaves-box" aria-hidden="true"><\/i><span>Faire venir des esclaves<\/span><\/label>/,"aussi dans les listes de Construction");
ui.chooseConstructionList(null);
ui.chooseBuildSlaves(false);
assert.match(dormitory(),row("data-dorm-expand",'<b>Agrandir</b>[\\s\\S]*?'+costs(100,2,40)));
ui.expandDormitory();
assert.deepEqual(log.at(-1),{message:"Agrandissement du dortoir lancé : 100 PO, 40 bois, +5 places dans 2 jours.",kind:"gear"});
assert.deepEqual([saved,rendered],[1,1]);
ui.renderCampBuildings();
assert.match(dormitory(),/<p class="dorm-work"><svg[^]*?<\/svg>Chantier en cours : \+5 places, prêtes dans 2 jours\.<\/p>/);
assert.ok(!sheet().includes("dorm-work")&&build().includes("dorm-work"),"le chantier en cours, dans le parchemin Construction (Idan, 2026-12-26)");
assert.match(dormitory(),/data-dorm-expand disabled>[\s\S]*data-dorm-quality disabled>[\s\S]*data-dorm-quarter disabled data-bulle=/,"pas de second chantier");
assert.match(dormitory(),/data-open-camp-scene="mercenaries" data-destination="Mes mercenaires">/,"ses mercenaires, toujours");
ui.chooseConstructionList("upgrade");
assert.match(list(),/<h3>Dortoir<\/h3><p>Chantier en cours<\/p>/,"le chantier se voit aussi dans Construction");
rules.advanceTime(game.campaign,1);
ui.renderCampBuildings();
assert.match(dormitory(),/prêtes dans 1 jour\./);
rules.advanceTime(game.campaign,1);
game.campaign.company.gold=300;
ui.renderCampBuildings();
assert.match(list(),/<h3>Dortoir<\/h3><p>Niveau 0 · 0 \/ 30 places occupées<\/p>/);
assert.doesNotMatch(list(),/Chantier en cours/);
ui.chooseConstructionList(null);
assert.match(dormitory(),row("data-dorm-expand",'<span class="dorm-cost"><img src="assets/hud/picto-or.webp" alt="">120<'));
assert.match(dormitory(),row("data-dorm-quality disabled",'<span class="dorm-cost is-short"><img src="assets/hud/picto-or.webp" alt="">500<'),"pas assez d’or : grisé, le prix en rouge");
game.campaign.company.gold=5000;
ui.improveDormitory();
assert.deepEqual(log.at(-1),{message:"Amélioration du dortoir lancée : Paillasses (niveau 1), 500 PO, 160 bois, 40 pierre, prêt dans 3 jours.",kind:"gear"});
ui.renderCampBuildings();
assert.match(dormitory(),/Chantier en cours : Paillasses \(niveau 1\), prêt dans 3 jours\./);
ui.logDormitoryWork({kind:"dormitory_quality",level:1,name:"Paillasses",renown:50,affinity:5,members:12});
assert.deepEqual(log.at(-1),{message:"Le dortoir passe au niveau 1 : Paillasses. Renommée +50 ; affinité +5 pour 12 mercenaires.",kind:"turn"});
ui.logDormitoryWork({kind:"lieutenant_quarter",number:1});
assert.deepEqual(log.at(-1),{message:"Le quartier du lieutenant n° 1 est prêt au dortoir.",kind:"turn"});
ui.logDormitoryWork({kind:"dormitory",places:5,capacity:45});
assert.deepEqual(log.at(-1),{message:"Le dortoir est agrandi : +5 places, 45 en tout.",kind:"turn"});
// Quartier du lieutenant : bloqué tant que le dortoir n'a pas le niveau demandé, puis un chantier comme les autres.
Object.assign(game.campaign.company.camp,{construction:null,dormitoryQuality:1,lieutenantQuarters:1});
game.campaign.company.gold=10000;game.campaign.company.wood=5000;game.campaign.company.stone=5000;
ui.renderCampBuildings();
assert.match(dormitory(),/Quartiers du lieutenant : 1<\/p>/,"plus de lien Mes lieutenants : les cases les montrent (Idan, 2026-12-26)");
assert.match(dormitory(),row('data-dorm-quarter disabled data-bulle="Quartier du lieutenant n° 2"','<small>Dortoir de niveau 2 requis</small>[\\s\\S]*?<span class="dorm-cost">[^]*?4 000<'));
game.campaign.company.wood=0;
ui.renderDormitory();
assert.match(dormitory(),/Dortoir de niveau 2 requis[^]*?dorm-cost--wood is-short/);
game.campaign.company.wood=5000;
game.campaign.company.camp.dormitoryQuality=2;
ui.renderDormitory();
assert.match(dormitory(),row('data-dorm-quarter data-bulle="Quartier du lieutenant n° 2"','<small>Construire</small>[\\s\\S]*?'+costs("4 000",10,850,750)));
ui.buildLieutenantQuarter();
assert.deepEqual(log.at(-1),{message:"Construction lancée : quartier du lieutenant n° 2, 4 000 PO, 850 bois, 750 pierre, prêt dans 10 jours.",kind:"gear"});
ui.renderCampBuildings();
assert.match(dormitory(),/<p class="dorm-work"><svg[^]*?<\/svg>Chantier en cours : quartier du lieutenant n° 2, prêt dans 10 jours\.<\/p>/);
game.campaign.company.camp.lieutenantQuarters=6;
game.campaign.company.camp.construction=null;
ui.renderDormitory();
assert.match(dormitory(),row("data-dorm-quarter disabled","<b>Quartier du lieutenant</b><small>Tous construits</small>"));
// Le fond suit le niveau : une image par niveau, de 0 à 10, toutes présentes.
for(const level of [1,2,7,10]){
  game.campaign.company.camp.construction=null;
  game.campaign.company.camp.dormitoryQuality=level;
  ui.renderDormitory();
  assert.equal(styles["--dormitory-bg"],`url("https://jeu.test/assets/dormitory/dortoir-${level}.jpg")`);
}
assert.match(dormitory(),/<span class="stn-nom">Quartiers de seigneur<\/span>[\s\S]*<b>Améliorer<\/b><small>Qualité maximale<\/small>/);
for(const row of reference.dormitoryQuality.rows){
  assert.equal(row.image,`dortoir-${row.niveau}.jpg`);
  assert.ok(fs.existsSync(path.join(ROOT,"prototype-web","assets","dormitory",row.image)),row.image);
  assert.ok(fs.existsSync(path.join(ROOT,"assets-src","fonds","Dortoirs",row.image)),"master "+row.image);
}

// Branchements : la page, le rendu, le journal du matin, la Renommée.
const index=fs.readFileSync(path.join(ROOT,"prototype-web","index.html"),"utf8");
// La fenêtre Construction (Idan, 2026-12-23) : ni postes ni lieutenants ; les lieutenants, dans leur fenêtre (Dortoir).
assert.match(index,/data-camp-scene-panel="company" aria-label="Construction">\s*<section id="camp-buildings" class="dormitory-panel" aria-label="Construction"><\/section>\s*<section id="construction-list" class="dorm-build-panel" aria-label="Liste de construction" hidden><\/section>/);
assert.doesNotMatch(index,/company-posts|company-steward-panel|id="medic-panel"|id="director-panel"/,"les postes se nomment sur la page de leur bâtiment");
assert.match(index,/<section id="dormitory-view" class="dormitory-panel"><\/section>\s*<section id="dormitory-build" class="dorm-build-panel" aria-label="Construction du dortoir" hidden><\/section>\s*<!--/);
assert.doesNotMatch(index,/captain-summary/,"le capitaine et les postes passent dans Mes mercenaires (Idan, 2026-12-01)");
assert.match(index,/<script src="camp-buildings-ui.js"><\/script>/);
assert.match(index,/<section class="camp-scene hidden dormitory-scene" data-camp-scene-panel="dormitory" aria-label="Dortoir">[\s\S]*?<section id="dormitory-view" class="dormitory-panel"><\/section>/);
// Le parchemin d'Idan, à gauche ; pas de « Retour au camp » au dortoir.
const css=fs.readFileSync(path.join(ROOT,"prototype-web","styles.css"),"utf8");
// Une seule règle pour tous les parchemins, bord et ombre en jetons (audit, étape 3 ; Idan, 2026-12-27 : « On change un
// truc, ça doit changer partout ») : dans commun.css, pour le camp, la création et les discussions ; l'École, les
// recrues, la bande de l'École et la bulle des tags lisent le jeton du bord ; plus aucune épaisseur écrite en dur.
const commun=fs.readFileSync(path.join(ROOT,"prototype-web","commun.css"),"utf8");
assert.match(commun,/:root\{--parchemin-bord:80px;--parchemin-ombre:drop-shadow\(0 20px 28px rgba\(0,0,0,\.65\)\)\}/);
assert.match(commun,/:is\(\.dorm-sheet,\.mission-recruits,\.canteen-menu,\.parch,\.conv-page\)::before\{[^}]*border-image:url\("assets\/creation\/parchemin\.webp"\) 180 fill \/ var\(--parchemin-bord\) stretch;[^}]*filter:var\(--parchemin-ombre\)\}/);
for(const f of ["styles.css","creation-capitaine.css","magic-school.css"]){
  const t=fs.readFileSync(path.join(ROOT,"prototype-web",f),"utf8");
  assert.doesNotMatch(t,/parchemin\.webp"\) 1[78]0 fill \/ \d+px/,f+" : pas d'épaisseur de parchemin en dur");
}
assert.match(fs.readFileSync(path.join(ROOT,"prototype-web","magic-school-ui.js"),"utf8"),/getPropertyValue\("--parchemin-bord"\)/,"l'École (canvas) lit le jeton");
assert.match(css,/\.dormitory-scene \.camp-scene-nav\{display:none\}/);
const screen=fs.readFileSync(path.join(ROOT,"prototype-web","screen-ui.js"),"utf8");
assert.match(screen,/const CAMP_SCENES=\["company","dormitory",/);
assert.match(screen,/open\.dataset\.destination\|\|open\.textContent\.trim\(\)/);
assert.match(fs.readFileSync(path.join(ROOT,"prototype-web","styles.css"),"utf8"),/\[data-camp-scene="dormitory"\]::before \{\s*background-image: var\(--dormitory-bg/);
const main=fs.readFileSync(path.join(ROOT,"prototype-web","ui.js"),"utf8");
assert.match(main,/renderCampBuildings\(\);/);
assert.match(main,/initializeCampBuildingsUi\(\);/);
assert.match(main,/" \+ dortoir " \+ fmt\(renown\.parts\.camp\)/);
assert.match(fs.readFileSync(path.join(ROOT,"prototype-web","tavern-ui.js"),"utf8"),/logDormitoryWork\(report\.built\)/);
assert.match(fs.readFileSync(path.join(ROOT,"prototype-web","reference-data.js"),"utf8"),/dormitoryQuality: "dormitory-quality\.json"/);

// Les lieutenants au Dortoir (Idan, 2026-12-26) : six cases sous les quartiers ; un lieutenant (sa fiche au clic), un
// quartier libre (proposer le poste, grisé si on ne peut pas nommer), un quartier à construire (grisé).
{
  const officers=[{id:7,name:"Argosh"}];
  const stub={quarters:3,block:i=>i>=1?{reason:"Il faut 20 mercenaires dans la compagnie pour un lieutenant de plus."}:null};
  const card=new Function("game","fmt","esc","campaignRules","lieutenantRules","renderAvatar",
    js+"\nreturn {dormitoryLieutenants,renderDirectorCard};")(
    {referenceData:{}},fmt,esc,()=>({lieutenantQuarters:()=>stub.quarters}),
    ()=>({lieutenantsOf:()=>officers,blocker:(c,extra=0)=>stub.block(extra),candidates:()=>[{id:9}]}),m=>`<avatar ${m.id}>`);
  const html=card.dormitoryLieutenants({});
  assert.equal((html.match(/class="carte-directeur carte-directeur--petite/g)||[]).length,6);
  assert.match(html,/^<div class="dorm-lieutenants"><div class="carte-directeur carte-directeur--petite">[\s\S]*?data-character-id="7"[\s\S]*?<span class="cd-titre">Lieutenant<\/span><span class="cd-nom">Argosh<\/span>/);
  assert.doesNotMatch(html,/cd-parler/,"pas d'icône de discussion");
  assert.match(html,/<button type="button" class="cd-avatar cd-plus" data-lieutenants-open="pick" aria-label="Proposer le poste">/,"le quartier libre ouvre le choix");
  assert.match(html,/data-bulle="Il faut 20 mercenaires[^"]*"[\s\S]*?data-lieutenants-open="pick" disabled/,"grisé quand on ne peut pas nommer");
  assert.equal((html.match(/Quartier à construire/g)||[]).length,3);
  // Un marchand (Idan, 2026-12-26) : pas de fiche à ouvrir (open:""), la discussion grisée.
  const shop=card.renderDirectorCard({holder:{id:"village",name:"Serge Quivantou"},title:"Marchand du village",avatar:"<img>",open:"",talk:"disabled"});
  assert.match(shop,/<span class="cd-avatar"><img><\/span><span class="cd-texte"><span class="cd-titre">Marchand du village<\/span><span class="cd-nom">Serge Quivantou<\/span><\/span>/);
  assert.doesNotMatch(shop,/data-character-id/);
  assert.match(shop,/<button type="button" class="cd-parler" disabled aria-label="Discuter avec Serge Quivantou">/);
}
// L'icône de discussion d'un directeur (Idan, 2026-12-27 : « Fait la même regle que le bouton discuter ») : elle suit le
// bouton Discuter de sa fiche (full-sheet-ui.js, ficheParlable) ; grisée avec son texte en bulle, sinon elle ouvre la
// discussion.
{
  const absent={id:4,name:"Thurka Sangnoir",firstName:"Thurka"},present={id:5,name:"Goruk"};
  const card=new Function("game","fmt","esc","campaignRules","renderAvatar","ficheParlable",js+"\nreturn {renderDirectorCard};")(
    {referenceData:{}},fmt,esc,()=>({}),m=>`<avatar ${m.id}>`,c=>c===absent?{ok:false,raison:"Thurka n'est pas au camp."}:{ok:true,raison:""});
  const loin=card.renderDirectorCard({holder:absent,title:"Médecin"});
  assert.match(loin,/<button type="button" class="cd-parler" aria-disabled="true" data-bulle="Thurka n'est pas au camp\." aria-label="Discuter avec Thurka Sangnoir">/);
  assert.doesNotMatch(loin,/data-character-talk/,"grisée : rien à ouvrir");
  assert.match(card.renderDirectorCard({holder:present,title:"Médecin"}),/<button type="button" class="cd-parler" data-character-talk="5" aria-label="Discuter avec Goruk">/);
  assert.doesNotMatch(main,/talkBlockedReason/,"pas de deuxième règle");
  assert.match(main,/if \(!c \|\| \(typeof ficheParlable === "function" && !ficheParlable\(c\)\.ok\)\) return;/,"le clic non plus");
}

// La discussion propre à un poste (talk, l'intendant) suit aussi la règle (Idan, 2026-12-27) ; un marchand (talk
// "disabled") garde son bouton natif.
{
  const loin={id:4,name:"Thurka Sangnoir"};
  const card=new Function("game","fmt","esc","campaignRules","renderAvatar","ficheParlable",js+"\nreturn {renderDirectorCard};")(
    {referenceData:{}},fmt,esc,()=>({}),m=>`<avatar ${m.id}>`,c=>c===loin?{ok:false,raison:"Thurka n'est pas au camp."}:{ok:true,raison:""});
  const steward=card.renderDirectorCard({holder:loin,title:"Intendant",talk:"data-steward-talk"});
  assert.match(steward,/class="cd-parler" aria-disabled="true" data-bulle="Thurka n'est pas au camp\."/);
  assert.doesNotMatch(steward,/data-steward-talk/,"l'intendant absent : rien à ouvrir");
  assert.match(card.renderDirectorCard({holder:{id:5,name:"Goruk"},title:"Intendant",talk:"data-steward-talk"}),/class="cd-parler" data-steward-talk/);
  assert.match(card.renderDirectorCard({holder:{id:9,name:"Serge"},title:"Marchand",talk:"disabled",open:""}),/class="cd-parler" disabled/);
  const stewardUi=fs.readFileSync(path.join(ROOT,"prototype-web","steward-ui.js"),"utf8");
  assert.match(stewardUi,/if\(!steward\|\|\(typeof ficheParlable==="function"&&!ficheParlable\(steward\)\.ok\)\) return false;/,"sa discussion non plus");
  assert.match(fs.readFileSync(path.join(ROOT,"prototype-web","journal-ui.js"),"utf8"),/if\(currentSteward\(\)&&openStewardTalk\(\)\) stewardTalk\("debts"\);/);
}

console.log("Dortoir : agrandir, qualité (Renommée, affinité), un chantier à la fois, sauvegarde, Ma Compagnie, écran Dortoir et ses fonds, lieutenants — OK");
