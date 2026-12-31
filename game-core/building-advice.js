"use strict";

// Le conseil de construction de l'intendant (Idan, 2026-12-31 : « Pour l'intendant, faudrait qu'il puisse nous conseiller
// le meilleur batiment ou salle à consturire » ; « J'aime bien 1+2+3+4 » ; « Oui, code avec ces seuils »). Parmi les
// cartes qu'on peut lancer aujourd'hui (celles des quatre listes de Construction, sans chantier, sans niveau du bâtiment
// requis ni autre salle du bâtiment en chantier), celle qu'il conseille :
// 1. Les besoins du camp d'abord, dans cet ordre (building-advice.json : chaque besoin, ses lieux, sa phrase) :
//    - au moins 20 % de blessés (camp.advice.wounded_share) : le Dispensaire ;
//    - au moins 30 % de fatigués (camp.advice.fatigued_share) : les Bains chauds ;
//    - une désertion ces 15 derniers jours (camp.advice.desertion_days) : la Tour de guet ;
//    - moins de 10 jours de solde en caisse (camp.advice.cash_days) : ce qui rapporte, le moins cher en or d'abord.
// 2. Les talents sans salle ensuite. Chacun a sa meilleure salle d'entraînement, comme pour le conseil de la fiche
//    (steward-advice.js : rang dans la compagnie × valeur), parmi les salles construites et celles qu'on peut lancer. Il
//    compte s'il n'y est pas et qu'elle n'est pas construite, ou qu'elle est pleine. La carte qui en attend le plus
//    l'emporte, et compte au plus les places que son niveau ajoute ; à égalité, celle qui en attend le plus sans ce
//    plafond, puis l'ordre des cartes.
// 3. Les comptes : parmi ce qui précède, la première qu'on peut payer. S'il n'y en a aucune, la première quand même, et
//    ce qu'il faut mettre de côté (save, missing).
// 4. Le flair, par son Intendance : sous 40, les besoins seulement (camp.advice.intendance_talents) ; dès 40, les talents
//    aussi ; dès 70, les comptes (camp.advice.intendance_accounts). Sous 70, il peut conseiller ce qu'on ne peut pas payer.
// Rien de tout ça : « Rien ne presse ». Module pur (portage Unreal) : campaign.js lui donne les cartes et le camp
// (buildingAdvice) ; l'écran de Construction l'affiche (camp-buildings-ui.js). Le même moule servira aux conseils du
// Comex. Doc 11, « Le conseil de construction de l'intendant ».
(function(root,factory){
  const stewardAdvice=typeof module!=="undefined"&&module.exports?require("./steward-advice.js"):root.MercenairesStewardAdvice;
  const api=factory(stewardAdvice);
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.MercenairesBuildingAdvice=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(StewardAdvice){
  // Les constantes de formula-constants.json (reference-tables.js).
  const Tables=globalThis.MercenairesTables||require("./reference-tables.js");
  const number=v=>{ const n=Number(v); return Number.isFinite(n)?n:0; };
  const TALENTS="talents";

  function createBuildingAdviceRules({reference}={}){
    const k=(code,fallback)=>Tables.constant(reference,code,fallback);
    const C={
      woundedShare:k("camp.advice.wounded_share",0.2),fatiguedShare:k("camp.advice.fatigued_share",0.3),
      desertionDays:k("camp.advice.desertion_days",15),cashDays:k("camp.advice.cash_days",10),
      talentsFrom:k("camp.advice.intendance_talents",40),accountsFrom:k("camp.advice.intendance_accounts",70)
    };
    // Les besoins, dans l'ordre des données ; chacun, ses lieux (des codes de camp-buildings.json).
    const NEEDS=(reference?.buildingAdvice?.rows||[]).filter(row=>Array.isArray(row.lieux)&&row.lieux.length);

    // Les besoins du camp aujourd'hui, dans l'ordre. camp : { count (la compagnie, sans les prisonniers), wounded,
    // fatigued, daysSinceDesertion (null : jamais), gold, payroll (la solde d'une journée) }.
    function needsOf(camp){
      const count=number(camp?.count),since=camp?.daysSinceDesertion;
      const met={
        wounded:count>0&&number(camp.wounded)/count>=C.woundedShare,
        fatigued:count>0&&number(camp.fatigued)/count>=C.fatiguedShare,
        desertion:since!=null&&number(since)<=C.desertionDays,
        cash:number(camp?.payroll)>0&&number(camp.gold)<C.cashDays*number(camp.payroll)
      };
      return NEEDS.filter(need=>met[need.code]);
    }

    // Les talents qui attendent une salle, par salle. places : [{ code, open (construite, avec une place libre) }] ;
    // members : [{ id, room (sa salle aujourd'hui), counts (false : le capitaine), values: { code: sa valeur } }] ; le
    // rang se compte parmi tous les autres membres.
    function waitingTalents({places=[],members=[]}={}){
      const waiting=new Map();
      if(!StewardAdvice||!places.length) return waiting;
      for(const m of members){
        if(!m.counts) continue;
        const others=members.filter(o=>o!==m);
        const best=StewardAdvice.bestAdvice(places.map(p=>({key:p.code,own:number(m.values?.[p.code]),
          others:others.map(o=>number(o.values?.[p.code]))})));
        if(!best||!(best.score>0)||best.key===m.room) continue;
        if(places.find(p=>p.code===best.key)?.open) continue;
        waiting.set(best.key,(waiting.get(best.key)||0)+1);
      }
      return waiting;
    }

    // Le conseil. candidates : les cartes qu'on peut lancer, dans l'ordre des listes, [{ code, gold, affordable,
    // missing: { gold, wood, stone }, adds (les places que son niveau ajoute) }] ; intendance : celle de l'intendant.
    // Renvoie { code, reason (le code du besoin, ou "talents"), talents, save, missing, share, days }, ou
    // { reason: "none" } quand rien ne presse.
    function advise({intendance=0,candidates=[],camp={},places=[],members=[]}={}){
      const skill=number(intendance),ranked=[];
      const push=(candidate,extra)=>{ if(!ranked.some(r=>r.candidate===candidate)) ranked.push({candidate,...extra}); };
      for(const need of needsOf(camp)){
        let pool=candidates.filter(c=>need.lieux.includes(c.code));
        if(need.code==="cash") pool=pool.slice().sort((a,b)=>number(a.gold)-number(b.gold));
        else pool.sort((a,b)=>need.lieux.indexOf(a.code)-need.lieux.indexOf(b.code));
        const count=number(camp.count);
        const share=need.code==="wounded"?number(camp.wounded)/count:need.code==="fatigued"?number(camp.fatigued)/count:null;
        const days=need.code==="desertion"?C.desertionDays:need.code==="cash"?C.cashDays:null;
        for(const candidate of pool) push(candidate,{reason:need.code,share,days});
      }
      if(skill>=C.talentsFrom){
        const waiting=waitingTalents({places,members});
        candidates.map(candidate=>{
          const wait=waiting.get(candidate.code)||0;
          return {candidate,wait,talents:Math.min(wait,Math.max(0,number(candidate.adds)))};
        }).filter(x=>x.talents>0).sort((a,b)=>b.talents-a.talents||b.wait-a.wait)
          .forEach(x=>push(x.candidate,{reason:TALENTS,talents:x.talents}));
      }
      if(!ranked.length) return {reason:"none"};
      const pick=skill>=C.accountsFrom?ranked.find(r=>r.candidate.affordable)||{...ranked[0],save:true}:ranked[0];
      const {candidate,...rest}=pick;
      return {code:candidate.code,talents:0,share:null,days:null,save:false,...rest,
        missing:rest.save?{gold:0,wood:0,stone:0,...candidate.missing}:null};
    }

    return {constants:C,needs:NEEDS,needsOf,waitingTalents,advise};
  }

  return {createBuildingAdviceRules,TALENTS};
});
