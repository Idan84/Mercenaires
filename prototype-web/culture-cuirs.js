"use strict";

// Le cuir de chaque culture (Idan, 2026-12-26 : « Taille du cuir. Voile sur le cuir. et couleur qui va teinter les cuirs
// de la culture »). Trois réglages par culture, faits dans la Design Lab (Charte → Couleurs des cultures) et enregistrés
// sur Hostinger avec les couleurs (media/couleurs-cultures/actuel.json, « cuirs ») :
// - taille : l'échelle de la texture, en % (100 : la taille de base) ;
// - voile : une couleur posée par-dessus, et son opacité en % ;
// - la teinte : la couleur de la culture (culture-colors.json), sous la texture, mêlée en lumière douce.
// La texture : les neuf cuirs neutres de Chatty (relief gris moyen, assets/fiche/cuirs/<clé>.webp), où la teinte prend
// telle quelle ; sinon la texture actuelle de la culture (Idan : « Texture actuelle »), teintée par-dessus : celle de son
// kit (assets/fiche/kits/<clé>/), ou celle de sa barre du camp (assets/hud/barres/<clé>/center.webp).
// Sans réglage : taille 100 %, le voile du kit (sa teinte et son « sombre »), sinon pas de voile.
// Logique pure, sans DOM : la Design Lab l'emploie (design/charte-lab.js).
const CultureCuirs=(()=>{
  const HEX=/^#[0-9a-f]{6}$/i;
  const NEUTRES=["cites-libres","elfes-des-grandes-cites","elfes-noirs","elfes-sylvains","empire-de-la-nuit-blanche",
    "nains-des-montagnes","nains-du-chaos","nains-esclaves","royaumes-du-soleil-levant"];
  const TAILLE={min:25,max:400},OPACITE={min:0,max:100};
  // Les tuiles, en hauteurs du cartouche du nom (81,08 px sur la fiche au survol, hover-card-ui.js) : le cuir neutre à
  // 512 px (sa taille réelle), la texture d'un kit à 256 px (--hc-kit-grain).
  const CARTOUCHE=81.08,TUILE={neutre:512/CARTOUCHE,kit:256/CARTOUCHE};
  // La marge de la texture de la barre du camp autour de sa bande (hover-card-ui.js, HOVER_TEXTURE_INSET).
  const MARGE_BARRE=.08;
  const FOND="#1d2a22";

  const borne=(n,{min,max})=>Math.max(min,Math.min(max,Math.round(n)));
  const rgbHex=rgb=>"#"+String(rgb).split(",").slice(0,3).map(n=>Math.max(0,Math.min(255,parseInt(n,10)||0)).toString(16).padStart(2,"0")).join("");
  const rgba=(hex,opacite)=>`rgba(${[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)).join(",")},${+(opacite/100).toFixed(3)})`;
  const nombre=v=>typeof v==="number"&&Number.isFinite(v);

  // La texture du cuir d'une culture : {type:"neutre"|"kit"|"barre", url, et pour la barre sa géométrie}.
  // base : le préfixe des chemins ("" dans le jeu, "/" dans la Design Lab).
  function source(cle,{kit=null,barre=null,base=""}={}){
    if(NEUTRES.includes(cle)) return {type:"neutre",url:`${base}assets/fiche/cuirs/${cle}.webp`,panneau:`${base}assets/fiche/cuirs/cuir.webp`};
    const panneau=`${base}assets/fiche/competences/cuir.webp`;
    if(kit) return {type:"kit",url:`${base}${kit.dossier}/${kit.geometrie.texture}`,panneau};
    if(barre){
      const inset=(barre.bandBottom-barre.bandTop)*MARGE_BARRE,top=barre.bandTop+inset,band=barre.bandBottom-barre.bandTop-2*inset;
      return {type:"barre",url:`${base}assets/hud/barres/${cle}/center.webp`,panneau,
        w:+(barre.center/band).toFixed(4),h:+(barre.h/band).toFixed(4),y:+(top/band).toFixed(4)};
    }
    return {type:"aucune",url:null,panneau};
  }

  // Le réglage sans rien d'enregistré.
  function defaut(kit){
    return kit?{taille:100,voile:rgbHex(kit.geometrie.voile),opacite:borne(Number(kit.fiche?.cuir?.sombre)||0,OPACITE)}
      :{taille:100,voile:"#000000",opacite:0};
  }

  // Un réglage enregistré, vérifié : {taille, voile, opacite} ou null s'il est illisible.
  function propre(v){
    if(!v||typeof v!=="object"||!nombre(v.taille)||!nombre(v.opacite)||!HEX.test(v.voile||"")) return null;
    if(v.taille<TAILLE.min||v.taille>TAILLE.max||v.opacite<OPACITE.min||v.opacite>OPACITE.max) return null;
    return {taille:Math.round(v.taille),voile:v.voile.toLowerCase(),opacite:Math.round(v.opacite)};
  }
  const meme=(a,b)=>!!a&&!!b&&a.taille===b.taille&&a.voile===b.voile&&a.opacite===b.opacite;

  // Les couches : le voile, la texture en lumière douce sur la teinte, la teinte.
  function couches(texture,reglage,teinte){
    const voile=rgba(reglage.voile,reglage.opacite),fond=HEX.test(teinte||"")?teinte:FOND;
    return `background:linear-gradient(${voile},${voile}),${texture},${fond};background-blend-mode:normal,soft-light,normal`;
  }

  // Le fond du cartouche du nom, haut de h (une longueur CSS : "56px", "var(--hc-cart-h)"…).
  function cartouche(src,reglage,teinte,h="var(--hc-cart-h)"){
    const t=reglage.taille/100;
    if(!src?.url) return couches("none",reglage,teinte);
    if(src.type==="barre"){
      const y=+(.5-t*(src.y+.5)).toFixed(4);
      return couches(`url("${src.url}") 50% calc(${h} * ${y})/max(100%,calc(${h} * ${+(src.w*t).toFixed(4)})) calc(${h} * ${+(src.h*t).toFixed(4)}) no-repeat`,reglage,teinte);
    }
    return couches(`url("${src.url}") 50% 50%/calc(${h} * ${+(TUILE[src.type]*t).toFixed(4)}) auto repeat`,reglage,teinte);
  }

  // Le fond d'un panneau de cuir (armes, salaire, tour actif : .hc-leather), à la taille de base de .hc-leather.
  function panneau(src,reglage,teinte){
    const t=reglage.taille/100;
    return couches(`url("${src.panneau}") 50% 20%/${+(130*t).toFixed(1)}% ${+(330*t).toFixed(1)}%`,reglage,teinte);
  }

  return {NEUTRES,TAILLE,OPACITE,source,defaut,propre,meme,cartouche,panneau,rgbHex};
})();
if(typeof module!=="undefined") module.exports={CultureCuirs};
