"use strict";

// Intendant, interface (Idan, 2026-10-24) : à l'Intendance, sans intendant, on nomme un mercenaire
// (il accepte toujours, Idan, 2026-12-01) ; avec un intendant, on lui parle : évaluer un candidat de la Taverne, ou lui
// retirer le poste. Sa réponse à la nomination passe par la boîte de dialogue des échanges (portrait, réplique, issue,
// Partir). Règles : game-core/steward.js ; textes : data/reference/steward-dialogue.json.
// Cruxor Limortel, l'ancien intendant (Idan, 2026-11-12 ; game-core/old-steward.js, data/reference/old-steward.json) :
// là par défaut ; sa carte, « Lui parler » (il glisse en fin de phrase qu'il aimerait partir), et « Nommer un intendant »
// pour le remplacer ; il fait ses adieux dès qu'un mercenaire accepte.
let stewardRulesCache=null;
function stewardRules(){
  if(!stewardRulesCache&&game.referenceData) stewardRulesCache=MercenairesSteward.createStewardRules({reference:game.referenceData});
  return stewardRulesCache;
}
function stewardCopy(){ return game.referenceData?.stewardDialogue||{}; }
function currentSteward(){ return game.campaign?stewardRules().personOf(game.campaign):null; }
const isOldSteward=m=>Boolean(m?.npc);
function oldStewardCopy(){ return game.referenceData?.oldSteward||{}; }
// Son portrait : l'image d'Idan quand elle sera là, ses initiales en attendant.
function oldStewardPortrait(m,variant){
  const initials=String(m.name||"").split(/\s+/).map(w=>w[0]||"").join("").slice(0,2).toUpperCase();
  return m.portrait
    ?`<img class="old-steward-portrait old-steward-portrait--${variant}" src="${esc(m.portrait)}" alt="${esc(m.name)}">`
    :`<span class="old-steward-portrait old-steward-portrait--${variant}" role="img" aria-label="${esc(m.name)}">${esc(initials)}</span>`;
}
const stewardPortrait=(m,variant)=>isOldSteward(m)?oldStewardPortrait(m,variant):renderAvatar(m,{variant,kind:"portrait"});
// Ses adieux, quand un mercenaire accepte le poste.
function oldStewardFarewell(newSteward){
  const old=oldStewardCopy(),line=variantPhrase(old.talk?.farewell||[],`${game.campaign.day}|farewell`);
  if(typeof tavernLog==="function") tavernLog(`${old.nom||"Cruxor Limortel"} quitte l’Intendance et reste dans la compagnie, comme mercenaire.`,"info");
  return `<p class="talk-say talk-say--merc"><b>${esc(old.nom||"Cruxor Limortel")}</b><span>« ${esc(stewardFill(line,newSteward,{intendant:MercenairesRecruitDialogue.firstName(newSteward)}))} »</span></p>`;
}
function stewardFill(text,m,vars={}){ return MercenairesRecruitDialogue.fillFor(m,text,vars); }
function stewardDays(n){ return `${fmt(n)} jour${n>1?"s":""}`; }
// L'affinité gagnée ou perdue à une nomination ou un poste retiré (« +10 », « −10 ») : pour tous les postes.
function postAffinityText(n){ return (n>0?"+":n<0?"−":"")+fmt(Math.abs(Number(n)||0)); }

// En haut de l'Intendance, compact (Idan, 2026-10-31 : l'essentiel au premier coup d'œil, le reste au survol) : son
// portrait, son nom, « Lui parler » ; sa compétence et son ancienneté au survol (« Retaguer la compagnie » est retiré, Idan,
// 2026-11-22 : les tags sont calculés à chaque fois, doc 20 §12). Sans intendant : « Nommer un intendant » ouvre la liste
// des mercenaires.
// Le panneau à remplir peut être donné (Idan, 2026-12-01).
function stewardSkill(m){return Number(m.skills?.camp?.Intendance)||0;}
// Les candidats : la règle du poste (canOffer, camp-posts.js), la même que Discuter → Proposer un poste (Idan, 2026-12-27 :
// « On peut toujours nommer. Meme en mission. ») ; la recrue du jour reste, grisée (arrival).
function stewardCandidates(c){
  const rules=stewardRules();
  return c.company.roster.filter(m=>{ const r=rules.canOffer(c,m); return r.ok||r.arrival; })
    .sort((a,b)=>stewardSkill(b)-stewardSkill(a));
}
function renderStewardPanel(panel=$("steward-panel")){
  if(!panel||!game.campaign) return;
  const copy=stewardCopy().panel||{},steward=currentSteward();
  // Les mercenaires à qui proposer le poste : sans intendant, ou pour remplacer Cruxor.
  // En tête de l'Intendance, la petite carte d'avant ; dans Ma Compagnie, sa petite fiche (Idan, 2026-12-04).
  const compact=panel===$("steward-panel")||typeof renderPostHolder!=="function";
  const appoint=()=>stewardCandidates(game.campaign).length?
    `<button type="button" class="cap-btn" data-post-picker="steward" data-bulle="${esc(copy.appoint_tip||"")}">${esc(copy.appoint||"")}</button>`:"";
  // À l'Intendance, la carte du directeur (merc-card-ui.js), comme au Dispensaire et à l'École ; l'icône ouvre sa discussion.
  const card=typeof renderDirectorCard==="function"&&panel===$("steward-panel");
  if(steward&&isOldSteward(steward)){
    const old=oldStewardCopy();
    const detail=String(old.panel?.detail||"").replace("{intendance}",fmt(Number(steward.skills?.camp?.Intendance)||0));
    if(card){
      // Sans « Nommer un intendant » (Idan, 2026-12-26) : on le remplace en proposant le poste depuis une fiche.
      panel.innerHTML=renderDirectorCard({holder:steward,title:postNoun("steward",steward),avatar:oldStewardPortrait(steward,"compact"),
        talk:"data-steward-talk",detail});
      return;
    }
    panel.innerHTML=`<div class="steward-card" data-bulle="${esc(detail)}">
      <button type="button" class="steward-face" data-steward-talk aria-label="${esc(copy.talk)}">${oldStewardPortrait(steward,"compact")}</button>
      <div class="steward-info"><small>${esc(MercenairesCampPosts.postName("steward",steward,"titre"))}</small><strong>${esc(steward.name)}</strong></div>
      <button type="button" class="talk-offer-btn" data-steward-talk>${esc(copy.talk||"")}</button>
    </div>${appoint()}`;
    return;
  }
  if(steward){
    const skill=Math.round(Number(steward.skills?.camp?.Intendance)||0),days=stewardRules().daysAsSteward(game.campaign);
    const detail=`Intendance ${fmt(skill)} · ${stewardFill(days?copy.since:copy.since_today,steward,{jours:stewardDays(days)})}`;
    if(!compact){
      panel.innerHTML=renderPostHolder(steward,{title:MercenairesCampPosts.postName("steward",steward,"titre"),detail,action:`<button type="button" class="talk-offer-btn" data-steward-talk>${esc(copy.talk||"")}</button>`});
      return;
    }
    if(card){
      panel.innerHTML=renderDirectorCard({holder:steward,title:postNoun("steward",steward),talk:"data-steward-talk",detail});
      return;
    }
    panel.innerHTML=`<div class="steward-card" data-bulle="${esc(detail)}">
      <button type="button" class="steward-face" data-character-id="${esc(steward.id)}" data-merc-hover="${esc(steward.id)}" aria-label="Voir la fiche de ${esc(steward.name)}">${renderAvatar(steward,{variant:"compact",kind:"portrait"})}</button>
      <div class="steward-info"><small>${esc(MercenairesCampPosts.postName("steward",steward,"titre"))}</small><strong>${esc(steward.name)}</strong></div>
      <button type="button" class="talk-offer-btn" data-steward-talk>${esc(copy.talk||"")}</button>
    </div>`;
    return;
  }
  if(card){
    panel.innerHTML=renderDirectorCard({title:postNoun("steward"),offer:'data-post-picker="steward"',
      disabled:!stewardCandidates(game.campaign).length});
    return;
  }
  panel.innerHTML=(panel===$("steward-panel")?'<p class="qm-vacant">Poste vacant</p>':"")+appoint();
}

// Sa réponse à la nomination, dans la boîte de dialogue des échanges : il accepte toujours (Idan, 2026-12-01).
function openStewardAnswer(m,result){
  const copy=stewardCopy().offer||{};
  const reply=variantPhrase(copy.accepted||[],`${m.id}|${game.campaign.day}|offer`);
  const first=MercenairesRecruitDialogue.firstName(m);
  $("deal-talk-portrait").innerHTML=renderAvatar(m,{variant:"talk",kind:"portrait"});
  $("deal-talk-name").textContent=m.name;
  $("deal-talk-origin").textContent="Intendance";
  $("deal-talk-log").innerHTML=`<p class="talk-say talk-say--you"><b>Vous</b><span>« ${esc(copy.proposal||"")} »</span></p>
    <p class="talk-say talk-say--merc"><b>${esc(first)}</b><span>« ${esc(stewardFill(reply,m))} »</span></p>
    <p class="talk-note">${esc(stewardFill(copy.outcome_accepted,m,{affinite:postAffinityText(result.affinityDelta)}))}</p>
    ${result.oldRetired?oldStewardFarewell(m):""}`;
  $("deal-talk-choices").innerHTML=`<ol class="talk-options"><li><button type="button" data-deal-leave>Partir</button></li></ol>`;
  // Dans la bulle de sa fiche complète (full-sheet-ui.js, ficheEchange), sinon la fenêtre des échanges.
  if(!(typeof ficheEchange==="function"&&ficheEchange(m))) $("deal-talk-dialog").showModal();
}

function offerStewardship(id){
  const m=game.campaign?.company.roster.find(x=>String(x.id)===String(id));
  if(!m) return;
  if(typeof closeQuartermaster==="function")closeQuartermaster();
  // Il renégocie son salaire (lieutenant-ui.js, openPostTalk) ; un salaire fixe (Cruxor) : nommé tout de suite.
  const talk=openPostTalk(m.id,"steward");
  if(!talk.fixed) return;
  const result=talk.result;
  if(!result?.ok) return;
  // Cruxor quitte le poste et reste comme mercenaire (Idan, 2026-12-24 ; campaign.js, enlistOldSteward).
  if(result.oldRetired&&typeof campaignRules==="function") result.oldMember=campaignRules().enlistOldSteward?.(game.campaign)||null;
  saveGame();
  renderGame();
  if(typeof closeQuartermaster==="function")closeQuartermaster();
  openStewardAnswer(m,result);
}

// Parler à l'intendant : comme au tavernier (qui ? quoi ? quelle caractéristique ?), mais gratuit et chiffré.
function stewardTalkOptions(t){
  const old=isOldSteward(currentSteward());
  const talk=(old?oldStewardCopy().talk:stewardCopy().talk)||{},o=talk.options||{};
  const back={key:"back",label:o.back};
  if(t.view==="who") return [...(game.campaign?.tavern.candidates||[]).map(c=>({key:"who",arg:c.mercenary.id,label:MercenairesRecruitDialogue.firstName(c.mercenary)})),back];
  if(t.view==="what") return [...(recruitDialogue().keeper.groups||[]).map(g=>({key:"group",arg:g.groupe,label:g.label})),back];
  if(t.view==="stats") return [...adviceStats(t.group).map(name=>({key:"stat",arg:name,label:name})),back];
  // Cruxor n'a pas de terrain à retrouver : « Vous comptez rester encore longtemps ? ».
  if(t.view==="debts") return [...debtDialogue(game.campaign).options,back];
  // Le conseil de construction (plus bas, openConstructionAdviceTalk) : les quatre listes, puis sa réponse.
  if(t.view==="construction") return [...CONSTRUCTION_ADVICE_LISTS.map(list=>({key:"advise",arg:list,label:adviceCopy("choice_"+list)})),
    {key:"leave",label:o.leave}];
  if(t.view==="construction_answer") return [...(t.advice?.code?[{key:"advice_show",label:adviceCopy("show")}]:[]),
    {key:"advice_other",label:adviceCopy("other")},{key:"leave",label:o.leave}];
  const options=(old?["evaluate","stay","leave"]:["evaluate","recall","leave"]).map(key=>({key,label:o[key]}));
  return [{key:"debts",label:debtCopy().panel.question},...options];
}
function renderStewardTalk(){
  const t=game.stewardTalk,steward=currentSteward();
  if(!t||!steward) return;
  $("steward-talk-portrait").innerHTML=stewardPortrait(steward,"talk");
  $("steward-talk-name").textContent=steward.name;
  if(t.view==="debts") t.line=debtDialogue(game.campaign).line;
  $("steward-talk-line").textContent=`« ${stewardFill(t.line,steward)} »`;
  const options=stewardTalkOptions(t);
  const pages=Math.ceil(options.length/6);
  t.page=Math.min(t.page||0,pages-1);
  const start=t.page*6;
  $("steward-talk-options").innerHTML=options.slice(start,start+6).map((o,i)=>
    `<li><button type="button" data-steward-choice="${o.key}"${o.arg!=null?` data-arg="${esc(String(o.arg))}"`:""}${o.disabled?" disabled":""} data-bulle="${esc(o.detail||o.label)}">
     <span class="talk-num" aria-hidden="true">${i+1}</span><span class="talk-choice">${esc(o.label)}</span></button></li>`).join("");
  $("steward-pages").innerHTML=campPages(t.page,pages,'data-steward-choice="prev"','data-steward-choice="next"');
  t.pages=pages;
}
// Ouverte si on peut lui parler : la règle du bouton Discuter de sa fiche (full-sheet-ui.js, ficheParlable ; Idan,
// 2026-12-27). true si elle s'ouvre.
function openStewardTalk(){
  const steward=currentSteward();
  if(!steward||(typeof ficheParlable==="function"&&!ficheParlable(steward).ok)) return false;
  // Cruxor : son bonjour, et en fin de phrase, sa retraite (« il veut partir, mais il n'ose pas de lui-même »).
  const old=isOldSteward(steward)?oldStewardCopy().talk||{}:null;
  const line=old
    ?`${variantPhrase(old.greetings||[],`${steward.id}|${game.campaign.day}`)} ${variantPhrase(old.endings||[],`${steward.id}|${game.campaign.day}|fin`)}`
    :variantPhrase(stewardCopy().talk?.greetings||[],`${steward.id}|${game.campaign.day}`);
  game.stewardTalk={view:"main",candidateId:null,group:null,line,greeting:line};
  renderStewardTalk();
  $("steward-talk-dialog").showModal();
  return true;
}
// Le conseil de construction (Idan, 2026-12-31 : « Ca ouvre la fenetre de dialogue avec 4 choix (batiment neuf /
// upgrade salle neuve / upgrade.) ») : la carte « Demander conseil » de Construction ouvre son dialogue ; il demande ce
// qu'on veut bâtir, répond pour la liste choisie (camp-buildings-ui.js, constructionAdviceFor), puis « Montre-moi » ouvre
// la liste sur sa carte (showConstructionAdvice), « Autre chose » revient aux quatre choix. Seulement avec un intendant
// nommé, au camp (la règle du bouton Discuter). Ses répliques : building-advice.json. true si elle s'ouvre.
const CONSTRUCTION_ADVICE_LISTS=["build","upgrade","rooms","room_upgrade"];
function openConstructionAdviceTalk(){
  const c=game.campaign,intendant=c?campaignRules().intendantOf?.(c):null;
  if(!intendant||typeof constructionAdviceFor!=="function"||(typeof ficheParlable==="function"&&!ficheParlable(intendant).ok)) return false;
  game.stewardTalk={view:"construction",line:adviceCopy("ask"),advice:null,page:0};
  renderStewardTalk();
  $("steward-talk-dialog").showModal();
  return true;
}
function stewardTalk(choice,arg){
  const t=game.stewardTalk,talk=stewardCopy().talk||{},steward=currentSteward();
  if(!t||!steward) return;
  if(choice==="leave"){ $("steward-talk-dialog").close(); return; }
  if(choice==="prev"||choice==="next"){
    t.page=Math.max(0,Math.min(t.pages-1,t.page+(choice==="next"?1:-1)));
    renderStewardTalk(); return;
  }
  if(choice==="advise"){ t.advice=constructionAdviceFor(arg); t.view="construction_answer"; t.line=t.advice?.text||adviceCopy("none"); t.page=0; renderStewardTalk(); return; }
  if(choice==="advice_other"){ t.advice=null; t.view="construction"; t.line=adviceCopy("ask"); t.page=0; renderStewardTalk(); return; }
  if(choice==="advice_show"){ $("steward-talk-dialog").close(); showConstructionAdvice(t.advice); return; }
  if(choice!=="repay")t.page=0;
  if(choice==="debts")t.view="debts";
  if(choice==="repay"&&t.view==="debts") repayDebt(arg);
  if(choice==="stay"){ t.line=variantPhrase(oldStewardCopy().talk?.stay||[],`${game.campaign.day}|${t.stayed=(t.stayed||0)+1}`); renderStewardTalk(); return; }
  // Lui retirer le poste (Idan, 2026-12-01) : toujours ; son affinité baisse ; une ligne au journal.
  if(choice==="recall"){
    const result=stewardRules().recall(game.campaign);
    if(!result.ok){ t.line=result.reason; renderStewardTalk(); return; }
    saveGame();
    $("steward-talk-dialog").close();
    renderGame();
    if(typeof tavernLog==="function") tavernLog(stewardFill(stewardCopy().recall?.outcome||"",steward,{affinite:postAffinityText(result.affinityDelta)}),"info");
    return;
  }
  if(choice==="evaluate"){ t.view="who"; t.line=game.campaign.tavern.candidates.length?talk.ask_who:talk.nobody; }
  if(choice==="who"){ t.candidateId=Number(arg); t.view="what"; t.line=talk.ask_what; }
  if(choice==="group"){ t.group=arg; t.view="stats"; t.line=talk.ask_what; }
  if(choice==="stat") t.line=stewardEstimate(arg)||t.line;
  if(choice==="back"){ t.view={stats:"what",what:"who",who:"main"}[t.view]||"main"; t.line=t.view==="main"?t.greeting:t.view==="who"?talk.ask_who:talk.ask_what; }
  renderStewardTalk();
}
function stewardEstimate(statName){
  const talk=stewardCopy().talk||{},t=game.stewardTalk;
  const candidate=tavernCandidate(t.candidateId);
  if(!candidate) return talk.nobody;
  const m=candidate.mercenary;
  const result=stewardRules().estimate(game.campaign,candidate,statName,sheetStatValue(m,statName));
  if(!result.ok) return result.reason;
  saveGame();
  const vars={candidat:MercenairesRecruitDialogue.firstName(m),carac:statName,valeur:fmt(result.estimate)};
  const template=result.repeated?talk.repeated:variantPhrase(talk.answers||[],`${m.id}|${statName}`);
  return MercenairesRecruitDialogue.fill(template,vars,false);
}

function initializeSteward(){
  const dialog=$("steward-talk-dialog");
  dialog.addEventListener("keydown",event=>{
    if(event.altKey||event.ctrlKey||event.metaKey||event.repeat)return;
    if(/^[1-6]$/.test(event.key))$("steward-talk-options").querySelectorAll("button")[Number(event.key)-1]?.click();
    if(event.key==="ArrowLeft"||event.key==="ArrowRight")stewardTalk(event.key==="ArrowLeft"?"prev":"next");
  });
  const turn=pageWheel(step=>stewardTalk(step>0?"next":"prev"));
  dialog.addEventListener("wheel",e=>{if(game.stewardTalk?.pages>1)turn(e);},{passive:false});
  document.addEventListener("click",event=>{
    const offer=event.target.closest?.("[data-steward-offer]");
    if(offer){ offerStewardship(offer.dataset.stewardOffer); return; }
    if(event.target.closest?.("[data-steward-talk]")){ openStewardTalk(); return; }
    const choice=event.target.closest?.("[data-steward-choice]");
    if(choice) stewardTalk(choice.dataset.stewardChoice,choice.dataset.arg);
  });
}

if(typeof document!=="undefined") initializeSteward();
