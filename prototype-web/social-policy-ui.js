"use strict";

// Registre de l'intendance : le salaire des blessés (Idan, 2026-12-30 : plus de curseur pour le travail). Les montants,
// bornes et pas viennent de game-core/social-policy.js.
function socialRules(){ return campaignRules().socialPolicy||null; }
function socialCopy(){ return game.referenceData?.socialPolicyCopy||{}; }
function socialCaption(rate){
  return socialCopy().amounts?.[rate]||fmt(rate)+" % du salaire";
}
function socialPolicyHtml(c){
  const rules=c&&socialRules();
  if(!rules)return "";
  const copy=socialCopy(),C=rules.constants,key="wounded",max=C.woundedMax,value=rules.woundedRate(c),name=copy.panel[key];
  return `<div class="qm-index">
      <h3>Blessures</h3><button data-qm-rate="${key}" aria-pressed="true"><span>${esc(name)}</span><b data-social-output="${key}">${fmt(value)} %</b></button>
    </div>
    <div class="qm-rate">
      <img src="assets/intendance/${key}.webp" alt="">
      <h3>${esc(name)}</h3><p>${esc(copy.notes[key])}</p>
      <i class="dorm-rule"></i>
      <label for="qm-slider">Part du salaire quotidien de chacun</label>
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
    const delta=e.target.closest("[data-qm-adjust]");
    if(!delta)return;
    const input=$("qm-slider");
    input.stepUp(Number(delta.dataset.qmAdjust));
    commitSocialRate(input);
  });
}
if(typeof document!=="undefined")initializeSocialPolicy();
