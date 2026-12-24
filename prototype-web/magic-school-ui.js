"use strict";

// Le hall et les dix séries de portes partagent le repère du comparateur.
// Les 550 calques ont déjà reçu leur correction de perspective. Ne pas les déformer.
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
    ["staff","Baton",970,300,380,420],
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
  // Centre visuel de chaque entrée, avec de la place pour les ornements.
  // Le cadrage porte sur la scène entière, jamais sur une porte isolée.
  const frames={
    life:[356,462,1.22],water:[671,548,3.8],illusion:[651,370,4.2],
    fire:[600,169,3.9],lightning:[829,183,4.5],transmutation:[1087,192,4.5],
    summoning:[1352,166,3.9],telekinesis:[993,319,4.2],
    staff:[1159,519,2.7],necromancy:[1536,450,1.27]
  };
  function camera(code){
    const [x,y,scale]=frames[code.replace(/^magic_room_/,"")]||[832,468,1];
    // Borner les translations aux bords du hall même sur les deux ailes.
    const limit=50*(scale-1);
    const shift=(point,size)=>Math.max(-limit,Math.min(limit,(.5-point/size)*100*scale));
    return "translate("+shift(x,1664)+"%,"+shift(y,936)+"%) scale("+scale+")";
  }
  let selected="",page=0;
  function reset(){ selected="";page=0; }

  function hall(c,rules,level){
    const layers=art.map(([key,name,...bounds])=>{
      const n=rules.buildingLevel(c,codeOf(key));
      if(!n||n>level) return "";
      return `<img alt="" draggable="false" style="${rect(bounds)}" src="${dir}${name}-${tag(n)}-E${tag(level)}.webp">`;
    }).join("");
    const zoom=selected.startsWith("magic_room_");
    const hits=zoom||labels[selected]?"":Object.entries(doors).map(([key,bounds])=>{
      const code=codeOf(key),row=rules.campBuildingRow(code),n=rules.buildingLevel(c,code);
      const text=row.nom+" · "+(n?"Niveau "+fmt(n):"À construire");
      return `<button type="button" class="magic-hit" data-school="${code}" style="${rect(bounds)}"
        aria-label="${esc(text)}" aria-pressed="${selected===code}"><span>${esc(text)}</span></button>`;
    }).join("");
    return `<div class="magic-backdrop" aria-hidden="true" style="background-image:url('${dir}Ecole-${tag(level)}.webp')"></div><div class="magic-stage"><div class="magic-hall">
      <div class="magic-camera" style="transform:${camera(selected)}"><img class="magic-base" alt="" src="${dir}Ecole-${tag(level)}.webp">${layers}</div>
      ${hits}${zoom?'<button class="magic-unzoom" type="button" data-school="" aria-label="Retour au hall"></button>':""}
    </div></div>`;
  }

  function button(key,title){
    return `<button type="button" class="cap-btn" data-school="${key}">${esc(title)}</button>`;
  }
  function menu(c,rules){
    const director=typeof currentSchoolDirector==="function"?currentSchoolDirector():null;
    const manuals=(c.company.stock||[]).filter(item=>!item.forSale&&item.itemType==="manual").length;
    const studies=rules.spellStudy?.studiesOf(c).length||0;
    const link=(key,title,sub,icon)=>`<button type="button" data-school="${key}" aria-pressed="${selected===key}">
      <img alt="" src="assets/${icon}.webp"><span>${title}<small>${esc(sub)}</small></span><i aria-hidden="true">›</i></button>`;
    const places=rules.buildingPlaces(c,school);
    return `<nav class="magic-menu" aria-label="Gestion de l’école">
      ${link("director","Direction",director?.name||"Poste vacant","dormitory/icones/chevrons")}
      ${link(school,"Salle généraliste","Puissance magique · "+fmt(schoolStudents(c,school).length)+" / "+fmt(places),"hud/pictos-bas/combat")}
      ${link("books","Manuels de sorts",manuals?fmt(manuals)+" en stock":"Aucun en stock","hud/pictos-bas/journal")}
      ${link("studies","Apprentissages",studies?fmt(studies)+" en cours":"Aucun en cours","dormitory/icones/mercenaires")}
    </nav>`;
  }
  function offer(c,rules,code,n){
    const next=rules.nextBuildingLevel(c,code);
    return `<div class="magic-offer">${next&&!rules.buildingWork(c,code)?slavesToggle():""}${campBuildingAction(c,code,n)}</div>`;
  }
  function sheet(c,rules,level){
    const code=selected.startsWith("magic_room_")?selected:school;
    const n=rules.buildingLevel(c,code),row=rules.campBuildingRow(code),home=!selected||Boolean(labels[selected]);
    const main=code===school,title=home?"École de magie":main?"Salle généraliste":row.nom;
    const count=Object.keys(doors).filter(key=>rules.buildingLevel(c,codeOf(key))>0).length;
    const students=!home&&n?campTraineesLine(c,code,n):"";
    const training=!home&&n&&rules.trainingRooms(c).some(room=>room.code===code);
    return `<aside class="dorm-sheet magic-sheet">
      <header>
        <div class="dorm-eyebrow">${home?"Grand hall":"École de magie · Niv. "+fmt(level)}</div>
        <h2 tabindex="-1">${esc(title)}</h2>
        <i class="dorm-rule"></i>
        <div class="magic-state">${home?"Niveau "+fmt(level)+" / "+fmt(row.niveaux)+" · Salles "+fmt(count)+" / "+fmt(Object.keys(doors).length):campBuildingState(c,code,n)}</div>
      </header>
      ${home?menu(c,rules):main?"<strong>Puissance magique</strong>":row.ecole?"":`<p>${esc(row.description||"")}</p>`}
      ${!home&&n?`<div class="magic-pupils"><strong>Aujourd’hui</strong>${students||"<p>Aucun élève dans cette salle.</p>"}</div>`:""}
      ${training&&rules.captainTraining(c)!==code?`<button type="button" class="cap-btn" data-school-train="${code}">Entraîner le capitaine ici</button>`:""}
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
  function navigate(key){
    const box=$("building-view"),old=box.querySelector(".magic-camera");
    const previous=selected;
    const from=old&&getComputedStyle(old).transform;
    selected=key;page=0;renderBuildingPage();
    const scene=box.querySelector(".magic-camera");
    if(from&&scene?.animate&&camera(previous)!==camera(key)&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches){
      scene.animate([{transform:from},{transform:getComputedStyle(scene).transform}],
        {duration:key?680:480,easing:"cubic-bezier(.33,0,.18,1)"});
    }
    const focus=labels[key]?".magic-register [data-school]":key?".magic-sheet h2":'[data-school="'+previous+'"]';
    box.querySelector(focus)?.focus({preventScroll:true});
  }
  function back(){
    if(!selected) return false;
    navigate("");return true;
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
      const train=event.target.closest("[data-school-train]");
      if(train){
        event.stopPropagation();
        chooseCaptainTraining(train.dataset.schoolTrain);
        return;
      }
      if(hit||step) event.stopPropagation();
      if(step) turn(Number(step.dataset.schoolStep));
      if(!hit) return;
      navigate(hit.dataset.school);
    });
    box.addEventListener("wheel",event=>{
      if(!event.deltaY||!event.target.closest(".magic-register nav, .magic-register")||event.target.closest(".steward-picks")&&selected==="studies") return;
      event.preventDefault();turn(Math.sign(event.deltaY));
    },{passive:false});
  }
  return {render,reset,bind,back};
})();
