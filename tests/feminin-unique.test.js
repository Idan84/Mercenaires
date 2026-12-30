"use strict";

// Le féminin et les phrases d'un mercenaire, une seule source (inventaire d'uniformisation, A12 et C6) : isFemale et fillFor
// de game-core/recruit-dialogue.js. Aucun autre fichier du cœur ou de l'interface ne réécrit le test du sexe, et les
// fonctions qui remplissent une phrase pour un mercenaire passent par fillFor.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const Dialogue=require("../game-core/recruit-dialogue.js");

const ROOT=path.join(__dirname,"..");
const SOURCE=path.join("game-core","recruit-dialogue.js");

// Le sexe lu à la main : sex…startsWith("f"), m.sex==="femme" (ou "F"), /^f/i.test(m.sex), sex[0]==="f".
const REWRITES=[
  /\bsex\b[^;\n]*?\.startsWith\(\s*["'`][fF]["'`]/,
  /\.sexe?\b[^;\n]*?[!=]==?\s*["'`](?:[fF]|[fF]emme)["'`]/,
  /\/\^[fF][^/\n]*\/[a-z]*\.test\([^)\n]*\bsex\b/,
  /\bsex\b[^;\n]*?(?:\[0\]|\.charAt\(0\))\s*[!=]==?\s*["'`][fF]["'`]/
];
function files(dir){
  return fs.readdirSync(path.join(ROOT,dir),{withFileTypes:true}).flatMap(e=>{
    const rel=path.join(dir,e.name);
    if(e.isDirectory()) return e.name==="vendor"||e.name==="node_modules"?[]:files(rel);
    return /\.(js|html)$/.test(e.name)?[rel]:[];
  });
}
const found=[];
for(const file of [...files("game-core"),...files("prototype-web")]){
  if(file===SOURCE) continue;
  fs.readFileSync(path.join(ROOT,file),"utf8").split("\n").forEach((line,i)=>{
    if(REWRITES.some(re=>re.test(line))) found.push(`${file}:${i+1} ${line.trim().slice(0,120)}`);
  });
}
assert.deepEqual(found,[],"le test du sexe se lit dans MercenairesRecruitDialogue.isFemale");
// Le détecteur lui-même.
assert.ok(REWRITES[0].test(`const f=String(m?.sex||"").trim().toLowerCase().startsWith("f");`));
assert.ok(REWRITES[1].test(`const female=norm(m.sex)==="femme";`));
assert.ok(!REWRITES.some(re=>re.test(`const key=sex==="femme"?"prenoms_femme":"prenoms_homme";`)),"une valeur déjà normalisée");

// isFemale : les valeurs des données et du générateur (femme, Femme, F ; homme, Homme, M), ou rien.
for(const sex of ["femme","Femme","F"," femme "]) assert.equal(Dialogue.isFemale({sex}),true,sex);
for(const sex of ["homme","Homme","M","",null,undefined]) assert.equal(Dialogue.isFemale({sex}),false,String(sex));
assert.equal(Dialogue.isFemale(null),false);

// fillFor : le prénom, le nom et l'accord du mercenaire ; vars complète ou remplace ; une clé inconnue reste.
const brak={name:"Brak Durgan",sex:"homme"},zia={name:"Zia Vent",firstName:"Zia",sex:"Femme"};
const phrase="{Prenom} ({nom}) est {prêt|prête} : {il|elle} part demain.";
assert.equal(Dialogue.fillFor(brak,phrase),"Brak (Brak Durgan) est prêt : il part demain.");
assert.equal(Dialogue.fillFor(zia,phrase),"Zia (Zia Vent) est prête : elle part demain.");
assert.equal(Dialogue.fillFor(zia,"{prenom} demande {salaire} PO.",{salaire:64,prenom:"Zi"}),"Zi demande 64 PO.");
assert.equal(Dialogue.fillFor(brak,"{prenom} et {cible}"),"Brak et {cible}");
assert.equal(Dialogue.fillFor(null,"[{prenom}|{nom}] {Il|Elle}"),"[|] Il");
assert.equal(Dialogue.fillFor(zia,undefined),"");
// La même chose que fill avec les clés communes.
assert.equal(Dialogue.fillFor(zia,phrase),Dialogue.fill(phrase,{prenom:"Zia",nom:"Zia Vent"},true));

// Les fonctions de l'interface qui remplissent une phrase pour un mercenaire délèguent à fillFor.
const FILLS=[["medic-ui.js","medicFill"],["school-director-ui.js","directorFill"],["steward-ui.js","stewardFill"],
  ["dungeon-ui.js","dungeonFill"],["desertion-ui.js","desertionFill"],["salary-review-ui.js","salaryFill"],
  ["mutiny-ui.js","mutinyFill"],["lieutenant-ui.js","lieutenantFill"],["spell-study-ui.js","studyFill"],
  ["full-sheet-ui.js","ficheDiscussionFill"],["memorial-ui.js","memorialFill"],["day-news-ui.js","dayLine"]];
for(const [file,name] of FILLS){
  const src=fs.readFileSync(path.join(ROOT,"prototype-web",file),"utf8");
  const at=src.search(new RegExp(`(?:function ${name}\\(|const ${name}=)`));
  assert.ok(at>=0,`${file} : ${name}`);
  assert.match(src.slice(at,at+400).split(/\n(?=\S)/)[0],/MercenairesRecruitDialogue\.fillFor\(/,`${file} : ${name} passe par fillFor`);
}

console.log("Le féminin et les phrases d’un mercenaire : une seule source (isFemale, fillFor) — OK");
