"use strict";

// Gemmes magiques (Idan, 2026-12-24 : « Gemmes magiques. (Système proche de FF7) ») — d'abord les emplacements, tirés à la
// création de l'objet (« Aléatoire à la création d'un équipement ») :
// - nombre = tier de l'objet ; une fois sur deux (« 1 fois sur 2 »), on y ajoute ou on en retire 1D3, à pile ou face ;
//   jamais moins de 0 (« 0 possible ») ;
// - tous les objets à tier : armes et boucliers, armures, casques, accessoires (bagues, amulettes, capes, gants, bottes,
//   ceinturons, culottes) ; ni potions, ni manuels, ni montures, ni armes naturelles ;
// - liés deux à deux : (1, 2), (3, 4)… ; un nombre impair laisse le dernier seul ;
// - chaque emplacement multiplie la valeur de l'objet par 1,2 (« Se multiplie »).
// Constantes : gems.slots.* (formula-constants.json). État : item.gemSlots (le nombre). Module pur : le hasard est donné.
(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.MercenairesGems=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  const TIERED=new Set(["weapon","armor","helmet","ring","amulet","cape","gloves","boots","belt","pants"]);
  function referenceConstant(reference,code,fallback){
    const value=Number((reference?.formulaConstants?.rows||[]).find(r=>r.code===code)?.valeur);
    return Number.isFinite(value)?value:fallback;
  }

  function createGemRules({reference,random=Math.random}={}){
    const k=(code,fallback)=>referenceConstant(reference,code,fallback);
    const C={
      variationChance:k("gems.slots.variation_chance",50),variationDice:k("gems.slots.variation_dice",3),
      min:k("gems.slots.min",0),valueFactor:k("gems.slots.value_factor",1.2)
    };
    // Un objet qui reçoit des emplacements : un équipement à tier.
    const hasSlots=item=>Boolean(item)&&TIERED.has(item.itemType)&&!item.natural&&Number(item.tier)>0;
    // Le nombre d'emplacements d'un objet de ce tier : trois jets (la variation, le dé, le signe), toujours.
    function rollSlots(tier){
      const varies=random()*100<C.variationChance;
      const die=Math.floor(random()*C.variationDice)+1;
      const sign=random()<0.5?-1:1;
      return Math.max(C.min,Math.round(Number(tier)||0)+(varies?sign*die:0));
    }
    // Les emplacements, tirés pour son tier (un objet sans tier n'en a pas).
    function withSlots(item){
      if(!item) return item;
      if(!hasSlots(item)){ delete item.gemSlots; return item; }
      item.gemSlots=rollSlots(item.tier);
      return item;
    }
    return {constants:C,hasSlots,rollSlots,withSlots,links,valueFactor:item=>valueFactor(item,C.valueFactor)};
  }
  // Les emplacements liés deux à deux : [[0, 1], [2, 3]] ; le dernier, seul si le nombre est impair.
  function links(count){
    const n=Math.max(0,Math.floor(Number(count)||0)),pairs=[];
    for(let i=0;i+1<n;i+=2) pairs.push([i,i+1]);
    return {count:n,pairs,single:n%2?n-1:null};
  }
  // Un hasard à part, reproductible (mulberry32) : les emplacements ne décalent pas les autres tirages d'un générateur
  // dont le hasard est fixé (tests, scripts d'étalonnage).
  function seededRandom(seed=1){
    let a=seed>>>0;
    return ()=>{
      a=(a+0x6D2B79F5)>>>0;
      let t=a;
      t=Math.imul(t^(t>>>15),t|1);
      t^=t+Math.imul(t^(t>>>7),t|61);
      return ((t^(t>>>14))>>>0)/4294967296;
    };
  }
  // Le multiplicateur de valeur de ses emplacements : 1,2 par emplacement, multiplié.
  function valueFactor(item,factor=1.2){
    const n=Math.max(0,Math.floor(Number(item?.gemSlots)||0));
    return Math.pow(factor,n);
  }

  return {createGemRules,links,valueFactor,seededRandom,TIERED_TYPES:[...TIERED]};
});
