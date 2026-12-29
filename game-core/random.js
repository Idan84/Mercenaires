"use strict";

// Les tirages au hasard, écrits une seule fois (inventaire d'uniformisation, A20 : sept tirages pondérés, une dizaine de
// tirages simples, le D100 et le hachage recopiés). random : la source du module qui tire (Math.random dans le jeu, un
// hasard fixé dans les tests et la Design Lab). Le poids d'une ligne et son secours restent chez l'appelant.
(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.MercenairesRandom=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  // Un dé : de 1 à sides.
  const die=(sides,random=Math.random)=>1+Math.floor(random()*sides);
  // Le D100 entier : de 1 à 100.
  const d100=(random=Math.random)=>die(100,random);
  // Une place parmi n : de 0 à n − 1 ; -1 s'il n'y en a pas.
  const index=(n,random=Math.random)=>n>0?Math.min(n-1,Math.floor(random()*n)):-1;
  // Un élément au hasard ; undefined pour une liste vide.
  const pick=(list,random=Math.random)=>list?.[index(list?.length||0,random)];
  // Le poids d'une ligne des données (Idan, 2026-12-29 : « Compte 1 et test ») : absent, il compte 1 ; écrit, sa
  // valeur (0 coupe la ligne). tests/poids.test.js signale une ligne tirée sans poids.
  const weight=value=>value===undefined||value===null||value===""?1:Number(value);
  // Un élément selon son poids, weightOf(x) : un nombre (négatif ou non numérique : 0). Tous à 0 : le dernier.
  function weighted(list,weightOf,random=Math.random){
    const items=Array.isArray(list)?list:[];
    const weights=items.map(x=>Math.max(0,Number(weightOf(x))||0));
    let r=random()*weights.reduce((sum,w)=>sum+w,0);
    for(let i=0;i<items.length;i++){ if((r-=weights[i])<0) return items[i]; }
    return items[items.length-1];
  }
  // Un nombre stable pour un texte (FNV-1a, 32 bits) : un même texte donne toujours la même variante.
  function hash(text){
    let h=2166136261;
    for(const ch of String(text)){ h^=ch.codePointAt(0); h=Math.imul(h,16777619); }
    return h>>>0;
  }
  // Un hasard fixé par une graine (mulberry32) : les mêmes tirages à chaque fois.
  function seeded(seed=1){
    let a=seed>>>0;
    return ()=>{
      a=(a+0x6D2B79F5)>>>0;
      let t=a;
      t=Math.imul(t^(t>>>15),t|1);
      t^=t+Math.imul(t^(t>>>7),t|61);
      return ((t^(t>>>14))>>>0)/4294967296;
    };
  }
  // Un hasard fixé par un texte : l'allure stable d'une annonce ou d'une feuille de recrue.
  function fromText(text){
    let h=hash(text);
    return ()=>{ h^=h>>>13; h=Math.imul(h,0x5bd1e995); h^=h>>>15; return (h>>>0)/4294967296; };
  }
  return {die,d100,index,pick,weight,weighted,hash,seeded,fromText};
});
