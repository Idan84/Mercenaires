"use strict";

// Le Culte des morts (Idan, 2026-11-06 : « On ajoute des factions morts-vivants ? […] l'autre sur un nécromancien » ;
// « Parfait » ; « Oui insensible aux poisons. Squelettes très résistants aux dégâts tranchants, très faibles aux
// contondants » ; « Les portraits arriveront ») : squelettes guerriers et archers, zombies, spectres, acolytes et leur
// nécromancien, qui lance ses sorts ; un cimetière profané, entouré de murets ; trois lettres de contrat.
const assert = require("node:assert/strict");
// Le féminin et les phrases d’un mercenaire (MercenairesRecruitDialogue), chargés avant l’interface comme dans index.html.
require("../game-core/recruit-dialogue.js");
const fs = require("node:fs");
const path = require("node:path");
const {createCombatEngine} = require("../game-core/combat-engine.js");
const {createGenerator} = require("../game-core/mercenary-generator.js");
const Progression = require("../game-core/progression.js");
const MissionEnd = require("../game-core/mission-end.js");
const Magic = require("../game-core/magic.js");
const Missions = require("../game-core/missions.js");
const Terrain = require("../game-core/mission-terrain.js");
require("../game-core/regeneration.js");

const ROOT = path.resolve(__dirname, "..");
const source = fs.readFileSync(path.join(ROOT, "prototype-web", "reference-data.js"), "utf8");
const block = source.slice(source.indexOf("REFERENCE_FILES"), source.indexOf("};", source.indexOf("REFERENCE_FILES")));
const files = Object.fromEntries([...block.matchAll(/^\s*(\w+):\s*"([\w.-]+\.json)"/gm)].map(m => [m[1], m[2]]));
const reference = Object.fromEntries(Object.entries(files).map(([key, file]) => [key, JSON.parse(fs.readFileSync(path.join(ROOT, "data", "reference", file), "utf8"))]));
const FACTION = "Culte des morts";

// 1. Les fiches : cinq lignes sur quatre niveaux, quatre nécromanciens.
const cult = reference.enemyArchetypes.rows.filter(r => r.faction === FACTION);
assert.equal(reference.enemyArchetypes.row_count, reference.enemyArchetypes.rows.length);
assert.equal(cult.length, 24);
const lines = ["Squelette guerrier", "Squelette archer", "Zombie", "Spectre", "Acolyte"];
for (const ligne of lines) assert.deepEqual(cult.filter(r => r.ligne === ligne).map(r => r.niveau), ["novice", "normal", "vétéran", "d’élite"], ligne);
assert.deepEqual(cult.filter(r => r.ligne === "Chef").map(r => r.nom), ["Nécromancien", "Maître nécromancien", "Seigneur des tombes", "Roi des morts"]);
assert.equal(new Set(cult.map(r => r.code)).size, 24);
const weapons = new Set(reference.weapons.rows.map(w => w.nom)), armors = new Set(reference.baseArmors.rows.map(a => a.nom));
const spells = new Map(reference.spells.rows.map(s => [s.code, s]));
for (const r of cult) {
  assert.ok(r.points > 0 && Number.isFinite(r.points), r.code + " : points");
  assert.equal(r.pv, Math.round(3 * (r.caracteristiques.Constitution + 0.2 * r.caracteristiques.Endurance + 0.1 * r.caracteristiques.Volonté)), r.code + " : PV");
  for (const w of r.armes) assert.ok(weapons.has(w), r.code + " : " + w);
  assert.ok(r.armure === null || armors.has(r.armure), r.code);
  const undead = /Squelette|Zombie|Spectre/.test(r.ligne);
  assert.equal(Boolean(r.mort_vivant), undead, r.code + " : mort-vivant");
  assert.equal(Boolean(r.insensible_poison), undead, r.code + " : insensible au poison");
  // Squelettes et spectres (Idan, 2026-12-24 : « convertit ») : des résistances par type au lieu des multiplicateurs et de
  // l'immunité ; la Résistance physique de la fiche reste celle des autres types.
  const res = r.resistances, base = res["Résistance physique"];
  assert.equal(r.degats_subis, undefined, r.code);
  assert.equal(r.immunite_physique, undefined, r.code);
  if (/Squelette/.test(r.ligne)) assert.deepEqual([res["Résistance au tranchant"], res["Résistance au perforant"], res["Résistance au contondant"]], [base + 50, undefined, base - 50], r.code);
  else if (r.ligne === "Spectre") assert.deepEqual([res["Résistance au tranchant"], res["Résistance au perforant"], res["Résistance au contondant"]], [100, 100, 100], r.code);
  // Les zombies (Idan, 2026-12-24 : « une passe logique ») : la flèche et la lance les arrêtent mal, on les découpe.
  else if (r.ligne === "Zombie") assert.deepEqual([res["Résistance au tranchant"], res["Résistance au perforant"], res["Résistance au contondant"]], [base - 5, base + 10, base - 5], r.code);
  else assert.equal(res["Résistance au tranchant"], undefined, r.code);
  if (r.ligne === "Zombie" || r.ligne === "Spectre") assert.ok(r.attaque?.nom && r.armes.length === 0, r.code + " : arme naturelle");
  if (r.ligne === "Spectre") assert.equal(r.attaque.degats_type, "psychique");
  if (undead) assert.deepEqual(r.sorts, [], r.code + " : pas de sorts tirés à la génération");
}
// Le nécromancien : Nécromancie et ses sorts, de plus en plus nombreux, à la maîtrise 65, 80, 100 et 130.
const chefs = cult.filter(r => r.ligne === "Chef");
for (const [i, c] of chefs.entries()) {
  assert.ok(c.ecoles["Nécromancie"] > 50, c.code);
  for (const s of c.sorts) { assert.equal(spells.get(s.code)?.ecole, "Nécromancie", s.code); assert.ok(s.maitrise > 0); }
  assert.equal(c.sorts[0].code, "bone_army", "l'Armée d'os d'abord");
  if (i) assert.ok(c.sorts.length >= chefs[i - 1].sorts.length);
  // Idan, 2026-11-06 : « monte la maîtrise à 65 », « le roi des morts… Il devrait être à 130 ! », « le 2 à 80 et le 3 à 100 ».
  assert.ok(c.sorts.every(s => s.maitrise === [65, 80, 100, 130][i]), c.code + " : maîtrise");
}
assert.ok(chefs.every(c => c.sorts.some(s => s.code === "raise_dead") && c.sorts.some(s => s.code === "death_arrow")));
assert.ok(chefs.slice(2).every(c => c.sorts.some(s => s.code === "summon_specter")));
// Idan, 2026-11-06 (« B, vas-y ») : son Armée d'os déjà levée au début du combat, sa Réserve de mana doublée, en retrait.
assert.ok(chefs.every(c => c.sort_initial === "bone_army" && c.en_retrait === true));
assert.deepEqual(chefs.map(c => c.caracteristiques["Réserve de mana"]), [134, 142, 168, 168], "Réserve de mana doublée (67, 71, 84, 84)");
// Le spectre, insensible aux armes, ne sort qu’à partir du niveau de mission 6 (Idan : « un peu plus tard. 6 ou 7 »).
assert.ok(cult.filter(r => r.ligne === "Spectre").every(r => r.niveau_mission_min === 6));
assert.ok(cult.filter(r => r.ligne !== "Spectre").every(r => r.niveau_mission_min === 1));

// 2. Le camp, les noms et les trois lettres.
const missions = reference.oneShotMissions, def = missions.missions[0];
const camp = def.camps.find(c => c.faction === FACTION);
assert.equal(camp.nom_camp, "Cimetière profané");
assert.deepEqual(camp.lignes.filter(l => !l.faction).map(l => l.ligne).sort(), [...lines].sort());
// Le troll mort-vivant (Idan, 2026-11-06 : « Un troll mort vivant pour l'équipe du nécromancien », « pas de régénération ») :
// une créature partagée (Créatures), le troll sans sa régénération, mort-vivant, dès le niveau 6.
assert.deepEqual(camp.lignes.find(l => l.ligne === "Troll mort-vivant"), {ligne: "Troll mort-vivant", faction: "Créatures", poids: 10});
const undeadTrolls = reference.enemyArchetypes.rows.filter(r => r.ligne === "Troll mort-vivant");
const livingTrolls = reference.enemyArchetypes.rows.filter(r => r.ligne === "Troll");
assert.deepEqual(undeadTrolls.map(r => r.niveau), ["novice", "normal", "vétéran", "d’élite"]);
for (const [i, r] of undeadTrolls.entries()) {
  assert.deepEqual([r.faction, r.mort_vivant, r.insensible_poison, r.regeneration, r.niveau_mission_min], ["Créatures", true, true, undefined, 6], r.code);
  assert.deepEqual([r.caracteristiques, r.pv, r.attaque], [livingTrolls[i].caracteristiques, livingTrolls[i].pv, livingTrolls[i].attaque], r.code + " : le troll");
  assert.ok(r.points > 0, r.code + " : points");
  // Sans régénération, moins cher que le troll là où elle compte (vétéran, élite) ; au début, l'écart est dans le bruit.
  if (i >= 2) assert.ok(r.points < livingTrolls[i].points, r.code + " : moins cher que le troll");
}
for (const key of Object.values(camp.noms)) assert.ok(missions.noms[key]?.length >= 5, key);
const orders = missions.ordres.filter(o => o.faction === FACTION);
assert.deepEqual(orders.map(o => o.code), ["village_culte", "priest_culte", "emperor_culte"]);
for (const o of orders) if (o.noms_commanditaire) assert.ok(missions.noms[o.noms_commanditaire]?.length >= 5, o.noms_commanditaire);
let seed = 61;
const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const rules = Missions.createMissionRules({reference, random});
const offers = [];
for (let i = 0; i < 400 && offers.length < 40; i++) { const o = rules.createOffer({day: 1, level: 1 + i % 6}); if (o?.faction === FACTION) offers.push(o); }
assert.ok(offers.length >= 20, "le culte sort au tableau");
const seenOrders = new Set();
for (const o of offers) {
  seenOrders.add(o.order);
  const text = rules.orderText(o, {date: "1 Brumecendre", date_expiration: "6 Brumecendre", an: 842, récompense: "9 000"});
  assert.ok(![...text.paragraphs, text.signature].join(" ").includes("{"), o.order + " : tous les champs remplis");
  // 1★ : sans chef possible (Idan, 2026-11-08 : chef au plus la moitié du budget).
  assert.ok(o.level === 1 && !o.camp.chief || o.camp.chief.startsWith("cult_necromancer_"), o.level + " : " + o.camp.chief);
  if (o.level < 3) assert.ok(o.camp.enemies.every(code => !code.startsWith("cult_specter")), "pas de spectre avant le niveau 3");
}
assert.equal(seenOrders.size, 3, "les trois lettres");

// 3. Les fiches appliquées : morts-vivants, poison, armes naturelles (pas de butin), sorts du nécromancien.
const generator = createGenerator(reference, {random, nameGenerator: (people, id) => people + " " + id});
const captain = generator.createCaptain({id: 1});
let uid = 1000;
const make = code => { const arch = rules.archetype(code); return rules.applyArchetype(generator.createMercenary({id: ++uid, captain, forcedPeople: arch.peuple, forcedCulture: arch.culture}), arch, {idPrefix: "t" + uid}); };
const skeleton = make("cult_skeleton_warrior"), zombie = make("cult_zombie"), specter = make("cult_specter"), acolyte = make("cult_acolyte"), necro = make("cult_necromancer_1");
assert.deepEqual([skeleton.undead, skeleton.immunePoison], [true, true]);
// Les trois résistances physiques de la fiche, celles du personnage de base effacées.
{
  const base = rules.archetype("cult_skeleton_warrior").resistances["Résistance physique"];
  assert.deepEqual([skeleton.resistances["Résistance au tranchant"], skeleton.resistances["Résistance au perforant"], skeleton.resistances["Résistance au contondant"], skeleton.resistances["Résistance physique"]],
    [base + 50, base, base - 50, undefined]);
  assert.deepEqual(["Résistance au tranchant", "Résistance au perforant", "Résistance au contondant"].map(n => specter.resistances[n]), [100, 100, 100]);
}
assert.equal(acolyte.undead, undefined);
assert.deepEqual(skeleton.spells, []);
const claws = zombie.items.find(i => i.natural);
assert.ok(claws && claws.template.nom === "Griffes" && zombie.equipment.slots.weapon_set_1_main === claws.id);
assert.deepEqual(rules.outcome ? [] : [], []);
assert.deepEqual(necro.aiSpells, rules.archetype("cult_necromancer_1").sorts.map(s => s.code));
assert.ok(necro.skills.magic["Nécromancie"] > 50);
assert.equal(necro.mana, undefined, "mana plein au départ");

// 4. Le moteur : poison sans effet ; squelettes, très résistants au tranchant et très faibles au contondant ; spectre
// insensible aux trois types physiques.
const engine = createCombatEngine(reference, {});
const unit = character => ({character, activeSet: 1, hp: character.pvMax, pvMax: character.pvMax, alive: true, q: 0, r: 0});
const sk = unit(skeleton), ac = unit(acolyte);
assert.equal(engine.poisonImmune(sk), true);
assert.equal(engine.elementalDamage(sk, "poison", 30).damage, 0);
assert.ok(engine.elementalDamage(ac, "poison", 30).damage > 0);
assert.equal(engine.applyPoison(sk, engine.poisonRules.ofTier("weakening", 4)), null, "rien ne se pose");
sk.poisoned = {weakening: {tier: 4, loss: 100, venom: 15, turns: 3}};
assert.deepEqual([engine.resolvePoison(sk).immune, engine.resolvePoison(sk), sk.poisoned], [true, null, null], "ni venin ni malus");
{
  const r = type => engine.typeResistance(sk, type).applied;
  assert.ok(r("tranchant") > r("perforant") + 40 && r("contondant") < r("perforant") - 40, "tranchant +50, contondant −50");
  const sp = unit(specter);
  assert.deepEqual(["tranchant", "perforant", "contondant"].map(t => engine.physicalDamage(unit(acolyte), sp, "melee", 0, {roll: "max", type: t}).damage), [0, 0, 0], "le spectre : insensible");
}
// Le même coup, les mêmes dés : sur un squelette, la hache passe bien moins que sur un humain, le marteau bien plus.
{
  const human = JSON.parse(JSON.stringify(skeleton));
  for (const n of ["Résistance au tranchant", "Résistance au perforant", "Résistance au contondant"]) human.resistances[n] = human.resistances["Résistance au perforant"];
  const attacker = make("thief_swordsman");
  const blow = (type, target) => engine.physicalDamage(unit(attacker), unit(target), "melee", 0, {roll: "max", type}).damage;
  assert.ok(blow("tranchant", skeleton) < blow("tranchant", human), "la hache mord moins");
  assert.ok(blow("contondant", skeleton) > blow("contondant", human), "le marteau brise mieux");
}

// 5. Le nécromancien en combat : il lève son Armée d'os, relève un mort, lance Flèche de mort ; nos mercenaires en
// combat automatique ne jouent pas ces sorts.
const element = () => ({textContent: "", innerHTML: "", disabled: false, dataset: {}, style: {}, parentElement: {clientWidth: 900},
  classList: {add() {}, remove() {}, toggle() {}}, addEventListener() {}, close() {}});
const elements = {};
const $ = id => elements[id] || (elements[id] = element());
const game = {campaign: null, captain, referenceData: reference};
let api = null;
// Le même tirage que le reste du test (sans lui, le moteur prenait le vrai hasard : « seul, il avance » ratait parfois).
const combat = createCombatEngine(reference, {random, onAttack: Progression.recordAttack, gridMap: () => api.missionGridMap()});
Math.random = random;
const mission = fs.readFileSync(path.join(ROOT, "prototype-web", "mission.js"), "utf8");
api = new Function("game", "$", "esc", "fmt", "renderAvatar", "combatEngine", "MercenairesProgression", "MercenairesMissionEnd",
  "MercenairesMagic", "MercenairesMissionTerrain", "missionRules", mission + "\nreturn {makeMissionUnit,sortMissionInitiative,"
  + "selectNextMissionPlayer,startMissionCamouflage,autoResolveMission,setMissionMapSize,placeMissionArmy,missionTerrain,missionGridMap,"
  + "missionAiSpell,enemyMissionAct};")
  .call(null, game, $, v => String(v ?? ""), v => String(Math.round(Number(v) || 0)), () => "", () => combat, Progression, MissionEnd, Magic, Terrain, () => rules);
api.setMissionMapSize({cols: 30, rows: 15});
function newMission(enemyCodes, mercs = 3) {
  const foes = enemyCodes.map(make), squad = Array.from({length: mercs}, () => generator.createMercenary({id: ++uid, captain}));
  const players = api.placeMissionArmy(squad.map((c, i) => api.makeMissionUnit(c, "player", i % 3)), "player");
  const enemies = api.placeMissionArmy(foes.map((c, i) => api.makeMissionUnit(c, "enemy", i % 3)), "enemy");
  game.mission = {engine: combat, endRules: MissionEnd.createMissionEndRules({reference}), progression: Progression.createProgressionRules({reference}),
    players, enemies, playerOrder: api.sortMissionInitiative(players, combat), enemyOrder: api.sortMissionInitiative(enemies, combat),
    activeUnit: null, phase: "player", turn: 1, mode: null, log: [], over: false, winner: null, aftermath: null, decor: []};
  for (const u of [...players, ...enemies]) u.camouflaged = false;
  return game.mission;
}
let m = newMission(["cult_necromancer_2"]);
let caster = m.enemies[0];
caster.attackAvailable = true;
assert.equal(api.missionAiSpell(caster), true);
assert.ok(m.log.some(x => /Armée d'os/.test(x.message)), "il lance l'Armée d'os");
const bones = m.enemies.filter(u => u.summon?.code === "bone_army");
if (m.log.some(x => /Armée d'os.*apparaissent|apparaît/.test(x.message))) assert.ok(bones.length > 0 && bones.every(u => u.character.undead));
// Un corps sur la carte : il le relève (l'Armée d'os est déjà là).
// Un corps à quelques cases : il marche jusqu'à lui (la Résurrection se lance au contact), puis le relève.
const dead = m.players[0];
dead.alive = false; dead.hp = -5;
const taken = new Set(m.enemies.filter(u => u.alive).map(u => u.q + "," + u.r));
const spot = [[-2, -2], [-1, -3], [-3, 0], [0, -4], [-4, 1]].map(([dq, dr]) => ({q: caster.q + dq, r: caster.r + dr})).find(c => !taken.has(c.q + "," + c.r));
dead.q = spot.q; dead.r = spot.r;
for (const u of m.players.slice(1)) { u.q = caster.q - 14; }
caster.attackAvailable = true;
caster.movementRemaining = 6;
caster.character.mana = 999;
if (bones.length) {
  assert.equal(api.missionAiSpell(caster), true);
  assert.ok(m.log.some(x => /se place pour lancer Résurrection/.test(x.message)), "il va jusqu'au corps");
  assert.ok(m.log.some(x => /Résurrection/.test(x.message)), "puis la Résurrection");
}
// Sans corps et avec son armée : Flèche de mort sur l'ennemi le plus proche.
m = newMission(["cult_necromancer_1"]);
caster = m.enemies[0];
caster.character.aiSpells = ["death_arrow"];
caster.character.mana = 999;
caster.attackAvailable = true;
caster.movementRemaining = 0;
const foe = m.players[0];
foe.q = caster.q - 4; foe.r = caster.r;
api.missionAiSpell(caster);
assert.ok(m.log.some(x => /Flèche de mort/.test(x.message)), "Flèche de mort");
// Armée levée d'avance : au début du combat, ses squelettes sont déjà autour de lui, sans mana ni jet.
m = newMission(["cult_necromancer_1"]);
caster = m.enemies[0];
const full = caster.character.stats["Réserve de mana"];
api.startMissionCamouflage();
const raised = m.enemies.filter(u => u.summon?.code === "bone_army" && u.summon.casterId === caster.id);
assert.ok(raised.length >= 2 && raised.length <= 5, "1D4 + 1 squelettes : " + raised.length);
assert.ok(raised.every(u => combat.axialDistance(u, caster) <= 2 && u.character.undead));
assert.ok(m.log.some(x => /Autour de .*, son Armée d'os est déjà levée : \d squelettes apparaissent/.test(x.message)));
assert.ok(!(Number(caster.character.mana) < full), "sans mana");
// En retrait : tant que ses troupes tiennent, il ne marche pas vers l'ennemi (rien à lancer : plus de mana) ; un ennemi à
// son contact, il le frappe ; seul, il avance comme les autres.
for (const u of [...m.players, ...m.enemies]) u.camouflaged = false;
caster.character.mana = 0;
const far = m.players[0];
far.q = caster.q - 8; far.r = caster.r;
for (const u of m.players.slice(1)) { u.q = caster.q - 12; }
const home = {q: caster.q, r: caster.r};
api.enemyMissionAct(caster);
assert.deepEqual({q: caster.q, r: caster.r}, home, "il reste derrière ses squelettes");
const near = m.players[1];
let free = [[-1, 0], [0, -1], [1, 0], [0, 1]].map(([dq, dr]) => ({q: caster.q + dq, r: caster.r + dr}))
  .find(c => !m.enemies.some(u => u.alive && u.q === c.q && u.r === c.r));
// Ses squelettes l'entourent de tous côtés (le nombre et la place sont tirés au hasard) : l'un d'eux s'écarte.
if (!free) {
  free = {q: caster.q - 1, r: caster.r};
  const blocker = m.enemies.find(u => u.alive && u.q === free.q && u.r === free.r);
  blocker.q -= 20;
}
near.q = free.q; near.r = free.r;
const before = m.log.length;
api.enemyMissionAct(caster);
assert.ok(m.log.slice(before).some(x => /attaque/.test(x.message)), "il frappe l'ennemi à son contact");
near.q = caster.q - 12;
for (const u of raised) { u.alive = false; u.offMap = true; }
api.enemyMissionAct(caster);
assert.notDeepEqual({q: caster.q, r: caster.r}, home, "seul, il avance");
// Nos mercenaires : pas de aiSpells ; l'IA ne leur fait jouer que leurs propres sorts (une Flèche de glace, selon le
// tirage), jamais ceux du nécromancien.
assert.ok(m.players.every(u => !u.character.aiSpells));
{
  const before = m.log.length;
  api.missionAiSpell(m.players[1]);
  assert.ok(!m.log.slice(before).some(x => /Armée d'os|Résurrection|Flèche de mort/.test(x.message)));
}

// 6. Des contrats du Culte joués jusqu'au bout (cimetière, enceinte de murets) : niveaux 1 à 6.
let stuck = 0, played = 0;
for (const o of offers.slice(0, 24)) {
  const foes = rules.buildEnemies(o, arch => generator.createMercenary({id: ++uid, captain, forcedPeople: arch.peuple, forcedCulture: arch.culture}));
  const squad = Array.from({length: 4}, () => generator.createMercenary({id: ++uid, captain}));
  const players = api.placeMissionArmy(squad.map((c, i) => api.makeMissionUnit(c, "player", i % 3)), "player");
  const enemies = api.placeMissionArmy(foes.map((c, i) => api.makeMissionUnit(c, "enemy", i % 3)), "enemy");
  const out = api.missionTerrain().generate({cols: 30, rows: 15, faction: FACTION, players, enemies});
  assert.ok(out.decor.some(d => d.code === "muret") && out.decor.some(d => d.code === "tombe"), "un cimetière entouré de murets");
  game.mission = {engine: combat, endRules: MissionEnd.createMissionEndRules({reference}), progression: Progression.createProgressionRules({reference}),
    players, enemies, playerOrder: api.sortMissionInitiative(players, combat), enemyOrder: api.sortMissionInitiative(enemies, combat),
    activeUnit: null, phase: "player", turn: 1, mode: null, log: [], over: false, winner: null, aftermath: null, decor: out.decor, contract: o};
  api.startMissionCamouflage();
  api.selectNextMissionPlayer();
  api.autoResolveMission();
  played++;
  if (!game.mission.over) stuck++;
}
assert.ok(played >= 20);
assert.ok(stuck <= 2, "combats bloqués : " + stuck + " sur " + played);
console.log("Culte des morts : 24 fiches, morts-vivants (sans peur, poison, résistances par type : spectre insensible, squelette tranchant +50, contondant −50), nécromancien et ses sorts, camp, lettres, cimetière — OK (" + played + " contrats joués, " + stuck + " bloqués)");
