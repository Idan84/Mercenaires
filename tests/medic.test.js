"use strict";

// Médecin (Idan, 2026-11-01) : nommé une fois le Dispensaire construit ; il accepte toujours (+10 d'affinité) et on peut
// lui retirer le poste (−10), comme l'intendant (Idan, 2026-12-01) ; en mission et au dortoir comme l'intendant ; blessures × (1 − Médecine / 250) en plus du
// Dispensaire ; Renommée + sa Médecine ; 10 XP de Médecine par jour de blessure guéri. Fiche à côté de l'intendant.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createGenerator}=require("../game-core/mercenary-generator.js");
const {createTavernRules}=require("../game-core/tavern.js");
const {createCampaignRules,serializeCampaign,restoreCampaign}=require("../game-core/campaign.js");
const {createProgressionRules}=require("../game-core/progression.js");
const {createMedicRules}=require("../game-core/medic.js");
const {createStewardRules}=require("../game-core/steward.js");
const {createLieutenantRules}=require("../game-core/lieutenants.js");

const ROOT=path.resolve(__dirname,"..");
const source=fs.readFileSync(path.join(ROOT,"prototype-web","reference-data.js"),"utf8");
const block=source.slice(source.indexOf("REFERENCE_FILES"),source.indexOf("};",source.indexOf("REFERENCE_FILES")));
const files=Object.fromEntries([...block.matchAll(/^\s*(\w+):\s*"([\w.-]+\.json)"/gm)].map(m=>[m[1],m[2]]));
assert.equal(files.medicDialogue,"medic-dialogue.json","le jeu charge les textes du médecin");
const reference=Object.fromEntries(Object.entries(files).map(([k,f])=>[k,JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference",f),"utf8"))]));
const constant=code=>reference.formulaConstants.rows.find(r=>r.code===code)?.valeur;
assert.deepEqual([constant("medic.wound.skill_divisor"),constant("medic.renown.skill_share"),constant("medic.xp.per_wound_day")],[250,1,40]);

let seed=7;
const random=()=>((seed=(seed*16807)%2147483647)/2147483647);
const generator=createGenerator(reference,{random,nameGenerator:(people,id)=>people+" "+id});
const progression=createProgressionRules({reference});
const rules=createCampaignRules({generator,tavern:createTavernRules({random:()=>0.999,reference}),reference,progression});
const captain=generator.createCaptain({id:1});
const state=rules.createCampaign({captain,squad:[2,3,4,5].map(id=>generator.createMercenary({id,captain}))});
const [, doc, other, wounded, fifth]=state.company.roster;
assert.equal(state.company.medicId,null,"pas de médecin au départ");

const medic=createMedicRules({reference,dispensaryLevel:s=>rules.buildingLevel(s,"dispensary")});
const steward=createStewardRules({reference,random:()=>0});

// Il faut le Dispensaire.
assert.deepEqual(medic.offer(state,doc.id),{ok:false,reason:"Il faut d’abord construire le Dispensaire."});
state.company.camp.buildings={dispensary:{level:1,construction:null}};
assert.deepEqual(medic.offer(state,captain.id),{ok:false,reason:"Le capitaine ne peut pas être médecin."});

// Comme l'intendant (Idan, 2026-12-01) : nommé, il accepte toujours, et son affinité monte de 10.
state.day+=1;
const affinityBefore=Number(doc.affinityAcquired)||0;
const accepted=medic.offer(state,doc.id);
assert.deepEqual([accepted.accepted,accepted.affinityDelta,state.company.medicId,state.company.medicSince],[true,10,doc.id,state.day]);
assert.equal(doc.affinityAcquired,affinityBefore+10);
assert.equal(medic.medicOf(state),doc);
assert.deepEqual(medic.offer(state,other.id),{ok:false,reason:"La compagnie a déjà un médecin."});
assert.deepEqual(doc.history.log.filter(e=>e.kind==="medic").map(e=>e.accepted),[true]);

// À son poste, comme l'intendant : il part en mission et dort au dortoir (Idan, 2026-12-01).
const lieutenants=createLieutenantRules({reference});
// Un autre poste lui est possible : la nomination remplace la sienne (Idan, 2026-12-30 : un seul rôle).
assert.equal(steward.canOffer(state,doc).ok,true);
assert.doesNotMatch(String(lieutenants.canPromote(state,doc).reason||""),/ne peut pas être lieutenant/);
const usedWith=rules.dormitoryUsed(state);
state.company.medicId=null;
assert.equal(rules.dormitoryUsed(state),usedWith,"il dort au dortoir (Idan, 2026-12-01)");
state.company.medicId=doc.id;
// Ancienne sauvegarde (une offre de contrat) : elle passe dans la première case de la Taverne à 5 missions.
// Il part en mission (Idan, 2026-12-01 : « oui le médecin, en première ligne ! ») et garde son poste (la garde du corps :
// bodyguard.test.js).
state.missionBoard={offer:{id:"contrat",code:"cleanup",distance:1}};
const leaving=rules.departExpedition(state,[doc.id,other.id]);
assert.equal(leaving.ok,true,"le médecin part en contrat");
assert.equal(state.company.medicId,doc.id,"il garde son poste");
rules.cancelExpedition(state,leaving.expedition.id);
state.missionBoard=null;

// Blessures : × (1 − Médecine / 250), en plus du Dispensaire (−10 % au niveau 1), au moins 1 jour.
doc.skills.camp["Médecine"]=50;
assert.equal(rules.campBuildingEffects(state).medicFactor,0.8);
assert.ok(Math.abs(rules.campBuildingEffects(state).woundFactor-0.72)<1e-9,"0,9 × 0,8");
assert.equal(rules.woundDaysFor(wounded,10,state),8,"10 jours × 0,72 = 7,2 → 8");
assert.equal(rules.woundDaysFor(wounded,1,state),1,"au moins 1 jour");

// Renommée : + sa Médecine, tant qu'il est en poste.
const renown=rules.companyRenown(state);
assert.equal(renown.parts.medic,50);
state.company.medicId=null;
assert.ok(Math.abs(rules.companyRenown(state).total-(renown.total-50))<1e-9,"moins sa Médecine");
state.company.medicId=doc.id;

// XP : 10 XP de Médecine par jour que la blessure a duré, à la guérison.
wounded.recovery={kind:"wounded",daysLeft:1,sinceDay:state.day-8};
fifth.recovery={kind:"fatigued",daysLeft:1,sinceDay:state.day-3};
const before=doc.skills.camp["Médecine"];
const [report]=rules.advanceTime(state,1);
const healed=report.recovered.find(r=>r.mercenary===wounded);
assert.equal(healed.medicXp,360,"blessé pendant 9 jours : 40 XP par jour (doublé deux fois)");
assert.equal(report.recovered.find(r=>r.mercenary===fifth).medicXp,undefined,"la fatigue ne compte pas");
assert.ok(doc.skills.camp["Médecine"]>before,"sa Médecine monte");
assert.equal(doc.xp.skills.camp["Médecine"],progression.xpForContinuous(before)+360);

// Lui retirer le poste : toujours, même dortoir plein (il y dort déjà) ; −10 d'affinité.
state.company.camp.dormitoryCapacity=rules.dormitoryUsed(state);
state.day+=3;
const affinityHeld=doc.affinityAcquired;
const back=medic.recall(state);
assert.deepEqual([back.accepted,back.days,back.affinityDelta,state.company.medicId],[true,4,-10,null]);
assert.equal(doc.affinityAcquired,affinityHeld-10);
assert.equal(doc.history.medicDays,4);
assert.equal(rules.campBuildingEffects(state).medicFactor,1,"plus de médecin : plus d'effet");

// Sauvegarde : le médecin reste nommé.
state.company.medicId=doc.id;
const restored=restoreCampaign(serializeCampaign(state)).state;
assert.equal(restored.company.medicId,doc.id);

// Interface : il se nomme sur la page du Dispensaire (Idan, 2026-12-01 : plus à l'Intendance ; 2026-12-23 : plus dans la
// fenêtre Construction).
const html=fs.readFileSync(path.join(ROOT,"prototype-web","index.html"),"utf8");
assert.doesNotMatch(html,/id="medic-panel"/);
assert.match(fs.readFileSync(path.join(ROOT,"prototype-web","camp-buildings-ui.js"),"utf8"),/function buildingPost\(code\)\{\s*if\(code==="dispensary"\) return "medic";/);
const intendance=html.split('data-camp-scene-panel="quartermaster"')[1].split('id="qm-window"')[0];
assert.match(intendance,/id="steward-panel"/,"le parchemin de l'Intendance affiche l'intendant");
assert.match(html,/<script src="\/core\/medic\.js"><\/script>/);
assert.match(html,/<script src="medic-ui\.js"><\/script>/);
const copy=reference.medicDialogue;
assert.ok(copy.offer.accepted.length>=3&&copy.offer.outcome_accepted.includes("{affinite}"));
assert.equal(copy.recall.outcome,"{prenom} n’est plus médecin. Affinité {affinite}.");
assert.equal(copy.panel.recall,"Lui retirer le poste");

console.log("Médecin : Dispensaire, nommé (+10) et retiré (−10) comme l'intendant, en mission, blessures × (1 − Médecine/250), Renommée, XP par jour de blessure — OK");
