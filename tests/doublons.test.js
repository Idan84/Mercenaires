"use strict";

// Le cliquet des doublons (scripts/doublons.js ; Idan, 2026-12-27 : « On peut faire un test ou quelque chose pour que quand
// tu codes un bout de truc, on vérifie si ça existe deja ? que ce soit en CSS ou en fonction ? ») : une fonction globale
// déclarée deux fois, un bloc de code recopié, une règle CSS recopiée, un texte en dur recopié ou déjà dans les données.
// Les doublons d'aujourd'hui sont dans tests/doublons-connus.json ; le test échoue sur un nouveau.
const assert=require("node:assert/strict");
const D=require("../scripts/doublons.js");

// Le détecteur lui-même : les commentaires et les blancs ne comptent pas ; un gabarit garde son code.
assert.deepEqual(D.tokens("a = b; // x\n/* y */ c(`t${d}`)").map(t=>t.t),["a","=","b",";","c","(","`t${d}`",")"]);
assert.deepEqual(D.tokens("x\n\ny").map(t=>t.line),[1,3]);
// Le cliquet : connu, rien à dire ; une copie de plus, ou un bloc surtout inconnu, est nouveau.
const known={fonctions:{f:2},js:["a","b"],css:{c:2},textes:{t:2}};
assert.deepEqual(D.nouveaux([{famille:"fonctions",cle:"f",ou:[1,2]},{famille:"js",fenetres:["a","b","z"]},{famille:"css",cle:"c",nombre:2},
  {famille:"textes",cle:"t",nombre:2}],known),[]);
assert.equal(D.nouveaux([{famille:"fonctions",cle:"g",ou:[1,2]}],known).length,1,"une fonction de plus déclarée deux fois");
assert.equal(D.nouveaux([{famille:"js",fenetres:["a","x","y","z"]}],known).length,1,"un bloc surtout nouveau");
assert.equal(D.nouveaux([{famille:"css",cle:"c",nombre:3}],known).length,1,"une copie de plus");

const found=D.analyse(),fresh=D.nouveaux(found);
if(fresh.length){
  console.error(D.texte(fresh));
  console.error("\nNouveau doublon : réutiliser ce qui existe. S'il est voulu, l'accepter : node scripts/doublons.js --maj.");
}
assert.equal(fresh.length,0,"aucun nouveau doublon");

console.log(`Doublons : aucun nouveau (${found.length} connus) — OK`);
