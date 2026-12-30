"use strict";

// Postes du camp tenus par un mercenaire (il part en mission et dort au dortoir, Idan, 2026-12-01 ; ni entraînement ni corvée) :
// le directeur de l'École de magie (Idan, 2026-11-01) et les maîtres des bâtiments d'entraînement (Idan, 2026-11-03 :
// « Oui pour les maîtres ») : le Doctore au Ludus, le Vétéran à l'Académie de la survie, le Maître des lames au Cercle
// des Fines Lames ; l'Alchimiste au Labo d'alchimie (Idan, 2026-11-03 : « on va nommer un alchimiste comme chef de salle »).
// Le titulaire d'un poste : state.company[key + "Id"] (directorId, doctoreId, veteranId, bladeMasterId, alchemistId,
// pleasureMasterId, trainerId). Le Maître des plaisirs au Palais des plaisirs (Idan, 2026-11-04) ; le Dresseur à la Grange
// du dresseur (Idan, 2026-11-07).
// Nomination et retrait du poste : school-director.js ; aide à l'entraînement : school-training.js.
(function(root,factory){
  const node=typeof module!=="undefined"&&module.exports;
  const api=factory(node?require("./recruit-dialogue.js"):root.MercenairesRecruitDialogue);
  if(node) module.exports=api;
  root.MercenairesCampPosts=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(Words){
  // Le nom de chaque poste, le seul (audit, Idan, 2026-12-27 : « Directeur », « Directeur de l’École » et « directeur »
  // pour le même poste) : nom (les listes, le titre de sa carte, la fiche), court (le cartel sous son portrait), titre
  // (avec l'article, dans une phrase), ligne (dans une phrase, sans article), seul (le nom nu : « l’École a déjà un
  // directeur »). Accordés au féminin pour les postes (Idan, 2026-12-27 : « on garde l'accord pour les postes ») ; le
  // Vétéran, le Maître des lames, l'Alchimiste, le Maître des plaisirs et le Dresseur restent au masculin (Idan,
  // 2026-12-27 : « Garder le masculin »). Le lieutenant est un grade : invariable (Idan, 2026-11-29 : « Une femme est
  // lieutenant ou capitaine »).
  const NAMES={
    lieutenant:{nom:"Lieutenant",titre:"Le lieutenant",ligne:"lieutenant"},
    steward:{nom:"{Intendant|Intendante}",titre:"{L’intendant|L’intendante}",ligne:"{intendant|intendante}"},
    medic:{nom:"Médecin",titre:"{Le médecin|La médecin}",ligne:"médecin"},
    director:{nom:"{Directeur|Directrice} de l’École",court:"{Directeur|Directrice}",titre:"{Le directeur|La directrice} de l’École",
      ligne:"{directeur|directrice} de l’École",seul:"{directeur|directrice}"},
    doctore:{nom:"Doctore",titre:"{Le|La} Doctore",ligne:"Doctore"},
    veteran:{nom:"Vétéran",titre:"Le Vétéran",ligne:"Vétéran"},
    bladeMaster:{nom:"Maître des lames",titre:"Le Maître des lames",ligne:"Maître des lames"},
    alchemist:{nom:"Alchimiste",titre:"L’Alchimiste",ligne:"Alchimiste"},
    pleasureMaster:{nom:"Maître des plaisirs",titre:"Le Maître des plaisirs",ligne:"Maître des plaisirs"},
    trainer:{nom:"Dresseur",titre:"Le Dresseur",ligne:"Dresseur"}
  };
  // Le nom d'un poste sous une forme, accordé à m (sans titulaire : au masculin).
  function postName(key,m=null,form="nom"){
    const names=NAMES[key];
    if(!names) return "";
    const text=names[form]??(form==="court"?names.nom:form==="seul"?names.ligne:names.nom);
    return Words?Words.fill(text,{},Boolean(m)&&Words.isFemale(m)):text;
  }
  // place : le bâtiment (« Il faut d'abord construire le Ludus. ») ; short : le bâtiment dans une phrase (« Le capitaine
  // ne peut pas diriger le Ludus. »).
  const POSTS=[
    {key:"director",building:"magic_school",place:"l’École de magie",short:"l’École"},
    {key:"doctore",building:"ludus",place:"le Ludus",short:"le Ludus"},
    {key:"veteran",building:"survival_academy",place:"l’Académie de la survie",short:"l’Académie"},
    {key:"bladeMaster",building:"blade_circle",place:"le Cercle des Fines Lames",short:"le Cercle"},
    {key:"alchemist",building:"alchemy_lab",place:"le Labo d’alchimie",short:"le Labo"},
    // Le Maître des plaisirs (Idan, 2026-11-04 : « Le bâtiment a un chef, le maître des plaisirs » ; « Le maître augmente les
    // gains ») : skill, ce qu'on regarde pour le choisir (la salle principale du Palais n'entraîne rien).
    {key:"pleasureMaster",building:"pleasure_palace",place:"le Palais des plaisirs",short:"le Palais",skill:"Charisme"},
    // Le Dresseur (Idan, 2026-11-07 : « la grange du dresseur et y nommer un mercenaire maître. Ses compétences de dresseur
    // seront : Animal, Intelligence, Charisme, Intimidation ») : il aide à apprivoiser les montures (taming.js).
    {key:"trainer",building:"trainer_barn",place:"la Grange du dresseur",short:"la Grange",skill:"Compagnon animal"}
  ];
  const idKey=post=>post.key+"Id";
  const postByKey=key=>POSTS.find(post=>post.key===key)||null;
  const postOfBuilding=code=>POSTS.find(post=>post.building===code)||null;
  const holderId=(state,post)=>state?.company?.[idKey(post)]??null;
  function holderOf(state,post){
    const id=holderId(state,post);
    return id==null?null:(state.company.roster||[]).find(m=>m.id===id)||null;
  }
  // Le poste que tient ce mercenaire, ou null.
  function postOf(state,m){
    if(!m) return null;
    return POSTS.find(post=>{ const id=holderId(state,post); return id!=null&&id===m.id; })||null;
  }
  // Les titulaires en poste, par bâtiment : { magic_school: directeur, ludus: Doctore, … }.
  function mastersOf(state){
    const masters={};
    for(const post of POSTS){ const m=holderOf(state,post); if(m) masters[post.building]=m; }
    return masters;
  }
  // Ce qui empêche un mercenaire de tenir un poste du camp, la même règle pour tous les postes et le lieutenant : le
  // capitaine ; le cachot (Idan, 2026-11-04 : pas de poste) ; un contrat de garde du corps ; la recrue du jour (Idan, 2026-11-02 : un poste attend le
  // lendemain matin ; arrival) ; un lieutenant (il reste sur le terrain, Idan, 2026-10-25), l'intendant, le médecin ou un
  // autre poste. Pas la mission (Idan, 2026-12-27 : « On peut toujours nommer. Meme en mission. »). as : la fin de la phrase
  // (« être intendant », « diriger le Ludus ») ; except : le poste visé ("lieutenant", "steward", "medic" ou une clé de
  // POSTS). Les phrases s'accordent à lui ({Il|Elle}, « La Doctore »). {reason, arrival} ou null.
  function blocker(state,m,{as,except}={}){
    const company=state.company,id=key=>company[key]!=null&&company[key]===m.id;
    const say=text=>Words?Words.fill(text,{},Words.isFemale(m)):text;
    const holder=key=>`${postName(key,m,"titre")} ne peut pas ${as}.`;
    if(m.id===company.captainId) return {reason:`Le capitaine ne peut pas ${as}.`};
    if(m.dungeon) return {reason:say("{Il|Elle} est au cachot.")};
    // Sous contrat de garde du corps (Idan, 2026-12-30 : « C'est l'un ou l'autre ») : on le retire d'abord.
    if((company.guardContracts||[]).some(c=>c.memberId===m.id)) return {reason:say("{Il|Elle} est garde du corps au village.")};
    if(Number(m.contract?.joinDay)>state.day) return {reason:say("{Il|Elle} rejoint la compagnie demain matin."),arrival:true};
    if(except!=="lieutenant"&&(company.lieutenantIds||[]).includes(m.id))
      return {reason:`Un lieutenant ne peut pas ${as}.`};
    if(except!=="steward"&&id("intendantId")) return {reason:holder("steward")};
    if(except!=="medic"&&id("medicId")) return {reason:holder("medic")};
    const post=postOf(state,m);
    if(post&&post.key!==except) return {reason:holder(post.key)};
    return null;
  }
  // Il quitte la compagnie : ses postes se libèrent.
  function release(state,m){
    for(const post of POSTS) if(m&&holderId(state,post)===m.id) state.company[idKey(post)]=null;
  }

  return {POSTS,NAMES,postName,idKey,postByKey,postOfBuilding,holderOf,postOf,mastersOf,blocker,release};
});
