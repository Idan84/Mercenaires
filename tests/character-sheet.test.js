"use strict";

// Textes de la fiche mercenaire (Idan, 2026-10-21) : data/reference/character-sheet-copy.json couvre
// toutes les origines, ascendances, caractéristiques et résistances des référentiels.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const read=f=>JSON.parse(fs.readFileSync(path.join(__dirname,"..","data","reference",f),"utf8"));
const copy=read("character-sheet-copy.json");
const names=f=>read(f).rows.map(r=>r.nom).sort();

assert.deepEqual(copy.origins.map(r=>r.nom).sort(),names("social-origins.json"));
assert.ok(copy.origins.every(r=>r.homme&&r.femme));
assert.deepEqual(copy.ancestries.map(r=>r.nom).sort(),names("ancestries.json"));
assert.ok(copy.ancestries.every(r=>/^d/.test(r.famille)&&/^d’un/.test(r.parent)),"« famille de… », « enfant d’un… »");

// Onglet Caractéristiques : Physique, Mental, Résistances ; Puissance magique et Réserve de mana vont
// dans l'onglet Magie (groupe « magie »).
const characteristics=read("characteristics.json").rows;
const shown=copy.stats.map(r=>r.nom);
assert.equal(new Set(shown).size,shown.length);
assert.ok(copy.stats.every(r=>["physique","mental","resistance","magie"].includes(r.groupe)&&typeof r.usage==="string"));
// Rangées par fonction (Idan, 2026-10-31) : chaque caractéristique utile une seule fois ; rien d'inconnu. La protection
// de l'armure rejoint les résistances (Idan, 2026-12-24 : « On fusionne »).
const layoutNames=copy.stats_layout.colonnes.flat().flatMap(g=>g.stats);
assert.equal(copy.stats_layout.colonnes.length,3);
// La Résistance physique devient trois résistances, tranchant, perforant et contondant (Idan, 2026-12-24), dans
// Résistances seulement.
const twice=layoutNames.filter((n,i)=>layoutNames.indexOf(n)!==i);
assert.deepEqual(twice,[],"une seule fois chacune");
assert.ok(!layoutNames.includes("Résistance physique"));
assert.deepEqual(copy.stats_layout.colonnes.flat().find(g=>g.code==="resistance").stats.slice(0,3),
  ["Résistance au tranchant","Résistance au perforant","Résistance au contondant"]);
assert.deepEqual(copy.stats_layout.colonnes.flat().find(g=>g.code==="resistance").stats.slice(3),
  ["Résistance au feu","Résistance au froid","Résistance à la foudre","Résistance au poison"]);
for(const n of layoutNames) assert.ok(copy.stats.some(r=>r.nom===n&&r.usage),"inconnue ou sans usage : "+n);
for(const r of copy.stats) if(r.usage&&r.groupe!=="magie") assert.ok(layoutNames.includes(r.nom),"absente de l'onglet : "+r.nom);
assert.equal(copy.protections,undefined);
assert.ok(!copy.stats_layout.colonnes.flat().some(g=>g.code==="protection"),"plus de groupe Protection de l'armure");
// Infobulles pour le joueur (Idan, 2026-10-24) : rien sur la création, les formules ni ce qui n'est pas encore en jeu.
for(const r of copy.stats) assert.doesNotMatch(r.usage,/création|pas encore|calculé|effective/i,r.nom);
const generated=characteristics.filter(r=>r.famille==="Caractéristique").map(r=>r.nom);
for(const n of generated){
  const group=copy.stats.find(r=>r.nom===n)?.groupe;
  assert.ok(group,"caractéristique absente de la fiche : "+n);
  if(["Puissance magique","Réserve de mana"].includes(n)) assert.equal(group,"magie",n+" va dans l'onglet Magie");
  else assert.notEqual(group,"magie",n);
}
for(const n of characteristics.filter(r=>r.famille==="Résistance").map(r=>r.nom)) assert.equal(copy.stats.find(r=>r.nom===n)?.groupe,"resistance",n);
assert.deepEqual(copy.stats.filter(r=>r.groupe==="physique").slice(0,2).map(r=>r.nom),["Points de vie","Initiative"]);
// Régénération et Intimidation passent dans les caractéristiques (Idan, 2026-10-21).
assert.equal(copy.stats.find(r=>r.nom==="Régénération")?.groupe,"physique");
// Régénération sur la fiche (Idan, 2026-11-01 : « il faut ») : dans la Défense, avec son usage ; masquée à 0 (tout le
// monde sauf le sang de troll).
const regen=copy.stats.find(r=>r.nom==="Régénération");
assert.match(regen.usage,/regagner des PV/);
assert.equal(regen.masquer_si_nul,true);
assert.ok(copy.stats_layout.colonnes.flat().find(g=>g.code==="defense").stats.includes("Régénération"));
assert.match(fs.readFileSync(path.join(__dirname,"..","prototype-web","ui.js"),"utf8"),/if\(row\.masquer_si_nul&&!\(value>0\)\) return "";/);
assert.equal(copy.stats.find(r=>r.nom==="Intimidation")?.groupe,"mental");

// Onglet Compétences : chaque catégorie martiale est dans une seule colonne ; les armures sont les aptitudes.
const skills=read("skills.json").rows;
const layout=copy.skills_layout;
const placed=[...layout.corps_a_corps,...layout.style,...layout.tir,...layout.discretion_et_pieges,layout.magie_en_armure];
assert.equal(new Set(placed).size,placed.length,"une catégorie dans une seule colonne");
// Armes naturelles (aux créatures) et Combat à mains nues (désactivé) ne sont pas sur la fiche (Idan, 2026-11-02).
assert.deepEqual(placed.sort(),skills.filter(r=>r.domaine==="Martial"&&r.niveau==="Catégorie"&&r.mercenaire!==false).map(r=>r.nom).sort());
assert.deepEqual(layout.styles_de_combat,["Combat à une main","Combat à deux armes","Combat à deux mains","Boucliers"]);
assert.ok(layout.styles_de_combat.every(n=>layout.style.includes(n)));
assert.deepEqual(layout.discretion_et_pieges,["Discrétion","Pièges"],"pas des styles de combat (Idan, 2026-10-21)");
assert.ok(!layout.style.includes("Discrétion")&&!layout.style.includes("Pièges"));
for(const a of layout.armures) assert.equal(skills.find(r=>r.nom===a.nom)?.type_de_valeur,"Binaire",a.nom);
for(const n of layout.aptitudes) assert.equal(skills.find(r=>r.nom===n)?.type_de_valeur,"Binaire",n);
assert.ok(skills.some(r=>r.parent===layout.animal),"l'animal se déplie sur ses espèces");

// Onglet Magie : chaque école a deux opposées, réciproques, et les oppositions forment une seule boucle ;
// la roue peut donc poser chaque école en face de ses deux opposées.
const schools=skills.filter(r=>r.domaine==="Magie"&&r.niveau==="Catégorie");
const opposites=new Map(schools.map(r=>[r.nom,String(r.ecoles_opposees||"").split(",").map(x=>x.trim()).filter(Boolean)]));
for(const [name,list] of opposites){
  assert.equal(list.length,2,name);
  for(const o of list) assert.ok(opposites.get(o)?.includes(name),`${name} ↔ ${o}`);
}
const cycle=[schools[0].nom];
while(cycle.length<schools.length){
  const next=opposites.get(cycle.at(-1)).find(x=>!cycle.includes(x));
  assert.ok(next,"oppositions en une seule boucle");
  cycle.push(next);
}
assert.ok(opposites.get(cycle.at(-1)).includes(cycle[0]));
// Aura du capitaine (Idan, 2026-10-24) : sur sa fiche, à la place du salaire ; 35 % de son Courage + 25 % de son
// Charisme, équipement compris (le moteur fait le calcul).
{
  const ui=fs.readFileSync(path.join(__dirname,"..","prototype-web","ui.js"),"utf8");
  const from=ui.indexOf("function captainAuraBox"),to=ui.indexOf("\n}\n",from)+3;
  const constants={rows:[{code:"captain.aura.courage_ratio",valeur:0.35},{code:"captain.aura.charisma_ratio",valeur:0.25},
    {code:"captain.aura.range_hex",valeur:10}]};
  let asked=null;
  // Les ratios et la portée : ceux du moteur (combat-engine.js, AURA).
  const engine={captainAuraBonus:unit=>{ asked=unit; return 31; },AURA:{courage:0.35,charisma:0.25,range:10,lieutenant:0.5}};
  const chief={id:1,stats:{Courage:50,Charisme:54}};
  const box=new Function("game","fmt","combatEngine",ui.slice(from,to)+"\nreturn captainAuraBox;")(
    {referenceData:{formulaConstants:constants}},v=>String(Math.round(v)),()=>engine)(chief);
  assert.equal(asked.character,chief,"le moteur calcule l'aura du capitaine, avec son équipement");
  assert.match(box,/<small>Aura du capitaine<\/small>/);
  assert.match(box,/ses alliés à 10 cases ou moins gagnent 35&nbsp;% de son Courage et 25&nbsp;% de son Charisme, équipement compris/);
  assert.match(box,/<strong>\+31 Courage<\/strong>/);
  assert.match(ui,/\?captainAuraBox\(c\)/,"le capitaine montre son aura au lieu du salaire");
  assert.doesNotMatch(ui,/ne touche ni salaire ni prime/);
}
// Onglet Caractéristiques (Idan, 2026-10-25) : au survol d'une valeur, un grand détail sur la largeur des trois colonnes,
// avec le nom et la valeur en tête, placé sous ou au-dessus de la ligne survolée.
{
  const ui=fs.readFileSync(path.join(__dirname,"..","prototype-web","ui.js"),"utf8");
  const css=fs.readFileSync(path.join(__dirname,"..","prototype-web","styles.css"),"utf8");
  assert.match(ui,/const head=`<span class="sheet-stat-pop-head"><strong>\$\{esc\(name\)\}<\/strong><b>\$\{fmt\(value\)\}<\/b><\/span>`;/);
  assert.match(ui,/function placeStatPopover\(value\)\{/);
  assert.match(ui,/\$\("dialog-content"\)\.addEventListener\("mouseover", placeStat\);/);
  assert.match(css,/\.sheet-stats \.sheet-stat-pop\{right:0;[^}]*font-size:16px/);
  assert.match(css,/\.sheet-stat-pop-head b\{color:#ffd77a;font:700 32px Georgia,serif\}/);
}
// Dialogues : le portrait de 400 px sur la gauche (Idan, 2026-10-25) laisse la place au modèle de conversation .conv
// (Idan et Chatty, 2026-12-24) : le recrutement garde sa fiche, les échanges sont une conversation du camp.
{
  const css=fs.readFileSync(path.join(__dirname,"..","prototype-web","styles.css"),"utf8");
  assert.doesNotMatch(css,/\.talk-dialog--recruit/,"plus de mise en page à portrait de 400 px");
  const html=fs.readFileSync(path.join(__dirname,"..","prototype-web","index.html"),"utf8");
  // L'intendant reprend la conversation de la fiche du mercenaire.
  const steward=html.match(/<dialog id="steward-talk-dialog"[^>]*>[\s\S]*?<\/dialog>/)?.[0]||"";
  assert.match(steward,/class="talk-dialog talk-dialog--fiche"/);
  assert.match(steward,/class="conv recruit-talk-box"/);
  assert.match(steward,/class="talk-mini" id="steward-talk-portrait"/);
  assert.match(steward,/id="steward-talk-options" class="talk-options"/);
  // Le recrutement ajoute sa fiche (talk-dialog--fiche, Idan, 2026-11-22).
  assert.match(html,/<dialog id="recruit-talk-dialog" class="talk-dialog talk-dialog--fiche"/);
  assert.match(html,/<dialog id="deal-talk-dialog" class="talk-dialog camp-conversation"/);
}
// L'affichage des armes (Idan, 2026-11-23 : « on touche à rien, mais on affiche uniquement l'arme avec la valeur
// arme+cat ») : une arme montre arme + catégorie ; une catégorie d'armes, sa meilleure arme (sans valeur à elle dans sa
// fenêtre) ; un style garde la sienne, un bouclier montre bouclier + Boucliers. Les métiers et les familles d'animaux de
// même (Idan, 2026-12-31 : « On fait comme pour les armes, on cache le chiffre ») : métier + Artisanat, famille +
// Compagnon animal ; Artisanat et Compagnon animal, leur meilleur métier, leur meilleure famille.
{
  const ui=fs.readFileSync(path.join(__dirname,"..","prototype-web","ui.js"),"utf8");
  const from=ui.indexOf("function skillValue(m,group,name){"),to=ui.indexOf("function skillColumn(c,title,names){");
  const game={referenceData:{skills:read("skills.json"),characterSheetCopy:copy}};
  const api=new Function("game","fmt","esc","comparePopover","equipmentEffectRules","sheetEquippedValue","equipmentDetail","MercenairesMartial",
    "MercenairesSkillCategories",ui.slice(from,to)+"\nreturn {shownSkillValue,shownNamedValue,shownSkillScale,skillLine,skillOverlay,skillRows};")(
    game,n=>String(Math.round(n)),x=>String(x??""),()=>"",()=>({effects:()=>({})}),()=>0,()=>"",require("../game-core/martial.js"),
    require("../game-core/skill-categories.js"));
  const m={skills:{martial:{"Haches":40,"Hache de guerre":38,"Hachette":10,"Hache double":1,"Boucliers":30,"Écu":20,"Combat à une main":25},
    animal:{"Compagnon animal":12,"Équidés":9,"Canidés":30},camp:{Artisanat:35,Intendance:44},craft:{Forge:40,Couture:12}}};
  assert.equal(api.shownSkillValue(m,"martial","Hache de guerre"),78,"38 + 40");
  assert.equal(api.shownSkillValue(m,"martial","Hachette"),50);
  assert.equal(api.shownSkillValue(m,"martial","Haches"),78,"la catégorie : sa meilleure arme");
  assert.equal(api.shownSkillValue(m,"martial","Boucliers"),30,"un style garde sa valeur");
  assert.equal(api.shownSkillValue(m,"martial","Écu"),50,"20 + Boucliers");
  assert.equal(api.shownSkillValue(m,"martial","Combat à une main"),25);
  assert.equal(api.shownSkillValue(m,"animal","Équidés"),21,"9 + Compagnon animal");
  assert.equal(api.shownSkillValue(m,"animal","Compagnon animal"),42,"Compagnon animal : sa meilleure famille (30 + 12)");
  assert.equal(api.shownSkillValue(m,"craft","Forge"),75,"40 + Artisanat");
  assert.equal(api.shownSkillValue(m,"craft","Couture"),47);
  assert.equal(api.shownSkillValue(m,"camp","Artisanat"),75,"Artisanat : son meilleur métier");
  assert.equal(api.shownSkillValue(m,"camp","Intendance"),44,"une compétence de camp garde sa valeur");
  assert.ok(Number.isNaN(api.shownSkillValue(m,"craft","Alchimie")),"un métier qu'il n'a pas : pas de ligne");
  // Les postes et les salles (Idan, 2026-12-31 : « faut changé ! ») : une compétence nommée, comme la fiche la montre.
  assert.deepEqual(["Équidés","Compagnon animal","Haches","Forge","Intendance"].map(n=>api.shownNamedValue(m,n)),[21,42,78,75,44]);
  assert.ok(Number.isNaN(api.shownNamedValue(m,"Force")),"une caractéristique : la valeur de la règle");
  assert.deepEqual([api.shownSkillScale("craft","Forge"),api.shownSkillScale("animal","Équidés"),api.shownSkillScale("camp","Intendance")],[2,2,1]);
  assert.match(api.skillOverlay(m,"animal","Compagnon animal"),/<h4>Compagnon animal<\/h4><button/,"pas de valeur pour Compagnon animal");
  assert.ok(Number.isNaN(api.shownSkillValue(m,"martial","Lames longues")),"aucune lame : pas de ligne");
  // Une arme jamais pratiquée (1) dans une catégorie jamais pratiquée (0, Idan, 2026-11-23) : la fiche montre 1.
  const novice={skills:{martial:{"Lames longues":0,"Épée longue":1}}};
  assert.equal(api.shownSkillValue(novice,"martial","Épée longue"),1,"1 + 0");
  assert.equal(api.shownSkillValue(novice,"martial","Lames longues"),1,"la catégorie : sa meilleure arme");
  assert.match(api.skillLine(m,"martial","Haches"),/data-skill-open="Haches"[^>]*style="--skill-level:39%">[\s\S]*?<span class="sheet-stat-value" tabindex="0">78</);
  const fenetre=api.skillOverlay(m,"martial","Haches");
  assert.match(fenetre,/<h4>Haches<\/h4><button/,"pas de valeur pour la catégorie");
  assert.deepEqual([...fenetre.matchAll(/<span class="sheet-stat-value" tabindex="0">(\d+)</g)].map(x=>+x[1]),[78,50,41],"ses armes, arme + catégorie, la meilleure d'abord");
  assert.match(api.skillOverlay(m,"martial","Boucliers"),/<h4>Boucliers<\/h4><b>30<\/b>/,"le style garde sa valeur");
  assert.ok(!Object.values(copy.skills_usage).some(t=>/S’ajoute à la maîtrise de chaque arme/.test(t||"")));
}
console.log("Fiche : textes d'origine, d'ascendance, des caractéristiques, des compétences et de la magie — OK");
