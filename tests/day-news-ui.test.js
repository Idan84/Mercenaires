"use strict";

// Notification du jour (Idan, 2026-10-31) : l'essentiel de la journée, de l'urgent au reste ; rien pour ce qui n'a pas
// eu lieu (pas de « aucun marchand »), l'argent en pied.
const assert = require("node:assert/strict");
// Le féminin et les phrases d’un mercenaire (MercenairesRecruitDialogue), chargés avant l’interface comme dans index.html.
require("../game-core/recruit-dialogue.js");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const js = fs.readFileSync(path.join(root, "prototype-web/day-news-ui.js"), "utf8");
// Les dettes (Idan, 2026-11-10) : leur ligne vient de debts-ui.js.
const debtsJs = fs.readFileSync(path.join(root, "prototype-web/debts-ui.js"), "utf8");
const html = fs.readFileSync(path.join(root, "prototype-web/index.html"), "utf8");
const esc = value => String(value ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const nodes = {};
const node = id => nodes[id] || (nodes[id] = {innerHTML:"", textContent:"", hidden:false, open:false, showModal(){ this.open = true; }, close(){ this.open = false; }});
const brakka = {id:2, name:"Brakka Os"}, lia = {id:3, name:"Lia Vent", sex:"Femme"};
const phrases = JSON.parse(fs.readFileSync(path.join(root, "data/reference/day-news.json"), "utf8"));
const debtsCopy = JSON.parse(fs.readFileSync(path.join(root, "data/reference/debts-copy.json"), "utf8"));
const game = {campaign:{day:4, company:{gold:850, roster:[brakka, lia]}}, referenceData:{dayNews:phrases, debtsCopy}};
const ui = new Function("game","$","esc","fmt","renderAvatar","campaignCalendarDate","openCampScene",
  debtsJs + "\n" + js + "\nreturn {dayDigest,dayNewsOf,showDayNews,showTodayNews};")(game, node, esc, String, m => `<avatar ${m.id}>`, null, null);

const camp = {campName:"Camp gobelin", fields:{lieu:"Brumecendre"}, distance:2,
  place:{nom:"Camp gobelin de Brumecendre", le:"le camp gobelin de Brumecendre", au:"au camp gobelin de Brumecendre", du:"du camp gobelin de Brumecendre"}};
const report = {
  recovered:[{mercenary:lia, kind:"wounded"}],
  salaries:{total:70, count:2},
  tavern:{arrivals:[{mercenary:{id:9, name:"Erik"}}], departures:[]},
  expeditions:{arrived:[{memberIds:[2], offer:camp}], returned:[], departed:[]},
  merchant:{arrived:null, left:null},
  missionTaken:null, built:null
};
const entries = ui.dayDigest(report);
assert.deepEqual(entries.map(e => e.text), ["Escouade arrivée au camp gobelin de Brumecendre", "Guérie",
  "Le tavernier vous fait parvenir une note : de nouvelles têtes sont en train de boire une bière."],
  "l'urgent d'abord ; la note du tavernier (Idan) ; rien pour le marchand absent");
assert.equal(ui.dayDigest({...report, tavern:{arrivals:[], departures:[{candidate:{mercenary:{id:8, name:"Sven"}}}]}}).some(e => e.icon === "tavern"), false,
  "les départs de la Taverne ne font pas de ligne");
assert.equal(entries[0].tone, "alert");
assert.equal(entries[2].go, "tavern", "« Voir » mène à la Taverne");

// Caisse vide (les dettes, Idan, 2026-11-10 : la caisse reste à 0, le reste est dû) : en tête des alertes ; le marchand
// arrivé a sa ligne.
game.campaign.company.gold = 0;
const second = ui.dayDigest({...report, expeditions:{}, salaries:{total:70, paid:30, owed:40, debts:[{id:2, name:"Brakka Os", amount:40}]},
  merchant:{arrived:{name:"Ysolde", sex:"Femme"}}});
assert.equal(second[0].text, "Caisse vide");
assert.match(second[0].detail, /^40 PO de dettes de plus/);
assert.ok(second.some(e => e.text === "Marchande au camp : Ysolde" && e.go === "merchant"));

// Affichage : la date, une ligne par chose, les visages, l'argent en pied.
game.campaign.company.gold = 850;
const news = ui.dayNewsOf(4, report);
ui.showDayNews(news);
assert.equal(node("day-news-title").textContent, "Jour 4", "sans calendrier, le numéro du jour");
const list = node("day-news-list").innerHTML;
assert.match(list, /day-news-entry--alert/);
assert.match(list, /<avatar 2>/);
assert.match(list, /data-day-news-go="tavern">Voir</);
assert.match(node("day-news-money").innerHTML, /Salaires <b>−70 PO<\/b> · Caisse <b>850 PO<\/b>/);
assert.equal(node("day-news-dialog").open, true);
// Une journée sans rien (Idan, 2026-10-31) : la fenêtre s'ouvre quand même, « Rien à signaler aujourd'hui ».
ui.showDayNews(ui.dayNewsOf(5, {salaries:{total:0}, tavern:{arrivals:[], departures:[]}, recovered:[], expeditions:{}}));
assert.match(node("day-news-list").innerHTML, /<li class="day-news-calm">Rien à signaler aujourd’hui\.<\/li>/);
// Gardées avec la partie (Idan, 2026-11-14 : le pigeon les rouvre, même après un rechargement) : du texte, et des visages
// juste ce qu'il faut pour leur portrait.
const kept = JSON.parse(JSON.stringify(news));
assert.deepEqual(kept.entries.map(e => e.text), entries.map(e => e.text));
assert.deepEqual(kept.entries[0].faces, [{id:2, name:"Brakka Os"}]);
assert.deepEqual([kept.day, kept.salaries, kept.upkeep], [4, 70, 0]);
game.dayNews = kept;
ui.showTodayNews();
assert.match(node("day-news-list").innerHTML, /<avatar 2>[\s\S]*data-day-news-go="tavern"/, "le pigeon rouvre celles du jour");
assert.match(node("day-news-money").innerHTML, /Salaires <b>−70 PO<\/b>/);
game.campaign.day = 6;
ui.showTodayNews();
assert.match(node("day-news-list").innerHTML, /day-news-calm/, "rien de gardé pour ce jour : « Rien à signaler »");
game.campaign.day = 4;
assert.ok(phrases.calme.length >= 1 && phrases.taverne.length >= 1, "les variantes vivent dans day-news.json");

assert.match(html, /<script src="day-news-ui\.js"><\/script>/);
assert.doesNotMatch(html, /Aucune nouvelle\./);
for (const file of ["merchant-ui.js", "tavern-ui.js"]) {
  const source = fs.readFileSync(path.join(root, "prototype-web", file), "utf8");
  assert.doesNotMatch(source, /Pas de marchand au camp aujourd’hui|Personne n’a été engagé ailleurs/, file + " : pas de ligne pour ce qui n'a pas eu lieu");
}
// Ce qui s'est passé au camp (Idan, 2026-12-01 : « on nous parle un peu plus de ce qui s'est passé... John a gagné un
// point en force, Paul ne sait toujours pas monter sur son Dragon ») : réussites, échecs du jour, entrées, progrès,
// ressources.
{
  const recruit = require("../game-core/recruit-dialogue.js");
  const john = {id:5, name:"John Forge", sex:"homme", items:[]}, paul = {id:6, name:"Paul Brume", sex:"homme", items:[{id:"d1", itemType:"mount", name:"Dragon"}]};
  const mia = {id:7, name:"Mia Lune", sex:"femme"};
  const studies = {s1:{id:"s1", spellName:"Boule de feu", days:3}}, tamings = {t1:{id:"t1", mountId:"d1", days:4}};
  const rules = {spellStudy:{studyById:(c,id) => studies[id] || null}, tamingRules:{tamingById:(c,id) => tamings[id] || null},
    armorStudy:{studyById:() => null}, poisonStudy:{studyById:() => null}};
  const g = {campaign:{day:12, company:{gold:100, roster:[john, paul, mia]}}, referenceData:{dayNews:phrases, spells:{rows:[]}}};
  const camp2 = new Function("game","$","esc","fmt","renderAvatar","campaignCalendarDate","openCampScene","campaignRules","MercenairesRecruitDialogue","mountWords","stableRules",
    js + "\nreturn {dayDigest};")(g, node, esc, String, m => `<avatar ${m.id}>`, null, null, () => rules, recruit,
    item => ({own:"son " + String(item?.name || "").toLocaleLowerCase("fr")}), () => ({rides:() => true}));
  const lines = camp2.dayDigest({
    progress:[{mercenary:john, gains:[{group:"stats", name:"Force", from:52, to:53, delta:1}]},
      {mercenary:mia, gains:[{group:"spell", name:"fire", from:0, to:1, delta:1}]}],
    study:{learned:[{mercenary:mia, study:{spellName:"Soin rapide"}, level:2, days:5}], tested:[{id:"s1", studentId:7}], started:[], perfected:[]},
    taming:{tested:[{id:"t1", studentId:6, success:false}], tamed:[], started:[{mercenary:john}]},
    lumber:{total:81}, palace:{gold:273}
  });
  const texts = lines.map(e => e.text);
  assert.ok(texts.some(t => /^Mia (connaît désormais|a enfin compris) Soin rapide$/.test(t)), "la réussite");
  assert.ok(texts.some(t => /Paul|dragon/i.test(t) && /(toujours pas|désarçonne)/.test(t)), "l'échec du dressage : " + texts.join(" | "));
  assert.equal(lines.find(e => /Paul|dragon/i.test(e.text)).detail, "Jour 4 à la Grange");
  assert.ok(texts.some(t => /Boule de feu/.test(t)) && lines.find(e => /Boule de feu/.test(e.text)).detail === "Jour 3 à l’École", "l'échec du sort");
  assert.ok(texts.includes("John entre à la Grange du dresseur"), "l'entrée");
  const progress = lines.find(e => e.icon === "up");
  assert.equal(progress.detail, "John : Force +1 (53)", "John a gagné un point en Force ; le sort tout juste appris de Mia n'y est pas");
  assert.ok(phrases.progres.includes(progress.text));
  assert.equal(lines.at(-1).detail, "+81 bois · +273 PO (Palais)", "ce que rapportent les corvées, en dernier");
  // Deux John : leur nom complet.
  const john2 = {id:8, name:"John Cendre", sex:"homme"};
  g.campaign.company.roster.push(john2);
  const twins = camp2.dayDigest({progress:[{mercenary:john, gains:[{group:"stats", name:"Force", from:52, to:53, delta:1}]},
    {mercenary:john2, gains:[{group:"stats", name:"Vitesse", from:30, to:31, delta:1}]}]});
  assert.equal(twins.find(e => e.icon === "up").detail, "John Forge : Force +1 (53) · John Cendre : Vitesse +1 (31)");
}


// Le retour d'une garde du corps (Idan, 2026-12-30 : dans le bulletin, pas dans une fenêtre à part) : une ligne par
// mercenaire, sa phrase et son détail (contract-ui.js, bodyguardReturnLines), son visage ; « rentré » en bon.
{
  globalThis.bodyguardReturnLines = g => g.results.map(r => ({mercenary:r.mercenary, issue:r.issue,
    text:r.mercenary.name+" est rentré", detail:"Garde du corps : "+g.expedition.offer.client}));
  const back = ui.dayDigest({...report, expeditions:{bodyguards:[{expedition:{offer:{client:"un marchand"}},
    results:[{mercenary:brakka, issue:"rentre"}, {mercenary:lia, issue:"blesse"}]}]}}).filter(e => e.icon === "back");
  assert.deepEqual(back.map(e => [e.text, e.detail, e.tone, e.faces[0].id]), [
    ["Brakka Os est rentré", "Garde du corps : un marchand", "good", 2],
    ["Lia Vent est rentré", "Garde du corps : un marchand", "", 3]]);
  delete globalThis.bodyguardReturnLines;
}

console.log("Notification du jour : l'urgent d'abord, rien pour ce qui n'a pas eu lieu, visages, argent en pied — OK");
