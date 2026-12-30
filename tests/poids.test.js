"use strict";

// Le poids d'une ligne tirée au sort (Idan, 2026-12-29 : « Compte 1 et test ») : absent, il compte 1 ; écrit, sa valeur
// (0 coupe la ligne). Les tirages et la Design Lab le lisent dans MercenairesRandom.weight (game-core/random.js) ; ce
// test signale une ligne des données tirée sans poids écrit.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const Random=require("../game-core/random.js");

const ROOT=path.join(__dirname,"..");
const data=f=>JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference",f),"utf8"));

// La règle.
for(const v of [undefined,null,""]) assert.equal(Random.weight(v),1,String(v));
assert.equal(Random.weight(0),0,"0 coupe la ligne");
assert.equal(Random.weight("2"),2);
assert.ok(Number.isNaN(Random.weight("beaucoup")),"un poids illisible ne compte pas (0 au tirage)");
assert.equal(Random.weighted([{k:"a",poids:0},{k:"b"}],x=>Random.weight(x.poids),()=>0).k,"b","sans poids : 1 ; à 0 : jamais");

// Les lignes tirées des données : un poids écrit, un nombre positif ou nul.
const lines=[];
const add=(table,where,rows,field="poids")=>(rows||[]).forEach((r,i)=>lines.push({where:`${table} ${where}[${i}]`,value:r?.[field]}));
add("bodyguard-missions.json","retour",data("bodyguard-missions.json").retour);
add("character-names.json","rows",data("character-names.json").rows);
add("merchants.json","rows",data("merchants.json").rows);
for(const m of data("one-shot-missions.json").missions||[]){
  if(m.bete) lines.push({where:`one-shot-missions.json ${m.code}`,value:m.poids});
  add("one-shot-missions.json",`${m.code}.camps`,m.camps);
  (m.camps||[]).forEach(c=>add("one-shot-missions.json",`${m.code}.${c.faction}.lignes`,c.lignes));
  (m.budgets||[]).forEach(b=>{ add("one-shot-missions.json",`${m.code}.${b.metal}.chefs`,b.chefs);
    add("one-shot-missions.json",`${m.code}.${b.metal}.monstres`,b.monstres); });
}
add("ancestry-compatibility.json","rows (possibles)",data("ancestry-compatibility.json").rows.filter(r=>r.possible===true&&r.ascendance),
  "poids_relatif");
assert.ok(lines.length>100,`${lines.length} lignes`);
const missing=lines.filter(l=>l.value===undefined||l.value===null||l.value===""||!(Number(l.value)>=0)).map(l=>l.where);
assert.deepEqual(missing,[],"une ligne tirée au sort a un poids écrit (sans lui, elle compte 1)");

// Le code ne remet pas son propre secours : « Number(x.poids)||… » (le journal de l'historique classe, il ne tire pas).
const files=dir=>fs.readdirSync(path.join(ROOT,dir)).filter(f=>f.endsWith(".js")).map(f=>path.join(dir,f));
const copies=[];
for(const file of [...files("game-core"),...files("prototype-web"),...files(path.join("prototype-web","design"))]){
  if(file.endsWith("history-highlights.js")) continue;
  fs.readFileSync(path.join(ROOT,file),"utf8").split("\n").forEach((line,i)=>{
    if(/\.poids(?:_relatif)?\)?\s*\|\|/.test(line)) copies.push(`${file}:${i+1} ${line.trim().slice(0,100)}`);
  });
}
assert.deepEqual(copies,[],"le poids se lit dans MercenairesRandom.weight");

console.log(`Le poids des tirages : absent, il compte 1 ; ${lines.length} lignes vérifiées — OK`);
