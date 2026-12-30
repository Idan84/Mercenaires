"use strict";

// Les constantes de formula-constants.json, lues d'une seule façon (inventaire d'uniformisation, A15) :
// game-core/reference-tables.js. Personne d'autre ne relit la table, et chaque page la charge avant le cœur.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const Tables=require("../game-core/reference-tables.js");

const ROOT=path.join(__dirname,"..");
const SOURCE=path.join("game-core","reference-tables.js");
function files(dir,ext){
  return fs.readdirSync(path.join(ROOT,dir),{withFileTypes:true}).flatMap(e=>{
    const rel=path.join(dir,e.name);
    if(e.isDirectory()) return e.name==="vendor"||e.name==="node_modules"?[]:files(rel,ext);
    return ext.test(e.name)?[rel]:[];
  });
}

// Une copie : la table des constantes parcourue (find, map) hors de reference-tables.js.
const COPY=/formulaConstants[^;\n]*\.(?:find|map)\(/;
const found=[];
for(const file of [...files("game-core",/\.js$/),...files("prototype-web",/\.(js|html)$/)]){
  if(file===SOURCE) continue;
  fs.readFileSync(path.join(ROOT,file),"utf8").split("\n").forEach((line,i)=>{
    if(COPY.test(line)) found.push(`${file}:${i+1} ${line.trim().slice(0,120)}`);
  });
}
assert.deepEqual(found,[],"les constantes se lisent dans MercenairesTables (game-core/reference-tables.js)");
assert.ok(COPY.test(`const value=Number((reference?.formulaConstants?.rows||[]).find(r=>r.code===code)?.valeur);`));
assert.ok(COPY.test(`const constants=new Map(rows(reference?.formulaConstants).map(r=>[r.code,Number(r.valeur)]));`));

// La lecture : la valeur de la ligne, le secours si elle manque, n'est pas un nombre ou si la table manque.
const reference={formulaConstants:{rows:[{code:"a",valeur:"2.5"},{code:"zero",valeur:0},{code:"texte",valeur:"abc"},
  {code:"a",valeur:9}]}};
assert.equal(Tables.constant(reference,"a",1),2.5,"la première ligne du code");
assert.equal(Tables.constant(reference,"zero",1),0,"zéro est une valeur");
assert.equal(Tables.constant(reference,"texte",1),1);
assert.equal(Tables.constant(reference,"absente",7),7);
assert.equal(Tables.constant(reference,"absente"),undefined);
assert.equal(Tables.constant(null,"a",3),3);
assert.equal(Tables.constant({formulaConstants:[{code:"a",valeur:4}]},"a",3),4,"une table déjà en liste");
const constant=Tables.constants(reference);
assert.equal(constant("a",1),2.5);
// Lue à chaque appel : une table modifiée après coup se lit telle qu'elle est.
reference.formulaConstants.rows[0].valeur=6;
assert.equal(constant("a",1),6);

// Les pages chargent reference-tables.js avant tout autre fichier du cœur.
for(const page of ["prototype-web/index.html","prototype-web/design/index.html","prototype-web/design/graph/index.html"]){
  const html=fs.readFileSync(path.join(ROOT,page),"utf8");
  const first=html.indexOf('<script src="/core/'),tables=html.indexOf('<script src="/core/reference-tables.js">');
  assert.ok(tables>=0&&tables===first,`${page} : reference-tables.js en premier`);
}

console.log("Les constantes : une seule lecture (reference-tables.js) — OK");
