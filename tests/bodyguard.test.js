"use strict";

// Missions de garde du corps (Idan, 2026-10-25 ; formules de JC validées) : offre à la Taverne, paiement d'avance,
// absence, retour 50 / 25 / 25, prime au retour, un peu de réputation et de renommée.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createBodyguardRules}=require("../game-core/bodyguard.js");
const {createGenerator}=require("../game-core/mercenary-generator.js");
const {createTavernRules}=require("../game-core/tavern.js");
const {createCampaignRules}=require("../game-core/campaign.js");
const {createEquipmentDeals}=require("../game-core/equipment-deals.js");

const ROOT=path.resolve(__dirname,"..");
const read=file=>JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference",file),"utf8"));
const files={
  peoples:"peoples.json",cultures:"cultures.json",socialOrigins:"social-origins.json",alignments:"alignments.json",
  ancestries:"ancestries.json",ancestryCompatibility:"ancestry-compatibility.json",
  cultureOriginCompatibility:"culture-origin-compatibility.json",ancestryLevels:"ancestry-levels.json",
  d6Scale:"d6-generation-scale.json",generationMatrix:"generation-matrix.json",skills:"skills.json",
  characteristics:"characteristics.json",formulaConstants:"formula-constants.json",weapons:"weapons.json",
  baseArmors:"base-armors.json",itemTiers:"item-tiers.json",equipmentSlots:"equipment-slots.json",
  startingEquipmentGeneration:"starting-equipment-generation.json",binaryAptitudeGrants:"binary-aptitude-grants.json",
  alignmentGeneration:"alignment-generation.json",reputationStars:"reputation-stars.json",bodyguardMissions:"bodyguard-missions.json"
};
const reference=Object.fromEntries(Object.entries(files).map(([key,file])=>[key,read(file)]));
let seed=13;
const random=()=>((seed=(seed*16807)%2147483647)/2147483647);
const rules=createBodyguardRules({reference,random});

// Niveaux de réputation : 15 étoiles (bronze, argent, or).
// Seuils × 1,5 par étoile depuis le 2026-11-08 (reputation-stars.json : 93, 140, 209… 18 100).
assert.deepEqual([0,92,93,139,140,209,18099,18100,90000].map(r=>rules.levelOf(r)),[1,1,2,2,3,4,14,15,15]);
// La règle des étoiles de la fiche (stars.js ; audit, Idan, 2026-12-27) : une réputation négative vaut 1 étoile, pas 0.
const starRules=require("../game-core/stars.js").createStarRules({reference});
for(const r of [-40,-1,0,93,18100]) assert.equal(rules.levelOf(r),starRules.personal(r).level,"réputation "+r);
// Salaire de référence : 10 × Réputation du niveau suivant / 30 ; au-delà de 15 étoiles, × 1,5 (comme les seuils).
assert.equal(reference.bodyguardMissions.paiement.au_dela_15,1.5);
assert.equal(Math.round(rules.referenceWage(3)),70,"3★ : 10 × 209 / 30");
assert.equal(Math.round(rules.referenceWage(15)),9050,"15★ : 10 × 18 100 × 1,5 / 30");
// Paiement par mercenaire = W × (2 + jours × (1,3 + (jours − 3)/22)), arrondi à 10 ; plus c'est long, plus la journée paie.
assert.equal(rules.payment(3,3),410);
assert.equal(rules.payment(3,21),3240);
assert.equal(rules.payment(3,7,2),2*860,"par mercenaire");
assert.ok(rules.payment(3,21)/21>rules.payment(3,3)/3);
assert.equal(rules.payment(15,21),420660);

// Offres : 1 à 3 mercenaires, 3 à 21 jours ; niveau = niveau de renommée de la compagnie + écart de −4 à +1 (Idan,
// 2026-11-08 : « Ecart : -4 / +1 pour les 3 types de missions » ; « De la compagnie »), de 1 à 15.
const levels={},counts=new Set(),days=new Set();
for(let i=0;i<2000;i++){
  const o=rules.createOffer({day:5,companyLevel:3});
  levels[o.level]=(levels[o.level]||0)+1; counts.add(o.count); days.add(o.days);
  assert.ok(o.expiresDay-5>=3&&o.expiresDay-5<=6);
  assert.equal(o.payment,rules.payment(o.level,o.days,o.count));
  assert.ok(o.client);
}
assert.deepEqual(Object.keys(levels).map(Number),[1,2,3,4]);
assert.ok(levels[1]>900&&levels[1]<1100&&levels[4]>270&&levels[4]<400,"−4, −3, −2 tombent au niveau 1 : "+JSON.stringify(levels));
assert.deepEqual([...counts].sort(),[1,2,3]);
assert.equal(Math.min(...days),3);
assert.equal(Math.max(...days),21);
for(let i=0;i<200;i++){ const l=rules.createOffer({companyLevel:9}).level; assert.ok(l>=5&&l<=10,"compagnie à 9 étoiles : 5 à 10 ("+l+")"); }
for(let i=0;i<200;i++){ const l=rules.createOffer({companyLevel:15}).level; assert.ok(l>=11&&l<=15); }
// Retour : 50 % rentré, 25 % fatigué (1D3 jours), 25 % blessé (1D3 jours).
const issues={rentre:0,fatigue:0,blesse:0};
for(let i=0;i<4000;i++){ const r=rules.rollReturn(); issues[r.issue]+=1; if(r.issue!=="rentre") assert.ok(r.days>=1&&r.days<=3); else assert.equal(r.days,0); }
assert.ok(issues.rentre>1850&&issues.rentre<2150&&issues.fatigue>850&&issues.blesse>850,JSON.stringify(issues));
assert.deepEqual([rules.reputationGain("rentre"),rules.reputationGain("fatigue"),rules.reputationGain("blesse"),rules.renownGain()],[5,5,2.5,3],"divisés par deux après le bêta-test (Idan, 2026-11-07) ; renommée +3 depuis le 2026-11-08");

// Campagne : départ (paiement d'avance), absence, retour (sort, réputation, prime, renommée).
const generator=createGenerator(reference,{random,nameGenerator:(people,id)=>people+" "+id});
const captain=generator.createCaptain({id:1});
const squad=Array.from({length:5},(_,i)=>generator.createMercenary({id:i+2,captain}));
const scripted=[];
const scriptedRandom=()=>scripted.length?scripted.shift():random();
// La garde du corps n'est plus tirée au tableau (Idan, 2026-12-30 : poids 0, le code reste) : on la remet à 1 pour en
// vérifier les règles.
const boardReference={...reference,formulaConstants:{...reference.formulaConstants,
  rows:reference.formulaConstants.rows.map(r=>r.code==="tavern.missions.weight_bodyguard"?{...r,valeur:1}:r)}};
assert.equal(reference.formulaConstants.rows.find(r=>r.code==="tavern.missions.weight_bodyguard").valeur,0,
  "plus de garde du corps au tableau");
const campaign=createCampaignRules({generator,tavern:createTavernRules({random:()=>0.999,reference}),reference:boardReference,
  bodyguard:createBodyguardRules({reference,random:scriptedRandom})});
const state=campaign.createCampaign({captain,squad});
// Tableau des missions (Idan, 2026-11-08) : 3 + 1 case par étoile de la compagnie ; sans contrat de ménage dans cette
// campagne, que des gardes du corps.
const size=3+campaign.companyRenownLevel(state);
assert.equal(campaign.boardSize(state),size);
assert.ok(campaign.boardOffers(state).length===size&&campaign.boardOffers(state).every(o=>o.kind==="bodyguard"));
assert.equal(campaign.fillTavernBoard(state),false,"tableau plein");
const slot=campaign.tavernSlots(state)[0];
slot.offer={...slot.offer,level:2,count:2,days:5,payment:1000};
const [a,b,c]=squad;
a.reputation=120;b.reputation=110;c.reputation=50;
assert.deepEqual(campaign.canGuard(state,captain),{ok:false,reason:"Le capitaine reste à la compagnie."});
assert.deepEqual(campaign.canGuard(state,c),{ok:false,reason:"Réputation trop faible."});
// L'intendant, le médecin et les maîtres gardent aussi (Idan, 2026-12-01 : « le maître peut s'absenter pour aller se
// battre » ; « oui le médecin, en première ligne ! »).
state.company.intendantId=a.id;
assert.deepEqual(campaign.canGuard(state,a),{ok:true},"l'intendant peut garder");
state.company.intendantId=null;
state.company.doctoreId=b.id;
assert.deepEqual(campaign.canGuard(state,b),{ok:true},"un maître aussi");
state.company.doctoreId=null;
state.company.medicId=a.id;
assert.deepEqual(campaign.canGuard(state,a),{ok:true},"le médecin aussi");
state.company.medicId=null;
assert.equal(campaign.departBodyguard(state,[a.id]).ok,false,"exactement le nombre demandé");
const gold=state.company.gold;
const offerId=slot.offer.id;
// Au jour J, on organise J+1 (Idan, 2026-11-02) : on peut annuler avant le départ ; l'offre retourne dans sa case.
const first=campaign.departBodyguard(state,[a.id,b.id],offerId);
assert.equal(first.ok,true);
assert.deepEqual([slot.offer,slot.emptyUntil],[null,state.day+1]);
const cancelled=campaign.cancelExpedition(state,first.expedition.id);
assert.deepEqual([cancelled.ok,cancelled.returned,slot.offer.id,slot.emptyUntil],[true,true,offerId,null],"l'offre retourne au tableau");
assert.equal(campaign.expeditionOf(state,a.id),null);
assert.equal(campaign.cancelExpedition(state,first.expedition.id).reason,"Mission introuvable.");
const left=campaign.departBodyguard(state,[a.id,b.id],offerId);
assert.equal(left.ok,true);
assert.equal(state.company.gold,gold,"l'acompte n'arrive pas à la signature (Idan : « On reçoit l'argent le lendemain matin ! »)");
assert.deepEqual([slot.offer,slot.emptyUntil],[null,state.day+1],"case prise : vide jusqu'au lendemain");
assert.equal(campaign.isAvailable(a,state),false,"pris par la mission");
assert.ok(campaign.expeditionOf(state,b.id));
// Mission programmée (Idan, 2026-10-30) : départ le lendemain matin ; d'ici là, au camp, on lui parle et on l'équipe.
assert.equal(left.expedition.status,"scheduled");
assert.equal(campaign.awayOf(state,a.id),null,"encore au camp");
assert.deepEqual(campaign.canGuard(state,a),{ok:false,reason:"Il part en mission demain."}); // la phrase commune (audit, Idan, 2026-12-27)
const deals=createEquipmentDeals({reference:{weapons:{rows:[]},equipmentSlots:{rows:[]}}});
assert.equal(deals.canDeal(state,a).ok,true,"on peut encore l'équiper");
a.contract.missionShare=4;b.contract.missionShare=3; // pas de part du butin sur une garde
for(const o of campaign.boardOffers(state)) o.expiresDay=99;
const careerA=Number(a.reputationCareerDelta)||0,renown=Number(state.company.missionRenown)||0;
const goldBeforeDeparture=state.company.gold;
const [leave]=campaign.advanceTime(state,1);
assert.deepEqual(leave.expeditions.departed,[left.expedition],"départ le lendemain matin");
assert.equal(left.expedition.status,"away");
assert.equal(left.expedition.paid,1000);
assert.equal(state.company.gold,goldBeforeDeparture+1000-leave.salaries.total,"l'acompte arrive le matin du départ");
assert.equal(campaign.cancelExpedition(state,left.expedition.id).reason,"L’escouade est déjà partie.");
// Ancienne sauvegarde : une garde du corps signée avant cette règle a déjà été payée à la signature ; pas de second
// paiement au départ, et l'annuler rend l'argent.
{
  const oldSquad=[20,21].map(id=>generator.createMercenary({id,captain}));
  const old=campaign.createCampaign({captain,squad:oldSquad});
  const offer={...campaign.boardOffers(old)[0],payment:500};
  const scheduled=id=>({id,kind:"bodyguard",offer,memberIds:[oldSquad[0].id],signedDay:old.day,departDay:old.day+1,returnDay:old.day+6,status:"scheduled"});
  old.expeditions=[scheduled("old-1")];
  const before=old.company.gold;
  const [morning]=campaign.advanceTime(old,1);
  assert.equal(old.company.gold,before-morning.salaries.total,"pas de second paiement au départ");
  old.expeditions.push({...scheduled("old-2"),memberIds:[oldSquad[1].id],signedDay:old.day,departDay:old.day+1});
  const kept=old.company.gold;
  assert.equal(campaign.cancelExpedition(old,"old-2").ok,true);
  assert.equal(old.company.gold,kept-500,"annulée : le paiement déjà reçu est rendu");
}
assert.equal(deals.canDeal(state,a).reason,"Il est en mission.");
const days4=campaign.advanceTime(state,4);
assert.ok(days4.every(r=>r.expeditions.bodyguards.length===0),"pas avant 5 jours d'absence");
// Le cinquième jour : a rentre (jet 0,1), b blessé (jet 0,9 puis 1D3 = 2) ; les offres au tableau n'expirent pas (jour 99).
assert.ok(slot.offer&&slot.offer.id!==offerId,"le lendemain, une nouvelle mission dans la case");
for(const o of campaign.boardOffers(state)) o.expiresDay=99;
scripted.push(0.1,0.9,0.4);
const goldBefore=state.company.gold;
const [day5]=campaign.advanceTime(state,1);
const back=day5.expeditions.bodyguards[0];
// Pas de part du butin sur une garde du corps (Idan, 2027-01-01 : « pas de prime pour les nouvelles garde du corps... ») :
// le paiement reste à la compagnie.
assert.deepEqual(back.results.map(r=>[r.mercenary.id,r.issue,r.days,r.reputation]),[[a.id,"rentre",0,5],[b.id,"blesse",2,2.5]]);
assert.deepEqual([back.sharePaid,back.results[0].amount],[undefined,undefined]);
assert.equal(back.renown,3,"renommée de la compagnie +3 par garde (Idan, 2026-11-08)");
assert.equal(state.company.gold,goldBefore-day5.salaries.total,"les salaires du jour, rien d'autre");
assert.equal(a.reputationCareerDelta,careerA+5);
// La part calculée est recalculée chaque matin (Idan, 2026-11-08) : la réputation forcée plus haut ne tient pas.
assert.ok(Math.abs(a.reputation-(a.reputationBreakdown.calculated+a.reputationCareerDelta))<1e-9);
assert.equal(a.recovery,undefined);
assert.deepEqual([b.recovery.kind,b.recovery.daysLeft],["wounded",2]);
assert.equal(state.company.missionRenown,renown+3);
assert.equal(campaign.expeditionOf(state,a.id),null,"de retour au camp");
assert.equal(a.history.log.at(-1).kind,"bodyguard");

// Interface : le tableau de la Taverne, le choix des gardes, la fenêtre du retour.
const contract=fs.readFileSync(path.join(ROOT,"prototype-web","contract-ui.js"),"utf8");
assert.match(contract,/data-bodyguard-accept/);
assert.match(contract,/for\(const r of report\.bodyguards\|\|\[\]\) logBodyguardReturn\(r\);/);
assert.match(contract,/const state=r=>\(r\.issue==="blesse"\?"Blessé":"Fatigué"\)\+\(MercenairesRecruitDialogue\.isFemale\(r\.mercenary\)\?"e":""\);/,"Blessée, Fatiguée pour une mercenaire");
const mission=fs.readFileSync(path.join(ROOT,"prototype-web","mission.js"),"utf8");
assert.match(mission,/if\(contract&&contract\.kind==="bodyguard"\) return openBodyguardSelection\(contract\);/);
assert.match(mission,/if\(game\.missionSelect\?\.bodyguard\) return departBodyguards\(chosen\);/);
const index=fs.readFileSync(path.join(ROOT,"prototype-web","index.html"),"utf8");
// Le retour (Idan, 2026-12-30) : dans le bulletin du matin, plus de fenêtre à part.
assert.ok(!/bodyguard-return/.test(index),"pas de fenêtre du retour");
assert.match(index,/<script src="\/core\/bodyguard\.js"><\/script>/);
assert.match(fs.readFileSync(path.join(ROOT,"prototype-web","reference-data.js"),"utf8"),/bodyguardMissions: "bodyguard-missions\.json"/);
const texts=reference.bodyguardMissions.textes;
assert.match(texts.fatigue,/charmantes demoiselles/);
assert.match(texts.blesse,/bagarre dans une taverne/);
assert.ok(read("character-sheet-copy.json").history.events.bodyguard.blesse);

// Le retour dans le bulletin (Idan, 2026-12-30 : « ça devrait être dans le journal ») : une ligne par mercenaire, avec le
// client et son détail ; deux gardes le même matin, toutes leurs lignes.
{
  const uiStart=contract.indexOf("function bodyguardReturnLine(");
  const uiEnd=contract.indexOf("\nfunction openExpeditionDialog(",uiStart);
  assert.ok(uiStart>=0&&uiEnd>uiStart,"fonctions du retour trouvées");
  const logged=[];
  const ui=new Function("game","bodyguardTexts","MercenairesRecruitDialogue","fmt","tavernLog",
    contract.slice(uiStart,uiEnd)+"\nreturn {bodyguardReturnLines,logBodyguardReturn};")(
    {},()=>({rentre:"{prenom} est {rentré|rentrée}.",blesse:"{prenom} est {rentré|rentrée} {blessé|blessée}."}),
    require("../game-core/recruit-dialogue.js"),x=>String(x),(text,kind)=>logged.push([text,kind]));
  const lia={id:"guard-2",name:"Lia Vent",sex:"Femme"};
  const report={expedition:{offer:{client:"Un Marchand"}},renown:3,results:[
    {mercenary:{id:"guard-1",name:"Brak Durgan",sex:"homme"},issue:"rentre",days:0,reputation:5},
    {mercenary:lia,issue:"blesse",days:2,reputation:2.5}]};
  const lines=ui.bodyguardReturnLines(report);
  assert.deepEqual(lines.map(l=>l.text),["Brak est rentré.","Lia est rentrée blessée."]);
  assert.deepEqual(lines.map(l=>l.detail),["Garde du corps : un marchand · réputation +5",
    "Garde du corps : un marchand · Blessée 2 jours · réputation +2.5"]);
  assert.equal(lines[1].mercenary,lia);
  ui.logBodyguardReturn(report);
  assert.deepEqual(logged,[["Brak est rentré.","turn"],["Lia est rentrée blessée.","turn"],
    ["Garde du corps : renommée de la compagnie +3.","gear"]],"le journal de bord garde les lignes");
}
const dayNews=fs.readFileSync(path.join(ROOT,"prototype-web","day-news-ui.js"),"utf8");
assert.match(dayNews,/for\(const g of ex\.bodyguards\|\|\[\]\) for\(const l of bodyguardReturnLines\(g\)\)/,"le bulletin du matin les montre");

console.log("Garde du corps : niveaux, paiement, offres, retour 50/25/25, départ, absence, prime, réputation, renommée, interface — OK");
