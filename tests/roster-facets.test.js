"use strict";

// Tous les mercenaires : les filtres à facettes et le classement (game-core/roster-facets.js ; Idan, 2026-12-22).
const assert = require("node:assert/strict");
const F = require("../game-core/roster-facets.js");

const facets = [{cle: "etat"}, {cle: "peuple"}, {cle: "en_main"}];
const p = (id, nom, etat, peuple, enMain, armes, extra = {}) =>
  ({id, nom, capitaine: false, valeurs: {etat: [etat], peuple: [peuple], en_main: enMain}, scores: {armes}, tri: {reputation: id * 10}, ...extra});
const profiles = [
  p(1, "Aldric", "Disponible", "Humain", ["Hache double"], {Arc: 40, Dague: 1}, {capitaine: true}),
  p(2, "Borin", "En mission", "Nain", ["Arc"], {Arc: 1, Dague: 30}),
  p(3, "Élise", "Disponible", "Elfe", ["Arc", "Dague"], {Arc: 93, Dague: 12}),
  p(4, "Grishka", "Blessé", "Orc", [], {Arc: 40, Dague: 1}),
];
const ids = list => list.map(x => x.id);

// 1. Sans sélection : tout le monde, le capitaine d'abord, puis la réputation décroissante.
let v = F.view(profiles, facets, {}, {cle: "reputation", descendant: true});
assert.deepEqual(ids(v.liste), [1, 4, 3, 2]);
assert.equal(v.classement, null);

// 2. Les filtres sont des faits : « En main : Arc », ceux qui ont un arc. Dans une facette, une valeur ou l'autre ;
// d'une facette à l'autre, toutes.
v = F.view(profiles, facets, {en_main: ["Arc"]}, {});
assert.deepEqual(ids(v.liste), [3, 2]);
v = F.view(profiles, facets, {etat: ["Disponible", "Blessé"]}, {});
assert.deepEqual(ids(v.liste), [1, 4, 3]);
v = F.view(profiles, facets, {etat: ["Disponible", "Blessé"], peuple: ["Orc"]}, {});
assert.deepEqual(ids(v.liste), [4]);

// 3. Classer par une compétence ne filtre rien : tout le monde, du meilleur au moins bon, le capitaine compris ; à égalité,
// le nom ; les rangs viennent avec.
v = F.view(profiles, facets, {}, {cle: "armes:Arc", descendant: true});
assert.deepEqual(ids(v.liste), [3, 1, 4, 2]);
assert.deepEqual(v.classement.rangs[3], {score: 93, rang: 1, sur: 3});
assert.deepEqual(v.classement.rangs[1], {score: 40, rang: 2, sur: 3});
assert.deepEqual(v.classement.rangs[4], {score: 40, rang: 2, sur: 3});
assert.deepEqual(v.classement.rangs[2], {score: 1, rang: null, sur: 3});
assert.equal(v.classement.groupe, "armes");
assert.equal(v.classement.nom, "Arc");
// Croissant.
assert.deepEqual(ids(F.view(profiles, facets, {}, {cle: "armes:Arc", descendant: false}).liste), [2, 1, 4, 3]);
// Avec un filtre.
assert.deepEqual(ids(F.view(profiles, facets, {etat: ["Disponible"]}, {cle: "armes:Arc"}).liste), [3, 1]);

// 4. Les nombres : ceux qu'on aurait en cochant la valeur aussi, les autres facettes telles quelles.
v = F.view(profiles, facets, {etat: ["Disponible"]}, {});
assert.equal(v.nombres.etat.get("Disponible"), 2);
assert.equal(v.nombres.etat.get("En mission"), 1);
assert.equal(v.nombres.peuple.get("Nain"), 0);
assert.equal(v.nombres.peuple.get("Elfe"), 1);
assert.equal(v.nombres.en_main.get("Arc"), 1);
assert.equal(v.nombres.en_main.get("Hache double"), 1);
// Une valeur cochée reste listée, même sans personne.
v = F.view(profiles, facets, {peuple: ["Gnome"]}, {});
assert.equal(v.nombres.peuple.get("Gnome"), 0);
assert.deepEqual(ids(v.liste), []);

// 5. La recherche par nom, sans accents ni majuscules.
v = F.view(profiles, facets, {}, {recherche: "elise"});
assert.deepEqual(ids(v.liste), [3]);
assert.equal(v.nombres.etat.get("Disponible"), 1);

// 6. Les valeurs absentes en dernier.
const sansTri = [...profiles.slice(1), {...profiles[0], capitaine: false, tri: {}}];
assert.deepEqual(ids(F.sort(sansTri, {cle: "reputation", descendant: false})), [2, 3, 4, 1]);
assert.equal(F.competence("reputation"), null);
assert.deepEqual(F.competence("metiers:Armes à feu & Explosifs"), {groupe: "metiers", nom: "Armes à feu & Explosifs"});

console.log("roster-facets.test.js : OK");
