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
// Un titre par niveau de chaque lieu améliorable (la Cave de la Taverne, à niveau unique, n'en a pas).
// Les salles dont les titres restent à écrire (Idan, 2026-12-26 : les nouvelles salles de la Grange) : le sous-titre
// garde le texte d'attente. Les ateliers de métier aussi, à 10 niveaux depuis le 2026-12-30.
const A_VENIR=new Set(["trainer_aviary","trainer_lair","trainer_web","trainer_cattery","trainer_pit",
  "blacksmith","tanner","jeweler","tailor","pyrotechnist","cabinetmaker"]);
for(const code of A_VENIR) assert.ok(buildings.some(b=>b.code===code),code+" : une salle du camp");
const expected=buildings.filter(b=>b.niveaux>1&&!A_VENIR.has(b.code)).flatMap(b=>Array.from({length:b.niveaux},(_,i)=>b.code+":"+(i+1))).sort();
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
assert.equal(ui.campLevelTitle("ludus",1),"Terrain vague");
assert.equal(ui.campLevelTitle("ludus",10),"Le Berceau des légendes");
assert.equal(ui.campLevelTitle("survival_stealth",4),"Chambre 404");
assert.equal(ui.campLevelTitle("cellar",1),"Titre de niveau non-rédigé","un niveau sans titre : le texte d'attente");
console.log("Titres de niveau du camp : 495 titres, un par niveau, sans doublon, branchés sur le sous-titre OK");
