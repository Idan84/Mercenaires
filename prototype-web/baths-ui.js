"use strict";

// Le fond et le calque de porte partagent le repère 1920 × 1080 de la maquette.
// Seul le niveau livré par le chantier détermine le visuel.
const bathsUi=(()=>{
  const dir="assets/baths/";
  function build(c,rules){
    const work=rules.buildingWork(c,"baths_sauna"),next=rules.nextBuildingLevel(c,"baths_sauna");
    if(work) return `<div class="bath-build">Sauna en construction<small>Prêt dans ${campDays(work.endDay-c.day)}</small></div>`;
    if(!next) return "";
    const cost=campCost(next),lack=campLack(c,cost);
    return `<button type="button" class="bath-build" data-camp-build="baths_sauna"${lack.any||next.locked?" disabled":""}>
      Construire le sauna<small>${campCostHtml(cost,lack)}</small>
    </button>`;
  }

  function home(c,rules,level,count){
    const effects=rules.campBuildingEffects(c);
    // Les mercenaires présents (camp-buildings-ui.js) : le bouton, puis le parchemin des fatigués à droite.
    const list=presenceButton("baths","Voir les fatigués",count?fmt(count)+" au repos":"Aucun fatigué");
    const sheet=presenceSheet("baths",{title:"Les mercenaires fatigués",
      text:"De meilleurs bains réduisent la fatigue et font récupérer plus de mana chaque jour.",
      cards:dispensaryUi.presenceCards(c,"fatigued"),empty:"Aucun mercenaire fatigué."});
    return `<div class="dorm-sheet parchemin disp-home bath-home">
      <header><p class="titre-carte">Bains chauds</p>
        ${levelSubtitle(campLevelTitle("baths",level),level,[`Fatigue réduite de ${campDays(effects.fatigueRelief)}`,`Mana récupéré par jour +${fmt(effects.manaBonus)} %`])}
      </header>
      ${list}${dispensaryUi.upgrade(c,rules,"baths","Améliorer les bains")}
    </div>${sheet}`;
  }

  // Les élèves du jour : le module des mercenaires présents (camp-buildings-ui.js), le bouton puis le parchemin à droite.
  function room(c,rules,level){
    const code="baths_sauna",places=rules.buildingPlaces(c,code),presence=presenceTraining(c,code);
    return `<div class="dorm-sheet parchemin disp-home bath-room">
      <header><p class="titre-carte">Sauna</p>
        ${levelSubtitle(campLevelTitle("baths_sauna",level),level,`${fmt(places)} place${places>1?"s":""}`)}
      </header>
      <button class="sheet-close" type="button" data-disp="close" aria-label="Retour aux bains">×</button>
      ${presence.button}
      ${captainTrainingButton(c,code)}
      ${dispensaryUi.upgrade(c,rules,code,"Améliorer le sauna")}
    </div>${presence.sheet}`;
  }

  function render(c,rules,view,count,entering){
    const level=rules.buildingLevel(c,"baths"),sauna=rules.buildingLevel(c,"baths_sauna");
    const inside=view==="sauna";
    const door=sauna?`<img class="bath-door" src="${dir}door-${sauna}.webp" alt="">`:"";
    const control=inside?"":sauna?
      `<button type="button" data-disp="sauna" class="bath-hit" aria-label="Entrer dans le sauna, niveau ${fmt(sauna)}">
        <span>Sauna · Niveau ${fmt(sauna)}</span></button>`:build(c,rules);
    const panel=inside?room(c,rules,sauna):home(c,rules,level,count);
    return `<div class="bath-scene${inside?" is-inside":""}${entering?" is-entering":""}">
      <div class="bath-world" style="background-image:url('${dir}baths-${level}.webp')">
        ${control}${door}
      </div>
      ${sauna?`<img class="bath-interior" src="${dir}sauna-${sauna}.webp" alt="">`:""}
    </div>${panel}`;
  }
  return {render};
})();
