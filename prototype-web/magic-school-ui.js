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
  const labels={director:"Nommer un directeur",build:"Construction des salles",books:"Bibliothèque",studies:"Apprentissages"};
  // Le zoom n'existe que pendant le passage. Le battant visé finit au centre
  // et le fondu masque la fin du mouvement avant de changer de décor.
  function approach(code){
    const [x,y,w,h]=doors[code.slice("magic_room_".length)];
    const scale=Math.min(8,Math.max(3,1200/h,832/(x+w/2),832/(1664-x-w/2)));
    const tx=(.5-(x+w/2)/1664)*100*scale;
    const ty=(.5-(y+h/2)/936)*100*scale;
    return "translate("+tx+"%,"+ty+"%) scale("+scale+")";
  }
  let studyRoom="",selected="",page=0,passage=null;
  function cancelPassage(){
    if(!passage) return;
    const {animation,box}=passage;
    passage=null;
    animation.cancel();
    box.classList.remove("magic-entering");
  }
  function reset(){ cancelPassage();studyRoom=selected="";page=0; }

  function hall(c,rules,level){
    const room=selected==="studies"?studyRoom:selected;
    if(room.startsWith("magic_room_")&&rules.buildingLevel(c,room)){
      // Les fonds dédiés des salles seront ajoutés à la prochaine étape.
      return `<div class="magic-interior" data-room="${room}" data-level="${rules.buildingLevel(c,room)}"></div>`;
    }
    const layers=art.map(([key,name,...bounds])=>{
      const n=rules.buildingLevel(c,codeOf(key));
      if(!n||n>level) return "";
      return `<img alt="" draggable="false" style="${rect(bounds)}" src="${dir}${name}-${tag(n)}-E${tag(level)}.webp">`;
    }).join("");
    const hits=labels[selected]?"":Object.entries(doors).map(([key,bounds])=>{
      const code=codeOf(key),row=rules.campBuildingRow(code),n=rules.buildingLevel(c,code);
      const text=row.nom+" · "+(n?"Niveau "+fmt(n):"À construire");
      return `<button type="button" class="magic-hit" data-school="${code}" style="${rect(bounds)}"
        aria-label="${esc(text)}" aria-pressed="${selected===code}"><span>${esc(text)}</span></button>`;
    }).join("");
    return `<div class="magic-hall">
      <div class="magic-camera"><img class="magic-base" alt="" src="${dir}Ecole-${tag(level)}.webp">${layers}</div>
      ${hits}
    </div>`;
  }

  function button(key,title){
    return `<button type="button" class="cap-btn" data-school="${key}">${esc(title)}</button>`;
  }
  function directorOfSchool(){
    return typeof currentSchoolDirector==="function"?currentSchoolDirector():null;
  }
  function vacancies(c,rules){
    return Object.keys(doors).map(codeOf).filter(code=>!rules.buildingLevel(c,code));
  }
  function menu(c,rules){
    const director=directorOfSchool();
    const manuals=(c.company.stock||[]).filter(item=>!item.forSale&&item.itemType==="manual").length;
    const vacant=vacancies(c,rules);
    const link=(key,title,sub,icon)=>`<button type="button" data-school="${key}" aria-pressed="${selected===key}">
      <img alt="" src="assets/${icon}.webp"><span>${title}<small>${esc(sub)}</small></span><i aria-hidden="true">›</i></button>`;
    const post=director?`<div class="magic-director">
      <button type="button" data-character-id="${esc(director.id)}" aria-label="Fiche de ${esc(director.name)}">${renderAvatar(director,{variant:"compact",kind:"portrait"})}</button>
      <div><em>Directeur</em><strong>${esc(director.name)}</strong>
      <button type="button" data-director-recall>Lui retirer le poste</button></div></div>`:
      link("director","Nommer un directeur","Poste vacant","dormitory/icones/mercenaires");
    return `<nav class="magic-menu" aria-label="Gestion de l’école">
      ${post}
      ${vacant.length?link("build",vacant.some(code=>!rules.buildingWork(c,code))?"Construire une salle":"Chantiers en cours",
        "Plans et chantiers","dormitory/icones/quartier"):""}
      ${link("books","Bibliothèque",manuals?fmt(manuals)+(manuals===1?" manuel de sorts":" manuels de sorts"):"Aucun manuel","hud/pictos-bas/journal")}
      ${link(school,"Salle généraliste","Puissance magique","hud/pictos-bas/combat")}
    </nav>`;
  }
  function projects(c){
    const rules=campaignRules();
    return `<div class="magic-projects">${vacancies(c,rules).map(code=>{
      const work=rules.buildingWork(c,code),next=rules.nextBuildingLevel(c,code);
      const detail=work?"Ouverture dans "+campDays(work.endDay-c.day):campCostText(campCost(next));
      return `<button type="button" data-school="${code}"><strong>${esc(rules.campBuildingRow(code).nom)}</strong><small>${esc(detail)}</small></button>`;
    }).join("")}</div>`;
  }
  function offer(c,rules,code,n){
    const next=rules.nextBuildingLevel(c,code);
    return `<div class="magic-offer">${next&&!rules.buildingWork(c,code)?slavesToggle():""}${campBuildingAction(c,code,n,"cap-btn")}</div>`;
  }
  function sheet(c,rules,level){
    const code=selected==="studies"?studyRoom:selected.startsWith("magic_room_")?selected:school;
    const n=rules.buildingLevel(c,code),row=rules.campBuildingRow(code),home=!selected||Boolean(labels[selected]&&selected!=="studies");
    const main=code===school,title=home?"École de magie":main?"Salle généraliste":row.nom;
    const count=Object.keys(doors).filter(key=>rules.buildingLevel(c,codeOf(key))>0).length;
    const students=!home&&n?campTraineesLine(c,code,n):"";
    const training=!home&&n&&rules.trainingRooms(c).some(room=>room.code===code);
    return `<aside class="dorm-sheet magic-sheet">
      <header>
        <h2 tabindex="-1">${esc(title)}</h2>
        <div class="magic-state">${home?"Niveau "+fmt(level)+" · "+fmt(count)+" / "+fmt(Object.keys(doors).length)+" salles":campBuildingState(c,code,n)}</div>
      </header>
      ${home?menu(c,rules):main?"<strong>Puissance magique</strong>":row.ecole?"":`<p>${esc(row.description||"")}</p>`}
      ${!home&&n?`<div class="magic-pupils"><strong>Aujourd’hui</strong>${students||"<p>Aucun élève dans cette salle.</p>"}</div>`:""}
      ${training&&rules.captainTraining(c)!==code?`<button type="button" class="cap-btn" data-school-train="${code}">Entraîner le capitaine ici</button>`:""}
      ${!home&&n&&rules.spellStudy?.studiesOf(c).some(s=>s.room===code)?button("studies","Apprentissages"):""}
      ${!home&&n?captainTrainingChoice(c):""}
      ${home||!main?offer(c,rules,code,n):""}
      ${home?"":button("","Retour au hall")}
    </aside>`;
  }

  function register(c){
    const content=selected==="director"?'<div id="building-post-panel" class="steward-panel building-post-panel"></div>':
      selected==="build"?projects(c):selected==="books"?buildingStockHtml(c,school):studyListHtml(c,studyRoom);
    return `<section class="building-card magic-register" aria-label="${labels[selected]}">
      <header><strong>${labels[selected]}</strong>${selected==="studies"?button(studyRoom,"Retour à la salle"):button("","Retour au hall")}</header>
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
    cancelPassage();
    if(selected==="director"&&directorOfSchool()) selected="";
    const rules=campaignRules(),level=rules.buildingLevel(c,school),modal=Boolean(labels[selected]);
    box.innerHTML=hall(c,rules,level)+sheet(c,rules,level)+(modal?register(c):"");
    if(selected==="director"){
      const panel=$("building-post-panel");
      renderBuildingPost(buildingPost(school),panel);
      const offer=panel?.querySelector("details");
      if(offer) offer.open=true;
      if(panel&&!panel.innerHTML) panel.textContent="Aucun candidat disponible.";
    }
    if(modal&&selected!=="build") paginate(box.querySelector(".magic-register"));
  }
  function show(key){
    const previous=selected;
    if(key==="studies"){
      if(previous!==school&&!previous.startsWith("magic_room_")) return;
      studyRoom=previous;
    }
    selected=key;page=0;renderBuildingPage();
    const focus=labels[key]?".magic-register [data-school]":key?".magic-sheet h2":'[data-school="'+previous+'"]';
    $("building-view").querySelector(focus)?.focus({preventScroll:true});
  }
  function navigate(key){
    if(passage) return;
    const box=$("building-view"),scene=box.querySelector(".magic-camera");
    if(selected==="studies"||!key.startsWith("magic_room_")||!campaignRules().buildingLevel(game.campaign,key)||
       !scene?.animate||window.matchMedia("(prefers-reduced-motion: reduce)").matches){
      show(key);return;
    }
    box.classList.add("magic-entering");
    const animation=scene.animate([
      {transform:"translate(0%,0%) scale(1)",opacity:1,offset:0},
      {opacity:1,offset:.55},
      {transform:approach(key),opacity:0,offset:1}
    ],{duration:620,easing:"cubic-bezier(.44,0,.7,1)",fill:"forwards"});
    passage={animation,box};
    animation.onfinish=()=>{
      if(passage?.animation!==animation) return;
      passage=null;
      box.classList.remove("magic-entering");
      if(box.querySelector(".magic-camera")===scene) show(key);
    };
  }
  function back(){
    if(passage){ cancelPassage();return true; }
    if(!selected) return false;
    show(selected==="studies"?studyRoom:"");return true;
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
