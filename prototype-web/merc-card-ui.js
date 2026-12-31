"use strict";

// La petite fiche d'un mercenaire, partout où l'on parle de lui (Idan, 2026-12-04 : « On a pour les mercenaires une
// fiche très courte, utilisée dans les sélections pour mission par exemple. Tu peux mettre cette fiche avec fiche survol
// dans les endroits où l'on parle d'eux... Page de ceux qui s'entraînent par exemple ») : comme sur l'écran de mission
// (mission.js, renderMissionChoice) — son portrait, son nom (un clic ouvre sa fiche complète), ses étoiles, un
// cartouche (ce qu'il fait) — et, au survol, sa fiche au cadre de sa culture (hover-card-ui.js). CSS de base en
// attendant le graphisme.

// state : {kind, label, title} (le cartouche ; kind : ready, tired, busy…), ou null. Un clic sur la fiche ouvre sa fiche
// complète (Idan, 2026-12-04 : « Au click on doit pouvoir aller sur la fiche complète » ; ui.js, data-character-id).
function renderMercMini(c,{state=null}={}){
  if(!c) return "";
  const stars=typeof renderReputationStars==="function"?renderReputationStars(c):"";
  const portrait=typeof renderAvatar==="function"?renderAvatar(c,{variant:"compact",kind:"portrait"}):"";
  const cartouche=state?.label?`<span class="merc-mini-state merc-mini-state--${esc(state.kind||"ready")}"${state.title?` data-bulle="${esc(state.title)}"`:""}>${esc(state.label)}</span>`:"";
  return `<div class="merc-mini" data-merc-hover="${esc(c.id)}" data-character-id="${esc(c.id)}">
      <span class="merc-mini-portrait">${portrait}</span>
      <button type="button" class="merc-mini-name" data-character-id="${esc(c.id)}" data-bulle="Voir la fiche complète">${esc(c.name)}</button>
      ${stars}${cartouche}
    </div>`;
}
const renderMercMinis=(items)=>items.length?`<div class="merc-minis">${items.join("")}</div>`:"";
// En ligne, dans une phrase ou un menu : une pastille (petit portrait et nom), la fiche au survol, un clic vers la fiche
// complète.
function renderMercChip(c){
  if(!c) return "";
  const portrait=typeof renderAvatar==="function"?renderAvatar(c,{variant:"compact",kind:"portrait"}):"";
  return `<span class="merc-chip" data-merc-hover="${esc(c.id)}" data-character-id="${esc(c.id)}" data-bulle="Voir la fiche complète"><span class="merc-chip-portrait">${portrait}</span><b>${esc(c.name)}</b></span>`;
}
// Le titulaire d'un poste (intendant, médecin, directeur, maîtres) ou un lieutenant : sa petite fiche, son titre au
// cartouche (le détail au survol du cartouche), ses actions en boutons capitaine. En tête de l'Intendance, l'intendant
// garde sa petite carte d'avant (Idan, 2026-10-31 : « l'essentiel au premier coup d'œil »), avec la fiche au survol.
function renderPostHolder(m,{title="",detail="",action="",extra=""}={}){
  return renderMercTile(m,{state:{kind:"ready",label:title,title:detail},extra,actions:action.replace(/class="talk-offer-btn"/g,'class="cap-btn"')});
}
// La petite fiche et, dessous, ce qu'on peut faire de lui : des boutons capitaine (Idan, 2026-12-04 : « Je te laisse faire
// au mieux avec des boutons capitaines ! » ; styles.css, .cap-btn). extra : une ligne de plus (son professeur…).
function renderMercTile(c,{state=null,actions="",extra=""}={}){
  if(!c) return "";
  return `<div class="merc-tile">${renderMercMini(c,{state})}${extra?`<div class="merc-tile-extra">${extra}</div>`:""}${actions?`<div class="merc-tile-actions">${actions}</div>`:""}</div>`;
}

// Le filtre « Disponibles » des listes où l'on choisit quelqu'un pour un rôle (Idan, 2026-12-30 : « Partout ou on peut
// selectionner des rôles, il faut qu'on puisse filtrer tres simplement par disponible uniquement, sinon le joueur va faire
// des erreurs ») : coché d'office, la liste ne montre que ceux qui n'ont pas de rôle (Pilier de comptoir) ; décoché, tout
// le monde, son rôle sur sa carte. Un seul réglage pour toutes les listes, pas sauvegardé. Chaque liste donne sa clé et
// de quoi se redessiner (rolePickToggle(clé, repaint)).
const rolePick={free:true,repaints:new Map()};
function rolePickList(c,list){
  const rules=typeof campaignRules==="function"?campaignRules():null;
  return rolePick.free&&rules?.hasRole?list.filter(m=>!rules.hasRole(c,m)):list;
}
// La case à cocher du kit, la même que « Faire venir des esclaves » (styles.css, .build-slaves).
function rolePickToggle(key,repaint){
  if(repaint) rolePick.repaints.set(key,repaint);
  return `<label class="build-slaves pick-free"><input type="checkbox" data-pick-free="${esc(key)}"${rolePick.free?" checked":""}><i class="build-slaves-box" aria-hidden="true"></i><span>Disponibles</span></label>`;
}
// Son rôle sur sa carte (campaign.js, roleName) : « Pilier de comptoir » s'il n'en a pas.
const rolePickName=(c,m)=>typeof campaignRules==="function"&&campaignRules().roleName?campaignRules().roleName(c,m):"";
if(typeof document!=="undefined"&&document.addEventListener) document.addEventListener("click",event=>{
  const toggle=event.target.closest?.("[data-pick-free]");
  if(!toggle) return;
  // Avant la liste elle-même (une fenêtre se fermerait au clic d'un bouton).
  event.stopPropagation();
  rolePick.free=!rolePick.free;
  rolePick.repaints.get(toggle.dataset.pickFree)?.();
},true);

// La fiche au survol : un court délai pour qu'elle ne clignote pas ; fermée quand la souris s'en va, au clic, au
// défilement. Hors de l'écran de mission, qui a la sienne (mission.js).
const MERC_HOVER_DELAY=200;
const mercHover={id:null,timer:0};
function mercHoverBox(anchor){
  let box=document.getElementById("merc-hover");
  if(!box){
    box=document.createElement("div");
    box.id="merc-hover";
    box.className="merc-hover";
    box.setAttribute("aria-hidden","true");
    box.hidden=true;
  }
  const host=typeof floatHost==="function"?floatHost(anchor):document.querySelector("dialog[open]")||document.body;
  if(box.parentElement!==host) host.appendChild(box);
  return box;
}
function showMercHover(anchor){
  const c=typeof allCharacters==="function"?allCharacters().find(m=>String(m.id)===anchor.dataset.mercHover):null;
  if(!c||!anchor.isConnected||typeof renderMercenaryHoverCard!=="function") return;
  const box=mercHoverBox(anchor);
  box.innerHTML=renderMercenaryHoverCard(c);
  box.hidden=false;
  // La carte prend la place de la petite bulle de l'élément survolé (picto-ui.js), ouverte sans délai.
  if(typeof hidePictoTip==="function") hidePictoTip();
  const card=box.querySelector(".hover-card");
  if(!card) return;
  if(typeof fitHoverCard==="function") fitHoverCard(card);
  // Tout proportionnel : la position se calcule en pixels d'écran, l'élément est mis à l'échelle (zoom) : on divise.
  // Dans la toile 16:9 (screen-ui.js, floatFrame) : la place se calcule dans la toile, puis depuis le coin de l'hôte.
  const r=anchor.getBoundingClientRect(),z=box.currentCSSZoom||1,F=typeof floatFrame==="function"?floatFrame(box):{x:0,y:0,w:innerWidth,h:innerHeight,ox:0,oy:0};
  const at=hoverCardPlacement({anchor:{left:r.left-F.x,top:r.top-F.y,right:r.right-F.x,bottom:r.bottom-F.y},view:{w:F.w,h:F.h},card:{w:card.offsetWidth*z,h:card.offsetHeight*z}});
  box.style.left=(at.x+F.x-F.ox)/z+"px";
  box.style.top=(at.y+F.y-F.oy)/z+"px";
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
