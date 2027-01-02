"use strict";

// L'échelle de l'interface (Idan, 2026-11-19 : « A, on part sur tout proportionnel ») : un écran est réglé pour
// 1920 × 1080, puis suit la taille de l'écran d'un bloc, comme l'échelle d'interface d'Unreal : --ui-scale, le plus petit
// des rapports largeur / 1920 et hauteur / 1080 (0,67 en 1280 × 720, 1,33 en 2560 × 1440).
// La toile du jeu (Idan, 2026-11-27 : « Le jeu en prototype fait 3840 × 2160. On rétrécit et on met des bords noirs pour
// les autres écrans. On centre toujours notre fenêtre. ») : une toile 16:9 centrée, à l'échelle --ui-scale, et des bandes
// noires autour. Le <body> est cette toile (styles.css) : les écrans en plein écran s'y calent d'eux-mêmes.
function gameFrame(){
  const scale=Math.min(innerWidth/1920,innerHeight/1080),w=1920*scale,h=1080*scale;
  return {x:(innerWidth-w)/2,y:(innerHeight-h)/2,w,h,scale};
}
function updateUiScale(){
  const f=gameFrame(),style=document.documentElement.style;
  style.setProperty("--ui-scale",String(f.scale));
  style.setProperty("--frame-x",f.x+"px");
  style.setProperty("--frame-y",f.y+"px");
  style.setProperty("--frame-w",f.w+"px");
  style.setProperty("--frame-h",f.h+"px");
}
updateUiScale();
// La fenêtre où poser une bulle flottante : celle de l'élément survolé ou cliqué (en remontant hors des blocs de la fiche
// complète, en shadow DOM), sinon la dernière ouverte, celle du dessus, sinon la page. La première fenêtre ouverte de la
// page pouvait être sous une autre : le choix de mission sous la fiche, et la bulle restait cachée (Idan, 2026-12-28 :
// « Le bouton équiper ne marche pas »).
function floatHost(anchor){
  for(let x=anchor;x;x=x.parentNode||x.host) if(x.tagName==="DIALOG"&&x.open) return x;
  return [...document.querySelectorAll("dialog[open]")].pop()||document.body;
}
// Une bulle flottante (fiche au survol, carte d'objet, picto, menu d'échange) se place en pixels d'écran, dans la toile ;
// posée dans la page, ses coordonnées partent du coin de la toile (ox, oy) ; dans une fenêtre ouverte, de l'écran.
function floatFrame(el){
  const f=gameFrame(),inPage=el?.parentElement===document.body;
  return {...f,ox:inPage?f.x:0,oy:inPage?f.y:0};
}

// Écran courant sur <body data-screen> : accueil, création, camp, mission ou fin de partie.
// Il se déduit des panneaux visibles, sans toucher aux modules qui les affichent ; styles.css
// en tire la mise en page (accueil = logo + menu sur le château). Purement visuel.
const SCREEN_PANELS=[["mission","mission-panel"],["gameover","game-over-panel"],["creation","creation-wizard"],["intro","intro-panel"],["camp","game-panel"],["setup","setup-panel"]];
const CAMP_SCENES=["company","dormitory","memorial","mercenaries","tavern","quartermaster","merchant","building","village"];

// Scènes sans bouton retour (Idan, 2026-10-30) : un clic hors du cadre ramène au camp.
const CAMP_SCENES_CLOSED_FROM_OUTSIDE=["mercenaries"];
// Mes mercenaires s'ouvre dans le dortoir, à droite de son parchemin (Idan, 2026-12-22 : « ouvrir cette fenêtre tout en
// gardant le menu à gauche ») : la scène garde son nom, le panneau est celui du dortoir.
// Le Village (Idan, 2026-12-30) s'affiche dans le panneau des bâtiments (camp-buildings-ui.js, openVillage).
const campScenePanelOf=scene=>scene==="mercenaries"?"dormitory":scene==="village"?"building":scene;

// Les lieux des barres (Idan, 2026-11-14) : le bouton du lieu où l'on est (le château compris) est marqué ; en bas, il
// est grisé (« quand on est sur le château, on le grise »). La Taverne (Idan, 2026-12-01 : « le désactiver uniquement sur
// la home de la taverne ») : grisée seulement sur son accueil ; depuis Recruter, les missions, la Cantine ou la Cave, son
// picto ramène à l'accueil.
function updateCampHomeIcon(){
  if(typeof document.querySelectorAll!=="function") return;
  const scene=document.body.dataset.screen==="camp"?document.body.dataset.campScene:"";
  const tavernHome=scene!=="tavern"||(document.body.dataset.tavernView||"home")==="home";
  for(const button of document.querySelectorAll("#game-hud [data-hud-scene]")){
    // Tous les mercenaires est dans le dortoir (Idan, 2026-12-22) : le bouton du Dortoir reste marqué.
    const current=(button.dataset.hudScene===scene||(scene==="mercenaries"&&button.dataset.hudScene==="dormitory"))&&tavernHome;
    button.classList.toggle("is-current",current);
    if(current) button.setAttribute("aria-current","page");
    else button.removeAttribute("aria-current");
  }
}

function closeCampSceneFromOutside(event){
  const scene=document.body.dataset.campScene;
  if(document.body.dataset.screen!=="camp"||!CAMP_SCENES_CLOSED_FROM_OUTSIDE.includes(scene)) return;
  if(document.querySelector("dialog[open]")||!(event.target instanceof Element)) return;
  // Un bouton redessiné par son propre clic (un filtre retiré) n'est plus dans la page : ce n'est pas un clic dehors.
  if(!event.target.isConnected) return;
  if(event.target.closest(`[data-camp-scene-panel="${campScenePanelOf(scene)}"] .panel, .dorm-sheet, [data-open-camp-scene], #camp-home, #game-hud, #game-pause, dialog, #item-card-float`)) return;
  // Tous les mercenaires est dans le dortoir (Idan, 2026-12-22) : un clic hors du cadre referme la liste.
  openCampScene(scene==="mercenaries"?"dormitory":"home");
}

function openCampScene(scene="home"){
  const target=CAMP_SCENES.includes(scene)?scene:"home";
  const home=document.getElementById("camp-home");
  const panels=[...document.querySelectorAll("#game-panel [data-camp-scene-panel]")];
  if(!home) return;
  // Du dortoir à sa liste et retour : le même panneau, sans le faire réapparaître.
  const samePanel=target!=="home"&&campScenePanelOf(document.body.dataset.campScene)===campScenePanelOf(target);

  home.classList.toggle("hidden",target!=="home");
  for(const panel of panels){
    panel.classList.toggle("hidden",panel.dataset.campScenePanel!==campScenePanelOf(target));
  }
  if(document.body.dataset.campScene==="quartermaster"&&target!=="quartermaster"&&typeof closeQuartermaster==="function") closeQuartermaster();
  document.body.dataset.campScene=target;
  if(target==="merchant"&&!samePanel&&typeof merchantHome!=="undefined") merchantHome.enter();
  if(target==="memorial"&&typeof enterMemorial==="function") enterMemorial();
  if(target==="village"&&typeof openVillage==="function") openVillage();
  // Au Dortoir, le parchemin Construction refermé à chaque arrivée (Idan, 2026-12-26) ; pas en revenant de sa liste.
  if(target==="dormitory"&&!samePanel&&typeof setDormitoryBuild==="function") setDormitoryBuild(false);
  if(target==="mercenaries"&&typeof renderMercenaryRoster==="function") renderMercenaryRoster();
  updateCampHomeIcon();
  updateHudContext();
  if(typeof refreshMusic==="function") refreshMusic();
  if(target==="tavern"&&typeof showTavernView==="function") showTavernView("home");

  const visible=target==="home"?home:panels.find(panel=>panel.dataset.campScenePanel===campScenePanelOf(target));
  if(visible&&!samePanel){
    visible.classList.remove("camp-view-enter");
    requestAnimationFrame(()=>{
      visible.classList.add("camp-view-enter");
      setTimeout(()=>visible.classList.remove("camp-view-enter"),320);
    });
  }
}

function handleCampNavigation(event){
  const open=event.target.closest("[data-open-camp-scene]");
  if(open){
    // La ligne Mes mercenaires du dortoir ouvre la liste ; un second clic la referme.
    const scene=open.dataset.openCampScene;
    openCampScene(scene==="mercenaries"&&document.body.dataset.campScene==="mercenaries"&&open.closest(".dorm-sheet")?"dormitory":scene);
    return;
  }
  if(event.target.closest("[data-camp-back]")) openCampScene("home");
}

function currentScreen(){
  for(const [screen,id] of SCREEN_PANELS){
    const panel=document.getElementById(id);
    if(panel&&!panel.classList.contains("hidden")) return screen;
  }
  return "home";
}


const gameActionMessages=[];
function gameAction(message){
  const day=game.campaign?.day;
  gameActionMessages.unshift({message:String(message),day});
  gameActionMessages.length=Math.min(gameActionMessages.length,35);
  renderGameHud();
}
// Icônes au trait des barres : le bouton menu, le journal et le mini lecteur (les lieux ont les pictos d'Idan).
const HUD_ICONS={
  menu:'<path d="M4.5 7h15M4.5 12h15M4.5 17h15"/>',
  son:'<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/>',
  muet:'<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="m15.5 9.5 5 5M20.5 9.5l-5 5"/>',
  suivant:'<path d="M5.5 6 14 12l-8.5 6z"/><path d="M18 6v12"/>',
  journal:'<path d="M7 4.5h10.5a2 2 0 0 1 2 2v0a2 2 0 0 1-2 2H16v9.5a2 2 0 0 1-2 2H6.5a2 2 0 0 1-2-2v0a2 2 0 0 1 2-2H8"/><path d="M7 4.5a2 2 0 0 0-2 2v9.5M10 9h3M10 12.5h3"/>'
};
function hudIcon(kind){
  return '<svg class="hud-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+(HUD_ICONS[kind]||"")+'</svg>';
}
let hudGoldShown=null;
// Le trésor bouge : un petit chiffre monte au-dessus de l'or (rouge si l'on paie, vert si l'on gagne).
function hudGoldDelta(gold){
  const before=hudGoldShown;
  hudGoldShown=gold;
  if(before===null||before===gold) return;
  const delta=document.createElement("span");
  delta.className="hud-delta "+(gold<before?"hud-delta--loss":"hud-delta--gain");
  delta.textContent=(gold<before?"−":"+")+fmt(Math.abs(gold-before));
  delta.addEventListener("animationend",()=>delta.remove());
  $("hud-gold-stat").appendChild(delta);
}
// Les deux barres du camp suivent la culture du capitaine, posée sur <body data-captain-culture> (Idan : « la barre qui
// change en fonction de la culture, et pas du peuple ») : sa barre illustrée (packs d'Idan : scripts/build-hud-bars.js →
// hud-bars.js), réglée par culture dans l'Atelier des barres (Idan, 2026-11-14). Les mesures de l'image (en pixels) vont
// dans des variables CSS de chaque barre, qui placent ses morceaux ; les réglages des deux barres (en bandes B), sur la
// page (:root), car les lieux du camp s'arrêtent sous la barre du haut et au-dessus de celle du bas. Sans pack pour cette
// culture, un cadre provisoire ; sans anneau, le bouton Jour suivant seul. Une culture dont le kit graphique a ses barres
// (hud-kit-ui.js ; les Elfes noirs, planche d'Idan du 2026-11-16) : les pièces du kit à la place de la barre du pack, son
// bouton Jour suivant, et les textes, le bouton et les pictos déplacés comme dans la planche.
const HUD_BAR_PIECES=["center","right"];
const HUD_BAR_VARS={h:"--hb-h",right:"--hb-rw",bandTop:"--hb-bt",band:"--hb-band",bandRight:"--hb-ri"};
const HUD_TOP_VARS={barre:"--ht-barre",embout:"--ht-embout",top:"--ht-top",haut:"--ht-haut",contenu:"--ht-s",fonds:"--ht-fonds",marge:"--ht-marge",gauche:"--ht-gauche",
  gaucheCentre:"--ht-g-centre",droiteCentre:"--ht-d-centre"};
const HUD_BOTTOM_VARS={artBas:"--bb-art-bas",artHaut:"--bb-art-haut",centre:"--bb-centre",bouton:"--bb-bouton",anneau:"--bb-anneau",
  picto:"--bb-picto",ecart:"--bb-ecart",pictosDroite:"--bb-pictos-droite",pictosGauche:"--bb-pictos-gauche",pictosY:"--bb-pictos-y",hauteur:"--bb-h",boutonDx:"--bb-bouton-dx"};
// Les barres de l'Atelier des cultures (Idan, 2026-11-28 : « fallait pas coder autour de ux.png […] pour les autres, faut
// qu'on ait ton système optimisé ») : une culture qui a déposé dans media/cultures/ (culture-media.js) les deux barres
// exportées par l'atelier, Barre_haut.png et Barre_bas.png (l'écran entier, 3840 × 2160 ou une réduction aux mêmes
// proportions), montre la première dans la barre du haut et la seconde dans celle du bas, et son play.png, s'il est là,
// dans le bouton Jour suivant ; il faut les deux barres, sinon le jeu garde les siennes. Ses textes, ses pictos et le bouton
// se placent alors sur le gabarit de l'écran (Bible des gabarits, 3840 × 2160 ; la bande B vaut 81,6 px en 1080, soit
// 163,2 px du gabarit) : la barre du haut porte ses textes de 44 à 140 du haut, à 250 des bords, serrés contre l'emblème
// (zones H8 et H9 de la bible ; Idan, 2026-11-28 : « Le texte en haut à droite doit s'aligner à présent à gauche, comme on
// a défini dans la bible », puis « Oui pour H8, aligne-le à droite aussi ») : ceux de gauche (nom, chiffres) finissent à
// 250 du milieu, alignés à droite ; ceux de droite (date, menu) partent de 240 à droite du milieu, alignés à gauche ; le
// bouton, 176 de diamètre, est centré à 1988 ; les pictos du bas, dans une place de 120 de haut, s'arrêtent à 340 du milieu
// (520 dans la bible ; Idan, 2026-12-27 : « ceux de gauche alignés à droite et ceux de droite à gauche… Même avec la plus
// grande marge des cultures, je pense qu'on a encore de la place » : l'ornement le plus large des huit barres, cornes des
// Elfes noirs et ailes des Elfes sylvains, s'arrête vers 336), leur milieu à 2080 (2070 dans la bible, baissé de 10 :
// « Les boutons sont un tout petit peu trop haut.. Les baisser de 5 px », en 1920 × 1080).
const HUD_MEDIA_B=163.2;
const HUD_MEDIA_LAYOUT={
  haut:{barre:96/HUD_MEDIA_B,top:44/96,gauche:250/96,marge:250/96,gaucheCentre:250/96,droiteCentre:240/96,contenu:.86,embout:0},
  bas:{centre:(2160-1988)/HUD_MEDIA_B,bouton:176/HUD_MEDIA_B,picto:120/HUD_MEDIA_B,pictosY:(2160-2080)/HUD_MEDIA_B,
    pictosDroite:340/HUD_MEDIA_B,pictosGauche:340/HUD_MEDIA_B,ecart:.3,hauteur:2.1,boutonDx:0}
};
function hudMediaFor(culture){
  if(!culture||typeof cultureMediaUrl!=="function") return null;
  const haut=cultureMediaUrl(culture,"barreHaut"),bas=cultureMediaUrl(culture,"barreBas");
  return haut&&bas?{haut,bas,play:cultureMediaUrl(culture,"play")}:null;
}
function paintHudMedia(bar,url){
  if(!bar) return;
  bar.classList.toggle("is-media",Boolean(url));
  const layer=bar.querySelector(".hud-media");
  if(layer) layer.style.backgroundImage=url?`url("${url}")`:"";
}
let hudBarShown=null;
function hudBarFor(culture){
  return culture&&typeof HUD_BARS==="object"&&HUD_BARS[culture]?HUD_BARS[culture]:null;
}
function hudFind(selector){
  return typeof document.querySelector==="function"?document.querySelector(selector):null;
}
function setHudVars(style,names,values){
  for(const [key,name] of Object.entries(names)){
    if(values&&values[key]!=null) style?.setProperty(name,String(values[key]));
    else style?.removeProperty(name);
  }
}
function applyHudBar(culture){
  const topBar=hudFind(".game-top-bar"),bottomBar=hudFind(".game-bottom-bar");
  const media=hudMediaFor(culture);
  const data=media?null:hudBarFor(culture);
  const kit=data&&typeof hudKitFor==="function"?hudKitFor(culture):null;
  const key=media?culture+":media:"+media.haut+"|"+media.bas+"|"+(media.play||""):data?culture+(kit?":kit":""):"";
  if((!topBar&&!bottomBar)||hudBarShown===key) return;
  hudBarShown=key;
  const layout=media?HUD_MEDIA_LAYOUT:kit?hudKitBars(kit,data):null;
  const bottom=!kit&&data?.ornament&&data.bas?data:null;
  paintHudMedia(topBar,media?.haut);
  paintHudMedia(bottomBar,media?.bas);
  bottomBar?.classList.toggle("is-media-play",Boolean(media?.play));
  // Le disque du Play aussi dans la couche de la barre du bas, exactement dans le trou de son anneau (styles.css).
  if(media?.play) bottomBar?.style.setProperty("--hud-play-media",`url("${media.play}")`);
  else bottomBar?.style.removeProperty("--hud-play-media");
  paintHudBar(topBar,culture,kit?null:data);
  paintHudBar(bottomBar,culture,bottom);
  const root=document.documentElement?.style;
  setHudVars(root,HUD_TOP_VARS,layout?layout.haut:data?.haut);
  setHudVars(root,HUD_BOTTOM_VARS,layout?layout.bas:bottom?.bas);
  bottomBar?.classList.toggle("has-ornament",Boolean(bottom));
  paintHudKit(topBar,layout?.piecesHaut);
  paintHudKit(bottomBar,layout?.piecesBas);
  // Un kit au cuir clair (les Grandes cités, Idan, 2026-11-18) : textes et pictos dorés, pictos inactifs à son opacité ;
  // aussi sur les barres claires de l'Atelier de cette culture (Idan, 2026-12-08 : « on avait fait un doré à la place »).
  let dore=media?hudMediaDore(culture):{dore:Boolean(layout?.dore),inactifs:layout?.inactifs??null};
  // Le style réglé dans la Design Lab (Charte → Couleurs des cultures ; reference-data.js, row.hud) prime : doré,
  // sombre (le HUD clair sur barre foncée), ou personnalisé (barre du haut à ses trois couleurs, hudPerso).
  const hud=hudReglage(culture);
  if(hud) dore={dore:hud.style==="dore",inactifs:hud.style==="dore"?dore.inactifs:null};
  topBar?.classList.toggle("is-dore",dore.dore);
  bottomBar?.classList.toggle("is-dore",dore.dore);
  hudPerso(topBar,hud?.style==="perso"?hud:null);
  if(dore.inactifs!=null) bottomBar?.style.setProperty("--hud-inactifs",String(dore.inactifs));
  else bottomBar?.style.removeProperty("--hud-inactifs");
  const play=hudFind(".hud-play-img");
  if(play) play.setAttribute("src",media?.play||layout?.bouton||"assets/hud/next.webp");
  const ring=hudFind(".hud-ornament");
  if(!ring) return;
  if(bottom) ring.setAttribute("src",`assets/hud/barres/${culture}/ornement.webp`);
  ring.hidden=!bottom;
}
// Le style du HUD de la culture réglé dans la Design Lab (Idan, 2026-12-26), ou null.
function hudReglage(culture){
  const rows=typeof game!=="undefined"&&game.referenceData?.cultureColors?.rows||[];
  return rows.find(row=>row.cle===culture||row.nom===culture)?.hud||null;
}
// Le HUD personnalisé : le nom et la date, le fond des compteurs, leurs chiffres ; l'ombre du texte s'éclaircit sur une
// encre sombre (« bleu ardoise avec une ombre blanche fine », l'aperçu validé de la Nuit blanche).
function hudPerso(bar,hud){
  if(!bar) return;
  bar.classList.toggle("is-perso",Boolean(hud));
  const vars=["--hud-texte","--hud-fond","--hud-chiffres","--hud-texte-ombre","--hud-chiffres-ombre"];
  if(!hud){ for(const v of vars) bar.style.removeProperty(v);return; }
  const sombre=hex=>{ const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));return .2126*r+.7152*g+.0722*b<140; };
  const ombre=hex=>sombre(hex)?"0 1px 0 rgba(255,255,255,.75)":"0 1px 3px rgba(0,0,0,.85)";
  bar.style.setProperty("--hud-texte",hud.texte);
  bar.style.setProperty("--hud-fond",hud.fond);
  bar.style.setProperty("--hud-chiffres",hud.chiffres);
  bar.style.setProperty("--hud-texte-ombre",ombre(hud.texte));
  bar.style.setProperty("--hud-chiffres-ombre",ombre(hud.chiffres));
}
// Les barres de l'Atelier d'une culture au cuir clair (son kit : barres.contenu « dore ») : textes et pictos dorés, comme
// sur les barres du kit.
function hudMediaDore(culture){
  const kit=typeof hudKitFor==="function"?hudKitFor(culture):null;
  const dore=kit?.barres?.contenu==="dore";
  return {dore,inactifs:dore&&kit.barres.inactifs!=null?kit.barres.inactifs/100:null};
}
// Les pièces du kit dans la barre (sa couche .hud-kit), ou rien.
function paintHudKit(bar,pieces){
  if(!bar) return;
  bar.classList.toggle("has-kit",Boolean(pieces));
  const layer=bar.querySelector(".hud-kit");
  if(layer) layer.innerHTML=pieces||"";
}
function paintHudBar(bar,culture,data){
  if(!bar) return;
  bar.classList.toggle("has-art",Boolean(data));
  setHudVars(bar.style,HUD_BAR_VARS,data&&{...data,band:data.bandBottom-data.bandTop});
  for(const piece of HUD_BAR_PIECES){
    const node=bar.querySelector(".hud-bar-"+piece);
    if(node) node.style.backgroundImage=data?`url("assets/hud/barres/${culture}/${piece}.webp")`:"";
  }
}
// Le nom de la compagnie tient dans sa place : quand un grand ornement de barre (la toile des elfes noirs, le crâne des
// orcs) ou un long nom ne laisse pas assez de largeur, sa police rétrécit jusqu'à 80 %, puis il passe
// sur deux lignes ; au-delà de deux lignes, points de suspension.
let hudNameFitted="";
// Le nom déborde-t-il ? scrollWidth arrondit au pixel : un débordement d'une fraction de pixel suffit pourtant au navigateur
// pour couper le nom ; on compare donc aussi la largeur exacte du texte.
function hudNameOverflows(node){
  if(node.scrollWidth>node.clientWidth) return true;
  if(typeof document.createRange!=="function") return false;
  const range=document.createRange();
  range.selectNodeContents(node);
  return range.getBoundingClientRect().width>node.getBoundingClientRect().width+.01;
}
function fitHudCompanyName(force=false){
  const node=$("hud-company");
  if(!node||typeof getComputedStyle!=="function") return;
  // Barre cachée (combat) : rien à mesurer ; on recommencera quand elle reviendra.
  if(!node.getClientRects().length) return;
  // La place dépend de l'écran et de la barre : on refait l'ajustement quand la largeur disponible change.
  const room=node.closest(".hud-top-content");
  const key=node.textContent+"|"+(room?Math.round(room.getBoundingClientRect().width):0);
  if(!force&&key===hudNameFitted) return;
  hudNameFitted=key;
  node.style.removeProperty("font-size");
  node.classList.remove("is-two-lines");
  let size=parseFloat(getComputedStyle(node).fontSize);
  const min=size*.8;
  while(hudNameOverflows(node)&&size>min){
    size=Math.max(min,size-.5);
    node.style.fontSize=size+"px";
  }
  if(hudNameOverflows(node)) node.classList.add("is-two-lines");
}
// Les chiffres de la barre du haut avec l'espace des milliers, comme sur la maquette d'Idan (« 10 000 »).
function hudNumber(n){ return fmt(Number(n)||0); }
// Les images d'Idan arrivent après le premier dessin : les barres se refont une fois l'index lu.
if(typeof onCultureMediaReady==="function") onCultureMediaReady(()=>{ hudBarShown=null; if(typeof game!=="undefined"&&game.campaign) renderHudIdentity(); });
function renderHudIdentity(){
  const culture=game.campaign&&game.captain?.culture&&typeof pictoSlug==="function"?pictoSlug(game.captain.culture):"";
  if(culture) document.body.dataset.captainCulture=culture;
  else delete document.body.dataset.captainCulture;
  applyHudBar(culture);
}
function renderGameHud(){
  const hud=$("game-hud");
  const active=Boolean(game.campaign)&&["camp","mission"].includes(currentScreen());
  hud.classList.toggle("hidden",!active);
  renderHudIdentity();
  if(!active){$("game-pause").classList.add("hidden");hudGoldShown=null;return;}
  const company=game.campaign.company;
  const rules=typeof campaignRules==="function"?campaignRules():null;
  $("hud-company").textContent=company.name;
  fitHudCompanyName();
  $("hud-renown").innerHTML=rules?renderRenownStars(rules.companyRenown(game.campaign)):"";
  const gold=Math.round(company.gold);
  $("hud-gold").textContent=hudNumber(gold);
  // Les dettes (Idan, 2026-11-10 ; debts-ui.js) : la caisse ne descend plus sous 0 ; ce qui est dû passe en rouge.
  const debts=typeof debtTotal==="function"?debtTotal(game.campaign):0;
  $("hud-gold-stat").dataset.bulle="Trésor de la compagnie : "+fmt(gold)+" PO"+(debts?" · Dettes : "+fmt(debts)+" PO":"");
  $("hud-gold-stat").classList.toggle("hud-stat--debt",gold<0||debts>0);
  hudGoldDelta(gold);
  // Bois et pierre (Idan, 2026-11-18) : la réserve, et au survol ce qu'elle gagne par jour (bâtiment et ouvriers).
  for(const [key,course,label] of [["wood","lumberjacks","Bois"],["stone","miners","Pierre"]]){
    const stock=Math.round(Number(company[key])||0);
    const daily=rules?.[course]&&typeof resourceDaily==="function"?resourceDaily(rules[course],game.campaign):0;
    $("hud-"+key).textContent=hudNumber(stock);
    $("hud-"+key+"-stat").dataset.bulle=label+" de la compagnie : "+fmt(stock)+(daily?" · +"+fmt(daily)+" par jour":"");
  }
  $("hud-upkeep").textContent=hudNumber(rules?rules.payroll(game.campaign):0)+" PO/j";
  // Places occupées au dortoir (un ogre en prend deux, un halfling, un gnome ou un gobelin une demi ; pas le capitaine).
  $("hud-roster").textContent=dormitoryPlacesText(rules?rules.dormitoryUsed(game.campaign):company.roster.length)+" / "+(company.camp?.dormitoryCapacity??"—");
  renderCampCalendar();
  $("game-action-lines").innerHTML=gameActionMessages.map(x=>'<li><small>J'+(x.day||"—")+'</small> '+esc(x.message)+'</li>').join("");
  updateHudCombat();
  updateHudTalks();
  // Un bâtiment qui s'achève rejoint le menu du Château (Idan, 2026-12-01).
  updateHudContext();
}
// Les lieux de la barre du bas (Idan, 2026-11-14) : un clic ouvre le lieu, comme les boutons du château ; la Taverne a son
// menu (tavern-ui.js). Rien ne se passe sur le lieu où l'on est déjà ; dans la Taverne, hors de son accueil, son picto y
// ramène (Idan, 2026-12-01).
function openHudScene(button){
  const scene=button.dataset.hudScene;
  const here=document.body.dataset.campScene===scene;
  const tavernHome=scene!=="tavern"||(document.body.dataset.tavernView||"home")==="home";
  if(button.disabled||(here&&tavernHome)) return;
  if(here&&typeof showTavernView==="function"){ showTavernView("home"); return; }
  openCampScene(scene);
  gameAction(scene==="home"?"Retour au château.":"Destination : "+(button.dataset.destination||button.textContent.trim())+".");
}
// Le journal (Idan, 2026-11-14 : « une icône journal, qui remplace le log ; on peut l'ouvrir en cliquant dessus ») : il
// s'ouvre au-dessus de son picto, à droite de la barre du bas.
function toggleHudJournal(open=$("hud-journal").hidden){
  $("hud-journal").hidden=!open;
  $("hud-journal-btn").setAttribute("aria-expanded",String(open));
  $("hud-journal-btn").classList.toggle("is-open",open);
}
// Les boutons de droite (Idan, 2026-11-14 : « à droite du bouton play, un bouton contextuel » ; 2026-12-26 : « le premier
// devient tout le temps, le bouton menu à partir du château (les bâtiments) le second apparaît quand on est dans un
// bâtiment avec les différentes salles ») : « Château », partout au camp, son menu les bâtiments construits, chacun vers
// sa page (camp-buildings-ui.js) ; puis le lieu à salles, son menu ses salles : la Taverne (ses zones, dans l'ordre
// d'Idan, tavern-scene-ui.js), l'École de magie (le hall et ses salles construites), les Bains chauds (avec le Sauna).
// Le second remplace la croix en haut des salles. Sans menu, un bouton est caché, sa place reste : les pictos ne bougent
// pas.
const HUD_MENUS={
  chateau:{box:"hud-context",btn:"hud-context-btn",menu:"hud-context-menu",name:"hud-context-name",data:"hudContext",attr:"data-hud-context"},
  lieu:{box:"hud-place",btn:"hud-place-btn",menu:"hud-place-menu",name:"hud-place-name",data:"hudPlace",attr:"data-hud-place"}
};
function hudContextItems(){ return typeof builtCampBuildings==="function"?builtCampBuildings():[]; }
// Le lieu à salles où l'on est : son nom (celui de son picto à gauche pour la Taverne), ses salles, ce qu'ouvre chacune.
function hudPlaceOf(scene){
  if(scene==="tavern"){
    if(typeof TAVERN_ZONES==="undefined"||typeof TAVERN_MENU==="undefined") return null;
    // Une salle pas encore construite (la Cantine) n'y est pas, comme sur le décor (tavern-scene-ui.js, tavernZoneOpen).
    const open=typeof tavernZoneOpen==="function"?tavernZoneOpen:()=>true;
    const items=TAVERN_MENU.map(key=>TAVERN_ZONES.find(z=>z.key===key)).filter(z=>z&&open(z.key)).map(z=>({key:z.key,label:z.label}));
    const name=document.querySelector?.('.hud-places [data-hud-scene="tavern"] .hud-nav-label')?.textContent||"Taverne";
    return {name,items,choose:key=>typeof openTavernPlace==="function"&&openTavernPlace(key)};
  }
  // Le Village (Idan, 2027-01-01 : « il manque le bouton en bas à droite, à côté du chateau du village pour se balader
  // dans les différentes salles ») : sa vue, puis ses bâtiments construits, dans l'ordre de son tableau (parchemins.json).
  const village=typeof villageBuildings==="function"?villageBuildings():new Set();
  if(scene==="village"||(scene==="building"&&typeof buildingPageCode!=="undefined"&&village.has(buildingPageCode))){
    const rules=campaignRules(),name=document.querySelector?.('.hud-places [data-hud-scene="village"] .hud-nav-label')?.textContent||"Village";
    const built=[...village].filter(code=>rules.buildingLevel(game.campaign,code)>0).map(code=>({key:code,label:rules.campBuildingRow(code)?.nom||code}));
    return {name,items:[{key:"village",label:name},...built],choose:key=>typeof openBuildingPage==="function"&&openBuildingPage(key)};
  }
  if(scene!=="building"||typeof buildingPageCode==="undefined") return null;
  if(buildingPageCode==="magic_school"&&typeof magicSchoolUi!=="undefined"){
    const items=magicSchoolUi.places(game.campaign);
    return items.length>1?{name:"École de magie",items,choose:key=>magicSchoolUi.go(key)}:null;
  }
  if(typeof trainingBuildingUi!=="undefined"&&trainingBuildingUi.handles(buildingPageCode)){
    const items=trainingBuildingUi.places(game.campaign,buildingPageCode);
    return items.length>1?{name:campaignRules().campBuildingRow(buildingPageCode).nom,items,choose:key=>trainingBuildingUi.go(key)}:null;
  }
  if(buildingPageCode==="baths"&&typeof dispensaryUi!=="undefined"&&campaignRules().buildingLevel(game.campaign,"baths_sauna")>0)
    return {name:"Bains chauds",items:[{key:"home",label:"Bains chauds"},{key:"sauna",label:"Sauna"}],choose:key=>dispensaryUi.go(key)};
  return null;
}
// Le panneau se replie en se fermant (Idan, 2026-11-26 : « anim ») quand on le referme soi-même (le bouton, un clic
// ailleurs, Échap) ; il disparaît tout de suite quand on choisit une salle ou qu'on change de lieu. Un seul ouvert à la fois.
function setHudContextMenu(open,anime=false,kind="chateau"){
  const ids=HUD_MENUS[kind],menu=$(ids.menu),button=$(ids.btn);
  if(!menu||!button) return;
  if(open) for(const other of Object.keys(HUD_MENUS)) if(other!==kind) setHudContextMenu(false,false,other);
  clearTimeout(setHudContextMenu[kind]);
  menu.classList.remove?.("is-closing");
  const calme=typeof window!=="undefined"&&window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if(!open&&anime&&!menu.hidden&&!calme){
    menu.classList.add?.("is-closing");
    setHudContextMenu[kind]=setTimeout(()=>{menu.classList.remove?.("is-closing");menu.hidden=true;},170);
  }
  else menu.hidden=!open;
  button.setAttribute("aria-expanded",String(open));
  $(ids.box)?.classList.toggle("is-open",open);
}
function paintHudMenu(kind,name,items){
  const ids=HUD_MENUS[kind],box=$(ids.box),menu=$(ids.menu);
  if(!box||!menu) return;
  box.classList.toggle("is-active",items.length>0);
  const label=$(ids.name);
  if(label) label.textContent=name;
  // Un nom de plus de 10 lettres (Intendance tient, École de magie non) rapetisse pour rester sur la plaque du bouton.
  $(ids.btn)?.style?.setProperty("--hc-taille",String(+Math.min(1,10/Math.max(1,[...name].length)).toFixed(3)));
  menu.setAttribute("aria-label",name);
  menu.innerHTML=items.map(x=>`<li role="none"><button type="button" role="menuitem" ${ids.attr}="${esc(x.key)}">${esc(x.label)}</button></li>`).join("");
  setHudContextMenu(false,false,kind);
}
function updateHudContext(){
  const scene=document.body.dataset.screen==="camp"?document.body.dataset.campScene:"";
  const chateau=document.querySelector?.('.hud-places [data-hud-scene="home"] .hud-nav-label')?.textContent||"Château";
  paintHudMenu("chateau",chateau,scene?hudContextItems():[]);
  const place=scene?hudPlaceOf(scene):null;
  paintHudMenu("lieu",place?.name||"",place?.items||[]);
}
function chooseHudContext(key){
  setHudContextMenu(false);
  if(typeof openBuildingPage==="function") openBuildingPage(key);
}
function chooseHudPlace(key){
  setHudContextMenu(false,false,"lieu");
  hudPlaceOf(document.body.dataset.campScene)?.choose(key);
}
// Le menu d'une action de droite (Combat : les combats du jour, s'il y en a plusieurs), au-dessus de son picto.
function setHudActionMenu(button,items=[]){
  const menu=$("hud-action-menu");
  if(!menu) return;
  const open=Boolean(button&&items.length);
  menu.hidden=!open;
  menu.dataset.action=open?button.dataset.hudAction:"";
  menu.innerHTML=open?items.map(x=>`<li role="none"><button type="button" role="menuitem" data-hud-pick="${esc(x.key)}">${esc(x.label)}</button></li>`).join(""):"";
  // Tout proportionnel : le menu est mis à l'échelle (zoom), pas le bouton : on divise sa position.
  if(open){ menu.style.left=button.offsetLeft/(menu.currentCSSZoom||1)+"px"; menu.setAttribute("aria-label",button.title||""); }
}
// Combat (Idan, 2026-11-14 : « ça ouvre les missions qui doivent avoir un combat aujourd'hui » ; « juste commencer le
// combat, sinon grisé ») : les escouades arrivées sur place ; leur fenêtre « Commencer le combat » (contract-ui.js).
function hudCombats(){ return (game.campaign?.expeditions||[]).filter(e=>e.status==="arrived"); }
function updateHudCombat(){
  const button=$("hud-combat-btn");
  if(!button) return;
  const n=hudCombats().length;
  button.disabled=!n;
  button.dataset.bulle=n>1?n+" combats vous attendent":n?"Commencer le combat":"Pas de combat aujourd’hui";
  if(!n&&$("hud-action-menu")?.dataset.action==="combat") setHudActionMenu(null);
}
// Discussions (Idan, 2026-11-14 : « il doit ouvrir les fenêtres de dialogues avec les mercenaires qui viennent nous
// parler ») : ceux qui attendent une réponse (discussions-ui.js) ; grisé s'il n'y a personne.
function hudTalks(){ return typeof pendingTalks==="function"?pendingTalks():[]; }
function updateHudTalks(){
  const button=$("hud-talk-btn");
  if(!button) return;
  const talks=hudTalks();
  button.disabled=!talks.length;
  button.dataset.bulle=talks.length>1?talks.length+" discussions vous attendent":talks.length?talks[0].label:"Personne ne vous attend";
  if(!talks.length&&$("hud-action-menu")?.dataset.action==="talk") setHudActionMenu(null);
}
function chooseHudAction(action,key){
  setHudActionMenu(null);
  if(action==="combat"&&typeof openExpeditionDialog==="function") openExpeditionDialog(key);
  if(action==="talk"&&typeof openTalk==="function") openTalk(key);
}
// Combat et Discussions : une seule chose qui attend, elle s'ouvre ; plusieurs, un menu pour choisir.
function toggleHudChoice(action,button,items){
  if(items.length===1){ chooseHudAction(action,items[0].key); return; }
  const open=$("hud-action-menu").hidden||$("hud-action-menu").dataset.action!==action;
  setHudActionMenu(open?button:null,items);
}
// Les actions de droite : Combat, Nouvelles (le pigeon : les nouvelles du jour, rouvertes, même après un rechargement :
// day-news-ui.js), Journal, Discussions.
function runHudAction(action,button){
  if(action==="journal"){
    if(typeof CampJournal!=="undefined") CampJournal.open();
    else toggleHudJournal();
    return;
  }
  if(action==="news"){
    if(typeof showTodayNews==="function") showTodayNews();
    return;
  }
  if(action==="combat") toggleHudChoice("combat",button,hudCombats().map(e=>({key:e.id,label:e.offer.place.nom})));
  if(action==="talk") toggleHudChoice("talk",button,hudTalks().map(t=>({key:t.key,label:t.label})));
}
function setPauseOpen(open){
  if(!game.campaign||!["camp","mission"].includes(currentScreen())) return;
  const pause=$("game-pause");
  pause.classList.toggle("hidden",!open);
  if(open) pause.querySelector('[data-pause-action="resume"]').focus();
}
function handlePauseAction(action){
  if(action==="resume"){setPauseOpen(false);return;}
  if(action==="save"){saveGame();gameAction("Sauvegarde demandée.");setPauseOpen(false);return;}
  if(action==="design"){window.location.assign("/design/");return;}
  if(action==="menu"){
    if(currentScreen()==="mission"){gameAction("Impossible de quitter au milieu d’un combat.");setPauseOpen(false);return;}
    setPauseOpen(false);backToMenu();
  }
}

function updateScreen(){
  const screen=currentScreen();
  const previous=document.body.dataset.screen;
  document.body.dataset.screen=screen;
  updateCampHomeIcon();
  renderGameHud();
  if(screen==="camp"&&previous!=="camp") openCampScene("home");
  if(typeof refreshMusic==="function") refreshMusic();
}

// Retour au menu depuis la création, le camp ou la fin de partie. La partie est sauvegardée :
// « Continuer » la reprend telle quelle. Jamais pendant un combat (bouton masqué en mission).
function backToMenu(){
  if(currentScreen()==="mission") return;
  if(game.campaign&&!game.campaign.gameOver) saveGame();
  game.campaign=null;
  game.captain=null;
  game.initialSquad=[];
  game.recruitTalk=null;
  if(typeof stopIntroVoice==="function") stopIntroVoice();
  if(typeof closeCreation==="function") closeCreation();
  for(const id of ["setup-panel","game-panel","game-over-panel","intro-panel","creation-wizard"]) $(id).classList.add("hidden");
  renderSaveStatus();
  renderGameHud();
}

// Fenêtres (Idan, 2026-10-24) : un clic à l'extérieur d'une fenêtre ouverte la ferme, comme Échap (même événement
// « cancel »). Le clic doit commencer et finir dehors : une sélection tirée hors de la fenêtre ne la ferme pas.
function outsideDialog(target,event){
  if(!(target instanceof HTMLDialogElement)||!target.open) return false;
  const r=target.getBoundingClientRect();
  return event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom;
}
let dialogBackdropPress=null;
function closeDialogsFromOutside(){
  document.addEventListener("pointerdown",event=>{
    dialogBackdropPress=outsideDialog(event.target,event)?event.target:null;
  },true);
  document.addEventListener("click",event=>{
    const dialog=event.target;
    if(dialog!==dialogBackdropPress||!outsideDialog(dialog,event)) return;
    dialogBackdropPress=null;
    if(dialog.dispatchEvent(new Event("cancel",{cancelable:true}))) dialog.close();
  });
}

function initializeScreenUi(){
  const observer=new MutationObserver(updateScreen);
  for(const [,id] of SCREEN_PANELS){
    const panel=document.getElementById(id);
    if(panel) observer.observe(panel,{attributes:true,attributeFilter:["class"]});
  }
  // Les lieux des barres : les pictos du bas, et les mercenaires de la barre du haut (« Mes mercenaires »).
  $("game-hud").addEventListener("click",event=>{
    const button=event.target.closest?.("[data-hud-scene]");
    if(button) openHudScene(button);
  });
  $("game-hud").addEventListener("keydown",event=>{
    const button=event.target.closest?.('[role="button"][data-hud-scene]');
    if(!button||(event.key!=="Enter"&&event.key!==" ")) return;
    event.preventDefault();
    openHudScene(button);
  });
  $("hud-pause-btn").addEventListener("click",()=>setPauseOpen(true));
  for(const [kind,ids] of Object.entries(HUD_MENUS)){
    $(ids.btn).addEventListener("click",()=>{
      const menu=$(ids.menu);
      setHudContextMenu(menu.hidden||menu.classList.contains("is-closing"),true,kind);
    });
    $(ids.menu).addEventListener("click",event=>{
      const item=event.target.closest(`[${ids.attr}]`);
      if(item) (kind==="chateau"?chooseHudContext:chooseHudPlace)(item.dataset[ids.data]);
    });
  }
  document.querySelector(".hud-actions").addEventListener("click",event=>{
    const button=event.target.closest?.("[data-hud-action]");
    if(button&&!button.disabled) runHudAction(button.dataset.hudAction,button);
  });
  $("hud-action-menu").addEventListener("click",event=>{
    const item=event.target.closest("[data-hud-pick]");
    if(item) chooseHudAction($("hud-action-menu").dataset.action,item.dataset.hudPick);
  });
  // Un clic ailleurs ou Échap referme les menus et le journal (Échap n'ouvre pas alors le menu de pause).
  document.addEventListener("click",event=>{
    for(const [kind,ids] of Object.entries(HUD_MENUS))
      if(!$(ids.menu).hidden&&!event.target.closest?.("#"+ids.box)) setHudContextMenu(false,true,kind);
    if(!$("hud-action-menu").hidden&&!event.target.closest?.("#hud-action-menu, [data-hud-action]")) setHudActionMenu(null);
    if(!$("hud-journal").hidden&&!event.target.closest?.("#hud-journal, #hud-journal-btn")) toggleHudJournal(false);
  });
  window.addEventListener("keydown",event=>{
    if(event.key!=="Escape") return;
    if($("hud-context-menu").hidden&&$("hud-place-menu").hidden&&$("hud-action-menu").hidden&&$("hud-journal").hidden) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    setHudContextMenu(false,true);
    setHudContextMenu(false,true,"lieu");
    setHudActionMenu(null);
    toggleHudJournal(false);
  },true);
  window.addEventListener("resize",()=>{ updateUiScale(); fitHudCompanyName(); });
  for(const slot of document.querySelectorAll("#game-hud [data-hud-icon]")) slot.innerHTML=hudIcon(slot.dataset.hudIcon);
  $("game-pause").addEventListener("click",event=>{
    // Un clic hors du menu de pause reprend la partie, comme Échap.
    if(event.target===$("game-pause")){setPauseOpen(false);return;}
    const button=event.target.closest("[data-pause-action]");
    if(button&&!button.disabled)handlePauseAction(button.dataset.pauseAction);
  });
  document.addEventListener("keydown",event=>{
    if(event.key!=="Escape"||event.repeat) return;
    if(!$("game-pause").classList.contains("hidden")){event.preventDefault();setPauseOpen(false);return;}
    if(document.querySelector("dialog[open]")) return;
    // Le parchemin des mercenaires présents se ferme d'abord (camp-buildings-ui.js).
    if(currentScreen()==="camp"&&typeof campPresence!=="undefined"&&campPresence.open){
      event.preventDefault();
      presenceReset();
      renderBuildingPage();
      return;
    }
    if(currentScreen()==="camp"&&document.body.dataset.campScene==="merchant"&&typeof merchantHome!=="undefined"&&merchantHome.back()){
      event.preventDefault();
      return;
    }
    if(currentScreen()==="camp"&&document.body.dataset.campScene==="building"&&typeof buildingPageCode!=="undefined"&&buildingPageCode==="magic_school"&&typeof magicSchoolUi!=="undefined"&&magicSchoolUi.back()){
      event.preventDefault();
      return;
    }
    if(currentScreen()==="camp"&&document.body.dataset.campScene==="building"&&typeof trainingBuildingUi!=="undefined"&&trainingBuildingUi.back()){
      event.preventDefault();
      return;
    }
    if(currentScreen()==="camp"&&document.body.dataset.campScene==="building"&&typeof buildingPageCode!=="undefined"&&["dispensary","baths"].includes(buildingPageCode)&&typeof dispensaryUi!=="undefined"&&dispensaryUi.back()){
      event.preventDefault();
      return;
    }
    if(currentScreen()==="camp"&&document.body.dataset.campScene==="memorial"){
      event.preventDefault();
      memorialBack();
      return;
    }
    if(currentScreen()==="camp"&&document.body.dataset.campScene==="mercenaries"){
      event.preventDefault();
      if(typeof rosterBack!=="function"||!rosterBack()) openCampScene("dormitory");
      return;
    }
    if(game.campaign&&["camp","mission"].includes(currentScreen())){event.preventDefault();setPauseOpen(true);}
  });
  $("game-panel").addEventListener("click",event=>{
    const open=event.target.closest("[data-open-camp-scene]");
    if(open)gameAction("Destination : "+(open.dataset.destination||open.textContent.trim())+".");
  });
  $("game-panel")?.addEventListener("click",handleCampNavigation);
  document.addEventListener("click",closeCampSceneFromOutside);
  closeDialogsFromOutside();
  openCampScene("home");
  updateScreen();
}
