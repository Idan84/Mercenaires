"use strict";

// Les règles communes des objets, lues par le combat, la carte d'objet, l'affinité, les titres et les tags (audit, Idan,
// 2026-12-27 : chacune était écrite plusieurs fois).
// - Le tier (T1 à T4) : une valeur par tier se lit dans la colonne <préfixe>_t<tier> (bonus, malus, aura, vitesse) ; un
//   objet sans tier compte comme T1.
// - La qualité sur une résistance (item-qualities.json ; doc 05) : × le multiplicateur de qualité si la résistance est
//   positive, ÷ s'il s'agit d'une faiblesse (une bonne armure brûle moins).
(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.MercenairesItemRules=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  const tierOf=item=>Math.min(4,Math.max(1,Math.round(Number(item?.tier)||1)));
  const tierValue=(row,prefix,item)=>Number(row?.[prefix+"_t"+tierOf(item)])||0;
  const resistance=(base,multiplier)=>base>=0?base*multiplier:base/multiplier;
  return {tierOf,tierValue,resistance};
});
