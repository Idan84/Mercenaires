"use strict";

// Potions et fioles (Idan, 2026-10-29 ; tiers, 2027-01-01, tableau « Gemmes magiques », onglet Potions) : 12 potions en
// 4 tiers (Petite, normale, Grande, Énorme) et les trois fioles de poison (onglet Poisons), en 4 tiers aussi. Objets de
// ceinture à usage unique, sur soi, par une action rapide. 1D6 de chaque au stock de départ (tier selon la réputation du
// capitaine), 5 % pour une recrue (une potion T1 ou T2) ; distribués librement.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createItemCards}=require("../game-core/item-card.js");
const {createItemValues}=require("../game-core/item-value.js");
const {createEquipmentDeals}=require("../game-core/equipment-deals.js");
const {createGenerator}=require("../game-core/mercenary-generator.js");
const {createTavernRules}=require("../game-core/tavern.js");
const {createCampaignRules}=require("../game-core/campaign.js");
const {createPotionRules}=require("../game-core/potions.js");

const ROOT=path.resolve(__dirname,"..");
const read=file=>JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference",file),"utf8"));
const files={
  peoples:"peoples.json",cultures:"cultures.json",socialOrigins:"social-origins.json",alignments:"alignments.json",
  ancestries:"ancestries.json",ancestryCompatibility:"ancestry-compatibility.json",
  cultureOriginCompatibility:"culture-origin-compatibility.json",ancestryLevels:"ancestry-levels.json",
  d6Scale:"d6-generation-scale.json",generationMatrix:"generation-matrix.json",skills:"skills.json",
  characteristics:"characteristics.json",formulaConstants:"formula-constants.json",weapons:"weapons.json",
  baseArmors:"base-armors.json",boots:"boots.json",belts:"belts.json",amulets:"amulets.json",capes:"capes.json",
  gloves:"gloves.json",pants:"pants.json",rings:"rings.json",helmets:"helmets.json",itemTiers:"item-tiers.json",
  itemTitles:"item-titles.json",equipmentSlots:"equipment-slots.json",startingEquipmentGeneration:"starting-equipment-generation.json",
  binaryAptitudeGrants:"binary-aptitude-grants.json",alignmentGeneration:"alignment-generation.json",potions:"potions.json",
  poisons:"poisons.json"
};
const reference=Object.fromEntries(Object.entries(files).map(([key,file])=>[key,read(file)]));

// Les données, telles qu'Idan les a données (onglet Potions).
const potions=reference.potions.rows;
const values4=p=>[1,2,3,4].map(t=>p["valeur_t"+t]);
assert.deepEqual(potions.map(p=>[p.code,p.effet,p.cible??null,values4(p),p.tours??null,p.prix_base]),[
  ["healing_potion","soin",null,[5,10,15,20],null,50],
  ["mana_potion","mana",null,[5,10,15,20],null,50],
  ["strength_potion","caracteristique","Force",[30,60,120,250],2,100],
  ["dexterity_potion","caracteristique","Dextérité",[30,60,120,250],2,100],
  ["perception_potion","caracteristique","Perception",[30,60,120,250],2,100],
  ["magic_power_potion","caracteristique","Puissance magique",[30,60,120,250],2,100],
  ["speed_potion","caracteristique","Vitesse",[15,30,60,125],2,100],
  ["fire_resistance_potion","resistance","feu",[25,50,75,100],1,60],
  ["cold_resistance_potion","resistance","froid",[25,50,75,100],1,60],
  ["lightning_resistance_potion","resistance","foudre",[25,50,75,100],1,60],
  ["stone_skin_potion","resistance","tranchant, perforant, contondant",[25,50,75,100],1,100],
  ["teleport_potion","teleportation",null,[3,5,8,12],null,80],
  // Les trois fioles (onglet Poisons) : le poison de poisons.json, au tier de la fiole ; prix de base 100.
  ["paralysing_vial","poison_arme","paralysing",[null,null,null,null],3,100],
  ["mana_drain_vial","poison_arme","mana_drain",[null,null,null,null],3,100],
  ["weakening_vial","poison_arme","weakening",[null,null,null,null],3,100]]);
assert.ok(potions.every(p=>!("degats_poison" in p)),"plus de dégâts fixes : le venin de poisons.json");
// Un nom par tier : Petite, normale, Grande, Énorme (Idan : « oui », pour toutes ; « Fiole paralysante »).
for(const p of potions){
  const rest=p.nom.replace(/^(Potion|Fiole) /,(w,x)=>x.toLowerCase()+" ");
  assert.deepEqual([1,2,3,4].map(t=>p["nom_t"+t]),["Petite "+rest,p.nom,"Grande "+rest,"Énorme "+rest],p.code);
}
assert.deepEqual(potions.slice(-3).map(p=>p.nom),["Fiole paralysante","Fiole démanaïsante","Fiole affaiblissante"]);

// Règles (potions.js) : la ligne par l'objet ou par un nom de tier, l'effet au tier de l'objet, une seule façon de le dire.
const potionRules=createPotionRules({reference});
const fx=(code,tier)=>potionRules.effect({itemType:"potion",templateId:"potion:"+code,name:"?",tier});
assert.equal(potionRules.row("Grande potion de force").code,"strength_potion");
assert.equal(potionRules.row({itemType:"potion",name:"Énorme potion de mana",tier:4}).code,"mana_potion");
assert.deepEqual([fx("healing_potion",1).name,fx("healing_potion",1).value],["Petite potion de soins",5]);
assert.deepEqual([fx("strength_potion",2).name,fx("strength_potion",2).stat,fx("strength_potion",2).value],["Potion de force","Force",60]);
assert.deepEqual(fx("stone_skin_potion",4).types,["tranchant","perforant","contondant"]);
assert.deepEqual([fx("paralysing_vial",3).tier,fx("paralysing_vial",3).name,fx("paralysing_vial",3).poison],
  [3,"Grande fiole paralysante","paralysing"],"la fiole a un tier, comme les potions");
assert.equal(fx("teleport_potion",9).tier,1,"un tier inconnu : le premier");
assert.deepEqual([["healing_potion",1],["mana_potion",3],["strength_potion",2],["speed_potion",1],["magic_power_potion",4],
  ["fire_resistance_potion",2],["lightning_resistance_potion",4],["stone_skin_potion",3],["teleport_potion",2],["weakening_vial",1]]
  .map(([code,t])=>potionRules.text(fx(code,t))),[
  "+5 % des PV max","+15 % du mana max","+60 de Force, 2 tours","+15 de Vitesse, 2 tours","+250 de Puissance magique, 2 tours",
  "Résistance au feu à 50, 1 tour","Résistance à la foudre à 100 (immunité), 1 tour",
  "Tranchant, perforant et contondant à 75, 1 tour","téléportation, 5 cases","arme empoisonnée 3 tours"]);
// Une recrue : n'importe quelle potion, T1 ou T2 (Idan), jamais la fiole.
const picks=new Set(),pickTiers=new Set();
let pseed=3;
const prandom=()=>((pseed=(pseed*16807)%2147483647)/2147483647);
for(let i=0;i<600;i++){ const pick=potionRules.recruitPick(prandom); picks.add(pick.row.code); pickTiers.add(pick.tier); }
assert.equal(picks.size,12);
assert.ok(![...picks].some(code=>code.endsWith("_vial")),"jamais une fiole de poison");
assert.deepEqual([...pickTiers].sort(),[1,2]);

// Génération : 1D6 de chaque au stock de départ, au tier tiré selon la réputation du capitaine (comme les autres
// objets) ; 5 % de chance pour une recrue, dans le premier emplacement de ceinture.
assert.equal(reference.startingEquipmentGeneration.potion_chance,0.05);
let seed=11;
const random=()=>((seed=(seed*16807)%2147483647)/2147483647);
const generator=createGenerator(reference,{random,nameGenerator:(people,id)=>people+" "+id});
const captain=generator.createCaptain({id:1});
const stock=generator.createStartingPotionStock(captain);
for(const p of potions){
  const n=stock.filter(item=>item.templateId==="potion:"+p.code).length;
  assert.ok(n>=1&&n<=6,`${p.nom} : ${n}`);
}
for(const item of stock){
  assert.deepEqual([item.itemType,item.slot,item.category,item.owner,item.qualityCode],["potion",null,"Potion",null,undefined]);
  assert.equal(item.name,potionRules.effect(item).name,"le nom suit le tier");
}
assert.ok(stock.every(item=>item.tier>=1&&item.tier<=4));
assert.equal(new Set(stock.map(item=>item.id)).size,stock.length,"un identifiant par fiole");
let carried=0;
for(let i=0;i<400;i++){
  const m=generator.createMercenary({id:100+i,captain});
  const id=m.equipment.slots.belt_item_1;
  if(!id) continue;
  carried++;
  const item=m.items.find(x=>x.id===id);
  assert.equal(item.itemType,"potion");
  assert.ok([1,2].includes(item.tier)&&!item.templateId.endsWith("_vial"),item.name);
}
assert.ok(carried>5&&carried<45,`environ 5 % à la création : ${carried} / 400`);
// Par son nom (un marchand, un butin) : le tier donne le nom.
assert.equal(generator.createItemByName("potion","Potion de soins",3).name,"Grande potion de soins");
assert.equal(generator.createItemByName("potion","Fiole affaiblissante",3).name,"Grande fiole affaiblissante");

// Campagne : au stock de départ ; une partie commencée avant les reçoit aussi.
const rules=createCampaignRules({generator,tavern:createTavernRules({random:()=>0.999,reference}),reference});
const state=rules.createCampaign({captain,squad:[]});
assert.ok(state.company.stock.some(item=>item.itemType==="potion"));
assert.equal(state.company.startingPotions,true);
const old=rules.createCampaign({captain,squad:[]});
old.company.stock=old.company.stock.filter(item=>item.itemType!=="potion");
delete old.company.startingPotions;
assert.equal(rules.ensureStartingStock(old),true);
assert.equal(old.company.stock.filter(item=>item.itemType==="potion").length>=potions.length,true,"partie commencée avant : les fioles arrivent");

// Échanges : les 4 poches de ceinture ne prennent que des fioles, données et reprises librement (ni jet, ni affinité,
// ni limite par jour, ni historique).
const deals=createEquipmentDeals({reference,random:()=>0.99,affinityRules:{memberAffinity:()=>({total:-100})}});
assert.equal(deals.slotAccepts({},"belt_item_1",{itemType:"potion"}).ok,true);
assert.equal(deals.slotAccepts({},"belt_item_4",{itemType:"potion"}).ok,true);
assert.equal(deals.slotAccepts({},"belt_item_1",{itemType:"ring"}).ok,false);
assert.equal(deals.slotAccepts({},"belt",{itemType:"potion"}).ok,false);
const merc=generator.createMercenary({id:900,captain});
merc.equipment.slots.belt_item_1=null;
merc.items=merc.items.filter(item=>item.itemType!=="potion");
const camp={day:4,company:{captainId:1,roster:[merc],stock:stock.map(item=>({...item}))},expeditions:[]};
assert.equal(deals.canDeal(camp,merc).ok,true,"pas de limite par jour (Idan, 2026-11-04)");
assert.equal(deals.canDeal(camp,merc,"belt_item_2").ok,true,"une fiole non plus");
const heal=camp.company.stock.find(item=>item.templateId==="potion:healing_potion");
const given=deals.propose(camp,{mercenaryId:merc.id,slot:"belt_item_2",stockItemId:heal.id});
assert.deepEqual([given.ok,given.free,given.accepted,given.roll],[true,true,true,null]);
assert.equal(merc.items.find(item=>item.id===merc.equipment.slots.belt_item_2).name,heal.name);
assert.ok(!(merc.history?.log||[]).some(h=>h.kind==="deal"),"pas d'historique pour une fiole");
assert.equal(merc.affinityAcquired,undefined);
const back=deals.propose(camp,{mercenaryId:merc.id,slot:"belt_item_2"});
assert.deepEqual([back.action,back.free,back.accepted],["retirer",true,true]);
assert.equal(merc.equipment.slots.belt_item_2,null);
assert.ok(camp.company.stock.some(item=>item.id===heal.id&&item.owner===null));
assert.deepEqual(deals.compatibleSlots(merc,heal).map(s=>s.slot),["belt_item_1","belt_item_2","belt_item_3","belt_item_4"]);

// Valeur cachée : le prix de base × le multiplicateur du tier (comme les autres objets, 0,6 / 3 / 12 / 62,5 ; le marchand
// vend × 1,5, onglets Potions et Poisons).
const values=createItemValues({reference});
const priced=(code,tier)=>values.value({itemType:"potion",templateId:"potion:"+code,name:"?",tier});
assert.deepEqual([1,2,3,4].map(t=>priced("healing_potion",t)),[30,150,600,3125]);
assert.deepEqual([1,2,3,4].map(t=>priced("strength_potion",t)),[60,300,1200,6250]);
assert.deepEqual([priced("fire_resistance_potion",1),priced("teleport_potion",2)],[36,240]);
assert.deepEqual([1,2,3,4].map(t=>priced("paralysing_vial",t)*1.5),[90,450,1800,9375],"fioles : 90 / 450 / 1 800 / 9 375 PO");

// Carte d'objet : l'effet à son tier.
const cards=createItemCards({reference});
const card=cards.card({itemType:"potion",name:"Grande fiole démanaïsante",tier:3});
assert.deepEqual([card.kind,card.effect,card.turns,card.poison],
  ["potion","poison_arme",3,{code:"mana_drain",stat:"Puissance magique",loss:75,venom:12}]);
const force=cards.card({itemType:"potion",templateId:"potion:strength_potion",name:"Grande potion de force",tier:3});
assert.deepEqual([force.name,force.effect,force.stat,force.value,force.turns],["Grande potion de force","caracteristique","Force",120,2]);
const ui=fs.readFileSync(path.join(ROOT,"prototype-web","item-card-ui.js"),"utf8");
const esc=v=>String(v??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const {renderItemCard}=new Function("game","esc","MercenairesItemCard","equipmentArt","document",ui+"\nreturn {renderItemCard};")(
  {referenceData:reference},esc,{createItemCards},()=>null,undefined);
const drawn=(code,tier)=>renderItemCard({itemType:"potion",templateId:"potion:"+code,name:potionRules.nameOf(potionRules.row(code),tier),tier});
const html=drawn("healing_potion",4);
assert.match(html,/Énorme potion de soins/);
assert.match(html,/\+20 % des PV max/);
assert.match(html,/Action rapide en combat, sur soi/);
assert.match(html,/Usage unique/);
assert.doesNotMatch(html,/T4 ·|T4</,"le joueur ne voit jamais le tier");
assert.match(drawn("strength_potion",2),/<dt>Force<\/dt><dd>\+60<\/dd>.*<dt>Durée<\/dt><dd>2 tours<\/dd>/s);
assert.match(drawn("fire_resistance_potion",1),/<dt>Résistance au feu<\/dt><dd>25<\/dd>.*Quelle que soit l’armure/s);
assert.match(drawn("stone_skin_potion",4),/<dt>Tranchant, perforant et contondant<\/dt><dd>100 \(immunité\)<\/dd>/);
assert.match(drawn("teleport_potion",3),/<dt>Téléportation<\/dt><dd>8 cases<\/dd>.*sans ligne de vue ni attaque d’opportunité/s);
const vial=drawn("paralysing_vial",1);
assert.match(vial,/corps à corps et tir/);
assert.match(vial,/<dt>Vitesse<\/dt><dd>−30 %<\/dd>.*<dt>Venin<\/dt><dd>5 % des PV max par tour<\/dd>/s);
assert.doesNotMatch(vial,/T1/,"le joueur ne voit jamais le tier");

// Écrans : l'onglet des fioles à l'Intendance (son nom vient de la fiche ; Idan, 2026-12-27), la table chargée par le jeu.
assert.match(fs.readFileSync(path.join(ROOT,"prototype-web","quartermaster-ui.js"),"utf8"),/\["potion","flask"\]/);
assert.match(fs.readFileSync(path.join(ROOT,"prototype-web","reference-data.js"),"utf8"),/potions: "potions\.json"/);

// ——— Combat (étape B) : boire ou appliquer sur soi par une action rapide ; la fiole est consommée. ———
{
  const {createCombatEngine}=require("../game-core/combat-engine.js");
  const Progression=require("../game-core/progression.js");
  const MissionEnd=require("../game-core/mission-end.js");
  const Magic=require("../game-core/magic.js");
  require("../game-core/combat-states.js");
  const combatReference={...reference,spells:read("spells.json"),summonArchetypes:read("summon-archetypes.json"),
    combatStates:read("combat-states.json")};
  // Tirages : force (toujours la même valeur) si posé, sinon une suite fixe.
  let fseed=7,force=null;
  Math.random=()=>force!==null?force:((fseed=(fseed*16807)%2147483647)/2147483647);
  const gen=createGenerator(combatReference,{random:Math.random,nameGenerator:(people,id)=>people+" "+id});
  const chief=gen.createCaptain({id:1});
  const element=()=>({textContent:"",innerHTML:"",disabled:false,dataset:{},style:{},parentElement:{clientWidth:900},
    classList:{add(){},remove(){},toggle(){}},addEventListener(){},close(){}});
  const elements={};
  const $=id=>elements[id]||(elements[id]=element());
  const game={campaign:null,captain:chief,referenceData:combatReference};
  const engine=createCombatEngine(combatReference,{onAttack:Progression.recordAttack});
  const source=fs.readFileSync(path.join(ROOT,"prototype-web","mission.js"),"utf8");
  const api=new Function("game","$","esc","fmt","renderAvatar","combatEngine","MercenairesProgression","MercenairesMissionEnd","MercenairesMagic",
    source+"\nreturn {makeMissionUnit,sortMissionInitiative,selectNextMissionPlayer,resetMissionActivation,renderMissionSpellBar,"
    +"useMissionPotion,missionBeltPotions,missionAiPotion,missionAiCoat,missionMagic,onMissionAttack,missionTeleportCells,"
    +"clickMissionPotion,targetableMissionCells,missionRangeCells,handleMissionHexClick,missionStateTags,missionPoisonText};")
    .call(null,game,$,v=>String(v??""),v=>String(Math.round(Number(v)||0)),()=>"",()=>engine,Progression,MissionEnd,Magic);
  const squad=[2,3].map(id=>gen.createMercenary({id,captain:chief}));
  const foes=[5,6].map(id=>gen.createMercenary({id,captain:chief}));
  for(const c of [...squad,...foes]){ c.spells=[]; for(const slot of ["belt_item_1","belt_item_2","belt_item_3","belt_item_4"]) c.equipment.slots[slot]=null; c.items=c.items.filter(i=>i.itemType!=="potion"); }
  const players=squad.map((c,i)=>api.makeMissionUnit(c,"player",i)),enemies=foes.map((c,i)=>api.makeMissionUnit(c,"enemy",i));
  game.mission={engine,endRules:MissionEnd.createMissionEndRules({reference:combatReference}),progression:Progression.createProgressionRules({reference:combatReference}),
    players,enemies,playerOrder:api.sortMissionInitiative(players,engine),enemyOrder:api.sortMissionInitiative(enemies,engine),
    activeUnit:null,phase:"player",turn:1,mode:null,log:[],over:false,winner:null,aftermath:null};
  api.selectNextMissionPlayer();
  const m=game.mission,u=m.activeUnit,c=u.character;
  const logged=re=>m.log.some(x=>re.test(x.message));
  const give=(name,slot,tier=1,who=c)=>{ const item={...gen.potionItem(who,potions.find(p=>p.nom===name),tier),owner:who.id,slot}; who.items.push(item); who.equipment.slots[slot]=item.id; return item; };

  // Énorme potion de soins : +20 % des PV max (arrondi au supérieur), action rapide, consommée.
  const heal=give("Potion de soins","belt_item_1",4);
  give("Potion de soins","belt_item_3",4);
  give("Potion de soins","belt_item_2",1);
  u.hp=10;
  const bar=api.renderMissionSpellBar(u);
  assert.match(bar,/data-potion="belt_item_1"[^>]*>.*Énorme potion de soins ×2<small>rapide · \+20 % des PV max<\/small>/,"une ligne par potion et par tier, avec le nombre");
  assert.match(bar,/data-potion="belt_item_2"[^>]*>.*Petite potion de soins<small>rapide · \+5 % des PV max<\/small>/);
  assert.equal(api.useMissionPotion(u,"belt_item_2"),true);
  assert.equal(u.hp,10+Math.ceil(u.pvMax*0.05-1e-9),"une petite : 5 %");
  u.quickAvailable=true;
  u.hp=10;
  assert.equal(api.useMissionPotion(u,"belt_item_1"),true);
  assert.equal(u.hp,10+Math.ceil(u.pvMax*0.2));
  assert.equal(u.quickAvailable,false);
  assert.ok(!c.items.includes(heal)&&c.equipment.slots.belt_item_1===null,"la fiole quitte la ceinture");
  assert.ok(logged(/boit une énorme potion de soins : \+\d+ PV/));
  assert.equal(api.useMissionPotion(u,"belt_item_3"),false,"une action rapide par activation");
  assert.match(api.renderMissionSpellBar(u),/data-potion="belt_item_3"[^>]*disabled/);
  // Flétri : aucun soin ; PV au maximum : rien à soigner.
  u.quickAvailable=true;
  u.withered={turns:2};
  assert.equal(api.useMissionPotion(u,"belt_item_3"),false);
  u.withered=null;
  u.hp=u.pvMax;
  assert.equal(api.useMissionPotion(u,"belt_item_3"),false);

  // Énorme potion de mana : +20 % du mana max.
  const magic=api.missionMagic(),max=magic.manaMax(u);
  give("Potion de mana","belt_item_2",4);
  c.mana=0;
  assert.equal(api.useMissionPotion(u,"belt_item_2"),true);
  assert.equal(c.mana,Math.min(max,Math.ceil(max*0.2)));
  assert.ok(logged(/boit une énorme potion de mana : \+\d+ mana/));

  // Potion de force : +60 de Force (tier 2), pour cette activation et la suivante ; elle s'ajoute à un sort du même
  // effet (Idan, 2027-01-01 : « potions+ sort ok ») ; le journal la nomme quand l'effet prend fin.
  u.quickAvailable=true;
  const strength=engine.statWithGear(u,"Force");
  u.statBuffs={strength:{stats:["Force"],value:20,unit:"points",turns:0,silent:true}};
  give("Potion de force","belt_item_1",2);
  assert.match(api.renderMissionSpellBar(u),/Potion de force<small>rapide · \+60 de Force, 2 tours<\/small>/);
  assert.equal(api.useMissionPotion(u,"belt_item_1"),true);
  assert.deepEqual(u.statBuffs["potion:strength_potion"],{stats:["Force"],value:60,unit:"points",turns:1,label:"Potion de force"});
  assert.equal(engine.statWithGear(u,"Force"),strength+20+60,"potion + sort");
  assert.ok(logged(/boit une potion de force : \+60 de Force, pour cette activation et la suivante\./));
  assert.match(api.missionStateTags(u).join(" | "),/Potion de force/);
  api.resetMissionActivation(u);
  assert.equal(engine.statWithGear(u,"Force"),strength+60,"le sort (1 tour) est fini, la potion dure encore");
  api.resetMissionActivation(u);
  assert.equal(engine.statWithGear(u,"Force"),strength);
  assert.ok(logged(/^Potion de force : l’effet prend fin pour /));
  // Vitesse : les points de la potion.
  u.quickAvailable=true;
  const speed=engine.statWithGear(u,"Vitesse");
  give("Potion de vitesse","belt_item_1",1);
  assert.equal(api.useMissionPotion(u,"belt_item_1"),true);
  assert.equal(engine.statWithGear(u,"Vitesse"),speed+15);
  delete u.statBuffs["potion:speed_potion"];

  // Résistances (Idan : « Ça monte jusqu'à 25 / 50 / 75 / 100 […] peu importe l'armure ») : la résistance vaut au moins
  // la valeur de la potion, jusqu'à sa prochaine activation ; 100 : immunité.
  u.quickAvailable=true;
  const fire=engine.typeResistance(u,"feu").total;
  give("Potion de résistance au feu","belt_item_1",2);
  assert.equal(api.useMissionPotion(u,"belt_item_1"),true);
  assert.equal(engine.typeResistance(u,"feu").total,Math.max(fire,50));
  assert.ok(logged(/boit une potion de résistance au feu : résistance au feu à 50, jusqu’à sa prochaine activation\./));
  const armored=engine.typeResistance(u,"feu",{armorFactor:0}).total;
  assert.ok(armored>=50,"quelle que soit l'armure");
  u.resistanceFloor.feu.value=Math.max(0,fire-5);
  assert.equal(engine.typeResistance(u,"feu").total,fire,"jamais moins que la sienne");
  u.resistanceFloor.feu.value=50;
  api.resetMissionActivation(u);
  assert.equal(engine.typeResistance(u,"feu").total,fire);
  assert.ok(logged(/^Potion de résistance au feu : l’effet prend fin pour /));
  // Peau de pierre : les trois résistances physiques, un seul effet ; Énorme : immunité.
  u.quickAvailable=true;
  give("Potion de peau de pierre","belt_item_1",4);
  assert.equal(api.useMissionPotion(u,"belt_item_1"),true);
  for(const type of ["tranchant","perforant","contondant"]) assert.equal(engine.typeResistance(u,type).applied,100,type);
  assert.ok(engine.typeResistance(u,"tranchant").applied>=engine.RESIST.immunity,"immunisé");
  assert.ok(logged(/tranchant, perforant et contondant à 100 \(immunité\)/));
  assert.match(api.missionStateTags(u).join(" | "),/Énorme potion de peau de pierre/);
  const endings=m.log.length;
  api.resetMissionActivation(u);
  assert.equal(m.log.slice(endings).filter(x=>/peau de pierre : l’effet prend fin/.test(x.message)).length,1,"un seul message");
  assert.deepEqual(u.resistanceFloor,{});

  // Téléportation (Idan : « sans ldv. Libre. Pas de restriction et pas d'attaque d'opportunités ») : le bouton choisit la
  // case (un second clic annule) ; toute case libre à portée, sans chemin ; ni attaque d'opportunité ni sentinelle.
  u.quickAvailable=true;
  const [foeA,foeB]=enemies;
  u.q=4;u.r=4;foeA.q=5;foeA.r=4;foeA.alive=true;foeA.hp=foeA.pvMax;foeB.q=7;foeB.r=4;
  const ally=players.find(x=>x!==u);ally.q=0;ally.r=0;
  const hpBefore=u.hp;
  give("Potion de téléportation","belt_item_1",1);
  assert.match(api.renderMissionSpellBar(u),/Petite potion de téléportation<small>rapide · téléportation, 3 cases<\/small>/);
  const cells=api.missionTeleportCells(u,3);
  assert.ok(cells.length>0&&cells.every(x=>engine.axialDistance(u,x)<=3));
  assert.ok(!cells.some(x=>x.q===foeB.q&&x.r===foeB.r),"pas sur un autre");
  assert.equal(api.clickMissionPotion("belt_item_1"),false,"le bouton choisit le mode");
  assert.equal(m.mode,"teleport:belt_item_1");
  assert.equal(api.targetableMissionCells().size,cells.length);
  assert.ok(api.missionRangeCells().size>=cells.length);
  api.clickMissionPotion("belt_item_1");
  assert.equal(m.mode,null,"un second clic annule");
  api.clickMissionPotion("belt_item_1");
  api.handleMissionHexClick(foeB.q,foeB.r);
  assert.deepEqual([u.q,u.r],[4,4],"une case prise : rien");
  const far=cells.find(x=>engine.axialDistance(u,x)===3&&engine.axialDistance(x,foeA)>1);
  assert.equal(api.useMissionPotion(u,"belt_item_1",{q:u.q+9,r:u.r}),false,"hors de portée");
  api.handleMissionHexClick(far.q,far.r);
  assert.deepEqual([u.q,u.r],[far.q,far.r]);
  assert.deepEqual([u.hp,foeA.hp,m.mode,u.quickAvailable],[hpBefore,foeA.pvMax,null,false],"sans attaque d'opportunité");
  assert.ok(logged(/boit une petite potion de téléportation et réapparaît 3 cases plus loin\./));
  assert.ok(!api.missionBeltPotions(u).some(p=>p.potion.effet==="teleportation"),"consommée");

  // Fiole de poison (ici affaiblissante) : il faut l'aptitude Empoisonnement des armes (Idan, 2026-11-03 : « Seul ceux qui ont la compétence
  // peuvent empoisonner leur arme en utilisant une potion »).
  u.quickAvailable=true;
  // Une arme qui s'empoisonne (une dague), en main.
  const dagger={...gen.createItemByName("weapon","Dague",1),owner:c.id};
  c.items.push(dagger);
  c.equipment.slots["weapon_set_"+u.activeSet+"_main"]=dagger.id;
  u.attackHand=null;
  give("Fiole affaiblissante","belt_item_4",2);
  delete c.skills.martial["Empoisonnement des armes"];
  assert.equal(engine.canPoisonWeapon(u),false);
  assert.equal(api.useMissionPotion(u,"belt_item_4"),false,"sans l'aptitude, pas de fiole");
  assert.match(api.renderMissionSpellBar(u),/data-potion="belt_item_4" data-bulle-titre="Fiole affaiblissante" data-bulle="[^"]*\nIl ne sait pas empoisonner une arme\." disabled>/);
  c.skills.martial["Empoisonnement des armes"]=true;
  // L'arme active est enduite le tour où on l'applique et les deux suivants.
  const weapon=engine.activeWeaponItem(u);
  assert.equal(api.useMissionPotion(u,"belt_item_4"),true);
  assert.deepEqual(u.weaponPoison,{turns:2,code:"weakening",tier:2,itemId:weapon.id,weapon:weapon.name});
  assert.ok(logged(/enduit son arme \([^)]+\) d’une fiole affaiblissante : 3 tours/));
  // Chaque coup qui blesse empoisonne : tous les jets à 2 (touche, blesse).
  const foe=enemies[0];
  foe.hp=foe.pvMax;
  force=0.01;
  const mode=engine.isRangedWeapon(engine.weaponTemplate(weapon))?"ranged":"melee";
  const strike=engine.resolveAttack(u,foe,{mode,distance:mode==="ranged"?2:1});
  force=null;
  assert.equal(strike.wound,true);
  assert.deepEqual(strike.poisons,[{code:"weakening",tier:2,loss:50,venom:8,turns:3}]);
  api.onMissionAttack(u,foe,{},strike);
  assert.deepEqual(foe.poisoned.weakening,{tier:2,loss:50,venom:8,turns:3,source:u.id});
  // Dit au joueur : la perte réelle (50 % × (1 − protection)), jamais le tier.
  const lost=Math.round(50*(1-engine.poisonProtection(foe)/100));
  assert.match(api.missionPoisonText(foe,"weakening"),new RegExp("est empoisonnée? \\(affaiblissant\\) : −"+lost+" % de Force, 3 tours\\.$"));
  // L'autre set (ou une autre arme) n'est pas enduit.
  const coat=u.weaponPoison;
  u.weaponPoison={...coat,itemId:"autre"};
  force=0.01;
  assert.equal(engine.resolveAttack(u,foe,{mode,distance:mode==="ranged"?2:1}).poisons,undefined);
  force=null;
  u.weaponPoison=coat;
  // Au tir aussi (Idan : « oui ») : un archer enduit.
  const archer=api.makeMissionUnit(gen.createMercenary({id:40,captain:chief}),"player",2);
  const bow={...gen.potionItem(archer.character,{nom:"Arc",code:"bow"}),itemType:"weapon",name:"Arc",combatFamily:"ranged"};
  archer.character.items.push(bow);
  archer.character.equipment.slots.weapon_set_1_main=bow.id;
  archer.character.equipment.slots.weapon_set_1_off=null;
  archer.weaponPoison={turns:2,code:"paralysing",tier:1,itemId:bow.id,weapon:"Arc"};
  archer.q=foe.q-3;archer.r=foe.r;
  foe.hp=foe.pvMax=999; // la cible survit au tir : le poison ne s'applique qu'à un blessé encore debout
  force=0.01;
  const shot=engine.resolveAttack(archer,foe,{mode:"ranged",distance:3});
  force=null;
  assert.equal(shot.ok,true,shot.reason);
  assert.deepEqual(shot.poisons.map(p=>p.code),["paralysing"],"une flèche enduite empoisonne");
  // Fin : deux activations encore, puis le poison sèche.
  api.resetMissionActivation(u); assert.equal(u.weaponPoison.turns,1);
  api.resetMissionActivation(u); assert.equal(u.weaponPoison.turns,0);
  api.resetMissionActivation(u); assert.equal(u.weaponPoison,null);
  assert.ok(logged(/Le poison a séché sur l’arme de /));

  // IA et combat automatique : potion de soins sous 30 % des PV ; potion de mana sans mana pour un sort ; fiole avant de frapper.
  const ai=players[1],ac=ai.character;
  const aiGive=(name,slot,tier=2)=>give(name,slot,tier,ac);
  aiGive("Potion de soins","belt_item_1");aiGive("Potion de mana","belt_item_2");aiGive("Fiole paralysante","belt_item_3");
  ai.quickAvailable=true;
  ai.hp=Math.floor(ai.pvMax*0.5);
  api.missionAiPotion(ai);
  assert.equal(api.missionBeltPotions(ai).length,3,"à 50 % des PV : rien");
  ai.hp=Math.floor(ai.pvMax*0.2);
  api.missionAiPotion(ai);
  assert.equal(ai.quickAvailable,false);
  assert.ok(!api.missionBeltPotions(ai).some(p=>p.potion.effet==="soin"),"sous 30 % : la potion de soins");
  ai.quickAvailable=true;
  ac.spells=[{code:"quick_heal",name:"Soin rapide",school:"Vie",mastery:10}];
  ac.mana=0;
  api.missionAiPotion(ai);
  assert.ok(!api.missionBeltPotions(ai).some(p=>p.potion.effet==="mana"),"plus de mana pour un sort : la potion de mana");
  ai.quickAvailable=true;
  api.missionAiCoat(ai);
  assert.ok(ai.weaponPoison,"au premier contact : l'arme enduite");
  assert.equal(api.missionBeltPotions(ai).length,0);
}

console.log("Potions et fioles : données, tiers, génération, stock, échanges libres, valeur, carte, combat (soins, mana, caractéristiques, résistances, téléportation, arme empoisonnée), IA — OK");
