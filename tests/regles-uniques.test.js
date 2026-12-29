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
  // odds.js porte la courbe, ses bornes 10 et 90 par défaut (le toucher les lit dans les données) ; personne ne la recopie.
  ["la courbe des jets 10–90 %","odds.js",/\{min=10,max=90\}=\{\}\)=>min\+\(max-min\)\/\(1\+Math\.exp/,
    /10\s*\+\s*80\s*\/\s*\(\s*1\s*\+\s*Math\.exp/],
  ["l'appui de l'intendant","old-steward.js",/steward_skill_weight/],
  ["le tour de négociation","tavern.js",/95\s*-\s*2(\.0)?\s*\*\s*concession/],
  ["le départ après un refus","tavern.js",/quit_concession_coefficient/],
  ["le gabarit (places du dortoir)","body-size.js",/p\.places_dortoir/],
  ["le recul des écoles opposées","progression.js",/opposite_regression_ratio/],
  ["la puissance de charge","combat-engine.js",/\(Number\(\w+\??\.bonus_charge_base\)\|\|1\)\s*\*/],
  ["la valeur par tier","item-rules.js",/_t"\s*\+/],
  ["le tier sur une résistance","item-rules.js",/>=0\?\w+\*[\w.]+:\w+\/[\w.]+/],
  ["la formule de l'aura","combat-engine.js",/captain\.aura\.courage_ratio/],
  ["le salaire lu","tavern.js",/contract\?\.dailySalary\)\|\|0|contract\?\.dailySalary\?\?\w+\?*\.salary/],
  ["la pause des apprentissages","agenda.js",/function pauseOf/,/awayOf\??\.?\(state,\s*m\??\.id\)\s*\|\|\s*m\??\.recovery/]
];
for(const [rule,home,pattern,copy=pattern] of RULES){
  assert.ok(pattern.test(sources[home]),`${rule} : ${home} la porte`);
  for(const [file,source] of Object.entries(sources)){
    if(file!==home) assert.ok(!copy.test(source),`${file} recopie ${rule} (source : ${home})`);
  }
}

// Les styles de combat : martial.js ; le style de combat (ses clés) et l'ordre d'affichage de la fiche reprennent les
// quatre mêmes noms ; personne d'autre ne les recopie.
const Martial=require("../game-core/martial.js");
const same=(a,b)=>a.length===b.length&&a.every(x=>b.includes(x));
const layout=JSON.parse(fs.readFileSync(path.join(core,"..","data","reference","character-sheet-copy.json"),"utf8")).skills_layout;
assert.ok(same(layout.styles_de_combat,[...Martial.STYLES]),"la fiche affiche les styles de martial.js");
const styleKeys=[...sources["combat-style.js"].matchAll(/\["(\w+)","([^"]+)"\]/g)].map(m=>m[2]).filter(n=>Martial.STYLES.includes(n)||/^Combat |^Boucliers$/.test(n));
assert.ok(same(styleKeys,[...Martial.STYLES]),"combat-style.js : les quatre styles de martial.js");
for(const [file,source] of Object.entries(sources)){
  if(file==="martial.js"||file==="combat-style.js") continue;
  assert.ok(!/\[[^\]]*"Combat à deux armes"[^\]]*"Boucliers"[^\]]*\]/.test(source)&&!/\[[^\]]*"Boucliers"[^\]]*"Combat à deux armes"[^\]]*\]/.test(source),
    `${file} recopie la liste des styles (source : martial.js)`);
  assert.ok(!/\/Boucliers\/\.test/.test(source),`${file} recopie la règle du bouclier (source : martial.js, isShield)`);
}

console.log("regles-uniques : ok");
