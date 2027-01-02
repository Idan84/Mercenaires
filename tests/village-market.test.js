"use strict";

// Le marchand du village (doc 18 §13 ; Idan, 2026-12-23) : Serge Quivantou, toujours là ; son étal (10 objets différents,
// T1 sous 5 étoiles, T2 de 5 à 9, T3 à partir de 10 ; vente × 1,5, rachat × 0,3) ; le bois et la pierre par lots de 100
// au cours du jour (rachat 5 % dessous) ; le cours (1 et 2 PO au jour 1, tendances de 7 à 21 jours, −3 à −10 % ou +3 à
// +12 % par jour, plancher 0,1 et plafond 5 000 avec 21 jours forcés dans l'autre sens) ; son avis (60 % faux, 20 % ni oui
// ni non, 20 % juste) ; les corvées au cours du jour.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createVillageMarket}=require("../game-core/village-market.js");
const {createGenerator}=require("../game-core/mercenary-generator.js");
const {createItemValues}=require("../game-core/item-value.js");

const ROOT=path.resolve(__dirname,"..");
const source=fs.readFileSync(path.join(ROOT,"prototype-web","reference-data.js"),"utf8");
const block=source.slice(source.indexOf("REFERENCE_FILES"),source.indexOf("};",source.indexOf("REFERENCE_FILES")));
const files=Object.fromEntries([...block.matchAll(/^\s*(\w+):\s*"([\w.-]+\.json)"/gm)].map(m=>[m[1],m[2]]));
assert.equal(files.villageMerchant,"village-merchant.json","ses répliques, chargées par le jeu");
const reference=Object.fromEntries(Object.entries(files).map(([key,file])=>[key,JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference",file),"utf8"))]));

let seed=41;
const random=()=>((seed=(seed*16807)%2147483647)/2147483647);
const generator=createGenerator(reference,{random,nameGenerator:(people,id)=>people+" "+id});
const values=createItemValues({reference});
const market=createVillageMarket({reference,generator,random});
const C=market.constants;
const levels=[...reference.reputationStars.rows].sort((a,b)=>a.niveau-b.niveau);
const renownAt=level=>levels.find(r=>r.niveau===level).renommee_min;
const newState=()=>({day:1,company:{gold:100000,wood:500,stone:500,stock:[]}});

// Les constantes d'Idan.
assert.deepEqual([C.stockSize,C.t2From,C.t3From,C.sell,C.buyback,C.lot,C.fee],[10,5,10,1.5,0.3,100,0.05]);
assert.deepEqual([C.start.wood,C.start.stone,C.trendMin,C.trendMax,C.downMin,C.downMax,C.upMin,C.upMax],[1,2,7,21,0.03,0.1,0.03,0.12]);
assert.deepEqual([C.floor,C.ceiling,C.forcedDays,C.wrong,C.none],[0.1,5000,21,0.6,0.2]);
assert.equal(market.merchant.name,"Serge Quivantou");
// Son portrait (Idan, 2026-12-23) : la version du jeu en WebP, le master dans assets-src.
assert.equal(market.merchant.portrait,"assets/marchands/serge-quivantou.webp");
assert.ok(fs.existsSync(path.join(ROOT,"prototype-web",market.merchant.portrait))&&fs.existsSync(path.join(ROOT,"assets-src","marchands","serge-quivantou.jpg")));

// Jour 1 : le bois à 1 PO, la pierre à 2 PO ; un lot de 100 au cours, rachat 5 % dessous.
const state=newState();
let wood=market.quote(state,"wood"),stone=market.quote(state,"stone");
assert.deepEqual([wood.price,wood.buy,wood.sell,wood.lot],[1,100,95,100]);
assert.deepEqual([stone.price,stone.buy,stone.sell],[2,200,190]);
assert.ok(["up","down","none"].includes(wood.opinion.says)&&wood.opinion.text,"son avis, avec sa réplique");

// Acheter et vendre des lots : l'or et le stock suivent ; il faut l'or, et les unités.
assert.deepEqual(market.buyLots(state,"wood",3),{ok:true,resource:"wood",lots:3,units:300,price:300});
assert.deepEqual([state.company.gold,state.company.wood],[99700,800]);
assert.equal(market.sellLots(state,"stone",6).ok,false,"500 pierres : pas 6 lots");
assert.deepEqual(market.sellLots(state,"stone",5),{ok:true,resource:"stone",lots:5,units:500,price:950});
assert.deepEqual([state.company.gold,state.company.stone],[100650,0]);
state.company.gold=50;
assert.equal(market.buyLots(state,"wood",1).ok,false,"pas assez d'or");

// Les jours passent : chaque pas suit sa tendance, dans les bornes de variation ; chaque tendance dure 7 à 21 jours.
const walk=newState();
market.quote(walk,"wood");
let previous={wood:1,stone:2},runs={wood:[],stone:[]},current={wood:null,stone:null};
for(let day=2;day<=2000;day++){
  walk.day=day;
  market.advance(walk);
  for(const res of ["wood","stone"]){
    const c=walk.village.courses[res],ratio=c.price/previous[res];
    const bound=c.price===C.floor||c.price===C.ceiling;
    if(!bound){
      if(ratio>1) assert.ok(ratio>=1+C.upMin-1e-3&&ratio<=1+C.upMax+1e-3,`${res} jour ${day} : hausse de 3 à 12 % (${ratio})`);
      else assert.ok(ratio<=1-C.downMin+1e-3&&ratio>=1-C.downMax-1e-3,`${res} jour ${day} : baisse de 3 à 10 % (${ratio})`);
    }
    assert.ok(c.price>=C.floor&&c.price<=C.ceiling,"entre le plancher et le plafond");
    const dir=ratio>1?1:-1;
    if(current[res]&&current[res].dir===dir) current[res].n++;
    else{ if(current[res]) runs[res].push(current[res]); current[res]={dir,n:1}; }
    previous[res]=c.price;
  }
}
for(const res of ["wood","stone"]){
  const lengths=runs[res].map(r=>r.n);
  assert.ok(lengths.length>40,res+" : des tendances");
  assert.ok(lengths.every(n=>n>=C.trendMin),res+" : au moins 7 jours dans un sens");
}

// Le plancher et le plafond : le cours s'y arrête, puis repart dans l'autre sens pendant 21 jours.
const edge=newState();
market.quote(edge,"wood");
edge.village.courses.wood={price:0.102,change:0,trend:{dir:-1,left:5},opinion:{says:"none",line:0}};
edge.day=2; market.advance(edge);
assert.equal(edge.village.courses.wood.price,C.floor,"0,1 PO au plus bas");
assert.deepEqual(edge.village.courses.wood.trend,{dir:1,left:21,forced:true},"21 jours de hausse forcée");
for(let d=3;d<=23;d++){ const before=edge.village.courses.wood.price; edge.day=d; market.advance(edge); assert.ok(edge.village.courses.wood.price>before,"ça remonte"); }
edge.village.courses.stone={price:4990,change:0,trend:{dir:1,left:9},opinion:{says:"none",line:0}};
edge.day=24; market.advance(edge);
assert.equal(edge.village.courses.stone.price,C.ceiling,"5 000 PO au plus haut");
assert.deepEqual(edge.village.courses.stone.trend,{dir:-1,left:21,forced:true},"21 jours de baisse forcée");
assert.equal(market.quote(edge,"stone").buy,500000,"le lot au plafond");

// Son avis sur demain : l'inverse 60 %, ni oui ni non 20 %, juste 20 %.
const tally={wrong:0,none:0,right:0};
const poll=newState();
market.quote(poll,"wood");
for(let day=2;day<=6001;day++){
  const c=poll.village.courses.wood,says=c.opinion.says,before=c.price;
  poll.day=day; market.advance(poll);
  const after=poll.village.courses.wood.price,moved=after>before?"up":"down";
  if(after===before) continue;
  tally[says==="none"?"none":says===moved?"right":"wrong"]++;
}
const total=tally.wrong+tally.none+tally.right;
assert.ok(Math.abs(tally.wrong/total-0.6)<0.03,"il se trompe 6 fois sur 10 : "+JSON.stringify(tally));
assert.ok(Math.abs(tally.none/total-0.2)<0.03,"il ne se prononce pas 2 fois sur 10");
assert.ok(Math.abs(tally.right/total-0.2)<0.03,"il a raison 2 fois sur 10");
const lines=reference.villageMerchant.repliques;
assert.equal(lines.hausse[0],"Vous devriez acheter, Capitaine. Ça va monter sec demain !");
assert.equal(lines.baisse[0],"Vendez tout : avec les orcs partis et le vent du nord, le cours va baisser.");
assert.equal(lines.neutre[0],"J'dirais ni oui, ni non. Plutôt le contraire.");
assert.ok(["hausse","baisse","neutre"].every(k=>lines[k].length===6),"six répliques chacune, validées par Idan");

// L'étal : 10 objets différents, le tier selon les étoiles ; vente × 1,5, rachat × 0,3 ; un nouvel étal chaque matin.
assert.deepEqual([2,4,5,9,10,15].map(level=>market.tierFor(renownAt(level))),[1,1,2,2,3,3]);
const shop=newState();
const visit=market.visitOf(shop,{renown:renownAt(2)});
// Ses potions (Idan, 2027-01-02 : « 33 marchands avec Serge. Mets lui les potions T1 ») : en plus des 10 objets, une de
// chaque potion de potions.json, fioles comprises, toujours en T1.
const POTIONS=reference.potions.rows.map(r=>r.nom);
assert.deepEqual(reference.villageMerchant.potions,{tier:1,objets:POTIONS});
const gear=visit.offers.filter(o=>o.item.itemType!=="potion"),vials=visit.offers.filter(o=>o.item.itemType==="potion");
assert.equal(visit.offers.length,10+POTIONS.length);
assert.equal(gear.length,10);
assert.equal(new Set(gear.map(o=>o.item.itemType+"|"+o.item.name)).size,10,"10 objets différents");
assert.ok(gear.every(o=>Number(o.item.tier)===1),"T1 pour une compagnie neuve");
assert.ok(gear.every(o=>!["manual","mount"].includes(o.item.itemType)),"ni manuel, ni monture");
assert.deepEqual(vials.map(o=>o.item.templateId),reference.potions.rows.map(r=>"potion:"+r.code),
  "une de chaque potion");
assert.ok(vials.every(o=>Number(o.item.tier)===1),"ses potions en T1");
for(const o of visit.offers) assert.equal(o.price,Math.max(1,Math.round(values.value(o.item)*1.5)));
const first=visit.offers[0];
assert.equal(market.buy(shop,first.id,{renown:renownAt(2)}).price,first.price);
assert.equal(market.visitOf(shop,{renown:renownAt(2)}).offers.length,9+POTIONS.length,"vendu une fois");
assert.equal(market.visitOf(shop).buyback(first.item).price,Math.max(1,Math.round(values.value(first.item)*0.3)));
const gold=shop.company.gold;
assert.equal(market.sell(shop,first.item.id).price,Math.max(1,Math.round(values.value(first.item)*0.3)));
assert.equal(shop.company.gold,gold+Math.max(1,Math.round(values.value(first.item)*0.3)));
assert.equal(shop.company.stock.length,0,"ce qu'il rachète disparaît");
shop.day=2;
const morning=market.morning(shop);
assert.ok(morning.courses.wood.price>0&&morning.courses.stone.price>0);
const next=market.visitOf(shop,{renown:renownAt(12)});
assert.equal(next.offers.length,10+POTIONS.length,"un nouvel étal le matin");
assert.ok(next.offers.every(o=>Number(o.item.tier)===(o.item.itemType==="potion"?1:3)),
  "T3 à 12 étoiles, ses potions en T1");

// Branchements : la campagne le crée, ses matins le font avancer, les corvées comptent au cours du jour.
const campaign=fs.readFileSync(path.join(ROOT,"game-core","campaign.js"),"utf8");
assert.match(campaign,/const resourcePrice=\(state,resource\)=>villageRules\?villageRules\.price\(state,resource\)/);
assert.match(campaign,/const village=villageRules\?villageRules\.morning\(state\):null;/);
const index=fs.readFileSync(path.join(ROOT,"prototype-web","index.html"),"utf8");
assert.ok(index.indexOf("/core/village-market.js")>0&&index.indexOf("/core/village-market.js")<index.indexOf("/core/campaign.js"),"chargé avant la campagne");

console.log("Marchand du village : Serge, son étal, ses potions T1, le bois et la pierre au cours du jour, les tendances, les bornes, son avis — OK");
