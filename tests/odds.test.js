"use strict";

// La courbe des jets (game-core/odds.js) et l'appui de l'intendant (old-steward.js, help) : une seule règle chacun
// (audit, Idan, 2026-12-27 : la courbe était recopiée dans 8 modules, l'appui dans 4).
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const Odds=require("../game-core/odds.js");

const ROOT=path.resolve(__dirname,"..");

// 10 + 80 / (1 + e^(−Δ/20)) : 50 % à Δ = 0, entre 10 et 90 %, symétrique.
assert.equal(Odds.curve(0),50);
assert.ok(Math.abs(Odds.curve(20)-(10+80/(1+Math.exp(-1))))<1e-12);
assert.ok(Math.abs(Odds.curve(40,40)-Odds.curve(20))<1e-12,"la pente se règle");
assert.ok(Odds.curve(-500)>=10&&Odds.curve(500)<=90);
assert.ok(Math.abs(Odds.curve(30)+Odds.curve(-30)-100)<1e-12);

// Personne ne recopie la courbe ni l'appui de l'intendant.
const core=path.join(ROOT,"game-core");
for(const file of fs.readdirSync(core).filter(f=>f.endsWith(".js"))){
  const source=fs.readFileSync(path.join(core,file),"utf8");
  if(file!=="odds.js") assert.ok(!/10\s*\+\s*80\s*\/\s*\(\s*1\s*\+\s*Math\.exp/.test(source),`${file} recopie la courbe`);
  if(file!=="old-steward.js") assert.ok(!/steward_skill_weight/.test(source),`${file} recopie l'appui de l'intendant`);
}
// Les pages chargent la courbe avant le moteur de combat.
for(const page of ["prototype-web/index.html","prototype-web/design/graph/index.html"]){
  const html=fs.readFileSync(path.join(ROOT,page),"utf8");
  const odds=html.indexOf('<script src="/core/odds.js">'),engine=html.indexOf('<script src="/core/combat-engine.js">');
  assert.ok(odds>=0&&odds<engine,`${page} : odds.js avant combat-engine.js`);
}

console.log("odds : ok");
