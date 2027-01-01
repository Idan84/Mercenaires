"use strict";
// node tests/crafts.test.js
// Les ateliers du Village et leur métier (Idan, 2026-12-30 : « je voudrais une formule ou le forgeron rapporte en Or,
// environ 75 Po à la creation avec un systeme qui bloque autant par son niveau que par le niveau de la ville » ;
// « chaque forgeron a en partie sa propre clientèle » ; « 3 Forgeron c'est 175%. 4, 187,5% » ; « on divise le
// surplus/2 mais on fait que le T = Niveau de la forge / 2 » ; « L'atelier a 10 niveaux » ; « On va même généraliser ça à
// tous les métiers » ; « On prend 50 × 1,5^niveau + 100 ») : règles (lumber.js), branchement (campaign.js), rôles
// (roles.js), données.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createGenerator}=require("../game-core/mercenary-generator.js");
const {createTavernRules}=require("../game-core/tavern.js");
const {createCampaignRules}=require("../game-core/campaign.js");
const Lumber=require("../game-core/lumber.js");
const Roles=require("../game-core/roles.js");
const Progression=require("../game-core/progression.js");

const ROOT=path.resolve(__dirname,"..");
const source=fs.readFileSync(path.join(ROOT,"prototype-web","reference-data.js"),"utf8");
const block=source.slice(source.indexOf("REFERENCE_FILES"),source.indexOf("};",source.indexOf("REFERENCE_FILES")));
const files=Object.fromEntries([...block.matchAll(/^\s*(\w+):\s*"([\w.-]+\.json)"/gm)].map(m=>[m[1],m[2]]));
const reference=Object.fromEntries(Object.entries(files).map(([k,f])=>[k,JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference",f),"utf8"))]));
const constant=code=>reference.formulaConstants.rows.find(r=>r.code===code)?.valeur;
const row=code=>reference.campBuildings.rows.find(r=>r.code===code);

// Les données : sept ateliers de métier, leur compétence et leur matière, 10 niveaux au prix de la Cabane (« parfait ») ;
// l'Enchanteur (Idan, 2027-01-01 : « les mêmes règles que les forgerons, avec la compétence Enchantement ») n'a pas de
// matière : il copie les manuels (tests/enchanter.test.js).
const METIERS={blacksmith:["Forge","Métal","pierre"],tanner:["Travail du cuir","Cuir","bois"],jeweler:["Joaillerie","Bijoux","pierre"],
  tailor:["Couture","Tissu","bois"],pyrotechnist:["Armes à feu & Explosifs","Poudre","pierre"],cabinetmaker:["Travail du bois","Bois","bois"],
  enchanter:["Enchantement",null,""]};
assert.deepEqual(Lumber.CRAFTS,Object.keys(METIERS));
for(const [code,[competence,matiere,penchant]] of Object.entries(METIERS)){
  const r=row(code);
  assert.deepEqual([r.metier.competence,r.metier.matiere,r.niveaux,r.prix_base,r.jours_base,r.penchant,r.niveau_depart,r.places],
    [competence,matiere,10,row("lumber_camp").prix_base,row("lumber_camp").jours_base,penchant,null,false],code);
  assert.match(r.metier.chez,/^chez l(e |’)/,code);
}
assert.deepEqual(Lumber.CRAFTS.filter(code=>row(code).metier.copie),["enchanter"],"seul l'Enchanteur copie");
assert.deepEqual(["yield","skill_ref","exponent","market_base","market_growth","market_flat","market_extra_share","surplus_share",
  "tier_divisor","gem_skill_divisor"].map(k=>constant("camp.craft."+k)),[100,100,2,50,1.5,100,0.5,0.5,2,2],"skill_ref 100 : métier + Artisanat");
assert.equal(constant("camp.craft.market_per_village"),undefined,"plus de 75 × niveau");
assert.equal(reference.formulaConstants.row_count,reference.formulaConstants.rows.length);
assert.equal(reference.roleNames.row_count,reference.roleNames.rows.length);

let seed=41;
const genRandom=()=>((seed=(seed*16807)%2147483647)/2147483647);
const generator=createGenerator(reference,{random:genRandom,nameGenerator:(people,id)=>people+" "+id});
let dice=[];
const progression=Progression.createProgressionRules({reference});
const rules=createCampaignRules({generator,tavern:createTavernRules({random:()=>0.999,reference}),reference,progression,
  random:()=>dice.length?dice.shift():0});
const forge=rules.craftWorkers.blacksmith;
const captain=generator.createCaptain({id:1});
const state=rules.createCampaign({captain,squad:[2,3,4,5].map(id=>generator.createMercenary({id,captain}))});
// Les ateliers sont à construire (Idan, 2027-01-01 : « On va remettre au niveau 0 toutes les salles sauf la cabane et la
// guilde ») ; ici, le Forgeron est bâti.
assert.equal(rules.buildingLevel(state,"blacksmith"),0,"à construire");
state.company.camp.buildings.blacksmith={level:1,construction:null};
const [, a, b, c, d]=state.company.roster;
// La valeur du métier : Forge + Artisanat (Idan, 2026-12-31 : « On fait comme pour les armes ») ; les deux à v, la
// production est celle d'une compétence seule à v.
const setForge=(m,v)=>{ m.skills.craft.Forge=v;m.skills.camp.Artisanat=v; };

// La formule : 100 × ((Forge + Artisanat) ÷ 100)² ; les débouchés pour 1 à 4 ouvriers : 100 %, 150 %, 175 %, 187,5 %.
setForge(a,50);
assert.equal(forge.craftOutput(a),100);
setForge(a,47);
assert.equal(forge.craftOutput(a),88,"un forgeron médian");
setForge(a,34);
assert.equal(forge.craftOutput(a),46,"un mauvais");
a.skills.camp.Artisanat=0;
assert.deepEqual([forge.craftSkill(a),forge.craftOutput(a)],[34,12],"sans Artisanat : la moitié de la valeur");
setForge(a,34);
assert.deepEqual([1,2,3,4].map(n=>forge.marketFactor(n)),[1,1.5,1.75,1.875]);
assert.equal(rules.villageLevel(state),1);
assert.equal(forge.market(state,1),175,"50 × 1,5 + 100 au Village 1");
const villageAt=level=>{ const was=state.company.camp.villageLevel; state.company.camp.villageLevel=level;
  const out=[1,2].map(n=>Math.round(forge.market(state,n))); state.company.camp.villageLevel=was; return out; };
assert.deepEqual([villageAt(5),villageAt(10)],[[480,720],[2983,4475]],"Village 5 et 10, un puis deux ouvriers");

// Les places : la règle de tous les lieux (1 au niveau 1) ; un rôle de Travail, sans refus ; le capitaine, non.
assert.equal(forge.slots(state),1);
assert.equal(forge.canSend(state,captain).ok,false);
assert.equal(forge.send(state,a.id).accepted,true);
assert.equal(forge.send(state,b.id).reason,"Plus de place chez le Forgeron.");
const roles=Roles.createRoles({reference});
assert.equal(roles.workOf(state,a),"blacksmith");
assert.equal(roles.nameOf("blacksmith",a),Roles.createRoles({reference}).nameOf("blacksmith",a));
assert.match(roles.nameOf("blacksmith",null),/^Forgeron/);
assert.equal(forge.busyReason(state,a.id),"Il commence chez le Forgeron demain matin.");

// Le matin : un forgeron médian rapporte ce qu'il forge (88 PO, sous les 175 de débouchés), sans surplus.
setForge(a,47);
let [morning]=rules.advanceTime(state,1);
let done=morning.crafts.blacksmith;
assert.deepEqual([done.workers.map(w=>[w.id,w.output,w.gold]),done.gold,done.market,done.tier,done.matiere],
  [[[a.id,88,88]],88,175,1,"Métal"]);
assert.equal(a.ledger.earned.craft,88,"son livre de comptes : 88 PO d'artisanat");
// L'XP de son métier (Idan, 2026-12-31 : « 0,5 XP par PO ») : 44 XP de Forge pour 88 PO forgés ; l'onglet Évolution
// note « Travail ».
// En plus, +5 en Marteau de guerre chaque matin chez le Forgeron (Idan, 2026-12-31).
assert.deepEqual(done.workers[0].xp,{"Marteau de guerre":5,Forge:44,Artisanat:44},"autant à Artisanat, comme une catégorie");
assert.equal(a.xp.skills.craft.Forge-progression.xpForContinuous(47),44,"+44 XP de Forge");
assert.equal(a.xp.skills.camp.Artisanat-progression.xpForContinuous(47),44,"+44 XP d'Artisanat");
assert.ok(a.skills.craft.Forge>47&&a.skills.craft.Forge<47.2,"Forge 47 → 47,13");
assert.equal(forge.entryOf(state,a.id).stock||0,0,"pas de surplus");
// Un excellent forgeron (Forge 90 : 324 PO) bute sur les débouchés : 175 PO, et la moitié du surplus s'accumule.
setForge(a,90);
[morning]=rules.advanceTime(state,1);
done=morning.crafts.blacksmith;
assert.deepEqual(done.workers.map(w=>[w.output,w.gold]),[[324,175]]);
assert.equal(forge.entryOf(state,a.id).stock,74.5,"(324 − 175) ÷ 2");
assert.equal(forge.busyReason(state,a.id),"Il travaille chez le Forgeron.");

// Le surplus paie un objet en métal du tier de l'atelier, qui va dans son sac.
const bag=m=>(m.items||[]).filter(i=>i.owner===m.id&&!Object.values(m.equipment?.slots||{}).includes(i.id));
const before=bag(a).length;
const next=forge.entryOf(state,a.id).next;
assert.ok(next&&next.tier===1&&next.value>0,"l'objet qu'il prépare");
const matterOf=item=>{
  for(const t of ["weapons","baseArmors","helmets","boots","belts","amulets","capes","gloves","pants","rings"]){
    const r=(reference[t]?.rows||[]).find(x=>x.nom===item.name);
    if(r) return r.matiere;
  }
  return null;
};
assert.equal(matterOf(next.item),"Métal");
forge.entryOf(state,a.id).stock=next.value;
[morning]=rules.advanceTime(state,1);
done=morning.crafts.blacksmith;
assert.equal(done.workers[0].items.length,1);
assert.equal(bag(a).length,before+1,"dans son sac");
const made=bag(a).at(-1);
assert.deepEqual([made.name,made.tier,made.owner,made.slot],[next.item.name,1,a.id,null]);

// Deux forgerons : débouchés × 1,5 (262,5 PO), l'or au prorata de ce que chacun forge.
state.company.camp.buildings.blacksmith.level=2;
assert.equal(forge.slots(state),3,"1 + 2 places");
setForge(b,64);setForge(a,64);
assert.equal(forge.send(state,b.id).accepted,true);
// Ce qu'il rapportera demain (la page ; Idan, 2026-12-31 : « Ce qu'il rapporte ») : sa part avec l'équipe de demain,
// le nouveau venu compris ; rien pour qui n'y est pas ; seul si l'autre est blessé.
assert.deepEqual([a,b,c].map(m=>forge.craftEarnings(state,m)),[131,131,0],"262,5 PO partagés demain");
b.recovery={kind:"wounded"};
assert.deepEqual([a,b].map(m=>forge.craftEarnings(state,m)),[164,0],"l'autre blessé : seul, sous les 175");
delete b.recovery;
rules.advanceTime(state,1);
// Leur Forge a monté ce matin (l'XP du métier) : on la remet à 64 pour mesurer le partage.
assert.ok(a.skills.craft.Forge>64&&b.skills.craft.Forge>64,"ils progressent en forgeant");
setForge(b,64);setForge(a,64);
[morning]=rules.advanceTime(state,1);
done=morning.crafts.blacksmith;
assert.deepEqual(done.workers.map(w=>[w.output,w.gold]),[[164,131],[164,131]],"262,5 PO partagés");
assert.deepEqual(done.workers.map(w=>w.xp),[{"Marteau de guerre":5,Forge:82,Artisanat:82},{"Marteau de guerre":5,Forge:82,Artisanat:82}],"l'XP sur ce qu'il forge, pas sur ce qu'il touche");
assert.equal(done.market,263);

// Le tier : ⌈niveau ÷ 2⌉, le plus haut connu (T4) au plus (« un fall back sur T4 »).
for(const [level,tier] of [[1,1],[2,1],[3,2],[4,2],[5,3],[7,4],[8,4],[9,4],[10,4]]){
  state.company.camp.buildings.blacksmith.level=level;
  assert.equal(forge.craftTier(state),tier,"niveau "+level);
}
state.company.camp.buildings.blacksmith.level=3;
forge.entryOf(state,a.id).next=null;
rules.advanceTime(state,1);
assert.equal(forge.entryOf(state,a.id).next.tier,2,"il prépare un T2");

// Le livre de comptes : l'or de l'atelier, source « craft » (Artisanat).
assert.equal(reference.characterSheetCopy.contrat.sources.craft,"Artisanat");

// Un autre métier : le Tanneur, sa compétence et des objets de cuir.
const tanner=rules.craftWorkers.tanner;
state.company.camp.buildings.tanner={level:1,construction:null};
c.skills.craft["Travail du cuir"]=50;c.skills.camp.Artisanat=50;
assert.equal(tanner.send(state,c.id).accepted,true);
[morning]=rules.advanceTime(state,1);
assert.deepEqual(morning.crafts.tanner.workers.map(w=>[w.output,w.gold,w.xp]),[[100,100,{Fouet:5,"Travail du cuir":50,Artisanat:50}]]);
assert.equal(matterOf(tanner.entryOf(state,c.id).next.item),"Cuir");
// Chaque atelier : +5 en plus de l'XP du métier (Idan, 2026-12-31) ; des noms qui existent sur la fiche.
const BONUS={blacksmith:{"Marteau de guerre":5},pyrotechnist:{"Armes à feu":5},cabinetmaker:{"Bâtons":5},
  tailor:{"Dextérité":5},tanner:{"Fouet":5},jeweler:{"Perception":5},enchanter:{"Puissance magique":5}};
assert.deepEqual(Object.fromEntries(Lumber.CRAFTS.map(code=>[code,rules.craftWorkers[code].xpGains])),BONUS);
for(const gains of Object.values(BONUS)) for(const name of Object.keys(gains))
  assert.ok(name in c.stats||Object.values(c.skills).some(g=>name in g),name+" : sur la fiche");
// Le Labo, un métier sans matière (ses potions : tests/alchemy-lab.test.js).
assert.deepEqual([row("alchemy_lab").metier.competence,row("alchemy_lab").metier.matiere],["Alchimie",null]);

// Le retirer : libre ; son cumul est perdu.
assert.equal(forge.withdraw(state,b.id).ok,true);
assert.equal(roles.workOf(state,b),null);

console.log("Ateliers : 7 métiers, 100 × ((métier + Artisanat) ÷ 100)², débouchés 50 × 1,5^Village + 100 (100/150/175 %…), prorata, surplus ÷ 2 en objets de la matière au tier ⌈niveau ÷ 2⌉, 0,5 XP du métier par PO forgé — OK");
