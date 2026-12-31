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
//   (merc-card-ui.js) ; une carte grisée dit pourquoi.
// - Trois vues (Idan, 2026-12-31 : « Si contrat en attente, vue de chatty avec un bouton à ajouter : Mes contrats. Si pas
//   de contrat en attente : On arrive sur tout mes contrats ») : l'offre (avec « Mes contrats » dès qu'il y en a un) ;
//   « Mes contrats », l'en-tête de Chatty et les contrats en carrés ; au clic, le contrat dans la vue réduite de l'offre
//   avec l'encart du garde (« L'avatar du mercenaire, son nom, son titre. Deux lignes : en poste depuis X jours.
//   Chiffre d'affaires généré : XXX PO. Un bouton terminer le contrat »). La croix revient d'une vue à la précédente.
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
// L'offre du jour et sa commande sur le même feuillet, même avant l'arrivée des images par FTP. Le contrat en cours reprend
// la vue réduite : sa mention, l'encart du garde (encart) au-dessus de la paie, « Terminer le contrat » à la place
// d'« Affecter » (side).
function guardOfferHtml(offer,{kicker=null,side=null,encart="",compact=false}={}){
  const copy=guardCopy().panel||{},text=offer.text||{},story=text.texte||copy.text_waiting||"";
  const gold=guardFill(copy.gold,{or:fmt(offer.amount)});
  const action=side??`<button type="button" class="cap-btn cap-btn--plein guard-assign" data-guard-pick>${esc(copy.assign||"")}</button>`;
  return `<div class="guard-offer${compact?" guard-offer--compact":""}${story.length>260?" guard-offer--long":""}">
      <div class="talk-mini guard-offer-art">${guardArt(text)}</div>
      <div class="guard-offer-corps">
        <p class="guard-vacance">${esc(kicker??copy.vacancy)}</p>
        <h3 class="guard-offer-titre">${esc(text.titre||copy.client||"")}</h3>
        <p class="guard-offer-text">${esc(story)}</p>
        ${guardRequirements(offer)}${encart}
        <div class="guard-terms">
          <p class="guard-offer-amount"><img src="assets/hud/picto-or.webp" alt=""><strong>${esc(gold)}</strong> <em>${esc(copy.per_day)}</em></p>
          ${action}
        </div>
      </div>
    </div>`;
}
const guardArt=text=>text?.image?`<img class="guard-offer-image" src="${esc(text.image)}" alt="">`:imageWaiting("guard-offer-image");
const guardMember=(c,contract)=>c.company.roster.find(m=>m.id===contract.memberId)||null;
// « Mes contrats » : l'illustration de chaque contrat en carré, l'avatar du garde au coin ; son nom et sa paie.
function guardContractTiles(c){
  const copy=guardCopy().panel||{};
  return campaignRules().guardContracts(c).map(contract=>{
    const m=guardMember(c,contract);
    if(!m) return "";
    const titre=contract.text?.titre||copy.client||"";
    return `<button type="button" class="guard-contrat" data-guard-contract="${esc(m.id)}" data-bulle="${esc(titre)}" aria-label="${esc(titre+" · "+m.name)}">
      <span class="talk-mini guard-contrat-art">${guardArt(contract.text)}</span>
      <span class="guard-contrat-face">${typeof talkMini==="function"?talkMini(m):""}</span>
      <strong>${esc(m.name)}</strong><em>${esc(guardFill(copy.amount,{or:fmt(contract.amount)}))}</em>
    </button>`;
  }).filter(Boolean);
}
// L'encart du garde dans son contrat : son avatar (sa fiche au clic), son nom, son titre, depuis quand il est en poste,
// ce que le contrat a rapporté ; « Terminer le contrat » (le contrat est perdu).
function guardEncart(c,contract,m){
  const copy=guardCopy().panel||{},{days,earned}=campaignRules().guardContractStats(c,contract);
  const bold=(template,vars)=>guardFill(esc(template),Object.fromEntries(Object.entries(vars).map(([k,v])=>[k,k==="s"?v:`<b>${esc(v)}</b>`])));
  const poste=days?bold(copy.in_post,{n:fmt(days),s:days>1?"s":""}):esc(copy.in_post_tomorrow);
  return `<div class="guard-encart">
          <button type="button" class="guard-encart-face" data-character-id="${esc(m.id)}" aria-label="${esc(m.name)}">${typeof talkMini==="function"?talkMini(m):""}</button>
          <div class="guard-encart-texte">
            <strong>${esc(m.name)}</strong><em>${esc(presenceTitle(m))}</em>
            <span>${poste}</span><span>${bold(copy.turnover,{or:fmt(earned)})}</span>
          </div>
        </div>`;
}
function guardContractHtml(c,contract,m){
  const copy=guardCopy().panel||{};
  const end=`<button type="button" class="cap-btn cap-btn--plein guard-assign guard-fin" data-guard-withdraw="${esc(m.id)}">${esc(copy.end||"")}</button>`;
  return guardOfferHtml(contract,{kicker:copy.contract_kicker,side:end,encart:guardEncart(c,contract,m),compact:true});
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
const guardView={pick:false,list:false,contract:null,page:0};
const guardViewReset=()=>Object.assign(guardView,{pick:false,list:false,contract:null,page:0});
// La brique du Cercle : le bouton (« Un client attend », les contrats) et son parchemin, dans l'une des vues : l'offre (et
// le registre d'« Affecter »), « Mes contrats », un contrat.
function guardBrick({c,code,level}){
  if(code!==GUARD_HALL||!level||!c) return "";
  const rules=campaignRules(),copy=guardCopy().panel||{},offer=rules.guardOffer(c),contracts=rules.guardContracts(c),n=contracts.length;
  const sub=[offer?copy.client:"",n?guardFill(copy.contracts,{n:fmt(n),s:n>1?"s":""}):""].filter(Boolean).join(" · ")||copy.none||"";
  const open=campPresence.open===GUARD_KEY;
  if(!open) guardViewReset();
  const contract=guardView.contract==null?null:contracts.find(k=>String(k.memberId)===String(guardView.contract))||null;
  const m=contract&&guardMember(c,contract);
  if(!m) guardView.contract=null;
  const title=copy.title||"",intro="presence-sheet--intro";
  const back=offer?"data-guard-back":"data-presence-close";
  const mine=n?`<button type="button" class="guard-mes-contrats" data-guard-list>${esc(copy.my_contracts||"")}<b>${esc(fmt(n))}</b></button>`:"";
  const sheet=!open?""
    :offer&&guardView.pick?presenceSheet(GUARD_KEY,{title:copy.assign||"",cards:guardPickCards(c),empty:copy.pick_empty||"",close:"data-guard-pick-close",filter:true})
    :m?presenceSheet(GUARD_KEY,{title:copy.my_contracts||"",intro:guardContractHtml(c,contract,m),sheetClass:intro,close:"data-guard-back"})
    :offer&&!guardView.list?presenceSheet(GUARD_KEY,{title,intro:mine+guardOfferHtml(offer),sheetClass:intro})
    :presenceSheet(GUARD_KEY,{title:copy.my_contracts||"",cards:guardContractTiles(c),empty:copy.contracts_empty||"",
      sheetClass:intro+" guard-liste",close:back});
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
  guardView.contract=null;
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
    const list=event.target.closest?.("[data-guard-list]"),open=event.target.closest?.("[data-guard-contract]");
    const back=event.target.closest?.("[data-guard-back]");
    if(pick){ guardView.pick=true;campPresence.page=0;renderBuildingPage(); }
    else if(close){ guardView.pick=false;campPresence.page=0;renderBuildingPage(); }
    else if(list){ guardView.list=true;campPresence.page=0;renderBuildingPage(); }
    else if(open){ guardView.contract=open.dataset.guardContract;guardView.page=campPresence.page;campPresence.page=0;renderBuildingPage(); }
    else if(back){
      // Du contrat à « Mes contrats » (à sa page), de « Mes contrats » à l'offre.
      if(guardView.contract!=null){ guardView.contract=null;campPresence.page=guardView.page; }
      else{ guardView.list=false;campPresence.page=0; }
      renderBuildingPage();
    }
    else if(assign&&!assign.disabled) assignGuardOrder(assign.dataset.guardAssign);
    else if(withdraw) withdrawGuardOrder(withdraw.dataset.guardWithdraw);
  });
}
if(typeof document!=="undefined"&&document.addEventListener) initializeGuardUi();
