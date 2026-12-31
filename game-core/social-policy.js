"use strict";

// Politique sociale de la compagnie, à l'Intendance (Idan, 2026-11-04 : « Un mercenaire blessé touche 50 % de son salaire
// pendant les jours où il est blessé (c'est la nouvelle norme par défaut). Dans l'intendance, on a un curseur qu'on déplace
// librement de 0 à 100 %. Plus le taux est bas, plus l'affinité baisse sur les jours de blessure. A contrario, au-dessus de
// 50, on gagne de l'affinité. On va faire la même chose pour chaque corvée, mais par défaut, c'est 100 %. Avec les corvées,
// on perd moins d'affinité quand on monte le salaire. Un curseur par corvée » ; « Parfait et oui à tout ») :
//
// - un blessé (recovery.kind « wounded ») touche taux × son salaire ; par défaut 50 %, de 0 à 100 % ; chaque jour de
//   blessure, son affinité avec le capitaine bouge de (taux − 50) ÷ 25 : −2 à 0 %, 0 à 50 %, +2 à 100 % ; un fatigué touche
//   tout son salaire ;
// - plus de curseur pour le travail (Idan, 2026-12-30 : « tu peux aussi virer la politique sociale » ; « pas les
//   blessés ») : un ouvrier touche tout son salaire, et ne perd plus d'affinité (« on remplacera par le bonheur après ») ;
// - le curseur va par pas de 5 ; pas besoin d'intendant.
//
// Constantes : social.* (formula-constants.json). État : state.company.socialPolicy = { wounded } (un pourcentage ;
// absent : la valeur par défaut). Module pur.
(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.MercenairesSocialPolicy=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  // Les constantes de formula-constants.json (reference-tables.js).
  const Tables=globalThis.MercenairesTables||require("./reference-tables.js");
  const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));

  function createSocialPolicyRules({reference}={}){
    const k=(code,fallback)=>Tables.constant(reference,code,fallback);
    const C={
      woundedDefault:k("social.wounded.default_rate",50),woundedMax:k("social.wounded.max_rate",100),
      woundedNeutral:k("social.wounded.neutral_rate",50),woundedDivisor:k("social.wounded.affinity_divisor",25),
      step:k("social.rate_step",5)
    };
    const policyOf=state=>state.company.socialPolicy||{};
    const valid=(value,max,fallback)=>Number.isFinite(Number(value))?clamp(Number(value),0,max):fallback;
    // Le taux des blessés, en %.
    const woundedRate=state=>valid(policyOf(state).wounded,C.woundedMax,C.woundedDefault);
    // Régler le curseur des blessés : par pas de 5, dans ses bornes.
    function setRate(state,key,value){
      if(key!=="wounded") return {ok:false,reason:"Curseur inconnu."};
      const rate=clamp(Math.round((Number(value)||0)/C.step)*C.step,0,C.woundedMax);
      (state.company.socialPolicy||(state.company.socialPolicy={})).wounded=rate;
      return {ok:true,key,rate};
    }
    // Ce qu'un jour de blessure fait à l'affinité (le travail n'en fait plus perdre : Idan, 2026-12-30).
    const woundedAffinity=state=>(woundedRate(state)-C.woundedNeutral)/C.woundedDivisor;
    // La part du salaire du jour : le taux des blessés, sinon tout.
    const payFactor=(state,m)=>m?.recovery?.kind==="wounded"?woundedRate(state)/100:1;

    return {constants:C,woundedRate,setRate,woundedAffinity,payFactor};
  }

  return {createSocialPolicyRules};
});
