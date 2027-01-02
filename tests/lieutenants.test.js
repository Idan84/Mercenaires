"use strict";

// Lieutenants, étape 2 (Idan, 2026-10-25 ; doc 11 §4) : combien, qui, promotion (salaire × (1 + Int/100), prime
// inchangée, négociation de la Taverne sur le salaire seul, plancher au salaire actuel, refus définitif −10, promu +10),
// aura (moitié de la formule du capitaine, sur ses stats ; sans cumul), encart, cadre, dialogue.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createGenerator}=require("../game-core/mercenary-generator.js");
const {createTavernRules}=require("../game-core/tavern.js");
const {createCampaignRules}=require("../game-core/campaign.js");
const {createLieutenantRules}=require("../game-core/lieutenants.js");
const {createStewardRules}=require("../game-core/steward.js");
const {createCombatEngine}=require("../game-core/combat-engine.js");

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
  alignmentGeneration:"alignment-generation.json",dormitoryQuality:"dormitory-quality.json"
};
const reference=Object.fromEntries(Object.entries(files).map(([key,file])=>[key,read(file)]));
let seed=9;
const random=()=>((seed=(seed*16807)%2147483647)/2147483647);
const generator=createGenerator(reference,{random,nameGenerator:(people,id)=>people+" "+id});
const tavern=createTavernRules({random:()=>0.999,reference});
const campaign=createCampaignRules({generator,tavern,reference});
const captain=generator.createCaptain({id:1});
const squad=Array.from({length:12},(_,i)=>generator.createMercenary({id:i+2,captain}));
const state=campaign.createCampaign({captain,squad});

// Dés pilotés : chaque jet D100 vaut rolls.shift() (ou 100 si la liste est vide).
let rolls=[];
const d100=()=>((rolls.length?rolls.shift():100)-0.5)/100;
const rules=createLieutenantRules({reference,tavern,random:d100,affinityOf:()=>0,quarters:s=>campaign.lieutenantQuarters(s)});

// Les constantes, telles qu'Idan les a données.
assert.deepEqual([rules.constants.perLieutenant,rules.constants.salaryIntelligence,rules.constants.promoted,rules.constants.refused],[10,1,10,-10]);
assert.equal(reference.formulaConstants.rows.find(r=>r.code==="lieutenant.aura.share").valeur,0.5);

// Combien : un quartier construit, et 10 mercenaires (sans le capitaine ni l'intendant) par lieutenant.
assert.equal(rules.countedMembers(state),12);
assert.equal(rules.blocker(state).kind,"quarters","pas de quartier : pas de lieutenant");
state.company.camp.lieutenantQuarters=2;
assert.equal(rules.blocker(state),null);
// Les places libres de la fenêtre des lieutenants (Idan, 2026-12-23) : en comptant un lieutenant de plus, il faut 20
// mercenaires ; la deuxième place reste fermée.
assert.equal(rules.blocker(state,1).kind,"members");
assert.equal(rules.blocker(state,1).needed,20);
assert.equal(rules.openPosts(state),1,"12 mercenaires : un seul poste");
state.company.intendantId=squad[0].id;
state.company.roster.splice(state.company.roster.indexOf(squad[1]),1);
state.company.roster.splice(state.company.roster.indexOf(squad[2]),1);
assert.equal(rules.countedMembers(state),9,"l'intendant ne compte pas");
assert.deepEqual(rules.blocker(state),{kind:"members",needed:10,
  reason:"Il faut 10 mercenaires dans la compagnie pour un lieutenant (capitaine, postes du camp et prisonniers non compris)."});
// Le prisonnier du Cachot ne compte pas (Idan, 2026-12-27 : « Non. Mais quand on passe sous le seuil de mercenaires, ça ne
// change rien »).
{ const jailed=state.company.roster.find(m=>m.id!==state.company.captainId&&m.id!==state.company.intendantId);
  jailed.dungeon={since:state.day}; assert.equal(rules.countedMembers(state),8,"le prisonnier ne compte pas"); delete jailed.dungeon; }
state.company.roster.push(squad[1],squad[2]);

// Qui : pas le capitaine ; l'intendant, si (la nomination remplace son poste : un seul rôle, Idan, 2026-12-30) ; un
// mercenaire en mission, si (Idan, 2026-12-27 : « On peut toujours nommer. Meme en mission. »).
assert.deepEqual(rules.canPromote(state,captain),{ok:false,reason:"Le capitaine ne peut pas être lieutenant."});
assert.deepEqual(rules.canPromote(state,squad[0]),{ok:true});
state.expeditions=[{id:"x",memberIds:[squad[3].id],status:"outbound"}];
assert.deepEqual(rules.canPromote(state,squad[3]),{ok:true});
state.expeditions=[];
assert.ok(rules.candidates(state).every(m=>m!==captain));

// Ce qu'il demande : son salaire et sa part × (1 + Intelligence / 100) (Idan, 2027-01-02 : « La renégociation doit aussi
// concerné la part en mission »).
const m=squad[4];
m.stats.Intelligence=50;m.contract.dailySalary=40;m.contract.missionShare=1.5;
const current={salary:40,share:1.5};
assert.deepEqual(rules.demand(m),{salary:60,share:2.3,current});
m.stats.Intelligence=100;
assert.deepEqual([rules.demand(m).salary,rules.demand(m).share],[80,3],"à 100 d'Intelligence : le double");
m.stats.Intelligence=50;

// La négociation : plancher à son contrat ; accepter ses conditions = promotion assurée.
assert.deepEqual([rules.startPromotion(state,m.id).talk.salary,m.lieutenantTalk.share],[60,2.3]);
assert.deepEqual(rules.offer(state,m.id,{salary:39,share:2.3}),{outcome:"invalid",reason:"below",floor:current});
assert.deepEqual(rules.offer(state,m.id,{salary:60,share:1.4}),{outcome:"invalid",reason:"below",floor:current});
const affinityBefore=Number(m.affinityAcquired)||0;
// Contre-proposition : refus (jet 100), il ne part pas (jet 100), il redescend sans passer sous l'offre.
rolls=[100,100];
const counter=rules.offer(state,m.id,{salary:45,share:1.5});
assert.equal(counter.outcome,"counter");
assert.ok(counter.counter.salary>=45&&counter.counter.salary<60,`contre-proposition ${counter.counter.salary}`);
assert.ok(counter.counter.share>=1.5&&counter.counter.share<=2.3,`contre-proposition ${counter.counter.share}`);
assert.deepEqual(rules.offer(state,m.id,{salary:44,share:2.3}),{outcome:"invalid",reason:"refused",floor:{salary:45,share:1.5}},
  "jamais sous l'offre refusée");
const accepted=rules.offer(state,m.id,counter.counter);
assert.equal(accepted.outcome,"accepted");
assert.equal(accepted.automatic,true,"ses conditions : accord d'office");
assert.deepEqual(state.company.lieutenantIds,[m.id]);
assert.deepEqual([m.contract.dailySalary,m.contract.missionShare],[counter.counter.salary,counter.counter.share],
  "son salaire et sa part renégociés");
assert.equal(m.affinityAcquired,affinityBefore+10,"promu : +10");
assert.equal(m.lieutenantTalk,undefined);
assert.equal(m.history.log.at(-1).kind,"lieutenant");
assert.deepEqual(rules.lieutenantsOf(state),[m]);
assert.equal(rules.isLieutenant(state,m),true);
assert.deepEqual(rules.canPromote(state,m),{ok:false,reason:"Il est déjà lieutenant."});
assert.equal(rules.blocker(state).kind,"members","deuxième lieutenant : il faut 20 mercenaires");

// Refus définitif : là où une recrue partirait (jet bas), il refuse pour de bon ; −10 d'affinité ; il reste.
for(let i=0;i<10;i++) state.company.roster.push(generator.createMercenary({id:100+i,captain}));
const n=squad[5];
n.stats.Intelligence=30;n.contract.dailySalary=50;
rules.startPromotion(state,n.id);
const before=Number(n.affinityAcquired)||0;
rolls=[100,1];
const refused=rules.offer(state,n.id,{salary:50,share:n.contract.missionShare});
assert.equal(refused.outcome,"refused");
assert.equal(n.lieutenantRefused,true);
assert.equal(n.affinityAcquired,before-10);
assert.ok(state.company.roster.includes(n),"il ne quitte pas la compagnie");
assert.deepEqual(rules.canPromote(state,n),{ok:false,reason:"Il a refusé de devenir lieutenant, pour de bon."});
// Accord sur un jet favorable, sous sa demande.
const o=squad[6];
o.stats.Intelligence=60;o.contract.dailySalary=50;
rules.startPromotion(state,o.id);
rolls=[1];
assert.equal(rules.offer(state,o.id,{salary:60,share:o.contract.missionShare}).outcome,"accepted");
assert.equal(o.contract.dailySalary,60);
assert.equal(rules.lieutenantsOf(state).length,2);

// L'intendant : un lieutenant peut le devenir, et quitte alors son grade (un seul rôle, Idan, 2026-12-30).
const steward=createStewardRules({reference});
assert.deepEqual(steward.canOffer(state,m),{ok:true});

// Aura (combat-engine.js) : moitié de la formule du capitaine, sur ses stats ; sans cumul, la plus forte à portée.
const engine=createCombatEngine(reference);
const unit=(id,stats,extra)=>({id,team:"player",alive:true,offMap:false,q:0,r:0,character:{id,stats,items:[],equipment:{slots:{}}},activeSet:1,...extra});
const lt=unit("lt",{Courage:60,Charisme:40},{isLieutenant:true,q:3});
assert.equal(engine.lieutenantAuraBonus(lt),Math.round(0.5*(0.35*60+0.25*40)),"0,5 × (21 + 10) = 15,5 → 16");
const hero=unit("hero",{Courage:40,Charisme:40});
assert.deepEqual(engine.allyAura(hero,[hero,lt]),{bonus:16,from:"lieutenant",source:lt,whip:0});
const cap=unit("cap",{Courage:50,Charisme:50},{isCaptain:true,q:2});
assert.equal(engine.allyAura(hero,[hero,lt,cap]).bonus,30,"le capitaine (30) l'emporte : pas de cumul");
assert.equal(engine.allyAura(hero,[hero,lt,{...cap,q:20}]).from,"lieutenant","capitaine hors de portée");
assert.equal(engine.allyAura(lt,[lt]).bonus,0,"pas pour lui-même");
assert.equal(engine.allyAura(hero,[hero,{...lt,team:"enemy"}]).bonus,0,"pas pour l'ennemi");
assert.equal(engine.captainAura(hero,[hero,lt]),0,"l'aura du capitaine reste la sienne");
const courage=engine.resolveCourage(unit("foe",{},{team:"enemy"}),hero,{ok:true,wound:true,mode:"ranged"},{units:[hero,lt]});
assert.deepEqual([courage.aura,courage.auraFrom],[16,"lieutenant"]);
// XP de Charisme du lieutenant quand l'allié tient grâce à son aura (Idan, 2026-11-08) : le résultat nomme qui la donne.
assert.equal(courage.auraSource,lt);

// Étape 3 : demandes au lieutenant (courage, respect), une par jour ; résultat le lendemain matin ; 30 jours par type.
const C=rules.constants;
assert.deepEqual([C.cooldown,C.gainRatio,C.gainMin,C.gainMax],[30,0.2,1,10]);
const target=squad[7];
m.stats.Courage=70;target.stats.Courage=40;
m.stats.Charisme=60;m.stats.Intelligence=50;target.stats["Volonté"]=55;
assert.equal(rules.requestGain(state,m,target,"courage"),6,"20 % de 30 points");
assert.equal(Math.round(rules.requestChance(m,target)),50,"Δ = (60 + 50)/2 − 55 = 0 : 50 %");
target.stats["Volonté"]=25;
assert.equal(Math.round(rules.requestChance(m,target)),75,"Δ = +30 : 75 %");
assert.equal(rules.requestGain(state,m,{stats:{Courage:70}},"courage"),0,"pas au-dessus : échec forcé");
assert.equal(rules.requestGain(state,m,{stats:{Courage:10}},"courage"),10,"au plus +10");
assert.equal(rules.requestGain(state,m,{stats:{Courage:68}},"courage"),1,"au moins +1");
assert.deepEqual(rules.canRequest(state,m,"courage",captain),{ok:false,reason:"Pas le capitaine."});
assert.deepEqual(rules.canRequest(state,m,"courage",m),{ok:false,reason:"Pas lui-même."});
assert.deepEqual(rules.canRequest(state,squad[8],"courage",target),{ok:false,reason:"Il n’est pas lieutenant."});
assert.equal(rules.request(state,m.id,"courage",target.id).ok,true);
assert.deepEqual(m.lieutenantRequest,{type:"courage",targetId:target.id,day:state.day});
assert.equal(rules.canRequest(state,m).busy,true,"une demande par jour");
assert.equal(rules.request(state,o.id,"courage",target.id).wait,30,"30 jours avant de redemander le courage pour lui");
assert.equal(rules.request(state,o.id,"respect",target.id).ok,true,"le respect est un autre type");
// Le lendemain matin (campaign.js) : jet 1, réussite ; le respect échoue forcément (affinités égales, ici 0).
rolls=[1,100];
const affinityTarget=Number(target.affinityAcquired)||0;
const withLieutenants=createCampaignRules({generator,tavern,reference,lieutenants:rules});
const [morning]=withLieutenants.advanceTime(state,1);
assert.deepEqual(morning.lieutenants.map(r=>[r.lieutenant.id,r.type,r.success,r.gain,r.forced]),
  [[m.id,"courage",true,6,false],[o.id,"respect",false,0,true]]);
assert.equal(target.stats.Courage,46,"Courage +6, pour de bon");
assert.equal(Number(target.affinityAcquired)||0,affinityTarget,"échec : rien ne change");
assert.equal(m.lieutenantRequest,undefined);
// L'Historique garde la réussite et l'échec (Idan84/Mercenaires#308), échec forcé compris ; rien d'autre ne change.
assert.deepEqual(target.history.log.slice(-2).map(e=>[e.kind,e.type,e.gain,e.success,e.lieutenant]),
  [["lieutenant_request","courage",6,undefined,m.name],["lieutenant_request","respect",undefined,false,o.name]]);
assert.deepEqual(withLieutenants.advanceTime(state,1)[0].lieutenants,[],"rien le surlendemain");
assert.equal(rules.requestWait(state,target,"courage"),28);
state.day+=28;
assert.equal(rules.canRequest(state,m,"courage",target).ok,true,"au bout de 30 jours");
// Respect réussi : l'affinité acquise monte ; échec forcé quand le lieutenant n'est pas au-dessus.
const respectRules=createLieutenantRules({reference,tavern,random:d100,quarters:s=>campaign.lieutenantQuarters(s),
  affinityOf:(s,x)=>x===m?40:x===target?10:0});
rolls=[1];
respectRules.request(state,m.id,"respect",target.id);
state.day+=1;
const [respect]=respectRules.resolveRequests(state);
assert.deepEqual([respect.success,respect.gain],[true,6],"20 % de (40 − 10)");
assert.equal(Number(target.affinityAcquired)||0,affinityTarget+6);
target.stats.Courage=90;
rolls=[1];
respectRules.request(state,m.id,"courage",target.id);
state.day+=1;
const [forced]=respectRules.resolveRequests(state);
assert.deepEqual([forced.success,forced.forced],[false,true],"échec forcé, même sur un jet de 1");
assert.equal(target.stats.Courage,90);

// Interface : la fenêtre des lieutenants (Idan, 2026-12-23), le dialogue, le cadre, le combat, l'historique.
const index=fs.readFileSync(path.join(ROOT,"prototype-web","index.html"),"utf8");
assert.match(index,/<dialog id="lieutenants-dialog" class="lieutenants-dialog" aria-labelledby="lieutenants-title"><\/dialog>/);
assert.doesNotMatch(index,/id="lieutenants-panel"/,"plus d'encart à droite du parchemin");
const lieutenantUi=fs.readFileSync(path.join(ROOT,"prototype-web","lieutenant-ui.js"),"utf8");
assert.match(lieutenantUi,/const reasons=Array\.from\(\{length:free\},\(_,i\)=>rules\.blocker\(c,i\)\?\.reason/,"un carré + par quartier libre");
assert.match(lieutenantUi,/rosterFacetProfiles\(lieutenants\)\.profiles/,"les cartes de Mes mercenaires");
assert.match(fs.readFileSync(path.join(ROOT,"prototype-web","roster.css"),"utf8"),/^:is\(#roster-panel,#lieutenants-dialog\) \.cards\{/m,"le même design");
assert.equal(JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference","lieutenant-dialogue.json"),"utf8")).panel.appoint,"Nommer un lieutenant");
assert.match(index,/<dialog id="lieutenant-talk-dialog" class="talk-dialog camp-conversation"/);
assert.match(index,/<script src="\/core\/lieutenants\.js"><\/script>/);
assert.match(index,/<script src="lieutenant-ui\.js"><\/script>/);
const ui=fs.readFileSync(path.join(ROOT,"prototype-web","ui.js"),"utf8");
assert.match(ui,/renderLieutenants\(\);/);
assert.match(ui,/class="roster-card \$\{captain\?"roster-captain":""\}\$\{lieutenant\?" roster-lieutenant":""\}"/);
assert.match(ui,/if\(entry\.kind==="lieutenant"\)/);
const mission=fs.readFileSync(path.join(ROOT,"prototype-web","mission.js"),"utf8");
assert.match(mission,/isLieutenant:team==="player"&&lieutenantIds\.includes\(character\.id\),/);
assert.match(mission,/function missionAuraNote\(aura,from="captain",whip=0\)/);
assert.match(fs.readFileSync(path.join(ROOT,"prototype-web","styles.css"),"utf8"),/\.roster-lieutenant\{border-color:#e3bd76;/);
assert.match(fs.readFileSync(path.join(ROOT,"prototype-web","reference-data.js"),"utf8"),/lieutenantDialogue: "lieutenant-dialogue\.json"/);
const copy=read("lieutenant-dialogue.json");
for(const key of ["demand","accepted","counter","refused"]) assert.ok(copy.promote[key].length>=4,key);
assert.ok(read("character-sheet-copy.json").history.events.lieutenant.accord);
for(const key of ["greetings","busy","accepted"]) assert.ok(copy.talk[key].length>=2,key);
for(const key of ["courage_success","respect_success","failure"]) assert.ok(copy.report[key].length>=4,key);
assert.ok(copy.report.respect_success.every(t=>/vous respecte un peu plus/.test(t)),"le respect : seulement « il vous respecte un peu plus »");
assert.ok(copy.report.courage_success.every(t=>/Courage \+\{gain\}/.test(t)),"le courage : la valeur");
assert.ok(read("character-sheet-copy.json").history.events.lieutenant_request.courage);
assert.match(index,/<dialog id="lieutenant-report-dialog" class="talk-dialog camp-conversation"/);
assert.match(fs.readFileSync(path.join(ROOT,"prototype-web","tavern-ui.js"),"utf8"),/queueLieutenantReports\(report\.lieutenants\)/);
assert.match(fs.readFileSync(path.join(ROOT,"prototype-web","tavern-ui.js"),"utf8"),/lieutenants:\{resolveRequests:state=>/);
const lui=fs.readFileSync(path.join(ROOT,"prototype-web","lieutenant-ui.js"),"utf8");
// Lui parler : sa carte, dans la fenêtre des lieutenants, ouvre sa fiche (Discuter, la demande du jour ; Idan, 2026-12-23).
assert.match(lui,/lieutenantCardHtml\(p,`data-character-id="\$\{esc\(p\.id\)\}"`\)/);
assert.match(fs.readFileSync(path.join(ROOT,"prototype-web","full-sheet-ui.js"),"utf8"),/function ficheLieutenantRegles\(c\)\{/);
assert.match(lui,/statOf:\(m,name\)=>combatEngine\(\)\.statWithGear/);

console.log("Lieutenants : combien, qui, promotion et négociation, refus définitif, intendant, aura sans cumul, demandes et rapport du matin, interface — OK");
