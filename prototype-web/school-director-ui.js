"use strict";

// Directeur de l'École de magie, interface (Idan, 2026-11-01 : « même mécanisme pour la nomination que l'intendant ») :
// sur la page de l'École (Idan, 2026-12-01 : plus à l'Intendance ; 2026-12-23 : plus dans la fenêtre Construction). Sans directeur et avec une École construite : « Nommer un directeur de l'École » ouvre la liste des
// mercenaires (meilleure école de chacun) ; avec un directeur : son portrait, son nom, et « Lui retirer le poste »
// (Idan, 2026-12-01). Nommé, il accepte toujours ; sa réponse passe par la boîte de dialogue des échanges.
// Les maîtres (Idan, 2026-11-03 : « Oui pour les maîtres ») : le Doctore, le Vétéran, le Maître des lames, à côté du
// directeur ; leur panneau n'apparaît qu'une fois leur bâtiment construit ; la liste montre la valeur de chacun dans ce
// que travaille la salle principale (Résistance physique, Boucliers, Dextérité : son nom en info-bulle).
// Règles : game-core/school-director.js, camp-posts.js ; textes : school-director-dialogue.json, camp-masters-dialogue.json.
const schoolDirectorRulesCache={};
function schoolDirectorRules(post="director"){
  if(!schoolDirectorRulesCache[post]&&game.referenceData) schoolDirectorRulesCache[post]=MercenairesSchoolDirector.createSchoolDirectorRules({reference:game.referenceData,
    buildingLevel:(state,code)=>campaignRules().buildingLevel(state,code),post});
  return schoolDirectorRulesCache[post];
}
function schoolDirectorCopy(){ return game.referenceData?.schoolDirectorDialogue||{}; }
// Les textes d'un poste : ceux du directeur, ou ceux du maître par-dessus les textes communs des maîtres.
function campPostCopy(post="director"){
  if(post==="director") return schoolDirectorCopy();
  const all=game.referenceData?.campMastersDialogue||{},common=all.common||{},own=all.masters?.[post]||{};
  return {...own,panel:{...common.panel,...own.panel},offer:{...own.offer},recall:{...own.recall}};
}
function currentSchoolDirector(post="director"){ return game.campaign?schoolDirectorRules(post).directorOf(game.campaign):null; }
// Sa meilleure école de magie (valeur de base) : { name, value } ou null.
function directorBestSchool(m){
  const schools=Object.entries(m?.skills?.magic||{}).map(([name,value])=>({name,value:Number(value)||0})).filter(x=>x.value>0);
  return schools.sort((a,b)=>b.value-a.value)[0]||null;
}
function directorSchoolText(m){
  const best=directorBestSchool(m);
  return best?`${best.name} ${fmt(best.value)}`:"aucune école";
}
// Un maître : sa valeur dans ce que travaille la salle principale de son bâtiment ({ name, value }).
function masterSkill(post,m){
  const P=MercenairesSchoolDirector.POSTS.find(p=>p.key===post),building=P?.building;
  // Le Maître des plaisirs : son Charisme (la salle principale du Palais n'entraîne rien).
  const name=P?.skill||(building?campaignRules().campBuildingRow(building)?.entraine:null);
  if(!name) return {name:"",value:0};
  // La valeur du moteur (school-training.js, valueOf), la même que son niveau dans la salle : caractéristique,
  // résistance, compétence martiale, école ou compétence animale (le Dresseur) ; la « Résistance physique » du Ludus est
  // la moyenne des trois résistances physiques (Idan, 2026-12-24). La liste la lisait sous l'ancien nom : 0 pour tous.
  // À l'écran, une compétence comme la fiche la montre (ui.js, shownNamedValue ; Idan, 2026-12-31 : « faut changé ! ») :
  // Compagnon animal, sa meilleure famille ; une catégorie d'armes, sa meilleure arme.
  const shown=typeof shownNamedValue==="function"?shownNamedValue(m,name):NaN;
  if(Number.isFinite(shown)) return {name,value:shown};
  const training=campaignRules().schoolTraining;
  if(training) return {name,value:training.valueOf(m,{trains:name})};
  for(const group of [m?.stats,m?.resistances,m?.skills?.martial,m?.skills?.magic,m?.skills?.animal]) if(group&&name in group) return {name,value:Number(group[name])||0};
  return {name,value:0};
}
const postSkillValue=(post,m)=>post==="director"?directorBestSchool(m)?.value||0:masterSkill(post,m).value;
function postSkillText(post,m){
  if(post==="director") return directorSchoolText(m);
  const skill=masterSkill(post,m);
  return `${skill.name} ${fmt(Math.round(skill.value))}`;
}
function directorFill(text,m,vars={}){ return MercenairesRecruitDialogue.fillFor(m,text,vars); }
// Son nom court (cartel, fiche) : Directeur, Doctore, Vétéran… La table des postes (camp-posts.js), accordée.
function campPostLabel(post,m){ return MercenairesCampPosts.postName(post,m,"court"); }

// Les candidats : la règle du poste (canOffer, camp-posts.js), la même que Discuter → Proposer un poste (Idan, 2026-12-27 :
// « On peut toujours nommer. Meme en mission. ») ; la recrue du jour reste, grisée (arrival).
function schoolPostCandidates(c,post="director"){
  const rules=schoolDirectorRules(post);
  return c.company.roster.filter(m=>{ const r=rules.canOffer(c,m); return r.ok||r.arrival; })
    .sort((a,b)=>postSkillValue(post,b)-postSkillValue(post,a));
}

// Sur la page de son bâtiment (Idan, 2026-12-01) : le panneau à remplir est donné (camp-buildings-ui.js, buildingPost).
function renderSchoolDirectorPanel(post="director",panel=null){
  if(!panel||!game.campaign) return;
  const all=campPostCopy(post),copy=all.panel||{},director=currentSchoolDirector(post),c=game.campaign,rules=campaignRules();
  const postAttr=post==="director"?"":` data-post="${esc(post)}"`;
  if(director){
    const days=schoolDirectorRules(post).daysAsDirector(c);
    const skill=post==="director"?directorFill(copy.school,director,{ecole:directorSchoolText(director)}):postSkillText(post,director);
    const detail=[skill,directorFill(days?copy.since:copy.since_today,director,{jours:stewardDays(days)})].join(" · ");
    // Sa petite fiche, son titre au cartouche, « Lui retirer le poste » en bouton capitaine (Idan, 2026-12-04).
    if(typeof renderPostHolder==="function"){
      panel.innerHTML=renderPostHolder(director,{title:MercenairesCampPosts.postName(post,director,"titre"),detail,action:`<button type="button" class="talk-offer-btn"${postAttr} data-director-recall>${esc(copy.recall||"")}</button>`});
      return;
    }
    panel.innerHTML=`<div class="steward-card director-card" data-bulle="${esc(detail)}">
      <button type="button" class="steward-face" data-character-id="${esc(director.id)}" aria-label="Voir la fiche de ${esc(director.name)}">${renderAvatar(director,{variant:"compact",kind:"portrait"})}</button>
      <div class="steward-info"><small>${esc(MercenairesCampPosts.postName(post,director,"titre"))}</small><strong>${esc(director.name)}</strong></div>
      <button type="button" class="talk-offer-btn"${postAttr} data-director-recall>${esc(copy.recall||"")}</button>
    </div>`;
    return;
  }
  const building=schoolDirectorRules(post).post.building;
  if(!(rules.buildingLevel(c,building)>0)){
    // Les maîtres n'apparaissent qu'une fois leur bâtiment construit.
    panel.innerHTML=post==="director"?`<p class="medic-locked" data-bulle="${esc(copy.no_school||"")}">${esc(copy.appoint||"")}</p>`:"";
    return;
  }
  panel.innerHTML=schoolPostCandidates(c,post).length
    ?`<button type="button" class="cap-btn" data-post-picker="${esc(post)}" data-bulle="${esc(copy.appoint_tip||"")}">${esc(copy.appoint||"")}</button>`
    :"<p>Aucun candidat disponible.</p>";
}

// Sa réponse à la nomination, dans la boîte de dialogue des échanges : il accepte toujours (Idan, 2026-12-01).
function openSchoolDirectorAnswer(m,result,post="director"){
  const all=campPostCopy(post),copy=all.offer||{};
  const reply=variantPhrase(copy.accepted||[],`${m.id}|${game.campaign.day}|${post}-offer`);
  const first=MercenairesRecruitDialogue.firstName(m);
  $("deal-talk-portrait").innerHTML=renderAvatar(m,{variant:"talk",kind:"portrait"});
  $("deal-talk-name").textContent=m.name;
  $("deal-talk-origin").textContent=post==="director"?"École de magie":all.origin||"";
  $("deal-talk-log").innerHTML=`<p class="talk-say talk-say--you"><b>Vous</b><span>« ${esc(copy.proposal||"")} »</span></p>
    <p class="talk-say talk-say--merc"><b>${esc(first)}</b><span>« ${esc(directorFill(reply,m))} »</span></p>
    <p class="talk-note">${esc(directorFill(copy.outcome_accepted,m,{affinite:postAffinityText(result.affinityDelta)}))}</p>`;
  $("deal-talk-choices").innerHTML=`<ol class="talk-options"><li><button type="button" data-deal-leave>Partir</button></li></ol>`;
  // Dans la bulle de sa fiche complète (full-sheet-ui.js, ficheEchange), sinon la fenêtre des échanges.
  if(!(typeof ficheEchange==="function"&&ficheEchange(m))) $("deal-talk-dialog").showModal();
}

function offerSchoolDirectorPost(id,post="director"){
  const m=game.campaign?.company.roster.find(x=>String(x.id)===String(id));
  if(!m) return;
  // Il renégocie son salaire (lieutenant-ui.js, openPostTalk) ; un salaire fixe (Cruxor) : nommé tout de suite.
  const talk=openPostTalk(m.id,post);
  if(!talk.fixed) return;
  const result=talk.result;
  if(!result?.ok) return;
  saveGame();
  renderGame();
  openSchoolDirectorAnswer(m,result,post);
}
// Lui retirer le poste (Idan, 2026-12-01) : toujours ; son affinité baisse ; une ligne au journal.
function recallSchoolDirector(post="director"){
  const m=currentSchoolDirector(post);
  if(!m) return;
  const result=schoolDirectorRules(post).recall(game.campaign);
  if(!result.ok){ if(typeof tavernLog==="function") tavernLog(result.reason,"info"); return; }
  saveGame();
  renderGame();
  if(typeof tavernLog==="function") tavernLog(directorFill(campPostCopy(post).recall?.outcome||"",m,{affinite:postAffinityText(result.affinityDelta)}),"info");
}

function initializeSchoolDirector(){
  document.addEventListener("click",event=>{
    const pick=event.target.closest?.("[data-post-picker]");
    if(pick){openPostPicker(pick.dataset.postPicker);return;}
    const offer=event.target.closest?.("[data-director-offer]");
    if(offer){ offerSchoolDirectorPost(offer.dataset.directorOffer,offer.dataset.post||"director"); return; }
    const recall=event.target.closest?.("[data-director-recall]");
    if(recall) recallSchoolDirector(recall.dataset.post||"director");
  });
}

if(typeof document!=="undefined") initializeSchoolDirector();
