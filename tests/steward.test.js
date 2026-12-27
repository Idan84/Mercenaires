"use strict";

// Intendant (Idan, 2026-10-24) : le nommer (il accepte toujours, +10 d'affinité ; Idan, 2026-12-01), lui retirer le
// poste (−10), un seul intendant, évaluation des candidats, appui aux échanges d'équipement.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {createStewardRules} = require("../game-core/steward.js");
const {createEquipmentDeals} = require("../game-core/equipment-deals.js");

const ROOT = path.resolve(__dirname, "..");
const read = file => JSON.parse(fs.readFileSync(path.join(ROOT, "data", "reference", file), "utf8"));
const reference = {formulaConstants:read("formula-constants.json"), weapons:read("weapons.json")};
let roll = 0;
const rules = createStewardRules({reference, random:() => roll});

const merc = (id, Courage, Intelligence, history = {}) => ({id, name:"M" + id, stats:{Courage, Intelligence},
  skills:{camp:{Intendance:50}}, history:{missions:0, timesWounded:0, log:[], ...history}});

function company(...members) {
  return {day:5, company:{captainId:1, intendantId:null, roster:[merc(1, 50, 50), ...members]}};
}

// Le test d'acceptation « n'a plus trop de sens » (Idan, 2026-12-01) : nommé, il accepte toujours, quel que soit le
// dé, et son affinité monte (« oui mais on gagne de l'affinité ») ; les valeurs sont dans formula-constants.json.
const constant = code => reference.formulaConstants.rows.find(r => r.code === code)?.valeur;
assert.deepEqual([constant("camp_post.affinity.appointed"), constant("camp_post.affinity.removed")], [10, -10]);
assert.deepEqual([rules.constants.appointedAffinity, rules.constants.removedAffinity], [10, -10]);
for (const code of ["steward.appoint.base", "steward.return.base", "steward.chance.min", "steward.refusal.affinity_divisor"])
  assert.equal(constant(code), undefined, code + " : plus de test d'acceptation");
const clever = merc(2, 30, 80), brave = merc(3, 80, 30);
const state = company(clever, brave);
roll = 0.999;
assert.equal(rules.offer(state, 1).reason, "Le capitaine ne peut pas être intendant.");
const yes = rules.offer(state, 3);
assert.deepEqual([yes.ok, yes.accepted, yes.affinityDelta, state.company.intendantId, state.company.intendantSince], [true, true, 10, 3, 5]);
assert.equal(brave.affinityAcquired, 10, "même le brave accepte, et l'apprécie");
assert.equal(rules.stewardOf(state), brave);
assert.equal(rules.offer(state, 2).reason, "La compagnie a déjà un intendant.");
assert.deepEqual(brave.history.log.map(e => [e.day, e.kind, e.accepted]), [[5, "steward", true]]);

// Lui retirer le poste : toujours, −10 d'affinité ; ses jours d'intendance sont comptés.
state.day = 35;
const back = rules.recall(state);
assert.deepEqual([back.ok, back.accepted, back.days, back.affinityDelta, state.company.intendantId, state.company.intendantSince], [true, true, 30, -10, null, undefined]);
assert.equal(brave.affinityAcquired, 0);
assert.equal(brave.history.stewardDays, 30);
assert.deepEqual(brave.history.log.map(e => e.kind), ["steward", "recall"]);
assert.equal(rules.recall(state).reason, "La compagnie n’a pas d’intendant.");
// Plus de « une fois par jour » : on peut le renommer aussitôt.
assert.equal(rules.offer(state, 3).accepted, true);
assert.equal(brave.affinityAcquired, 10);
rules.recall(state);
const field = company();
state.company.intendantId = 2;

// Évaluer un candidat : ±20 % × (1 − Intendance/100), figé, gratuit.
const candidate = {mercenary:{id:50}};
roll = 1;
const guess = rules.estimate(state, candidate, "Force", 60);
assert.deepEqual([guess.ok, guess.estimate, guess.repeated], [true, 66, false], "Intendance 50 : jusqu'à +10 %");
roll = 0;
assert.deepEqual([rules.estimate(state, candidate, "Force", 60).estimate, rules.estimate(state, candidate, "Force", 60).repeated], [66, true], "figé");
assert.equal(rules.estimate(field, candidate, "Force", 60).ok, false, "sans intendant");
clever.skills.camp.Intendance = 100;
assert.equal(rules.estimate(state, {mercenary:{id:51}}, "Force", 60).estimate, 60, "Intendance 100 : exact");

// Appui aux échanges : Δ + 0,2 × Intendance + 0,25 × affinité envers l'intendant.
clever.skills.camp.Intendance = 50;
const deals = createEquipmentDeals({reference, random:() => 0, affinityRules:{memberAffinity:() => ({total:0}), affinity:() => ({total:40})}});
const owner = {...merc(5, 50, 20), items:[{id:"a", name:"Sabre", tier:1, itemType:"weapon"}], equipment:{slots:{weapon_set_1_main:"a"}}};
const shop = {day:9, company:{captainId:1, intendantId:null, roster:[merc(1, 50, 50), owner], stock:[{id:"s", name:"Lance", tier:3, itemType:"weapon"}]}};
const alone = deals.evaluate(shop, {mercenaryId:5, slot:"weapon_set_1_main", stockItemId:"s"});
assert.equal(Math.round(alone.chance), 42);
shop.company.roster.push(clever);
shop.company.intendantId = 2;
const helped = deals.evaluate(shop, {mercenaryId:5, slot:"weapon_set_1_main", stockItemId:"s"});
assert.deepEqual([helped.steward, helped.stewardBonus, Math.round(helped.chance)], [clever, 20, 62], "l'exemple envoyé à Idan");
clever.equipment = {slots:{}};
clever.items = [];
assert.equal(deals.evaluate(shop, {mercenaryId:2, slot:"weapon_set_1_main", stockItemId:"s"}).stewardBonus, 0, "pas d'appui pour lui-même");
// Expédition (doc 17) : un mercenaire parti en mission n'est pas sollicité pour un échange ; on peut le nommer intendant
// (Idan, 2026-12-27 : « On peut toujours nommer. Meme en mission. »).
const traveler = merc(7, 50, 50);
const away = {...company(traveler), expeditions:[{memberIds:[7]}]};
assert.equal(rules.canOffer(away, traveler).ok, true);
assert.deepEqual(deals.canDeal(away, traveler), {ok:false, reason:"Il est en mission."});
console.log("Intendant : nommé (+10), poste retiré (−10), un seul, évaluer, appuyer les échanges — OK");
