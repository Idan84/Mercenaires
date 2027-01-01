"use strict";

// Design Lab, onglet Images (Idan, 2026-10-29) : les images attendues par le jeu, hors avatars, et ce qui manque.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const Coverage=require("../game-core/asset-coverage.js");

const ROOT=path.resolve(__dirname,"..");
const read=file=>JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference",file),"utf8"));
const reference={
  spells:read("spells.json"),enemyArchetypes:read("enemy-archetypes.json"),summonArchetypes:read("summon-archetypes.json"),
  weapons:read("weapons.json"),baseArmors:read("base-armors.json"),helmets:read("helmets.json"),boots:read("boots.json"),
  belts:read("belts.json"),amulets:read("amulets.json"),capes:read("capes.json"),gloves:read("gloves.json"),
  pants:read("pants.json"),rings:read("rings.json"),peoples:read("peoples.json"),cultures:read("cultures.json"),
  ancestries:read("ancestries.json"),potions:read("potions.json"),oneShotMissions:read("one-shot-missions.json")
};
// Liste des images d'équipement présentes, telle que le jeu la charge.
const artSource=fs.readFileSync(path.join(ROOT,"prototype-web","equipment-art.js"),"utf8");
const equipmentArt=new Set([...artSource.matchAll(/^\s*"([^"]+)",?$/gm)].map(m=>m[1]));

const sections=Coverage.listExpected(reference,{equipmentArt});
const byKey=Object.fromEntries(sections.map(s=>[s.key,s]));
assert.deepEqual(sections.map(s=>s.key),["spells","frames","enemies","summons","equipment","potions","pictos","hud","scenes"]);
// Bois et pierre (Idan, 2026-11-18) : pictos de la barre du haut attendus, à demander à Jean-Mi.
assert.deepEqual(byKey.hud.groups[0].items.map(i=>i.file),["picto-or.webp","picto-bois.webp","picto-pierre.webp","picto-salaires.webp","picto-mercenaires.webp"]);
assert.ok(byKey.hud.groups[0].items.every(i=>i.present===null&&i.url.startsWith("assets/hud/")));
// Potions et fioles (Idan, 2027-01-01) : un PNG par potion ou fiole et par tier, attendus chez Chatty
// (Idan84/Mercenaires#1168) ; les trois fioles de poison en 4 tiers aussi. Ceux qui sont là ont les deux formats du jeu.
const potionItems=byKey.potions.groups[0].items;
assert.equal(potionItems.length,15*4);
assert.deepEqual(potionItems.slice(0,4).map(i=>[i.name,i.file]),[["Petite potion de soins","healing_potion-1.png"],
  ["Potion de soins","healing_potion-2.png"],["Grande potion de soins","healing_potion-3.png"],["Énorme potion de soins","healing_potion-4.png"]]);
assert.deepEqual(potionItems.slice(-4).map(i=>[i.name,i.file]),[["Petite fiole affaiblissante","weakening_vial-1.png"],
  ["Fiole affaiblissante","weakening_vial-2.png"],["Grande fiole affaiblissante","weakening_vial-3.png"],
  ["Énorme fiole affaiblissante","weakening_vial-4.png"]]);
for(const item of potionItems.filter(i=>i.present)){
  assert.equal(item.present,true,item.file);
  assert.ok(fs.existsSync(path.join(ROOT,"assets-src","Potions",item.file)));
  for(const dir of ["equipment","equipment-large"]){
    assert.ok(fs.existsSync(path.join(ROOT,"prototype-web","assets",dir,item.key+".webp")),item.key);
  }
}

// Sorts : une icône par sort (champ icone de spells.json), un cadre par école (champ cadre).
const spells=reference.spells.rows;
const icons=byKey.spells.groups.flatMap(g=>g.items);
assert.equal(icons.length,spells.length);
assert.equal(icons.filter(i=>i.present).length,spells.filter(s=>s.icone).length);
assert.ok(icons.some(i=>i.file==="quick_heal.jpg"&&i.present),"Soin rapide a son parchemin");
const schoolFrames=byKey.frames.groups[0].items;
assert.equal(schoolFrames.length,new Set(spells.map(s=>s.ecole)).size);
// Les neuf cadres d'école (Chatty, 2026-11-05) : tous présents.
assert.ok(schoolFrames.every(i=>i.present),"un cadre par école de magie");
assert.ok(byKey.frames.groups[1].items.every(i=>i.present),"cadres de tier T1 à T4 présents");

// Avatars des ennemis (Idan, 2026-12-25 : « On peut faire Gobelin_Lancier_T1 ») : un par faction, ligne et tier, rangés
// par faction ; le nom sans accent ; la faction quand le peuple ne suffit pas (le chef humain) ; présents d'après le
// catalogue de Hostinger (reference.enemyAvatars).
{
  const triples=new Set(reference.enemyArchetypes.rows.map(a=>a.faction+"|"+a.ligne+"|"+a.tier));
  const items=byKey.enemies.groups.flatMap(g=>g.items);
  // Les chefs : une ligne par nom de leur faction (Idan, 2026-12-25 : « Nom dans le fichier »).
  const chefs=[...triples].filter(t=>t.split("|")[1]==="Chef");
  assert.equal(items.length,triples.size-chefs.length+chefs.length*6,"six noms de chef par faction");
  assert.deepEqual(byKey.enemies.groups.map(g=>g.name),[...new Set(reference.enemyArchetypes.rows.map(a=>a.faction))]);
  assert.ok(items.every(i=>i.present===false&&i.planned===undefined),"rien sur Hostinger : tout manque");
  const files=items.map(i=>i.file);
  for(const f of ["Gobelin_Lancier_T1","Homme-bete_Traqueur_T2","Ogre_Ecraseur_T3","Voleurs_Chef_T3_Margot_la_Rouge",
    "Culte_Chef_T4_Ozric_le_Fossoyeur","Cour_Chef_T4_Casimir_Noirsang","Humain_Squelette_guerrier_T1"]) assert.ok(files.includes(f),f);
  assert.ok(!files.some(f=>/^Humain_Chef/.test(f)),"le chef humain se nomme par sa faction");
  const withHost=Coverage.listExpected({...reference,enemyAvatars:{rows:[{faction:"Gobelins",ligne:"Lancier",
    avatars:[{id:"gobelins-lancier-t1-01",tier:1}]}]}},{equipmentArt});
  const gob=withHost.find(s=>s.key==="enemies").groups[0].items;
  assert.deepEqual(gob.filter(i=>i.present).map(i=>i.file),["Gobelin_Lancier_T1"]);
  // L'équipement de la fiche sous chaque avatar (Idan, 2026-12-25 : « j'ai besoin qu'on remette leur equipement que je
  // fasse un truc cohérent ») ; sous les chefs, le titre de chaque niveau et les noms tirés pour leur faction.
  const note=(faction,name)=>byKey.enemies.groups.find(g=>g.name===faction).items.find(i=>i.name===name).note;
  assert.equal(note("Gobelins","Lancier T1"),"Lance · Vêtements · Usée");
  assert.equal(note("Voleurs","Cavalier T1"),"Lance + Rondache · Gambison · Usée · sur destrier");
  assert.equal(note("Cour de sang","Loup T2"),"Morsure","une bête : son attaque, sans qualité");
  assert.equal(note("Culte des morts","Chef T3 — Morvaine la Pâle"),"Nécromancien : Bâton long · Vêtements · De bonne facture · magie : Nécromancie");
  assert.match(note("Gobelins","Chef T4 — Garm le Balafré"),/^Grand Caïd gobelin : .* ; Chef de clan gobelin : .* ; Roi des Cavernes : /);
  const fichier=(faction,name)=>byKey.enemies.groups.find(g=>g.name===faction).items.find(i=>i.name===name).file;
  assert.equal(fichier("Gobelins","Chef T3 — Garm le Balafré"),"Gobelin_Chef_T3_Garm_le_Balafre");
  assert.equal(fichier("Culte des morts","Chef T4 — Sœur Cendre"),"Culte_Chef_T4_Soeur_Cendre","œ et accents ôtés");
  assert.equal(fichier("Cour de sang","Chef T3 — Valérien d'Ombreval"),"Cour_Chef_T3_Valerien_d_Ombreval","sans apostrophe");
  assert.match(byKey.enemies.note,/Les chefs : un avatar par nom, le nom après le tier \(Gobelin_Chef_T3_Garm_le_Balafre/);
  assert.ok(items.every(i=>i.note),"une note sous chaque avatar attendu");
}
assert.deepEqual(byKey.summons.groups.flatMap(g=>g.items).map(i=>i.file).sort(),reference.summonArchetypes.rows.map(r=>r.code+".jpg").sort());

for(const item of byKey.summons.groups.flatMap(g=>g.items)){
  assert.equal(item.present,true,item.file);
  assert.equal(item.url,"assets/invocations/"+item.file.replace(/\.jpg$/,".webp"));
  assert.ok(fs.existsSync(path.join(ROOT,"assets-src","Invocations",item.file)),item.file);
  assert.ok(fs.existsSync(path.join(ROOT,"prototype-web",item.url)),item.url);
}

// Équipement : chaque objet de référence, T1 à T4, d'après equipment-art.js.
const gear=byKey.equipment.groups.flatMap(g=>g.items);
assert.equal(gear.length,4*Coverage.EQUIPMENT.reduce((n,[table])=>n+reference[table].rows.length,0));
assert.ok(gear.some(i=>i.key==="armes/epee-longue-1"&&i.present));
assert.equal(Coverage.listExpected(reference).find(s=>s.key==="equipment").groups[0].items[0].present,false,"sans liste : manquant");

// Pictos et décors : vérifiés par le Design Lab (requête HEAD) ; le module donne l'adresse.
const checks=Coverage.pendingChecks(sections);
assert.ok(checks.some(i=>i.url==="assets/pictos/ascendance-sang-d-elfe.webp"));
assert.ok(checks.some(i=>i.url==="/media/background/tavern.jpg"));
assert.ok(checks.every(i=>i.present===null));
for(const item of checks) item.present=!item.url.includes("dortoir-10");
const summary=Object.fromEntries(Coverage.summarize(sections).map(s=>[s.key,s]));
assert.equal(summary.scenes.missing,4,"un dortoir absent + trois écrans sans image prévue");
assert.equal(summary.scenes.unplanned,3);
assert.equal(summary.pictos.missing,0);
assert.equal(Coverage.slug("Sang d’elfe"),"sang-d-elfe");

console.log("Images attendues hors avatars (sorts, cadres, ennemis, invocations, équipement, pictos, décors) — OK");
