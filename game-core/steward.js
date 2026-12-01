"use strict";

// Intendant (Idan, 2026-10-24) : le capitaine nomme un mercenaire intendant ; un seul intendant ; jamais le capitaine.
// - Nommé, il accepte toujours et son affinité avec le capitaine monte (Idan, 2026-12-01 : le test d'acceptation « n'a
//   plus trop de sens » depuis que les postes partent en mission ; « oui mais on gagne de l'affinité »).
// - « Lui retirer le poste » : toujours, mais son affinité baisse (Idan, 2026-12-01 : « on supprime mais on perd de
//   l'affinité »). Il dort déjà au dortoir : rien à y chercher.
// - Évaluer un candidat de la Taverne : estimation à ±20 % × (1 − Intendance/100) (14 §7), figée par candidat et
//   par caractéristique, gratuite.
// L'aide de l'intendant aux échanges d'équipement est dans equipment-deals.js. Constantes : steward.*.
(function(root,factory){
  const history=typeof module!=="undefined"&&module.exports?require("./history.js"):root.MercenairesHistory;
  const posts=typeof module!=="undefined"&&module.exports?require("./camp-posts.js"):root.MercenairesCampPosts;
  // Cruxor Limortel, l'ancien intendant (Idan, 2026-11-12) : intendant par défaut, il part quand un mercenaire le remplace.
  const old=typeof module!=="undefined"&&module.exports?require("./old-steward.js"):root.MercenairesOldSteward;
  const api=factory(history,posts,old);
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.MercenairesSteward=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(History,Posts,OldSteward){
  const rows=data=>Array.isArray(data)?data:(data?.rows||[]);
  const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

  function createStewardRules({reference,random=Math.random}={}){
    const constant=(code,fallback)=>{
      const value=Number(rows(reference?.formulaConstants).find(r=>r.code===code)?.valeur);
      return Number.isFinite(value)?value:fallback;
    };
    // L'affinité d'une nomination et d'un poste retiré : la même pour tous les postes (médecin, directeur, maîtres).
    const C={
      appointedAffinity:constant("camp_post.affinity.appointed",10),
      removedAffinity:constant("camp_post.affinity.removed",-10),
      maxError:constant("steward.estimate.max_error",0.2)
    };

    const rosterOf=state=>state?.company?.roster||[];
    function no(reason){ return {ok:false,reason}; }
    function stewardOf(state){
      const id=state?.company?.intendantId;
      return id==null?null:rosterOf(state).find(m=>m.id===id)||null;
    }
    // Cruxor Limortel : l'intendant tant qu'aucun mercenaire ne l'est (old-steward.js).
    const oldSteward=OldSteward?OldSteward.createOldSteward({reference}):null;
    // Celui qui tient l'Intendance : le mercenaire nommé, sinon Cruxor.
    const personOf=state=>stewardOf(state)||oldSteward?.person(state)||null;

    function daysAsSteward(state){
      return stewardOf(state)?Math.max(0,state.day-(Number(state.company.intendantSince)||state.day)):0;
    }
    // L'affinité qu'il gagne ou perd avec le capitaine (affinité acquise).
    function shiftAffinity(m,delta){
      if(delta) m.affinityAcquired=(Number(m.affinityAcquired)||0)+delta;
      return delta;
    }

    function canOffer(state,m){
      if(!m) return no("Mercenaire introuvable.");
      if(m.id===state.company.captainId) return no("Le capitaine ne peut pas être intendant.");
      // Au cachot (Idan, 2026-11-04) : pas de poste.
      if(m.dungeon) return no("Il est au cachot.");
      // Recruté aujourd'hui : un poste attend le lendemain matin (Idan, 2026-11-02).
      if(Number(m.contract?.joinDay)>state.day) return no("Il rejoint la compagnie demain matin.");
      // Le lieutenant reste sur le terrain (Idan, 2026-10-25).
      if((state.company.lieutenantIds||[]).includes(m.id)) return no("Un lieutenant ne peut pas être intendant.");
      if(state.company.medicId!=null&&m.id===state.company.medicId) return no("Le médecin ne peut pas être intendant.");
      // Le directeur de l'École et les maîtres (camp-posts.js).
      const post=Posts.postOf(state,m);
      if(post) return no(`${post.title} ne peut pas être intendant.`);
      // Parti en expédition (doc 17) : on le nommera à son retour.
      const mission=(state.expeditions||[]).find(e=>e.memberIds.includes(m.id));
      if(mission) return no(mission.status==="scheduled"?"Il part en mission demain.":"Il est en mission.");
      return {ok:true};
    }

    // Le nommer intendant : il accepte toujours, et son affinité monte.
    function offer(state,mercenaryId){
      const m=rosterOf(state).find(x=>x.id===mercenaryId);
      const current=stewardOf(state);
      if(current) return no(current===m?"Il est déjà intendant.":"La compagnie a déjà un intendant.");
      const allowed=canOffer(state,m);
      if(!allowed.ok) return allowed;
      state.company.intendantId=m.id;
      state.company.intendantSince=state.day;
      const affinityDelta=shiftAffinity(m,C.appointedAffinity);
      History.record(m,state.day,"steward",{accepted:true});
      // Cruxor part pour de bon.
      const oldRetired=oldSteward?oldSteward.retire(state):false;
      return {ok:true,accepted:true,affinityDelta,mercenary:m,oldRetired};
    }

    // Lui retirer le poste : toujours, et son affinité baisse.
    function recall(state){
      const m=stewardOf(state);
      if(!m) return no("La compagnie n’a pas d’intendant.");
      const days=daysAsSteward(state);
      History.historyOf(m).stewardDays=(Number(m.history?.stewardDays)||0)+days;
      state.company.intendantId=null;
      delete state.company.intendantSince;
      const affinityDelta=shiftAffinity(m,C.removedAffinity);
      History.record(m,state.day,"recall",{accepted:true,days});
      return {ok:true,accepted:true,affinityDelta,days,mercenary:m};
    }

    // Évaluer une caractéristique d'un candidat de la Taverne : estimation figée, gratuite.
    function estimate(state,candidate,key,value){
      const steward=personOf(state);
      if(!steward) return no("La compagnie n’a pas d’intendant.");
      const known=candidate.stewardEstimates?.[key];
      if(Number.isFinite(known)) return {ok:true,estimate:known,repeated:true,steward};
      const real=Number(value);
      if(!Number.isFinite(real)) return no("Valeur inconnue : "+key);
      const skill=clamp(Number(steward.skills?.camp?.Intendance)||0,0,100);
      const error=C.maxError*(1-skill/100);
      const result=Math.round(real*(1-error+random()*2*error));
      (candidate.stewardEstimates||(candidate.stewardEstimates={}))[key]=result;
      return {ok:true,estimate:result,repeated:false,steward,maxError:error};
    }

    // Jours d'intendance : les passages terminés et celui en cours.
    function totalStewardDays(state,m){
      return (Number(m?.history?.stewardDays)||0)+(stewardOf(state)===m?daysAsSteward(state):0);
    }

    return {constants:C,stewardOf,personOf,oldSteward,daysAsSteward,totalStewardDays,shiftAffinity,canOffer,offer,recall,estimate};
  }

  return {createStewardRules};
});
