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
  dormitoryRow:({title,disabled})=>`<button${disabled?" disabled":""}>${title}</button>`,campPlansWindow:()=>'<section class="fenetre"></section>',
  presenceTraining:code=>({button:"<button>À l’entraînement</button>",sheet:'<aside class="panneau"></aside>'}),
  presenceTrainingText:row=>row?.entraine?"On y apprend.":"",schoolStudents:()=>[],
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
// Puis l'Académie, le Labo, la Grange, le Palais (Idan, 2026-12-26 : « comme le Ludus ») et le Cachot ; pas encore la
// Cabane, la Guilde ni la Cave.
for(const code of ["survival_academy","alchemy_lab","pleasure_palace"]) assert.equal(P.pageOf(code).cle,"batiment_entrainement",code);
for(const code of ["survival_fire","blade_dual","pleasure_backroom"]) assert.equal(P.pageOf(code).cle,"salle_entrainement",code);
// La Grange a ses pages (Idan, 2026-12-26 : la bibliothèque des montures ; barn-ui.js) : le hall, puis ses salles.
assert.equal(P.pageOf("trainer_barn").cle,"grange");
for(const code of ["trainer_stables","trainer_kennel","trainer_aviary","trainer_pit"]) assert.equal(P.pageOf(code).cle,"salle_grange",code);
assert.equal(P.pageOf("dungeon").cle,"cachot");
// La Cabane et la Guilde au template (Idan, 2026-12-30), au Village ; la Cave, pas encore.
for(const code of ["lumber_camp","miners_guild"]) assert.equal(P.pageOf(code).cle,"batiment_entrainement",code);
assert.equal(P.pageOf("cellar"),null);
// Le Labo d’alchimie y passe aussi (Idan, 2026-12-30 : « Tu peux déplacer le labo d’alchimie dans le village »).
// Puis les sept ateliers (Idan, 2026-12-30 : « ajouter les pages Ebeniste / Forgeron / Pyrotechnicien / Couturier /
// Enchanteur/ Bijoutier / Tanneur ») : la page atelier ; au niveau 1 dès le début. Ceux qui ont un métier (Idan,
// 2026-12-30 : « L'atelier a 10 niveaux » ; « Le prix des 10 niveaux : parfait ») : 10 niveaux au prix de la Cabane ;
// l'Enchanteur aussi depuis qu'il a son métier (Idan, 2027-01-01). Les sept ont leur page (Idan, 2026-12-30 : « je te laisse faire
// les pages en mode premaquette ») : ceux qui y travaillent (« À l’atelier ») et l'amélioration, comme la Cabane.
const ATELIERS=["cabinetmaker","blacksmith","pyrotechnist","tailor","enchanter","jeweler","tanner"];
assert.deepEqual([P.pageOf("village").cle,P.pageOf("village").tableau],["village",["lumber_camp","miners_guild","alchemy_lab",...ATELIERS]]);
assert.deepEqual(ATELIERS.map(code=>byCode.get(code).nom),["Ébéniste","Forgeron","Pyrotechnicien","Couturier","Enchanteur","Bijoutier","Tanneur"]);
for(const code of ATELIERS){
  const row=byCode.get(code);
  assert.equal(P.pageOf(code).cle,row.metier?"atelier_metier":"atelier",code);
  assert.deepEqual([row.niveau_depart,row.niveaux,row.prix_base,row.requiert,row.lieu],
    row.metier?[null,10,byCode.get("lumber_camp").prix_base,null,null]:[1,1,null,null,null],code);
}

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
// Rien sous le nom (Idan, 2026-12-27 : « Sous le titre, on retire toutes les descriptions ») : la phrase du lieu reste
// à la Construction ; aucune page n'a plus de brique de description.
assert.doesNotMatch(html,/batiment-phrase|Le cochon est graissé/);
for(const page of data.rows) assert.ok(!JSON.stringify(page.briques||[]).match(/"(phrase|description_salle)"/),page.nom||page.id);
// L'Enchanteur a maintenant son métier (Idan, 2027-01-01) : la page des ateliers ; plus de page sans métier.
assert.equal(data.rows.some(page=>page.cle==="atelier"),false);
// Un atelier de métier : son titre et son niveau, puis l'amélioration (« À l’atelier » vient de lumber-ui.js).
levels.blacksmith=1;
assert.match(P.render(P.pageOf("blacksmith"),{c:{},code:"blacksmith"}),
  /^<aside class="dorm-sheet parchemin batiment-sheet">\s*<header><p class="titre-carte" tabindex="-1">Forgeron<\/p><div class="stn">Titre 1<\/div><\/header>\s*<div class="ameliorer"><\/div>\s*<\/aside>$/);
// Un hall où l'on n'apprend rien et où personne n'est (la Grange) : pas d'« À l'entraînement » ; l'Académie, si.
levels.trainer_barn=1;levels.survival_academy=1;
assert.doesNotMatch(P.render(P.pageOf("trainer_barn"),{c:{},code:"trainer_barn"}),/À l’entraînement/,"le hall de la Grange");
assert.match(P.render(P.pageOf("survival_academy"),{c:{},code:"survival_academy"}),/À l’entraînement/,"l'Académie apprend les Boucliers");
// Ceux qui travaillent au Palais (lumber-ui.js) et les prisonniers du Cachot (dungeon-ui.js) : le module des
// mercenaires présents ; la discussion approfondie, grisée.
Object.assign(game.referenceData,{palaceDialogue:require("../data/reference/palace-dialogue.json"),dungeonDialogue:require("../data/reference/dungeon-dialogue.json")});
Object.assign(rules,{palaceWorkers:{HALL:"pleasure_palace",slots:()=>2,entriesOf:()=>[{id:"a",startDay:5}]},
  dungeonRules:{HALL:"dungeon",cells:()=>3,prisoners:()=>[{id:"p",name:"Bram"}],daysIn:()=>2}});
Object.assign(ctx,{presenceButton:(key,title,sub)=>`<button data-presence-open="${key}">${title} · ${sub}</button>`,
  presenceSheet:(key,{title,places,cards,empty})=>`<aside class="presence">${title} ${places.used}/${places.total} ${cards.join("")||empty}</aside>`,
  presenceCard:(m,{detail})=>`<div class="carte-m">${m.name} ${detail}</div>`,
  campPresence:{open:null,page:0,pick:null},MercenairesRecruitDialogue:require("../game-core/recruit-dialogue.js")});
for(const f of ["lumber-ui.js","dungeon-ui.js"]) vm.runInContext(fs.readFileSync(path.join(ROOT,"prototype-web",f),"utf8"),ctx);
const campagne={day:4,company:{roster:[{id:"a",name:"Aldo"}]}};
levels.pleasure_palace=1;levels.dungeon=1;
html=P.render(P.pageOf("pleasure_palace"),{c:campagne,code:"pleasure_palace"});
assert.match(html,/<button data-presence-open="work:pleasure_palace">Au Palais · 1 mercenaire<\/button>/,"ceux qui travaillent au Palais");
// Chaque carte a sa croix pour le retirer (lumber-ui.js, campWorkPresence).
assert.match(html,/<aside class="presence">Au Palais 1\/2 <div class="presence-slot"><div class="carte-m">Aldo dès demain<\/div>\s*<button type="button" class="presence-retirer" data-course="palace" data-work-withdraw="a"[^>]*>×<\/button><\/div><\/aside>/);
assert.doesNotMatch(html,/À l’entraînement/,"le hall du Palais n'apprend rien");
html=P.render(P.pageOf("dungeon"),{c:campagne,code:"dungeon"});
assert.match(html,/<nav class="batiment-menu" aria-label="Le Cachot"><button data-presence-open="dungeon">Au cachot · 1 mercenaire<\/button><button disabled>Avoir une discussion approfondie<\/button><\/nav>/,
  "le Cachot : les prisonniers, puis la discussion grisée");
assert.match(html,/<aside class="presence">Au cachot 1\/3 <div class="carte-m">Bram depuis 2 jours<\/div><\/aside>/);
levels.dungeon=0;
assert.doesNotMatch(P.render(P.pageOf("dungeon"),{c:campagne,code:"dungeon"}),/batiment-menu/,"pas encore bâti : ni prisonniers ni discussion");

// Ce que fait le niveau (camp-buildings.json, effets_niveau) : jamais sous le nom (Idan, 2026-12-27) ; ses variables, hors
// du parchemin (ligne d'état des salles, journal du matin), et pas de ligne si l'une vaut 0.
const effetsCtx=vm.createContext({game,campaignRules:()=>({...rules,campBuildingEffects:()=>effetsValeurs}),esc:String,fmt:String,
  campDays:n=>n+" jours",campLevelTitle:()=>"Titre",levelSubtitle:(t,n,d)=>`<div class="stn">${(d||[]).join("|")}</div>`,
  presenceTraining:()=>({button:"",sheet:""}),presenceTrainingText:()=>"",schoolStudents:()=>[],campUpgradeRow:()=>""});
let effetsValeurs={fatigueRelief:2,manaBonus:10};
vm.runInContext(fs.readFileSync(path.join(ROOT,"prototype-web/parchemin-ui.js"),"utf8"),effetsCtx);
const E=vm.runInContext("parcheminUi",effetsCtx);
levels.baths=2;
assert.match(E.render({classe:"x",briques:[]},{c:{},code:"baths"}),/<div class="stn"><\/div>/,"rien sous le nom");
assert.deepEqual(E.effectLines({},"baths"),["Fatigue réduite de 2 jours","Mana récupéré par jour +10 %"]);
effetsValeurs={fatigueRelief:2,manaBonus:0};
assert.deepEqual(E.effectLines({},"baths"),["Fatigue réduite de 2 jours"],"une variable à 0 : pas de ligne");
// La brique « Améliorer » a toujours sa phrase (Idan, 2026-12-27 : « Dans le composant améliorer, il doit toujours y en
// avoir une et on doit la remplir ») : un principe, sans chiffre. Un lieu sans prix (les ateliers du Village) ne
// s'améliore pas : pas de brique.
for(const r of buildings.filter(r=>r.prix_base!=null)){
  assert.ok(typeof r.amelioration==="string"&&r.amelioration.trim(),r.code+" : la phrase sous « Améliorer »");
  assert.doesNotMatch(r.amelioration,/\d/,r.code+" : un principe, pas un chiffre");
}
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
