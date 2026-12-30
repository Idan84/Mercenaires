"use strict";
// node tests/guard-contract-texts.test.js
// Les textes des offres de garde du corps (Idan, 2026-12-30 : « 30 / 300 / 1:1 ça me semble parfait » ; « Faisons déjà
// les 1268 » ; « un systeme de description alternatives ») : une ligne par combinaison de tags des niveaux 1 à 6, dans
// l'ordre du script, puis ses variantes juste après (2, 3…) ; titre et texte à leur longueur (Chatty les remplit).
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
assert.deepEqual(data.rows.map(r=>r.image),expected.rows.map(r=>r.image),"le script conserve l’image de chaque variante");
assert.deepEqual(data.rows.map(r=>[r.code,r.variante,r.niveau,r.genre,r.prejuge,r.tag]),
  expected.rows.map(r=>[r.code,r.variante,r.niveau,r.genre,r.prejuge,r.tag]),
  "les combinaisons des tags, chacune suivie de ses variantes 2, 3… : relancer node scripts/guard-contract-texts.js");
// Une combinaison par code (aucun tag au niveau 1 ; 2 genres, 26 préjugés, 22 tags physiques, mentaux ou spéciaux).
const combos=data.rows.filter(r=>r.variante===1);
const perLevel=n=>combos.filter(r=>r.niveau===n).length;
assert.deepEqual([1,2,3,4,5,6].map(perLevel),[1,2,26,52,44,1144]);
assert.equal(combos.length,1269);
assert.equal(new Set(data.rows.map(r=>r.code)).size,combos.length,"les variantes suivent leur combinaison");
const length=s=>[...String(s)].length;
for(const r of data.rows){
  assert.deepEqual(Object.keys(r),COLUMNS.map(c=>c.key),r.code);
  assert.ok(length(r.titre)<=30,r.code+" : titre de 30 caractères au plus ("+length(r.titre)+")");
  assert.ok(length(r.texte)<=300,r.code+" : texte de 300 caractères au plus ("+length(r.texte)+")");
  assert.equal(Boolean(r.titre),Boolean(r.texte),r.code+" : un titre et un texte, ou ni l'un ni l'autre");
  // Seul le lot déposé par FTP échappe au contrôle de présence dans le dépôt.
  if(r.image.startsWith("media/")){
    assert.match(r.image,/^media\/gardes\/gdc-(?!0000)\d{4}\.webp$/,r.code+" / "+r.variante+" : l'image sur Hostinger");
  }else if(r.image){
    assert.match(r.image,/^assets\/[a-z0-9_\/-]+\.webp$/i,r.code+" : l'image");
    assert.ok(fs.existsSync(path.join(ROOT,"prototype-web",r.image)),r.code+" : "+r.image+" existe");
  }
}
// Les phrases des niveaux 7 à 10 : une par tag physique, mental ou spécial, puis ses variantes juste après (« on peut
// faire des variantes ? ») ; 60 caractères au plus.
assert.deepEqual(phrases.columns.map(c=>c.key),PHRASE_COLUMNS.map(c=>c.key));
assert.deepEqual(phrases.rows.map(r=>[r.tag,r.variante]),buildPhrases(reference,phrases.rows).rows.map(r=>[r.tag,r.variante]),
  "chaque tag suivi de ses variantes 2, 3… : relancer node scripts/guard-contract-texts.js");
assert.equal(phrases.rows.filter(r=>r.variante===1).length,22);
assert.equal(phrases.row_count,phrases.rows.length);
{
  const first=phrases.rows.filter(r=>r.tag===phrases.rows[0].tag);
  const extra={...first[0],variante:first.length+5,phrase:"Et costaud."};
  const again=buildPhrases(reference,[...phrases.rows,extra]).rows.filter(r=>r.tag===extra.tag);
  assert.deepEqual(again,[...first,{...extra,variante:first.length+1}],"les variantes de phrase sont gardées et renumérotées");
}
for(const r of phrases.rows) assert.ok(length(r.phrase)<=60,r.tag+" : phrase de 60 caractères au plus ("+length(r.phrase)+")");
const catalog=fs.readFileSync(path.join(ROOT,"data","reference","CATALOG.md"),"utf8");
assert.match(catalog,new RegExp(`\\| guard-contract-texts\\.json \\| ${data.row_count} \\|`),"CATALOG : le nombre de lignes");
assert.match(catalog,new RegExp(`\\| guard-contract-phrases\\.json \\| ${phrases.row_count} \\|`),"CATALOG : le nombre de phrases");
assert.match(catalog,/\| guard-contract-levels\.json \| 10 \|/);
// Une variante de plus : gardée par le script, renumérotée à sa place.
{
  const first=data.rows.filter(r=>r.code===data.rows[0].code);
  const extra={...first[0],variante:first.length+7,titre:"Un autre",texte:"Une autre histoire."};
  const again=build(reference,[...data.rows,extra]).rows.filter(r=>r.code===extra.code);
  assert.deepEqual(again,[...first,{...extra,variante:first.length+1}]);
  const old=build(reference,[{code:"g2-sexiste",titre:"Le baron",texte:"Il veut un homme."}]).rows.find(r=>r.code==="g2-sexiste");
  assert.deepEqual([old.variante,old.texte],[1,"Il veut un homme."],"une ligne d'avant les variantes est la première");
}
const written=data.rows.filter(r=>r.texte).length;
console.log("Textes des offres de garde du corps : "+combos.length+" combinaisons, "+(data.rows.length-combos.length)+" variantes de plus, "
  +written+" écrits — OK");
