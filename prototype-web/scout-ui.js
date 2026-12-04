"use strict";

// L'éclaireur (Idan, 2026-12-04 : « On envoi l'éclaireur. On ne voit pas encore la carte, on a un message qui dit que vous
// mangez au coin du feu... Et on fait patienter 10 secondes le joueur. Marcel revient (ou pas) et raconte. "Ils sont 4
// orcs sauvages...". La on décide d'y aller ou non » ; « sans pouvoir passer » ; « fond sombre ok » ; textes validés,
// data/reference/scout-dialogue.json ; le récit : game-core/scout-report.js). Le combat est déjà joué en coulisse
// (mission.js, resolveMissionScouting) ; cette fenêtre le raconte, puis « Y aller » (goAfterScouting) ou « Rebrousser
// chemin » (retreatMissionExpedition). Parti seul et capturé : « Continuer », la mission est perdue.
const SCOUT_WAIT={total:10000,second:5000};
let scoutRulesCache=null;
function scoutRules(){
  if(!scoutRulesCache&&game.referenceData&&typeof MercenairesScoutReport!=="undefined")
    scoutRulesCache=MercenairesScoutReport.createScoutReportRules({reference:game.referenceData});
  return scoutRulesCache;
}
const scoutSequence={timers:[],scouting:null};
function clearScoutTimers(){ for(const t of scoutSequence.timers) clearTimeout(t); scoutSequence.timers=[]; }

function openScoutSequence(scout,scouting,{beast=null}={}){
  const dialog=$("scout-dialog"),rules=scoutRules();
  if(!dialog||!rules){ goAfterScouting(scouting); return; }
  clearScoutTimers();
  scoutSequence.scouting=scouting;
  const text=rules.sequence(scout,{captured:scouting.captured,seen:scouting.spotted.map(u=>u.character),beast});
  const copy=rules.copy;
  $("scout-wait").textContent=text.wait[0];
  $("scout-wait-2").textContent=text.wait[1];
  $("scout-wait-2").hidden=true;
  $("scout-report").hidden=true;
  $("scout-choices").hidden=true;
  $("scout-portrait").innerHTML="";
  $("scout-words").innerHTML="";
  dialog.classList.remove("is-told");
  if(!dialog.open) dialog.showModal();
  scoutSequence.timers.push(setTimeout(()=>{ $("scout-wait-2").hidden=false; },SCOUT_WAIT.second));
  scoutSequence.timers.push(setTimeout(()=>{
    // Revenu : son portrait et son récit ; capturé : son absence.
    const lines=scouting.captured?text.lost:text.report;
    if(!scouting.captured&&typeof renderAvatar==="function") $("scout-portrait").innerHTML=renderAvatar(scout,{variant:"detail",kind:"portrait"});
    $("scout-portrait").hidden=Boolean(scouting.captured);
    $("scout-words").innerHTML=lines.filter(Boolean).map(line=>scouting.captured?`<p class="scout-told">${esc(line)}</p>`:`<p class="scout-said">« ${esc(line)} »</p>`).join("");
    $("scout-report").hidden=false;
    // Parti seul et capturé : plus personne pour se battre.
    const alone=scouting.captured&&typeof livingMissionUnits==="function"&&!livingMissionUnits("player").length;
    $("scout-choices").innerHTML=alone
      ?`<button type="button" class="cap-btn" data-scout-choice="go">${esc(copy.continuer||"Continuer")}</button>`
      :`<button type="button" class="cap-btn scout-go" data-scout-choice="go">${esc(copy.y_aller||"Y aller")}</button>`
        +`<button type="button" class="cap-btn" data-scout-choice="back">${esc(copy.rebrousser||"Rebrousser chemin")}</button>`;
    $("scout-choices").hidden=false;
    dialog.classList.add("is-told");
  },SCOUT_WAIT.total));
}
function scoutChoice(key){
  const scouting=scoutSequence.scouting;
  clearScoutTimers();
  scoutSequence.scouting=null;
  $("scout-dialog").close();
  if(key==="back") retreatMissionExpedition();
  else goAfterScouting(scouting);
}
function initializeScoutUi(){
  const dialog=$("scout-dialog");
  if(!dialog) return;
  // Ni Échap ni clic à côté : on attend son retour, puis on décide.
  dialog.addEventListener("cancel",event=>event.preventDefault());
  dialog.addEventListener("click",event=>{
    const choice=event.target.closest("[data-scout-choice]");
    if(choice) scoutChoice(choice.dataset.scoutChoice);
  });
}
if(typeof document!=="undefined") initializeScoutUi();
