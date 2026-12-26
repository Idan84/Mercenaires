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

  // Les parchemins des Bains et du Sauna : le template (parchemin-ui.js, pages « bains » et « sauna » de
  // parchemins.json) ; sous le sous-titre des Bains, ce que fait le niveau (camp-buildings.json, effets_niveau).
  const home=c=>parcheminUi.render(parcheminUi.pageOf("baths"),{c,code:"baths"});
  const room=c=>parcheminUi.render(parcheminUi.pageOf("baths_sauna"),{c,code:"baths_sauna"});
  // « Voir les fatigués » : le module des mercenaires présents, le bouton puis le parchemin des fatigués à droite.
  parcheminUi.brique("fatigues",({c})=>{
    const count=dispensaryUi.patients(c,"fatigued").length;
    return {html:presenceButton("baths","Voir les fatigués",count?fmt(count)+" au repos":"Aucun fatigué"),
      panneau:presenceSheet("baths",{title:"Les mercenaires fatigués",
        text:"De meilleurs bains réduisent la fatigue et font récupérer plus de mana chaque jour.",
        cards:dispensaryUi.presenceCards(c,"fatigued"),empty:"Aucun mercenaire fatigué."})};
  });

  function render(c,rules,view,count,entering){
    const level=rules.buildingLevel(c,"baths"),sauna=rules.buildingLevel(c,"baths_sauna");
    const inside=view==="sauna";
    const door=sauna?`<img class="bath-door" src="${dir}door-${sauna}.webp" alt="">`:"";
    const control=inside?"":sauna?
      `<button type="button" data-disp="sauna" class="bath-hit" aria-label="Entrer dans le sauna, niveau ${fmt(sauna)}">
        <span>Sauna · Niveau ${fmt(sauna)}</span></button>`:build(c,rules);
    const panel=inside?room(c):home(c);
    return `<div class="bath-scene${inside?" is-inside":""}${entering?" is-entering":""}">
      <div class="bath-world" style="background-image:url('${dir}baths-${level}.webp')">
        ${control}${door}
      </div>
      ${sauna?`<img class="bath-interior" src="${dir}sauna-${sauna}.webp" alt="">`:""}
    </div>${panel}`;
  }
  return {render};
})();
