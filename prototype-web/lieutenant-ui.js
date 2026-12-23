"use strict";

// Lieutenants, interface (Idan, 2026-10-25) : un encart au Dortoir (Idan, 2026-12-23 ; les lieutenants, leur aura, les postes
// libres) ; on propose le poste à un mercenaire, qui accepte mais renégocie son salaire, dans une boîte de dialogue
// comme à la Taverne. Le lieutenant reste dans Mes mercenaires, avec un cadre doré (characterRow, ui.js). Au camp, on
// lui parle : une demande par jour (courage ou respect) ; le lendemain matin, il donne le résultat dans une pop-up.
// Règles : game-core/lieutenants.js ; textes : data/reference/lieutenant-dialogue.json.
let lieutenantRulesCache=null;
function lieutenantRules(){
  if(!lieutenantRulesCache&&game.referenceData) lieutenantRulesCache=MercenairesLieutenants.createLieutenantRules({
    reference:game.referenceData,tavern:tavernRules(),
    affinityOf:(state,m)=>captainAffinity(m)?.total||0,
    quarters:state=>campaignRules().lieutenantQuarters(state),
    statOf:(m,name)=>combatEngine().statWithGear({character:m,activeSet:1},name)});
  return lieutenantRulesCache;
}
function lieutenantCopy(){ return game.referenceData?.lieutenantDialogue||{}; }
function lieutenantFill(text,m,vars={}){
  const female=String(m?.sex||"").trim().toLowerCase().startsWith("f");
  return MercenairesRecruitDialogue.fill(text||"",{prenom:MercenairesRecruitDialogue.firstName(m),...vars},female);
}
function isCompanyLieutenant(c){ return Boolean(game.campaign&&c&&(game.campaign.company.lieutenantIds||[]).includes(c.id)); }
function lieutenantAura(m){ return combatEngine().lieutenantAuraBonus({character:m,activeSet:1}); }

// Au Dortoir : les lieutenants, puis le poste libre (ou ce qui manque pour en avoir un).
function renderLieutenants(){
  const box=$("lieutenants-panel"),c=game.campaign;
  if(!box) return;
  if(!c){ box.innerHTML=""; return; }
  const rules=lieutenantRules(),copy=lieutenantCopy().panel||{};
  const cards=rules.lieutenantsOf(c).map(m=>{
    const talk=rules.canRequest(c,m),away=!talk.ok&&!talk.busy;
    // Sa petite fiche, « Lieutenant » au cartouche, « Lui parler » en bouton capitaine (Idan, 2026-12-04 ; merc-card-ui.js).
    if(typeof renderPostHolder==="function") return renderPostHolder(m,{title:"Lieutenant",
      extra:esc(`${lieutenantFill(copy.aura,m,{aura:fmt(lieutenantAura(m))})} · ${fmt(Number(m.contract?.dailySalary)||0)} PO/j`),
      action:`<button type="button" class="talk-offer-btn" data-lieutenant-speak="${esc(m.id)}"${away?` disabled title="${esc(talk.reason)}"`:""}>${esc(copy.talk||"")}</button>`});
    return `<article class="lieutenant-card">
      <button type="button" class="steward-face" data-character-id="${esc(m.id)}" aria-label="Voir la fiche de ${esc(m.name)}">${renderAvatar(m,{variant:"compact",kind:"portrait"})}</button>
      <div class="steward-info"><small>Lieutenant</small><strong>${esc(m.name)}</strong>
        <span>${esc(lieutenantFill(copy.aura,m,{aura:fmt(lieutenantAura(m))}))} · ${fmt(Number(m.contract?.dailySalary)||0)} PO/j</span></div>
      <button type="button" class="talk-offer-btn" data-lieutenant-speak="${esc(m.id)}"${away?` disabled title="${esc(talk.reason)}"`:""}>${esc(copy.talk||"")}</button>
    </article>`;
  }).join("");
  const block=rules.blocker(c);
  let open="";
  if(block) open=`<p class="lieutenant-blocker">${esc(block.reason)}</p>`;
  else{
    const picks=rules.candidates(c).map(m=>`<button type="button" data-merc-hover="${esc(m.id)}" class="steward-pick" data-lieutenant-offer="${esc(m.id)}">
      ${renderAvatar(m,{variant:"compact",kind:"portrait"})}<span><b>${esc(m.name)}</b>${m.lieutenantTalk?`<small>${esc(copy.asked||"")}</small>`:""}</span></button>`).join("");
    open=`<div class="steward-card steward-card--none"><div class="steward-info"><small>${esc(copy.free||"")}</small></div></div>`
      +(picks?`<details class="steward-offer"><summary>${esc(copy.offer||"")}</summary><div class="steward-picks">${picks}</div></details>`
        :`<p class="lieutenant-blocker">${esc(copy.nobody||"")}</p>`);
  }
  // Le décompte (quartiers, mercenaires comptés) au survol du titre (Idan, 2026-10-31).
  const posts=MercenairesRecruitDialogue.fill(copy.posts||"",{quartiers:fmt(campaignRules().lieutenantQuarters(c)),n:fmt(rules.countedMembers(c))},false);
  box.innerHTML=`<h3 title="${esc(posts)}">${esc(copy.title||"Lieutenants")}</h3>${cards&&typeof renderPostHolder==="function"?`<div class="merc-tiles">${cards}</div>`:cards}${open}`;
}

// La promotion : il accepte le poste, puis on parle salaire.
function openLieutenantTalk(id){
  const c=game.campaign,rules=lieutenantRules();
  const m=c?.company.roster.find(x=>String(x.id)===String(id));
  if(!m) return;
  const resumed=Boolean(m.lieutenantTalk);
  const started=rules.startPromotion(c,m.id);
  if(!started.ok){ tavernLog(started.reason,"bad"); return; }
  const copy=lieutenantCopy().promote||{},n=started.talk,seed=`${m.id}|${c.day}|lieutenant`;
  game.lieutenantTalk={id:m.id,mode:"choices",lines:[
    {who:"you",text:lieutenantFill(copy.proposal,m)},
    {who:"merc",text:lieutenantFill(variantPhrase(resumed?copy.resume:copy.demand,seed),m,{salaire:fmt(n.salary)})},
    {who:"note",text:lieutenantFill(copy.bonus_note,m,{prime:fmt(n.bonus)})}]};
  saveGame();
  // Sur sa fiche complète, dans la bulle (Discuter, « Proposer un poste ») ; sinon sa fenêtre.
  if(typeof ficheScene==="function"&&ficheScene(m,"lieutenant")) return;
  renderLieutenantTalk();
  $("lieutenant-talk-dialog").showModal();
}
// Dans la bulle de la fiche complète (full-sheet-ui.js, ficheScene) : ses répliques, les choix, ou l'offre quand on négocie
// (le champ au cadre doré entre les flèches, comme à la Taverne).
function lieutenantBubble(){
  const t=game.lieutenantTalk,m=lieutenantTalkMember();
  if(!t||!m) return null;
  const copy=lieutenantCopy().promote||{},n=m.lieutenantTalk;
  if(t.mode==="negotiate"&&n) return {m,lignes:t.lines,choix:[],offre:{libelle:copy.salary_label,valeur:n.salary,plancher:n.current,
    proposer:copy.submit,retour:copy.back,cle:"offer",cleRetour:"back"}};
  const choix=t.mode==="ended"||!n?[{cle:"leave",libelle:copy.leave}]
    :[{cle:"accept",libelle:lieutenantFill(copy.accept_terms,m,{salaire:fmt(n.salary)})},{cle:"negotiate",libelle:copy.negotiate},{cle:"leave",libelle:copy.leave}];
  return {m,lignes:t.lines,choix:choix.map(q=>({cle:q.cle,libelle:q.libelle||""}))};
}
function lieutenantTalkMember(){ return game.campaign?.company.roster.find(x=>x.id===game.lieutenantTalk?.id)||null; }
function renderLieutenantTalk(){
  const t=game.lieutenantTalk,m=lieutenantTalkMember();
  if(!t||!m) return;
  if(typeof ficheSceneActive==="function"&&ficheSceneActive("lieutenant")){ ficheSceneRendre(); return; }
  const copy=lieutenantCopy().promote||{},first=MercenairesRecruitDialogue.firstName(m);
  $("lieutenant-talk-portrait").innerHTML=renderAvatar(m,{variant:"talk",kind:"portrait"});
  $("lieutenant-talk-name").textContent=m.name;
  const log=$("lieutenant-talk-log");
  log.innerHTML=t.lines.map(line=>line.who==="note"
    ?`<p class="talk-note">${esc(line.text)}</p>`
    :`<p class="talk-say talk-say--${line.who}"><b>${line.who==="you"?"Vous":esc(first)}</b><span>« ${esc(line.text)} »</span></p>`).join("");
  log.scrollTop=log.scrollHeight;
  const n=m.lieutenantTalk;
  if(t.mode==="negotiate"&&n){
    $("lieutenant-talk-choices").innerHTML=`<form id="lieutenant-offer" class="talk-offer">
      <label>${esc(copy.salary_label||"")}<span><input id="lieutenant-offer-salary" type="number" min="${n.current}" value="${n.salary}"> PO</span></label>
      <button type="submit" class="talk-offer-btn">${esc(copy.submit||"")}</button>
      <button type="button" class="talk-offer-back" data-lieutenant-talk="back">${esc(copy.back||"")}</button>
    </form>`;
    return;
  }
  const choices=t.mode==="ended"||!n?[{key:"leave",label:copy.leave}]
    :[{key:"accept",label:lieutenantFill(copy.accept_terms,m,{salaire:fmt(n.salary)})},{key:"negotiate",label:copy.negotiate},{key:"leave",label:copy.leave}];
  $("lieutenant-talk-choices").innerHTML=`<ol class="talk-options">${choices.map(o=>
    `<li><button type="button" data-lieutenant-talk="${o.key}">${esc(o.label)}</button></li>`).join("")}</ol>`;
}
function lieutenantOffer(salary){
  const t=game.lieutenantTalk,m=lieutenantTalkMember();
  if(!t||!m) return;
  const copy=lieutenantCopy().promote||{},seed=`${m.id}|${game.campaign.day}|${t.lines.length}`;
  t.lines.push({who:"you",text:lieutenantFill(copy.offer,m,{salaire:fmt(salary)})});
  const result=lieutenantRules().offer(game.campaign,m.id,salary);
  t.mode="choices";
  if(result.outcome==="invalid"){
    const floor=result.reason==="below"?copy.floor_below:result.reason==="refused"?copy.floor_refused:null;
    t.lines.push(floor?{who:"merc",text:lieutenantFill(floor,m,{salaire:fmt(result.floor)})}:{who:"note",text:result.reason||""});
  }else if(result.outcome==="counter"){
    t.lines.push({who:"merc",text:lieutenantFill(variantPhrase(copy.counter,seed),m,{salaire:fmt(result.counter)})});
  }else if(result.outcome==="accepted"){
    t.lines.push({who:"merc",text:lieutenantFill(variantPhrase(copy.accepted,seed),m)},
      {who:"note",text:lieutenantFill(copy.outcome_accepted,m,{salaire:fmt(result.salary),affinite:fmt(result.affinityDelta)})});
    t.mode="ended";
    tavernLog(lieutenantFill(copy.outcome_accepted,m,{salaire:fmt(result.salary),affinite:fmt(result.affinityDelta)}),"gear");
  }else if(result.outcome==="refused"){
    t.lines.push({who:"merc",text:lieutenantFill(variantPhrase(copy.refused,seed),m)},
      {who:"note",text:lieutenantFill(copy.outcome_refused,m,{affinite:"−"+fmt(Math.abs(result.affinityDelta))})});
    t.mode="ended";
    tavernLog(lieutenantFill(copy.outcome_refused,m,{affinite:"−"+fmt(Math.abs(result.affinityDelta))}),"bad");
  }
  saveGame();
  renderGame();
  renderLieutenantTalk();
}
function lieutenantTalkChoice(key){
  const t=game.lieutenantTalk,m=lieutenantTalkMember();
  if(!t) return;
  // Partir : dans la bulle, une promotion réglée rejoint l'historique de ses discussions.
  if(key==="leave"){
    if(typeof ficheSceneFin==="function") ficheSceneFin("lieutenant",m,t.lines,t.mode==="ended");
    $("lieutenant-talk-dialog").close(); game.lieutenantTalk=null; return;
  }
  if(key==="back"){ t.mode="choices"; renderLieutenantTalk(); return; }
  if(key==="negotiate"){ t.mode="negotiate"; renderLieutenantTalk(); ($("lieutenant-offer-salary")||$("sheet-offer-montant"))?.focus(); return; }
  if(key==="accept"&&m?.lieutenantTalk) lieutenantOffer(m.lieutenantTalk.salary);
}

// Parler au lieutenant (étape 3) : « rends quelqu'un un peu plus courageux / respectueux », puis qui ; une demande par
// jour ; la réponse tombe le lendemain matin.
function openLieutenantSpeak(id){
  const c=game.campaign,rules=lieutenantRules(),m=c?.company.roster.find(x=>String(x.id)===String(id));
  if(!m||!rules.isLieutenant(c,m)) return;
  const talk=lieutenantCopy().talk||{},allowed=rules.canRequest(c,m);
  game.lieutenantTalk={kind:"speak",id:m.id,view:allowed.ok?"main":"ended",type:null,
    lines:[{who:"merc",text:lieutenantFill(variantPhrase(allowed.busy?talk.busy:talk.greetings,`${m.id}|${c.day}|speak`),m)}]};
  renderLieutenantSpeak();
  $("lieutenant-talk-dialog").showModal();
}
function renderLieutenantSpeak(){
  const t=game.lieutenantTalk,m=lieutenantTalkMember(),c=game.campaign;
  if(!t||!m) return;
  const talk=lieutenantCopy().talk||{},rules=lieutenantRules(),first=MercenairesRecruitDialogue.firstName(m);
  $("lieutenant-talk-portrait").innerHTML=renderAvatar(m,{variant:"talk",kind:"portrait"});
  $("lieutenant-talk-name").textContent=m.name;
  const log=$("lieutenant-talk-log");
  log.innerHTML=t.lines.map(line=>line.who==="note"
    ?`<p class="talk-note">${esc(line.text)}</p>`
    :`<p class="talk-say talk-say--${line.who}"><b>${line.who==="you"?"Vous":esc(first)}</b><span>«\u00a0${esc(line.text)}\u00a0»</span></p>`).join("");
  log.scrollTop=log.scrollHeight;
  let options;
  if(t.view==="main") options=[{key:"courage",label:talk.ask_courage},{key:"respect",label:talk.ask_respect},{key:"leave",label:talk.leave}];
  else if(t.view==="who"){
    options=c.company.roster.filter(x=>x!==m&&x.id!==c.company.captainId).map(x=>{
      const allowed=rules.canRequest(c,m,t.type,x);
      const why=allowed.ok?"":allowed.wait?MercenairesRecruitDialogue.fill(talk.wait||"",{jours:`${fmt(allowed.wait)} jour${allowed.wait>1?"s":""}`},false):talk.away;
      return {key:"target",arg:x.id,label:x.name+(why?` (${why})`:""),disabled:!allowed.ok};
    });
    options.push({key:"back",label:talk.back});
  }else options=[{key:"leave",label:talk.leave}];
  $("lieutenant-talk-choices").innerHTML=`<ol class="talk-options">${options.map(o=>
    `<li><button type="button" data-lieutenant-speak-choice="${o.key}"${o.arg!=null?` data-arg="${esc(String(o.arg))}"`:""}${o.disabled?" disabled":""}>${esc(o.label)}</button></li>`).join("")}</ol>`;
}
function lieutenantSpeakChoice(key,arg){
  const t=game.lieutenantTalk,m=lieutenantTalkMember(),c=game.campaign;
  if(!t||!m) return;
  const talk=lieutenantCopy().talk||{};
  if(key==="leave"){ $("lieutenant-talk-dialog").close(); game.lieutenantTalk=null; return; }
  if(key==="back"){ t.view="main"; t.lines.pop(); renderLieutenantSpeak(); return; }
  if(key==="courage"||key==="respect"){
    t.type=key; t.view="who";
    t.lines.push({who:"merc",text:lieutenantFill(key==="courage"?talk.who_courage:talk.who_respect,m)});
    renderLieutenantSpeak();
    return;
  }
  if(key==="target"){
    const target=c.company.roster.find(x=>String(x.id)===String(arg));
    const result=lieutenantRules().request(c,m.id,t.type,target?.id);
    if(!result.ok) return;
    const vars={cible:MercenairesRecruitDialogue.firstName(target)};
    const female=String(target.sex||"").trim().toLowerCase().startsWith("f");
    t.lines.pop();
    t.lines.push({who:"you",text:MercenairesRecruitDialogue.fill(t.type==="courage"?talk.order_courage:talk.order_respect,vars,female)},
      {who:"merc",text:lieutenantFill(variantPhrase(talk.accepted,`${m.id}|${c.day}|${target.id}`),m,vars)},
      {who:"note",text:talk.note||""});
    t.view="ended";
    saveGame();
    renderGame();
    renderLieutenantSpeak();
  }
}

// Le lendemain matin : le lieutenant donne le résultat, une pop-up par demande (avec son portrait).
function queueLieutenantReports(reports){
  if(!reports?.length) return;
  const copy=lieutenantCopy().report||{};
  for(const r of reports){
    const female=String(r.target?.sex||"").trim().toLowerCase().startsWith("f");
    const lines=r.success?(r.type==="courage"?copy.courage_success:copy.respect_success):copy.failure;
    const text=MercenairesRecruitDialogue.fill(variantPhrase(lines,`${r.lieutenant.id}|${r.target.id}|${game.campaign.day}`),
      {cible:MercenairesRecruitDialogue.firstName(r.target),gain:fmt(r.gain)},female);
    tavernLog(`${r.lieutenant.name} : « ${text} »`,r.success?"gear":"info");
    (game.lieutenantReports||(game.lieutenantReports=[])).push({lieutenantId:r.lieutenant.id,text});
  }
  showNextLieutenantReport();
}
function showNextLieutenantReport(){
  const next=game.lieutenantReports?.shift();
  const dialog=$("lieutenant-report-dialog");
  if(!next){ if(dialog?.open) dialog.close(); return; }
  const m=game.campaign?.company.roster.find(x=>x.id===next.lieutenantId);
  $("lieutenant-report-portrait").innerHTML=m?renderAvatar(m,{variant:"talk",kind:"portrait"}):"";
  $("lieutenant-report-name").textContent=m?.name||"";
  $("lieutenant-report-line").textContent=`«\u00a0${next.text}\u00a0»`;
  $("lieutenant-report-ok").textContent=lieutenantCopy().report?.ok||"D’accord";
  if(!dialog.open) dialog.showModal();
}

function initializeLieutenantUi(){
  document.addEventListener("click",event=>{
    const offer=event.target.closest?.("[data-lieutenant-offer]");
    if(offer){ openLieutenantTalk(offer.dataset.lieutenantOffer); return; }
    const speak=event.target.closest?.("[data-lieutenant-speak]");
    if(speak){ openLieutenantSpeak(speak.dataset.lieutenantSpeak); return; }
    const said=event.target.closest?.("[data-lieutenant-speak-choice]");
    if(said){ lieutenantSpeakChoice(said.dataset.lieutenantSpeakChoice,said.dataset.arg); return; }
    if(event.target.closest?.("#lieutenant-report-ok")){ showNextLieutenantReport(); return; }
    const choice=event.target.closest?.("[data-lieutenant-talk]");
    if(choice) lieutenantTalkChoice(choice.dataset.lieutenantTalk);
  });
  document.addEventListener("submit",event=>{
    if(event.target?.id!=="lieutenant-offer") return;
    event.preventDefault();
    lieutenantOffer(Number($("lieutenant-offer-salary").value));
  });
}

if(typeof document!=="undefined") initializeLieutenantUi();
