"use strict";

// Les règles communes des objets, lues par le combat, la carte d'objet, l'affinité, les titres et les tags (audit, Idan,
// 2026-12-27 : chacune était écrite plusieurs fois).
// - Le tier (T1 à T4) : une valeur par tier se lit dans la colonne <préfixe>_t<tier> (bonus, malus, aura, vitesse) ; un
//   objet sans tier compte comme T1.
// - Les multiplicateurs du tier (item-tiers.json ; doc 05 ; Idan, 2026-12-28 : « En fait Tier et qualité, c'est la même
//   chose ») : multiplicateur_bonus sur les valeurs bénéfiques, multiplicateur_malus sur les malus, et le nom affiché du
//   tier (Usée, Correcte, De bonne facture, De luxe). Un objet sans tier (les objets fictifs des calculs de profil, de
//   tags et de style), une potion, un manuel ou une monture comptent × 1, sans nom.
// - Le tier sur une résistance : × le multiplicateur bonus si la résistance est positive, ÷ s'il s'agit d'une faiblesse
//   (une armure de meilleur tier brûle moins).
(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.MercenairesItemRules=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  const tierOf=item=>Math.min(4,Math.max(1,Math.round(Number(item?.tier)||1)));
  // La colonne <préfixe>_t<tier> d'une ligne, telle quelle (une valeur, un nom ; potions.js) ; tierValue : en nombre.
  const tierColumn=(row,prefix,tier)=>row?.[prefix+"_t"+tier];
  const tierValue=(row,prefix,item)=>Number(tierColumn(row,prefix,tierOf(item)))||0;
  const resistance=(base,multiplier)=>base>=0?base*multiplier:base/multiplier;
  const NEUTRAL=Object.freeze({tier:null,nom:null,code:null,multiplicateur_bonus:1,multiplicateur_malus:1});
  // tierTable(item-tiers.json) : la fonction qui donne à un objet la ligne de son tier.
  const UNTIERED=new Set(["potion","manual","mount"]);
  function tierTable(data){
    const byTier=new Map((Array.isArray(data)?data:(data?.rows||[])).map(r=>[Number(r.tier),r]));
    return item=>item&&item.tier!=null&&!UNTIERED.has(item.itemType)&&byTier.get(tierOf(item))||NEUTRAL;
  }
  return {tierOf,tierValue,tierColumn,resistance,tierTable,NEUTRAL};
});
