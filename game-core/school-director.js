"use strict";

// Directeur de l'École de magie (Idan, 2026-11-01 : « même mécanisme pour la nomination que l'intendant ») : une fois
// l'École construite, le capitaine nomme un mercenaire pour la diriger, même règle que l'intendant (game-core/steward.js,
// Idan, 2026-12-01) : il accepte toujours et son affinité monte ; « Lui retirer le poste » la fait baisser. Comme
// l'intendant, il part en mission et dort au dortoir (Idan, 2026-12-01) ; ni entraînement libre ni corvée. Son aide à
// l'entraînement : school-training.js.
// Les maîtres (Idan, 2026-11-03 : « Oui pour les maîtres ») : le Doctore au Ludus, le Vétéran à l'Académie de la survie,
// le Maître des lames au Cercle des Fines Lames, nommés de la même façon (post : camp-posts.js). Champs du poste key :
// company[key + "Id"], company[key + "Since"], journal key et key + "_recall", compteur history[key + "Days"].
(function(root,factory){
  const node=typeof module!=="undefined"&&module.exports;
  const steward=node?require("./steward.js"):root.MercenairesSteward;
  const history=node?require("./history.js"):root.MercenairesHistory;
  const posts=node?require("./camp-posts.js"):root.MercenairesCampPosts;
  const words=node?require("./recruit-dialogue.js"):root.MercenairesRecruitDialogue;
  const api=factory(steward,history,posts,words);
  if(node) module.exports=api;
  root.MercenairesSchoolDirector=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(Steward,History,Posts,Words){
  const capitalize=text=>text.charAt(0).toUpperCase()+text.slice(1);
  // « de » ou « d’ » devant le titre (« n’a pas d’Alchimiste ») : l'élision de la fiche (recruit-dialogue.js, de).
  const of=noun=>Words?Words.de(noun):"de "+noun;

  // buildingLevel(state, code) : niveau d'un bâtiment (campaign.js) ; schoolLevel(state) : l'ancien paramètre, le niveau
  // de l'École de magie ; post : "director" (par défaut), "doctore", "veteran", "bladeMaster"… (camp-posts.js).
  function createSchoolDirectorRules({reference,schoolLevel=null,buildingLevel=null,post="director"}={}){
    const P=Posts.postByKey(post);
    if(!P) throw new Error(`Poste inconnu : ${post}`);
    const steward=Steward.createStewardRules({reference});
    const C=steward.constants;
    const ID=P.key+"Id",SINCE=P.key+"Since",DAYS=P.key+"Days";
    const RECALL=P.key+"_recall";
    const levelOf=state=>buildingLevel?buildingLevel(state,P.building):schoolLevel?schoolLevel(state):0;
    const rosterOf=state=>state?.company?.roster||[];
    const no=reason=>({ok:false,reason});
    const directorOf=state=>Posts.holderOf(state,P);
    function daysAsDirector(state){
      return directorOf(state)?Math.max(0,state.day-(Number(state.company[SINCE])||state.day)):0;
    }
    function totalDirectorDays(state,m){
      return (Number(m?.history?.[DAYS])||0)+(directorOf(state)===m?daysAsDirector(state):0);
    }
    function canOffer(state,m){
      if(!m) return no("Mercenaire introuvable.");
      if(!(levelOf(state)>0)) return no(`Il faut d’abord construire ${P.place}.`);
      // La règle commune des postes (camp-posts.js, blocker) ; arrival : la recrue du jour, montrée grisée.
      const block=Posts.blocker(state,m,{as:`diriger ${P.short}`,except:P.key});
      return block?Object.assign(no(block.reason),block.arrival?{arrival:true}:{}):{ok:true};
    }

    // Le nommer : il accepte toujours, et son affinité monte.
    function offer(state,mercenaryId){
      const m=rosterOf(state).find(x=>x.id===mercenaryId);
      const current=directorOf(state);
      if(current) return no(current===m?Words.fill("{Il|Elle} dirige déjà ",{},Words.isFemale(m))+`${P.short}.`
        :`${capitalize(P.short)} a déjà un ${Posts.postName(P.key,null,"seul")}.`);
      const allowed=canOffer(state,m);
      if(!allowed.ok) return allowed;
      // Un seul rôle (roles.js) : il quitte l'autre.
      (globalThis.MercenairesRoles||require("./roles.js")).vacate(state,m,{keep:"officer:"+P.key});
      state.company[ID]=m.id;
      state.company[SINCE]=state.day;
      const affinityDelta=steward.shiftAffinity(m,C.appointedAffinity);
      History.record(m,state.day,P.key,{accepted:true});
      return {ok:true,accepted:true,affinityDelta,mercenary:m};
    }

    // Lui retirer le poste : toujours, et son affinité baisse.
    function recall(state){
      const m=directorOf(state);
      if(!m) return no(`${capitalize(P.short)} n’a pas ${of(Posts.postName(P.key,null,"seul"))}.`);
      const days=daysAsDirector(state);
      History.historyOf(m)[DAYS]=(Number(m.history?.[DAYS])||0)+days;
      state.company[ID]=null;
      delete state.company[SINCE];
      const affinityDelta=steward.shiftAffinity(m,C.removedAffinity);
      History.record(m,state.day,RECALL,{accepted:true,days});
      return {ok:true,accepted:true,affinityDelta,days,mercenary:m};
    }

    return {constants:C,post:P,directorOf,daysAsDirector,totalDirectorDays,canOffer,offer,recall};
  }

  return {createSchoolDirectorRules,POSTS:Posts.POSTS};
});
