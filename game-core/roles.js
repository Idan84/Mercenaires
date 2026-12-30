"use strict";

// Les rôles (Idan, 2026-12-30 : « A l'exception du Capitaine. Tous les mercenaires ont un rôle ») : un mercenaire a au
// plus un rôle, d'une de ces trois familles ; sans rôle, il est Pilier de comptoir (« c'est mieux que disponible »).
// - Officier : lieutenant, intendant, médecin, directeur de l'École et maîtres (camp-posts.js) ;
// - Travail : bûcheron, mineur, homme ou fille de joie (lumber.js), garde du corps (guard-contracts.js) ;
// - Entraînement : une salle (m.trainingRoom) ; les apprentissages en sont un sous-rôle.
// « On peut librement affecter n'importe qui n'importe où dans la limite de ce que le jeu nous permet. Il ne peut avoir
// qu'un rôle » : lui en donner un lui retire l'autre (vacate). Le capitaine : l'entraînement seulement.
// Module pur : il lit et écrit les données de chaque rôle là où elles sont (company, camp, mercenaire) ; les règles de
// chaque rôle restent dans leur module. Les noms : data/reference/role-names.json.
(function(root,factory){
  const node=typeof module!=="undefined"&&module.exports;
  const api=factory(node?require("./camp-posts.js"):root.MercenairesCampPosts,node?require("./history.js"):root.MercenairesHistory,
    node?require("./recruit-dialogue.js"):root.MercenairesRecruitDialogue);
  if(node) module.exports=api;
  root.MercenairesRoles=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(Posts,History,Words){
  const FAMILIES=["officer","work","training"];
  // Les travaux du camp : la liste de chacun dans company.camp (lumber.js, COURSES : Cabane, Guilde, Palais, ateliers),
  // lue à l'appel (lumber.js se charge après roles.js dans la page).
  const BASE_WORK_LISTS={lumber:"lumberjacks",mine:"miners",palace:"palaceWorkers"};
  function workLists(){
    const Lumber=globalThis.MercenairesLumber||(typeof module!=="undefined"&&module.exports?require("./lumber.js"):null);
    return Lumber?Object.fromEntries(Object.entries(Lumber.COURSES).map(([course,c])=>[course,c.key])):BASE_WORK_LISTS;
  }
  // Les officiers à part des postes des bâtiments : l'intendant et le médecin (leur titulaire, leur date de nomination,
  // les jours comptés dans son historique).
  const OFFICES=[{key:"steward",id:"intendantId",since:"intendantSince",days:"stewardDays"},
    {key:"medic",id:"medicId",since:"medicSince",days:"medicDays"}];
  const rows=data=>Array.isArray(data)?data:(data?.rows||[]);

  const company=state=>state?.company||{};
  const isCaptain=(state,m)=>Boolean(m)&&m.id===company(state).captainId;
  // Son poste d'officier : "lieutenant", "steward", "medic", une clé de camp-posts.js, ou null.
  function officerKeyOf(state,m){
    if(!m) return null;
    const c=company(state);
    for(const o of OFFICES) if(c[o.id]!=null&&c[o.id]===m.id) return o.key;
    const post=Posts?Posts.postOf(state,m):null;
    if(post) return post.key;
    if((c.lieutenantIds||[]).includes(m.id)) return "lieutenant";
    return null;
  }
  // Son travail au camp : "lumber", "mine", "palace", un atelier ("blacksmith"…), ou null.
  function workOf(state,m){
    const camp=company(state).camp||{},lists=workLists();
    return m?Object.keys(lists).find(course=>(camp[lists[course]]||[]).some(e=>e.id===m.id))||null:null;
  }
  // Son contrat de garde du corps, ou null.
  const guardOf=(state,m)=>m?(company(state).guardContracts||[]).find(c=>c.memberId===m.id)||null:null;

  // Le rôle tel qu'il est enregistré : {family, key}, ou null. L'officier passe d'abord.
  function storedRoleOf(state,m){
    const officer=officerKeyOf(state,m);
    if(officer) return {family:"officer",key:officer};
    if(guardOf(state,m)) return {family:"work",key:"guard"};
    const work=workOf(state,m);
    if(work) return {family:"work",key:work};
    if(m?.trainingRoom) return {family:"training",key:m.trainingRoom};
    return null;
  }

  // Lui retirer son rôle (keep : celui qu'on lui donne et qu'il garde, "officer:<clé>", "work:<clé>" ou "training").
  // L'officier : ses jours en poste vont dans son historique. Retourne ce qu'il a quitté.
  function vacate(state,m,{keep=null}={}){
    const left=[];
    if(!m) return left;
    const c=company(state),day=Number(state.day)||0;
    const since=key=>Math.max(0,day-(Number(c[key])||day));
    const addDays=(key,days)=>{ if(!History) return; const h=History.historyOf(m); h[key]=(Number(h[key])||0)+days; };
    for(const o of OFFICES){
      if(keep==="officer:"+o.key||c[o.id]==null||c[o.id]!==m.id) continue;
      addDays(o.days,since(o.since)); c[o.id]=null; delete c[o.since]; left.push(o.key);
    }
    for(const post of Posts?Posts.POSTS:[]){
      if(keep==="officer:"+post.key||c[post.key+"Id"]!==m.id) continue;
      addDays(post.key+"Days",since(post.key+"Since")); c[post.key+"Id"]=null; delete c[post.key+"Since"]; left.push(post.key);
    }
    if(keep!=="officer:lieutenant"&&(c.lieutenantIds||[]).includes(m.id)){
      c.lieutenantIds=c.lieutenantIds.filter(id=>id!==m.id); left.push("lieutenant");
    }
    const camp=c.camp||{};
    for(const [course,list] of Object.entries(workLists())){
      if(keep==="work:"+course||!(camp[list]||[]).some(e=>e.id===m.id)) continue;
      camp[list]=camp[list].filter(e=>e.id!==m.id); left.push(course);
    }
    if(keep!=="work:guard"&&guardOf(state,m)){ c.guardContracts=c.guardContracts.filter(x=>x.memberId!==m.id); left.push("guard"); }
    if(keep!=="training"&&m.trainingRoom){ delete m.trainingRoom; left.push("training"); }
    return left;
  }

  // Les noms (role-names.json), accordés au mercenaire.
  function createRoles({reference}={}){
    const NAMES=new Map(rows(reference?.roleNames).map(r=>[r.cle,r.nom]));
    const fill=(text,m)=>Words?Words.fill(text,{},Boolean(m)&&Words.isFemale(m)):text;
    // Le nom d'un rôle ou d'une famille (« work », « lumber », « none »…), accordé à m.
    const nameOf=(key,m=null)=>fill(NAMES.get(key)||"",m);
    return {FAMILIES,workLists,nameOf,isCaptain,officerKeyOf,workOf,guardOf,storedRoleOf,vacate};
  }

  return {createRoles,FAMILIES,workLists,isCaptain,officerKeyOf,workOf,guardOf,storedRoleOf,vacate};
});
