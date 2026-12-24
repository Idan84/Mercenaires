"use strict";

// Gemmes magiques, les emplacements (Idan, 2026-12-24 ; doc 05, « Gemmes magiques ») : tirés à la création d'un objet à
// tier (tier, une fois sur deux ± 1D3, jamais moins de 0), liés deux à deux, × 1,2 de valeur chacun ; de petites cases
// vides sur la carte de l'objet.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");

const ROOT=path.resolve(__dirname,"..");
const read=file=>fs.readFileSync(path.join(ROOT,file),"utf8");
const source=read("prototype-web/reference-data.js");
const block=source.slice(source.indexOf("REFERENCE_FILES"),source.indexOf("};",source.indexOf("REFERENCE_FILES")));
const files=Object.fromEntries([...block.matchAll(/^\s*(\w+):\s*"([\w.-]+\.json)"/gm)].map(m=>[m[1],m[2]]));
const reference=Object.fromEntries(Object.entries(files).map(([key,file])=>[key,JSON.parse(read("data/reference/"+file))]));
const Gems=require("../game-core/gems.js");

// ---- Les constantes, dans les données ----
const constant=code=>reference.formulaConstants.rows.find(r=>r.code===code)?.valeur;
assert.deepEqual(["variation_chance","variation_dice","min","value_factor"].map(k=>constant("gems.slots."+k)),[50,3,0,1.2]);

// ---- Le tirage : trois jets (la variation, le dé, le signe) ----
const rules=seq=>{ const list=[...seq]; return Gems.createGemRules({reference,random:()=>list.shift()}); };
assert.deepEqual(rules([]).constants,{variationChance:50,variationDice:3,min:0,valueFactor:1.2});
assert.equal(rules([0.5,0,0]).rollSlots(2),2,"une fois sur deux, rien : le tier");
assert.equal(rules([0.49,0,0.1]).rollSlots(2),1,"sinon 1D3 retiré (pile)");
assert.equal(rules([0.1,0.99,0.9]).rollSlots(2),5,"ou ajouté (face) : 2 + 3");
assert.equal(rules([0.1,0.99,0.1]).rollSlots(1),0,"jamais moins de 0 (« 0 possible »)");
assert.equal(rules([0.1,0.5,0.9]).rollSlots(4),6);
// Sur beaucoup d'objets T2 : 2 la moitié du temps, de 0 à 5.
{
  let seed=11;
  const g=Gems.createGemRules({reference,random:()=>((seed=(seed*16807)%2147483647)/2147483647)});
  const counts={};
  for(let i=0;i<6000;i++){ const n=g.rollSlots(2); counts[n]=(counts[n]||0)+1; }
  assert.deepEqual(Object.keys(counts).map(Number).sort(),[0,1,2,3,4,5]);
  assert.ok(Math.abs(counts[2]/6000-0.5)<0.03,"2 : la moitié du temps");
  assert.ok(Math.abs(counts[0]/6000-1/6)<0.03,"0 : un D3 de 2 ou 3, retiré (1/6)");
}

// ---- Les objets qui en ont : tous les objets à tier ----
const g0=Gems.createGemRules({reference,random:()=>0.5});
for(const itemType of ["weapon","armor","helmet","ring","amulet","cape","gloves","boots","belt","pants"])
  assert.equal(g0.hasSlots({itemType,tier:2}),true,itemType);
for(const item of [{itemType:"potion"},{itemType:"manual"},{itemType:"mount"},{itemType:"weapon",tier:1,natural:true}])
  assert.equal(g0.hasSlots(item),false,item.itemType);
assert.equal(g0.withSlots({itemType:"armor",tier:3}).gemSlots,3);
assert.equal("gemSlots" in g0.withSlots({itemType:"potion",gemSlots:2}),false);

// ---- Liés deux à deux ; impair : le dernier seul ----
assert.deepEqual(Gems.links(5),{count:5,pairs:[[0,1],[2,3]],single:4});
assert.deepEqual(Gems.links(4),{count:4,pairs:[[0,1],[2,3]],single:null});
assert.deepEqual(Gems.links(1),{count:1,pairs:[],single:0});
assert.deepEqual(Gems.links(0),{count:0,pairs:[],single:null});

// ---- À la création : le générateur (recrues, coffres, marchands) ----
{
  let seed=29;
  const generator=require("../game-core/mercenary-generator.js").createGenerator(reference,
    {random:()=>((seed=(seed*16807)%2147483647)/2147483647),nameGenerator:(people,id)=>people+" "+id});
  const m=generator.createMercenary({id:7});
  assert.ok(m.items.length&&m.items.every(i=>Number.isInteger(i.gemSlots)&&i.gemSlots>=0),"l'équipement d'une recrue");
  for(let i=0;i<300;i++){
    const it=generator.createItemByName("weapon","Bardiche",3);
    assert.ok(it.gemSlots>=0&&it.gemSlots<=6&&it.tier===3);
  }
  const t4=Array.from({length:300},()=>generator.createChestItem(m,4)).filter(Boolean);
  assert.ok(t4.every(it=>it.gemSlots>=1&&it.gemSlots<=7),"tiré pour le tier du coffre");
  assert.ok(t4.filter(it=>it.gemSlots===4).length>t4.length/3);
  assert.equal("gemSlots" in generator.createItemByName("potion",reference.potions.rows[0].nom),false);
  assert.equal("gemSlots" in generator.createItemByName("manual",reference.spells.rows[0].code),false);
}

// Leur hasard est à part (options.gemRandom) : ils ne décalent pas les autres tirages du générateur.
{
  const make=gemRandom=>{
    let seed=41;
    return require("../game-core/mercenary-generator.js").createGenerator(reference,
      {random:()=>((seed=(seed*16807)%2147483647)/2147483647),gemRandom,nameGenerator:(people,id)=>people+" "+id});
  };
  const a=make(()=>0.5).createMercenary({id:3}),b=make(()=>0.1).createMercenary({id:3});
  assert.ok(a.items.every(i=>i.gemSlots===i.tier),"une fois sur deux, rien : le tier");
  assert.deepEqual([a.name,a.stats,a.items.map(i=>[i.name,i.tier])],[b.name,b.stats,b.items.map(i=>[i.name,i.tier])],
    "les mêmes tirages, quels que soient ses emplacements");
  assert.ok(a.items.some((i,n)=>i.gemSlots!==b.items[n].gemSlots));
}

// ---- La valeur : × 1,2 par emplacement, multiplié ----
{
  const values=require("../game-core/item-value.js").createItemValues({reference});
  const item={itemType:"weapon",name:"Bardiche",tier:2,qualityCode:"standard"};
  const plain=values.value(item);
  assert.equal(values.value({...item,gemSlots:0}),plain);
  assert.equal(values.value({...item,gemSlots:3}),Math.round(plain*1.2**3));
  assert.equal(values.gemMultiplier({gemSlots:2}),1.2*1.2);
}

// ---- La carte de l'objet : ses cases ----
{
  const cards=require("../game-core/item-card.js").createItemCards({reference});
  const base={itemType:"weapon",name:"Bardiche",tier:2,qualityCode:"standard"};
  assert.deepEqual(cards.card({...base,gemSlots:3}).gems,{count:3,pairs:[[0,1]],single:2});
  assert.equal(cards.card({...base,gemSlots:0}).gems,null,"aucun emplacement : aucune case");
  assert.equal(cards.card(base).gems,null);
  const ui=read("prototype-web/item-card-ui.js");
  const fn=ui.slice(ui.indexOf("function itemCardGems"),ui.indexOf("function renderItemCard"));
  const ctx={};vm.createContext(ctx);vm.runInContext(fn+";this.itemCardGems=itemCardGems;",ctx);
  const html=ctx.itemCardGems(Gems.links(3));
  assert.equal((html.match(/class="gem-pair"/g)||[]).length,1);
  assert.equal((html.match(/class="gem-slot"/g)||[]).length,3);
  assert.match(html,/aria-label="3 emplacements de gemme"/);
  assert.equal(ctx.itemCardGems(null),"");
  assert.match(ui,/\$\{itemCardGems\(card\.gems\)\}/);
  assert.match(read("prototype-web/styles.css"),/\.gem-slot\{/);
}

// ---- Chargés avant le générateur, dans le jeu et dans la Design Lab ----
for(const page of ["prototype-web/index.html","prototype-web/design/index.html"]){
  const html=read(page);
  const at=html.indexOf('<script src="/core/gems.js">');
  assert.ok(at>0&&at<html.indexOf('<script src="/core/mercenary-generator.js">'),page);
}

console.log("Gemmes : emplacements (tirage, minimum, objets à tier, paires), valeur, carte de l'objet — OK");
