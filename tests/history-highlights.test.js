"use strict";

// Les faits marquants de l'onglet Bio (Idan, 2026-12-05 ; game-core/history-highlights.js,
// data/reference/history-highlights.json) : les plus lourds d'abord, à égalité le plus récent ; le quotidien au journal
// seulement ; les chefs abattus et la survie notés pendant le combat ; jamais le mot « jet de mort ».
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const History=require("../game-core/history.js");
const {createHistoryHighlightRules}=require("../game-core/history-highlights.js");

const ROOT=path.resolve(__dirname,"..");
const read=file=>JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference",file),"utf8"));
const reference={historyHighlights:read("history-highlights.json"),formulaConstants:read("formula-constants.json")};
const rules=createHistoryHighlightRules({reference});
const data=reference.historyHighlights;
assert.equal(data.row_count,data.rows.length);
assert.ok(data.rows.every(r=>r.poids>=0&&r.poids<=100&&["fin","vie","capitaine","exploit","quotidien"].includes(r.categorie)));
// Chaque fait du journal a son poids (les textes de la fiche, history.events).
const events=read("character-sheet-copy.json").history.events;
const weighted=new Set(data.rows.map(r=>r.fait));
const derived=new Set(["joined_initial","mission_knockouts","mission_wounded","death_knockouts","death_captured","grave_wound","mission_sanglante"]);
for(const kind of Object.keys(events)) if(!derived.has(kind)) assert.ok(weighted.has(kind),"un poids pour "+kind);
// Jamais le jet de mort.
assert.doesNotMatch(JSON.stringify(events.near_death),/jet/i);
for(const kind of ["near_death","boss","grave_wound","mission_sanglante"]) assert.doesNotMatch(JSON.stringify(events[kind]),/jet|mort\b/i,kind);

// Un vétéran : le quotidien ne remonte pas ; le chef abattu en tête ; la survie selon sa chance de mourir.
const m={name:"Brakka",history:{since:1,log:[]}};
const log=(day,kind,extra={})=>m.history.log.push({day,kind,...extra});
log(1,"joined");
log(3,"deal",{action:"donner",accepted:true});
log(5,"mission",{knockouts:1,wounded:false,days:2});
log(9,"mission",{knockouts:4,wounded:true,days:34});
log(9,"boss",{name:"Mokk le Hurleur"});
log(9,"near_death",{chance:72});
log(12,"study_done",{spell:"Gel",level:3,days:5});
log(14,"steward",{accepted:true});
log(20,"mission",{knockouts:6,wounded:false,days:3});
log(21,"near_death",{chance:12});
log(22,"cellar_fight",{outcome:"won",opponent:"Gor"});
const top=rules.highlights(m);
assert.deepEqual(top.map(f=>f.kind+(f.variant?":"+f.variant:"")),
  ["boss","near_death:mortelle","steward","near_death:grave","grave_wound"],"les plus lourds d'abord");
assert.equal(top[0].entry.name,"Mokk le Hurleur");
assert.ok(!top.some(f=>["deal","joined","cellar_fight"].includes(f.kind)),"le quotidien reste au journal");
const all=rules.highlights(m,{count:20}).map(f=>f.kind+(f.variant?":"+f.variant:""));
assert.equal(all.filter(k=>k==="mission:sanglante").length,1,"une seule mission sanglante");
assert.equal(rules.highlights(m,{count:20}).find(f=>f.variant==="sanglante").entry.knockouts,6,"la plus sanglante");
assert.ok(!all.includes("deal"));
// Au plus deux faits d'une même sorte (les chefs : jusqu'à cinq).
const s={history:{log:[1,2,3,4].map(d=>({day:d,kind:"study_done",spell:"S"+d})).concat([1,2,3,4,5,6].map(d=>({day:d,kind:"boss",name:"C"+d})))}};
const ts=rules.highlights(s,{count:20});
assert.equal(ts.filter(f=>f.kind==="study_done").length,2);
assert.equal(ts.filter(f=>f.kind==="boss").length,5);
assert.deepEqual(ts.filter(f=>f.kind==="boss").map(f=>f.entry.name),["C6","C5","C4","C3","C2"],"à égalité, le plus récent");
// Par pages (les flèches de l'onglet Bio) : la première est celle de highlights ; puis les autres faits pesés, des plus
// lourds aux plus légers (la bagarre de la Cave pèse peu, mais pèse), sans le quotidien ni ce qui est déjà montré.
const pages=rules.pages(m,{size:5});
assert.deepEqual(pages[0],top);
assert.deepEqual(pages.slice(1).flat().map(f=>f.kind+(f.variant?":"+f.variant:"")),["mission:sanglante","study_done","cellar_fight"]);
assert.equal(pages.length,2);
const ps=rules.pages(s,{size:5});
assert.deepEqual(ps.map(p=>p.length),[5,5],"cinq chefs, puis le sixième et les études");
assert.deepEqual(ps[1].map(f=>f.entry.name||f.entry.spell),["C1","S4","S3","S2","S1"],"le chef d'abord, puis le plus récent");
assert.deepEqual(rules.pages({history:{log:[{day:1,kind:"joined"}]}}),[],"sans fait marquant, aucune page");
// Un refus pèse moins qu'un accord.
assert.ok(rules.rowOf("lieutenant","refus").poids<rules.rowOf("lieutenant",null).poids);
// Une demande ratée du lieutenant (Idan84/Mercenaires#308) entre à l'Historique, pas dans les faits marquants.
const conseil={history:{log:[{day:3,kind:"lieutenant_request",type:"courage",lieutenant:"Ragash",success:false},
  {day:4,kind:"lieutenant_request",type:"courage",gain:6,lieutenant:"Ragash"}]}};
assert.deepEqual(rules.highlights(conseil).map(f=>[f.kind,f.entry.day]),[["lieutenant_request",4]],"seule la réussite remonte");

// Notés pendant le combat : le chef abattu (progression.js), puis au retour (history.js) ; la survie, avec sa chance.
const Progression=require("../game-core/progression.js");
const hero={id:"h",team:"player",character:{id:1}},chief={id:"c",team:"enemy",character:{id:2,name:"Mokk le Hurleur (Chef de harde)",chief:true}};
Progression.recordAttack(hero,chief,{},{ok:true,mode:"melee",hit:true,wound:true,damage:30,targetDown:true,matchup:{type:"physique"}});
const p=hero.progress;
assert.deepEqual(p.bosses,["Mokk le Hurleur"],"son nom, sans sa ligne");
const v={history:{since:1,log:[]}};
History.recordMission(v,7,{progress:p,wounded:true,days:20,nearDeath:64});
assert.deepEqual(v.history.log.map(e=>e.kind),["mission","boss","near_death"]);
assert.equal(v.history.log[2].chance,64);
History.recordMission(v,8,{progress:null,nearDeath:0});
assert.ok(!v.history.log.slice(3).some(e=>e.kind==="near_death"),"sans risque de mourir, rien");
const campaign=fs.readFileSync(path.join(ROOT,"game-core","campaign.js"),"utf8");
assert.match(campaign,/nearDeath:result\.death&&!result\.dead\?Number\(result\.death\.p\)\|\|0:0/);

// Le jeu charge les poids et le module.
assert.match(fs.readFileSync(path.join(ROOT,"prototype-web","reference-data.js"),"utf8"),/historyHighlights: "history-highlights\.json"/);
assert.match(fs.readFileSync(path.join(ROOT,"prototype-web","index.html"),"utf8"),/<script src="\/core\/history\.js"><\/script>\s*<script src="\/core\/history-highlights\.js"><\/script>/);
assert.match(fs.readFileSync(path.join(ROOT,"data","reference","CATALOG.md"),"utf8"),/\| history-highlights\.json \| 75 \|/);

console.log("Faits marquants : poids, plus lourds d'abord, quotidien au journal, chefs abattus, survie sans jet de mort — OK");
