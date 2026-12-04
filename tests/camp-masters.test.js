"use strict";

// Les maîtres (Idan, 2026-11-03 : « Oui pour les maîtres, et je garde tes noms dandy ») : le Doctore au Ludus, le Vétéran
// à l'Académie de la survie, le Maître des lames au Cercle des Fines Lames, nommés comme le directeur de l'École (bâtiment
// construit, refus, retour sur le terrain, en mission, au dortoir) ; ils aident à l'entraînement libre de
// leur bâtiment comme le directeur à l'École (test + Charisme / 10 + affinité / 10 ; gain × (1 + niveau / 100) ×
// (1 + Transmission / 100), niveau : leur valeur dans ce que travaille la salle) et gagnent 20 XP de Transmission par
// élève de leur bâtiment. Un panneau par maître dans Ma Compagnie et sur la page de son bâtiment, une fois celui-ci construit.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createGenerator}=require("../game-core/mercenary-generator.js");
const {createTavernRules}=require("../game-core/tavern.js");
const {createCampaignRules}=require("../game-core/campaign.js");
const {createSchoolDirectorRules}=require("../game-core/school-director.js");
const {createSchoolTrainingRules}=require("../game-core/school-training.js");
const {createStewardRules}=require("../game-core/steward.js");
const {createMedicRules}=require("../game-core/medic.js");
const {createLieutenantRules}=require("../game-core/lieutenants.js");
const Posts=require("../game-core/camp-posts.js");

const ROOT=path.resolve(__dirname,"..");
const source=fs.readFileSync(path.join(ROOT,"prototype-web","reference-data.js"),"utf8");
const block=source.slice(source.indexOf("REFERENCE_FILES"),source.indexOf("};",source.indexOf("REFERENCE_FILES")));
const files=Object.fromEntries([...block.matchAll(/^\s*(\w+):\s*"([\w.-]+\.json)"/gm)].map(m=>[m[1],m[2]]));
assert.equal(files.campMastersDialogue,"camp-masters-dialogue.json","le jeu charge les textes des maîtres");
const reference=Object.fromEntries(Object.entries(files).map(([k,f])=>[k,JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference",f),"utf8"))]));

// Les postes : le directeur et les trois maîtres, chacun dans son bâtiment.
assert.deepEqual(Posts.POSTS.map(p=>[p.key,p.building,p.title]),[["director","magic_school","Le directeur de l’École"],
  ["doctore","ludus","Le Doctore"],["veteran","survival_academy","Le Vétéran"],["bladeMaster","blade_circle","Le Maître des lames"],
  // L'Alchimiste (Idan, 2026-11-03 : « En fait, on va nommer un alchimiste comme chef de salle ! »).
  ["alchemist","alchemy_lab","L’Alchimiste"],["pleasureMaster","pleasure_palace","Le Maître des plaisirs"],
  // Le Dresseur (Idan, 2026-11-07 : « la grange du dresseur et y nommer un mercenaire maître »).
  ["trainer","trainer_barn","Le Dresseur"]]);
for(const p of Posts.POSTS) assert.ok(reference.campBuildings.rows.some(r=>r.code===p.building&&!r.requiert),p.building);

let seed=17;
const random=()=>((seed=(seed*16807)%2147483647)/2147483647);
const generator=createGenerator(reference,{random,nameGenerator:(people,id)=>people+" "+id});
const rules=createCampaignRules({generator,tavern:createTavernRules({random:()=>0.999,reference}),reference,random});
const captain=generator.createCaptain({id:1});
const state=rules.createCampaign({captain,squad:[2,3,4,5,6].map(id=>generator.createMercenary({id,captain}))});
const [, brute, survivor, fencer, other]=state.company.roster;
assert.deepEqual([state.company.doctoreId,state.company.veteranId,state.company.bladeMasterId],[null,null,null]);

const buildingLevel=(s,code)=>rules.buildingLevel(s,code);
const post=key=>createSchoolDirectorRules({reference,buildingLevel,post:key});
const doctore=post("doctore"),veteran=post("veteran"),bladeMaster=post("bladeMaster"),director=post("director");

// Nomination : le bâtiment d'abord, jamais le capitaine ; il accepte toujours, +10 d'affinité (Idan, 2026-12-01).
assert.deepEqual(doctore.offer(state,brute.id),{ok:false,reason:"Il faut d’abord construire le Ludus."});
assert.equal(veteran.offer(state,survivor.id).reason,"Il faut d’abord construire l’Académie de la survie.");
assert.equal(bladeMaster.offer(state,fencer.id).reason,"Il faut d’abord construire le Cercle des Fines Lames.");
state.company.camp.buildings={ludus:{level:1,construction:null},survival_academy:{level:1,construction:null},
  blade_circle:{level:1,construction:null},magic_school:{level:1,construction:null}};
assert.deepEqual(doctore.offer(state,captain.id),{ok:false,reason:"Le capitaine ne peut pas diriger le Ludus."});
const named=doctore.offer(state,brute.id);
assert.deepEqual([named.accepted,named.affinityDelta,state.company.doctoreId,state.company.doctoreSince],[true,10,brute.id,state.day]);
assert.deepEqual(brute.history.log.filter(e=>e.kind==="doctore").map(e=>e.accepted),[true]);
assert.equal(doctore.offer(state,other.id).reason,"Le Ludus a déjà un Doctore.");
assert.equal(doctore.offer(state,brute.id).reason,"Il dirige déjà le Ludus.");
assert.equal(veteran.offer(state,survivor.id).accepted,true);
assert.equal(bladeMaster.offer(state,fencer.id).accepted,true);
assert.deepEqual(Posts.mastersOf(state),{ludus:brute,survival_academy:survivor,blade_circle:fencer});

// Un seul poste par mercenaire ; hors mission comme le directeur.
assert.equal(veteran.canOffer(state,brute).reason,"Le Doctore ne peut pas diriger l’Académie.");
assert.equal(director.canOffer(state,fencer).reason,"Le Maître des lames ne peut pas diriger l’École.");
assert.equal(createStewardRules({reference,random:()=>0}).offer(state,brute.id).reason,"Le Doctore ne peut pas être intendant.");
assert.equal(createMedicRules({reference,dispensaryLevel:()=>1}).offer(state,survivor.id).reason,"Le Vétéran ne peut pas être médecin.");
assert.equal(createLieutenantRules({reference}).canPromote(state,fencer).reason,"Le Maître des lames ne peut pas être lieutenant.");
// Les maîtres partent en mission (Idan, 2026-12-01 : « le maître peut s'absenter pour aller se battre mais pas
// s'entraîner ») : en contrat (la garde du corps : bodyguard.test.js), à leur poste.
state.missionBoard={offer:{id:"contrat",code:"cleanup",distance:1}};
const leaving=rules.departExpedition(state,[other.id,survivor.id]);
assert.equal(leaving.ok,true,"le Vétéran part en contrat");
assert.equal(state.company.veteranId,survivor.id,"il garde son poste");
rules.cancelExpedition(state,leaving.expedition.id);
state.missionBoard=null;
const used=rules.dormitoryUsed(state);
state.company.doctoreId=null;
assert.equal(rules.dormitoryUsed(state),used,"il dort au dortoir (Idan, 2026-12-01 : « On va les laisser en dortoir »)");
state.company.doctoreId=brute.id;

// Le test et le gain dans une aile du Ludus : le Doctore aide comme le directeur à l'École.
const training=createSchoolTrainingRules({reference,affinity:{affinity:()=>({ok:true,initial:20})}});
const student={id:"s",name:"Élève",stats:{Volonté:50,Endurance:50,Force:40}};
const master={id:"m",name:"Maître",stats:{Force:60,Charisme:30},skills:{camp:{"Transmission du savoir":40}}};
const mill={code:"ludus_force",building:"ludus",trains:"Force",learnWith:"Endurance",level:1,places:2};
assert.equal(training.trainingChance(student).delta,0);
assert.equal(training.trainingChance(student,master).delta,3+2,"Charisme 30 / 10 + affinité 20 / 10");
assert.equal(training.directorLevel(master,mill),60,"sa Force à la Meule");
assert.equal(training.dailyXp(student,mill),88,"80 × 50 / 50 × 1,1 (XP doublée deux fois, Idan, 2026-11-07 et 2026-11-08)");
assert.equal(training.dailyXp(student,mill,master),Math.round(88*1.6*1.4),"× (1 + 60 / 100) × (1 + 40 / 100)");
assert.equal(training.directorLevel(master,{code:"survival_fire",building:"survival_academy",trains:"Résistance au feu"}),0);
const always=createSchoolTrainingRules({reference,random:()=>0});
const run=always.runDay({rooms:[mill,{code:"blade_circle",building:"blade_circle",trains:"Dextérité",learnWith:"Dextérité",level:1,places:1}],
  candidates:[student,{id:"t",name:"Autre",stats:{Volonté:50,Endurance:50,Force:30,Dextérité:20}}],masters:{ludus:master}});
// L'autre va au Cercle (là où il est le plus doué), sans maître : 80 × 20 / 50 × 1,1 (XP doublée deux fois, Idan, 2026-11-07 et 2026-11-08).
assert.deepEqual(run.entries.map(e=>[e.id,e.code,e.xp]),[["t","blade_circle",35],["s","ludus_force",197]]);
assert.deepEqual([run.masterXp,run.directorXp],[{ludus:20},0],"20 XP de Transmission par élève de son bâtiment");

// Le matin du camp : chaque maître compte les élèves de son bâtiment ; les maîtres ne s'entraînent pas.
const day=rules.runSchoolDay(state);
const roomOf=new Map(rules.trainingRooms(state).map(r=>[r.code,r.building]));
for(const p of Posts.POSTS.slice(1)){
  const students=day.entries.filter(e=>e.code&&roomOf.get(e.code)===p.building).length;
  assert.equal(day.masterXp[p.building]||0,20*students,p.key);
}
assert.ok(!day.entries.some(e=>[brute.id,survivor.id,fencer.id].includes(e.id)),"les maîtres enseignent");

// Lui retirer le poste : comme le directeur, −10 d'affinité ; ses jours en poste au journal.
state.day+=3;
const back=doctore.recall(state);
assert.deepEqual([back.accepted,back.days,back.affinityDelta,state.company.doctoreId,brute.history.doctoreDays],[true,3,-10,null,3]);
assert.equal(doctore.totalDirectorDays(state,brute),3);
assert.deepEqual(brute.history.log.filter(e=>e.kind==="doctore_recall").map(e=>e.days),[3]);
// Il quitte la compagnie : le poste se libère.
Posts.release(state,fencer);
assert.equal(state.company.bladeMasterId,null);
state.company.bladeMasterId=fencer.id;

// L'Alchimiste : nommé de même au Labo d'alchimie (« d'Alchimiste », élidé).
const alchemist=post("alchemist");
assert.equal(alchemist.offer(state,other.id).reason,"Il faut d’abord construire le Labo d’alchimie.");
assert.equal(alchemist.recall(state).reason,"Le Labo n’a pas d’Alchimiste.");
state.company.camp.buildings.alchemy_lab={level:1,construction:null};
assert.equal(alchemist.offer(state,other.id).accepted,true);
assert.equal(createStewardRules({reference,random:()=>0}).offer(state,other.id).reason,"L’Alchimiste ne peut pas être intendant.");
assert.equal(alchemist.offer(state,brute.id).reason,"Le Labo a déjà un Alchimiste.");
state.company.alchemistId=null;

// Textes : chaque maître a ses répliques (avec les communes), son titre, ses lignes de journal et son compteur.
const copy=reference.campMastersDialogue;
const sheet=reference.characterSheetCopy.history;
for(const key of ["doctore","veteran","bladeMaster","alchemist","pleasureMaster","trainer"]){
  const own=copy.masters[key];
  assert.ok(own.offer.accepted.length>=3,key);
  for(const mood of ["flattered","vexed"]) assert.equal(own.offer[mood],undefined,`${key} : plus de refus`);
  assert.ok(own.panel.title&&own.panel.appoint&&own.offer.proposal&&own.offer.outcome_accepted.includes("{affinite}")&&own.recall.outcome.includes("{affinite}")&&own.label);
  assert.ok(sheet.events[key].accord&&sheet.events[key+"_recall"].accord,key);
  assert.ok(sheet.counters.some(k=>k.key===key+"Days"&&k.hideZero),key);
}

// Interface : un panneau par maître, à côté du directeur ; rendu une fois le bâtiment construit.
const html=fs.readFileSync(path.join(ROOT,"prototype-web","index.html"),"utf8");
assert.match(html,/<div id="director-panel" class="steward-panel director-panel"><\/div><div id="doctore-panel" class="steward-panel director-panel"><\/div><div id="veteran-panel" class="steward-panel director-panel"><\/div><div id="blade-master-panel" class="steward-panel director-panel"><\/div><div id="alchemist-panel" class="steward-panel director-panel"><\/div><div id="pleasure-master-panel" class="steward-panel director-panel"><\/div>/);
assert.match(html,/<script src="\/core\/camp-posts\.js"><\/script>\s*<script src="\/core\/steward\.js"><\/script>/);
// Les nominations quittent l'Intendance (Idan, 2026-12-01 : « Ça n'a rien à faire là. On va les mettre dans ma compagnie
// et dans chaque bâtiment ») : tous les postes dans Ma Compagnie, chacun sur la page de son bâtiment.
assert.match(html,/<section id="lieutenants-panel"[^>]*><\/section>[\s\S]*?<section class="company-posts" aria-label="Postes"><h3>Postes<\/h3><div class="role-panels company-post-panels"><div id="company-steward-panel" class="steward-panel"><\/div><div id="medic-panel"/);
const quartermasterUi=fs.readFileSync(path.join(ROOT,"prototype-web","quartermaster-ui.js"),"utf8");
assert.doesNotMatch(quartermasterUi,/renderMedicPanel|renderSchoolDirectorPanel|renderCampMasterPanels/);
assert.match(quartermasterUi,/renderStewardPanel\(\);/,"l'intendant reste à l'Intendance");
assert.match(fs.readFileSync(path.join(ROOT,"prototype-web","school-director-ui.js"),"utf8"),/function renderCompanyPosts\(\)\{\s*if\(typeof renderStewardPanel==="function"\) renderStewardPanel\(\$\("company-steward-panel"\)\);\s*if\(typeof renderMedicPanel==="function"\) renderMedicPanel\(\);\s*renderSchoolDirectorPanel\(\);\s*renderCampMasterPanels\(\);/);
assert.match(fs.readFileSync(path.join(ROOT,"prototype-web","ui.js"),"utf8"),/renderLieutenants\(\);\s*\/\/[^\n]*\n\s*if \(typeof renderCompanyPosts === "function"\) renderCompanyPosts\(\);/);
const elements={};
const $=id=>elements[id]||(elements[id]={innerHTML:""});
const fmt=value=>String(Math.round(Number(value)||0));
const esc=value=>String(value??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const fill=(text,vars,female)=>String(text||"").replace(/\{(\w+)\}/g,(_,k)=>vars[k]??"").replace(/\{([^|}]*)\|([^}]*)\}/g,(_,m,f)=>female?f:m);
const js=fs.readFileSync(path.join(ROOT,"prototype-web","school-director-ui.js"),"utf8");
const ui=new Function("game","$","fmt","esc","campaignRules","renderAvatar","stewardDays","MercenairesRecruitDialogue",
  js+"\nreturn {renderSchoolDirectorPanel,renderCampMasterPanels,campPostLabel};")(
  {campaign:state,referenceData:reference},$,fmt,esc,()=>rules,()=>"",n=>n+" jours",{fill,firstName:m=>m.name});
ui.renderCampMasterPanels();
assert.match(elements["doctore-panel"].innerHTML,/<summary class="talk-offer-btn" title="Il accepte toujours le poste, et son affinité avec vous monte\. Il part toujours en mission\.">Nommer un Doctore<\/summary>/);
const order=[...elements["doctore-panel"].innerHTML.matchAll(/title="Résistance physique (\d+)">[\s\S]*?<small>\1<\/small>/g)].map(m=>Number(m[1]));
assert.ok(order.length>=1&&order.join()===[...order].sort((a,b)=>b-a).join(),"les plus résistants d'abord");
assert.match(elements["doctore-panel"].innerHTML,/class="steward-pick" data-post="doctore" data-director-offer="/);
for(const id of [captain.id,survivor.id,fencer.id]) assert.doesNotMatch(elements["doctore-panel"].innerHTML,new RegExp(`data-director-offer="${id}"`));
assert.match(elements["veteran-panel"].innerHTML,/<small>Le Vétéran<\/small><strong>/);
assert.match(elements["veteran-panel"].innerHTML,/title="Boucliers \d+ · /);
assert.match(elements["veteran-panel"].innerHTML,/data-post="veteran" data-director-recall>Lui retirer le poste<\/button>/);
assert.match(elements["blade-master-panel"].innerHTML,/<small>Le Maître des lames<\/small>/);
{
  // Avec les petites fiches (merc-card-ui.js ; Idan, 2026-12-04) : le titre au cartouche, le détail à son survol, « Lui
  // retirer le poste » en bouton capitaine ; un clic vers la fiche complète.
  const tiled=new Function("game","$","fmt","esc","campaignRules","renderAvatar","stewardDays","MercenairesRecruitDialogue","renderReputationStars",
    fs.readFileSync(path.join(ROOT,"prototype-web","merc-card-ui.js"),"utf8")+"\n"+js+"\nreturn {renderSchoolDirectorPanel};")(
    {campaign:state,referenceData:reference},$,fmt,esc,()=>rules,()=>"",n=>n+" jours",{fill,firstName:m=>m.name},()=>"");
  const box={innerHTML:""};
  tiled.renderSchoolDirectorPanel("veteran",box);
  assert.match(box.innerHTML,new RegExp(`<div class="merc-tile"><div class="merc-mini" data-merc-hover="${survivor.id}" data-character-id="${survivor.id}">`));
  assert.match(box.innerHTML,/<span class="merc-mini-state merc-mini-state--ready" title="Boucliers \d+ · [^"]+">Le Vétéran<\/span>/);
  assert.match(box.innerHTML,/<button type="button" class="cap-btn" data-post="veteran" data-director-recall>Lui retirer le poste<\/button>/);
}
{
  // La page d'un bâtiment : son poste en tête (médecin au Dispensaire, directeur à l'École, chaque maître au sien).
  const drawn=[];
  const page=new Function("game","$","fmt","esc","campaignRules","dormitoryPlacesText","MercenairesSchoolDirector","renderMedicPanel","renderSchoolDirectorPanel",
    fs.readFileSync(path.join(ROOT,"prototype-web","camp-buildings-ui.js"),"utf8")+"\nreturn {buildingPost,renderBuildingPage,open:code=>{buildingPageCode=code;}};")(
    {campaign:state},$,fmt,esc,()=>rules,String,require("../game-core/school-director.js"),
    panel=>drawn.push(["medic",panel===elements["building-post-panel"]]),(post,panel)=>drawn.push([post,panel===elements["building-post-panel"]]));
  assert.deepEqual(["dispensary","magic_school","ludus","survival_academy","blade_circle","alchemy_lab","pleasure_palace","trainer_barn","dungeon"].map(page.buildingPost),
    ["medic","director","doctore","veteran","bladeMaster","alchemist","pleasureMaster","trainer",null]);
  page.open("ludus");
  page.renderBuildingPage();
  assert.match(elements["building-view"].innerHTML,/<h2>Ludus<\/h2>[\s\S]*?<div id="building-post-panel" class="steward-panel building-post-panel"><\/div>\s*<article/);
  assert.deepEqual(drawn,[["doctore",true]]);
  page.open("dungeon");
  page.renderBuildingPage();
  assert.doesNotMatch(elements["building-view"].innerHTML,/building-post-panel/,"pas de poste au Cachot");
  assert.equal(drawn.length,1);
}
state.company.camp.buildings={};
state.company.veteranId=null;
ui.renderCampMasterPanels();
assert.equal(elements["veteran-panel"].innerHTML,"","pas de panneau avant l'Académie");
assert.deepEqual([ui.campPostLabel("veteran",{sex:"F"}),ui.campPostLabel("bladeMaster",{sex:"M"}),ui.campPostLabel("director",{sex:"F"})],
  ["Vétéran","Maître des lames","Directeur"]);

// Fiche et effectif : le poste, le journal et les jours en poste pour chacun.
const sheetJs=fs.readFileSync(path.join(ROOT,"prototype-web","ui.js"),"utf8");
assert.match(sheetJs,/if\(MercenairesCampPosts\.postByKey\(String\(entry\.kind\)\.replace\(\/_recall\$\/,""\)\)\)/);
assert.match(sheetJs,/MercenairesCampPosts\.POSTS\.map\(post=>\[post\.key\+"Days",/);
assert.match(sheetJs,/if\(post\) return \{kind:"steward",label:typeof campPostLabel==="function"\?campPostLabel\(post\.key,c\):post\.noun\};/);

console.log("Maîtres : Doctore, Vétéran, Maître des lames — nommés (+10), retirés (−10), en mission, aide à l'entraînement, Ma Compagnie et page du bâtiment — OK");
