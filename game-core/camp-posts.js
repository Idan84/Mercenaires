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
  const api=factory();
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.MercenairesCampPosts=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  // noun : le titre seul ; title : le titulaire (« Le Doctore ne peut pas être intendant. ») ; place : le bâtiment
  // (« Il faut d'abord construire le Ludus. ») ; short : le bâtiment dans une phrase (« Le capitaine ne peut pas diriger
  // le Ludus. »).
  const POSTS=[
    {key:"director",building:"magic_school",noun:"directeur",title:"Le directeur de l’École",place:"l’École de magie",short:"l’École"},
    {key:"doctore",building:"ludus",noun:"Doctore",title:"Le Doctore",place:"le Ludus",short:"le Ludus"},
    {key:"veteran",building:"survival_academy",noun:"Vétéran",title:"Le Vétéran",place:"l’Académie de la survie",short:"l’Académie"},
    {key:"bladeMaster",building:"blade_circle",noun:"Maître des lames",title:"Le Maître des lames",place:"le Cercle des Fines Lames",short:"le Cercle"},
    {key:"alchemist",building:"alchemy_lab",noun:"Alchimiste",title:"L’Alchimiste",place:"le Labo d’alchimie",short:"le Labo"},
    // Le Maître des plaisirs (Idan, 2026-11-04 : « Le bâtiment a un chef, le maître des plaisirs » ; « Le maître augmente les
    // gains ») : skill, ce qu'on regarde pour le choisir (la salle principale du Palais n'entraîne rien).
    {key:"pleasureMaster",building:"pleasure_palace",noun:"Maître des plaisirs",title:"Le Maître des plaisirs",place:"le Palais des plaisirs",short:"le Palais",skill:"Charisme"},
    // Le Dresseur (Idan, 2026-11-07 : « la grange du dresseur et y nommer un mercenaire maître. Ses compétences de dresseur
    // seront : Animal, Intelligence, Charisme, Intimidation ») : il aide à apprivoiser les montures (taming.js).
    {key:"trainer",building:"trainer_barn",noun:"Dresseur",title:"Le Dresseur",place:"la Grange du dresseur",short:"la Grange",skill:"Compagnon animal"}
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
  // capitaine ; le cachot (Idan, 2026-11-04 : pas de poste) ; la recrue du jour (Idan, 2026-11-02 : un poste attend le
  // lendemain matin ; arrival) ; un lieutenant (il reste sur le terrain, Idan, 2026-10-25), l'intendant, le médecin ou un
  // autre poste. Pas la mission (Idan, 2026-12-27 : « On peut toujours nommer. Meme en mission. »). as : la fin de la phrase
  // (« être intendant », « diriger le Ludus ») ; except : le poste visé ("lieutenant", "steward", "medic" ou une clé de
  // POSTS). {reason, arrival} ou null.
  function blocker(state,m,{as,except}={}){
    const company=state.company,id=key=>company[key]!=null&&company[key]===m.id;
    if(m.id===company.captainId) return {reason:`Le capitaine ne peut pas ${as}.`};
    if(m.dungeon) return {reason:"Il est au cachot."};
    if(Number(m.contract?.joinDay)>state.day) return {reason:"Il rejoint la compagnie demain matin.",arrival:true};
    if(except!=="lieutenant"&&(company.lieutenantIds||[]).includes(m.id)) return {reason:`Un lieutenant ne peut pas ${as}.`};
    if(except!=="steward"&&id("intendantId")) return {reason:`L’intendant ne peut pas ${as}.`};
    if(except!=="medic"&&id("medicId")) return {reason:`Le médecin ne peut pas ${as}.`};
    const post=postOf(state,m);
    if(post&&post.key!==except) return {reason:`${post.title} ne peut pas ${as}.`};
    return null;
  }
  // Il quitte la compagnie : ses postes se libèrent.
  function release(state,m){
    for(const post of POSTS) if(m&&holderId(state,post)===m.id) state.company[idKey(post)]=null;
  }

  return {POSTS,idKey,postByKey,postOfBuilding,holderOf,postOf,mastersOf,blocker,release};
});
