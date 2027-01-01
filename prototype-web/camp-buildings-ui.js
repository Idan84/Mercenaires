"use strict";

// Constructions du camp (Idan, 2026-10-25). Ma Compagnie montre le dortoir (places, qualité, chantier) et un bouton pour
// y aller, puis les bâtiments de soins (Dispensaire, Bains chauds ; 2026-11-01) et l'École de magie avec ses salles ; l'écran Dortoir, sur le fond de son niveau de qualité (images de Jean-Mimi, dormitory-quality.json, image),
// propose de l'agrandir (+5 places), d'améliorer sa qualité (dix niveaux : Renommée et affinité) ou d'y construire un
// quartier du lieutenant (un par niveau pair de qualité). Les règles (prix, durée, un chantier à la fois au dortoir) sont
// dans game-core/campaign.js.
const DORMITORY_ART_DIR="assets/dormitory/";

function campDays(n){ return fmt(n)+" jour"+(n>1?"s":""); }

// Le prix d'un chantier (Idan, 2026-12-24) : l'or, le bois, la pierre et la durée (règles : game-core/campaign.js). La case
// « Faire venir des esclaves » (or × 1,5, durée ÷ 2) vaut pour les chantiers montrés et lancés ensuite, sur toutes les pages.
let buildWithSlaves=false;
function campCost(cost){ return cost&&buildWithSlaves?campaignRules().withSlaves(cost):cost; }
function campCostHtml(cost,lack){
  const amount=key=>lack[key]?'<span class="camp-amount is-short">'+fmt(cost[key])+'</span>':fmt(cost[key]);
  return [amount("gold")+" PO",cost.wood?amount("wood")+" bois":"",cost.stone?amount("stone")+" pierre":"",campDays(cost.days)].filter(Boolean).join(" · ");
}
// Les coûts manquants restent signalés même si le niveau requis bloque déjà l’action.
function campLack(c,cost){
  const co=c.company,lack={gold:co.gold<cost.gold,wood:(Number(co.wood)||0)<(Number(cost.wood)||0),stone:(Number(co.stone)||0)<(Number(cost.stone)||0)};
  lack.any=lack.gold||lack.wood||lack.stone;
  return lack;
}
// La case : celle du kit doré d'Idan (kit/icones/case-vide et case-cochee), la vraie case cachée dessous (Idan, 2026-12-24 :
// « Tu peux faire un peu plus joli pour le bouton faire venir des esclaves ? »).
// Son explication dans la bulle du jeu, pas l'infobulle du navigateur (Idan, 2026-12-20).
function slavesToggle(){
  return `<label class="build-slaves" data-bulle="Or du chantier +50 %, durée divisée par 2"><input type="checkbox" data-build-slaves${buildWithSlaves?" checked":""}><i class="build-slaves-box" aria-hidden="true"></i><span>Faire venir des esclaves</span></label>`;
}
function chooseBuildSlaves(on){
  buildWithSlaves=Boolean(on);
  renderCampBuildings();
  if(typeof renderCanteen==="function") renderCanteen();
}

function campWorkText(work,day){
  const left=campDays(work.endDay-day);
  if(work.kind==="lieutenant_quarter") return `Chantier en cours : quartier du lieutenant n° ${fmt(work.number)}, prêt dans ${left}.`;
  return work.kind==="dormitory_quality"
    ?`Chantier en cours : ${esc(work.name)} (niveau ${fmt(work.level)}), prêt dans ${left}.`
    :`Chantier en cours : +${fmt(work.places)} places, prêtes dans ${left}.`;
}

// « Quartiers du lieutenant : 2 », ou « aucun » (Idan, 2026-12-27) : la même ligne au Dortoir et dans la fenêtre des
// lieutenants (lieutenant-dialogue.json, panel.posts et posts_none).
function lieutenantQuartersLine(c){
  const copy=game.referenceData?.lieutenantDialogue?.panel||{},n=Number(campaignRules().lieutenantQuarters(c))||0;
  return MercenairesRecruitDialogue.fill(copy.posts||"",{quartiers:n?fmt(n):copy.posts_none||""},false);
}

function dormitoryPlacesLine(c){
  const rules=campaignRules();
  return `${dormitoryPlacesText(rules.dormitoryUsed(c))} / ${fmt(c.company.camp.dormitoryCapacity)} places occupées`;
}

// Ce que fait le niveau atteint, en quelques mots. D'abord les lignes du lieu dans les données (camp-buildings.json,
// effets_niveau), les mêmes que sous le sous-titre de son parchemin (parchemin-ui.js, effectLines) : les Bains, la Tour
// de guet, le Cercle des Fines Lames… (audit, Idan, 2026-12-27 : « fatigue −2 jours » ici, « Fatigue réduite de 2 jours »
// sur le parchemin). Sans ligne dans les données : le Dispensaire (Idan, 2026-11-01) ; les ailes de la Grange ont
// leurs places comme les autres salles (camp-places.js).
function campBuildingEffectText(code,effects,c=game.campaign){
  const lines=typeof parcheminUi!=="undefined"&&c?parcheminUi.effectLines(c,code):[];
  // Dans une phrase (« Niveau 3 · fatigue réduite… », « terminé (fatigue réduite…) ») : la première lettre en minuscule.
  if(lines.length) return lines.map(l=>l.charAt(0).toLocaleLowerCase("fr")+l.slice(1)).join(" · ");
  if(code==="dispensary") return `blessures −${fmt(Math.round((1-effects.woundFactor)*100))} %`;
  return "";
}
// Ce que le niveau suivant apporte, la ligne sous « Améliorer » à la place de « Niveau N » (Idan, 2026-12-26 : « un
// template avec des briques et des valeurs conditionnelles ») : les places qu'il ajoute, s'il en ajoute (campaign.js,
// buildingPlacesAt), puis la phrase du bâtiment (camp-buildings.json, colonne amelioration) : « +1 place · Progrès plus
// rapides », « Blessures plus courtes ».
function campUpgradeGain(c,code){
  const rules=campaignRules(),row=rules.campBuildingRow(code),n=rules.buildingLevel(c,code);
  const places=rules.buildingPlacesAt?rules.buildingPlacesAt(code,n+1)-rules.buildingPlacesAt(code,n):0;
  return [places>0?`+${fmt(places)} place${places>1?"s":""}`:"",row?.amelioration||""].filter(Boolean).join(" · ");
}
// La brique « Améliorer » des parchemins (Idan, 2026-12-25 : la version du Sauna partout ; 2026-12-26 : « un template
// avec des briques et des valeurs conditionnelles »), la même sur tous les écrans, qui ne lui donnent que le code : son
// image et son titre viennent des données (camp-buildings.json : la vignette du dernier niveau, image_construction,
// Idan, 2027-01-01 : « Vignette 10 » ; sans elle, l'icône image_amelioration ; sinon la case d'attente ;
// « Améliorer » ou « Construire » et dans_la_phrase, sinon « la salle ») ; puis la ligne, le prix et les esclaves,
// grisée s'il manque de quoi payer ou si le bâtiment parent n'a pas encore ce niveau. La ligne, selon le cas : le
// chantier en cours, le niveau maximal, la condition, la même partout (« Ludus : niveau 4 requis », sans accord à faire),
// la salle du même bâtiment en chantier, sinon ce que le niveau apporte (campUpgradeGain).
function campUpgradeRow(c,code){
  const rules=campaignRules(),offer=campOffer(c,code);
  const row=rules.campBuildingRow(code)||{},icon=row.image_amelioration||null,vignette=row.image_construction||"";
  const title=(rules.buildingLevel(c,code)?"Améliorer ":"Construire ")+(row.dans_la_phrase||"la salle");
  if(offer.work||!offer.next) return dormitoryRow({attr:"",icon,vignette,wide:true,disabled:true,
    title:offer.work?"Amélioration en cours":"Niveau maximal",
    sub:offer.work?`Niveau ${fmt(offer.work.level)}, prêt dans ${campDays(offer.work.endDay-c.day)}`:""});
  return `<div class="build-offer">${slavesToggle()}${dormitoryRow({attr:`data-camp-build="${code}"`,icon,vignette,wide:true,title,sub:offer.sub,
    gold:offer.cost.gold,wood:offer.cost.wood,stone:offer.cost.stone,days:offer.cost.days,short:offer.lack,disabled:offer.disabled})}</div>`;
}
// Le prochain niveau d'un lieu, la même offre partout (la brique « Améliorer », les listes de Construction) : le chantier
// en cours, sinon le niveau suivant (null au niveau maximal), son prix (l'or, le bois et la pierre, Idan, 2026-12-24 ;
// avec des esclaves si la case est cochée), ce qui manque, la ligne, et s'il est grisé. Une salle à la fois : celle du
// même bâtiment déjà en chantier le dit (campaign.js, roomInWork).
function campOffer(c,code){
  const rules=campaignRules(),work=rules.buildingWork(c,code),next=rules.nextBuildingLevel(c,code);
  if(work||!next) return {work,next};
  const cost=campCost(next),lack=campLack(c,cost);
  const sub=next.locked?`${next.requires?.name||""} : niveau ${fmt(next.level)} requis`:next.busy?`${next.busy.name} en chantier`:campUpgradeGain(c,code);
  return {work:null,next,cost,lack,sub,disabled:lack.any||next.locked||Boolean(next.busy)};
}
// La carte qui ouvre la fenêtre Construction des salles (l'École de magie, les bâtiments d'entraînement) : son titre et
// sa ligne ; une salle en chantier les remplace, puisqu'on n'en bâtit qu'une à la fois.
function campPlansLabel(c,parent){
  const work=campaignRules().roomInWork?.(c,parent);
  return work?{title:"Chantier en cours",sub:work.name}:{title:"Construire une salle",sub:"Plans et chantiers"};
}
// La fenêtre « Construction des salles » d'un bâtiment à salles (l'École de magie, les bâtiments d'entraînement), à droite
// de son parchemin : chaque salle à construire, sa vignette, son prix ou la fin de son chantier ; les esclaves en pied.
// La vignette : la salle à son dernier niveau, même pour bâtir le premier (Idan, 2026-12-26 : « c'est l'effet Big Mac » ;
// 2027-01-01 : « Les miniatures des salles derniers niveaux partout ou on peut construire ou ameillorer »), la même que
// dans les listes de Construction (camp-buildings.json, image_construction) ; sans image encore, la case d'attente. Une
// salle à la fois : pendant un chantier, les autres attendent. close : l'attribut qui la ferme ; sub(row) : la ligne sous
// son nom (ce qu'elle entraîne).
function campPlansWindow(c,codes,{close,parent,vignette=row=>row.image_construction||"",sub=()=>""}){
  const rules=campaignRules(),busy=parent?rules.roomInWork?.(c,parent):null;
  const lines=codes.map(code=>{
    const row=rules.campBuildingRow(code),work=rules.buildingWork(c,code),line=sub(row),src=vignette(row);
    const art=src?`<img class="plan-vignette" src="${esc(src)}" alt="" loading="lazy">`:imageWaiting("plan-vignette");
    const head=art+'<div><strong>'+esc(row.nom)+'</strong>'+(line?'<small>'+esc(line)+'</small>':'');
    if(work)return '<article class="plan working">'+head+'<div class="price">'+DORMITORY_HOURGLASS+' Fin des travaux au jour '+work.endDay+'</div></div><em>En chantier</em></article>';
    const next=rules.nextBuildingLevel(c,code),cost=campCost(next),lack=campLack(c,cost);
    const chip=(key,name,label)=>{
      return '<span class="dorm-cost'+(lack[key]?' is-short':'')+'"><img src="assets/hud/picto-'+name+'.webp" alt="'+label+'">'+fmt(cost[key])+'</span>';
    };
    return '<article class="plan">'+head+'<div class="price">'+chip("gold","or","Or")+chip("wood","bois","Bois")+chip("stone","pierre","Pierre")+
      '<span class="dorm-days">'+DORMITORY_HOURGLASS+cost.days+' j</span></div></div><button type="button" class="cap-btn" data-camp-build="'+code+'" aria-label="Construire · '+esc(row.nom)+'"'+(lack.any||cost.locked||next.busy?' disabled':'')+'>Construire</button></article>';
  });
  const foot=busy?'<em>'+esc(busy.name)+' en chantier · fin des travaux au jour '+busy.construction.endDay+'</em>'
    :slavesToggle()+'<em>Coût en or +50 % · Durée divisée par deux</em>';
  return '<div class="plans-veil" '+close+' aria-hidden="true"></div><section class="dorm-sheet plans" role="dialog" aria-modal="true" aria-labelledby="plans-title">'+
    '<button class="plain-close croix" type="button" '+close+' aria-label="Fermer">×</button><header><h2 id="plans-title">Construction des salles</h2></header>'+
    '<div class="plans-grid">'+lines.join("")+'</div><footer>'+foot+'</footer></section>';
}
// Le chantier en cours, ou le bouton du prochain niveau avec son prix (grisé s'il manque de l'or ou, pour une salle de
// l'École de magie, si l'École n'a pas encore ce niveau).
function campBuildingAction(c,code,level,buttonClass="primary",icons=false){
  const rules=campaignRules(),work=rules.buildingWork(c,code),next=rules.nextBuildingLevel(c,code);
  if(work) return `<span class="building-work">Chantier en cours : niveau ${fmt(work.level)}, prêt dans ${campDays(work.endDay-c.day)}.</span>`;
  if(!next) return `<span class="building-work">Niveau maximal.</span>`;
  const cost=campCost(next),lack=campLack(c,cost);
  const price=icons?campCostIcons(cost,lack):campCostHtml(cost,lack);
  let why="";
  if(next.locked){
    const parent=esc(next.requires.name);
    why=icons?`<small>${parent} de niveau ${fmt(next.level)} requise</small>`:` · ${parent} niveau ${fmt(next.level)} requise`;
  }
  else if(next.busy) why=icons?`<small>${esc(next.busy.name)} en chantier</small>`:` · ${esc(next.busy.name)} en chantier`;
  return `<div class="building-action"><button type="button" class="${buttonClass}" data-camp-build="${esc(code)}"${lack.any||next.locked||next.busy?" disabled":""}>${level?"Améliorer : niveau "+fmt(next.level):"Construire"}</button>
      <span class="building-cost">${price}${why}</span></div>`;
}
// Les élèves d'une salle (Idan, 2026-12-30 : on les y affecte, ils y restent jusqu'à nouvel ordre ; un apprentissage ne
// prend pas de place) : ceux qu'on y a affectés, avec l'XP gagnée ce matin (xp : null s'il n'a rien gagné aujourd'hui)
// et ce qu'il apprend, où que ce soit (pendant qu'il apprend, il ne gagne rien à l'entraînement).
function schoolStudents(c,code){
  const rules=campaignRules();
  return (rules.roomAssignees?rules.roomAssignees(c,code):[]).map(m=>{
    const today=rules.schoolEntryOf?.(c,m.id);
    return {id:m.id,assigned:true,xp:today?.code===code?today.xp:null,...studentLearning(c,m)};
  });
}
// Ce qu'il apprend (un sort, une armure, l'empoisonnement) : {spell} ou {learn}, rien s'il n'apprend pas (ou pas encore).
function studentLearning(c,m){
  const rules=campaignRules(),spell=rules.spellStudy?.studyOf?.(c,m.id);
  if(spell&&!rules.spellStudy.isPlanned?.(spell)) return {spell:spell.spellName};
  const armor=rules.armorStudy?.studyOf?.(c,m.id);
  if(armor&&!rules.armorStudy.isPlanned?.(armor)) return {learn:`l’armure ${armor.type.toLocaleLowerCase("fr")}`};
  const poison=rules.poisonStudy?.studyOf?.(c,m.id);
  if(poison&&!rules.poisonStudy.isPlanned?.(poison)) return {learn:"l’empoisonnement"};
  return {};
}
// Ce qu'il fait dans sa salle aujourd'hui : il apprend, il a gagné son XP, il est en pause (en mission, au repos, retenu
// ailleurs) ou il commence demain. {label, busy, tip}.
function studentToday(c,e){
  const m=c.company.roster.find(x=>x.id===e.id),pause=typeof campPause==="function"?campPause(c,m):null;
  if(pause) return {label:"En pause",busy:true,tip:pause.now};
  if(e.spell) return {label:`Apprend ${e.spell}`};
  if(e.learn) return {label:`Apprend ${e.learn}`};
  if(e.xp!=null) return {label:`+${fmt(e.xp)} XP par jour`};
  const held=m?campaignRules().agenda?.reason(c,m.id):null;
  return held?{label:"En pause",busy:true,tip:held}:{label:"Dès demain"};
}
function schoolStudentsTitle(c,students){
  const name=id=>c.company.roster.find(m=>m.id===id)?.name||"?";
  return students.length?"Aujourd’hui : "+students.map(e=>`${name(e.id)} (${studentToday(c,e).label.toLocaleLowerCase("fr")})`).join(", ")
    :"Personne aujourd’hui";
}
// Qui s'y entraîne, sous la salle (Idan, 2026-12-01 : « dans les bâtiments, on voit qui s'y entraîne ») : sa petite
// fiche avec la fiche au survol (Idan, 2026-12-04 ; merc-card-ui.js), et au cartouche ce qu'il y fait aujourd'hui.
function campTraineesLine(c,code,level){
  if(!level||!(campaignRules().buildingPlaces?.(c,code)>0)) return "";
  const students=schoolStudents(c,code);
  if(!students.length) return "";
  const member=id=>c.company.roster.find(m=>m.id===id);
  const state=e=>{ const t=studentToday(c,e); return t.busy?{kind:"busy",label:"en pause",title:t.tip}:{kind:"ready",label:t.label.toLocaleLowerCase("fr")}; };
  const cards=students.map(e=>({e,m:member(e.id)})).filter(x=>x.m).map(({e,m})=>typeof renderMercMini==="function"
    ?renderMercMini(m,{state:state(e)}):`<b>${esc(m.name)}</b> ${esc(state(e).label)}`);
  return typeof renderMercMinis==="function"?`<div class="building-trainees">${renderMercMinis(cards)}</div>`
    :`<span class="building-trainees">Aujourd’hui : ${cards.join(" · ")}</span>`;
}
function campBuildingState(c,code,level){
  // Bâtiments d'entraînement (Idan, 2026-11-03) : ce que travaille la salle principale ou l'aile, devant son état.
  const trains=campaignRules().campBuildingRow(code)?.entraine,lead=trains?`${esc(trains)} · `:"";
  if(!level) return lead+"À construire";
  return lead+campBuildingLevelState(c,code,level);
}
// Le titre d'un poste (Intendant, Médecin, Directeur de l'École…), celui du menu Discuter de la fiche.
// Le nom d'un poste, accordé à son titulaire (la table des postes, camp-posts.js ; sans titulaire : au masculin).
function postNoun(key,holder=null){ return MercenairesCampPosts.postName(key,holder); }
// La carte du directeur, la même pour chaque poste (Idan, 2026-12-26 : « On fait en dessous, un composant directeur ») :
// nommé, son avatar à gauche, le titre du poste en police fine, son nom dessous en plus gros, l'icône de discussion à
// droite ; un clic sur l'avatar ou le nom ouvre sa fiche complète. Vacant : un carré + à la place de l'avatar, le titre et
// « Proposer le poste », qui ouvre le choix du titulaire (offer : son déclencheur). talk : ce qu'ouvre l'icône (par défaut,
// le menu Discuter de sa fiche) ; avatar : un portrait à part (l'ancien intendant) ; detail : sa bulle. small : la petite
// carte des lieutenants (portrait et nom en petit, sans icône de discussion) ; label : ce qu'on lit à la place du nom.
// open : ce qu'ouvrent l'avatar et le nom (sa fiche par défaut) ; "" pour rien (un marchand n'a pas de fiche).
// L'icône de discussion suit le bouton Discuter de sa fiche (full-sheet-ui.js, ficheParlable) : grisée quand il l'est,
// avec son texte en bulle, la discussion propre à un poste comprise (talk, l'intendant ; Idan, 2026-12-27). talk "disabled" :
// une discussion pas encore ouverte (les marchands).
function renderDirectorCard({holder=null,title="",avatar="",talk="",offer="",disabled=false,detail="",small=false,label="",open=null}={}){
  const kind=`carte-directeur${small?" carte-directeur--petite":""}`,bulle=detail?` data-bulle="${esc(detail)}"`:"";
  if(!holder){
    const off=disabled?" disabled":"";
    return `<div class="${kind} carte-directeur--vacant"${bulle}>
      <button type="button" class="cd-avatar cd-plus" ${offer}${off} aria-label="Proposer le poste"><span aria-hidden="true">+</span></button>
      <button type="button" class="cd-texte" ${offer}${off}><span class="cd-titre">${esc(title)}</span><span class="cd-nom">${esc(label||(disabled?"Aucun candidat disponible":"Proposer le poste"))}</span></button>
    </div>`;
  }
  const face=avatar||renderAvatar(holder,{variant:"compact",kind:"portrait"}),text=`<span class="cd-titre">${esc(title)}</span><span class="cd-nom">${esc(holder.name)}</span>`;
  const opens=open??`data-character-id="${esc(holder.id)}"`;
  const parlable=talk==="disabled"||typeof ficheParlable!=="function"?{ok:true}:ficheParlable(holder);
  const parle=parlable.ok?talk||`data-character-talk="${esc(holder.id)}"`
    :`aria-disabled="true"${parlable.raison?` data-bulle="${esc(parlable.raison)}"`:""}`;
  const parts=opens===""?`<span class="cd-avatar">${face}</span><span class="cd-texte">${text}</span>`
    :`<button type="button" class="cd-avatar" ${opens} aria-label="Fiche de ${esc(holder.name)}">${face}</button>
      <button type="button" class="cd-texte" ${opens}>${text}</button>`;
  return `<div class="${kind}"${bulle}>
      ${parts}
      ${small?"":`<button type="button" class="cd-parler" ${parle} aria-label="Discuter avec ${esc(holder.name)}"><img src="assets/creation/discussions-or.webp" alt=""></button>`}
    </div>`;
}
// La carte d'un mercenaire du registre du Dispensaire, la même pour les nominations, les sélections de l'école et les
// mercenaires présents : portrait, nom, titre, une information. La bulle du jeu porte l'intitulé, s'il y en a un.
function registerEntry(m,action,label,role,detail,locked=false,talk=false,extra=""){
  const bulle=label?` data-bulle="${esc([label+" "+m.name,role,detail].filter(Boolean).join(" · "))}"`:"";
  return `<button type="button" class="disp-entry" ${extra} ${action}="${esc(m.id)}"${locked?" disabled":""}${bulle}>
      ${renderAvatar(m,{variant:"compact"})}
      <span><strong>${esc(m.name)}</strong><em>${esc(role)}</em><b>${esc(detail)}</b></span>
      ${talk?'<img class="disp-talk" alt="Discuter" src="assets/hud/pictos-bas/discussions.webp">':""}
    </button>`;
}
// La jauge des places (celle du Dortoir) : « 2 / 3 places », les places libres, la barre.
function placesGauge(used,total,{icon="lit",count=fmt}={}){
  const free=Math.max(0,total-used),fill=total>0?Math.min(100,Math.round(used/total*1000)/10):0;
  return `<div class="dorm-places">${dormitoryIcon(icon)}<strong>${count(used)} / ${fmt(total)} places</strong><span>${count(free)} place${free>1?"s":""} libre${free>1?"s":""}</span></div>
    <div class="dorm-bar" role="meter" aria-label="Places occupées" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${used}"><i style="width:${fill}%"></i></div>`;
}
// Les mercenaires présents (Idan, 2026-12-26 : « un truc proche de B avec un bouton dont l'intitulé exact varie. Voir les
// blessés - Voir les mercenaires à l'entraînement […] On reprend le bouton du dispensaire […] On ouvre un parchemin comme
// le dispensaire, mais moins large (la taille du parchemin d'ouverture des marchands). On garde le titre en rouge […]
// Pour les endroits avec places limitées, on va reprendre la jauge du dortoir. On réserve deux phrases explicatives sur
// le lieu […] les cartes mercenaires : portrait / nom / titre / info contextuelle […] Une petite croix en haut à droite
// pour fermer le parchemin »). Un seul ouvert à la fois ; il se ferme en changeant de lieu, par la croix ou Échap.
const campPresence={open:null,page:0,pick:null};
const PRESENCE_PAGE=10;
function presenceReset(){ campPresence.open=null;campPresence.page=0;campPresence.pick=null; }
function presenceButton(key,title,sub){
  return dormitoryRow({attr:`data-presence-open="${esc(key)}" aria-pressed="${campPresence.open===key}"`,icon:"mercenaires",title,sub,chevron:true});
}
// Son titre, sous son nom (les cartes des mercenaires présents, l'encart d'un contrat de garde du corps).
function presenceTitle(m){
  const tags=typeof mercenaryTagLists==="function"?mercenaryTagLists([m]).get(m)||[]:[];
  return typeof characterTitle==="function"?characterTitle(m,tags)?.name||"":"";
}
// action : ce que fait le clic (par défaut, ouvrir sa fiche ; craft-ui.js : choisir l'artisan).
function presenceCard(m,{detail="",busy=false,tip="",action="data-character-id"}={}){
  return registerEntry(m,action,"",presenceTitle(m),detail,false,false,(busy?'data-busy ':"")+(tip?`data-bulle="${esc(tip)}"`:""));
}
// Le parchemin ouvert, à droite du parchemin du lieu : le titre, la jauge s'il y a des places, deux lignes sur le lieu,
// les cartes du registre du Dispensaire, dix par page (5 × 2).
// lead : la case du capitaine, en tête de la grille ; sans élève, la phrase vide prend le reste de la ligne.
// foot : le bouton du capitaine, en bas du parchemin.
// close : ce que fait sa croix (par défaut, refermer le parchemin ; « Assigner un professeur » revient à ses élèves).
// filter : le filtre « Disponibles » sous le titre (merc-card-ui.js, rolePickToggle), pour choisir quelqu'un pour un rôle.
// intro : l'offre du Cercle ou la recette de l'atelier. Seule l'offre habille le titre et réserve une rangée aux cartes.
function presenceSheet(key,{title,places=null,text="",cards=[],empty="",lead="",foot="",close="data-presence-close",
  filter=false,intro="",sheetClass="",pageSize=PRESENCE_PAGE}){
  if(campPresence.open!==key) return "";
  const all=lead?[lead,...cards]:cards;
  const pages=Math.max(1,Math.ceil(all.length/pageSize));
  campPresence.page=Math.max(0,Math.min(campPresence.page,pages-1));
  const shown=all.slice(campPresence.page*pageSize,(campPresence.page+1)*pageSize);
  if(lead&&!cards.length) shown.push(`<p class="presence-vide presence-vide--ligne">${esc(empty)}</p>`);
  return `<section class="dorm-sheet presence-sheet${sheetClass?" "+esc(sheetClass):""}" aria-label="${esc(title)}">
      <button type="button" class="sheet-close croix" ${close} aria-label="Fermer">×</button>
      <h2 class="presence-titre">${esc(title)}</h2>${filter?rolePickToggle(key,()=>{ campPresence.page=0;renderBuildingPage(); }):""}
      ${places?`<div class="presence-jauge">${placesGauge(places.used,places.total,{icon:"mercenaires"})}</div>`:""}
      <p class="presence-texte">${esc(text)}</p>${intro}
      ${shown.length?`<div class="disp-grid presence-cartes">${shown.join("")}</div>`:`<p class="presence-vide">${esc(empty)}</p>`}
      ${campPages(campPresence.page,pages,'data-presence-step="-1"','data-presence-step="1"')}
      ${foot?`<div class="presence-pied">${foot}</div>`:""}
    </section>`;
}
// Ce qu'on fait dans une salle d'entraînement, pour les deux lignes du parchemin (provisoire, à faire valider) : la
// compétence travaillée (camp-buildings.json : « entraine », ou la magie de son école).
function presenceTrainingText(row){
  const skill=row?.entraine||(row?.ecole?"Magie "+String(row.nom||"").replace(/^Salle\s+/,""):row?.code==="magic_school"?"Puissance magique":"");
  return skill?`L’entraînement permet de progresser en ${skill.charAt(0).toLocaleLowerCase("fr")+skill.slice(1).toLocaleLowerCase("fr")}.`:"";
}
// Les élèves d'une salle, le capitaine d'abord : ce qu'il y fait aujourd'hui ; ceux qu'on y a affectés ont une petite
// croix pour les en retirer (Idan, 2026-12-30 : « on peut les retirer » ; comme la case du capitaine, 2026-12-26).
function presenceTrainees(c,code){
  const member=id=>c.company.roster.find(m=>m.id===id),captain=c.company.captainId;
  return schoolStudents(c,code).map(e=>({e,m:member(e.id)})).filter(x=>x.m).sort((a,b)=>(b.m.id===captain)-(a.m.id===captain))
    .map(({e,m})=>{
      const t=studentToday(c,e),card=presenceCard(m,{detail:t.label,busy:Boolean(t.busy),tip:t.tip||""});
      if(!e.assigned) return card;
      return `<div class="presence-slot">${card}
      <button type="button" class="presence-retirer" data-training-remove="${esc(m.id)}" aria-label="Retirer ${esc(m.name)} de l’entraînement">×</button></div>`;
    });
}
// Affecter (Idan, 2026-12-30 : « Dans les salles, on change le bouton pour les affecter ») : le bouton en bas du parchemin,
// à la place de « S'entraîner personnellement » (Idan, 2026-12-26), grisé quand la salle est pleine ; il ouvre le registre
// de la compagnie dans le même parchemin : le capitaine d'abord, puis du meilleur au moins bon dans ce que travaille la
// salle ; une carte grisée dit pourquoi (un poste, l'aile d'un autre). La croix revient aux élèves.
function trainingAssignButton(c,code){
  const rules=campaignRules(),room=rules.trainingRooms?.(c).find(r=>r.code===code);
  if(!room) return "";
  const full=rules.roomPlacesUsed(c,code)>=room.places;
  return `<button type="button" class="cap-btn cap-btn--plein presence-affecter" data-training-pick="${esc(code)}"${full?' disabled data-bulle="Plus de place."':""}>Affecter</button>`;
}
// Ce qu'il fait aujourd'hui, pour le registre : son rôle (sa salle, son poste, son travail), sinon Pilier de comptoir, ou
// son état (ui.js, rosterStatus).
function trainingNow(c,m){
  const rules=campaignRules(),code=rules.trainingRoomOf(c,m),room=code?rules.trainingRooms(c).find(r=>r.code===code):null;
  if(room) return room.label||room.name;
  return typeof rosterStatus==="function"?rosterStatus(m).label:rolePickName(c,m);
}
function trainingPickCards(c,code){
  const rules=campaignRules(),room=rules.trainingRooms(c).find(r=>r.code===code),captain=c.company.captainId;
  if(!room) return [];
  // Sa valeur dans ce que travaille la salle, comme la fiche la montre (ui.js, shownNamedValue : une catégorie cachée, sa
  // meilleure arme ou sa meilleure famille ; Idan, 2026-12-31) ; sinon celle de la règle (school-training.js, valueOf).
  const value=m=>{
    const shown=!room.school&&typeof shownNamedValue==="function"?shownNamedValue(m,room.trains):NaN;
    return Math.round(Number.isFinite(shown)?shown:rules.schoolTraining?rules.schoolTraining.valueOf(m,room):0);
  };
  const trains=room.school||room.trains||"";
  return rolePickList(c,c.company.roster.filter(m=>!m.dungeon&&rules.trainingRoomOf(c,m)!==code))
    .sort((a,b)=>(b.id===captain)-(a.id===captain)||value(b)-value(a)).map(m=>{
      const check=rules.canAssignTraining(c,m,code);
      return registerEntry(m,"data-training-assign","Affecter",check.ok?trainingNow(c,m):check.reason,
        [trains,fmt(value(m))].filter(Boolean).join(" "),!check.ok,false,`data-training-room="${esc(code)}"`);
    });
}
// Le module complet d'une salle d'entraînement : le bouton (dans le parchemin du lieu) et le parchemin ouvert.
function presenceTraining(c,code,{button="À l’entraînement",title="À l’entraînement"}={}){
  const rules=campaignRules(),row=rules.campBuildingRow(code),n=schoolStudents(c,code).length;
  const total=Number(rules.buildingPlaces?.(c,code))||0,places=total?{used:rules.roomPlacesUsed?.(c,code)??n,total}:null;
  const picking=campPresence.pick===code;
  return {
    button:presenceButton(code,button,n?`${fmt(n)} mercenaire${n>1?"s":""}`:"Personne"),
    sheet:picking?presenceSheet(code,{title:"Affecter",places,text:presenceTrainingText(row),cards:trainingPickCards(c,code),
      empty:"Personne à affecter.",close:'data-training-pick=""',filter:true})
      :presenceSheet(code,{title,places,text:presenceTrainingText(row),foot:trainingAssignButton(c,code),
        cards:presenceTrainees(c,code),empty:"Aucun élève dans cette salle."})
  };
}
// Les lieutenants au Dortoir (Idan, 2026-12-26 : « On ajoute sous les quartiers des lieutenants 3 lignes de cases qu'on
// remplit avec les lieutenants. La carte est grisée quand on ne peut pas en nommer ») : six cases, une par quartier
// possible ; un lieutenant (sa fiche au clic), un quartier libre (proposer le poste), un quartier à construire (grisé).
const DORMITORY_LIEUTENANT_SLOTS=6;
function dormitoryLieutenants(c){
  if(typeof lieutenantRules!=="function") return "";
  const rules=lieutenantRules(),quarters=Number(campaignRules().lieutenantQuarters(c))||0,lieutenants=rules.lieutenantsOf(c);
  const candidates=rules.blocker(c)?[]:rules.candidates(c),title=postNoun("lieutenant");
  const nobody=(typeof lieutenantCopy==="function"&&lieutenantCopy().panel?.nobody)||"Aucun candidat disponible";
  const cards=Array.from({length:DORMITORY_LIEUTENANT_SLOTS},(_,k)=>{
    if(k<lieutenants.length) return renderDirectorCard({holder:lieutenants[k],title,small:true});
    if(k>=quarters) return renderDirectorCard({title,small:true,disabled:true,label:"Quartier à construire"});
    const why=rules.blocker(c,k-lieutenants.length)?.reason||(candidates.length?"":nobody);
    return renderDirectorCard({title,small:true,offer:'data-lieutenants-open="pick"',disabled:Boolean(why),label:"Proposer le poste",detail:why});
  });
  return `<div class="dorm-lieutenants">${cards.join("")}</div>`;
}
// Le titre de chaque niveau d'un bâtiment (Idan, 2026-12-26 : « Pour chaque bâtiment qui a un niveau, il nous faut un titre
// dans le même esprit et par niveau », comme « Paille humide » au Dortoir ; Chatty les a rédigés). Le texte d'attente
// pour un niveau sans titre.
const CAMP_LEVEL_TITLE_FALLBACK="Titre de niveau non-rédigé";
// Le titre d'un niveau (camp-building-level-titles.json, Idan84/Mercenaires#1094) ; sans titre, le texte d'attente.
let campLevelTitles=null;
function campLevelTitle(code,level){
  const rows=typeof game!=="undefined"?game.referenceData?.campBuildingLevelTitles?.rows:null;
  if(rows&&(!campLevelTitles||campLevelTitles.rows!==rows)) campLevelTitles={rows,map:new Map(rows.map(r=>[r.code+":"+r.niveau,r.titre]))};
  return campLevelTitles?.map.get(code+":"+level)||CAMP_LEVEL_TITLE_FALLBACK;
}
// Le sous-titre de niveau, le même sur tous les parchemins (Idan, 2026-12-26 : « On fait une sorte de composant sous titre
// niveau ») : le titre du niveau à gauche, « Niveau N » sur la même ligne, alignés par le bas ; dessous, ce que dit le niveau.
// Le sous-titre d'un parchemin : le nom du niveau et son numéro, rien dessous (Idan, 2026-12-27 : « Vire la ligne sous le
// nom. Elle ne doit jamais etre là »).
function levelSubtitle(name,level){
  return `<div class="sous-titre-niveau"><span class="stn-nom">${esc(name)}</span><span class="stn-niveau">Niveau ${fmt(level)}</span></div>`;
}
function campBuildingLevelState(c,code,level){
  const rules=campaignRules(),effect=campBuildingEffectText(code,rules.campBuildingEffects(c),c);
  const places=rules.buildingPlaces?rules.buildingPlaces(c,code):0;
  if(!places) return `Niveau ${fmt(level)}${effect?" · "+effect:""}`;
  // Les places de la salle, sans l'occupation (Idan, 2026-12-25 : « 1 place ») : qui s'y entraîne est affiché dessous.
  return `Niveau ${fmt(level)} · ${fmt(places)} place${places>1?"s":""}${effect?" · "+effect:""}`;
}
// Même pagination pour les registres de personnes, les salles et les stocks ; les flèches dorées du kit, celles de la
// galerie (roster-gallery-ui.js, rosterArrow ; Idan, 2027-01-01 : « On reprend les fleches dorées qu'on utilise partout ! »).
const kitArrow=right=>`<img src="assets/kit/fleches/${right?"droite":"gauche"}.webp" alt="">`;
function campPages(page,count,prev,next){
  if(count<2) return "";
  return `<nav class="camp-pages" aria-label="Pages du registre">
    <button type="button" ${prev} aria-label="Page précédente" ${page===0?"disabled":""}>${kitArrow(false)}</button>
    <span aria-live="polite">${page+1} / ${count}</span>
    <button type="button" ${next} aria-label="Page suivante" ${page===count-1?"disabled":""}>${kitArrow(true)}</button>
  </nav>`;
}

// L'entraînement du capitaine, le même bouton partout (Idan, 2026-12-25) : « Entraîner le capitaine ici » ; dans la salle
// choisie, le bouton rouge « Entraînement du capitaine », dont un clic libère sa place (« Oui, il libère la place ») : le
// capitaine repasse ses journées à la taverne dès demain. Rien hors des salles d'entraînement construites.
function captainTrainingButton(c,code){
  const rules=campaignRules();
  if(!rules.trainingRooms?.(c).some(room=>room.code===code)) return "";
  const cls="cap-btn captain-train";
  return rules.captainTraining(c)===code
    ?`<button type="button" class="${cls} is-chosen" data-captain-train="" aria-pressed="true">Entraînement du capitaine</button>`
    :`<button type="button" class="${cls}" data-captain-train="${esc(code)}">Entraîner le capitaine ici</button>`;
}

// Dialogue des bâtiments hors école. Les offres restent traitées par les gestionnaires du métier.
function openCampPicker(title,contents){
  const dialog=document.createElement("dialog");
  dialog.className="camp-picker";
  dialog.setAttribute("aria-label",title);
  let page=0;
  // Le filtre « Disponibles » des nominations (merc-card-ui.js) : la liste se redessine depuis sa première page.
  rolePick.repaints.set("picker",()=>{ if(dialog.isConnected){ page=0;paint(); } });
  function paint(){
    dialog.innerHTML=contents(page);
    dialog.querySelector("[data-picker-close]").focus({preventScroll:true});
  }
  function turn(step){
    if(!dialog.querySelector('[data-picker-step="'+step+'"]:enabled')) return;
    page+=step;
    paint();
  }
  dialog.addEventListener("close",()=>dialog.remove(),{once:true});
  dialog.addEventListener("wheel",pageWheel(turn),{passive:false});
  dialog.addEventListener("click",event=>{
    const button=event.target.closest("button");
    if(!button||button.disabled) return;
    const d=button.dataset;
    if(d.pickerStep){turn(Number(d.pickerStep));return;}
    dialog.close();
  });
  document.body.append(dialog);
  dialog.showModal();
  paint();
}
function postPickerPage(post,title,page){
  const c=game.campaign,steward=post==="steward";
  const list=steward?stewardCandidates(c):schoolPostCandidates(c,post);
  const skill=steward?"Intendance":masterSkill(post,list[0]).name;
  const {entries,count,current}=dispensaryUi.pageOf(rolePickList(c,list),page);
  const rows=entries.map(m=>{
    const locked=!(steward?stewardRules():schoolDirectorRules(post)).canOffer(c,m).ok;
    const detail=steward?"Intendance "+fmt(stewardSkill(m)):postSkillText(post,m);
    return dispensaryUi.registerEntry(m,steward?"data-steward-offer":"data-director-offer",
      locked?MercenairesRecruitDialogue.availableTomorrow:"Nommer",rolePickName(c,m),detail,locked,false,steward?"":`data-post="${esc(post)}"`);
  }).join("");
  return dispensaryUi.registerHtml(title,"Par niveau décroissant en "+skill,rows||"<p>Aucun candidat disponible.</p>",current,count,
    {close:"data-picker-close",prev:'data-picker-step="-1"',next:'data-picker-step="1"',filter:"picker"});
}
function openPostPicker(post){
  const title=post==="steward"?"Nommer un intendant":campPostCopy(post).panel.appoint;
  openCampPicker(title,page=>postPickerPage(post,title,page));
}

// École de magie (Idan, 2026-11-01) : une ligne par salle, une fois l'École construite.
function campRoomsList(c,code){
  const rules=campaignRules(),rooms=rules.campRoomCodes?rules.campRoomCodes(code):[];
  if(!rooms.length||!rules.buildingLevel(c,code)) return "";
  return `<div class="building-rooms">${rooms.map(room=>{
    const row=rules.campBuildingRow(room),level=rules.buildingLevel(c,room);
    return `<div class="building-room building-room--${esc(room)}">
        <div class="building-info"><strong data-bulle="${esc(row.description)}">${esc(row.nom)}</strong><span>${campBuildingState(c,room,level)}</span>${campTraineesLine(c,room,level)}</div>
        ${campBuildingAction(c,room,level)}${captainTrainingButton(c,room)}
      </div>`;
  }).join("")}</div>`;
}
// Les salles de la Taverne qui se construisent dans la fenêtre Construction, une fois : la Cantine (Idan, 2026-11-26 : « On
// ajoute la possibilité de construire dans la fenêtre construction ») et la Cave (Idan, 2026-12-23) ; leur calque
// n'apparaît dans la taverne qu'une fois construites (tavern-scene-ui.js). La Cantine s'améliore ensuite sur son écran.
const CAMP_BUILT_HERE=new Set(["canteen","cellar"]);
// La page d'un bâtiment : son encart (ses niveaux, un chantier par bâtiment), ses salles, ses élèves et ses ouvriers.
function campBuildingCard(c,code){
  const rules=campaignRules(),row=rules.campBuildingRow(code);
  if(!row||row.requiert||row.lieu) return "";
  const level=rules.buildingLevel(c,code);
  return `<article class="building-card building-card--care building-card--${esc(code)}">
      <div class="building-info"><strong data-bulle="${esc(row.description)}">${esc(row.nom)}</strong><span>${campBuildingState(c,code,level)}</span>${campTraineesLine(c,code,level)}</div>
      ${campBuildingAction(c,code,level)}${captainTrainingButton(c,code)}
      ${campRoomsList(c,code)}
      ${code==="magic_school"&&typeof studyListHtml==="function"?studyListHtml(c):""}
      ${code==="survival_academy"&&typeof armorStudyHtml==="function"?armorStudyHtml(c):""}
      ${code==="alchemy_lab"&&typeof poisonStudyHtml==="function"?poisonStudyHtml(c):""}
      ${code==="lumber_camp"&&typeof lumberHtml==="function"?lumberHtml(c):""}
      ${code==="miners_guild"&&typeof mineHtml==="function"?mineHtml(c):""}
      ${code==="pleasure_palace"&&typeof palaceHtml==="function"?palaceHtml(c):""}
      ${code==="alchemy_lab"&&typeof alchemyHtml==="function"?alchemyHtml(c):""}
      ${code==="dungeon"&&typeof dungeonHtml==="function"?dungeonHtml(c):""}
      ${code==="trainer_barn"&&typeof stableHtml==="function"?stableHtml(c):""}
    </article>`;
}

// Construction en parchemin (Idan, 2026-12-31 : « On le passe en mode parchemin, comme les autres. On y met 4 boutons à
// gauche : Bâtiments à construire, Bâtiments à améliorer, Salles à construire, Salles à améliorer. Chacun ouvre un
// parchemin ») : le parchemin à gauche, sur le fond de Chatty (Cruxor sur le chantier), son accroche, ses quatre cartes
// et « Demander conseil à son intendant » (à venir) ; chaque liste s'ouvre en grand, sur toute la largeur à droite
// (pages « construction » et « construction_liste » de parchemins.json) : trois grandes cartes par page et des flèches
// (« On fait 3 grandes cartes par page avec des fleches de slider ») ; chacune, l'image du lieu à son dernier niveau
// (« effet Big Mac ! », camp-buildings.json, image_construction ; sinon la case d'attente), son nom, ce que le niveau
// apporte, son prix, et le bouton capitaine (« un gros bouton capitaine avec construire »). Les salles, par bâtiment
// (« un mini menu à onglet […] pour voir les salles uniquement dans la page de leur batiment ») : les salles des
// bâtiments construits, la Cantine et la Cave sous la Taverne. Les bâtiments : ceux qui ont un prix (pas l'Enchanteur) ;
// le Dortoir s'améliore par son propre parchemin Construction. Un chantier par bâtiment, une salle à la fois.
// constructionAdvice : le conseil de l'intendant montré aujourd'hui (plus bas, showConstructionAdvice).
let constructionList=null,constructionPage=0,constructionTab=null,constructionAdvice=null;
const CONSTRUCTION_PER_PAGE=3;
const CONSTRUCTION_LISTS={
  build:{title:"Bâtiments à construire",noun:"bâtiment",action:"Construire",icon:"construire-batiment"},
  upgrade:{title:"Bâtiments à améliorer",noun:"bâtiment",action:"Améliorer",icon:"ameliorer-batiment"},
  rooms:{title:"Salles à construire",noun:"salle",action:"Construire",icon:"construire-salle"},
  room_upgrade:{title:"Salles à améliorer",noun:"salle",action:"Améliorer",icon:"ameliorer-salle"}
};
// Chaque lieu à construire ou à améliorer : son code, sa ligne, son niveau ; group, le bâtiment des salles.
function constructionEntries(c){
  const rules=campaignRules(),codes=rules.campBuildingCodes?rules.campBuildingCodes():[];
  return codes.map(code=>({code,row:rules.campBuildingRow(code),level:rules.buildingLevel(c,code)}))
    .filter(({row})=>row&&row.prix_base!=null)
    .map(e=>{
      const parent=e.row.requiert,tavern=CAMP_BUILT_HERE.has(e.code);
      if(!parent&&!tavern) return e.row.lieu?null:{...e,room:false};
      if(tavern) return {...e,room:true,group:"Taverne"};
      return rules.buildingLevel(c,parent)>0?{...e,room:true,group:rules.campBuildingRow(parent)?.nom||""}:null;
    }).filter(Boolean);
}
// Les quatre listes : à construire (pas encore bâti, chantier compris), à améliorer (bâti, sauf au niveau maximal).
function constructionListEntries(c,key){
  const rules=campaignRules(),room=key==="rooms"||key==="room_upgrade",upgrade=key==="upgrade"||key==="room_upgrade";
  return constructionEntries(c).filter(e=>e.room===room&&(upgrade
    ?e.level>0&&(rules.buildingWork(c,e.code)||rules.nextBuildingLevel(c,e.code))
    :!e.level));
}
const constructionCount=(c,key)=>constructionListEntries(c,key).length+(key==="upgrade"?1:0);
function constructionMenuRow(c,key){
  const {title,noun,icon}=CONSTRUCTION_LISTS[key],n=constructionCount(c,key);
  return dormitoryRow({attr:`data-construction-list="${key}" aria-pressed="${constructionList===key}"`,icon,title,
    sub:n?`${fmt(n)} ${noun}${n>1?"s":""}`:"Aucun"+(noun==="salle"?"e":""),chevron:true,disabled:!n});
}
parcheminBrique("construction_batiments",({c})=>constructionMenuRow(c,"build"));
parcheminBrique("amelioration_batiments",({c})=>constructionMenuRow(c,"upgrade"));
parcheminBrique("construction_salles",({c})=>constructionMenuRow(c,"rooms"));
parcheminBrique("amelioration_salles",({c})=>constructionMenuRow(c,"room_upgrade"));
// « On ajoute un 5ème bouton à gauche : Demander conseil à son intendant » ; ce qu'il conseille (Idan, 2026-12-31 :
// « J'aime bien 1+2+3+4 » ; « Oui, code avec ces seuils ») : game-core/building-advice.js, que campaign.js nourrit
// (buildingAdvice). La carte (« En bas à gauche, on met l'avatar de notre intendant. On marque Demander Conseil et en
// dessous, le nom de l'intendant ») ouvre son dialogue (« Ca ouvre la fenetre de dialogue avec 4 choix » ;
// steward-ui.js) : on choisit une des quatre listes, il répond (constructionAdviceFor) ; « Montre-moi » ouvre la liste à
// la page de sa carte (et à l'onglet de son bâtiment, pour une salle), la carte dans le cadre capitaine (la baguette du
// bouton capitaine ; showConstructionAdvice). Sans intendant, la carte grisée ; on ne lui parle pas quand il est loin du
// camp (la règle du bouton Discuter). Le conseil vaut pour le jour où on l'a demandé, jusqu'au prochain chantier ou au
// choix d'une autre liste. Ses phrases : building-advice.json.
const adviceCopy=code=>(game.referenceData?.buildingAdvice?.rows||[]).find(row=>row.code===code)?.phrase||"";
// Le lieu dans une phrase : dans_la_phrase, sinon son nom, l'article en minuscule (« la Meule ») ; « la Salle du Feu ».
const lieuDansLaPhrase=row=>row.dans_la_phrase||(/^(La |Le |Les |L’)/.test(row.nom)?row.nom.replace(/^./,x=>x.toLowerCase()):"la "+row.nom);
// Ce qui manque : « 200 PO, 40 bois et 200 pierres » (le nombre et son unité sur la même ligne).
function adviceMissing(m){
  const parts=[m.gold?`${fmt(m.gold)}\u00a0PO`:"",m.wood?`${fmt(m.wood)}\u00a0bois`:"",m.stone?`${fmt(m.stone)}\u00a0pierre${m.stone>1?"s":""}`:""].filter(Boolean);
  return parts.length>1?parts.slice(0,-1).join(", ")+" et "+parts.at(-1):parts[0]||"";
}
function constructionAdviceText(c,advice){
  if(advice.reason==="none") return adviceCopy("none");
  const rules=campaignRules(),row=rules.campBuildingRow(advice.code)||{nom:""};
  const values={action:rules.buildingLevel(c,advice.code)?"Améliorons":"Construisons",lieu:lieuDansLaPhrase(row),
    part:fmt(Math.round(100*(Number(advice.share)||0))),jours:fmt(Number(advice.days)||0),talents:fmt(Number(advice.talents)||0),
    manque:advice.missing?adviceMissing(advice.missing):""};
  const fill=text=>text.replace(/\{(\w+)\}/g,(all,key)=>values[key]??all);
  const key=advice.reason==="talents"?(advice.talents>1?"talents":"talent"):advice.reason;
  return [fill(adviceCopy(key)),advice.save?fill(adviceCopy("save")):""].filter(Boolean).join(" ");
}
const adviceToday=c=>constructionAdvice&&constructionAdvice.day===c.day?constructionAdvice:null;
// Son conseil pour une des quatre listes : { code (la carte, sauf rien ne presse), reason, …, list, day, text }, ou null.
function constructionAdviceFor(list){
  const c=game.campaign,rules=campaignRules();
  if(!c||!rules.buildingAdvice||!CONSTRUCTION_LISTS[list]) return null;
  const advice=rules.buildingAdvice(c,constructionListEntries(c,list).map(e=>e.code),{slaves:buildWithSlaves});
  return advice?{...advice,list,day:c.day,text:constructionAdviceText(c,advice)}:null;
}
// « Montre-moi » : la liste, à la page de sa carte (le Dortoir en tête des bâtiments à améliorer), dans le cadre capitaine.
function showConstructionAdvice(advice){
  const c=game.campaign,entry=c&&advice?.code?constructionListEntries(c,advice.list).find(e=>e.code===advice.code):null;
  if(!entry) return;
  constructionAdvice=advice;
  constructionList=advice.list;
  constructionTab=entry.room?entry.group:null;
  const shown=constructionListEntries(c,advice.list).filter(e=>!entry.room||e.group===entry.group);
  constructionPage=Math.floor((shown.findIndex(e=>e.code===entry.code)+(advice.list==="upgrade"?1:0))/CONSTRUCTION_PER_PAGE);
  renderCampBuildings();
}
// La carte : son portrait, « Demander conseil », son nom ; grisée sans intendant, ou quand il est loin du camp.
parcheminBrique("conseil_intendant",({c})=>{
  const intendant=campaignRules().intendantOf?.(c);
  if(!intendant) return dormitoryRow({attr:"data-construction-advice",icon:"conseil",title:"Demander conseil",sub:adviceCopy("no_intendant"),disabled:true});
  const parlable=typeof ficheParlable==="function"?ficheParlable(intendant):{ok:true};
  const face=typeof stewardPortrait==="function"?stewardPortrait(intendant,"compact"):"";
  return dormitoryRow({attr:"data-construction-advice",icon:null,face,title:"Demander conseil",sub:intendant.name,chevron:true,
    disabled:!parlable.ok,tip:parlable.ok?"":parlable.raison||""});
});
parcheminBrique("fermer_liste_construction",()=>'<button type="button" class="sheet-close croix" data-construction-list-close aria-label="Fermer la liste">×</button>');
// Une grande carte : l'image du dernier niveau, le nom, la ligne, le prix (ou le chantier) et le bouton capitaine.
function constructionCardHtml({art,name,sub,price="",button,advised=false}){
  const image=art?`<img class="construction-image" src="${esc(art)}" alt="" loading="lazy" decoding="async">`:imageWaiting("construction-image");
  return `<article class="construction-carte${advised?" construction-carte--conseil":""}">${image}<div class="construction-texte"><h3>${esc(name)}</h3><p>${esc(sub)}</p></div>`+
    `<div class="construction-prix">${price}</div>${button}</article>`;
}
function constructionCard(c,{code,row,level}){
  const offer=campOffer(c,code),action=CONSTRUCTION_LISTS[constructionList]?.action||"Construire",advised=adviceToday(c)?.code===code;
  const button=disabled=>`<button type="button" class="cap-btn cap-btn--plein construction-bouton" data-camp-build="${esc(code)}"${disabled?" disabled":""}>${action}</button>`;
  if(offer.work||!offer.next) return constructionCardHtml({art:row.image_construction,name:row.nom,button:button(true),advised,
    sub:offer.work?`En chantier : niveau ${fmt(offer.work.level)}, prêt dans ${campDays(offer.work.endDay-c.day)}`:"Niveau maximal"});
  const sub=level&&!offer.next.locked&&!offer.next.busy?[`Niveau ${fmt(offer.next.level)}`,offer.sub].filter(Boolean).join(" · "):offer.sub;
  return constructionCardHtml({art:row.image_construction,name:row.nom,sub,price:campCostIcons(offer.cost,offer.lack),button:button(offer.disabled),advised});
}
// Le Dortoir, en tête des bâtiments à améliorer : l'image de sa dernière qualité ; il ouvre son parchemin Construction.
function constructionDormitoryCard(c){
  const quality=campaignRules().dormitoryQuality(c);
  const best=(game.referenceData?.dormitoryQuality?.rows||[]).slice().sort((a,b)=>a.niveau-b.niveau).at(-1)?.image;
  return constructionCardHtml({art:best?DORMITORY_ART_DIR+best:null,name:"Dortoir",
    sub:c.company.camp.construction?"Chantier en cours":`Niveau ${fmt(quality.niveau)} · ${dormitoryPlacesLine(c)}`,
    button:'<button type="button" class="cap-btn cap-btn--plein construction-bouton" data-open-dormitory-build>Améliorer</button>'});
}
// La liste ouverte : les onglets des bâtiments (salles), trois cartes par page, les flèches de part et d'autre.
parcheminBrique("liste_construction",({c})=>{
  if(!constructionList) return "";
  let entries=constructionListEntries(c,constructionList),tabs="";
  if(constructionList==="rooms"||constructionList==="room_upgrade"){
    const groups=[...new Set(entries.map(e=>e.group))];
    if(!groups.includes(constructionTab)) constructionTab=groups[0]||null;
    tabs=`<nav class="construction-onglets" aria-label="Bâtiments">${groups.map(g=>
      `<button type="button" data-construction-tab="${esc(g)}" aria-pressed="${g===constructionTab}">${esc(g)}</button>`).join("")}</nav>`;
    entries=entries.filter(e=>e.group===constructionTab);
  }
  const cards=[...(constructionList==="upgrade"?[constructionDormitoryCard(c)]:[]),...entries.map(e=>constructionCard(c,e))];
  const pages=Math.max(1,Math.ceil(cards.length/CONSTRUCTION_PER_PAGE));
  constructionPage=Math.min(Math.max(0,constructionPage),pages-1);
  const arrow=(step,label,off)=>`<button type="button" class="construction-fleche" data-construction-step="${step}" aria-label="${label}"${off?" disabled":""}>${kitArrow(step>0)}</button>`;
  return tabs+`<div class="construction-slider">${arrow(-1,"Précédents",constructionPage===0)}<div class="construction-cartes">`+
    cards.slice(constructionPage*CONSTRUCTION_PER_PAGE,(constructionPage+1)*CONSTRUCTION_PER_PAGE).join("")+
    `</div>${arrow(1,"Suivants",constructionPage>=pages-1)}</div>`;
});
function renderCampBuildings(){
  const box=$("camp-buildings"),c=game.campaign;
  if(!box) return;
  if(!c){ box.innerHTML=""; return; }
  const ctx=(code,nom)=>({c,code,row:{nom},level:0});
  box.innerHTML=parcheminUi.render(parcheminUi.pageOf("construction"),ctx("construction","Construction"));
  const list=$("construction-list");
  if(list){
    list.hidden=!constructionList;
    list.innerHTML=constructionList?parcheminUi.render(parcheminUi.pageOf("construction_list"),ctx("construction_list",CONSTRUCTION_LISTS[constructionList].title)):"";
  }
  renderDormitory();
  renderBuildingPage();
}
function chooseConstructionList(key){
  constructionList=CONSTRUCTION_LISTS[key]&&constructionList!==key?key:null;
  constructionAdvice=null;
  constructionPage=0;
  constructionTab=null;
  renderCampBuildings();
}
function chooseConstructionTab(group){
  constructionTab=group;
  constructionPage=0;
  renderCampBuildings();
}

// La page d'un bâtiment (Idan, 2026-12-01 : « chaque bâtiment ait sa propre page une fois construit. Ecole de magie,
// palais des plaisirs etc... En gros, au même niveau que le dortoir. On fera ensuite les salles comme la cuisine de la
// Taverne » ; « on fera le graphisme de chaque page en détail plus tard ») : le menu du Château (le bouton du lieu,
// screen-ui.js) liste les bâtiments construits, sans leurs salles ni celles de la Taverne ; leur page reprend, en attendant
// son graphisme, leur encart de Construction (niveau, amélioration, salles, élèves, ouvriers…).
// Le Mémorial, qui n'est pas un bâtiment à construire, quitte Construction pour ce menu (sa page existe déjà). Les
// bâtiments du Village (la Cabane, la Guilde) n'y sont pas : on y va par le Village (Idan, 2026-12-30).
let buildingPageCode=null;
function builtCampBuildings(c=game.campaign){
  if(!c) return [];
  const rules=campaignRules();
  const built=(rules.campBuildingCodes?rules.campBuildingCodes():[]).map(code=>({code,row:rules.campBuildingRow(code)}))
    .filter(({code,row})=>row&&!row.requiert&&!row.lieu&&rules.buildingLevel(c,code)>0&&!villageBuildings().has(code))
    .map(({code,row})=>({key:code,label:row.nom}));
  const memorial=typeof memorialRules==="function"&&memorialRules()?[{key:"memorial",label:(typeof memorialCopy==="function"&&memorialCopy().name)||"Mémorial"}]:[];
  return [...built,...memorial];
}
// Les bâtiments du Village (parchemins.json, la page « village », tableau) : on y va par le Village, pas par le Château.
function villageBuildings(){
  const page=typeof parcheminUi!=="undefined"?parcheminUi.pageOf("village"):null;
  return new Set(page?.tableau||[]);
}
function openVillage(){
  buildingPageCode="village";
  presenceReset();
  if(typeof trainingBuildingUi!=="undefined") trainingBuildingUi.reset();
  renderBuildingPage();
}
function openBuildingPage(code){
  if(code==="village"){ openCampScene("village"); return; }
  if(code==="memorial"){ game.memorialOpen=null; if(typeof renderMemorial==="function") renderMemorial(); openCampScene("memorial"); return; }
  const row=campaignRules().campBuildingRow(code);
  if(!row) return;
  buildingPageCode=code;
  presenceReset();
  if(typeof magicSchoolUi!=="undefined") magicSchoolUi.reset();
  if((code==="dispensary"||code==="baths")&&typeof dispensaryUi!=="undefined") dispensaryUi.reset();
  if(typeof trainingBuildingUi!=="undefined") trainingBuildingUi.reset();
  renderBuildingPage();
  openCampScene("building");
  if(typeof gameAction==="function") gameAction("Destination : "+row.nom+".");
}
// En pause (la règle : game-core/agenda.js, pauseOf) : parti en mission (il a quitté sa salle et la reprend au retour si
// elle est libre ; Idan, 2026-12-30), ou blessé ; un fatigué apprend. Hors de toute salle, son apprentissage attend qu'il
// y revienne (un sous-rôle de l'entraînement). {now, planned} : ce qu'on écrit, ou null.
function campPause(c,m){
  if(!c||!m) return null;
  const rules=campaignRules(),pause=MercenairesAgenda.pauseOf(c,m,rules.awayOf);
  const fem=MercenairesRecruitDialogue.isFemale(m)?"e":"";
  if(pause==="mission") return {now:"en mission : reprend à son retour si sa place est libre",planned:"entre à son retour de mission si sa place est libre"};
  if(pause==="repos") return {now:`blessé${fem} : reprend une fois guéri${fem}`,planned:`entre une fois guéri${fem}`};
  if(rules.roleOf&&rules.roleOf(c,m)?.family!=="training") return {now:"hors de sa salle : reprend quand il y revient",planned:"entre quand il revient dans sa salle"};
  return null;
}

// Le poste d'un bâtiment (Idan, 2026-12-01 : les nominations « dans ma compagnie et dans chaque bâtiment ») : le médecin
// au Dispensaire, le directeur à l'École, chaque maître au sien (camp-posts.js).
function buildingPost(code){
  if(code==="dispensary") return "medic";
  const posts=typeof MercenairesSchoolDirector!=="undefined"?MercenairesSchoolDirector.POSTS||[]:[];
  return posts.find(p=>p.building===code)?.key||null;
}
function renderBuildingPost(post,panel){
  if(!post||!panel) return;
  if(post==="medic"){ if(typeof renderMedicPanel==="function") renderMedicPanel(panel); return; }
  if(typeof renderSchoolDirectorPanel==="function") renderSchoolDirectorPanel(post,panel);
}
// Le stock de l'Intendance dont le bâtiment se sert (Idan, 2026-12-01 : « Apprendre un sort […] on doit avoir l'action
// dans l'école de magie. Montures idem ») : les manuels à l'École, les montures sans cavalier à la Grange ; un clic ouvre
// le même menu qu'à l'Intendance (« Apprendre à… », « Proposer à… » et « Relâcher » ; deal-ui.js).
const BUILDING_STOCK={magic_school:{kind:"manual",title:"Manuels",empty:"Aucun manuel dans la bibliothèque."},
  trainer_barn:{kind:"mount",title:"Compagnons animaux",empty:"Aucun compagnon animal à l’Intendance."}};
function buildingStockHtml(c,code){
  const spec=BUILDING_STOCK[code];
  if(!spec||typeof stockGroups!=="function"||typeof renderStockTile!=="function") return "";
  const groups=stockGroups((c.company.stock||[]).filter(item=>!item.forSale&&item.itemType===spec.kind));
  const body=groups.length?`<div class="stock-groups">${groups.map(group=>`<section class="stock-group"><h3>${esc(group.category)}</h3>
      <ul class="stock-grid">${group.rows.map(renderStockTile).join("")}</ul></section>`).join("")}</div>`
    :`<p class="muted">${esc(spec.empty)}</p>`;
  return `<section class="building-stock" data-building-stock="${esc(spec.kind)}"><h4>${esc(spec.title)}</h4>${body}</section>`;
}
// Les pages sans écran à elles (parchemins.json, cle) : le parchemin et le tableau du centre, rien d'autre.
const SIMPLE_PAGES=new Set(["village","atelier"]);
function renderBuildingPage(){
  const box=$("building-view"),c=game.campaign;
  if(!box) return;
  // Le Village (Idan, 2026-12-30 : « elle ouvre justement vers une vue avec guilde des mineurs et cabane du
  // bucheron ») : le fond noir, son parchemin et, au centre, le tableau de ses bâtiments (parchemins.json, village).
  // L'Enchanteur, la page atelier (sans métier) : le fond noir et le parchemin, son titre seul pour l'instant ; les six
  // ateliers de métier passent par le gabarit des bâtiments d'entraînement (training-building-ui.js).
  const simple=c&&buildingPageCode&&typeof parcheminUi!=="undefined"?parcheminUi.pageOf(buildingPageCode):null;
  if(simple&&SIMPLE_PAGES.has(simple.cle)){
    box.classList?.remove("dispensary","baths","magic-school");
    box.classList?.add("training-building");
    box.style?.setProperty("--fond-salle","none");
    const code=buildingPageCode,place=code==="village"?{row:{code,nom:simple.titre},level:0}:{};
    box.innerHTML=parcheminUi.render(simple,{c,code,...place})+parcheminUi.tableau(simple,{c,code});
    return;
  }
  const row=c&&buildingPageCode?campaignRules().campBuildingRow(buildingPageCode):null;
  const dispensary=row&&buildingPageCode==="dispensary"&&typeof dispensaryUi!=="undefined";
  const baths=row&&buildingPageCode==="baths"&&typeof bathsUi!=="undefined"&&typeof dispensaryUi!=="undefined";
  box.classList?.toggle("dispensary",Boolean(dispensary||baths));
  box.classList?.toggle("baths",Boolean(baths));
  const school=row&&buildingPageCode==="magic_school"&&typeof magicSchoolUi!=="undefined"&&campaignRules().buildingLevel(c,buildingPageCode)>0;
  box.classList?.toggle("magic-school",Boolean(school));
  if(school){ magicSchoolUi.render(box,c); return; }
  if(dispensary||baths){ dispensaryUi.render(box,c,baths); return; }
  // Les bâtiments d'entraînement au gabarit des parchemins (training-building-ui.js), une fois construits.
  const training=row&&typeof trainingBuildingUi!=="undefined"&&trainingBuildingUi.handles(buildingPageCode)&&campaignRules().buildingLevel(c,buildingPageCode)>0;
  box.classList?.toggle("training-building",Boolean(training));
  if(training){ trainingBuildingUi.render(box,c,buildingPageCode); return; }
  if(!row){ box.innerHTML=""; return; }
  const post=buildingPost(buildingPageCode);
  box.innerHTML=`<p class="eyebrow">Bâtiment</p><h2>${esc(row.nom)}</h2>${row.description?`<p class="muted">${esc(row.description)}</p>`:""}
    ${post?`<div id="building-post-panel" class="steward-panel building-post-panel"></div>`:""}
    ${buildingStockHtml(c,buildingPageCode)}
    ${campBuildingCard(c,buildingPageCode)}`;
  renderBuildingPost(post,$("building-post-panel"));
}

// Écran Dortoir, d'après la maquette d'Idan (2026-11-14) : le fond de son niveau de qualité ; à gauche, le parchemin d'Idan
// (celui de la création du capitaine) : le nom de sa qualité et son niveau, les places (et une barre), les quartiers du
// lieutenant ; puis quatre lignes : agrandir, améliorer, construire un quartier du lieutenant (le prix et la durée de
// chacun), et mes mercenaires. Un seul chantier à la fois : pendant un chantier, il s'affiche et les trois lignes se
// grisent. Les icônes : découpées dans la maquette d'Idan en attendant les siennes (assets/dormitory/icones/).
const DORMITORY_ICON_DIR="assets/dormitory/icones/";
const DORMITORY_HOURGLASS='<svg class="dorm-hourglass" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5.5 2.8h13M5.5 21.2h13" stroke-width="2.2"/><path d="M7.4 2.8c0 4.6 3.6 6.1 3.6 9.2s-3.6 4.6-3.6 9.2M16.6 2.8c0 4.6-3.6 6.1-3.6 9.2s3.6 4.6 3.6 9.2"/><path d="M8.6 20.4c.6-2.4 2-3.4 3.4-4.4 1.4 1 2.8 2 3.4 4.4z" fill="currentColor" stroke="none"/></svg>';
// L'image ou le picto attendu (Idan, 2026-12-26 : « si on attend des images ou des pictos, on met un placeholder.
// Toujours. Ça nous rappelle qu'on doit le faire ») : une case hachurée à la place de l'image (styles.css).
function imageWaiting(cls=""){ return `<span class="image-attente${cls?" "+cls:""}" aria-hidden="true"></span>`; }
// Une icône du dortoir, ou une autre image du jeu par son chemin sous assets/ (« hud/pictos-bas/village »).
function dormitoryIcon(name){
  const src=name.includes("/")?`assets/${name}.webp`:`${DORMITORY_ICON_DIR}${name}.webp`;
  return `<img class="dorm-icon dorm-icon--${name.split("/").pop()}" src="${src}" alt="" aria-hidden="true">`;
}
// Le parchemin Construction du Dortoir, ouvert à droite (Idan, 2026-12-26).
let dormitoryBuildOpen=false;
function setDormitoryBuild(open){ dormitoryBuildOpen=Boolean(open); renderDormitory(); }
// Le prix : l'or, puis le bois et la pierre (Idan, 2026-12-24), chacun en rouge s'il manque ; short : l'or manque, ou
// {gold, wood, stone} (campLack).
function campCostIcons({gold,wood,stone,days},short){
  const lack=short&&typeof short==="object"?short:{gold:Boolean(short)};
  const chip=(kind,picto,n,label)=>`<span class="dorm-cost${kind?" dorm-cost--"+kind:""}${lack[kind||"gold"]?" is-short":""}"><img src="assets/hud/${picto}.webp" alt="">${fmt(n)}<span class="sr-only"> ${label}</span></span>`;
  return gold==null?"":`<span class="dorm-costs">${chip("","picto-or",gold,"PO")}${wood?chip("wood","picto-bois",wood,"bois"):""}${stone?chip("stone","picto-pierre",stone,"pierre"):""}</span><span class="dorm-days">${DORMITORY_HOURGLASS}${fmt(days)}<span aria-hidden="true"> j</span><span class="sr-only"> jour${days>1?"s":""}</span></span>`;
}
function dormitoryRow({attr,icon,face="",vignette="",wide=false,title,info="",sub,gold=null,wood=0,stone=0,days=null,disabled=false,short=false,tip="",chevron=false}){
  const cost=campCostIcons({gold,wood,stone,days},short);
  // La carte claire, la même partout : la carte de menu (un chevron) ou la carte d'action (un prix). Sans image (icon
  // null), la case d'attente à sa place, en attendant l'image (imageWaiting). face : un portrait à la place de
  // l'image ; vignette : une vignette 16:9 (la brique « Améliorer »), dans une case plus large (wide) où l'icône se
  // centre à défaut.
  const art=face||(vignette?`<img class="dorm-vignette" src="${esc(vignette)}" alt="" loading="lazy">`:icon?dormitoryIcon(icon):imageWaiting());
  return `<button type="button" class="dorm-row${chevron?"":" dorm-row--action"}${wide?" dorm-row--vignette":""}" ${attr}${disabled?" disabled":""}${tip?` data-bulle="${esc(tip)}"`:""}>
        <span class="dorm-row-icon">${art}</span>
        <span class="dorm-row-text"><b>${esc(title)}${info?`<i class="dorm-info" data-bulle="${esc(info)}">i</i>`:""}</b><small>${esc(sub)}</small></span>
        ${cost}${chevron?'<span class="dorm-chevron" aria-hidden="true">›</span>':""}
      </button>`;
}
// Les briques du Dortoir (le template des parchemins, parchemin-ui.js ; doc 23), rangées dans le registre commun : ce
// fichier est chargé avant le moteur. Chargé deux fois (dans un test), il garde ses premières briques.
function parcheminBrique(name,fn){
  const registry=globalThis.PARCHEMIN_BRIQUES||(globalThis.PARCHEMIN_BRIQUES={});
  if(!registry[name]) registry[name]=fn;
}
const dormitoryLack=(c,cost)=>cost?campLack(c,cost):{any:false};
// Le sous-titre : la qualité du Dortoir et son niveau, comme sur tous les parchemins.
parcheminBrique("sous_titre_dortoir",({c})=>{
  const quality=campaignRules().dormitoryQuality(c);
  return levelSubtitle(quality.nom,quality.niveau);
});
parcheminBrique("jauge_dortoir",({c})=>{
  const used=Number(campaignRules().dormitoryUsed(c))||0,capacity=Number(c.company.camp.dormitoryCapacity)||0;
  return placesGauge(used,capacity,{count:dormitoryPlacesText});
});
parcheminBrique("quartiers_dortoir",({c})=>`<p class="dorm-quarters">${dormitoryIcon("chevrons")}${esc(lieutenantQuartersLine(c))}</p>`);
parcheminBrique("lieutenants_dortoir",({c})=>dormitoryLieutenants(c));
// Les mercenaires sans le capitaine, comme la liste à côté (« 16 mercenaires »).
parcheminBrique("mes_mercenaires",({c})=>{
  const members=c.company.roster.filter(m=>m.id!==c.company.captainId).length;
  return dormitoryRow({attr:'data-open-camp-scene="mercenaries" data-destination="Mes mercenaires"',icon:"mercenaires",title:"Mes mercenaires",
    sub:`${fmt(members)} mercenaire${members>1?"s":""}`,chevron:true});
});
parcheminBrique("construction_dortoir",({c})=>dormitoryRow({attr:`data-dorm-build aria-pressed="${dormitoryBuildOpen}"`,icon:"construction",
  title:"Construction",sub:c.company.camp.construction?"Chantier en cours":"Aucun chantier",chevron:true}));
// Le parchemin Construction (Idan, 2026-12-26 : « Il ouvre un parchemin à droite avec les 3 boutons qu'on vient de
// retirer + bouton Construire une chambre VIP qui va rester grisé pour le moment ») ; « Réduit la fatigue » à la place
// du nom du prochain niveau.
parcheminBrique("fermer_construction",()=>'<button type="button" class="sheet-close croix" data-dorm-build-close aria-label="Fermer la construction">×</button>');
parcheminBrique("chantier_dortoir",({c})=>{
  const work=c.company.camp.construction;
  return work?`<p class="dorm-work">${DORMITORY_HOURGLASS}${campWorkText(work,c.day)}</p>`:"";
});
parcheminBrique("agrandir_dortoir",({c})=>{
  const work=c.company.camp.construction,expand=campCost(campaignRules().nextDormitoryExpansion(c)),lack=dormitoryLack(c,expand);
  return dormitoryRow({attr:"data-dorm-expand",icon:"agrandir",title:"Agrandir",sub:`+${fmt(expand.places)} places`,gold:expand.gold,wood:expand.wood,stone:expand.stone,days:expand.days,
    disabled:Boolean(work)||lack.any,short:lack});
});
parcheminBrique("ameliorer_dortoir",({c})=>{
  const work=c.company.camp.construction,upgrade=campCost(campaignRules().nextDormitoryQuality(c)),lack=dormitoryLack(c,upgrade);
  return upgrade
    ?dormitoryRow({attr:"data-dorm-quality",icon:"ameliorer",title:"Améliorer",sub:"Réduit la fatigue",gold:upgrade.gold,wood:upgrade.wood,stone:upgrade.stone,days:upgrade.days,
      info:`Renommée +${fmt(upgrade.renown)}, affinité +${fmt(upgrade.affinity)}${upgrade.fatigue?`, fatigue −${fmt(upgrade.fatigue)} %`:""}`,
      disabled:Boolean(work)||lack.any,short:lack})
    :dormitoryRow({attr:"data-dorm-quality",icon:"ameliorer",title:"Améliorer",sub:"Qualité maximale",disabled:true});
});
parcheminBrique("quartier_dortoir",({c})=>{
  const rules=campaignRules(),work=c.company.camp.construction,quarter=campCost(rules.nextLieutenantQuarter(c)),lack=dormitoryLack(c,quarter);
  const locked=Boolean(quarter&&rules.dormitoryQuality(c).niveau<quarter.quality);
  return quarter
    ?dormitoryRow({attr:"data-dorm-quarter",icon:"quartier",title:"Quartier du lieutenant",sub:locked?`Dortoir de niveau ${fmt(quarter.quality)} requis`:"Construire",
      gold:quarter.gold,wood:quarter.wood,stone:quarter.stone,days:quarter.days,tip:`Quartier du lieutenant n° ${fmt(quarter.number)}`,
      disabled:Boolean(work)||locked||lack.any,short:lack})
    :dormitoryRow({attr:"data-dorm-quarter",icon:"quartier",title:"Quartier du lieutenant",sub:"Tous construits",disabled:true});
});
parcheminBrique("chambre_vip",()=>dormitoryRow({attr:"data-dorm-vip",icon:"chambre-vip",title:"Construire une chambre VIP",sub:"À venir",disabled:true}));
// Le Dortoir et son parchemin Construction : le template (pages « dortoir » et « construction_dortoir » de
// parchemins.json). Le lieu et son niveau viennent de dormitory-quality.json, pas de camp-buildings.json.
function renderDormitory(){
  const box=$("dormitory-view"),c=game.campaign;
  if(!box||!c) return;
  const rules=campaignRules(),quality=rules.dormitoryQuality(c);
  if(quality.image&&typeof document!=="undefined"){
    document.body.style.setProperty("--dormitory-bg",`url("${new URL(DORMITORY_ART_DIR+quality.image,document.baseURI).href}")`);
  }
  const ctx=code=>({c,code,row:{nom:"Dortoir"},level:quality.niveau});
  box.innerHTML=parcheminUi.render(parcheminUi.pageOf("dormitory"),ctx("dormitory"));
  const build=$("dormitory-build");
  if(!build) return;
  build.hidden=!dormitoryBuildOpen;
  build.innerHTML=dormitoryBuildOpen?parcheminUi.render(parcheminUi.pageOf("dormitory_build"),ctx("dormitory_build")):"";
}

// Le prix payé dans le journal : l'or, le bois et la pierre, et les esclaves s'il y en a.
function campPaid(w){
  return [fmt(w.gold)+" PO",w.wood?fmt(w.wood)+" bois":"",w.stone?fmt(w.stone)+" pierre":""].filter(Boolean).join(", ")+(w.slaves?", avec des esclaves":"");
}
function startCampWork(result){
  if(!result.ok){ tavernLog(result.reason,"bad"); renderCampBuildings(); return; }
  const w=result.construction;
  if(w.kind==="building"){
    tavernLog(`Construction lancée : ${w.name} (niveau ${fmt(w.level)}), ${campPaid(w)}, prêt dans ${campDays(w.days)}.`,"gear");
    saveGame();
    renderGame();
    return;
  }
  tavernLog(w.kind==="lieutenant_quarter"
    ?`Construction lancée : quartier du lieutenant n° ${fmt(w.number)}, ${campPaid(w)}, prêt dans ${campDays(w.days)}.`
    :w.kind==="dormitory_quality"
    ?`Amélioration du dortoir lancée : ${w.name} (niveau ${fmt(w.level)}), ${campPaid(w)}, prêt dans ${campDays(w.days)}.`
    :`Agrandissement du dortoir lancé : ${campPaid(w)}, +${fmt(w.places)} places dans ${campDays(w.days)}.`,"gear");
  saveGame();
  renderGame();
}
function expandDormitory(){ startCampWork(campaignRules().startDormitoryExpansion(game.campaign,{slaves:buildWithSlaves})); }
function improveDormitory(){ startCampWork(campaignRules().startDormitoryQuality(game.campaign,{slaves:buildWithSlaves})); }
function buildLieutenantQuarter(){ startCampWork(campaignRules().startLieutenantQuarter(game.campaign,{slaves:buildWithSlaves})); }
function buildCampBuilding(code){ startCampWork(campaignRules().startBuilding(game.campaign,code,{slaves:buildWithSlaves})); }
// Le nom d'une salle dans le journal : « salle généraliste », « Ludus (Force) », « Salle du Feu ».
function trainingRoomWhere(room){
  return room.code==="magic_school"?"salle généraliste":room.code===room.building?`${room.name} (${room.trains})`:room.name;
}
function chooseCaptainTraining(code){
  const result=campaignRules().setCaptainTraining(game.campaign,code||null);
  if(!result.ok){ tavernLog(result.reason,"bad"); renderCampBuildings(); return; }
  const room=campaignRules().trainingRooms(game.campaign).find(r=>r.code===result.code);
  tavernLog(room?`Dès demain matin, le capitaine s’entraîne : ${trainingRoomWhere(room)}.`:"Dès demain, le capitaine se repose.","info");
  saveGame();
  renderGame();
}
// L'ordre d'affectation (Idan, 2026-12-30) : il quitte son rôle d'avant (salle, poste, travail), et s'entraîne dès demain matin.
function assignTrainingOrder(id,code){
  const result=campaignRules().assignTraining(game.campaign,id,code);
  if(!result.ok){ tavernLog(result.reason,"bad"); renderBuildingPage(); return; }
  tavernLog(MercenairesRecruitDialogue.fillFor(result.mercenary,"Dès demain matin, {prenom} s’entraîne : {salle}.",
    {salle:trainingRoomWhere(result.room)}),"info");
  campPresence.pick=null;campPresence.page=0;
  saveGame();
  renderGame();
}
function removeTrainingOrder(id){
  const result=campaignRules().removeTraining(game.campaign,id);
  if(!result.ok){ tavernLog(result.reason,"bad"); renderBuildingPage(); return; }
  tavernLog(MercenairesRecruitDialogue.fillFor(result.mercenary,"Dès demain, {prenom} se repose."),"info");
  saveGame();
  renderGame();
}

// Journal du matin : l'entraînement libre du jour (Idan, 2026-11-02) ; une ligne par bâtiment d'entraînement qui a des élèves (« Ludus : 2 élèves aujourd'hui. »).
function logSchoolDay(report){
  const rules=campaignRules(),count=new Map();
  for(const e of (report?.entries||[]).filter(e=>e.code)){
    const row=rules.campBuildingRow(e.code),building=row?.requiert||e.code;
    count.set(building,(count.get(building)||0)+1);
  }
  const rooms=rules.trainingRooms?rules.trainingRooms(game.campaign):[];
  const name=building=>rules.campBuildingRow(building)?.nom||rooms.find(room=>room.building===building)?.name||"École de magie";
  for(const [building,n] of count) tavernLog(`${name(building)} : ${fmt(n)} élève${n>1?"s":""} aujourd’hui.`,"turn");
}

// Journal du matin : les bâtiments (et les salles) qui montent d'un niveau.
function logCampBuildings(list){
  for(const b of list||[]){
    const effect=campBuildingEffectText(b.code,campaignRules().campBuildingEffects(game.campaign));
    tavernLog(`${b.name} : niveau ${fmt(b.level)} terminé${effect?" ("+effect+")":""}.`,"turn");
  }
}

// La blague « Big Mac » (Idan, 2027-01-01 : « Quand un batiment ou un salle est construit ou ameilloré dans les
// notifications ou dans le journal, on ajoute, là où on a de la place : La construction est terminée. […] Avec l'idée de
// remettre la vignette lvl10 et la version actuelle. Bien entendu, pour le dernier niveau, on change la blague ! ») : la
// phrase du chantier terminé (day-news.json), l'autre quand le lieu atteint son dernier niveau. Le dortoir aussi : sa
// qualité a un dernier niveau (dormitory-quality.json) ; ses places et les quartiers des lieutenants, non.
function campBuildJoke(code,level,day){
  const row=campaignRules().campBuildingRow(code);
  return dayPhrase(row&&level>=Number(row.niveaux)?"chantier_dernier_niveau":"chantier_termine",day);
}
function dormitoryBuildJoke(built,day){
  const top=Math.max(...(game.referenceData?.dormitoryQuality?.rows||[]).map(row=>Number(row.niveau)||0));
  const last=built.kind==="dormitory_quality"&&built.level>=top;
  return dayPhrase(last?"chantier_dernier_niveau":"chantier_termine",day);
}
// L'image d'un lieu à un niveau (camp-buildings.json, image_niveau : {n}, ou {nn} sur deux chiffres) ; sans, "".
function campLevelImage(row,level){
  const n=Math.max(1,Math.min(Number(row?.niveaux)||1,Math.round(Number(level)||1)));
  return row?.image_niveau?row.image_niveau.replace("{nn}",String(n).padStart(2,"0")).replace("{n}",String(n)):"";
}
// Les vignettes du chantier terminé : le lieu à son dernier niveau (ce qu'on avait commandé), puis sa version actuelle ;
// une seule au dernier niveau, aucune sans image.
function campBuildArt(code,level){
  const row=campaignRules().campBuildingRow(code);
  return [row?.image_construction||"",campLevelImage(row,level)].filter((src,i,all)=>src&&all.indexOf(src)===i);
}

// Journal du matin : le chantier terminé.
// Les chantiers du dortoir (agrandi, qualité, quartier du lieutenant). Elle s'appelait logCampWork, comme celle de la
// Cabane et de la Mine (lumber-ui.js), chargée après : celle-ci n'était jamais appelée (scripts/doublons.js, 2026-12-27).
function logDormitoryWork(built){
  if(!built) return;
  if(built.kind==="lieutenant_quarter"){
    tavernLog(`Le quartier du lieutenant n° ${fmt(built.number)} est prêt au dortoir.`,"turn");
  }else if(built.kind==="dormitory_quality"){
    tavernLog(`Le dortoir passe au niveau ${fmt(built.level)} : ${built.name}. Renommée +${fmt(built.renown)} ; affinité +${fmt(built.affinity)} pour ${fmt(built.members)} mercenaire${built.members>1?"s":""}.`,"turn");
  }else{
    tavernLog("Le dortoir est agrandi : +"+fmt(built.places)+" places, "+fmt(built.capacity)+" en tout.","turn");
  }
}

function initializeCampBuildingsUi(){
  if(typeof magicSchoolUi!=="undefined") magicSchoolUi.bind($("building-view"));
  if(typeof dispensaryUi!=="undefined") dispensaryUi.bind($("building-view"));
  if(typeof trainingBuildingUi!=="undefined") trainingBuildingUi.bind($("building-view"));
  if(typeof barnUi!=="undefined") barnUi.bind($("building-view"));
  document.addEventListener("click",event=>{
    const train=event.target.closest("[data-captain-train]"),presence=event.target.closest("[data-presence-open],[data-presence-close],[data-presence-step]");
    const pick=event.target.closest("[data-training-pick]"),assign=event.target.closest("[data-training-assign]");
    const remove=event.target.closest("[data-training-remove]");
    if(presence){
      if(presence.dataset.presenceStep) campPresence.page+=Number(presence.dataset.presenceStep);
      else{ const key=presence.dataset.presenceOpen;campPresence.open=key&&campPresence.open!==key?key:null;campPresence.page=0;campPresence.pick=null; }
      renderBuildingPage();
    }
    else if(pick){ campPresence.pick=pick.dataset.trainingPick||null;campPresence.page=0;renderBuildingPage(); }
    else if(assign) assignTrainingOrder(Number(assign.dataset.trainingAssign),assign.dataset.trainingRoom);
    else if(remove) removeTrainingOrder(Number(remove.dataset.trainingRemove));
    else if(train) chooseCaptainTraining(train.dataset.captainTrain);
    else if(event.target.closest("[data-dorm-expand]")) expandDormitory();
    else if(event.target.closest("[data-dorm-quality]")) improveDormitory();
    else if(event.target.closest("[data-dorm-quarter]")) buildLieutenantQuarter();
    else if(event.target.closest("[data-dorm-build]")) setDormitoryBuild(!dormitoryBuildOpen);
    else if(event.target.closest("[data-dorm-build-close]")) setDormitoryBuild(false);
    else if(event.target.closest("[data-camp-build]")){ constructionAdvice=null;buildCampBuilding(event.target.closest("[data-camp-build]").dataset.campBuild); }
    else if(event.target.closest("[data-construction-advice]")&&typeof openConstructionAdviceTalk==="function") openConstructionAdviceTalk();
    else if(event.target.closest("[data-construction-list]")) chooseConstructionList(event.target.closest("[data-construction-list]").dataset.constructionList);
    else if(event.target.closest("[data-construction-list-close]")) chooseConstructionList(null);
    else if(event.target.closest("[data-construction-tab]")) chooseConstructionTab(event.target.closest("[data-construction-tab]").dataset.constructionTab);
    else if(event.target.closest("[data-construction-step]")){ constructionPage+=Number(event.target.closest("[data-construction-step]").dataset.constructionStep);renderCampBuildings(); }
    // En arrivant au Dortoir, son parchemin Construction se referme (screen-ui.js) : on l'ouvre une fois la scène changée.
    else if(event.target.closest("[data-open-dormitory-build]")){ openCampScene("dormitory");setDormitoryBuild(true); }
    else if(event.target.closest("[data-open-building]")) openBuildingPage(event.target.closest("[data-open-building]").dataset.openBuilding);
    else if(event.target.closest("[data-open-tavern-place]")&&typeof openTavernPlace==="function") openTavernPlace(event.target.closest("[data-open-tavern-place]").dataset.openTavernPlace);
  });
  if(typeof pageWheel==="function"){
    // La page se borne au rendu (presenceSheet).
    const turn=pageWheel(step=>{ campPresence.page=Math.max(0,campPresence.page+step);renderBuildingPage(); });
    document.addEventListener("wheel",event=>{ if(campPresence.open&&event.target.closest?.(".presence-sheet")) turn(event); },{passive:false});
  }
  document.addEventListener("change",event=>{
    const slaves=event.target.closest?.("[data-build-slaves]");
    if(slaves) chooseBuildSlaves(slaves.checked);
  });
}
