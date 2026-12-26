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
    const m=currentMedic(),copy=medicCopy().panel||{},title=postNoun("medic","Médecin");
    if(!m) return renderDirectorCard({title,offer:'data-disp="appoint"',disabled:!medicCandidates(c,rules).length});
    return renderDirectorCard({holder:m,title,detail:medicEffectDetail(c,m,rules,copy)});
  }

  function upgrade(c,rules,code="dispensary",title="Améliorer le dispensaire"){
    return campUpgradeRow(c,code,{title,icon:"upgrade-"+code,locked:next=>`Bains de niveau ${fmt(next.level)} requis`});
  }

  // Les mercenaires présents (camp-buildings-ui.js) : le bouton, puis le parchemin des blessés à droite.
  function presenceCards(c,kind){
    return patients(c,kind).map(m=>presenceCard(m,{detail:campDays(m.recovery.daysLeft)}));
  }
  function home(c,rules,level,n){
    const sheet=presenceSheet("dispensary",{title:"Les mercenaires blessés",
      text:"Un meilleur médecin et un meilleur dispensaire réduisent le temps de convalescence.",cards:presenceCards(c,"wounded"),
      empty:"Aucun blessé. Soit vous êtes remarquablement compétent, soit personne n’est rentré."});
    return `<div class="dorm-sheet parchemin disp-home">
      <header><p class="titre-carte">Dispensaire</p>
        ${levelSubtitle(campLevelTitle("dispensary",level),level)}</header>
      ${doctor(c,rules)}${presenceButton("dispensary","Voir les blessés",n?fmt(n)+" en convalescence":"Aucun blessé")}${upgrade(c,rules)}
    </div>${sheet}`;
  }

  // Le choix du médecin : la grande grille (les blessés et les fatigués passent par les mercenaires présents).
  function entry(c,m,tags){
    const locked=Number(m.contract?.joinDay)>c.day;
    const role=characterTitle(m,tags.get(m)||[])?.name||"";
    return registerEntry(m,"data-medic-offer",locked?"Arrivée demain":"Nommer",role,"Médecine "+fmt(medicSkill(m)),locked);
  }

  // Même grille pour les soins, les bains et les sélections de l’école.
  function registerEntry(m,action,label,role,detail,locked=false,talk=false,extra=""){
    return `<button type="button" class="disp-entry" ${extra} ${action}="${esc(m.id)}"${locked?" disabled":""}
        title="${esc([label+" "+m.name,role,detail].filter(Boolean).join(" · "))}">
      ${renderAvatar(m,{variant:"compact"})}
      <span><strong>${esc(m.name)}</strong><em>${esc(role)}</em><b>${esc(detail)}</b></span>
      ${talk?'<img class="disp-talk" alt="Discuter" src="assets/hud/pictos-bas/discussions.webp">':""}
    </button>`;
  }

  function register(c,list){
    const {entries,count,current}=pageOf(list,page);
    page=current;
    const tags=mercenaryTagLists(entries);
    return registerHtml("Nommer un médecin","Par compétence de Médecine décroissante",entries.map(m=>entry(c,m,tags)).join(""),page,count);
  }
  function registerHtml(title,caption,content,page,count,{
    close='data-disp="close"',prev='data-disp="prev"',next='data-disp="next"'
  }={}){
    const pages=campPages(page,count,prev,next);
    return `<div class="dorm-sheet disp-register" aria-label="${esc(title)}">
      <header><h2>${esc(title)}</h2>${esc(caption)}</header>
      <button type="button" class="register-close" ${close} aria-label="Fermer">×</button>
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
    const candidates=view==="appoint"?medicCandidates(c,rules):[];
    if(view==="appoint"&&!candidates.length) reset();
    box.innerHTML=view==="home"?home(c,rules,level,patients(c).length):register(c,candidates);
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
  return {reset,render,back,bind,patients,pageOf,upgrade,registerHtml,registerEntry,presenceCards};
})();
