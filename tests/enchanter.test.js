"use strict";
// node tests/enchanter.test.js
// L'Enchanteur (Idan, 2027-01-01 : « C'est une salle de travail dont la fonction est de recopier des manuels de sorts de
// faire des petits enchantements pour la population. Ils travaillent avec les mêmes règles que les forgerons, avec la
// compétence Enchantement. Ils gagnent aussi en xp en puissance magique, 5/jour. On peut leur demander de dupliquer un
// manuel de sort » ; « 1 - Oui ça se revend. 2 - Il devient du fragment de gemmes magiques. Note le pour l'instant à
// 1 fragment = 1 PO […] 3 - Le niveau de l'atelier raccourci la copie […] L'enchanteur qui doit le copié à à minima 1
// dans l'école […] on peut multiplier par 2 le temps de copie » ; « Oui code ») : règles (lumber.js), branchement
// (campaign.js), données.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createGenerator}=require("../game-core/mercenary-generator.js");
const {createTavernRules}=require("../game-core/tavern.js");
const {createCampaignRules}=require("../game-core/campaign.js");
const Lumber=require("../game-core/lumber.js");
const Progression=require("../game-core/progression.js");

const ROOT=path.resolve(__dirname,"..");
const source=fs.readFileSync(path.join(ROOT,"prototype-web","reference-data.js"),"utf8");
const block=source.slice(source.indexOf("REFERENCE_FILES"),source.indexOf("};",source.indexOf("REFERENCE_FILES")));
const files=Object.fromEntries([...block.matchAll(/^\s*(\w+):\s*"([\w.-]+\.json)"/gm)].map(m=>[m[1],m[2]]));
const reference=Object.fromEntries(Object.entries(files).map(([k,f])=>[k,JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference",f),"utf8"))]));
const constant=code=>reference.formulaConstants.rows.find(r=>r.code===code)?.valeur;
const row=code=>reference.campBuildings.rows.find(r=>r.code===code);

// Les données : un atelier de métier comme les autres (10 niveaux, au prix de la Cabane), sans matière, qui copie ;
// +5 XP de Puissance magique par jour.
const e=row("enchanter");
assert.ok(Lumber.CRAFTS.includes("enchanter"));
assert.deepEqual([e.niveaux,e.prix_base,e.jours_base,e.niveau_depart,e.penchant],[10,row("lumber_camp").prix_base,
  row("lumber_camp").jours_base,null,""]);
assert.deepEqual(e.metier,{competence:"Enchantement",matiere:null,chez:"chez l’Enchanteur",copie:true});
assert.deepEqual(e.xp_travail,{"Puissance magique":5});
assert.ok(e.amelioration);
assert.deepEqual(["copy_days","copy_skill_ref","copy_exponent","copy_level_factor","copy_school_min"]
  .map(k=>constant("camp.craft."+k)),[40,50,3,0.1,1]);
assert.equal(constant("gems.fragment_value"),1,"« 1 fragment = 1 PO »");

let seed=53;
const genRandom=()=>((seed=(seed*16807)%2147483647)/2147483647);
const generator=createGenerator(reference,{random:genRandom,nameGenerator:(people,id)=>people+" "+id});
const progression=Progression.createProgressionRules({reference});
const rules=createCampaignRules({generator,tavern:createTavernRules({random:()=>0.999,reference}),reference,progression,
  random:()=>0});
const ench=rules.craftWorkers.enchanter;
assert.equal(ench.copies,true);
assert.equal(rules.craftWorkers.blacksmith.copies,false,"seul l'Enchanteur copie");
const captain=generator.createCaptain({id:1});
const state=rules.createCampaign({captain,squad:[2,3,4].map(id=>generator.createMercenary({id,captain}))});
const [, a, b, c]=state.company.roster;
// Enchantement + Artisanat (la valeur montrée, comme à la forge) ; l'école du sort.
const setEnch=(m,shown,school)=>{ m.skills.craft.Enchantement=shown/2;m.skills.camp.Artisanat=shown/2;m.skills.magic.Vie=school; };
const manual=code=>generator.createItemByName("manual",code);
const level=n=>{ state.company.camp.buildings.enchanter={level:n,construction:null}; };
// À construire (Idan, 2027-01-01 : « On va remettre au niveau 0 toutes les salles sauf la cabane et la guilde »).
assert.equal(rules.buildingLevel(state,"enchanter"),0,"à construire");
level(1);

// 1. La durée : 40 × (50 ÷ X)³ ÷ (1 + 0,1 × niveau), au jour supérieur, entre 1 et 40 ; X = (Enchantement + Artisanat
// + école) ÷ 2. Le tableau montré à Idan : école à 1, recrue moyenne, bonne, meilleure, maître ; niveaux 1, 5 et 10.
const heal=manual("quick_heal");
assert.equal(heal.school,"Vie");
const TABLE=[[96,1,[40,30,22]],[96,31,[18,14,10]],[122,47,[8,6,5]],[145,65,[4,3,3]],[190,100,[2,2,1]]];
for(const [shown,school,days] of TABLE){
  setEnch(a,shown,school);
  assert.equal(ench.craftSkill(a),shown);
  assert.deepEqual([1,5,10].map(n=>{ level(n); return ench.copyDays(state,a,heal); }),days,shown+"/"+school);
}
setEnch(a,20,1);
level(1);
assert.equal(ench.copyDays(state,a,heal),40,"au plus 40 jours");

// 2. Le travail : les règles des forgerons (or plafonné par les débouchés) ; son surplus ÷ 2 devient des fragments de
// gemmes magiques au stock de la compagnie (1 fragment = 1 PO), et pas des objets ; +5 XP de Puissance magique.
setEnch(a,180,31);
assert.equal(ench.send(state,a.id).accepted,true);
let [morning]=rules.advanceTime(state,1);
let done=morning.crafts.enchanter;
assert.deepEqual(done.workers.map(w=>[w.output,w.gold]),[[324,175]],"100 × 1,8² = 324 PO, débouchés 175");
assert.equal(done.fragments,74,"(324 − 175) ÷ 2 = 74,5 : 74 fragments, le reste attend");
assert.equal(state.company.gemFragments,74);
assert.equal(ench.entryOf(state,a.id).stock,0.5);
assert.equal(done.workers[0].items,undefined,"pas d'objet : il n'a pas de matière");
assert.equal(done.gold,175);
assert.deepEqual(done.workers[0].xp,{"Puissance magique":5,Enchantement:162,Artisanat:162});
const pmXp=a.xp.stats["Puissance magique"];
[morning]=rules.advanceTime(state,1);
assert.equal(state.company.gemFragments,149,"74,5 de plus : 75 avec le demi-fragment de la veille");
assert.equal(a.xp.stats["Puissance magique"]-pmXp,5,"+5 XP de Puissance magique par jour");

// 3. Copier un manuel : du stock, il lui faut au moins 1 dans l'école ; le manuel sort du stock ; la durée est fixée.
const stock=()=>state.company.stock;
stock().push(heal);
assert.deepEqual(ench.copyChoices(state).map(i=>i.id),[heal.id]);
assert.equal(ench.canCopy(state,b,heal.id).ok,false,"il ne travaille pas chez l'Enchanteur");
setEnch(a,180,0);
assert.deepEqual(ench.canCopy(state,a,heal.id),{ok:false,reason:"Il ne connaît rien à cette école."});
setEnch(a,180,31);
assert.equal(ench.canCopy(state,a,"inconnu").reason,"Ce n’est pas un manuel de sort.");
const days=ench.copyDays(state,a,heal);
assert.equal(days,4,"X = (180 + 31) ÷ 2 = 105,5 : 40 × (50 ÷ 105,5)³ ÷ 1,1 = 3,9 → 4 jours");
const planned=ench.planCopy(state,a.id,heal.id);
assert.deepEqual([planned.ok,planned.days,planned.queue],[true,days,1]);
assert.equal(stock().includes(heal),false,"« Il faut bien entendu leur laisser le manuel »");
assert.equal(ench.queueDays(state,a.id),days);

// Pendant la copie : ni or ni XP de travail ; absent (blessé), elle attend.
[morning]=rules.advanceTime(state,1);
assert.deepEqual([morning.crafts.enchanter.workers.length,morning.crafts.enchanter.gold],[0,0]);
assert.equal(ench.craftQueue(state,a.id)[0].done,1);
a.recovery={kind:"wounded"};
[morning]=rules.advanceTime(state,1);
assert.equal(ench.craftQueue(state,a.id)[0].done,1,"blessé : la copie attend");
delete a.recovery;
for(let i=1;i<days-1;i++) rules.advanceTime(state,1);
assert.equal(stock().filter(i=>i.spellCode==="quick_heal").length,0);
[morning]=rules.advanceTime(state,1);
const copied=morning.crafts.enchanter.made;
assert.deepEqual(copied.map(x=>[x.id,x.copy,x.days]),[[a.id,true,days]]);
// « On en récupère deux » : l'original et sa copie, un manuel ordinaire (il se revend).
const two=stock().filter(i=>i.spellCode==="quick_heal");
assert.equal(two.length,2);
assert.ok(two.includes(heal));
assert.deepEqual(two.map(i=>[i.itemType,i.name,i.school]),[["manual","Manuel : Soin rapide","Vie"],["manual","Manuel : Soin rapide","Vie"]]);
assert.notEqual(two[0].id,two[1].id);
assert.equal(ench.craftQueue(state,a.id).length,0);

// Annuler : le manuel revient, la copie commencée est perdue. Retiré de l'atelier : pareil.
ench.planCopy(state,a.id,heal.id);
rules.advanceTime(state,1);
const cancelled=ench.cancelCraft(state,a.id,0);
assert.equal(cancelled.ok,true);
assert.ok(stock().includes(heal));
ench.planCopy(state,a.id,heal.id);
assert.equal(ench.withdraw(state,a.id).ok,true);
assert.ok(stock().includes(heal),"retiré : le manuel revient");
// Un manuel à vendre ne se copie pas.
heal.forSale=true;
assert.equal(ench.copyChoices(state).includes(heal),false);
assert.equal(ench.copyChoices(state).length,1,"sa copie, elle, peut se copier");
delete heal.forSale;
void c;

console.log("Enchanteur : un atelier de métier (Enchantement + Artisanat, débouchés, +5 XP de Puissance magique), surplus ÷ 2 en fragments de gemmes (1 = 1 PO), copie d'un manuel en 40 × (50 ÷ X)³ ÷ (1 + 0,1 × niveau) jours, deux manuels au bout — OK");
