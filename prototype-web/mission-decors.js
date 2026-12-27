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
  // La maison (étape 4 ; Chatty, PLACEMENT.md « Repaire » et « Toitures et coupe ») : un plan de w × h cases (coin
  // nord-ouest q, r) gardé sur ses cases par housePlan. Les murs de Chatty ; la porte, la case de plancher du tour hors
  // coin (« porte-montant » dans le mur nord ou sud, « porte-descendant » dans l'est ou l'ouest) ; le toit du plan
  // (3 × 3 à 4 × 4, déjà projeté à 600 px par case, son point (1344 ; 1392) au centre du plan). En coupe (survol, ou un
  // pion visible dedans), le toit et les deux façades proches de la caméra (sud et ouest) s'effacent, chaque mur avant
  // remplacé par le soubassement (point (320 ; 192) sur le centre de sa case) ; la porte reste libre, les murs du fond
  // restent. Chaque image porte son rôle : mur (toujours), facade et toit (sans la coupe), soubassement (avec).
  const TOIT={w:2688,h:1408,ax:1344,ay:1392,case:600},SOUBASSEMENT={w:640,h:304,ax:320,ay:192},DOSSIER_TOITS="assets/decors/toitures/";
  const cleMaison=p=>p.q+","+p.r+","+p.w+","+p.h;
  function maisons(liste,centre,demi,dw){
    const plans=new Map();
    for(const d of liste){
      const p=d.plan;
      if(!p||!(p.w>=1&&p.h>=1)||d.side!=null) continue;
      const id=cleMaison(p);
      if(!plans.has(id)) plans.set(id,{id,plan:p,cases:[]});
      plans.get(id).cases.push(d);
    }
    const s=dw/MASTER,t=dw/TOIT.case,images=[],parCase=new Map();
    for(const {id,plan:p,cases} of plans.values()){
      for(let dq=0;dq<p.w;dq++) for(let dr=0;dr<p.h;dr++) parCase.set((p.q+dq)+","+(p.r+dr),id);
      for(const d of cases){
        const dq=d.q-p.q,dr=d.r-p.r,bord=dq===0||dr===0||dq===p.w-1||dr===p.h-1;
        if(!bord) continue;
        const avant=dq===0||dr===p.h-1,c=centre(d.q,d.r),coin=(dq===0||dq===p.w-1)&&(dr===0||dr===p.h-1);
        const pose=(src,w,h,ox,oy,z,role)=>images.push({src,width:w,height:h,ox,oy,x:c.x-demi,y:c.y+demi,z,role,maison:id,q:d.q,r:d.r});
        const pointe=profondeur(-demi,demi);
        let nom=null;
        if(d.code==="plancher"&&!coin) nom=dr===0||dr===p.h-1?"porte-montant":"porte-descendant";
        else if(d.code!=="plancher"){ const v=variante(d.code,d.q,d.r); nom=v?v[0]:null; }
        if(!nom) continue;
        // Le mur ou la porte, posé comme un décor de case (le bas de l'image sur la pointe avant).
        pose(DOSSIER+nom+".webp",MASTER*s,2*MASTER*s,MASTER*s/2,2*MASTER*s,-pointe-5,avant?"facade":"mur");
        // Le soubassement d'un mur avant, centré sur sa case : la porte reste libre.
        if(avant&&d.code!=="plancher") images.push({src:DOSSIER_TOITS+"soubassement.webp",width:SOUBASSEMENT.w*t,height:SOUBASSEMENT.h*t,
          ox:SOUBASSEMENT.ax*t,oy:SOUBASSEMENT.ay*t,x:c.x,y:c.y,z:-5,role:"soubassement",maison:id,q:d.q,r:d.r});
      }
      // Le toit, s'il existe à cette taille : le premier axe de Chatty descend à droite (le sud de la carte, h), le second
      // à gauche (l'ouest, w). Devant les murs et les pions de la maison, derrière ceux qui sont devant elle.
      const nom=`toit-${p.h}x${p.w}`;
      if(p.w>=3&&p.w<=4&&p.h>=3&&p.h<=4){
        const a=centre(p.q,p.r),b=centre(p.q+p.w-1,p.r+p.h-1),cx=(a.x+b.x)/2,cy=(a.y+b.y)/2;
        images.push({src:DOSSIER_TOITS+nom+".webp",width:TOIT.w*t,height:TOIT.h*t,ox:TOIT.ax*t,oy:TOIT.ay*t,x:cx,y:cy,
          z:profondeur(-p.w*demi,p.h*demi)-3,role:"toit",maison:id});
      }
    }
    return {images,parCase};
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
    noms.add("porte-montant");noms.add("porte-descendant");
    const toits=["soubassement","toit-3x3","toit-3x4","toit-4x3","toit-4x4"];
    return [...[...noms].sort().map(n=>DOSSIER+n+".webp"),...[...aretes].sort().map(n=>DOSSIER_ARETES+n+".webp"),
      ...toits.map(n=>DOSSIER_TOITS+n+".webp")];
  }

  return {SPRITES,AVANT,MASTER,APPUI,DOSSIER,DOSSIER_ARETES,DOSSIER_TOITS,DEMI,ARETE,ARETES,TOIT,profondeur,variante,aUnSprite,
    images,normaliser,aretes,maisons,fichiers};
})();

if(typeof module!=="undefined") module.exports={MISSION_DECORS};
