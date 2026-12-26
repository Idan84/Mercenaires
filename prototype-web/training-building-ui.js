"use strict";

// Les bâtiments d'entraînement au gabarit des parchemins (Idan, 2026-12-26 : « on attaque les autres salles et
// bâtiments » ; d'abord le Ludus : « Gabarit sur le Ludus »). Sans décor pour l'instant (« Je n'ai pas encore fait les
// décors, donc ils viendront après »).
// - Le parchemin du bâtiment : le titre, le sous-titre de niveau, la carte du maître (s'il en a un), « À l'entraînement »
//   pour la salle principale (le module des mercenaires présents, camp-buildings-ui.js), ses salles en cartes (deux par
//   ligne), son amélioration.
// - Une salle s'ouvre dans le même parchemin, comme une salle de l'École : son titre, son sous-titre de niveau (ou « À
//   construire »), sa phrase, « À l'entraînement », sa construction ou son amélioration.
// - Le second bouton de la barre du bas (screen-ui.js, hudPlaceOf) mène au bâtiment et à ses salles construites ; Échap
//   ramène d'une salle au bâtiment. Plus de « Retour au camp ».
// Pilote : le Ludus ; les autres bâtiments gardent l'ancienne page tant que le gabarit n'est pas validé.
const trainingBuildingUi=(()=>{
  const PILOTES=new Set(["ludus"]);
  let room="";
  const rules=()=>campaignRules();
  const handles=code=>PILOTES.has(code);
  function reset(){ room=""; }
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
  function roomState(c,code){
    const r=rules(),n=r.buildingLevel(c,code);
    return n?`Niveau ${fmt(n)}`:r.buildingWork(c,code)?"En chantier":"À construire";
  }
  function roomCard(c,code){
    const row=rules().campBuildingRow(code);
    // Deux par ligne, un nom long se coupe : la bulle le donne en entier.
    const sub=[row.entraine,roomState(c,code)].filter(Boolean).join(" · ");
    return dormitoryRow({attr:`data-training-room="${esc(code)}"`,icon:null,title:row.nom,chevron:true,sub,tip:row.nom+" · "+sub});
  }
  // « Améliorer le Ludus » : le bâtiment dans la phrase, avec son article.
  const DANS_LA_PHRASE={ludus:"le Ludus",survival_academy:"l’Académie",blade_circle:"le Cercle",watchtower:"la Tour de guet",
    alchemy_lab:"le Labo",lumber_camp:"la Cabane",miners_guild:"la Guilde",terror_cave:"la Caverne",pleasure_palace:"le Palais",
    dungeon:"le Cachot",trainer_barn:"la Grange"};
  // La condition d'une salle plus haute que son bâtiment, sans accord à faire (« Ludus : niveau 4 requis »).
  const requires=next=>`${next.requires?.name||""} : niveau ${fmt(next.level)} requis`;
  function hall(c,code){
    const r=rules(),row=r.campBuildingRow(code),level=r.buildingLevel(c,code),presence=presenceTraining(c,code);
    const list=rooms(code);
    return `<aside class="dorm-sheet parchemin batiment-sheet">
      <header><p class="titre-carte" tabindex="-1">${esc(row.nom)}</p>${levelSubtitle(campLevelTitle(code,level),level)}</header>
      ${masterCard(code)}
      <nav class="batiment-menu" aria-label="${esc(row.nom)}">${presence.button}
        ${list.length?`<div class="batiment-salles">${list.map(key=>roomCard(c,key)).join("")}</div>`:""}</nav>
      ${campUpgradeRow(c,code,{title:"Améliorer "+(DANS_LA_PHRASE[code]||"le bâtiment"),icon:null,locked:()=>""})}
    </aside>${presence.sheet}`;
  }
  function roomSheet(c,code){
    const r=rules(),row=r.campBuildingRow(code),n=r.buildingLevel(c,code),presence=n?presenceTraining(c,code):null;
    return `<aside class="dorm-sheet parchemin batiment-sheet batiment-salle">
      <header><p class="titre-carte" tabindex="-1">${esc(row.nom)}</p>
        ${n?levelSubtitle(campLevelTitle(code,n),n):`<div class="batiment-etat">${esc(roomState(c,code))}</div>`}</header>
      ${row.description?`<p class="batiment-phrase">${esc(row.description)}</p>`:""}
      ${presence?`<nav class="batiment-menu" aria-label="${esc(row.nom)}">${presence.button}</nav>`:""}
      ${campUpgradeRow(c,code,{title:n?"Améliorer la salle":"Construire la salle",icon:null,locked:requires})}
    </aside>${presence?presence.sheet:""}`;
  }
  function render(box,c,code){
    if(room&&rules().campBuildingRow(room)?.requiert!==code) room="";
    box.innerHTML=room?roomSheet(c,room):hall(c,code);
  }
  function show(key){
    const previous=room;
    room=key||"";
    presenceReset();
    renderBuildingPage();
    $("building-view")?.querySelector(room?".batiment-sheet .titre-carte":`[data-training-room="${previous}"]`)?.focus({preventScroll:true});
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
    if(!room) return false;
    show("");return true;
  }
  function bind(box){
    if(!box) return;
    box.addEventListener("click",event=>{
      const card=event.target.closest?.("[data-training-room]");
      if(!card||!box.classList.contains("training-building")) return;
      event.stopPropagation();
      show(card.dataset.trainingRoom);
    });
  }
  return {handles,reset,render,places,go,back,bind};
})();
