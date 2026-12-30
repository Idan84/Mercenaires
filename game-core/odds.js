"use strict";

// La courbe des jets : chance = 10 + 80 / (1 + e^(−Δ / pente)), pente 20 sauf constante contraire. Jamais moins de 10 %,
// jamais plus de 90 %. Toucher et blesser au combat (doc 04, formulas/toucher-*, blesser-*), échanges d'équipement
// (doc 05), apprentissages, bois, lieutenants, désertion (doc 11), sorts (doc 12).
// Une seule fonction (audit, Idan, 2026-12-27 : la courbe était recopiée dans 8 modules).
(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.MercenairesOdds=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  // Les bornes peuvent venir des données (combat.melee.hit.min / max, pour le toucher) : 10 et 90 par défaut.
  const curve=(delta,slope=20,{min=10,max=90}={})=>min+(max-min)/(1+Math.exp(-delta/slope));
  return {curve};
});
