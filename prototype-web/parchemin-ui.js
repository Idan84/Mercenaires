"use strict";

// Le template des parchemins (Idan, 2026-12-26 : « Tu dois avoir in fine un template avec des briques et des valeurs
// conditionnelles. On va mettre ça sur toutes les pages du jeu et on en rajoutera »).
// - Une page (data/reference/parchemins.json) dit pour quels lieux elle sert, ses classes (son gabarit visuel) et ses
//   briques, dans l'ordre. Le moteur écrit l'en-tête commun, puis chaque brique ; une liste dans la liste est un menu.
// - L'en-tête : le titre (celui de la page, sinon le nom du lieu) ; le sous-titre de niveau et, dessous, ce que fait le
//   niveau (effets_niveau, avec ses variables) ; pour une salle pas encore bâtie, « À construire » ou « En chantier ».
// - Chaque brique porte ses conditions : sans objet, elle ne rend rien (pas de maître à la Tour de guet, plus de salle à
//   bâtir, une salle pas encore construite) ; un menu vide disparaît.
// - Une brique peut ouvrir à côté du parchemin un panneau (les mercenaires présents, à droite) ou une fenêtre
//   (Construction des salles) : les panneaux suivent le parchemin, les fenêtres passent par-dessus.
// Les briques et leurs conditions : docs/design/23-parchemins.md. Un écran donne le contexte (ctx) : la campagne (c), le
// lieu (code), et ses états à lui (plans : la fenêtre Construction des salles ouverte).
const parcheminUi=(()=>{
  const BRIQUES={};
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
  // Ce que fait le niveau, sous le sous-titre : les lignes du lieu (camp-buildings.json, effets_niveau) et leurs
  // variables, tirées des règles (campBuildingEffects) ; une ligne dont la variable vaut 0 ne s'affiche pas.
  const VARIABLES={
    fatigue:e=>e.fatigueRelief?campDays(e.fatigueRelief):"",
    mana:e=>e.manaBonus?fmt(e.manaBonus):"",
    garde:e=>e.bodyguardPay?fmt(Math.round(e.bodyguardPay*100)):"",
    deserteurs:e=>e.watchtowerSpot?fmt(Math.round(e.watchtowerSpot)):""
  };
  function effects(c,row){
    const e=rules().campBuildingEffects(c)||{};
    return (row.effets_niveau||[]).map(line=>{
      let empty=false;
      const text=line.replace(/\{(\w+)\}/g,(_,name)=>{ const v=VARIABLES[name]?.(e)||""; if(!v) empty=true; return v; });
      return empty?"":text;
    }).filter(Boolean);
  }
  function header(ctx,page){
    const {c,code,row,level}=ctx,r=rules();
    const state=r.buildingWork(c,code)?"En chantier":"À construire";
    return `<header><p class="titre-carte" tabindex="-1">${esc(page.titre||row.nom)}</p>${level?levelSubtitle(campLevelTitle(code,level),level,effects(c,row))
      :`<div class="batiment-etat">${esc(state)}</div>`}</header>`;
  }

  // Le maître du bâtiment (camp-posts.js) : sa carte, celle du directeur de l'École ; vacant, « Proposer le poste »
  // ouvre le registre des candidats (camp-buildings-ui.js, openPostPicker). Sans poste (la Tour de guet) : rien.
  brique("maitre",({code})=>{
    const post=typeof buildingPost==="function"?buildingPost(code):null;
    if(!post||post==="medic") return "";
    const holder=typeof currentSchoolDirector==="function"?currentSchoolDirector(post):null;
    return renderDirectorCard({holder,title:postNoun(post,"Maître"),offer:`data-post-picker="${esc(post)}"`});
  });
  // La phrase du lieu (camp-buildings.json, description), s'il en a une.
  brique("phrase",({row})=>row.description?`<p class="batiment-phrase">${esc(row.description)}</p>`:"");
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
  // droite ; une salle pas encore construite n'en a pas.
  brique("entrainement",({c,code,level})=>{
    if(!level) return "";
    const presence=presenceTraining(c,code);
    return {html:presence.button,panneau:presence.sheet};
  });
  // La brique « Améliorer » (camp-buildings-ui.js, campUpgradeRow) : tout vient des données et des règles.
  brique("ameliorer",({c,code})=>campUpgradeRow(c,code));

  // Le parchemin d'une page pour un lieu : l'en-tête, les briques, puis les panneaux et les fenêtres.
  function render(page,ctx){
    const r=rules(),row=r.campBuildingRow(ctx.code),full={...ctx,row,level:r.buildingLevel(ctx.c,ctx.code)};
    const panneaux=[],fenetres=[];
    const one=name=>{
      const out=BRIQUES[name]?.(full);
      if(!out) return "";
      if(typeof out==="string") return out;
      if(out.panneau) panneaux.push(out.panneau);
      if(out.fenetre) fenetres.push(out.fenetre);
      return out.html||"";
    };
    const menu=names=>{
      const items=names.map(one).join("");
      return items?`<nav class="batiment-menu" aria-label="${esc(row.nom)}">${items}</nav>`:"";
    };
    const body=(page.briques||[]).map(b=>Array.isArray(b)?menu(b):one(b)).filter(Boolean).join("\n      ");
    return `<aside class="dorm-sheet parchemin ${esc(page.classe||"")}">
      ${header(full,page)}
      ${body}
    </aside>${panneaux.join("")}${fenetres.join("")}`;
  }
  return {pageOf,render,brique,rooms,vacancies,briques:()=>Object.keys(BRIQUES)};
})();
