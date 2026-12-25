"use strict";

// Vue ISO du combat (doc 21 ; Idan, 2026-12-25 : « C'est possible de garder deux vues ? Le mode tactique et le mode
// ISO ? ») : la projection de l'angle B (plateau tourné de 45°, incliné de 71°, sans point de fuite), sa réciproque, la
// boîte de la carte projetée et la pose des pions sur leur case. Module pur, sans écran : mission.js s'en sert quand la
// vue ISO est choisie ; la vue tactique (de dessus) ne passe pas par ici.
const MISSION_ISO=(()=>{
  const C=Math.SQRT1_2;                       // cos 45° : la rotation du plateau
  const K=Math.cos(71*Math.PI/180);           // le plateau incliné de 71° : une profondeur paraît 0,326 fois plus courte
  const CELL=60;                              // une case de la carte à plat, en pixels de la carte (mission.js)
  const DW=CELL*Math.SQRT2;                   // largeur du losange d'une case dans la vue (84,9 px au zoom 1)
  const DH=DW*K;                              // hauteur du losange (27,6 px au zoom 1)

  // Un point de la carte à plat (x vers l'est, y vers le sud) dans la vue, avant le décalage de la boîte. L'est part en
  // haut à droite, le sud en bas à droite, comme dans la maquette validée.
  function project(x,y){ return {x:C*(x+y),y:K*C*(y-x)}; }
  // L'inverse pour un écart : un glissé à l'écran (pixels de la vue) devient un écart sur la carte à plat.
  function unproject(dx,dy){ const a=dx/C,b=dy/(K*C); return {x:(a-b)/2,y:(a+b)/2}; }
  // La boîte de la carte projetée : ses quatre coins, le plus petit x et y, sa largeur et sa hauteur.
  function box(width,height){
    const pts=[[0,0],[width,0],[0,height],[width,height]].map(([x,y])=>project(x,y));
    const xs=pts.map(p=>p.x),ys=pts.map(p=>p.y),minX=Math.min(...xs),minY=Math.min(...ys);
    return {minX,minY,width:Math.max(...xs)-minX,height:Math.max(...ys)-minY};
  }
  // Le point de la carte à plat dans la vue ISO, la boîte ramenée en (0 ; 0).
  function viewPoint(x,y,width,height){ const b=box(width,height),p=project(x,y); return {x:p.x-b.minX,y:p.y-b.minY}; }
  // La transformation CSS du plateau, à la suite du déplacement et du zoom de la caméra (origine en haut à gauche).
  function transform(width,height){
    const b=box(width,height);
    return `translate(${-b.minX}px,${-b.minY}px) rotateX(71deg) rotateZ(-45deg)`;
  }

  // Les pions (doc 21, Idan, 2026-12-25) : 120 px de large au zoom de départ (1,9 sur 1920 × 1080), soit 0,745 losange ;
  // les toiles des pions V2 (1040 × 1760) et de l'écu (650 × 1100) ont le même rapport. Le pied du pion est posé sous le
  // centre de sa case : son bord avant descend de « descente » hauteur de losange (nos mercenaires 0,38, l'écu 0,22), et
  // le pion glisse vers la gauche de 0,05 largeur de losange.
  const PION={width:120/1.9,ratio:1760/1040};
  const POSE={v2:{descente:0.38,socle:900/1040,ax:0.5,ay:1758/1760},ecu:{descente:0.22,socle:412/650,ax:319.5/650,ay:1090/1100}};
  const DECALAGE=0.05;
  // Les grandes créatures : un pion agrandi au centre de leurs cases (la longue garde la taille d'un pion).
  const TAILLE={normale:1,longue:1,grande:2,enorme:3};
  function size(taille="normale"){ const k=TAILLE[taille]||1; return {width:PION.width*k,height:PION.width*PION.ratio*k}; }
  // Le point de la carte à plat où se pose le bord avant du pied, pour un pion dont la case (ou le centre de ses cases)
  // est en (x ; y). Descendre à l'écran, c'est aller vers le sud-ouest de la carte ; aller à gauche, vers le nord-ouest.
  function anchor(x,y,kind="v2"){
    const pose=POSE[kind]||POSE.v2,t=pose.descente*DH/K,s=DECALAGE*DW;
    return {x:x-(t+s)*C,y:y+(t-s)*C};
  }
  // Les ombres posées au sol, en pixels de la carte à plat autour du pied : l'ombre portée (un disque, qui paraît une
  // ellipse 3 fois plus large que haute) vers le bas à droite de l'écran, et le trait de contact le long du bord avant.
  function shadows(kind="v2",taille="normale"){
    const pose=POSE[kind]||POSE.v2,ws=size(taille).width*pose.socle,off=unproject(ws*0.15,ws*0.03);
    return {cast:{d:ws*1.3,x:off.x,y:off.y},contact:{w:ws*1.04,h:ws*0.07/K}};
  }
  // La caméra de la vue ISO, plus près des combattants (Idan : « Je veux qu'on soit bien plus près des combattants. On
  // est toujours trop loin. C'est un jeu d'escarmouche, pas un wargame lointain. ») : environ 5 cases dans la largeur.
  const CAMERA={cells:5,zoomMax:5};
  function cameraScale(stageWidth){ return stageWidth>0?stageWidth/(CAMERA.cells*DW):1; }

  return {C,K,CELL,DW,DH,project,unproject,box,viewPoint,transform,PION,POSE,DECALAGE,size,anchor,shadows,CAMERA,cameraScale};
})();
if(typeof module!=="undefined") module.exports={MISSION_ISO};
