"use strict";
// node tests/guard-contract-texts.test.js
// Les textes des offres de garde du corps (Idan, 2026-12-30 : « 30 / 300 / 1:1 ça me semble parfait » ; « Faisons déjà
// les 1268 ») : une ligne par combinaison de tags des niveaux 2 à 6, dans l'ordre du script, titre et texte à leur
// longueur (Chatty les remplit).
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {build,COLUMNS}=require("../scripts/guard-contract-texts.js");

const ROOT=path.join(__dirname,"..");
const data=require("../data/reference/guard-contract-texts.json");
const tags=require("../data/reference/requirement-tags.json").rows;
const expected=build(tags,data.rows);

assert.deepEqual(data.columns.map(c=>c.key),COLUMNS.map(c=>c.key));
assert.equal(data.row_count,data.rows.length);
assert.deepEqual(data.rows.map(r=>[r.code,r.niveau,r.genre,r.prejuge,r.tag]),expected.rows.map(r=>[r.code,r.niveau,r.genre,r.prejuge,r.tag]),
  "les combinaisons des tags : relancer node scripts/guard-contract-texts.js si les tags changent");
// 2 genres, 26 préjugés, 22 tags physiques, mentaux ou spéciaux.
const perLevel=n=>data.rows.filter(r=>r.niveau===n).length;
assert.deepEqual([2,3,4,5,6].map(perLevel),[2,26,52,44,1144]);
assert.equal(data.rows.length,1268);
const length=s=>[...String(s)].length;
for(const r of data.rows){
  assert.deepEqual(Object.keys(r),COLUMNS.map(c=>c.key),r.code);
  assert.ok(length(r.titre)<=30,r.code+" : titre de 30 caractères au plus ("+length(r.titre)+")");
  assert.ok(length(r.texte)<=300,r.code+" : texte de 300 caractères au plus ("+length(r.texte)+")");
  assert.equal(Boolean(r.titre),Boolean(r.texte),r.code+" : un titre et un texte, ou ni l'un ni l'autre");
}
assert.match(fs.readFileSync(path.join(ROOT,"data","reference","CATALOG.md"),"utf8"),/\| guard-contract-texts\.json \| 1268 \|/);
const written=data.rows.filter(r=>r.texte).length;
console.log("Textes des offres de garde du corps : "+data.rows.length+" combinaisons, "+written+" écrites — OK");
