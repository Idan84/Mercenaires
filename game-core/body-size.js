"use strict";

// Le gabarit (Idan, 2026-11-07 : « on fait la même chose que pour le dortoir ») : les places du dortoir du peuple
// (peoples.json, places_dortoir : 0,5, 1 ou 2) ; une créature ou une monture, le sien (gabarit). On ne monte qu'une bête
// plus grande que soi. Lu par le combat, l'écurie, l'apprivoisement, le titre de la fiche et le dortoir : une seule règle
// (audit, Idan, 2026-12-27 : la table et la comparaison étaient recopiées dans 5 modules).
(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.MercenairesBodySize=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  function createBodySize(reference){
    const PEOPLE=new Map((reference?.peoples?.rows||[]).map(p=>[p.nom,Number(p.places_dortoir)||1]));
    // Un peuple : ses places au dortoir (1 par défaut).
    const ofPeople=people=>PEOPLE.get(people)||1;
    // Un corps : son gabarit s'il en a un (une créature, une monture), sinon celui de son peuple.
    const of=body=>body?.gabarit!=null?Number(body.gabarit)||1:ofPeople(body?.people);
    // Le cavalier monte la bête s'il est plus petit qu'elle.
    const canRide=(rider,mount)=>of(rider)<of(mount);
    return {ofPeople,of,canRide};
  }
  return {createBodySize};
});
