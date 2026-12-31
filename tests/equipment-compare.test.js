"use strict";

// Comparer l'équipement (Idan, 2026-12-21 : l'onglet Équipement ; « il manque une partie comparaison des dégâts » ; « On
// est certain que toutes les caracs sont bien listées dans la comparaison ? ») : chaque objet des
// données, essayé à sa place, montre tout ce qu'il change, et rien d'autre.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createCombatEngine}=require("../game-core/combat-engine.js");
const {createEquipmentEffects}=require("../game-core/equipment-effects.js");
const {createMagicRules}=require("../game-core/magic.js");
const {createItemCards}=require("../game-core/item-card.js");
const {createGenerator}=require("../game-core/mercenary-generator.js");
const {createEquipmentCompare}=require("../game-core/equipment-compare.js");

const ROOT=path.resolve(__dirname,"..");
const source=fs.readFileSync(path.join(ROOT,"prototype-web","reference-data.js"),"utf8");
const block=source.slice(source.indexOf("REFERENCE_FILES"),source.indexOf("};",source.indexOf("REFERENCE_FILES")));
const files=Object.fromEntries([...block.matchAll(/^\s*(\w+):\s*"([\w.-]+\.json)"/gm)].map(m=>[m[1],m[2]]));
const reference=Object.fromEntries(Object.entries(files).map(([k,f])=>[k,JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference",f),"utf8"))]));

const engine=createCombatEngine(reference);
const effects=createEquipmentEffects({engine});
const magic=createMagicRules({reference,combat:engine});
const cards=createItemCards({reference});
const comp=createEquipmentCompare({engine,effects,magic,cards});

let seed=7;
const random=()=>((seed=(seed*16807)%2147483647)/2147483647);
const generator=createGenerator(reference,{random,nameGenerator:(people,id)=>people+" "+id});
const captain=generator.createCaptain({id:1});
// Un mercenaire nu (ni objet ni arme), sans Magie en armure : tout ce qu'un objet apporte se voit.
const nu=()=>{
  const m=generator.createMercenary({id:2,captain});
  m.items=[];m.equipment={slots:Object.fromEntries(Object.keys(m.equipment?.slots||{}).map(s=>[s,null]))};
  m.skills.martial["Magie en armure"]=0;
  return m;
};
let n=0;
const objet=(itemType,name,extra={})=>({id:"o"+(++n),itemType,name,tier:2,...extra});
const lignes=r=>r.groupes.flatMap(g=>g.lignes.map(l=>({...l,groupe:g.groupe})));
const ligne=(r,cle)=>lignes(r).find(l=>l.cle===cle)||null;

// Une armure : résistances (la protection de l'armure comprise, Idan, 2026-12-24 : « On fusionne » ; plus d'Acide depuis
// le 2026-12-28), handicaps (Esquive, Vitesse, Discrétion, Magie).
for(const a of reference.baseArmors.rows){
  const m=nu(),r=comp.comparer(m,[objet("armor",a.nom,{templateId:"armor:"+a.code})]);
  assert.equal(r.slot,"armor");
  for(const [cle,col] of [["resistance:Résistance au tranchant","resistance_tranchant"],["resistance:Résistance au perforant","resistance_perforant"],
    ["resistance:Résistance au contondant","resistance_contondant"]])
    if(Number(a[col])) assert.ok(ligne(r,cle),a.nom+" : "+cle);
  for(const [cle,col] of [["resistance:Résistance au feu","resistance_brulant"],["resistance:Résistance au froid","resistance_glacant"],
    ["resistance:Résistance à la foudre","resistance_foudroyant"]])
    if(Number(a[col])) assert.ok(ligne(r,cle),a.nom+" : "+cle);
  for(const [cle,col] of [["Esquive","malus_esquive_base"],["Vitesse","malus_vitesse_base"]])
    if(Number(a[col])) assert.equal(ligne(r,cle)?.groupe,"handicap",a.nom+" : "+cle);
  if(Number(a.malus_discretion_base)&&engine.statWithGear({character:m,activeSet:1},"Discrétion")>0) assert.ok(ligne(r,"Discrétion"),a.nom+" : Discrétion");
  if(Number(a.alteration_magique_base)) assert.ok(ligne(r,"Magie").valeurs[0]<0,a.nom+" : la gêne aux sorts");
  assert.ok(!ligne(r,"precision")||r.groupes[0].groupe==="degats");
}

// Casques, bottes, ceintures, amulettes, capes, gants, culottes, bagues : leur caractéristique (en % de la base : rien si
// elle vaut 0), le malus de Puissance magique et le poids du casque, la gêne aux sorts du casque.
const gear={helmets:"helmet",boots:"boots",belts:"belt",amulets:"amulet",capes:"cape",gloves:"gloves",pants:"pants",rings:"ring"};
for(const [table,type] of Object.entries(gear)) for(const t of reference[table].rows){
  const m=nu(),item=objet(type,t.nom),r=comp.comparer(m,[item]);
  // Une ligne dès que la valeur arrondie change (Feu à 1 : + 15 % ne se voit pas).
  // La cape de résistance physique : les trois résistances physiques, dans les Résistances (Idan, 2026-12-24).
  const physique=t.caracteristique==="Résistance physique";
  // Le Chapeau du dresseur : chaque famille d'animaux, Compagnon animal compris (Idan, 2026-12-31) ; ici, les Équidés.
  const animal=t.caracteristique==="Compagnon animal";
  const valeur=c=>Math.round(physique?engine.typeResistance({character:c,activeSet:1},"tranchant").total
    :animal?engine.animalValue({character:c,activeSet:1},"Équidés"):engine.statWithGear({character:c,activeSet:1},t.caracteristique));
  const l=physique?ligne(r,"resistance:Résistance au tranchant"):animal?ligne(r,"Équidés")
    :ligne(r,t.caracteristique)||ligne(r,"resistance:"+t.caracteristique);
  if(valeur(comp.essayer(m,r.slot,item))!==valeur(m)) assert.ok(l&&l.valeurs[0]>l.porte,t.nom+" : "+t.caracteristique);
  if(type==="helmet"&&Number(t.alteration_magique_base)) assert.ok(ligne(r,"Magie"),t.nom+" : Magie");
  if(type==="helmet"&&Number(t.vitesse_t2)) assert.ok(ligne(r,"Vitesse"),t.nom+" : Vitesse");
}
assert.ok(ligne(comp.comparer(nu(),[objet("pants","Slip d’Affinité")]),"Affinité"),"l'Affinité (en points, hors combat)");

// Les armes : les dégâts du set 1, le maniement de la carte (portée, prise, traits…).
for(const w of reference.weapons.rows){
  const m=nu(),item=objet("weapon",w.nom),r=comp.comparer(m,[item]),k=cards.card(item);
  if(/Boucliers/.test(String(k.category))){ assert.equal(r.slot,"weapon_set_1_off");if(k.block) assert.ok(ligne(r,"blocage"),w.nom);continue; }
  assert.equal(r.slot,"weapon_set_1_main",w.nom);
  assert.equal(r.groupes[0].groupe,"degats",w.nom+" : les dégâts d'abord");
  assert.equal(ligne(r,"portee").valeurs[0][1],k.range.max,w.nom+" : portée");
  for(const [cle,champ] of [["parade","parry"],["aura","aura"],["bouclier-adverse","blockCut"],["contre-charge","counterCharge"],
    ["counterCharge","counterCharge"],["chainShots","chainShots"],["reload","reload"],["area","area"],["poison","poison"],["forceAtRange","forceAtRange"]])
    if(k[champ]&&cle!=="contre-charge") assert.ok(ligne(r,cle),w.nom+" : "+cle);
}

// Plusieurs objets épinglés : une colonne chacun, les lignes qui changent pour au moins l'un ; ce qu'il porte, inchangé.
const m=nu();
m.items=[objet("armor","Armure de cuir",{templateId:"armor:leather_armor",id:"cuir"}),objet("weapon","Massue",{id:"massue"})];
m.equipment.slots.armor="cuir";m.equipment.slots.weapon_set_1_main="massue";
const avant=JSON.stringify(m);
const plates=objet("armor","Armure de plates",{templateId:"armor:plate_armor"}),habits=objet("armor","Vêtements",{templateId:"armor:clothes"});
const r=comp.comparer(m,[plates,habits]);
assert.equal(JSON.stringify(m),avant,"rien ne bouge : l'essai se fait sur une copie");
assert.equal(r.porte.id,"cuir");
assert.deepEqual(r.groupes.map(g=>g.groupe).filter(g=>g!=="degats"&&g!=="caracs"),["resistances","handicap"]);
// Les résistances dans l'ordre de la fiche : les trois types physiques d'abord ; plus d'acide (Idan, 2026-12-28).
assert.deepEqual(r.groupes.find(g=>g.groupe==="resistances").lignes.map(l=>l.nom).slice(0,3),["Tranchant","Perforant","Contondant"]);
assert.ok(!r.groupes.find(g=>g.groupe==="resistances").lignes.some(l=>l.nom==="Acide"));
for(const l of lignes(r)) assert.ok(l.valeurs.some(v=>JSON.stringify(v)!==JSON.stringify(l.porte)),l.nom+" : une ligne qui ne change pas");
assert.equal(ligne(r,"resistance:acide"),null);
assert.equal(ligne(r,"protection:corrosif"),null);
assert.equal(ligne(r,"Magie").nom,"Magie");
// Une arme à deux mains libère la main secondaire ; la sienne, déplacée, ne se duplique pas.
const bouclier=reference.weapons.rows.find(w=>/Boucliers/.test(String(cards.card(objet("weapon",w.nom)).category)));
if(bouclier){
  m.items.push(objet("weapon",bouclier.nom,{id:"bouclier"}));m.equipment.slots.weapon_set_1_off="bouclier";
  const deux=reference.weapons.rows.find(w=>w.prise==="2 mains"),k=comp.essayer(m,"weapon_set_1_main",objet("weapon",deux.nom));
  assert.equal(k.equipment.slots.weapon_set_1_off,null);
}
const ksien=comp.essayer(m,"weapon_set_2_main",m.items.find(i=>i.id==="massue"));
assert.equal(ksien.items.filter(i=>i.id==="massue").length,1);
assert.deepEqual([ksien.equipment.slots.weapon_set_1_main,ksien.equipment.slots.weapon_set_2_main],[null,"massue"]);

// La hallebarde face à la massue : les dégâts, la portée, la contre-charge.
const hall=comp.comparer(m,[objet("weapon","Hallebarde")]);
assert.equal(hall.porte.id,"massue");
assert.ok(ligne(hall,"portee")&&ligne(hall,"counterCharge")&&ligne(hall,"degats"));
assert.equal(ligne(hall,"counterCharge").porte,null);

// Le bilan : les dégâts de chaque set, leur critique et leur portée, sans Puissance ni Pénétration d'armure (Idan,
// 2026-12-24), puis résistances (les trois types physiques, armure comprise, puis les éléments), handicap.
const b=comp.bilan(m);
assert.equal(b.sets[0].set,1);
assert.ok(Array.isArray(b.sets[0].degats)&&b.sets[0].portee.length===2);
assert.equal(b.protection,undefined);
assert.deepEqual(b.resistances.map(l=>l.nom),["Tranchant","Perforant","Contondant","Feu","Froid","Foudre"]);
assert.deepEqual([b.sets[0].penetration,b.sets[0].penetrations,b.sets[0].puissance],[undefined,undefined,undefined]);
assert.deepEqual(b.resistances.slice(0,3).map(l=>l.valeur),["tranchant","perforant","contondant"].map(t=>Math.round(engine.typeResistance({character:m,activeSet:1},t).total)));
// Le critique : la meilleure chance parmi les types de l'arme (la massue : contondant seulement).
const massue={character:m,activeSet:1};
assert.equal(b.sets[0].critique,Math.round(engine.criticalChance(massue,{type:"contondant",mode:"melee"})*10)/10);
assert.deepEqual(b.sets[0].critiques.map(x=>x.type),["contondant"]);
assert.equal(ligne(comp.comparer(m,[objet("weapon","Dague")]),"critique")?.forme,"pourcent");
assert.deepEqual(b.handicap.map(l=>l.nom),["Vitesse","Esquive","Discrétion","Initiative","Magie"]);

console.log("Comparer l'équipement : armures, accessoires, armes, épingles, bilan — OK");
