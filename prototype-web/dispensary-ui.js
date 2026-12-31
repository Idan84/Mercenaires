"use strict";

// État de lecture uniquement. Le registre est recalculé à chaque rendu de la campagne.
const dispensaryUi=(()=>{
  const pageSize=20;
  let view="home",page=0,entering=false;
  function reset(){view="home";page=0;entering=false;}

  function patients(c,kind="wounded"){
    return c.company.roster.filter(m=>m.recovery?.kind===kind)
      .sort((a,b)=>a.recovery.daysLeft-b.recovery.daysLeft);
  }
  function pageOf(list,index){
    const count=Math.max(1,Math.ceil(list.length/pageSize));
    const current=Math.max(0,Math.min(index,count-1));
    return {count,current,entries:list.slice(current*pageSize,(current+1)*pageSize)};
  }

  function doctor(c,rules){
    // La carte du directeur (merc-card-ui.js) : on lui parle, on le renvoie sur le terrain depuis sa fiche.
    const m=currentMedic(),copy=medicCopy().panel||{},title=postNoun("medic",m);
    if(!m) return renderDirectorCard({title,offer:'data-disp="appoint"',disabled:!medicCandidates(c).length});
    return renderDirectorCard({holder:m,title,detail:medicEffectDetail(c,m,rules,copy)});
  }


  // Les mercenaires présents (camp-buildings-ui.js) : le bouton, puis le parchemin des blessés à droite.
  function presenceCards(c,kind){
    return patients(c,kind).map(m=>presenceCard(m,{detail:campDays(m.recovery.daysLeft)}));
  }
  // Le parchemin du Dispensaire : le template (parchemin-ui.js, page « dispensaire » de parchemins.json), avec ses
  // deux briques à lui : la carte du médecin et « Voir les blessés ».
  function home(c){ return parcheminUi.render(parcheminUi.pageOf("dispensary"),{c,code:"dispensary"}); }
  // La carte du médecin (la nomination, sa fiche, sa discussion).
  parcheminUi.brique("medecin",({c})=>doctor(c,campaignRules()));
  // « Voir les blessés » : le module des mercenaires présents, le bouton puis le parchemin des blessés à droite.
  parcheminUi.brique("blesses",({c})=>{
    const n=patients(c).length;
    return {html:presenceButton("dispensary","Voir les blessés",n?fmt(n)+" en convalescence":"Aucun blessé"),
      panneau:presenceSheet("dispensary",{title:"Les mercenaires blessés",
        text:"Un meilleur médecin et un meilleur dispensaire réduisent le temps de convalescence.",cards:presenceCards(c,"wounded"),
        empty:"Aucun blessé. Soit vous êtes remarquablement compétent, soit personne n’est rentré."})};
  });

  // Le choix du médecin : la grande grille (les blessés et les fatigués passent par les mercenaires présents).
  // Son rôle sur sa carte (Idan, 2026-12-30 : nommé, il le quitte ; merc-card-ui.js, rolePickName).
  function entry(c,m){
    const locked=!medicRules().canOffer(c,m).ok;
    return registerEntry(m,"data-medic-offer",locked?MercenairesRecruitDialogue.availableTomorrow:"Nommer",rolePickName(c,m),"Médecine "+fmt(medicSkill(m)),locked);
  }

  // Le filtre « Disponibles » (merc-card-ui.js) : la liste ouverte se redessine depuis sa première page.
  function register(c,list){
    rolePick.repaints.set("medic",()=>{ page=0;renderBuildingPage(); });
    const {entries,count,current}=pageOf(rolePickList(c,list),page);
    page=current;
    return registerHtml("Nommer un médecin","Par compétence de Médecine décroissante",entries.map(m=>entry(c,m)).join(""),page,count,{filter:"medic"});
  }
  // filter : la clé du filtre « Disponibles » dans l'en-tête, quand on y choisit quelqu'un pour un rôle (merc-card-ui.js).
  function registerHtml(title,caption,content,page,count,{
    close='data-disp="close"',prev='data-disp="prev"',next='data-disp="next"',filter=false
  }={}){
    const pages=campPages(page,count,prev,next);
    return `<div class="dorm-sheet disp-register" aria-label="${esc(title)}">
      <header><h2>${esc(title)}</h2>${esc(caption)}${filter?rolePickToggle(filter):""}</header>
      <button type="button" class="register-close croix" ${close} aria-label="Fermer">×</button>
      <div class="disp-grid">${content}</div>${pages}
    </div>`;
  }

  function render(box,c,baths=false){
    if(baths){
      const rules=campaignRules();
      if(view!=="sauna"||!rules.buildingLevel(c,"baths_sauna")) reset();
      box.innerHTML=bathsUi.render(c,rules,view,patients(c,"fatigued").length,entering);
      entering=false;
      return;
    }
    const rules=campaignRules(),level=rules.buildingLevel(c,"dispensary");
    document.body.style.setProperty("--dispensary-bg",`url("assets/dispensary/level-${Math.max(1,level)}.webp")`);
    if(view!=="appoint"||currentMedic()) reset();
    const candidates=view==="appoint"?medicCandidates(c):[];
    if(view==="appoint"&&!candidates.length) reset();
    box.innerHTML=view==="home"?home(c):register(c,candidates);
  }

  function back(){
    if(view==="home") return false;
    const previous=view;
    reset();
    presenceReset();
    renderBuildingPage();
    if(previous==="sauna") updateHudContext();
    $("building-view").querySelector(`[data-disp="${previous}"]`)?.focus({preventScroll:true});
    return true;
  }
  function turn(direction){
    if(view==="home") return;
    const box=$("building-view"),key=direction>0?"next":"prev";
    if(!box.querySelector(`[data-disp="${key}"]:not(:disabled)`)) return;
    page+=direction;
    renderBuildingPage();
    (box.querySelector(`[data-disp="${key}"]:not(:disabled)`)||box.querySelector("nav button:not(:disabled)"))?.focus({preventScroll:true});
  }
  function click(event){
    const button=event.target.closest("[data-disp]");
    if(!button) return;
    const {disp}=button.dataset;
    if(disp==="close") return back();
    if(disp==="prev"||disp==="next") return turn(disp==="next"?1:-1);
    entering=disp==="sauna";
    presenceReset();
    view=disp;
    page=0;
    renderBuildingPage();
    if(view==="sauna") updateHudContext();
    $("building-view").querySelector('[data-disp="close"]')?.focus({preventScroll:true});
  }

  function bind(box){
    if(!box) return;
    box.addEventListener("click",click);
    const wheel=pageWheel(turn);
    box.addEventListener("wheel",event=>{
      if(box.querySelector(".disp-register nav [data-disp]")) wheel(event);
    },{passive:false});
  }
  // Le menu du lieu, en bas à droite (screen-ui.js, hudPlaceOf ; Idan, 2026-12-26) : les Bains chauds ou le Sauna ; il
  // remplace la croix en haut du Sauna.
  function go(key){
    presenceReset();
    if(key==="sauna"){ if(view==="sauna") return; reset(); view="sauna"; entering=true; }
    else reset();
    renderBuildingPage();
    updateHudContext();
  }
  return {reset,render,back,bind,patients,pageOf,registerHtml,registerEntry,presenceCards,go};
})();
