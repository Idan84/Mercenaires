"use strict";

// La petite fiche d'un mercenaire, partout où l'on parle de lui (Idan, 2026-12-04 : « On a pour les mercenaires une
// fiche très courte, utilisée dans les sélections pour mission par exemple. Tu peux mettre cette fiche avec fiche survol
// dans les endroits où l'on parle d'eux... Page de ceux qui s'entraînent par exemple ») : comme sur l'écran de mission
// (mission.js, renderMissionChoice) — son portrait, son nom (un clic ouvre sa fiche complète), ses étoiles, un
// cartouche (ce qu'il fait) — et, au survol, sa fiche au cadre de sa culture (hover-card-ui.js). CSS de base en
// attendant le graphisme.

// state : {kind, label, title} (le cartouche ; kind : ready, tired, busy…), ou null.
function renderMercMini(c,{state=null}={}){
  if(!c) return "";
  const stars=typeof renderReputationStars==="function"?renderReputationStars(c):"";
  const portrait=typeof renderAvatar==="function"?renderAvatar(c,{variant:"compact",kind:"portrait"}):"";
  const cartouche=state?.label?`<span class="merc-mini-state merc-mini-state--${esc(state.kind||"ready")}"${state.title?` title="${esc(state.title)}"`:""}>${esc(state.label)}</span>`:"";
  return `<div class="merc-mini" data-merc-hover="${esc(c.id)}">
      <span class="merc-mini-portrait">${portrait}</span>
      <button type="button" class="merc-mini-name" data-character-id="${esc(c.id)}" title="Voir la fiche">${esc(c.name)}</button>
      ${stars}${cartouche}
    </div>`;
}
const renderMercMinis=(items)=>items.length?`<div class="merc-minis">${items.join("")}</div>`:"";

// La fiche au survol : un court délai pour qu'elle ne clignote pas ; fermée quand la souris s'en va, au clic, au
// défilement. Hors de l'écran de mission, qui a la sienne (mission.js).
const MERC_HOVER_DELAY=200;
const mercHover={id:null,timer:0};
function mercHoverBox(){
  let box=document.getElementById("merc-hover");
  if(!box){
    box=document.createElement("div");
    box.id="merc-hover";
    box.className="merc-hover";
    box.setAttribute("aria-hidden","true");
    box.hidden=true;
  }
  const host=document.querySelector("dialog[open]")||document.body;
  if(box.parentElement!==host) host.appendChild(box);
  return box;
}
function showMercHover(anchor){
  const c=typeof allCharacters==="function"?allCharacters().find(m=>String(m.id)===anchor.dataset.mercHover):null;
  if(!c||!anchor.isConnected||typeof renderMercenaryHoverCard!=="function") return;
  const box=mercHoverBox();
  box.innerHTML=renderMercenaryHoverCard(c);
  box.hidden=false;
  const card=box.querySelector(".hover-card");
  if(!card) return;
  if(typeof fitHoverCard==="function") fitHoverCard(card);
  // Tout proportionnel : la position se calcule en pixels d'écran, l'élément est mis à l'échelle (zoom) : on divise.
  const r=anchor.getBoundingClientRect(),z=box.currentCSSZoom||1;
  const at=hoverCardPlacement({anchor:{left:r.left,top:r.top,right:r.right,bottom:r.bottom},view:{w:window.innerWidth,h:window.innerHeight},card:{w:card.offsetWidth*z,h:card.offsetHeight*z}});
  box.style.left=at.x/z+"px";
  box.style.top=at.y/z+"px";
  box.style.setProperty("--hc-scale",String(at.scale));
}
function hideMercHover(){
  clearTimeout(mercHover.timer);
  mercHover.id=null;
  const box=document.getElementById("merc-hover");
  if(box&&!box.hidden){ box.hidden=true; box.innerHTML=""; }
}
function initializeMercCards(){
  document.addEventListener("pointerover",event=>{
    if(event.pointerType&&event.pointerType!=="mouse") return;
    const anchor=event.target.closest?.("[data-merc-hover]");
    if(!anchor||anchor.dataset.mercHover===mercHover.id) return;
    hideMercHover();
    mercHover.id=anchor.dataset.mercHover;
    mercHover.timer=setTimeout(()=>showMercHover(anchor),MERC_HOVER_DELAY);
  });
  document.addEventListener("pointerout",event=>{
    const anchor=event.target.closest?.("[data-merc-hover]");
    if(anchor&&!anchor.contains(event.relatedTarget)) hideMercHover();
  });
  document.addEventListener("click",hideMercHover,true);
  document.addEventListener("scroll",hideMercHover,true);
}

if(typeof document!=="undefined") initializeMercCards();
