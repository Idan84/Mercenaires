"use strict";
// Les décors debout de la vue ISO (doc 22 § 4, prototype-web/mission-decors.js) : variantes, tailles, fichiers.
const assert=require("assert");
const fs=require("fs");
const path=require("path");
const {MISSION_DECORS:D}=require("../prototype-web/mission-decors.js");
const ROOT=path.join(__dirname,"..");

// Chaque décor dressé existe dans terrain-decors.json : sur une case pour les SPRITES, sur une arête pour les ARETES.
const decors=new Map(require("../data/reference/terrain-decors.json").rows.map(r=>[r.code,r]));
for(const code of Object.keys(D.SPRITES)){ assert.ok(decors.has(code),code); assert.ok(!decors.get(code).arete,code); }
for(const code of Object.keys(D.ARETES)){ assert.ok(decors.has(code),code); assert.ok(decors.get(code).arete,code); }
assert.ok(D.aUnSprite("foret")&&D.aUnSprite("mur")&&D.aUnSprite("muret")&&D.aUnSprite("palissade"));
assert.ok(!D.aUnSprite("marais")&&!D.aUnSprite("tonneaux"));

// La variante d'une case ne change pas d'un appel à l'autre ; plusieurs variantes sortent sur une forêt.
assert.deepStrictEqual(D.variante("foret",4,5),D.variante("foret",4,5));
const vues=new Set();
for(let q=0;q<13;q++) for(let r=0;r<9;r++) vues.add(D.variante("foret",q,r)[0]);
assert.strictEqual(vues.size,D.SPRITES.foret.length);
assert.strictEqual(D.variante("marais",0,0),null);

// Les tailles : 1200 px du master pour une largeur de losange ; le premier plan seulement là où Chatty l'a dessiné.
const dw=84.8528,i=D.images("mur",3,3,dw);
assert.ok(Math.abs(i.base.width-dw)<1e-9);
assert.ok(Math.abs(i.base.height-2*dw)<1e-9);
assert.strictEqual(i.avant,null);
const b=D.images("buissons",2,2,dw);
assert.ok(b.avant&&b.avant.src.endsWith("-avant.webp"));
assert.ok(Math.abs(b.avant.width-2000*dw/1200)<1e-9);
// Le point d'appui de Chatty (195,5 px du bas) est la demi-hauteur du losange : 1200 × cos 71° / 2.
assert.ok(Math.abs(D.APPUI-1200*Math.cos(71*Math.PI/180)/2)<0.2);

// Les profondeurs : la base juste derrière le centre de sa case, le premier plan sur la pointe avant, une arête au
// milieu de son côté (une demi-case devant le centre), un poteau sur son sommet.
const demi=D.profondeur(0,D.DEMI);
assert.ok(Math.abs(demi-30*Math.sin(71*Math.PI/180)*Math.SQRT1_2)<1e-9);
assert.ok(b.base.z<-2*demi&&b.avant.z===0);

// Les arêtes ramenées au côté sud (montant) ou ouest (descendant) de leur case de référence ; la face de la palissade
// vue par la caméra : l'intérieur du camp est la case enregistrée.
assert.deepStrictEqual(D.normaliser({q:3,r:3,side:3}),{q:3,r:3,sens:"montant",face:"dehors"});
assert.deepStrictEqual(D.normaliser({q:3,r:3,side:1}),{q:3,r:2,sens:"montant",face:"dedans"});
assert.deepStrictEqual(D.normaliser({q:3,r:3,side:2}),{q:3,r:3,sens:"descendant",face:"dehors"});
assert.deepStrictEqual(D.normaliser({q:3,r:3,side:0}),{q:4,r:3,sens:"descendant",face:"dedans"});
// Deux segments de palissade côte à côte : deux images et trois poteaux (le sommet commun n'en a qu'un).
const centre=(q,r)=>({x:44+60*q,y:44+60*r});
const p2=D.aretes([{q:3,r:3,side:3,code:"palissade"},{q:4,r:3,side:3,code:"palissade"}],centre,30,dw);
assert.strictEqual(p2.filter(a=>a.src.endsWith("palissade-montant-dehors.webp")).length,2);
assert.strictEqual(p2.filter(a=>a.src.endsWith("palissade-poteau.webp")).length,3);
assert.ok(p2.every(a=>a.src.startsWith(D.DOSSIER_ARETES)));
assert.ok(Math.abs(p2[0].z-demi)<1e-9);
// Le côté nord d'une case, vu de l'intérieur : la face aux traverses ; les tombes et les caisses n'ont pas de poteau.
assert.ok(D.aretes([{q:3,r:3,side:1,code:"palissade"}],centre,30,dw)[0].src.endsWith("palissade-montant-dedans.webp"));
assert.strictEqual(D.aretes([{q:3,r:3,side:2,code:"tombe"},{q:3,r:4,side:2,code:"caisses"}],centre,30,dw).length,2);
// Le point d'appui des arêtes : (900 ; 2300) sur 1800 × 2700.
assert.ok(Math.abs(p2[0].ox-900*dw/1200)<1e-9&&Math.abs(p2[0].oy-2300*dw/1200)<1e-9);

// La maison (étape 4) : le plan gardé sur ses cases par housePlan ; façades sud et ouest, murs du fond, porte, toit.
const grid=require("../game-core/combat-grid.js").createCombatGrid({reference:{combatCells:require("../data/reference/combat-cells.json"),
  combatEdges:require("../data/reference/combat-edges.json"),terrainDecors:require("../data/reference/terrain-decors.json")}});
const plan=grid.housePlan({q:5,r:1},4,3,{wall:"maison",floor:"plancher",door:1});
assert.deepStrictEqual(plan[0].plan,{q:5,r:1,w:4,h:3});
const M=D.maisons(plan,centre,30,dw),role=r=>M.images.filter(i=>i.role===r);
assert.strictEqual(M.parCase.size,12);
assert.strictEqual(role("toit").length,1);
assert.ok(role("toit")[0].src.endsWith("toit-3x4.webp"));                  // 3 rangées (sud) × 4 colonnes (ouest)
// La porte (ici dans le mur nord) : porte-montant, un mur du fond ; les façades : la rangée sud et la colonne ouest.
const porte=M.images.find(i=>i.src.includes("porte-"));
assert.ok(porte.src.endsWith("porte-montant.webp")&&porte.role==="mur"&&porte.r===1);
assert.ok(role("facade").every(i=>i.q===5||i.r===3));
assert.strictEqual(role("facade").length,6);                                // 4 au sud + 2 à l'ouest (coin compté une fois)
assert.strictEqual(role("soubassement").length,role("facade").filter(i=>!i.src.includes("porte-")).length);
// Le toit devant les murs de sa maison : plus près de la caméra que la façade la plus avancée.
assert.ok(role("toit")[0].z>-60&&role("toit")[0].z<D.profondeur(-4*30,3*30));
// Une porte dans le mur est ou ouest : porte-descendant ; sans plan, rien.
const est=D.maisons(grid.housePlan({q:2,r:2},3,3,{door:2}),centre,30,dw).images.find(i=>i.src.includes("porte-"));
assert.ok(est&&est.src.endsWith("porte-descendant.webp"));
assert.strictEqual(D.maisons([{q:1,r:1,code:"maison"}],centre,30,dw).images.length,0);

// Les images sont dans le jeu, en WebP ; le module est chargé avant mission.js.
for(const f of D.fichiers()) assert.ok(fs.existsSync(path.join(ROOT,"prototype-web",f)),f);
const html=fs.readFileSync(path.join(ROOT,"prototype-web/index.html"),"utf8");
assert.ok(html.indexOf('src="mission-decors.js"')>0&&html.indexOf('src="mission-decors.js"')<html.indexOf('src="mission.js"'));

console.log("mission-decors : ok");
