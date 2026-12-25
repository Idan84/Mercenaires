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
