"use strict";

// Les contrats de garde du corps à l'écran (Idan, 2026-12-30 ; règles : game-core/guard-contracts.js et campaign.js ;
// textes : guard-contract-copy.json) :
// - Le matin, un client se présente au Cercle des Fines Lames : une ligne au journal (« Ca arrive en notification » ;
//   « Aujourd'hui ou c'est trop tard ») ; les contrats payés, ceux qui sont perdus.
// - Sur la page du Cercle, la brique « Garde du corps » : le bouton et, à droite, le parchemin des mercenaires présents :
//   l'offre du jour (son image et son texte viendront de Chatty : en attendant, la place de l'image et « Descriptif en
//   cours de rédaction »), le montant par jour et les prérequis ; « Affecter » ouvre le registre de la compagnie, avec
//   le filtre « Disponibles » (merc-card-ui.js) ; une carte grisée dit pourquoi. Puis les gardes sous contrat, chacun sa
//   croix pour le retirer (le contrat est perdu).
// - Avant un changement d'équipement qui lui ferait perdre son contrat : un avertissement (Idan : « 2 - Avertissement »).
const GUARD_HALL="blade_circle",GUARD_KEY="guard";
const guardCopy=()=>game.referenceData?.guardContractCopy||{};
const guardFill=(text,vars={})=>String(text||"").replace(/\{(\w+)\}/g,(_,k)=>vars[k]??"");
// Un prérequis en mots : « Force 120 », « Femme », « Porte une armure lourde ».
function guardRequirementText(r){
  if(r?.type==="valeur") return `${r.cle} ${fmt(r.min)}`;
  if(r?.type==="identite"){ const v=String(r.valeur||""); return v.charAt(0).toLocaleUpperCase("fr")+v.slice(1); }
  if(r?.type==="oui_non") return guardCopy().requirements?.[r.cle]||r.cle;
  return "";
}
function guardRequirementsHtml(offer){
  const copy=guardCopy().panel||{},list=(offer?.requirements||[]).map(guardRequirementText).filter(Boolean);
  return list.length?`<ul class="guard-reqs">${list.map(t=>`<li>${esc(t)}</li>`).join("")}</ul>`
    :`<p class="guard-reqs guard-reqs--none">${esc(copy.no_requirement||"")}</p>`;
}
// L'offre du jour : sa place d'image, son texte, son montant, ses prérequis.
function guardOfferHtml(offer){
  const copy=guardCopy().panel||{};
  const art=offer.image?`<img class="guard-offer-image" src="${esc(offer.image)}" alt="">`:imageWaiting("guard-offer-image");
  return `<div class="guard-offer">${art}
      <p class="guard-offer-text">${esc(offer.text||copy.text_waiting||"")}</p>
      <p class="guard-offer-amount">${esc(guardFill(copy.amount,{or:fmt(offer.amount)}))}</p>
      ${guardRequirementsHtml(offer)}
    </div>`;
}
// Les gardes sous contrat : sa carte, ce que rapporte le contrat, sa croix.
function guardContractCards(c){
  const rules=campaignRules(),copy=guardCopy().panel||{};
  return rules.guardContracts(c).map(contract=>{
    const m=c.company.roster.find(x=>x.id===contract.memberId);
    if(!m) return "";
    const card=presenceCard(m,{detail:guardFill(copy.amount,{or:fmt(contract.amount)})});
    return `<div class="presence-slot">${card}
      <button type="button" class="presence-retirer" data-guard-withdraw="${esc(m.id)}" aria-label="${esc(guardFill(copy.withdraw,{nom:m.name}))}">×</button></div>`;
  }).filter(Boolean);
}
// Le registre pour l'offre du jour : la compagnie sans le capitaine, ceux qui remplissent les prérequis d'abord ; son rôle
// sur sa carte (il le quitte pour ce contrat), ou pourquoi il ne peut pas.
function guardPickCards(c){
  const rules=campaignRules(),offer=rules.guardOffer(c);
  if(!offer) return [];
  const members=c.company.roster.filter(m=>m.id!==c.company.captainId&&!m.dungeon&&!rules.guardContractOf(c,m));
  const checks=new Map(members.map(m=>[m,rules.canAssignGuard(c,m)]));
  return rolePickList(c,members).sort((a,b)=>checks.get(b).ok-checks.get(a).ok).map(m=>{
    const check=checks.get(m);
    return registerEntry(m,"data-guard-assign",guardCopy().panel?.assign||"",check.ok?rolePickName(c,m):check.reason,"",!check.ok);
  });
}
const guardView={pick:false};
// La brique du Cercle : le bouton (« Un client attend », les contrats) et son parchemin.
function guardBrick({c,code,level}){
  if(code!==GUARD_HALL||!level||!c) return "";
  const rules=campaignRules(),copy=guardCopy().panel||{},offer=rules.guardOffer(c),n=rules.guardContracts(c).length;
  const sub=[offer?copy.client:"",n?guardFill(copy.contracts,{n:fmt(n),s:n>1?"s":""}):""].filter(Boolean).join(" · ")||copy.none||"";
  const open=campPresence.open===GUARD_KEY;
  if(!open) guardView.pick=false;
  const title=copy.title||"";
  const sheet=!open?"":guardView.pick
    ?presenceSheet(GUARD_KEY,{title:copy.assign||"",cards:guardPickCards(c),empty:copy.pick_empty||"",close:"data-guard-pick-close",filter:true})
    :presenceSheet(GUARD_KEY,{title,cards:guardContractCards(c),empty:"",
      intro:offer?guardOfferHtml(offer):"",
      foot:offer?`<button type="button" class="cap-btn" data-guard-pick>${esc(copy.assign||"")}</button>`:""});
  return {html:presenceButton(GUARD_KEY,title,sub),panneau:sheet};
}
if(typeof parcheminUi!=="undefined") parcheminUi.brique("garde_du_corps",guardBrick);

// Les ordres : affecter (il quitte son rôle, le contrat commence demain matin), retirer (le contrat est perdu).
function assignGuardOrder(memberId){
  const c=game.campaign,m=c?.company.roster.find(x=>String(x.id)===String(memberId));
  if(!m) return;
  const result=campaignRules().assignGuard(c,m.id);
  if(!result.ok){ tavernLog(result.reason,"warn"); return; }
  tavernLog(guardFill(guardCopy().log?.signed,{nom:m.name}),"info");
  guardView.pick=false;
  saveGame();
  renderGame();
}
function withdrawGuardOrder(memberId){
  const c=game.campaign,m=c?.company.roster.find(x=>String(x.id)===String(memberId));
  if(!m) return;
  const result=campaignRules().withdrawGuard(c,m.id);
  if(!result.ok){ tavernLog(result.reason,"warn"); return; }
  tavernLog(guardFill(guardCopy().log?.withdrawn,{nom:m.name}),"info");
  saveGame();
  renderGame();
}

// Le journal du matin (tavern-ui.js) : les contrats payés, ceux qui sont perdus, le client du jour.
function logGuardMorning(report){
  if(!report) return;
  const log=guardCopy().log||{};
  const paid=(report.paid||[]).reduce((sum,p)=>sum+(Number(p.amount)||0),0);
  if(paid) tavernLog(guardFill(log.paid,{or:fmt(paid)}),"turn");
  for(const lost of report.lost||[]) if(lost.mercenary) tavernLog(guardFill(log.lost,{nom:lost.mercenary.name}),"bad");
  if(report.offer) tavernLog(guardFill(log.offer,{or:fmt(report.offer.amount)}),"turn");
}

// Avant un changement d'équipement (deal-ui.js) : sur une copie de la partie, le ferait-il sortir des prérequis de son
// contrat ? Alors on demande (camp-dialog-ui.js, confirmGameAction) ; sinon, ou sans contrat, on change tout de suite.
function guardEquipCheck(m,change,apply){
  const c=game.campaign,rules=campaignRules(),contract=c&&m?rules.guardContractOf?.(c,m):null;
  if(!contract||!rules.guardRules){ apply(); return; }
  const twin=structuredClone(c);
  change(twin);
  const after=twin.company.roster.find(x=>x.id===m.id);
  if(rules.guardRules.meets(contract,after).ok){ apply(); return; }
  const warning=guardCopy().warning||{};
  confirmGameAction(guardFill(warning.question,{nom:m.name}),warning.accept||"",()=>{
    apply();
    rules.checkGuard(game.campaign,m);
    saveGame();
    renderGame();
  });
}

function initializeGuardUi(){
  document.addEventListener("click",event=>{
    const pick=event.target.closest?.("[data-guard-pick]"),close=event.target.closest?.("[data-guard-pick-close]");
    const assign=event.target.closest?.("[data-guard-assign]"),withdraw=event.target.closest?.("[data-guard-withdraw]");
    if(pick){ guardView.pick=true;campPresence.page=0;renderBuildingPage(); }
    else if(close){ guardView.pick=false;campPresence.page=0;renderBuildingPage(); }
    else if(assign&&!assign.disabled) assignGuardOrder(assign.dataset.guardAssign);
    else if(withdraw) withdrawGuardOrder(withdraw.dataset.guardWithdraw);
  });
}
if(typeof document!=="undefined"&&document.addEventListener) initializeGuardUi();
