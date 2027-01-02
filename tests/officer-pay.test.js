"use strict";

// La renégociation du salaire d'un officier à sa nomination (Idan, 2027-01-01 : « Tous les officiers, quand ils sont
// nommés renegocient leur salaires » ; « le mercenaire ne doit pas se baser sur ce qu'il devrait avoir dans l'absolu ») :
// la règle du lieutenant pour tous les postes (game-core/officer-pay.js, doc 11 §4).
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createOfficerPayRules}=require("../game-core/officer-pay.js");

const ROOT=path.resolve(__dirname,"..");
const reference={formulaConstants:JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference","formula-constants.json"),"utf8"))};

// Dés pilotés : chaque tirage vaut dice.shift() (0,999 si la liste est vide : jet raté).
let dice=[];
const random=()=>dice.length?dice.shift():0.999;
const appointed=[];
let allowed={ok:true};
const pay=createOfficerPayRules({reference,random,tavern:{negotiationResistance:()=>50},
  canAppoint:()=>allowed,appoint:(state,m,key)=>{ appointed.push([m.id,key]); return {ok:true,accepted:true}; }});

const merc=(id,extra={})=>({id,name:"Merc "+id,sex:"Homme",stats:{Intelligence:50,"Volonté":50},salaryPretension:35,
  contract:{dailySalary:40,missionShare:1.5},salaryWorth:55,...extra});
const a=merc(2),b=merc(3),c=merc(4);
const cruxor=merc(21,{contract:{dailySalary:10,missionShare:1,fixedSalary:true}});
const state={day:7,company:{roster:[a,b,c,cruxor]}};

// Ce qu'il demande : son salaire actuel × (1 + Intelligence / 100), pas ce qu'il vaudrait dans l'absolu.
assert.deepEqual(pay.demand(a),{salary:60,current:40});

// Un salaire fixe (Cruxor) : nommé tout de suite, sans négociation.
const fixed=pay.start(state,cruxor.id,"steward");
assert.deepEqual([fixed.ok,fixed.fixed,appointed.at(-1)],[true,true,[21,"steward"]]);
assert.equal(cruxor.postTalk,undefined);

// Sinon : la négociation commence (gardée sur lui : on peut partir et revenir).
allowed={ok:false,reason:"Il est en mission."};
assert.deepEqual(pay.start(state,a.id,"medic"),allowed,"le poste doit lui être ouvert");
allowed={ok:true};
const talk=pay.start(state,a.id,"medic");
assert.deepEqual([talk.ok,talk.resumed,a.postTalk],[true,false,{key:"medic",salary:60,current:40,refused:null,rounds:0}]);
assert.equal(pay.start(state,a.id,"medic").resumed,true);
assert.equal(pay.talkOf(a,"steward"),null,"une négociation par poste");

// Jamais moins que son salaire actuel.
assert.deepEqual(pay.offer(state,a.id,"medic",39),{outcome:"invalid",reason:"below",floor:40,mercenary:a});
// Sa demande : accepté d'office ; nommé ; son nouveau salaire, sa part du butin inchangée ; ses prochaines augmentations
// partiront de là (m.salaryWorth, remis au matin suivant : salary-review.js).
const ok=pay.offer(state,a.id,"medic",60);
assert.deepEqual([ok.outcome,ok.automatic,ok.from,ok.salary,appointed.at(-1)],["accepted",true,40,60,[2,"medic"]]);
assert.deepEqual([a.contract.dailySalary,a.contract.missionShare,a.salaryWorth,a.postTalk],[60,1.5,undefined,undefined]);

// Moins que sa demande : le tour de la Taverne (jet d'acceptation, puis jet de départ). Réussi : d'accord.
pay.start(state,b.id,"director");
dice=[0];
const deal=pay.offer(state,b.id,"director",50);
assert.deepEqual([deal.outcome,deal.salary,b.contract.dailySalary],["accepted",50,50]);
assert.ok(Math.abs(deal.concession-100*(1-50/60))<1e-9);

// Raté, il reste : contre-proposition, jamais sous l'offre ; l'offre suivante ne descend pas sous l'offre refusée.
pay.start(state,c.id,"steward");
dice=[0.999,0.999];
const counter=pay.offer(state,c.id,"steward",45);
assert.equal(counter.outcome,"counter");
assert.ok(counter.counter>=45&&counter.counter<=60);
assert.deepEqual(pay.offer(state,c.id,"steward",44),{outcome:"invalid",reason:"refused",floor:45,mercenary:c});
// Raté, puis il part : il refuse ce poste pour de bon ; affinité −10 ; son Historique le garde.
dice=[0.999,0];
const before=Number(c.affinityAcquired)||0;
const gone=pay.offer(state,c.id,"steward",45);
assert.deepEqual([gone.outcome,gone.affinityDelta,c.postRefused,c.postTalk],["refused",-10,{steward:true},undefined]);
assert.equal((Number(c.affinityAcquired)||0)-before,-10);
assert.deepEqual(c.history.log.at(-1),{...c.history.log.at(-1),kind:"steward",accepted:false});
assert.equal(c.contract.dailySalary,40,"il garde son salaire");
assert.equal(pay.offer(state,c.id,"steward",60).outcome,"invalid","plus de négociation en cours");

console.log("Officiers : renégociation à la nomination (demande depuis le salaire actuel, plancher, refus pour de bon, salaire fixe) — OK");
