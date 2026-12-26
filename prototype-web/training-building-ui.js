"use strict";

// Les bâtiments d'entraînement au gabarit des parchemins (Idan, 2026-12-26 : « on attaque les autres salles et
// bâtiments » ; d'abord le Ludus : « Gabarit sur le Ludus »). Un fond noir uni en attendant les décors (« On met un fond
// noir uni en attendant les images »).
// - Le parchemin du bâtiment : le titre, le sous-titre de niveau, la carte du maître (s'il en a un), « À l'entraînement »
//   pour la salle principale (le module des mercenaires présents, camp-buildings-ui.js), « Construire une salle » tant
//   qu'il en reste à bâtir, son amélioration. Pas ses salles : on y va par le menu du lieu, comme à l'École et aux Bains
//   (« On marque pas les salles sur ce parchemin »).
// - « Construire une salle » ouvre la fenêtre « Construction des salles » de l'École (camp-buildings-ui.js,
//   campPlansWindow), à droite du parchemin (« On doit avoir un menu de construction sur le ludus ») ; ses salles n'ont
//   pas encore d'image : la case d'attente. Une salle à la fois (campaign.js, roomInWork).
// - Une salle s'ouvre dans le même parchemin, comme une salle de l'École : son titre, son sous-titre de niveau, sa
//   phrase, « À l'entraînement », son amélioration.
// - Le second bouton de la barre du bas (screen-ui.js, hudPlaceOf) mène au bâtiment et à ses salles construites ; Échap
//   ferme la fenêtre, puis ramène d'une salle au bâtiment. Plus de « Retour au camp ».
// - Ce que fait le niveau, sous le sous-titre, comme aux Bains (campBuildingEffectText) : les déserteurs repérés par la
//   Tour de guet, la paie des gardes du corps au Cercle.
// Le Ludus, puis ceux qui n'ont que des salles (Idan, 2026-12-26 : « On étend le gabarit du Ludus aux autres
// bâtiments ») : le Cercle des Fines Lames, la Tour de guet, la Caverne de la terreur. Ceux qui ont une fonction en plus
// (apprentissages, corvées, Palais, Cachot, Grange) gardent l'ancienne page pour l'instant.
const trainingBuildingUi=(()=>{
  const PILOTES=new Set(["ludus","blade_circle","watchtower","terror_cave"]);
  let room="",plans=false;
  const rules=()=>campaignRules();
  const handles=code=>PILOTES.has(code);
  function reset(){ room="";plans=false; }
  function rooms(code){
    return (rules().campBuildingCodes?.()||[]).filter(key=>rules().campBuildingRow(key)?.requiert===code);
  }
  // Le maître du bâtiment (camp-posts.js) : sa carte, celle du directeur de l'École ; vacant, « Proposer le poste »
  // ouvre le registre des candidats (camp-buildings-ui.js, openPostPicker).
  function masterCard(code){
    const post=typeof buildingPost==="function"?buildingPost(code):null;
    if(!post||post==="medic") return "";
    const holder=typeof currentSchoolDirector==="function"?currentSchoolDirector(post):null;
    return renderDirectorCard({holder,title:postNoun(post,"Maître"),offer:`data-post-picker="${esc(post)}"`});
  }
  const vacancies=(c,code)=>rooms(code).filter(key=>!rules().buildingLevel(c,key));
  // La carte de l'École, à la même place : sous le maître, avant « À l'entraînement » ; une salle en chantier la remplace
  // (camp-buildings-ui.js, campPlansLabel).
  function buildCard(c,code){
    if(!vacancies(c,code).length) return "";
    const {title,sub}=campPlansLabel(c,code);
    return dormitoryRow({attr:`data-training-plans aria-pressed="${plans}"`,icon:"dormitory/icones/quartier",title,sub,chevron:true});
  }
  function roomState(c,code){
    const r=rules(),n=r.buildingLevel(c,code);
    return n?`Niveau ${fmt(n)}`:r.buildingWork(c,code)?"En chantier":"À construire";
  }
  // « Améliorer le Ludus » : le bâtiment dans la phrase, avec son article.
  const DANS_LA_PHRASE={ludus:"le Ludus",survival_academy:"l’Académie",blade_circle:"le Cercle",watchtower:"la Tour de guet",
    alchemy_lab:"le Labo",lumber_camp:"la Cabane",miners_guild:"la Guilde",terror_cave:"la Caverne",pleasure_palace:"le Palais",
    dungeon:"le Cachot",trainer_barn:"la Grange"};
  // Sous « Améliorer », ce que le niveau suivant apporte, à la place de « Niveau N », comme au Dortoir (« Réduit la
  // fatigue ») et à la Cantine : une place de plus aux niveaux qui en donnent une (1, +1 tous les 2 niveaux), et des
  // progrès plus rapides (le gain du jour × (1 + 0,1 × niveau)) ; au Cercle et à la Tour de guet, leur effet.
  const GAIN={blade_circle:"Garde du corps mieux payée",watchtower:"Repère mieux les déserteurs"};
  function upgradeNote(c,code){
    const r=rules(),n=r.buildingLevel(c,code),step=Number(r.campBuildingRow(code)?.places_pas)||0;
    const place=step>0&&Math.floor((n+1)/step)>Math.floor(n/step);
    return [place?"+1 place":"",GAIN[code]||"Progrès plus rapides"].filter(Boolean).join(" · ");
  }
  // La condition d'une salle plus haute que son bâtiment, sans accord à faire (« Ludus : niveau 4 requis »).
  const requires=next=>`${next.requires?.name||""} : niveau ${fmt(next.level)} requis`;
  // « repère 40 % des déserteurs (Discrétion moyenne) » → « Repère 40 % des déserteurs (Discrétion moyenne) ».
  function effect(c,code){
    const text=campBuildingEffectText(code,rules().campBuildingEffects(c)||{});
    return text?text.charAt(0).toLocaleUpperCase("fr")+text.slice(1):"";
  }
  function hall(c,code){
    const r=rules(),row=r.campBuildingRow(code),level=r.buildingLevel(c,code),presence=presenceTraining(c,code);
    return `<aside class="dorm-sheet parchemin batiment-sheet">
      <header><p class="titre-carte" tabindex="-1">${esc(row.nom)}</p>${levelSubtitle(campLevelTitle(code,level),level,effect(c,code))}</header>
      ${masterCard(code)}
      <nav class="batiment-menu" aria-label="${esc(row.nom)}">${buildCard(c,code)}${presence.button}</nav>
      ${campUpgradeRow(c,code,{title:"Améliorer "+(DANS_LA_PHRASE[code]||"le bâtiment"),icon:null,locked:()=>"",
        note:upgradeNote(c,code)})}
    </aside>${presence.sheet}${plans&&vacancies(c,code).length?campPlansWindow(c,vacancies(c,code),{close:"data-training-plans-close",parent:code,sub:row=>row.entraine}):""}`;
  }
  function roomSheet(c,code){
    const r=rules(),row=r.campBuildingRow(code),n=r.buildingLevel(c,code),presence=n?presenceTraining(c,code):null;
    return `<aside class="dorm-sheet parchemin batiment-sheet batiment-salle">
      <header><p class="titre-carte" tabindex="-1">${esc(row.nom)}</p>
        ${n?levelSubtitle(campLevelTitle(code,n),n):`<div class="batiment-etat">${esc(roomState(c,code))}</div>`}</header>
      ${row.description?`<p class="batiment-phrase">${esc(row.description)}</p>`:""}
      ${presence?`<nav class="batiment-menu" aria-label="${esc(row.nom)}">${presence.button}</nav>`:""}
      ${campUpgradeRow(c,code,{title:n?"Améliorer la salle":"Construire la salle",icon:null,locked:requires,
        note:n?upgradeNote(c,code):""})}
    </aside>${presence?presence.sheet:""}`;
  }
  function render(box,c,code){
    if(room&&rules().campBuildingRow(room)?.requiert!==code) room="";
    if(room) plans=false;
    box.innerHTML=room?roomSheet(c,room):hall(c,code);
  }
  function show(key){
    room=key||"";plans=false;
    presenceReset();
    renderBuildingPage();
    $("building-view")?.querySelector(".batiment-sheet .titre-carte")?.focus({preventScroll:true});
  }
  function openPlans(open){
    plans=open;
    if(open) presenceReset();
    renderBuildingPage();
    $("building-view")?.querySelector(open?".plans .plain-close":"[data-training-plans]")?.focus({preventScroll:true});
  }
  // Le menu du lieu, en bas à droite (screen-ui.js, hudPlaceOf) : le bâtiment, puis ses salles construites.
  function places(c,code){
    if(!c||!handles(code)) return [];
    const r=rules();
    return [{key:"hall",label:r.campBuildingRow(code).nom},...rooms(code).filter(key=>r.buildingLevel(c,key)>0)
      .map(key=>({key,label:r.campBuildingRow(key).nom}))];
  }
  function go(key){ show(key==="hall"?"":key); }
  function back(){
    if(plans){ openPlans(false);return true; }
    if(!room) return false;
    show("");return true;
  }
  function bind(box){
    if(!box) return;
    box.addEventListener("click",event=>{
      if(!box.classList.contains("training-building")) return;
      const open=event.target.closest?.("[data-training-plans]"),close=event.target.closest?.("[data-training-plans-close]");
      if(!open&&!close) return;
      event.stopPropagation();
      openPlans(Boolean(open)&&!plans);
    });
  }
  return {handles,reset,render,places,go,back,bind};
})();
