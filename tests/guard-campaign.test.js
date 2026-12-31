"use strict";
// node tests/guard-campaign.test.js
// Les contrats de garde du corps dans la campagne (Idan, 2026-12-30 ; règles : game-core/guard-contracts.js) : le Village au
// niveau 1, la chance du Cercle, l'offre du jour, l'affectation (salle, poste de maître), les blocages, la paie du matin
// et les gains du garde (réputation, XP), la perte d'un contrat (prérequis, retrait), l'offre d'hier perdue.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createGenerator}=require("../game-core/mercenary-generator.js");
const {createTavernRules}=require("../game-core/tavern.js");
const {createCampaignRules}=require("../game-core/campaign.js");
const Posts=require("../game-core/camp-posts.js");
const {createProgressionRules}=require("../game-core/progression.js");

const ROOT=path.resolve(__dirname,"..");
const source=fs.readFileSync(path.join(ROOT,"prototype-web","reference-data.js"),"utf8");
const block=source.slice(source.indexOf("REFERENCE_FILES"),source.indexOf("};",source.indexOf("REFERENCE_FILES")));
const files=Object.fromEntries([...block.matchAll(/^\s*(\w+):\s*"([\w.-]+\.json)"/gm)].map(m=>[m[1],m[2]]));
const reference=Object.fromEntries(Object.entries(files).map(([k,f])=>[k,JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference",f),"utf8"))]));

let seed=31;
const genRandom=()=>((seed=(seed*16807)%2147483647)/2147483647);
const generator=createGenerator(reference,{random:genRandom,nameGenerator:(people,id)=>people+" "+id});
// Le jeu ne tire aucun client ce matin (0,999) : l'offre est posée à la main.
const rules=createCampaignRules({generator,tavern:createTavernRules({random:()=>0.999,reference}),reference,random:()=>0.999,
  progression:createProgressionRules({reference})});
const captain=generator.createCaptain({id:1});
const state=rules.createCampaign({captain,squad:[2,3,4,5].map(id=>generator.createMercenary({id,captain}))});
const [, guard, other, master]=state.company.roster;
state.company.gold=100000;

// Le Village au niveau 1 dès le début ; sans Cercle, aucun client.
assert.equal(rules.villageLevel(state),1);
assert.equal(rules.guardChance(state),0,"pas de Cercle, pas de client");
state.company.camp.buildings.blade_circle={level:3,construction:null};
state.company.camp.buildings.blade_long={level:1,construction:null};
assert.ok(Math.abs(rules.guardChance(state)-0.14)<1e-9,"0,1 + 3 % (Cercle) + 1 % (Village), sans Maître");

// L'offre du jour : le tag [Fort] (Force ≥ 25 × niveau, soit 50 au niveau 2) que seul notre garde remplit.
guard.stats.Force=50;other.stats.Force=49;master.stats.Force=10;
const offer={id:"guard-test",day:state.day,level:2,die:2,amount:90,tags:["Fort"],text:null};
state.company.guardOffer=offer;
assert.equal(rules.guardOffer(state),offer);
assert.equal(rules.canAssignGuard(state,captain).reason,"Le capitaine ne peut pas être garde du corps.");
const refused=rules.canAssignGuard(state,other);
assert.equal(refused.ok,false);
assert.deepEqual(refused.missing,["Fort"],"le tag qui manque");

// Un maître perd son poste, et une salle d'entraînement se quitte (« C'est l'un ou l'autre »).
master.stats.Force=guard.stats.Force;
state.company.bladeMasterId=master.id;state.company.bladeMasterSince=state.day;
master.trainingRoom="blade_long";
const signed=rules.assignGuard(state,master.id);
assert.equal(signed.ok,true);
assert.deepEqual(signed.left,["bladeMaster","training"]);
assert.equal(state.company.bladeMasterId,null,"le Maître des lames perd son poste");
assert.equal(master.trainingRoom,undefined);
assert.deepEqual([signed.contract.memberId,signed.contract.startDay,signed.contract.amount],[master.id,state.day+1,90]);
assert.equal(rules.guardOffer(state),null,"l'offre est prise");
assert.equal(rules.guardContractOf(state,master),signed.contract);
// L'encart du contrat (Idan, 2026-12-31) : en poste dès demain, rien encore rapporté.
assert.deepEqual(rules.guardContractStats(state,signed.contract),{days:0,earned:0});

// Sous contrat, rien ne le bloque : une mission, une salle ou un poste met fin au contrat (un seul rôle, Idan, 2026-12-30 :
// « En garde du corps, il ne peut pas retrouver son rôle, car à la perte le contrat se termine. »).
assert.equal(rules.missionBlocker(state,master),null);
assert.equal(rules.canJoinExpedition(state,master),true);
assert.equal(Posts.blocker(state,master,{as:"diriger le Cercle"}),null);
{
  const twin=structuredClone(state),again=twin.company.roster.find(m=>m.id===master.id);
  const moved=rules.assignTraining(twin,master.id,"blade_long");
  assert.deepEqual([moved.ok,moved.left,rules.guardContractOf(twin,again)],[true,["guard"],null],"la salle met fin au contrat");
}

// Le matin : le contrat paie dès le lendemain ; le livre de comptes le note. Le garde gagne +1 de réputation et 10 XP
// dans ce que demande le contrat (Idan, 2026-12-30 : « +1 point de réputation par jour » ; « 10 points d'xp » ; tag
// [Fort] : la Force).
const careerBefore=Number(master.reputationCareerDelta)||0;
const [morning]=rules.advanceTime(state,1);
assert.deepEqual(morning.guard.paid.map(p=>[p.mercenary.id,p.amount]),[[master.id,90]]);
assert.deepEqual([morning.guard.paid[0].reputation,morning.guard.paid[0].xp],[1,{domain:"Force",xp:10}]);
assert.equal(master.reputationCareerDelta,careerBefore+1,"+1 de réputation (la part de carrière, qui s'ajoute)");
assert.ok(Number(master.xp?.stats?.Force)>0,"l'XP de Force est notée");
assert.deepEqual(morning.guard.lost,[]);
assert.deepEqual(rules.guardContractStats(state,signed.contract),{days:1,earned:90},"en poste depuis 1 jour, 90 PO");
assert.equal(morning.guard.offer,null,"pas de client ce matin");
assert.equal(rules.guardOffer(state),null);

// Il ne remplit plus un prérequis (son équipement change) : le contrat est perdu.
master.stats.Force-=1;
const check=rules.checkGuard(state,master);
assert.equal(check.lost,true);
assert.deepEqual(check.missing,["Fort"]);
assert.equal(rules.guardContractOf(state,master),null);
assert.equal(rules.canJoinExpedition(state,master),true,"libre");

// Le retrait : le contrat est perdu ; l'offre d'hier ne vaut plus.
state.company.guardOffer={...offer,day:state.day};
assert.equal(rules.assignGuard(state,guard.id).ok,true);
assert.equal(rules.withdrawGuard(state,guard.id).ok,true);
assert.equal(rules.guardContracts(state).length,0);
state.company.guardOffer={...offer,day:state.day-1};
assert.equal(rules.guardOffer(state),null,"« Aujourd'hui ou c'est trop tard »");
assert.equal(rules.canAssignGuard(state,guard).reason,"Pas de contrat aujourd’hui.");

// Un contrat dont le mercenaire n'est plus là est perdu le matin.
state.company.guardContracts=[{...offer,memberId:999,startDay:state.day}];
const [after]=rules.advanceTime(state,1);
assert.equal(after.guard.lost.length,1);
assert.equal(rules.guardContracts(state).length,0);

console.log("Contrats de garde du corps dans la campagne : Village, chance, affectation, blocages, paie, pertes — OK");
