"use strict";
// Vue ISO du combat (doc 21, prototype-web/mission-iso.js) : projection, réciproque, boîte, pose des pions, ombres.
const assert=require("assert");
const {MISSION_ISO:I}=require("../prototype-web/mission-iso.js");
const near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,`${a} ≠ ${b}`);

// Le losange d'une case : 84,9 × 27,6 px au zoom 1, environ 3 fois plus large que haut.
near(I.DW,84.8528,1e-3);near(I.DH,27.626,1e-3);
// L'est part en haut à droite, le sud en bas à droite (la maquette validée).
let p=I.project(60,0);assert.ok(p.x>0&&p.y<0);
p=I.project(0,60);assert.ok(p.x>0&&p.y>0);
// Une case vue : sa largeur est celle du losange, sa hauteur celle du losange.
near(I.project(60,60).x-I.project(0,0).x,I.DW);
near(I.project(0,60).y-I.project(60,0).y,I.DH);
// La réciproque d'un écart.
for(const [x,y] of [[10,0],[0,10],[37,-12],[-5,80]]){ const s=I.project(x,y),g=I.unproject(s.x,s.y); near(g.x,x);near(g.y,y); }
// La boîte de la carte 13 × 9 (88 + 60 × cases) : ses coins ramenés en (0 ; 0), tout dedans.
const W=88+60*13,H=88+60*9,b=I.box(W,H);
for(const [x,y] of [[0,0],[W,0],[0,H],[W,H],[W/2,H/2]]){ const v=I.viewPoint(x,y,W,H); assert.ok(v.x>=-1e-9&&v.y>=-1e-9&&v.x<=b.width+1e-9&&v.y<=b.height+1e-9); }
assert.match(I.transform(W,H),/^translate\(-?[\d.]+px,-?[\d.]+px\) rotateX\(71deg\) rotateZ\(-45deg\)$/);
// Les pions : 120 px au zoom 1,9, soit 0,745 losange ; même rapport pour le V2 et l'écu.
near(I.size().width*1.9,120);near(I.size().width/I.DW,0.7446,1e-3);near(I.size().height/I.size().width,1760/1040);
near(I.POSE.ecu.ay,1090/1100);
assert.deepStrictEqual([I.size("grande").width/I.size().width,I.size("enorme").width/I.size().width,I.size("longue").width/I.size().width],[2,3,1]);
// La pose (doc 21) : le bord avant du pied 0,38 losange sous le centre de la case pour nos mercenaires, 0,22 pour
// l'écu ; 0,05 losange à gauche pour les deux.
for(const [kind,descente] of [["v2",0.38],["ecu",0.22]]){
  const a=I.anchor(300,200,kind),c=I.project(300,200),s=I.project(a.x,a.y);
  near((s.y-c.y)/I.DH,descente);near((c.x-s.x)/I.DW,0.05);
}
// Les ombres : l'ombre portée part vers le bas à droite de l'écran, le contact est plus long que haut.
const sh=I.shadows("v2"),o=I.project(sh.cast.x,sh.cast.y);
assert.ok(o.x>0&&o.y>0);assert.ok(sh.contact.w>0&&sh.contact.h>0&&sh.cast.d>sh.contact.w);
// La caméra plus près : environ 5 cases dans la largeur de l'écran.
near(I.cameraScale(I.CAMERA.cells*I.DW),1);assert.strictEqual(I.CAMERA.cells,5);assert.strictEqual(I.cameraScale(0),1);
console.log("mission-iso ok");

// Le cavalier et sa monture sur leur socle (cotes de Chatty, assets-src/Pions/montures/*/README.md) : décalages à
// l'écran en unités du master, une largeur de losange valant 270 (une case), 292 (deux cases) ou 230 (2 × 2) unités.
{
  const I=require("../prototype-web/mission-iso.js").MISSION_ISO,c=(q,r)=>({x:q*I.CELL+I.CELL/2,y:r*I.CELL+I.CELL/2});
  const ecart=(p,o,s)=>{ const a=I.project(p.x,p.y),b=I.project(o.x,o.y); return [Math.round((a.x-b.x)/s*100)/100,Math.round((a.y-b.y)/s*100)/100]; };
  // Une case, V2 : l'unité part du pion (s = P / 187, la plaque b = P / 196) ; le cavalier fait un pion, 120 px au départ.
  const un=I.mounted("normale",[c(3,3)]),s1=I.PION.width/187,b1=I.PION.width/196;
  assert.equal(un.socle,"socle-1");
  assert.deepEqual(ecart(un.cavalier,c(3,3),s1),[29,15]);
  assert.deepEqual(ecart(un.monture,c(3,3),s1),[-58,29]);
  assert.deepEqual([un.plaque.left/b1,un.plaque.top/b1,un.plaque.width/b1,un.plaque.height/b1].map(v=>Math.round(v)),[-120,-43,240,120]);
  assert.ok(Math.abs(un.cavalier.width-I.PION.width)<1e-9&&Math.abs(un.monture.width-104*s1)<1e-9);
  assert.equal(Math.round(un.cavalier.width*1.9),120,"le cavalier fait 120 px au zoom de départ");
  // Deux cases : la monture sur la tête (case du cavalier), le cavalier sur la croupe ; la plaque au milieu, son sens.
  const s2=I.DW/292,deux=I.mounted("longue",[c(3,3),c(2,3)]);
  assert.equal(deux.socle,"socle-2-montant","croupe en bas à gauche : montante");
  assert.equal(I.mounted("longue",[c(3,3),c(3,4)]).socle,"socle-2-descendant","croupe en bas à droite : descendante");
  assert.equal(I.mounted("longue",[c(3,3),c(3,2)]).socle,"socle-2-descendant","croupe en haut à gauche : descendante");
  assert.deepEqual(ecart(deux.monture,c(3,3),s2),[0,21]);
  assert.deepEqual(ecart(deux.cavalier,c(2,3),s2),[0,21]);
  assert.deepEqual(ecart(deux.plaque,{x:(c(3,3).x+c(2,3).x)/2,y:c(3,3).y},s2),[0,0]);
  // 2 × 2 : tout part du centre des quatre cases ; pas de pion agrandi en plus.
  const s4=I.DW/230,quatre=I.mounted("grande",[c(3,3),c(3,2),c(2,3),c(2,2)]),M={x:c(2,2).x+I.CELL/2,y:c(2,2).y+I.CELL/2};
  assert.equal(quatre.socle,"socle-4");
  assert.deepEqual(ecart(quatre.monture,M,s4),[-58,17]);
  assert.deepEqual(ecart(quatre.cavalier,M,s4),[100,31]);
  assert.ok(Math.abs(quatre.monture.width-259*s4)<1e-9);
  assert.equal(I.mounted("enorme",[c(3,3)]),null,"pas de socle pour l'énorme");
  // La matrice à plat : reprojetée, l'image du socle ressort telle quelle à l'écran.
  const m=I.FLAT.match(/matrix\(([^)]+)\)/)[1].split(",").map(Number),v=[13,-7],f={x:m[0]*v[0]+m[2]*v[1],y:m[1]*v[0]+m[3]*v[1]},back=I.project(f.x,f.y);
  assert.ok(Math.abs(back.x-13)<1e-9&&Math.abs(back.y+7)<1e-9);
}
// Le recul d'un pion dressé : la profondeur de son pied devant le centre de sa case.
near(I.recul("v2"),0.38*I.DW*Math.sin(71*Math.PI/180),1e-9);
near(I.recul("ecu"),0.22*I.DW*Math.sin(71*Math.PI/180),1e-9);
console.log("Vue ISO : cavalier et monture sur leur socle (une case, deux cases, 2 × 2) — OK");

// Un pion caché, au sol ou glissé (Idan, 2026-12-27 : « Socle qui marche pas lorsqu'un allié est caché ») : l'opacité ou
// le filtre sur le pion entier aplatiraient sa 3D (l'écu se couche, le socle se dresse) ; en vue ISO ils vont sur ses
// pièces, le pion garde sa 3D.
{
  const css=require("node:fs").readFileSync(require("node:path").join(__dirname,"..","prototype-web","styles.css"),"utf8");
  assert.match(css,/\.mission-map\.iso \.mission-token:is\(\.camouflaged,\.down,\.is-dragged\)\{opacity:1;filter:none\}/);
  assert.match(css,/\.mission-map\.iso \.mission-token\.camouflaged>\*\{opacity:\.55\}/);
  assert.match(css,/\.mission-map\.iso \.mission-token\.down>\*\{opacity:\.5;filter:grayscale\(1\)\}/);
}
