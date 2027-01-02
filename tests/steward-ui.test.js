"use strict";

// Intendant, interface (Idan, 2026-10-24) : panneau de l'Intendance, sa réponse à la nomination (il accepte toujours,
// Idan, 2026-12-01), conversation (évaluer un candidat, lui retirer le poste), répliques ; il part en mission.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {createStewardRules} = require("../game-core/steward.js");
const recruit = require("../game-core/recruit-dialogue.js");

const ROOT = path.resolve(__dirname, "..");
const read = file => JSON.parse(fs.readFileSync(path.join(ROOT, "data", "reference", file), "utf8"));
const reference = {formulaConstants:read("formula-constants.json"), stewardDialogue:read("steward-dialogue.json")};

// Répliques : quatre variantes à la nomination, toutes différentes ; plus de refus (Idan, 2026-12-01).
const copy = reference.stewardDialogue;
assert.equal(new Set(copy.offer.accepted).size, 4);
assert.ok(copy.offer.proposal && copy.offer.outcome_accepted.includes("{affinite}") && copy.recall.outcome.includes("{affinite}"));
for (const mood of ["flattered","vexed","neutral","outcome_refused"]) assert.equal(copy.offer[mood], undefined, mood);
assert.deepEqual(Object.keys(copy.recall), ["outcome"]);
assert.equal(copy.talk.options.recall, "Lui retirer le poste");
assert.equal(copy.talk.answers.length, 4);

const esc = value => String(value ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const fmt = value => String(Math.round(Number(value) || 0));
const elements = {};
const $ = id => elements[id] || (elements[id] = {innerHTML:"", textContent:"", showModal(){ this.open = true; }, close(){ this.open = false; }});
const variantPhrase = (list) => list[0];
const merc = (id, name, sex, extra = {}) => ({id, name, firstName:name.split(" ")[0], sex, stats:{Courage:30, Intelligence:80},
  skills:{camp:{Intendance:62}}, history:{missions:0, timesWounded:0, log:[]}, ...extra});
const roster = [merc(1, "Edda Brasfort", "femme"), merc(2, "Osric Holloway", "homme"), merc(3, "Isolde Marlowe", "femme", {contract:{joinDay:5}})];
const candidate = {mercenary:merc(9, "Borin Cendremarteau", "homme", {stats:{Force:60}})};
const game = {referenceData:reference, campaign:{day:4, company:{captainId:1, intendantId:null, roster}, tavern:{candidates:[candidate]}}};
let saved = 0, rendered = 0;
const js = ["merc-card-ui","camp-buildings-ui","parchemin-ui","dispensary-ui","steward-ui"].map(name=>
  fs.readFileSync(path.join(ROOT,"prototype-web",name+".js"),"utf8")).join("\n");
const logs = [];
// Proposer le poste passe par la renégociation du salaire (lieutenant-ui.js, openPostTalk ; officer-pay.test.js) : ici,
// la réponse d'un salaire fixe, nommé tout de suite, pour voir la réponse de l'Intendance.
const postTalks = [];
const openPostTalk = (id, key) => { postTalks.push([id, key]);
  return {ok:true, fixed:true, result:ui.stewardRules().offer(game.campaign, id)}; };
const ui = new Function("game","$","esc","fmt","renderAvatar","variantPhrase","MercenairesSteward","MercenairesRecruitDialogue","saveGame","renderGame",
  "recruitDialogue","adviceStats","tavernCandidate","sheetStatValue","tavernLog","debtCopy","openPostTalk",
  js + "\nreturn {picks:()=>postPickerPage('steward','Nommer un intendant',0),renderStewardPanel,offerStewardship,openStewardTalk,stewardTalk,stewardRules:()=>stewardRulesCache,setRules:r=>{stewardRulesCache=r;}};")(
  game, $, esc, fmt, m => `<avatar ${m.id}>`, variantPhrase, {createStewardRules}, recruit, () => saved++, () => rendered++,
  () => ({keeper:{groups:[{groupe:"physique", label:"Physique"}]}}), () => ["Force"],
  id => game.campaign.tavern.candidates.find(c => c.mercenary.id === id), (m, stat) => m.stats[stat], (text, kind) => logs.push([text, kind]), () => read("debts-copy.json"), openPostTalk);

// Sans intendant : le nommer, sauf le capitaine ; une recrue du jour attend le lendemain matin.
ui.renderStewardPanel();
const none = elements["steward-panel"].innerHTML;
// À l'Intendance, la carte du directeur (Idan, 2026-12-26) : le carré + et « Proposer le poste » ouvrent le choix.
assert.match(none, /<button type="button" class="cd-avatar cd-plus" data-post-picker="steward" aria-label="Proposer le poste">/);
assert.match(none, /<span class="cd-titre">Intendant<\/span><span class="cd-nom">Proposer le poste<\/span>/);
const picks=ui.picks();
assert.match(picks,/disp-register/);
assert.doesNotMatch(picks, /data-steward-offer="1"/, "jamais le capitaine");
assert.match(picks, /data-steward-offer="2"[^>]*>[^]*Intendance 62/);
assert.match(picks, /data-steward-offer="3" disabled/);
assert.doesNotMatch(none, /data-character-id/, "nommer n'ouvre pas la fiche");
// Le panneau à remplir peut être donné (Idan, 2026-12-01).
const company = $("company-steward-panel");
ui.renderStewardPanel(company);
assert.match(company.innerHTML, /<button type="button" class="cap-btn" data-post-picker="steward" data-bulle="Il accepte toujours le poste, et son affinité avec vous monte\. Il part toujours en mission\.">Nommer un intendant<\/button>/);

// Nommée : elle accepte toujours, même au pire dé ; +10 d'affinité, dit dans la réponse.
game.campaign.day = 5;
ui.setRules(createStewardRules({reference, random:() => 0.999}));
ui.offerStewardship("3");
assert.deepEqual(postTalks, [[3, "steward"]], "elle renégocie son salaire");
assert.equal(game.campaign.company.intendantId, 3);
assert.equal(roster[2].affinityAcquired, 10);
assert.match(elements["deal-talk-log"].innerHTML, /J’ai besoin de quelqu’un pour tenir l’Intendance/);
assert.match(elements["deal-talk-log"].innerHTML, new RegExp(copy.offer.accepted[0].replace(/[?…]/g, ".")));
assert.match(elements["deal-talk-log"].innerHTML, /Isolde devient l’intendante de la compagnie\. Affinité \+10\./);
assert.match(elements["deal-talk-choices"].innerHTML, /data-deal-leave>Partir/, "pas de relance");
assert.equal(elements["deal-talk-dialog"].open, true);
assert.deepEqual([saved, rendered], [1, 1]);
ui.renderStewardPanel();
const panel = elements["steward-panel"].innerHTML;
// Une intendante (Idan, 2026-12-27 : l'accord pour les postes).
assert.match(panel, /<span class="cd-titre">Intendante<\/span><span class="cd-nom">Isolde Marlowe<\/span>/);
assert.match(panel, /data-bulle="Intendance 62 · Nommée aujourd’hui"/, "compétence et ancienneté au survol");
assert.match(panel, /class="cd-parler" data-steward-talk/, "l'icône ouvre sa discussion");
assert.match(panel, /data-character-id="3"/, "son portrait ouvre sa fiche");
game.campaign.day = 8;
ui.renderStewardPanel();
assert.match(elements["steward-panel"].innerHTML, /En poste depuis 3 jours/);

// Lui parler : évaluer un candidat (chiffre, figé), revenir.
ui.openStewardTalk();
assert.equal(elements["steward-talk-dialog"].open, true);
assert.match(elements["steward-talk-options"].innerHTML,/data-steward-choice="debts"/);
assert.match(elements["steward-talk-options"].innerHTML, /data-steward-choice="evaluate"[^]*?Que pensez-vous des candidats de la Taverne \?/);
ui.stewardTalk("evaluate");
assert.match(elements["steward-talk-line"].textContent, /Lequel \?/);
assert.match(elements["steward-talk-options"].innerHTML, /data-steward-choice="who" data-arg="9"[^]*?>Borin/);
ui.stewardTalk("who", "9");
ui.stewardTalk("group", "physique");
ui.stewardTalk("stat", "Force");
assert.match(elements["steward-talk-line"].textContent, /Borin \? Je dirais \d+ en Force\./);
assert.ok(Number.isFinite(candidate.stewardEstimates.Force), "estimation figée sur le candidat");
ui.stewardTalk("stat", "Force");
assert.match(elements["steward-talk-line"].textContent, /Comme je vous l’ai dit : \d+ en Force\./);

// Lui retirer le poste (Idan, 2026-12-01) : toujours ; −10 d'affinité ; une ligne au journal.
ui.openStewardTalk();
assert.match(elements["steward-talk-options"].innerHTML, /data-steward-choice="recall"[^]*?>Lui retirer le poste/);
ui.stewardTalk("recall");
assert.equal(game.campaign.company.intendantId, null);
assert.equal(roster[2].affinityAcquired, 0);
assert.equal(elements["steward-talk-dialog"].open, false);
assert.deepEqual(logs.at(-1), ["Isolde n’est plus intendant. Affinité −10.", "info"]);

// Ma Compagnie et les missions (ui.js, mission.js).
const ui2 = fs.readFileSync(path.join(ROOT, "prototype-web/ui.js"), "utf8");
// Le capitaine et les postes sont avec les mercenaires (Idan, 2026-12-01).
assert.match(ui2, /const squad=members\.filter\(c=>c!==captain\);/);
assert.match(ui2, /\$\("initial-squad"\)\.innerHTML=\(captain\?characterRow\(captain,true\):""\)\+sortMercenaryRoster\(squad\)/);
// L'intendant, le médecin et les maîtres partent en mission (Idan, 2026-12-01).
assert.match(fs.readFileSync(path.join(ROOT, "prototype-web/mission.js"), "utf8"), /const available=game\.campaign\?allCharacters\(\)\.filter\(c=>campaignRules\(\)\.canJoinExpedition\(game\.campaign,c\)\)/);
assert.match(fs.readFileSync(path.join(ROOT,"game-core","campaign.js"),"utf8"),/function canJoinExpedition\(state,m\)\{ return Boolean\(m\)&&isAvailable\(m,state\)&&!missionBlocker\(state,m\); \}/,"ni poste ni activité : seuls la blessure, l'expédition et le Cachot retiennent");
console.log("Intendant, interface : panneau, nommer, répondre, évaluer, retirer le poste, missions — OK");
