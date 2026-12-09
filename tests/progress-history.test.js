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

console.log("progress-history.test.js : OK");
