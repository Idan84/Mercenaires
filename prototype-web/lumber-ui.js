"use strict";

// Cabane du bûcheron (Idan, 2026-11-03), Guilde des mineurs et Palais des plaisirs (Idan, 2026-11-04), interface. Sur la carte du bâtiment (Ma
// Compagnie) : « Envoyer bûcheronner » / « Envoyer à la mine » ouvre la liste des membres ; c'est un rôle de travail, il y
// va sans refus (Idan, 2026-12-30 : « pas de refus de corvées ») : la boîte de dialogue des échanges dit son accord. Puis
// « Bûcherons (2 / 3) » : chacun (« dès demain », ce qu'il rapporte), et « Retirer ». Le journal du matin dit le bois et la
// pierre de la journée (Idan, 2026-11-18).
// Règles : game-core/lumber.js ; textes : lumber-dialogue.json, mine-dialogue.json, palace-dialogue.json,
// alchemy-dialogue.json.
// Les ateliers de métier du Village (Idan, 2026-12-30 ; pré-maquette) : leurs règles dans craftWorkers, un texte commun
// (craft-dialogue.json) où {chez} et {atelier} viennent de camp-buildings.json.
const CAMP_WORKS={
  lumber:{rules:"lumberjacks",copy:"lumberDialogue"},
  mine:{rules:"miners",copy:"mineDialogue"},
  palace:{rules:"palaceWorkers",copy:"palaceDialogue"},
  // Le Labo d'alchimie (Idan, 2027-01-01 : « juste un travail comme bûcherons ou mineurs »).
  alchemy:{rules:"alchemists",copy:"alchemyDialogue"}
};
for(const code of (typeof MercenairesLumber!=="undefined"?MercenairesLumber.CRAFTS:[])||[]) CAMP_WORKS[code]={craft:code,copy:"craftDialogue"};
// Le bois ou la pierre d'une journée : ce que rapportent les ouvriers d'aujourd'hui, × le bâtiment et le Village
// (lumber.js).
function resourceDaily(rules,state){
  return rules.working(state).reduce((sum,e)=>{
    const m=state.company.roster.find(x=>x.id===e.id);
    return sum+(m?rules.workerOutput(state,m):0);
  },0);
}
function campWorkRules(course){
  const work=CAMP_WORKS[course];
  if(!work) return null;
  return (work.craft?campaignRules().craftWorkers?.[work.craft]:campaignRules()[work.rules])||null;
}
function campWorkCopy(course){
  const work=CAMP_WORKS[course],copy=game.referenceData?.[work?.copy]||{};
  if(!work?.craft) return copy;
  // Un atelier : son nom et l'endroit où il travaille dans le texte commun.
  const row=(game.referenceData?.campBuildings?.rows||[]).find(r=>r.code===work.craft);
  const put=text=>JSON.stringify(String(text||"")).slice(1,-1);
  return JSON.parse(JSON.stringify(copy).replaceAll("{chez}",put(row?.metier?.chez)).replaceAll("{atelier}",put(row?.nom)));
}

// La carte du bâtiment : le bouton, puis ceux qui y travaillent.
// La liste d'envoi restée ouverte quand on bascule le filtre « Disponibles ».
let campWorkOpen=null;
// Ce qu'on dit d'un ouvrier : il commence demain, ce qu'il rapporte.
// Dans un atelier : ce qu'il rapportera demain, sa part des débouchés (Idan, 2026-12-31 : « Ce qu'il rapporte ») ;
// rien s'il n'y travaille pas demain (en mission, blessé). Au Labo, ses chances de fabriquer une potion demain
// (lumber.js, potionChance ; Idan, 2027-01-01 : « on marque % de fabriquer un potion (on calcule en T1) »).
const workNotes=(rules,c,entry,m,copy)=>{
  const gold=rules.metier?(rules.course==="alchemy"?rules.potionChance(c,m):rules.craftEarnings(c,m)):0;
  // Une fabrication dans sa file (craft-ui.js) : demain, il ne rapporte rien ; chez l'Enchanteur, il copie un manuel.
  return [entry.startDay>c.day?copy.starting:"",entry.crafts?.length?(rules.copies?copy.copying:copy.crafting):"",
    rules.resource?String(copy.worker_output||"").replace("{n}",fmt(rules.workerOutput(c,m)))
      :gold>0?String(copy.worker_output||"").replace("{n}",fmt(gold)):""].filter(Boolean);
};
function campWorkHtml(c,course){
  const rules=c&&typeof campaignRules==="function"?campWorkRules(course):null;
  if(!rules||!(rules.slots(c)>0)) return "";
  const copy=campWorkCopy(course).panel||{},company=c.company;
  const entries=rules.entriesOf(c),slots=rules.slots(c);
  const members=[...company.roster].sort((a,b)=>(b.id===company.captainId)-(a.id===company.captainId));
  // Le filtre « Disponibles » (merc-card-ui.js) ; son rôle sur sa carte : il le quitte pour ce travail (Idan, 2026-12-30).
  const can=members.filter(m=>rules.canSend(c,m).ok);
  const picks=rolePickList(c,can).map(m=>`<button type="button" class="steward-pick" data-course="${course}" data-work-send="${esc(m.id)}" data-merc-hover="${esc(m.id)}">
      ${renderAvatar(m,{variant:"compact",kind:"portrait"})}<b>${esc(m.name)}</b><small>${esc(rolePickName(c,m))}</small></button>`).join("");
  const open=campWorkOpen===course?" open":"";
  const toggle=rolePickToggle("work:"+course,()=>{ campWorkOpen=course;renderBuildingPage(); });
  const offer=can.length?`<details class="steward-offer camp-work-offer camp-work-offer--${course}"${open}><summary class="talk-offer-btn" data-bulle="${esc(copy.send_tip||"")}">${esc(copy.send||"")}</summary>${toggle}<div class="steward-picks">${picks}</div></details>`:"";
  campWorkOpen=null;
  const rows=entries.map(entry=>{
    const m=company.roster.find(x=>x.id===entry.id);
    if(!m) return "";
    const notes=workNotes(rules,c,entry,m,copy);
    // Sa petite fiche, « Retirer » en bouton capitaine (Idan, 2026-12-04 ; merc-card-ui.js).
    const withdraw=`<button type="button" class="cap-btn" data-course="${course}" data-work-withdraw="${esc(m.id)}">${esc(copy.withdraw||"")}</button>`;
    return typeof renderMercTile==="function"?renderMercTile(m,{state:notes.length?{kind:"ready",label:notes.join(" · ")}:null,actions:withdraw})
      :`<div class="study-row"><strong>${esc(m.name)}</strong> ${esc(notes.join(" · "))} ${withdraw}</div>`;
  }).join("");
  // Bois ou pierre : ce que ses ouvriers rapportent par jour.
  const output=rules.resource
    ?`<p class="camp-work-output">${esc(String(copy.output||"").replace("{total}",fmt(resourceDaily(rules,c))))}</p>`:"";
  return output+offer+(rows?`<div class="study-list"><h4>${esc(copy.title||"")} (${fmt(entries.length)} / ${fmt(slots)})</h4><div class="merc-tiles">${rows}</div></div>`:"");
}
// Ceux qui travaillent au lieu, dans son parchemin (Idan, 2026-12-26 : le Palais, « proche du module les mercenaires
// présents (juste une variante) ») : le bouton et le parchemin ouvert à droite, comme « À l'entraînement »
// (camp-buildings-ui.js, presenceButton et presenceSheet) ; chacun avec ce que dit l'ancienne carte (dès demain, ce qu'il
// rapporte) et sa petite croix pour l'en retirer. Affecter (Idan, 2027-01-01 : « Il manque un bouton Assigner dans
// toutes les salles du village ! ») : le bouton des salles d'entraînement (trainingAssignButton), en bas du parchemin,
// grisé quand c'est plein ; il ouvre le registre dans le même parchemin, le capitaine d'abord, puis du meilleur au moins
// bon dans ce que demande le travail ; une carte grisée dit pourquoi. Il y va sans refus (sendCampWorker, son accord).
// La croix du registre revient aux ouvriers.
// Ce qu'il vaut pour ce travail : ce qu'il rapporterait en bois ou en pierre, sinon son métier (la valeur montrée, ui.js).
function workValue(rules,c,m){
  if(rules.resource) return Math.round(rules.workerOutput(c,m));
  const skill=rules.metier?.competence,shown=skill&&typeof shownNamedValue==="function"?shownNamedValue(m,skill):NaN;
  return Math.round(Number.isFinite(shown)?shown:Number(rules.craftSkill?.(m))||0);
}
function workValueText(rules,value,copy){
  if(rules.resource) return String(copy.worker_output||"").replace("{n}",fmt(value));
  return rules.metier?.competence?rules.metier.competence+" "+fmt(value):"";
}
function campWorkPickCards(c,rules,course,copy){
  const captain=c.company.captainId,working=new Set(rules.entriesOf(c).map(e=>e.id));
  return rolePickList(c,c.company.roster.filter(m=>!m.dungeon&&!working.has(m.id)))
    .map(m=>({m,value:workValue(rules,c,m)})).sort((a,b)=>(b.m.id===captain)-(a.m.id===captain)||b.value-a.value)
    .map(({m,value})=>{
      const check=rules.canSend(c,m);
      return registerEntry(m,"data-work-send","Affecter",check.ok?rolePickName(c,m):check.reason,workValueText(rules,value,copy),
        !check.ok,false,`data-course="${esc(course)}"`);
    });
}
function campWorkPresence(c,code){
  const course=Object.keys(CAMP_WORKS).find(k=>campWorkRules(k)?.HALL===code),rules=course?campWorkRules(course):null;
  if(!c||!rules||!(rules.slots(c)>0)) return null;
  const copy=campWorkCopy(course).panel||{};
  // Sa propre clé (work:…) : la Cabane et la Guilde ont aussi « À l'entraînement » (Idan, 2026-12-30).
  const entries=rules.entriesOf(c),n=entries.length,nobody="Personne aujourd’hui",key="work:"+code,slots=rules.slots(c);
  const places={used:n,total:slots};
  const cards=entries.map(entry=>{
    const m=c.company.roster.find(x=>x.id===entry.id);
    if(!m) return "";
    const notes=workNotes(rules,c,entry,m,copy);
    return `<div class="presence-slot">${presenceCard(m,{detail:notes.join(" · ")})}
      <button type="button" class="presence-retirer" data-course="${esc(course)}" data-work-withdraw="${esc(m.id)}" aria-label="${esc(copy.withdraw||"")} ${esc(m.name)}">×</button></div>`;
  }).filter(Boolean);
  const full=n>=slots;
  const assign=`<button type="button" class="cap-btn cap-btn--plein presence-affecter" data-work-pick="${esc(key)}"${full?' disabled data-bulle="Plus de place."':""}>Affecter</button>`;
  const panneau=campPresence.pick===key
    ?presenceSheet(key,{title:"Affecter",places,cards:campWorkPickCards(c,rules,course,copy),empty:"Personne à affecter.",
      close:'data-work-pick=""',filter:true})
    :presenceSheet(key,{title:copy.title||"",places,cards,empty:nobody,foot:assign});
  return {html:presenceButton(key,copy.title||"",n?`${fmt(n)} mercenaire${n>1?"s":""}`:nobody),panneau};
}
if(typeof parcheminUi!=="undefined") parcheminUi.brique("ouvriers",({c,code,level})=>level?campWorkPresence(c,code):"");

function lumberHtml(c){ return campWorkHtml(c,"lumber"); }
function mineHtml(c){ return campWorkHtml(c,"mine"); }
function palaceHtml(c){ return campWorkHtml(c,"palace"); }
function alchemyHtml(c){ return campWorkHtml(c,"alchemy"); }

// La boîte de dialogue des échanges : la demande, son accord.
const talkSay=(who,text,you)=>`<p class="talk-say talk-say--${you?"you":"merc"}"><b>${esc(who)}</b><span>« ${esc(text)} »</span></p>`;
function openCampWork(m,result,course){
  const copy=campWorkCopy(course).send||{};
  const reply=variantPhrase(copy.accepted||[],`${m.id}|${game.campaign.day}|${course}`);
  const hall=campWorkRules(course)?.HALL;
  $("deal-talk-portrait").innerHTML=renderAvatar(m,{variant:"talk",kind:"portrait"});
  $("deal-talk-name").textContent=m.name;
  $("deal-talk-origin").textContent=(game.referenceData?.campBuildings?.rows||[]).find(r=>r.code===hall)?.nom||"";
  $("deal-talk-log").innerHTML=talkSay("Vous",studyFill(copy.proposal,m),true)
    +talkSay(MercenairesRecruitDialogue.firstName(m),studyFill(reply,m),false)
    +`<p class="talk-note">${esc(studyFill(copy.outcome_accepted,m))}</p>`;
  // Dans la bulle de sa fiche complète (full-sheet-ui.js, ficheEchange), sinon la fenêtre des échanges.
  if(!(typeof ficheEchange==="function"&&ficheEchange(m))) $("deal-talk-dialog").showModal();
}
function sendCampWorker(memberId,course){
  const m=studyMember(memberId);
  if(!m) return;
  const result=campWorkRules(course).send(game.campaign,m.id);
  if(!result.ok){ tavernLog(result.reason,"warn"); return; }
  // Affecté depuis le registre du parchemin : on revient à ses ouvriers.
  if(typeof campPresence!=="undefined"){ campPresence.pick=null;campPresence.page=0; }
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

// Journal du matin : le bois ou la pierre de la journée ; au Palais et dans un atelier, l'or de la journée. Les objets
// du surplus d'un atelier ne sont annoncés nulle part (Idan, 2026-12-31 : « on le marque nulle part. C'est un peu une
// surprise au joueur s'il fait attention »). Au Labo, les potions que paie sa cagnotte, comme l'or d'un atelier.
const potionList=items=>{
  const counts=new Map();
  for(const item of items) counts.set(item.name,(counts.get(item.name)||0)+1);
  return [...counts].map(([name,n])=>n>1?`${fmt(n)} × ${name}`:name).join(", ");
};
function logCampWork(report,course){
  const copy=campWorkCopy(course).log||{};
  if(report?.potions){
    if(report.potions.length) tavernLog(String(copy.brewed||"").replace("{potions}",potionList(report.potions)),"turn");
    return;
  }
  if(report?.gold!=null){
    if(report.workers.length) tavernLog(String(copy.earned||"").replace("{or}",fmt(report.gold)),"turn");
    // L'objet fabriqué ce matin (craft-ui.js), lui, est annoncé.
    if(typeof logCrafted==="function") logCrafted(report,course);
    return;
  }
  if(!report?.total) return;
  tavernLog(String(copy.produced||"").replace("{total}",fmt(report.total)),"turn");
}

function initializeCampWork(){
  document.addEventListener("click",event=>{
    const pick=event.target.closest?.("[data-work-pick]");
    if(pick){ campPresence.pick=pick.dataset.workPick||null;campPresence.page=0;renderBuildingPage();return; }
    const send=event.target.closest?.("[data-work-send]");
    if(send){ sendCampWorker(send.dataset.workSend,send.dataset.course); return; }
    const withdraw=event.target.closest?.("[data-work-withdraw]");
    if(withdraw) withdrawCampWorker(withdraw.dataset.workWithdraw,withdraw.dataset.course);
  });
}

if(typeof document!=="undefined") initializeCampWork();
