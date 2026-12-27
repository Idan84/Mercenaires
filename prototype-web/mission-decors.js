"use strict";

// Les décors debout de la vue ISO du combat (doc 22, § 4 et § 8, étape 2 ; Idan, 2026-12-27 : « L'idée, c'est que ça
// soit beau. Si on perd trop de jouabilité, on avisera ») : la forêt, les buissons, le blé, les rochers et les murs de
// Chatty (assets-src/Decors/Cases/, FORET.md, VEGETATION.md), dressés face à la caméra comme les pions. Module pur, sans
// écran : mission.js l'appelle en vue ISO ; la vue tactique garde ses cases colorées.
const MISSION_DECORS=(()=>{
  // Les masters, à l'échelle commune de 1200 px par largeur de losange : [nom, largeur, hauteur, premier plan].
  // Le premier plan (« -avant ») passe devant le pion qui occupe la case : le feuillage devant les jambes, le sous-bois.
  const SPRITES={
    foret:[["foret-1",1870,2493,"foret-1-avant"],["foret-2",2418,2972,"foret-2-avant"],["foret-3",1588,2400,"foret-3-avant"],
      ["foret-4",1792,2400,"foret-4-avant"]],
    buissons:[["buissons-1",1280,2400,"buissons-1-avant"],["buissons-2",1280,2400,"buissons-2-avant"],
      ["buissons-3",1280,2400,"buissons-3-avant"]],
    ble_haut:[["ble_haut-1",1280,2400,"ble_haut-avant"],["ble_haut-2",1280,2400,"ble_haut-avant"]],
    gros_rocher:[["gros_rocher-1",1200,2400],["gros_rocher-2",1200,2400],["gros_rocher-3",1200,2400]],
    mur:[["mur-1",1200,2400],["mur-2",1200,2400]],
    maison:[["maison-mur-1",1200,2400],["maison-mur-2",1200,2400]],
  };
  const AVANT={"foret-1-avant":[3200,2600],"foret-2-avant":[3200,2600],"foret-3-avant":[3200,2600],"foret-4-avant":[3200,2600],
    "buissons-1-avant":[2000,2400],"buissons-2-avant":[2000,2400],"buissons-3-avant":[2000,2400],"ble_haut-avant":[2000,2400]};
  const MASTER=1200;
  // La profondeur vers la caméra d'un point de la carte à plat (à une constante près) : le plateau tourné de 45° et
  // incliné de 71° (mission-iso.js), elle ne dépend que de y − x. Chaque image dressée prend la profondeur de ce qu'elle
  // représente : le centre de sa case pour un décor ou un pion, le milieu de son arête, son sommet pour un poteau.
  const SIN=Math.sin(71*Math.PI/180);
  function profondeur(x,y){ return SIN*Math.SQRT1_2*(y-x); }
  // Les décors d'arête (Aretes/, PLACEMENT.md) : toile 1800 × 2700, le point (900 ; 2300) sur le centre de la case de
  // référence, ou sur le sommet pour un poteau ou un pilier. Les arêtes montantes sont le côté sud de leur case, les
  // descendantes le côté ouest. La palissade a deux faces : les traverses dedans, les pieux dehors.
  const ARETE={w:1800,h:2700,ax:900,ay:2300};
  const ARETES={
    muret:{montant:["muret-montant"],descendant:["muret-descendant"],poteau:"muret-pilier"},
    palissade:{faces:true,poteau:"palissade-poteau"},
    tombe:{montant:["tombe-montant-1","tombe-montant-2"],descendant:["tombe-descendant-1","tombe-descendant-2"]},
    caisses:{montant:["caisses-montant-1","caisses-montant-2"],descendant:["caisses-descendant-1","caisses-descendant-2"]},
  };
  // Le point d'appui de Chatty : au milieu de la largeur, à 195,5 px du bas, posé sur le centre de la case. 195,5, c'est
  // la demi-hauteur du losange : le bas de l'image tombe sur la pointe avant de la case.
  const APPUI=195.5;
  const DOSSIER="assets/decors/cases/",DOSSIER_ARETES="assets/decors/aretes/";
  // La demi-case de la carte à plat (MISSION_MAP.size dans mission.js).
  const DEMI=30;

  // La variante d'une case, fixée par sa place (Chatty : « Fixer la variante de chaque case à la création du terrain ») :
  // toujours la même pour toute la bataille, sans rien enregistrer.
  function variante(code,q,r){
    const v=SPRITES[code];
    if(!v) return null;
    const h=(Math.imul(q+101,73856093)^Math.imul(r+211,19349663))>>>0;
    return v[h%v.length];
  }
  function aUnSprite(code){ return Boolean(SPRITES[code]||ARETES[code]); }
  // Les images d'une case, en pixels de la vue au zoom 1 (largeur du losange : dw) : la base, et le premier plan s'il y en
  // a un. Chaque image se pose par le milieu de son bas (ox, oy) sur la pointe avant de la case ; z la ramène en
  // profondeur : la base juste derrière le centre de la case (le pion qui s'y tient passe devant), le premier plan sur la
  // pointe avant (devant ce pion).
  function images(code,q,r,dw){
    const v=variante(code,q,r);
    if(!v) return null;
    const s=dw/MASTER,[nom,w,h,avant]=v,pointe=profondeur(-DEMI,DEMI);
    const out={base:{src:DOSSIER+nom+".webp",width:w*s,height:h*s,ox:w*s/2,oy:h*s,z:-pointe-5},avant:null};
    if(avant){ const [aw,ah]=AVANT[avant]; out.avant={src:DOSSIER+avant+".webp",width:aw*s,height:ah*s,ox:aw*s/2,oy:ah*s,z:0}; }
    return out;
  }
  // Une arête de la carte ({q, r, side} : 0 est, 1 nord, 2 ouest, 3 sud) ramenée au côté sud (montant) ou ouest
  // (descendant) de sa case de référence ; et la face de la palissade que voit la caméra, tournée vers le bas de l'écran :
  // l'intérieur du camp est la case enregistrée (mission-terrain.js, enclosure), dehors si l'arête est son côté sud ou
  // ouest, dedans sinon.
  function normaliser(d){
    const side=((Number(d.side)||0)%4+4)%4;
    if(side===3) return {q:d.q,r:d.r,sens:"montant",face:"dehors"};
    if(side===1) return {q:d.q,r:d.r-1,sens:"montant",face:"dedans"};
    if(side===2) return {q:d.q,r:d.r,sens:"descendant",face:"dehors"};
    return {q:d.q+1,r:d.r,sens:"descendant",face:"dedans"};
  }
  // Les images des arêtes : chaque segment, puis un poteau (ou un pilier) par sommet, aux bouts, aux coins et aux
  // raccords des lignes de muret et de palissade. centre(q, r) : le centre de la case sur la carte à plat ; demi : la
  // demi-case. Chaque image : sa place (x, y) sur la carte à plat, son point d'appui (ox, oy) et sa profondeur z.
  function aretes(liste,centre,demi,dw){
    const s=dw/MASTER,out=[],poteaux=new Map();
    const image=(nom,x,y,z)=>({src:DOSSIER_ARETES+nom+".webp",width:ARETE.w*s,height:ARETE.h*s,ox:ARETE.ax*s,oy:ARETE.ay*s,x,y,z});
    for(const d of liste){
      const regle=ARETES[d.code];
      if(!regle) continue;
      const n=normaliser(d),c=centre(n.q,n.r),noms=regle.faces?[`${d.code}-${n.sens}-${n.face}`]:regle[n.sens];
      const h=(Math.imul(n.q+101,73856093)^Math.imul(n.r+211,19349663)^(n.sens==="montant"?0:0x5bd1e995))>>>0;
      // Le milieu de l'arête, une demi-case devant le centre de la case de référence.
      out.push(image(noms[h%noms.length],c.x,c.y,profondeur(0,demi)));
      if(!regle.poteau) continue;
      const bouts=n.sens==="montant"?[[c.x-demi,c.y+demi],[c.x+demi,c.y+demi]]:[[c.x-demi,c.y-demi],[c.x-demi,c.y+demi]];
      for(const [x,y] of bouts) poteaux.set(regle.poteau+"|"+Math.round(x)+"|"+Math.round(y),{nom:regle.poteau,x,y});
    }
    for(const p of poteaux.values()) out.push(image(p.nom,p.x,p.y,2));
    return out;
  }
  // Tous les fichiers, pour le script des images et les tests.
  function fichiers(){
    const noms=new Set(),aretes=new Set();
    for(const v of Object.values(SPRITES)) for(const [nom,,,avant] of v){ noms.add(nom); if(avant) noms.add(avant); }
    for(const [code,regle] of Object.entries(ARETES)){
      for(const sens of ["montant","descendant"]){
        if(regle.faces) for(const face of ["dedans","dehors"]) aretes.add(`${code}-${sens}-${face}`);
        else for(const nom of regle[sens]) aretes.add(nom);
      }
      if(regle.poteau) aretes.add(regle.poteau);
    }
    return [...[...noms].sort().map(n=>DOSSIER+n+".webp"),...[...aretes].sort().map(n=>DOSSIER_ARETES+n+".webp")];
  }

  return {SPRITES,AVANT,MASTER,APPUI,DOSSIER,DOSSIER_ARETES,DEMI,ARETE,ARETES,profondeur,variante,aUnSprite,images,normaliser,aretes,fichiers};
})();

if(typeof module!=="undefined") module.exports={MISSION_DECORS};
