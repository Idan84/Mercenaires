"use strict";

// Cabane du bûcheron (Idan, 2026-11-03) : un lieu de travail (Idan, 2026-12-31 : « Ça devient juste un lieu de travail ») ;
// surtout, 1 bûcheron par niveau,
// qui retire 1 jour par jour au chantier qui finit le plus tôt, de niveau 1 à 5, dortoir compris ; pas de chef.
// Le Travail (Idan, 2026-11-04) : en durée indéterminée, retiré quand on veut ; sans refus ni relance (Idan, 2026-12-30 :
// « pas de refus de corvées ») ni perte d'affinité (« On vire la perte d'affinité, on remplacera par le bonheur après »).
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createGenerator}=require("../game-core/mercenary-generator.js");
const {createTavernRules}=require("../game-core/tavern.js");
const {createCampaignRules}=require("../game-core/campaign.js");
const Posts=require("../game-core/camp-posts.js");

const ROOT=path.resolve(__dirname,"..");
const source=fs.readFileSync(path.join(ROOT,"prototype-web","reference-data.js"),"utf8");
const block=source.slice(source.indexOf("REFERENCE_FILES"),source.indexOf("};",source.indexOf("REFERENCE_FILES")));
const files=Object.fromEntries([...block.matchAll(/^\s*(\w+):\s*"([\w.-]+\.json)"/gm)].map(m=>[m[1],m[2]]));
assert.equal(files.lumberDialogue,"lumber-dialogue.json","le jeu charge les textes");
assert.equal(files.persuasionDialogue,"persuasion-dialogue.json");
const reference=Object.fromEntries(Object.entries(files).map(([k,f])=>[k,JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference",f),"utf8"))]));
const constant=code=>reference.formulaConstants.rows.find(r=>r.code===code)?.valeur;
assert.deepEqual(["workers_per_level","offer_offset","daily_affinity"].map(k=>constant("camp.lumber."+k)),[undefined,undefined,undefined],
  "plus de test ni de perte d'affinité ; les places, la règle de tous les lieux (Idan, 2026-12-30)");
assert.deepEqual(["start_wood","start_stone","hall_divisor","worker_yield","worker_force_ref","worker_force_exponent","hall_yield","hall_star_weight"]
  .map(k=>constant("camp.resources."+k)),[1000,1000,100,40,50,2,undefined,undefined]);
assert.deepEqual(["intimidate.weight","intimidate.loss_factor","convince.weight","convince.loss_factor"].map(k=>constant("persuasion."+k)),[1,2,0.5,0.5]);
assert.equal(reference.formulaConstants.row_count,reference.formulaConstants.rows.length);

// Le bâtiment : des places pour ses bûcherons, sans entraînement ; pas de chef.
const cabin=reference.campBuildings.rows.find(r=>r.code==="lumber_camp");
assert.deepEqual([cabin.nom,cabin.entraine,cabin.requiert,cabin.niveaux,cabin.places],
  ["Cabane du bûcheron",null,null,10,true]);
assert.match(cabin.description,/^« On fend du bois toute la journée\. Le bois, lui, ne se défend pas\. »/);
assert.equal(Posts.postOfBuilding("lumber_camp"),null,"pas de chef");

let seed=23,dice=[];
const genRandom=()=>((seed=(seed*16807)%2147483647)/2147483647);
const generator=createGenerator(reference,{random:genRandom,nameGenerator:(people,id)=>people+" "+id});
const rules=createCampaignRules({generator,tavern:createTavernRules({random:()=>0.999,reference}),reference,
  random:()=>dice.length?dice.shift():0.999});
const lumber=rules.lumberjacks;
const captain=generator.createCaptain({id:1});
const state=rules.createCampaign({captain,squad:[2,3,4,5,6].map(id=>generator.createMercenary({id,captain}))});
const [, first, second, third, steward, hurt]=state.company.roster;
state.company.gold=1000000;
const affinityOf=m=>Number(m.affinityAcquired)||0;

// Il faut la Cabane ; 1 bûcheron par niveau. Elle est là dès le début d'une partie, au niveau 1 (Idan, 2026-12-30).
assert.deepEqual(state.company.camp.buildings.lumber_camp,{level:1,construction:null});
// La Guilde aussi ; les sept ateliers sont à construire (Idan, 2027-01-01 : « On va remettre au niveau 0 toutes les
// salles sauf la cabane et la guilde »).
assert.deepEqual(Object.entries(state.company.camp.buildings).map(([code,b])=>code+":"+b.level),["lumber_camp:1","miners_guild:1"]);
state.company.camp.buildings={};
assert.equal(lumber.canSend(state,first).reason,"Il faut d’abord construire la Cabane du bûcheron.");
state.company.camp.buildings={lumber_camp:{level:2,construction:null}};
assert.equal(lumber.slots(state),3,"1 + 2 places au niveau 2 (Idan, 2026-12-30)");
assert.equal(rules.trainingRooms(state).find(r=>r.code==="lumber_camp"),undefined,"on n'y entraîne rien");

// Le travail, un rôle (Idan, 2026-12-30 : « pas de refus de corvées ») : il y va sans test et quitte son autre rôle ; le
// capitaine, non (« Le capitaine peut avoir uniquement les roles d'entrainement »).
if(state.company.oldSteward) state.company.oldSteward.retiredDay=state.day; // Cruxor, l'ancien intendant, est parti : sans intendant
state.company.intendantId=null;
assert.equal(lumber.canSend(state,captain).reason,"Le capitaine ne prend que l’entraînement.");
assert.equal(lumber.dailyLoss,undefined,"plus de perte d'affinité");
first.trainingRoom="lumber_camp";
const sent=lumber.send(state,first.id);
assert.deepEqual([sent.ok,sent.accepted,sent.entry.startDay],[true,true,state.day+1]);
assert.equal(first.trainingRoom,undefined,"il quitte sa salle");
// Un officier aussi : l'intendant y va et perd son poste.
state.company.intendantId=third.id;state.company.intendantSince=state.day;
assert.equal(lumber.send(state,third.id).accepted,true);
assert.equal(state.company.intendantId,null,"il n'est plus intendant");
assert.equal(rules.roleName(state,third),"Bûcheron".replace("Bûcheron",require("../game-core/recruit-dialogue.js").isFemale(third)?"Bûcheronne":"Bûcheron"));
// Plein : au niveau 1, une place pour deux bûcherons (le temps du test).
state.company.camp.buildings.lumber_camp.level=1;
assert.equal(lumber.canSend(state,second).reason,"La Cabane n’a plus de place.");
state.company.camp.buildings.lumber_camp.level=2;
assert.equal(lumber.canSend(state,first).reason,"Il bûcheronne déjà.");
// Au jour J, on organise J+1 : demain, il est retenu au camp.
assert.equal(rules.studyBusy(state,first),"Il part bûcheronner demain matin.");
state.missionBoard={offer:{id:"contrat",code:"cleanup",distance:1}};
// Il part quand même en mission (Idan, 2026-12-01 : « sans les retirer pour lancer la mission ») : on annule ici.
{ const leaving=rules.departExpedition(state,[first.id,second.id,state.company.captainId]); assert.equal(leaving.ok,true,leaving.reason); rules.cancelExpedition(state,leaving.expedition.id); }
state.missionBoard=null;
// Un blessé peut y être affecté : il garde son travail sans rien rapporter (plus bas).
hurt.recovery={kind:"wounded",daysLeft:3};
assert.equal(lumber.canSend(state,hurt).ok,true,"pas de refus pour sa blessure (la troisième place)");

// Le bois du matin (Idan, 2026-12-30) : rien sans bûcheron (« Rien tant que personne ne bosse ! ») ; chacun 40 × (Force
// ÷ 50)², la Force avec l'équipement (« un gobelin avec 10 en force, ça rapporte rien ») ; × 1 + (niveau de la Cabane +
// niveau du Village) ÷ 100 (« Le batiment multiplie le montant rapporté »).
assert.deepEqual([state.company.wood,state.company.stone],[1000,1000],"1000 de chaque au départ");
first.stats.Force=100;third.stats.Force=10;
// L'outil à 50 (Hachette + Haches) : rien ne change.
const axe=(m,value)=>{ const arms=m.skills.martial||(m.skills.martial={}); arms.Haches=0; arms.Hachette=value; };
axe(first,50);axe(third,50);
assert.equal(lumber.hallFactor(state),1.03,"Cabane niveau 2, Village niveau 1");
assert.deepEqual([lumber.workerOutput(state,first),lumber.workerOutput(state,third)],[165,2],"40 × 4 × 1,03 ; 40 × 0,04 × 1,03");
// L'outil (Idan, 2027-01-01 : « un bonus / malus en fonction de la hachette […]. Genre au dessus / dessous de 50 ») :
// × 1 + (Hachette + Haches − 50) ÷ 100, la valeur que montre la fiche.
assert.equal(lumber.tool,"Hachette");
axe(first,0);
assert.deepEqual([lumber.toolFactor(first),lumber.workerOutput(state,first)],[0.5,82],"0 : la moitié");
first.skills.martial.Haches=40;first.skills.martial.Hachette=60;
assert.deepEqual([lumber.toolValue(first),lumber.toolFactor(first),lumber.workerOutput(state,first)],[100,1.5,247],
  "Hachette 60 + Haches 40 : × 1,5");
axe(first,50);
const before=[affinityOf(first),affinityOf(third)],wood0=state.company.wood;
dice=[];
const [morning]=rules.advanceTime(state,1);
assert.deepEqual([morning.lumber.resource,morning.lumber.factor,morning.lumber.total],["wood",1.03,167]);
assert.deepEqual(morning.lumber.workers.map(w=>[w.id,w.output]),[[first.id,165],[third.id,2]]);
assert.equal(state.company.wood-wood0,167);
// Plus de perte d'affinité.
assert.deepEqual([affinityOf(first)-before[0],affinityOf(third)-before[1]],[0,0]);
assert.equal(rules.agenda.reason(state,first.id),"Il bûcheronne.");
assert.equal(rules.studyBusy(state,first),"Il bûcheronne.","il y est encore demain");
assert.ok(!(morning.school?.entries||[]).some(e=>[first.id,third.id].includes(e.id)),"les bûcherons ne s'entraînent pas");
// Le lendemain, ils y sont toujours, sans qu'on les renvoie.
const [next]=rules.advanceTime(state,1);
assert.deepEqual(next.lumber.workers.map(w=>w.id),[first.id,third.id]);
assert.deepEqual([affinityOf(first)-before[0],affinityOf(third)-before[1]],[0,0]);
assert.equal(state.company.wood-wood0,334);
// On le retire : libre dès demain.
assert.equal(lumber.withdraw(state,first.id).ok,true);
assert.equal(lumber.withdraw(state,first.id).reason,"Il ne bûcheronne pas.");
assert.equal(rules.studyBusy(state,first),null);
const [third_day]=rules.advanceTime(state,1);
assert.deepEqual(third_day.lumber.workers.map(w=>w.id),[third.id]);

// Sans bûcheron, rien ; la Force lue avec l'équipement (camp.statOf, la fiche avec l'équipement dans le jeu).
{
  const Lumber=require("../game-core/lumber.js");
  const solo=Lumber.createLumberRules({reference,camp:{buildingLevel:()=>10,villageLevel:()=>10,expeditionOf:()=>null,
    statOf:(m,name)=>name==="Force"?m.gear:0}});
  const empty={day:5,company:{wood:0,roster:[],camp:{lumberjacks:[]},captainId:0}};
  assert.deepEqual([solo.morning(empty).total,empty.company.wood],[0,0],"personne ne bosse : rien");
  assert.equal(solo.workerOutput(empty,{stats:{Force:10},gear:110,skills:{martial:{Hachette:50}}}),232,
    "Force 110 avec l'équipement, × 1,2");
  assert.equal(solo.workerOutput(empty,{stats:{Force:10},gear:110}),116,"sans Hachette : la moitié");
}

// Interface : la carte de la Cabane.
const fmt=value=>String(Math.round(Number(value)||0));
const esc=value=>String(value??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
// Les bûcherons : leur petite fiche, « Retirer » en bouton capitaine (merc-card-ui.js ; Idan, 2026-12-04).
const ui=new Function("game","campaignRules","renderAvatar","fmt","esc","studyFill","renderReputationStars",
  fs.readFileSync(path.join(ROOT,"prototype-web","merc-card-ui.js"),"utf8")+"\n"+fs.readFileSync(path.join(ROOT,"prototype-web","lumber-ui.js"),"utf8")+"\nreturn {lumberHtml};")(
  {campaign:state,referenceData:reference},()=>rules,()=>"",fmt,esc,(text,m)=>String(text||"").replace(/\{([^|}]*)\|([^}]*)\}/g,(_,a)=>a),()=>"");
let html=ui.lumberHtml(state);
assert.match(html,/<summary class="talk-offer-btn" data-bulle="[^"]+">Envoyer bûcheronner<\/summary>/);
lumber.send(state,second.id);
html=ui.lumberHtml(state);
assert.match(html,new RegExp(`<h4>Bûcherons \\(2 / 3\\)</h4><div class="merc-tiles">[\\s\\S]*>${third.name}</button>\\s*<span class="merc-mini-state merc-mini-state--ready">\\+2 bois</span>[\\s\\S]*>${second.name}</button>\\s*<span class="merc-mini-state merc-mini-state--ready">dès demain · \\+\\d+ bois</span>`));
assert.match(html,/<p class="camp-work-output">Production : \+\d+ bois par jour<\/p>/);
assert.match(html,new RegExp(`data-course="lumber" data-work-withdraw="${second.id}">Retirer`));
// Affecter (Idan, 2027-01-01 : « Il manque un bouton Assigner dans toutes les salles du village ! ») : au pied du
// parchemin des ouvriers, le bouton des salles d'entraînement, grisé quand c'est plein ; il ouvre le registre (le
// capitaine d'abord, puis du meilleur au moins bon) ; la petite croix d'un ouvrier l'en retire.
const sheets=[],presence={open:null,page:0,pick:null};
const work=new Function("game","campaignRules","renderAvatar","fmt","esc","studyFill","renderReputationStars","presenceButton",
  "presenceSheet","presenceCard","registerEntry","campPresence",
  fs.readFileSync(path.join(ROOT,"prototype-web","merc-card-ui.js"),"utf8")+"\n"+fs.readFileSync(path.join(ROOT,"prototype-web","lumber-ui.js"),"utf8")+"\nreturn {campWorkPresence};")(
  {campaign:state,referenceData:reference},()=>rules,()=>"",fmt,esc,text=>String(text||""),()=>"",(key,title,sub)=>[key,title,sub].join("|"),
  (key,o)=>{ sheets.push({key,...o});return "parchemin"; },(m,{detail})=>`<carte ${m.id}> ${detail}`,
  (m,action,label,role,detail,locked,talk,extra)=>({id:m.id,action,label,role,detail,locked,extra}),presence);
const lumberSheet=()=>{ const out=work.campWorkPresence(state,"lumber_camp");return {out,sheet:sheets.pop()}; };
let {out:workOut,sheet}=lumberSheet();
assert.deepEqual([workOut.html,workOut.panneau,sheet.key,sheet.title,sheet.places],
  ["work:lumber_camp|Bûcherons|2 mercenaires","parchemin","work:lumber_camp","Bûcherons",{used:2,total:3}]);
assert.equal(sheet.foot,'<button type="button" class="cap-btn cap-btn--plein presence-affecter" data-work-pick="work:lumber_camp">Affecter</button>');
assert.deepEqual(sheet.cards.map(card=>card.match(/data-work-withdraw="(\d+)"/)?.[1]).map(Number).sort(),[second.id,third.id].sort(),
  "la croix de chaque ouvrier");
assert.ok(sheet.cards.every(card=>card.includes('class="presence-retirer" data-course="lumber"')));
presence.pick="work:lumber_camp";
({sheet}=lumberSheet());
assert.deepEqual([sheet.title,sheet.close,sheet.filter,sheet.empty,sheet.foot],["Affecter",'data-work-pick=""',true,"Personne à affecter.",undefined]);
assert.ok(sheet.cards.every(card=>card.action==="data-work-send"&&card.label==="Affecter"&&card.extra==='data-course="lumber"'));
assert.ok(!sheet.cards.some(card=>[second.id,third.id].includes(card.id)),"pas ceux qui y sont déjà");
const picked=sheet.cards.filter(card=>card.id!==state.company.captainId).map(card=>Number(card.detail.match(/\+(\d+) bois/)[1]));
assert.deepEqual(picked,[...picked].sort((a,b)=>b-a),"du meilleur au moins bon, en bois par jour");
const captainCard=sheet.cards.find(card=>card.id===state.company.captainId);
if(captainCard) assert.equal(sheet.cards[0],captainCard,"le capitaine d'abord");
presence.pick=null;
lumber.send(state,first.id);
({sheet}=lumberSheet());
assert.match(sheet.foot,/data-work-pick="work:lumber_camp" disabled data-bulle="Plus de place\.">Affecter</,"plein : grisé");
lumber.withdraw(state,first.id);
const copy=reference.lumberDialogue;
assert.ok(copy.send.accepted.length>=3);
const uiSource=fs.readFileSync(path.join(ROOT,"prototype-web","lumber-ui.js"),"utf8");
assert.doesNotMatch(uiSource,/persuasion|retry/i,"pas de refus ni de relance (Idan, 2026-12-30)");
assert.match(fs.readFileSync(path.join(ROOT,"prototype-web","camp-buildings-ui.js"),"utf8"),/code==="lumber_camp"&&typeof lumberHtml==="function"\?lumberHtml\(c\):""/);
assert.match(fs.readFileSync(path.join(ROOT,"prototype-web","tavern-ui.js"),"utf8"),/logCampWork\(report\.lumber,"lumber"\)/);
// L'état sous son portrait : son rôle, lu une fois (ui.js, rosterStatus ; campaign.js, roleOf).
assert.match(fs.readFileSync(path.join(ROOT,"prototype-web","ui.js"),"utf8"),/if\(role\) return \{kind:"steward",label:role\.name,role\};/);
const index=fs.readFileSync(path.join(ROOT,"prototype-web","index.html"),"utf8");
assert.ok(index.indexOf('<script src="/core/persuasion.js">')<index.indexOf('<script src="/core/spell-study.js">'),"avant les apprentissages et les corvées");
assert.ok(index.indexOf('<script src="persuasion-ui.js">')<index.indexOf('<script src="spell-study-ui.js">'));
assert.match(index,/<script src="lumber-ui\.js"><\/script>/);

// En mission (Idan, 2026-12-30 : « Il perd alors son rôle pendant la mission sauf les roles Officiers. Il récupère
// automatiquement son rôle en revenant si une place est libre ») : le matin du départ, il quitte la Cabane ; sa place est
// libre ; il la reprend à son retour.
delete state.tavernBoard;
state.missionBoard={offer:{id:"contrat-bois",code:"cleanup",distance:1}};
assert.ok(lumber.entryOf(state,third.id),"il bûcheronne");
const woodsman=rules.departExpedition(state,[third.id,state.company.captainId]);
assert.equal(woodsman.ok,true,woodsman.reason);
const [departure]=rules.advanceTime(state,1);
assert.ok(!departure.lumber.workers.some(w=>w.id===third.id),"le matin du départ, il ne travaille pas");
assert.equal(lumber.entryOf(state,third.id),null,"il a quitté son travail");
assert.deepEqual(third.missionRole,{family:"work",key:"lumber"},"il le reprendra");
assert.equal(rules.roleOf(state,third),null,"en mission : sans rôle");
assert.equal(woodsman.expedition.status,"outbound");
// Le retour : il reprend son travail, la place étant libre.
const trip=state.expeditions.find(e=>e.id===woodsman.expedition.id);
Object.assign(trip,{status:"returning",returnDay:state.day,pending:{}});
const [home]=rules.advanceTime(state,1);
assert.deepEqual(home.expeditions.returned[0].roles,[{id:third.id,role:{family:"work",key:"lumber"},resumed:true}]);
assert.ok(lumber.entryOf(state,third.id),"il reprend son travail");
assert.equal(third.missionRole,undefined);
rules.advanceTime(state,1);
// Blessé : il garde son travail sans y travailler ; guéri, il reprend.
third.recovery={kind:"wounded",daysLeft:3};
assert.ok(!rules.advanceTime(state,1)[0].lumber.workers.some(w=>w.id===third.id),"blessé, il ne travaille pas");
assert.ok(lumber.entryOf(state,third.id),"et garde sa place");
delete third.recovery;
assert.ok(rules.advanceTime(state,1)[0].lumber.workers.some(w=>w.id===third.id),"guéri, il reprend");
lumber.withdraw(state,third.id);

// Nommé à un poste pendant son travail (ici médecin) : il le quitte, un seul rôle (roles.js).
state.company.camp.lumberjacks.push({id:third.id,startDay:state.day,});
assert.ok(lumber.entryOf(state,third.id));
state.company.medicId=third.id;
assert.equal(lumber.entryOf(state,third.id),null,"nommé médecin, il quitte la Cabane");
assert.ok(!rules.advanceTime(state,1)[0].lumber.workers.some(w=>w.id===third.id),"et ne travaille plus");
state.company.medicId=null;

// Un travail ou une salle d'entraînement, pas les deux : l'envoyer bûcheronner le retire de sa salle ; l'affecter à une
// salle le retire de son travail. Le capitaine, l'entraînement seulement. La Cabane n'a pas de salle : une salle du Ludus.
const boss=state.company.roster.find(m=>m.id===state.company.captainId);
state.company.camp.buildings.ludus={level:3,construction:null};
assert.equal(rules.assignTraining(state,boss.id,"lumber_camp").ok,false,"on ne s'entraîne pas à la Cabane");
assert.equal(rules.assignTraining(state,boss.id,"ludus").ok,true,"à la Cour du Ludus");
assert.equal(boss.trainingRoom,"ludus");
assert.equal(lumber.send(state,boss.id).reason,"Le capitaine ne prend que l’entraînement.");
if(!lumber.entryOf(state,second.id)) assert.equal(lumber.send(state,second.id).ok,true);
assert.deepEqual(rules.assignTraining(state,second.id,"ludus").chores,["lumber"],"la salle le retire de son travail");
assert.equal(lumber.entryOf(state,second.id),null);
rules.removeTraining(state,second.id);
rules.removeTraining(state,boss.id);

// L'XP du travail (Idan, 2026-12-30 : « Les bûcherons et les mineurs gagnent de l'xp ! ») : chaque matin de travail,
// +5 en Force, Haches, Hachette et Endurance (bûcheron) ; +5 en Force, Pic de guerre et Constitution (mineur). Une arme
// ou une catégorie gagnée fait reculer les autres (progression.martialSpread) ; l'onglet Évolution note « Travail ».
assert.deepEqual([cabin.xp_travail,reference.campBuildings.rows.find(r=>r.code==="miners_guild").xp_travail],
  [{Force:5,Haches:5,Hachette:5,Endurance:5},{Force:5,"Pic de guerre":5,Constitution:5}]);
assert.equal(reference.campBuildings.rows.find(r=>r.code==="pleasure_palace").xp_travail,null,"le Palais : rien");
{
  const {createProgressionRules}=require("../game-core/progression.js");
  const progression=createProgressionRules({reference});
  const xpRules=createCampaignRules({generator,tavern:createTavernRules({random:()=>0.999,reference}),reference,random:()=>0.999,
    progression});
  const camp=xpRules.createCampaign({captain,squad:[7,8,9].map(id=>generator.createMercenary({id,captain}))});
  const [, woodcutter, miner, idle]=camp.company.roster;
  camp.company.gold=1000000;
  assert.equal(xpRules.lumberjacks.send(camp,woodcutter.id).ok,true);
  assert.equal(xpRules.miners.send(camp,miner.id).ok,true);
  xpRules.advanceTime(camp,1);
  // Les causes du jour (progress-history.js : rangées dans le relevé du matin). La catégorie compte sur chacune de ses
  // armes : la Hachette prend 5 + 5, les autres haches 5.
  const causes=m=>m.progress?.days?.at(-1)?.c||{};
  const fromWork=m=>Object.fromEntries(Object.entries(causes(m)).filter(([,by])=>by.travail).map(([key,by])=>[key,by.travail]));
  const [day]=xpRules.advanceTime(camp,1);
  assert.deepEqual(day.lumber.workers.map(w=>w.id),[woodcutter.id]);
  assert.deepEqual(day.mine.workers.map(w=>w.id),[miner.id]);
  const axes=new Set(reference.skills.rows.filter(r=>r.parent==="Haches").map(r=>r.nom));
  const cut=fromWork(woodcutter);
  assert.deepEqual([cut["stats:Force"],cut["stats:Endurance"],cut["martial:Hachette"]],[5,5,10],"bûcheron");
  assert.ok(Object.keys(cut).filter(k=>k.startsWith("martial:")).every(k=>axes.has(k.slice(8))&&(k==="martial:Hachette"||cut[k]===5)),"rien d'autre que les haches");
  assert.deepEqual(fromWork(miner),{"stats:Force":5,"stats:Constitution":5,"martial:Pic de guerre":5},"mineur");
  assert.deepEqual(fromWork(idle),{},"sans travail, rien");
  // Le recul des autres armes : au détriment des autres, comme au combat (la moitié du gain).
  const losses=m=>Object.values(causes(m)).reduce((sum,by)=>sum+(Number(by.detriment)||0),0);
  assert.ok(losses(woodcutter)<0,"le bûcheron recule ailleurs");
}

console.log("Cabane du bûcheron : places, jusqu'au retrait, sans refus ni perte d'affinité, rôle quitté en mission et repris, le bois du matin (les bûcherons selon leur Force, × Cabane et Village), l'XP du travail — OK");
