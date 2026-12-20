"use strict";

// Le style de combat de l'onglet Compétences (Idan, 2026-12-20 ; doc 03, « Fiche : onglet Compétences, le style de
// combat ») : game-core/combat-style.js, ses données, la fiche et la carte de la bible.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const ROOT=path.resolve(__dirname,"..");
const source=fs.readFileSync(path.join(ROOT,"prototype-web","reference-data.js"),"utf8");
const block=source.slice(source.indexOf("REFERENCE_FILES"),source.indexOf("};",source.indexOf("REFERENCE_FILES")));
const files=Object.fromEntries([...block.matchAll(/^\s*(\w+):\s*"([\w.-]+\.json)"/gm)].map(m=>[m[1],m[2]]));
const reference=Object.fromEntries(Object.entries(files).map(([k,f])=>[k,JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference",f),"utf8"))]));
const read=p=>fs.readFileSync(path.join(ROOT,p),"utf8");
let seed=11;
const random=()=>((seed=(seed*16807)%2147483647)/2147483647);
Math.random=random;
const {createGenerator}=require("../game-core/mercenary-generator.js");
const engine=require("../game-core/combat-engine.js").createCombatEngine(reference,{});
const magic=require("../game-core/magic.js").createMagicRules({reference,combat:engine});
const profile=require("../game-core/mercenary-profile.js").createProfileRules({reference,engine,magic});
const missions=require("../game-core/missions.js").createMissionRules({reference,random});
const ports=require("../game-core/armor-ports.js").createArmorPorts(reference);
const generator=createGenerator(reference,{random,nameGenerator:(p,id)=>p+" "+id});
const Style=require("../game-core/combat-style.js");
const rules=Style.createCombatStyleRules({reference,engine,magic,profile,missions,ports,chooseDomain:generator.chooseDomain});
const captain=generator.createCaptain({id:1});
let uid=100;
const recruit=domain=>generator.createMercenary({id:++uid,captain,forcedDomain:domain});
const withSkills=(c,martial={},extra={})=>({...c,skills:{...c.skills,martial:{...c.skills.martial,...martial}},...extra});
const weaponRows=new Map(reference.weapons.rows.map(w=>[w.nom,w]));
const parent=new Map(reference.skills.rows.map(r=>[r.nom,r.parent]));
const value=(c,n)=>(Number(c.skills.martial[n])||0)+(Number(c.skills.martial[parent.get(n)])||0);

// 1. Les données : les constantes (Idan : 30 %, 8 sorts ; mesurées : 15 tours, 5 ennemis ; garde-fou des tags : 50 %).
assert.deepEqual(rules.constants,{boost:1.3,longStaff:8,turns:15,observers:5,minChance:50});
assert.equal(typeof generator.chooseDomain,"function","le domaine comme à la naissance, exporté par le générateur");
const opp=rules.opponents();
assert.ok(opp.length>=60&&opp.some(o=>o.ranged)&&opp.some(o=>!o.ranged),"les ennemis de mesure, de mêlée et de tir");

// 2. Le domaine : comme à la naissance ; un mage sans sort qui compte n'est pas mage.
for(let i=0;i<20;i++){
  const c=recruit(["melee","ranged","magic"][i%3]);
  const domain=rules.domainOf(c);
  if(generator.chooseDomain(c).code!=="magic") assert.equal(domain,generator.chooseDomain(c).code);
  else assert.equal(domain,rules.countingSpells(c).length?"magic":domain);
}
let mage=null;
for(let i=0;i<60&&!mage;i++){ const c=recruit("magic"); if(rules.domainOf(c)==="magic") mage=c; }
assert.ok(mage,"un mage du générateur");
const silent={...mage,spells:[]};
assert.notEqual(rules.domainOf(silent),"magic","sans sort qui compte, pas mage");

// 3. Le mage : son école, la plus haute où il a un sort qui compte ; ses armes.
const m=rules.styleOf(mage);
assert.equal(m.branche,"magie");
const counting=rules.countingSpells(mage);
assert.ok(counting.some(s=>s.ecole===m.ecole));
for(const s of counting) assert.ok((Number(mage.skills.magic[s.ecole])||0)<=(Number(mage.skills.magic[m.ecole])||0),"l'école la plus haute");
if(!m.contact){
  const unit={character:{...mage,items:[],equipment:{slots:{}}},activeSet:1};
  const casts=magic.manaMax(unit)/(counting.reduce((s,x)=>s+magic.manaCost(unit,x.code),0)/counting.length);
  assert.deepEqual(m.arme,casts>=8?["Bâton long"]:["Bâton court","Bâton court"]);
}
assert.ok(["Vêtement","Légère","Intermédiaire","Lourde"].includes(m.armure.type));

// 4. Le tireur : sa meilleure arme de tir (arme + catégorie), pistolet compris.
let shooter=null;
for(let i=0;i<40&&!shooter;i++){ const c=recruit("ranged"); if(rules.domainOf(c)==="ranged") shooter=c; }
const t=rules.styleOf(shooter);
assert.equal(t.branche,"tir");
const ranged=reference.skills.rows.filter(r=>["Armes de tir","Armes à feu"].includes(r.parent)&&weaponRows.has(r.nom)).map(r=>r.nom);
assert.equal(value(shooter,t.arme[0]),Math.max(...ranged.map(n=>value(shooter,n))));
const pistolier=withSkills(shooter,{Pistolet:150,"Armes à feu":60});
assert.deepEqual(rules.styleOf(pistolier).arme,["Pistolet"],"le Pistolier");

// 5. Le guerrier : son style, sa valeur de style la plus haute ; l'arme qui en découle.
let fighter=null;
for(let i=0;i<40&&!fighter;i++){ const c=recruit("melee"); if(rules.domainOf(c)==="melee") fighter=c; }
const styles={deux_armes:"Combat à deux armes",deux_mains:"Combat à deux mains",bouclier:"Boucliers",une_main:"Combat à une main"};
for(const [key,skill] of Object.entries(styles)){
  const c=withSkills(fighter,Object.fromEntries(Object.values(styles).map(s=>[s,s===skill?120:10])));
  const g=rules.styleOf(c);
  assert.equal(g.branche,"guerrier");
  assert.equal(g.style,key,skill);
  const grip=n=>weaponRows.get(n)?.prise;
  if(key==="deux_mains") assert.ok(["2 mains","Au choix"].includes(grip(g.arme[0])));
  if(key==="une_main") assert.equal(g.arme.length,1);
  if(key==="bouclier") assert.equal(parent.get(g.arme[1]),"Boucliers");
  if(key==="deux_armes"){
    assert.equal(g.arme.length,2);
    assert.ok(g.arme[1]==="Dague"||Number(weaponRows.get(g.arme[1]).malus_vitesse_arme_base)<=8,"la main secondaire : une arme légère");
  }
}
// Sans port, pas d'armure.
const naked=withSkills(fighter,{"Port d’armure légère":false,"Port d’armure intermédiaire":false,"Port d’armure lourde":false});
assert.equal(rules.styleOf(naked).armure.type,"Vêtement");
// Le mage de contact : les armes magiques comptent pour 130 %.
const contactMage={...mage,spells:[{code:"flaming_weapon",mastery:60}],skills:{...mage.skills,magic:{...mage.skills.magic,Feu:90},
  martial:{...mage.skills.martial,"Bâtons":20,"Bâton long":25,"Haches":30,"Hache de guerre":25}},stats:{...mage.stats,Intelligence:90,"Réserve de mana":200}};
const cm=rules.styleOf(contactMage);
if(cm.branche==="magie"){
  assert.equal(cm.contact,true,"Arme enflammée : un sort de contact");
  assert.equal(cm.ecole,"Feu");
  assert.ok(["Bâton long","Bâton court","Épée à deux mains"].includes(cm.arme[0])||value(contactMage,cm.arme[0])>=55,cm.arme[0]);
}

// 5 bis. L'armure idéale (le conseil de l'onglet Compétences, Idan, 2026-12-20 : « Il serait meilleur en armure lourde s'il
// l'apprenait ») : la meilleure de toutes, seulement s'il ne sait pas la porter et qu'elle est d'un autre type.
{
  let vus=0;
  const recruits=Array.from({length:12},()=>recruit("melee"));
  for(const m of recruits){
    const s=rules.styleOf(m);
    if(!s?.armure?.ideale) continue;
    vus++;
    assert.notEqual(s.armure.ideale.type,s.armure.type);
    assert.ok(["Légère","Intermédiaire","Lourde"].includes(s.armure.ideale.type));
    const need=["Légère","Intermédiaire","Lourde"].indexOf(s.armure.ideale.type)+1;
    assert.ok((ports.portLevel(m)||0)<need,"une armure qu'il ne sait pas porter");
  }
  assert.ok(vus>0,"au moins une recrue mieux armée s'il apprenait");
  assert.deepEqual(rules.STYLES.map(x=>x[1]),["Combat à deux armes","Combat à deux mains","Boucliers","Combat à une main"]);
}

// 6. Les textes, la fiche, la bible.
const copy=reference.characterSheetCopy.competences;
assert.deepEqual(Object.keys(copy.ecoles).sort(),["Eau","Feu","Foudre","Illusion","Invocation","Nécromancie","Télékinésie","Transmutation","Vie"].sort());
assert.equal(copy.ecoles.Feu,"Pyromancien");
assert.deepEqual(copy.guerrier,{"Vêtement":"Guerrier léger","Légère":"Guerrier léger","Intermédiaire":"Guerrier","Lourde":"Guerrier lourd"});
assert.equal(reference.tavernDialogue.weapons.find(w=>w.nom==="Bâton court").deux,"deux bâtons courts");
const ui=read("prototype-web/full-sheet-ui.js");
assert.match(ui,/\(k=>\(\{competences:k,liste_competences:ficheListeCompetences\(c,k\?\.armes\),/);
assert.match(ui,/\}\)\)\(ficheCompetences\(c\)\)/);
assert.match(ui,/MercenairesCombatStyle\.createCombatStyleRules\(\{reference:game\.referenceData,engine:combatEngine\(\)/);
assert.match(read("prototype-web/index.html"),/<script src="\/core\/combat-style\.js"><\/script>/);
const fiche=JSON.parse(read("data/reference/fiche-complete.json"));
const bloc=fiche.blocs.find(b=>b.id==="k-predilection");
assert.equal(bloc?.onglet,"caracs","en tête de l'onglet Compétences");
const rendu=fiche.rendus["k-predilection"]||fiche.rendus.find?.(r=>r.id==="k-predilection");
assert.match(JSON.stringify(rendu),/\{\{style\}\}.*\{\{arme\}\}/);

console.log("combat-style.test.js : OK");
