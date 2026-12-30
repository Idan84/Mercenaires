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
assert.deepEqual(Posts.POSTS.map(p=>[p.key,p.building,Posts.postName(p.key,null,"titre")]),[["director","magic_school","Le directeur de l’École"],
  ["doctore","ludus","Le Doctore"],["veteran","survival_academy","Le Vétéran"],["bladeMaster","blade_circle","Le Maître des lames"],
  // L'Alchimiste (Idan, 2026-11-03 : « En fait, on va nommer un alchimiste comme chef de salle ! »).
  ["alchemist","alchemy_lab","L’Alchimiste"],["pleasureMaster","pleasure_palace","Le Maître des plaisirs"],
  // Le Dresseur (Idan, 2026-11-07 : « la grange du dresseur et y nommer un mercenaire maître »).
  ["trainer","trainer_barn","Le Dresseur"]]);
for(const p of Posts.POSTS) assert.ok(reference.campBuildings.rows.some(r=>r.code===p.building&&!r.requiert),p.building);
// Le nom des postes, le seul (audit, Idan, 2026-12-27) : accordé pour le directeur, le Doctore, l'intendant et le
// médecin ; au masculin pour les cinq autres ; le lieutenant, un grade, invariable (Idan, 2026-11-29).
const elle={sex:"F"};
assert.deepEqual(["director","doctore","steward","medic","lieutenant","veteran","trainer"].map(k=>Posts.postName(k,elle,"titre")),
  ["La directrice de l’École","La Doctore","L’intendante","La médecin","Le lieutenant","Le Vétéran","Le Dresseur"]);
assert.equal(Posts.postName("director",elle,"court"),"Directrice");
assert.equal(Posts.postName("director",null,"seul"),"directeur");
assert.equal(Posts.postName("steward",null),"Intendant");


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

// Un seul rôle par mercenaire (Idan, 2026-12-30 ; roles.js) : un autre poste lui est possible, et la nomination remplace
// le sien.
assert.equal(veteran.canOffer(state,brute).ok,true);
assert.equal(director.canOffer(state,fencer).ok,true);
assert.doesNotMatch(String(createLieutenantRules({reference}).canPromote(state,fencer).reason||""),/ne peut pas être lieutenant/);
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

// Le gain dans une aile du Ludus : le Doctore aide comme le directeur à l'École.
const training=createSchoolTrainingRules({reference});
const student={id:"s",name:"Élève",stats:{Volonté:50,Endurance:50,Force:40}};
const master={id:"m",name:"Maître",stats:{Force:60,Charisme:30},skills:{camp:{"Transmission du savoir":40}}};
const mill={code:"ludus_force",building:"ludus",trains:"Force",learnWith:"Endurance",level:1,places:2};
assert.equal(training.directorLevel(master,mill),60,"sa Force à la Meule");
assert.equal(training.dailyXp(student,mill),88,"80 × 50 / 50 × 1,1 (XP doublée deux fois, Idan, 2026-11-07 et 2026-11-08)");
assert.equal(training.dailyXp(student,mill,master),Math.round(88*1.6*1.4),"× (1 + 60 / 100) × (1 + 40 / 100)");
assert.equal(training.directorLevel(master,{code:"survival_fire",building:"survival_academy",trains:"Résistance au feu"}),0);
const other2={id:"t",name:"Autre",stats:{Volonté:50,Endurance:50,Force:30,Dextérité:20}};
const run=training.runDay({rooms:[mill,{code:"blade_circle",building:"blade_circle",trains:"Dextérité",learnWith:"Dextérité",level:1,places:1}],
  trainees:[{mercenary:other2,code:"blade_circle"},{mercenary:student,code:"ludus_force"}],masters:{ludus:master}});
// L'autre au Cercle, sans maître : 80 × 20 / 50 × 1,1 (XP doublée deux fois, Idan, 2026-11-07 et 2026-11-08).
assert.deepEqual(run.entries.map(e=>[e.id,e.code,e.xp]),[["t","blade_circle",35],["s","ludus_force",197]]);
assert.deepEqual([run.masterXp,run.directorXp],[{ludus:20},0],"20 XP de Transmission par élève de son bâtiment");

// Le matin du camp : chaque maître compte les élèves de son bâtiment. Un maître peut prendre une salle :
// il perd alors son poste (un seul rôle, Idan). Ici les salles sont pleines, son poste ne le bloque pas.
const masters=[brute,survivor,fencer];
for(const m of state.company.roster.filter(m=>!masters.includes(m))){
  const room=rules.trainingRooms(state).find(r=>rules.canAssignTraining(state,m,r.code).ok);
  if(room) rules.assignTraining(state,m.id,room.code);
}
for(const m of masters) assert.doesNotMatch(rules.canAssignTraining(state,m,rules.trainingRooms(state)[0].code).reason||"",/poste/);
const day=rules.runSchoolDay(state);
assert.ok(day.entries.length>0,"des élèves");
const roomOf=new Map(rules.trainingRooms(state).map(r=>[r.code,r.building]));
for(const p of Posts.POSTS.slice(1)){
  const students=day.entries.filter(e=>e.code&&roomOf.get(e.code)===p.building).length;
  assert.equal(day.masterXp[p.building]||0,20*students,p.key);
}
assert.ok(!day.entries.some(e=>masters.some(m=>m.id===e.id)),"les maîtres enseignent");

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
// Un seul rôle (Idan, 2026-12-30) : nommé intendant, l'Alchimiste quitte le Labo.
{
  const twin=structuredClone(state);
  const named=createStewardRules({reference,random:()=>0}).offer(twin,other.id);
  assert.deepEqual([named.accepted,twin.company.intendantId,twin.company.alchemistId],[true,other.id,null]);
}
assert.equal(alchemist.offer(state,brute.id).reason,"Le Labo a déjà un Alchimiste.");
state.company.alchemistId=null;

// Textes : chaque maître a ses répliques (avec les communes), son titre, ses lignes de journal et son compteur.
const copy=reference.campMastersDialogue;
const sheet=reference.characterSheetCopy.history;
for(const key of ["doctore","veteran","bladeMaster","alchemist","pleasureMaster","trainer"]){
  const own=copy.masters[key];
  assert.ok(own.offer.accepted.length>=3,key);
  for(const mood of ["flattered","vexed"]) assert.equal(own.offer[mood],undefined,`${key} : plus de refus`);
  // Son nom : la table des postes (camp-posts.js), plus de copie ici (audit, Idan, 2026-12-27).
  assert.ok(own.panel.appoint&&own.offer.proposal&&own.offer.outcome_accepted.includes("{affinite}")&&own.recall.outcome.includes("{affinite}"));
  assert.ok(Posts.postName(key)&&own.label===undefined&&own.panel.title===undefined,key);
  assert.ok(sheet.events[key].accord&&sheet.events[key+"_recall"].accord,key);
  assert.ok(sheet.counters.some(k=>k.key===key+"Days"&&k.hideZero),key);
}

// Interface : chaque maître se nomme sur la page de son bâtiment, une fois construit (camp-buildings-ui.js, buildingPost).
const html=fs.readFileSync(path.join(ROOT,"prototype-web","index.html"),"utf8");
assert.doesNotMatch(html,/id="(director|doctore|veteran|blade-master|alchemist|pleasure-master|trainer)-panel"/);
assert.match(html,/<script src="\/core\/camp-posts\.js"><\/script>\s*<script src="\/core\/roles\.js"><\/script>\s*<script src="\/core\/steward\.js"><\/script>/);
// Les nominations quittent l'Intendance (Idan, 2026-12-01 : « Ça n'a rien à faire là. On va les mettre dans ma compagnie
// et dans chaque bâtiment »), puis la fenêtre Construction (2026-12-23) : chacun sur la page de son bâtiment.
assert.doesNotMatch(html,/company-posts|company-steward-panel/);
const buildingsUi=fs.readFileSync(path.join(ROOT,"prototype-web","camp-buildings-ui.js"),"utf8");
assert.match(buildingsUi,/return posts\.find\(p=>p\.building===code\)\?\.key\|\|null;/,"le poste de chaque bâtiment");
assert.match(buildingsUi,/if\(typeof renderSchoolDirectorPanel==="function"\) renderSchoolDirectorPanel\(post,panel\);/);
const quartermasterUi=fs.readFileSync(path.join(ROOT,"prototype-web","quartermaster-ui.js"),"utf8");
assert.doesNotMatch(quartermasterUi,/renderMedicPanel|renderSchoolDirectorPanel|renderCampMasterPanels/);
assert.match(quartermasterUi,/renderStewardPanel\(\);/,"l'intendant reste à l'Intendance");
assert.doesNotMatch(fs.readFileSync(path.join(ROOT,"prototype-web","school-director-ui.js"),"utf8"),/function renderCompanyPosts|function renderCampMasterPanels/);
assert.doesNotMatch(fs.readFileSync(path.join(ROOT,"prototype-web","ui.js"),"utf8"),/renderCompanyPosts/);
const elements={};
const $=id=>elements[id]||(elements[id]={innerHTML:""});
const fmt=value=>String(Math.round(Number(value)||0));
const esc=value=>String(value??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const Dialogue=require("../game-core/recruit-dialogue.js");
const js=fs.readFileSync(path.join(ROOT,"prototype-web","school-director-ui.js"),"utf8");
const ui=new Function("game","$","fmt","esc","campaignRules","renderAvatar","stewardDays","MercenairesRecruitDialogue",
  js+"\nreturn {renderSchoolDirectorPanel,campPostLabel,schoolPostCandidates,postSkillValue};")(
  {campaign:state,referenceData:reference},$,fmt,esc,()=>rules,()=>"",n=>n+" jours",Dialogue);
// Le panneau de chaque maître, sur la page de son bâtiment (le panneau est donné).
const PANELS={doctore:"doctore-panel",veteran:"veteran-panel",bladeMaster:"blade-master-panel",alchemist:"alchemist-panel",pleasureMaster:"pleasure-master-panel",trainer:"trainer-panel"};
const renderMasterPanels=()=>{ for(const [post,id] of Object.entries(PANELS)) ui.renderSchoolDirectorPanel(post,$(id)); };
renderMasterPanels();
// Nommer (Chatty, 2026-12-24) : un bouton capitaine ouvre le registre du dispensaire (camp-buildings-ui.js, openPostPicker).
assert.match(elements["doctore-panel"].innerHTML,/<button type="button" class="cap-btn" data-post-picker="doctore" data-bulle="Il accepte toujours le poste, et son affinité avec vous monte\. Il part toujours en mission\.">Nommer un Doctore<\/button>/);
const doctorePicks=ui.schoolPostCandidates(state,"doctore");
const order=doctorePicks.map(m=>ui.postSkillValue("doctore",m));
assert.ok(order.length>=1&&order.join()===[...order].sort((a,b)=>b-a).join(),"les plus résistants d'abord");
// La Résistance physique du Ludus : la moyenne des trois résistances physiques (Idan, 2026-12-24), pas 0 pour tous.
const physique=m=>["Résistance au tranchant","Résistance au perforant","Résistance au contondant"].reduce((s,n)=>s+(Number(m.resistances?.[n])||0),0)/3;
assert.ok(order[0]>0,"une vraie valeur");
assert.deepEqual(order,doctorePicks.map(physique),"la moyenne des trois");
// Le capitaine jamais ; les autres maîtres oui, ils perdraient leur poste (un seul rôle, Idan, 2026-12-30).
assert.ok(!doctorePicks.some(m=>m.id===captain.id));
for(const id of [survivor.id,fencer.id]) assert.ok(doctorePicks.some(m=>m.id===id));
assert.match(elements["veteran-panel"].innerHTML,/<small>Le Vétéran<\/small><strong>/);
assert.match(elements["veteran-panel"].innerHTML,/data-bulle="Boucliers \d+ · /);
assert.match(elements["veteran-panel"].innerHTML,/data-post="veteran" data-director-recall>Lui retirer le poste<\/button>/);
assert.match(elements["blade-master-panel"].innerHTML,/<small>Le Maître des lames<\/small>/);
{
  // Avec les petites fiches (merc-card-ui.js ; Idan, 2026-12-04) : le titre au cartouche, le détail à son survol, « Lui
  // retirer le poste » en bouton capitaine ; un clic vers la fiche complète.
  const tiled=new Function("game","$","fmt","esc","campaignRules","renderAvatar","stewardDays","MercenairesRecruitDialogue","renderReputationStars",
    fs.readFileSync(path.join(ROOT,"prototype-web","merc-card-ui.js"),"utf8")+"\n"+js+"\nreturn {renderSchoolDirectorPanel};")(
    {campaign:state,referenceData:reference},$,fmt,esc,()=>rules,()=>"",n=>n+" jours",Dialogue,()=>"");
  const box={innerHTML:""};
  tiled.renderSchoolDirectorPanel("veteran",box);
  assert.match(box.innerHTML,new RegExp(`<div class="merc-tile"><div class="merc-mini" data-merc-hover="${survivor.id}" data-character-id="${survivor.id}">`));
  assert.match(box.innerHTML,/<span class="merc-mini-state merc-mini-state--ready" data-bulle="Boucliers \d+ · [^"]+">Le Vétéran<\/span>/);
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
renderMasterPanels();
assert.equal(elements["veteran-panel"].innerHTML,"","pas de panneau avant l'Académie");
assert.deepEqual([ui.campPostLabel("veteran",{sex:"F"}),ui.campPostLabel("bladeMaster",{sex:"M"}),ui.campPostLabel("director",{sex:"F"})],
  ["Vétéran","Maître des lames","Directrice"]); // l'accord pour les postes (Idan, 2026-12-27)

// Fiche et effectif : le poste, le journal et les jours en poste pour chacun.
const sheetJs=fs.readFileSync(path.join(ROOT,"prototype-web","ui.js"),"utf8");
assert.match(sheetJs,/if\(MercenairesCampPosts\.postByKey\(String\(entry\.kind\)\.replace\(\/_recall\$\/,""\)\)\)/);
assert.match(sheetJs,/MercenairesCampPosts\.POSTS\.map\(post=>\[post\.key\+"Days",/);
// Son poste sous son portrait : son rôle d'officier (ui.js, rosterStatus ; campaign.js, roleOf).
assert.match(sheetJs,/if\(role\) return \{kind:"steward",label:role\.name,role\};/);

// La règle commune des postes (camp-posts.js, blocker ; Idan, 2026-12-27 : « On peut toujours nommer. Meme en mission. ») :
// la même pour l'intendant, le médecin, le directeur, les maîtres et le lieutenant. Le cachot refuse, la mission non, la
// recrue du jour est grisée (arrival).
{
  const m={id:91,contract:{joinDay:1}},state={day:3,company:{captainId:1,roster:[m],lieutenantIds:[]},expeditions:[]};
  const as={as:"être intendant",except:"steward"};
  assert.equal(Posts.blocker(state,m,as),null);
  state.expeditions=[{memberIds:[91],status:"outbound"}];
  assert.equal(Posts.blocker(state,m,as),null,"en mission : on peut le nommer");
  m.dungeon={since:2};
  assert.deepEqual(Posts.blocker(state,m,as),{reason:"Il est au cachot."});
  delete m.dungeon; m.contract.joinDay=4;
  assert.deepEqual(Posts.blocker(state,m,as),{reason:"Il rejoint la compagnie demain matin.",arrival:true});
  m.contract.joinDay=1; state.company.medicId=91;
  assert.equal(Posts.blocker(state,m,as),null,"un autre poste ne le bloque plus : la nomination le remplace");
  assert.equal(Posts.blocker(state,m,{as:"être médecin",except:"medic"}),null,"son propre poste ne le bloque pas");
  for(const file of ["steward.js","medic.js","school-director.js","lieutenants.js"]){
    const code=fs.readFileSync(path.join(ROOT,"game-core",file),"utf8");
    assert.match(code,/Posts\.blocker\(state,m,\{as:/,file+" : la règle commune");
    assert.doesNotMatch(code,/Il est au cachot\./,file+" : pas de copie");
  }
  // Les listes de l'interface lisent la même règle (plus de filtre recopié).
  for(const [file,fn] of [["steward-ui.js","stewardCandidates"],["medic-ui.js","medicCandidates"],["school-director-ui.js","schoolPostCandidates"]]){
    const code=fs.readFileSync(path.join(ROOT,"prototype-web",file),"utf8");
    const body=code.slice(code.indexOf("function "+fn+"("),code.indexOf("\n}",code.indexOf("function "+fn+"(")));
    assert.match(body,/const r=rules\.canOffer\(c,m\); return r\.ok\|\|r\.arrival;/,fn);
  }
}

console.log("Maîtres : Doctore, Vétéran, Maître des lames — nommés (+10), retirés (−10), en mission, aide à l'entraînement, Ma Compagnie et page du bâtiment — OK");
