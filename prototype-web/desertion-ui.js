"use strict";

// Désertion (Idan, 2026-11-04), interface. Le journal du matin : celui qui a filé (l'intendant le signale), celui que la
// Vigie a repéré. La scène, au début de la journée (et au chargement d'une partie), une par repéré : Intimider,
// Convaincre (une tentative), le défier en combat singulier, le laisser partir. Au début (2026-11-04), on ne pouvait rien
// faire d'autre avant de l'avoir réglée ; depuis le 14 novembre, on peut la remettre à plus tard (discussions-ui.js) :
// le jour suivant, lui, attend toujours.
// Règles : game-core/desertion.js ; textes : data/reference/desertion-dialogue.json.
function desertionRules(){ return campaignRules().desertionRules||null; }
function desertionCopy(){ return game.referenceData?.desertionDialogue||{}; }
const desertionFemale=m=>String(m?.sex||"").trim().toLowerCase().startsWith("f");
const desertionFill=(text,m,vars={})=>MercenairesRecruitDialogue.fill(String(text||""),{prenom:MercenairesRecruitDialogue.firstName(m),nom:m?.name||"",...vars},desertionFemale(m));

// Le journal du matin.
function logDesertion(report){
  if(!report) return;
  const log=desertionCopy().log||{},company=game.campaign?.company;
  // L'intendant (un mercenaire, ou Cruxor, l'ancien) signale les déserteurs.
  const steward=game.campaign&&typeof stewardRules==="function"?stewardRules().personOf(game.campaign):company?.roster.find(m=>m.id===company.intendantId);
  for(const f of report.fled||[]) tavernLog(steward?desertionFill(log.steward,f.mercenary,{intendant:steward.name}):desertionFill(log.vanished,f.mercenary),"bad");
  for(const s of report.spotted||[]) tavernLog(desertionFill(log.spotted,s.mercenary),"warn");
}

// La notification du jour (day-news-ui.js) : des lignes urgentes.
function desertionNews(report){
  const news=desertionCopy().day_news||{},company=game.campaign?.company;
  const steward=game.campaign&&typeof stewardRules==="function"?Boolean(stewardRules().personOf(game.campaign)):company?.roster.some(m=>m.id===company.intendantId);
  return [...(report?.fled||[]).map(f=>({tone:"alert",icon:"alert",text:desertionFill(news.fled,f.mercenary),detail:steward?news.fled_steward:news.fled_alone,faces:[f.mercenary]})),
    ...(report?.spotted||[]).map(s=>({tone:"alert",icon:"alert",talk:"desertion:"+s.mercenary.id,text:desertionFill(news.spotted,s.mercenary),detail:news.spotted_detail,faces:[s.mercenary]}))];
}

// Les choix de la scène ; une fois réglée : « Continuer ». Le défier (le vrai duel, Défi du capitaine, étape 3 ; Idan,
// 2026-11-09) : grisé, avec la raison, si l'un des deux ne peut pas se battre aujourd'hui (blessé, fatigué). Dans la bulle de
// la fiche complète, pas de bouton grisé (Idan, 2026-12-06 : « Simplement les options ») : il disparaît.
function desertionChoices(m,entry){
  const options=desertionCopy().scene?.options||{};
  const keys=!entry?["continue"]:entry.attempted?["duel","let_go"]:["intimidate","convince","duel","let_go"];
  const duel=key=>key==="duel"&&game.campaign&&typeof campaignRules==="function"&&campaignRules().canChallenge?campaignRules().canChallenge(game.campaign,m.id):{ok:true};
  return keys.map(key=>{ const check=duel(key); return {key,label:desertionFill(options[key],m),ok:check.ok,reason:check.reason||""}; });
}
function desertionChoicesHtml(m,entry){
  return `<ol class="talk-options">${desertionChoices(m,entry).map(o=>
    `<li><button type="button" data-desertion="${o.key}" data-desertion-member="${esc(m.id)}"${o.ok?"":` disabled data-bulle="${esc(o.reason)}"`}>${esc(o.label)}</button></li>`).join("")}</ol>`;
}
// La scène : ses répliques (lines, {who,text}) et sa demande en cours (entry) ; sa fenêtre, ou la bulle de sa fiche complète
// (Idan, 2026-12-06 : « ça permet au joueur de voir qui est qui »).
function openDesertionScene(entry){
  const m=game.campaign.company.roster.find(x=>x.id===entry.id);
  if(!m) return;
  const scene=desertionCopy().scene||{},seed=`${m.id}|${entry.day}|desertion`;
  game.desertionScene={id:m.id,mercenary:m,entry,lines:[{who:"note",text:desertionFill(variantPhrase(scene.spotted||[],seed),m)},
    {who:"merc",text:desertionFill(variantPhrase(scene.says||[],seed),m)}]};
  if(typeof ficheScene==="function"&&ficheScene(m,"desertion")) return;
  $("desertion-portrait").innerHTML=renderAvatar(m,{variant:"talk",kind:"portrait"});
  $("desertion-name").textContent=m.name;
  $("desertion-origin").textContent=scene.origin||"";
  renderDesertionScene();
  $("desertion-dialog").showModal();
}
function desertionShown(){ return Boolean($("desertion-dialog")?.open||typeof ficheSceneActive==="function"&&ficheSceneActive("desertion")); }
function renderDesertionScene(){
  const t=game.desertionScene,m=t?.mercenary;
  if(!t||!m) return;
  if(typeof ficheSceneActive==="function"&&ficheSceneActive("desertion")){ ficheSceneRendre(); return; }
  const first=MercenairesRecruitDialogue.firstName(m);
  $("desertion-log").innerHTML=t.lines.map(line=>line.who==="note"?`<p class="talk-note">${esc(line.text)}</p>`
    :`<p class="talk-say talk-say--${line.who}"><b>${line.who==="you"?"Vous":esc(first)}</b><span>« ${esc(line.text)} »</span></p>`).join("");
  $("desertion-choices").innerHTML=desertionChoicesHtml(m,t.entry);
}
// Dans la bulle (full-sheet-ui.js, ficheScene) : ses répliques et les choix possibles.
function desertionBubble(){
  const t=game.desertionScene,m=t?.mercenary;
  if(!t||!m) return null;
  return {m,lignes:t.lines,choix:desertionChoices(m,t.entry).filter(o=>o.ok).map(o=>({cle:o.key,libelle:o.label}))};
}
// Le premier repéré qui attend (après le passage au jour suivant, au chargement, après la scène précédente), sauf ceux
// remis à plus tard (discussions-ui.js) ; pas pendant une autre scène de la bulle.
function checkDesertions(){
  const dialog=$("desertion-dialog");
  if(!game.campaign||!dialog||desertionShown()||typeof campaignRules!=="function") return;
  if(typeof ficheSceneActive==="function"&&ficheSceneActive()) return;
  const later=key=>typeof talkPutOff==="function"&&talkPutOff(key);
  const entry=desertionRules()?.pending(game.campaign).find(e=>!later("desertion:"+e.id));
  if(entry) openDesertionScene(entry);
}

function desertionChoice(key,memberId){
  if(key==="continue"){
    const t=game.desertionScene;
    // Dans la bulle : réglée, la scène rejoint l'historique de ses discussions ; la bulle remonte.
    if(t&&typeof ficheSceneFin==="function") ficheSceneFin("desertion",t.mercenary,t.lines,!t.entry);
    game.desertionScene=null;
    $("desertion-dialog").close();
    renderGame();
    return;
  }
  const t=game.desertionScene,m=t?.mercenary;
  if(!m||String(m.id)!==String(memberId)) return;
  const rules=desertionRules(),c=game.campaign,scene=desertionCopy().scene||{},log=desertionCopy().log||{};
  const seed=`${m.id}|${c.day}|${key}`;
  const you=lines=>({who:"you",text:desertionFill(variantPhrase(lines||[],seed),m)});
  const note=text=>({who:"note",text:desertionFill(text,m)});
  if(key==="intimidate"||key==="convince"){
    const result=rules.persuade(c,m.id,key);
    if(!result.ok){ tavernLog(result.reason,"warn"); return; }
    const reply=variantPhrase(scene.reply?.[key]?.[result.accepted?"accepted":"refused"]||[],seed);
    t.lines.push(you(scene.captain?.[key]),{who:"merc",text:desertionFill(reply,m)},note(scene.outcome?.[result.accepted?"stayed":"refused"]));
    if(result.accepted) tavernLog(desertionFill(log.stayed,m),"info");
    t.entry=result.accepted?null:rules.pendingOf(c,m.id);
  }else if(key==="duel"){
    // Le vrai duel (mission.js) ; son issue (desertion.js, duelOutcome) s'applique à la fin du combat. Depuis la bulle, la
    // scène rejoint l'historique et la fiche se ferme.
    const bulle=typeof ficheSceneActive==="function"&&ficheSceneActive("desertion");
    const line=desertionFill(variantPhrase(scene.captain?.duel||[],seed),m);
    game.desertionScene=null;
    if(typeof challengeDeserter==="function"&&challengeDeserter(m.id)){
      if(bulle){ ficheSceneFin("desertion",m,[...t.lines,{who:"you",text:line}],true); $("character-dialog")?.close?.(); }
      if(line&&typeof missionLog==="function") missionLog(`${c.company.roster.find(x=>x.id===c.company.captainId)?.name||"Le capitaine"} : « ${line} »`,"turn");
    }else game.desertionScene=t;
    return;
  }else if(key==="let_go"){
    const result=rules.letGo(c,m.id);
    if(!result.ok){ tavernLog(result.reason,"warn"); return; }
    t.lines.push(you(scene.captain?.[key]),note(scene.outcome?.[key]));
    t.entry=null;
    tavernLog(desertionFill(log[key],m),"bad");
  }else return;
  if(!t.entry&&typeof CampJournal!=="undefined") CampJournal.answer("desertion:"+m.id,desertionFill(key==="let_go"?log.let_go:log.stayed,m));
  renderDesertionScene();
  saveGame();
}

function initializeDesertion(){
  document.addEventListener("click",event=>{
    const button=event.target.closest?.("[data-desertion]");
    if(button) desertionChoice(button.dataset.desertion,button.dataset.desertionMember);
  });
}

if(typeof document!=="undefined") initializeDesertion();
