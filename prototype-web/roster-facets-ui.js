"use strict";

// Tous les mercenaires, dans le dortoir (Idan, 2026-12-22 : « C'est une partie qui devrait être dans le dortoir » ;
// « un truc à la Facet ! … savoir à qui donner l'arc… donc beaucoup de choix » ; liste validée le même jour). Puis « les
// filtres sont pas clairs » : les filtres ne gardent que des faits, oui ou non (ce qu'il a en main, son arme de
// prédilection, l'armure qu'il porte, ce qu'il sait porter, les écoles où il a un sort…) ; le classement par compétence
// est à part, dans « Classer par », avec les filtres en haut à droite (« regroupe les tris en haut à droite avec les
// filtres »). Ce fichier calcule le profil de chaque membre et dessine les facettes ; le filtre, les nombres, le
// classement et les rangs sont dans game-core/roster-facets.js. Le contenu et les fonctions d'abord ; la mise en page
// viendra de Chatty. La sélection n'est pas sauvegardée : c'est un réglage d'écran.

const ROSTER_FACETS=[
  {cle:"etat",titre:"État"},
  {cle:"role",titre:"Rôle"},
  {cle:"en_main",titre:"En main"},
  {cle:"predilection",titre:"Arme de prédilection"},
  {cle:"armure_portee",titre:"Armure portée"},
  {cle:"sait_porter",titre:"Sait porter"},
  {cle:"ecoles",titre:"Écoles"},
  {cle:"monture",titre:"Monture et animaux"},
  {cle:"aptitudes",titre:"Aptitudes"},
  {cle:"tags",titre:"Points forts"},
  {cle:"peuple",titre:"Peuple"},
  {cle:"culture",titre:"Culture"},
  {cle:"ascendance",titre:"Ascendance"},
  {cle:"reputation",titre:"Réputation"},
  {cle:"affinite",titre:"Affinité"},
  {cle:"salaire",titre:"Salaire"},
];
const ROSTER_ETATS=["Disponible","En mission","Blessé","Fatigué","À un poste","Occupé au camp","Au cachot"];
const ROSTER_ARMURES=["Vêtement","Légère","Intermédiaire","Lourde"];
const ROSTER_SANS_ASCENDANCE="Sans ascendance",ROSTER_SANS_MONTURE="Sans monture",ROSTER_APPRIVOISEE="Monture apprivoisée";
const ROSTER_MAINS_NUES="Mains nues",ROSTER_SANS_ARMURE="Sans armure";
// Classer par : réputation, salaire, affinité, puis chaque compétence (armes par famille, écoles, métiers du camp).
const ROSTER_CLASSEMENTS=[["reputation","Réputation"],["salary","Salaire quotidien"],["affinity","Affinité"]];
let rosterFacetSelection={};
let rosterFacetSearch="";
const rosterFacetOpen=new Set(["etat"]);
// L'arme de prédilection vient du style de combat (onglet Compétences), recalculé chaque matin et long à mesurer
// (environ 25 ms par membre) : une fois par jour et par membre, et seulement quand sa facette est ouverte ou cochée.
const rosterStyleCache={jour:null,parMembre:new Map()};

// Son état, d'après le cartel sous son portrait (ui.js, rosterStatus).
function rosterFacetEtat(c){
  const company=game.campaign?.company,s=rosterStatus(c);
  if(s.kind==="away"||s.kind==="scheduled") return "En mission";
  if(c.dungeon) return "Au cachot";
  if(s.kind==="wounded") return "Blessé";
  if(s.kind==="fatigued") return "Fatigué";
  if(s.label==="Disponible"||s.label==="Disponible demain") return "Disponible";
  const poste=company&&(c.id===company.intendantId||(company.medicId!=null&&c.id===company.medicId)
    ||(typeof MercenairesCampPosts!=="undefined"&&MercenairesCampPosts.postOf(game.campaign,c)));
  return poste?"À un poste":"Occupé au camp";
}

// Les familles d'armes de la fiche (character-sheet-copy.json, skills_layout), et leurs armes (skills.json).
function rosterWeaponFamilies(){
  const layout=game.referenceData?.characterSheetCopy?.skills_layout||{};
  return [...(layout.corps_a_corps||[]),...(layout.tir||[]),"Boucliers"]
    .map(famille=>({famille,armes:skillChildren(famille).filter(a=>martialWeaponFamily(a)===famille)}))
    .filter(f=>f.armes.length);
}
function rosterSkillNames(domain){
  return (game.referenceData?.skills?.rows||[]).filter(r=>String(r.domaine||"")===domain).map(r=>r.nom);
}
function rosterSchools(){ return rosterSkillNames("Magie").filter(n=>n!=="Sort à créer"); }
function rosterTrades(){ return [...rosterSkillNames("Camp"),...rosterSkillNames("Technique")]; }
// Son rôle : la ligne de tag-types.json de chacun de ses points forts (Soigneur, Magie, Tireur, CAC, Tank).
function rosterRoleOf(tagId,ctx){
  const rows=game.referenceData?.tagTypes?.rows||[],tree=ctx?.rules?.tree;
  if(!tree?.ancetres) return null;
  const inside=new Set([tagId,...tree.ancetres(tagId)]);
  return rows.find(r=>inside.has(r.groupe))?.nom||null;
}
function rosterNeedsStyle(){ return rosterFacetOpen.has("predilection")||(rosterFacetSelection.predilection||[]).length>0; }
// Ses armes de prédilection (style de combat : guerrier, tireur ou mage ; « Estoc » deux fois : une seule).
function rosterPredilection(c){
  const day=game.campaign?.day??null;
  if(rosterStyleCache.jour!==day){ rosterStyleCache.jour=day;rosterStyleCache.parMembre.clear(); }
  if(!rosterStyleCache.parMembre.has(c.id)){
    let armes=[];
    try{ armes=[...new Set((typeof ficheStyleRules==="function"?ficheStyleRules()?.styleOf(c)?.arme:null)||[])]; }catch(e){ armes=[]; }
    rosterStyleCache.parMembre.set(c.id,armes);
  }
  return rosterStyleCache.parMembre.get(c.id);
}

// Le profil d'un membre pour game-core/roster-facets.js, et l'ordre d'affichage des valeurs (ordres).
function rosterFacetProfiles(members){
  const ref=game.referenceData||{},company=game.campaign?.company,ctx=typeof companyTagContext==="function"?companyTagContext():null;
  const tags=typeof mercenaryTagLists==="function"?mercenaryTagLists(members,ctx):new Map();
  const families=rosterWeaponFamilies(),schools=rosterSchools(),trades=rosterTrades();
  const mounts=ref.mounts?.rows||[],spellRows=ref.spells?.rows||[],style=rosterNeedsStyle();
  const ordres={reputation:new Map(),affinite:new Map(),salaire:new Map()};
  const profiles=members.map(c=>{
    const captain=company?.captainId===c.id;
    const ownTags=tags.get(c)||[];
    const apt=typeof ficheAptitudes==="function"?ficheAptitudes(c):null;
    const slots=c.equipment?.slots||{},items=c.items||[];
    const itemIn=slot=>slots[slot]==null?null:items.find(i=>String(i.id)===String(slots[slot]))||null;
    const hands=[1,2].flatMap(n=>[itemIn(`weapon_set_${n}_main`),itemIn(`weapon_set_${n}_off`)]).filter(Boolean);
    const armor=itemIn("armor");
    const ownMounts=items.filter(i=>i.mountCode&&(i.owner==null||i.owner===c.id));
    const species=[...new Set(ownMounts.map(i=>mounts.find(r=>r.code===i.mountCode)?.espece||i.category||i.name).filter(Boolean))];
    const ecoles=[...new Set((c.spells||[]).map(sp=>spellRows.find(r=>r.code===sp.code||r.nom===(sp.name||sp.nom))?.ecole||sp.school).filter(Boolean))];
    const armes={};
    for(const f of families) for(const a of f.armes){ const v=shownSkillValue(c,"martial",a);if(Number.isFinite(v)) armes[a]=Math.round(v); }
    const magie={};
    for(const s of schools){ const v=skillValue(c,"magic",s);if(Number.isFinite(v)) magie[s]=Math.round(v); }
    const metiers={};
    for(const t of trades){ const v=[skillValue(c,"camp",t),skillValue(c,"craft",t)].find(Number.isFinite);if(Number.isFinite(v)) metiers[t]=Math.round(v); }
    const rep=starRules().personal(c.reputation);
    if(rep) ordres.reputation.set(rep.label,rep.level);
    const aff=captain?null:captainAffinity(c);
    const coeurs=aff?affinityPresentation(aff.total,c).filled:null;
    const affLabel=coeurs==null?null:`${coeurs} cœur${coeurs>1?"s":""}`;
    if(affLabel) ordres.affinite.set(affLabel,coeurs);
    const salary=Number(c.contract?.dailySalary??c.salary)||0;
    const tranche=Math.floor(salary/10)*10,salLabel=captain?null:`${tranche} à ${tranche+9} PO`;
    if(salLabel) ordres.salaire.set(salLabel,tranche);
    return {id:c.id,nom:[c.firstName,c.familyName].filter(Boolean).join(" ")||c.name||"",capitaine:captain,
      valeurs:{
        etat:[rosterFacetEtat(c)],
        role:[...new Set(ownTags.map(t=>rosterRoleOf(t.id,ctx)).filter(Boolean))],
        en_main:hands.length?[...new Set(hands.map(i=>i.name||i.category).filter(Boolean))]:[ROSTER_MAINS_NUES],
        predilection:style?rosterPredilection(c):[],
        armure_portee:[armor?.category||ROSTER_SANS_ARMURE],
        sait_porter:(apt?.ports||[]).filter(p=>p.oui).map(p=>p.nom),
        ecoles,
        monture:[...species,...(ownMounts.some(i=>i.tamedBy===c.id)?[ROSTER_APPRIVOISEE]:[]),...(ownMounts.length?[]:[ROSTER_SANS_MONTURE])],
        aptitudes:(apt?.aptitudes||[]).map(a=>a.nom),
        tags:ownTags.map(t=>t.name),
        peuple:c.people?[c.people]:[],
        culture:c.culture?[c.culture]:[],
        ascendance:[c.ascendance||ROSTER_SANS_ASCENDANCE],
        reputation:rep?[rep.label]:[],
        affinite:affLabel?[affLabel]:[],
        salaire:salLabel?[salLabel]:[],
      },
      scores:{armes,magie,metiers},
      tri:{reputation:Number(c.reputation)||0,salary:captain?null:salary,affinity:aff?.total??null}};
  });
  return {profiles,ordres,families,schools,trades};
}

// L'ordre des valeurs d'une facette : l'ordre du jeu quand il y en a un, sinon l'alphabet.
function rosterFacetValues(facet,counts,{ordres,families,schools}){
  const values=[...counts.keys()];
  const alpha=(a,b)=>a.localeCompare(b,"fr");
  const byList=list=>(a,b)=>{ const i=list.indexOf(a),j=list.indexOf(b);return (i<0?99:i)-(j<0?99:j)||alpha(a,b); };
  const last=(...special)=>(a,b)=>special.indexOf(a)-special.indexOf(b)||alpha(a,b);
  const weapons=families.flatMap(f=>f.armes);
  switch(facet.cle){
    case "etat": return values.sort(byList(ROSTER_ETATS));
    case "en_main": case "predilection": return values.sort(byList([...weapons,ROSTER_MAINS_NUES]));
    case "armure_portee": return values.sort(byList([...ROSTER_ARMURES,ROSTER_SANS_ARMURE]));
    case "sait_porter": return values.sort(byList(ROSTER_ARMURES));
    case "ecoles": return values.sort(byList(schools));
    case "ascendance": return values.sort(last(ROSTER_SANS_ASCENDANCE));
    case "monture": return values.sort(last(ROSTER_APPRIVOISEE,ROSTER_SANS_MONTURE));
    case "reputation": return values.sort((a,b)=>(ordres.reputation.get(b)??0)-(ordres.reputation.get(a)??0));
    case "affinite": return values.sort((a,b)=>(ordres.affinite.get(b)??0)-(ordres.affinite.get(a)??0));
    case "salaire": return values.sort((a,b)=>(ordres.salaire.get(a)??0)-(ordres.salaire.get(b)??0));
    default: return values.sort(alpha);
  }
}

function rosterFacetValueHtml(facet,value,n){
  const on=(rosterFacetSelection[facet.cle]||[]).includes(value);
  return `<label class="roster-facet-value${!n&&!on?" is-zero":""}${on?" is-on":""}">
      <input type="checkbox" data-roster-facet="${esc(facet.cle)}" value="${esc(value)}"${on?" checked":""}${!n&&!on?" disabled":""}>
      <span>${esc(value)}</span><em>${fmt(n)}</em></label>`;
}

function renderRosterFacetPanel(view,info){
  const box=$("roster-facets");
  if(!box) return;
  const style=rosterNeedsStyle();
  box.innerHTML=ROSTER_FACETS.map(facet=>{
    const counts=view.nombres[facet.cle];
    // L'arme de prédilection ne se calcule qu'à l'ouverture de sa facette : fermée, elle n'a pas encore de valeurs.
    const lazy=facet.cle==="predilection"&&!style;
    if(!counts?.size&&!lazy) return "";
    const values=lazy?[]:rosterFacetValues(facet,counts,info);
    const n=(rosterFacetSelection[facet.cle]||[]).length;
    const open=!lazy&&(rosterFacetOpen.has(facet.cle)||n>0);
    return `<details class="roster-facet" data-roster-facet-group="${esc(facet.cle)}"${open?" open":""}>
      <summary>${esc(facet.titre)}${n?`<span class="roster-facet-count">${fmt(n)}</span>`:""}</summary>
      <div class="roster-facet-values">${values.map(v=>rosterFacetValueHtml(facet,v,counts.get(v))).join("")}</div>
    </details>`;
  }).join("");
}

// Les filtres actifs au-dessus de la liste : chacun se retire d'un clic ; « Tout effacer ».
function renderRosterActive(view,total){
  const box=$("roster-active");
  if(!box) return;
  const chips=ROSTER_FACETS.flatMap(facet=>(rosterFacetSelection[facet.cle]||[]).map(value=>
    `<button type="button" class="roster-chip" data-roster-chip="${esc(facet.cle)}" data-value="${esc(value)}" title="Retirer ce filtre">${esc(facet.titre)} : ${esc(value)} <span aria-hidden="true">×</span></button>`));
  const any=chips.length||rosterFacetSearch;
  box.innerHTML=`<span class="roster-shown">${fmt(view.liste.length)} sur ${fmt(total)}</span>${chips.join("")}
    ${any?`<button type="button" class="roster-clear" data-roster-clear>Tout effacer</button>`:""}`;
}

// Classé par une compétence : sous le nom, sa valeur et son rang dans la compagnie (« Arc 93 · 1er sur 21 »).
function rosterRankLine(profile,classement){
  const r=classement?.rangs?.[profile.id];
  if(!r) return "";
  const rang=r.rang?`${fmt(r.rang)}<sup>${r.rang===1?"er":"e"}</sup> sur ${fmt(r.sur)}`:"non classé";
  return `<span class="roster-rank-line"><b>${esc(classement.nom)}</b> ${fmt(Math.round(r.score))} · ${rang}</span>`;
}

// Le menu « Classer par » : réputation, salaire, affinité ; les armes par famille ; les écoles ; les métiers du camp.
function rosterClassementOptions(info){
  const opt=(value,label)=>`<option value="${esc(value)}">${esc(label)}</option>`;
  const group=(label,options)=>options.length?`<optgroup label="${esc(label)}">${options.join("")}</optgroup>`:"";
  return [
    ...ROSTER_CLASSEMENTS.map(([v,l])=>opt(v,l)),
    ...info.families.map(f=>group(f.famille,f.armes.map(a=>opt("armes:"+a,a)))),
    group("Écoles de magie",info.schools.map(s=>opt("magie:"+s,s))),
    group("Métiers du camp",info.trades.map(t=>opt("metiers:"+t,t))),
  ].join("");
}
function renderRosterClassement(info){
  const select=$("roster-sort");
  if(!select) return;
  if(select.dataset.rempli!=="1"&&info.families.length){ select.innerHTML=rosterClassementOptions(info);select.dataset.rempli="1"; }
  if([...select.options].some(o=>o.value===rosterSortKey)) select.value=rosterSortKey;
  else{ rosterSortKey="reputation";select.value=rosterSortKey; }
}

// Appelé par renderMercenaryRoster (ui.js) : le classement, les facettes, les filtres actifs et la liste.
function renderRosterWithFacets(members){
  const api=typeof MercenairesRosterFacets!=="undefined"?MercenairesRosterFacets:null;
  if(!api) return false;
  const info=rosterFacetProfiles(members);
  renderRosterClassement(info);
  const view=api.view(info.profiles,ROSTER_FACETS,rosterFacetSelection,{recherche:rosterFacetSearch,cle:rosterSortKey,descendant:rosterSortDescending});
  const byId=new Map(members.map(m=>[m.id,m]));
  renderRosterFacetPanel(view,info);
  renderRosterActive(view,info.profiles.length);
  $("initial-squad").innerHTML=view.liste.length
    ?view.liste.map(p=>characterRow(byId.get(p.id),p.capitaine,rosterRankLine(p,view.classement))).join("")
    :`<p class="roster-empty">Aucun mercenaire ne correspond à ces filtres.</p>`;
  rosterDefileVoir("initial-squad");rosterDefileVoir("roster-facets");
  return true;
}

// Les flèches d'une colonne (la liste ou les filtres) : allumées s'il reste à voir de leur côté.
function rosterDefileVoir(id){
  const liste=$(id);
  if(!liste||typeof document==="undefined") return;
  for(const fleche of document.querySelectorAll(`[data-roster-defile="${id}"]`)){
    const bas=Number(fleche.dataset.sens)>0;
    fleche.classList.toggle("is-on",bas?liste.scrollTop+liste.clientHeight<liste.scrollHeight-1:liste.scrollTop>1);
  }
}
// Un clic : la liste défile d'une rangée de cartes ; les filtres, d'un tiers de leur hauteur.
function rosterDefile(id,sens){
  const liste=$(id);
  if(!liste) return;
  const carte=liste.querySelector(".roster-card");
  const pas=id==="initial-squad"&&carte?carte.offsetHeight+(parseFloat(getComputedStyle(liste).rowGap)||0):liste.clientHeight/3;
  liste.scrollBy({top:sens*pas,behavior:"smooth"});
}

function toggleRosterFacet(key,value,on){
  const list=new Set(rosterFacetSelection[key]||[]);
  if(on) list.add(value); else list.delete(value);
  rosterFacetSelection={...rosterFacetSelection,[key]:[...list]};
  if(!list.size) delete rosterFacetSelection[key];
  renderMercenaryRoster();
}

function bindRosterFacets(){
  const panel=$("roster-facets"),active=$("roster-active"),search=$("roster-search");
  panel?.addEventListener("change",event=>{
    const box=event.target.closest("[data-roster-facet]");
    if(box) toggleRosterFacet(box.dataset.rosterFacet,box.value,box.checked);
  });
  // Les facettes ouvertes restent ouvertes d'un rendu à l'autre (toggle ne remonte pas : on l'écoute à la capture).
  // L'arme de prédilection se calcule quand on ouvre sa facette.
  panel?.addEventListener("toggle",event=>{
    const group=event.target.closest?.("[data-roster-facet-group]");
    if(!group) return;
    const key=group.dataset.rosterFacetGroup,wasOpen=rosterFacetOpen.has(key);
    if(group.open) rosterFacetOpen.add(key); else rosterFacetOpen.delete(key);
    if(key==="predilection"&&group.open&&!wasOpen) renderMercenaryRoster();
    rosterDefileVoir("roster-facets");
  },true);
  active?.addEventListener("click",event=>{
    const chip=event.target.closest("[data-roster-chip]");
    if(chip){ toggleRosterFacet(chip.dataset.rosterChip,chip.dataset.value,false);return; }
    if(event.target.closest("[data-roster-clear]")){
      rosterFacetSelection={};rosterFacetSearch="";
      if(search) search.value="";
      renderMercenaryRoster();
    }
  });
  search?.addEventListener("input",()=>{ rosterFacetSearch=search.value;renderMercenaryRoster(); });
  $("roster-panel")?.addEventListener("click",event=>{
    const fleche=event.target.closest("[data-roster-defile]");
    if(fleche) rosterDefile(fleche.dataset.rosterDefile,Math.sign(Number(fleche.dataset.sens)||0));
  });
  for(const id of ["initial-squad","roster-facets"]){
    const liste=$(id);
    liste?.addEventListener("scroll",()=>rosterDefileVoir(id),{passive:true});
    if(liste&&typeof ResizeObserver!=="undefined") new ResizeObserver(()=>rosterDefileVoir(id)).observe(liste);
  }
}

if(typeof module!=="undefined"&&module.exports) module.exports={ROSTER_FACETS,ROSTER_ETATS,ROSTER_CLASSEMENTS,rosterFacetEtat,rosterFacetProfiles,rosterFacetValues,rosterRankLine,rosterClassementOptions,renderRosterWithFacets};
