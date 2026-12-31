"use strict";

// Les places d'un lieu du camp à un niveau (Idan, 2026-12-30 : « Le gain de niveau ne donne pas +1 place, mais +n places
// (n étant le niveau) » ; « On peut factoriser cette règle à tous les batiments / salles » ; « Tu peux affecter les deux !
// Je veux pleins de dragons et de prisonniers ») : 1 + 2 + … + niveau = niveau × (niveau + 1) ÷ 2, soit 1, 3, 6, 10…
// 55 au niveau 10. Une seule règle pour les salles d'entraînement (campaign.js), le travail (lumber.js), les ailes de la
// Grange (stables.js : les animaux qui y logent et ceux qui s'y entraînent) et les cellules du Cachot (dungeon.js) ; ni
// le Dortoir ni le Dispensaire. Module pur (portage Unreal : une fonction).
(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.MercenairesCampPlaces=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  function placesAt(level){
    const n=Math.max(0,Math.floor(Number(level)||0));
    return n*(n+1)/2;
  }
  return {placesAt};
});
