"use strict";

// Tous les mercenaires : les filtres à facettes (game-core/roster-facets.js ; Idan, 2026-12-22).
const assert = require("node:assert/strict");
const F = require("../game-core/roster-facets.js");

const facets = [{cle: "etat"}, {cle: "peuple"}, {cle: "armes", classee: true}];
const p = (id, nom, etat, peuple, armes, extra = {}) =>
  ({id, nom, capitaine: false, valeurs: {etat: [etat], peuple: [peuple]}, scores: {armes}, tri: {reputation: id * 10}, ...extra});
const profiles = [
  p(1, "Aldric", "Disponible", "Humain", {Arc: 40, Dague: 1}, {capitaine: true}),
  p(2, "Borin", "En mission", "Nain", {Arc: 1, Dague: 30}),
  p(3, "Élise", "Disponible", "Elfe", {Arc: 93, Dague: 12}),
  p(4, "Grishka", "Blessé", "Orc", {Arc: 40, Dague: 1}),
];
const ids = list => list.map(x => x.id);

// 1. Sans sélection : tout le monde, le capitaine d'abord, puis la réputation décroissante.
let v = F.view(profiles, facets, {}, {cle: "reputation", descendant: true});
assert.deepEqual(ids(v.liste), [1, 4, 3, 2]);
assert.deepEqual(v.classees, []);

// 2. Dans une facette, une valeur ou l'autre ; d'une facette à l'autre, toutes.
v = F.view(profiles, facets, {etat: ["Disponible", "Blessé"]}, {cle: "reputation"});
assert.deepEqual(ids(v.liste), [1, 4, 3]);
v = F.view(profiles, facets, {etat: ["Disponible", "Blessé"], peuple: ["Orc"]}, {cle: "reputation"});
assert.deepEqual(ids(v.liste), [4]);

// 3. Une facette classée : seuls ceux au-dessus de 1, du meilleur au moins bon, le capitaine compris ; à égalité, le nom.
v = F.view(profiles, facets, {armes: ["Arc"]}, {cle: "reputation"});
assert.deepEqual(ids(v.liste), [3, 1, 4]);
assert.deepEqual(v.classees, [{facette: "armes", valeur: "Arc"}]);
// Deux armes : son meilleur score des deux.
v = F.view(profiles, facets, {armes: ["Arc", "Dague"]}, {});
assert.deepEqual(ids(v.liste), [3, 1, 4, 2]);

// 4. Les nombres : ceux qu'on aurait en cochant la valeur aussi, les autres facettes telles quelles.
v = F.view(profiles, facets, {etat: ["Disponible"]}, {});
assert.equal(v.nombres.etat.get("Disponible"), 2);
assert.equal(v.nombres.etat.get("En mission"), 1);
assert.equal(v.nombres.peuple.get("Nain"), 0);
assert.equal(v.nombres.peuple.get("Elfe"), 1);
assert.equal(v.nombres.armes.get("Arc"), 2);
assert.equal(v.nombres.armes.get("Dague"), 1);
// Une valeur cochée reste listée, même sans personne.
v = F.view(profiles, facets, {peuple: ["Gnome"]}, {});
assert.equal(v.nombres.peuple.get("Gnome"), 0);
assert.deepEqual(ids(v.liste), []);

// 5. La recherche par nom, sans accents ni majuscules.
v = F.view(profiles, facets, {}, {recherche: "elise"});
assert.deepEqual(ids(v.liste), [3]);
assert.equal(v.nombres.etat.get("Disponible"), 1);

// 6. Le rang : les ex aequo le partagent ; à 1, pas classé.
const r = F.ranks(profiles, "armes", "Arc");
assert.deepEqual(r[3], {score: 93, rang: 1, sur: 3});
assert.deepEqual(r[1], {score: 40, rang: 2, sur: 3});
assert.deepEqual(r[4], {score: 40, rang: 2, sur: 3});
assert.deepEqual(r[2], {score: 1, rang: null, sur: 3});

// 7. Le tri croissant et les valeurs absentes en dernier.
const sansTri = [...profiles.slice(1), {...profiles[0], capitaine: false, tri: {}}];
assert.deepEqual(ids(F.sort(sansTri, facets, {}, {cle: "reputation", descendant: false})), [2, 3, 4, 1]);

console.log("roster-facets.test.js : OK");
