"use strict";

// L'entraînement dans les salles (Idan, 2026-12-30 : « Ils n'y vont plus seul. Il faut les affecter. Par contre, quand ils
// y sont, ils restent jusqu'à nouvel ordre ») : chaque matin, ceux qu'on a affectés à une salle s'y entraînent, sans test ;
// blessés, fatigués, en mission ou en train d'apprendre, ils gardent leur place sans rien gagner. Gain 80 × Int / 50
// × (1 + 0,1 × salle) × (1 + niveau du directeur / 100) × (1 + Transmission / 100) ; écoles opposées −¼ chacune ; salle
// généraliste : Puissance magique ; directeur +20 XP de Transmission du savoir par élève et par jour.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createGenerator}=require("../game-core/mercenary-generator.js");
const {createTavernRules}=require("../game-core/tavern.js");
const {createCampaignRules,serializeCampaign,restoreCampaign}=require("../game-core/campaign.js");
const {createProgressionRules}=require("../game-core/progression.js");
const {createAffinityRules}=require("../game-core/affinity.js");
const {createSchoolTrainingRules}=require("../game-core/school-training.js");

const ROOT=path.resolve(__dirname,"..");
const source=fs.readFileSync(path.join(ROOT,"prototype-web","reference-data.js"),"utf8");
const block=source.slice(source.indexOf("REFERENCE_FILES"),source.indexOf("};",source.indexOf("REFERENCE_FILES")));
const files=Object.fromEntries([...block.matchAll(/^\s*(\w+):\s*"([\w.-]+\.json)"/gm)].map(m=>[m[1],m[2]]));
const reference=Object.fromEntries(Object.entries(files).map(([k,f])=>[k,JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference",f),"utf8"))]));
const constant=code=>reference.formulaConstants.rows.find(r=>r.code===code)?.valeur;
assert.deepEqual(["base_xp","intelligence_divisor","room_level_bonus","director_level_divisor","transmission_divisor",
  "director_transmission_xp"].map(k=>constant("school.training."+k)),[80,50,0.1,100,100,20]);
// Plus de test d'entrée ni de conseil (Idan, 2026-12-30) : leurs constantes ont disparu.
assert.deepEqual(["school.training.chance_slope","camp.training.talent_share","camp.training.advice_base"].map(constant),[undefined,undefined,undefined]);
assert.equal(reference.formulaConstants.row_count,reference.formulaConstants.rows.length);

const progression=createProgressionRules({reference});
const affinity=createAffinityRules({reference});
const schools=["Feu","Eau","Foudre","Vie","Nécromancie","Illusion","Invocation","Transmutation","Télékinésie"];
const person=(id,{will=50,int=50,cha=50,power=50,best=null,value=1,transmission=0}={})=>({id,name:"M"+id,people:"Humain",
  culture:"Cités libres",alignment:"Neutre",stats:{"Volonté":will,"Intelligence":int,"Charisme":cha,"Puissance magique":power},
  skills:{magic:Object.fromEntries(schools.map(s=>[s,s===best?value:1])),camp:{"Transmission du savoir":transmission}}});

const training=createSchoolTrainingRules({reference});
const boss=person(9,{cha:60,best:"Feu",value:100,power:80,transmission:48});

// Le gain : les exemples validés (arrondis).
const hall={code:"magic_school",school:null,level:1};
const room=(school,level)=>({code:"magic_room_x",school,level});
assert.equal(training.dailyXp(person(1,{int:54}),room("Feu",1)),95,"salle 1, sans directeur (XP doublée deux fois, Idan, 2026-11-07 et 2026-11-08)");
assert.equal(training.dailyXp(person(1,{int:54}),room("Feu",3),boss),332,"salle 3, directeur à 100, Transmission 48");
const master=person(8,{best:"Feu",value:120,transmission:70});
assert.equal(training.dailyXp(person(1,{int:70}),room("Feu",10),master),838,"salle 10, directeur à 120, Transmission 70");
assert.equal(training.directorLevel(boss,hall),80,"salle généraliste : sa Puissance magique");
assert.equal(training.dailyXp(person(1,{int:50}),hall,boss),Math.round(80*1*1.1*1.8*1.48));
// L'XP : l'école et ses opposées (−¼ chacune), ou la Puissance magique.
assert.deepEqual(training.xpOf(room("Feu",1),40),{skills:{magic:{Feu:40,"Télékinésie":-10,Eau:-10}}});
assert.deepEqual(training.xpOf(hall,40),{stats:{"Puissance magique":40}});

// Une journée : chacun dans la salle où on l'a affecté, sans test ; l'aile d'un autre ou une salle inconnue : rien.
const day=createSchoolTrainingRules({reference,progression});
const cap=person(100,{best:"Feu",value:50,int:50});
const fire1=person(1,{best:"Feu",value:100}),fire2=person(2,{best:"Feu",value:100});
const rooms=[{code:"magic_school",school:null,level:1,places:1},{code:"magic_room_fire",school:"Feu",level:1,places:1},
  {code:"trainer_kennel",building:"trainer_barn",trains:"Canidés",level:1,places:1,animal:true,only:new Set([999])}];
const result=day.runDay({rooms,trainees:[{mercenary:cap,code:"magic_room_fire"},{mercenary:fire2,code:"magic_school"},
  {mercenary:fire1,code:"trainer_kennel"},{mercenary:fire1,code:"magic_room_water"}]});
assert.deepEqual(result.entries.map(e=>[e.id,e.code]),[[100,"magic_room_fire"],[2,"magic_school"]],"chacun dans sa salle");
assert.ok(fire2.xp.stats["Puissance magique"]>progression.xpForLevel(50),"salle généraliste : de l'XP de Puissance magique (la valeur est entière)");
assert.equal(fire2.xp.skills?.magic?.Feu,undefined,"pas d'XP d'école dans la salle généraliste");
assert.ok(cap.skills.magic.Feu>50&&cap.skills.magic.Eau<1+1e-9,"le capitaine gagne en Feu, l'Eau ne descend pas sous 1");
assert.equal(result.directorXp,0,"pas de directeur");
// Avec un directeur : 20 XP de Transmission par élève de l'École (XP doublée deux fois, Idan, 2026-11-07 et 2026-11-08).
const dir=person(50,{cha:60,best:"Feu",value:100,transmission:40});
const t0=dir.skills.camp["Transmission du savoir"];
const r2=day.runDay({rooms:[{code:"magic_school",school:null,level:2,places:2}],
  trainees:[{mercenary:fire1,code:"magic_school"},{mercenary:fire2,code:"magic_school"}],director:dir});
assert.equal(r2.entries.length,2);
assert.equal(r2.directorXp,40);
assert.ok(dir.skills.camp["Transmission du savoir"]>t0);
// Ce que travaille la salle : la valeur du mercenaire ; le gain avec la caractéristique du bâtiment.
const brute=person(10),thinker=person(11,{best:"Feu",value:90});
brute.stats.Force=80;
const forceRoom={code:"ludus_force",building:"ludus",trains:"Force",learnWith:"Endurance",level:1,places:1};
const fireRoom={code:"magic_room_fire",building:"magic_school",school:"Feu",level:1,places:1};
assert.deepEqual([day.valueOf(brute,forceRoom),day.valueOf(thinker,fireRoom),day.valueOf(brute,{code:"magic_school"})],[80,90,50]);
brute.stats.Endurance=60;
assert.equal(day.dailyXp(brute,forceRoom),106,"80 × 60 / 50 × 1,1 (XP doublée deux fois, Idan, 2026-11-07 et 2026-11-08)");
day.runDay({rooms:[forceRoom],trainees:[{mercenary:brute,code:"ludus_force"}]});
assert.ok(brute.xp.stats.Force>0,"une caractéristique monte");
// L'XP selon ce que travaille la salle : une résistance, une arme (les autres reculent comme en combat).
const tough={stats:{},resistances:{"Résistance au feu":4},skills:{martial:{"Lames longues":30,"Haches":20,"Lames courtes":10}}};
assert.deepEqual(day.xpOf({trains:"Résistance au feu"},20,tough),{resistances:{"Résistance au feu":20}});
assert.deepEqual(day.xpOf({trains:"Lames longues"},20,tough),{skills:{martial:{"Lames longues":20,"Haches":-5,"Lames courtes":-5}}});

// Dans la campagne : on les affecte, ils y restent ; chaque matin, ceux qui sont au camp et en forme s'y entraînent.
let seed=3;
const random=()=>((seed=(seed*16807)%2147483647)/2147483647);
const generator=createGenerator(reference,{random,nameGenerator:(people,id)=>people+" "+id});
const rules=createCampaignRules({generator,tavern:createTavernRules({random:()=>0.999,reference}),reference,progression,affinity,random});
const captain=generator.createCaptain({id:1});
const state=rules.createCampaign({captain,squad:[2,3,4,5,6,7].map(id=>generator.createMercenary({id,captain}))});
const [, wounded, steward, mage, ...others]=state.company.roster;
state.company.camp.buildings={};
assert.equal(rules.runSchoolDay(state),null,"pas de salle : pas d'entraînement");
assert.deepEqual(rules.schoolRooms(state),[]);
state.company.camp.buildings={magic_school:{level:3,construction:null},magic_room_fire:{level:2,construction:null}};
assert.deepEqual(rules.schoolRooms(state).map(r=>[r.code,r.school,r.level,r.places]),[["magic_school",null,3,6],["magic_room_fire","Feu",2,3]]);
assert.deepEqual(rules.setCaptainTraining(state,"magic_room_water"),{ok:false,reason:"Cette salle n’est pas construite."});
assert.equal(rules.setCaptainTraining(state,"magic_room_fire").code,"magic_room_fire");
assert.equal(rules.captainTraining(state),"magic_room_fire");
assert.equal(captain.trainingRoom,"magic_room_fire","le capitaine est affecté comme les autres");
// L'ordre est suivi s'il reste une place ; sinon « Plus de place. » (ici au niveau 1 : une place pour deux, le temps du
// test ; 3 places au niveau 2).
assert.equal(rules.assignTraining(state,mage.id,"magic_room_fire").ok,true);
state.company.camp.buildings.magic_room_fire.level=1;
assert.deepEqual(rules.canAssignTraining(state,others[0],"magic_room_fire"),{ok:false,reason:"Plus de place."});
state.company.camp.buildings.magic_room_fire.level=2;
assert.equal(rules.canAssignTraining(state,mage,"magic_room_fire").ok,false,"déjà affecté ici");
assert.equal(rules.assignTraining(state,wounded.id,"magic_school").ok,true,"un blessé garde sa place");
assert.equal(rules.assignTraining(state,others[0].id,"magic_school").ok,true);
// Un officier peut prendre une salle : il perd alors son poste (un seul rôle, Idan, 2026-12-30). Ici la salle est pleine
// (au niveau 1, le temps du test).
state.company.intendantId=steward.id;
state.company.camp.buildings.magic_school.level=1;
assert.equal(rules.canAssignTraining(state,steward,"magic_school").reason,"Plus de place.");
state.company.camp.buildings.magic_school.level=3;
wounded.recovery={kind:"wounded",daysLeft:5};
const [report]=rules.advanceTime(state,1);
assert.ok(report.school,"le rapport du matin");
assert.deepEqual(report.school.entries.map(e=>[e.id,e.code]).sort((a,b)=>a[0]-b[0]),
  [[captain.id,"magic_room_fire"],[mage.id,"magic_room_fire"],[others[0].id,"magic_school"]],"les affectés, sans test ; pas le blessé");
assert.equal(wounded.trainingRoom,"magic_school","le blessé garde sa place");
assert.deepEqual(rules.roomAssignees(state,"magic_school").map(m=>m.id),[wounded.id,others[0].id]);
assert.equal(rules.roomPlacesUsed(state,"magic_school"),2);
assert.ok(!report.school.entries.some(e=>others.slice(1).some(m=>m.id===e.id)),"sans affectation : au repos");
assert.deepEqual(rules.schoolDayOf(state).entries.map(e=>e.id),report.school.entries.map(e=>e.id),"la journée est gardée pour l'affichage");
assert.equal(rules.schoolEntryOf(state,captain.id).code,"magic_room_fire");
const restored=restoreCampaign(serializeCampaign(state)).state;
assert.equal(restored.company.roster.find(m=>m.id===mage.id).trainingRoom,"magic_room_fire");
assert.equal(restored.company.camp.schoolDay.day,state.day);
// En mission (Idan, 2026-12-30 : « Pendant la mission, il perd sa place à l'entraînement, on peut y affecter quelqu'un
// d'autre ») : le matin du départ, il la quitte ; il la reprendra au retour si elle est libre (campaign.js, missionRole).
state.expeditions=[{id:"x",memberIds:[mage.id],status:"scheduled",departDay:state.day+1}];
const [next]=rules.advanceTime(state,1);
assert.ok(!next.school.entries.some(e=>e.id===mage.id));
assert.deepEqual([rules.trainingRoomOf(state,mage),mage.missionRole],[null,{family:"training",key:"magic_room_fire"}],
  "parti : sa place se libère");
state.expeditions=[];
delete mage.missionRole;
assert.equal(rules.assignTraining(state,mage.id,"magic_room_fire").ok,true);
// Nommé à un poste : il quitte sa salle ; le retirer : il se repose.
state.company.intendantId=others[0].id;
rules.advanceTime(state,1);
assert.equal(others[0].trainingRoom,undefined,"l'intendant a quitté sa salle");
state.company.intendantId=steward.id;
assert.equal(rules.removeTraining(state,mage.id).ok,true);
assert.equal(rules.trainingRoomOf(state,mage),null);
assert.equal(rules.removeTraining(state,mage.id).ok,false);
assert.equal(rules.setCaptainTraining(state,null).code,null);
assert.equal(captain.trainingRoom,undefined);
delete wounded.recovery;

// Interface : places prises au survol, choix du capitaine, journal, fiche.
const elements={};
const $=id=>elements[id]||(elements[id]={innerHTML:""});
const fmt=value=>String(Math.round(Number(value)||0));
const esc=value=>String(value??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const log=[];
const game={campaign:state};
const js=fs.readFileSync(path.join(ROOT,"prototype-web","camp-buildings-ui.js"),"utf8");
// Le template des parchemins (parchemin-ui.js) : le Dortoir, affiché avec les bâtiments, en est une page.
game.referenceData={...game.referenceData,parchemins:require("../data/reference/parchemins.json")};
globalThis.parcheminUi=new Function("game","campaignRules","esc","fmt",
  fs.readFileSync(path.join(ROOT,"prototype-web","parchemin-ui.js"),"utf8")+"\nreturn parcheminUi;")(game,()=>rules,esc,fmt);
const ui=new Function("game","$","fmt","esc","campaignRules","dormitoryPlacesText","tavernLog","saveGame","renderGame","document",
  js+"\nreturn {renderCampBuildings,chooseCaptainTraining,logSchoolDay,campBuildingCard,captainTrainingButton};")(
  game,$,fmt,esc,()=>rules,String,(message,kind)=>log.push({message,kind}),()=>{},()=>{},{baseURI:"https://jeu.test/",body:{style:{setProperty:()=>{}}}});
rules.setCaptainTraining(state,"magic_room_fire");
rules.assignTraining(state,mage.id,"magic_room_fire");
rules.advanceTime(state,1);
ui.renderCampBuildings();
// La gestion d'un bâtiment passe par sa page (Idan, 2026-12-01) : ses encarts (l'encart de chaque bâtiment, ses salles
// dedans, et le choix du capitaine) sont ceux des pages de bâtiment.
const pages=()=>rules.campBuildingCodes().map(code=>ui.campBuildingCard(game.campaign,code)).join("");
const html=pages();
const fireStudents=rules.schoolDayOf(state).entries.filter(e=>e.code==="magic_room_fire");
// Les places de la salle, sans l'occupation (Idan, 2026-12-25 : « 1 place ») ; les élèves du jour sont affichés dessous.
assert.ok(fireStudents.length>0);
assert.match(html,/Salle du Feu<\/strong><span>Niveau 2 · 3 places<\/span>/);
// Le capitaine : le même bouton dans chaque salle (Idan, 2026-12-25 : « Bouton seul », « Bouton rouge ») ; dans sa salle,
// le bouton rouge, dont le clic le met au repos (data-captain-train vide).
assert.match(html,/<button type="button" class="cap-btn captain-train" data-captain-train="magic_school">Entraîner le capitaine ici<\/button>/);
assert.match(html,/<button type="button" class="cap-btn captain-train is-chosen" data-captain-train="" aria-pressed="true">Entraînement du capitaine<\/button>/);
assert.doesNotMatch(html,/data-captain-train="magic_room_fire"/,"pas de bouton « ici » dans la salle déjà choisie");
ui.chooseCaptainTraining("magic_school");
assert.equal(captain.trainingRoom,"magic_school");
assert.deepEqual(log.at(-1),{message:"Dès demain matin, le capitaine s’entraîne : salle généraliste.",kind:"info"});
ui.chooseCaptainTraining("");
assert.equal(captain.trainingRoom,undefined);
assert.equal(log.at(-1).message,"Dès demain, le capitaine se repose.");
ui.logSchoolDay({entries:[{code:"magic_school"},{code:null},{code:"magic_room_fire"}]});
assert.deepEqual(log.at(-1),{message:"École de magie : 2 élèves aujourd’hui.",kind:"turn"});
const tavern=fs.readFileSync(path.join(ROOT,"prototype-web","tavern-ui.js"),"utf8");
assert.match(tavern,/if\(typeof logSchoolDay==="function"\) logSchoolDay\(report\.school\);/);
assert.match(tavern,/rechargeMana:\(character,options\)=>magicRules\(\)\.rechargeMana\(character,options\)/,"les Bains chauds comptent dans la recharge du mana");
const page=fs.readFileSync(path.join(ROOT,"prototype-web","index.html"),"utf8");
assert.ok(page.indexOf('<script src="/core/school-training.js"></script>')>0&&page.indexOf('<script src="/core/school-training.js"></script>')<page.indexOf('<script src="/core/campaign.js"></script>'));
assert.match(fs.readFileSync(path.join(ROOT,"prototype-web","ui.js"),"utf8"),/predilectionCard\("Aujourd’hui",/);

console.log("Entraînement par affectation : gain, salles, places, capitaine, blessé, mission, poste, matin du camp, interface — OK");
