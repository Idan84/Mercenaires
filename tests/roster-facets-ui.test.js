"use strict";

// Tous les mercenaires dans le dortoir : l'écran des facettes (prototype-web/roster-facets-ui.js ; Idan, 2026-12-22).
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
global.esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
global.fmt = n => String(n);
// Les mots communs (« Sans arme ») : recruit-dialogue.js, chargé avant dans le jeu.
require(path.join(root, "game-core/recruit-dialogue.js"));
const UI = require(path.join(root, "prototype-web/roster-facets-ui.js"));

// 1. Les filtres ne gardent que des faits, oui ou non (Idan, 2026-12-23 : « les filtres sont pas clairs ») ; le classement
// par compétence est à part, dans « Classer par ».
assert.deepEqual(UI.ROSTER_FACETS.map(f => f.cle), ["etat", "affectation", "role", "en_main", "predilection", "armure_portee", "sait_porter",
  "ecoles", "monture", "aptitudes", "tags", "peuple", "culture", "ascendance", "reputation", "affinite", "salaire"]);
assert.ok(UI.ROSTER_FACETS.every(f => !f.classee));
assert.deepEqual(UI.ROSTER_CLASSEMENTS.map(([cle]) => cle), ["reputation", "salary", "affinity"]);

// 2. L'ordre des valeurs : celui du jeu quand il existe, sinon l'alphabet.
const info = {ordres: {reputation: new Map([["1 étoile de bronze", 1], ["3 étoiles de bronze", 3]]), affinite: new Map([["2 cœurs", 2], ["7 cœurs", 7]]),
  salaire: new Map([["40 à 49 PO", 40], ["20 à 29 PO", 20]])}, families: [{famille: "Armes de tir", armes: ["Fronde", "Arc"]}],
  schools: ["Eau", "Feu"], trades: ["Intendance", "Forge"]};
const values = (cle, list) => UI.rosterFacetValues({cle}, new Map(list.map(v => [v, 1])), info);
// L'état dit où il est ; ce qu'il fait au camp est son affectation (Idan, 2026-12-30 : les rôles, role-names.json).
assert.deepEqual(values("etat", ["Blessé", "Occupé au camp", "Disponible", "En mission"]),
  ["Disponible", "En mission", "Blessé", "Occupé au camp"]);
assert.deepEqual(UI.ROSTER_ETATS, ["Disponible", "En mission", "Blessé", "Fatigué", "Occupé au camp", "Au cachot"]);
global.game = {referenceData: {roleNames: JSON.parse(fs.readFileSync(path.join(root, "data/reference/role-names.json"), "utf8"))}};
assert.deepEqual(values("affectation", ["Pilier de comptoir", "Travail", "Officier", "Entraînement"]),
  ["Officier", "Travail", "Entraînement", "Pilier de comptoir"]);
delete global.game;
assert.deepEqual(values("en_main", ["Sans arme", "Arc", "Fronde"]), ["Fronde", "Arc", "Sans arme"]);
assert.deepEqual(values("predilection", ["Arc", "Fronde"]), ["Fronde", "Arc"]);
assert.deepEqual(values("armure_portee", ["Sans armure", "Lourde", "Vêtement"]), ["Vêtement", "Lourde", "Sans armure"]);
assert.deepEqual(values("sait_porter", ["Lourde", "Légère"]), ["Légère", "Lourde"]);
assert.deepEqual(values("ecoles", ["Feu", "Eau"]), ["Eau", "Feu"]);
assert.deepEqual(values("reputation", ["1 étoile de bronze", "3 étoiles de bronze"]), ["3 étoiles de bronze", "1 étoile de bronze"]);
assert.deepEqual(values("affinite", ["2 cœurs", "7 cœurs"]), ["7 cœurs", "2 cœurs"]);
assert.deepEqual(values("salaire", ["40 à 49 PO", "20 à 29 PO"]), ["20 à 29 PO", "40 à 49 PO"]);
assert.deepEqual(values("ascendance", ["Sans ascendance", "Sang de troll"]), ["Sang de troll", "Sans ascendance"]);
assert.deepEqual(values("monture", ["Sans compagnon", "Compagnon apprivoisé", "Équidé"]), ["Équidé", "Compagnon apprivoisé", "Sans compagnon"]);

// 3. Classer par : réputation, salaire, affinité, puis les armes par famille, les écoles, les métiers du camp.
const options = UI.rosterClassementOptions(info);
assert.match(options, /^<option value="reputation">Réputation<\/option><option value="salary">Salaire quotidien<\/option><option value="affinity">Affinité<\/option>/);
assert.match(options, /<optgroup label="Armes de tir"><option value="armes:Fronde">Fronde<\/option><option value="armes:Arc">Arc<\/option><\/optgroup>/);
assert.match(options, /<optgroup label="Écoles de magie"><option value="magie:Eau">Eau<\/option>/);
assert.match(options, /<optgroup label="Métiers du camp"><option value="metiers:Intendance">Intendance<\/option>/);
// Classé par une compétence : sous le nom, sa valeur et son rang ; « non classé » à 1.
const classement = {groupe: "armes", nom: "Arc", rangs: {7: {score: 93.4, rang: 1, sur: 21}, 8: {score: 1, rang: null, sur: 21}}};
assert.match(UI.rosterRankLine({id: 7}, classement), /Arc<\/span><b>93<\/b><small>1<sup>er<\/sup> sur 21/);
assert.match(UI.rosterRankLine({id: 8}, classement), /Arc<\/span><b>1<\/b><small>Non classé/);
assert.equal(UI.rosterRankLine({id: 7}, null), "");

// 4. Le registre plein écran et son retour font partie de la scène du dortoir.
const html = fs.readFileSync(path.join(root, "prototype-web/index.html"), "utf8");
const debut = html.indexOf('data-camp-scene-panel="dormitory"');
const dortoir = html.slice(debut, html.indexOf("<!-- La Taverne", debut));
assert.match(dortoir, /<section id="dormitory-view" class="dormitory-panel"><\/section>[\s\S]*<section id="roster-panel" class="panel roster-panel"/);
assert.doesNotMatch(html, /data-camp-scene-panel="mercenaries"/);
assert.match(dortoir, /class="back cap-btn" data-open-camp-scene="dormitory"/);
assert.match(dortoir, /id="roster-company-link" data-open-camp-scene="company"/);
for(const id of ["roster-pages","roster-facets","initial-squad","roster-search","roster-order","roster-menu"])
  assert.ok(dortoir.includes(`id="${id}"`), id);
assert.match(html, /href="roster.css"/);
assert.match(html, /src="roster-gallery-ui.js"/);
assert.ok(html.indexOf('src="roster-facets-ui.js"') < html.indexOf('src="roster-gallery-ui.js"'));
assert.ok(html.indexOf('src="roster-gallery-ui.js"') < html.indexOf('src="ui.js"'));
const galleryCSS = fs.readFileSync(path.join(root, "prototype-web/roster.css"), "utf8");
assert.match(galleryCSS,/data-camp-scene="mercenaries"\] #game-hud,[\s\S]*?#dormitory-view\{display:none/);
assert.match(galleryCSS,/\.cards\{display:grid;grid-template-columns:repeat\(3,1fr\)/);
assert.ok(html.indexOf('src="/core/roster-facets.js"') < html.indexOf('src="roster-facets-ui.js"'));
assert.ok(html.indexOf('src="roster-facets-ui.js"') < html.indexOf('src="ui.js"'));
const css = fs.readFileSync(path.join(root, "prototype-web/styles.css"), "utf8");
assert.match(css, /body\[data-screen="camp"\]\[data-camp-scene="mercenaries"\]::before\{background-image:var\(--dormitory-bg/);
// La même règle sert à Construction (Idan, 2026-12-31 : « en mode parchemin, comme les autres »).
assert.match(css, /:is\(\[data-camp-scene="dormitory"\],\[data-camp-scene="mercenaries"\]\) \[data-camp-scene-panel="dormitory"\],\s*body\[data-screen="camp"\]\[data-camp-scene="company"\] \[data-camp-scene-panel="company"\]\{display:flex;align-items:center/);
const screen = fs.readFileSync(path.join(root, "prototype-web/screen-ui.js"), "utf8");
assert.match(screen, /const campScenePanelOf=scene=>scene==="mercenaries"\?"dormitory":scene==="village"\?"building":scene;/);
assert.match(screen, /scene==="mercenaries"&&document\.body\.dataset\.campScene==="mercenaries"&&open\.closest\("\.dorm-sheet"\)\?"dormitory":scene/);
assert.match(screen, /openCampScene\(scene==="mercenaries"\?"dormitory":"home"\)/);
assert.match(screen, /if\(!event\.target\.isConnected\) return;/);
assert.match(screen, /scene==="mercenaries"&&button\.dataset\.hudScene==="dormitory"/);
const ui = fs.readFileSync(path.join(root, "prototype-web/ui.js"), "utf8");
assert.match(ui, /renderRosterWithFacets\(members\)\) return;/);
assert.match(ui, /bindRosterFacets\(\)/);
assert.match(ui, /if\(event\.target\.value\)\{\s*rosterSortKey=event\.target\.value;/);


// 5. La même fonction de titre que la fiche, sur le lot déjà évalué, sans lire le style de combat.
const vm = require("node:vm");
const engine = require("../game-core/tag-engine.js");
const doc = require("../data/reference/tag-workshop.json");
const tree = engine.createTagTree(doc);
const rules = {tree, tagTitle: ids => engine.composeTitle(doc, ids.map(id=>tree.tagPar(id)))};
const character = {id: 42, name: "Hargra", items: [{id:1,name:"Bâton long"},{id:2,name:"Arc"}],
  equipment:{slots:{weapon_set_1_main:1,weapon_set_1_off:1,weapon_set_2_main:2}}};
const context = vm.createContext({
  game:{campaign:{company:{captainId:42}},referenceData:{tagTypes:require("../data/reference/tag-types.json")}},
  esc:global.esc, fmt:global.fmt, pictoSlug:s=>s, rosterStatus:()=>({label:"Disponible"}),
  companyTagContext:()=>({rules}),companyTagRules:()=>rules,skillChildren:()=>[],starRules:()=>({personal:()=>null}),
  mercenaryTagLists:list=>new Map(list.map(m=>[m,m.tags])),mercenaryTagList:c=>c.tags,
  itemPublicName:i=>i.name,character,renderReputationStars:()=>"",renderAvatar:()=>"",isCompanyLieutenant:()=>false,
  MercenairesRecruitDialogue:globalThis.MercenairesRecruitDialogue,
  // Le salaire affiché (tavern.js, dailySalaryOf), comme dans la page.
  MercenairesTavern:require("../game-core/tavern.js")
});
const evaluate = code => vm.runInContext(code,context);
evaluate(ui.slice(ui.indexOf("function characterTitle("),ui.indexOf("function renderEvaluation(")));
for(const name of ["roster-facets-ui","roster-gallery-ui"])
  evaluate(fs.readFileSync(path.join(root,"prototype-web",name+".js"),"utf8"));
for(const ids of [[],["ecole-feu"],["ecole-feu","ecole-vie"]]){
  character.tags=ids.map(id=>({id,name:tree.nomTag(id)}));
  const p=evaluate("rosterFacetProfiles([character]).profiles[0]");
  assert.deepEqual(p.title,evaluate("characterTitle(character)"));
  assert.equal(p.sets[0].length,1,"arme à deux mains affichée une seule fois");
  assert.deepEqual([...p.valeurs.en_main],["Bâton long","Arc"],"les deux jeux restent filtrables");
  const card=context.rosterCard(p,null);
  assert.match(card,/data-character-id="42"/);
  assert.match(card,/Bâton long<\/small>/);
  assert.match(card,/Jeu 2 · Arc/);
  assert.doesNotMatch(card,/class="coins"|class="bond"/);
  if(ids.length) assert.ok(card.includes(p.title.name));
  else assert.doesNotMatch(card,/class="title-copy"/,"aucun titre inventé");
  if(ids.length===1) assert.match(card,/ecole-feu\.webp/);
}
const large=Array.from({length:151},(_,i)=>i);
// Le titre prime sur l'équipement du moment. Même dessin pour le descendant d'élite.
for(const [id,picto] of [["674uapot","arbalete"],["rt333lv6","arbalete"],["hi6gkpzw","poudre"],["5ipfcvyl","ecole-feu"]]){
  character.tags=[{id,name:tree.nomTag(id)}];
  const p=evaluate("rosterFacetProfiles([character]).profiles[0]");
  assert.ok(context.rosterEmblem(p).includes("/"+picto+".webp"),id);
  assert.match(context.rosterCard(p,null),/Bâton long<\/small>/);
}
assert.deepEqual(context.rosterPage(large,1).items,large.slice(9,18));
assert.deepEqual(context.rosterPage(large,100).items,large.slice(144));
assert.equal(context.rosterPage([],7).page,0);
assert.deepEqual(context.rosterPage(large,1,3).items,[3,4,5]);
assert.deepEqual([...evaluate("ROSTER_GROUPS.flatMap(g=>g.slice(1))")].sort(),UI.ROSTER_FACETS.map(f=>f.cle).sort());
// La galerie (roster-gallery-ui.js, Chatty) : pas d'emblème de secours tiré du fond de la case Aptitudes (Idan,
// 2026-12-23) ; le blason du commandement en webp.
const galerie = fs.readFileSync(path.join(root, "prototype-web/roster-gallery-ui.js"), "utf8");
assert.doesNotMatch(galerie, /skill\s*\(\s*["'`]aptitudes["'`]\s*\)/);
const rosterCss = fs.readFileSync(path.join(root, "prototype-web/roster.css"), "utf8");
assert.match(rosterCss, /\.crest\{[^}]*url\("assets\/fiche\/bref\/blasons\.webp"\)/);
assert.ok(fs.existsSync(path.join(root, "prototype-web/assets/fiche/bref/blasons.webp")));

// 6. Les fichiers existent et les motifs suivent le premier tag de la fiche, y compris
// quand plusieurs branches de l'atelier aboutissent au même titre.
const motifs=evaluate("ROSTER_EMBLEMS");
function checkImage(motif){
  const file=path.join(root,"prototype-web/assets/fiche",motif+".webp");
  assert.ok(fs.existsSync(file),file);
  if(!motif.startsWith("emblemes/")) return;
  const bytes=fs.readFileSync(file);
  assert.equal(bytes.toString("ascii",8,16),"WEBPVP8L",file);
  const header=bytes.readUInt32LE(21); // VP8L : largeur et hauteur moins un sur 14 bits, puis présence d'alpha.
  assert.deepEqual([1+(header&0x3fff),1+((header>>>14)&0x3fff),(header>>>28)&1],[320,320,1],file);
}
for(const [id,motif] of motifs){
  assert.ok(tree.tagPar(id),"Tag inconnu : "+id);
  checkImage(motif);
}
for(const key of ["une-main","deux-mains","deux-armes","grimoire"]) checkImage("competences/"+key);
function emblemFor(id){
  character.tags=[{id,name:"Libellé modifié"}];
  return context.rosterEmblem(evaluate("rosterFacetProfiles([character]).profiles[0]"));
}
const expected=name=>`<img src="assets/fiche/emblemes/${name}.webp" alt="">`;
checkImage("emblemes/tombe");
for(const {code} of require("../data/reference/tag-consolation.json").rows)
  assert.equal(emblemFor("consolation-"+code),expected("tombe"),code);
for(const [name,ids] of Object.entries({
  vol:["vol"],regeneration:["regeneration"],amphibie:["amphibie"],
  brute:["3eo3yjmy","03tml0iu"],esquive:["1b1t7f8y","r8fjoadk"],cerveau:["6zp3q2r1","rgftfjcu"],
  "doigts-agiles":["r5i3na08","00vdecdw"],"sixieme-sens":["8a91th6k","3u2qr4la"],
  chance:["a6g49n26","25ww25fb"],bolide:["mzc3vqjp","mugvslw0"],courage:["ko8qpwk8","rz4rh0b8"],
  volonte:["02p1prii","mlw1nq8u"],effroi:["i2f9v5k9","0d9asz97"],seduction:["481drl5g","8dgq82ry"],
  feu:["q78i7tqj"],foudre:["swux6jo4"],froid:["ellzzuqw"],poison:["9rvmbh6e"],
  eclaireur:["eclaireur","yanyx0p4","x5vamdd5"],piege:["ypsqnotc","sxp05nhd","6mdxudep","pv521ntp"],
  demineur:["ql2dvl0b","8ssf9csv"]
})){
  for(const id of ids) assert.equal(emblemFor(id),expected(name),id);
}
assert.match(emblemFor("commandement"),/class="crest"/);
assert.equal(emblemFor("inconnu"),"");
context.martialWeaponFamily=()=>"Lames longues";
for(const id of ["broyeur","mastodonte"]) assert.match(emblemFor(id),/competences\/une-main\.webp/);

console.log("roster-facets-ui.test.js : OK");
