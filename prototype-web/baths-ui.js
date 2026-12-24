"use strict";

// Le fond et le calque de porte partagent le repère 1920 × 1080 de la maquette.
// Seul le niveau livré par le chantier détermine le visuel.
const bathsUi=(()=>{
  const dir="assets/baths/";
  function build(c,rules){
    const work=rules.buildingWork(c,"baths_sauna"),next=rules.nextBuildingLevel(c,"baths_sauna");
    if(work) return `<div class="bath-build">Sauna en construction<small>Prêt dans ${campDays(work.endDay-c.day)}</small></div>`;
    if(!next) return "";
    const short=c.company.gold<next.gold;
    return `<button type="button" class="bath-build" data-camp-build="baths_sauna"${short||next.locked?" disabled":""}>
      Construire le sauna<small>${fmt(next.gold)} PO · ${campDays(next.days)}${short?" · pas assez d’or":""}</small>
    </button>`;
  }

  function home(c,rules,level,count){
    const effects=rules.campBuildingEffects(c);
    const list=count?dormitoryRow({attr:'data-disp="rest"',icon:"mercenaires",title:"Voir les fatigués",
      sub:fmt(count)+" mercenaire"+(count>1?"s":"")+" au repos",chevron:true}):
      '<p class="disp-empty">Aucun mercenaire fatigué.</p>';
    return `<div class="dorm-sheet disp-home bath-home">
      <header><h2>Bains chauds</h2><i class="dorm-rule"></i>
        <strong>Niveau ${fmt(level)}</strong>
        <span>Fatigue réduite de ${campDays(effects.fatigueRelief)}</span>
        <span>Mana récupéré par jour +${fmt(effects.manaBonus)} %</span>
      </header>
      ${list}${dispensaryUi.upgrade(c,rules,"baths","Améliorer les bains")}
    </div>`;
  }

  function room(c,rules,level){
    const code="baths_sauna",places=rules.buildingPlaces(c,code);
    const trainees=schoolStudents(c,code).map(e=>{
      const m=c.company.roster.find(member=>member.id===e.id);
      if(!m) return "";
      const pause=campPause(c,m);
      const state=pause?"En pause · "+(m.recovery?recoveryLabel(m):"En mission"):"+"+fmt(e.xp)+" XP";
      return `<button class="bath-student" type="button" data-character-id="${esc(m.id)}">
        ${renderAvatar(m,{variant:"compact"})}<span><strong>${esc(m.name)}</strong><em>${esc(state)}</em></span>
      </button>`;
    }).filter(Boolean);
    return `<div class="dorm-sheet disp-home bath-room">
      <header><h2>Sauna</h2><i class="dorm-rule"></i>
        Niveau ${fmt(level)} · ${fmt(places)} place${places>1?"s":""}
        <strong>${esc(rules.campBuildingRow(code).entraine)}</strong>
        Entraînement par la ${esc(rules.campBuildingRow("baths").apprend_avec)}
      </header>
      <button class="bath-close" type="button" data-disp="close" aria-label="Retour aux bains">×</button>
      <section class="bath-students">
        <b>Aujourd’hui au sauna</b>
        ${trainees.join("")||"<em>Aucun entraînement aujourd’hui.</em>"}
      </section>
      ${rules.captainTraining(c)===code?
        `<div class="bath-assigned">Capitaine au sauna dès demain matin${captainTrainingChoice(c)}</div>`:
        '<button type="button" class="bath-train" data-train-sauna>Entraîner le capitaine ici <small>Dès demain matin</small></button>'}
      ${dispensaryUi.upgrade(c,rules,code,"Améliorer le sauna")}
    </div>`;
  }

  function render(c,rules,view,count,register,entering){
    const level=rules.buildingLevel(c,"baths"),sauna=rules.buildingLevel(c,"baths_sauna");
    const inside=view==="sauna",browse=view==="rest";
    const door=sauna?`<img class="bath-door" src="${dir}door-${sauna}.webp" alt="">`:"";
    const control=inside||browse?"":sauna?
      `<button type="button" data-disp="sauna" class="bath-hit" aria-label="Entrer dans le sauna, niveau ${fmt(sauna)}">
        <span>Sauna · Niveau ${fmt(sauna)}</span></button>`:build(c,rules);
    const panel=inside?room(c,rules,sauna):browse?register:home(c,rules,level,count);
    return `<div class="bath-scene${inside?" is-inside":""}${entering?" is-entering":""}">
      <div class="bath-world" style="background-image:url('${dir}baths-${level}.webp')">
        ${control}${door}
      </div>
      ${sauna?`<img class="bath-interior" src="${dir}sauna-${sauna}.webp" alt="">`:""}
    </div>${panel}`;
  }
  return {render};
})();
