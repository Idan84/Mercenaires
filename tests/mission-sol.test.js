"use strict";
// Le sol de la vue ISO (doc 22 § 3, prototype-web/mission-sol.js) : sol de chaque case, grille de Chatty, cadre, calcul.
const assert=require("assert");
const fs=require("fs");
const path=require("path");
const {MISSION_SOL:S}=require("../prototype-web/mission-sol.js");
const ROOT=path.join(__dirname,"..");

// Le sol de chaque type de case : les autres (terrain, végétation, forêt, mur) restent en herbe (0).
assert.strictEqual(S.solDeCase("terrain"),0);
assert.strictEqual(S.solDeCase("foret"),0);
assert.strictEqual(S.solDeCase("mur"),0);
assert.strictEqual(S.solDeCase("boue"),1);
assert.strictEqual(S.solDeCase("eboulis"),2);
assert.strictEqual(S.solDeCase("eau_peu_profonde"),3);
assert.strictEqual(S.solDeCase("eau_profonde"),3);
assert.strictEqual(S.solDeCase("plancher"),4);
assert.strictEqual(S.solDeCase("gouffre"),5);
// Chaque type de case qui a un sol existe dans combat-cells.json.
const cases=new Set(require("../data/reference/combat-cells.json").rows.map(r=>r.code));
for(const code of Object.keys(S.PAR_CASE)) assert.ok(cases.has(code),code);

// La grille de Chatty : x suit le sud (r), y le retour des colonnes ; la marge reprend la case la plus proche.
const g=S.grille(3,2,(q,r)=>q===2&&r===0?"eau_peu_profonde":"terrain");
assert.strictEqual(g.length,3+S.MARGE.avant+S.MARGE.apres);
assert.strictEqual(g[0].length,2+S.MARGE.avant+S.MARGE.apres);
const y=(q)=>3-1-q+S.MARGE.apres,x=(r)=>r+S.MARGE.avant;
assert.strictEqual(g[y(2)][x(0)],3);                   // la case d'eau
assert.strictEqual(g[y(2)][x(1)],0);
assert.strictEqual(g[y(0)][x(0)],0);
assert.strictEqual(g[0][0],3);                         // la marge nord-est reprend l'eau du coin
// Le cadre de l'image sur la carte, en cases.
assert.deepStrictEqual(S.cadre(13,9),{left:-1,top:-1,cols:16,rows:12});
// L'empreinte change avec la grille.
assert.notStrictEqual(S.cle(g,96),S.cle(S.grille(3,2,()=> "terrain"),96));

// Le calcul de Chatty : une image de la taille de la grille, opaque ; loin des bords, la couleur du sol de la case.
const uni=(r,gg,b)=>({width:4,height:4,data:new Uint8ClampedArray(64).map((_,i)=>[r,gg,b,255][i%4])});
const maps=[uni(40,120,40),uni(80,90,60),uni(120,120,120),uni(40,80,200),uni(150,110,60),uni(10,10,10),
  uni(90,80,70),uni(130,130,120),uni(70,60,50),uni(100,70,40)];
const grid=[[0,0,0,0],[0,3,3,0],[0,3,3,0],[0,0,0,0]],T=S.terrain(grid,8,maps);
assert.strictEqual(T.width,32);assert.strictEqual(T.height,32);assert.strictEqual(T.data.length,32*32*4);
for(let i=3;i<T.data.length;i+=4) assert.strictEqual(T.data[i],255);
const px=(X,Y)=>Array.from(T.data.slice((Y*32+X)*4,(Y*32+X)*4+3));
assert.deepStrictEqual(px(1,1),[40,120,40]);           // l'herbe, au coin
assert.deepStrictEqual(px(16,16),[40,80,200]);         // l'eau, au centre

// Les textures sont dans le jeu, en WebP, et le module est chargé avant mission.js.
for(const f of S.FICHIERS) assert.ok(fs.existsSync(path.join(ROOT,"prototype-web",f)),f);
const html=fs.readFileSync(path.join(ROOT,"prototype-web/index.html"),"utf8");
assert.ok(html.indexOf('src="mission-sol.js"')>0&&html.indexOf('src="mission-sol.js"')<html.indexOf('src="mission.js"'));

console.log("mission-sol : ok");
