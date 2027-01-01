"use strict";

// La blague « Big Mac » (Idan, 2027-01-01 : « Quand un batiment ou un salle est construit ou ameilloré dans les
// notifications ou dans le journal, on ajoute, là où on a de la place : La construction est terminée. Ca ne ressemble pas
// totalement à ce qu'on avait commandé mais ça fera l'affaire. Avec l'idée de remettre la vignette lvl10 et la version
// actuelle. Bien entendu, pour le dernier niveau, on change la blague ! On marque Enfin un entrepreneur qui va survivre
// au chantier ! ») et les vignettes du dernier niveau partout où l'on construit (« Les miniatures des salles derniers
// niveaux partout ou on peut construire ou ameillorer »).
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");
const buildings = JSON.parse(read("data/reference/camp-buildings.json"));
const phrases = JSON.parse(read("data/reference/day-news.json"));
const dormitoryQuality = JSON.parse(read("data/reference/dormitory-quality.json"));
const rows = new Map(buildings.rows.map(row => [row.code, row]));

// Les données : l'image de chaque niveau existe, et celle du dernier est la vignette de Construction.
for (const row of buildings.rows) {
  if (!row.image_construction) { assert.equal(row.image_niveau, null, row.code + " : pas d'image par niveau sans vignette"); continue; }
  const at = n => row.image_niveau.replace("{nn}", String(n).padStart(2, "0")).replace("{n}", String(n));
  assert.equal(at(row.niveaux), row.image_construction, row.code + " : le dernier niveau est la vignette");
  for (let n = 1; n <= row.niveaux; n++) assert.ok(fs.existsSync(path.join(root, "prototype-web", at(n))), at(n));
}
assert.ok(buildings.columns.some(col => col.key === "image_niveau"), "la colonne est décrite");
assert.deepEqual(phrases.chantier_termine,
  ["La construction est terminée. Ça ne ressemble pas totalement à ce qu’on avait commandé mais ça fera l’affaire."]);
assert.deepEqual(phrases.chantier_dernier_niveau, ["Enfin un entrepreneur qui va survivre au chantier !"]);

// Les fonctions de camp-buildings-ui.js, sorties du fichier avec leurs dépendances en bouchons.
const ui = read("prototype-web/camp-buildings-ui.js");
const start = ui.indexOf("function campBuildJoke"), end = ui.indexOf("// Journal du matin : le chantier terminé.");
assert.ok(start > 0 && end > start, "le bloc de la blague");
const game = {referenceData:{dormitoryQuality}};
const dayPhrase = key => phrases[key][0];
const campaignRules = () => ({campBuildingRow:code => rows.get(code) || null});
const helpers = new Function("game", "dayPhrase", "campaignRules",
  ui.slice(start, end) + "\nreturn {campBuildJoke,dormitoryBuildJoke,campLevelImage,campBuildArt};")(game, dayPhrase, campaignRules);

assert.equal(helpers.campBuildJoke("ludus_force", 3, 4), phrases.chantier_termine[0]);
assert.equal(helpers.campBuildJoke("ludus_force", 10, 4), phrases.chantier_dernier_niveau[0], "le dernier niveau change la blague");
assert.equal(helpers.campBuildJoke("dispensary", 5, 4), phrases.chantier_dernier_niveau[0], "le Dispensaire a 5 niveaux");
assert.equal(helpers.dormitoryBuildJoke({kind:"dormitory_quality", level:9}, 4), phrases.chantier_termine[0]);
assert.equal(helpers.dormitoryBuildJoke({kind:"dormitory_quality", level:10}, 4), phrases.chantier_dernier_niveau[0]);
assert.equal(helpers.dormitoryBuildJoke({kind:"dormitory_expansion", places:2}, 4), phrases.chantier_termine[0],
  "les places du dortoir n'ont pas de dernier niveau");
assert.deepEqual(helpers.campBuildArt("ludus_force", 3), ["assets/ludus/salles/force-10.webp", "assets/ludus/salles/force-03.webp"],
  "ce qu'on avait commandé, puis la version actuelle");
assert.deepEqual(helpers.campBuildArt("ludus_force", 10), ["assets/ludus/salles/force-10.webp"], "une seule au dernier niveau");
assert.deepEqual(helpers.campBuildArt("canteen", 3), ["assets/cantine/cantine-10.webp", "assets/cantine/cantine-3.webp"],
  "la Cantine numérote sur un chiffre");
assert.deepEqual(helpers.campBuildArt("watchtower", 2), [], "sans image, rien");

// Le bulletin : la blague sous le nom du lieu, le lieu et son niveau pour ses vignettes (pas leurs adresses).
const dayNews = new Function("game", "campBuildJoke", "dormitoryBuildJoke", "fmt", "dayPhrase",
  read("prototype-web/day-news-ui.js") + "\nreturn {dayDigest};")(
  {campaign:{day:7, company:{gold:0, roster:[]}}, referenceData:{dayNews:phrases}},
  helpers.campBuildJoke, helpers.dormitoryBuildJoke, String, dayPhrase);
const entries = dayNews.dayDigest({buildings:[{kind:"building", code:"ludus_force", name:"La Meule", level:3}],
  built:{kind:"dormitory_quality", level:10, name:"Quartiers de seigneur", renown:1, affinity:1, members:2}});
const meule = entries.find(e => e.text === "La Meule niveau 3");
assert.equal(meule.detail, phrases.chantier_termine[0]);
assert.equal(meule.building, "ludus_force");
assert.equal(meule.level, 3);
assert.equal(entries.find(e => e.text.startsWith("Dortoir niveau 10")).detail, phrases.chantier_dernier_niveau[0]);

// Le journal : ses deux vignettes au-dessus de « Voir les constructions ».
const journal = read("prototype-web/journal-ui.js");
assert.match(journal, /else if\(e\.icon==="build"\) body=buildArt\(e\)\+action\("company","Voir les constructions"\);/);
assert.match(journal, /campBuildArt\(e\.building,e\.level\)/);
// Son icône : le casque de chantier de Chatty, celui de la barre du bas (Idan, 2027-01-01 : « Picto de Chatty »).
assert.match(journal, /build:"hud\/pictos-bas\/construction"/);
assert.ok(fs.existsSync(path.join(root, "prototype-web/assets/hud/pictos-bas/construction.webp")));

// La fenêtre « Construction des salles » : la vignette du dernier niveau par défaut, pour tous les bâtiments à salles.
assert.match(ui, /function campPlansWindow\(c,codes,\{close,parent,vignette=row=>row\.image_construction\|\|"",sub=\(\)=>""\}\)/);
assert.doesNotMatch(read("prototype-web/magic-school-ui.js"), /vignette:row=>interiorUrl/, "l'École n'a plus sa propre vignette");

console.log("build-joke ok");
