"use strict";

// La qualité d'un objet sur une résistance (item-qualities.json ; doc 05) : × le multiplicateur de qualité si la
// résistance est positive, ÷ s'il s'agit d'une faiblesse (une bonne armure brûle moins). Lue par le combat et la carte
// d'objet (audit, Idan, 2026-12-27 : la règle était écrite 3 fois).
(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.MercenairesItemQuality=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  const resistance=(base,multiplier)=>base>=0?base*multiplier:base/multiplier;
  return {resistance};
});
