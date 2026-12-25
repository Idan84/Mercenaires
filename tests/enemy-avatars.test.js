"use strict";

// Les avatars des ennemis (Idan, 2026-12-25 : « J'ai fait des 9:16 et des carrés… On peut les intégrer comme les PNG
// equipement ? Je mets tout sur Hostinger et tu fais ta tambouille ? » ; « On peut faire Gobelin_Lancier_T1 ») :
// media/Avatars_Ennemis, indexé par api/ennemis.php ; un 9:16 et un carré par faction, ligne et tier.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {buildEnemyAvatarCatalog,enemyAvatarFor,enemyChiefNames}=require("../game-core/avatar-catalog.js");
const Coverage=require("../game-core/asset-coverage.js");

const ROOT=path.resolve(__dirname,"..");
const read=f=>JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference",f),"utf8"));
const enemyArchetypes=read("enemy-archetypes.json");
const oneShotMissions=read("one-shot-missions.json");
const reference={enemyArchetypes,oneShotMissions,weapons:read("weapons.json")};
const HAUT={w:900,h:1600},CARRE={w:1024,h:1024};
const lignes=[...new Set(enemyArchetypes.rows.map(a=>a.faction+"|"+a.ligne))];

// 1. Les noms : le peuple ou la faction, la ligne, le tier ; accents, majuscules, tirets et pluriel indifférents ; un
// numéro après le tier, une variante ; la forme de l'image dit le 9:16 et le carré.
{
  const fichiers=[
    {path:"Gobelin_Lancier_T1.jpg",...HAUT},{path:"Gobelin_Lancier_T1_square.jpg",...CARRE},
    {path:"gobelin_lancier_t1_2.png",...HAUT},{path:"gobelin_lancier_t1_2_square.png",...CARRE},
    {path:"Homme-bête_Traqueur_T2.jpg",...HAUT},{path:"Homme-bete_Traqueur_T2_square.jpg",...CARRE},
    {path:"Voleurs_Chef_T3.jpg",...HAUT},{path:"Voleur_Chef_T3_square.jpg",...CARRE},
    {path:"Culte_Chef_T4.webp",...HAUT},{path:"Culte_Chef_T4_square.webp",...CARRE},
    {path:"Squelette_guerrier_T1.jpg",...HAUT},{path:"Squelette_guerrier_T1_square.jpg",...CARRE},
    {path:"Orcs/Archer_T2.jpg",...HAUT},{path:"Orcs/Archer_T2_square.jpg",...CARRE},
    {path:"Troll_T4.jpg",...HAUT},
    {path:"Humain_Chef_T3.jpg",...HAUT},
    {path:"Archer_T1.jpg",...HAUT},
    {path:"Bidule_T1.jpg",...HAUT},
    {path:"Gobelin_Lancier.jpg",...HAUT}
  ];
  const {rows,warnings}=buildEnemyAvatarCatalog(fichiers,reference,{baseUrl:"/media/Avatars_Ennemis/"});
  assert.deepEqual(rows.map(r=>r.faction+"|"+r.ligne),lignes,"une ligne par faction et ligne d'ennemi");
  const de=(faction,ligne)=>rows.find(r=>r.faction===faction&&r.ligne===ligne).avatars;
  assert.deepEqual(de("Gobelins","Lancier"),[
    {id:"gobelins-lancier-t1-01",tier:1,full:"/media/Avatars_Ennemis/Gobelin_Lancier_T1.jpg",
      portrait:"/media/Avatars_Ennemis/Gobelin_Lancier_T1_square.jpg",source:"Gobelin_Lancier_T1.jpg"},
    {id:"gobelins-lancier-t1-02",tier:1,full:"/media/Avatars_Ennemis/gobelin_lancier_t1_2.png",
      portrait:"/media/Avatars_Ennemis/gobelin_lancier_t1_2_square.png",source:"gobelin_lancier_t1_2.png"}]);
  assert.deepEqual(de("Hommes-bêtes","Traqueur").map(a=>[a.id,a.tier]),[["hommes-betes-traqueur-t2-01",2]],"accents");
  assert.equal(de("Hommes-bêtes","Traqueur")[0].full,"/media/Avatars_Ennemis/Homme-b%C3%AAte_Traqueur_T2.jpg");
  assert.deepEqual(de("Voleurs","Chef").map(a=>a.id),["voleurs-chef-t3-01"],"la faction, au pluriel ou non");
  assert.deepEqual(de("Culte des morts","Chef").map(a=>a.id),["culte-des-morts-chef-t4-01"],"le premier mot de la faction");
  assert.deepEqual(de("Culte des morts","Squelette guerrier").map(a=>a.id),["culte-des-morts-squelette-guerrier-t1-01"],
    "une ligne qu'une seule faction a se lit seule");
  assert.deepEqual(de("Orcs","Archer").map(a=>a.id),["orcs-archer-t2-01"],"la faction dans le sous-dossier");
  assert.deepEqual(de("Créatures","Troll"),[],"il manque le carré");
  assert.ok(warnings.some(w=>/creatures-troll-t4-01 : il manque le carré/.test(w)));
  assert.ok(warnings.some(w=>/Humain_Chef_T3\.jpg : « Humain_Chef » vaut pour Voleurs, Culte des morts, Cour de sang/.test(w)));
  assert.ok(warnings.some(w=>/Archer_T1\.jpg : « Archer » vaut pour/.test(w)));
  assert.ok(warnings.some(w=>/Bidule_T1\.jpg : ligne d'ennemi inconnue/.test(w)));
  assert.ok(warnings.some(w=>/Gobelin_Lancier\.jpg : nom sans « Peuple_Ligne_T1 »/.test(w)));

  // 2. L'avatar d'un ennemi : un de sa ligne et de son tier, un autre que ceux déjà tirés tant qu'il en reste ; sans
  // avatar à son tier, aucun (ses initiales).
  const catalogue={rows};
  const fiche=code=>enemyArchetypes.rows.find(a=>a.code===code);
  const lancier=fiche("goblin_spearman_novice");
  assert.equal(lancier.tier,1);
  assert.equal(enemyAvatarFor(catalogue,lancier,{random:()=>0}).id,"gobelins-lancier-t1-01");
  assert.equal(enemyAvatarFor(catalogue,lancier,{random:()=>0.99}).id,"gobelins-lancier-t1-02");
  assert.deepEqual(enemyAvatarFor(catalogue,lancier,{random:()=>0,inUse:new Set(["gobelins-lancier-t1-01"])}),
    {id:"gobelins-lancier-t1-02",full:"/media/Avatars_Ennemis/gobelin_lancier_t1_2.png",
      portrait:"/media/Avatars_Ennemis/gobelin_lancier_t1_2_square.png"});
  assert.equal(enemyAvatarFor(catalogue,lancier,{random:()=>0,inUse:new Set(["gobelins-lancier-t1-01","gobelins-lancier-t1-02"])}).id,
    "gobelins-lancier-t1-01","tous tirés : on en reprend un");
  const veteran=enemyArchetypes.rows.find(a=>a.faction==="Gobelins"&&a.ligne==="Lancier"&&a.tier===3);
  assert.equal(enemyAvatarFor(catalogue,veteran),null,"pas d'avatar au tier 3");
  assert.equal(enemyAvatarFor({rows:[]},lancier),null);
  assert.equal(enemyAvatarFor(undefined,lancier),null);
  const chefs=enemyArchetypes.rows.filter(a=>a.faction==="Culte des morts"&&a.ligne==="Chef"&&a.tier===4);
  assert.ok(chefs.length>1&&chefs.every(c=>enemyAvatarFor(catalogue,c)?.id==="culte-des-morts-chef-t4-01"),
    "les chefs 2 à 4, tous au tier 4, le partagent");
}

// 3. Les noms que propose le Design Lab (onglet Images, Ennemis types) sont bien reconnus : un par faction, ligne et tier,
// et pour les chefs un par nom, que le chef de ce nom reçoit.
{
  const items=Coverage.listExpected(reference).find(s=>s.key==="enemies").groups.flatMap(g=>g.items);
  const essai=buildEnemyAvatarCatalog(items.flatMap(i=>[{path:i.file+".jpg",...HAUT},{path:i.file+"_square.jpg",...CARRE}]),reference);
  assert.deepEqual(essai.warnings,[]);
  assert.equal(essai.rows.reduce((n,r)=>n+r.avatars.length,0),items.length);
  for(const a of enemyArchetypes.rows) assert.ok(enemyAvatarFor(essai,a),a.code);
  const noms=enemyChiefNames(reference);
  for(const a of enemyArchetypes.rows.filter(x=>x.ligne==="Chef")) for(const nom of noms.get(a.faction)){
    assert.equal(enemyAvatarFor(essai,a,{name:nom})?.id,essai.rows.find(r=>r.faction===a.faction&&r.ligne==="Chef").avatars
      .find(x=>x.tier===a.tier&&x.nom===nom).id,a.code+" "+nom);
  }
}

// 3b. Le nom du chef dans le fichier (Idan, 2026-12-25 : « Nom dans le fichier ») : le nom entier ou son premier mot,
// accents, œ et apostrophes indifférents ; le chef de ce nom prend cet avatar ; un chef sans le sien, un avatar sans nom
// (jamais celui d'un autre chef) ; sans nom (l'armée de l'usurier), n'importe lequel.
{
  const fichiers=[
    {path:"Gobelin_Chef_T3_Garm.jpg",...HAUT},{path:"Gobelin_Chef_T3_Garm_square.jpg",...CARRE},
    {path:"Gobelin_Chef_T3_Skrag_Bouche-d_Egout.jpg",...HAUT},{path:"Gobelin_Chef_T3_Skrag_Bouche-d_Egout_square.jpg",...CARRE},
    {path:"Culte_Chef_T3_Soeur_Cendre.jpg",...HAUT},{path:"Culte_Chef_T3_Soeur_Cendre_square.jpg",...CARRE},
    {path:"Cour_Chef_T4_Valerien_d_Ombreval.jpg",...HAUT},{path:"Cour_Chef_T4_Valerien_d_Ombreval_square.jpg",...CARRE},
    {path:"Orc_Chef_T3_Le_Balafre.jpg",...HAUT},{path:"Orc_Chef_T3_Le_Balafre_square.jpg",...CARRE},
    {path:"Gobelin_Lancier_T1_Bob.jpg",...HAUT},{path:"Gobelin_Lancier_T1_Bob_square.jpg",...CARRE}
  ];
  const {rows,warnings}=buildEnemyAvatarCatalog(fichiers,reference);
  const de=(faction,ligne)=>rows.find(r=>r.faction===faction&&r.ligne===ligne).avatars;
  assert.deepEqual(de("Gobelins","Chef").map(a=>[a.id,a.nom]),[["gobelins-chef-t3-01-garm-le-balafre","Garm le Balafré"],
    ["gobelins-chef-t3-01-skrag-bouche-d-egout","Skrag Bouche-d'Égout"]],"le premier mot ou le nom entier, accents rétablis");
  assert.deepEqual(de("Culte des morts","Chef").map(a=>a.nom),["Sœur Cendre"],"œ");
  assert.deepEqual(de("Cour de sang","Chef").map(a=>[a.tier,a.nom]),[[4,"Valérien d'Ombreval"]],"apostrophe");
  assert.deepEqual(de("Orcs","Chef").map(a=>a.nom),["Le Balafre"],"un nom absent de la liste est gardé");
  assert.ok(warnings.some(w=>/Orc_Chef_T3_Le_Balafre\.jpg : « Le Balafre » n'est pas dans les noms des chefs \(Orcs\), à ajouter/.test(w)));
  assert.deepEqual(de("Gobelins","Lancier").map(a=>[a.id,a.nom]),[["gobelins-lancier-t1-01",undefined]],"seuls les chefs ont un nom");
  assert.ok(warnings.some(w=>/Gobelin_Lancier_T1_Bob\.jpg : « Bob » ignoré, seuls les chefs ont un nom/.test(w)));
  const caid=enemyArchetypes.rows.find(a=>a.code==="goblin_chief_1");
  const avec=extra=>buildEnemyAvatarCatalog([...fichiers,...extra],reference);
  assert.equal(enemyAvatarFor({rows},caid,{name:"Garm le Balafré"}).id,"gobelins-chef-t3-01-garm-le-balafre");
  assert.equal(enemyAvatarFor({rows},caid,{name:"Skrag Bouche-d'Égout",random:()=>0}).id,"gobelins-chef-t3-01-skrag-bouche-d-egout");
  assert.equal(enemyAvatarFor({rows},caid,{name:"Nubbz le Gras"}),null,"jamais l'avatar d'un autre chef");
  const sansNom=avec([{path:"Gobelin_Chef_T3.jpg",...HAUT},{path:"Gobelin_Chef_T3_square.jpg",...CARRE}]);
  assert.equal(enemyAvatarFor(sansNom,caid,{name:"Nubbz le Gras"}).id,"gobelins-chef-t3-01","un avatar sans nom");
  assert.ok(enemyAvatarFor({rows},caid,{random:()=>0.99}),"sans nom de chef : n'importe lequel");
  const grand=enemyArchetypes.rows.find(a=>a.code==="goblin_chief_2");
  assert.equal(enemyAvatarFor({rows},grand,{name:"Garm le Balafré"}),null,"un avatar par tier");
  // La lettre donne son nom au chef : buildEnemies le passe à makeBase.
  const missions=fs.readFileSync(path.join(ROOT,"game-core","missions.js"),"utf8");
  assert.match(missions,/makeBase\(arch,\{chief,name:chief\?offer\.fields\?\.boss\|\|null:null\}\)/);
}

// 3c. Les premiers dépôts d'Idan (2026-12-25) : un suffixe ajouté au dépôt, différent pour le 9:16 et le carré
// (« Gobelin_archer_T1_9fac6cec.jpg », « Gobelin_archer_T1_square_d9d38786.jpg ») ; des lignes nommées par leurs armes
// (« Gobelin_dagues_T1 » : l'Assassin, « Orc_epee_bouclier_T1 » : le Guerrier) ; « HommeBete » en un mot.
{
  const fichiers=[
    {path:"Gobelin_archer_T1_9fac6cec.jpg",...HAUT},{path:"Gobelin_archer_T1_square_d9d38786.jpg",...CARRE},
    {path:"Gobelin_dagues_T2_2846c214.jpg",...HAUT},{path:"Gobelin_dagues_T2_square_93e40930.jpg",...CARRE},
    {path:"Orc_epee_bouclier_T3_c7af6f2d.jpg",...HAUT},{path:"Orc_epee_bouclier_T3_square_34156748.jpg",...CARRE},
    {path:"HommeBete_arbaletrier_T4_4e664273.jpg",...HAUT},{path:"HommeBete_arbaletrier_T4_square_a6dc0b43.jpg",...CARRE},
    {path:"Orc_lancier_T2_74ea5341.jpg",...HAUT},{path:"Orc_lancier_T2_square_1010eb38.jpg",...CARRE},
    {path:"Gobelin_Chef_T3_Garm_5e973ab9.jpg",...HAUT},{path:"Gobelin_Chef_T3_Garm_square_67ff8a62.jpg",...CARRE}
  ];
  const {rows,warnings}=buildEnemyAvatarCatalog(fichiers,reference);
  assert.deepEqual(warnings,[]);
  const ids=rows.flatMap(r=>r.avatars.map(a=>a.id));
  assert.deepEqual(ids,["gobelins-archer-t1-01","gobelins-assassin-t2-01","gobelins-chef-t3-01-garm-le-balafre",
    "orcs-lancier-t2-01","orcs-guerrier-t3-01","hommes-betes-arbaletrier-t4-01"]);
  assert.equal(rows.find(r=>r.faction==="Gobelins"&&r.ligne==="Archer").avatars[0].portrait,
    "/media/Avatars_Ennemis/Gobelin_archer_T1_square_d9d38786.jpg","le 9:16 et le carré réunis malgré leurs suffixes");
}

// 4. Le chargement du jeu, l'index PHP et la création des ennemis en mission.
{
  const source=fs.readFileSync(path.join(ROOT,"prototype-web","reference-data.js"),"utf8");
  assert.match(source,/fetch\("\/api\/ennemis\.php"/);
  assert.match(source,/buildEnemyAvatarCatalog\(/);
  assert.match(source,/const ennemis = loadEnemyAvatarCatalog\(data\);[^]*data\.enemyAvatars = await ennemis;/);
  const php=fs.readFileSync(path.join(ROOT,"prototype-web","api","ennemis.php"),"utf8");
  assert.match(php,/avatar_find_dir\(\$site, \['media', 'avatars_ennemis'\]\)/);
  assert.match(php,/\.cache\/ennemis-index\.json/);
  const mission=fs.readFileSync(path.join(ROOT,"prototype-web","mission.js"),"utf8");
  assert.equal((mission.match(/buildEnemies\(offer,\(arch,who\)=>missionEnemyBase\(arch,used,who\)\)/g)||[]).length,2,
    "missions et armée de l'usurier");
  assert.doesNotMatch(mission,/buildEnemies\(offer,arch=>createCharacter/);
  assert.match(mission,/enemyAvatarFor\(game\.referenceData\?\.enemyAvatars,arch,\{inUse:used,name\}\)/);
  assert.match(fs.readFileSync(path.join(ROOT,"prototype-web","index.html"),"utf8"),/avatar-catalog\.js/);
}
console.log("Avatars des ennemis : noms, lignes et tiers, attribution en mission — OK");
