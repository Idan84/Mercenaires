"use strict";

// Tous les mercenaires, dans le dortoir (Idan, 2026-12-22 : « C'est une partie qui devrait être dans le dortoir » ;
// « un truc à la Facet ! … savoir à qui donner l'arc… donc beaucoup de choix » ; liste validée le même jour). Puis « les
// filtres sont pas clairs » : les filtres ne gardent que des faits, oui ou non (ce qu'il a en main, son arme de
// prédilection, l'armure qu'il porte, ce qu'il sait porter, les écoles où il a un sort…) ; le classement par compétence
// est à part, dans « Classer par », avec les filtres en haut à droite (« regroupe les tris en haut à droite avec les
// filtres »). Ce fichier calcule le profil de chaque membre et ordonne les facettes ; le filtre, les nombres, le
// classement et les rangs sont dans game-core/roster-facets.js. La galerie est dans roster-gallery-ui.js. La sélection n'est pas sauvegardée : c'est un réglage d'écran.

const ROSTER_FACETS=[
  {cle:"etat",titre:"État"},
  {cle:"affectation",titre:"Affectation"},
  {cle:"role",titre:"Rôle"},
  {cle:"en_main",titre:"En main"},
  {cle:"predilection",titre:"Arme de prédilection"},
  {cle:"armure_portee",titre:"Armure portée"},
  {cle:"sait_porter",titre:"Sait porter"},
  {cle:"ecoles",titre:"Écoles"},
  {cle:"monture",titre:"Compagnons animaux"},
  {cle:"aptitudes",titre:"Aptitudes"},
  {cle:"tags",titre:"Points forts"},
  {cle:"peuple",titre:"Peuple"},
  {cle:"culture",titre:"Culture"},
  {cle:"ascendance",titre:"Ascendance"},
  {cle:"reputation",titre:"Réputation"},
  {cle:"affinite",titre:"Affinité"},
  {cle:"salaire",titre:"Salaire"},
];
const ROSTER_ETATS=["Disponible","En mission","Blessé","Fatigué","Occupé au camp","Au cachot"];
// Les affectations (Idan, 2026-12-30 : un rôle, Officier, Travail ou Entraînement ; sans rôle, Pilier de comptoir ;
// role-names.json), dans cet ordre.
const ROSTER_AFFECTATIONS=["officer","work","training","none"];
const ROSTER_ARMURES=["Vêtement","Légère","Intermédiaire","Lourde"];
const ROSTER_SANS_ASCENDANCE="Sans ascendance",ROSTER_SANS_MONTURE="Sans compagnon",ROSTER_APPRIVOISEE="Compagnon apprivoisé";
const ROSTER_MAINS_NUES=MercenairesRecruitDialogue.noWeapon,ROSTER_SANS_ARMURE="Sans armure";
// Classer par : réputation, salaire, affinité, puis chaque compétence (armes par famille, écoles, métiers du camp).
const ROSTER_CLASSEMENTS=[["reputation","Réputation"],["salary",MercenairesRecruitDialogue.dailySalary],["affinity","Affinité"]];
let rosterFacetSelection={};
let rosterFacetSearch="";
let rosterFacetOpen="";
// L'arme de prédilection vient du style de combat (onglet Compétences), recalculé chaque matin et long à mesurer
// (environ 25 ms par membre) : une fois par jour et par membre, et seulement quand sa facette est ouverte ou cochée.
const rosterStyleCache={jour:null,parMembre:new Map()};

// Son état, d'après le cartel sous son portrait (ui.js, rosterStatus) : où il est, s'il est blessé ; au camp, disponible
// s'il n'a pas de rôle (comme le filtre « Disponibles » des listes, merc-card-ui.js) ; son rôle est son affectation
// (rosterFacetAffectation).
function rosterFacetEtat(c){
  const s=rosterStatus(c);
  if(s.kind==="away"||s.kind==="scheduled") return "En mission";
  if(c.dungeon) return "Au cachot";
  if(s.kind==="wounded") return "Blessé";
  if(s.kind==="fatigued") return "Fatigué";
  return s.free||s.arrival?"Disponible":"Occupé au camp";
}
// Son affectation : la famille de son rôle, ou Pilier de comptoir (campaign.js, roleOf et roleName).
function rosterFacetAffectation(c){
  const rules=game.campaign&&typeof campaignRules==="function"?campaignRules():null;
  if(!rules?.roleOf) return null;
  const role=rules.roleOf(game.campaign,c);
  return role?role.familyName:rules.roleName(game.campaign,c);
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
// Les métiers du camp, sans Artisanat : sa valeur ne se montre plus (Idan, 2026-12-31 ; skill-categories.js).
function rosterTrades(){
  return [...rosterSkillNames("Camp").filter(n=>!MercenairesSkillCategories.isCategory("camp",n)),...rosterSkillNames("Technique")];
}
// Son rôle : la ligne de tag-types.json de chacun de ses points forts (Soigneur, Magie, Tireur, CAC, Tank).
function rosterRoleOf(tagId,ctx){
  const rows=game.referenceData?.tagTypes?.rows||[],tree=ctx?.rules?.tree;
  if(!tree?.ancetres) return null;
  const inside=new Set([tagId,...tree.ancetres(tagId)]);
  return rows.find(r=>inside.has(r.groupe))?.nom||null;
}
function rosterNeedsStyle(){ return rosterFacetOpen==="predilection"||(rosterFacetSelection.predilection||[]).length>0; }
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
    const sets=[1,2].map(n=>[...new Set(["main","off"].map(slot=>itemIn(`weapon_set_${n}_${slot}`)).filter(Boolean))]);
    const hands=sets.flat();
    const armor=itemIn("armor");
    const ownMounts=items.filter(i=>i.mountCode&&(i.owner==null||i.owner===c.id));
    const species=[...new Set(ownMounts.map(i=>mounts.find(r=>r.code===i.mountCode)?.espece||i.category||i.name).filter(Boolean))];
    const ecoles=[...new Set((c.spells||[]).map(sp=>spellRows.find(r=>r.code===sp.code||r.nom===(sp.name||sp.nom))?.ecole||sp.school).filter(Boolean))];
    const armes={};
    for(const f of families) for(const a of f.armes){ const v=shownSkillValue(c,"martial",a);if(Number.isFinite(v)) armes[a]=Math.round(v); }
    const magie={};
    for(const s of schools){ const v=skillValue(c,"magic",s);if(Number.isFinite(v)) magie[s]=Math.round(v); }
    const metiers={};
    for(const t of trades){ const v=[skillValue(c,"camp",t),shownSkillValue(c,"craft",t)].find(Number.isFinite);if(Number.isFinite(v)) metiers[t]=Math.round(v); }
    const rep=starRules().personal(c.reputation);
    if(rep) ordres.reputation.set(rep.label,rep.level);
    const aff=captain?null:captainAffinity(c);
    const lien=aff?affinityPresentation(aff.total,c):null,coeurs=lien?.filled;
    const affLabel=coeurs==null?null:`${coeurs} cœur${coeurs>1?"s":""}`;
    if(affLabel) ordres.affinite.set(affLabel,coeurs);
    const salary=MercenairesTavern.dailySalaryOf(c);
    const tranche=Math.floor(salary/10)*10,salLabel=captain?null:`${tranche} à ${tranche+9} PO`;
    if(salLabel) ordres.salaire.set(salLabel,tranche);
    const title=characterTitle(c,ownTags);
    const primary=title?.tag||title?.tags?.[0];
    const role=primary?rosterRoleOf(primary.id,ctx):null;
    const lineage=primary?[primary.id,...ctx.rules.tree.ancetres(primary.id)]:[];
    return {character:c,sets,title,role,lineage,lien,id:c.id,nom:[c.firstName,c.familyName].filter(Boolean).join(" ")||c.name||"",capitaine:captain,
      valeurs:{
        etat:[rosterFacetEtat(c)],
        affectation:[rosterFacetAffectation(c)].filter(Boolean),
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
    case "affectation": {
      const rows=(typeof game!=="undefined"&&game.referenceData?.roleNames?.rows)||[];
      return values.sort(byList(ROSTER_AFFECTATIONS.map(k=>rows.find(r=>r.cle===k)?.nom).filter(Boolean)));
    }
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

// Le rang de la compagnie reste le même après filtrage.
function rosterRankLine(p,ranking){
  const r=ranking?.rangs[p.id];
  if(!r) return "";
  const rank=r.rang?`${fmt(r.rang)}<sup>${r.rang===1?"er":"e"}</sup> sur ${fmt(r.sur)}`:"Non classé";
  return `<span class="rank"><span>${esc(ranking.nom)}</span><b>${fmt(Math.round(r.score))}</b><small>${rank}</small></span>`;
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

if(typeof module!=="undefined"&&module.exports) module.exports={ROSTER_FACETS,ROSTER_ETATS,ROSTER_AFFECTATIONS,rosterFacetAffectation,ROSTER_CLASSEMENTS,rosterFacetEtat,rosterFacetProfiles,rosterFacetValues,rosterRankLine,rosterClassementOptions};
