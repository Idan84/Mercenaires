"use strict";

// Les contrats de garde du corps à l'écran (Idan, 2026-12-30 ; règles : game-core/guard-contracts.js et campaign.js ;
// textes : guard-contract-copy.json) :
// - Le matin, un client se présente au Cercle des Fines Lames : une ligne au journal (« Ca arrive en notification » ;
//   « Aujourd'hui ou c'est trop tard ») ; les contrats payés, ceux qui sont perdus.
// - Sur la page du Cercle, la brique « Garde du corps » : le bouton et, à droite, le parchemin des mercenaires présents :
//   l'offre du jour en « double carré » (Idan : « L'image d'illustration en carré le texte à côté ») : son image, son
//   titre et son texte (guard-contract-texts.json, Chatty ; en attendant, la place de l'image, « Un client attend » et
//   « Descriptif en cours de rédaction »), les prérequis et le montant par jour.
//   « Affecter » ouvre le registre de ceux qui remplissent ses prérequis, avec le filtre « Disponibles »
//   (merc-card-ui.js) ; une carte grisée dit pourquoi. Puis les gardes sous contrat, chacun sa croix pour le retirer
//   (le contrat est perdu).
// - Avant un changement d'équipement qui lui ferait perdre son contrat : un avertissement (Idan : « 2 - Avertissement »).
const GUARD_HALL="blade_circle",GUARD_KEY="guard";
const guardCopy=()=>game.referenceData?.guardContractCopy||{};
const guardFill=(text,vars={})=>String(text||"").replace(/\{(\w+)\}/g,(_,k)=>vars[k]??"");
// Les infobulles reprennent les valeurs et les seuils utilisés pour la sélection, au niveau de cette offre.
function guardRequirementDetail(copy,{row,need}){
  const values=row.valeurs.map(v=>v.toLowerCase()),single=values.length===1;
  let key=row.regle,list=values[0];
  if(key==="parmi"){
    key=single&&row.cle==="peuple"?"peuple_unique":row.cle;
    if(!single) list=new Intl.ListFormat("fr",{type:"disjunction"}).format(values);
  }else if(key==="hors"){
    if(single) key="hors_unique";
    else list=values.join(values.length>2?", ni ":" ni ");
  }
  return guardFill(copy[key],{valeurs:list,aptitude:row.valeurs[0],n:need,s:need>1?"s":""});
}
function guardRequirements({tags=[],level}){
  if(!tags.length) return "";
  const copy=guardCopy().requirements,rules=campaignRules().guardRules;
  // Seule l'annonce réunit le genre et le peuple. Le contrat conserve ses deux conditions distinctes.
  const genre=tags.find(tag=>copy.combined[tag]);
  const peuple=genre&&tags.find(tag=>copy.combined[genre][tag]);
  const items=tags.filter(tag=>!peuple||tag!==genre).map(tag=>{
    const req=rules.requirementFor(tag,level);
    const label=tag===peuple?copy.combined[genre][tag]:copy.labels[tag];
    const hint=tag===peuple
      ?guardFill(copy.pair,{genre:rules.requirementFor(genre,level).row.valeurs[0],peuple:req.row.valeurs[0].toLowerCase()})
      :guardRequirementDetail(copy,req);
    const detail=hint.replace(/^./,c=>c.toUpperCase());
    return `<li><span class="guard-tag" data-bulle="${esc(detail)}" data-bulle-titre="${esc(label)}" tabindex="0" role="note" aria-label="${esc(label+" · "+detail)}">${esc(label)}</span></li>`;
  });
  return `<div class="guard-reqs${items.length===1?" guard-reqs--single":""}"><h4>${esc(copy.title)}</h4><ul class="tag-list">${items.join("")}</ul></div>`;
}
// L'offre du jour et sa commande sur le même feuillet, même avant l'arrivée des images par FTP.
function guardOfferHtml(offer,occupied=false){
  const copy=guardCopy().panel||{},text=offer.text||{},story=text.texte||copy.text_waiting||"";
  const art=text.image?`<img class="guard-offer-image" src="${esc(text.image)}" alt="">`:imageWaiting("guard-offer-image");
  const gold=guardFill(copy.gold,{or:fmt(offer.amount)});
  return `<div class="guard-offer${occupied?" guard-offer--compact":""}${story.length>260?" guard-offer--long":""}">
      <div class="talk-mini guard-offer-art">${art}</div>
      <div class="guard-offer-corps">
        <p class="guard-vacance">${esc(copy.vacancy)}</p>
        <h3 class="guard-offer-titre">${esc(text.titre||copy.client||"")}</h3>
        <p class="guard-offer-text">${esc(story)}</p>
        ${guardRequirements(offer)}
        <div class="guard-terms">
          <p class="guard-offer-amount"><img src="assets/hud/picto-or.webp" alt=""><strong>${esc(gold)}</strong> <em>${esc(copy.per_day)}</em></p>
          <button type="button" class="cap-btn cap-btn--plein guard-assign" data-guard-pick>${esc(copy.assign||"")}</button>
        </div>
      </div>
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
// Le registre pour l'offre du jour : seulement ceux qui remplissent ses prérequis (Idan, 2026-12-30 : « pour le
// bouton affecter, on peut directement filtrer les mercenaires qui répondent aux critères ? »), sans le capitaine ;
// son rôle sur sa carte (il le quitte pour ce contrat), ou pourquoi il ne peut pas (en mission).
function guardPickCards(c){
  const rules=campaignRules(),offer=rules.guardOffer(c);
  if(!offer||!rules.guardRules) return [];
  const members=c.company.roster.filter(m=>m.id!==c.company.captainId&&!m.dungeon&&!rules.guardContractOf(c,m)
    &&rules.guardRules.meets(offer,m).ok);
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
      intro:offer?guardOfferHtml(offer,n>0):"",sheetClass:offer?"presence-sheet--intro":"",pageSize:offer?5:PRESENCE_PAGE});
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
  // Les lots arrivent par FTP, indépendamment du code. Les erreurs des images se captent à la descente.
  document.addEventListener("error",event=>{
    const img=event.target;
    if(img.matches?.("img.guard-offer-image")) img.outerHTML=imageWaiting("guard-offer-image");
  },true);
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
