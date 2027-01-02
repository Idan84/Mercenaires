"use strict";
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const read=file=>fs.readFileSync(path.join(__dirname,"../prototype-web",file),"utf8");
const ctx=vm.createContext({Event,MercenairesRecruitDialogue:require("../game-core/recruit-dialogue.js"),
  MercenairesTavern:require("../game-core/tavern.js"),esc:String,fmt:String,game:{campaign:{day:3,company:{gold:50000}},referenceData:{}}});
for(const file of ["quantity-ui","contract-offer-ui","merchant-ui","usurer-ui","salary-review-ui","full-sheet-ui"]){
  if(file==="full-sheet-ui")ctx.document={addEventListener(){},getElementById(){return null;}};
  vm.runInContext(read(file+".js"),ctx,{filename:file+".js"});
}
const html=read("index.html");
assert.ok(html.includes('src="quantity-ui.js"'));
assert.ok(html.indexOf("quantity-ui.js")<html.indexOf("merchant-ui.js"));
// L'offre du contrat (contract-offer-ui.js), avant tous les écrans qui négocient.
assert.ok(html.indexOf('src="contract-offer-ui.js"')>0&&html.indexOf('src="contract-offer-ui.js"')<html.indexOf('src="tavern-ui.js"'));
const q={change:0,price:1,lot:10,buy:12,sell:8,opinion:{text:""}};
const lots=ctx.renderVillageGoods({resources:{wood:q,stone:q}});
for(const key of ["stone","wood"]) assert.ok(lots.includes('data-village-lots="'+key+'"'));
assert.doesNotMatch(lots,/picto-or.webp/);
const salary=ctx.salaryChoicesHtml({}, {current:{salary:10000,share:1},salary:50000,share:1.5},"negotiate");
assert.match(salary,/class="offer-stepper"/);
assert.match(salary,/min="10000" step="1" value="50000"/);
assert.equal((salary.match(/data-offer-step=/g)||[]).length,4,"le salaire et la part, chacun entre ses flèches");
assert.match(ctx.campQuantity("Mise",{id:"cellar-stake",max:0,value:0}),/max="0".*data-cellar-stake/);
const fields={},rules={limits:()=>({maxAmount:50000,maxDays:10}),owedOn:({amount},day)=>amount+day};
ctx.campaignRules=()=>({usurerRules:rules});
ctx.$=id=>fields[id]??={};
ctx.game.referenceData.usurerDialogue={visit:{total:"{jour} · {total}"}};
function input(min,max,step,value){
  return {min:String(min),max:String(max),step:String(step),value:String(value),
    style:{setProperty(k,v){this[k]=v;}},
    dispatchEvent(e){assert.ok(e.bubbles);assert.equal(e.type,"input");ctx.updateUsurerTotal();}};
}
const amount=fields["usurer-amount"]=input(1,50000,100,10000);
const days=fields["usurer-days"]=input(1,10,1,10);
ctx.usurerVisitForm();
assert.match(fields["usurer-form"].innerHTML,/class="qm-slider"/);
ctx.stepCampQuantity(amount,1);assert.equal(amount.value,"10100");
ctx.stepCampQuantity(days,-1);assert.equal(days.value,"9");
assert.equal(fields["usurer-total"].textContent,"12 · 10112");
amount.value="49950";ctx.stepCampQuantity(amount,1);assert.equal(amount.value,"50000");
amount.value="50";ctx.stepCampQuantity(amount,-1);assert.equal(amount.value,"1");
days.value="1";ctx.stepCampQuantity(days,-1);assert.equal(days.style["--paid"],"0%");
days.max="1";ctx.stepCampQuantity(days,1);assert.equal(days.style["--paid"],"100%");
const count=input(1,"",1,99999);
ctx.stepCampQuantity(count,1);assert.equal(count.value,"100000");
// La jauge de mana en pointes vit dans la bible (rendu m-stats), exportée dans fiche-complete.json, pas dans le jeu.
assert.doesNotMatch(ctx.ficheBaseCss(),/barre--mana/);
const fiche=JSON.parse(require("node:fs").readFileSync(require("node:path").join(__dirname,"..","data","reference","fiche-complete.json"),"utf8"));
assert.match(fiche.rendus["m-stats"].css,/\.barre--mana,\.barre--mana i\{--pointe:min\(9px,50%\);clip-path:polygon/);
assert.match(read("styles.css"),/\.offer-field input\{width:5\.6ch/);
console.log("Quantités, salaire, lots, bornes du prêt, curseur et mana de la fiche OK");
