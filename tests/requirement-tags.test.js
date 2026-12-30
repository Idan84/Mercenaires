"use strict";
// node tests/requirement-tags.test.js
// Les tags de prérequis (Idan, 2026-12-30 ; data/reference/requirement-tags.json) : chaque valeur existe dans les tables du
// jeu (peuples, origines sociales, ascendances, alignements), et chaque tag est unique.
const assert=require("node:assert/strict");
const read=f=>require("../data/reference/"+f);
const data=read("requirement-tags.json");
const names=f=>new Set(read(f).rows.map(r=>r.nom));
const VALUES={sexe:new Set(["homme","femme"]),peuple:names("peoples.json"),origine:names("social-origins.json"),
  ascendance:names("ancestries.json"),alignement:names("alignments.json")};

assert.equal(data.row_count,data.rows.length);
assert.deepEqual(data.columns.map(c=>c.key),["tag","famille","cle","regle","valeurs","idan"]);
assert.equal(new Set(data.rows.map(r=>r.tag)).size,data.rows.length,"un tag une fois");
for(const r of data.rows){
  assert.deepEqual(Object.keys(r),data.columns.map(c=>c.key),r.tag);
  assert.ok(["Genre","Peuple","Origine","Sang","Alignement"].includes(r.famille),r.tag+" : sa famille");
  assert.ok(VALUES[r.cle],r.tag+" : ce qu'il regarde");
  assert.ok(["parmi","hors","une","aucune"].includes(r.regle),r.tag+" : sa règle");
  if(r.regle==="une"||r.regle==="aucune") assert.deepEqual([r.cle,r.valeurs],["ascendance",[]],r.tag);
  else assert.ok(r.valeurs.length>0,r.tag+" : ses valeurs");
  for(const v of r.valeurs) assert.ok(VALUES[r.cle].has(v),r.tag+" : « "+v+" » existe");
  assert.ok(r.idan,r.tag+" : la règle d'Idan");
}
// Un suprémaciste par peuple (Idan, 2026-12-30 : « Le mercenaire doit être d'un peuple précis - > Donc 10 tags »).
assert.deepEqual(data.rows.filter(r=>r.tag.startsWith("Supremaciste_")).map(r=>r.valeurs[0]).sort(),[...VALUES.peuple].sort());

console.log("Tags de prérequis : "+data.rows.length+" tags, valeurs des tables du jeu — OK");
