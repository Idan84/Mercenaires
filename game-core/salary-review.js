"use strict";

// Renégociation salariale (Idan, 2026-11-04 : « Quand un mercenaire gagne une étoile de réputation, il fait un test (entre
// salaire perçu et salaire théorique). En fonction de son intelligence, il vient demander un meilleur salaire au
// capitaine… On rentre dans une phase de négociation. Avec gain ou perte d'affinité » ; « oui » ; « parfait ») :
//
// - le matin, un membre au camp (pas en mission, pas au cachot) qui a gagné une étoile depuis la dernière fois compare son
//   salaire à son salaire théorique : la formule du recrutement (09 §4) avec ses valeurs du jour (réputation, prétentions,
//   Intelligence, affinité avec le capitaine) ; assez payé : rien ;
// - sinon, chance de venir réclamer = 100 / (1 + e^(−Δ/10)), Δ = 100 × écart + (Intelligence − 50) / 2 − 15, de 5 à 95 %
//   (écart ci-dessous) ; s'il ne vient pas, rien avant sa prochaine étoile ;
// - s'il vient, c'est au bout d'1D20 jours (Idan, 2026-12-24 : « on rajoute un D20 ensuite qui donne un nombre de jour
//   entre le moment ou il constate qu'il est sous payé et sa venue vers le capitaine. Ca permettra d'étaler... ») ; absent
//   ce jour-là (mission, cachot) : le premier matin où il est au camp ; plus sous-payé ce jour-là : il ne vient pas ;
// - il ne réclame pas ce qu'il vaudrait dans l'absolu (Idan, 2027-01-01 : « le mercenaire ne doit pas se baser sur ce qu'il
//   devrait avoir dans l'absolu... sinon, le gain sur la nego ne dure pas ») : son salaire actuel × (son salaire théorique
//   du jour où il vient ÷ ce qu'il valait quand son salaire a été fixé, m.salaryWorth) ; écart = ce rapport − 1 ; un bon
//   marché obtenu à l'embauche ou à la nomination dure ; déjà payé autant que son salaire théorique : assez payé ; la part
//   du butin ne bouge pas ;
// - la négociation (une scène au début de la journée, qui bloque le jeu) : Accepter, Proposer, Refuser ; jamais moins que son
//   salaire actuel ; comme à la Taverne (14 §9, salaire seul) : il accepte, fait une contre-proposition ou rompt (il garde
//   son salaire) ; mais la concession se compte sur l'augmentation qu'on lui refuse (Idan, 2026-11-04 : « Oui ») :
//   concession = 50 × (1 − augmentation offerte ÷ augmentation demandée) ; sans augmentation : 5 % qu'il accepte ;
// - affinité : +5 s'il obtient tout ce qu'il demande ; 0 si on tombe d'accord plus bas ; −10 si on refuse ou s'il rompt ;
//   après une rupture, la relance (persuasion.js) : Intimider ou Convaincre pour qu'il accepte la dernière offre (chance
//   d'accepter cette offre + Intimidation ou Charisme ÷ 2, au plus 95 %) ; ratée : −10 × 2 (intimidé) ou × 0,5 (convaincu).
//
// Constantes : salary_review.* (formula-constants.json). État : m.salaryStars (le niveau d'étoiles déjà vu) ; m.salaryWorth
// (son salaire théorique quand son salaire a été fixé : le premier matin, puis à chaque augmentation ; officer-pay.js
// l'efface à une nomination, il est remis le matin suivant) ;
// state.company.salaryReviews (les demandes : asked false tant qu'il n'est pas venu, dueDay le jour de sa venue ; puis
// en attente de la scène). Module pur.
(function(root,factory){
  const node=typeof module!=="undefined"&&module.exports;
  const history=node?require("./history.js"):root.MercenairesHistory;
  const persuasion=node?require("./persuasion.js"):root.MercenairesPersuasion;
  const stars=node?require("./stars.js"):root.MercenairesStars;
  // Le tour de négociation (tavern.js, negotiationRound).
  const tavern=node?require("./tavern.js"):root.MercenairesTavern;
  const api=factory(history,persuasion,stars,tavern);
  if(node) module.exports=api;
  root.MercenairesSalaryReview=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(History,Persuasion,Stars,Tavern){
  // Les constantes de formula-constants.json (reference-tables.js).
  const Tables=globalThis.MercenairesTables||require("./reference-tables.js");
  // Les tirages au hasard (random.js).
  const Random=globalThis.MercenairesRandom||require("./random.js");
  const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
  const stat=(m,name)=>Number(m?.stats?.[name])||0;

  // camp : {
  //   awayOf(state, id) → en mission, affinityOf(state, m) → son affinité avec le capitaine (total),
  //   salaryDemand(m, affinité) → son salaire théorique (mercenary-generator.js),
  //   resistance(m, affinité) → sa résistance à la négociation (tavern.js) }.
  function createSalaryReviewRules({reference,random=Math.random,camp}={}){
    const k=(code,fallback)=>Tables.constant(reference,code,fallback);
    const C={
      gapWeight:k("salary_review.chance.gap_weight",100),intelligenceMedian:k("salary_review.chance.intelligence_median",50),
      intelligenceWeight:k("salary_review.chance.intelligence_weight",0.5),offset:k("salary_review.chance.offset",-15),
      scale:k("salary_review.chance.scale",10),min:k("salary_review.chance.min",5),max:k("salary_review.chance.max",95),
      granted:k("salary_review.affinity.granted",5),refused:k("salary_review.affinity.refused",-10),
      retryMax:k("salary_review.retry.max",95),concessionWeight:k("salary_review.concession_weight",50),
      delayDice:k("salary_review.delay_dice",20)
    };
    const persuasion=Persuasion?Persuasion.createPersuasionRules({reference}):null;
    const starRules=Stars?Stars.createStarRules({reference}):null;
    const rosterOf=state=>state?.company?.roster||[];
    const memberOf=(state,id)=>rosterOf(state).find(m=>m.id===id)||null;
    const no=reason=>({ok:false,reason});
    const roll=()=>Random.d100(random);
    const shift=(m,delta)=>{ if(delta) m.affinityAcquired=(Number(m.affinityAcquired)||0)+delta; return delta; };
    const salaryOf=m=>Tavern.contractSalary(m);
    const affinityOf=(state,m)=>Number(camp.affinityOf?.(state,m))||0;

    // Le niveau d'étoiles (1 à 15) d'une réputation. Le niveau d'étoiles : stars.js, la règle de la fiche (audit, Idan, 2026-12-27 : il était recopié dans 7 modules).
    function starLevel(reputation){ return starRules?.personal(reputation)?.level||1; }
    // Son salaire théorique ; ce qu'il valait quand son salaire a été fixé ; ce qu'il demande (son salaire × ce que sa
    // valeur a pris depuis) ; l'écart ; sa chance de venir réclamer.
    const theoretical=(state,m)=>camp.salaryDemand(m,affinityOf(state,m));
    function worthOf(state,m){ const w=Number(m.salaryWorth); return w>0?w:theoretical(state,m); }
    function ensureWorth(state,m){ if(!(Number(m.salaryWorth)>0)) m.salaryWorth=theoretical(state,m); }
    function ratio(state,m){ const w=worthOf(state,m); return w>0?theoretical(state,m)/w:1; }
    const demandOf=(state,m)=>Math.round(salaryOf(m)*ratio(state,m));
    // Déjà payé autant que ce qu'il vaut aujourd'hui : assez payé, il ne demande rien (choix de JC).
    const underpaid=(state,m)=>salaryOf(m)>0&&salaryOf(m)<theoretical(state,m);
    function gap(state,m){ return underpaid(state,m)?ratio(state,m)-1:0; }
    function requestChance(state,m){
      const g=gap(state,m);
      if(!(g>0)) return 0;
      const delta=C.gapWeight*g+C.intelligenceWeight*(stat(m,"Intelligence")-C.intelligenceMedian)+C.offset;
      return clamp(100/(1+Math.exp(-delta/C.scale)),C.min,C.max);
    }

    // Les demandes en attente de la scène (il est venu) ; celles qui attendent sa venue (le D20).
    const entries=state=>(state.company.salaryReviews||[]).filter(e=>memberOf(state,e.id));
    const pending=state=>entries(state).filter(e=>e.asked!==false);
    const pendingOf=(state,id)=>pending(state).find(e=>e.id===id)||null;
    const waiting=state=>entries(state).filter(e=>e.asked===false);
    const waitingOf=(state,id)=>waiting(state).find(e=>e.id===id)||null;
    function canAdvance(state){
      const first=pending(state)[0];
      return first?{ok:false,reason:"Un mercenaire veut vous parler de son salaire : répondez-lui d’abord.",id:first.id}:{ok:true};
    }
    function close(state,entry){ state.company.salaryReviews=(state.company.salaryReviews||[]).filter(e=>e!==entry); }

    // Chaque matin : ceux qui ont gagné une étoile depuis la dernière fois.
    function morning(state){
      const report={tests:[],requests:[],dropped:[]};
      if(!camp.salaryDemand) return report;
      const away=m=>m.dungeon||camp.awayOf(state,m.id)||(state.company.deserting||[]).some(e=>e.id===m.id);
      state.company.salaryReviews=entries(state);
      // Ceux qui viennent aujourd'hui : le jour de sa venue est arrivé et il est au camp. Il réclame ce qu'il vaut ce
      // jour-là ; l'étoile gagnée en attendant y compte (elle ne fera pas d'autre test).
      for(const entry of waiting(state)){
        const m=memberOf(state,entry.id);
        if(state.day<entry.dueDay||away(m)) continue;
        m.salaryStars=starLevel(m.reputation);
        const demand=demandOf(state,m),current=salaryOf(m);
        if(!(demand>current)||!underpaid(state,m)){ close(state,entry); report.dropped.push({id:m.id,demand,current}); continue; }
        Object.assign(entry,{asked:true,day:state.day,demand,current,salary:demand});
        report.requests.push({id:m.id,mercenary:m,demand,current,chance:entry.chance,roll:entry.roll,delay:entry.delay});
      }
      for(const m of rosterOf(state)){
        // Un salaire fixe (Cruxor Limortel, Idan, 2026-12-24 : « Il coute 10 Po de salaire ») ne se renégocie pas.
        if(m.id===state.company.captainId||!(salaryOf(m)>0)||m.contract?.fixedSalary) continue;
        // Son niveau de départ, dès le premier matin, même s'il est déjà parti en mission (une recrue signée la veille
        // d'un départ) : l'étoile gagnée en route sera testée à son retour au camp (09-reputation §6).
        if(!Number.isFinite(m.salaryStars)) m.salaryStars=starLevel(m.reputation);
        // Ce qu'il vaut quand son salaire est fixé (à l'embauche, à une nomination) : le matin suivant.
        ensureWorth(state,m);
        // Au cachot, en mission, ou repéré en train de déserter : plus tard.
        if(away(m)||pendingOf(state,m.id)||waitingOf(state,m.id)) continue;
        const level=starLevel(m.reputation),before=m.salaryStars;
        m.salaryStars=level;
        if(!Number.isFinite(before)||level<=before) continue;
        const chance=requestChance(state,m),dice=chance>0?roll():null,asks=dice!=null&&dice<=chance;
        const delay=asks?Math.floor(random()*C.delayDice)+1:null;
        report.tests.push({id:m.id,level,chance,roll:dice,asks,delay});
        if(!asks) continue;
        const entry={id:m.id,asked:false,noticed:state.day,dueDay:state.day+delay,delay,chance,roll:dice,day:null,demand:null,
          current:null,salary:null,refused:null,rounds:0,broken:null};
        (state.company.salaryReviews||(state.company.salaryReviews=[])).push(entry);
      }
      return report;
    }

    // L'issue : son nouveau salaire (ou le même), l'affinité, l'historique.
    function settle(state,m,entry,salary,affinityDelta,extra={}){
      close(state,entry);
      const before=salaryOf(m);
      // Augmenté : ses prochaines demandes partent de ce qu'il vaut aujourd'hui ; refusé, il garde l'ancien point de départ.
      if(salary>before){ m.contract={...(m.contract||{}),dailySalary:salary}; m.salaryWorth=theoretical(state,m); }
      shift(m,affinityDelta);
      if(salary>before) History?.record(m,state.day,"salary_raise",{from:before,to:salary});
      else History?.record(m,state.day,"salary_refused",{});
      return {ok:true,mercenary:m,salary:salaryOf(m),from:before,affinityDelta,...extra};
    }
    const open=(state,id)=>{
      const entry=pendingOf(state,id),m=memberOf(state,id);
      if(!entry) return {error:no("Il ne demande rien.")};
      if(entry.broken) return {error:no("La négociation est rompue.")};
      return {entry,m};
    };
    // Accepter ce qu'il demande maintenant (sa demande, ou sa contre-proposition) : +5 s'il obtient tout.
    function accept(state,id){
      const {entry,m,error}=open(state,id);
      if(error) return error;
      return settle(state,m,entry,entry.salary,entry.salary>=entry.demand?C.granted:0,{outcome:"accepted"});
    }
    // Refuser : il garde son salaire ; −10.
    function refuse(state,id){
      const {entry,m,error}=open(state,id);
      if(error) return error;
      return settle(state,m,entry,entry.current,C.refused,{outcome:"refused"});
    }
    // Une offre : accepted | invalid | counter | broken (il rompt ; la relance reste possible).
    function offer(state,id,amount){
      const {entry,m,error}=open(state,id);
      if(error) return {outcome:"invalid",...error};
      const salary=Math.max(0,Math.round(Number(amount)||0));
      if(salary<entry.current) return {outcome:"invalid",reason:"below",floor:entry.current};
      if(entry.refused!=null&&salary<entry.refused) return {outcome:"invalid",reason:"refused",floor:entry.refused};
      entry.rounds+=1;
      if(salary>=entry.salary) return settle(state,m,entry,salary,salary>=entry.demand?C.granted:0,{outcome:"accepted",automatic:true});
      // Comme à la Taverne (14 §9), sur le salaire seul ; la concession, sur l'augmentation qu'on lui refuse.
      const concession=C.concessionWeight*(1-(salary-entry.current)/(entry.salary-entry.current));
      const resistance=camp.resistance?camp.resistance(m,affinityOf(state,m)):50;
      const {accepted,quit,...rolls}=Tavern.negotiationRound(m,concession,resistance,{reference,random});
      if(accepted) return settle(state,m,entry,salary,0,{outcome:"accepted",...rolls,concession});
      entry.refused=salary;
      if(quit){
        entry.broken={offer:salary,pAccept:rolls.pAccept,retried:false};
        return {outcome:"broken",offer:salary,...rolls,concession,mercenary:m};
      }
      entry.salary=Math.max(salary,Math.ceil(salary+rolls.factor*(entry.salary-salary)));
      return {outcome:"counter",counter:entry.salary,...rolls,concession,mercenary:m};
    }
    // Après une rupture : la relance, pour qu'il accepte la dernière offre ; ratée : −10 × 2 ou × 0,5.
    function retryChance(state,id,key){
      const entry=pendingOf(state,id);
      if(!entry?.broken) return 0;
      return Math.min(C.retryMax,entry.broken.pAccept+(persuasion?persuasion.bonus(memberOf(state,state.company.captainId),key):0));
    }
    function retry(state,id,key){
      const entry=pendingOf(state,id),m=memberOf(state,id);
      if(!entry?.broken) return no("Il n’a pas rompu la négociation.");
      if(!persuasion?.approachOf(key)) return no("Approche inconnue.");
      const chance=retryChance(state,id,key),dice=roll(),accepted=dice<=chance;
      if(accepted) return settle(state,m,entry,entry.broken.offer,0,{outcome:"accepted",approach:key,chance,roll:dice,accepted:true});
      return settle(state,m,entry,entry.current,Math.round(C.refused*persuasion.lossFactor(key)*100)/100,{outcome:"refused",approach:key,chance,roll:dice,accepted:false});
    }
    // Après une rupture, laisser tomber : il garde son salaire ; −10.
    function giveUp(state,id){
      const entry=pendingOf(state,id),m=memberOf(state,id);
      if(!entry?.broken) return no("Il n’a pas rompu la négociation.");
      return settle(state,m,entry,entry.current,C.refused,{outcome:"refused"});
    }

    return {constants:C,starLevel,theoretical,worthOf,demandOf,gap,requestChance,pending,pendingOf,waiting,waitingOf,canAdvance,morning,accept,refuse,offer,retryChance,retry,giveUp};
  }

  return {createSalaryReviewRules};
});
