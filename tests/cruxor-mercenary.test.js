"use strict";

// Cruxor Limortel reste comme mercenaire (Idan, 2026-12-24 : « si on le retire de l'intendance, on le garde comme
// mercenaire ! On lui fait une fiche de soldat tres mauvais. Il coute 10 Po de salaire. Il a juste une particularité : il
// réussit tous ces jets de morts en mission ! Mais il est blessé deux fois plus longtemps que les autres ! »). Ses choix :
// Humain des Cités libres, Érudit ; la moitié d'une recrue ; il reste même si le dortoir est plein ; relevé en zombie, il
// survit quand même.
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

// Les données.
const D=reference.oldSteward,M=D.mercenaire;
assert.deepEqual([M.peuple,M.culture,M.origine,M.alignement],["Humain","Cités libres","Érudit","Loyal neutre"]);
assert.deepEqual([M.part_des_valeurs,M.salaire,M.prime,M.jets_de_mort_reussis,M.facteur_blessure],[0.5,10,0,true,2]);
// En guerrier (Idan, 2026-12-24 : « L'avatar de Cruxor en guerrier ! ») : le carré et le 9:16 ; l'intendant garde le sien.
assert.deepEqual([M.portrait,M.plein_pied],["/assets/intendance/cruxor-guerrier.webp","/assets/intendance/cruxor-guerrier-pied.webp"]);
for(const file of [M.portrait,M.plein_pied]) assert.ok(fs.existsSync(path.join(ROOT,"prototype-web",file)),file);
for(const file of ["cruxor-guerrier.jpg","cruxor-guerrier-pied.jpg"]) assert.ok(fs.existsSync(path.join(ROOT,"assets-src","intendance",file)),"master "+file);
assert.equal(D.portrait,"assets/intendance/cruxor.webp");
assert.equal(D.talk.farewell.length,3);
assert.ok(D.talk.farewell.every(line=>!/Taverne/.test(line)),"ses adieux ne l'envoient plus à la Taverne");

let seed=21;
const random=()=>((seed=(seed*16807)%2147483647)/2147483647);
const base=R("mercenary-generator.js").createGenerator(reference,{random,nameGenerator:(people,id)=>people+" "+id});
// Ce que le générateur tire, avant qu'on divise.
let drawn=null;
const generator={...base,createMercenary:options=>{ const m=base.createMercenary(options); if(options.forcedOrigin) drawn=JSON.parse(JSON.stringify(m)); return m; }};
const rules=R("campaign.js").createCampaignRules({generator,tavern:R("tavern.js").createTavernRules({random:()=>0.999,reference}),reference});
const steward=R("steward.js").createStewardRules({reference,random:()=>0});
const captain=base.createCaptain({id:1});
const state=rules.createCampaign({captain,squad:[2,3,4].map(id=>base.createMercenary({id,captain}))});

// Le dortoir plein : il reste quand même.
state.company.camp.dormitoryCapacity=rules.dormitoryUsed(state);
const sizeBefore=state.company.roster.length;
const intendant=state.company.roster.find(m=>m.id!==captain.id);
const offer=steward.offer(state,intendant.id);
assert.equal(offer.oldRetired,true,"il quitte le poste");
const cruxor=rules.enlistOldSteward(state);
assert.ok(cruxor,"il rejoint la compagnie");
assert.equal(state.company.roster.length,sizeBefore+1);
assert.ok(rules.dormitoryUsed(state)>state.company.camp.dormitoryCapacity,"même si le dortoir déborde");
assert.equal(state.company.oldSteward.memberId,cruxor.id);
assert.equal(rules.enlistOldSteward(state),null,"une seule fois");

// Son identité.
assert.deepEqual([cruxor.name,cruxor.firstName,cruxor.familyName,cruxor.sex,cruxor.unique],["Cruxor Limortel","Cruxor","Limortel","M","cruxor"]);
assert.deepEqual([cruxor.people,cruxor.culture,cruxor.origin,cruxor.alignment,cruxor.ascendance],["Humain","Cités libres","Érudit","Loyal neutre",null]);
assert.deepEqual(cruxor.avatar,{id:"cruxor",portrait:"/assets/intendance/cruxor-guerrier.webp",full:"/assets/intendance/cruxor-guerrier-pied.webp"});
assert.equal(cruxor.biography,null);
assert.equal(cruxor.naming,undefined,"son nom ne se réaccorde pas");
// Son titre (Idan, 2026-12-24 : « L'immortel, quoi d'autre ? (ça fera une répétition, ça m'amuse ! :) ») et son équipement
// (« une armure lourde, un pavois et une épée courte, le tout en T3 ! » ; l'Armure de plates).
assert.equal(M.titre,"L’immortel");
assert.equal(cruxor.fixedTitle,"L’immortel");
assert.match(read("prototype-web/ui.js"),/  if\(c\?\.fixedTitle\) return \{name:c\.fixedTitle,lines:\[\]\};\n  if\(tags\.length===1\)/,"le même titre partout");
const worn=Object.entries(cruxor.equipment.slots).filter(([,id])=>id!=null).map(([slot,id])=>{
  const item=cruxor.items.find(i=>i.id===id); return [slot,item.name,item.tier,item.owner];
});
assert.deepEqual(worn,[["armor","Armure de plates",3,cruxor.id],["weapon_set_1_main","Épée courte",3,cruxor.id],["weapon_set_1_off","Pavois",3,cruxor.id]]);
assert.equal(cruxor.items.length,3,"rien d'autre");
assert.equal(cruxor.equipment.armorClass,"Lourde");
assert.ok(cruxor.items.every(i=>i.id.startsWith("item-"+cruxor.id+"-")));

// La moitié d'une recrue ; ses 30 d'Intendance.
for(const [k,v] of Object.entries(drawn.stats)) assert.equal(cruxor.stats[k],Math.max(1,Math.round(v/2)),k);
for(const [group,skills] of Object.entries(drawn.skills)) for(const [k,v] of Object.entries(skills)){
  if(group==="camp"&&k==="Intendance") continue;
  assert.equal(cruxor.skills[group][k],Math.round(v/2),group+" "+k);
}
for(const [k,v] of Object.entries(drawn.resistances)) assert.equal(cruxor.resistances[k],Math.round(v/2),k);
assert.equal(cruxor.skills.camp.Intendance,30);
assert.equal(cruxor.pvMax,Math.ceil(3*(cruxor.stats.Constitution+0.2*cruxor.stats.Endurance+0.1*cruxor.stats["Volonté"])));
assert.equal(cruxor.pv,cruxor.pvMax);
assert.ok(cruxor.reputation<drawn.reputation,"sa réputation suit ses valeurs");

// 10 PO, jamais renégociés ; disponible tout de suite.
assert.deepEqual(cruxor.contract,{dailySalary:10,missionBonus:0,signedDay:state.day,joinDay:state.day,fixedSalary:true});
assert.match(read("game-core/salary-review.js"),/\|\|m\.contract\?\.fixedSalary\) continue;/);

// Il reste lui-même : sauvegarde, avatars et biographies complétés au chargement.
const restored=R("campaign.js").restoreCampaign(R("campaign.js").serializeCampaign(state)).state;
const again=restored.company.roster.find(m=>m.id===cruxor.id);
assert.deepEqual([again.unique,again.deathProof,again.woundFactor,again.avatar.id],["cruxor",true,2,"cruxor"]);
rules.ensureAvatars?.(restored);
rules.ensureBiographies?.(restored);
assert.deepEqual([again.avatar.portrait,again.biography],["/assets/intendance/cruxor-guerrier.webp",null]);

// En mission : ses jets de mort sont réussis, même relevé en zombie ; ses blessures durent deux fois plus.
const end=R("mission-end.js").createMissionEndRules({reference,random:()=>0});
const fall={id:9,name:"Cruxor Limortel",hp:-60,pvMax:60,damageTaken:120,stats:{Endurance:10,"Volonté":10}};
assert.equal(end.resolveMissionEnd([fall]).results[0].dead,true,"un autre meurt");
const saved=end.resolveMissionEnd([{...fall,deathProof:true,woundFactor:2}]).results[0];
assert.deepEqual([saved.dead,saved.wounded,saved.outcome,saved.death.deathProof],[false,true,"wounded",true]);
const plain=end.resolveMissionEnd([{...fall,hp:5}]).results[0],twice=end.resolveMissionEnd([{...fall,hp:5,woundFactor:2}]).results[0];
assert.equal(twice.woundDays,plain.woundDays*2,"deux fois plus longtemps");
const zombie=end.resolveMissionEnd([{...fall,raised:true,deathProof:true,woundFactor:2}]).results[0];
assert.deepEqual([zombie.dead,zombie.wounded,zombie.death.raised],[false,true,true],"il survit quand même");
assert.equal(end.resolveMissionEnd([{...fall,raised:true}]).results[0].dead,true,"un autre relevé meurt");

// Branché : la fin de mission lit ses particularités ; l'Intendance le fait rester.
const mission=read("prototype-web/mission.js");
assert.match(mission,/deathProof:Boolean\(u\.character\.deathProof\),woundFactor:Number\(u\.character\.woundFactor\)\|\|1/);
const ui=read("prototype-web/steward-ui.js");
assert.match(ui,/if\(result\.oldRetired&&typeof campaignRules==="function"\) result\.oldMember=campaignRules\(\)\.enlistOldSteward\?\.\(game\.campaign\)\|\|null;/);
assert.match(ui,/quitte l’Intendance et reste dans la compagnie, comme mercenaire\./);

console.log("Cruxor Limortel : mercenaire quand on le remplace, la moitié d'une recrue, 10 PO, jets de mort réussis, blessures × 2 — OK");
