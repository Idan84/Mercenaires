"use strict";

// Même cadre que la négociation. Chaque écran garde ses bornes et son
// gestionnaire de validation. Les boutons ne valident jamais un formulaire.
function campQuantity(label,{id,min=0,max,value,step=1,resource}){
  const lots=resource!=null,unit=lots?"lots":"PO",title=esc(label);
  const arrow=(direction,verb)=>`<button type="button" class="offer-step offer-step--${direction<0?"down":"up"}" data-quantity-step="${direction}"
    aria-label="${verb} · ${title}"></button>`;
  return `<div class="camp-quantity"><label for="${esc(id)}">${title}</label>
    <div class="offer-stepper">${arrow(-1,"Réduire")}<span class="offer-field">
      ${lots?"":'<img src="assets/hud/picto-or.webp" alt="">'}
      <input id="${esc(id)}" type="number" inputmode="numeric" min="${min}"${max==null?"":` max="${max}"`} step="${step}" value="${value}"${lots?` data-village-lots="${esc(resource)}"`:""}${id==="cellar-stake"?" data-cellar-stake":""}>
      <span>${unit}</span></span>${arrow(1,"Augmenter")}</div></div>`;
}

function stepCampQuantity(input,direction){
  const min=Number(input.min),max=input.max===""?Infinity:Number(input.max);
  // L'usurier avance de 100 PO à partir du montant saisi, même si le
  // minimum est 1. stepUp() réalignerait 1 000 sur 1 001 au premier clic.
  const next=Math.round(Number(input.value))+direction*Number(input.step);
  input.value=String(Math.max(min,Math.min(max,next)));
  input.dispatchEvent(new Event("input",{bubbles:true}));
}

if(typeof document!=="undefined") document.addEventListener("click",event=>{
  const button=event.target.closest?.("[data-quantity-step]");
  if(!button||button.disabled) return;
  const input=button.parentElement.querySelector("input");
  if(input&&!input.disabled) stepCampQuantity(input,Number(button.dataset.quantityStep));
});
