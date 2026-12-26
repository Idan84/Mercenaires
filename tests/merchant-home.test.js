"use strict";

// L'accueil du marchand V4 (Chatty, Idan84/Mercenaires#1079 ; périmètre validé par Idan) : l'échoppe de Serge dessinée selon
// le niveau de renommée de la compagnie (1 à 15), une pose sur trois tirée à l'entrée et gardée pendant la visite ; le menu
// de l'échoppe (Acheter, Vendre, Bois et pierre chez Serge, Parler s'il a quelque chose de côté) ; l'autre marchand du jour
// en bas ; la roulotte pour le marchand de passage ; les transactions existantes ouvertes depuis le menu, Échap pour revenir.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const src = fs.readFileSync(path.join(root, "prototype-web/merchant-home.js"), "utf8");

const esc = v => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const classes = () => { const set = new Set(); return {set, toggle: (c, on) => { if (on) set.add(c); else set.delete(c); }}; };
const nodes = {};
const $ = id => nodes[id] || (nodes[id] = {innerHTML: "", dataset: {}, classList: classes(), querySelectorAll: () => []});
let clickHandler = null;
const document = {body: {dataset: {campScene: "merchant"}}, addEventListener: (type, fn) => { if (type === "click") clickHandler = fn; }};
const merchantView = {who: "village", tab: "buy", kind: null};
let level = 1, renders = 0;
const game = {campaign: {company: {stock: [{id: 1}, {id: 2, forSale: true}]}}};
const campaignRules = () => ({companyRenownLevel: () => level});
const renderMerchantPortrait = m => `<portrait ${m.name}>`;
let lastArgs = null;
let pageResets = 0;
const home = new Function("document", "$", "esc", "game", "campaignRules", "merchantView", "renderMerchant", "renderMerchantPortrait", "Math",
  "merchantSteward", "resetMerchantPage", "renderDirectorCard", "renderPicto", src + "\nreturn merchantHome;")(document, $, esc, game, campaignRules,
  merchantView, () => { renders++; if (lastArgs) home.render(...lastArgs); }, renderMerchantPortrait,
  Object.assign(Object.create(Math), {random: () => 0.5}), s => `<steward ${s.name}>`, () => { pageResets++; },
  o => `<carte ${o.title}|${o.holder.name}|open=${o.open}|${o.talk}>${o.avatar}</carte>`, (kind, name) => `<picto ${kind} ${name}>`);
const draw = (...args) => { lastArgs = args; home.render(...args); };

const serge = {merchant: {id: "village", name: "Serge Quivantou", portrait: "assets/marchands/serge-quivantou.webp"}, offers: [{}, {}, {}], special: null};
const thorval = {merchant: {name: "Thorval Poudredefeu", culture: "Nains du chaos"}, offers: [{}], special: {id: 1}};

// Entrée : une pose tirée (la B, au hasard 0,5), un rendu.
home.enter();
assert.equal(renders, 1);
assert.equal(merchantView.who, null, "à l'entrée, le marchand par défaut");
draw(serge, "village", serge, null);
assert.match($("merchant-art").innerHTML, /href="assets\/marchands\/serge\/Echoppe-01\.webp"/);
assert.match($("merchant-art").innerHTML, /href="assets\/marchands\/serge\/01-05-B\.webp" x="966\.14" y="371\.72"/);
const sheet = $("merchant-home").innerHTML;
// La carte du marchand (Idan, 2026-12-26) : comme Cruxor, la bulle grisée, sans la balance ; son portrait.
assert.match(sheet, /<p class="titre-carte">Marchand<\/p><carte Marchand du village\|Serge Quivantou\|open=\|disabled><img src="assets\/marchands\/serge-quivantou\.webp" alt=""><\/carte>/);
assert.doesNotMatch(sheet.split("<div class=\"dorm-rows\">")[0], /pictos-bas\/marchand/, "plus de balance en tête");
// Plus de compteur en vitrine (Chatty, Idan84/Mercenaires#1089, V6 validée par Idan).
assert.match(sheet, /data-shop-open="buy"[\s\S]*<b>Acheter<\/b><\/span>/);
assert.match(sheet, /<p class="titre-carte">Marchand<\/p>/, "le titre de la carte, comme les autres parchemins");
assert.match(sheet, /data-shop-open="sell"[\s\S]*<b>Vendre<\/b><small>2 objets en réserve<\/small>/);
assert.match(sheet, /data-shop-open="goods"[\s\S]*<b>Bois et pierre<\/b>/, "bois et pierre chez Serge");
assert.doesNotMatch(sheet, /data-merchant-talk/, "rien de côté : pas de Parler");
assert.doesNotMatch(sheet, /merchant-others/, "seul marchand du jour");

// Les paliers de l'échoppe : la même pose, le décor et le personnage du niveau.
for (const [n, file] of [[5, "01-05-B"], [6, "06-09-B"], [10, "10-B"], [11, "11-15-B"], [15, "11-15-B"]]) {
  level = n; draw(serge, "village", serge, null);
  assert.match($("merchant-art").innerHTML, new RegExp(`Echoppe-${String(n).padStart(2, "0")}\\.webp[\\s\\S]*${file}\\.webp`), "niveau " + n);
}
level = 99; draw(serge, "village", serge, null);
assert.match($("merchant-art").innerHTML, /Echoppe-15\.webp/, "au-delà de 15, la dernière échoppe");

// Un marchand de passage : la roulotte, ses deux actions et Parler ; Serge en bas, pour revenir à lui.
level = 3;
draw(thorval, "itinerant", serge, thorval);
assert.match($("merchant-art").innerHTML, /href="assets\/marchands\/serge\/wagon\.webp"/);
const passage = $("merchant-home").innerHTML;
// Marchand + sa culture ; ses initiales en attendant son portrait (doc 18).
assert.match(passage, /<carte Marchand Nains du chaos\|Thorval Poudredefeu\|open=\|disabled><span class="cd-initiales">TP<\/span><\/carte>/);
assert.doesNotMatch(passage, /data-shop-open="goods"/, "bois et pierre : chez Serge seulement");
assert.match(passage, /data-merchant-talk[\s\S]*<b>Parler<\/b>/);
assert.match(passage, /<h3>Autres marchands<\/h3>[\s\S]*data-merchant-who="village"[\s\S]*<b>Serge Quivantou<\/b><small>Marchand du village<\/small>/);
// Chez Serge, le marchand de passage du jour en bas.
draw(serge, "village", serge, thorval);
// Chez Serge, le marchand de passage du jour en bas, avec le picto de sa culture (Serge garde la balance chez lui).
assert.match($("merchant-home").innerHTML, /<h3>De passage aujourd’hui<\/h3>[\s\S]*data-merchant-who="itinerant"[\s\S]*<picto culture Nains du chaos>/);
assert.match(passage, /data-merchant-who="village"><span class="dorm-row-icon"><img alt="" src="assets\/hud\/pictos-bas\/marchand\.webp">/);

// Ouvrir une transaction : le panneau des échanges à droite, le menu reste ouvert à gauche (V6) ; Échap (back) referme
// les échanges, puis ne fait rien.
const button = attrs => ({hasAttribute: a => a in attrs, dataset: {shopOpen: attrs["data-shop-open"]}});
clickHandler({target: {closest: () => button({"data-shop-open": "sell"})}});
assert.equal(merchantView.tab, "sell");
assert.equal(merchantView.kind, "sale", "des objets réservés au marchand : la vente s'ouvre sur eux");
assert.ok(!$("merchant-trade").classList.set.has("hidden") && !$("merchant-home").classList.set.has("hidden"));
assert.equal(pageResets, 1, "chaque ouverture repart de la première page");
assert.equal(home.trading, true);
assert.match(src, /b\.setAttribute\("aria-pressed",String\(trading&&b\.dataset\.shopOpen===merchantView\.tab\)\)/, "la ligne ouverte");
assert.equal(home.back(), true);
assert.ok($("merchant-trade").classList.set.has("hidden") && !$("merchant-home").classList.set.has("hidden"));
assert.equal(home.back(), false, "déjà au menu : Échap laisse faire le reste");
// La scène n'est redessinée qu'au changement de niveau, de pose ou de marchand.
const before = $("merchant-art").innerHTML;
$("merchant-art").innerHTML = "inchangé";
draw(serge, "village", serge, thorval);
assert.equal($("merchant-art").innerHTML, "inchangé");
assert.ok(before.length > 0);

// Le branchement : l'entrée dans le lieu et Échap (screen-ui.js), le rendu par renderMerchant (merchant-ui.js).
const screen = fs.readFileSync(path.join(root, "prototype-web/screen-ui.js"), "utf8");
assert.match(screen, /if\(target==="merchant"&&!samePanel&&typeof merchantHome!=="undefined"\) merchantHome\.enter\(\);/);
assert.match(screen, /document\.body\.dataset\.campScene==="merchant"&&typeof merchantHome!=="undefined"&&merchantHome\.back\(\)/);
assert.match(fs.readFileSync(path.join(root, "prototype-web/merchant-ui.js"), "utf8"), /merchantHome\.render\(visit,who,village,itinerant\)/);
assert.match(fs.readFileSync(path.join(root, "prototype-web/index.html"), "utf8"), /<script src="merchant-ui\.js"><\/script>\s*<script src="merchant-home\.js"><\/script>/);
for (const f of ["wagon", ...Array.from({length: 15}, (_, i) => "Echoppe-" + String(i + 1).padStart(2, "0")),
  ...["01-05", "06-09", "10", "11-15"].flatMap(p => ["A", "B", "C"].map(x => p + "-" + x))]) {
  assert.ok(fs.existsSync(path.join(root, "prototype-web/assets/marchands/serge", f + ".webp")), f);
}
console.log("Accueil du marchand V4 : échoppe par niveau, poses, menu, marchand de passage, transactions et retour — OK");
