"use strict";

// Tous les mercenaires dans le dortoir : l'écran des facettes (prototype-web/roster-facets-ui.js ; Idan, 2026-12-22).
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
global.esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
global.fmt = n => String(n);
const UI = require(path.join(root, "prototype-web/roster-facets-ui.js"));

// 1. Les filtres ne gardent que des faits, oui ou non (Idan, 2026-12-23 : « les filtres sont pas clairs ») ; le classement
// par compétence est à part, dans « Classer par ».
assert.deepEqual(UI.ROSTER_FACETS.map(f => f.cle), ["etat", "role", "en_main", "predilection", "armure_portee", "sait_porter",
  "ecoles", "monture", "aptitudes", "tags", "peuple", "culture", "ascendance", "reputation", "affinite", "salaire"]);
assert.ok(UI.ROSTER_FACETS.every(f => !f.classee));
assert.deepEqual(UI.ROSTER_CLASSEMENTS.map(([cle]) => cle), ["reputation", "salary", "affinity"]);

// 2. L'ordre des valeurs : celui du jeu quand il existe, sinon l'alphabet.
const info = {ordres: {reputation: new Map([["1 étoile de bronze", 1], ["3 étoiles de bronze", 3]]), affinite: new Map([["2 cœurs", 2], ["7 cœurs", 7]]),
  salaire: new Map([["40 à 49 PO", 40], ["20 à 29 PO", 20]])}, families: [{famille: "Armes de tir", armes: ["Fronde", "Arc"]}],
  schools: ["Eau", "Feu"], trades: ["Intendance", "Forge"]};
const values = (cle, list) => UI.rosterFacetValues({cle}, new Map(list.map(v => [v, 1])), info);
assert.deepEqual(values("etat", ["Blessé", "Disponible", "En mission"]), ["Disponible", "En mission", "Blessé"]);
assert.deepEqual(values("en_main", ["Mains nues", "Arc", "Fronde"]), ["Fronde", "Arc", "Mains nues"]);
assert.deepEqual(values("predilection", ["Arc", "Fronde"]), ["Fronde", "Arc"]);
assert.deepEqual(values("armure_portee", ["Sans armure", "Lourde", "Vêtement"]), ["Vêtement", "Lourde", "Sans armure"]);
assert.deepEqual(values("sait_porter", ["Lourde", "Légère"]), ["Légère", "Lourde"]);
assert.deepEqual(values("ecoles", ["Feu", "Eau"]), ["Eau", "Feu"]);
assert.deepEqual(values("reputation", ["1 étoile de bronze", "3 étoiles de bronze"]), ["3 étoiles de bronze", "1 étoile de bronze"]);
assert.deepEqual(values("affinite", ["2 cœurs", "7 cœurs"]), ["7 cœurs", "2 cœurs"]);
assert.deepEqual(values("salaire", ["40 à 49 PO", "20 à 29 PO"]), ["20 à 29 PO", "40 à 49 PO"]);
assert.deepEqual(values("ascendance", ["Sans ascendance", "Sang de troll"]), ["Sang de troll", "Sans ascendance"]);
assert.deepEqual(values("monture", ["Sans monture", "Monture apprivoisée", "Équidé"]), ["Équidé", "Monture apprivoisée", "Sans monture"]);

// 3. Classer par : réputation, salaire, affinité, puis les armes par famille, les écoles, les métiers du camp.
const options = UI.rosterClassementOptions(info);
assert.match(options, /^<option value="reputation">Réputation<\/option><option value="salary">Salaire quotidien<\/option><option value="affinity">Affinité<\/option>/);
assert.match(options, /<optgroup label="Armes de tir"><option value="armes:Fronde">Fronde<\/option><option value="armes:Arc">Arc<\/option><\/optgroup>/);
assert.match(options, /<optgroup label="Écoles de magie"><option value="magie:Eau">Eau<\/option>/);
assert.match(options, /<optgroup label="Métiers du camp"><option value="metiers:Intendance">Intendance<\/option>/);
// Classé par une compétence : sous le nom, sa valeur et son rang ; « non classé » à 1.
const classement = {groupe: "armes", nom: "Arc", rangs: {7: {score: 93.4, rang: 1, sur: 21}, 8: {score: 1, rang: null, sur: 21}}};
assert.match(UI.rosterRankLine({id: 7}, classement), /<b>Arc<\/b> 93 · 1<sup>er<\/sup> sur 21/);
assert.match(UI.rosterRankLine({id: 8}, classement), /<b>Arc<\/b> 1 · non classé/);
assert.equal(UI.rosterRankLine({id: 7}, null), "");

// 4. La liste est dans le dortoir, à droite de son parchemin, sans bouton retour ; un clic dehors ou un second clic sur la
// ligne la referme ; le bouton du Dortoir reste marqué.
const html = fs.readFileSync(path.join(root, "prototype-web/index.html"), "utf8");
const css0 = () => fs.readFileSync(path.join(root, "prototype-web/styles.css"), "utf8");
const debut = html.indexOf('data-camp-scene-panel="dormitory"');
const dortoir = html.slice(debut, html.indexOf("<!-- La Taverne", debut));
assert.match(dortoir, /<section id="dormitory-view" class="dormitory-panel"><\/section>[\s\S]*<section id="roster-panel" class="panel roster-panel"/);
assert.doesNotMatch(html, /data-camp-scene-panel="mercenaries"|← Dortoir/);
assert.match(html, /<aside id="roster-facets"/);
// Pas de barre de défilement : les flèches du kit au-dessus et au-dessous des filtres et de la liste (Idan, 2026-12-22).
for (const id of ["roster-facets", "initial-squad"]) for (const sens of ["-1", "1"])
  assert.match(html, new RegExp(`class="roster-fleche roster-fleche--(haut|bas)" data-roster-defile="${id}" data-sens="${sens}"`));
assert.match(css0(), /\.roster-fleche\{[^}]*url\("assets\/kit\/fleches\/haut\.webp"\)[^}]*visibility:hidden\}/);
assert.match(css0(), /\.roster-fleche\.is-on\{visibility:visible\}/);
assert.match(html, /<input type="search" id="roster-search"/);
// À droite, les outils : « Classer par », la recherche, puis les filtres (Idan, 2026-12-23).
const outils = html.slice(html.indexOf('<div class="roster-tools">'), html.indexOf('<aside id="roster-facets"'));
assert.ok(outils.indexOf('<label for="roster-sort">Classer par</label>') < outils.indexOf('id="roster-search"'));
assert.ok(html.indexOf('<div class="roster-main">') < html.indexOf('<div class="roster-tools">'));
assert.doesNotMatch(html, /class="roster-toolbar"/);
assert.ok(html.indexOf('src="/core/roster-facets.js"') < html.indexOf('src="roster-facets-ui.js"'));
assert.ok(html.indexOf('src="roster-facets-ui.js"') < html.indexOf('src="ui.js"'));
const css = fs.readFileSync(path.join(root, "prototype-web/styles.css"), "utf8");
assert.match(css, /body\[data-screen="camp"\]\[data-camp-scene="mercenaries"\]::before\{background-image:var\(--dormitory-bg/);
assert.match(css, /body\[data-camp-scene="mercenaries"\] \.dormitory-scene \.roster-panel\{display:flex;flex-direction:column;flex:1/);
assert.match(css, /\.roster-panel \.roster-facets,\.roster-panel #initial-squad\{flex:1;min-height:0;overflow-y:auto/);
assert.match(css, /:is\(\[data-camp-scene="dormitory"\],\[data-camp-scene="mercenaries"\]\) \[data-camp-scene-panel="dormitory"\]\{display:flex;align-items:center/);
const screen = fs.readFileSync(path.join(root, "prototype-web/screen-ui.js"), "utf8");
assert.match(screen, /const campScenePanelOf=scene=>scene==="mercenaries"\?"dormitory":scene;/);
assert.match(screen, /scene==="mercenaries"&&document\.body\.dataset\.campScene==="mercenaries"&&open\.closest\("\.dorm-sheet"\)\?"dormitory":scene/);
assert.match(screen, /openCampScene\(scene==="mercenaries"\?"dormitory":"home"\)/);
assert.match(screen, /if\(!event\.target\.isConnected\) return;/);
assert.match(screen, /scene==="mercenaries"&&button\.dataset\.hudScene==="dormitory"/);
const ui = fs.readFileSync(path.join(root, "prototype-web/ui.js"), "utf8");
assert.match(ui, /renderRosterWithFacets\(members\)\) return;/);
assert.match(ui, /bindRosterFacets\(\)/);
assert.match(ui, /if\(event\.target\.value\)\{\s*rosterSortKey=event\.target\.value;/);

console.log("roster-facets-ui.test.js : OK");
