"use strict";

// Les types de dégâts ajoutés à une arme (Idan, 2026-12-24 : « On passe à "ajoute un choix" » ; « tu peux déjà coder le
// choix des armes avec les autres types de dégats ») : une gemme de Feu, de Glace ou de Foudre ajoute son élément aux
// choix de l'arme (plus d'acide, Idan, 2026-12-28 : « On vire les dégats corrosifs ») ; l'Intelligence choisit à chaque coup (Sélection du type de dégâts par Intelligence), sur ce qui
// passe vraiment. Un coup élémentaire suit la même règle qu'un type physique (Idan, 2026-12-24 : « On traite la magie
// comme les 3 dégâts physiques ») : la résistance à l'élément (corps + armure + bonus) ; à 100 % ou plus, immunisé.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createCombatEngine}=require("../game-core/combat-engine.js");

const ROOT=path.resolve(__dirname,"..");
const read=file=>fs.readFileSync(path.join(ROOT,file),"utf8");
const source=read("prototype-web/reference-data.js");
const block=source.slice(source.indexOf("REFERENCE_FILES"),source.indexOf("};",source.indexOf("REFERENCE_FILES")));
const files=Object.fromEntries([...block.matchAll(/^\s*(\w+):\s*"([\w.-]+\.json)"/gm)].map(m=>[m[1],m[2]]));
const reference=Object.fromEntries(Object.entries(files).map(([k,f])=>[k,JSON.parse(read("data/reference/"+f))]));

let rolls=[];
const engine=createCombatEngine(reference,{random:()=>rolls.length?rolls.shift():0.5});
const unit=({added=null,intelligence=50,armor=null,resistances={},rp=0}={})=>({character:{
  stats:{Force:60,Dextérité:50,Perception:50,Endurance:40,Intelligence:intelligence,Vitesse:50,Esquive:30,Chance:0},
  resistances:{"Résistance physique":rp,...resistances},
  skills:{martial:{"Lames longues":50,"Épée longue":50}},
  items:[{id:"w",itemType:"weapon",name:"Épée longue",tier:1,qualityCode:"standard",...(added?{addedDamageTypes:added}:{})},
    ...(armor?[{id:"a",itemType:"armor",name:armor,tier:1,qualityCode:"standard"}]:[])],
  equipment:{slots:{weapon_set_1_main:"w",armor:armor?"a":null}}},activeSet:1,q:0,r:0,hp:500});

// Les types qu'on peut ajouter : feu, froid, foudre ; ni le poison, ni l'acide, ni un type inconnu ; une fois chacun.
assert.deepEqual(engine.ADDED_DAMAGE_TYPES,["feu","froid","foudre"]);
assert.deepEqual(engine.addedDamageTypes({addedDamageTypes:["feu","feu","poison","x","corrosif"]}),["feu"]);
assert.deepEqual(engine.addedDamageTypes({}),[]);

const sword=unit({added:["feu"],intelligence:100});
const weapon=engine.weaponTemplate(engine.activeWeaponItem(sword));
assert.deepEqual(engine.elementalMatchups(weapon,engine.activeWeaponItem(sword)).map(m=>[m.type,m.element,m.armorFactor]),
  [["feu","feu",1]],"l'armure compte en entier");
assert.equal(engine.elementalMatchups(weapon,engine.activeWeaponItem(sword),{ignoreArmor:true})[0].armorFactor,0,"critique : armure ignorée");
assert.equal(engine.elementalMatchups(weapon,engine.activeWeaponItem(sword),{backstab:true})[0].armorFactor,0.5,"dans le dos : la moitié");

// Le chevalier en plaques (Tranchant 36, mais Brûlant −20) : le plus malin frappe au feu.
const knight=unit({armor:"Armure de plates",rp:20});
rolls=[0];
let pick=engine.selectDamageMatchup(sword,knight,weapon,{mode:"melee"});
assert.deepEqual([pick.type,pick.choice],["feu","meilleur"]);
// La salamandre (Résistance au feu 150) : le plus malin garde l'épée ; le plus bête la frappe au feu, pour rien.
const salamander=unit({resistances:{"Résistance au feu":150},rp:10});
rolls=[0];
pick=engine.selectDamageMatchup(sword,salamander,weapon,{mode:"melee"});
assert.deepEqual([pick.element||null,pick.choice],[null,"meilleur"]);
const dumb=unit({added:["feu"],intelligence:1});
rolls=[0.99];
pick=engine.selectDamageMatchup(dumb,salamander,weapon,{mode:"melee"});
assert.deepEqual([pick.type,pick.choice],["feu","pire"]);
assert.equal(pick.score,0,"immunisée : rien ne passe");

// Les dégâts d'un coup de feu : la force du coup, puis la résistance au feu ; à 100 % ou plus, rien (sans soin).
const fire={type:"feu",element:"feu",armorFactor:1};
const onKnight=engine.elementalWeaponDamage(sword,knight,"melee",0,fire,{roll:"max"});
const protection=engine.elementalProtection(knight,"feu");
assert.equal(protection.armor,-20,"les plates font brûler davantage");
assert.equal(onKnight.protection,protection.applied);
assert.ok(onKnight.damage>0&&onKnight.heal===0&&onKnight.element==="feu");
const onSalamander=engine.elementalWeaponDamage(dumb,salamander,"melee",0,fire,{roll:"max"});
assert.ok(onSalamander.damage===0&&onSalamander.heal===0,"la salamandre est immunisée au feu, sans s'en soigner");
// Critique : l'armure ne compte plus, sauf son malus (Idan, 2026-12-24 : un malus d'armure compte toujours).
assert.equal(engine.elementalProtection(knight,"feu",{armorFactor:0}).armor,-20);
assert.equal(engine.typeResistance(knight,"tranchant",{armorFactor:0}).armor,0);
// Plus d'acide (Idan, 2026-12-28 : « On retire sur les armures les protection corrosive de partout ») : aucune armure
// n'a de valeur corrosive.
assert.ok(reference.baseArmors.rows.every(a=>!("resistance_corrosif" in a)));
assert.ok(reference.baseArmors.columns.every(c=>c.key!=="resistance_corrosif"));

// Sans type ajouté : la même règle, sur les seuls types physiques (l'épée longue : tranchant ou perforant).
const plain=unit({intelligence:100});
rolls=[0];
pick=engine.selectDamageMatchup(plain,knight,weapon,{mode:"melee"});
assert.deepEqual([pick.type,pick.element||null,pick.choice],["perforant",null,"meilleur"],"les plates protègent moins en perforant");

// Un vrai coup : resolveAttack donne l'élément et la résistance ; il n'enlève rien à la salamandre.
{
  const a=unit({added:["feu"],intelligence:1}),d=unit({resistances:{"Résistance au feu":150}});
  Object.assign(a,{team:"a"});Object.assign(d,{team:"b",q:1});
  // Toucher (0,01 : oui), Intelligence (0,99 : le pire), critique (0,99 : non), jet du coup (0,5 : ni critique ni échec).
  rolls=[0.01,0.99,0.99,0.5];
  const result=engine.resolveAttack(a,d,{mode:"melee"});
  assert.deepEqual([result.hit,result.wound,result.matchup.type,result.matchup.choice,result.element,result.damage,result.heal],
    [true,false,"feu","pire","feu",0,0]);
  assert.equal(d.hp,500);
}

// L'écran de combat : le soin appliqué, la ligne du journal ; plus d'acide nulle part.
const mission=read("prototype-web/mission.js");
assert.match(mission,/if\(result\?\.heal&&defender\)\{ result\.healed=healMissionUnit\(defender,result\.heal\); result\.targetHp=defender\.hp; \}/);
assert.doesNotMatch(mission,/corrosif|acide/);
const progression=read("game-core/progression.js");
assert.doesNotMatch(progression,/corrosif|acide/);
assert.match(progression,/if\(!resistance\) return;/);

console.log("Choix des types de dégâts ajoutés : feu, froid, foudre ; l'Intelligence choisit sur ce qui passe vraiment — OK");
