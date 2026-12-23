"use strict";

// Registre de l'intendance. Les montants, bornes et pas viennent de game-core/social-policy.js.
function socialRules(){ return campaignRules().socialPolicy||null; }
function socialCopy(){ return game.referenceData?.socialPolicyCopy||{}; }
const SOCIAL_CHORE_BUILDINGS={palace:"pleasure_palace",lumber:"lumber_camp",mine:"miners_guild"};
let activeSocialRate="wounded";
function socialCaption(rate){
  return socialCopy().amounts?.[rate]||fmt(rate)+" % du salaire";
}
function socialPolicyHtml(c){
  const rules=c&&socialRules();
  if(!rules)return "";
  const copy=socialCopy(),names=copy.panel,C=rules.constants;
  const keys=["wounded",...Object.keys(SOCIAL_CHORE_BUILDINGS).filter(key=>campaignRules().buildingLevel(c,SOCIAL_CHORE_BUILDINGS[key])>0)];
  if(!keys.includes(activeSocialRate)) activeSocialRate=keys[0];
  const entry=key=>{
    const injured=key==="wounded",max=injured?C.woundedMax:C.choreMax;
    const value=injured?rules.woundedRate(c):rules.choreRate(c,key);
    return {key,max,value,name:names[key]};
  };
  const nav=keys.map(key=>{
    const {value,name}=entry(key);
    return `<button data-qm-rate="${key}" aria-pressed="${activeSocialRate===key}"><span>${esc(name)}</span><b data-social-output="${key}">${fmt(value)} %</b></button>`;
  });
  const {key,max,value,name}=entry(activeSocialRate);
  return `<div class="qm-index">
      <h3>Blessures</h3>${nav.shift()}
      ${nav.length?"<h3>Corvées</h3>"+nav.join(""):""}
    </div>
    <div class="qm-rate">
      <img src="assets/intendance/${key}.webp" alt="">
      <h3>${esc(name)}</h3><p>${esc(copy.notes[key])}</p>
      <i class="dorm-rule"></i>
      <label for="qm-slider">Part du salaire journalier de chacun</label>
      <output for="qm-slider" data-social-output="${key}">${fmt(value)} %</output>
      <div class="qm-slider">
        <button data-qm-adjust="-1" aria-label="Réduire">−</button>
        <input id="qm-slider" type="range" min="0" max="${max}" step="${C.step}" value="${value}" data-social-rate="${key}" style="--paid:${value*100/max}%">
        <button data-qm-adjust="1" aria-label="Augmenter">+</button>
      </div>
      <div class="qm-limits"><span>0 %</span><strong id="qm-caption">${esc(socialCaption(value))}</strong><span>${fmt(max)} %</span></div>
      <i class="dorm-rule"></i><p>${esc(copy.hint)}</p>
    </div>`;
}
function renderSocialPolicyPanel(){
  const panel=$("social-policy-panel");
  if(panel&&game.campaign) panel.innerHTML=socialPolicyHtml(game.campaign);
}
function displaySocialRate(slider){
  const value=Number(slider.value);
  for(const out of document.querySelectorAll(`[data-social-output="${slider.dataset.socialRate}"]`))out.textContent=fmt(value)+" %";
  slider.style.setProperty("--paid",value*100/Number(slider.max)+"%");
  $("qm-caption").textContent=socialCaption(value);
}
function commitSocialRate(slider){
  const result=socialRules()?.setRate(game.campaign,slider.dataset.socialRate,Number(slider.value));
  if(!result?.ok){renderSocialPolicyPanel();return;}
  displaySocialRate(slider);
  saveGame();
  renderGameHud();
  renderTavern();
}
function initializeSocialPolicy(){
  document.addEventListener("input",e=>{if(e.target.matches("[data-social-rate]"))displaySocialRate(e.target);});
  document.addEventListener("change",e=>{if(e.target.matches("[data-social-rate]"))commitSocialRate(e.target);});
  document.addEventListener("click",e=>{
    const tab=e.target.closest("[data-qm-rate]");
    if(tab){activeSocialRate=tab.dataset.qmRate;renderSocialPolicyPanel();return;}
    const delta=e.target.closest("[data-qm-adjust]");
    if(!delta)return;
    const input=$("qm-slider");
    input.stepUp(Number(delta.dataset.qmAdjust));
    commitSocialRate(input);
  });
}
if(typeof document!=="undefined")initializeSocialPolicy();
