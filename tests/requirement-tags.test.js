"use strict";
// node tests/requirement-tags.test.js
// Les tags de prérequis (Idan, 2026-12-30 ; data/reference/requirement-tags.json) : chaque valeur existe dans les tables du
// jeu (peuples, origines sociales, ascendances, alignements, caractéristiques, compétences, armures, écoles de magie), et
// chaque tag est unique.
const assert=require("node:assert/strict");
const read=f=>require("../data/reference/"+f);
const data=read("requirement-tags.json");
const names=f=>new Set(read(f).rows.map(r=>r.nom));
const VALUES={sexe:new Set(["homme","femme"]),peuple:names("peoples.json"),origine:names("social-origins.json"),
  ascendance:names("ancestries.json"),alignement:names("alignments.json"),caracteristique:names("characteristics.json"),
  competence:names("skills.json"),soin:names("skills.json"),armure:new Set(read("base-armors.json").rows.map(r=>r.type_armure)),
  sorts:new Set(read("spells.json").rows.map(r=>r.ecole))};
// Les règles (Idan, 2026-12-30 : « 25 x Niveau du contrat », N le niveau du contrat).
const RULES=["parmi","hors","une","aucune","seuil","sait_porter","au_moins_niveau","au_moins_demi_niveau","sort_ou_seuil"];

assert.equal(data.row_count,data.rows.length);
assert.deepEqual(data.columns.map(c=>c.key),["tag","famille","cle","regle","valeurs","idan"]);
assert.equal(new Set(data.rows.map(r=>r.tag)).size,data.rows.length,"un tag une fois");
for(const r of data.rows){
  assert.deepEqual(Object.keys(r),data.columns.map(c=>c.key),r.tag);
  assert.ok(["Genre","Peuple","Origine","Sang","Alignement","Physique","Mental","Spécial"].includes(r.famille),r.tag+" : sa famille");
  assert.ok(VALUES[r.cle],r.tag+" : ce qu'il regarde");
  assert.ok(RULES.includes(r.regle),r.tag+" : sa règle");
  if(r.regle==="une"||r.regle==="aucune") assert.deepEqual([r.cle,r.valeurs],["ascendance",[]],r.tag);
  else if(r.regle==="au_moins_niveau") assert.equal(r.cle,"sorts",r.tag+" : ses sorts, de toutes les écoles");
  else assert.ok(r.valeurs.length>0,r.tag+" : ses valeurs");
  for(const v of r.valeurs) assert.ok(VALUES[r.cle].has(v),r.tag+" : « "+v+" » existe");
  assert.ok(r.idan,r.tag+" : la règle d'Idan");
}
// Un suprémaciste par peuple (Idan, 2026-12-30 : « Le mercenaire doit être d'un peuple précis - > Donc 10 tags »).
assert.deepEqual(data.rows.filter(r=>r.tag.startsWith("Supremaciste_")).map(r=>r.valeurs[0]).sort(),[...VALUES.peuple].sort());

// Les catégories d'Idan (2026-12-30) : 2 genres, 26 préjugés, 12 physiques, 4 mentaux, 6 spéciaux.
const count=f=>data.rows.filter(f).length;
assert.deepEqual([count(r=>r.famille==="Genre"),count(r=>!["Genre","Physique","Mental","Spécial"].includes(r.famille)),
  count(r=>r.famille==="Physique"),count(r=>r.famille==="Mental"),count(r=>r.famille==="Spécial")],[2,26,12,4,6]);
console.log("Tags de prérequis : "+data.rows.length+" tags, valeurs des tables du jeu — OK");
