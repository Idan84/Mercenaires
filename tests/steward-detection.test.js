"use strict";

// L'intendant (Idan, 2027-01-01 : « Celui qui a le poste d'intendant gagne une compétence : Détection des objets : Chaque
// objet du coffre a son niveau d'intendance / 10 % de chance de gagner un tier (sauf s'il n'existe pas de tier supérieur
// pour cet objet). Il gagne 5xp d'intendance par jour ») ; la Détection, s'il est de la mission (Idan, 2027-01-02).
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");

const ROOT=path.resolve(__dirname,"..");
const read=file=>fs.readFileSync(path.join(ROOT,file),"utf8");
const source=read("prototype-web/reference-data.js");
const block=source.slice(source.indexOf("REFERENCE_FILES"),source.indexOf("};",source.indexOf("REFERENCE_FILES")));
const files=Object.fromEntries([...block.matchAll(/^\s*(\w+):\s*"([\w.-]+\.json)"/gm)].map(m=>[m[1],m[2]]));
const reference=Object.fromEntries(Object.entries(files).map(([key,file])=>[key,JSON.parse(read("data/reference/"+file))]));
const R=file=>require(path.join(ROOT,"game-core",file));
const constant=code=>reference.formulaConstants.rows.find(r=>r.code===code)?.valeur;

// Les constantes.
assert.deepEqual([constant("steward.detection.divisor"),constant("steward.xp.per_day")],[10,5]);

// Un tier au-dessus : un équipement à tier sous le plus haut tier connu (T4 aujourd'hui, le T5 viendra).
const ItemValue=R("item-value.js");
const values=ItemValue.createItemValues({reference});
assert.equal(ItemValue.maxTier(reference),4);
assert.equal(values.maxTier(),4);
let seed=21;
const random=()=>((seed=(seed*16807)%2147483647)/2147483647);
const generator=R("mercenary-generator.js").createGenerator(reference,{random,nameGenerator:(people,id)=>people+" "+id});
const weapon=tier=>generator.createItemByName("weapon","Arc",tier);
assert.deepEqual([1,2,3,4].map(t=>values.hasTierAbove(weapon(t))),[true,true,true,false]);
const manual=generator.createItemByName("manual",reference.spells.rows[0].code);
assert.equal(values.hasTierAbove(manual),false,"un manuel n'a pas de tier");
assert.equal(values.hasTierAbove({...weapon(1),name:"Arme inconnue"}),false,"un modèle inconnu");
// lumber.js lit le même plus haut tier.
assert.match(read("game-core/lumber.js"),/const MAX_TIER=\(globalThis\.MercenairesItemValue\|\|require\("\.\/item-value\.js"\)\)\.maxTier\(reference\);/);

// Une compagnie : Cruxor est l'intendant dès le jour 1.
const rules=R("campaign.js").createCampaignRules({generator,tavern:R("tavern.js").createTavernRules({random:()=>0.999,reference}),reference,
  progression:R("progression.js").createProgressionRules({reference})});
const captain=generator.createCaptain({id:1});
const state=rules.createCampaign({captain,squad:[2,3].map(id=>generator.createMercenary({id,captain}))});
const cruxor=state.company.roster.find(m=>m.unique==="cruxor");
assert.equal(state.company.intendantId,cruxor.id);

// 5 XP d'Intendance chaque matin, notées « Travail » ; blessé, rien (un officier blessé n'apporte plus son poste).
const xpOf=m=>Number(m.xp?.skills?.camp?.Intendance);
rules.advanceTime(state,1);
const xp1=xpOf(cruxor);
rules.advanceTime(state,1);
assert.ok(Math.abs(xpOf(cruxor)-xp1-5)<1e-9,"5 XP d'Intendance par jour");
cruxor.recovery={kind:"wounded",daysLeft:5,sinceDay:state.day};
rules.advanceTime(state,1);
assert.ok(Math.abs(xpOf(cruxor)-xp1-5)<1e-9,"blessé : pas d'XP de son poste");
delete cruxor.recovery;

// Le retour d'une escouade : le coffre (pas le butin des morts) passe devant l'intendant, s'il en revient.
function bringBack(intendance,withSteward=true){
  cruxor.skills.camp.Intendance=intendance;
  const id="x"+state.day;
  state.expeditions=state.expeditions||[];
  state.expeditions.push({id,offer:{id,distance:1},memberIds:withSteward?[2,cruxor.id]:[2],sent:withSteward?2:1,status:"arrived"});
  const chest=[weapon(1),weapon(3),weapon(4),generator.createItemByName("manual",reference.spells.rows[0].code)];
  const loot=[{...weapon(1),id:"loot-"+id}];
  rules.completeExpeditionCombat(state,id,{result:{victory:true,reward:0,chestGold:0,loot,chestItems:chest,renown:0}});
  const returned=rules.advanceTime(state,1).flatMap(r=>r.expeditions.returned);
  const stock=state.company.stock;
  return {report:returned[0],tiers:chest.map(it=>stock.find(s=>s.id===it.id)?.tier??null),loot:stock.find(s=>s.id===loot[0].id).tier};
}
// Intendance 0 : rien ; Intendance 1 000 (100 %) : chaque objet qui a un tier au-dessus en gagne un.
const none=bringBack(0);
assert.deepEqual([none.tiers,none.loot,none.report.detected.length],[[1,3,4,manual.tier??null],1,0]);
const all=bringBack(1000);
assert.deepEqual([all.tiers,all.loot,all.report.detected.length],[[2,4,4,manual.tier??null],1,2],"T1 → T2, T3 → T4 ; le T4 et le manuel restent ; pas le butin");
// Resté au camp, il ne repère rien (Idan, 2027-01-02 : « c'est seulement s'il fait partie de la mission »).
const home=bringBack(1000,false);
assert.deepEqual([home.tiers,home.report.detected.length],[[1,3,4,manual.tier??null],0]);

console.log("steward-detection: ok");
