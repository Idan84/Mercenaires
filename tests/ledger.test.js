"use strict";

// Le livre de comptes d'un mercenaire (Idan, 2026-12-10 : l'onglet Contrat, « une partie salaire et analytique de son
// coût ») : game-core/ledger.js, tenu par campaign.js à chaque paiement.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createLedgerRules}=require("../game-core/ledger.js");
const {createGenerator}=require("../game-core/mercenary-generator.js");
const {createTavernRules}=require("../game-core/tavern.js");
const {createCampaignRules}=require("../game-core/campaign.js");
const {createProgressionRules}=require("../game-core/progression.js");

const ROOT=path.resolve(__dirname,"..");
const source=fs.readFileSync(path.join(ROOT,"prototype-web","reference-data.js"),"utf8");
const block=source.slice(source.indexOf("REFERENCE_FILES"),source.indexOf("};",source.indexOf("REFERENCE_FILES")));
const files=Object.fromEntries([...block.matchAll(/^\s*(\w+):\s*"([\w.-]+\.json)"/gm)].map(m=>[m[1],m[2]]));
const reference=Object.fromEntries(Object.entries(files).map(([k,f])=>[k,JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference",f),"utf8"))]));

// 1. Le livre : ce qui lui est dû (salaire, prime, entretien de sa monture), ce qu'il a touché, ce qu'il rapporte (missions,
// garde du corps, Maison des plaisirs ; « au prorata… en divisant par le nombre de mercenaires envoyés »), ce qu'il produit
// (bois, pierre) ; la rentabilité en PO par jour (« (rapporté − coûté) ÷ jours »).
{
  const L=createLedgerRules(),a={},b={};
  L.start(a,10);L.start(b,10);
  L.addDue(a,"salary",20,10);L.addPaid(a,20,10);
  L.addDue(a,"salary",20,11);L.addPaid(a,5,11);           // la caisse ne suffisait pas : 15 de dette
  L.addDue(a,"upkeep",4,11);L.addDue(a,"bonus",50,12);L.addPaid(a,50,12);
  L.share([a,b],"missions",300,12,3);                       // trois envoyés, un mort : 100 chacun
  L.addEarned(a,"palace",35,13);L.addEarned(a,"bodyguard",0,13);L.addGoods(a,"wood",12,13);L.addDue(a,"nope",5,13);
  const s=L.summary(a,19);
  assert.deepEqual(s,{since:10,days:10,cost:94,paid:75,earned:135,due:{salary:40,bonus:50,upkeep:4},
    sources:{missions:100,bodyguard:0,palace:35,wood:0,stone:0,craft:0},goods:{wood:12,stone:0},perDay:4.1});
  // Le bois et la pierre, à leur prix du jour (« Mets 1 PO par unité pour l'instant »).
  L.addEarned(a,"wood",12,13);
  assert.equal(L.summary(a,19).sources.wood,12);
  assert.equal(L.summary(b,19).earned,100);
  assert.equal(L.summary({},19),null,"sans livre");
  const z={};L.start(z,1);
  assert.deepEqual(z.ledger,{since:1},"rien d'autre tant qu'il n'y a rien à noter");
  assert.equal(L.summary(z,5).perDay,null,"ni coûté ni rapporté");
  // Une partie d'avant : son livre s'ouvre au premier paiement.
  const c={};L.addPaid(c,10,40);assert.equal(c.ledger.since,40);
}

// 2. Dans la campagne : ouvert à la création et à la signature ; le salaire du matin, dû et versé ; ce que la caisse ne peut
// pas payer reste dû (la dette) ; rembourser sa dette, c'est le lui verser.
{
  let seed=31;
  const random=()=>((seed=(seed*16807)%2147483647)/2147483647);
  const generator=createGenerator(reference,{random,nameGenerator:(people,id)=>people+" "+id});
  const progression=createProgressionRules({reference});
  const campaign=createCampaignRules({generator,tavern:createTavernRules({random:()=>0.999,reference}),reference,progression,random});
  assert.ok(campaign.ledgerRules,"la campagne tient les comptes");
  const captain=generator.createCaptain({id:1});
  const squad=[2,3].map(id=>generator.createMercenary({id,captain}));
  const state=campaign.createCampaign({captain,squad});
  for(const m of state.company.roster) assert.equal(m.ledger.since,1);
  const m=state.company.roster.find(x=>x.id===2),salary=Number(m.contract?.dailySalary)||0;
  assert.ok(salary>0);
  campaign.advanceTime(state,3);
  let s=campaign.ledgerRules.summary(m,state.day);
  assert.equal(s.due.salary,3*salary,"trois matins de salaire");
  assert.equal(s.paid,3*salary);
  // La caisse vide : dû, pas versé ; puis remboursé.
  state.company.gold=0;
  campaign.advanceTime(state,1);
  s=campaign.ledgerRules.summary(m,state.day);
  assert.equal(s.due.salary,4*salary);
  assert.equal(s.paid,3*salary,"pas versé");
  const owed=campaign.debtRules.owedTo(state,m.id);
  assert.equal(owed,salary,"sa dette");
  state.company.gold=10000;
  assert.equal(campaign.debtRules.repay(state,m.id).ok,true);
  assert.equal(campaign.ledgerRules.summary(m,state.day).paid,4*salary,"remboursé : versé");
}

// 3. Les sources : la mission partagée entre les envoyés (sa récompense, l'or du coffre, la valeur du butin), la garde du
// corps de même, la Maison des plaisirs, le bois et la pierre ; la part du butin et l'entretien de sa monture.
{
  const src=fs.readFileSync(path.join(ROOT,"game-core","campaign.js"),"utf8");
  for(const re of [
    /const loot=\(pending\.items\|\|\[\]\)\.reduce\(\(s,it\)=>s\+\(Number\(itemValues\?\.value\(it\)\)\|\|0\),0\);/,
    /ledgerRules\.share\(rosterOf\(state\)\.filter\(m=>expedition\.memberIds\.includes\(m\.id\)\),"missions",report\.gains,state\.day,expedition\.sent\|\|expedition\.memberIds\.length\);/,
    /ledgerRules\.share\(rosterOf\(state\)\.filter\(m=>expedition\.memberIds\.includes\(m\.id\)\),"bodyguard",expedition\.paid,state\.day,expedition\.sent\|\|expedition\.memberIds\.length\);/,
    /memberIds:ids,sent:ids\.length,signedDay:state\.day,departDay:state\.day\+1,arriveDay/,
    /kind:"bodyguard",offer,memberIds:ids,sent:ids\.length/,
    /for\(const w of palace\?\.workers\|\|\[\]\) if\(w\.mercenary\) ledgerRules\.addEarned\(w\.mercenary,"palace",w\.gold,state\.day\);/,
    /ledgerRules\.addGoods\(w\.mercenary,done\.resource,w\.output,state\.day\);/,
    /ledgerRules\.addEarned\(w\.mercenary,done\.resource,w\.output\*resourcePrice\(state,done\.resource\),state\.day\);/,
    // Le cours du village (Idan, 2026-12-23 : les corvées au cours du jour) ; sans lui, la constante.
    /const resourcePrice=\(state,resource\)=>villageRules\?villageRules\.price\(state,resource\)\s*:Tables\.constant\(reference,`economy\.resources\.\$\{resource\}_price`,1\);/,
    /for\(const l of bill\.lines\)\{ ledgerRules\.addDue\(l\.creditor,"bonus",l\.amount,state\.day\);/,
    /for\(const l of kept\) if\(l\.owner&&!l\.captain\) ledgerRules\.addDue\(l\.owner,"upkeep",l\.amount,state\.day\);/,
    /if\(ledgerRules\) ledgerRules\.start\(mercenary,state\.day\);/])
    assert.match(src,re);
  const prix=JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference","formula-constants.json"),"utf8")).rows.filter(r=>/^economy\.resources\./.test(r.code));
  assert.deepEqual(prix.map(r=>[r.code,r.valeur]),[["economy.resources.wood_price",1],["economy.resources.stone_price",1]]);
  // Le jeu charge le livre et la valeur des objets avant la campagne.
  const html=fs.readFileSync(path.join(ROOT,"prototype-web","index.html"),"utf8");
  assert.ok(html.indexOf("/core/ledger.js")<html.indexOf("/core/campaign.js")&&html.indexOf("/core/item-value.js")<html.indexOf("/core/campaign.js"));
}

console.log("ledger.test.js : OK");
