"use strict";
// node tests/alchemy-lab.test.js
// Le Labo d'alchimie et ses potions (Idan, 2027-01-01 : « Ils fabriquent des potions et remplissent l'intendance » ;
// « On ne choisit rien sur les potions et les poisons, c'est au hasard » ; « Tier pas fixe. Un haut labo peut faire tous
// les tiers, au hasard » ; « Juste un point pour le revenu générer par les alchimistes, ils se cumulent... Le total de l'or
// rapporté permet de faire des potions » ; « calque les fonctionnements pour que ça soit harmonisé entre les salles ») :
// comme un atelier (lumber.js), une cagnotte commune qui paie des potions pour l'Intendance.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createGenerator}=require("../game-core/mercenary-generator.js");
const {createTavernRules}=require("../game-core/tavern.js");
const {createCampaignRules}=require("../game-core/campaign.js");
const Progression=require("../game-core/progression.js");
const ItemValue=require("../game-core/item-value.js");

const ROOT=path.resolve(__dirname,"..");
const source=fs.readFileSync(path.join(ROOT,"prototype-web","reference-data.js"),"utf8");
const block=source.slice(source.indexOf("REFERENCE_FILES"),source.indexOf("};",source.indexOf("REFERENCE_FILES")));
const files=Object.fromEntries([...block.matchAll(/^\s*(\w+):\s*"([\w.-]+\.json)"/gm)].map(m=>[m[1],m[2]]));
const reference=Object.fromEntries(Object.entries(files).map(([k,f])=>[k,JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference",f),"utf8"))]));
const row=reference.campBuildings.rows.find(r=>r.code==="alchemy_lab");
const values=ItemValue.createItemValues({reference});

// Les données : un métier, l'Alchimie, sans matière ; la ligne Améliorer des ateliers.
assert.deepEqual(row.metier,{competence:"Alchimie",matiere:null,chez:"au Labo d’alchimie"});
assert.equal(row.amelioration,"Plus de places, de meilleures potions");
assert.deepEqual(row.xp_travail,{"Résistance au poison":5});
const copy=reference.alchemyDialogue;
// La page : ses chances de fabriquer une potion (Idan, 2027-01-01 : « on marque % de fabriquer un potion (on calcule en T1) »).
assert.equal(copy.panel.worker_output,"{n} % de fabriquer une potion");
assert.match(copy.log.brewed,/\{potions\}/);

let seed=41;
const genRandom=()=>((seed=(seed*16807)%2147483647)/2147483647);
const generator=createGenerator(reference,{random:genRandom,nameGenerator:(people,id)=>people+" "+id});
let dice=[];
const progression=Progression.createProgressionRules({reference});
const rules=createCampaignRules({generator,tavern:createTavernRules({random:()=>0.999,reference}),reference,progression,
  random:()=>dice.length?dice.shift():0});
const lab=rules.alchemists,forge=rules.craftWorkers.blacksmith;
const captain=generator.createCaptain({id:1});
const state=rules.createCampaign({captain,squad:[2,3,4,5].map(id=>generator.createMercenary({id,captain}))});
const [, a, b, c]=state.company.roster;
state.company.camp.buildings.alchemy_lab={level:1};
const setAlchemy=(m,v)=>{ m.skills.craft.Alchimie=v;m.skills.camp.Artisanat=v; };

// Les mêmes formules qu'un atelier : 100 × ((Alchimie + Artisanat) ÷ 100)², débouchés 50 × 1,5^Village + 100, le tier
// ⌈niveau ÷ 2⌉ ; ni fabrication ni emplacement de gemme (pas de matière).
setAlchemy(a,47);setAlchemy(b,47);
assert.deepEqual([lab.craftSkill(a),lab.craftOutput(a)],[94,88]);
a.skills.camp.Artisanat=0;
assert.deepEqual([lab.craftSkill(a),lab.craftOutput(a)],[47,22],"sans Artisanat : la moitié de la valeur");
setAlchemy(a,47);
assert.deepEqual([1,2,3].map(n=>lab.market(state,n)),[1,2,3].map(n=>forge.market(state,n)));
assert.equal(lab.market(state,1),175);
assert.deepEqual([lab.craftChoices(state),lab.socketChoices(state)],[[],[]],"rien de la matière : le Labo n'en a pas");
for(const [level,tier] of [[1,1],[2,1],[3,2],[5,3],[7,4],[10,4]]){
  state.company.camp.buildings.alchemy_lab.level=level;
  assert.equal(lab.craftTier(state),tier,"niveau "+level);
}
state.company.camp.buildings.alchemy_lab.level=1;

// Un alchimiste médian : sa part demain (la page), puis le matin : 88 PO dans la cagnotte, l'XP de l'Alchimie (0,5 par PO),
// autant à Artisanat, et +5 en Résistance au poison.
assert.equal(lab.send(state,a.id).accepted,true);
assert.equal(lab.craftEarnings(state,a),88);
// Ses chances : sa part sur la valeur moyenne d'une potion T1 (les 15, à chances égales : 50,4 PO), au plus 100 %.
const t1=reference.potions.rows.map(r=>values.value(generator.createItemByName("potion",r.nom,1)));
assert.equal(lab.potionT1(),t1.reduce((x,y)=>x+y,0)/t1.length);
assert.equal(Math.round(lab.potionT1()*10)/10,50.4);
assert.equal(lab.potionChance(state,a),100,"88 PO : plus d'une potion, plafonné à 100 %");
a.skills.camp.Artisanat=0;
assert.equal(lab.craftEarnings(state,a),22);
assert.equal(lab.potionChance(state,a),Math.round(100*22/lab.potionT1()),"sans Artisanat : 44 %");
assert.equal(lab.potionChance(state,a),44);
setAlchemy(a,47);
assert.equal(lab.potionChance(state,b),0,"pas au Labo demain : rien");
const stock=()=>state.company.stock.length;
let before=stock();
// Le tirage : la potion (dé 1 : la première ligne), puis son tier (dé 2).
dice=[0,0];
let [morning]=rules.advanceTime(state,1);
let done=morning.alchemy;
assert.deepEqual([done.workers.map(w=>[w.id,w.output,w.gold]),done.brewed,done.market,done.tier],[[[a.id,88,88]],88,175,1]);
assert.deepEqual(done.workers[0].xp,{"Résistance au poison":5,Alchimie:44,Artisanat:44});
assert.equal(a.xp.skills.craft.Alchimie-progression.xpForContinuous(47),44,"+44 XP d'Alchimie");
assert.equal(a.ledger.earned.craft,88,"son livre de comptes : sa part, comme l'or d'un atelier");
// Une potion de soins T1 (30 PO) : la cagnotte en paie deux, la troisième attend (secrète : rien ne la montre).
const heal=reference.potions.rows[0];
assert.equal(heal.code,"healing_potion");
assert.deepEqual(done.potions.map(p=>[p.name,p.tier,p.itemType]),[[heal.nom_t1,1,"potion"],[heal.nom_t1,1,"potion"]]);
assert.equal(stock(),before+2,"à l'Intendance");
const pot=lab.potOf(state);
assert.equal(pot.stock,88-2*30);
assert.equal(pot.next.item.name,heal.nom_t1);
assert.equal(pot.next.value,30);

// Deux alchimistes : leurs parts se cumulent, au plus les débouchés × 1,5, au prorata (comme un atelier).
state.company.camp.buildings.alchemy_lab.level=2;
setAlchemy(a,64);setAlchemy(b,64);
assert.equal(lab.send(state,b.id).accepted,true);
rules.advanceTime(state,1);
setAlchemy(a,64);setAlchemy(b,64);
const potBefore=lab.potOf(state).stock;
before=stock();
[morning]=rules.advanceTime(state,1);
done=morning.alchemy;
assert.deepEqual(done.workers.map(w=>[w.output,w.gold]),[[164,131],[164,131]],"262,5 PO partagés");
assert.equal(done.brewed,262);
const paid=done.potions.reduce((sum,p)=>sum+values.value(p),0);
assert.equal(lab.potOf(state).stock,potBefore+262-paid,"la cagnotte paie ses potions");
assert.ok(done.potions.length>=4,"262 PO : plusieurs potions");
assert.equal(stock(),before+done.potions.length);

// Le tier : au hasard, entre 1 et ⌈niveau ÷ 2⌉ (« Tier pas fixe »), le plus haut d'une potion (T4) au plus. Un
// alchimiste qui ne prépare rien : un seul tirage par matin.
state.company.camp.buildings.alchemy_lab.level=10;
lab.withdraw(state,b.id);
lab.potOf(state).stock=0;
const silent=()=>{ a.skills.craft.Alchimie=0;a.skills.camp.Artisanat=0; };
silent();
const tiers=new Set();
for(const roll of [0,0.3,0.6,0.99]){
  dice=[0.5,roll];
  lab.potOf(state).next=null;
  silent();
  rules.advanceTime(state,1);
  tiers.add(lab.potOf(state).next?.tier);
}
assert.deepEqual([...tiers].sort(),[1,2,3,4],"les quatre tiers au Labo 10");
// Toutes les potions et fioles, à chances égales (la dernière ligne pour un dé à 0,99).
dice=[0.99,0];
lab.potOf(state).next=null;
silent();
rules.advanceTime(state,1);
assert.equal(lab.potOf(state).next.item.templateId,"potion:"+reference.potions.rows.at(-1).code);

// Blessé, il ne prépare rien ; sans alchimiste, rien.
c.recovery={kind:"wounded"};
assert.equal(lab.send(state,c.id).accepted,true);
rules.advanceTime(state,1);
[morning]=rules.advanceTime(state,1);
assert.ok(!morning.alchemy.workers.some(w=>w.id===c.id));
for(const m of [a,b,c]) lab.withdraw(state,m.id);
rules.advanceTime(state,1);
[morning]=rules.advanceTime(state,1);
assert.deepEqual([morning.alchemy.workers,morning.alchemy.brewed,morning.alchemy.potions],[[],0,[]]);

console.log("Labo d'alchimie : comme un atelier (Alchimie + Artisanat, débouchés, prorata), une cagnotte commune qui paie des potions au hasard (T1 à ⌈niveau ÷ 2⌉) pour l'Intendance : ok");
