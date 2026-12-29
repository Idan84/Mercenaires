"use strict";
// node tests/combat-states.test.js
// Les pictos d'état au-dessus des socles de la vue ISO (Chatty, assets-src/Pions/etats/ ; tableau validé par Idan,
// 2026-12-29 : « Valider le tableau ») : la table (data/reference/combat-states.json), les règles
// (game-core/combat-states.js) et leur place dans le pion (prototype-web/mission.js, renderMissionIsoStates).
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const ROOT=path.resolve(__dirname,"..");
const data=require("../data/reference/combat-states.json");
const {createCombatStateRules}=require("../game-core/combat-states.js");
const rules=createCombatStateRules({reference:{combatStates:data}});

// La table : 18 états, quatre familles dans l'ordre néfaste, situation, bénéfique, nature ; les couleurs de Chatty.
assert.deepEqual(data.familles.map(f=>[f.code,f.couleur]),[["nefaste","#FF5148"],["situation","#FFD65A"],["benefique","#82E66B"],["nature","#FFFFFF"]]);
assert.equal(data.rows.length,18);
assert.equal(data.row_count,data.rows.length);
assert.equal(data.max_par_pion,4);
for(const r of data.rows){
  assert.ok(data.familles.some(f=>f.code===r.famille),r.code+" : famille connue");
  assert.ok(fs.existsSync(path.join(ROOT,"prototype-web","assets","pions","etats",r.picto+".webp")),r.picto+".webp");
  assert.ok(fs.existsSync(path.join(ROOT,"assets-src","Pions","etats",r.picto+".png")),"le master de Chatty");
}
assert.equal(new Set(data.rows.map(r=>r.picto)).size,18,"un picto par état");
// Les récepteurs de Chatty : le médaillon dans les trois finitions, l'hexagone de l'écu.
for(const f of ["disque-bronze","disque-argent","disque-or","hex"]) assert.ok(fs.existsSync(path.join(ROOT,"prototype-web","assets","pions",f+".webp")),f);

// Rien d'allumé : aucun picto ; un mort non plus.
assert.deepEqual(rules.statesOf({alive:true}),[]);
assert.deepEqual(rules.statesOf({alive:false,poisoned:{}}),[]);
// Chaque état et ce qui l'allume.
const codes=(u,probes)=>rules.statesOf(u,probes).map(s=>s.code);
assert.deepEqual(codes({poisoned:{turns:2}}),["empoisonne"]);
assert.deepEqual(codes({asleep:{turns:1}}),["endormi"]);
assert.deepEqual(codes({paralyzed:{turns:1}}),["incapable"]);
assert.deepEqual(codes({frozen:{turns:1}}),["incapable"],"la prison de glace");
assert.deepEqual(codes({pinned:{turns:1}}),["immobilise"],"la toile");
assert.deepEqual(codes({sentinel:true}),["sentinelle"]);
assert.deepEqual(codes({},{encircled:()=>true}),["encercle"]);
assert.deepEqual(codes({prone:true}),["a_terre"]);
assert.deepEqual(codes({fleeing:true}),["en_fuite"]);
assert.deepEqual(codes({fatigued:true}),["fatigue"]);
assert.deepEqual(codes({},{winded:()=>true}),["fatigue"],"essoufflé : le même picto");
assert.deepEqual(codes({regeneration:{turns:2}}),["regeneration"],"le sort");
assert.deepEqual(codes({},{naturalRegeneration:()=>true}),["regeneration"],"le sang de troll");
assert.deepEqual(codes({weaponEnchant:{code:"x"}}),["arme_enchantee"]);
assert.deepEqual(codes({weaponPoison:{turns:2}}),["arme_enchantee"],"enduite de poison");
assert.deepEqual(codes({},{flies:()=>true}),["volant"]);
assert.deepEqual(codes({},{undead:()=>true}),["mort_vivant"]);
assert.deepEqual(codes({camouflaged:true}),["cache"]);
assert.deepEqual(codes({summon:true}),["invocation"]);
// En feu : seulement pour qui régénère (la brûlure lui coupe sa régénération) ; sinon la marque ne veut rien dire.
assert.deepEqual(codes({burned:true}),[]);
assert.deepEqual(codes({burned:true},{naturalRegeneration:()=>true}),["en_feu","regeneration"]);
// Malus et bonus comptent leurs effets distincts ; un sort est un malus si sa ligne le dit (probes.isMalus).
const isMalus=code=>code==="desespoir";
const mixed=rules.statesOf({statBuffs:{desespoir:{},force:{},peau:{}},mindFog:{},statMalus:{code:"freeze"},elementalBonus:{feu:{code:"bouclier"},froid:{code:"bouclier"}}},{isMalus});
assert.deepEqual(mixed.map(s=>[s.code,s.nombre]),[["malus",3],["bonus",3]],"désespoir, brouillage, gel ; deux sorts et un bouclier");
// L'ordre : le néfaste, la situation, le bénéfique, la nature ; quatre au plus sur le pion.
const many=rules.statesOf({summon:true,weaponEnchant:{},sentinel:true,poisoned:{},fatigued:true},{});
assert.deepEqual(many.map(s=>s.code),["empoisonne","sentinelle","fatigue","arme_enchantee","invocation"]);
assert.deepEqual(rules.shown(many).map(s=>s.code),["empoisonne","sentinelle","fatigue","arme_enchantee"],"le cinquième attend sa place");
assert.deepEqual(many[0],{code:"empoisonne",nom:"Empoisonné",famille:"nefaste",couleur:"#FF5148",picto:"poisoned",nombre:1});

// Le branchement : le module chargé par le jeu, la table lue par les données, le pion qui pose les récepteurs.
const html=fs.readFileSync(path.join(ROOT,"prototype-web","index.html"),"utf8");
assert.match(html,/<script src="\/core\/combat-states\.js"><\/script>\s*<script src="mission-iso\.js"><\/script>/);
assert.match(fs.readFileSync(path.join(ROOT,"prototype-web","reference-data.js"),"utf8"),/combatStates: "combat-states\.json"/);
const mission=fs.readFileSync(path.join(ROOT,"prototype-web","mission.js"),"utf8");
assert.match(mission,/function renderMissionIsoStates\(unit,kind,fin="bronze"\)/);
assert.match(mission,/\{left:424\+203\*k,top:87,w:192,h:206,W:1040,H:1760\}/,"les médaillons du pion V2 (README de Chatty)");
assert.match(mission,/\{left:325\+116\*k-55,top:80\+0\.39\*Math\.abs\(116\*k\)-63,w:110,h:126,W:650,H:1100\}/,"les hexagones de l'écu (README de Chatty)");
assert.match(mission,/\$\{unit\.alive\?renderMissionIsoStates\(unit,kind,fin\):""\}/,"sur le pion à pied");
assert.match(mission,/\$\{who\.alive!==false\?renderMissionIsoStates\(who,"v2",fin\):""\}/,"sur le cavalier et sa monture");
const css=fs.readFileSync(path.join(ROOT,"prototype-web","styles.css"),"utf8");
// Le picto dans l'hexagone : la moitié de sa largeur (Idan, 2026-12-29 : « c'est le picto qui dépassait »).
assert.match(css,/\.iso-etat-hex i\{left:25%;top:28\.17%;width:50%;height:43\.65%\}/);
assert.match(css,/\.iso-etat i\{position:absolute;background:var\(--c\);-webkit-mask:var\(--p\) center\/contain no-repeat;mask:var\(--p\) center\/contain no-repeat\}/,"le picto teint par son masque");
console.log("Pictos d'état : la table de Chatty, ce qui allume chaque état, l'ordre, quatre au plus, médaillons et hexagones — OK");
