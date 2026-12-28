"use strict";

// Écran du marchand (Idan, 2026-10-31) : portrait (ou initiales en attendant l'image) et nom ; onglets Acheter / Vendre ;
// une case par objet, le prix dessous ; à la vente, ses armes d'abord, avec un liseré ; l'affinité n'est pas affichée.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const js = ["quantity-ui.js", "quartermaster-ui.js", "merchant-ui.js"]
  .map(f => fs.readFileSync(path.join(root, "prototype-web", f), "utf8")).join("\n");
const html = fs.readFileSync(path.join(root, "prototype-web/index.html"), "utf8");
const esc = value => String(value ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const nodes = {};
// Un nœud de test : innerHTML, et juste ce que la fiche de droite lit (les cases de la grille, le panneau de détail).
const tileNode = () => ({attrs:{}, setAttribute(k, v){ this.attrs[k] = v; }, querySelector:() => null});
const node = id => nodes[id] || (nodes[id] = {innerHTML:"", textContent:"", disabled:false, dataset:{}, open:false, showModal(){ this.open = true; }, close(){ this.open = false; },
  tiles:[], detail:{innerHTML:"", querySelector:() => ({querySelector:() => null, clientHeight:0})},
  querySelectorAll(sel){ if(sel !== "[data-merchant-pick]") return []; const n = (this.innerHTML.match(/data-merchant-pick=/g) || []).length;
    while(this.tiles.length < n) this.tiles.push(tileNode()); this.tiles.length = n; return this.tiles; },
  querySelector(sel){ return sel === ".qm-detail" ? this.detail : null; }});
const item = (id, name, tier) => ({id, name, tier, itemType:"weapon"});
const stock = [item("s1","Lance",1), item("s2","Lance",1), item("s3","Pistolet",3), {...item("s4","Gambison",2), itemType:"armor"}];
// Les noms des familles : ceux de la fiche (character-sheet-copy.json ; Idan, 2026-12-27).
const game = {campaign:{day:3, company:{gold:800, stock, roster:[]}},referenceData:{characterSheetCopy:require("../data/reference/character-sheet-copy.json")}};
let visit = null;
game.merchantRules = {visitOf:() => visit};
// Le marchand du village (Idan, 2026-12-23) : campaignRules().villageMarket, branché plus bas.
const campaignStub = {companyRenown:() => ({total:400}), villageMarket:null};
// L'accueil (merchant-home.js) dit si les échanges sont ouverts ; la grille, la fiche et les onglets viennent de l'Intendance
// (quartermaster-ui.js, chargé avant : Chatty, Idan84/Mercenaires#1089).
const merchantHome = {trading:false, render(){}};
const campPages = (page, count) => count < 2 ? "" : `<pages ${page + 1}/${count}>`;
const ui = new Function("game","$","esc","fmt","gearTile","gearIcon","renderAvatar","itemPublicName","itemBaseName","tavernLog","saveGame","renderGame",
  "campaignRules","affinityRules","MercenairesMerchants","merchantHome","campPages","renderItemCard","pageWheel","MercenairesRecruitDialogue","itemTier",
  js + "\nreturn {renderMerchant,merchantView,merchantPage,turnMerchantPage,pickMerchantItem,logMerchantMorning,openMerchantTalk,merchantSteward,renderMerchantPortrait,villageTotals};")(
  game, node, esc, String, (slot, it) => `<tile ${it.id}>`, icon => `<icon ${icon}>`, m => `<avatar ${m.name}>`, it => it.name, () => "", () => {}, () => {}, () => {},
  () => campaignStub, () => null, {}, merchantHome, campPages, it => `<card ${it.id}>`, () => () => {}, require("../game-core/recruit-dialogue.js"),
  // Le nom du tier (ui.js, item-tiers.json).
  require("../game-core/item-rules.js").tierTable(require("../data/reference/item-tiers.json")));
const detail = () => node("merchant-content").detail.innerHTML;

// Le Marchand de la barre du bas n'est jamais grisé, Serge est toujours là (Idan, 2026-12-27) ; rien à droite sans visite.
ui.renderMerchant();
assert.equal(node("hud-merchant-btn").disabled, false);
assert.equal(node("hud-merchant-btn").dataset.bulle, "Marchand");
assert.equal(node("merchant-content").innerHTML, "");

// Thorval est là : son nom au survol du Marchand ; rien à droite tant que le menu de gauche n'a rien ouvert.
visit = {merchant:{id:"thorval-poudredefeu", name:"Thorval Poudredefeu", culture:"Nains du chaos", portrait:null}, affinity:44, steward:null,
  offers:[{id:0, item:item("a0","Pistolet",2), price:739}, {id:1, item:item("a1","Tromblon",4), price:7182}, {id:2, item:item("a2","Pistolet",2), price:739}],
  buyback:it => it.name === "Pistolet" ? {specialty:true, price:1900} : it.name === "Gambison" ? {specialty:false, price:null} : {specialty:false, price:20}};
ui.renderMerchant();
assert.equal(node("hud-merchant-btn").disabled, false);
assert.equal(node("hud-merchant-btn").dataset.bulle, "Marchand : Thorval Poudredefeu");
assert.equal(node("merchant-content").innerHTML, "");
// Acheter (V6 validée par Idan) : l'étal en cases de 5 × 2, du plus cher au moins cher, deux articles identiques en une
// case « 2 », le prix sous la case (en rouge s'il est trop cher) ; la fiche de la case choisie à droite, le prix sur le bouton.
merchantHome.trading = true;
ui.renderMerchant();
let content = node("merchant-content").innerHTML;
assert.match(content, /<h3 class="qm-category">Étal du jour<\/h3>/);
assert.match(content, /class="qm-line stock-grid" style="--stock-cols:5"/);
assert.doesNotMatch(content, /stock-tabs/, "à l'achat, pas d'onglets de catégorie");
assert.equal((content.match(/class="stock-tile"/g) || []).length, 2);
assert.match(content, /<tile a0><span class="stock-count">2<\/span>/);
assert.ok(content.indexOf("<tile a1>") < content.indexOf("<tile a0>"));
assert.match(content, /<span class="merchant-price is-short">7182 PO<\/span>/);
assert.match(content, /<span class="merchant-price">739 PO<\/span>/);
assert.doesNotMatch(content + detail(), /44|ffinit/, "l'affinité n'est pas affichée");
assert.match(detail(), /<card a1>[\s\S]*Pas assez d’or[\s\S]*data-merchant-buy="1" disabled>Acheter · 7182 PO<\/button>/, "la première case, trop chère");
assert.equal(node("merchant-content").tiles[0].attrs["aria-pressed"], "true");
ui.pickMerchantItem(1);
assert.match(detail(), /<card a0>[\s\S]*data-merchant-buy="0">Acheter · 739 PO<\/button>/);
assert.equal(node("merchant-content").tiles[0].attrs["aria-pressed"], "false");

// Vendre : les onglets de catégorie de l'Intendance ; ses armes d'abord ; deux lances en une case « 2 » ; ce dont il ne
// veut pas : un tiret et « Refusé ».
ui.merchantView.tab = "sell";
ui.merchantPage.picked = 0;
ui.renderMerchant();
content = node("merchant-content").innerHTML;
assert.match(content, /<nav class="stock-tabs" role="tablist" aria-label="Réserves">/);
assert.match(content, /class="stock-tab active" aria-selected="true" data-merchant-kind="weapon" data-bulle="Armes" aria-label="Armes : 3">/);
assert.match(content, /data-merchant-kind="potion"[^>]*disabled/, "catégorie vide : grisée");
assert.match(content, /<h3 class="qm-category">Réserves de la compagnie<\/h3>/);
assert.doesNotMatch(content, /<tile s4>/, "l'armure est dans son onglet");
assert.ok(content.indexOf("<tile s3>") < content.indexOf("<tile s1>"), "ses armes d'abord");
assert.match(content, /<tile s1><span class="stock-count">2<\/span>/);
assert.doesNotMatch(content, /<tile s2>/);
assert.match(detail(), /<card s3>[\s\S]*Spécialité du marchand[\s\S]*data-merchant-sell="s3">Vendre · 1900 PO<\/button>/);
ui.merchantView.kind = "armor";
ui.renderMerchant();
assert.match(node("merchant-content").innerHTML, /<span class="merchant-price">—<\/span>/);
assert.match(detail(), /data-merchant-sell="s4" disabled>Refusé<\/button>/);

// Douze articles : deux pages de dix ; la molette et les flèches tournent les pages.
ui.merchantView.tab = "buy";
const full = visit.offers;
visit.offers = Array.from({length:12}, (_, i) => ({id:i, item:item("p" + i, "Arme " + i, 1), price:100 + i}));
ui.renderMerchant();
assert.equal((node("merchant-content").innerHTML.match(/class="stock-tile"/g) || []).length, 10);
assert.match(node("merchant-content").innerHTML, /<pages 1\/2>/);
ui.turnMerchantPage(1);
assert.equal((node("merchant-content").innerHTML.match(/class="stock-tile"/g) || []).length, 2);
assert.match(node("merchant-content").innerHTML, /<pages 2\/2>/);
ui.turnMerchantPage(1);
assert.equal(ui.merchantPage.page, 1, "pas au-delà de la dernière page");
visit.offers = [];
ui.renderMerchant();
assert.match(node("merchant-content").innerHTML, /<p class="stock-empty">Étal vide<\/p>/);
visit.offers = full;
ui.merchantPage.page = 0;

// Son portrait, quand l'image existe (ses initiales sinon) ; l'intendant qui négocie, par son visage (dans l'accueil).
assert.match(ui.renderMerchantPortrait(visit.merchant), /class="merchant-initials">TP</);
assert.match(ui.renderMerchantPortrait({...visit.merchant, portrait:"assets/merchants/thorval-poudredefeu.png"}), /<img src="assets\/merchants\/thorval-poudredefeu\.png" alt="">/);
assert.match(ui.merchantSteward({name:"Brunhild"}), /data-bulle="Brunhild négocie pour vous"><avatar Brunhild>/);
assert.equal(ui.merchantSteward(null), "");

// « Rien que pour toi, capitaine » : le bouton Parler s'allume ; sa réplique, l'objet, « Je prends » ou « Pas aujourd'hui ».
visit.merchant.lines = {rien_que_pour_toi:["Approche, capitaine… J’ai récupéré ça : {objet}. Rien que pour toi : {prix} PO."]};
visit.special = {item:item("x1","Arc",3), price:720};
ui.openMerchantTalk();
assert.equal(node("merchant-talk-dialog").open, true);
assert.equal(node("merchant-talk-line").textContent, "« Approche, capitaine… J’ai récupéré ça : Arc. Rien que pour toi : 720 PO. »");
assert.match(node("merchant-talk-item").innerHTML, /<tile x1>/);
assert.match(node("merchant-talk-options").innerHTML, /<button type="button" data-merchant-special autofocus>Je prends \(720 PO\)<\/button>/);
assert.match(node("merchant-talk-options").innerHTML, /data-merchant-talk-close>Pas aujourd’hui</);
game.campaign.company.gold = 100;
ui.openMerchantTalk();
assert.match(node("merchant-talk-options").innerHTML, /data-merchant-special disabled>Je prends .*class="merchant-price is-short">[\s\S]*data-merchant-talk-close autofocus>/);

assert.match(html, /<dialog id="merchant-talk-dialog" class="talk-dialog camp-conversation merchant-talk"/);
// L'accueil V4 de Chatty (merchant-home.js, tests/merchant-home.test.js) : le menu reste à gauche, les échanges à droite
// (V6) ; plus de bouton retour (Échap) ni d'en-tête en double ; l'Intendance chargée avant le marchand.
assert.match(html, /<svg id="merchant-art" viewBox="0 0 1672 941" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><\/svg>\s*<nav id="merchant-home" class="dorm-sheet parchemin" aria-label="Échoppe"><\/nav>\s*<section id="merchant-trade" class="hidden">\s*<div id="merchant-content"><\/div>\s*<\/section>/);
assert.doesNotMatch(html, /data-shop-back|id="merchant-head"|id="merchant-tabs"|id="merchant-list"/);
assert.ok(html.indexOf('<script src="quartermaster-ui.js">') < html.indexOf('<script src="merchant-ui.js">'));

// Une seule des deux lances est réservée au marchand.
stock[0].forSale=true;
game.campaign.company.gold = 800;
ui.merchantView.tab="sell";ui.merchantView.kind="sale";ui.merchantPage.picked=0;
ui.renderMerchant();
const sale=node("merchant-content").innerHTML;
assert.match(sale,/data-merchant-kind="sale"[^>]*aria-label="À vendre : 1"/);
assert.match(sale,/<tile s1>/);
assert.doesNotMatch(sale,/<tile s2>/);
assert.match(detail(),/data-merchant-sell="s1">Vendre · 20 PO/);
stock[0].forSale=false;
// Le marchand du village (Idan, 2026-12-23 ; doc 18 §13) : Serge, toujours là, dans la colonne avec l'itinérant ; ses
// onglets Acheter, Vendre et Bois et pierre (le cours à l'unité, sa variation, la réserve, les lots, son avis).
game.campaign.company.gold = 800;
Object.assign(game.campaign.company, {wood:250, stone:50});
const serge = {merchant:{id:"village", name:"Serge Quivantou", portrait:"assets/marchands/serge-quivantou.webp"},
  offers:[{id:0, item:item("v0","Dague",1), price:54}], buyback:() => ({price:6}),
  resources:{wood:{price:1.2, change:0.053, lot:100, buy:120, sell:114, opinion:{says:"up", text:"Ça sent la hausse, Capitaine. Je le sens dans mon genou."}},
    stone:{price:2, change:0, lot:100, buy:200, sell:190, opinion:{says:"none", text:"J'dirais ni oui, ni non. Plutôt le contraire."}}}};
campaignStub.villageMarket = {visitOf:() => serge};
visit = null;
ui.merchantView.tab = "buy"; ui.merchantView.who = null;
ui.renderMerchant();
assert.equal(node("hud-merchant-btn").disabled, false, "Serge est toujours là");
assert.equal(node("hud-merchant-btn").dataset.bulle, "Marchand : Serge Quivantou");
ui.merchantView.tab = "goods";
ui.renderMerchant();
content = node("merchant-content").innerHTML;
// Le folio des réserves (Chatty, Idan84/Mercenaires#1092, maquette V1 validée par Idan) : les deux ressources côte à côte,
// les boutons de l'intendance, le prix total sur le bouton.
assert.match(content, /<div class="qm-columns village-goods">/);
assert.match(content, /<img src="assets\/hud\/picto-bois\.webp" alt=""><div><h3>Bois<\/h3>\s*<p class="village-stock">250 en réserve<\/p><\/div>/);
assert.match(content, /<p class="village-course">Cours du jour <b>1,20 PO l’unité<\/b>\s*<strong class="village-change village-change--up">\+5,3 %<\/strong><\/p>/);
assert.match(content, /class="qm-button cap-btn" data-village-buy="wood">Acheter · 120 PO<\/button>/);
assert.match(content, /class="qm-button cap-btn" data-village-sell="wood">Vendre · 114 PO<\/button>/);
assert.match(content, /data-village-sell="stone" disabled data-bulle="Il faut 100 unités">/, "50 pierres : pas un lot");
assert.match(content, /<blockquote class="village-opinion">« Ça sent la hausse, Capitaine\. Je le sens dans mon genou\. »<\/blockquote>/);
assert.match(content.split('aria-label="Pierre"')[1], /<strong class="village-change">0 %<\/strong>/, "sans variation le premier jour : 0 %");
// Les totaux suivent le nombre de lots : le prix du lot (arrondi par le moteur) × les lots ; rien si la saisie est invalide.
const wood = {...serge.resources.wood, resource:"wood"};
let t = ui.villageTotals(wood, 3, {gold:800, wood:250});
assert.deepEqual([t.buy.label, t.buy.disabled, t.sell.label, t.sell.disabled, t.units], ["Acheter · 360 PO", false, "Vendre · 342 PO", true, 300]);
t = ui.villageTotals(wood, 7, {gold:800, wood:900});
assert.deepEqual([t.buy.disabled, t.sell.disabled], [true, false], "or insuffisant pour 7 lots, assez de bois");
t = ui.villageTotals(wood, 1.5, {gold:800, wood:900});
assert.deepEqual([t.valid, t.buy.label, t.buy.disabled, t.sell.disabled], [false, "Acheter", true, true]);
// Un itinérant passe : il rejoint la colonne ; il a la main ; Bois et pierre reste chez Serge.
visit = {merchant:{id:"thorval-poudredefeu", name:"Thorval Poudredefeu", culture:"Nains du chaos", portrait:null}, offers:[], buyback:() => ({price:1})};
ui.merchantView.who = null;
ui.renderMerchant();
assert.equal(node("hud-merchant-btn").dataset.bulle, "Marchands : Serge Quivantou, Thorval Poudredefeu");
// Chez l'itinérant, Bois et pierre n'existe pas : l'accueil referme les échanges en changeant de marchand.
ui.merchantView.tab = "buy";
ui.renderMerchant();
assert.match(node("merchant-content").innerHTML, /Étal vide/);
console.log("Écran du marchand : portrait, onglets Acheter / Vendre, cases et prix, ses armes d'abord, rien que pour toi, Serge et son bois — OK");
