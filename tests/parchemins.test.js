"use strict";
// node tests/parchemins.test.js
// Le template des parchemins (Idan, 2026-12-26 : « un template avec des briques et des valeurs conditionnelles ») : les
// pages de data/reference/parchemins.json, le moteur prototype-web/parchemin-ui.js, le doc 23.
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const ROOT=path.join(__dirname,"..");
const data=require("../data/reference/parchemins.json");
const buildings=require("../data/reference/camp-buildings.json").rows;
const byCode=new Map(buildings.map(r=>[r.code,r]));

// Les données : toutes les colonnes, des lieux qui existent, un lieu dans une seule page.
assert.equal(data.row_count,data.rows.length);
for(const p of data.rows) assert.deepEqual(Object.keys(p),data.columns.map(c=>c.key),p.cle+" : toutes les colonnes");
const seen=new Map();
for(const p of data.rows){
  for(const code of p.pour){
    // Un lieu de camp-buildings.json, ou un lieu que l'écran donne (lieu : ses données, le Dortoir).
    assert.ok(byCode.has(code)||p.lieu,p.cle+" : "+code+" existe");
    assert.ok(!seen.has(code),code+" : une seule page");seen.set(code,p.cle);
  }
  for(const code of p.salles_de){
    assert.ok(byCode.has(code),p.cle+" : salles de "+code);
    assert.ok(!seen.has("salles:"+code),code+" : une seule page pour ses salles");seen.set("salles:"+code,p.cle);
  }
}

// Le moteur, avec des règles simulées : un bâtiment à deux salles, l'une bâtie.
const levels={ludus:2,ludus_force:1},classes={};
const rules={campBuildingRow:code=>byCode.get(code),campBuildingCodes:()=>buildings.map(r=>r.code),
  buildingLevel:(c,key)=>levels[key]||0,buildingWork:()=>null,campBuildingEffects:()=>({})};
const game={referenceData:{parchemins:data}};
const ctx=vm.createContext({game,campaignRules:()=>rules,esc:String,fmt:String,
  campBuildingEffectText:()=>"",campLevelTitle:()=>"Titre",levelSubtitle:(t,n,d)=>`<div class="stn">${t} ${n}${d&&d.length?" "+d:""}</div>`,
  buildingPost:code=>code==="ludus"?"doctore":null,currentSchoolDirector:()=>null,postNoun:()=>"Doctore",
  renderDirectorCard:({title})=>`<div class="carte">${title}</div>`,campPlansLabel:()=>({title:"Construire une salle",sub:"Plans"}),
  dormitoryRow:({title})=>`<button>${title}</button>`,campPlansWindow:()=>'<section class="fenetre"></section>',
  presenceTraining:code=>({button:"<button>À l’entraînement</button>",sheet:'<aside class="panneau"></aside>'}),
  campUpgradeRow:()=>'<div class="ameliorer"></div>'});
vm.runInContext(fs.readFileSync(path.join(ROOT,"prototype-web/parchemin-ui.js"),"utf8"),ctx);
const P=vm.runInContext("parcheminUi",ctx);

// Chaque brique des pages existe dans le moteur, et le doc 23 la décrit, comme chaque page.
const doc=fs.readFileSync(path.join(ROOT,"docs/design/23-parchemins.md"),"utf8");
// Les briques : celles du moteur et celles que les écrans y ajoutent (parcheminUi.brique("…") dans prototype-web/).
const web=path.join(ROOT,"prototype-web");
const known=new Set([...P.briques(),...fs.readdirSync(web).filter(f=>f.endsWith(".js"))
  .flatMap(f=>[...fs.readFileSync(path.join(web,f),"utf8").matchAll(/(?:parcheminUi\.brique|parcheminBrique)\("(\w+)"/g)].map(m=>m[1]))]);
// Une brique, ou un menu : une liste, ou {menu, classe, nom}.
const names=list=>list.flatMap(b=>typeof b==="string"?[b]:Array.isArray(b)?b:b.menu);
for(const p of data.rows){
  for(const b of [...names(p.briques),...names(p.avant),...(p.sous_titre?[p.sous_titre]:[])]) assert.ok(known.has(b),p.cle+" : la brique "+b+" existe");
  assert.match(doc,new RegExp("\\| `"+p.cle+"` \\|"),"doc 23 : la page "+p.cle);
}
for(const b of known) assert.match(doc,new RegExp("\\| `"+b+"` \\|"),"doc 23 : la brique "+b);

// La page d'un lieu : la sienne, ou celle des salles de son bâtiment ; sans page, rien.
assert.equal(P.pageOf("ludus").cle,"batiment_entrainement");
assert.equal(P.pageOf("ludus_force").cle,"salle_entrainement");
assert.equal(P.pageOf("alchemy_lab"),null);

// Le rendu : l'en-tête, les briques dans l'ordre, le menu, puis les panneaux et les fenêtres.
let html=P.render(P.pageOf("ludus"),{c:{},code:"ludus",plans:true});
assert.match(html,/^<aside class="dorm-sheet parchemin batiment-sheet">\s*<header><p class="titre-carte" tabindex="-1">Ludus<\/p><div class="stn">Titre 2<\/div><\/header>/);
assert.match(html,/<div class="carte">Doctore<\/div>\s*<nav class="batiment-menu" aria-label="Ludus"><button>Construire une salle<\/button><button>À l’entraînement<\/button><\/nav>\s*<div class="ameliorer"><\/div>\s*<\/aside><aside class="panneau"><\/aside><section class="fenetre"><\/section>$/,
  "maître, menu, amélioration ; le panneau puis la fenêtre");
// Les conditions : fenêtre fermée, pas de fenêtre ; sans poste, pas de maître ; tout bâti, plus de « Construire une salle ».
html=P.render(P.pageOf("watchtower"),{c:{},code:"watchtower",plans:false});
assert.match(html,/<div class="batiment-etat">À construire<\/div>/,"pas encore bâti : son état à la place du niveau");
assert.doesNotMatch(html,/class="carte"|fenetre|À l’entraînement/,"ni maître, ni fenêtre, ni élèves");
for(const r of buildings.filter(r=>r.requiert==="ludus")) levels[r.code]=1;
html=P.render(P.pageOf("ludus"),{c:{},code:"ludus",plans:true});
assert.doesNotMatch(html,/Construire une salle|fenetre/,"plus de salle à bâtir");
// Un menu vide disparaît : une salle pas encore bâtie n'a ni élèves ni menu.
levels.ludus_speed=0;
html=P.render(P.pageOf("ludus_speed"),{c:{},code:"ludus_speed"});
assert.doesNotMatch(html,/batiment-menu/);
assert.match(html,/<p class="batiment-phrase">« Le cochon est graissé/);
// Ce que fait le niveau (camp-buildings.json, effets_niveau) : ses variables, et une ligne vide si l'une vaut 0.
const effetsCtx=vm.createContext({game,campaignRules:()=>({...rules,campBuildingEffects:()=>effetsValeurs}),esc:String,fmt:String,
  campDays:n=>n+" jours",campLevelTitle:()=>"Titre",levelSubtitle:(t,n,d)=>`<div class="stn">${(d||[]).join("|")}</div>`,
  presenceTraining:()=>({button:"",sheet:""}),campUpgradeRow:()=>""});
let effetsValeurs={fatigueRelief:2,manaBonus:10};
vm.runInContext(fs.readFileSync(path.join(ROOT,"prototype-web/parchemin-ui.js"),"utf8"),effetsCtx);
const E=vm.runInContext("parcheminUi",effetsCtx);
levels.baths=2;
assert.match(E.render({classe:"x",briques:[]},{c:{},code:"baths"}),/<div class="stn">Fatigue réduite de 2 jours\|Mana récupéré par jour \+10 %<\/div>/);
effetsValeurs={fatigueRelief:2,manaBonus:0};
assert.match(E.render({classe:"x",briques:[]},{c:{},code:"baths"}),/<div class="stn">Fatigue réduite de 2 jours<\/div>/,"une variable à 0 : pas de ligne");
// Le titre de la page, s'il en a un : « Sauna » plutôt que « Le Sauna ».
levels.baths_sauna=1;
assert.match(E.render(E.pageOf("baths_sauna"),{c:{},code:"baths_sauna"}),/<p class="titre-carte" tabindex="-1">Sauna<\/p>/);
for(const r of buildings) for(const line of r.effets_niveau) for(const [,v] of line.matchAll(/\{(\w+)\}/g))
  assert.match(doc,new RegExp("\\| `\\{"+v+"\\}` \\|"),"doc 23 : la variable {"+v+"}");
// Un menu nommé ({menu, classe, nom}), les briques d'avant l'en-tête, les classes d'état de l'écran, le sous-titre de la page.
vm.runInContext('parcheminUi.brique("essai_avant",()=>"<i>avant</i>");parcheminUi.brique("essai_sous",()=>"<b>sous</b>");',ctx);
levels.ludus=2;
html=P.render({classe:"dorm-sheet parchemin x",avant:["essai_avant"],sous_titre:"essai_sous",briques:[{menu:["essai_avant"],classe:"magic-menu",nom:"Gestion"}]},
  {c:{},code:"ludus",classes:"is-folded"});
assert.match(html,/^<aside class="dorm-sheet parchemin x is-folded">\s*<i>avant<\/i>\s*<header><p class="titre-carte" tabindex="-1">Ludus<\/p><b>sous<\/b><\/header>\s*<nav class="magic-menu" aria-label="Gestion"><i>avant<\/i><\/nav>/);
// Les images de la brique « Améliorer » (camp-buildings.json, image_amelioration ; Idan84/Mercenaires#1103) existent.
for(const r of buildings) if(r.image_amelioration)
  assert.ok(fs.existsSync(path.join(ROOT,"prototype-web/assets/dormitory/icones",r.image_amelioration+".webp")),r.code+" : "+r.image_amelioration);
assert.equal(buildings.filter(r=>r.requiert==="magic_school").every(r=>r.image_amelioration==="upgrade-magic_room"),true,"le cristal commun des salles de l'École");
// « Assigner un professeur » : son icône, sans flèche.
assert.match(fs.readFileSync(path.join(ROOT,"prototype-web/magic-school-ui.js"),"utf8"),/icon:"professeur",title:"Assigner un professeur"/);
console.log("Template des parchemins : pages, briques, conditions, menus, panneaux et fenêtres OK");
