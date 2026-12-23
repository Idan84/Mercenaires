"use strict";

// Renégociation salariale (Idan, 2026-11-04), interface. Le matin, un mercenaire qui a gagné une étoile vient réclamer : une
// ligne dans la notification du jour, puis la scène au début de la journée (après les déserteurs), qui bloque le jeu :
// Accepter, Négocier (comme avec le lieutenant), Refuser ; s'il rompt, la relance (Intimider, Convaincre) ou Laisser tomber.
// Règles : game-core/salary-review.js ; textes : data/reference/salary-review-dialogue.json.
function salaryReviewRules(){ return campaignRules().salaryReviewRules||null; }
function salaryCopy(){ return game.referenceData?.salaryReviewDialogue||{}; }
const salaryFemale=m=>String(m?.sex||"").trim().toLowerCase().startsWith("f");
const salaryFill=(text,m,vars={})=>MercenairesRecruitDialogue.fill(String(text||""),{prenom:MercenairesRecruitDialogue.firstName(m),nom:m?.name||"",...vars},salaryFemale(m));

// La notification du jour (day-news-ui.js) : une ligne par demande.
function salaryReviewNews(report){
  const news=salaryCopy().day_news||{};
  return (report?.requests||[]).map(r=>({tone:"alert",icon:"gold",talk:"salary:"+r.mercenary.id,text:salaryFill(news.request,r.mercenary),
    detail:salaryFill(news.detail,r.mercenary,{salaire:fmt(r.demand)}),faces:[r.mercenary]}));
}

function salaryTalkMember(){ return game.campaign?.company.roster.find(x=>x.id===game.salaryTalk?.id)||null; }
function openSalaryTalk(entry,resumed=false){
  const m=game.campaign.company.roster.find(x=>x.id===entry.id);
  if(!m) return;
  const scene=salaryCopy().scene||{},seed=`${m.id}|${entry.day}|salary`;
  const line=resumed?variantPhrase(scene.resume||[],seed):variantPhrase(scene.demand||[],seed);
  game.salaryTalk={id:m.id,mode:entry.broken?"broken":"choices",
    lines:[{who:"merc",text:salaryFill(line,m,{salaire:fmt(entry.salary),actuel:fmt(entry.current)})}]};
  // Sur sa fiche complète, dans la bulle (Idan, 2026-12-06 : « ça permet au joueur de voir qui est qui ») ; sinon sa fenêtre.
  if(typeof ficheScene==="function"&&ficheScene(m,"salary")) return;
  renderSalaryTalk();
  $("salary-dialog").showModal();
}
// La scène est-elle déjà ouverte, dans sa fenêtre ou dans la bulle de la fiche ?
function salaryTalkShown(){ return Boolean($("salary-dialog")?.open||typeof ficheSceneActive==="function"&&ficheSceneActive("salary")); }
function anyTalkScene(){ return typeof ficheSceneActive==="function"&&ficheSceneActive(); }
// Le premier qui attend (après les déserteurs ; au chargement, après la scène précédente), sauf ceux remis à plus tard
// (discussions-ui.js) ; les scènes d'avant passent d'abord, sauf remises à plus tard.
function checkSalaryReviews(){
  const dialog=$("salary-dialog");
  if(!game.campaign||!dialog||salaryTalkShown()||anyTalkScene()||typeof campaignRules!=="function") return;
  const later=key=>typeof talkPutOff==="function"&&talkPutOff(key);
  if($("desertion-dialog")?.open||campaignRules().desertionRules?.pending(game.campaign).some(e=>!later("desertion:"+e.id))) return;
  // Des mutins d'abord (mutiny-ui.js).
  if($("mutiny-dialog")?.open||(campaignRules().mutinyRules?.pending(game.campaign)&&!later("mutiny"))) return;
  // Puis l'usurier (usurer-ui.js).
  if($("usurer-dialog")?.open||(campaignRules().usurerRules?.pending(game.campaign)&&!later("usurer"))) return;
  const entry=salaryReviewRules()?.pending(game.campaign).find(e=>!later("salary:"+e.id));
  if(entry) openSalaryTalk(entry,game.salaryTalk?.id===entry.id||entry.rounds>0);
}

// Les choix du moment, en données (la bulle de la fiche) : {key,label}.
function salaryChoices(m,entry,mode){
  const scene=salaryCopy().scene||{},options=game.referenceData?.persuasionDialogue?.options||{};
  return mode==="ended"||!entry?[{key:"continue",label:scene.continue}]
    :mode==="broken"?[{key:"intimidate",label:options.intimidate},{key:"convince",label:options.convince},{key:"give_up",label:options.leave}]
    :[{key:"accept",label:salaryFill(scene.accept_terms,m,{salaire:fmt(entry.salary)})},{key:"negotiate",label:scene.negotiate},{key:"refuse",label:scene.refuse}];
}
// Dans la bulle de la fiche complète (full-sheet-ui.js, ficheScene) : ses répliques, ses choix, ou l'offre quand on négocie
// (le champ au cadre doré entre les flèches, comme à la Taverne).
function salaryBubble(){
  const t=game.salaryTalk,m=salaryTalkMember()||t?.mercenary;
  if(!t||!m) return null;
  const scene=salaryCopy().scene||{},entry=salaryReviewRules()?.pendingOf(game.campaign,m.id);
  const offre=t.mode==="negotiate"&&entry?{libelle:scene.salary_label,valeur:entry.salary,plancher:entry.current,proposer:scene.submit,
    retour:scene.back,cle:"offer",cleRetour:"back"}:null;
  return {m,lignes:t.lines,choix:salaryChoices(m,entry,t.mode).map(o=>({cle:o.key,libelle:o.label||""})),offre};
}
function salaryChoicesHtml(m,entry,mode){
  const scene=salaryCopy().scene||{};
  if(mode==="negotiate"&&entry) return `<form id="salary-offer" class="talk-offer">
      <label>${esc(scene.salary_label||"")}<span><input id="salary-offer-salary" type="number" min="${entry.current}" value="${entry.salary}"> PO</span></label>
      <button type="submit" class="talk-offer-btn">${esc(scene.submit||"")}</button>
      <button type="button" class="talk-offer-back" data-salary-talk="back">${esc(scene.back||"")}</button>
    </form>`;
  const choices=salaryChoices(m,entry,mode);
  return `<ol class="talk-options">${choices.map(o=>`<li><button type="button" data-salary-talk="${o.key}">${esc(o.label||"")}</button></li>`).join("")}</ol>`;
}
function renderSalaryTalk(){
  const t=game.salaryTalk,m=salaryTalkMember()||t?.mercenary;
  if(!t||!m) return;
  if(typeof ficheSceneActive==="function"&&ficheSceneActive("salary")){ ficheSceneRendre(); return; }
  const first=MercenairesRecruitDialogue.firstName(m);
  $("salary-portrait").innerHTML=renderAvatar(m,{variant:"talk",kind:"portrait"});
  $("salary-name").textContent=m.name;
  $("salary-origin").textContent=salaryCopy().scene?.origin||"";
  const log=$("salary-log");
  log.innerHTML=t.lines.map(line=>line.who==="note"
    ?`<p class="talk-note">${esc(line.text)}</p>`
    :`<p class="talk-say talk-say--${line.who}"><b>${line.who==="you"?"Vous":esc(first)}</b><span>« ${esc(line.text)} »</span></p>`).join("");
  log.scrollTop=log.scrollHeight;
  $("salary-choices").innerHTML=salaryChoicesHtml(m,salaryReviewRules()?.pendingOf(game.campaign,m.id),t.mode);
}

// L'issue : la note, le journal ; puis « Continuer ».
function salaryEnded(t,m,result){
  const scene=salaryCopy().scene||{},log=salaryCopy().log||{},raised=result.salary>result.from;
  t.lines.push({who:"note",text:salaryFill(raised?scene.outcome?.raise:scene.outcome?.kept,m,{salaire:fmt(result.salary)})});
  if(typeof CampJournal!=="undefined") CampJournal.answer("salary:"+m.id,salaryFill(raised?log.raise:log.kept,m,{salaire:fmt(result.salary)}));
  tavernLog(salaryFill(raised?log.raise:log.kept,m,{salaire:fmt(result.salary)}),raised?"gear":"bad");
  t.mode="ended";
  t.mercenary=m;
}
function salaryTalkChoice(key,amount){
  const t=game.salaryTalk,m=salaryTalkMember();
  if(!t) return;
  if(key==="continue"){
    // Dans la bulle : réglée, la discussion rejoint son historique ; la bulle remonte.
    if(typeof ficheSceneFin==="function") ficheSceneFin("salary",salaryTalkMember()||t.mercenary,t.lines,t.mode==="ended");
    game.salaryTalk=null;
    $("salary-dialog").close();
    renderGame();
    return;
  }
  if(!m) return;
  const rules=salaryReviewRules(),c=game.campaign,scene=salaryCopy().scene||{},you=scene.you||{},merc=scene.merc||{};
  const seed=`${m.id}|${c.day}|${t.lines.length}`,say=(who,text,vars={})=>t.lines.push({who,text:salaryFill(text,m,vars)});
  if(key==="back"){ t.mode="choices"; renderSalaryTalk(); return; }
  if(key==="negotiate"){ t.mode="negotiate"; renderSalaryTalk(); ($("salary-offer-salary")||$("sheet-offer-montant"))?.focus(); return; }
  if(key==="accept"){
    const salary=rules.pendingOf(c,m.id)?.salary;
    const result=rules.accept(c,m.id);
    if(!result.ok){ tavernLog(result.reason,"warn"); return; }
    say("you",you.accept,{salaire:fmt(salary)});
    say("merc",variantPhrase(result.affinityDelta>0?merc.granted:merc.accepted,seed));
    salaryEnded(t,m,result);
  }else if(key==="refuse"){
    const result=rules.refuse(c,m.id);
    if(!result.ok){ tavernLog(result.reason,"warn"); return; }
    say("you",variantPhrase(you.refuse,seed));
    say("merc",variantPhrase(merc.vexed,seed));
    salaryEnded(t,m,result);
  }else if(key==="offer"){
    say("you",you.offer,{salaire:fmt(amount)});
    const result=rules.offer(c,m.id,amount);
    t.mode="choices";
    if(result.outcome==="invalid"){
      const floor=result.reason==="below"?merc.floor_below:result.reason==="refused"?merc.floor_refused:null;
      if(floor) say("merc",floor,{salaire:fmt(result.floor)}); else t.lines.push({who:"note",text:result.reason||""});
    }else if(result.outcome==="counter") say("merc",variantPhrase(merc.counter,seed),{salaire:fmt(result.counter)});
    else if(result.outcome==="broken"){
      say("merc",variantPhrase(merc.broken,seed));
      say("note",scene.outcome?.broken);
      t.mode="broken";
    }else if(result.ok){
      say("merc",variantPhrase(result.affinityDelta>0?merc.granted:merc.accepted,seed));
      salaryEnded(t,m,result);
    }
  }else if(key==="intimidate"||key==="convince"){
    const result=rules.retry(c,m.id,key);
    if(!result.ok){ tavernLog(result.reason,"warn"); return; }
    say("you",variantPhrase(you[key],seed));
    say("merc",variantPhrase(merc.retry?.[result.accepted?"accepted":"refused"],seed));
    salaryEnded(t,m,result);
  }else if(key==="give_up"){
    const result=rules.giveUp(c,m.id);
    if(!result.ok){ tavernLog(result.reason,"warn"); return; }
    salaryEnded(t,m,result);
  }else return;
  saveGame();
  renderSalaryTalk();
}

function initializeSalaryReview(){
  document.addEventListener("click",event=>{
    const button=event.target.closest?.("[data-salary-talk]");
    if(button) salaryTalkChoice(button.dataset.salaryTalk);
  });
  document.addEventListener("submit",event=>{
    if(event.target?.id!=="salary-offer") return;
    event.preventDefault();
    salaryTalkChoice("offer",Number(document.getElementById("salary-offer-salary").value));
  });
}

if(typeof document!=="undefined") initializeSalaryReview();
