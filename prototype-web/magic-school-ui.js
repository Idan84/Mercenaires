"use strict";

// Le hall et les neuf séries de portes partagent le repère du comparateur.
// Les 495 calques ont déjà reçu leur correction de perspective. Ne pas les déformer.
const magicSchoolUi=(()=>{
  const school="magic_school",dir="assets/magic-school/",tag=n=>String(n).padStart(2,"0");
  // Ordre de peinture du fond vers les branches de la Vie.
  const art=[
    ["transmutation","Transmutation",975,85,230,230],
    ["summoning","Invocation",1235,40,230,230],
    ["telekinesis","Telekinesie",880,210,230,230],
    ["lightning","Foudre",715,45,230,230],
    ["fire","Feu",475,15,250,250],
    ["illusion","Illusion",535,250,230,230],
    ["water","Eau",507,442,330,340],
    ["necromancy","Necromancie",1104,0,560,936],
    ["life","Vie",0,0,620,936]
  ];
  // Zones de clic des battants, indépendantes du débord des ornements.
  const doors={
    life:[247,337,229,430], water:[622,510,96,123], illusion:[605,318,94,105],
    fire:[553,132,97,103], lightning:[790,151,78,87], transmutation:[1048,165,80,84],
    summoning:[1306,111,93,109], telekinesis:[946,280,96,99],
    staff:[1082,421,158,213], necromancy:[1470,238,163,502]
  };
  const rect=([x,y,w,h])=>"left:"+100*x/1664+"%;top:"+100*y/936+"%;width:"+100*w/1664+"%;height:"+100*h/936+"%";
  const codeOf=key=>"magic_room_"+key;
  const labels={director:"Direction",books:"Manuels",studies:"Apprentissages"};
  let selected="",page=0;
  function reset(){ selected="";page=0; }

  function hall(c,rules,level){
    const layers=art.map(([key,name,...bounds])=>{
      const n=rules.buildingLevel(c,codeOf(key));
      if(!n||n>level) return "";
      return `<img alt="" draggable="false" style="${rect(bounds)}" src="${dir}${name}-${tag(n)}-E${tag(level)}.webp">`;
    }).join("");
    const hits=Object.entries(doors).map(([key,bounds])=>{
      const code=codeOf(key),row=rules.campBuildingRow(code),n=rules.buildingLevel(c,code);
      const text=row.nom+" · "+(n?"Niveau "+fmt(n):"À construire");
      // Indicateur provisoire pour le dernier décor encore à dessiner.
      const pending=n&&!art.some(entry=>entry[0]===key);
      return `<button type="button" class="magic-hit" data-school="${code}" style="${rect(bounds)}"
        aria-label="${esc(text)}" aria-pressed="${selected===code}"><span>${esc(text)}</span>${pending?`<b>${fmt(n)}</b>`:""}</button>`;
    }).join("");
    return `<div class="magic-stage"><div class="magic-hall"><img class="magic-base" alt="" src="${dir}Ecole-${tag(level)}.webp">${layers}${hits}</div></div>`;
  }

  function button(key,title){
    return `<button type="button" class="cap-btn" data-school="${key}">${esc(title)}</button>`;
  }
  function offer(c,rules,code,n){
    const next=rules.nextBuildingLevel(c,code);
    return `<div class="magic-offer">${next&&!rules.buildingWork(c,code)?slavesToggle():""}${campBuildingAction(c,code,n)}</div>`;
  }
  function sheet(c,rules,level){
    const code=selected.startsWith("magic_room_")?selected:school;
    const n=rules.buildingLevel(c,code),row=rules.campBuildingRow(code),home=!selected||Boolean(labels[selected]);
    const main=code===school;
    return `<aside class="dorm-sheet magic-sheet">
      <header><h2>${esc(main?"École de magie":row.nom)}</h2>
      <i class="dorm-rule"></i><div>${main?"Niveau "+fmt(level)+" / "+fmt(row.niveaux):campBuildingState(c,code,n)}</div></header>
      ${home?`<div class="magic-menu">
        ${button(school,"Salle généraliste")}${button("director","Direction")}
        ${button("books","Manuels")}${button("studies","Apprentissages")}</div>`
        :main?`<strong>Salle généraliste · Puissance magique</strong>${campBuildingState(c,code,n)}`
        :`<p>${esc(row.description||"")}</p>`}
      ${!home&&n?campTraineesLine(c,code,n):""}
      ${n?captainTrainingChoice(c):""}
      ${offer(c,rules,code,n)}
      ${home?"":button("","Retour au hall")}
    </aside>`;
  }

  function register(c){
    const content=selected==="director"?'<div id="building-post-panel" class="steward-panel building-post-panel"></div>':
      selected==="books"?buildingStockHtml(c,school):studyListHtml(c);
    return `<section class="building-card magic-register" aria-label="${labels[selected]}">
      <header><strong>${labels[selected]}</strong>${button("","Retour au hall")}</header>
      ${content||"<p>Aucun apprentissage en cours.</p>"}<nav hidden></nav></section>`;
  }
  function paginate(panel){
    if(!panel) return;
    const books=selected==="books",director=selected==="director";
    const cards=Array.from(panel.querySelectorAll(books?".stock-grid > *":director?".steward-picks > button":".merc-tiles > *"));
    const per=books?10:director?9:4,total=Math.ceil(cards.length/per);
    page=Math.min(page,Math.max(0,total-1));
    cards.forEach((card,i)=>card.hidden=Math.floor(i/per)!==page);
    if(books) panel.querySelectorAll(".stock-group").forEach(group=>group.hidden=!group.querySelector(".stock-grid > :not([hidden])"));
    const nav=panel.querySelector("nav");
    if(total<2) return;
    nav.hidden=false;
    nav.innerHTML=`<button type="button" data-school-step="-1" aria-label="Page précédente"${page?"":" disabled"}>‹</button>
      ${page+1} / ${total}<button type="button" data-school-step="1" aria-label="Page suivante"${page+1<total?"":" disabled"}>›</button>`;
  }
  function render(box,c){
    const rules=campaignRules(),level=rules.buildingLevel(c,school),modal=Boolean(labels[selected]);
    box.innerHTML=hall(c,rules,level)+sheet(c,rules,level)+(modal?register(c):"");
    if(selected==="director"){
      const panel=$("building-post-panel");
      renderBuildingPost(buildingPost(school),panel);
      if(panel&&!panel.innerHTML) panel.textContent="Aucun candidat disponible.";
    }
    if(modal) paginate(box.querySelector(".magic-register"));
  }
  function back(){
    if(!selected) return false;
    reset();renderBuildingPage();return true;
  }
  function bind(box){
    if(!box) return;
    const turn=step=>{
      const panel=box.querySelector(".magic-register");
      if(!panel?.querySelector('[data-school-step="'+step+'"]:not(:disabled)')) return;
      page+=step;paginate(panel);
    };
    box.addEventListener("click",event=>{
      const hit=event.target.closest("[data-school]"),step=event.target.closest("[data-school-step]");
      if(hit||step) event.stopPropagation();
      if(step) turn(Number(step.dataset.schoolStep));
      if(!hit) return;
      selected=hit.dataset.school;page=0;renderBuildingPage();
    });
    box.addEventListener("wheel",event=>{
      if(!event.deltaY||!event.target.closest(".magic-register nav, .magic-register")||event.target.closest(".steward-picks")&&selected==="studies") return;
      event.preventDefault();turn(Math.sign(event.deltaY));
    },{passive:false});
  }
  return {render,reset,bind,back};
})();
