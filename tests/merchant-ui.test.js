"use strict";

// Écran du marchand (Idan, 2026-10-31) : portrait (ou initiales en attendant l'image) et nom ; onglets Acheter / Vendre ;
// une case par objet, le prix dessous ; à la vente, ses armes d'abord, avec un liseré ; l'affinité n'est pas affichée.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const js = fs.readFileSync(path.join(root, "prototype-web/quantity-ui.js"), "utf8")+"\n"+
  fs.readFileSync(path.join(root, "prototype-web/merchant-ui.js"), "utf8");
const html = fs.readFileSync(path.join(root, "prototype-web/index.html"), "utf8");
const esc = value => String(value ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const nodes = {};
const node = id => nodes[id] || (nodes[id] = {innerHTML:"", textContent:"", disabled:false, open:false, showModal(){ this.open = true; }, close(){ this.open = false; }});
const item = (id, name, tier) => ({id, name, tier, itemType:"weapon"});
const stock = [item("s1","Lance",1), item("s2","Lance",1), item("s3","Pistolet",3), {...item("s4","Gambison",2), itemType:"armor"}];
const game = {campaign:{day:3, company:{gold:800, stock, roster:[]}}};
let visit = null;
game.merchantRules = {visitOf:() => visit};
// Les onglets de catégorie de l'Intendance (quartermaster-ui.js), réutilisés pour la vente.
const STOCK_KINDS = ["weapon","armor","potion"];
const STOCK_TABS = [["weapon","Armes","melee"],["armor","Armures","armor"],["potion","Potions","flask"]];
// Le marchand du village (Idan, 2026-12-23) : campaignRules().villageMarket, branché plus bas.
const campaignStub = {companyRenown:() => ({total:400}), villageMarket:null};
const ui = new Function("game","$","esc","fmt","gearTile","gearIcon","renderAvatar","itemPublicName","tavernLog","saveGame","renderGame",
  "campaignRules","affinityRules","MercenairesMerchants","STOCK_KINDS","STOCK_TABS",
  js + "\nreturn {renderMerchant,renderMerchantSell,merchantView,logMerchantMorning,openMerchantTalk};")(
  game, node, esc, String, (slot, it) => `<tile ${it.id}>`, icon => `<icon ${icon}>`, m => `<avatar ${m.name}>`, it => it.name, () => {}, () => {}, () => {},
  () => campaignStub, () => null, {}, STOCK_KINDS, STOCK_TABS);

// Pas de marchand : le Marchand de la barre du bas est grisé (Idan, 2026-11-14).
ui.renderMerchant();
assert.equal(node("hud-merchant-btn").disabled, true);
assert.equal(node("hud-merchant-btn").title, "Pas de marchand aujourd’hui");
assert.match(node("merchant-head").innerHTML, /Pas de marchand aujourd’hui/);
assert.equal(node("merchant-tabs").innerHTML, "");

// Thorval est là : son nom au survol du Marchand, ses initiales en attendant son portrait, la caisse.
visit = {merchant:{id:"thorval-poudredefeu", name:"Thorval Poudredefeu", culture:"Nains du chaos", portrait:null}, affinity:44, steward:null,
  offers:[{id:0, item:item("a0","Pistolet",2), price:739}, {id:1, item:item("a1","Tromblon",4), price:7182}, {id:2, item:item("a2","Pistolet",2), price:739}],
  buyback:it => it.name === "Pistolet" ? {specialty:true, price:1900} : it.name === "Gambison" ? {specialty:false, price:null} : {specialty:false, price:20}};
ui.renderMerchant();
assert.equal(node("hud-merchant-btn").disabled, false);
assert.equal(node("hud-merchant-btn").title, "Marchand : Thorval Poudredefeu");
const head = node("merchant-head").innerHTML;
assert.match(head, /<h2>Thorval Poudredefeu<\/h2><small>Nains du chaos<\/small>/);
assert.match(head, /class="merchant-initials">TP</);
assert.match(head, /<b>800<\/b> PO/);
assert.doesNotMatch(head + node("merchant-content").innerHTML, /44|ffinit/, "l'affinité n'est pas affichée");
assert.match(node("merchant-tabs").innerHTML, /data-merchant-tab="buy">Acheter<small>3<\/small>/);
assert.match(node("merchant-tabs").innerHTML, /data-merchant-tab="sell">Vendre<small>4<\/small>/);
// Acheter : du plus cher au moins cher ; deux articles identiques en une case « 2 » ; trop cher → grisé.
let content = node("merchant-content").innerHTML;
assert.equal((content.match(/class="merchant-card"/g) || []).length, 2);
assert.match(content, /<tile a0><span class="stock-count">2<\/span>/);
assert.ok(content.indexOf("<tile a1>") < content.indexOf("<tile a0>"));
assert.match(content, /class="merchant-price is-short">7182 PO<\/b>\s*<button type="button" class="merchant-action primary" data-merchant-buy="1" disabled>Acheter/);
assert.match(content, /739 PO<\/b>\s*<button type="button" class="merchant-action primary" data-merchant-buy="0">Acheter/);

// Vendre : par catégorie (les armes d'abord) ; deux lances en une case « 2 » ; ses armes d'abord, avec un liseré ; ce
// dont il ne veut pas est grisé.
ui.merchantView.tab = "sell";
ui.renderMerchant();
content = node("merchant-content").innerHTML;
assert.match(content, /class="stock-tab active" aria-selected="true" data-merchant-kind="weapon" title="Armes" aria-label="Armes : 3"><icon melee><small>3<\/small>/);
assert.match(content, /data-merchant-kind="potion"[^>]*disabled/, "catégorie vide : grisée");
assert.doesNotMatch(content, /<tile s4>/, "l'armure est dans son onglet");
assert.ok(content.indexOf("<tile s3>") < content.indexOf("<tile s1>"), "ses armes d'abord");
assert.match(content, /class="merchant-card merchant-card--wanted"[^>]*>\s*<span class="merchant-tile"><tile s3>/);
assert.match(content, /<tile s1><span class="stock-count">2<\/span>/);
assert.doesNotMatch(content, /<tile s2>/);
ui.merchantView.kind = "armor";
ui.renderMerchant();
assert.match(node("merchant-content").innerHTML, /data-merchant-sell="s4" disabled title="Il n’en veut pas">Vendre/);

// Son portrait, quand l'image existe ; l'intendant qui négocie, par son visage.
visit.merchant.portrait = "assets/merchants/thorval-poudredefeu.png";
visit.steward = {name:"Brunhild"};
ui.renderMerchant();
assert.match(node("merchant-head").innerHTML, /<img src="assets\/merchants\/thorval-poudredefeu\.png" alt="">/);
assert.match(node("merchant-head").innerHTML, /title="Brunhild négocie pour vous"><avatar Brunhild>/);

assert.doesNotMatch(node("merchant-head").innerHTML, /data-merchant-talk/, "rien de côté : pas de bouton Parler");

// « Rien que pour toi, capitaine » : le bouton Parler s'allume ; sa réplique, l'objet, « Je prends » ou « Pas aujourd'hui ».
visit.merchant.lines = {rien_que_pour_toi:["Approche, capitaine… J’ai récupéré ça : {objet}. Rien que pour toi : {prix} PO."]};
visit.special = {item:item("x1","Arc",3), price:720};
ui.renderMerchant();
assert.match(node("merchant-head").innerHTML, /class="talk-offer-btn merchant-talk-btn" data-merchant-talk title="Thorval Poudredefeu a quelque chose pour vous">Parler<\/button>/);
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
// L'accueil V4 de Chatty (merchant-home.js, tests/merchant-home.test.js) : l'échoppe dessinée, le menu de l'échoppe, et
// les transactions dans leur panneau, ouvert depuis le menu.
assert.match(html, /<svg id="merchant-art" viewBox="0 0 1672 941" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><\/svg>\s*<nav id="merchant-home" class="dorm-sheet" aria-label="Échoppe"><\/nav>\s*<section id="merchant-trade" class="panel merchant-panel hidden">/);
assert.match(html, /data-shop-back>‹ Retour à l’échoppe<\/button>\s*<div class="merchant-main">\s*<div id="merchant-head" class="merchant-head"><\/div>/);
assert.doesNotMatch(html, /id="merchant-list"/, "la colonne des marchands passe dans le menu de l'échoppe");
assert.match(html, /<div id="merchant-tabs" class="merchant-tabs" role="tablist"/);

// Une seule des deux lances est réservée au marchand.
stock[0].forSale=true;
ui.merchantView.tab="sell";ui.merchantView.kind="sale";
const sale=ui.renderMerchantSell({buyback:()=>({price:10})});
assert.match(sale,/data-merchant-kind="sale"/);
assert.match(sale,/data-merchant-sell="s1"/);
assert.doesNotMatch(sale,/data-merchant-sell="s2"/);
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
assert.equal(node("hud-merchant-btn").title, "Marchand : Serge Quivantou");
assert.match(node("merchant-head").innerHTML, /<h2>Serge Quivantou<\/h2><small>Marchand du village<\/small>/);
assert.match(node("merchant-tabs").innerHTML, /data-merchant-tab="goods">Bois et pierre<\/button>/);
ui.merchantView.tab = "goods";
ui.renderMerchant();
content = node("merchant-content").innerHTML;
assert.match(content, /<img src="assets\/hud\/picto-bois\.webp" alt=""><h3>Bois<\/h3>\s*<span class="village-course"><b>1,20<\/b> PO l’unité<\/span><span class="village-change village-change--up">\+5,3 %<\/span>/);
assert.match(content, /En réserve <b>250<\/b>/);
assert.match(content, /data-village-buy="wood">Acheter · 120 PO<\/button>/);
assert.match(content, /data-village-sell="wood">Vendre · 114 PO<\/button>/);
assert.match(content, /data-village-sell="stone" disabled title="Il faut 100 unités">/, "50 pierres : pas un lot");
assert.match(content, /<blockquote class="village-opinion">« Ça sent la hausse, Capitaine\. Je le sens dans mon genou\. »<\/blockquote>/);
assert.doesNotMatch(content.split('aria-label="Pierre"')[1], /village-change/, "sans variation le premier jour");
// Un itinérant passe : il rejoint la colonne ; il a la main ; Bois et pierre reste chez Serge.
visit = {merchant:{id:"thorval-poudredefeu", name:"Thorval Poudredefeu", culture:"Nains du chaos", portrait:null}, offers:[], buyback:() => ({price:1})};
ui.merchantView.who = null;
ui.renderMerchant();
assert.equal(node("hud-merchant-btn").title, "Marchands : Serge Quivantou, Thorval Poudredefeu");
assert.doesNotMatch(node("merchant-tabs").innerHTML, /goods/);
assert.equal(ui.merchantView.tab, "buy");
ui.merchantView.who = "village";
ui.renderMerchant();
assert.match(node("merchant-head").innerHTML, /Serge Quivantou/);
console.log("Écran du marchand : portrait, onglets Acheter / Vendre, cases et prix, ses armes d'abord, rien que pour toi, Serge et son bois — OK");
