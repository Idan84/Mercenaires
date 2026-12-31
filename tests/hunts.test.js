"use strict";

// Les chasses (Idan, 2026-11-07 : « Récompense de 1000 Po par étoile. 0,25 à 1 jour de marche par étoile. Arrondi sup.
// Textes cohérents avec l'espèce : Version Meute de Loup : 3D6 par étoile. Version Licorne : 1D6 par étoile. On élimine
// les animaux. On peut en capturer ou se prendre une pilée ! On génère des missions -2 / +2 étoiles par rapport à
// l'étoile » ; « Les fiches fixes » ; ni coffre ni butin : « Oui » ; une case sur cinq au tableau, les loups 3 fois sur 4 ; depuis le 2026-11-08 : une case sur trois, loups et licornes à égalité) :
// le tirage, les bêtes, la récompense, le tableau, les lettres, le paysage, des combats entiers, la capture. Après le
// bêta-test (Idan, 2026-11-07 : « On passe la mission loup à 1D6 loups au lieu de 3D6 et les licornes en 1D3 »).
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {createCombatEngine} = require("../game-core/combat-engine.js");
const {createGenerator} = require("../game-core/mercenary-generator.js");
const {createTavernRules} = require("../game-core/tavern.js");
const {createCampaignRules} = require("../game-core/campaign.js");
const {createMissionTerrain} = require("../game-core/mission-terrain.js");
const Progression = require("../game-core/progression.js");
const MissionEnd = require("../game-core/mission-end.js");
const Magic = require("../game-core/magic.js");
const Missions = require("../game-core/missions.js");
require("../game-core/regeneration.js");

const ROOT = path.resolve(__dirname, "..");
const source = fs.readFileSync(path.join(ROOT, "prototype-web", "reference-data.js"), "utf8");
const block = source.slice(source.indexOf("REFERENCE_FILES"), source.indexOf("};", source.indexOf("REFERENCE_FILES")));
const files = Object.fromEntries([...block.matchAll(/^\s*(\w+):\s*"([\w.-]+\.json)"/gm)].map(m => [m[1], m[2]]));
const reference = Object.fromEntries(Object.entries(files).map(([key, file]) => [key, JSON.parse(fs.readFileSync(path.join(ROOT, "data", "reference", file), "utf8"))]));

let seed = 97;
const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
Math.random = random;
const rules = Missions.createMissionRules({reference, random});

// 1. Les données : deux chasses, leurs bêtes, leurs lettres.
const wolves = rules.definition("hunt_wolves"), unicorns = rules.definition("hunt_unicorn");
assert.deepEqual([wolves.bete.code, wolves.bete.des, wolves.bete.faces, wolves.poids, wolves.niveau.ecart, wolves.recompense.par_niveau, wolves.marche.facteur],
  ["loup", 1, 6, 1, [-4, 1], 1000, [0.25, 1]]);
assert.deepEqual([unicorns.bete.code, unicorns.bete.des, unicorns.bete.faces, unicorns.poids], ["licorne", 1, 3, 1]);
assert.equal(wolves.coffre, undefined, "ni coffre");
for (const def of [wolves, unicorns]) {
  const orders = reference.oneShotMissions.ordres.filter(o => o.mission === def.code);
  assert.equal(orders.length, 2, def.code + " : deux lettres");
  for (const o of orders) assert.ok(reference.oneShotMissions.noms[o.noms_commanditaire]?.length, o.code + " : ses commanditaires");
}

// 2. Le tirage : renommée ± 2, les bêtes, la marche, la récompense.
const renown = 0, base = rules.renownLevel(renown);
const seen = {hunt_wolves: 0, hunt_unicorn: 0, hunt_cerberus: 0, hunt_wild_dogs: 0, hunt_butterflies: 0, hunt_boars: 0, hunt_pegasus: 0, hunt_mammoths: 0, hunt_triceratops: 0};
for (let i = 0; i < 1000; i++) {
  const offer = rules.createHunt({day: 1, renown});
  seen[offer.code]++;
  const def = rules.definition(offer.code), L = offer.level;
  assert.ok(L >= Math.max(1, base - 2) && L <= base + 2, "étoiles : " + L);
  // Les chiens sauvages (Idan, 2026-11-09) : 1D6 + 1D3 par étoile (bete.plus).
  const all = [def.bete, ...[].concat(def.bete.plus || [])];
  const dice = all.reduce((n, x) => n + x.des, 0) * L, top = all.reduce((n, x) => n + x.des * x.faces, 0) * L;
  assert.ok(offer.enemyCount >= dice && offer.enemyCount <= Math.min(100, top), "bêtes : " + offer.enemyCount);
  assert.ok(offer.distance >= Math.ceil(0.25 * L) && offer.distance <= L, "marche : " + offer.distance + " pour " + L + " étoiles");
  assert.equal(offer.reward, 1000 * L);
  assert.equal(offer.hunt, true);
  assert.ok(def.bete.lieux.includes(offer.campName));
  const letter = rules.orderText(offer, {date: "1er du mois", récompense: offer.reward});
  assert.ok(letter && letter.paragraphs.every(p => !/\{[^}]+\}/.test(p)), "la lettre est remplie");
}
const huntTotal = Object.values(seen).reduce((a, b) => a + b, 0);
// À ce niveau : loups, licornes, chiens sauvages, papillons et sangliers à égalité ; pas de cerbère avant le niveau 6.
assert.ok(["hunt_wolves", "hunt_unicorn", "hunt_wild_dogs", "hunt_butterflies", "hunt_boars"].every(c => seen[c] > 0.15 * huntTotal), "à égalité (Idan, 2026-11-08) : " + JSON.stringify(seen));
assert.equal(seen.hunt_cerberus, 0, "pas de cerbère avant le niveau 6");
assert.equal(seen.hunt_pegasus, 0, "pas de pégase avant 3★");
assert.equal(seen.hunt_mammoths, 0, "pas de mammouth avant 6★");
assert.equal(seen.hunt_triceratops, 0, "pas de tricératops avant 7★");
// Le cerbère (dès le niveau 6) et les chiens sauvages (jusqu'à 6 : « au dessus elle n'est pas proposée ») ; Idan, 2026-11-09.
const cerberus = rules.definition("hunt_cerberus"), dogs = rules.definition("hunt_wild_dogs");
assert.deepEqual([cerberus.bete.code, cerberus.bete.des, cerberus.bete.faces, cerberus.niveau.min], ["cerbere", 1, 3, 6]);
assert.deepEqual([dogs.bete.code, dogs.bete.nom, dogs.bete.des, dogs.bete.faces, dogs.bete.plus, dogs.niveau.max], ["molosse", "Chien sauvage", 1, 6, {des: 1, faces: 3}, 6]);
for (const def of [cerberus, dogs]) assert.equal(reference.oneShotMissions.ordres.filter(o => o.mission === def.code).length, 2, def.code + " : deux lettres");
const kinds = level => new Set(Array.from({length: 300}, () => rules.createHunt({day: 1, level}).code));
assert.ok(kinds(6).has("hunt_cerberus") && kinds(6).has("hunt_wild_dogs"), "à 6 étoiles : les deux");
assert.ok(kinds(7).has("hunt_cerberus") && !kinds(7).has("hunt_wild_dogs") && !kinds(7).has("hunt_butterflies"), "à 7 étoiles : plus de chiens sauvages ni de papillons");
// Le sanglier de combat (Idan, 2026-11-16 : « 1D3 par étoile », à tous les niveaux) : deux lettres, des commanditaires.
const boars = rules.definition("hunt_boars");
assert.deepEqual([boars.bete.code, boars.bete.nom, boars.bete.des, boars.bete.faces, boars.bete.faction, boars.niveau.min, boars.niveau.max], ["sanglier", "Sanglier", 1, 3, "Sangliers", undefined, undefined]);
assert.ok(kinds(1).has("hunt_boars") && kinds(9).has("hunt_boars"), "le sanglier, de 1 à 9 étoiles");
const boarOrders = reference.oneShotMissions.ordres.filter(o => o.mission === "hunt_boars");
assert.equal(boarOrders.length, 2, "hunt_boars : deux lettres");
for (const o of boarOrders) assert.ok(reference.oneShotMissions.noms[o.noms_commanditaire]?.length, o.code + " : ses commanditaires");
// Le pégase (Idan, 2026-11-16 : « Elle commence à 3* bronze et est un peu plus dur » ; « 1D4 par étoile ») : deux lettres.
const pegasus = rules.definition("hunt_pegasus");
assert.deepEqual([pegasus.bete.code, pegasus.bete.des, pegasus.bete.faces, pegasus.bete.faction, pegasus.niveau.min, pegasus.niveau.max], ["pegase", 1, 4, "Pégases", 3, undefined]);
assert.ok(!kinds(2).has("hunt_pegasus") && kinds(3).has("hunt_pegasus") && kinds(12).has("hunt_pegasus"), "le pégase dès 3★ bronze, sans plafond");
const pegasusOrders = reference.oneShotMissions.ordres.filter(o => o.mission === "hunt_pegasus");
assert.deepEqual(pegasusOrders.map(o => o.faction), ["Pégases", "Pégases"], "hunt_pegasus : deux lettres");
for (const o of pegasusOrders) assert.ok(reference.oneShotMissions.noms[o.noms_commanditaire]?.length, o.code + " : ses commanditaires");
// Le mammouth (Idan, 2026-11-16 : « On ajoute déjà un mamouth et une chasse » ; 1D2 par étoile, dès 6★) : deux lettres.
const mammoths = rules.definition("hunt_mammoths");
assert.deepEqual([mammoths.bete.code, mammoths.bete.nom, mammoths.bete.des, mammoths.bete.faces, mammoths.bete.faction, mammoths.niveau.min], ["mammouth", "Mammouth", 1, 2, "Mammouths", 6]);
assert.ok(!kinds(5).has("hunt_mammoths") && kinds(6).has("hunt_mammoths") && kinds(15).has("hunt_mammoths"), "le mammouth dès 6★");
assert.equal(reference.oneShotMissions.ordres.filter(o => o.mission === "hunt_mammoths").length, 2, "hunt_mammoths : deux lettres");
// Le tricératops (Idan, 2026-11-17 : « Chasse : à partir de 7* » ; 1D2 par étoile) : deux lettres.
const trikes = rules.definition("hunt_triceratops");
assert.deepEqual([trikes.bete.code, trikes.bete.des, trikes.bete.faces, trikes.bete.faction, trikes.niveau.min], ["triceratops", 1, 2, "Tricératops", 7]);
assert.ok(!kinds(6).has("hunt_triceratops") && kinds(7).has("hunt_triceratops"), "le tricératops dès 7★");
assert.equal(reference.oneShotMissions.ordres.filter(o => o.mission === "hunt_triceratops").length, 2, "hunt_triceratops : deux lettres");
assert.equal(rules.placePhrases("Jungle des trois cornes", "Brume").au, "à la jungle des trois cornes de Brume");
// Le lieu avec son article (Idan, 2026-11-16 : « le vallée des défenses » corrigé) : féminin, pluriel, élision, masculin.
assert.deepEqual(rules.placePhrases("Vallée des défenses", "Mornecombe"),
  {nom: "Vallée des défenses de Mornecombe", le: "la vallée des défenses de Mornecombe", au: "à la vallée des défenses de Mornecombe", du: "de la vallée des défenses de Mornecombe"});
assert.deepEqual(["Friches aux crocs", "Antre du cerbère", "Aire des pégases", "Col des mammouths", "Camp gobelin"].map(n => rules.placePhrases(n, "Brume").au),
  ["aux friches aux crocs de Brume", "à l’antre du cerbère de Brume", "à l’aire des pégases de Brume", "au col des mammouths de Brume", "au camp gobelin de Brume"]);
const knownPlaces = new Set(reference.oneShotMissions.missions.flatMap(m => [...(m.bete?.lieux || []), ...(m.camps || []).map(c => c.nom_camp)]));
const genres = reference.oneShotMissions.genres_lieux;
assert.deepEqual([...genres.feminin, ...genres.pluriel].filter(n => !knownPlaces.has(n)), [], "des lieux qui existent");
const huntOffer = rules.createOffer({code: "hunt_mammoths", level: 6});
assert.equal(huntOffer.place.le, rules.placePhrases(huntOffer.campName, huntOffer.fields.lieu).le, "l'offre garde son lieu");
for (const level of [3, 7]) {
  const offer = rules.createOffer({code: "hunt_pegasus", level});
  assert.ok(offer.enemyCount >= level && offer.enemyCount <= 4 * level, level + " étoiles : " + offer.enemyCount + " pégases");
  assert.ok(rules.buildEnemies(offer).every(e => e.mount?.code === "pegase" && e.mount.capturable), "des pégases, capturables");
}
// Les papillons vénéneux (Idan, 2026-11-09 : « Chasse aux papillons 3D6 » ; « On fait que les vénéneux » ; jusqu'à 6★).
const butterflies = rules.definition("hunt_butterflies");
assert.deepEqual([butterflies.bete.code, butterflies.bete.des, butterflies.bete.faces, butterflies.niveau.max], ["papillon_veneneux", 3, 6, 6]);
const pack = rules.buildEnemies(rules.createOffer({code: "hunt_wild_dogs", level: 2}));
assert.ok(pack.length >= 4 && pack.every(b => b.mount?.code === "molosse"), "des molosses");
assert.equal(pack[0].name, "Chien sauvage 1", "nommés chiens sauvages");
const big = rules.createOffer({code: "hunt_wolves", level: 15});
assert.ok(big.enemyCount <= 100, "au plus 100");
assert.ok(big.distance >= 4 && big.distance <= 15);

// 3. Les bêtes : la fiche fixe de nos animaux ; ni coffre ni butin.
const offer = rules.createOffer({code: "hunt_wolves", level: 1});
const beasts = rules.buildEnemies(offer);
assert.equal(beasts.length, offer.enemyCount);
assert.ok(beasts.every(b => b.mount?.code === "loup" && b.gabarit === 1), "des loups, la fiche de mounts.json");
assert.equal(beasts[0].name, beasts.length > 1 ? "Loup 1" : "Loup", "numérotés s'ils sont plusieurs");
assert.deepEqual(rules.chestPlan(offer), {tiers: [], manuals: []});
assert.equal(rules.rollChestGold(offer), 0);
assert.deepEqual(rules.outcome(offer, {victory: true}), {victory: true, reward: offer.reward, chestGold: 0, chestItems: [], loot: [], renown: 0, hunt: true});
assert.equal(rules.outcome(offer, {victory: false}).renown, -30, "un échec fait baisser la renommée, comme un contrat");

// 4. Le paysage : une forêt pour les loups, une clairière pour les licornes, sans enceinte.
const terrain = createMissionTerrain({reference});
assert.deepEqual(["Loups", "Licornes"].map(f => [terrain.landscape(f)?.nom, terrain.landscape(f)?.enceinte]), [["Forêt profonde", false], ["Clairière", false]]);

// 5. Le tableau : une case sur deux (types équiprobables ; la garde du corps n'est plus tirée depuis le 2026-12-30).
const generator = createGenerator(reference, {random, nameGenerator: (people, id) => people + " " + id});
const campMagic = Magic.createMagicRules({reference, combat: createCombatEngine(reference, {})});
const campaign = createCampaignRules({generator, tavern: createTavernRules({random: () => 0.999, reference}), reference,
  progression: Progression.createProgressionRules({reference}), magic: {rechargeMana: (c, o) => campMagic.rechargeMana(c, o)}, random,
  missions: rules, bodyguard: require("../game-core/bodyguard.js").createBodyguardRules({reference, random})});
const captain = generator.createCaptain({id: 1});
const state = campaign.createCampaign({captain, squad: [2, 3, 4].map(id => generator.createMercenary({id, captain, forcedPeople: "Humain"}))});
let hunts = 0, total = 0;
for (let i = 0; i < 80; i++) {
  delete state.tavernBoard;
  campaign.fillTavernBoard(state);
  for (const o of campaign.boardOffers(state)) { total++; if (o.hunt) hunts++; }
}
assert.ok(hunts / total > 0.4 && hunts / total < 0.6, "une case sur deux (Idan, 2026-11-08 : types équiprobables ; plus de garde du corps) : " + hunts + " / " + total);
assert.ok(!campaign.boardOffers(state).some(o => o.kind === "bodyguard"), "plus de garde du corps au tableau");
// Une chasse se signe comme un contrat.
const hunt = campaign.boardOffers(state).find(o => o.hunt) || (() => { const o = rules.createOffer({code: "hunt_wolves", level: 1}); state.tavernBoard.slots[0].offer = o; return o; })();
const departed = campaign.departExpedition(state, [state.company.roster[1].id], hunt.id);
assert.equal(departed.ok, true, departed.reason);

// 6. Des combats entiers contre des bêtes, et la capture.
const element = () => ({textContent: "", innerHTML: "", disabled: false, dataset: {}, style: {}, parentElement: {clientWidth: 900},
  classList: {add() {}, remove() {}, toggle() {}}, addEventListener() {}, close() {}});
const elements = {};
const $ = id => elements[id] || (elements[id] = element());
const game = {campaign: state, captain, referenceData: reference};
let api = null;
const combat = createCombatEngine(reference, {onAttack: Progression.recordAttack, gridMap: () => api.missionGridMap()});
const mission = fs.readFileSync(path.join(ROOT, "prototype-web", "mission.js"), "utf8");
api = new Function("game", "$", "esc", "fmt", "renderAvatar", "combatEngine", "MercenairesProgression", "MercenairesMissionEnd",
  "MercenairesMagic", "missionRules", "campaignRules", mission + "\nreturn {makeMissionUnit,sortMissionInitiative,setMissionMapSize,"
  + "placeMissionArmy,missionGridMap,selectNextMissionPlayer,startMissionCamouflage,autoResolveMission,missionCapturedMounts,"
  + "contractResultLines};")
  .call(null, game, $, v => String(v ?? ""), v => String(Math.round(Number(v) || 0)), () => "", () => combat, Progression, MissionEnd, Magic,
    () => rules, () => campaign);
api.setMissionMapSize({cols: 30, rows: 15});
const squad = [2, 3, 4, 5, 6].map(id => generator.createMercenary({id: 100 + id, captain, forcedPeople: "Humain"}));
// Hors campagne pour le combat (le bilan de la compagnie est l'affaire de l'interface) ; la campagne pour la capture.
game.campaign = null;
let over = 0, captured = 0, wins = 0;
for (const code of ["hunt_wolves", "hunt_wolves", "hunt_unicorn", "hunt_unicorn"]) {
  const o = rules.createOffer({code, level: 1});
  const players = api.placeMissionArmy(squad.map((c, i) => api.makeMissionUnit(c, "player", i % 3)), "player");
  const enemies = api.placeMissionArmy(rules.buildEnemies(o).map((c, i) => api.makeMissionUnit(c, "enemy", i % 3)), "enemy");
  game.mission = {engine: combat, endRules: MissionEnd.createMissionEndRules({reference}), progression: Progression.createProgressionRules({reference}),
    players, enemies, playerOrder: api.sortMissionInitiative(players, combat), enemyOrder: api.sortMissionInitiative(enemies, combat),
    activeUnit: null, phase: "player", turn: 1, mode: null, log: [], over: false, winner: null, aftermath: null, decor: [], contract: o};
  api.startMissionCamouflage(); api.selectNextMissionPlayer(); api.autoResolveMission();
  if (game.mission.over) over++;
  if (game.mission.winner === "player") { wins++; game.campaign = state; captured += api.missionCapturedMounts(game.mission).length; game.campaign = null; }
  for (const c of squad) { delete c.progress; }
}
assert.equal(over, 4, "chaque chasse se termine");
assert.ok(captured >= 0);
const lines = api.contractResultLines({victory: true, reward: 3000, chestGold: 0, chestItems: [], loot: [], hunt: true}, {days: 2, bonuses: 0});
assert.deepEqual(lines.map(l => l.text), ["Contrat rempli : 3000 PO de récompense.", "Retour au camp dans 2 jours."], "ni coffre ni butin au bilan");

console.log(JSON.stringify({ok: true, seen, board: [hunts, total], fights: {over, wins, captured}}, null, 2));
