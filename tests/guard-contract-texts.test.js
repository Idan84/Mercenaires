"use strict";
// node tests/guard-contract-texts.test.js
// Les textes des offres de garde du corps (Idan, 2026-12-30 : « 30 / 300 / 1:1 ça me semble parfait » ; « Faisons déjà
// les 1268 ») : une ligne par combinaison de tags des niveaux 2 à 6, dans l'ordre du script, titre et texte à leur
// longueur (Chatty les remplit).
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {build,buildPhrases,COLUMNS,PHRASE_COLUMNS}=require("../scripts/guard-contract-texts.js");

const ROOT=path.join(__dirname,"..");
const read=f=>require("../data/reference/"+f);
const data=read("guard-contract-texts.json"),phrases=read("guard-contract-phrases.json");
const reference={requirementTags:read("requirement-tags.json"),guardContractLevels:read("guard-contract-levels.json"),
  formulaConstants:read("formula-constants.json")};
const expected=build(reference,data.rows);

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
  // L'image : une image du jeu en webp, sans accents ni espaces dans son chemin (Hostinger) ; vide en attendant.
  if(r.image){
    assert.match(r.image,/^assets\/[a-z0-9_\/-]+\.webp$/i,r.code+" : l'image");
    assert.ok(fs.existsSync(path.join(ROOT,"prototype-web",r.image)),r.code+" : "+r.image+" existe");
  }
}
// Les phrases des niveaux 7 à 10 : une par tag physique, mental ou spécial, 60 caractères au plus.
assert.deepEqual(phrases.columns.map(c=>c.key),PHRASE_COLUMNS.map(c=>c.key));
assert.deepEqual(phrases.rows.map(r=>r.tag),buildPhrases(reference,phrases.rows).rows.map(r=>r.tag));
assert.equal(phrases.rows.length,22);
assert.equal(phrases.row_count,phrases.rows.length);
for(const r of phrases.rows) assert.ok(length(r.phrase)<=60,r.tag+" : phrase de 60 caractères au plus ("+length(r.phrase)+")");
const catalog=fs.readFileSync(path.join(ROOT,"data","reference","CATALOG.md"),"utf8");
assert.match(catalog,/\| guard-contract-texts\.json \| 1268 \|/);
assert.match(catalog,/\| guard-contract-phrases\.json \| 22 \|/);
assert.match(catalog,/\| guard-contract-levels\.json \| 10 \|/);
const written=data.rows.filter(r=>r.texte).length;
console.log("Textes des offres de garde du corps : "+data.rows.length+" combinaisons, "+written+" écrites — OK");
