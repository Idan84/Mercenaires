"use strict";

// Les poisons (Idan, 2027-01-01, tableau « Gemmes magiques », onglet Poisons) : données et règles communes.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createPoisonRules}=require("../game-core/poisons.js");

const ROOT=path.resolve(__dirname,"..");
const file=name=>path.join(ROOT,"data","reference",name);
const raw=name=>fs.readFileSync(file(name),"utf8");
const reference={poisons:JSON.parse(raw("poisons.json")),formulaConstants:JSON.parse(raw("formula-constants.json"))};
const rules=createPoisonRules({reference});

// Données : trois couleurs, les codes des pictos de Chatty (Idan84/Mercenaires#1168), le format commun.
const data=reference.poisons;
assert.equal(raw("poisons.json"),JSON.stringify(data,null,2)+"\n","poisons.json : format commun");
assert.equal(data.row_count,data.rows.length);
assert.deepEqual(data.rows.map(r=>[r.code,r.nom,r.couleur,r.caracteristique]),[
  ["paralysing","Paralysant","Jaune","Vitesse"],
  ["mana_drain","Démanaïsant","Bleu","Puissance magique"],
  ["weakening","Affaiblissant","Vert","Force"]]);
for(const r of data.rows) assert.deepEqual([1,2,3,4].map(t=>rules.ofTier(r.code,t).loss),[30,50,75,100],r.code);
assert.deepEqual([1,2,3,4].map(t=>rules.ofTier("paralysing",t).venom),[5,8,12,15],"venin 5 / 8 / 12 / 15 %");
assert.match(raw("CATALOG.md"),/\| poisons\.json \| 3 \| nom, code, couleur, caracteristique, perte_t1 à perte_t4 /);
const workflow=fs.readFileSync(path.join(ROOT,".github","workflows","test-generation.yml"),"utf8");
assert.match(workflow,/node tests\/poisons\.test\.js/);

// Protection : Constitution / 2 + Résistance au poison, de 0 à 95 %.
assert.equal(rules.protection({constitution:40,resistance:9}),29);
assert.equal(rules.protection({constitution:0,resistance:0}),0,"plus de minimum à 5 %");
assert.equal(rules.protection({constitution:300,resistance:50}),95);
assert.equal(rules.protection({constitution:-40,resistance:0}),0);

// Effet réel = effet × (1 − protection) : le tableau, ennemi novice (29 %, 178 PV).
let state=rules.afflict({},rules.ofTier("paralysing",1));
assert.ok(Math.abs(rules.statLoss(state,"Vitesse",29)-0.213)<1e-9,"−30 % × 0,71 = −21,3 %");
assert.equal(rules.statLoss(state,"Force",29),0,"le jaune ne touche que la Vitesse");
const weak=rules.afflict({},rules.ofTier("weakening",4));
assert.equal(rules.statLoss(weak,"Force",0),1,"T4 sans protection : toute la Force");
let total=0;
for(let i=0;i<3;i++){ const t=rules.tick(state); total+=rules.venomDamage(t.venom,178,29); state=t.state; }
assert.equal(total,18,"venin T1 sur un novice : 18 PV en 3 tours (tableau)");
assert.deepEqual(rules.tick(state),{state:{},expired:["paralysing"],venom:0,source:null},"fini à la 4e activation");
const sheet=[[178,29,[18,30,45,57]],[214,36,[21,33,48,63]],[250,46,[21,33,48,60]],[281,54,[18,30,48,57]]];
for(const [hp,p,expected] of sheet) assert.deepEqual([1,2,3,4].map(t=>{
  let s=rules.afflict({},rules.ofTier("mana_drain",t)),sum=0;
  for(let i=0;i<3;i++){ const r=rules.tick(s); sum+=rules.venomDamage(r.venom,hp,p); s=r.state; }
  return sum;
}),expected,"venin, total des 3 tours ("+hp+" PV, "+p+" %)");

// Trois tours : la couleur agit pendant 3 activations (encore active à 0 tour), puis s'en va.
state=rules.afflict({},rules.ofTier("paralysing",2));
for(const left of [2,1,0]){ state=rules.tick(state).state; assert.equal(state.paralysing.turns,left); }
assert.ok(rules.statLoss(state,"Vitesse")>0,"à 0 tour, le malus vaut encore pour cette activation");

// Même couleur : le plus fort reste et relance ses 3 tours (Idan : « Le plus fort reste »).
state=rules.afflict({},rules.ofTier("paralysing",3));
state=rules.tick(rules.tick(state).state).state;
assert.equal(state.paralysing.turns,1);
state=rules.afflict(state,rules.ofTier("paralysing",1));
assert.deepEqual(state.paralysing,{tier:3,loss:75,venom:12,turns:3},"T1 sur T3 : T3 reste, 3 tours");
state=rules.afflict(state,rules.ofTier("paralysing",4));
assert.deepEqual(state.paralysing,{tier:4,loss:100,venom:15,turns:3},"T4 sur T3 : T4");

// Couleurs différentes : les malus s'ajoutent ; un seul venin, celui de la plus forte couleur active.
state=rules.afflict(rules.afflict({},rules.ofTier("paralysing",1)),rules.ofTier("mana_drain",3));
assert.equal(rules.statLoss(state,"Vitesse"),0.3);
assert.equal(rules.statLoss(state,"Puissance magique"),0.75);
assert.equal(rules.venom(state),12,"venin du bleu T3");
let t=rules.tick(state);
assert.equal(t.venom,12);
assert.equal(rules.venomDamage(t.venom,200,0),24);
// Le bleu s'en va avant le jaune relancé : le venin suit la couleur qui reste.
state=rules.afflict(rules.tick(rules.tick(t.state).state).state,rules.ofTier("paralysing",1));
t=rules.tick(state);
assert.deepEqual(t.expired,["mana_drain"]);
assert.equal(t.venom,5,"plus que le jaune T1 : son venin");

// Qui a posé le poison : la mort par le venin revient à celui de la plus forte couleur.
state=rules.afflict({},{...rules.ofTier("paralysing",1),source:"a"});
state=rules.afflict(state,{...rules.ofTier("weakening",3),source:"b"});
assert.equal(rules.tick(state).source,"b");
assert.equal(rules.afflict(state,{...rules.ofTier("weakening",1),source:"c"}).weakening.source,"b","le plus fort garde sa source");

// Purge : tout part.
assert.deepEqual(rules.purge(state),{});
assert.equal(rules.venom(rules.purge(state)),0);

// Paliers : Crachat de venin (15 × 1D4 × facteur) et Papillon vénéneux (valeur Papillons du maître).
assert.deepEqual([0,29,30,59,60,99,100,400].map(rules.spitTier),[1,1,2,2,3,3,4,4]);
assert.deepEqual([0,79,80,119,120,159,160,300].map(rules.butterflyTier),[1,1,2,2,3,3,4,4]);
// Araignées géantes : T1 × facteur de l'invocateur, plafonné à T4.
assert.deepEqual(rules.ofFactor("paralysing",1),{code:"paralysing",tier:null,loss:30,venom:5,turns:3});
const spider=rules.ofFactor("paralysing",2.5);
assert.deepEqual([spider.loss,spider.venom],[75,12.5]);
const capped=rules.ofFactor("paralysing",5);
assert.deepEqual([capped.loss,capped.venom],[100,15],"plafonné aux valeurs T4");

// Le choix de l'IA : bleu contre un lanceur de sorts, vert contre un combattant au contact, jaune sinon.
assert.equal(rules.aiChoice({caster:true,melee:true}),"mana_drain");
assert.equal(rules.aiChoice({melee:true}),"weakening");
assert.equal(rules.aiChoice({}),"paralysing");

// Rien d'inconnu : une couleur absente ne change rien.
assert.equal(rules.ofTier("sleeping",1),null);
assert.deepEqual(rules.afflict({a:1},null),{a:1});

console.log("Poisons : trois couleurs, protection de 0 à 95 %, malus et venin du tableau, "
  +"même couleur (le plus fort), venin qui suit les couleurs, 3 activations, Purge, "
  +"paliers du crachat et du papillon, araignées plafonnées, IA — OK");
