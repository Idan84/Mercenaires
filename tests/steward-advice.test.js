"use strict";

// Le conseil de l'intendant (Idan, 2026-12-20 ; game-core/steward-advice.js) : la valeur d'un choix (moyenne de ses
// valeurs, une liste de salles comptant pour une), le rang dans la compagnie, note = rang × valeur ; et son branchement
// sur la fiche (prototype-web/full-sheet-ui.js, ficheConseilCamp ; textes : character-sheet-copy.json, camp.conseil).
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const Advice=require("../game-core/steward-advice.js");
const ROOT=path.resolve(__dirname,"..");
const read=f=>fs.readFileSync(path.join(ROOT,f),"utf8");

// 1. La valeur : la moyenne, chaque valeur comptant pareil ; une liste dans la liste compte pour une (sa moyenne) ; une
// liste vide ne compte pas ; rien : 0.
assert.equal(Advice.adviceValue([40,60]),50);
assert.equal(Advice.adviceValue(70),70);
// Le Doctore : ses salles (Résistance physique 74, Force 80, Endurance 68 : 74), sa Transmission 30, son Charisme 50.
assert.equal(Advice.adviceValue([[74,80,68],30,50]),(74+30+50)/3);
assert.equal(Advice.adviceValue([[],30,50]),40,"un bâtiment sans salle construite ne compte pas");
assert.equal(Advice.adviceValue([]),0);
assert.equal(Advice.adviceValue([null,"x",20]),10,"une valeur illisible vaut 0");

// 2. Le rang : la part des camarades qu'il dépasse, égalité pour moitié ; seul : 0,5.
assert.equal(Advice.rankAmong(50,[10,20,60,70]),0.5);
assert.equal(Advice.rankAmong(50,[50,40]),0.75);
assert.equal(Advice.rankAmong(50,[]),0.5);
assert.equal(Advice.rankAmong(90,[10,20]),1);

// 3. Le meilleur choix : note = rang × valeur (l'exemple de Celandor : Doctore 0,9 × 74, bûcheron 0,6 × 80, Palais 0,95 × 40).
const camarades=(n,f)=>Array.from({length:n},(_,i)=>f(i));
const choix=[
  {key:"corvee:lumber",own:[80],others:camarades(10,i=>[i<6?70:90])},
  {key:"poste:doctore",own:[74],others:camarades(10,i=>[i<9?60:80])},
  {key:"corvee:palace",own:[40],others:camarades(20,i=>[i<19?30:50])}
];
const best=Advice.bestAdvice(choix);
assert.equal(best.key,"poste:doctore");
assert.equal(best.rank,0.9);
assert.equal(best.value,74);
assert.ok(Math.abs(best.score-66.6)<1e-9);
// Une grosse valeur dans la moyenne ne passe pas devant un vrai talent ; un premier avec une valeur faible non plus.
assert.equal(Advice.bestAdvice([{key:"fort",own:[90],others:[[95],[85]]},{key:"talent",own:[60],others:[[20],[30]]}]).key,"talent");
assert.equal(Advice.bestAdvice([{key:"faible",own:[10],others:[[5],[2]]},{key:"bon",own:[70],others:[[60],[80]]}]).key,"bon");
// À égalité de note : la plus haute valeur, puis l'ordre des choix.
assert.equal(Advice.bestAdvice([{key:"a",own:[40],others:[]},{key:"b",own:[40],others:[]}]).key,"a");
assert.equal(Advice.bestAdvice([{key:"a",own:[40],others:[[40]]},{key:"b",own:[80],others:[[90],[70],[80],[80]]}]).key,"b");
assert.equal(Advice.bestAdvice([]),null);
// Ce que la fiche garde sur un choix (sa phrase) revient avec lui.
assert.equal(Advice.bestAdvice([{key:"x",own:[1],others:[],texte:"t"}]).texte,"t");

// 4. La fiche : le module est chargé, le conseil est dans les faits du Camp, avec un intendant nommé, ni pour lui ni pour le
// capitaine ; toutes les valeurs des formules (Transmission et Charisme des maîtres, salles construites, réputation au
// Palais) ; les choix du menu Discuter.
assert.match(read("prototype-web/index.html"),/<script src="\/core\/steward\.js"><\/script>\n  <script src="\/core\/steward-advice\.js"><\/script>/);
const ui=read("prototype-web/full-sheet-ui.js");
assert.match(ui,/camp:ficheCamp\(c\)/);
assert.match(ui,/conseil:ficheConseilCamp\(c\)/);
assert.match(ui,/if\(!copy\|\|!intendant\|\|c\.id===company\.captainId\|\|typeof MercenairesStewardAdvice==="undefined"\) return null;/);
// L'intendant lui-même (Idan, 2027-01-02 : « on doit voir une ligne avec l'explication sur la fiche de l'intendant ») :
// à la place du conseil, sa Détection des objets, Intendance ÷ steward.detection.divisor %, sans parler de tier.
assert.match(ui,/if\(intendant&&intendant===c\) return ficheDetectionCamp\(c\);/);
{
  const src=ui.slice(ui.indexOf("function ficheDetectionCamp(c){"));
  const fn=src.slice(0,src.indexOf("\n}\n")+2);
  const copyAll=JSON.parse(read("data/reference/character-sheet-copy.json"));
  const constants=JSON.parse(read("data/reference/formula-constants.json"));
  const Dialogue=require("../game-core/recruit-dialogue.js");
  const ctx={game:{referenceData:{characterSheetCopy:copyAll,formulaConstants:constants}},
    MercenairesTables:require("../game-core/reference-tables.js"),shareText:v=>Dialogue.shareText(v),
    ficheFill:(c,t,v)=>Dialogue.fillFor(c,t,v)};
  const detection=new Function(...Object.keys(ctx),fn+"\nreturn ficheDetectionCamp;")(...Object.values(ctx));
  const ligne=detection({gender:"Homme",sex:"Homme",skills:{camp:{Intendance:30}}});
  assert.equal(ligne.titre,"Détection des objets");
  assert.equal(ligne.texte,"Au retour d’une mission où il part, chaque objet du coffre a 3\u00a0% de chances d’être de meilleure qualité.");
  assert.match(detection({skills:{camp:{Intendance:35}}}).texte,/ 3,5\u00a0% /);
  assert.doesNotMatch(ligne.texte,/tier/i,"le joueur ne voit jamais le tier");
}
assert.match(ui,/:m=>\[s\(m\),t\(m\),v\("Charisme"\)\(m\)\];/,"un maître : ses salles, sa Transmission, son Charisme");
assert.match(ui,/ajoute\(x\.cle,m=>\[v\("Charisme"\)\(m\),100\*\(Number\(r\?\.reputationLevel\?\.\(m\)\)\|\|1\)\/max\],copy\.palace\)/);
// Le Labo et l'empoisonnement (Idan, 2027-01-01) : Alchimie et Artisanat ; Intelligence et Alchimie montrée.
// Le Labo : son métier, l'Alchimie, comme un atelier (camp-buildings.json, metier) : Alchimie et Artisanat.
assert.match(ui,/else if\(course&&campWorkRules\(course\)\?\.metier\) ajoute\(x\.cle,m=>\[v\(campWorkRules\(course\)\.metier\.competence\)\(m\),v\("Artisanat"\)\(m\)\],copy\[course\]\);/);
assert.equal(JSON.parse(read("data/reference/camp-buildings.json")).rows.find(r=>r.code==="alchemy_lab").metier.competence,"Alchimie");
assert.match(ui,/ajoute\(x\.cle,m=>\[v\("Intelligence"\)\(m\),shownSkillValue\(m,"craft","Alchimie"\)\|\|0\],copy\.aptitude,/);
for(const f of ["fichePostesLibres(c)","ficheCorvees(c)","ficheApprendre(c)","ficheSorts(c)","ficheProfesseurs(c)"]) assert.ok(ui.includes(f),f);
assert.match(ui,/const best=MercenairesStewardAdvice\.bestAdvice\(choix\);/);

// 5. Les textes : un titre, une phrase par sorte de choix, le nom de chaque poste (un titre, au masculin pour tous).
const conseil=JSON.parse(read("data/reference/character-sheet-copy.json")).camp.conseil;
assert.equal(conseil.titre,"Conseil {de_intendant}");
// « de » élidé devant une voyelle ou un h (« Conseil d’Eluniel », « Conseil de Krogar »).
const de=require("../prototype-web/full-sheet-view.js").ficheDe;
assert.match(ui,/de_intendant:FICHE_VIEW\.ficheDe\(/);
assert.equal(de("Krogar"),"de Krogar");
assert.equal(de("Eluniel"),"d’Eluniel");
assert.equal(de("Éowyn"),"d’Éowyn");
assert.equal(de("Halbrand"),"d’Halbrand");
assert.equal(conseil.poste,"{prenom} ferait {un bon|une bonne} {poste}.");
for(const k of ["lumber","mine","palace","sort","perfectionner","aptitude","monture","professeur"]) assert.match(conseil[k],/^\{prenom\} /,k);
// Le nom du poste dans la phrase : la table des postes (camp-posts.js, forme « ligne »), accordée.
const Posts=require("../game-core/camp-posts.js");
assert.equal(conseil.postes,undefined);
for(const key of ["lieutenant","steward","medic",...Posts.POSTS.map(P=>P.key)]) assert.ok(Posts.postName(key,null,"ligne"),"le nom du poste "+key);
assert.equal(Posts.postName("steward",{sex:"F"},"ligne"),"intendante");

console.log("steward-advice.test.js : OK");
