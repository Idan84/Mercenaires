"use strict";
// node tests/craft-recipes.test.js
// La fabrication par destruction d'objets (Idan, 2026-12-31 : « le craft par destruction d'objets ! […] avoir des objets
// qualitatifs avec un peu de chance. De monter en tier, de faire en sorte que la compétence de l'artisan donne des objets
// avec plus de gemmes et de vider les stocks » ; « on peut faire 5 objet de T1 pour un T2 avec 5 différents ou 5
// identiques » ; « Pense que le jeu aura de maniere certain des objets T5 » ; « Tout me va ! ») : règles (lumber.js),
// puis dans une campagne (campaign.js : la matière cachée, l'objet neuf).
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createGenerator}=require("../game-core/mercenary-generator.js");
const {createTavernRules}=require("../game-core/tavern.js");
const {createCampaignRules}=require("../game-core/campaign.js");
const Lumber=require("../game-core/lumber.js");

const ROOT=path.resolve(__dirname,"..");
const source=fs.readFileSync(path.join(ROOT,"prototype-web","reference-data.js"),"utf8");
const block=source.slice(source.indexOf("REFERENCE_FILES"),source.indexOf("};",source.indexOf("REFERENCE_FILES")));
const files=Object.fromEntries([...block.matchAll(/^\s*(\w+):\s*"([\w.-]+\.json)"/gm)].map(m=>[m[1],m[2]]));
const reference=Object.fromEntries(Object.entries(files).map(([k,f])=>[k,JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference",f),"utf8"))]));
const constant=code=>reference.formulaConstants.rows.find(r=>r.code===code)?.valeur;

// Les constantes : 5 objets, un tier de plus que le surplus, la compétence au plus 95 %, le chef-d'œuvre à Chance ÷ 10 %.
assert.deepEqual(["recipe_count","recipe_tier_bonus","gem_skill_cap","masterpiece_divisor"].map(k=>constant("camp.craft."+k)),[5,1,95,10]);

// 1. Les règles seules, avec un hasard choisi.
let rolls=[],level=1,away=null,made=0;
const camp={buildingLevel:()=>level,expeditionOf:(state,id)=>id===away?{id:"x"}:null,villageLevel:()=>1,drawItem:()=>null,
  matterOf:item=>item.matter||null,createItem:(itemType,name,tier)=>({id:"neuf"+(++made),itemType,name,tier,gemSlots:0})};
const forgeOf=ref=>Lumber.createLumberRules({reference:ref,course:"blacksmith",random:()=>rolls.length?rolls.shift():0.5,camp});
const forge=forgeOf(reference);
const item=(id,name,tier=1,extra={})=>({id,itemType:"weapon",name,tier,matter:"Métal",...extra});
// La valeur du métier : Forge + Artisanat (Artisanat à Forge par défaut : la chance des gemmes est alors la Forge).
const merc=(id,Forge,Chance,Artisanat=Forge)=>({id,name:"M"+id,stats:{Chance},skills:{craft:{Forge},camp:{Artisanat}}});
const state={day:1,company:{captainId:1,gold:0,camp:{},roster:[merc(1,50,0),merc(2,47,50),merc(3,60,0)],
  stock:[...[1,2,3].map(i=>item("a"+i,"Épée longue")),item("b1","Hache"),item("b2","Hache"),item("e1","Épée longue"),
    item("t2","Masse",2),item("cuir","Gants",1,{matter:"Cuir",itemType:"gloves"}),item("vente","Hache",1,{forSale:true})]}};
const ids=list=>list.map(i=>i.id);

// Le tier au plus : un de plus que le surplus (⌈niveau ÷ 2⌉), et le plus haut connu (le T4, en attendant le T5).
assert.deepEqual([1,2,3,4,5,6,7,8,9,10].map(l=>{ level=l; return forge.recipeCap(state); }),[2,2,3,3,4,4,4,4,4,4]);
// Le T5 (« de maniere certain ») : dès qu'il a son multiplicateur, il s'ouvre, sans rien changer d'autre.
const withT5={...reference,formulaConstants:{...reference.formulaConstants,
  rows:[...reference.formulaConstants.rows,{code:"economy.item_value.tier_5_multiplier",valeur:312.5}]}};
assert.deepEqual([5,6,7,8,9,10].map(l=>{ level=l; return forgeOf(withT5).recipeCap(state); }),[4,4,5,5,5,5]);
level=1;

// Ce qu'il accepte : sa matière, sous le tier au plus, rien qui soit en vente (la matière reste cachée : l'écran ne montre
// que ceux-là).
assert.deepEqual(ids(forge.craftChoices(state)),["a1","a2","a3","b1","b2","e1"]);
// Seul celui qui y travaille ; cinq objets ; de sa matière ; de même tier ; pas au-dessus de ce que permet l'atelier.
assert.equal(forge.canCraft(state,state.company.roster[1],["a1","a2","a3","b1","b2"]).reason,"Il ne travaille pas chez le Forgeron.");
assert.equal(forge.send(state,2).ok,true);
const m2=state.company.roster[1];
assert.equal(forge.canCraft(state,m2,["a1","a2","a3","b1"]).reason,"Il lui faut 5 objets.");
assert.equal(forge.canCraft(state,m2,["a1","a1","a2","a3","b1"]).reason,"Il lui faut 5 objets.","cinq objets différents");
assert.equal(forge.canCraft(state,m2,["a1","a2","a3","b1","cuir"]).reason,"Le Forgeron n’en fera rien.");
assert.equal(forge.canCraft(state,m2,["a1","a2","a3","b1","vente"]).reason,"Le Forgeron n’en fera rien.");
assert.equal(forge.canCraft(state,m2,["a1","a2","a3","b1","t2"]).reason,"Ces objets ne se valent pas.");
assert.doesNotMatch(Object.values(forge.canCraft(state,m2,["a1","a2","a3","b1","t2"])).join(" "),/tier/i,"le joueur ne voit jamais le tier");
const t2s=["t2","u2","v2","w2","x2"];
state.company.stock.push(...t2s.slice(1).map(id=>item(id,"Masse",2)));
assert.equal(forge.canCraft(state,m2,t2s).reason,"L’atelier n’est pas assez grand pour en faire mieux.","un T3 au niveau 1");
level=3;
assert.equal(forge.canCraft(state,m2,t2s).ok,true,"au niveau 3, si");
level=1;
state.company.stock=state.company.stock.filter(i=>!t2s.slice(1).includes(i.id));

// L'organiser au plus tard la veille : les cinq objets sortent du stock ; l'annuler les rend.
const before=state.company.stock.length;
let plan=forge.planCraft(state,2,["a1","a2","a3","b1","b2"]);
assert.deepEqual([plan.ok,plan.craft.from,plan.craft.tier,plan.queue,state.company.stock.length],[true,2,2,1,before-5]);
assert.equal(forge.cancelCraft(state,2).ok,true);
assert.equal(state.company.stock.length,before);
assert.equal(forge.cancelCraft(state,2).reason,"Il n’a rien à fabriquer.");
// Du travail d'avance (« On vient avec 50 items, il a du boulot pour 10 jours ! ») : une file ; on en annule une, par
// sa place, ses objets reviennent.
state.company.stock.push(...[1,2,3,4,5].map(i=>item("q"+i,"Hache")));
assert.equal(forge.planCraft(state,2,["a1","a2","a3","b1","b2"]).queue,1);
assert.equal(forge.planCraft(state,2,["q1","q2","q3","q4","q5"]).queue,2,"une deuxième, derrière");
assert.deepEqual(forge.craftQueue(state,2).map(x=>x.items.map(i=>i.id).join()),["a1,a2,a3,b1,b2","q1,q2,q3,q4,q5"]);
assert.deepEqual([forge.cancelCraft(state,2,0).ok,forge.craftQueue(state,2).length,state.company.stock.length],[true,1,before]);
assert.equal(forge.cancelCraft(state,2,3).reason,"Il n’a rien à fabriquer.","pas de quatrième");
forge.cancelCraft(state,2,0);
state.company.stock=state.company.stock.filter(i=>!/^q/.test(i.id));
// Le retirer de l'atelier rend toute sa file.
forge.planCraft(state,2,["a1","a2","a3","b1","b2"]);
state.company.stock.push(...[1,2,3,4,5].map(i=>item("r"+i,"Hache")));
forge.planCraft(state,2,["r1","r2","r3","r4","r5"]);
forge.withdraw(state,2);
state.company.stock=state.company.stock.filter(i=>!/^r/.test(i.id));
assert.equal(state.company.stock.length,before);
level=2;
assert.deepEqual([forge.send(state,2).ok,forge.send(state,3).ok],[true,true],"niveau 2 : 1 + 2 places");

// Le matin : il fabrique au lieu de travailler (ni or, ni XP) ; l'autre artisan travaille seul.
forge.planCraft(state,2,["a1","a2","a3","b1","b2"]);
assert.equal(forge.craftEarnings(state,m2),0,"demain, il fabrique : il ne rapporte rien");
state.day=2;
// Le modèle : un des cinq (3 épées, 2 haches : 0,7 tombe sur une hache) ; puis le chef-d'œuvre (Chance 50 : 5 %), la
// variation (une fois sur deux), le dé (1D3), le sens (sa Forge, 47 %).
rolls=[0.7,0.5,0.2,0.99,0.3];
let morning=forge.morning(state);
assert.deepEqual(morning.workers.map(w=>w.id),[3],"il ne travaille pas ce matin-là");
assert.deepEqual(morning.made.map(x=>[x.id,x.item.name,x.item.tier,x.item.gemSlots,x.masterpiece]),[[2,"Hache",2,5,false]],"2 + 3 emplacements");
assert.deepEqual(morning.made[0].used,["Épée longue","Épée longue","Épée longue","Hache","Hache"]);
assert.ok(state.company.stock.some(i=>i.id===morning.made[0].item.id),"au stock de la compagnie");
assert.ok(!state.company.stock.some(i=>["a1","a2","a3","b1","b2"].includes(i.id)),"les cinq sont détruits");
assert.equal(forge.entryOf(state,2).crafts,undefined,"sa file est vide");
assert.equal(morning.workers.find(w=>w.id===2),undefined,"ni or ni XP pour lui");

// Les gemmes : la compétence fait pencher la variation (au plus 95 %), le chef-d'œuvre donne le maximum (tier + 3).
const slots=(m,list,tier=2)=>{ rolls=list; return forge.craftSlots(tier,m); };
assert.deepEqual(slots(merc(9,20,0),[0.5,0.2,0.99,0.3]),{slots:0,masterpiece:false},"Forge 20 : 30 ≥ 20, elle baisse (2 − 3, au moins 0)");
assert.deepEqual(slots(merc(9,100,0),[0.5,0.2,0,0.94]),{slots:3,masterpiece:false},"Forge 100 : 94 < 95, +1");
assert.deepEqual(slots(merc(9,100,0),[0.5,0.2,0,0.96]),{slots:1,masterpiece:false},"au plus 95 % : 96 baisse");
assert.deepEqual(slots(merc(9,50,0),[0.5,0.6]),{slots:2,masterpiece:false},"sans variation : son tier");
assert.deepEqual(slots(merc(9,50,50),[0.04]),{slots:5,masterpiece:true},"Chance 50 : 4 < 5, chef-d'œuvre");
assert.deepEqual(slots(merc(9,50,0),[0,0.6]),{slots:2,masterpiece:false},"Chance 0 : jamais de chef-d'œuvre");
assert.deepEqual(slots(merc(9,60,0,0),[0.5,0.2,0,0.35]),{slots:1,masterpiece:false},"Forge 60 sans Artisanat : (60 + 0) ÷ 2 = 30, 35 baisse");
assert.deepEqual(slots(merc(9,50,100),[0.09],4),{slots:7,masterpiece:true},"un T4 chef-d'œuvre : 7");

// Deux d'avance : une par matin, dans l'ordre ; absent un matin (en mission), sa file attend son retour.
state.company.stock.push(...[1,2,3,4,5].map(i=>item("c"+i,"Épée longue")),...[1,2,3,4,5].map(i=>item("d"+i,"Hache")));
forge.planCraft(state,2,["c1","c2","c3","c4","c5"]);
forge.planCraft(state,2,["d1","d2","d3","d4","d5"]);
state.day=3;away=2;
assert.deepEqual(forge.morning(state).made,[],"en mission : rien");
assert.equal(forge.craftQueue(state,2).length,2,"elle attend");
state.day=4;away=null;
rolls=[0.5,0.5,0.6];
morning=forge.morning(state);
assert.deepEqual(morning.made.map(x=>[x.item.name,x.item.tier]),[["Épée longue",2]],"cinq identiques : le même, au tier au-dessus");
assert.deepEqual([forge.craftQueue(state,2).length,morning.workers.map(w=>w.id)],[1,[3]],"une seule par matin");
state.day=5;rolls=[0.5,0.5,0.6];
assert.deepEqual(forge.morning(state).made.map(x=>x.item.name),["Hache"],"puis la suivante");
assert.equal(forge.entryOf(state,2).crafts,undefined);
// Chacun sa file : on choisit qui fabrique (« si on a plusieurs forgerons »).
state.company.stock.push(...[1,2,3,4,5].map(i=>item("f"+i,"Hache")),...[1,2,3,4,5].map(i=>item("g"+i,"Hache")));
forge.planCraft(state,2,["f1","f2","f3","f4","f5"]);forge.planCraft(state,3,["g1","g2","g3","g4","g5"]);
state.day=6;rolls=[];
assert.deepEqual(forge.morning(state).made.map(x=>x.id),[2,3],"les deux fabriquent le même matin");

// 1b. Ajouter un emplacement de gemme (Idan, 2026-12-31 : « On veut pouvoir lui ajouter un emplacement de gemmes. Peu
// importe le tier, le max est de 12. Les chances de succès diminuent en fonction du nombre de gemmes déjà présentes et du
// tier élevé de l'objet. Ça doit nous coûter quelque chose » ; « ok ») : chance = min(95, métier) × (1 − n ÷ 12) ×
// (6 − tier) ÷ 6 ; coût = ce que l'emplacement ajoute à la valeur (valeur × 0,2) ; une journée de sa file ; l'échec perd
// l'or et la journée.
assert.deepEqual(["socket_max","socket_chance_cap","socket_tier_ref"].map(k=>constant("camp.craft."+k)),[12,95,6]);
{
  const valued={...camp,valueOf:it=>1000*(Number(it.tier)||1)};
  const smith=Lumber.createLumberRules({reference,course:"blacksmith",random:()=>rolls.length?rolls.shift():0.5,camp:valued});
  const st={day:10,company:{captainId:1,gold:500,camp:{},roster:[merc(1,50,0),merc(5,40,0,40)],
    stock:[item("s1","Hache",1,{gemSlots:1}),item("s4","Masse",4,{gemSlots:6}),item("plein","Hache",3,{gemSlots:12}),
      item("cuir2","Gants",1,{matter:"Cuir",itemType:"gloves"}),item("vendu","Hache",1,{forSale:true})]}};
  const m5=st.company.roster[1];
  assert.equal(smith.send(st,5).ok,true);
  // Sa matière, à moins de 12 emplacements, rien qui soit en vente ; « peu importe le tier ».
  assert.deepEqual(ids(smith.socketChoices(st)),["s1","s4"]);
  // La chance (métier + Artisanat = 80) et le coût (valeur × 0,2).
  const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-9,x+" ≠ "+y);
  close(smith.socketChance(m5,st.company.stock[0]),80*11/12*5/6);
  close(smith.socketChance(m5,st.company.stock[1]),80*6/12*2/6);
  close(smith.socketChance(merc(9,99,0,99),{tier:1,gemSlots:0}),95*5/6,"au plus 95");
  assert.equal(smith.socketChance(m5,{tier:1,gemSlots:12}),0,"à 12 : plus rien");
  assert.deepEqual([smith.socketCost(st.company.stock[0]),smith.socketCost(st.company.stock[1])],[200,800]);
  assert.equal(smith.canSocket(st,m5,"plein").reason,"Le Forgeron ne peut rien y ajouter.");
  assert.equal(smith.canSocket(st,m5,"cuir2").reason,"Le Forgeron ne peut rien y ajouter.");
  assert.equal(smith.canSocket(st,m5,"s4").reason,"Pas assez d’or.","800 PO pour 500");
  assert.equal(smith.canSocket(st,st.company.roster[0],"s1").reason,"Il ne travaille pas chez le Forgeron.");
  // Le prévoir : l'objet sort du stock, l'or est payé ; l'annuler rend les deux.
  let p=smith.planSocket(st,5,"s1");
  assert.deepEqual([p.ok,p.craft.kind,p.craft.from,p.craft.cost,st.company.gold,ids(st.company.stock).includes("s1")],[true,"socket",11,200,300,false]);
  assert.equal(smith.cancelCraft(st,5).ok,true);
  assert.deepEqual([st.company.gold,ids(st.company.stock).includes("s1")],[500,true]);
  // Dans la file avec une fabrication ; retiré de l'atelier, tout revient.
  smith.planSocket(st,5,"s1");
  assert.equal(smith.withdraw(st,5).ok,true);
  assert.deepEqual([st.company.gold,ids(st.company.stock).includes("s1")],[500,true]);
  // Le matin : une réussite ajoute l'emplacement ; un échec garde l'objet tel quel, l'or est perdu ; ni or ni XP ce jour-là.
  smith.send(st,5);st.day=11;
  assert.equal(smith.planSocket(st,5,"s1x").ok,false,"un objet qui n'est pas au stock");
  smith.planSocket(st,5,"s1");
  st.day=12;rolls=[0.1];
  const success=smith.morning(st);
  assert.deepEqual(success.workers.map(w=>w.id),[],"il sertit : il ne forge pas");
  assert.deepEqual(success.made.map(x=>[x.socket,x.success,x.slots]),[[true,true,2]]);
  assert.equal(st.company.stock.find(i=>i.id==="s1").gemSlots,2);
  smith.planSocket(st,5,"s1");st.day=13;rolls=[0.99];
  const before=st.company.gold;
  const fail=smith.morning(st);
  assert.deepEqual(fail.made.map(x=>[x.success,x.slots]),[[false,2]]);
  assert.deepEqual([st.company.stock.find(i=>i.id==="s1").gemSlots,st.company.gold],[2,before],"l'or payé la veille ne revient pas");
}

// 2. Dans une campagne : la matière cachée des vraies données, l'objet neuf du générateur.
let seed=41;
const genRandom=()=>((seed=(seed*16807)%2147483647)/2147483647);
const generator=createGenerator(reference,{random:genRandom,nameGenerator:(people,id)=>people+" "+id});
const rules=createCampaignRules({generator,tavern:createTavernRules({random:()=>0.999,reference}),reference,random:()=>0.5});
const captain=generator.createCaptain({id:1});
const real=rules.createCampaign({captain,squad:[2,3].map(id=>generator.createMercenary({id,captain}))});
const smith=rules.craftWorkers.blacksmith,a=real.company.roster[1];
// Les ateliers sont à construire (Idan, 2027-01-01) : ici, le Forgeron et l'Ébéniste sont bâtis.
for(const code of ["blacksmith","cabinetmaker"]) real.company.camp.buildings[code]={level:1,construction:null};
const metal=reference.weapons.rows.find(r=>r.matiere==="Métal").nom,wood=reference.weapons.rows.find(r=>r.matiere==="Bois").nom;
const forged=[1,2,3,4,5].map(()=>generator.createItemByName("weapon",metal,1)),wooden=generator.createItemByName("weapon",wood,1);
real.company.stock=[...forged,wooden];
assert.equal(smith.send(real,a.id).ok,true);
assert.deepEqual(smith.craftChoices(real).map(i=>i.name),Array(5).fill(metal),"le Forgeron : le métal, pas le bois");
assert.equal(rules.craftWorkers.cabinetmaker.craftChoices(real).length,1,"l'Ébéniste : le bois");
assert.equal(smith.planCraft(real,a.id,forged.map(i=>i.id)).ok,true);
const earned=a.ledger?.earned?.craft||0,skill=a.skills.craft.Forge;
const [day]=rules.advanceTime(real,1);
assert.deepEqual(day.crafts.blacksmith.made.map(x=>[x.item.name,x.item.tier,x.item.owner??null]),[[metal,2,null]]);
assert.deepEqual(real.company.stock.map(i=>[i.name,i.tier]),[[wood,1],[metal,2]],"les cinq détruits, le neuf au stock");
assert.deepEqual([a.ledger?.earned?.craft||0,a.skills.craft.Forge],[earned,skill],"ni or ni XP ce jour-là");
// L'emplacement de gemme dans la campagne : son coût suit la valeur de l'objet (item-value.js), 20 % de plus.
const piece=generator.createItemByName("weapon",metal,2);
assert.equal(smith.socketCost(piece),Math.round(require("../game-core/item-value.js").createItemValues({reference}).value(piece)*0.2));

console.log("Fabrication : 5 objets de sa matière et de même tier pour un du tier au-dessus (un de plus que le surplus, T5 prévu), le modèle d'un des cinq, la compétence pour les gemmes, le chef-d'œuvre, une file par artisan (une par matin), ni or ni XP ; un emplacement de gemme de plus (au plus 12, sa chance, son coût) — OK");
