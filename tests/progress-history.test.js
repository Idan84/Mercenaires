"use strict";

// Les progrès d'un mercenaire (Idan, 2026-11-29 : « fais qu'on garde progressions / régressions », « depuis le
// recrutement et qu'on puisse afficher sur 12 derniers mois / 3 derniers mois / 30 jours / 7 jours ») :
// game-core/progress-history.js, relevé par campaign.js à chaque passage du jour.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createProgressHistoryRules,valuesOf}=require("../game-core/progress-history.js");
const {createGenerator}=require("../game-core/mercenary-generator.js");
const {createTavernRules}=require("../game-core/tavern.js");
const {createCampaignRules}=require("../game-core/campaign.js");
const {createProgressionRules}=require("../game-core/progression.js");

const ROOT=path.resolve(__dirname,"..");
const source=fs.readFileSync(path.join(ROOT,"prototype-web","reference-data.js"),"utf8");
const block=source.slice(source.indexOf("REFERENCE_FILES"),source.indexOf("};",source.indexOf("REFERENCE_FILES")));
const files=Object.fromEntries([...block.matchAll(/^\s*(\w+):\s*"([\w.-]+\.json)"/gm)].map(m=>[m[1],m[2]]));
const reference=Object.fromEntries(Object.entries(files).map(([k,f])=>[k,JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference",f),"utf8"))]));

// 1. Les périodes viennent des constantes (formula-constants.json).
const rules=createProgressHistoryRules({reference});
assert.deepEqual(rules.PERIODS,{week:7,month:30,quarter:91,year:365});
assert.equal(reference.formulaConstants.row_count,reference.formulaConstants.rows.length);

// 2. Les valeurs suivies : en points entiers comme la fiche (arrondi), aptitudes binaires 1 / 0, sorts connus.
const merc=()=>({
  stats:{Force:60.4,Esquive:40.6},
  resistances:{"Résistance au feu":1},
  skills:{martial:{Haches:10.2,"Hache de guerre":20.5,Hachette:1,"Lames longues":0,"Combat à deux mains":30.5,"Port d’armure lourde":false},
    camp:{Médecine:12.2},magic:{Feu:1}},
  spells:[]
});
assert.deepEqual(valuesOf(merc()),{"stats:Force":60,"stats:Esquive":41,"resistances:Résistance au feu":1,
  "martial:Haches":10,"martial:Hache de guerre":21,"martial:Hachette":1,"martial:Combat à deux mains":31,
  "camp:Médecine":12,"magic:Feu":1},"sans les données du jeu : les valeurs brutes, les nulles omises");
// Les armes comme la fiche les montre (doc 03 ; Idan, 2026-11-29 : la catégorie « restait chez nous pour la technique, mais
// pas en affichage joueur ») : arme + catégorie ; la catégorie seule n'est pas relevée ; un style garde sa valeur.
assert.deepEqual(rules.valuesOf(merc()),{"stats:Force":60,"stats:Esquive":41,"resistances:Résistance au feu":1,
  "martial:Hache de guerre":31,"martial:Hachette":11,"martial:Combat à deux mains":31,"camp:Médecine":12,"magic:Feu":1});

// 3. Un relevé par jour : progrès et régressions, en points entiers.
const m=merc();
rules.start(m,10);
assert.equal(m.progress.since,10);
assert.equal(rules.record(m,10),null,"rien n'a changé");
m.stats.Force=61.6;            // 60 → 62 : +2
m.skills.martial.Haches=9;     // la catégorie recule (la régression) : ses armes avec elle, 31 → 30 et 11 → 10
m.skills.camp.Médecine=12.4;   // 12 → 12 : rien (moins d'un point)
assert.deepEqual(rules.record(m,11),{"stats:Force":2,"martial:Hache de guerre":-1,"martial:Hachette":-1});
m.skills.martial["Port d’armure lourde"]=true;                        // appris à l'Académie
m.spells.push({code:"boule_de_feu",name:"Boule de feu",school:"Feu",mastery:0.2}); // un sort appris : au moins 1
rules.record(m,12);
assert.deepEqual(m.progress.days.map(d=>d.day),[11,12]);

// Les changements du jour en cours (pas encore relevés) comptent dans chaque période.
m.stats.Esquive=43.2;          // 41 → 43 : +2, pas encore relevé
const view=(days,day=12)=>Object.fromEntries(rules.changes(m,day,days).map(c=>[c.key,c.delta]));
assert.deepEqual(view(7),{"stats:Force":2,"stats:Esquive":2,"martial:Port d’armure lourde":1,"spell:boule_de_feu":1,
  "martial:Hache de guerre":-1,"martial:Hachette":-1});
assert.deepEqual(view(1),{"stats:Esquive":2,"martial:Port d’armure lourde":1,"spell:boule_de_feu":1},"sur un jour : le 12 et aujourd'hui");
assert.deepEqual(view(null),view(7),"depuis le recrutement");
const force=rules.changes(m,12,7).find(c=>c.key==="stats:Force");
assert.deepEqual(force,{key:"stats:Force",group:"stats",name:"Force",from:60,to:62,delta:2});
assert.deepEqual(rules.changes(m,12,7).map(c=>c.delta),[2,2,1,1,-1,-1],"les progrès d'abord, puis les régressions");

// Les 3 plus forts progrès (la case Progrès de la fiche) : une seule arme par catégorie, celle qui vaut le plus.
const h=merc();
rules.start(h,1);
h.skills.martial.Haches+=5;              // toutes les haches montent de 5
h.skills.camp.Médecine+=3;
h.stats.Force+=1;
assert.deepEqual(rules.highlights(h,1,7).map(c=>[c.name,c.from,c.to,c.delta]),
  [["Hache de guerre",31,36,5],["Médecine",12,15,3],["Force",60,61,1]],"pas de Hachette en double");
assert.equal(rules.highlights(h,1,7,2).length,2);
// Un métier et une famille d'animaux de même (Idan, 2026-12-31 : « On fait comme pour les armes, on cache le chiffre ») :
// métier + Artisanat, famille + Compagnon animal ; Artisanat et Compagnon animal ne sont pas relevés ; une hausse
// d'Artisanat ne montre qu'un métier.
{
  const a=merc();
  Object.assign(a.skills,{camp:{Médecine:12.2,Artisanat:30},craft:{Forge:40,Couture:20},animal:{"Compagnon animal":10,Équidés:25}});
  const vus=rules.valuesOf(a);
  assert.deepEqual([vus["craft:Forge"],vus["craft:Couture"],vus["animal:Équidés"]],[70,50,35]);
  assert.ok(!("camp:Artisanat" in vus)&&!("animal:Compagnon animal" in vus),"les catégories ne sont pas relevées");
  assert.deepEqual([rules.familyOf("Forge","craft"),rules.familyOf("Équidés","animal"),rules.familyOf("Médecine","camp")],
    ["Artisanat","Compagnon animal",null]);
  rules.start(a,1);
  a.skills.camp.Artisanat+=4;
  assert.deepEqual(rules.highlights(a,1,7).map(c=>[c.name,c.from,c.to,c.delta]),[["Forge",70,74,4]],"pas de Couture en double");
  const progression=createProgressionRules({reference});
  const xa=createProgressHistoryRules({reference,progression}).xpValues(a);
  assert.equal(xa["craft:Forge"],Math.round(progression.xpForContinuous(40)+progression.xpForContinuous(34)),"son XP et celle d'Artisanat");
  assert.ok(!("camp:Artisanat" in xa));
  // Relevée avant (une partie commencée avant le 2026-12-31) : jamais montrée.
  const ancien=merc();ancien.skills.animal={"Compagnon animal":51,Équidés:23};rules.start(ancien,1);
  ancien.progress.base["animal:Compagnon animal"]=51;ancien.progress.last["animal:Compagnon animal"]=51;
  assert.ok(!rules.changes(ancien,1,7).some(c=>c.name==="Compagnon animal"));
}

// 4. Sur un an : jour par jour sur 31 jours, puis par semaine ; au-delà d'un an, oublié (sauf « depuis le recrutement »).
const n=merc();
rules.start(n,1);
for(let day=2;day<=500;day++){
  n.stats.Force+=0.5;                 // +1 point tous les deux jours
  rules.record(n,day);
}
assert.ok(n.progress.days.length<=31,"31 jours détaillés au plus");
assert.ok(n.progress.days.every(d=>d.day>500-31));
assert.ok(n.progress.weeks.length<=54,"un an de semaines");
const forceOver=days=>rules.changes(n,500,days).find(c=>c.key==="stats:Force")?.delta||0;
assert.equal(forceOver(7),4,"7 jours exacts : du 494 au 500");
assert.equal(forceOver(30),15,"30 jours exacts");
assert.ok(Math.abs(forceOver(91)-46)<=4,"3 mois, à la semaine près : "+forceOver(91));
assert.ok(Math.abs(forceOver(365)-183)<=4,"12 mois, à la semaine près : "+forceOver(365));
assert.equal(forceOver(null),Math.round(n.stats.Force)-60,"depuis le recrutement : toute la progression");
assert.ok(JSON.stringify(n.progress).length<6000,"léger dans la sauvegarde : "+JSON.stringify(n.progress).length+" octets");
// La courbe de l'onglet Évolution : jour par jour sur 30 jours, par semaine au-delà ; le dernier point, aujourd'hui.
{
  const s30=rules.series(n,500,"stats:Force",30),s365=rules.series(n,500,"stats:Force",365);
  assert.equal(s30.from,470);
  assert.equal(s30.points.length,31);
  assert.deepEqual(s30.points.at(-1),{day:500,value:Math.round(n.stats.Force)});
  assert.equal(s30.points.at(-1).value-s30.points[0].value,forceOver(30),"la courbe suit les changements");
  assert.ok(s30.points.every((p,i)=>!i||p.value>=s30.points[i-1].value));
  assert.equal(s365.points[1].day-s365.points[0].day,7,"par semaine sur un an");
  assert.equal(s365.points.at(-1).day,500);
  assert.ok(Math.abs(s365.points.at(-1).value-s365.points[0].value-forceOver(365))<=4);
  // Arrivé pendant la période : sa courbe commence à son arrivée, à sa valeur d'alors.
  const r=merc();rules.start(r,490);r.stats.Force+=2;rules.record(r,495);
  const sr=rules.series(r,500,"stats:Force",30);
  assert.deepEqual([sr.from,sr.points[0].value,sr.points.at(-1).value],[490,60,62]);
  assert.equal(rules.series(merc(),500,"stats:Force",30),null,"sans relevé");
}

// 4 bis. La cause de chaque changement (Idan, 2026-12-09 : « On garde quelque chose de simple : Entraînement 56 % ») :
// chaque source est entourée (track) ; une école qui baisse : la magie opposée ; une arme qui baisse : au détriment des
// autres ; ce qu'aucune source n'a noté : sans cause. Les causes rejoignent leur jour au relevé, puis leur semaine.
{
  const c=merc();rules.start(c,1);
  rules.track(c,"entrainement",()=>{ c.stats.Force+=5; c.skills.magic.Feu+=4; });
  rules.track(c,"combat",()=>{ c.stats.Force+=4; c.skills.martial.Hachette+=2; });
  rules.track(c,"entrainement",()=>{ c.skills.magic.Feu-=2; c.skills.martial["Hache de guerre"]-=3; });
  assert.deepEqual(c.progress.causes,{"stats:Force":{entrainement:5,combat:4},"magic:Feu":{entrainement:4,magie_opposee:-2},
    "martial:Hachette":{combat:2},"martial:Hache de guerre":{detriment:-3}});
  c.stats.Force+=1;                    // une source qui n'a rien noté
  assert.deepEqual(rules.causesOf(c,1,"stats:Force",7).map(x=>[x.cause,x.delta,Math.round(x.part*100)]),
    [["entrainement",5,50],["combat",4,40],[null,1,10]],"avant le relevé aussi");
  rules.record(c,2);
  assert.equal(c.progress.causes,undefined,"rangées dans leur jour");
  assert.deepEqual(c.progress.days[0].c["stats:Force"],{entrainement:5,combat:4});
  assert.deepEqual(rules.causesOf(c,2,"magic:Feu",7).map(x=>[x.cause,x.delta]),[["entrainement",4],["magie_opposee",-2]]);
  // claim : ce qui a bougé sans cause depuis le relevé va au combat (les compagnons animaux en mission).
  rules.track(c,"etude",()=>{ c.stats.Esquive+=2; });
  c.stats.Esquive+=1; c.stats.Force+=2;
  rules.claim(c,"combat");
  assert.deepEqual(c.progress.causes,{"stats:Esquive":{etude:2,combat:1},"stats:Force":{combat:2}});
  // Un mois plus tard, le jour passe dans sa semaine avec ses causes.
  for(let day=3;day<=45;day++) rules.record(c,day);
  assert.ok(c.progress.weeks.some(w=>w.c?.["stats:Force"]?.entrainement===5));
  assert.deepEqual(rules.causesOf(c,45,"stats:Force",91).map(x=>[x.cause,x.delta]),[["combat",6],["entrainement",5],[null,1]]);
  assert.deepEqual(rules.causesOf(c,45,"stats:Force",7),[],"rien sur la dernière semaine");
}

// 5. Un mercenaire d'une partie commencée avant : son suivi commence au premier relevé.
const old=merc();
assert.equal(rules.record(old,40),null);
assert.equal(old.progress.since,40);

// 6. Dans la campagne : le capitaine et l'escouade de départ dès la création, puis un relevé à chaque passage du jour.
let seed=29;
const random=()=>((seed=(seed*16807)%2147483647)/2147483647);
const generator=createGenerator(reference,{random,nameGenerator:(people,id)=>people+" "+id});
const progression=createProgressionRules({reference});
const campaign=createCampaignRules({generator,tavern:createTavernRules({random:()=>0.999,reference}),reference,progression,random});
assert.ok(campaign.progressRules,"la campagne relève les progrès");
const captain=generator.createCaptain({id:1});
const squad=[2,3].map(id=>generator.createMercenary({id,captain}));
const state=campaign.createCampaign({captain,squad});
for(const member of state.company.roster){
  assert.equal(member.progress.since,1);
  assert.deepEqual(member.progress.base,campaign.progressRules.valuesOf(member));
}
// Une journée au camp : ce qui change le jour même (un retour de mission, ici à la main) est relevé au jour qui finit.
captain.stats.Force+=3;
campaign.advanceTime(state,1);
assert.equal(state.day,2);
const captainDays=captain.progress.days;
assert.equal(captainDays[0].day,1,"relevé au jour qui finit");
assert.equal(captainDays[0].d["stats:Force"],3);
campaign.advanceTime(state,40);
for(const member of state.company.roster){
  assert.ok(member.progress.days.every(d=>d.day>state.day-31));
  assert.deepEqual(member.progress.last,campaign.progressRules.valuesOf(member),"le dernier relevé suit le mercenaire");
}
assert.ok(rules.changes(captain,state.day,null).some(c=>c.key==="stats:Force"&&c.delta>=3),"depuis le recrutement");

// Chaque source de la journée et des combats est notée avec sa cause (campaign.js ; Idan, 2026-12-10 : les causes affinées).
{
  const src=fs.readFileSync(path.join(ROOT,"game-core","campaign.js"),"utf8");
  for(const re of [/tracked\(state,"soins",\(\)=>recoverOneDay\(state\)\)/,/tracked\(state,"apprentissage_sort",\(\)=>spellStudy\.advance\(state\)\)/,
    /tracked\(state,"apprentissage_armure",\(\)=>armorStudy\.advance\(state\)\)/,/tracked\(state,"apprentissage_poison",\(\)=>poisonStudy\.advance\(state\)\)/,
    /tracked\(state,"apprivoisement",\(\)=>tamingRules\.advance\(state\)\)/,/tracked\(state,trainingCause,\(\)=>runSchoolDay\(state\)\)/,
    /tracked\(state,"alimentation",\(\)=>canteenRules\.morning\(state\)\)/,/tracked\(state,"combat_camp",\(\)=>cellarRules\.settle\(state,\{winnerId,fled\}\)\)/,
    /const xp=progression\.gains\(result\.progress,mercenary,\{stars:options\.stars,why\}\);/,
    /if\(progressRules\) progressRules\.claim\(mercenary,missionCause\(why,Boolean\(options\.duel\)\)\);/,
    /createProgressHistoryRules\(\{reference,progression\}\)/,
    /return code\?"entrainement:"\+code:"entrainement";/])
    assert.match(src,re);
  assert.equal((src.match(/tracked\(state,"combat_camp",\(\)=>duelRules\.applyEffects/g)||[]).length,2,"le défi et la mutinerie");
}

// En mission, l'XP de chaque caractéristique par cause (progression.gains, why) : la fuite, la lâcheté ; les adversaires
// abattus, les ennemis vaincus ; les tirs de loin ; la Puissance magique et le mana, la magie au combat ; le reste, le combat.
{
  const progression=createProgressionRules({reference});
  const why={};
  progression.gains({fleeHexes:3,hexesMoved:10,knockouts:2,auraHolds:1,longShots:2,backstabWounds:1,manaSpent:20,
    spellCasts:{x:{effects:1}},chains:2},null,{why});
  assert.deepEqual(Object.keys(why.Vitesse).sort(),["combat_mission","lachete_mission"]);
  assert.deepEqual(Object.keys(why.Charisme).sort(),["combat_mission","ennemis_vaincus"]);
  assert.deepEqual(Object.keys(why.Perception).sort(),["combat_mission","tirs_mission"]);
  assert.deepEqual([why["Puissance magique"],why["Réserve de mana"]].map(w=>Object.keys(w)),[["magie_combat"],["magie_combat"]]);
  assert.deepEqual(Object.keys(why.Dextérité),["combat_mission"]);
  const sans=progression.gains({fleeHexes:3,hexesMoved:10},null),avec=progression.gains({fleeHexes:3,hexesMoved:10},null,{why:{}});
  assert.deepEqual(sans,avec,"why ne change pas l'XP");
}

// La courbe en XP (Idan, 2026-12-10 : « Oui pour la courbe en XP ») : l'XP de chaque valeur sous les mêmes clés (une arme :
// la sienne et celle de sa catégorie), relevée chaque jour même quand le point ne bouge pas ; les causes en XP, partagées
// selon les poids ; la Transmission du savoir qui monte : l'enseignement.
{
  const progression=createProgressionRules({reference});
  const xr=createProgressHistoryRules({reference,progression});
  const m=merc();m.skills.camp["Transmission du savoir"]=5;xr.start(m,1);
  const x0=xr.xpValues(m)["stats:Force"];
  assert.equal(x0,progression.startingXp(60),"sans XP gardée : celle d'où la valeur part");
  assert.equal(xr.xpValues(m)["martial:Hache de guerre"],Math.round(progression.xpForContinuous(20.5)+progression.xpForContinuous(10.2)));
  xr.track(m,"entrainement:ludus",()=>progression.apply(m,{stats:{Force:30}}));
  xr.record(m,2);
  assert.equal(m.progress.days.at(-1).x["stats:Force"],30,"30 XP, même sans point gagné");
  assert.deepEqual(m.progress.days.at(-1).c["stats:Force"],{"entrainement:ludus":30});
  xr.track(m,(mm,key)=>({combat_mission:3,lachete_mission:1}),()=>progression.apply(m,{stats:{Force:40}}));
  assert.deepEqual(m.progress.causes["stats:Force"],{combat_mission:30,lachete_mission:10});
  xr.track(m,"entrainement",()=>progression.apply(m,{skills:{camp:{"Transmission du savoir":50}}}));
  assert.deepEqual(m.progress.causes["camp:Transmission du savoir"],{enseignement:50});
  xr.record(m,3);
  const s=xr.series(m,3,"stats:Force",30,{xp:true});
  assert.deepEqual(s.points.map(p=>p.value),[x0,x0+30,x0+70]);
  assert.deepEqual(xr.causesOf(m,3,"stats:Force",30).map(x=>[x.cause,x.delta]),[["combat_mission",30],["entrainement:ludus",30],["lachete_mission",10]]);
  assert.equal(xr.valueAt(m,3,"stats:Force",1,{xp:true}),x0);
  assert.equal(xr.series(merc(),3,"stats:Force",30,{xp:true}),null);
}

console.log("progress-history.test.js : OK");
