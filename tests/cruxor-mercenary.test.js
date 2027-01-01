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
assert.deepEqual([M.part_des_valeurs,M.salaire,M.prime,M.part_du_butin,M.aptitudes],[0.5,10,0,1,["Immortel"]]);
// L'aptitude Immortel (Idan, 2026-12-24 : « On crée un tag lié à une compétence Immortel. On ajoute cette compétence chez
// Cruxor et le tag qui va avec. Ca permettra de réutiliser ça pour des personnages spéciaux de campagne ») : jamais tirée.
const skill=reference.skills.rows.find(r=>r.nom==="Immortel");
assert.deepEqual([skill.domaine,skill.niveau,skill.type_de_valeur,skill.mode],["Physiologie","Aptitude","Binaire","Passive"]);
assert.equal(reference.binaryAptitudeGrants.rows.find(r=>r.aptitude==="Immortel").mode,"disabled");
assert.equal(reference.formulaConstants.rows.find(r=>r.code==="aptitude.immortel.wound_factor").valeur,2);
const workshop=reference.tagWorkshop;
assert.deepEqual(workshop.tests.find(t=>t.id==="t-immortel")?.non,["immortel"]);
const tag=workshop.tags.find(t=>t.id==="immortel");
assert.deepEqual([tag.nom,tag.titre,tag.parents],["Immortel","L’immortel",["ce-qu-il-est"]]);
assert.match(read("game-core/tag-engine.js"),/put\("capacite\.immortel","Immortel","Capacités","oui\/non",c\.skills\?\.physiology\?\.Immortel===true\);/);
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

// Dès le jour 1 (Idan, 2027-01-01 : « L'intendant est un officier et cruxor rejoint toutes les compagnies dès le jour 1 !
// Salaire à 10 PO et 1% ! ») : mercenaire et intendant ; l'ancien intendant hors compagnie n'apparaît plus.
const cruxor=state.company.roster.find(m=>m.unique==="cruxor");
assert.ok(cruxor,"il est dans la compagnie");
assert.equal(state.company.roster.length,5,"le capitaine, les trois recrues et lui");
assert.deepEqual([state.company.intendantId,state.company.intendantSince],[cruxor.id,1],"intendant dès le jour 1");
assert.deepEqual([steward.oldSteward.present(state),steward.personOf(state)],[false,cruxor]);
assert.deepEqual([state.company.oldSteward.memberId,state.company.oldSteward.retiredDay],[cruxor.id,1]);
assert.equal(rules.enlistOldSteward(state),null,"une seule fois");
assert.deepEqual(cruxor.history.log.find(e=>e.kind==="joined"),{day:1,kind:"joined",initial:true,oldSteward:true});
// Un officier : il mène une mission (chef de mission).
assert.equal(rules.canLead(state,cruxor),true);
// Remplacé, il reste comme mercenaire, sans poste.
const intendant=state.company.roster.find(m=>m.id!==captain.id&&m!==cruxor);
assert.equal(steward.offer(state,intendant.id).reason,"La compagnie a déjà un intendant.");
assert.equal(steward.recall(state).ok,true);
assert.deepEqual([steward.offer(state,intendant.id).ok,state.company.intendantId],[true,intendant.id]);
assert.ok(state.company.roster.includes(cruxor),"il reste");
assert.equal(rules.canLead(state,cruxor),false,"sans poste, il ne mène plus");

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
  if(typeof v==="boolean"){ assert.strictEqual(cruxor.skills[group][k],k==="Immortel"?true:v,group+" "+k); continue; }
  assert.equal(cruxor.skills[group][k],Math.round(v/2),group+" "+k);
}
for(const [k,v] of Object.entries(drawn.resistances)) assert.equal(cruxor.resistances[k],Math.round(v/2),k);
assert.equal(cruxor.skills.camp.Intendance,30);
assert.equal(cruxor.pvMax,Math.ceil(3*(cruxor.stats.Constitution+0.2*cruxor.stats.Endurance+0.1*cruxor.stats["Volonté"])));
assert.equal(cruxor.pv,cruxor.pvMax);
assert.ok(cruxor.reputation<drawn.reputation,"sa réputation suit ses valeurs");

// 10 PO, jamais renégociés ; disponible tout de suite.
assert.deepEqual(cruxor.contract,{dailySalary:10,missionBonus:0,missionShare:1,signedDay:1,joinDay:1,fixedSalary:true});
assert.match(read("game-core/salary-review.js"),/\|\|m\.contract\?\.fixedSalary\) continue;/);

// Il reste lui-même : sauvegarde, avatars et biographies complétés au chargement.
const restored=R("campaign.js").restoreCampaign(R("campaign.js").serializeCampaign(state)).state;
const again=restored.company.roster.find(m=>m.id===cruxor.id);
assert.deepEqual([again.unique,again.skills.physiology.Immortel,again.avatar.id],["cruxor",true,"cruxor"]);
rules.ensureAvatars?.(restored);
rules.ensureBiographies?.(restored);
assert.deepEqual([again.avatar.portrait,again.biography],["/assets/intendance/cruxor-guerrier.webp",null]);

// En mission : ses jets de mort sont réussis, même relevé en zombie ; ses blessures durent deux fois plus.
assert.equal(cruxor.skills.physiology.Immortel,true,"Cruxor a l'aptitude");
assert.ok(state.company.roster.filter(m=>m!==cruxor).every(m=>m.skills.physiology.Immortel===false),"les autres non");
const end=R("mission-end.js").createMissionEndRules({reference,random:()=>0});
assert.deepEqual(end.immortalTraits(cruxor),{deathProof:true,woundFactor:2});
assert.deepEqual(end.immortalTraits(cruxor,{mission:false}),{deathProof:false,woundFactor:2},"hors mission : seulement les blessures");
assert.deepEqual(end.immortalTraits(intendant),{deathProof:false,woundFactor:1});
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
// Une seule fiche de fin de combat (missionEndUnit ; audit, Idan, 2026-12-27) : l'aptitude Immortel au complet en mission,
// ses blessures seules ailleurs, l'usurier compris (il l'oubliait).
assert.match(mission,/\.\.\.m\.endRules\.immortalTraits\(u\.character,\{mission\}\),\.\.\.extra\};/);
assert.match(mission,/map\(u=>missionEndUnit\(m,u,\n    \{isCaptain:captainId!=null&&u\.character\.id===captainId,raised:Boolean\(u\.raised\)\},\{mission:true\}\)\)/,"en mission");
assert.match(mission,/resolveMissionEnd\(\[missionEndUnit\(m,me,\{isCaptain:true\}\)\],\{\}\)/,"l'usurier");
assert.equal((mission.match(/resolveMissionEnd\(\[\{id:/g)||[]).length,0,"plus de fiche écrite à la main");
const ui=read("prototype-web/steward-ui.js");
assert.match(ui,/if\(result\.oldRetired&&typeof campaignRules==="function"\) result\.oldMember=campaignRules\(\)\.enlistOldSteward\?\.\(game\.campaign\)\|\|null;/);
assert.match(ui,/quitte l’Intendance et reste dans la compagnie, comme mercenaire\./);

console.log("Cruxor Limortel : mercenaire et intendant dès le jour 1, la moitié d'une recrue, 10 PO et 1 %, jets de mort réussis, blessures × 2 — OK");
