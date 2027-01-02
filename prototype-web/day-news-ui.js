"use strict";

// Notification du jour (Idan, 2026-10-31 : « l'essentiel, et joliment ») : à chaque nouvelle journée, ce qui compte,
// de l'urgent au reste — escouade arrivée, contrat perdu, caisse vide ; retours et départs ; guérisons ;
// note du tavernier ; marchand ; travaux du camp ; l'argent en pied. Une ligne n'apparaît que si la chose a eu lieu ; un
// jour sans rien : « Rien à signaler aujourd'hui ». Phrases : data/reference/day-news.json. Construite à
// partir du rapport de la journée (game-core/campaign.js, advanceTime) ; le journal de la barre du bas garde le détail.
const DAY_ICONS={
  alert:'<path d="M12 3.5 2.8 19.5h18.4z"/><path d="M12 10v4.2M12 16.8h.01" stroke-width="2.4"/>',
  swords:'<path d="M14.5 4.5h5v5L9 20l-3-3zM4 20l2.5-2.5M7 14l3 3"/><path d="M9.5 4.5h-5v5l3.2 3.2M14 17l3 3 2.5-2.5-3-3"/>',
  back:'<path d="M9 6 4 11l5 5"/><path d="M4 11h10a6 6 0 0 1 0 12h-1"/>',
  march:'<path d="M5 20 9 4M11 20l4-16"/><path d="M15 8h5M14 13h5"/>',
  heal:'<path d="M12 20.5s-7.6-4.4-9.2-9.3C1.7 7.7 3.8 4.5 7.1 4.5c2 0 3.7 1.1 4.9 2.8 1.2-1.7 2.9-2.8 4.9-2.8 3.3 0 5.4 3.2 4.3 6.7-1.6 4.9-9.2 9.3-9.2 9.3z"/>',
  tavern:'<path d="M5 8.5h10V19a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"/><path d="M15 11h2a2 2 0 0 1 2 2v2.5a2 2 0 0 1-2 2h-2M5 8.5C5 6.5 6.4 5 8 5c1-1.6 3.9-1.6 4.8 0 1.5 0 2.2 1.6 2.2 3.5"/>',
  merchant:'<path d="M4 9.5h16L18.5 21h-13z"/><path d="M8.5 9.5V7a3.5 3.5 0 0 1 7 0v2.5"/>',
  build:'<path d="M13 5.5 18.5 11l-3 3L10 8.5z"/><path d="M11.5 10 3.5 18l2.5 2.5 8-8"/>',
  up:'<path d="M12 20V5M6 11l6-6 6 6"/><path d="M5 20h14"/>',
  book:'<path d="M4 5.5c2.5-1 5.5-1 8 .8 2.5-1.8 5.5-1.8 8-.8V19c-2.5-1-5.5-1-8 .8-2.5-1.8-5.5-1.8-8-.8z"/><path d="M12 6.3v13.5"/>',
  gold:'<circle cx="12" cy="12" r="8.5"/><path d="M14.8 9.2c-.6-.8-1.6-1.2-2.8-1.2-1.7 0-2.8.9-2.8 2.1 0 2.8 5.7 1.5 5.7 4.1 0 1.2-1.2 2.1-2.9 2.1-1.3 0-2.4-.5-3-1.3M12 6.5v1.5M12 16.3v1.5"/>'
};
function dayIcon(kind){
  return `<svg class="day-news-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${DAY_ICONS[kind]||""}</svg>`;
}
// Une phrase de day-news.json, la même pour une journée donnée ; ses variantes s'ajoutent dans les données.
function dayPhrase(key,day){
  const lines=game.referenceData?.dayNews?.[key]||[];
  return typeof variantPhrase==="function"?variantPhrase(lines,key+"|"+day):lines[0]||"";
}
const dayFemale=m=>MercenairesRecruitDialogue.isFemale(m);
const dayPlural=(n,one,many)=>n>1?many:one;

// Ce qui s'est passé au camp (Idan, 2026-12-01 : « Dans les news du jour, on nous parle un peu plus de ce qui s'est
// passé... John a gagné un point en force, Paul ne sait toujours pas monter sur son Dragon ») : les réussites, les échecs
// du jour, les entrées, les progrès. Phrases : day-news.json (une variante par mercenaire et par jour).
const DAY_PLACES={spell:"à l’École de magie",armor:"à l’Académie de la survie",poison:"au Labo d’alchimie",taming:"à la Grange du dresseur"};
const dayCapitalize=text=>text?text.charAt(0).toLocaleUpperCase("fr")+text.slice(1):text;
function dayLine(key,m,vars={}){
  const text=dayPhrase(key,game.campaign.day+"|"+(m?.id??""));
  return dayCapitalize(typeof MercenairesRecruitDialogue!=="undefined"?MercenairesRecruitDialogue.fillFor(m,text,vars):text);
}
const dayDays=n=>`${fmt(n)} ${dayPlural(n,"jour","jours")}`;
function campDayNews(report){
  const c=game.campaign,rules=typeof campaignRules==="function"?campaignRules():null,out=[];
  if(!c||!rules) return out;
  const member=id=>c.company.roster.find(m=>m.id===id)||null;
  const armorName=type=>`l’armure ${String(type||"").toLocaleLowerCase("fr")}`;
  const mountText=item=>typeof mountWords==="function"?mountWords(item).own:item?.name||"son compagnon";
  const mountOf=(m,id)=>(m?.items||[]).find(i=>String(i.id)===String(id))||null;
  // Les réussites.
  for(const l of report.study?.learned||[]) out.push({tone:"good",icon:"book",text:dayLine("sort_appris",l.mercenary,{sort:l.study.spellName}),detail:`Niveau ${fmt(l.level)} · après ${dayDays(l.days)}`,faces:[l.mercenary]});
  for(const p of report.study?.perfected||[]) out.push({tone:"good",icon:"book",text:dayLine("perfectionne",p.mercenary,{sort:p.study.spellName}),detail:`Maîtrise ${fmt(Math.floor(p.before))} → ${fmt(Math.floor(p.after))}`,faces:[p.mercenary]});
  for(const t of report.taming?.tamed||[]) out.push({tone:"good",icon:"heal",text:dayLine("apprivoise",t.mercenary,{monture:mountText(t.mount)}),detail:`Après ${dayDays(t.days)}`,faces:[t.mercenary]});
  for(const l of report.armorStudy?.learned||[]) out.push({tone:"good",icon:"book",text:dayLine("armure_apprise",l.mercenary,{armure:armorName(l.type)}),detail:`Après ${dayDays(l.days)}`,faces:[l.mercenary]});
  for(const l of report.poisonStudy?.learned||[]) out.push({tone:"good",icon:"book",text:dayLine("poison_appris",l.mercenary),detail:`Après ${dayDays(l.days)}`,faces:[l.mercenary]});
  // Les échecs du jour : ceux qui ont passé leur test sans réussir.
  for(const t of (report.taming?.tested||[]).filter(t=>!t.success)){
    const m=member(t.studentId),taming=rules.tamingRules?.tamingById(c,t.id),item=mountOf(m,taming?.mountId);
    if(!m||!taming) continue;
    const rides=typeof stableRules==="function"?stableRules()?.rides(m,item)!==false:true;
    out.push({icon:"heal",text:dayLine(rides?"echec_dressage":"echec_dressage_compagnon",m,{monture:mountText(item)}),detail:`Jour ${fmt(taming.days)} à la Grange`,faces:[m]});
  }
  for(const t of report.study?.tested||[]){
    const study=rules.spellStudy?.studyById(c,t.id),m=member(t.studentId);
    if(study&&m) out.push({icon:"book",text:dayLine("echec_sort",m,{sort:study.spellName}),detail:`Jour ${fmt(study.days)} à l’École`,faces:[m]});
  }
  for(const [course,key,rulesOf] of [["armorStudy","echec_armure",rules.armorStudy],["poisonStudy","echec_poison",rules.poisonStudy]]){
    for(const t of report[course]?.tested||[]){
      const study=rulesOf?.studyById(c,t.id),m=member(t.studentId);
      if(study&&m) out.push({icon:"book",text:dayLine(key,m,{armure:armorName(study.type)}),detail:`Jour ${fmt(study.days)}`,faces:[m]});
    }
  }
  // Les entrées, par lieu.
  for(const [kind,list] of [["spell",report.study?.started],["armor",report.armorStudy?.started],["poison",report.poisonStudy?.started],["taming",report.taming?.started]]){
    const people=(list||[]).map(s=>s.mercenary).filter(Boolean);
    if(!people.length) continue;
    out.push({icon:"book",text:people.length>1?dayLine("entrees",null,{n:fmt(people.length),lieu:DAY_PLACES[kind]}):dayLine("entree",people[0],{lieu:DAY_PLACES[kind]}),faces:people});
  }
  // Les progrès du matin : une ligne, les visages, le détail de chacun (un sort tout juste appris est déjà raconté).
  const spellName=code=>(game.referenceData?.spells?.rows||[]).find(s=>s.code===code)?.nom||code;
  const shown=(report.progress||[]).map(p=>({m:p.mercenary,gains:(p.gains||[]).filter(g=>!(g.group==="spell"&&!g.from))})).filter(p=>p.m&&p.gains.length);
  if(shown.length){
    const label=g=>`${g.group==="spell"?spellName(g.name):g.name} +${fmt(g.delta)} (${fmt(g.to)})`;
    // Le prénom ; le nom complet si deux d'entre eux le partagent.
    const firstOf=m=>typeof MercenairesRecruitDialogue!=="undefined"?MercenairesRecruitDialogue.firstName(m):m.name;
    const twice=new Set(shown.map(p=>firstOf(p.m)).filter((f,i,all)=>all.indexOf(f)!==i));
    const first=m=>twice.has(firstOf(m))?m.name:firstOf(m);
    const listed=shown.slice(0,6).map(p=>`${first(p.m)} : ${p.gains.map(label).join(", ")}`);
    if(shown.length>6) listed.push(`et ${fmt(shown.length-6)} ${dayPlural(shown.length-6,"autre","autres")}`);
    out.push({tone:"good",icon:"up",text:dayPhrase("progres",c.day),detail:listed.join(" · "),faces:shown.map(p=>p.m),gains:shown.map(p=>p.gains.map(label))});
  }
  return out;
}
// Ce que rapportent la Cabane, la Guilde et le Palais ce matin, en une ligne.
function campResourcesNews(report){
  const parts=[];
  if(report.lumber?.total>0) parts.push(`+${fmt(report.lumber.total)} bois`);
  if(report.mine?.total>0) parts.push(`+${fmt(report.mine.total)} pierre`);
  if(report.palace?.gold>0) parts.push(`+${fmt(report.palace.gold)} PO (Palais)`);
  return parts.length?[{icon:"gold",text:dayPhrase("ressources",game.campaign.day),detail:parts.join(" · ")}]:[];
}

// Les lignes du jour, de la plus importante à la moins importante : {tone, icon, text, detail, faces, go}.
function dayDigest(report){
  const c=game.campaign,entries=[];
  if(!c||!report) return entries;
  const member=id=>c.company.roster.find(m=>m.id===id)||null;
  // Le lieu avec son article (game-core, missions.js : placePhrases) ; une offre sans : l'ancienne formule.
  const place=(e,form)=>e.offer.place[form];
  const ex=report.expeditions||{};
  // L'urgent.
  for(const e of ex.arrived||[]) entries.push({tone:"alert",icon:"swords",battle:e.id,text:"Escouade arrivée "+place(e,"au"),detail:"Le combat vous attend",faces:e.memberIds.map(member)});
  // Désertion (Idan, 2026-11-04 ; desertion-ui.js) : celui qui a filé, celui que la Vigie a repéré.
  if(typeof desertionNews==="function") entries.push(...desertionNews(report.desertion));
  // La mutinerie (Idan, 2026-11-10 ; mutiny-ui.js) : des mutins attendent le capitaine.
  if(typeof mutinyNews==="function") entries.push(...mutinyNews(report.mutiny));
  // L'usurier (Idan, 2026-11-11 ; usurer-ui.js) : sa visite, l'échéance, ses voleurs.
  if(typeof usurerNews==="function") entries.push(...usurerNews(report.usurer));
  // Renégociation salariale (Idan, 2026-11-04 ; salary-review-ui.js) : il veut vous parler de son salaire.
  if(typeof salaryReviewNews==="function") entries.push(...salaryReviewNews(report.salaryReview));
  // Taverne à 5 missions : une offre prise ailleurs est aussitôt remplacée ; une seule ligne, pas d'alerte.
  const lost=(report.offersLost||[]).length;
  if(lost) entries.push({tone:"",icon:"alert",text:lost>1?lost+" offres prises ailleurs":"Une offre prise ailleurs",detail:"Remplacée"+(lost>1?"s":"")+" à la Taverne"});
  // Les dettes (Idan, 2026-11-10 ; debts-ui.js) : la caisse vide, une monture relâchée.
  if(typeof debtNews==="function") entries.push(...debtNews(report));
  // Retours et départs.
  for(const r of ex.returned||[]){
    const e=r.expedition;
    entries.push({tone:r.gold?"good":"",icon:"back",expedition:e.id,text:e.memberIds.length?"Retour "+place(e,"du"):"Personne ne revient "+place(e,"du"),
      detail:[r.gold?"+"+fmt(r.gold)+" PO":"",r.items?r.items+" "+dayPlural(r.items,"objet","objets")+" à l’Intendance":""].filter(Boolean).join(" · "),
      faces:e.memberIds.map(member)});
  }
  // Le retour d'une garde du corps (Idan, 2026-12-30 : dans le bulletin, pas dans une fenêtre à part) : une ligne par
  // mercenaire, avec le client (contract-ui.js, bodyguardReturnLines).
  if(typeof bodyguardReturnLines==="function") for(const g of ex.bodyguards||[]) for(const l of bodyguardReturnLines(g))
    entries.push({tone:l.issue==="rentre"?"good":"",icon:"back",text:l.text,detail:l.detail,faces:[l.mercenary]});
  for(const e of ex.departed||[]){
    const bodyguard=e.kind==="bodyguard",days=bodyguard?e.offer.days:e.offer.distance;
    entries.push({icon:"march",expedition:e.id,text:bodyguard?"Départ en garde du corps : "+e.offer.client.toLocaleLowerCase("fr"):"Départ pour "+place(e,"le"),
      detail:(bodyguard?"Retour dans ":"Arrivée dans ")+days+" "+dayPlural(days,"jour","jours"),faces:e.memberIds.map(member)});
  }
  // La compagnie.
  const healed=(report.recovered||[]).filter(r=>r.kind==="wounded").map(r=>r.mercenary);
  const rested=(report.recovered||[]).filter(r=>r.kind!=="wounded").map(r=>r.mercenary);
  if(healed.length) entries.push({tone:"good",icon:"heal",text:healed.length>1?"Guéris":dayFemale(healed[0])?"Guérie":"Guéri",faces:healed});
  if(rested.length) entries.push({icon:"heal",text:rested.length>1?"Reposés":dayFemale(rested[0])?"Reposée":"Reposé",faces:rested});
  // Le camp : réussites, échecs du jour, entrées, progrès (Idan, 2026-12-01).
  entries.push(...campDayNews(report));
  // La Taverne (Idan, 2026-10-31) : une note du tavernier quand de nouvelles têtes arrivent ; les départs ne comptent pas.
  if((report.tavern?.arrivals||[]).length) entries.push({icon:"tavern",text:dayPhrase("taverne",c.day),go:"tavern",faces:report.tavern.arrivals.map(a=>a.mercenary).filter(Boolean)});
  // Le marchand.
  const merchant=report.merchant?.arrived;
  if(merchant) entries.push({icon:"merchant",text:(dayFemale(merchant)?"Marchande":"Marchand")+" au camp : "+merchant.name,detail:"Jusqu’à demain matin",go:"merchant",visitor:merchant.id});
  // Les travaux du camp, avec la blague « Big Mac » (camp-buildings-ui.js, campBuildJoke) ; le lieu et son niveau pour
  // ses vignettes dans le journal (campBuildArt), pas leurs adresses.
  const built=report.built;
  if(built) entries.push({tone:"good",icon:"build",text:built.kind==="lieutenant_quarter"?"Quartier du lieutenant n° "+fmt(built.number)+" prêt"
    :built.kind==="dormitory_quality"?"Dortoir niveau "+fmt(built.level)+" : "+built.name:"Dortoir agrandi : "+fmt(built.capacity)+" places",
    detail:typeof dormitoryBuildJoke==="function"?dormitoryBuildJoke(built,c.day):""});
  for(const b of report.buildings||[]) entries.push({tone:"good",icon:"build",text:b.name+" niveau "+fmt(b.level),
    detail:typeof campBuildJoke==="function"?campBuildJoke(b.code,b.level,c.day):"",building:b.code,level:b.level});
  // Ce que rapportent les corvées (Idan, 2026-12-01).
  entries.push(...campResourcesNews(report));
  return entries;
}

function renderDayFaces(faces){
  const shown=faces.filter(Boolean).slice(0,6),more=faces.filter(Boolean).length-shown.length;
  // Sa fiche au survol, un clic vers sa fiche complète (Idan, 2026-12-04 ; merc-card-ui.js) ; un déserteur n'en a plus.
  return shown.length?`<span class="day-news-faces">${shown.map(m=>`<span class="day-news-face" data-bulle="${esc(m.name)}" data-merc-hover="${esc(m.id)}" data-character-id="${esc(m.id)}">${renderAvatar(m,{variant:"compact",kind:"portrait"})}</span>`).join("")}${more>0?`<span class="day-news-more">+${more}</span>`:""}</span>`:"";
}
function renderDayEntry(e){
  return `<li class="day-news-entry${e.tone?" day-news-entry--"+e.tone:""}">
    <span class="day-news-icon">${dayIcon(e.icon)}</span>
    <span class="day-news-text"><b>${esc(e.text)}</b>${e.detail?`<small>${esc(e.detail)}</small>`:""}</span>
    ${e.faces?renderDayFaces(e.faces):""}
    ${e.go?`<button type="button" class="day-news-go" data-day-news-go="${esc(e.go)}">Voir</button>`:""}
  </li>`;
}

// Les nouvelles du jour, gardées (Idan, 2026-11-14 : le pigeon de la barre du bas les rouvre, même après un rechargement de
// la page) : les lignes, avec des visages juste ce qu'il faut pour leur portrait (un déserteur n'est plus dans la
// compagnie), et ce que la caisse a payé ce matin. Gardées avec la partie (save-ui.js), à côté du journal.
function dayNewsFace(m){ return m?{id:m.id,name:m.name,people:m.people,sex:m.sex,avatar:m.avatar}:null; }
function dayNewsOf(day,report){
  const entries=dayDigest(report).map(e=>e.faces?{...e,faces:e.faces.map(dayNewsFace).filter(Boolean)}:e);
  return {day,entries,salaries:report?.salaries?.paid??report?.salaries?.total??0,upkeep:report?.stable?.paid??report?.stable?.total??0};
}
// Le pigeon : celles du jour ; une partie d'avant (rien de gardé) : « Rien à signaler ».
function showTodayNews(){
  if(!game.campaign) return;
  const day=game.campaign.day;
  showDayNews(game.dayNews?.day===day?game.dayNews:dayNewsOf(day,null));
}

function showDayNews(news){
  if(typeof CampJournal!=="undefined"&&game.campaign&&news) return CampJournal.bulletin(news);
  const dialog=$("day-news-dialog");
  if(!dialog||!game.campaign||!news) return;
  const day=news.day,entries=news.entries||[];
  const date=game.referenceData?.campCalendar?campaignCalendarDate(day,game.referenceData):null;
  $("day-news-title").textContent=date?date.dateLabel:"Jour "+day;
  $("day-news-sub").textContent=date?`Jour ${day} · An ${date.year}`:"";
  // Un jour calme (Idan, 2026-10-31) : la fenêtre s'ouvre quand même, « Rien à signaler aujourd'hui ».
  $("day-news-list").innerHTML=entries.length?entries.map(renderDayEntry).join(""):`<li class="day-news-calm">${esc(dayPhrase("calme",day))}</li>`;
  // Ce que la caisse a payé ce matin ; ce qui reste dû est dans les dettes (debts-ui.js).
  const salaries=news.salaries||0,gold=Math.round(game.campaign.company.gold);
  const upkeep=news.upkeep||0;
  const debts=typeof debtTotal==="function"?debtTotal(game.campaign):0;
  $("day-news-money").innerHTML=`${dayIcon("gold")}<span>${salaries?`Salaires <b>−${fmt(salaries)} PO</b> · `:""}${upkeep?`Animaux <b>−${fmt(upkeep)} PO</b> · `:""}Caisse <b${gold<0?' class="is-negative"':""}>${fmt(gold)} PO</b>${debts?` · ${esc(debtCopy().money||"")} <b class="is-negative">${fmt(debts)} PO</b>`:""}</span>`;
  if(dialog.open) dialog.close();
  dialog.showModal();
}

function initializeDayNews(){
  document.addEventListener("click",event=>{
    const go=event.target.closest?.("[data-day-news-go]");
    if(go){
      $("day-news-dialog").close();
      if(typeof openCampScene==="function") openCampScene(go.dataset.dayNewsGo);
      return;
    }
    if(event.target.closest?.("#day-news-ok")) $("day-news-dialog").close();
  });
}

if(typeof document!=="undefined") initializeDayNews();
