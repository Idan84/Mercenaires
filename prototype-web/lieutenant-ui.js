"use strict";

// Lieutenants, interface (Idan, 2026-10-25) : un encart au Dortoir (Idan, 2026-12-23 ; les lieutenants, leur aura, les postes
// libres) ; on propose le poste à un mercenaire, qui accepte mais renégocie son contrat (salaire et part du butin), dans
// une boîte de dialogue comme à la Taverne. Le lieutenant reste dans Mes mercenaires, avec un cadre doré (characterRow, ui.js). Au camp, on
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

// La renégociation du contrat à la nomination, pour tous les officiers (Idan, 2027-01-01 : « Tous les officiers, quand ils
// sont nommés renegocient leur salaires » ; 2027-01-02 : la part du butin aussi ; officer-pay.js) : la scène de la promotion du lieutenant, pour chaque poste
// (intendant, médecin, directeur de l'École, maîtres). La règle de chaque poste (steward.js, medic.js, school-director.js)
// dit s'il peut le prendre et le nomme ; ses textes donnent la proposition et l'accord ; le reste est commun (post_pay).
let officerPayRulesCache=null;
function officerPostRules(key){
  if(key==="steward") return stewardRules();
  if(key==="medic") return medicRules();
  return schoolDirectorRules(key);
}
function officerPostCopy(key){
  if(key==="steward") return stewardCopy();
  if(key==="medic") return medicCopy();
  return campPostCopy(key);
}
function officerPayRules(){
  if(!officerPayRulesCache&&game.referenceData) officerPayRulesCache=MercenairesOfficerPay.createOfficerPayRules({
    reference:game.referenceData,tavern:tavernRules(),
    affinityOf:(state,m)=>captainAffinity(m)?.total||0,
    canAppoint:(state,m,key)=>officerPostRules(key).canOffer(state,m),
    appoint:(state,m,key)=>officerPostRules(key).offer(state,m.id)});
  return officerPayRulesCache;
}
// Les textes de la scène : ceux du lieutenant (promote), ou les textes communs des autres postes (post_pay).
function postTalkCopy(t){ return (t?.post?lieutenantCopy().post_pay:lieutenantCopy().promote)||{}; }
// La négociation en cours : m.lieutenantTalk (lieutenants.js), ou m.postTalk (officer-pay.js).
function postTalkState(t,m){ return t?.post?officerPayRules().talkOf(m,t.post):m?.lieutenantTalk; }
// Les montants d'un contrat dans un texte : {salaire} et {part}.
const postTerms=terms=>({salaire:fmt(terms?.salary),part:shareText(terms?.share)});
// Le plancher de l'offre : l'offre qu'il a déjà refusée, sinon son contrat.
const postFloor=n=>n.refused||n.current;
// La note du contrat qu'il a aujourd'hui, sous sa demande (copy : les textes de la scène).
const postContractNote=(m,copy)=>({who:"note",text:lieutenantFill(copy.contract_note,m,
  postTerms({salary:m.contract?.dailySalary,share:m.contract?.missionShare}))});
// Proposer le poste key (lieutenant, steward, medic, director, maîtres) : il accepte, puis on parle contrat. Rend
// {fixed, result} quand son salaire est fixe (Cruxor) : il est nommé tout de suite, l'appelant montre sa réponse.
function openPostTalk(id,key){
  if(key==="lieutenant"){ openLieutenantTalk(id); return {ok:true}; }
  const c=game.campaign,m=c?.company.roster.find(x=>String(x.id)===String(id));
  if(!m) return {ok:false};
  const started=officerPayRules().start(c,m.id,key);
  if(!started.ok){ tavernLog(started.reason,"bad"); return started; }
  if(started.fixed) return started;
  const pay=lieutenantCopy().post_pay||{},n=started.talk,seed=`${m.id}|${c.day}|${key}-pay`;
  game.lieutenantTalk={id:m.id,post:key,mode:"choices",lines:[
    {who:"you",text:lieutenantFill(officerPostCopy(key).offer?.proposal,m)},
    {who:"merc",text:lieutenantFill(variantPhrase(started.resumed?pay.resume:pay.demand,seed),m,
      {...postTerms(n),poste:MercenairesCampPosts.postName(key,m,"nom")})},
    postContractNote(m,pay)]};
  saveGame();
  if(typeof ficheScene==="function"&&ficheScene(m,"lieutenant")) return {ok:true};
  renderLieutenantTalk();
  $("lieutenant-talk-dialog").showModal();
  return {ok:true};
}
function lieutenantFill(text,m,vars={}){ return MercenairesRecruitDialogue.fillFor(m,text,vars); }
function isCompanyLieutenant(c){ return Boolean(game.campaign&&c&&(game.campaign.company.lieutenantIds||[]).includes(c.id)); }
function lieutenantAura(m){ return combatEngine().lieutenantAuraBonus({character:m,activeSet:1}); }

// La fenêtre des lieutenants (Idan, 2026-12-23 : « Si il y a au moins un quartier de lieutenant, on met un petit lien qui
// ouvre une fenêtre dans le centre avec uniquement les lieutenants et s'il y a des places de vide, un carré+ pour en nommer
// un. On prend le même design que la partie all mercenaries ») : le lien est dans le parchemin du Dortoir
// (camp-buildings-ui.js) ; les cartes sont celles de Mes mercenaires (roster-gallery-ui.js, roster.css), un clic ouvre la
// fiche. Un carré + par quartier libre ; il ouvre le choix, six cartes par page, et une carte propose le poste. Échap
// ramène du choix aux lieutenants, puis referme la fenêtre ; un clic hors de la fenêtre la referme.
const LIEUTENANT_PICK_PAGE=6;
const lieutenantsWindow={view:"list",page:0};
function lieutenantsDialog(){ return $("lieutenants-dialog"); }
function lieutenantCardHtml(p,attr,note=""){
  return `<button type="button" class="person" ${attr}>${rosterPortrait(p)}
    <span class="content">
      <span><span class="name">${esc(p.nom)}</span><span class="culture">${note?esc(note):rosterCulture(p)}</span></span>
      ${rosterRoleHtml(p)}${rosterMetrics(p)}
    </span></button>`;
}
function lieutenantsWindowHtml(c){
  const rules=lieutenantRules(),copy=lieutenantCopy().panel||{},quarters=Number(campaignRules().lieutenantQuarters(c))||0;
  const lieutenants=rules.lieutenantsOf(c),block=rules.blocker(c),candidates=block?[]:rules.candidates(c);
  // Sous le titre, les quartiers seuls (Idan, 2026-12-24 : le nombre de mercenaires comptés retiré).
  const posts=lieutenantQuartersLine(c);
  const head=title=>`<header><h1 id="lieutenants-title">${esc(title)}</h1><p class="subhead">${esc(posts)}</p></header>`;
  if(lieutenantsWindow.view==="pick"&&candidates.length){
    // Le filtre « Disponibles » (merc-card-ui.js) : ceux qui n'ont pas de rôle, d'office.
    const shown=rolePickList(c,candidates);
    const pages=Math.max(1,Math.ceil(shown.length/LIEUTENANT_PICK_PAGE));
    const page=Math.min(pages-1,Math.max(0,lieutenantsWindow.page));
    lieutenantsWindow.page=page;
    const profiles=rosterFacetProfiles(shown.slice(page*LIEUTENANT_PICK_PAGE,(page+1)*LIEUTENANT_PICK_PAGE)).profiles;
    const cards=profiles.map(p=>lieutenantCardHtml(p,`data-lieutenant-offer="${esc(p.id)}"`,p.character.lieutenantTalk?copy.asked:"")).join("");
    const arrow=(dir,disabled)=>`<button type="button" class="lt-arrow" data-lieutenants-page="${dir}"${disabled?" disabled":""} aria-label="${dir<0?"Page précédente":"Page suivante"}">${rosterArrow(dir>0)}</button>`;
    return `${head(copy.appoint||"")}<section class="lt-body"><h2>${esc(copy.offer||"")}</h2>${rolePickToggle("lieutenants",()=>{ lieutenantsWindow.page=0;renderLieutenantsWindow(); })}<div class="cards">${cards}</div>
      ${pages>1?`<div class="lt-pager">${arrow(-1,page===0)}<span>${fmt(page+1)} / ${fmt(pages)}</span>${arrow(1,page>=pages-1)}</div>`:""}</section>`;
  }
  lieutenantsWindow.view="list";
  const profiles=lieutenants.length?rosterFacetProfiles(lieutenants).profiles:[];
  const cards=profiles.map(p=>lieutenantCardHtml(p,`data-character-id="${esc(p.id)}"`)).join("");
  // Une place par quartier libre ; elle s'ouvre si les mercenaires suffisent pour un lieutenant de plus (10 chacun).
  const free=Math.max(0,quarters-lieutenants.length);
  const reasons=Array.from({length:free},(_,i)=>rules.blocker(c,i)?.reason||(candidates.length?"":copy.nobody||""));
  const slots=reasons.map(why=>`<button type="button" class="person slot" data-lieutenant-pick${why?` disabled data-bulle="${esc(why)}"`:""}><span class="plus" aria-hidden="true">+</span><span class="slot-label">${esc(copy.appoint||"")}</span></button>`).join("");
  const note=reasons.find(Boolean)||"";
  return `${head(copy.title||"Lieutenants")}<section class="lt-body"><div class="cards">${cards}${slots}</div>
    ${note?`<p class="lt-note">${esc(note)}</p>`:""}</section>`;
}
function renderLieutenantsWindow(){
  const dialog=lieutenantsDialog(),c=game.campaign;
  if(!dialog) return;
  if(!c){ if(dialog.open) dialog.close(); return; }
  dialog.innerHTML=lieutenantsWindowHtml(c);
  if(typeof rosterFit==="function") rosterFit(dialog);
}
function openLieutenantsWindow(view="list"){
  const dialog=lieutenantsDialog();
  if(!dialog||!game.campaign) return;
  lieutenantsWindow.view=view;
  lieutenantsWindow.page=0;
  dialog.oncancel=event=>{
    if(lieutenantsWindow.view!=="pick") return;
    event.preventDefault();
    lieutenantsWindow.view="list";
    renderLieutenantsWindow();
  };
  renderLieutenantsWindow();
  if(!dialog.open) dialog.showModal();
}
// Au rendu du camp : la fenêtre ouverte suit (une promotion, un départ).
function renderLieutenants(){
  if(lieutenantsDialog()?.open) renderLieutenantsWindow();
}

// La promotion : il accepte le poste, puis on parle contrat.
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
    {who:"merc",text:lieutenantFill(variantPhrase(resumed?copy.resume:copy.demand,seed),m,postTerms(n))},
    postContractNote(m,copy)]};
  saveGame();
  // Sur sa fiche complète, dans la bulle (Discuter, « Proposer un poste ») ; sinon sa fenêtre.
  if(typeof ficheScene==="function"&&ficheScene(m,"lieutenant")) return;
  renderLieutenantTalk();
  $("lieutenant-talk-dialog").showModal();
}
// Dans la bulle de la fiche complète (full-sheet-ui.js, ficheScene) : ses répliques, les choix, ou l'offre quand on négocie
// (le contrat commun : contract-offer-ui.js).
function lieutenantBubble(){
  const t=game.lieutenantTalk,m=lieutenantTalkMember();
  if(!t||!m) return null;
  const copy=postTalkCopy(t),n=postTalkState(t,m);
  if(t.mode==="negotiate"&&n) return {m,lignes:t.lines,choix:[],offre:{contrat:{salary:n.salary,share:n.share},plancher:postFloor(n),
    proposer:copy.submit,retour:copy.back,cle:"offer",cleRetour:"back"}};
  const choix=t.mode==="ended"||!n?[{cle:"leave",libelle:copy.leave}]
    :[{cle:"accept",libelle:lieutenantFill(copy.accept_terms,m,postTerms(n))},{cle:"negotiate",libelle:copy.negotiate},{cle:"leave",libelle:copy.leave}];
  return {m,lignes:t.lines,choix:choix.map(q=>({cle:q.cle,libelle:q.libelle||""}))};
}
function lieutenantTalkMember(){ return game.campaign?.company.roster.find(x=>x.id===game.lieutenantTalk?.id)||null; }
function renderLieutenantTalk(){
  const t=game.lieutenantTalk,m=lieutenantTalkMember();
  if(!t||!m) return;
  if(typeof ficheSceneActive==="function"&&ficheSceneActive("lieutenant")){ ficheSceneRendre(); return; }
  const copy=postTalkCopy(t),first=MercenairesRecruitDialogue.firstName(m);
  $("lieutenant-talk-portrait").innerHTML=renderAvatar(m,{variant:"talk",kind:"portrait"});
  $("lieutenant-talk-name").textContent=m.name;
  $("lieutenant-talk-origin").textContent=MercenairesCampPosts.postName(t.post||"lieutenant",m,"nom");
  const log=$("lieutenant-talk-log");
  log.innerHTML=t.lines.map(line=>line.who==="note"
    ?`<p class="talk-note">${esc(line.text)}</p>`
    :`<p class="talk-say talk-say--${line.who}"><b>${line.who==="you"?"Vous":esc(first)}</b><span>« ${esc(line.text)} »</span></p>`).join("");
  log.scrollTop=log.scrollHeight;
  const n=postTalkState(t,m);
  if(t.mode==="negotiate"&&n){
    $("lieutenant-talk-choices").innerHTML=contractOfferHtml({id:"lieutenant-offer",terms:{salary:n.salary,share:n.share},
      floor:postFloor(n),submit:copy.submit,back:copy.back,backAttr:'data-lieutenant-talk="back"'});
    return;
  }
  const choices=t.mode==="ended"||!n?[{key:"leave",label:copy.leave}]
    :[{key:"accept",label:lieutenantFill(copy.accept_terms,m,postTerms(n))},{key:"negotiate",label:copy.negotiate},{key:"leave",label:copy.leave}];
  $("lieutenant-talk-choices").innerHTML=`<ol class="talk-options">${choices.map(o=>
    `<li><button type="button" data-lieutenant-talk="${o.key}">${esc(o.label)}</button></li>`).join("")}</ol>`;
}
// terms : l'offre ({salary, share}).
function lieutenantOffer(terms){
  const t=game.lieutenantTalk,m=lieutenantTalkMember();
  if(!t||!m||!terms) return;
  const copy=postTalkCopy(t),seed=`${m.id}|${game.campaign.day}|${t.lines.length}`;
  t.lines.push({who:"you",text:lieutenantFill(copy.offer,m,postTerms(terms))});
  const result=t.post?officerPayRules().offer(game.campaign,m.id,t.post,terms):lieutenantRules().offer(game.campaign,m.id,terms);
  t.mode="choices";
  if(result.outcome==="invalid"){
    const floor=result.reason==="below"?copy.floor_below:result.reason==="refused"?copy.floor_refused:null;
    t.lines.push(floor?{who:"merc",text:lieutenantFill(floor,m,postTerms(result.floor))}:{who:"note",text:result.reason||""});
  }else if(result.outcome==="counter"){
    t.lines.push({who:"merc",text:lieutenantFill(variantPhrase(copy.counter,seed),m,postTerms(result.counter))});
  }else if(result.outcome==="accepted"&&t.post){
    postTalkAccepted(t,m,result,seed);
  }else if(result.outcome==="accepted"){
    t.lines.push({who:"merc",text:lieutenantFill(variantPhrase(copy.accepted,seed),m)},
      {who:"note",text:lieutenantFill(copy.outcome_accepted,m,{...postTerms(result),affinite:fmt(result.affinityDelta)})});
    t.mode="ended";
    tavernLog(lieutenantFill(copy.outcome_accepted,m,{...postTerms(result),affinite:fmt(result.affinityDelta)}),"gear");
  }else if(result.outcome==="refused"){
    const issue=lieutenantFill(copy.outcome_refused,m,{affinite:"−"+fmt(Math.abs(result.affinityDelta)),
      poste:t.post?MercenairesCampPosts.postName(t.post,m,"ligne"):""});
    t.lines.push({who:"merc",text:lieutenantFill(variantPhrase(copy.refused,seed),m)},{who:"note",text:issue});
    t.mode="ended";
    tavernLog(issue,"bad");
  }
  saveGame();
  renderGame();
  renderLieutenantTalk();
}
// Un poste accepté (officer-pay.js) : sa réponse et l'issue, tirées des textes du poste, puis son nouveau contrat.
function postTalkAccepted(t,m,result,seed){
  const offer=officerPostCopy(t.post).offer||{},pay=postTalkCopy(t),appointed=result.appointed||{};
  // Cruxor, l'ancien intendant non combattant, reste comme mercenaire (campaign.js, enlistOldSteward).
  if(appointed.oldRetired&&typeof campaignRules==="function") campaignRules().enlistOldSteward?.(game.campaign);
  const issue=lieutenantFill(offer.outcome_accepted,m,{affinite:postAffinityText(appointed.affinityDelta)});
  t.lines.push({who:"merc",text:lieutenantFill(variantPhrase(offer.accepted||[],seed),m)},{who:"note",text:issue},
    {who:"note",text:lieutenantFill(pay.salary_note,m,postTerms(result))});
  t.mode="ended";
  tavernLog(issue,"gear");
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
  if(key==="negotiate"){ t.mode="negotiate"; renderLieutenantTalk(); ($("lieutenant-offer-salary")||$("sheet-offer-salary"))?.focus(); return; }
  const n=postTalkState(t,m);
  if(key==="accept"&&n) lieutenantOffer({salary:n.salary,share:n.share});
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
  $("lieutenant-talk-origin").textContent=MercenairesCampPosts.postName("lieutenant",m,"nom");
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
    const female=MercenairesRecruitDialogue.isFemale(target);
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
    const female=MercenairesRecruitDialogue.isFemale(r.target);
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
    // Le lien du Dortoir, ou une case libre des lieutenants (« pick » : le choix d'un lieutenant, tout de suite).
    const open=event.target.closest?.("[data-lieutenants-open]");
    if(open){ openLieutenantsWindow(open.dataset.lieutenantsOpen||"list"); return; }
    if(event.target.closest?.("[data-lieutenant-pick]")){ lieutenantsWindow.view="pick"; lieutenantsWindow.page=0; renderLieutenantsWindow(); return; }
    const turn=event.target.closest?.("[data-lieutenants-page]");
    if(turn){ lieutenantsWindow.page+=Number(turn.dataset.lieutenantsPage)||0; renderLieutenantsWindow(); return; }
    // Un clic hors de la fenêtre (sur le fond) la referme.
    if(event.target===lieutenantsDialog()){ lieutenantsDialog().close(); return; }
    const offer=event.target.closest?.("[data-lieutenant-offer]");
    if(offer){ if(lieutenantsDialog()?.open) lieutenantsDialog().close(); openLieutenantTalk(offer.dataset.lieutenantOffer); return; }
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
    lieutenantOffer(contractOfferValue(event.target));
  });
}

if(typeof document!=="undefined") initializeLieutenantUi();
