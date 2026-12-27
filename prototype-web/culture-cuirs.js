"use strict";

// Le cuir de chaque culture : une seule recette pour tous les cuirs teints de la couleur de la culture (Idan,
// 2026-12-27 : « On valide la methode » ; « On passe tout en mode couleur et si ça marche vraiment pas pour les cultures
// claires, on fera comme l'HUD, une variante de méthode ou de texture »). La méthode de l'onglet Équipement :
// - la texture : le cuir du panneau rouge du kit (assets/kit/cuirs/panneau-cuir-rouge.webp), son centre, sans les
//   coins de laiton (160 % de la largeur du bloc) ; il donne la lumière et le grain ;
// - la teinte : la couleur de la culture (culture-colors.json), posée en mode « color » à 94 % ; elle donne la teinte
//   et la saturation, jamais la clarté (une culture claire donne un cuir foncé de sa teinte) ;
// - le voile : une couleur posée par-dessus, et son opacité (aucun par défaut).
// Deux réglages par culture, faits dans la Design Lab (Charte → Couleurs des cultures) et enregistrés sur Hostinger avec
// les couleurs (media/couleurs-cultures/actuel.json, « cuirs ») : la taille de la texture (en %, 100 : la taille de base)
// et le voile (couleur, opacité en %).
// Le jeu pose la recette en variables CSS (vars) sur chaque bloc de la fiche et sur la fiche au survol ; chaque cuir les
// emploie (FOND, ou ses propres couches quand sa texture a une autre géométrie). Les cartouches du nom gardent la
// texture de leur kit (Idan, 2026-12-27 : « Les cartouches suivent la texture du kit ») : cartouche les dessine comme
// le jeu, sans la couleur de la culture.
// Logique pure, sans DOM : le jeu (full-sheet-ui.js, hover-card-ui.js) et la Design Lab (design/charte-lab.js).
const CultureCuirs=(()=>{
  const HEX=/^#[0-9a-f]{6}$/i;
  const TAILLE={min:25,max:400},OPACITE={min:0,max:100};
  const TEXTURE="assets/kit/cuirs/panneau-cuir-rouge.webp",ECHELLE=160,TEINTE=94,SOUS="#201409";
  const MODES="normal,color,normal";
  // Le fond d'un cuir : le voile, la teinte, la texture (les variables posées par vars).
  const FOND="background:var(--cuir-voile),var(--cuir-teinte),var(--cuir-texture);background-blend-mode:var(--cuir-modes)";
  // La tuile d'un kit, en hauteurs du cartouche du nom (81,08 px sur la fiche au survol, hover-card-ui.js) : 256 px
  // (--hc-kit-grain).
  const CARTOUCHE=81.08,TUILE=256/CARTOUCHE;
  // La marge de la texture de la barre du camp autour de sa bande (hover-card-ui.js, HOVER_TEXTURE_INSET).
  const MARGE_BARRE=.08;

  const rgbHex=rgb=>"#"+String(rgb).split(",").slice(0,3).map(n=>Math.max(0,Math.min(255,parseInt(n,10)||0)).toString(16).padStart(2,"0")).join("");
  const rgba=(hex,opacite)=>`rgba(${[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)).join(",")},${+(opacite/100).toFixed(3)})`;
  const nombre=v=>typeof v==="number"&&Number.isFinite(v);

  // Le réglage sans rien d'enregistré : taille 100 %, pas de voile (sa couleur de départ : celle du voile du kit).
  function defaut(kit){
    return {taille:100,voile:kit?.geometrie?.voile?rgbHex(kit.geometrie.voile):"#000000",opacite:0};
  }

  // Un réglage enregistré, vérifié : {taille, voile, opacite} ou null s'il est illisible.
  function propre(v){
    if(!v||typeof v!=="object"||!nombre(v.taille)||!nombre(v.opacite)||!HEX.test(v.voile||"")) return null;
    if(v.taille<TAILLE.min||v.taille>TAILLE.max||v.opacite<OPACITE.min||v.opacite>OPACITE.max) return null;
    return {taille:Math.round(v.taille),voile:v.voile.toLowerCase(),opacite:Math.round(v.opacite)};
  }
  const meme=(a,b)=>!!a&&!!b&&a.taille===b.taille&&a.voile===b.voile&&a.opacite===b.opacite;

  // Le réglage d'une culture (son nom ou sa clé) parmi les lignes des couleurs (row.cuir : reference-data.js).
  function deCulture(rows,culture){
    const row=(Array.isArray(rows)?rows:[]).find(r=>r.nom===culture||r.cle===culture);
    return propre(row?.cuir)||defaut();
  }

  // Les variables CSS du cuir : le voile, la teinte (transparente sans couleur : le cuir rouge seul), la texture et les
  // modes de mélange. base : le préfixe des chemins ("" dans le jeu, "/" dans la Design Lab). Les url() sont sans
  // guillemets : les variables vont dans des attributs style.
  function vars(reglage,teinte,base=""){
    const r=propre(reglage)||defaut(),voile=rgba(r.voile,r.opacite);
    const t=HEX.test(teinte||"")?rgba(teinte,TEINTE):"rgba(0,0,0,0)";
    return {"--cuir-voile":`linear-gradient(${voile},${voile})`,"--cuir-teinte":`linear-gradient(${t},${t})`,
      "--cuir-texture":`url(${base}${TEXTURE}) 50% 50%/${+(ECHELLE*r.taille/100).toFixed(1)}% auto no-repeat ${SOUS}`,
      "--cuir-modes":MODES};
  }
  const style=(reglage,teinte,base)=>Object.entries(vars(reglage,teinte,base)).map(([k,v])=>`${k}:${v}`).join(";");

  // La texture du cartouche du nom d'une culture : {type:"kit"|"barre"|"aucune", url, et sa géométrie}.
  function source(cle,{kit=null,barre=null,base=""}={}){
    if(kit) return {type:"kit",url:`${base}${kit.dossier}/${kit.geometrie.texture}`,grain:(Number(kit.fiche?.cuir?.grain)||100)/100,
      voile:String(kit.geometrie.voile||"12,2,16"),sombre:(Number(kit.fiche?.cuir?.sombre)||0)/100};
    if(barre){
      const inset=(barre.bandBottom-barre.bandTop)*MARGE_BARRE,top=barre.bandTop+inset,band=barre.bandBottom-barre.bandTop-2*inset;
      return {type:"barre",url:`${base}assets/hud/barres/${cle}/center.webp`,
        w:+(barre.center/band).toFixed(4),h:+(barre.h/band).toFixed(4),y:+(top/band).toFixed(4)};
    }
    return {type:"aucune",url:null};
  }

  // Le fond du cartouche du nom, haut de h (une longueur CSS : "56px", "var(--hc-cart-h)"…), comme dans le jeu : la
  // texture du kit sous son voile (styles.css, .hover-card[data-kit] .hc-banner), ou celle de la barre du camp
  // (full-sheet-ui.js, ficheCuir).
  function cartouche(src,h="var(--hc-cart-h)"){
    if(src?.type==="kit"){
      const v=`rgba(${src.voile},${src.sombre})`;
      return `background:linear-gradient(${v},${v}),url("${src.url}") 50% 50%/calc(${h} * ${+(TUILE*src.grain).toFixed(4)}) repeat,#1d1220`;
    }
    if(src?.type==="barre")
      return `background:url("${src.url}") 50% calc(${h} * ${-src.y})/max(100%,calc(${h} * ${src.w})) calc(${h} * ${src.h}) no-repeat,#1d2a22`;
    return "background:#1d2a22";
  }

  return {TAILLE,OPACITE,TEXTURE,ECHELLE,TEINTE,MODES,FOND,defaut,propre,meme,deCulture,vars,style,source,cartouche,rgbHex};
})();
if(typeof module!=="undefined") module.exports={CultureCuirs};
