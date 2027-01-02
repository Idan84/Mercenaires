"use strict";

// Renégociation salariale (Idan, 2026-11-04 : « Quand un mercenaire gagne une étoile de réputation, il fait un test (entre
// salaire perçu et salaire théorique). En fonction de son intelligence, il vient demander un meilleur salaire au
// capitaine… On rentre dans une phase de négociation. Avec gain ou perte d'affinité » ; « oui » ; « parfait ») : le test du
// matin, la demande (son salaire théorique), la négociation (Accepter, Proposer, Refuser ; rupture et relance), l'affinité.
// Le salaire et la part du butin (Idan, 2027-01-02 : « La renégociation doit aussi concerné la part en mission, aussi bien
// les mercenaires que les officiers. Dans les deux cas, on garde ce qu'on a réussi à négocier avant »).
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createGenerator}=require("../game-core/mercenary-generator.js");
const MercenairesTavern=require("../game-core/tavern.js");
const {createTavernRules}=MercenairesTavern;
const {createCampaignRules}=require("../game-core/campaign.js");
const {createAffinityRules}=require("../game-core/affinity.js");

const ROOT=path.resolve(__dirname,"..");
const source=fs.readFileSync(path.join(ROOT,"prototype-web","reference-data.js"),"utf8");
const block=source.slice(source.indexOf("REFERENCE_FILES"),source.indexOf("};",source.indexOf("REFERENCE_FILES")));
const files=Object.fromEntries([...block.matchAll(/^\s*(\w+):\s*"([\w.-]+\.json)"/gm)].map(m=>[m[1],m[2]]));
assert.equal(files.salaryReviewDialogue,"salary-review-dialogue.json","le jeu charge les textes");
const reference=Object.fromEntries(Object.entries(files).map(([k,f])=>[k,JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference",f),"utf8"))]));
const constant=code=>reference.formulaConstants.rows.find(r=>r.code===code)?.valeur;
assert.deepEqual(["chance.gap_weight","chance.intelligence_median","chance.intelligence_weight","chance.offset","chance.scale","chance.min",
  "chance.max","affinity.granted","affinity.refused","retry.max","concession_weight"].map(k=>constant("salary_review."+k)),[100,50,0.5,-15,10,5,95,5,-10,95,50]);
assert.equal(reference.formulaConstants.row_count,reference.formulaConstants.rows.length);

let seed=53,dice=[];
const genRandom=()=>((seed=(seed*16807)%2147483647)/2147483647);
const affinity=createAffinityRules({reference});
const generator=createGenerator(reference,{random:genRandom,nameGenerator:(people,id)=>people+" "+id,affinity});
// Le salaire théorique : la formule du recrutement (09 §4), inchangée.
{
  const cap=generator.createCaptain({id:1});
  for(let id=2;id<40;id++){
    const m=generator.createMercenary({id,captain:cap});
    assert.equal(m.salary,generator.salaryDemand(m,affinity.affinity(cap,m).total),"même formule qu'au recrutement");
  }
}
const rules=createCampaignRules({generator,tavern:createTavernRules({random:()=>0.999,reference}),reference,affinity,
  random:()=>dice.length?dice.shift():0.999});
const review=rules.salaryReviewRules;
const captain=generator.createCaptain({id:1});
const state=rules.createCampaign({captain,squad:[2,3,4,5,6].map(id=>generator.createMercenary({id,captain}))});
const company=state.company;
const [, a, b, c, d]=company.roster;
const aff=m=>Number(m.affinityAcquired)||0;
const salary=m=>m.contract.dailySalary;
const morning=()=>{ state.day+=1; return review.morning(state); };
// Une étoile de plus : la réputation au seuil du niveau suivant.
const STARS=reference.reputationStars.rows;
const nextStar=m=>{ const next=STARS.find(r=>r.niveau===review.starLevel(m.reputation)+1); m.reputation=Number(next.reputation_min); };
assert.deepEqual([92,93,140,209,18100].map(x=>review.starLevel(x)),[1,2,3,4,15],"seuils × 1,5 (Idan, 2026-11-08)");

// Le premier matin note les étoiles de chacun et ce qu'il vaut (m.salaryWorth, m.shareWorth), sans test ; ensuite,
// seulement une étoile de plus.
const tavernRules=createTavernRules({random:()=>0.999,reference});
assert.deepEqual(morning().tests,[]);
assert.ok([a,b,c,d].every(m=>m.salaryWorth===review.theoretical(state,m)),"ce qu'il vaut, noté le premier matin");
assert.ok([a,b,c,d].every(m=>m.shareWorth===tavernRules.missionShareDemand(m)),"sa part théorique, notée le premier matin");
assert.equal(captain.salaryStars,undefined,"le capitaine n'a pas de contrat");
assert.ok([a,b,c,d].every(m=>Number.isFinite(m.salaryStars)));
assert.deepEqual(morning().tests,[]);

// La chance : 100 / (1 + e^(−Δ/10)), Δ = 100 × écart + (Intelligence − 50) / 2 − 15, de 5 à 95 % ; assez payé : rien.
a.stats.Intelligence=53;
a.contract.dailySalary=30; // bien en dessous de ce qu'il vaut : une étoile de plus suffit à le faire réclamer
nextStar(a);
const gap=review.gap(state,a),worthA=a.salaryWorth;
assert.ok(gap>0,"une étoile de plus : il se trouve sous-payé");
// L'écart : ce que sa valeur a pris depuis que son salaire a été fixé (Idan, 2027-01-01 : « le mercenaire ne doit pas se
// baser sur ce qu'il devrait avoir dans l'absolu... »).
assert.ok(Math.abs(gap-(review.theoretical(state,a)/worthA-1))<1e-12);
const expected=Math.max(5,Math.min(95,100/(1+Math.exp(-(100*gap+(53-50)/2-15)/10))));
assert.equal(review.requestChance(state,a),expected);
assert.equal(review.theoretical(state,a),generator.salaryDemand(a,affinity.memberAffinity(captain,a).total));
b.contract.dailySalary=5000;
nextStar(b);
assert.equal(review.requestChance(state,b),0,"assez payé");
// Le d100 décide le jour de l'étoile ; puis 1D20 jours avant qu'il vienne (Idan, 2026-12-24 : « on rajoute un D20
// ensuite qui donne un nombre de jour entre le moment ou il constate qu'il est sous payé et sa venue vers le
// capitaine ») : ici 0,25 → 6 jours.
assert.equal(review.constants.delayDice,20);
dice=[0,0.25];
let r=morning();
const noticed=state.day;
assert.deepEqual(r.tests.map(t=>[t.id,t.asks,t.delay]),[[a.id,true,6],[b.id,false,null]]);
assert.deepEqual(r.requests,[],"il ne vient pas tout de suite");
assert.deepEqual([review.pending(state).length,review.waitingOf(state,a.id).dueDay],[0,noticed+6]);
assert.equal(rules.canAdvanceDay(state).ok,true,"en attendant sa venue, le jeu avance");
for(let i=1;i<6;i++){ r=morning(); assert.deepEqual([r.tests,r.requests],[[],[]],"jour "+i); }
r=morning();
assert.equal(state.day,noticed+6);
// Sa part aussi : sa part × ce que sa part théorique a pris depuis, jamais moins que la sienne.
const shareA=a.contract.missionShare,shareDemandA=Math.max(shareA,
  MercenairesTavern.roundShare(shareA*tavernRules.missionShareDemand(a)/a.shareWorth));
assert.deepEqual(r.requests.map(x=>[x.id,x.demand,x.current,x.delay]),
  [[a.id,{salary:Math.round(30*review.theoretical(state,a)/worthA),share:shareDemandA},{salary:30,share:shareA},6]]);
assert.ok(r.requests[0].demand.salary<review.theoretical(state,a),"pas ce qu'il vaudrait dans l'absolu : le bon marché dure");
assert.ok(shareDemandA>shareA,"une étoile de plus : sa part théorique monte, il en demande plus");
assert.deepEqual([review.pending(state).length,review.waiting(state).length],[1,0]);
assert.deepEqual(morning().tests,[],"pas d'étoile de plus, pas de test");
// Une demande attend : impossible de passer au jour suivant.
const blocked=rules.canAdvanceDay(state);
assert.deepEqual([blocked.ok,blocked.salaryReview],[false,a.id]);

// Accepter : il obtient tout ce qu'il demande (salaire et part), +5.
const demand=review.pendingOf(state,a.id).demand,before=aff(a);
const granted=review.accept(state,a.id);
assert.deepEqual([granted.ok,salary(a),a.contract.missionShare,aff(a)-before,review.pending(state).length],
  [true,demand.salary,demand.share,5,0]);
assert.deepEqual(a.history.log.at(-1),{...a.history.log.at(-1),kind:"salary_raise",from:granted.from.salary,to:demand.salary,
  shareFrom:granted.from.share,shareTo:demand.share});
assert.equal(a.salaryWorth,review.theoretical(state,a),"augmenté : ses prochaines demandes partent d'aujourd'hui");
assert.equal(a.shareWorth,tavernRules.missionShareDemand(a),"sa part aussi");
assert.equal(rules.canAdvanceDay(state).ok,true);

// Au cachot, en mission : pas de test ; il viendra le premier matin où il est au camp.
company.camp.buildings={dungeon:{level:1,construction:null}};
rules.dungeonRules.jail(state,c.id);
const seenC=c.salaryStars;
nextStar(c);
assert.ok(!morning().tests.some(t=>t.id===c.id));
assert.equal(c.salaryStars,seenC);
rules.dungeonRules.release(state,c.id);
dice=[0.999];
assert.ok(morning().tests.some(t=>t.id===c.id&&!t.asks),"sorti du cachot, il fait son test");
state.expeditions=[{id:"x",memberIds:[d.id],status:"outbound"}];
nextStar(d);
assert.ok(!morning().tests.some(t=>t.id===d.id));
state.expeditions=[];

// Refuser : il garde son contrat, −10.
// Il décide (d100 : 1) et vient le lendemain (D20 : 1).
const ask=m=>{ nextStar(m); m.contract.dailySalary=Math.max(1,Math.round(review.theoretical(state,m)/2)); dice=[0,0]; morning(); morning(); return review.pendingOf(state,m.id); };
let entry=ask(d);
let keep=salary(d),was=aff(d);
const keptShare=d.contract.missionShare;
const refused=review.refuse(state,d.id);
assert.deepEqual([refused.ok,salary(d),d.contract.missionShare,aff(d)-was,d.history.log.at(-1).kind],
  [true,keep,keptShare,-10,"salary_refused"]);

// Proposer : jamais moins que son contrat ; sinon comme le contrat de la Taverne : il accepte (0), contre-propose ou rompt.
const at=(value,e,share=e.current.share)=>({salary:value,share});
entry=ask(d);
keep=salary(d);
assert.deepEqual(review.offer(state,d.id,at(keep-1,entry)),{outcome:"invalid",reason:"below",floor:entry.current});
assert.deepEqual(review.offer(state,d.id,at(keep+1,entry,entry.current.share-0.1)),{outcome:"invalid",reason:"below",floor:entry.current},
  "ni moins que sa part");
dice=[0.999,0.999,0.5];
let o=review.offer(state,d.id,at(keep+2,entry));
assert.equal(o.outcome,"counter");
assert.ok(o.counter.salary>keep+2&&o.counter.salary<=entry.demand.salary);
assert.ok(o.counter.share>=entry.current.share&&o.counter.share<=entry.demand.share);
assert.deepEqual(review.offer(state,d.id,at(keep+1,entry)),{outcome:"invalid",reason:"refused",floor:at(keep+2,entry)},
  "pas moins que l'offre refusée");
was=aff(d);
dice=[0];
o=review.offer(state,d.id,at(keep+3,entry));
assert.deepEqual([o.outcome,salary(d),aff(d)-was],["accepted",keep+3,0],"d'accord plus bas : rien");
// La concession se compte sur l'augmentation qu'on lui refuse (« Oui »), en valeur d'offre (tavern.js, offerValue) : il
// demande 55, il touche 47, sa part ne bouge pas, résistance 40 : aucune augmentation, 5 % ; la moitié, 49 % ; les trois
// quarts, 74 %.
{
  const m=generator.createMercenary({id:90,captain});
  Object.assign(m,{salaryPretension:30,contract:{dailySalary:47,missionShare:2}});
  Object.assign(m.stats,{Intelligence:50,"Volonté":50});
  const resistance=createTavernRules({random:()=>0.999,reference}).negotiationResistance(m,affinity.memberAffinity(captain,m).total);
  m.affinityAcquired=4*(resistance-40)+(Number(m.affinityAcquired)||0);
  company.roster.push(m);
  const pAt=offer=>{
    company.salaryReviews=[{id:m.id,day:state.day,demand:{salary:55,share:2},current:{salary:47,share:2},salary:55,share:2,
      refused:null,rounds:0,broken:null}];
    dice=[0.999,0.999,0.5];
    return Math.round(review.offer(state,m.id,{salary:offer,share:2}).pAccept);
  };
  assert.deepEqual([pAt(47),pAt(51),pAt(53)],[5,49,74]);
  company.salaryReviews=[];
  company.roster.splice(company.roster.indexOf(m),1);
}
// Proposer sa demande, ou plus : accepté, +5. Plus de part fait baisser le salaire, et réciproquement (comme à la Taverne).
entry=ask(d);
was=aff(d);
o=review.offer(state,d.id,at(entry.demand.salary+3,entry,entry.demand.share));
assert.deepEqual([o.outcome,o.automatic,salary(d),aff(d)-was],["accepted",true,entry.demand.salary+3,5]);
entry=ask(d);
const swap=at(entry.demand.salary-2,entry,MercenairesTavern.roundShare(entry.demand.share*2));
assert.ok(tavernRules.offerValue(swap.salary,swap.share,entry.demand)>=1);
o=review.offer(state,d.id,swap);
assert.deepEqual([o.outcome,o.automatic,salary(d),d.contract.missionShare],["accepted",true,swap.salary,swap.share]);

// Il rompt : la relance ; ratée en convainquant : −5 ; réussie en intimidant : la dernière offre, 0 ; laisser tomber : −10.
const breakOff=m=>{ const e=ask(m); dice=[0.999,0]; const res=review.offer(state,m.id,{...e.current}); assert.equal(res.outcome,"broken"); return e; };
entry=breakOff(d);
assert.equal(review.accept(state,d.id).reason,"La négociation est rompue.");
keep=salary(d); was=aff(d);
captain.stats.Charisme=54; captain.skills.social.Intimidation=38;
assert.equal(review.retryChance(state,d.id,"convince"),Math.min(95,entry.broken.pAccept+27));
dice=[0.999];
o=review.retry(state,d.id,"convince");
assert.deepEqual([o.accepted,salary(d),aff(d)-was],[false,keep,-5]);
entry=breakOff(d);
was=aff(d);
dice=[0];
o=review.retry(state,d.id,"intimidate");
assert.deepEqual([o.accepted,salary(d),aff(d)-was],[true,entry.broken.offer.salary,0]);
breakOff(d);
was=aff(d);
o=review.giveUp(state,d.id);
assert.deepEqual([o.ok,aff(d)-was],[true,-10]);
dice=[0.999];
entry=breakOff(d);
was=aff(d);
o=review.retry(state,d.id,"intimidate");
assert.deepEqual([o.accepted,aff(d)-was],[false,-20],"intimidé, la perte × 2");

// La journée : la renégociation, après la désertion ; rien sans les règles d'affinité.
assert.ok("salaryReview" in rules.advanceTime(state,1)[0]);
assert.equal(createCampaignRules({generator,tavern:createTavernRules({random:()=>0.999,reference}),reference}).salaryReviewRules,null);

// Interface : la notification du jour, les choix, la scène bloquante.
const fmt=value=>String(Math.round(Number(value)||0));
const esc=value=>String(value??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const MercenairesRecruitDialogue=require("../game-core/recruit-dialogue.js");
const uiGame={campaign:state,referenceData:reference};
// Le formulaire commun du contrat (contract-offer-ui.js), comme à la Taverne : le salaire et la part du butin.
const contractOffer=fs.readFileSync(path.join(ROOT,"prototype-web","contract-offer-ui.js"),"utf8");
const ui=new Function("game","campaignRules","renderAvatar","fmt","esc","MercenairesRecruitDialogue","MercenairesTavern",
  contractOffer+"\n"+fs.readFileSync(path.join(ROOT,"prototype-web","salary-review-ui.js"),"utf8")+"\nreturn {salaryReviewNews,salaryChoicesHtml,salaryBubble};")(
  uiGame,()=>rules,()=>"",fmt,esc,MercenairesRecruitDialogue,MercenairesTavern);
const zia={id:9,name:"Zia",sex:"F"};
const nbsp="\u00a0";
assert.deepEqual(ui.salaryReviewNews({requests:[{mercenary:zia,demand:{salary:64,share:1.5}}]}).map(n=>[n.tone,n.icon,n.text,n.detail]),
  [["alert","gold","Zia veut vous parler de son salaire",`Elle demande 64 PO par jour et 1,5${nbsp}% du butin`]]);
const labels=html=>[...html.matchAll(/data-salary-talk="(\w+)"[^>]*>([^<]*)</g)].map(m=>[m[1],m[2]]);
const open={current:{salary:40,share:1.2},salary:64,share:1.5,demand:{salary:64,share:1.5},refused:null};
assert.deepEqual(labels(ui.salaryChoicesHtml(zia,open,"choices")),
  [["accept",`Accepter : 64 PO par jour et 1,5${nbsp}% du butin`],["negotiate","Négocier"],["refuse","Refuser"]]);
assert.deepEqual(labels(ui.salaryChoicesHtml(zia,open,"broken")),[["intimidate","Intimider"],["convince","Convaincre"],["give_up","Laisser tomber"]]);
assert.deepEqual(labels(ui.salaryChoicesHtml(zia,null,"ended")),[["continue","Continuer"]]);
// En négociant : les deux champs, au plancher de son contrat (la flèche du bas éteinte au plancher).
const offerHtml=ui.salaryChoicesHtml(zia,open,"negotiate");
assert.match(offerHtml,/^<form id="salary-offer" class="offer-contract" data-contract-offer>/);
assert.match(offerHtml,/data-offer="salary" data-floor="40" data-step-size="1">[\s\S]*<input id="salary-offer-salary" type="number" inputmode="numeric" min="40" step="1" value="64"/);
assert.match(offerHtml,/data-offer="share" data-floor="1.2" data-step-size="0.1">[\s\S]*<input id="salary-offer-share" type="text" inputmode="decimal" value="1,5"/);
assert.match(offerHtml,/<button type="button" data-salary-talk="back">/);
assert.equal((offerHtml.match(/offer-step--down[^>]*disabled/g)||[]).length,0,"au-dessus du plancher");
const refusedHtml=ui.salaryChoicesHtml(zia,{...open,salary:50,share:1.3,refused:{salary:50,share:1.3}},"negotiate");
assert.match(refusedHtml,/data-offer="salary" data-floor="50"/,"pas sous l'offre refusée");
assert.equal((refusedHtml.match(/offer-step--down[^>]*disabled/g)||[]).length,2);
// Dans la bulle de la fiche complète (Idan, 2026-12-06 : « C'est important que ça s'affiche avec la fiche complète, ça
// permet au joueur de voir qui est qui ») : ses répliques, les mêmes choix ; en négociant, l'offre du contrat.
{
  const bubbleRules={...rules,salaryReviewRules:{...rules.salaryReviewRules,pendingOf:()=>open}};
  const bubbleGame={campaign:{company:{roster:[zia]}},referenceData:reference,salaryTalk:{id:9,mode:"choices",lines:[{who:"merc",text:"J'ai gagné une étoile."}]}};
  const ui2=new Function("game","campaignRules","renderAvatar","fmt","esc","MercenairesRecruitDialogue",
    fs.readFileSync(path.join(ROOT,"prototype-web","salary-review-ui.js"),"utf8")+"\nreturn {salaryBubble};")(
    bubbleGame,()=>bubbleRules,()=>"",fmt,esc,MercenairesRecruitDialogue);
  const b=ui2.salaryBubble();
  assert.equal(b.m,zia);
  assert.deepEqual(b.lignes,[{who:"merc",text:"J'ai gagné une étoile."}]);
  assert.deepEqual(b.choix.map(q=>q.cle),["accept","negotiate","refuse"]);
  assert.equal(b.offre,null);
  bubbleGame.salaryTalk.mode="negotiate";
  assert.deepEqual(ui2.salaryBubble().offre,{contrat:{salary:64,share:1.5},plancher:{salary:40,share:1.2},proposer:"Proposer",
    retour:"Retour",cle:"offer",cleRetour:"back"});
}
const salaryUi=fs.readFileSync(path.join(ROOT,"prototype-web","salary-review-ui.js"),"utf8");
assert.match(salaryUi,/if\(typeof ficheScene==="function"&&ficheScene\(m,"salary"\)\) return;\n  renderSalaryTalk\(\);\n  \$\("salary-dialog"\)\.showModal\(\);/,"sur sa fiche, sinon sa fenêtre");
assert.match(salaryUi,/salaryTalkChoice\("offer",contractOfferValue\(event\.target\)\);/,"l'offre : le salaire et la part");
assert.match(salaryUi,/ficheSceneFin\("salary",salaryTalkMember\(\)\|\|t\.mercenary,t\.lines,t\.mode==="ended"\)/,"réglée, elle rejoint l'historique");
assert.match(salaryUi,/salaryTalkShown\(\)\|\|anyTalkScene\(\)/,"pas deux scènes à la fois");
// Depuis le 14 novembre (Idan) : on peut la remettre à plus tard (discussions-ui.js) ; le jour suivant attend toujours.
assert.doesNotMatch(salaryUi,/addEventListener\("cancel"/,"Échap : discussions-ui.js");
assert.match(salaryUi,/desertionRules\?\.pending\(game\.campaign\)\.some\(e=>!later\("desertion:"\+e\.id\)\)\) return;/,"les déserteurs d'abord, sauf remis à plus tard");
const index=fs.readFileSync(path.join(ROOT,"prototype-web","index.html"),"utf8");
assert.match(index,/<dialog id="salary-dialog" class="talk-dialog camp-conversation"/);
assert.ok(index.indexOf('<script src="/core/salary-review.js">')>index.indexOf('<script src="/core/persuasion.js">')
  &&index.indexOf('<script src="/core/salary-review.js">')<index.indexOf('<script src="/core/campaign.js">'));
assert.ok(index.indexOf('<script src="salary-review-ui.js">')>index.indexOf('<script src="desertion-ui.js">'));
const tavernUi=fs.readFileSync(path.join(ROOT,"prototype-web","tavern-ui.js"),"utf8");
assert.match(tavernUi,/allowed\.salaryReview!=null\)\{ if\(typeof openFirstTalk==="function"\) openFirstTalk\(\); return; \}/);
const ui2=fs.readFileSync(path.join(ROOT,"prototype-web","ui.js"),"utf8");
// La mutinerie (Idan, 2026-11-10) passe entre les deux : désertion, mutins, puis salaire.
assert.match(ui2,/checkDesertions\(\);\n(?:[^\n]*\n)*?  if \(typeof checkSalaryReviews === "function"\) checkSalaryReviews\(\);\n\}/);
assert.match(ui2,/entry\.kind==="salary_raise"/);
assert.match(fs.readFileSync(path.join(ROOT,"prototype-web","day-news-ui.js"),"utf8"),/entries\.push\(\.\.\.salaryReviewNews\(report\.salaryReview\)\)/);
const events=reference.characterSheetCopy.history.events;
assert.ok(events.salary_raise&&events.salary_refused);
const scene=reference.salaryReviewDialogue.scene;
assert.ok(scene.demand.length>=3&&scene.you.refuse.length>=3&&scene.merc.counter.length>=3&&scene.merc.broken.length>=3);

// Une recrue partie en mission dès son premier matin (signée la veille du départ) : son niveau est noté quand même,
// l'étoile gagnée en route est testée à son retour (09-reputation §6 : « sinon au premier matin où il y est »).
{
  const cap=generator.createCaptain({id:101});
  const camp=rules.createCampaign({captain:cap,squad:[generator.createMercenary({id:102,captain:cap})]});
  const recruit=camp.company.roster[1];
  camp.expeditions=[{id:"x",memberIds:[recruit.id],status:"outbound"}];
  const level=review.starLevel(recruit.reputation);
  camp.day+=1;
  assert.deepEqual(review.morning(camp).tests,[],"en mission : pas de test");
  assert.equal(recruit.salaryStars,level,"mais son niveau de départ est noté");
  nextStar(recruit);
  camp.expeditions=[];
  camp.day+=1;
  assert.deepEqual(review.morning(camp).tests.map(t=>[t.id,t.level]),[[recruit.id,level+1]],"l'étoile gagnée en mission est testée au retour");
}

// Le délai (1D20 jours) : absent le jour venu, il vient le premier matin où il est au camp ; plus sous-payé ce jour-là, il
// ne vient pas ; une étoile gagnée en attendant compte dans sa demande, sans autre test.
{
  const cap=generator.createCaptain({id:201});
  const camp=rules.createCampaign({captain:cap,squad:[202,203].map(id=>generator.createMercenary({id,captain:cap}))});
  const [,x,y]=camp.company.roster;
  const day=()=>{ camp.day+=1; return review.morning(camp); };
  day();
  const worthX=x.salaryWorth;
  for(const m of [x,y]){ nextStar(m); m.contract.dailySalary=Math.max(1,Math.round(review.theoretical(camp,m)/2)); }
  dice=[0,0.1,0,0.1]; // tous deux réclament ; D20 : 3 jours
  const t=day();
  assert.deepEqual(t.tests.map(e=>[e.asks,e.delay]),[[true,3],[true,3]]);
  const due=review.waitingOf(camp,x.id).dueDay;
  camp.expeditions=[{id:"m",memberIds:[x.id],status:"outbound"}];
  y.contract.dailySalary=review.theoretical(camp,y)*2; // augmenté entre-temps
  day(); day();
  const z=day();
  assert.equal(camp.day,due);
  assert.deepEqual([z.requests,z.dropped.map(e=>e.id)],[[],[y.id]],"en mission : il attend ; assez payé : il ne vient pas");
  assert.equal(review.waitingOf(camp,y.id),null);
  nextStar(x);
  day();
  camp.expeditions=[];
  const back=day();
  assert.deepEqual(back.tests,[],"l'étoile gagnée en attendant ne fait pas d'autre test");
  assert.deepEqual(back.requests.map(e=>[e.id,e.demand.salary]),[[x.id,Math.round(salary(x)*review.theoretical(camp,x)/worthX)]],
    "il vient à son retour : son salaire × ce que sa valeur a pris, les deux étoiles comprises");
  assert.equal(x.salaryStars,review.starLevel(x.reputation));
}

console.log("Renégociation salariale : une étoile de plus, le test (écart et Intelligence), la demande, la négociation, la relance, l'affinité — OK");
