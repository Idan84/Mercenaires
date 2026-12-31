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
//   Tour de guet, la paie des gardes du corps au Cercle ; sous « Améliorer », ce que le niveau suivant apporte (la brique
//   campUpgradeRow, camp-buildings-ui.js).
// Le Ludus, puis ceux qui n'ont que des salles (Idan, 2026-12-26 : « On étend le gabarit du Ludus aux autres
// bâtiments ») : le Cercle des Fines Lames, la Tour de guet, la Caverne de la terreur. Puis (Idan, 2026-12-26 :
// « Académie de la survie […] Ici rien de particulier, comme le Ludus ») l'Académie de la survie, le Labo d'alchimie,
// la Grange du dresseur, le Palais des plaisirs (ceux qui y travaillent : la brique « ouvriers », lumber-ui.js) et le
// Cachot (sa page : les prisonniers, dungeon-ui.js). Leurs actions (apprendre, apprivoiser, corvées, cachot) passent
// par le menu Discuter de la fiche (full-sheet-ui.js). Puis la Cabane et la Guilde (Idan, 2026-12-30), au Village, et
// ses six ateliers de métier (Forgeron, Tanneur… ; page « atelier_metier » : « À l’atelier » et l’amélioration).
// Sans carte, le tableau des salles au centre, en attendant les vues de Chatty (parchemin-ui.js, tableau).
// Les parchemins sont écrits par le template (parchemin-ui.js) d'après leurs pages (data/reference/parchemins.json) :
// « batiment_entrainement » et « salle_entrainement », « grange » et « salle_grange » (la Grange du dresseur et ses
// montures : barn-ui.js) ; ce module garde la navigation (salle ouverte, fenêtre, menu du lieu, Échap).
const trainingBuildingUi=(()=>{
  let room="",plans=false;
  const rules=()=>campaignRules();
  // Les bâtiments au gabarit : ceux que les pages « batiment_entrainement », « grange », « cachot » et
  // « atelier_metier » listent (data/reference/parchemins.json).
  const PAGES=new Set(["batiment_entrainement","grange","cachot","atelier_metier"]);
  // Le registre des montures de la Grange (barn-ui.js), s'il est chargé.
  const barn=()=>typeof barnUi!=="undefined"?barnUi:null;
  // La carte du bâtiment (building-map-ui.js), si elle est chargée.
  const map=()=>typeof buildingMapUi!=="undefined"?buildingMapUi:null;
  const handles=code=>PAGES.has(parcheminUi.pageOf(code)?.cle);
  function reset(){ map()?.cancel();room="";plans=false;barn()?.reset(); }
  const rooms=code=>parcheminUi.rooms(code);
  // Les décors suivent le niveau de chaque salle ; au Village, celui du bâtiment, sans salle ouverte (la Cabane, la
  // Guilde, les ateliers : parchemin-ui.js, levelArt). Une salle a son propre niveau : elle n'hérite pas du décor de son
  // bâtiment.
  const roomFolders={ludus:"ludus",survival_academy:"academie",blade_circle:"cercle"};
  function roomBackground(c,code){
    const hall=!room&&parcheminUi.levelArt?.(code,rules().buildingLevel(c,code),"fonds");
    if(hall) return `url("${hall}")`;
    const folder=roomFolders[code];
    if(!folder||!room) return "none";
    const level=rules().buildingLevel(c,room);
    if(!level) return "none";
    const name=room.replace(/^(ludus|survival|blade)_/,"");
    return `url("assets/${folder}/salles/${name}-${String(level).padStart(2,"0")}.webp")`;
  }
  // Le bâtiment et ses salles : le template des parchemins (parchemin-ui.js), d'après leur page.
  function render(box,c,code){
    map()?.cancel();
    if(room&&rules().campBuildingRow(room)?.requiert!==code) room="";
    box.style.setProperty("--fond-salle",roomBackground(c,code));
    if(room) plans=false;
    const key=room||code;
    const court=!room&&map()?.has(code)?map().render(c,code,plans):"";
    // Sans carte (le Ludus, l'Académie en ont une), le tableau des salles au centre (parchemin-ui.js, tableau).
    const board=map()?.has(code)?"":parcheminUi.tableau(parcheminUi.pageOf(code),{c,code,current:room||code});
    box.innerHTML=court+parcheminUi.render(parcheminUi.pageOf(key),{c,code:key,plans})+board;
  }
  function show(key){
    room=key||"";plans=false;
    presenceReset();barn()?.reset();
    renderBuildingPage();
    $("building-view")?.querySelector(".batiment-sheet .titre-carte")?.focus({preventScroll:true});
  }
  function openPlans(open){
    plans=open;
    if(open){ presenceReset();barn()?.reset(); }
    renderBuildingPage();
    $("building-view")?.querySelector(open?".plans .croix":"[data-training-plans]")?.focus({preventScroll:true});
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
    if(map()?.cancel()) return true;
    if(barn()?.back()) return true;
    if(plans){ openPlans(false);return true; }
    if(!room) return false;
    show("");return true;
  }
  function bind(box){
    if(!box) return;
    box.addEventListener("click",event=>{
      if(!box.classList.contains("training-building")) return;
      const target=event.target.closest?.("[data-carte-salle]");
      if(target&&map()){ event.stopPropagation();map().enter(target,show);return; }
      // Le tableau du centre : une salle, ou le bâtiment lui-même ; au Village, un de ses bâtiments.
      const card=event.target.closest?.("[data-tableau]");
      if(card){
        event.stopPropagation();
        const key=card.dataset.tableau;
        if(buildingPageCode==="village") openBuildingPage(key);
        else show(key===buildingPageCode?"":key);
        return;
      }
      const open=event.target.closest?.("[data-training-plans]"),close=event.target.closest?.("[data-training-plans-close]");
      if(!open&&!close) return;
      event.stopPropagation();
      openPlans(Boolean(open)&&!plans);
    });
  }
  return {handles,reset,render,places,go,back,bind};
})();
