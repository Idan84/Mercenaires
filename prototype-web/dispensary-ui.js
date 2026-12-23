"use strict";

// État de lecture uniquement. Le registre est recalculé à chaque rendu de la campagne.
const dispensaryUi=(()=>{
  const pageSize=20;
  let view="home",page=0;
  function reset(){view="home";page=0;}

  function patients(c){
    return c.company.roster.filter(m=>m.recovery?.kind==="wounded")
      .sort((a,b)=>a.recovery.daysLeft-b.recovery.daysLeft);
  }
  function pageOf(list,index){
    const count=Math.max(1,Math.ceil(list.length/pageSize));
    const current=Math.max(0,Math.min(index,count-1));
    return {count,current,entries:list.slice(current*pageSize,(current+1)*pageSize)};
  }

  function doctor(c,rules){
    const m=currentMedic(),copy=medicCopy().panel||{};
    if(!m){
      const available=medicCandidates(c,rules).length>0;
      return dormitoryRow({attr:'data-disp="appoint"',icon:"mercenaires",title:copy.appoint||"Nommer un médecin",
        sub:available?"Poste vacant":"Aucun candidat disponible",disabled:!available,chevron:available,tip:copy.appoint_tip});
    }
    const detail=medicEffectDetail(c,m,rules,copy);
    return `<div class="disp-doctor" title="${esc(detail)}">
      <button type="button" class="disp-face" data-character-id="${esc(m.id)}" aria-label="Fiche de ${esc(m.name)}">${renderAvatar(m,{variant:"compact"})}</button>
      <div><strong>${esc(m.name)}</strong><em>${esc(medicFill(copy.medic_title,m))}</em>
        ${renderReputationStars(m)}
        <button type="button" data-medic-recall>Retirer le poste</button>
      </div></div>`;
  }

  function upgrade(c,rules){
    const work=rules.buildingWork(c,"dispensary"),next=rules.nextBuildingLevel(c,"dispensary");
    if(work||!next) return dormitoryRow({attr:"",icon:"ameliorer",disabled:true,
      title:work?"Amélioration en cours":"Niveau maximal",sub:work?`Niveau ${fmt(work.level)}, prêt dans ${campDays(work.endDay-c.day)}`:""});
    const short=c.company.gold<next.gold;
    return dormitoryRow({attr:'data-camp-build="dispensary"',icon:"ameliorer",title:"Améliorer le dispensaire",
      sub:"Niveau "+fmt(next.level)+(short?" · pas assez d’or":""),gold:next.gold,days:next.days,short,disabled:short});
  }

  function home(c,rules,level,n){
    const reduction=Math.round(100*(1-rules.campBuildingEffects(c).woundFactor));
    const list=n?dormitoryRow({attr:'data-disp="patients"',icon:"mercenaires",title:"Voir les blessés",
      sub:fmt(n)+" en convalescence",chevron:true}):
      '<p class="disp-empty">Aucun blessé. Soit vous êtes remarquablement compétent, soit personne n’est rentré.</p>';
    return `<div class="dorm-sheet disp-home">
      <header><h2>Dispensaire</h2><i class="dorm-rule"></i>
        Niveau ${fmt(level)} · Convalescence −${fmt(reduction)} %</header>
      ${doctor(c,rules)}${list}${upgrade(c,rules)}
    </div>`;
  }

  function entry(c,m,appoint,tags){
    const self=m.id===c.company.captainId;
    const locked=appoint&&Number(m.contract?.joinDay)>c.day;
    const detail=appoint?"Médecine "+fmt(medicSkill(m)):campDays(m.recovery.daysLeft);
    const role=characterTitle(m,tags.get(m)||[])?.name||"";
    const action=appoint?"data-medic-offer":"data-disp-patient";
    const label=locked?"Arrivée demain":appoint?"Nommer":self?"Voir la fiche de":"Discuter avec";
    return `<button type="button" class="disp-entry" ${action}="${esc(m.id)}"${locked?" disabled":""}
        title="${esc([label+" "+m.name,role,detail].filter(Boolean).join(" · "))}">
      ${renderAvatar(m,{variant:"compact"})}
      <span><strong>${esc(m.name)}</strong><em>${esc(role)}</em><b>${esc(detail)}</b></span>
      ${!appoint&&!self?'<img class="disp-talk" alt="Discuter" src="assets/hud/pictos-bas/discussions.webp">':""}
    </button>`;
  }

  function register(c,list,appoint){
    const {entries,count,current}=pageOf(list,page);
    page=current;
    const tags=mercenaryTagLists(entries);
    const title=appoint?"Nommer un médecin":"Les blessés";
    const caption=appoint?"Par compétence de Médecine décroissante":
      fmt(list.length)+" mercenaire"+(list.length>1?"s":"")+" en convalescence";
    const pages=count>1?`<nav aria-label="Pages du registre">
      <button type="button" data-disp="prev" aria-label="Page précédente" ${page===0?"disabled":""}>‹</button>
      <span aria-live="polite">${page+1} / ${count}</span>
      <button type="button" data-disp="next" aria-label="Page suivante" ${page===count-1?"disabled":""}>›</button>
    </nav>`:"";
    return `<div class="dorm-sheet disp-register">
      <header><h2>${title}</h2>${caption}</header>
      <button type="button" data-disp="close" aria-label="Fermer">×</button>
      <div class="disp-grid">${entries.map(m=>entry(c,m,appoint,tags)).join("")}</div>${pages}
    </div>`;
  }

  function render(box,c){
    const rules=campaignRules(),level=rules.buildingLevel(c,"dispensary");
    document.body.style.setProperty("--dispensary-bg",`url("assets/dispensary/level-${Math.max(1,level)}.webp")`);
    if(view==="appoint"&&currentMedic()) reset();
    const appoint=view==="appoint",list=appoint?medicCandidates(c,rules):patients(c);
    if(!list.length&&view!=="home"){reset();return render(box,c);}
    box.innerHTML=view==="home"?home(c,rules,level,list.length):register(c,list,appoint);
  }

  function back(){
    if(view==="home") return false;
    const previous=view;
    reset();
    renderBuildingPage();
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
    const button=event.target.closest("[data-disp],[data-disp-patient]");
    if(!button) return;
    const {disp,dispPatient}=button.dataset;
    if(dispPatient!=null){
      const c=game.campaign,m=c.company.roster.find(m=>String(m.id)===dispPatient);
      if(m?.recovery?.kind!=="wounded") return;
      showCharacter(m);
      if(m.id!==c.company.captainId&&!campaignRules().expeditionOf(c,m.id)) ficheDiscuter(m);
      return;
    }
    if(disp==="close") return back();
    if(disp==="prev"||disp==="next") return turn(disp==="next"?1:-1);
    view=disp;
    page=0;
    renderBuildingPage();
    $("building-view").querySelector('[data-disp="close"]')?.focus({preventScroll:true});
  }

  function bind(box){
    if(!box) return;
    box.addEventListener("click",click);
    const wheel=pageWheel(turn);
    box.addEventListener("wheel",event=>{
      if(box.querySelector(".disp-register nav")) wheel(event);
    },{passive:false});
  }
  return {reset,render,back,bind,patients,pageOf};
})();
