"use strict";

// La renégociation du contrat d'un officier à sa nomination (Idan, 2027-01-01 : « Tous les officiers, quand ils sont
// nommés renegocient leur salaires » ; « le mercenaire ne doit pas se baser sur ce qu'il devrait avoir dans l'absolu » ;
// 2027-01-02 : « La renégociation doit aussi concerné la part en mission ») : la règle du lieutenant pour tous les
// postes (game-core/officer-pay.js, doc 11 §4), le salaire et la part ensemble.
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

// Ce qu'il demande : son contrat actuel × (1 + Intelligence / 100), pas ce qu'il vaudrait dans l'absolu.
const current={salary:40,share:1.5};
assert.deepEqual(pay.demand(a),{salary:60,share:2.3,current});

// Un salaire fixe (Cruxor) : nommé tout de suite, sans négociation.
const fixed=pay.start(state,cruxor.id,"steward");
assert.deepEqual([fixed.ok,fixed.fixed,appointed.at(-1)],[true,true,[21,"steward"]]);
assert.equal(cruxor.postTalk,undefined);

// Sinon : la négociation commence (gardée sur lui : on peut partir et revenir).
allowed={ok:false,reason:"Il est en mission."};
assert.deepEqual(pay.start(state,a.id,"medic"),allowed,"le poste doit lui être ouvert");
allowed={ok:true};
const talk=pay.start(state,a.id,"medic");
assert.deepEqual([talk.ok,talk.resumed,a.postTalk],[true,false,{key:"medic",salary:60,share:2.3,current,refused:null,rounds:0}]);
assert.equal(pay.start(state,a.id,"medic").resumed,true);
assert.equal(pay.talkOf(a,"steward"),null,"une négociation par poste");

// Jamais moins que son contrat : ni le salaire, ni la part.
const below={outcome:"invalid",reason:"below",floor:current,mercenary:a};
assert.deepEqual(pay.offer(state,a.id,"medic",{salary:39,share:2.3}),below);
assert.deepEqual(pay.offer(state,a.id,"medic",{salary:60,share:1.4}),below);
// Sa demande : accepté d'office ; nommé ; son nouveau contrat ; ses prochaines augmentations partiront de là
// (m.salaryWorth et m.shareWorth, remis au matin suivant : salary-review.js).
a.shareWorth=1;
const ok=pay.offer(state,a.id,"medic",{salary:60,share:2.3});
assert.deepEqual([ok.outcome,ok.automatic,ok.from,ok.salary,ok.share,appointed.at(-1)],["accepted",true,current,60,2.3,[2,"medic"]]);
assert.deepEqual([a.contract.dailySalary,a.contract.missionShare,a.salaryWorth,a.shareWorth,a.postTalk],[60,2.3,undefined,undefined,undefined]);
// Comme à la Taverne : plus de part fait baisser le salaire, et réciproquement (tavern.js, offerValue).
const swap=merc(5);
state.company.roster.push(swap);
pay.start(state,swap.id,"medic");
assert.equal(pay.offer(state,swap.id,"medic",{salary:50,share:3.4}).automatic,true,"50 PO et 3,4 % valent sa demande");

// Moins que sa demande : le tour de la Taverne (jet d'acceptation, puis jet de départ). Réussi : d'accord.
pay.start(state,b.id,"director");
dice=[0];
const deal=pay.offer(state,b.id,"director",{salary:50,share:2.3});
assert.deepEqual([deal.outcome,deal.salary,deal.share,b.contract.dailySalary,b.contract.missionShare],["accepted",50,2.3,50,2.3]);
assert.ok(Math.abs(deal.concession-100*0.65*(1-50/60))<1e-9,"la concession : 100 × (1 − valeur de l'offre)");

// Raté, il reste : contre-proposition, jamais sous l'offre ; l'offre suivante ne descend pas sous l'offre refusée.
pay.start(state,c.id,"steward");
dice=[0.999,0.999];
const counter=pay.offer(state,c.id,"steward",{salary:45,share:1.5});
assert.equal(counter.outcome,"counter");
assert.ok(counter.counter.salary>=45&&counter.counter.salary<=60&&counter.counter.share>=1.5&&counter.counter.share<=2.3);
// Ni le salaire ni la part sous l'offre refusée.
assert.deepEqual(pay.offer(state,c.id,"steward",{salary:44,share:2}),
  {outcome:"invalid",reason:"refused",floor:{salary:45,share:1.5},mercenary:c});
// Raté, puis il part : il refuse ce poste pour de bon ; affinité −10 ; son Historique le garde.
dice=[0.999,0];
const before=Number(c.affinityAcquired)||0;
const gone=pay.offer(state,c.id,"steward",{salary:45,share:1.5});
assert.deepEqual([gone.outcome,gone.affinityDelta,c.postRefused,c.postTalk],["refused",-10,{steward:true},undefined]);
assert.equal((Number(c.affinityAcquired)||0)-before,-10);
assert.deepEqual(c.history.log.at(-1),{...c.history.log.at(-1),kind:"steward",accepted:false});
assert.deepEqual(c.contract,{dailySalary:40,missionShare:1.5},"il garde son contrat");
assert.equal(pay.offer(state,c.id,"steward",{salary:60,share:2.3}).outcome,"invalid","plus de négociation en cours");

console.log("Officiers : renégociation à la nomination (salaire et part depuis le contrat, plancher, refus pour de bon, salaire fixe) — OK");
