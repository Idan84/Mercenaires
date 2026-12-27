"use strict";
// Les décors debout de la vue ISO (doc 22 § 4, prototype-web/mission-decors.js) : variantes, tailles, fichiers.
const assert=require("assert");
const fs=require("fs");
const path=require("path");
const {MISSION_DECORS:D}=require("../prototype-web/mission-decors.js");
const ROOT=path.join(__dirname,"..");

// Chaque décor dressé existe dans terrain-decors.json et n'est pas un décor d'arête (muret, palissade…).
const decors=new Map(require("../data/reference/terrain-decors.json").rows.map(r=>[r.code,r]));
for(const code of Object.keys(D.SPRITES)){ assert.ok(decors.has(code),code); assert.ok(!decors.get(code).arete,code); }
assert.ok(D.aUnSprite("foret")&&D.aUnSprite("mur")&&!D.aUnSprite("muret")&&!D.aUnSprite("marais"));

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

// Les images sont dans le jeu, en WebP ; le module est chargé avant mission.js.
for(const f of D.fichiers()) assert.ok(fs.existsSync(path.join(ROOT,"prototype-web",f)),f);
const html=fs.readFileSync(path.join(ROOT,"prototype-web/index.html"),"utf8");
assert.ok(html.indexOf('src="mission-decors.js"')>0&&html.indexOf('src="mission-decors.js"')<html.indexOf('src="mission.js"'));

console.log("mission-decors : ok");
