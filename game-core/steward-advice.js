"use strict";

// Le conseil de l'intendant, sur la fiche (onglet Camp ; Idan, 2026-12-20 : « une petite case qui serait le conseil de notre
// intendant qui dirait, Marcel, son meilleur fit, c'est ça » ; « On va faire A pondéré par B » ; « toutes les stats qui
// influent sur une fonction / corvée » ; au Palais, la réputation : « faut le prendre en compte »). Parmi ce qu'on peut lui
// proposer aujourd'hui (postes libres, corvées où il reste une place, apprentissages, enseigner un sort), le choix où il
// vaut le plus :
// - Sa valeur pour un choix : la moyenne des valeurs qui jouent dans les formules de ce choix, chacune comptant pareil ;
//   une liste dans la liste (les salles construites d'un bâtiment, pour son maître) compte pour une seule valeur, sa
//   moyenne : le niveau dans la salle et la Transmission du savoir multiplient le gain des élèves de la même façon.
// - Son rang : la part de ses camarades qu'il dépasse sur cette valeur (égalité : la moitié ; seul : 0,5), comme pour les
//   salles d'entraînement (school-training.js).
// - Note = rang × valeur ; la plus haute l'emporte ; à égalité, la plus haute valeur, puis l'ordre des choix.
// Les valeurs de chaque choix et ce qu'on peut lui proposer : la fiche (prototype-web/full-sheet-ui.js, ficheConseilCamp).
// Module pur (portage Unreal) ; doc 11 « Le conseil de l'intendant ».
(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.MercenairesStewardAdvice=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  const number=v=>{ const n=Number(v); return Number.isFinite(n)?n:0; };

  // Sa valeur pour un choix : la moyenne de values (un nombre, ou une liste de nombres et de listes) ; une liste vide ne
  // compte pas (un bâtiment sans salle construite) ; rien : 0.
  function adviceValue(values){
    const list=(Array.isArray(values)?values:[values])
      .filter(v=>v!=null&&!(Array.isArray(v)&&!v.length))
      .map(v=>Array.isArray(v)?adviceValue(v):number(v));
    return list.length?list.reduce((sum,v)=>sum+v,0)/list.length:0;
  }

  // Son rang parmi ses camarades : la part de ceux qu'il dépasse (égalité : la moitié), de 0 à 1 ; seul : 0,5.
  function rankAmong(mine,others){
    const list=(others||[]).map(number);
    if(!list.length) return 0.5;
    let score=0;
    for(const v of list) score+=v<mine?1:v===mine?0.5:0;
    return score/list.length;
  }

  // choices : [{ key, own: ses valeurs, others: [les valeurs de chaque camarade] }, …] (et ce que la fiche veut garder) ;
  // renvoie le meilleur choix avec value, rank et score, ou null s'il n'y en a pas.
  function bestAdvice(choices){
    let best=null;
    for(const choice of choices||[]){
      const value=adviceValue(choice.own);
      const rank=rankAmong(value,(choice.others||[]).map(adviceValue));
      const scored={...choice,value,rank,score:rank*value};
      if(!best||scored.score>best.score||scored.score===best.score&&scored.value>best.value) best=scored;
    }
    return best;
  }

  return {adviceValue,rankAmong,bestAdvice};
});
