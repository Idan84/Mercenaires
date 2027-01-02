"use strict";

// Apprendre l'Empoisonnement des armes au Labo d'alchimie (Idan, 2026-11-03 : « Il faut qu'on puisse l'apprendre au
// labo » ; revu le 2027-01-01 : « on le reserve à un mec qui bosse dans le labo », « en fonction de leur intelligence et
// de leur niveau d'alchimie », plus de maître) : comme un port d'armure à l'Académie, mais seul un alchimiste du Labo
// l'apprend, et il y travaille pendant ce temps ; X = (Intelligence + Alchimie) / 2, Alchimie la valeur montrée
// (Alchimie + Artisanat).
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createGenerator}=require("../game-core/mercenary-generator.js");
const {createTavernRules}=require("../game-core/tavern.js");
const {createCampaignRules}=require("../game-core/campaign.js");
const {createProgressionRules}=require("../game-core/progression.js");
const {createCombatEngine}=require("../game-core/combat-engine.js");

const ROOT=path.resolve(__dirname,"..");
const source=fs.readFileSync(path.join(ROOT,"prototype-web","reference-data.js"),"utf8");
const block=source.slice(source.indexOf("REFERENCE_FILES"),source.indexOf("};",source.indexOf("REFERENCE_FILES")));
const files=Object.fromEntries([...block.matchAll(/^\s*(\w+):\s*"([\w.-]+\.json)"/gm)].map(m=>[m[1],m[2]]));
assert.equal(files.poisonStudyDialogue,"poison-study-dialogue.json","le jeu charge les textes");
const reference=Object.fromEntries(Object.entries(files).map(([k,f])=>[k,JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference",f),"utf8"))]));
const constant=code=>reference.formulaConstants.rows.find(r=>r.code===code)?.valeur;
assert.deepEqual([constant("poison_study.daily.resistance_weight"),constant("poison_study.daily.master_divisor")],[undefined,undefined]);
assert.equal(reference.formulaConstants.row_count,reference.formulaConstants.rows.length);

let seed=19,dice=[];
const genRandom=()=>((seed=(seed*16807)%2147483647)/2147483647);
const generator=createGenerator(reference,{random:genRandom,nameGenerator:(people,id)=>people+" "+id});
const rules=createCampaignRules({generator,tavern:createTavernRules({random:()=>0.999,reference}),reference,
  progression:createProgressionRules({reference}),random:()=>dice.length?dice.shift():0.999});
const study=rules.poisonStudy;
const POISONER="Empoisonnement des armes";
const captain=generator.createCaptain({id:1});
const state=rules.createCampaign({captain,squad:[2,3,4,5].map(id=>generator.createMercenary({id,captain}))});
const [, student, second, , alchemist]=state.company.roster;
for(const m of [student,second]) delete m.skills.martial[POISONER];
Object.assign(student.stats,{Intelligence:51,"Dextérité":56});
student.resistances["Résistance au poison"]=7;
student.skills.craft={...(student.skills.craft||{}),Alchimie:40};
student.skills.camp={...(student.skills.camp||{}),Artisanat:30};
state.company.intendantId=null;

// Il faut le Labo ; on n'apprend que ce qu'on ne sait pas.
assert.deepEqual(study.canStudy(state,student),{ok:false,reason:"Il faut d’abord construire le Labo d’alchimie."});
state.company.camp.buildings={alchemy_lab:{level:2,construction:null},survival_academy:{level:1,construction:null}};
// Plus de salles au Labo (Idan, 2027-01-01) : ni entraînement, ni poste.
assert.equal(rules.trainingRooms(state).some(r=>r.building==="alchemy_lab"),false);
// Réservé aux alchimistes (Idan, 2026-12-30 : « Pour le poison, il doit travailler comme alchimiste ») : il travaille au Labo.
assert.deepEqual(study.canStudy(state,student),{ok:false,reason:"Il doit travailler au Labo d’alchimie."});
assert.equal(rules.alchemists.send(state,student.id).ok,true);
assert.equal(rules.alchemists.send(state,second.id).ok,true);
assert.deepEqual(study.canStudy(state,student),{ok:true,type:POISONER},"son travail ne le retient pas : il y apprend");
alchemist.skills.martial[POISONER]=true;
assert.equal(study.canStudy(state,alchemist).reason,"Il sait déjà empoisonner une arme.");

// Le convaincre, puis il entre le lendemain matin ; sans place (Idan, 2026-12-30) ; pas d'armure ni de sort en même temps.
dice=[0];
const accepted=study.offer(state,student.id);
assert.deepEqual([accepted.accepted,accepted.study.status,accepted.study.startDay],[true,"planned",state.day+1]);
assert.deepEqual(student.history.log.filter(e=>e.kind==="poison_study").map(e=>e.accepted),[true]);
assert.equal(rules.studyBusy(state,student),"Il commence l’empoisonnement au Labo demain matin.");
assert.equal(study.canStudy(state,second).ok,true,"pas de limite de places");
assert.equal(rules.armorStudy.canStudy(state,student).reason,"Il commence l’empoisonnement au Labo demain matin.");
dice=[0];
assert.equal(rules.assignTraining(state,second.id,"survival_academy").ok,true,"l'Académie remplace le Labo");
assert.equal(rules.alchemists.entryOf(state,second.id),null);
assert.equal(rules.armorStudy.offer(state,second.id).accepted,true);
assert.equal(study.canStudy(state,second).reason,"Il entre à l’Académie de la survie demain matin.");
rules.armorStudy.stop(state,rules.armorStudy.studyOf(state,second.id).id);

dice=[];
const [morning]=rules.advanceTime(state,1);
assert.deepEqual(morning.poisonStudy.started.map(s=>s.mercenary.id),[student.id]);
assert.equal(rules.studyBusy(state,student),"Il apprend à empoisonner une arme au Labo d’alchimie.");
// Il travaille au Labo pendant qu'il apprend : l'XP du travail, +5 Résistance au poison (Idan, 2027-01-01).
assert.deepEqual(morning.alchemy.workers.map(w=>w.id),[student.id]);
assert.deepEqual(morning.alchemy.xp,{"Résistance au poison":5});
assert.equal(student.xp.resistances["Résistance au poison"]>0,true);
// Et l'XP de l'Alchimie, comme un atelier (tests/alchemy-lab.test.js) : 0,5 par PO qu'il prépare.
assert.ok(morning.alchemy.workers[0].xp.Alchimie>0);

// Le test : X = (Intelligence + Alchimie) / 2, Alchimie + Artisanat ; pas de maître. Ses valeurs d'avant ce matin.
student.skills.craft.Alchimie=40;
student.skills.camp.Artisanat=30;
const active=study.studyOf(state,student.id);
const pct=x=>100/(1+Math.exp(-(x-100)/20))*1.2;
let daily=study.dailyChance(state,active);
assert.deepEqual([daily.base,daily.masterBonus],[(51+70)/2,0]);
assert.ok(Math.abs(daily.chance-pct(60.5))<1e-9);
assert.equal(Math.round(daily.chance),15,"Intelligence 51, Alchimie 40 + Artisanat 30, Labo niveau 2 : 15 % (6 à 7 jours)");
Object.assign(student.stats,{"Dextérité":99});
student.resistances["Résistance au poison"]=99;
assert.equal(study.dailyChance(state,active).base,60.5,"ni Dextérité ni Résistance au poison");

// Il sait : il peut enduire son arme d'une fiole ; personne ne gagne de Transmission.
const engine=createCombatEngine(reference);
assert.equal(engine.canPoisonWeapon({character:student}),false);
// Les potions du Labo tirent aussi leurs dés ce matin (tests/alchemy-lab.test.js) : des zéros pour tous.
dice=Array(20).fill(0);
const [day]=rules.advanceTime(state,1);
dice=[];
assert.deepEqual(day.poisonStudy.learned.map(l=>[l.mercenary.id,l.days]),[[student.id,1]]);
assert.equal(day.poisonStudy.masterXp,0);
assert.ok(rules.alchemists.entryOf(state,student.id),"il reste alchimiste");
assert.equal(engine.canPoisonWeapon({character:student}),true);
assert.deepEqual(student.history.log.filter(e=>e.kind==="poison_study_done").map(e=>e.days),[1]);
assert.equal(study.canStudy(state,student).reason,"Il sait déjà empoisonner une arme.");

// Textes, fiche, journal, carte du Labo.
const copy=reference.poisonStudyDialogue;
assert.ok(copy.offer.accepted.length>=3&&copy.offer.refused.length>=3&&copy.panel.learn==="Apprendre l’empoisonnement");
const events=reference.characterSheetCopy.history.events;
assert.ok(events.poison_study.accord&&events.poison_study_done&&events.poison_study_stopped);
assert.match(fs.readFileSync(path.join(ROOT,"prototype-web","tavern-ui.js"),"utf8"),/logArmorStudy\(report\.poisonStudy,"poison"\)/);
assert.match(fs.readFileSync(path.join(ROOT,"prototype-web","camp-buildings-ui.js"),"utf8"),/code==="alchemy_lab"&&typeof poisonStudyHtml==="function"\?poisonStudyHtml\(c\):""/);
assert.match(fs.readFileSync(path.join(ROOT,"prototype-web","ui.js"),"utf8"),/studyState\("steward","Apprend l’empoisonnement"\)/);
const fmt=value=>String(Math.round(Number(value)||0));
const esc=value=>String(value??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
// Les élèves : leur petite fiche et ses boutons capitaine (merc-card-ui.js ; Idan, 2026-12-04).
const card=new Function("game","campaignRules","renderAvatar","fmt","esc","renderReputationStars",
  fs.readFileSync(path.join(ROOT,"prototype-web","merc-card-ui.js"),"utf8")+"\n"+fs.readFileSync(path.join(ROOT,"prototype-web","armor-study-ui.js"),"utf8")+"\nreturn {poisonStudyHtml};")(
  {campaign:state,referenceData:reference},()=>rules,()=>"",fmt,esc,()=>"");
state.day+=1;
// La liste : les alchimistes du Labo.
assert.equal(rules.alchemists.send(state,second.id).ok,true);
let shown=card.poisonStudyHtml(state);
assert.match(shown,/<summary class="talk-offer-btn" data-bulle="[^"]+">Apprendre l’empoisonnement<\/summary>/);
assert.match(shown,new RegExp(`class="steward-pick" data-course="poison" data-armor-offer="${second.id}"`));
assert.doesNotMatch(shown,new RegExp(`data-armor-offer="${student.id}"`),"il sait déjà");
dice=[0];
study.offer(state,second.id);
shown=card.poisonStudyHtml(state);
assert.match(shown,new RegExp(`>${second.name}</button>\\s*<span class="merc-mini-state merc-mini-state--ready">Empoisonnement</span>\\s*</div><div class="merc-tile-extra">entre demain matin</div><div class="merc-tile-actions"><button type="button" class="cap-btn"[^>]*>Annuler</button>`));
assert.match(shown,/data-course="poison" data-armor-stop="poison-/);

console.log("Empoisonnement des armes au Labo : ses alchimistes, (Intelligence + Alchimie) / 2, sans maître ni place — OK");
