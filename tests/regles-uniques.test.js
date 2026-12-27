"use strict";

// Les règles du jeu écrites une seule fois (audit des règles en double, Idan, 2026-12-27 : « On change un truc, ça doit
// changer partout »). Chaque règle a sa source ; ce test vérifie que personne ne la recopie dans game-core.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");

const core=path.resolve(__dirname,"..","game-core");
const sources=Object.fromEntries(fs.readdirSync(core).filter(f=>f.endsWith(".js"))
  .map(f=>[f,fs.readFileSync(path.join(core,f),"utf8")]));

// [la règle, sa source, ce qui la trahit (dans sa source et dans une copie), ce qui trahit une copie si c'est autre chose]
const RULES=[
  ["la courbe des jets 10–90 %","odds.js",/10\s*\+\s*80\s*\/\s*\(\s*1\s*\+\s*Math\.exp/],
  ["l'appui de l'intendant","old-steward.js",/steward_skill_weight/],
  ["le tour de négociation","tavern.js",/95\s*-\s*2(\.0)?\s*\*\s*concession/],
  ["le départ après un refus","tavern.js",/quit_concession_coefficient/],
  ["le gabarit (places du dortoir)","body-size.js",/p\.places_dortoir/],
  ["le recul des écoles opposées","progression.js",/opposite_regression_ratio/],
  ["la pause des apprentissages","agenda.js",/function pauseOf/,/awayOf\??\.?\(state,\s*m\??\.id\)\s*\|\|\s*m\??\.recovery/]
];
for(const [rule,home,pattern,copy=pattern] of RULES){
  assert.ok(pattern.test(sources[home]),`${rule} : ${home} la porte`);
  for(const [file,source] of Object.entries(sources)){
    if(file!==home) assert.ok(!copy.test(source),`${file} recopie ${rule} (source : ${home})`);
  }
}

console.log("regles-uniques : ok");
