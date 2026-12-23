"use strict";

// Médecin, interface (Idan, 2026-11-01 : « on déplace sa fiche à côté de l'intendant ») : dans Ma Compagnie, à côté de
// l'intendant, et sur la page du Dispensaire (Idan, 2026-12-01 : plus à l'Intendance). Sans médecin et avec un
// Dispensaire : « Nommer un médecin » ouvre la liste des mercenaires (Médecine de chacun) ; avec un médecin : son
// portrait, son nom, ses effets au survol, et « Lui retirer le poste » (Idan, 2026-12-01). Nommé, il accepte toujours ;
// sa réponse passe par la boîte de dialogue des échanges, comme celle de l'intendant.
// Règles : game-core/medic.js ; effets : game-core/campaign.js ; textes : data/reference/medic-dialogue.json.
let medicRulesCache=null;
function medicRules(){
  if(!medicRulesCache&&game.referenceData) medicRulesCache=MercenairesMedic.createMedicRules({reference:game.referenceData,
    dispensaryLevel:state=>campaignRules().buildingLevel(state,"dispensary")});
  return medicRulesCache;
}
function medicCopy(){ return game.referenceData?.medicDialogue||{}; }
function currentMedic(){ return game.campaign?medicRules().medicOf(game.campaign):null; }
function medicSkill(m){ return Math.round(Number(m?.skills?.camp?.["Médecine"])||0); }
function medicFill(text,m,vars={}){
  const female=String(m?.sex||"").trim().toLowerCase().startsWith("f");
  return MercenairesRecruitDialogue.fill(text,{prenom:MercenairesRecruitDialogue.firstName(m),...vars},female);
}

function medicEffectDetail(c,medic,rules,copy){
  const days=medicRules().daysAsMedic(c),reduction=Math.round((1-rules.medicCareFactor(c))*100);
  return [medicFill(copy.effect,medic,{medecine:fmt(medicSkill(medic)),reduction:reduction+" %",renommee:fmt(rules.medicRenown(c))}),
    medicFill(days?copy.since:copy.since_today,medic,{jours:stewardDays(days)})].join(" · ");
}

function medicCandidates(c,rules){
  const company=c.company,lieutenants=company.lieutenantIds||[];
  return company.roster.filter(m=>m.id!==company.captainId&&m.id!==company.intendantId&&!MercenairesCampPosts.postOf(c,m)&&!lieutenants.includes(m.id)&&!rules.expeditionOf(c,m.id))
    .sort((a,b)=>medicSkill(b)-medicSkill(a));
}

// Dans Ma Compagnie et sur la page du Dispensaire (Idan, 2026-12-01) : le panneau à remplir peut être donné.
function renderMedicPanel(panel=$("medic-panel")){
  if(!panel||!game.campaign) return;
  const copy=medicCopy().panel||{},medic=currentMedic(),c=game.campaign,rules=campaignRules();
  if(medic){
    const detail=medicEffectDetail(c,medic,rules,copy);
    // Sa petite fiche, son titre au cartouche, « Lui retirer le poste » en bouton capitaine (Idan, 2026-12-04).
    if(typeof renderPostHolder==="function"){
      panel.innerHTML=renderPostHolder(medic,{title:medicFill(copy.medic_title,medic),detail,action:`<button type="button" class="talk-offer-btn" data-medic-recall>${esc(copy.recall||"")}</button>`});
      return;
    }
    panel.innerHTML=`<div class="steward-card medic-card" title="${esc(detail)}">
      <button type="button" class="steward-face" data-character-id="${esc(medic.id)}" aria-label="Voir la fiche de ${esc(medic.name)}">${renderAvatar(medic,{variant:"compact",kind:"portrait"})}</button>
      <div class="steward-info"><small>${esc(medicFill(copy.medic_title,medic))}</small><strong>${esc(medic.name)}</strong></div>
      <button type="button" class="talk-offer-btn" data-medic-recall>${esc(copy.recall||"")}</button>
    </div>`;
    return;
  }
  if(!(rules.buildingLevel(c,"dispensary")>0)){
    panel.innerHTML=`<p class="medic-locked" title="${esc(copy.no_dispensary||"")}">${esc(copy.appoint||"")}</p>`;
    return;
  }
  const picks=medicCandidates(c,rules).map(m=>{
      const arriving=Number(m.contract?.joinDay)>c.day;
      return `<button type="button" data-merc-hover="${esc(m.id)}" class="steward-pick" data-medic-offer="${esc(m.id)}"${arriving?` disabled title="Il rejoint la compagnie demain matin."`:` title="Médecine ${fmt(medicSkill(m))}"`}>
        ${renderAvatar(m,{variant:"compact",kind:"portrait"})}<b>${esc(m.name)}</b><small>Médecine ${fmt(medicSkill(m))}</small></button>`;
    }).join("");
  panel.innerHTML=picks?`<details class="steward-offer"><summary class="talk-offer-btn" title="${esc(copy.appoint_tip||"")}">${esc(copy.appoint||"")}</summary><div class="steward-picks">${picks}</div></details>`:"";
}

// Sa réponse à la nomination, dans la boîte de dialogue des échanges : il accepte toujours (Idan, 2026-12-01).
function openMedicAnswer(m,result){
  const copy=medicCopy().offer||{};
  const reply=variantPhrase(copy.accepted||[],`${m.id}|${game.campaign.day}|medic-offer`);
  const first=MercenairesRecruitDialogue.firstName(m);
  $("deal-talk-portrait").innerHTML=renderAvatar(m,{variant:"talk",kind:"portrait"});
  $("deal-talk-name").textContent=m.name;
  $("deal-talk-origin").textContent="Dispensaire";
  $("deal-talk-log").innerHTML=`<p class="talk-say talk-say--you"><b>Vous</b><span>« ${esc(copy.proposal||"")} »</span></p>
    <p class="talk-say talk-say--merc"><b>${esc(first)}</b><span>« ${esc(medicFill(reply,m))} »</span></p>
    <p class="talk-note">${esc(medicFill(copy.outcome_accepted,m,{affinite:postAffinityText(result.affinityDelta)}))}</p>`;
  $("deal-talk-choices").innerHTML=`<ol class="talk-options"><li><button type="button" data-deal-leave>Partir</button></li></ol>`;
  // Dans la bulle de sa fiche complète (full-sheet-ui.js, ficheEchange), sinon la fenêtre des échanges.
  if(!(typeof ficheEchange==="function"&&ficheEchange(m))) $("deal-talk-dialog").showModal();
}

function offerMedicPost(id){
  const m=game.campaign?.company.roster.find(x=>String(x.id)===String(id));
  if(!m) return;
  const result=medicRules().offer(game.campaign,m.id);
  if(!result.ok) return;
  saveGame();
  renderGame();
  openMedicAnswer(m,result);
}
// Lui retirer le poste (Idan, 2026-12-01) : toujours ; son affinité baisse ; une ligne au journal.
function recallMedic(){
  const m=currentMedic();
  if(!m) return;
  const result=medicRules().recall(game.campaign);
  if(!result.ok){ if(typeof tavernLog==="function") tavernLog(result.reason,"info"); return; }
  saveGame();
  renderGame();
  if(typeof tavernLog==="function") tavernLog(medicFill(medicCopy().recall?.outcome||"",m,{affinite:postAffinityText(result.affinityDelta)}),"info");
}

function initializeMedic(){
  document.addEventListener("click",event=>{
    const offer=event.target.closest?.("[data-medic-offer]");
    if(offer){ offerMedicPost(offer.dataset.medicOffer); return; }
    if(event.target.closest?.("[data-medic-recall]")) recallMedic();
  });
}

if(typeof document!=="undefined") initializeMedic();
