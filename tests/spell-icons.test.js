"use strict";

// Icônes des sorts (Idan, 2026-10-25) : chaque sort a son parchemin et le cadre de son école, superposés dans la barre
// de sorts du combat et dans le grimoire de la fiche. Masters dans assets-src/Sorts/, versions du jeu générées par
// scripts/build-spells.sh.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");

const ROOT=path.resolve(__dirname,"..");
const spells=JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference","spells.json"),"utf8")).rows;
const exists=file=>fs.existsSync(path.join(ROOT,file));

// Les neuf écoles ont reçu leurs images (Chatty, 2026-12-24) : chaque sort a son parchemin, son cadre et leurs masters.
assert.deepEqual(spells.filter(x=>!x.icone).map(x=>x.code),[],"chaque sort a son icône");
for(const s of spells.filter(x=>x.icone)){
  assert.ok(s.icone&&s.cadre,s.nom+" : icône et cadre");
  assert.ok(exists("prototype-web/assets/"+s.icone),s.nom+" : "+s.icone);
  assert.ok(exists("prototype-web/assets/"+s.cadre),s.nom+" : "+s.cadre);
  assert.ok(exists("assets-src/Sorts/"+s.ecole+"/"+s.code+".jpg"),s.nom+" : master du parchemin");
  assert.ok(exists("assets-src/Sorts/"+s.ecole+"/cadre.jpg"),s.ecole+" : master du cadre");
}
assert.equal(new Set(spells.filter(s=>s.ecole==="Vie"&&s.cadre).map(s=>s.cadre)).size,1,"un seul cadre pour toute l'école de la Vie");

// Le cadre du jeu est un WebP avec transparence (centre détouré).
const frame=fs.readFileSync(path.join(ROOT,"prototype-web","assets","spells","vie","cadre.webp"));
assert.equal(frame.toString("ascii",0,4),"RIFF");
assert.equal(frame.toString("ascii",8,12),"WEBP");
assert.ok(frame.includes(Buffer.from("ALPH"))||frame.includes(Buffer.from("VP8L")),"le cadre garde sa transparence");

// Affichage : la barre de sorts et le grimoire passent par spellIconHtml.
const ui=fs.readFileSync(path.join(ROOT,"prototype-web","ui.js"),"utf8");
const mission=fs.readFileSync(path.join(ROOT,"prototype-web","mission.js"),"utf8");
assert.match(ui,/function spellIconHtml\(spell\)/);
assert.match(ui,/<div class="sheet-skill magic-spell">\$\{spellIconHtml\(row\)\}/);
assert.match(mission,/typeof spellIconHtml==="function"\?spellIconHtml\(s\):""/);
const spellIconHtml=new Function("esc",ui.match(/function spellIconHtml\(spell\) \{[\s\S]*?\n\}/)[0]+"\nreturn spellIconHtml;")(v=>String(v??""));
assert.equal(spellIconHtml(spells[0]),'<span class="spell-icon" aria-hidden="true"><img src="assets/spells/vie/quick_heal.webp" alt="" loading="lazy">'
  +'<img src="assets/spells/vie/cadre.webp" alt="" loading="lazy"></span>');
assert.equal(spellIconHtml(null),"");
// Un sort sans parchemin : le cadre de son école seul (Chatty, 2026-11-05).
const bare={...spells[0],icone:null};
assert.equal(spellIconHtml(bare),`<span class="spell-icon" aria-hidden="true"><img src="assets/${bare.cadre}" alt="" loading="lazy"></span>`,"un sort sans parchemin : le cadre seul");
assert.equal(spellIconHtml({...bare,cadre:null}),"","ni parchemin ni cadre : pas d'icône");

// Manuel (Idan, 2026-12-24 : « reprendre l'icône… y compris au survol », puis « on vire le cadre, on vire le picto de
// l'école sur la miniature ») : la case montre l'icône du sort seule ; sa carte, la grande icône et l'école avec son logo.
const cardUi=fs.readFileSync(path.join(ROOT,"prototype-web","item-card-ui.js"),"utf8");
const pictoUi=fs.readFileSync(path.join(ROOT,"prototype-web","picto-ui.js"),"utf8");
const pick=(src,name)=>src.match(new RegExp("(?:const [A-Z_]+=\\{[^\\n]*\\};\\n)?function "+name+"\\([^)]*\\)\\{[\\s\\S]*?\\n\\}"))[0];
const pictoCode=pictoUi.match(/const PICTO_KINDS=[^\n]*\n/)[0]+pick(pictoUi,"pictoSlug")+"\n"+pick(pictoUi,"pictoPath");
const manualCardHtml=new Function("game","esc","itemPublicName","manualDescription",
  pictoCode+"\n"+pick(cardUi,"manualCardHtml")+"\nreturn manualCardHtml;")({referenceData:{spells:{rows:spells}}},v=>String(v??""),i=>i.name,()=>"Ce qu'il fait.");
const raven=spells.find(x=>x.code==="summon_raven");
const ravenCard=manualCardHtml({itemType:"manual",name:"Manuel : "+raven.nom,spellCode:raven.code,school:raven.ecole});
assert.match(ravenCard,/<img src="assets\/spells\/invocation\/summon_raven-large\.webp" alt="">/,"la grande icône du sort");
assert.match(ravenCard,/item-card-school"><img src="assets\/pictos\/ecole-invocation\.webp" alt="">Invocation</,"l'école et son logo");
assert.match(ravenCard,/Ce qu'il fait\./);
assert.match(cardUi,/if\(item\?\.itemType==="manual"\) return manualCardHtml\(item\);/,"la carte du survol et des Réserves");
for(const s of spells){
  assert.ok(exists("prototype-web/assets/"+s.icone.replace(/\.webp$/,"-large.webp")),s.nom+" : grande icône");
  assert.ok(exists("prototype-web/assets/pictos/ecole-"+s.ecole.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase()+".webp"),s.ecole+" : logo");
}
assert.match(ui,/const bare=item\?\.itemType==="manual"\|\|item\?\.itemType==="mount";/,"la case d'un manuel ou d'un compagnon");
assert.match(ui,/art\?bare\?` gear-tile--art gear-tile--bare gear-tile--/,"la case d'un manuel : sans cadre de tier");
assert.doesNotMatch(ui,/gear-school/,"ni logo d'école sur la case");

// Le texte d'un manuel : son effet en formule plutôt que « 0 à 0 » (Idan, 2026-12-24).
const formulaOf=f=>new Function("magicRules",ui.match(/function spellEffectFormula\(row\) \{[\s\S]*?\n\}/)[0]
  +"\nreturn spellEffectFormula;")(()=>({effectFormula:()=>f}));
const nb=t=>t.replace(/ /g,"\u00a0");
assert.equal(formulaOf({dice:"2D6",perPower:0.1})({code:"crush"}),nb("10 % (2D6 Puissance magique)"));
assert.equal(formulaOf({dice:"1D6",perPower:0.03})({code:"blood_pact"}),nb("3 % (1D6 Puissance magique)"));
assert.equal(formulaOf(null)({code:"purge"}),null);
assert.match(ui,/spellText\(\{stats:\{\}, skills:\{\}, spells:\[\]\}, row, formula \? \{effet:formula\} : null\)/);

console.log("Icônes des sorts : parchemins, cadres et affichage — OK");
