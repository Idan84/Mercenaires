"use strict";

// Le template des parchemins (Idan, 2026-12-26 : « Tu dois avoir in fine un template avec des briques et des valeurs
// conditionnelles. On va mettre ça sur toutes les pages du jeu et on en rajoutera »).
// - Une page (data/reference/parchemins.json) dit pour quels lieux elle sert, ses classes (son gabarit visuel) et ses
//   briques, dans l'ordre. Le moteur écrit l'en-tête commun, puis chaque brique ; une liste dans la liste est un menu.
// - L'en-tête : le titre (celui de la page, sinon le nom du lieu) et le sous-titre de niveau ; pour une salle pas encore
//   bâtie, « À construire » ou « En chantier ». Rien sous le nom (Idan, 2026-12-27 : « Vire la ligne sous le nom. Elle ne
//   doit jamais etre là ») : ni effet du niveau, ni description du lieu ; ce que le niveau suivant apporte est la phrase
//   de la brique « Améliorer », toujours remplie.
// - Chaque brique porte ses conditions : sans objet, elle ne rend rien (pas de maître à la Tour de guet, plus de salle à
//   bâtir, une salle pas encore construite) ; un menu vide disparaît.
// - Une brique peut ouvrir à côté du parchemin un panneau (les mercenaires présents, à droite) ou une fenêtre
//   (Construction des salles) : les panneaux suivent le parchemin, les fenêtres passent par-dessus.
// Les briques et leurs conditions : docs/design/23-parchemins.md. Un écran donne le contexte (ctx) : la campagne (c), le
// lieu (code), et ses états à lui (plans : la fenêtre Construction des salles ouverte ; à l'École, le hall replié).
const parcheminUi=(()=>{
  // Le registre des briques, commun à tous les fichiers et indépendant de l'ordre de chargement : un écran chargé avant
  // le moteur (camp-buildings-ui.js, le Dortoir) y range les siennes par parcheminBrique.
  const BRIQUES=globalThis.PARCHEMIN_BRIQUES||(globalThis.PARCHEMIN_BRIQUES={});
  const rules=()=>campaignRules();
  const pages=()=>game.referenceData?.parchemins?.rows||[];
  // La page d'un lieu : la sienne (pour), sinon celle des salles de son bâtiment (salles_de).
  function pageOf(code){
    const parent=rules().campBuildingRow(code)?.requiert;
    return pages().find(p=>(p.pour||[]).includes(code))||(parent?pages().find(p=>(p.salles_de||[]).includes(parent)):null)||null;
  }
  function brique(name,fn){ BRIQUES[name]=fn; }
  // Les salles d'un bâtiment, et celles qui restent à bâtir.
  const rooms=code=>(rules().campBuildingCodes?.()||[]).filter(key=>rules().campBuildingRow(key)?.requiert===code);
  const vacancies=(c,code)=>rooms(code).filter(key=>!rules().buildingLevel(c,key));
  // Ce que fait le niveau atteint, hors du parchemin (la ligne d'état des salles, le journal du matin) : les lignes du
  // lieu (camp-buildings.json, effets_niveau) et leurs variables, tirées des règles (campBuildingEffects) ; une ligne
  // dont la variable vaut 0 ne s'affiche pas.
  const VARIABLES={
    fatigue:e=>e.fatigueRelief?campDays(e.fatigueRelief):"",
    mana:e=>e.manaBonus?fmt(e.manaBonus):"",
    garde:e=>e.bodyguardPay?fmt(Math.round(e.bodyguardPay*100)):"",
    deserteurs:e=>e.watchtowerSpot?fmt(Math.round(e.watchtowerSpot)):""
  };
  function effects(ctx){
    const e=rules().campBuildingEffects?.(ctx.c)||{};
    return (ctx.row.effets_niveau||[]).map(line=>{
      let empty=false;
      const text=line.replace(/\{(\w+)\}/g,(_,name)=>{ const v=VARIABLES[name]?.(e,ctx)||""; if(!v) empty=true; return v; });
      return empty?"":text;
    }).filter(Boolean);
  }
  // Le sous-titre de l'en-tête, par défaut : le nom du niveau et son numéro ; pas encore bâti, son état.
  brique("sous_titre_niveau",ctx=>{
    const {c,code,level}=ctx;
    return level?levelSubtitle(campLevelTitle(code,level),level)
      :`<div class="batiment-etat">${esc(rules().buildingWork(c,code)?"En chantier":"À construire")}</div>`;
  });

  // Le maître du bâtiment (camp-posts.js) : sa carte, celle du directeur de l'École ; vacant, « Proposer le poste »
  // ouvre le registre des candidats (camp-buildings-ui.js, openPostPicker). Sans poste (la Tour de guet) : rien.
  brique("maitre",({code})=>{
    const post=typeof buildingPost==="function"?buildingPost(code):null;
    if(!post||post==="medic") return "";
    const holder=typeof currentSchoolDirector==="function"?currentSchoolDirector(post):null;
    return renderDirectorCard({holder,title:postNoun(post,holder),offer:`data-post-picker="${esc(post)}"`});
  });
  // « Construire une salle », tant qu'il en reste à bâtir (« Chantier en cours » et la salle pendant un chantier :
  // campPlansLabel) ; elle ouvre la fenêtre Construction des salles (campPlansWindow), par-dessus.
  brique("construire_salle",({c,code,plans,open="data-training-plans",close="data-training-plans-close"})=>{
    const free=vacancies(c,code);
    if(!free.length) return "";
    const {title,sub}=campPlansLabel(c,code);
    return {html:dormitoryRow({attr:`${open} aria-pressed="${Boolean(plans)}"`,icon:"dormitory/icones/quartier",title,sub,chevron:true}),
      fenetre:plans?campPlansWindow(c,free,{close,parent:code,sub:room=>room.entraine}):""};
  });
  // « À l'entraînement » : le module des mercenaires présents (camp-buildings-ui.js), le bouton et son panneau à
  // droite ; une salle pas encore construite n'en a pas, ni un lieu où l'on n'apprend rien (le hall de la Grange, du
  // Palais), sauf s'il y a quelqu'un.
  brique("entrainement",({c,code,level,row})=>{
    if(!level) return "";
    if(!presenceTrainingText(row)&&!schoolStudents(c,code).length) return "";
    const presence=presenceTraining(c,code);
    return {html:presence.button,panneau:presence.sheet};
  });
  // La brique « Améliorer » (camp-buildings-ui.js, campUpgradeRow) : tout vient des données et des règles.
  brique("ameliorer",({c,code})=>campUpgradeRow(c,code));
  // Le filet de la charte, effilé aux deux bouts, entre deux groupes.
  brique("filet",()=>'<i class="dorm-rule" aria-hidden="true"></i>');
  // « Faire venir des esclaves » : la case des chantiers (or +50 %, durée divisée par 2).
  brique("esclaves",()=>slavesToggle());

  // Le parchemin d'une page pour un lieu : les briques d'avant l'en-tête (le bandeau replié de l'École), l'en-tête (le
  // titre, puis le sous-titre de la page, sous_titre_niveau par défaut), les briques, puis les panneaux et les fenêtres.
  // La page donne sa balise (aside par défaut ; article à la Cantine, div au Dortoir), toutes ses classes, et l'en-tête
  // dans une balise header ou non (entete : null). Un groupe : une liste (un menu nav), ou {menu, balise, classe, nom}.
  // L'écran donne ctx.classes (ses classes d'état : replié, en train de choisir), et le lieu (ctx.row) et son niveau
  // (ctx.level) quand ils ne viennent pas de camp-buildings.json (le Dortoir).
  function render(page,ctx){
    const r=rules(),row=ctx.row||r.campBuildingRow(ctx.code);
    const full={...ctx,row,page,level:ctx.level??r.buildingLevel(ctx.c,ctx.code)};
    const panneaux=[],fenetres=[];
    const one=name=>{
      const out=BRIQUES[name]?.(full);
      if(!out) return "";
      if(typeof out==="string") return out;
      if(out.panneau) panneaux.push(out.panneau);
      if(out.fenetre) fenetres.push(out.fenetre);
      return out.html||"";
    };
    const group=entry=>{
      const items=(Array.isArray(entry)?entry:entry.menu||[]).map(one).join("");
      if(!items) return "";
      const tag=entry.balise||"nav",name=entry.nom===undefined?row.nom:entry.nom;
      return `<${tag} class="${esc(entry.classe||"batiment-menu")}"${name?` aria-label="${esc(name)}"`:""}>${items}</${tag}>`;
    };
    const part=b=>typeof b==="string"?one(b):group(b);
    const avant=(page.avant||[]).map(part).filter(Boolean).join("");
    // Le sous-titre : celui de la page ; null, sous_titre_niveau ; "" (le panneau Construction du Dortoir), aucun.
    // L'accroche (Idan, 2026-12-31, Construction : « Alors Capitaine, on bâtit quoi aujourd'hui ? »), seule exception à
    // « rien sous le nom » : une phrase de la page, en italique fin.
    const accroche=page.accroche?`<p class="accroche">${esc(page.accroche)}</p>`:"";
    const titre=`<p class="titre-carte" tabindex="-1">${esc(page.titre||row.nom)}</p>${page.sous_titre===""?"":one(page.sous_titre||"sous_titre_niveau")}${accroche}`;
    const head=page.entete===null?titre:`<${page.entete||"header"}>${titre}</${page.entete||"header"}>`;
    const body=(page.briques||[]).map(part).filter(Boolean).join("\n      ");
    const classes=[page.classe,ctx.classes].filter(Boolean).join(" "),tag=page.balise||"aside";
    return `<${tag} class="${esc(classes)}">${avant?"\n      "+avant:""}
      ${head}
      ${body}
    </${tag}>${panneaux.join("")}${fenetres.join("")}`;
  }
  // Les lignes d'effet d'un lieu (effets_niveau), hors du parchemin : la ligne d'état des salles et le journal du matin
  // les lisent (camp-buildings-ui.js, campBuildingEffectText ; audit, Idan, 2026-12-27).
  const effectLines=(c,code)=>effects({c,code,row:rules().campBuildingRow(code)||{},level:rules().buildingLevel(c,code)});
  // Les visuels d'un lieu par niveau (Chatty, 2026-12-31, validés par Idan : la Cabane du bûcheron, la Guilde des
  // mineurs, les six ateliers de métier, puis le Labo d'alchimie et l'Enchanteur) : le fond du bâtiment (fonds, 1664 × 936) et sa
  // vignette au tableau (cartes, 480 × 270), de 01 à 10 ; au niveau 0, ou pour un lieu sans visuel, rien (la case
  // d'attente). Une seule source : l'image par niveau du lieu (camp-buildings.json, image_niveau, dans cartes/) ; son
  // fond est la même, dans fonds/.
  function levelArt(code,level,kind){
    const pattern=rules().campBuildingRow(code)?.image_niveau||"";
    if(!(Number(level)>0)||!pattern.startsWith("assets/village/cartes/")) return null;
    const n=Math.min(Number(level),10);
    return pattern.replace("/cartes/",`/${kind}/`).replace("{nn}",String(n).padStart(2,"0")).replace("{n}",String(n));
  }
  // Le tableau du centre (Idan, 2026-12-30 : « On crée la vue pré carte interactive : Fond noir / Parchemin à gauche avec
  // ses boutons. Au centre, un tableau pour naviguer vers les salles. On remplacera ce tableau par les vues de chatty
  // petit à petit ») : les lieux de la page (tableau : le Village), sinon le bâtiment et ses salles ; chacun sa vignette
  // (la case d'attente), son nom et son état ; un lieu pas encore bâti est grisé, comme à l'École ; celui où l'on est est
  // marqué. Rien pour un bâtiment sans salle.
  function tableau(page,{c,code,current=code}){
    const r=rules(),keys=page?.tableau||[code,...rooms(code)];
    if(!page?.tableau&&keys.length<2) return "";
    const attente=typeof imageWaiting==="function"?imageWaiting("tableau-vignette"):'<span class="image-attente tableau-vignette" aria-hidden="true"></span>';
    const cards=keys.map(key=>{
      const row=r.campBuildingRow(key);
      if(!row) return "";
      const level=r.buildingLevel(c,key),work=r.buildingWork?.(c,key),art=levelArt(key,level,"cartes");
      const state=level?`Niveau ${fmt(level)}`:work?"En chantier":"À construire",here=key===current;
      const vignette=art?`<img class="tableau-vignette" src="${esc(art)}" alt="" decoding="async">`:attente;
      return `<button type="button" class="tableau-carte${here?" is-actuelle":""}" data-tableau="${esc(key)}"${level?"":" disabled"}`+
        `${here?' aria-current="true"':""}>${vignette}<strong>${esc(row.nom)}</strong><small>${esc(state)}</small></button>`;
    });
    return `<nav class="tableau-lieux" aria-label="${page?.tableau?"Les lieux":"Les salles"}">${cards.join("")}</nav>`;
  }
  return {pageOf,render,brique,rooms,vacancies,effectLines,tableau,levelArt,briques:()=>Object.keys(BRIQUES)};
})();
