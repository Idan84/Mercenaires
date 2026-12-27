"use strict";

// Directeur de l'École de magie (Idan, 2026-11-01 : « même mécanisme pour la nomination que l'intendant ») : nommé une
// fois l'École construite ; il accepte toujours (+10 d'affinité) et on peut lui retirer le poste (−10), comme
// l'intendant (Idan, 2026-12-01) ; en mission et au dortoir comme l'intendant et le médecin. Fiche dans Ma Compagnie.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createGenerator}=require("../game-core/mercenary-generator.js");
const {createTavernRules}=require("../game-core/tavern.js");
const {createCampaignRules,serializeCampaign,restoreCampaign}=require("../game-core/campaign.js");
const {createSchoolDirectorRules}=require("../game-core/school-director.js");
const {createMedicRules}=require("../game-core/medic.js");
const {createStewardRules}=require("../game-core/steward.js");
const {createLieutenantRules}=require("../game-core/lieutenants.js");

const ROOT=path.resolve(__dirname,"..");
const source=fs.readFileSync(path.join(ROOT,"prototype-web","reference-data.js"),"utf8");
const block=source.slice(source.indexOf("REFERENCE_FILES"),source.indexOf("};",source.indexOf("REFERENCE_FILES")));
const files=Object.fromEntries([...block.matchAll(/^\s*(\w+):\s*"([\w.-]+\.json)"/gm)].map(m=>[m[1],m[2]]));
assert.equal(files.schoolDirectorDialogue,"school-director-dialogue.json","le jeu charge les textes du directeur");
const reference=Object.fromEntries(Object.entries(files).map(([k,f])=>[k,JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference",f),"utf8"))]));

let seed=7;
const random=()=>((seed=(seed*16807)%2147483647)/2147483647);
const generator=createGenerator(reference,{random,nameGenerator:(people,id)=>people+" "+id});
const rules=createCampaignRules({generator,tavern:createTavernRules({random:()=>0.999,reference}),reference});
const captain=generator.createCaptain({id:1});
const state=rules.createCampaign({captain,squad:[2,3,4,5].map(id=>generator.createMercenary({id,captain}))});
const [, mage, other, , fifth]=state.company.roster;
assert.equal(state.company.directorId,null,"pas de directeur au départ");

const director=createSchoolDirectorRules({reference,schoolLevel:s=>rules.buildingLevel(s,"magic_school")});
const steward=createStewardRules({reference,random:()=>0});

// Il faut l'École de magie (le chantier ne suffit pas).
assert.deepEqual(director.offer(state,mage.id),{ok:false,reason:"Il faut d’abord construire l’École de magie."});
state.company.camp.buildings={magic_school:{level:0,construction:{kind:"building",code:"magic_school",level:1}}};
assert.equal(director.offer(state,mage.id).reason,"Il faut d’abord construire l’École de magie.");
state.company.camp.buildings={magic_school:{level:1,construction:null}};
assert.deepEqual(director.offer(state,captain.id),{ok:false,reason:"Le capitaine ne peut pas diriger l’École."});
state.company.intendantId=other.id;
assert.deepEqual(director.offer(state,other.id),{ok:false,reason:"L’intendant ne peut pas diriger l’École."});
state.company.intendantId=null;
state.company.medicId=other.id;
assert.deepEqual(director.offer(state,other.id),{ok:false,reason:"Le médecin ne peut pas diriger l’École."});
state.company.medicId=null;

// Comme l'intendant (Idan, 2026-12-01) : nommé, il accepte toujours, et son affinité monte de 10.
state.day+=2;
const affinityBefore=Number(mage.affinityAcquired)||0;
const accepted=director.offer(state,mage.id);
assert.deepEqual([accepted.accepted,accepted.affinityDelta,state.company.directorId,state.company.directorSince],[true,10,mage.id,state.day]);
assert.equal(mage.affinityAcquired,affinityBefore+10);
assert.equal(director.directorOf(state),mage);
assert.deepEqual(director.offer(state,other.id),{ok:false,reason:"L’École a déjà un directeur."});
assert.deepEqual(director.offer(state,mage.id),{ok:false,reason:"Il dirige déjà l’École."});
assert.deepEqual(mage.history.log.filter(e=>e.kind==="director").map(e=>e.accepted),[true]);

// Hors mission, comme l'intendant et le médecin.
const lieutenants=createLieutenantRules({reference});
const medic=createMedicRules({reference,dispensaryLevel:()=>1});
assert.equal(steward.offer(state,mage.id).reason,"Le directeur de l’École ne peut pas être intendant.");
assert.equal(medic.offer(state,mage.id).reason,"Le directeur de l’École ne peut pas être médecin.");
assert.equal(lieutenants.canPromote(state,mage).reason,"Le directeur de l’École ne peut pas être lieutenant.");
const usedWith=rules.dormitoryUsed(state);
state.company.directorId=null;
assert.equal(rules.dormitoryUsed(state),usedWith,"il dort au dortoir (Idan, 2026-12-01)");
state.company.directorId=mage.id;
// Ancienne sauvegarde (une offre de contrat) : elle passe dans la première case de la Taverne à 5 missions.
// Il part en mission (Idan, 2026-12-01) : en contrat (la garde du corps : bodyguard.test.js), à son poste.
state.missionBoard={offer:{id:"contrat",code:"cleanup",distance:1}};
const leaving=rules.departExpedition(state,[mage.id,other.id]);
assert.equal(leaving.ok,true,"le directeur part en contrat");
assert.equal(state.company.directorId,mage.id,"il garde son poste");
rules.cancelExpedition(state,leaving.expedition.id);
state.missionBoard=null;
// Pas encore d'effet : ni Renommée ni soins.
const renown=rules.companyRenown(state).total;
state.company.directorId=null;
assert.equal(rules.companyRenown(state).total,renown);
state.company.directorId=mage.id;

// Lui retirer le poste : toujours (même dortoir plein, il y dort déjà) ; −10 d'affinité.
const capacity=state.company.camp.dormitoryCapacity;
state.company.camp.dormitoryCapacity=rules.dormitoryUsed(state);
state.day+=5;
const affinityHeld=mage.affinityAcquired;
const back=director.recall(state);
assert.deepEqual([back.accepted,back.days,back.affinityDelta,state.company.directorId],[true,5,-10,null]);
assert.equal(mage.affinityAcquired,affinityHeld-10);
state.company.camp.dormitoryCapacity=capacity;
assert.equal(mage.history.directorDays,5);
assert.equal(director.totalDirectorDays(state,mage),5);

// Sauvegarde : le directeur reste nommé ; une ancienne sauvegarde (sans directeur) se charge.
state.company.directorId=mage.id;
const restored=restoreCampaign(serializeCampaign(state)).state;
assert.equal(restored.company.directorId,mage.id);
const old=JSON.parse(serializeCampaign(state));
delete (old.state||old).company.directorId;
assert.equal(director.directorOf(restoreCampaign(JSON.stringify(old)).state),null);
// S'il meurt en mission, le poste se libère (comme l'intendant et le médecin ; camp-posts.js).
assert.match(fs.readFileSync(path.join(ROOT,"game-core","campaign.js"),"utf8"),/if\(state\.company\.medicId===mercenary\.id\) state\.company\.medicId=null;\s*if\(Posts\) Posts\.release\(state,mercenary\);/);

// Interface : il se nomme sur la page de l'École (Idan, 2026-12-01 ; plus dans la fenêtre Construction : 2026-12-23).
const html=fs.readFileSync(path.join(ROOT,"prototype-web","index.html"),"utf8");
assert.doesNotMatch(html,/id="director-panel"/);
assert.match(html,/<script src="\/core\/school-director\.js"><\/script>/);
assert.match(html,/<script src="school-director-ui\.js"><\/script>/);
const copy=reference.schoolDirectorDialogue;
assert.ok(copy.offer.accepted.length>=3&&copy.offer.outcome_accepted.includes("{affinite}"));
assert.equal(copy.recall.outcome,"{prenom} ne dirige plus l’École de magie. Affinité {affinite}.");
const sheet=reference.characterSheetCopy.history;
assert.ok(sheet.counters.some(k=>k.key==="directorDays"));
assert.ok(sheet.events.director.accord&&sheet.events.director_recall.accord);

// Panneau : liste des candidats (meilleure école), puis le directeur nommé.
const elements={};
const $=id=>elements[id]||(elements[id]={innerHTML:""});
const fmt=value=>String(Math.round(Number(value)||0));
const esc=value=>String(value??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const game={campaign:state,referenceData:reference};
globalThis.MercenairesSchoolDirector=require("../game-core/school-director.js");
const js=fs.readFileSync(path.join(ROOT,"prototype-web","school-director-ui.js"),"utf8");
const ui=new Function("game","$","fmt","esc","campaignRules","renderAvatar","stewardDays","MercenairesRecruitDialogue",
  js+"\nreturn {renderSchoolDirectorPanel,directorBestSchool,schoolPostCandidates,postSkillValue};")(
  game,$,fmt,esc,()=>rules,()=>"",n=>n+" jours",{fill:(text,vars)=>String(text||"").replace(/\{(\w+)\}/g,(_,k)=>vars[k]??"").replace(/\{([^|}]*)\|[^}]*\}/g,"$1"),firstName:m=>m.name});
mage.skills.magic={Feu:42,Eau:12};
ui.renderSchoolDirectorPanel("director",$("director-panel"));
assert.match(elements["director-panel"].innerHTML,/Le directeur de l’École|La directrice de l’École/);
assert.match(elements["director-panel"].innerHTML,/data-bulle="Meilleure école : Feu 42 · /);
assert.match(elements["director-panel"].innerHTML,/data-director-recall>Lui retirer le poste<\/button>/);
state.company.directorId=null;
state.day+=1;
ui.renderSchoolDirectorPanel("director",$("director-panel"));
// Nommer (Chatty, 2026-12-24) : un bouton capitaine ouvre le registre du dispensaire (camp-buildings-ui.js, openPostPicker).
assert.match(elements["director-panel"].innerHTML,/<button type="button" class="cap-btn" data-post-picker="director" data-bulle="[^"]*">Nommer un directeur de l’École<\/button>/);
const picks=ui.schoolPostCandidates(state,"director");
const order=picks.map(m=>ui.postSkillValue("director",m));
assert.deepEqual(order,[...order].sort((a,b)=>b-a),"les meilleurs en école d'abord");
assert.ok(picks.some(m=>m.id===mage.id)&&ui.postSkillValue("director",mage)===42);
assert.ok(!picks.some(m=>m.id===captain.id),"pas le capitaine");
state.company.camp.buildings={};
ui.renderSchoolDirectorPanel("director",$("director-panel"));
assert.match(elements["director-panel"].innerHTML,/<p class="medic-locked" data-bulle="Construisez d’abord l’École de magie pour nommer un directeur\.">/);
assert.deepEqual(ui.directorBestSchool({skills:{magic:{}}}),null);

console.log("Directeur de l'École : École construite, nommé (+10) et retiré (−10) comme l'intendant, en mission, Ma Compagnie — OK");
