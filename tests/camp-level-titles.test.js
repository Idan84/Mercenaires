"use strict";
// node tests/camp-level-titles.test.js
// Les titres de niveau des bâtiments du camp (Idan, 2026-12-26 ; Idan84/Mercenaires#1094, rédigés par Chatty) : un par
// niveau de chaque lieu améliorable, sans doublon, courts, affichés dans le sous-titre de niveau des parchemins.
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const ROOT=path.join(__dirname,"..");
const data=require("../data/reference/camp-building-level-titles.json");
const buildings=require("../data/reference/camp-buildings.json").rows;
const dormitory=require("../data/reference/dormitory-quality.json").rows;
assert.equal(data.row_count,data.rows.length);
assert.deepEqual(data.columns.map(c=>c.key),["code","niveau","titre"]);
for(const r of data.rows) assert.deepEqual(Object.keys(r),["code","niveau","titre"]);
// Un titre par niveau de chaque lieu améliorable (la Cave de la Taverne, à niveau unique, n'en a pas). Un lieu dont les
// titres sont attendus garde le texte d'attente (WAITING) ; l'Enchanteur a les siens (Chatty, Idan84/Mercenaires#1174).
const WAITING=[];
for(const code of WAITING) assert.ok(!data.rows.some(r=>r.code===code),code+" : ses titres sont arrivés, le retirer de l'attente");
const expected=buildings.filter(b=>b.niveaux>1&&!WAITING.includes(b.code)).flatMap(b=>Array.from({length:b.niveaux},(_,i)=>b.code+":"+(i+1))).sort();
assert.deepEqual(data.rows.map(r=>r.code+":"+r.niveau).sort(),expected,"un titre par niveau, ni plus ni moins");
// Sans doublon, même sans accents, casse ni ponctuation ; aucun pris au Dortoir.
const norm=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"");
const titles=data.rows.map(r=>norm(r.titre));
assert.equal(new Set(titles).size,titles.length,"aucun doublon");
for(const d of dormitory) assert.ok(!titles.includes(norm(d.nom)),"pas un titre du Dortoir : "+d.nom);
// Courts (26 caractères au plus) ; sans chiffres, sauf « Chambre 404 » (Idan).
for(const r of data.rows){
  assert.ok([...r.titre].length<=26,r.titre+" : 26 caractères au plus");
  if(/\d/.test(r.titre)) assert.equal(r.titre,"Chambre 404");
}
// Le sous-titre de niveau des parchemins (camp-buildings-ui.js, campLevelTitle) : le titre du niveau, sinon le texte
// d'attente.
const js=fs.readFileSync(path.join(ROOT,"prototype-web","camp-buildings-ui.js"),"utf8");
const game={referenceData:{campBuildingLevelTitles:data}};
const ui=new Function("game","fmt","esc","campaignRules",js+"\nreturn {campLevelTitle};")(game,String,String,()=>({}));
for(const r of data.rows) assert.equal(ui.campLevelTitle(r.code,r.niveau),r.titre,r.code+" "+r.niveau);
assert.equal(ui.campLevelTitle("ludus",1),"Terrain vague");
assert.equal(ui.campLevelTitle("ludus",10),"Le Berceau des légendes");
assert.equal(ui.campLevelTitle("survival_stealth",4),"Chambre 404");
assert.equal(ui.campLevelTitle("cellar",1),"Titre de niveau non-rédigé","un niveau sans titre : le texte d'attente");
// Le niveau 3 de l'Enchanteur, raccourci (Idan, 2027-01-01 : « En quatre exemplaires »).
assert.equal(ui.campLevelTitle("enchanter",3),"En quatre exemplaires");
console.log("Titres de niveau du camp : "+data.rows.length+" titres, un par niveau, sans doublon, branchés sur le sous-titre OK");
