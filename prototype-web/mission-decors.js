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
  // Le point d'appui de Chatty : au milieu de la largeur, à 195,5 px du bas, posé sur le centre de la case. 195,5, c'est
  // la demi-hauteur du losange : le bas de l'image tombe sur la pointe avant de la case.
  const APPUI=195.5;
  const DOSSIER="assets/decors/cases/";

  // La variante d'une case, fixée par sa place (Chatty : « Fixer la variante de chaque case à la création du terrain ») :
  // toujours la même pour toute la bataille, sans rien enregistrer.
  function variante(code,q,r){
    const v=SPRITES[code];
    if(!v) return null;
    const h=(Math.imul(q+101,73856093)^Math.imul(r+211,19349663))>>>0;
    return v[h%v.length];
  }
  function aUnSprite(code){ return Boolean(SPRITES[code]); }
  // Les images d'une case, en pixels de la vue au zoom 1 (largeur du losange : dw) : la base, et le premier plan s'il y en
  // a un. Chaque image se pose par le milieu de son bas sur la pointe avant de la case.
  function images(code,q,r,dw){
    const v=variante(code,q,r);
    if(!v) return null;
    const s=dw/MASTER,[nom,w,h,avant]=v;
    const out={base:{src:DOSSIER+nom+".webp",width:w*s,height:h*s},avant:null};
    if(avant){ const [aw,ah]=AVANT[avant]; out.avant={src:DOSSIER+avant+".webp",width:aw*s,height:ah*s}; }
    return out;
  }
  // Tous les fichiers, pour le script des images et les tests.
  function fichiers(){
    const noms=new Set();
    for(const v of Object.values(SPRITES)) for(const [nom,,,avant] of v){ noms.add(nom); if(avant) noms.add(avant); }
    return [...noms].sort().map(n=>DOSSIER+n+".webp");
  }

  return {SPRITES,AVANT,MASTER,APPUI,DOSSIER,variante,aUnSprite,images,fichiers};
})();

if(typeof module!=="undefined") module.exports={MISSION_DECORS};
