"use strict";

// La renégociation du contrat d'un officier à sa nomination (Idan, 2027-01-01 : « Tous les officiers, quand ils sont
// nommés renegocient leur salaires » ; 2027-01-02 : « La renégociation doit aussi concerné la part en mission, aussi bien
// les mercenaires que les officiers. Dans les deux cas, on garde ce qu'on a réussi à négocier avant »). La règle du
// lieutenant (lieutenants.js, doc 11 §4), pour tous les postes d'officier : lieutenant, intendant, médecin, directeur de
// l'École et maîtres (camp-posts.js) :
// - il accepte le poste, mais demande son salaire et sa part × (1 + Intelligence / 100), au départ de son contrat
//   (Idan, 2027-01-01 : « le mercenaire ne doit pas se baser sur ce qu'il devrait avoir dans l'absolu... sinon, le gain
//   sur la nego ne dure pas ») ;
// - on négocie comme le contrat d'une recrue (tavern.js, renegotiate : le salaire et la part ensemble, la Résistance, la
//   chance d'accepter, de partir, la contre-proposition), sans pouvoir offrir moins que son contrat ;
// - là où une recrue partirait, il refuse ce poste pour de bon (camp-posts.js, blocker) ;
// - un salaire fixe (Cruxor) ne se renégocie pas : il est nommé tout de suite.
// La négociation en cours est gardée sur le mercenaire (m.postTalk ; le lieutenant : m.lieutenantTalk, lieutenants.js) :
// on peut partir et revenir. Constantes : lieutenant.salary.intelligence_ratio, lieutenant.affinity.refused. Module pur.
(function(root,factory){
  const node=typeof module!=="undefined"&&module.exports;
  const history=node?require("./history.js"):root.MercenairesHistory;
  // Le tour de négociation (tavern.js, negotiationRound).
  const tavern=node?require("./tavern.js"):root.MercenairesTavern;
  const api=factory(history,tavern);
  if(node) module.exports=api;
  root.MercenairesOfficerPay=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(History,Tavern){
  // Les constantes de formula-constants.json (reference-tables.js).
  const Tables=globalThis.MercenairesTables||require("./reference-tables.js");
  const stat=(m,name)=>Number(m?.stats?.[name])||0;

  // tavern : les règles de la Taverne (negotiationResistance) ; affinityOf(state, m) : son affinité avec le capitaine ;
  // appoint(state, m, key) : le nommer (le module du poste : steward.js, medic.js, school-director.js) ; canAppoint(state,
  // m, key) : {ok, reason}.
  function createOfficerPayRules({reference,tavern=null,affinityOf=()=>0,appoint=null,canAppoint=null,random=Math.random}={}){
    const constant=Tables.constants(reference);
    const C={
      salaryIntelligence:constant("lieutenant.salary.intelligence_ratio",1),
      refused:constant("lieutenant.affinity.refused",-10)
    };
    const no=reason=>({ok:false,reason});
    const rosterOf=state=>state?.company?.roster||[];
    const salaryOf=m=>Math.round(Tavern.contractSalary(m));
    const shareOf=m=>Tavern.contractShare(m);
    // Le contrat de la Taverne (tavern.js, renegotiate).
    const rules=Tavern.createTavernRules({reference,random});

    // Un salaire fixe, ou pas de contrat : rien à renégocier.
    const fixed=m=>Boolean(m?.contract?.fixedSalary)||!(salaryOf(m)>0);
    // Ce qu'il demande : son salaire et sa part × (1 + Intelligence / 100) (le même rapport pour la part : choix de JC) ;
    // current : son contrat, le plancher.
    function demand(m){
      const factor=1+C.salaryIntelligence*stat(m,"Intelligence")/100;
      const current={salary:salaryOf(m),share:shareOf(m)};
      return {salary:Math.round(current.salary*factor),share:current.share>0?Tavern.roundShare(current.share*factor):0,current};
    }
    function newTalk(m){ const d=demand(m); return {salary:d.salary,share:d.share,current:d.current,refused:null,rounds:0}; }

    // Un tour, sur la négociation n ({salary, share, current, refused, rounds}) ; offer : {salary, share}.
    // invalid | accepted | counter | quit. Elle ne nomme personne : l'appelant applique l'issue.
    function negotiate(state,m,n,offer){
      const affinity=Number(affinityOf(state,m))||0;
      const resistance=tavern?.negotiationResistance?tavern.negotiationResistance(m,affinity):50;
      return rules.renegotiate(m,n,offer,{resistance});
    }
    // Son nouveau contrat : ses prochaines demandes partent de là (salary-review.js, m.salaryWorth et m.shareWorth,
    // remis au matin suivant).
    function setContract(m,{salary,share}){
      m.contract={...(m.contract||{}),dailySalary:salary,missionShare:share};
      delete m.salaryWorth;
      delete m.shareWorth;
    }
    // Il refuse ce poste pour de bon (camp-posts.js, blocker) ; son affinité baisse.
    function refusePost(state,m,key){
      (m.postRefused||(m.postRefused={}))[key]=true;
      m.affinityAcquired=(Number(m.affinityAcquired)||0)+C.refused;
      History?.record(m,state.day,key,{accepted:false});
      return C.refused;
    }

    // ---- Les postes du camp (pas le lieutenant : lieutenants.js garde sa promotion) ----
    const talkOf=(m,key)=>m?.postTalk?.key===key?m.postTalk:null;
    function start(state,mercenaryId,key){
      const m=rosterOf(state).find(x=>x.id===mercenaryId);
      // Le module du poste dit pourquoi on ne peut pas le nommer (canOffer : introuvable, bâtiment, autre poste…).
      const allowed=canAppoint?canAppoint(state,m,key):{ok:Boolean(m)};
      if(!allowed.ok||!m) return allowed.ok?{ok:false}:allowed;
      // Un salaire fixe : nommé tout de suite, sans négociation.
      if(fixed(m)) return {ok:true,mercenary:m,fixed:true,result:appoint(state,m,key)};
      const resumed=Boolean(talkOf(m,key));
      if(!resumed) m.postTalk={key,...newTalk(m)};
      return {ok:true,mercenary:m,talk:m.postTalk,resumed};
    }
    // Une offre ({salary, share}) : accepted (il est nommé) | invalid | refused (pour de bon) | counter.
    function offer(state,mercenaryId,key,terms){
      const m=rosterOf(state).find(x=>x.id===mercenaryId);
      const n=talkOf(m,key);
      if(!n) return {outcome:"invalid",...no("Aucune négociation en cours.")};
      const allowed=canAppoint?canAppoint(state,m,key):{ok:true};
      if(!allowed.ok) return {outcome:"invalid",...allowed};
      const result=negotiate(state,m,n,terms);
      if(result.outcome==="accepted"){
        delete m.postTalk;
        const appointed=appoint(state,m,key);
        if(!appointed?.ok) return {outcome:"invalid",...(appointed||no("Nomination impossible."))};
        const from={salary:salaryOf(m),share:shareOf(m)};
        setContract(m,result);
        return {...result,from,appointed,mercenary:m};
      }
      if(result.outcome==="quit"){
        delete m.postTalk;
        const affinityDelta=refusePost(state,m,key);
        return {...result,outcome:"refused",affinityDelta,mercenary:m};
      }
      return {...result,mercenary:m};
    }

    return {demand,fixed,newTalk,negotiate,setContract,refusePost,talkOf,start,offer};
  }

  return {createOfficerPayRules};
});
