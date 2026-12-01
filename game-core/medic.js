"use strict";

// Médecin (Idan, 2026-11-01) : une fois le Dispensaire construit, le capitaine nomme un mercenaire médecin, « même règle
// que l'intendant » (game-core/steward.js) : il accepte toujours et son affinité monte ; « Lui retirer le poste » la fait
// baisser (Idan, 2026-12-01). Comme l'intendant et les maîtres,
// il part en mission (Idan, 2026-12-01 : « oui le médecin, en première ligne ! ») et dort au dortoir ; ni entraînement
// libre ni corvée ; son poste compte pendant son absence.
// Ses effets (blessures plus courtes, renommée, XP de Médecine à chaque blessé guéri) sont dans campaign.js.
(function(root,factory){
  const node=typeof module!=="undefined"&&module.exports;
  const steward=node?require("./steward.js"):root.MercenairesSteward;
  const history=node?require("./history.js"):root.MercenairesHistory;
  const posts=node?require("./camp-posts.js"):root.MercenairesCampPosts;
  const api=factory(steward,history,posts);
  if(node) module.exports=api;
  root.MercenairesMedic=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(Steward,History,Posts){
  // dispensaryLevel(state) : niveau du Dispensaire (campaign.js).
  function createMedicRules({reference,dispensaryLevel=()=>0}={}){
    const steward=Steward.createStewardRules({reference});
    const C=steward.constants;
    const rosterOf=state=>state?.company?.roster||[];
    const no=reason=>({ok:false,reason});
    function medicOf(state){
      const id=state?.company?.medicId;
      return id==null?null:rosterOf(state).find(m=>m.id===id)||null;
    }
    function daysAsMedic(state){
      return medicOf(state)?Math.max(0,state.day-(Number(state.company.medicSince)||state.day)):0;
    }
    function totalMedicDays(state,m){
      return (Number(m?.history?.medicDays)||0)+(medicOf(state)===m?daysAsMedic(state):0);
    }

    function canOffer(state,m){
      if(!m) return no("Mercenaire introuvable.");
      if(!(dispensaryLevel(state)>0)) return no("Il faut d’abord construire le Dispensaire.");
      if(m.id===state.company.captainId) return no("Le capitaine ne peut pas être médecin.");
      // Au cachot (Idan, 2026-11-04) : pas de poste.
      if(m.dungeon) return no("Il est au cachot.");
      if(Number(m.contract?.joinDay)>state.day) return no("Il rejoint la compagnie demain matin.");
      if((state.company.lieutenantIds||[]).includes(m.id)) return no("Un lieutenant ne peut pas être médecin.");
      if(m.id===state.company.intendantId) return no("L’intendant ne peut pas être médecin.");
      const post=Posts.postOf(state,m);
      if(post) return no(`${post.title} ne peut pas être médecin.`);
      const mission=(state.expeditions||[]).find(e=>e.memberIds.includes(m.id));
      if(mission) return no(mission.status==="scheduled"?"Il part en mission demain.":"Il est en mission.");
      return {ok:true};
    }

    // Le nommer médecin : il accepte toujours, et son affinité monte.
    function offer(state,mercenaryId){
      const m=rosterOf(state).find(x=>x.id===mercenaryId);
      const current=medicOf(state);
      if(current) return no(current===m?"Il est déjà médecin.":"La compagnie a déjà un médecin.");
      const allowed=canOffer(state,m);
      if(!allowed.ok) return allowed;
      state.company.medicId=m.id;
      state.company.medicSince=state.day;
      const affinityDelta=steward.shiftAffinity(m,C.appointedAffinity);
      History.record(m,state.day,"medic",{accepted:true});
      return {ok:true,accepted:true,affinityDelta,mercenary:m};
    }

    // Lui retirer le poste : toujours, et son affinité baisse.
    function recall(state){
      const m=medicOf(state);
      if(!m) return no("La compagnie n’a pas de médecin.");
      const days=daysAsMedic(state);
      History.historyOf(m).medicDays=(Number(m.history?.medicDays)||0)+days;
      state.company.medicId=null;
      delete state.company.medicSince;
      const affinityDelta=steward.shiftAffinity(m,C.removedAffinity);
      History.record(m,state.day,"medic_recall",{accepted:true,days});
      return {ok:true,accepted:true,affinityDelta,days,mercenary:m};
    }

    return {constants:C,medicOf,daysAsMedic,totalMedicDays,canOffer,offer,recall};
  }

  return {createMedicRules};
});
