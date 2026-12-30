"use strict";

// Cabane du bûcheron (Idan, 2026-11-03), Guilde des mineurs et Palais des plaisirs (Idan, 2026-11-04), interface. Sur la carte du bâtiment (Ma
// Compagnie) : « Envoyer bûcheronner » / « Envoyer à la mine » ouvre la liste des membres disponibles ; la réponse passe par
// la boîte de dialogue des échanges : il accepte, ou il refuse et on peut relancer une fois (Intimider, Convaincre) ou
// laisser tomber. Puis « Bûcherons (2 / 3) » : chacun (« dès demain », « intimidé », « convaincu », ce qu'il rapporte),
// et « Retirer ». Le journal du matin dit le bois et la pierre de la journée (Idan, 2026-11-18).
// Règles : game-core/lumber.js, game-core/persuasion.js ; textes : lumber-dialogue.json, mine-dialogue.json,
// palace-dialogue.json, persuasion-dialogue.json.
const CAMP_WORKS={
  lumber:{rules:"lumberjacks",copy:"lumberDialogue"},
  mine:{rules:"miners",copy:"mineDialogue"},
  palace:{rules:"palaceWorkers",copy:"palaceDialogue"}
};
// Le bois ou la pierre d'une journée : la Cabane ou la Guilde, plus ses ouvriers d'aujourd'hui (lumber.js).
function resourceDaily(rules,state){
  return rules.hallOutput(state)+rules.working(state).reduce((sum,e)=>{
    const m=state.company.roster.find(x=>x.id===e.id);
    return sum+(m?rules.workerOutput(m):0);
  },0);
}
function campWorkRules(course){ return campaignRules()[CAMP_WORKS[course]?.rules]||null; }
function campWorkCopy(course){ return game.referenceData?.[CAMP_WORKS[course]?.copy]||{}; }

// La carte du bâtiment : le bouton, puis ceux qui y travaillent.
function campWorkHtml(c,course){
  const rules=c&&typeof campaignRules==="function"?campWorkRules(course):null;
  if(!rules||!(rules.slots(c)>0)) return "";
  const copy=campWorkCopy(course).panel||{},labels=game.referenceData?.persuasionDialogue?.labels||{},company=c.company;
  const entries=rules.entriesOf(c),slots=rules.slots(c);
  const members=[...company.roster].sort((a,b)=>(b.id===company.captainId)-(a.id===company.captainId));
  const picks=members.filter(m=>rules.canSend(c,m).ok).map(m=>`<button type="button" class="steward-pick" data-course="${course}" data-work-send="${esc(m.id)}" data-merc-hover="${esc(m.id)}">
      ${renderAvatar(m,{variant:"compact",kind:"portrait"})}<b>${esc(m.name)}</b><small></small></button>`).join("");
  const offer=picks?`<details class="steward-offer camp-work-offer camp-work-offer--${course}"><summary class="talk-offer-btn" data-bulle="${esc(copy.send_tip||"")}">${esc(copy.send||"")}</summary><div class="steward-picks">${picks}</div></details>`:"";
  const rows=entries.map(entry=>{
    const m=company.roster.find(x=>x.id===entry.id);
    if(!m) return "";
    const notes=[entry.startDay>c.day?copy.starting:"",entry.approach?studyFill(labels[entry.approach]||"",m):"",
      rules.workerOutput?String(copy.worker_output||"").replace("{n}",fmt(rules.workerOutput(m))):""].filter(Boolean);
    // Sa petite fiche, « Retirer » en bouton capitaine (Idan, 2026-12-04 ; merc-card-ui.js).
    const withdraw=`<button type="button" class="cap-btn" data-course="${course}" data-work-withdraw="${esc(m.id)}">${esc(copy.withdraw||"")}</button>`;
    return typeof renderMercTile==="function"?renderMercTile(m,{state:notes.length?{kind:"ready",label:notes.join(" · ")}:null,actions:withdraw})
      :`<div class="study-row"><strong>${esc(m.name)}</strong> ${esc(notes.join(" · "))} ${withdraw}</div>`;
  }).join("");
  // Bois ou pierre : ce que le bâtiment et ses ouvriers rapportent par jour.
  const output=rules.hallOutput
    ?`<p class="camp-work-output">${esc(String(copy.output||"").replace("{total}",fmt(resourceDaily(rules,c))))}</p>`:"";
  return output+offer+(rows?`<div class="study-list"><h4>${esc(copy.title||"")} (${fmt(entries.length)} / ${fmt(slots)})</h4><div class="merc-tiles">${rows}</div></div>`:"");
}
// Ceux qui travaillent au lieu, dans son parchemin (Idan, 2026-12-26 : le Palais, « proche du module les mercenaires
// présents (juste une variante) ») : le bouton et le parchemin ouvert à droite, comme « À l'entraînement »
// (camp-buildings-ui.js, presenceButton et presenceSheet) ; chacun avec ce que dit l'ancienne carte (dès demain,
// intimidé ou convaincu, ce qu'il rapporte). On l'y envoie et on l'en retire par le menu Discuter de sa fiche.
function campWorkPresence(c,code){
  const course=Object.keys(CAMP_WORKS).find(k=>campWorkRules(k)?.HALL===code),rules=course?campWorkRules(course):null;
  if(!c||!rules||!(rules.slots(c)>0)) return null;
  const copy=campWorkCopy(course).panel||{},labels=game.referenceData?.persuasionDialogue?.labels||{};
  // Sa propre clé (work:…) : la Cabane et la Guilde ont aussi « À l'entraînement » (Idan, 2026-12-30).
  const entries=rules.entriesOf(c),n=entries.length,nobody="Personne aujourd’hui",key="work:"+code;
  const cards=entries.map(entry=>{
    const m=c.company.roster.find(x=>x.id===entry.id);
    if(!m) return "";
    const notes=[entry.startDay>c.day?copy.starting:"",entry.approach&&typeof studyFill==="function"?studyFill(labels[entry.approach]||"",m):"",
      rules.workerOutput?String(copy.worker_output||"").replace("{n}",fmt(rules.workerOutput(m))):""].filter(Boolean);
    return presenceCard(m,{detail:notes.join(" · ")});
  }).filter(Boolean);
  return {html:presenceButton(key,copy.title||"",n?`${fmt(n)} mercenaire${n>1?"s":""}`:nobody),
    panneau:presenceSheet(key,{title:copy.title||"",places:{used:n,total:rules.slots(c)},cards,empty:nobody})};
}
if(typeof parcheminUi!=="undefined") parcheminUi.brique("ouvriers",({c,code,level})=>level?campWorkPresence(c,code):"");

function lumberHtml(c){ return campWorkHtml(c,"lumber"); }
function mineHtml(c){ return campWorkHtml(c,"mine"); }
function palaceHtml(c){ return campWorkHtml(c,"palace"); }

// La boîte de dialogue des échanges : la demande, sa réponse ; après un refus, Intimider, Convaincre ou laisser tomber.
const talkSay=(who,text,you)=>`<p class="talk-say talk-say--${you?"you":"merc"}"><b>${esc(who)}</b><span>« ${esc(text)} »</span></p>`;
function openCampWork(m,result,course){
  const copy=campWorkCopy(course).send||{};
  const reply=variantPhrase(copy[result.accepted?"accepted":"refused"]||[],`${m.id}|${game.campaign.day}|${course}`);
  const hall=campWorkRules(course)?.HALL;
  $("deal-talk-portrait").innerHTML=renderAvatar(m,{variant:"talk",kind:"portrait"});
  $("deal-talk-name").textContent=m.name;
  $("deal-talk-origin").textContent=(game.referenceData?.campBuildings?.rows||[]).find(r=>r.code===hall)?.nom||"";
  $("deal-talk-log").innerHTML=talkSay("Vous",studyFill(copy.proposal,m),true)
    +talkSay(MercenairesRecruitDialogue.firstName(m),studyFill(reply,m),false)
    +(result.accepted?`<p class="talk-note">${esc(studyFill(copy.outcome_accepted,m))}</p>`:"");
  persuasionAfter(result,"work",{member:m.id,course});
  // Dans la bulle de sa fiche complète (full-sheet-ui.js, ficheEchange), sinon la fenêtre des échanges.
  if(!(typeof ficheEchange==="function"&&ficheEchange(m))) $("deal-talk-dialog").showModal();
}
// Relancer après un refus : Intimider ou Convaincre (persuasion-ui.js).
function retryCampWorker(memberId,course,approach){
  const m=studyMember(memberId);
  if(!m) return;
  const result=campWorkRules(course).retry(game.campaign,m.id,approach);
  if(!result.ok){ tavernLog(result.reason,"warn"); return; }
  persuasionAppend(m,result,studyFill(campWorkCopy(course).send?.outcome_accepted,m),`${m.id}|${game.campaign.day}|${course}|${approach}`);
  saveGame();
  renderGame();
}

function sendCampWorker(memberId,course){
  const m=studyMember(memberId);
  if(!m) return;
  const result=campWorkRules(course).send(game.campaign,m.id);
  if(!result.ok){ tavernLog(result.reason,"warn"); return; }
  saveGame();
  renderGame();
  if(m.id===game.campaign.company.captainId){ tavernLog(campWorkCopy(course).panel?.captain||"","gear"); return; }
  openCampWork(m,result,course);
}
function withdrawCampWorker(memberId,course){
  const m=studyMember(memberId);
  const result=campWorkRules(course).withdraw(game.campaign,m?.id);
  if(!result.ok){ tavernLog(result.reason,"warn"); return; }
  tavernLog(String(campWorkCopy(course).panel?.withdrawn||"").replace("{nom}",m.name),"info");
  saveGame();
  renderGame();
}

// Journal du matin : le bois ou la pierre de la journée ; au Palais, l'or de la journée.
function logCampWork(report,course){
  const copy=campWorkCopy(course).log||{};
  if(report?.gold!=null){ if(report.workers.length) tavernLog(String(copy.earned||"").replace("{or}",fmt(report.gold)),"turn"); return; }
  if(!report?.total) return;
  const fromWorkers=report.total-report.hall;
  const line=fromWorkers?copy.produced:copy.produced_hall;
  tavernLog(String(line||"").replace("{total}",fmt(report.total)).replace("{batiment}",fmt(report.hall)).replace("{ouvriers}",fmt(fromWorkers)),"turn");
}

function initializeCampWork(){
  if(typeof registerPersuasion==="function") registerPersuasion("work",(approach,data)=>retryCampWorker(data.persuadeMember,data.persuadeCourse,approach));
  document.addEventListener("click",event=>{
    const send=event.target.closest?.("[data-work-send]");
    if(send){ sendCampWorker(send.dataset.workSend,send.dataset.course); return; }
    const withdraw=event.target.closest?.("[data-work-withdraw]");
    if(withdraw) withdrawCampWorker(withdraw.dataset.workWithdraw,withdraw.dataset.course);
  });
}

if(typeof document!=="undefined") initializeCampWork();
