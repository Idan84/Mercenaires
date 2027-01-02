"use strict";

// Taverne — recrutement V1 (docs/design/14-tavern-recruitment.md).
// État pur et sérialisable : la Taverne contient des candidats `Mercenary` persistants,
// enveloppés avec leur négociation, qui ne polluent pas le mercenaire. Les « 3 questions » de l'entretien sont retirées
// (Idan, 2026-12-01 : « On retire tout ça, c'est vieux ») : l'intendant chiffre un candidat quand on lui parle (steward.js).
(function(root,factory){
  const api=factory(typeof module!=="undefined"&&module.exports?require("./stars.js"):root.MercenairesStars);
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.MercenairesTavern=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(Stars){
  // Les constantes de formula-constants.json (reference-tables.js).
  const Tables=globalThis.MercenairesTables||require("./reference-tables.js");
  // Les tirages au hasard (random.js).
  const Random=globalThis.MercenairesRandom||require("./random.js");
  function clamp(v,min,max){ return Math.max(min,Math.min(max,v)); }


  // Un tour de négociation (doc 14 §9) : la Taverne, le lieutenant et la renégociation du salaire en jouent un, chacun
  // avec sa concession (0 à 100) et son tirage (random). Une seule règle (audit, Idan, 2026-12-27 : elle était écrite
  // 3 fois). m : le mercenaire (prétention, Volonté) ; resistance : negotiationResistance. Après un refus sans départ,
  // factor : la part de l'écart qu'il garde dans sa contre-proposition.
  // {accepted, quit, pAccept, acceptRoll, pQuit, quitRoll, factor}.
  function negotiationRound(m,concession,resistance,{reference,random=Math.random}={}){
    const d100=()=>Random.d100(random);
    const pAccept=clamp(95-2*concession-0.4*(resistance-50),5,95);
    const acceptRoll=d100();
    if(acceptRoll<=pAccept) return {accepted:true,quit:false,pAccept,acceptRoll};
    // Départ après un refus (PLAYTEST) : poids de la concession demandée et plafond de la probabilité.
    const coefficient=Tables.constant(reference,"tavern.negotiation.quit_concession_coefficient",1.5);
    const max=Tables.constant(reference,"tavern.negotiation.quit_max",95);
    const will=Number(m?.stats?.["Volonté"])||0;
    const pQuit=clamp(5+coefficient*concession+0.10*(Number(m?.salaryPretension)||0)+0.10*will,5,max);
    const quitRoll=d100();
    if(quitRoll<=pQuit) return {accepted:false,quit:true,pAccept,acceptRoll,pQuit,quitRoll};
    const tenacity=clamp(resistance/100,0,1);
    const factor=clamp(0.35+0.45*tenacity+(random()*0.2-0.1),0.25,0.90);
    return {accepted:false,quit:false,pAccept,acceptRoll,pQuit,quitRoll,factor};
  }

  // Le salaire (audit, Idan, 2026-12-27 : il était relu à 9 endroits), deux lectures :
  // - contractSalary : ce que la compagnie lui paie chaque jour, celui de son contrat (0 sans contrat) ; la campagne et la
  //   renégociation ;
  // - dailySalaryOf : son salaire, celui du contrat, sinon celui qu'il demande (un candidat de la Taverne) ; la fiche, la
  //   galerie et les lieutenants.
  function contractSalary(m){ return Number(m?.contract?.dailySalary)||0; }
  function dailySalaryOf(m){ return Number(m?.contract?.dailySalary??m?.salary)||0; }
  // Sa part du butin (Idan, 2027-01-01 : elle remplace la prime de mission), en % : celle de son contrat (0 sans contrat).
  function contractShare(m){ return Number(m?.contract?.missionShare)||0; }
  // Au 0,1 % près, à partir de 0,1 % (Idan, 2027-01-01 : « Elles se négocient au 0.1% prêt à partir de 0.1 »).
  const SHARE_STEP=0.1,SHARE_MIN=0.1;
  function roundShare(value){
    const x=Math.round((Number(value)||0)/SHARE_STEP)*SHARE_STEP;
    return Math.max(SHARE_MIN,Math.round(x*1000)/1000);
  }
  // Ce que rapporte une part : share % de gains (PO), à la pièce.
  function shareAmount(share,gains){ return Math.max(0,Math.round((Number(gains)||0)*(Number(share)||0)/100)); }

  // options : { random, reference } ; reference = référentiels de data/reference/ (formulaConstants).
  function createTavernRules(options={}){
    const random=options.random||Math.random;
    const INITIAL_SLOTS=Tables.constant(options.reference,"tavern.slots.initial",5);
    // Places (Idan, 2026-11-04 : « 3 + nombre d'étoiles de réputation de la compagnie » ; le niveau de renommée, de 1 à 15 :
    // 1 à 5 étoiles de bronze, puis d'argent, puis d'or ; « Oui, parfait ») : de 4 à 18 places. Sans le référentiel des
    // étoiles : tavern.slots.initial.
    const SLOTS_BASE=Tables.constant(options.reference,"tavern.slots.base",3);
    const SLOTS_PER_LEVEL=Tables.constant(options.reference,"tavern.slots.per_renown_level",1);
    // Le niveau d'étoiles : stars.js, la règle de la fiche (audit, Idan, 2026-12-27 : il était recopié dans 7 modules).
    const starRules=Stars?Stars.createStarRules({reference:options.reference}):null;
    const SHARE_STARS_DIVISOR=Tables.constant(options.reference,"tavern.mission_share.stars_divisor",3);
    // Le salaire et la part pèsent 65 % et 35 % de l'offre (14 §9) ; l'un compense l'autre, jusqu'à ce multiple de ce
    // qu'il demande (Idan, 2027-01-01 : « Augmenter le montant de la prime permet de faire baisser le salaire quotidien
    // dans la nego et reciproquement »).
    const SALARY_WEIGHT=0.65,SHARE_WEIGHT=0.35;
    const RATIO_MAX=Tables.constant(options.reference,"tavern.negotiation.component_ratio_max",2);
    // Affinité avec le capitaine (14 §9 ; Idan, 2026-10-20) : une bonne affinité adoucit la négociation.
    const AFFINITY_RESISTANCE=Tables.constant(options.reference,"tavern.negotiation.affinity_coefficient",0.25);
    function d100(){ return Random.d100(random); }
    function uniform(min,max){ return min+random()*(max-min); }

    function stat(m,name){ return Number(m?.stats?.[name])||0; }

    // §4 — Test quotidien « Engagé ailleurs » (PLAYTEST).
    function engagedElsewhereChance(m){
      return clamp(2+0.10*(Number(m.reputation)||0)-0.10*(Number(m.salary)||0),2,35);
    }

    // §8 — Sa part du butin demandée (Idan, 2027-01-01 : « formule variable mais qui tourne autour de nombre d'étoiles /3 % .
    // Mais ça peut etre plus ou moins en fonction de nos criteres habituels » ; « Il n'y a pas de limite fixe à 5%. Ca peut
    // etre plus... ») : ses étoiles ÷ 3 %, × les facteurs de l'ancienne prime (Courage, prétentions), au 0,1 % près.
    // Versée au retour, aux survivants (doc 09 §6).
    function missionShareDemand(m){
      const courageFactor=clamp(1.5-stat(m,"Courage")/100,0.5,1.5);
      const pretensionFactor=1+((Number(m.salaryPretension)||0)-35)/200;
      const stars=starRules?.personal(m.reputation)?.level||1;
      return roundShare(stars/SHARE_STARS_DIVISOR*courageFactor*pretensionFactor);
    }

    // §6 — Informations visibles avant entretien : profil CAC / Distance / Magie et prédilection.
    function visibleProfile(m){
      const type=m?.equipment?.profile?.type||null;
      const prefs=m?.weaponPreferences||{};
      let predilection=null;
      if(type==="melee") predilection=[prefs.oneHand,prefs.twoHands].filter(Boolean).sort((a,b)=>b.score-a.score)[0]?.weapon||null;
      else if(type==="ranged") predilection=prefs.ranged?.weapon||null;
      else if(type==="magic") predilection=m?.equipment?.profile?.bestMagic?.school||null;
      return {
        name:m.name,people:m.people,culture:m.culture,
        profile:type,predilection,
        reputation:Math.round(Number(m.reputation)||0),
        salary:Number(m.salary)||0,
        missionShare:missionShareDemand(m)
      };
    }

    function wrapCandidate(mercenary,day){
      return {
        mercenary,
        arrivedDay:day,
        negotiation:null
      };
    }

    function createTavernState(){
      return {slots:INITIAL_SLOTS,candidates:[]};
    }
    // Niveau de renommée de la compagnie (1 à 15, reputation-stars.json, colonne renommee_min).
    function renownLevel(renown){ return starRules?.company(renown)?.level||1; }
    const slotsFor=renown=>starRules?.rows.length?SLOTS_BASE+SLOTS_PER_LEVEL*renownLevel(renown):INITIAL_SLOTS;

    // §3 — Remplir exactement les places libres avec de nouveaux mercenaires.
    function fillTavern(tavern,day,generateCandidate){
      const arrivals=[];
      while(tavern.candidates.length<tavern.slots){
        const candidate=wrapCandidate(generateCandidate(),day);
        tavern.candidates.push(candidate);
        arrivals.push(candidate);
      }
      return arrivals;
    }

    // §3 — Matin : tests « Engagé ailleurs » des candidats présents, puis remplissage des places libres. slots : les places
    // du jour (slotsFor) ; si la renommée a baissé, personne n'est chassé : on attend qu'il y ait de la place.
    function tavernMorning(tavern,day,generateCandidate,slots=null){
      if(Number.isFinite(slots)) tavern.slots=slots;
      const departures=[];
      tavern.candidates=tavern.candidates.filter(candidate=>{
        const p=engagedElsewhereChance(candidate.mercenary),roll=d100();
        if(roll<=p){ departures.push({candidate,p,roll}); return false; }
        return true;
      });
      const arrivals=fillTavern(tavern,day,generateCandidate);
      return {departures,arrivals};
    }

    function findCandidate(tavern,id){
      return tavern.candidates.find(c=>c.mercenary.id===id)||null;
    }

    // Les questions à l'aubergiste (doc 14 §6 bis et §7 ; Idan, 2026-11-19) : il estime à ±10 % (Rand(0,90 ; 1,10)). Une
    // réponse reste figée : reposer la question redonne la même réponse (elle se paie encore, campaign.js).
    // compute(draw) : la réponse, calculée par l'appelant avec draw() pour chaque valeur estimée (le titre, l'affinité).
    const KEEPER_MIN=Tables.constant(options.reference,"tavern.keeper.precision_min",0.9);
    const KEEPER_MAX=Tables.constant(options.reference,"tavern.keeper.precision_max",1.1);
    function keeperAnswer(candidate,key,compute){
      candidate.keeperAnswers=candidate.keeperAnswers||{};
      if(Object.hasOwn(candidate.keeperAnswers,key)) return {answer:candidate.keeperAnswers[key],repeated:true};
      const answer=compute(()=>uniform(KEEPER_MIN,KEEPER_MAX));
      if(answer==null) return null;
      candidate.keeperAnswers[key]=answer;
      return {answer,repeated:false};
    }

    function negotiationState(candidate){
      if(!candidate.negotiation){
        candidate.negotiation={
          salary:Number(candidate.mercenary.salary)||0,
          share:missionShareDemand(candidate.mercenary),
          refused:null,
          rounds:0,
          agreed:null
        };
      }
      return candidate.negotiation;
    }

    // affinity : affinité du candidat avec le capitaine qui négocie (−100 à +100 ; 0 si inconnue).
    function negotiationResistance(m,affinity=0){
      return clamp(0.50*(Number(m.salaryPretension)||0)+0.25*stat(m,"Intelligence")+0.25*stat(m,"Volonté")-AFFINITY_RESISTANCE*(Number(affinity)||0),0,100);
    }

    // Une composante de l'offre rapportée à ce qu'il demande (au plus RATIO_MAX) ; la valeur de l'offre, pondérée.
    function componentRatio(offer,current){
      return current<=0?1:Math.min(offer/current,RATIO_MAX);
    }
    function offerValue(salary,share,ask){
      return SALARY_WEIGHT*componentRatio(salary,ask.salary)+SHARE_WEIGHT*componentRatio(share,ask.share);
    }
    // Sa contre-proposition après un refus : elle garde `factor` de l'écart de valeur entre l'offre et sa demande ; la
    // composante offerte au-dessus de sa demande est gardée telle quelle et fait baisser l'autre (« et reciproquement ») ;
    // jamais sous l'offre du joueur. ask : sa demande en cours ({salary, share}).
    function counterOffer(offer,ask,factor){
      const ratio=offerValue(offer.salary,offer.share,ask),target=ratio+factor*(1-ratio);
      const move=(o,a,round)=>Math.max(o,round(o+factor*(a-o)));
      if(offer.share>=ask.share&&ask.salary>0){
        const rest=(target-SHARE_WEIGHT*componentRatio(offer.share,ask.share))/SALARY_WEIGHT;
        return {salary:Math.max(offer.salary,Math.ceil(ask.salary*rest-1e-9)),share:offer.share};
      }
      if(offer.salary>=ask.salary&&ask.share>0){
        const rest=(target-SALARY_WEIGHT*componentRatio(offer.salary,ask.salary))/SHARE_WEIGHT;
        return {salary:offer.salary,share:Math.max(offer.share,ceilShare(ask.share*rest))};
      }
      return {salary:move(offer.salary,ask.salary,x=>Math.ceil(x)),share:move(offer.share,ask.share,ceilShare)};
    }
    const ceilShare=x=>roundShare(Math.ceil((Number(x)||0)/SHARE_STEP-1e-9)*SHARE_STEP);

    // §9 — Négociation du contrat (salaire journalier + part du butin). offer : {salary (PO par jour), share (%)}.
    // Résultat : accepted | invalid | left | counter. context.affinity : affinité avec le capitaine.
    function makeOffer(candidate,offer,context={}){
      const n=negotiationState(candidate),m=candidate.mercenary;
      if(n.agreed) return {outcome:"accepted",agreed:n.agreed,already:true};
      const salary=Math.max(0,Math.round(Number(offer?.salary)||0));
      const share=roundShare(offer?.share);

      // Règle anti-spam : après un refus, aucune composante ne peut descendre sous l'offre refusée.
      if(n.refused&&(salary<n.refused.salary||share<n.refused.share)){
        return {outcome:"invalid",reason:"Une nouvelle offre ne peut pas être inférieure à l'offre déjà refusée.",floor:{...n.refused}};
      }

      n.rounds+=1;
      // Acceptation automatique : l'offre vaut sa demande (une part plus grosse compense un salaire plus bas, et l'inverse).
      const ratio=offerValue(salary,share,n);
      if(ratio>=1-1e-9){
        n.agreed={salary,share};
        return {outcome:"accepted",agreed:n.agreed,automatic:true};
      }

      const concession=100*(1-ratio);
      const resistance=negotiationResistance(m,context.affinity);
      const {accepted,quit,...rolls}=negotiationRound(m,concession,resistance,{reference:options.reference,random});
      if(accepted){
        n.agreed={salary,share};
        return {outcome:"accepted",agreed:n.agreed,...rolls,concession};
      }

      n.refused={salary,share};
      if(quit) return {outcome:"left",...rolls,concession};

      Object.assign(n,counterOffer({salary,share},n,rolls.factor));
      return {outcome:"counter",counter:{salary:n.salary,share:n.share},...rolls,concession};
    }

    // Une renégociation (une augmentation, la nomination d'un officier ; Idan, 2027-01-02 : « La renégociation doit aussi
    // concerné la part en mission, aussi bien les mercenaires que les officiers. Dans les deux cas, on garde ce qu'on a
    // réussi à négocier avant ») : comme le contrat de la Taverne, sur le salaire et la part ensemble, mais en partant de
    // son contrat, qui est le plancher de chacun. talk : {salary, share (sa demande en cours), current: {salary, share},
    // refused, rounds} ; offer : {salary, share} ; concession(valeur de l'offre) : sa concession (0 à 100), 100 × (1 −
    // valeur) par défaut. invalid | accepted | counter | quit ; le contrat ne change pas : l'appelant applique l'issue.
    function renegotiate(m,talk,offer,{resistance=50,concession=value=>100*(1-value)}={}){
      const salary=Math.max(0,Math.round(Number(offer?.salary)||0)),share=roundShare(offer?.share);
      const current={salary:Number(talk.current?.salary)||0,share:Number(talk.current?.share)||0};
      if(salary<current.salary||share<current.share-1e-9) return {outcome:"invalid",reason:"below",floor:current};
      if(talk.refused&&(salary<talk.refused.salary||share<talk.refused.share-1e-9)){
        return {outcome:"invalid",reason:"refused",floor:{...talk.refused}};
      }
      talk.rounds=(Number(talk.rounds)||0)+1;
      const value=offerValue(salary,share,talk);
      if(value>=1-1e-9) return {outcome:"accepted",salary,share,automatic:true};
      const given=clamp(concession(value),0,100);
      const {accepted,quit,...rolls}=negotiationRound(m,given,resistance,{reference:options.reference,random});
      if(accepted) return {outcome:"accepted",salary,share,...rolls,concession:given};
      talk.refused={salary,share};
      if(quit) return {outcome:"quit",offer:{salary,share},...rolls,concession:given};
      Object.assign(talk,counterOffer({salary,share},talk,rolls.factor));
      return {outcome:"counter",counter:{salary:talk.salary,share:talk.share},...rolls,concession:given};
    }

    function removeCandidate(tavern,candidate){
      tavern.candidates=tavern.candidates.filter(c=>c!==candidate);
    }

    return {
      INITIAL_SLOTS,
      createTavernState,
      renownLevel,
      slotsFor,
      engagedElsewhereChance,
      missionShareDemand,
      offerValue,
      counterOffer,
      visibleProfile,
      fillTavern,
      tavernMorning,
      findCandidate,
      keeperAnswer,
      negotiationState,
      negotiationResistance,
      makeOffer,
      renegotiate,
      removeCandidate
    };
  }

  return {createTavernRules,negotiationRound,contractSalary,dailySalaryOf,contractShare,roundShare,shareAmount,SHARE_STEP,SHARE_MIN};
});
