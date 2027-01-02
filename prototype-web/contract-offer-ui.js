"use strict";

// L'offre d'un contrat (Idan, 2027-01-01 : « Augmenter le montant de la prime permet de faire baisser le salaire quotidien
// dans la nego et reciproquement » ; 2027-01-02 : « La renégociation doit aussi concerné la part en mission, aussi bien
// les mercenaires que les officiers ») : le salaire et la part du butin, chacun dans son champ au cadre doré entre les
// flèches du kit (1 PO ; 0,1 %), la flèche du bas éteinte au plancher ; Proposer et Retour. La même partout : à la
// Taverne, pour une augmentation, à la nomination d'un officier, dans sa fenêtre ou dans la bulle de la fiche complète.
// Règles : game-core/tavern.js (makeOffer, renegotiate). Les flèches et la saisie sont écoutées sur le document.
// o : {id, terms: {salary, share}, floor: {salary, share}, submit, back, backAttr (l'attribut du bouton Retour)}.
function contractOfferHtml(o){
  const {SHARE_STEP,SHARE_MIN}=MercenairesTavern,D=MercenairesRecruitDialogue;
  const step=(dir,by,off)=>`<button type="button" class="offer-step offer-step--${dir}" data-offer-step="${dir==="down"?-1:1}" aria-label="${by} ${dir==="down"?"de moins":"de plus"}"${off?" disabled":""}></button>`;
  const amount=(key,label,value,floor,{size=1,unit="PO",picto=true}={})=>{
    const by=size===1?"1 "+unit:D.shareText(size);
    const input=size===1
      ?`<input id="${o.id}-${key}" type="number" inputmode="numeric" min="${floor}" step="1" value="${value}" aria-label="${label}">`
      :`<input id="${o.id}-${key}" type="text" inputmode="decimal" value="${D.shareNumber(value)}" aria-label="${label}">`;
    return `<div class="offer-amount" data-offer="${key}" data-floor="${floor}" data-step-size="${size}">
      <span class="offer-label">${label}</span>
      <div class="offer-stepper">${step("down",by,value<=floor+1e-9)}<label class="offer-field">${picto?'<img src="assets/hud/picto-or.webp" alt="">':""}${input}<span>${unit}</span></label>${step("up",by,false)}</div>
    </div>`;
  };
  const floor=o.floor||{},shareFloor=Math.max(SHARE_MIN,Number(floor.share)||0);
  return `<form id="${o.id}" class="offer-contract" data-contract-offer>
    ${amount("salary",D.dailySalary,Math.max(0,Math.round(Number(o.terms?.salary)||0)),Math.max(0,Number(floor.salary)||0))}
    ${amount("share",D.lootShare,Math.max(shareFloor,Number(o.terms?.share)||0),shareFloor,{size:SHARE_STEP,unit:"%",picto:false})}
    <ol class="talk-options offer-actions">
      <li><button type="submit"><span class="talk-choice">${esc(o.submit||"")}</span></button></li>
      <li><button type="button" ${o.backAttr||""}><span class="talk-choice">${esc(o.back||"")}</span></button></li>
    </ol>
  </form>`;
}
// La valeur d'un champ, à son pas (1 PO, ou 0,1 % ; tavern.js, roundShare). La part s'écrit à la française (« 0,7 ») :
// un champ texte, parce qu'un champ nombre l'affiche « 0.7 » selon le navigateur ; le point reste accepté à la saisie.
function contractOfferBoxValue(box,value=box.querySelector("input").value){
  const size=Number(box.dataset.stepSize)||1;
  return size===1?Math.max(0,Math.round(Number(value)||0)):MercenairesTavern.roundShare(String(value).replace(",","."));
}
// Ce que propose le formulaire : {salary, share}.
function contractOfferValue(form){
  const value=key=>{ const box=form?.querySelector(`[data-offer="${key}"]`); return box?contractOfferBoxValue(box):0; };
  return {salary:value("salary"),share:value("share")};
}
// La flèche vers le bas éteinte au plancher.
function contractOfferSync(form){
  for(const box of form?.querySelectorAll(".offer-amount")||[])
    box.querySelector(".offer-step--down").disabled=contractOfferBoxValue(box)<=(Number(box.dataset.floor)||0)+1e-9;
}
function contractOfferStep(button){
  const box=button.closest(".offer-amount"),input=box.querySelector("input"),floor=Number(box.dataset.floor)||0;
  const size=Number(box.dataset.stepSize)||1;
  const value=Math.max(floor,contractOfferBoxValue(box,contractOfferBoxValue(box)+size*Number(button.dataset.offerStep)));
  input.value=size===1?value:MercenairesRecruitDialogue.shareNumber(value);
  contractOfferSync(button.closest("[data-contract-offer]"));
}
if(typeof document!=="undefined"){
  document.addEventListener("click",event=>{
    const step=event.target.closest?.("[data-contract-offer] [data-offer-step]");
    if(step&&!step.disabled) contractOfferStep(step);
  });
  document.addEventListener("input",event=>{
    const form=event.target.closest?.("[data-contract-offer]");
    if(form) contractOfferSync(form);
  });
}
