"use strict";

function statSummary(c) {
  return ["Force","Dextérité","Constitution","Intelligence"]
    .map(k => `${k.slice(0,3)} ${Math.round(c.stats[k])}`)
    .join(" · ");
}

// Icônes sobres et autonomes : aucun nouvel asset visuel requis.
function rosterMetricIcon(kind) {
  const common='class="roster-metric-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"';
  const drawing=kind==="reputation"
    ? '<circle cx="12" cy="9" r="6.5"/><path d="m9.5 14.8-1.2 7 3.7-2.2 3.7 2.2-1.2-7"/><path d="m12 5.5 1 2.1 2.3.3-1.65 1.6.4 2.3L12 10.7l-2.05 1.1.4-2.3L8.7 7.9l2.3-.3z"/>'
    : '<ellipse cx="12" cy="6.3" rx="7.5" ry="3.3"/><path d="M4.5 6.3v5.1c0 1.8 3.4 3.3 7.5 3.3s7.5-1.5 7.5-3.3V6.3M4.5 11.4v5.1c0 1.8 3.4 3.3 7.5 3.3s7.5-1.5 7.5-3.3v-5.1"/>';
  return `<svg ${common}>${drawing}</svg>`;
}

function renderRosterAffinity(c) {
  const affinity=captainAffinity(c);
  if(!affinity) return "";
  const {filled,phrase}=affinityPresentation(affinity.total,c);
  // La phrase au survol (Idan, 2026-10-31 : le texte arrive en infobulle) ; elle reste écrite sur l'onglet Profil.
  return `<span class="roster-affinity" data-bulle="${esc(phrase)}">
    <span class="roster-affinity-hearts" aria-label="Affinité : ${filled} cœurs sur 10"><span class="is-full">${"♥".repeat(filled)}</span><span class="is-empty">${"♡".repeat(10-filled)}</span></span>
  </span>`;
}

// État sous le portrait, dans un cartel coloré (Idan, 2026-10-21) : vert Pilier de comptoir (sans rôle), orange Fatigué,
// rouge Blessé ; jaune réservé à « En mission » quand cet état existera.
function rosterStatus(c){
  // Parti en expédition (doc 17) : en route, sur place ou sur le chemin du retour. Mission programmée (Idan, 2026-10-30) :
  // il part demain matin ; d'ici là il est au camp, on lui parle et on l'équipe.
  const expedition=game.campaign&&typeof campaignRules==="function"?campaignRules().expeditionOf(game.campaign,c.id):null;
  if(expedition?.status==="scheduled") return {kind:"scheduled",label:"Mission programmée"};
  if(expedition) return {kind:"away",label:expedition.status==="returning"?"Sur le retour":"En mission"};
  // Au cachot (Idan, 2026-11-04).
  if(c.dungeon) return {kind:"wounded",label:"Au cachot"};
  if(c.recovery?.kind==="wounded") return {kind:"wounded",label:recoveryLabel(c)};
  if(c.recovery) return {kind:"fatigued",label:recoveryLabel(c)};
  // Recruté aujourd'hui : au jour J, on organise J+1 (Idan, 2026-11-02) ; on l'équipe et on planifie sa journée de demain.
  if(game.campaign&&Number(c.contract?.joinDay)>game.campaign.day) return {kind:"available",label:MercenairesRecruitDialogue.availableTomorrow,arrival:true};
  // Son rôle (Idan, 2026-12-30 : Officier, Travail ou Entraînement ; campaign.js, roleOf) : son poste, son travail, sa
  // salle (role). Un apprentissage est un sous-rôle de l'entraînement : il le dit d'abord, son rôle le suit.
  const rules=game.campaign&&typeof campaignRules==="function"?campaignRules():null;
  const role=rules?.roleOf?rules.roleOf(game.campaign,c):null;
  const studyState=(kind,label)=>role?{kind,label,role}:{kind,label};
  // À l'École de magie, jusqu'à ce que l'élève connaisse son sort (Idan, 2026-11-02).
  const studying=game.campaign&&typeof campaignRules==="function"&&campaignRules().spellStudy?campaignRules().spellStudy:null;
  const own=studying?.studyOf(game.campaign,c.id);
  if(own&&studying.isPlanned(own)) return studyState("available","Entre à l’École demain");
  if(own) return studyState("steward",own.kind==="perfect"?"Perfectionne un sort":"Apprend un sort");
  if(studying?.teachingOf(game.campaign,c.id)) return studyState("steward","Enseigne un sort");
  // Port d'armure à l'Académie (Idan, 2026-11-03).
  const armorStudy=game.campaign&&typeof campaignRules==="function"&&campaignRules().armorStudy?campaignRules().armorStudy.studyOf(game.campaign,c.id):null;
  if(armorStudy) return campaignRules().armorStudy.isPlanned(armorStudy)?studyState("available","Entre à l’Académie demain"):studyState("steward","Apprend une armure");
  // Empoisonnement des armes au Labo (Idan, 2026-11-03).
  const poisonStudy=game.campaign&&typeof campaignRules==="function"&&campaignRules().poisonStudy?campaignRules().poisonStudy.studyOf(game.campaign,c.id):null;
  if(poisonStudy) return campaignRules().poisonStudy.isPlanned(poisonStudy)?studyState("available","Entre au Labo demain"):studyState("steward","Apprend l’empoisonnement");
  // Apprivoise sa monture à la Grange du dresseur (Idan, 2026-11-07).
  const taming=game.campaign&&typeof campaignRules==="function"&&campaignRules().tamingRules?campaignRules().tamingRules.tamingOf(game.campaign,c.id):null;
  if(taming) return campaignRules().tamingRules.isPlanned(taming)?studyState("available","Entre à la Grange demain"):studyState("steward","Apprivoise son compagnon");
  // Son rôle ; un officier part en mission : « En mission » plus haut. Sans rôle : Pilier de comptoir (free).
  if(role) return {kind:"steward",label:role.name,role};
  return {kind:"available",label:rules?.roleName?rules.roleName(game.campaign,c):"Pilier de comptoir",free:true};
}

function characterRow(c,hero=false,extra=""){
  const captain=game.campaign&&game.campaign.company.captainId===c.id;
  // Lieutenant (Idan, 2026-10-25) : il reste dans les mercenaires, avec un cadre plus classe que les autres.
  const lieutenant=typeof isCompanyLieutenant=="function"&&isCompanyLieutenant(c);
  const status=rosterStatus(c);
  // Le capitaine n'a pas de salaire (pas de contrat ; Idan, 2026-12-20 : « Le capitaine a un salaire indiqué… même si cette
  // page n'est pas encore faite ») : sa carte ne montre pas la ligne du salaire.
  const salary=MercenairesTavern.dailySalaryOf(c);
  const fullName=[c.firstName,c.familyName].filter(Boolean).join(" ")||c.name||"Mercenaire";
  return `<button type="button" class="roster-card ${captain?"roster-captain":""}${lieutenant?" roster-lieutenant":""}" data-character-id="${esc(c.id)}" aria-label="Voir la fiche de ${esc(fullName)}">
    <span class="roster-card-visual">
      ${renderAvatar(c,{variant:"card",kind:"portrait"})}
      <em class="roster-status roster-status--${status.kind}">${esc(status.label)}</em>
    </span>
    <span class="roster-card-info">
      <strong class="roster-name" data-bulle="${esc(fullName)}">${esc(fullName)}</strong>
      ${lieutenant?`<span class="roster-rank">${esc("Lieutenant · aura +")}${fmt(lieutenantAura(c))} Courage</span>`:""}
      ${c.culture?`<span class="roster-culture">${esc([c.culture,c.ascendance].filter(Boolean).join(" · "))}</span>`:""}
      <span class="roster-metrics">
        <span class="roster-metric" data-bulle="Réputation">${rosterMetricIcon("reputation")}${renderReputationStars(c)}</span>
        ${captain?"":`<span class="roster-metric" data-bulle="${MercenairesRecruitDialogue.dailySalary}">${rosterMetricIcon("salary")}<span>${fmt(salary)} PO</span></span>`}
      </span>
      ${renderRosterAffinity(c)}
      ${extra}
    </span>
    <span class="roster-pictos">${["people","culture","ascendance"].map(kind=>renderPicto(kind,c[kind],{size:"sm"})).join("")}</span>
  </button>`;
}

function renderAudit() {
  const audit = game.audit;
  const activeMatrix = audit.matrixCoverage.filter(x => x.status === "active").length;
  const blockedMatrix = audit.matrixCoverage.filter(x => x.status === "blocked").length;
  const generatedSkills = audit.skillCoverage.filter(x => ["generated","derived"].includes(x.status)).length;
  const pendingSkills = audit.skillCoverage.filter(x => x.status === "pending").length;
  const catalogSkills = audit.skillCoverage.filter(x => x.status === "catalog").length;
  const binaryPending = audit.binaryPending?.length || 0;
  const binaryDisabled = audit.binaryDisabled?.length || 0;
  const cosmeticDeferred = audit.cosmetics?.length || 0;

  $("audit-status").textContent = audit.issues.length ? `${audit.issues.length} problème(s)` : "Référentiels cohérents";
  $("audit-status").classList.toggle("badge-ok", audit.issues.length === 0);
  $("audit-status").classList.toggle("badge-warn", audit.issues.length > 0);

  const metrics = [
    ["Peuples", audit.counts.peoples],
    ["Cultures", audit.counts.cultures],
    ["Compat. ascendances", audit.counts.ancestryCompatibilities],
    ["Compat. culture/origine", audit.counts.cultureOriginCompatibilities],
    ["Matrice active", `${activeMatrix}/${audit.counts.matrixRows}`],
    ["Compétences générées/dérivées", generatedSkills],
    ["Règles gameplay en attente", pendingSkills],
    ["Aptitudes binaires à paramétrer", binaryPending],
    ["Aptitudes désactivées V1", binaryDisabled],
    ["Aptitudes hors pipeline", catalogSkills],
    ["Cosmétiques différés", cosmeticDeferred]
  ];

  $("audit-metrics").innerHTML = metrics.map(([label,value]) => `
    <div class="audit-metric"><small>${esc(label)}</small><strong>${esc(value)}</strong></div>
  `).join("");

  const uniquePending = [...new Map(audit.pending.map(x => [x.target, x])).values()];
  const cosmetics = audit.cosmetics || [];
  const binaryPendingItems = audit.binaryPending || [];
  $("audit-pending-title").textContent = `${uniquePending.length} règles gameplay à définir · ${binaryPendingItems.length} aptitudes binaires à paramétrer · ${cosmetics.length} champs cosmétiques différés`;
  $("audit-pending").innerHTML = [
    ...uniquePending.map(item => `
      <div class="pending-item"><strong>${esc(item.target)}</strong><span>${esc(item.reason)}</span></div>
    `),
    ...binaryPendingItems.map(item => `
      <div class="pending-item binary-item"><strong>${esc(item.target)}</strong><span>${esc(item.reason)}</span></div>
    `),
    ...cosmetics.map(item => `
      <div class="pending-item cosmetic-item"><strong>${esc(item.target)}</strong><span>${esc(item.reason)}</span></div>
    `)
  ].join("");
}

function renderGame() {
  $("setup-panel").classList.add("hidden");
  $("game-panel").classList.remove("hidden");
  $("company-title").textContent = game.campaign?.company.name || "Compagnie "+MercenairesRecruitDialogue.de(game.captain.name);
  // Le capitaine et les postes (intendant, médecin, directeur de l'École, maîtres) quittent Ma Compagnie pour Mes
  // mercenaires (Idan, 2026-12-01 ; renderMercenaryRoster).
  renderGameHud();
  renderMercenaryRoster();
  renderGenerated();
  renderTavern();
  renderQuartermaster();
  renderCampBuildings();
  if(typeof renderMemorial==="function") renderMemorial();
  if(typeof renderCanteen==="function") renderCanteen();
  // Les lieutenants, au Dortoir (Idan, 2026-12-23) ; les postes, sur la page de leur bâtiment.
  renderLieutenants();
  if (typeof renderMerchant === "function") renderMerchant();
  if(!game.deliveringNews) checkMorningTalks();
}
function checkMorningTalks(){
  // Un déserteur repéré par la Tour de guet : la scène, avant tout le reste (desertion-ui.js).
  if (typeof checkDesertions === "function") checkDesertions();
  // Puis des mutins qui réclament leur solde (mutiny-ui.js).
  if (typeof checkMutiny === "function" && !$("desertion-dialog")?.open && !(typeof ficheSceneActive === "function" && ficheSceneActive("desertion"))) checkMutiny();
  // Puis l'usurier ou ses voleurs (usurer-ui.js).
  if (typeof checkUsurer === "function") checkUsurer();
  // Puis un mercenaire qui réclame une augmentation (salary-review-ui.js).
  if (typeof checkSalaryReviews === "function") checkSalaryReviews();
}

// Tri exclusivement visuel : aucune modification de l'ordre sauvegardé ni des règles.
let rosterSortKey="reputation";
let rosterSortDescending=true;

function rosterSortValue(c,key) {
  if(key==="salary") return MercenairesTavern.dailySalaryOf(c);
  if(key==="affinity") return captainAffinity(c)?.total??null;
  return Number(c.reputation)||0;
}

function sortMercenaryRoster(members,key=rosterSortKey,descending=rosterSortDescending) {
  const scores=new Map(members.map(c=>[c,rosterSortValue(c,key)]));
  return [...members].sort((a,b)=>{
    const av=scores.get(a),bv=scores.get(b);
    if(av===null) return bv===null ? 0 : 1; // Affinité non calculable en dernier
    if(bv===null) return -1;
    const delta=descending ? bv-av : av-bv;
    return delta||String(a.name||"").localeCompare(String(b.name||""),"fr");
  });
}

// Places du dortoir : des demi-places pour les halflings, les gnomes et les gobelins (« 12,5 »).
function dormitoryPlacesText(places){
  return String(Math.round(Number(places)*2)/2).replace(".",",");
}

function renderMercenaryRoster() {
  // Tout le monde (Idan, 2026-12-01 : « On a un écran avec la carte de tous les mercenaires : on y ajoute le capitaine et tous
  // les postes ») : le capitaine en premier, puis les mercenaires, l'intendant, le médecin et les maîtres compris (leur poste
  // sous le portrait).
  const members=teamCharacters();
  const captain=members.find(c=>c===game.captain||(game.campaign&&c.id===game.campaign.company.captainId))||null;
  const squad=members.filter(c=>c!==captain);
  const company=game.campaign?.company;
  const occupied=game.campaign?campaignRules().dormitoryUsed(game.campaign):squad.length;
  const capacity=company?.camp?.dormitoryCapacity;
  const count=$("initial-count");
  count.innerHTML=`<span class="subhead">${squad.length} mercenaire${squad.length!==1?"s":""}${captain?"<i>◆</i>1 capitaine":""}</span><span class="beds"><img src="assets/hud/pictos-bas/dortoir.webp" alt="">Dortoir : ${dormitoryPlacesText(occupied)} / ${Number.isFinite(capacity)?capacity:"—"}</span>`;
  count.dataset.bulle="Places occupées au dortoir : un ogre en prend deux ; un halfling, un gnome ou un gobelin une demi ; le capitaine n’en prend pas.";
  const link=$("roster-company-link");
  if(link) link.textContent=company?.name||"Ma compagnie";
  $("roster-sort").value=rosterSortKey;
  const direction=$("roster-sort-direction");
  direction.textContent=rosterSortDescending?"↓":"↑";
  direction.setAttribute("aria-label",rosterSortDescending?"Trier par ordre croissant":"Trier par ordre décroissant");
  direction.dataset.bulle=direction.getAttribute("aria-label");
  // Les filtres à facettes (roster-facets-ui.js) ; sans eux, la liste simple.
  if(typeof renderRosterWithFacets==="function"&&renderRosterWithFacets(members)) return;
  $("initial-squad").innerHTML=(captain?characterRow(captain,true):"")+sortMercenaryRoster(squad).map(c=>characterRow(c)).join("");
}

function renderGenerated() {
  $("generated-list").innerHTML = game.generated.length
    ? game.generated.map(c => characterRow(c)).join("")
    : `<p class="muted">Aucun candidat généré pour l’instant.</p>`;
}

function allCharacters() {
  return [...teamCharacters(), ...game.generated].filter(Boolean);
}

// La compagnie : capitaine, escouade initiale et recrues de la Taverne (game.campaign).
function teamCharacters() {
  if (game.campaign) return campaignRoster();
  return [game.captain, ...game.initialSquad].filter(Boolean);
}

function median(values) {
  const sorted = [...values].sort((a,b)=>a-b);
  if (!sorted.length) return null;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid-1] + sorted[mid]) / 2;
}

function comparisonData(currentValue, accessor) {
  if (!Number.isFinite(currentValue)) return null;
  const team = teamCharacters()
    .map(member => ({member, value: accessor(member)}))
    .filter(x => Number.isFinite(x.value));
  if (!team.length) return null;

  const values = team.map(x=>x.value);
  const minItem = team.reduce((a,b)=>b.value<a.value?b:a);
  const maxItem = team.reduce((a,b)=>b.value>a.value?b:a);
  const min = minItem.value;
  const max = maxItem.value;
  const avg = values.reduce((a,b)=>a+b,0)/values.length;
  const med = median(values);
  const scaleMin = Math.min(min,currentValue);
  const scaleMax = Math.max(max,currentValue);
  const pos = value => scaleMax === scaleMin ? 50 : ((value-scaleMin)/(scaleMax-scaleMin))*100;

  return {
    min,max,avg,median:med,current:currentValue,
    minName:minItem.member.name,
    maxName:maxItem.member.name,
    minMember:minItem.member,
    maxMember:maxItem.member,
    positions:{
      min:pos(min),
      max:pos(max),
      avg:pos(avg),
      median:pos(med),
      current:pos(currentValue)
    }
  };
}

function renderComparison(currentValue, accessor) {
  const c = comparisonData(currentValue, accessor);
  if (!c) return "";
  const p = c.positions;
  const points = [
    {key:"min", label:"Min équipe", value:c.min, name:c.minName, position:p.min, tieOrder:0},
    {key:"median", label:"Médiane équipe", value:c.median, position:p.median, tieOrder:1},
    {key:"avg", label:"Moyenne équipe", value:c.avg, position:p.avg, tieOrder:2},
    {key:"current", label:"Mercenaire", value:c.current, position:p.current, tieOrder:3},
    {key:"max", label:"Max équipe", value:c.max, name:c.maxName, position:p.max, tieOrder:4}
  ].sort((a,b) => a.value - b.value || a.tieOrder - b.tieOrder);

  return `<div class="team-compare">
    <div class="compare-track" aria-label="Comparaison avec l'équipe">
      <span class="compare-line"></span>
      ${points.map(point => `<i class="compare-dot ${point.key}" style="left:${point.position}%" data-bulle="${esc(point.label)} : ${fmt(point.value)}"></i>`).join("")}
    </div>
    <div class="compare-legend">
      ${points.map(point => `<span class="${point.key === "current" ? "legend-current" : ""}">
        <small>${esc(point.label)}</small>
        <b>${fmt(point.value)}</b>
        ${point.name ? `<em>${esc(point.name)}</em>` : ""}
      </span>`).join("")}
    </div>
  </div>`;
}

function skillMeta(name) {
  return game.referenceData?.skills?.rows?.find(r => r.nom === name) || null;
}

// Un nombre à l'écran, avec l'espace des milliers (« 12 345 ») : la règle de tout le jeu, comme le HUD (Idan : « 10 000 »),
// la fiche et la fiche au survol (audit, Idan, 2026-12-27 : « 12345 PO » dans la bulle, le Journal et les contrats).
function fmt(n) {
  if (!Number.isFinite(n)) return "—";
  return Math.round(n).toLocaleString("fr-FR");
}

// La part du butin, au 0,1 % près (recruit-dialogue.js, shareText) : « 1,5 % ».
function shareText(value) { return MercenairesRecruitDialogue.shareText(value); }

function fmtDecimal(n, digits = 1) {
  if (!Number.isFinite(n)) return "—";
  const factor = 10 ** digits;
  const rounded = Math.round(n * factor) / factor;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(digits);
}

// Réputation et renommée en étoiles (décision Idan du 2026-10-20) : 15 niveaux, 1 à 5 étoiles de bronze,
// d'argent puis d'or (data/reference/reputation-stars.json). La valeur chiffrée reste au survol, pour les tests.
function starRules() {
  return game.starRules || (game.starRules = MercenairesStars.createStarRules({ reference: game.referenceData }));
}

function renderStarLevel(info, detail = "") {
  if (!info) return "—";
  const tip = info.label + (detail ? " — " + detail : "");
  // Les étoiles à facettes en bronze, argent ou or ; les vides en gris transparent (Idan, 2026-11-15 ; images :
  // assets/ui/etoiles/, styles.css).
  return `<span class="rep-stars rep-stars--${info.metalKey}" role="img" data-bulle="${esc(tip)}" aria-label="${esc(info.label)}">`
    + `<i class="rep-star"></i>`.repeat(info.stars) + `<i class="rep-star rep-star--empty"></i>`.repeat(5 - info.stars) + `</span>`;
}

function starDetail(name, value, info) {
  return name + " " + fmt(value) + (info?.nextAt != null ? " · niveau suivant à " + fmt(info.nextAt) : " · niveau maximal");
}

function renderReputationStars(c) {
  const info = starRules().personal(c.reputation);
  const career = Number(c.reputationCareerDelta) || 0;
  const detail = starDetail("Réputation", c.reputation, info) + (Math.round(career) ? " · initiale " + fmt(c.reputation - career) + ", carrière " + fmtDelta(career) : "");
  return renderStarLevel(info, detail);
}

function renderRenownStars(renown) {
  const info = starRules().company(renown.total);
  const missions = renown.parts?.missions ? " + missions " + fmt(renown.parts.missions) : "";
  const camp = renown.parts?.camp ? " + dortoir " + fmt(renown.parts.camp) : "";
  const medic = renown.parts?.medic ? " + médecin " + fmt(renown.parts.medic) : "";
  const parts = renown.parts ? " · capitaine " + fmt(renown.parts.captain) + " + mercenaires " + fmt(renown.parts.members) + " + héritage " + fmt(renown.parts.heritage) + missions + camp + medic : "";
  return renderStarLevel(info, starDetail("Renommée", renown.total, info) + parts);
}

function affinityRules() {
  return game.affinityRules || (game.affinityRules = MercenairesAffinity.createAffinityRules({ reference: game.referenceData }));
}

// Affinité envers le capitaine de la compagnie (02, phase 1) : membre ou candidat de la Taverne ; null pour
// le capitaine lui-même, hors campagne ou si elle n'est pas calculable.
function captainAffinity(c) {
  const company = game.campaign?.company;
  if (!company || c.id === company.captainId) return null;
  const captain = company.roster.find(m => m.id === company.captainId);
  const a = captain && affinityRules().memberAffinity(captain, c);
  return a?.ok ? a : null;
}

function signedScore(n) {
  return (n > 0 ? "+" : "") + n;
}

// Variantes (Idan, 2026-10-24) : quatre phrases de même sens par niveau. Le choix dépend du mercenaire et du
// niveau : deux mercenaires du même niveau n'ont pas forcément la même phrase, et elle ne change pas d'un affichage
// à l'autre.
function variantPhrase(phrases, seed) {
  const list = phrases.filter(Boolean);
  if (!list.length) return "";
  return list[MercenairesRandom.hash(seed) % list.length];
}
function phraseSeed(c, kind, level) {
  return [c?.id ?? c?.name ?? "", kind, level].join("|");
}

// Présentation exclusivement UI : 10 niveaux d'affinité (data/reference/affinity-phrases.json), phrases approuvées
// par Idan. Le score réel reste disponible pour les mécaniques de jeu, jamais affiché dans la fiche.
function affinityPresentation(score, c) {
  const value = Math.max(-100, Math.min(100, Number(score) || 0));
  const rows = [...(game.referenceData?.affinityPhrases?.rows || [])].sort((a, b) => a.affinite_max - b.affinite_max);
  const row = rows.find(r => value <= r.affinite_max) || rows[rows.length - 1];
  // 0 à 10 cœurs pleins, de -100 à +100 ; cœurs vides pour le reste.
  const filled = Math.floor((value + 100) / 20);
  return { phrase: row ? variantPhrase([row.phrase, ...(row.variantes || [])], phraseSeed(c, "affinite", row.niveau)) : "", filled };
}

function renderCaptainAffinity(c) {
  if (!game.campaign?.company.roster.includes(c)) return "";
  const a = captainAffinity(c);
  if (!a) return "";
  const { phrase, filled } = affinityPresentation(a.total, c);
  const hearts = `<span class="player-affinity-hearts" aria-hidden="true"><span class="is-full">${"♥".repeat(filled)}</span><span class="is-empty">${"♡".repeat(10 - filled)}</span></span>`;
  // Slip d’Affinité porté (Idan, 2026-10-24) : ses points sont déjà dans les cœurs ; pas de score affiché.
  const gear = a.gear ? `<small class="player-affinity-gear">Avec son ${esc(a.gearItem?.name || "Slip d’Affinité")}</small>` : "";
  return `<div class="player-affinity"><small>Affinité avec le capitaine</small>${hearts}<strong class="player-affinity-phrase">${esc(phrase)}</strong>${gear}</div>`;
}

function fmtDelta(n) {
  if (!Number.isFinite(n) || n === 0) return "—";
  return `${n > 0 ? "+" : ""}${fmt(n)}`;
}

function deltaForKind(trace, kind) {
  return (trace?.contributions || [])
    .filter(x => x.kind === kind)
    .reduce((sum,x) => sum + Number(x.delta || 0), 0);
}

function sourceTooltip(trace, kind) {
  return (trace?.contributions || [])
    .filter(x => x.kind === kind)
    .map(x => `${x.name}: ${x.intensity > 0 ? "+" : ""}${x.intensity} → ${x.dice} = ${fmtDelta(x.delta)}`)
    .join("\n");
}

// La trace de génération n'est pas sauvegardée : après un chargement, seules les valeurs finales s'affichent.
function traceNotice(c) {
  return c.generationTrace ? "" : `<p class="muted">Trace de génération non conservée dans la sauvegarde : seules les valeurs finales sont affichées.</p>`;
}

function renderCharacteristicTrace(c) {
  const rows = [];
  for (const [name, value] of Object.entries(c.stats)) {
    rows.push({name,value,trace:c.generationTrace?.characteristics?.[name],bucket:"stats"});
  }
  for (const [name, value] of Object.entries(c.resistances)) {
    rows.push({name,value,trace:c.generationTrace?.resistances?.[name],bucket:"resistances"});
  }

  return `<div class="trace-table-wrap"><table class="trace-table">
    <thead><tr>
      <th>Valeur</th><th>Brut</th><th>Peuple</th><th>Ascendance</th><th>Culture</th><th>Origine</th><th>Final</th><th>Équipe</th>
    </tr></thead>
    <tbody>${rows.map(row => `<tr>
      <td><strong>${esc(row.name)}</strong><small>${esc(row.trace?.baseFormula || "")}</small></td>
      <td>${fmt(row.trace?.base)}</td>
      ${["people","ascendance","culture","origin"].map(kind => {
        const delta = deltaForKind(row.trace, kind);
        return `<td data-bulle="${esc(sourceTooltip(row.trace,kind))}" class="${delta > 0 ? "positive" : delta < 0 ? "negative" : ""}">${fmtDelta(delta)}</td>`;
      }).join("")}
      <td><strong>${fmt(row.value)}</strong></td>
      <td class="compare-cell">${renderComparison(row.value, member => member[row.bucket]?.[row.name])}</td>
    </tr>`).join("")}</tbody>
  </table></div>`;
}

function skillLabel(group) {
  return ({
    martial:"Martial",
    animal:"Animal",
    magic:"Magie",
    craft:"Artisanat",
    camp:"Camp",
    technique:"Technique",
    social:"Social",
    physiology:"Physiologie"
  })[group] || group;
}

function renderBinaryTrace(trace, value) {
  if (!trace) return {raw:"—", sources:"—", modifier:"—", final:value ? "Oui" : "Non"};

  if (trace.mode === "automatic") {
    const names = (trace.sources || []).map(x => x.name);
    return {
      raw: names.length ? "Automatique" : "Non",
      sources: names.length ? esc(names.join(" + ")) : "—",
      modifier: "—",
      final: value ? "Oui" : "Non"
    };
  }

  if (trace.mode === "probability") {
    const sources = (trace.sources || []).map(x => `${x.name} +${fmt(x.pp)} pp`);
    const extras = [];
    if (trace.warriorBonus) extras.push(`guerrier +${fmt(trace.warriorBonus)} pp`);
    if (trace.magicMultiplier && trace.magicMultiplier !== 1) extras.push(`magie ×${fmtDecimal(trace.magicMultiplier)}`);
    return {
      raw: `${fmt(trace.probability)} % · jet ${fmt(trace.percentileRoll)}`,
      sources: sources.length ? esc(sources.join(" · ")) : "—",
      modifier: extras.length ? esc(extras.join(" · ")) : "—",
      final: value ? "Oui" : "Non"
    };
  }

  if (trace.mode === "disabled") {
    return {raw:"Désactivé V1", sources:"—", modifier:"—", final:"Non"};
  }

  return {raw:value ? "Oui" : "Non", sources:"—", modifier:"—", final:value ? "Oui" : "Non"};
}

function renderSkillRow(c, group, name, value, options = {}) {
  const trace = c.generationTrace?.skills?.[name];
  const modifier = trace ? (trace.contributions || []).reduce((sum,x)=>sum+Number(x.delta||0),0) : 0;
  const bonusSources = trace?.generationBonusSources || [];
  const bonus = trace?.generationBonus
    ? `<span class="mini-badge" data-bulle="${esc(bonusSources.map(x=>`${x.name} → ${x.target} (+${x.intensity})`).join("\n"))}">Oui</span>`
    : "—";
  const isBinary = typeof value === "boolean";
  const defined = Number.isFinite(value) || isBinary;
  const binary = isBinary ? renderBinaryTrace(trace, value) : null;
  const rawDisplay = isBinary ? binary.raw : (Number.isFinite(trace?.raw) ? fmt(trace.raw) : "À définir");
  const sourceDisplay = isBinary ? binary.sources : bonus;
  const modifierDisplay = isBinary ? binary.modifier : fmtDelta(modifier);
  const finalDisplay = isBinary ? binary.final : (Number.isFinite(value) ? fmt(value) : "—");
  const inherited = trace?.inheritedFrom ? `<small>hérité de ${esc(trace.inheritedFrom)}</small>` : "";
  const labelClass = options.labelClass || "";
  const prefix = options.prefix || "";

  return `<tr class="${defined ? "" : "pending-row"} ${options.rowClass || ""}">
    <td class="${labelClass}">${prefix}<strong>${esc(name)}</strong><small>${esc(trace?.rawFormula || (defined ? "" : "Règle non définie"))}</small></td>
    <td>${rawDisplay}</td>
    <td>${sourceDisplay}</td>
    <td class="${!isBinary && modifier>0?"positive":!isBinary && modifier<0?"negative":""}">${modifierDisplay}</td>
    <td><strong>${finalDisplay}</strong>${inherited}</td>
    <td class="compare-cell">${isBinary ? "—" : renderComparison(value, member => member.skills?.[group]?.[name])}</td>
  </tr>`;
}

function renderSkillGroup(c, group, values) {
  const entries = Object.entries(values).sort((a,b) => {
    const av = Number.isFinite(a[1]) ? a[1] : -Infinity;
    const bv = Number.isFinite(b[1]) ? b[1] : -Infinity;
    return bv - av || a[0].localeCompare(b[0], "fr");
  });

  return `<details class="skill-group" ${["magic","camp"].includes(group) ? "open" : ""}>
    <summary><strong>${esc(skillLabel(group))}</strong><span>${entries.filter(([,v])=>Number.isFinite(v)).length} valeurs</span></summary>
    <div class="trace-table-wrap"><table class="trace-table skill-trace-table">
      <thead><tr><th>Compétence</th><th>Brut</th><th>Bonus génération</th><th>Modifs</th><th>Final</th><th>Équipe</th></tr></thead>
      <tbody>${entries.map(([name,value]) => renderSkillRow(c,group,name,value)).join("")}</tbody>
    </table></div>
  </details>`;
}

function renderMartialGroup(c) {
  const metadata = game.referenceData?.skills?.rows || [];
  const categories = metadata
    .filter(r => r.domaine === "Martial" && r.niveau === "Catégorie")
    .sort((a,b)=>(a.ordre??999)-(b.ordre??999) || a.nom.localeCompare(b.nom,"fr"));
  const aptitudes = metadata
    .filter(r => r.domaine === "Martial" && r.niveau === "Aptitude")
    .sort((a,b)=>(a.ordre??999)-(b.ordre??999) || a.nom.localeCompare(b.nom,"fr"));

  const blocks = categories.map(category => {
    const categoryValue = c.skills.martial[category.nom];
    const children = metadata
      .filter(r => r.parent === category.nom)
      .sort((a,b)=>(a.ordre??999)-(b.ordre??999) || a.nom.localeCompare(b.nom,"fr"))
      .filter(child => Object.prototype.hasOwnProperty.call(c.skills.martial, child.nom));

    return `<section class="martial-category">
      <div class="martial-category-head">
        <div>
          <small>Catégorie</small>
          <strong>${esc(category.nom)}</strong>
        </div>
        <div class="martial-category-score">${Number.isFinite(categoryValue) ? fmt(categoryValue) : (typeof categoryValue === "boolean" ? (categoryValue?"Oui":"Non") : "—")}</div>
        <div class="martial-category-compare">${Number.isFinite(categoryValue) ? renderComparison(categoryValue, member => member.skills?.martial?.[category.nom]) : ""}</div>
      </div>
      ${children.length ? `<div class="trace-table-wrap martial-weapons"><table class="trace-table skill-trace-table">
        <thead><tr><th>Arme</th><th>Brut</th><th>Bonus génération</th><th>Modifs</th><th>Final</th><th>Équipe</th></tr></thead>
        <tbody>${children.map(child => renderSkillRow(c,"martial",child.nom,c.skills.martial[child.nom],{labelClass:"martial-child",prefix:'<span class="branch">↳</span>'})).join("")}</tbody>
      </table></div>` : ""}
    </section>`;
  }).join("");

  const aptitudeRows = aptitudes
    .filter(a => Object.prototype.hasOwnProperty.call(c.skills.martial,a.nom))
    .map(a => renderSkillRow(c,"martial",a.nom,c.skills.martial[a.nom]))
    .join("");

  return `<details class="skill-group martial-group" open>
    <summary><strong>Martial</strong><span>catégories + armes</span></summary>
    <div class="martial-tree">${blocks}</div>
    ${aptitudeRows ? `<div class="martial-aptitudes">
      <h4>Aptitudes martiales</h4>
      <div class="trace-table-wrap"><table class="trace-table skill-trace-table">
        <thead><tr><th>Aptitude</th><th>Brut</th><th>Source</th><th>Modifs</th><th>Final</th><th>Équipe</th></tr></thead>
        <tbody>${aptitudeRows}</tbody>
      </table></div>
    </div>` : ""}
  </details>`;
}

// Silhouette d'équipement : peuple et sexe proviennent du mercenaire (sexe hérité de l'avatar).
// Les images sont celles qu'Idan dépose sur Hostinger dans media/Avatars_Equipements
// (game.referenceData.equipmentSilhouettes, api/silhouettes.php).
// On conserve le mannequin neutre quand le sexe n'est pas connu ou si l'image manque.
function equipmentSilhouetteSrc(c) {
  const sex=String(c?.sex||"").trim().toLowerCase();
  const gender=MercenairesRecruitDialogue.isFemale(c)?"femme"
    :(sex.startsWith("h")||sex.startsWith("m"))?"homme":null;
  if(!c?.people||!gender) return null;
  const row=(game.referenceData?.equipmentSilhouettes?.rows||[]).find(r=>r.people===c.people&&r.sex===gender);
  return row?.url||null;
}

// Onglet Équipement (Idan, 2026-10-21) : la silhouette de Jean-Mimi sur un parchemin, les objets posés sur le
// corps (casque, amulette, cape, armure, gants, ceinturon, culotte, bottes ; armes du set 1 dans les mains ; gants et
// culotte ajoutés le 2026-10-24) ; à côté, le set
// de rechange, les bagues, la ceinture et la monture. Survol d'un objet : son détail.
const GEAR_ICONS={
  head:'<path d="M5 14a7 7 0 0 1 14 0v3H5z"/><path d="M12 7v5M4.5 17h15"/>',
  amulet:'<path d="M7 3c0 5 2.5 8 5 9 2.5-1 5-4 5-9"/><path d="m12 12-3 4 3 5 3-5z"/>',
  armor:'<path d="M6 4h12l1 6c0 5.8-3 9-7 11-4-2-7-5.2-7-11z"/><path d="M12 4v17M7.5 10h9"/>',
  cape:'<path d="M8 3h8l2.5 4-1.5 13.5-5-2-5 2L5.5 7z"/><path d="M8 3c1.5 2 6.5 2 8 0"/>',
  belt:'<rect x="3" y="9" width="18" height="6" rx="1.5"/><rect x="9.5" y="8" width="5" height="8" rx="1"/>',
  boots:'<path d="M8 3h5v10l6 3v4H6v-4l2-2z"/><path d="M6 17h13"/>',
  gloves:'<path d="M8 21v-5.5L5.2 11.8a1.3 1.3 0 0 1 2-1.6L9 12.4V5a1.3 1.3 0 0 1 2.6 0v5.5V3.8a1.3 1.3 0 0 1 2.6 0v6.7V5a1.3 1.3 0 0 1 2.6 0v6.5V7.4a1.3 1.3 0 0 1 2.6 0V15c0 2.6-1.4 4.6-3 6z"/><path d="M8 18h8.8"/>',
  pants:'<path d="M2 5q10 2 20 0l-1 6c-4 0-6 3-7 8h-4c-1-5-3-8-7-8z"/><path d="M2.5 8q9.5 2 19 0"/>',
  melee:'<path d="M19.5 4.5 9 15M19.5 4.5h-4M19.5 4.5v4"/><path d="m6.5 12.5 5 5M9 15l-4.5 4.5M3.5 18.5l2 2"/>',
  ranged:'<path d="M7 3c7 4 7 14 0 18"/><path d="M7 3v18M4 12h12M13 9l3 3-3 3"/>',
  shield:'<path d="M12 3 5 6v5c0 4.6 3 8.2 7 10 4-1.8 7-5.4 7-10V6z"/>',
  ring:'<circle cx="12" cy="14.5" r="5.5"/><path d="m10 6 2-3 2 3-2 2.5z"/>',
  pouch:'<path d="M10 3h4M10 3v5L6.5 14A5 5 0 1 0 17.5 14L14 8V3"/><path d="M7.5 15h9"/>',
  flask:'<path d="M9.5 3h5M10.5 3v5.2L5.6 17a2.6 2.6 0 0 0 2.3 4h8.2a2.6 2.6 0 0 0 2.3-4l-4.9-8.8V3"/><path d="M7.4 14.5h9.2"/>',
  book:'<path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H19v15H7.5A2.5 2.5 0 0 0 5 20.5z"/><path d="M5 20.5A2.5 2.5 0 0 1 7.5 18H19v3H7.5M9 7.5h6M9 10.5h4"/>',
  mount:'<path d="M7 21v-5l-3-3 2-6 5-3 1-2 2 3c3 1 5 4 5 8v8"/><path d="M10 9h.01" stroke-width="2.6"/>'
};
// Position des emplacements sur la silhouette, en % de l'image carrée (silhouette centrée, debout).
const GEAR_ON_BODY={head:[50,10],amulet:[50,21],cape:[66,25],armor:[50,35],gloves:[21,66],belt:[50,49],pants:[50,67],weapon_set_1_main:[31,50],weapon_set_1_off:[69,50],boots:[50,86]};
function gearIcon(kind){
  return `<svg class="gear-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${GEAR_ICONS[kind]||GEAR_ICONS.pouch}</svg>`;
}
function gearKind(slot,item){
  if(item?.itemType==="potion") return "flask";
  if(item?.itemType==="manual") return "book";
  if(item?.itemType==="mount") return "mount";
  if(item?.itemType==="weapon") return MercenairesMartial.isShield(item)?"shield":item.combatFamily==="ranged"?"ranged":"melee";
  if(item?.itemType==="armor") return "armor";
  if(/^ring_/.test(slot.id)) return "ring";
  if(/^belt_item_/.test(slot.id)) return "pouch";
  if(/_off$/.test(slot.id)) return "shield";
  if(/^weapon_/.test(slot.id)) return "melee";
  return GEAR_ICONS[slot.id]?slot.id:"pouch";
}
// La description d'un objet ; celle d'un manuel cite les valeurs de départ de son sort (spellTextBase).
function manualDescription(item){
  if(item?.itemType!=="manual") return item?.description||"";
  const row=(game?.referenceData?.spells?.rows||[]).find(s=>s.code===item.spellCode);
  return row?spellTextBase(row):item.description||"";
}
// Carte de l'objet au survol (item-card-ui.js), gardée dans un modèle caché de la case.
function gearTooltip(item){
  // Une monture (Idan, 2026-11-07 ; stable-ui.js) : sa famille, son alignement, son entretien, son statut.
  const card=item?.itemType==="mount"&&typeof mountCardHtml==="function"?mountCardHtml(item):typeof renderItemCard==="function"?renderItemCard(item):"";
  return `<template class="item-card-template">${card||`<div class="item-card item-card--t${Number(item.tier)||1}">
    <div class="item-card-names"><strong class="item-card-title">${esc(itemPublicName(item))}</strong>
    <span class="item-card-sub">${esc(item.category||item.itemType||"")}</span></div>
    ${item.description?`<p class="item-card-flavor">${esc(manualDescription(item))}</p>`:""}
  </div>`}</template>`;
}
// Image d'un objet selon son tier (Idan, 2026-10-23 : masters dans assets-src/Equipements/, versions du jeu
// par scripts/build-equipment.js), ou null tant qu'il n'en a pas : la case garde alors son picto.
const EQUIPMENT_ART_DIRS={helmet:"casques",armor:"armures",weapon:"armes",boots:"bottes",belt:"ceintures",amulet:"amulettes",cape:"capes",gloves:"gants",pants:"culottes",ring:"bagues"};
function equipmentArt(item){
  // Manuel de sort (Idan, 2026-10-31) : le parchemin du sort (spells.json, icone).
  if(item?.itemType==="manual"){
    const spell=(game?.referenceData?.spells?.rows||[]).find(s=>s.code===item.spellCode);
    return spell?.icone?`assets/${spell.icone}`:null;
  }
  // Un compagnon animal (Idan, 2027-01-01 : « Tu peux aussi brancher son avatar partout.. Je le voyais pas dans les min
  // de l'intendance ») : son avatar carré (stables.js, avatarOf) ; sans avatar, le picto. On n'en tire pas ici.
  if(item?.itemType==="mount") return (typeof stableRules==="function"&&stableRules()?.avatarOf?.(item)?.carre)||null;
  const dir=EQUIPMENT_ART_DIRS[item?.itemType];
  const has=key=>typeof EQUIPMENT_ART!=="undefined"&&EQUIPMENT_ART.has(key);
  // Une potion (Idan, 2027-01-01) : l'image de son tier (<code>-<tier>), sinon celle de sa sorte, sans tier.
  if(item?.itemType==="potion"){
    const key=String(item.templateId||"").replace(/^potion:/,"potions/"),tiered=`${key}-${item.tier}`;
    return has(tiered)?`assets/equipment/${tiered}.webp`:has(key)?`assets/equipment/${key}.webp`:null;
  }
  const key=dir?`${dir}/${pictoSlug(item.name)}-${item.tier}`:null;
  return key&&has(key)?`assets/equipment/${key}.webp`:null;
}
// Grande image de la carte d'objet (Idan, 2026-10-25) : la même en 512 px.
function equipmentArtLarge(item){
  if(item?.itemType==="mount") return equipmentArt(item);
  return equipmentArt(item)?.replace("assets/equipment/","assets/equipment-large/")||null;
}
// Le tier d'un objet (item-tiers.json, item-rules.js) : son nom affiché (Usée, Correcte, De bonne facture, De luxe), la
// classe de son cadre et ses multiplicateurs ; une potion, un manuel ou une monture n'en ont pas.
let itemTierOf=null;
function itemTier(item){
  if(!itemTierOf&&game.referenceData&&typeof MercenairesItemRules!=="undefined")
    itemTierOf=MercenairesItemRules.tierTable(game.referenceData.itemTiers);
  return itemTierOf?itemTierOf(item):{nom:null,code:null};
}

// Une case d'objet : image dans son cadre de tier (ou picto de l'emplacement et contour selon le tier), détail au survol.
// data-slot / data-item : l'emplacement et l'objet visés par un échange d'équipement (deal-ui.js) ; une arme à deux
// mains montrée aussi en main secondaire désigne l'emplacement de l'arme principale (dealSlot).
function gearTile(slot,item,{extraClass="",dealSlot=null}={}){
  const art=equipmentArt(item);
  const tierCode=itemTier(item).code,quality=tierCode?` gear-tile--${esc(tierCode)}`:"";
  // Fiole sans image : sa couleur dit ce qu'elle contient (soins, mana, poison).
  const potion=!art&&item?.itemType==="potion"?` gear-tile--potion gear-tile--${esc(String(item.templateId||"").replace(/^potion:/,""))}`:"";
  // Un manuel (Idan, 2026-12-24 : « on vire le cadre, on vire le picto de l'école sur la miniature ») : l'icône du sort
  // seule ; sans tier, donc pas de cadre de tier. Un compagnon animal non plus : son avatar seul.
  const bare=item?.itemType==="manual"||item?.itemType==="mount";
  const framed=art?bare?` gear-tile--art gear-tile--bare gear-tile--${esc(item.itemType)}`:` gear-tile--art gear-tile--t${Number(item.tier)||1}`:"";
  const title=item?"":` data-bulle="${esc(slot.label)} : vide"`;
  return `<span class="gear-tile ${item?"is-filled":"is-empty"}${quality}${potion}${framed}${extraClass?" "+extraClass:""}" tabindex="${item?0:-1}"${title} data-slot="${esc(dealSlot||slot.id)}"${item?` data-item="${esc(item.id)}"`:""}>
    ${art?`<img class="gear-art" src="${art}" alt="" loading="lazy">`:gearIcon(gearKind(slot,item))}${item?gearTooltip(item):""}
  </span>`;
}
// Case Dégâts (Idan, 2026-10-30) : des chiffres pour comparer les mercenaires, des scores et non des chances —
// Précision et Dégâts (du plus petit au plus grand coup, avant la résistance de la cible, et leur type ; plus de
// Puissance ni de Pénétration d'armure depuis le 2026-12-24) — en tableau, une colonne par arme qui frappe (set 1, set 2,
// main secondaire) ; l'infobulle du libellé dit à quoi sert le chiffre et son écart (character-sheet-copy.json,
// attack_usage).
function renderDamageCard(c) {
  const sets = typeof equipmentEffectRules === "function" && c?.stats ? equipmentEffectRules().attacks(c) : [];
  const strikes = sets.flatMap(({set, strikes}) => strikes.map(s => ({...s, set})));
  if (!strikes.length) return "";
  const type = t => esc(t.type.toLowerCase());
  const row = (name, cell, span) => `<tr><th scope="row">${attackTip(name, span)}</th>${strikes.map(s => `<td>${cell(s)}</td>`).join("")}</tr>`;
  return `<section class="gear-card gear-damage"><h4>Dégâts</h4><table class="gear-damage-table">
    <thead><tr><td></td>${strikes.map(s => `<th scope="col"><small>Set ${s.set}${s.hand === "off" ? " · main secondaire" : s.twoHands ? " · à deux mains" : ""}</small><strong>${esc(s.name)}</strong></th>`).join("")}</tr></thead>
    <tbody>
      ${row("Précision", s => `<b>${Math.round(s.precision)}</b>`)}
      ${row("Critique", s => `<b>${String(Math.round(s.critical * 10) / 10).replace(".", ",")} %</b>${new Set((s.criticals || []).map(x => x.chance)).size > 1 ? `<small>en ${esc(s.criticals.reduce((a, x) => x.chance > a.chance ? x : a).type.toLowerCase())}</small>` : ""}`)}
      ${row("Dégâts", s => `<b>${s.min} à ${s.max}</b> PV${s.types.length ? `<small>en ${s.types.map(type).join(" ou ")}</small>` : ""}`)}
    </tbody>
  </table></section>`;
}
function attackTip(name, span = "") {
  const row = game.referenceData?.characterSheetCopy?.attack_usage?.[name];
  if (!row?.usage) return esc(name);
  const bounds = row.recrues ? `Nouvelles recrues : de ${row.recrues[0]} à ${row.recrues[1]}.` : span;
  return `<span class="sheet-stat-name" tabindex="0">${esc(name)}<span class="sheet-stat-tip" role="tooltip"><strong>${esc(name)}</strong><em>${esc(row.usage)}</em>${bounds ? `<span>${esc(bounds)}</span>` : ""}</span></span>`;
}
function renderEquipment(c) {
  const slotRows = game.referenceData?.equipmentSlots?.rows || [];
  const items = new Map((c.items || []).map(item => [item.id,item]));
  const slots = c.equipment?.slots || {};
  const itemIn = slot => slots[slot.id] ? items.get(slots[slot.id]) || null : null;
  const slotById = id => slotRows.find(s => s.id === id);
  const group = name => slotRows.filter(slot => slot.group === name).sort((a,b)=>a.order-b.order);
  const silhouette = equipmentSilhouetteSrc(c);

  // Sur le corps : emplacements du corps et armes du set en main (set 1).
  const onBody = Object.entries(GEAR_ON_BODY).map(([id,[x,y]]) => {
    const slot = slotById(id);
    if (!slot) return "";
    let item = itemIn(slot), extra = "", dealSlot = null;
    // Arme à deux mains : la main secondaire la tient aussi.
    if (!item && id === "weapon_set_1_off") {
      const main = itemIn(slotById("weapon_set_1_main"));
      if (main?.grip === "2 mains") { item = main; extra = "gear-tile--both-hands"; dealSlot = "weapon_set_1_main"; }
    }
    // Emplacement vide : une petite marque discrète, pour ne pas cacher le dessin.
    // Pas de nom sous les objets (Idan, 2026-10-25) : la carte d'objet le donne au survol.
    return `<span class="gear-spot gear-spot--${esc(id)}${item?"":" gear-spot--empty"}" style="left:${x}%;top:${y}%">${gearTile(slot,item,{extraClass:extra,dealSlot})}</span>`;
  }).join("");

  const weaponRow = slot => {
    const item = itemIn(slot);
    return `<div class="gear-row">${gearTile(slot,item)}<span class="gear-row-text"><small>${/_off$/.test(slot.id)?"Main secondaire":"Arme principale"}</small><strong>${item?esc(itemPublicName(item)):"—"}</strong>${item&&itemBaseName(item)?`<em>${esc(itemBaseName(item))}</em>`:""}</span></div>`;
  };
  const spare = group("weapons").filter(s => /^weapon_set_2_/.test(s.id));
  const tiles = name => group(name).map(slot => gearTile(slot,itemIn(slot))).join("");
  const mount = group("mount")[0];
  const mountItem = mount ? itemIn(mount) : null;
  // Inventaire (Idan, 2026-10-30) : ce qu'il possède sans le porter, gardé au dortoir ; « + » pour lui donner un objet
  // de l'Intendance. Échange des sets et réaménagement libres : deal-ui.js.
  const member = Boolean(game.campaign?.company.roster.includes(c));
  const worn = new Set(Object.values(slots).filter(Boolean));
  const inventory = (c.items || []).filter(item => !worn.has(item.id));
  const inventorySlot = {id:"inventory",label:"Inventaire"};

  return `<section class="gear">
    <div class="gear-side">
      ${renderDamageCard(c)}
      <section class="gear-card"><h4>Set de rechange${member?`<button type="button" class="gear-swap" data-swap-sets data-bulle="Échanger avec le set 1" aria-label="Échanger avec le set 1">⇄</button>`:""}</h4>${spare.map(weaponRow).join("")}</section>
      <section class="gear-card"><h4>Compagnon animal</h4>${mount?`<div class="gear-row">${gearTile(mount,mountItem)}<span class="gear-row-text"><strong>${mountItem?esc(mountItem.name):"Aucun compagnon"}</strong></span></div>`:""}</section>
    </div>
    <div class="equipment-mannequin gear-doll" aria-label="Silhouette du mercenaire et son équipement">
      ${silhouette?`<img class="equipment-mannequin-image" src="${esc(silhouette)}" alt="" decoding="async" onload="this.parentElement.classList.add('equipment-mannequin--loaded')" onerror="this.remove()">`:""}
      <span class="equipment-mannequin-fallback" aria-hidden="true">
        <span class="mannequin-head"></span>
        <span class="mannequin-body"></span>
        <span class="mannequin-arm left"></span><span class="mannequin-arm right"></span>
        <span class="mannequin-leg left"></span><span class="mannequin-leg right"></span>
      </span>
      ${onBody}
    </div>
    <div class="gear-side">
      <section class="gear-card"><h4>Bagues</h4><div class="gear-tiles gear-tiles--rings">${tiles("rings")}</div></section>
      <section class="gear-card"><h4>Ceinture</h4><div class="gear-tiles">${tiles("belt-items")}</div></section>
      ${member?`<section class="gear-card gear-inventory"><h4>Inventaire</h4><div class="gear-tiles gear-tiles--inventory">${inventory.map(item => gearTile(inventorySlot,item)).join("")}<span class="gear-tile is-empty gear-tile--give" tabindex="0" data-slot="inventory" data-bulle="Donner un objet de l’Intendance">+</span></div></section>`:""}
    </div>
  </section>`;
}
function renderWeaponPreferences(c) {
  const labels = {
    oneHand: "Une main",
    twoHands: "Deux mains",
    ranged: "Distance"
  };
  const prefs = c.weaponPreferences || {};
  return `<section class="weapon-preferences">
    <div class="section-title-row compact">
      <div>
        <p class="eyebrow">Équipement conseillé</p>
        <h3>Armes de prédilection</h3>
      </div>
      <span class="muted">Score = Catégorie + Arme précise</span>
    </div>
    <div class="preference-grid">
      ${Object.entries(labels).map(([key,label]) => {
        const pref = prefs[key];
        if (!pref) return `<div class="preference-card"><small>${esc(label)}</small><strong>—</strong></div>`;
        return `<div class="preference-card">
          <small>${esc(label)}</small>
          <strong>${esc(pref.weapon)}</strong>
          <span>${esc(pref.category)} ${fmt(pref.categoryScore)} + ${esc(pref.weapon)} ${fmt(pref.specificScore)}</span>
          <b>${fmt(pref.score)}</b>
        </div>`;
      }).join("")}
    </div>
  </section>`;
}

function renderPending(c) {
  const pending = c.generationTrace?.pending || [];
  const cosmetics = (c.generationTrace?.cosmetics || []).filter(x => x.status === "deferred");
  if (!pending.length && !cosmetics.length) return "";
  return `<div class="pending-box">
    <h3>Éléments encore à générer</h3>
    ${pending.length ? `
      <p class="muted">Gameplay : le moteur n’invente pas de valeur tant que la règle n’est pas définie.</p>
      <div class="pending-list">${pending.map(x => `
        <div class="pending-item"><strong>${esc(x.target)}</strong><span>${esc(x.reason)}</span></div>
      `).join("")}</div>` : ""}
    ${cosmetics.length ? `
      <p class="muted cosmetic-heading">Cosmétique : généré plus tard à partir du profil mécanique.</p>
      <div class="pending-list">${cosmetics.map(x => `
        <div class="pending-item cosmetic-item"><strong>${esc(x.target)}</strong><span>${esc(x.reason)}</span></div>
      `).join("")}</div>` : ""}
  </div>`;
}

// Fiche mercenaire en onglets. L'onglet choisi est conservé d'une fiche à l'autre. Ordre (Idan, 2026-10-30) :
// l'Équipement après les Caractéristiques, le Camp après la Magie.
const SHEET_TABS = [
  ["profile", "Profil"],
  ["stats", "Caractéristiques"],
  ["equipment", "Équipement"],
  ["skills", "Compétences"],
  ["magic", "Magie"],
  ["camp", "Camp"],
  ["history", "Historique"]
];
// L'onglet Rôle et occupations (les tags) est retiré (Idan, 2026-11-22 : « On retire l'onglet de Role et formation dans la
// fiche complete et tous les boutons de demande de tags ») : les tags sont calculés et s'affichent sur la fiche au survol.
const sheetTabsFor = () => SHEET_TABS;

// Situation dans la compagnie : rôle, contrat, indisponibilité.
function renderSituation(c) {
  const company = game.campaign?.company;
  const inCompany = company?.roster.includes(c);
  const roles = [];
  if (company && c.id === company.captainId) roles.push("Capitaine");
  // Le nom des postes : la table des postes (camp-posts.js), accordée (Idan, 2026-12-27).
  if (company && c.id === company.intendantId) roles.push(MercenairesCampPosts.postName("steward", c));
  if (company && company.medicId != null && c.id === company.medicId) roles.push(MercenairesCampPosts.postName("medic", c));
  const master = company ? MercenairesCampPosts.postOf(game.campaign, c) : null;
  if (master) roles.push(MercenairesCampPosts.postName(master.key, c));
  const rows = [
    `<div class="metric"><small>Statut</small><strong>${inCompany ? (roles.join(" · ") || "Membre de la compagnie") : esc(c.role || "Hors compagnie")}</strong></div>`,
    `<div class="metric"><small>État</small><strong>${c.recovery ? esc(recoveryLabel(c)) : "Disponible"}</strong></div>`
  ];
  if (c.contract) {
    rows.push(`<div class="metric"><small>Salaire du contrat</small><strong>${fmt(c.contract.dailySalary)} PO/j</strong></div>`);
    rows.push(`<div class="metric"><small>${MercenairesRecruitDialogue.lootShare}</small><strong>${shareText(c.contract.missionShare)}</strong></div>`);
  } else if (inCompany) {
    rows.push(`<div class="metric"><small>Contrat</small><strong>Aucun</strong></div>`);
  }
  return `<section class="sheet-situation">
    <h3>Situation</h3>
    <div class="metric-grid">${rows.join("")}</div>
  </section>`;
}

// Capitaine (Idan, 2026-10-24) : à la place du salaire, son aura au combat (captain.aura.*, combat-engine.js) :
// 35 % de son Courage + 25 % de son Charisme, équipement compris.
function captainAuraBox(c){
  const engine=combatEngine(),{range,courage,charisma}=engine.AURA;
  const bonus=engine.captainAuraBonus({character:c,activeSet:1});
  return `<div class="sheet-pay sheet-pay--captain"><span><small>Aura du capitaine</small><em>Sur le champ de bataille, ses alliés à ${fmt(range)} cases ou moins gagnent ${fmt(courage*100)}&nbsp;% de son Courage et ${fmt(charisma*100)}&nbsp;% de son Charisme, équipement compris.</em></span><strong>+${fmt(bonus)} Courage</strong></div>`;
}

// Onglet Profil (Idan, 2026-10-21) : portrait et état ; pictos et phrases d'origine et d'ascendance ;
// puis trois colonnes de largeurs différentes : la roue d'alignement sur toute la hauteur, et à côté
// réputation et affinité, la biographie, le salaire journalier et la part du butin (l'aura pour le capitaine).
// Textes : data/reference/character-sheet-copy.json et reputation-stars.json (phrases de réputation).
function sheetCopy(section,name){
  return (game.referenceData?.characterSheetCopy?.[section]||[]).find(r=>r.nom===name)||null;
}
function isFemale(c){
  return MercenairesRecruitDialogue.isFemale(c);
}
function profileOriginLine(c,captain){
  const female=isFemale(c);
  const origin=sheetCopy("origins",c.origin);
  const job=origin?(female?origin.femme:origin.homme):String(c.origin||"").toLocaleLowerCase("fr");
  const after=captain?"avant de prendre la tête de la compagnie":"avant de rejoindre votre compagnie";
  const was=job?`${female?"elle":"il"} était ${job} ${after}`:`${female?"elle":"il"} a ${captain?"pris la tête de la compagnie":"rejoint votre compagnie"}`;
  if(!c.culture) return was.charAt(0).toUpperCase()+was.slice(1)+".";
  return `${female?"Issue":"Issu"} des ${c.culture}, ${was}.`;
}
// Niveau d'ascendance : 1 Lointain ancêtre, 2 Lignée proche, 3 Bâtard (ancestry-levels.json).
function profileAncestryLine(c){
  if(!c.ascendance) return "";
  const who=c.firstName||c.name;
  const copy=sheetCopy("ancestries",c.ascendance);
  const level=Number(c.ascendanceLevel)||1;
  if(copy&&level>=3) return `${who} est l’enfant ${copy.parent}.`;
  if(copy&&level===2) return `${who} vient d’une famille ${copy.famille}.`;
  return `${who} a du ${String(c.ascendance).toLocaleLowerCase("fr")}.`;
}
// Évaluation (Idan, 2026-10-31) : au-dessus du portrait, un titre qui dit à quoi il sert, puis ce qui ressort en étoiles
// de réputation — ses points forts, ses points faibles, une gêne d'équipement. Recalculée avec l'équipement porté
// (game-core/mercenary-profile.js).
function profileRules(){
  if(typeof MercenairesProfile==="undefined"||!game.referenceData?.mercenaryProfile) return null;
  return game.profileRules||(game.profileRules=MercenairesProfile.createProfileRules({reference:game.referenceData,engine:combatEngine(),
    magic:typeof magicRules==="function"?magicRules():null}));
}
// Titre (Idan, 2026-11-06, v3) : un seul titre écrit qui fond ses 1 à 3 rôles (« Archer éclaireur en herbe »), sans
// étoiles, ou « Chair à canon », au masculin ou au féminin ; une infobulle de deux lignes sur le rôle principal
// (mercenary-titles.json).
// L'aura ne compte que pour le capitaine et les lieutenants (et le fouet).
function evaluationContext(c){
  const company=game.campaign?.company;
  return {captain:company?company.captainId===c.id:c.role==="Capitaine",lieutenant:Boolean(company?.lieutenantIds?.includes(c.id))};
}
// Son titre affiché : un seul tag (consolation comprise) devient son titre, avec la note du tag en infobulle (Idan,
// 2026-11-24 : « S'il a un seul tag, son titre devient le tag » ; game-core/company-tags.js, titleTag) ; plusieurs : le
// titre composé de ses tags (tagTitle) ; sans tags (pas d'intendant) : pas de titre (Idan, 2026-11-29 : « Le titre doit être
// le même partout. Donc le titre court se met partout », puis « pas de titre ; y'a pas beaucoup de cas où il n'y a pas
// d'intendant »). {name, lines}, ou null.
// Le registre a déjà évalué les points forts de chaque membre en une passe.
function characterTitle(c,tags=typeof mercenaryTagList==="function"?mercenaryTagList(c):[]){
  // Un titre fixe, partout (Cruxor : « L'immortel, quoi d'autre ? », Idan, 2026-12-24).
  if(c?.fixedTitle) return {name:c.fixedTitle,lines:[]};
  if(tags.length===1) return {name:tags[0].name,lines:tags[0].note?[tags[0].note]:[],tag:tags[0]};
  // Plusieurs tags : le titre composé (Idan, 2026-11-24 : « Construis la nouvelle structure multi tags pour les titres »),
  // les notes de ses tags en infobulle.
  const composed=tags.length>1&&typeof companyTagRules==="function"?companyTagRules()?.tagTitle?.(tags.map(t=>t.id)):null;
  if(composed?.name) return {name:composed.name,lines:composed.tags.map(t=>String(t.note||"").trim()).filter(Boolean),tags:composed.tags};
  return null;
}
function renderEvaluation(c){
  const copy=characterTitle(c);
  if(!copy) return "";
  const tip=copy.lines.length?`<span class="sheet-stat-tip" role="tooltip">${copy.lines.map(line=>`<em>${esc(line)}</em>`).join("")}</span>`:"";
  return `<section class="sheet-evaluation" aria-label="Titre"><div class="sheet-eval-item" tabindex="0"><h3 class="sheet-eval-title">${esc(copy.name)}</h3>${tip}</div></section>`;
}
function renderProfileTab(c){
  const captain=game.campaign?.company.captainId===c.id;
  const status=rosterStatus(c);
  const pictos=renderPicto("people",c.people,{size:"md"})+(c.culture?renderPicto("culture",c.culture,{size:"md"}):"")+(c.ascendance?renderPicto("ascendance",c.ascendance,{size:"md"}):"");
  const stars=starRules().personal(c.reputation);
  const alignments=typeof alignmentNames==="function"?alignmentNames():[];
  const affinity=renderCaptainAffinity(c);
  const salary=MercenairesTavern.dailySalaryOf(c);
  const share=c.contract?.missionShare??tavernRules().missionShareDemand(c);
  return `<section class="sheet-profile">
    <aside class="sheet-portrait">
      ${renderEvaluation(c)}${renderAvatar(c,{variant:"detail",kind:"full"})}
      <em class="roster-status roster-status--${status.kind}">${esc(status.label)}</em>
      ${typeof duelButtonHtml==="function"?duelButtonHtml(c):""}
    </aside>
    <div class="sheet-profile-main">
      <div class="sheet-origins">
        <div class="sheet-pictos" aria-label="${esc([c.people,c.culture,c.ascendance].filter(Boolean).join(", "))}">${pictos}</div>
        <div class="sheet-origin-text">
          <p>${esc(profileOriginLine(c,captain))}</p>
          ${c.ascendance?`<p>${esc(profileAncestryLine(c))}</p>`:""}
        </div>
      </div>
      <section class="sheet-column sheet-column--alignment"><small>Alignement</small>${alignments.length?renderAlignmentWheel(alignments,c.alignment,{interactive:false}):""}<strong>${esc(c.alignment||"—")}</strong></section>
      <section class="sheet-column sheet-column--reputation"><small>Réputation</small>${renderReputationStars(c)}<p>${esc(stars?variantPhrase([stars.phrase,...stars.variants],phraseSeed(c,"reputation",stars.level)):"")}</p></section>
      <section class="sheet-column sheet-column--affinity">${affinity||`<small>Affinité</small><p>${captain?"Capitaine de la compagnie.":"Hors de la compagnie."}</p>`}</section>
      <div class="sheet-bio">${renderBiography(c)}</div>
      ${captain
        ?captainAuraBox(c)
        :`<div class="sheet-pay sheet-pay--salary"><small>${MercenairesRecruitDialogue.dailySalary}</small><strong>${fmt(salary)} PO</strong></div><div class="sheet-pay sheet-pay--bonus"><small>${MercenairesRecruitDialogue.lootShare}</small><strong>${shareText(share)}</strong></div>`}
    </div>
  </section>`;
}

// Biographie figée sur le mercenaire (game-core/biography.js). Hors campagne (banc de test),
// elle est attribuée à la première ouverture de la fiche, sans réutilisation dans la session.
function characterBiography(c) {
  if (!c.biography?.id && !game.campaign?.company.roster.includes(c)) {
    game.biographiesUsed = game.biographiesUsed || new Set(game.campaign?.biographiesUsed || []);
    biographyRules().assign(c, game.biographiesUsed);
  }
  return biographyRules().render(c);
}
function renderBiography(c) {
  const bio = characterBiography(c);
  if (!bio) {
    return `<p class="character-bio-placeholder"><strong>Biographie</strong><span>Pas encore de biographie : la banque n’en contient que ${biographyRules().packs.length} pour l’instant, et une bio ne sert qu’une fois par partie.</span></p>`;
  }
  return `<section class="character-bio">
    <p>${esc(bio.short)}</p>
    ${bio.rumor ? `<p class="bio-rumor">${esc(bio.rumor)}</p>` : ""}
    ${bio.motto ? `<p class="bio-motto">« ${esc(bio.motto)} »</p>` : ""}
  </section>`;
}

// Onglet Caractéristiques (Idan, 2026-10-21) : portrait à gauche, puis Physique, Mental et Résistances.
// Au survol du nom : à quoi sert la valeur dans le jeu (character-sheet-copy.json). Au survol de la valeur :
// sa place dans la compagnie (min, médiane, moyenne, max) et les portraits du min et du max, cliquables.
// Puissance magique et réserve de mana iront dans l'onglet Magie.
const STAT_ICONS={
  "Points de vie":'<path d="M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.2a4.2 4.2 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/>',
  "Initiative":'<path d="m5 6 6.5 6L5 18M12.5 6l6.5 6-6.5 6"/>',
  "Force":'<path d="M6.5 7.5v9M17.5 7.5v9M3.5 10v4M20.5 10v4M6.5 12h11"/>',
  "Constitution":'<path d="M3 12h4l2.2-5 3.6 10 2.2-5H21"/>',
  "Dextérité":'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.4"/><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4"/>',
  "Vitesse":'<path d="M3 8.5h10.5a3 3 0 1 0-3-3M3 12.5h14.5a3 3 0 1 1-3 3M3 16.5h7"/>',
  "Endurance":'<path d="M7 3.5h10M7 20.5h10M8 3.5c0 5 8 5.5 8 8.5s-8 3.5-8 8.5M16 3.5c0 5-8 5.5-8 8.5s8 3.5 8 8.5"/>',
  "Esquive":'<path d="M4 19c4.5-1 6.5-4 7.5-8s3.5-6 8.5-6"/><path d="m16 3.5 3.8 1.5-1.4 3.8"/>',
  "Intelligence":'<path d="M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5zM12 6.5v13"/>',
  "Volonté":'<circle cx="12" cy="5" r="2"/><path d="M12 7v14M5 13.5a7 7 0 0 0 14 0M8.5 10.5h7"/>',
  "Courage":'<path d="m12 2.5-1.6 2.2V15h3.2V4.7zM8 15h8M12 15v4.5M10 20.5h4"/>',
  "Charisme":'<path d="M4 17h16l-1.5-9.5-4.5 4.5-2-6.5-2 6.5-4.5-4.5zM4 20h16"/>',
  "Perception":'<path d="M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="3"/>',
  "Chance":'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 9h.01M15 9h.01M9 15h.01M15 15h.01M12 12h.01" stroke-width="2.6"/>',
  // Les trois résistances physiques (Idan, 2026-12-24) : les pictos de l'ancienne protection de l'armure pour ce type.
  "Résistance au tranchant":'<path d="M5 19 18 6M15 5l4 4M5 19l1-4 3 3z"/>',
  "Résistance au perforant":'<path d="M4 20 19 5M14 4h6v6M4 20l1.5-4.5 3 3z"/>',
  "Résistance au contondant":'<path d="M13 4l7 7-3 3-7-7zM11.5 9.5 4 17l3 3 7.5-7.5"/>',
  "Résistance au feu":'<path d="M12 3c1 3 5.5 5.2 5.5 10.2a5.5 5.5 0 0 1-11 0c0-3 2-4.2 2-6.4 1.6 1 2.2 2.2 2.2 3.3 0-3 1.3-5.1 1.3-7.1z"/>',
  "Résistance au froid":'<path d="M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2 3.8 16.8M9.2 4l2.8 2 2.8-2M9.2 20l2.8-2 2.8 2"/>',
  "Résistance à la foudre":'<path d="M13.5 2.5 5 13.5h6l-1 8 8.5-11h-6z"/>',
  "Résistance au poison":'<path d="M12 3s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11z"/><path d="M9.8 14.2h.01M14.2 14.2h.01" stroke-width="2.6"/>',
  "Régénération":'<path d="M12 8v8M8 12h8"/><path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4v3.2h-3.2"/>',
  "Puissance magique":'<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8"/><circle cx="12" cy="12" r="2.2"/>',
  "Réserve de mana":'<path d="M9.5 3h5M10.5 3v5.2L6 15.5a4 4 0 0 0 3.4 5.5h5.2a4 4 0 0 0 3.4-5.5l-4.5-7.3V3"/><path d="M7.5 15h9"/>',
  "Intimidation":'<path d="M5 10.5a7 7 0 0 1 14 0v3l-2 2V19H7v-3.5l-2-2z"/><path d="M9.3 11.5h.01M14.7 11.5h.01" stroke-width="2.8"/><path d="M10.5 19v-2M13.5 19v-2"/>',
  "Port d’armure légère":'<path d="M8.5 3.5h7l3.5 4-2.5 2V20.5h-9V9.5L5 7.5z"/>',
  "Port d’armure intermédiaire":'<path d="M8.5 3.5h7l3.5 4-2.5 2V20.5h-9V9.5L5 7.5z"/><path d="M9.5 11h5M9.5 14h5M9.5 17h5"/>',
  "Port d’armure lourde":'<path d="M6 4h12l1 6c0 5.8-3 9-7 11-4-2-7-5.2-7-11z"/><path d="M12 4v17M7.5 10h9"/>',
  "Magie en armure":'<path d="M6 4h12l1 6c0 5.8-3 9-7 11-4-2-7-5.2-7-11z"/><path d="M12 8v6M9 11h6M10 9l4 4M14 9l-4 4"/>'
};
function statIcon(name){
  return `<svg class="sheet-stat-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${STAT_ICONS[name]||""}</svg>`;
}
function combatEngine(){
  return game.combatEngine || (game.combatEngine = MercenairesCombat.createCombatEngine(game.referenceData));
}
// Règles des sorts (doc 12) : maîtrise, effets, mana, réussite, recharge au camp.
function magicRules(){
  return game.magicRules || (game.magicRules = MercenairesMagic.createMagicRules({reference:game.referenceData,combat:combatEngine()}));
}
function equipmentEffectRules(){
  return game.equipmentEffects || (game.equipmentEffects = MercenairesEquipmentEffects.createEquipmentEffects({engine:combatEngine()}));
}
// Valeur propre d'une ligne de l'onglet, sans l'équipement (Taverne, comparaison avec la compagnie).
function sheetStatValue(m,name){
  // PV max sans l'équipement, avec la Constitution gagnée en mission (Idan, 2026-10-25).
  if(name==="Points de vie") return m?.stats ? equipmentEffectRules().effects(m)["Points de vie"].base : Number(m?.pvMax);
  if(name==="Initiative") return m?.stats ? Math.round(equipmentEffectRules().effects(m).Initiative.base) : NaN;
  if(m?.resistances && name in m.resistances) return Number(m.resistances[name]);
  // Régénération (physiologie) et Intimidation (social) : rangées dans les caractéristiques (Idan, 2026-10-21).
  for(const group of ["physiology","social"]) if(m?.skills?.[group] && name in m.skills[group]) return Number(m.skills[group][name]);
  return Number(m?.stats?.[name]);
}
// Valeur avec l'équipement (Idan, 2026-10-24) : Vitesse, Esquive, Initiative et Dextérité au combat.
function sheetEquippedValue(m,name){
  const effect=m?.stats?equipmentEffectRules().effects(m)[name]:null;
  return effect?Math.round(effect.value):sheetStatValue(m,name);
}
// Détail au survol : valeur de base, ce que chaque objet retire ou ajoute, valeur au combat.
// total : « Au combat » pour les valeurs que le combat lit, « Total » pour la magie, la Discrétion, les Pièges et le
// Charisme (pas encore joués au combat).
function equipmentDetail(effect,total="Au combat"){
  if(!effect?.lines.length) return "";
  const note={weight:"poids, réduit par la maîtrise",armor:"handicap de l’armure",armorElement:"protection de l’armure",helmet:"poids du casque",speed:"avec l’équipement",dual:"une arme dans chaque main",style:"arme tenue seule, la main libre"};
  const line=l=>{
    const delta=Math.round(l.delta);
    return `<span class="sheet-gear-line"><span>${esc(l.label)}<small>${esc(l.reason==="gear"?(l.points!=null?`+${l.points} points`:`${l.percent<0?"−":"+"}${Math.abs(l.percent)} % de la valeur de base`):note[l.reason]||"")}</small></span><b class="${delta<0?"is-malus":delta>0?"is-bonus":""}">${delta>0?"+":""}${fmt(delta)}</b></span>`;
  };
  return `<span class="sheet-gear-detail">
    <span class="sheet-stat-pop-title">Avec l’équipement</span>
    <span class="sheet-gear-line"><span>Valeur de base</span><b>${fmt(Math.round(effect.base))}</b></span>
    ${effect.lines.map(line).join("")}
    <span class="sheet-gear-line sheet-gear-line--total"><span>${esc(total)}</span><b>${fmt(Math.round(effect.value))}</b></span>
  </span>`;
}
// Infobulle d'une caractéristique (Idan, 2026-10-30) : à quoi elle sert en jeu, pas sa définition ; rien sans texte.
function statTip(row){
  if(!row?.usage) return "";
  return `<span class="sheet-stat-tip" role="tooltip"><strong>${esc(row.nom)}</strong><em>${esc(row.usage)}</em></span>`;
}
function statPortraitButton(member,label,value,current){
  const url=typeof mercenaryAvatarUrl==="function"?mercenaryAvatarUrl(member,"portrait"):null;
  // Pas de chargement différé : la bulle est cachée jusqu'au survol, le portrait doit y être déjà.
  const face=url?`<img src="${esc(url)}" alt="">`:`<span class="sheet-stat-face">${esc(avatarInitials(member))}</span>`;
  return `<button type="button" class="sheet-stat-who${member===current?" is-self":""}" data-sheet-open="${esc(member.id)}" data-bulle="Ouvrir la fiche de ${esc(member.name)}">
    ${face}<span><small>${label}</small><b>${fmt(value)}</b><em>${esc(member.name)}</em></span></button>`;
}
// Onglet Caractéristiques (Idan, 2026-10-25) : le détail est grand et lisible, sur toute la largeur des trois colonnes,
// avec le nom et la valeur en tête (placement : placeStatPopover).
function statPopover(c,name,value,lead=""){
  const head=`<span class="sheet-stat-pop-head"><strong>${esc(name)}</strong><b>${fmt(value)}</b></span>`;
  return comparePopover(c,value,m=>lead?sheetEquippedValue(m,name):sheetStatValue(m,name),lead,head);
}
function comparePopover(c,value,accessor,lead="",head=""){
  const data=comparisonData(value,accessor);
  if(!data) return "";
  const p=data.positions;
  const dot=(key,pos,title)=>`<i class="compare-dot ${key}" style="left:${pos}%" data-bulle="${esc(title)}"></i>`;
  return `<span class="sheet-stat-pop" role="tooltip">${head}${lead}<span class="sheet-stat-compare">
    <span class="sheet-stat-pop-title">Dans la compagnie</span>
    <span class="compare-track"><span class="compare-line"></span>${dot("min",p.min,"Min "+fmt(data.min))}${dot("median",p.median,"Médiane "+fmt(data.median))}${dot("avg",p.avg,"Moyenne "+fmt(data.avg))}${dot("max",p.max,"Max "+fmt(data.max))}${dot("current",p.current,esc(c.name)+" "+fmt(value))}</span>
    <span class="sheet-stat-pop-mid"><span><i class="compare-dot median"></i>Médiane <b>${fmt(data.median)}</b></span><span><i class="compare-dot avg"></i>Moyenne <b>${fmt(data.avg)}</b></span></span>
    <span class="sheet-stat-pop-ends">${statPortraitButton(data.minMember,"Min",data.min,c)}${statPortraitButton(data.maxMember,"Max",data.max,c)}</span>
  </span></span>`;
}
// Le grand détail de l'onglet Caractéristiques : sous la ligne survolée, ou au-dessus pour les lignes du bas, de la
// première à la dernière colonne de caractéristiques.
function placeStatPopover(value){
  const grid=value.closest(".sheet-stats"),pop=value.querySelector(".sheet-stat-pop"),row=value.closest(".sheet-stat");
  if(!grid||!pop||!row) return;
  const box=grid.getBoundingClientRect(),line=row.getBoundingClientRect(),first=grid.querySelector(".sheet-stat-group")?.getBoundingClientRect();
  // Tout proportionnel : les écarts se mesurent en pixels d'écran, la fiche est mise à l'échelle (zoom) : on divise.
  const z=pop.currentCSSZoom||1;
  pop.style.left=((first?first.left:box.left)-box.left)/z+"px";
  const below=line.top-box.top<box.height/2;
  pop.style.top=below?(line.bottom-box.top+6*z)/z+"px":"auto";
  pop.style.bottom=below?"auto":(box.bottom-line.top+6*z)/z+"px";
  pop.classList.toggle("is-above",!below);
}
// Onglet Caractéristiques rangé par fonction (Idan, 2026-10-31) : Attaque et Défense ; Vitesse, Magie, Moral et
// commandement ; Résistances, la protection de l'armure comprise (Idan, 2026-12-24 : « On fusionne » ;
// character-sheet-copy.json, stats_layout). Chaque valeur compte l'équipement porté, en vert si elle monte, en rouge si
// elle baisse.
function renderStatsTab(c){
  const copy=game.referenceData?.characterSheetCopy||{};
  const rows=copy.stats||[];
  const layout=copy.stats_layout?.colonnes||[];
  const status=rosterStatus(c);
  const effects=c.stats?equipmentEffectRules().effects(c):{};
  const label=(name,code)=>code==="resistance"?name.replace(/^Résistance (au |à la |aux )?/,"").replace(/^./,ch=>ch.toUpperCase()):name;
  const line=(name,code)=>{
    const row=rows.find(r=>r.nom===name);
    // Une caractéristique sans effet en jeu (pas de texte d'usage) ne s'affiche pas.
    if(!row?.usage) return "";
    const effect=effects[name],value=effect?Math.round(effect.value):sheetStatValue(c,name);
    if(!Number.isFinite(value)) return "";
    // Régénération (Idan, 2026-11-01 : « il faut ») : seulement pour qui en a (sang de troll), pas une ligne à 0 pour tous.
    if(row.masquer_si_nul&&!(value>0)) return "";
    const shift=effect?Math.sign(value-Math.round(effect.base)):0;
    // Le Charisme ne joue pas encore au combat : « Total ». La Constitution y joue par les PV max (Idan, 2026-10-25).
    const lead=equipmentDetail(effect,name==="Charisme"?"Total":"Au combat");
    return `<div class="sheet-stat sheet-stat--${esc(pictoSlug(name))}">
      ${statIcon(name)}
      <span class="sheet-stat-name" tabindex="0">${esc(label(name,code))}${statTip(row)}</span>
      <span class="sheet-stat-value${shift<0?" is-malus":shift>0?" is-bonus":""}" tabindex="0">${fmt(value)}${statPopover(c,name,value,lead)}</span>
    </div>`;
  };
  const group=g=>`<section class="sheet-stat-group sheet-stat-group--${esc(g.code)}"><h4>${esc(g.titre)}</h4>${g.stats.map(name=>line(name,g.code)).join("")}</section>`;
  return `<section class="sheet-stats">
    <aside class="sheet-portrait">
      ${renderEvaluation(c)}${renderAvatar(c,{variant:"detail",kind:"full"})}
      <em class="roster-status roster-status--${status.kind}">${esc(status.label)}</em>
    </aside>
    ${layout.map(column=>`<div class="sheet-stat-column">${column.map(group).join("")}</div>`).join("")}
  </section>`;
}
// Onglet Compétences (Idan, 2026-10-21) : en tête, l'arme de prédilection, le style de combat et l'arme de
// tir ; puis trois colonnes (corps à corps, style de combat, tir) où chaque catégorie se déplie sur ses
// armes ; les armures portables ; la monture ou le compagnon et, à côté, discrétion et pièges. Au survol d'une valeur : sa place dans la
// compagnie. Régénération et Intimidation sont dans les caractéristiques ; Camp et Artisanat iront dans
// un autre onglet. Rangement : character-sheet-copy.json, skills_layout.
function skillValue(m,group,name){
  return Number(m?.skills?.[group]?.[name]);
}
function skillChildren(parent){
  return (game.referenceData?.skills?.rows||[]).filter(r=>r.parent===parent).map(r=>r.nom);
}
// L'affichage des armes (Idan, 2026-11-23 : « le problème, c'est un problème de lecture […] on touche à rien, mais on
// affiche uniquement l'arme avec la valeur arme+cat ») : sur la fiche, une arme montre sa maîtrise au combat, arme +
// catégorie (doc 04 : toucher, blesser, vitesse) ; une catégorie d'armes ne montre plus sa propre valeur mais celle de sa
// meilleure arme. Les styles (Boucliers compris) gardent la leur ; un bouclier montre bouclier + Boucliers. Les règles ne
// changent pas.
// Les armes, leur catégorie et les styles : game-core/martial.js.
// Les métiers et les familles d'animaux, de même (Idan, 2026-12-31 : « On fait comme pour les armes, on cache le chiffre,
// on le reporte dans la valeur affichée du métier […] Idem pour compagnon animal ») : un métier montre métier + Artisanat,
// une famille famille + Compagnon animal ; Artisanat et Compagnon animal montrent leur meilleur métier, leur meilleure
// famille (game-core/skill-categories.js).
let martialArmsCache=null;
function martialArms(){
  if(!martialArmsCache&&game.referenceData) martialArmsCache=MercenairesMartial.createMartial(game.referenceData);
  return martialArmsCache;
}
function martialWeaponFamily(name){ return martialArms()?.familyOf(name)||null; }
function isWeaponFamily(name){
  return !MercenairesMartial.isStyle(name)&&skillChildren(name).some(child=>martialWeaponFamily(child)===name);
}
// Artisanat ou Compagnon animal : le groupe de ses métiers, de ses familles ; null pour le reste.
const hiddenCategoryGroup=(group,name)=>MercenairesSkillCategories.childrenGroupOf(group,name);
function shownSkillValue(m,group,name){
  const children=hiddenCategoryGroup(group,name);
  if(children){
    const values=skillChildren(name).map(child=>shownSkillValue(m,children,child)).filter(Number.isFinite);
    return values.length?Math.max(...values):NaN;
  }
  // Une famille d'animaux, le Chapeau du dresseur compris (Idan, 2026-12-31 ; combat-engine.js, animalValue).
  if(group==="animal"&&m?.stats&&typeof combatEngine==="function"&&MercenairesSkillCategories.categoryOf(group,name)
    &&Number.isFinite(skillValue(m,group,name))) return combatEngine().animalValue({character:m,activeSet:1},name);
  if(group!=="martial") return MercenairesSkillCategories.shownValue(group,name,(g,n)=>skillValue(m,g,n));
  const family=martialWeaponFamily(name);
  if(family){
    const weapon=skillValue(m,"martial",name);
    return Number.isFinite(weapon)?weapon+(Number(m?.skills?.martial?.[family])||0):weapon;
  }
  if(isWeaponFamily(name)){
    const values=skillChildren(name).map(child=>shownSkillValue(m,"martial",child)).filter(Number.isFinite);
    return values.length?Math.max(...values):NaN;
  }
  return skillValue(m,group,name);
}
// Une compétence nommée, quel que soit son groupe, comme la fiche la montre (Idan, 2026-12-31 : les postes et les salles
// « faut changé ! ») : une catégorie cachée (Lames longues, Compagnon animal) montre sa meilleure arme, sa meilleure
// famille ; NaN pour ce qui n'est pas une compétence (caractéristique, résistance : leur valeur ne change pas).
function shownNamedValue(m,name){
  for(const group of ["martial","animal","craft","camp","social","magic"]) if(m?.skills?.[group]&&name in m.skills[group]) return shownSkillValue(m,group,name);
  return NaN;
}
// Une arme ou une catégorie d'armes : sa valeur (arme + catégorie) va jusqu'au double des autres compétences ; un métier, une
// famille d'animaux et leur catégorie de même.
const shownSkillScale=(group,name)=>group==="martial"&&(martialWeaponFamily(name)||isWeaponFamily(name))
  ||MercenairesSkillCategories.categoryOf(group,name)||hiddenCategoryGroup(group,name)?2:1;
// Cape de discrétion et gants de pièges (Idan, 2026-10-24) : ces compétences montrent la valeur avec l'équipement, en
// vert, et son détail.
// Le chapeau du dresseur (Idan, 2026-10-25) : sur chaque famille d'animaux depuis le 2026-12-31 (« ça s'applique 9 fois »).
const SKILLS_WITH_GEAR=new Set(["Discrétion","Pièges"]);
function skillValueCell(c,group,name){
  const geared=group==="martial"&&SKILLS_WITH_GEAR.has(name)||group==="animal"&&MercenairesSkillCategories.categoryOf(group,name);
  const effect=geared&&c.stats?equipmentEffectRules().effects(c)[name]:null;
  if(effect){
    const value=Math.round(effect.value),shift=Math.sign(value-Math.round(effect.base));
    return `<span class="sheet-stat-value${shift<0?" is-malus":shift>0?" is-bonus":""}" tabindex="0">${fmt(value)}${comparePopover(c,value,m=>sheetEquippedValue(m,name),equipmentDetail(effect,"Total"))}</span>`;
  }
  const value=shownSkillValue(c,group,name);
  return `<span class="sheet-stat-value" tabindex="0">${fmt(value)}${comparePopover(c,value,m=>shownSkillValue(m,group,name))}</span>`;
}
// Infobulle d'une compétence (Idan, 2026-10-30) : à quoi elle sert en jeu (character-sheet-copy.json, skills_usage),
// jamais sa définition ; une compétence qui ne joue pas encore n'en a pas.
function skillUsage(name){
  return game.referenceData?.characterSheetCopy?.skills_usage?.[name]||"";
}
function skillName(name){
  const usage=skillUsage(name);
  return `<span class="sheet-stat-name"${usage?' tabindex="0"':""}>${esc(name)}${usage?`<span class="sheet-stat-tip" role="tooltip"><strong>${esc(name)}</strong><em>${esc(usage)}</em></span>`:""}</span>`;
}
// Le niveau d'une compétence en fond de sa ligne, pour lire la fiche d'un coup d'œil (0 à 100 ; une arme : 0 à 200).
function skillLevelStyle(value,scale=1){
  const v=Math.max(0,Math.min(100,(Number(value)||0)/scale));
  return ` style="--skill-level:${v}%"`;
}
function skillChildRows(c,group,name){
  return skillChildren(name).map(n=>({n,v:shownSkillValue(c,group,n)})).filter(x=>Number.isFinite(x.v)).sort((a,b)=>b.v-a.v);
}
// Une compétence ; une catégorie qui a des armes (ou des animaux) ouvre sa fenêtre par-dessus l'onglet (Idan,
// 2026-10-30 : plus d'accordéon, jamais de barre de défilement).
function skillLine(c,group,name){
  const value=shownSkillValue(c,group,name),scale=shownSkillScale(group,name);
  if(!skillChildRows(c,group,name).length) return `<div class="sheet-skill"${skillLevelStyle(value,scale)}>${skillName(name)}${skillValueCell(c,group,name)}</div>`;
  return `<div class="sheet-skill sheet-skill--open" role="button" tabindex="0" data-skill-open="${esc(name)}" data-skill-group="${esc(group)}"${skillLevelStyle(value,scale)}>
    ${skillName(name)}<span class="sheet-skill-more" aria-hidden="true">›</span>${skillValueCell(c,group,name)}</div>`;
}
// La fenêtre d'une catégorie : sa valeur, à quoi elle sert, puis ses armes (ou animaux), les meilleures d'abord. Une
// catégorie d'armes n'a plus de valeur à elle : seules ses armes en montrent une.
function skillOverlay(c,group,name){
  const rows=skillChildRows(c,group,name);
  const usage=skillUsage(name);
  const own=group==="martial"&&isWeaponFamily(name)||hiddenCategoryGroup(group,name)?"":`<b>${fmt(skillValue(c,group,name))}</b>`;
  return `<div class="sheet-skill-overlay">
    <section class="sheet-skill-window" role="dialog" aria-label="${esc(name)}">
      <header><h4>${esc(name)}</h4>${own}<button type="button" class="sheet-skill-close" aria-label="Fermer">×</button></header>
      ${usage?`<p>${esc(usage)}</p>`:""}
      <div class="sheet-skill-window-list">${rows.map(x=>`<div class="sheet-skill"${skillLevelStyle(x.v,shownSkillScale(group,x.n))}>${skillName(x.n)}${skillValueCell(c,group,x.n)}</div>`).join("")}</div>
    </section>
  </div>`;
}
function skillRows(c,names,group="martial"){
  return names.filter(n=>Number.isFinite(shownSkillValue(c,group,n)))
    .sort((a,b)=>shownSkillValue(c,group,b)-shownSkillValue(c,group,a)).map(n=>skillLine(c,group,n)).join("");
}
function skillColumn(c,title,names){
  return `<section class="sheet-skill-column"><h4>${title}</h4>${skillRows(c,names)}</section>`;
}
// Meilleure arme d'un ensemble de catégories : score = catégorie + arme précise (comme à la génération).
// La meilleure arme pratiquée (au-dessus de 1, la valeur d'une arme non pratiquée : Idan, 2026-11-06) ; null s'il n'en
// pratique aucune, et la carte n'est pas montrée.
function bestWeapon(c,categories){
  let best=null;
  for(const category of categories){
    const base=skillValue(c,"martial",category);
    for(const weapon of skillChildren(category)){
      if(!(skillValue(c,"martial",weapon)>1)) continue;
      const score=base+skillValue(c,"martial",weapon);
      if(Number.isFinite(score)&&(!best||score>best.score)) best={weapon,category,score};
    }
  }
  return best;
}
function predilectionCard(title,value,detail){
  return `<div class="sheet-predilection"><small>${title}</small><strong>${esc(value||"—")}</strong>${detail?`<span>${esc(detail)}</span>`:""}</div>`;
}
function renderSkillsTab(c){
  const layout=game.referenceData?.characterSheetCopy?.skills_layout;
  if(!layout) return "";
  const status=rosterStatus(c);
  const melee=bestWeapon(c,layout.corps_a_corps);
  const ranged=bestWeapon(c,layout.tir);
  const style=layout.styles_de_combat.map(n=>({n,v:skillValue(c,"martial",n)})).filter(x=>Number.isFinite(x.v)).sort((a,b)=>b.v-a.v)[0];
  const yes=name=>c.skills?.martial?.[name]===true||c.skills?.physiology?.[name]===true;
  const armors=layout.armures.map(a=>`<span class="sheet-armor ${yes(a.nom)?"is-yes":"is-no"}" data-bulle="${esc(a.nom)} : ${yes(a.nom)?"oui":"non"}">${statIcon(a.nom)}${esc(a.label)}</span>`).join("");
  // Capacités de terrain (doc 04 ; Idan, 2026-11-09 : « On les mets sur la fiche avec les autres compétences ») : Vol,
  // Déplacement aquatique, Respiration aquatique, Déplacement sylvain ; au survol, ce qu'elles donnent.
  const terrain=(combatEngine().terrainSkillsOf?.({character:c})||[])
    .map(s=>`<span class="sheet-armor is-yes" data-bulle="${esc(s.nom)} : ${esc(s.description||"")}">${esc(s.nom)}</span>`).join("");
  const aptitudes=layout.aptitudes.filter(yes).map(n=>`<span class="sheet-armor is-yes">${esc(n)}</span>`).join("")+terrain;
  return `<section class="sheet-skills">
    <aside class="sheet-portrait">
      ${renderEvaluation(c)}${renderAvatar(c,{variant:"detail",kind:"full"})}
      <em class="roster-status roster-status--${status.kind}">${esc(status.label)}</em>
    </aside>
    <div class="sheet-skills-main">
      <div class="sheet-predilections">
        ${melee?predilectionCard("Arme de prédilection",melee.weapon,melee.category):""}
        ${predilectionCard("Style de combat",style?.n,style?fmt(style.v):"")}
        ${ranged?predilectionCard("Arme de tir",ranged.weapon,ranged.category):""}
      </div>
      <!-- Trois colonnes, sans rien en dessous (Idan, 2026-10-30) : Discrétion sous le style de combat, monture et
           armures sous le tir. -->
      <div class="sheet-skill-columns">
        ${skillColumn(c,"Corps à corps",layout.corps_a_corps)}
        <section class="sheet-skill-column"><h4>Style de combat</h4>${skillRows(c,layout.style)}
          <h4>Discrétion et pièges</h4>${skillRows(c,layout.discretion_et_pieges)}</section>
        <section class="sheet-skill-column"><h4>Tir</h4>${skillRows(c,layout.tir)}
          <h4>Compagnon animal</h4>${skillLine(c,"animal",layout.animal)}
          <h4>Armures</h4><div class="sheet-armors">${armors}</div>
          ${aptitudes?`<h4>Aptitudes</h4><div class="sheet-armors">${aptitudes}</div>`:""}</section>
      </div>
      <div class="sheet-skill-overlay-host" id="sheet-skill-overlay-host"></div>
    </div>
  </section>`;
}

// Onglet Camp (Idan, 2026-10-24) : les compétences de camp (Transmission du savoir, Intendance, Médecine) et
// l'Artisanat avec ses métiers, du meilleur au moins bon ; un métier montre métier + Artisanat, Artisanat n'a plus de
// valeur à lui (Idan, 2026-12-31).
const CAMP_SKILLS=["Transmission du savoir","Intendance","Médecine"];
function renderCampTab(c){
  const status=rosterStatus(c);
  const rated=(group,names)=>names.map(n=>({n,v:shownSkillValue(c,group,n)})).filter(x=>Number.isFinite(x.v)).sort((a,b)=>b.v-a.v);
  const camp=rated("camp",CAMP_SKILLS);
  const crafts=rated("craft",skillChildren("Artisanat"));
  const line=(group,x,child=false)=>`<div class="sheet-skill${child?" sheet-skill--child":""}"${skillLevelStyle(x.v,shownSkillScale(group,x.n))}>${skillName(x.n)}${skillValueCell(c,group,x.n)}</div>`;
  // Sa salle d'entraînement (Idan, 2026-12-30 : on l'y affecte, il y reste) et ce qu'il y a gagné aujourd'hui, une fois une
  // salle construite ; sans salle, au repos.
  const rules=game.campaign&&typeof campaignRules==="function"?campaignRules():null;
  const member=Boolean(rules?.trainingRoomOf)&&game.campaign.company.roster.includes(c);
  const rooms=member?rules.trainingRooms(game.campaign):[];
  const code=member?rules.trainingRoomOf(game.campaign,c):null;
  const room=code?rooms.find(r=>r.code===code):null;
  const entry=room?rules.schoolEntryOf(game.campaign,c.id):null;
  // Apprentissage des sorts (Idan, 2026-11-02) : élève ou professeur, il est à l'École jusqu'à la fin.
  const own=rules?.spellStudy&&game.campaign.company.roster.includes(c)?rules.spellStudy.studyOf(game.campaign,c.id):null;
  const study=own&&!rules.spellStudy.isPlanned(own)?own:null;
  const teaching=rules?.spellStudy&&!study&&game.campaign.company.roster.includes(c)?rules.spellStudy.teachingOf(game.campaign,c.id):null;
  const today=study?predilectionCard("Aujourd’hui",`${study.kind==="perfect"?"Perfectionne":"Apprend"} ${study.spellName}`,study.kind==="perfect"?"":`jour ${fmt(study.days+1)}`)
    :teaching?predilectionCard("Aujourd’hui",`Enseigne ${teaching.spellName}`,`jour ${fmt(teaching.days+1)}`)
    :rooms.length?predilectionCard("Aujourd’hui",room?(room.label||(room.school?room.name:"Salle généraliste")):status.label,
      entry?`+${fmt(entry.xp)} XP${room.building&&room.building!=="magic_school"&&room.trains?" · "+room.trains:""}`:room&&!status.free?status.label:""):"";
  return `<section class="sheet-skills sheet-camp">
    <aside class="sheet-portrait">
      ${renderEvaluation(c)}${renderAvatar(c,{variant:"detail",kind:"full"})}
      <em class="roster-status roster-status--${status.kind}">${esc(status.label)}</em>
    </aside>
    <div class="sheet-skills-main">
      <div class="sheet-predilections${today?" sheet-predilections--3":""}">
        ${predilectionCard("Point fort au camp",camp[0]?.n,camp[0]?fmt(camp[0].v):"")}
        ${predilectionCard("Meilleur métier",crafts[0]?.n,crafts[0]?fmt(crafts[0].v):"")}
        ${today}
      </div>
      <div class="sheet-skill-columns sheet-camp-columns">
        <section class="sheet-skill-column"><h4>Camp</h4>${camp.map(x=>line("camp",x)).join("")}</section>
        <!-- Artisanat (Idan, 2026-10-30) : ses métiers en dessous, comme des spécialités. -->
        <section class="sheet-skill-column sheet-craft">
          <h4>Artisanat</h4>
          <div class="sheet-craft-list"><small>Métiers</small>${crafts.map(x=>line("craft",x,true)).join("")}</div>
        </section>
      </div>
    </div>
  </section>`;
}

// Onglet Historique (Idan, 2026-10-24) : compteurs cumulés et journal du mercenaire, du plus récent au plus ancien
// (game-core/history.js ; textes : character-sheet-copy.json, history).
// Nom public de l'objet, jamais le tier (Idan, 2026-10-30).
function historyItemLabel(item){
  if(!item) return "";
  return (typeof itemCardRules==="function"?itemCardRules()?.title(item):null)||item.name;
}
function historyPlural(n,one,many){ return `${fmt(n)} ${n>1?many:one}`; }
function historyEntryText(c,entry){
  const copy=game.referenceData?.characterSheetCopy?.history?.events||{};
  const female=MercenairesRecruitDialogue.isFemale(c);
  const fill=(text,vars={})=>MercenairesRecruitDialogue.fill(text,vars,female);
  if(entry.kind==="founded") return fill(copy.founded);
  if(entry.kind==="joined") return fill(entry.initial?copy.joined_initial:copy.joined);
  // Le Défi du capitaine (Idan, 2026-11-09) : le combat singulier, côté capitaine ou côté défié.
  if(entry.kind==="duel_fought") return fill(copy.duel_fought?.[entry.role]?.[entry.outcome]||"",{nom:entry.opponent||""});
  // La mutinerie (Idan, 2026-11-10) : le combat, côté capitaine, mutin épargné ou allié.
  if(entry.kind==="mutiny_fought") return fill(copy.mutiny_fought?.[entry.role]?.[entry.outcome]||"",{n:historyPlural(entry.count||0,"mutin","mutins")});
  // La Cave (Idan, 2026-11-10) : la bagarre du soir.
  if(entry.kind==="cellar_fight") return fill(copy.cellar_fight?.[entry.outcome]||"",{nom:entry.opponent||""});
  // Mort en mission (le Mémorial, Idan, 2026-11-09).
  if(entry.kind==="death") return entry.captured?fill(copy.death_captured)
    :entry.knockouts?fill(copy.death_knockouts,{n:historyPlural(entry.knockouts,"adversaire","adversaires")}):fill(copy.death);
  // Les faits marquants (Idan, 2026-12-05) : il a survécu là où il pouvait mourir (sans parler du jet de mort) ; il a
  // abattu le chef du camp.
  if(entry.kind==="near_death") return fill(copy.near_death?.[Number(entry.chance)>=historyHighlightRules().constants.deadlyChance?"mortelle":"grave"]||"");
  if(entry.kind==="boss") return fill(copy.boss||"",{nom:entry.name||""});
  if(entry.kind==="mission"){
    const back=entry.knockouts?fill(copy.mission_knockouts,{n:historyPlural(entry.knockouts,"adversaire","adversaires")}):fill(copy.mission);
    return entry.wounded?`${back} ${fill(copy.mission_wounded,{jours:historyPlural(entry.days,"jour","jours")})}`:back;
  }
  if(entry.kind==="steward") return fill(copy.steward?.[entry.accepted?"accord":"refus"]);
  if(entry.kind==="recall") return fill(copy.recall?.[entry.accepted?"accord":"refus"],{jours:historyPlural(entry.days||0,"jour","jours")});
  if(entry.kind==="medic") return fill(copy.medic?.[entry.accepted?"accord":"refus"]);
  if(entry.kind==="medic_recall") return fill(copy.medic_recall?.[entry.accepted?"accord":"refus"],{jours:historyPlural(entry.days||0,"jour","jours")});
  // Directeur de l'École et maîtres (camp-posts.js) : nomination (kind = le poste) et poste retiré (_recall).
  if(MercenairesCampPosts.postByKey(String(entry.kind).replace(/_recall$/,"")))
    return fill(copy[entry.kind]?.[entry.accepted?"accord":"refus"],{jours:historyPlural(entry.days||0,"jour","jours")});
  // Apprentissage des sorts à l'École (Idan, 2026-11-02).
  if(entry.kind==="study") return fill(copy.study?.[entry.accepted?"accord":"refus"],{sort:entry.spell||""});
  if(entry.kind==="study_done") return fill(copy.study_done,{sort:entry.spell||"",niveau:fmt(entry.level||1),jours:historyPlural(entry.days||0,"jour","jours")});
  if(entry.kind==="study_stopped") return fill(copy.study_stopped,{sort:entry.spell||""});
  // Ports d'armure à l'Académie (Idan, 2026-11-03).
  const armure=String(entry.armor||"").toLocaleLowerCase("fr");
  if(entry.kind==="armor_study") return fill(copy.armor_study?.[entry.accepted?"accord":"refus"],{armure});
  if(entry.kind==="armor_study_done") return fill(copy.armor_study_done,{armure,jours:historyPlural(entry.days||0,"jour","jours")});
  if(entry.kind==="armor_study_stopped") return fill(copy.armor_study_stopped,{armure});
  // Empoisonnement des armes au Labo (Idan, 2026-11-03).
  if(entry.kind==="poison_study") return fill(copy.poison_study?.[entry.accepted?"accord":"refus"]);
  if(entry.kind==="poison_study_done") return fill(copy.poison_study_done,{jours:historyPlural(entry.days||0,"jour","jours")});
  if(entry.kind==="poison_study_stopped") return fill(copy.poison_study_stopped);
  // Apprivoiser une monture à la Grange du dresseur (Idan, 2026-11-07).
  const monture=/^licorne$/i.test(entry.mount||"")?"sa licorne":"son "+String(entry.mount||"").toLocaleLowerCase("fr");
  if(entry.kind==="taming") return fill(copy.taming,{monture});
  if(entry.kind==="taming_done") return fill(copy.taming_done,{monture,jours:historyPlural(entry.days||0,"jour","jours")});
  if(entry.kind==="taming_stopped") return fill(copy.taming_stopped,{monture});
  if(entry.kind==="perfect") return fill(copy.perfect,{sort:entry.spell||"",avant:fmt(entry.before||0),apres:fmt(entry.after||0)});
  if(entry.kind==="teach") return fill(copy.teach?.[entry.accepted?"accord":"refus"],{sort:entry.spell||"",eleve:entry.student||""});
  if(entry.kind==="teach_done") return fill(copy.teach_done,{sort:entry.spell||"",eleve:entry.student||""});
  if(entry.kind==="lieutenant") return fill(copy.lieutenant?.[entry.accepted?"accord":"refus"],{salaire:fmt(entry.salary||0),part:shareText(entry.share)});
  // Le Cachot (Idan, 2026-11-04).
  if(entry.kind==="dungeon") return fill(copy.dungeon);
  if(entry.kind==="dungeon_release") return fill(copy.dungeon_release,{jours:historyPlural(entry.days||0,"jour","jours")});
  // Désertion (Idan, 2026-11-04).
  if(["desertion_stayed","desertion","desertion_let_go","duel","mutiny","usurer"].includes(entry.kind)) return fill(copy[entry.kind]);
  // L'usurier (Idan, 2026-11-11) : la victoire contre ses voleurs.
  if(entry.kind==="usurer_fight") return fill(copy.usurer_fight?.[entry.outcome]||"");
  // Renégociation salariale (Idan, 2026-11-04).
  if(entry.kind==="salary_raise") return fill(copy.salary_raise,{avant:fmt(entry.from||0),apres:fmt(entry.to||0),
    part_avant:shareText(entry.shareFrom),part_apres:shareText(entry.shareTo)});
  if(entry.kind==="salary_refused") return fill(copy.salary_refused);
  if(entry.kind==="bodyguard") return fill(copy.bodyguard?.[entry.issue],{client:String(entry.client||"").toLocaleLowerCase("fr")});
  // La demande ratée (Idan, 2026-12-29 : « Une phrase pour tout ») : une seule phrase, courage ou respect.
  if(entry.kind==="lieutenant_request") return fill(entry.success===false?copy.lieutenant_request?.echec:copy.lieutenant_request?.[entry.type],
    {lieutenant:entry.lieutenant||"",de_lieutenant:MercenairesRecruitDialogue.de(entry.lieutenant||""),gain:fmt(entry.gain||0)});
  if(entry.kind==="deal"){
    const vars={recu:historyItemLabel(entry.received),cede:historyItemLabel(entry.given)};
    const text=entry.free?copy.deal?.libre?.[entry.action]:copy.deal?.[entry.action]?.[entry.accepted?"accord":"refus"];
    return fill(text,vars);
  }
  return "";
}
function historyDate(day){
  try{ return `Jour ${fmt(day)} · ${campaignCalendarDate(day,game.referenceData).dateLabel}`; }
  catch{ return `Jour ${fmt(day)}`; }
}
// Les faits marquants de l'onglet Bio (game-core/history-highlights.js) et leur texte : celui du journal, sauf les deux faits
// tirés des retours de mission (sa mission la plus sanglante, une grave blessure).
let historyHighlightRulesCache=null;
function historyHighlightRules(){
  if(!historyHighlightRulesCache) historyHighlightRulesCache=MercenairesHistoryHighlights.createHistoryHighlightRules({reference:game.referenceData});
  return historyHighlightRulesCache;
}
function historyHighlightText(c,fact){
  const copy=game.referenceData?.characterSheetCopy?.history?.events||{};
  const fill=(text,vars={})=>MercenairesRecruitDialogue.fill(text,vars,MercenairesRecruitDialogue.isFemale(c));
  if(fact.kind==="grave_wound") return fill(copy.grave_wound||"",{jours:historyPlural(fact.entry.days,"jour","jours")});
  if(fact.kind==="mission"&&fact.variant==="sanglante")
    return fill(copy.mission_sanglante||"",{n:historyPlural(fact.entry.knockouts,"adversaire abattu","adversaires abattus")});
  return historyEntryText(c,fact.entry);
}
function historyHighlights(c){
  return historyHighlightRules().highlights(c).map(fact=>({...fact,text:historyHighlightText(c,fact)})).filter(f=>f.text);
}
// Par pages (les flèches de l'onglet Bio) : la première, ses faits marquants ; les suivantes, les autres faits pesés.
function historyHighlightPages(c){
  return historyHighlightRules().pages(c).map(page=>page.map(fact=>({...fact,text:historyHighlightText(c,fact)})).filter(f=>f.text))
    .filter(page=>page.length);
}

// Ses compteurs (character-sheet-copy.json, history.counters) : [{key, label, value}], sans ceux à zéro marqués hideZero.
// day : arrêter le compte à ce jour (le Mémorial : le jour de sa mort).
function historyCounters(c,{day=null}={}){
  const copy=game.referenceData?.characterSheetCopy?.history||{};
  const history=c.history||{};
  const values={...history,days:MercenairesHistory.daysInCompany(c,day??game.campaign?.day),
    stewardDays:typeof stewardRules==="function"&&game.campaign?stewardRules().totalStewardDays(game.campaign,c):Number(history.stewardDays)||0,
    medicDays:typeof medicRules==="function"&&game.campaign?medicRules().totalMedicDays(game.campaign,c):Number(history.medicDays)||0,
    ...Object.fromEntries(MercenairesCampPosts.POSTS.map(post=>[post.key+"Days",
      typeof schoolDirectorRules==="function"&&game.campaign?schoolDirectorRules(post.key).totalDirectorDays(game.campaign,c):Number(history[post.key+"Days"])||0]))};
  return (copy.counters||[]).filter(k=>!k.hideZero||Number(values[k.key])>0).map(k=>({key:k.key,label:k.label,value:Number(values[k.key])||0}));
}
// day : arrêter le compte à ce jour (le Mémorial : le jour de sa mort).
function renderHistoryTab(c,{day=null}={}){
  const copy=game.referenceData?.characterSheetCopy?.history||{};
  const history=c.history||{};
  const counters=historyCounters(c,{day}).map(k=>`<div class="sheet-history-counter"><strong>${fmt(k.value)}</strong><small>${esc(k.label)}</small></div>`).join("");
  const entries=[...(history.log||[])].map((entry,index)=>({entry,index})).sort((a,b)=>b.entry.day-a.entry.day||b.index-a.index)
    .map(({entry})=>({entry,text:historyEntryText(c,entry)})).filter(x=>x.text);
  return `<section class="sheet-history">
    <div class="sheet-history-counters">${counters}</div>
    <section class="sheet-history-journal">
      <h4>Journal</h4>
      ${entries.length?`<ol>${entries.map(({entry,text})=>`<li><time>${esc(historyDate(entry.day))}</time><span>${esc(text)}</span></li>`).join("")}</ol>`
        :`<p class="muted">${esc(copy.empty||"")}</p>`}
    </section>
  </section>`;
}

// Onglet Magie (Idan, 2026-10-21, provisoire) : puissance magique et réserve de mana ; les trois écoles de
// prédilection ; la roue des neuf écoles, dont la surface montre les points du mercenaire et dont l'étoile
// relie chaque école à ses deux opposées (skills.json, ecoles_opposees) ; le grimoire viendra plus tard.
const SCHOOL_ICONS={
  "Feu":'<path d="M12 3c1 3 5.5 5.2 5.5 10.2a5.5 5.5 0 0 1-11 0c0-3 2-4.2 2-6.4 1.6 1 2.2 2.2 2.2 3.3 0-3 1.3-5.1 1.3-7.1z"/>',
  "Eau":'<path d="M3 9.5c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/>',
  "Foudre":'<path d="M13.5 2.5 5 13.5h6l-1 8 8.5-11h-6z"/>',
  "Vie":'<path d="M5 19c0-8 5-14 14-14 0 9-6 14-14 14z"/><path d="m5 19 8-8"/>',
  "Nécromancie":'<path d="M5 10.5a7 7 0 0 1 14 0v3l-2 2V19H7v-3.5l-2-2z"/><path d="M9.3 11.5h.01M14.7 11.5h.01" stroke-width="2.8"/><path d="M10.5 19v-2M13.5 19v-2"/>',
  "Illusion":'<path d="M12 4a8 8 0 1 0 8 8 5 5 0 1 0-5 5 2.6 2.6 0 1 0-2.6-2.6"/>',
  "Invocation":'<circle cx="12" cy="12" r="8.5"/><path d="M12 4.5 16.4 17 5.5 9.2h13L7.6 17z"/>',
  "Transmutation":'<path d="M12 4 20 18H4z"/><path d="M8 13h8"/>',
  "Télékinésie":'<circle cx="12" cy="9.5" r="3.2"/><path d="M5 20c1.6-3 4-4.5 7-4.5s5.4 1.5 7 4.5M6.5 6 4.5 4.5M17.5 6l2-1.5M12 3V1.5"/>'
};
function schoolIcon(name){
  return `<svg class="school-icon school-icon--${esc(pictoSlug(name))}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${SCHOOL_ICONS[name]||""}</svg>`;
}
function magicSchools(){
  return (game.referenceData?.skills?.rows||[]).filter(r=>r.domaine==="Magie"&&r.niveau==="Catégorie");
}
function schoolOpposites(row){
  return String(row?.ecoles_opposees||"").split(",").map(x=>x.trim()).filter(Boolean);
}
// Les oppositions forment une boucle (chaque école en a deux) : on la parcourt, puis on pose chaque école
// (n − 1) / 2 crans après la précédente ; ses deux opposées se retrouvent alors en face d'elle.
function magicWheelOrder(rows){
  const names=rows.map(r=>r.nom), n=names.length;
  const opposites=new Map(rows.map(r=>[r.nom,schoolOpposites(r)]));
  const cycle=[names[0]];
  while(cycle.length<n){
    const next=(opposites.get(cycle[cycle.length-1])||[]).find(x=>names.includes(x)&&!cycle.includes(x));
    if(!next) return names;
    cycle.push(next);
  }
  const step=Math.floor(n/2);
  const gcd=(a,b)=>b?gcd(b,a%b):a;
  if(n%2===0||gcd(step,n)!==1||!(opposites.get(cycle[n-1])||[]).includes(cycle[0])) return names;
  const order=new Array(n);
  cycle.forEach((name,k)=>{order[(k*step)%n]=name;});
  return order;
}
// valueOf : maîtrise d'une école, avec les bagues (Idan, 2026-10-24) ; sans elle, la maîtrise sauvegardée.
// Écoles où le mercenaire connaît au moins un sort (Idan, 2026-10-30 : les autres sont grisées, sinon c'est trompeur).
function knownSchools(c){
  const rows=game.referenceData?.spells?.rows||[];
  return new Set((Array.isArray(c?.spells)?c.spells:[]).map(s=>rows.find(r=>r.code===s.code||r.nom===(s.name||s.nom))?.ecole||s.school).filter(Boolean));
}
function renderMagicWheel(c,valueOf=name=>Number(c.skills?.magic?.[name])){
  const known=knownSchools(c);
  const rows=magicSchools();
  const order=magicWheelOrder(rows);
  const n=order.length;
  if(!n) return "";
  const cx=210,cy=200,R=130;
  const angle=i=>-Math.PI/2+2*Math.PI*i/n;
  const pt=(i,r)=>[cx+r*Math.cos(angle(i)),cy+r*Math.sin(angle(i))];
  const poly=pts=>pts.map(p=>p.map(v=>v.toFixed(1)).join(",")).join(" ");
  const value=name=>Math.max(0,Math.min(100,Number(valueOf(name))||0));
  const shown=name=>fmt(Math.round(Number(valueOf(name))));
  const index=new Map(order.map((name,i)=>[name,i]));
  const rings=[25,50,75,100].map(v=>`<polygon class="magic-ring${v===100?" magic-ring--outer":""}" points="${poly(order.map((_,i)=>pt(i,R*v/100)))}"/>`).join("");
  const axes=order.map((_,i)=>{const [x,y]=pt(i,R);return `<line class="magic-axis" x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/>`;}).join("");
  const seen=new Set();
  const star=rows.flatMap(r=>schoolOpposites(r).map(o=>[r.nom,o])).filter(([a,b])=>index.has(a)&&index.has(b)&&!seen.has([a,b].sort().join("|"))&&seen.add([a,b].sort().join("|")))
    .map(([a,b])=>{const [x1,y1]=pt(index.get(a),R),[x2,y2]=pt(index.get(b),R);return `<line class="magic-opposition" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>`;}).join("");
  const area=`<polygon class="magic-area" points="${poly(order.map((name,i)=>pt(i,R*value(name)/100)))}"/>`;
  const dots=order.map((name,i)=>{const [x,y]=pt(i,R*value(name)/100);return `<circle class="magic-dot school--${esc(pictoSlug(name))}${known.has(name)?"":" is-unknown"}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4"/>`;}).join("");
  const labels=order.map((name,i)=>{
    const [x,y]=pt(i,R+38);
    const row=rows.find(r=>r.nom===name);
    const tip=`${name} : ${shown(name)}. Opposée à ${schoolOpposites(row).join(" et ")}.`;
    return `<g class="magic-label school--${esc(pictoSlug(name))}${known.has(name)?"":" is-unknown"}" transform="translate(${x.toFixed(1)},${y.toFixed(1)})"><title>${esc(tip)}</title>
      <g class="magic-label-icon" transform="translate(-11,-28) scale(.92)" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${SCHOOL_ICONS[name]||""}</g>
      <text y="9" text-anchor="middle">${esc(name)}</text><text class="magic-label-value" y="24" text-anchor="middle">${shown(name)}</text></g>`;
  }).join("");
  return `<svg class="magic-wheel" viewBox="0 0 420 410" role="img" aria-label="Écoles de magie : points et oppositions">${rings}${axes}${star}${area}${dots}${labels}</svg>`;
}
function renderMagicTab(c) {
  const status=rosterStatus(c);
  // Ceinture de mana, amulette de puissance magique et bagues (Idan, 2026-10-24) : valeur avec l'équipement, en vert
  // (en rouge pour une école opposée à une bague), comme dans l'onglet Caractéristiques.
  const effects=c.stats?equipmentEffectRules().effects(c):{};
  const schoolValue=name=>effects[name]?effects[name].value:Number(c.skills?.magic?.[name]);
  const top=magicSchools().map(r=>({name:r.nom,value:schoolValue(r.nom)})).filter(x=>Number.isFinite(x.value)).sort((a,b)=>b.value-a.value).slice(0,3);
  const shift=name=>{const e=effects[name];return e?Math.sign(Math.round(e.value)-Math.round(e.base)):0;};
  const known=knownSchools(c);
  const stat=name=>{
    const row=(game.referenceData?.characterSheetCopy?.stats||[]).find(r=>r.nom===name)||{nom:name,usage:""};
    const effect=effects[name],value=effect?Math.round(effect.value):sheetStatValue(c,name);
    const shift=effect?Math.sign(value-Math.round(effect.base)):0;
    return `<div class="sheet-stat magic-stat">${statIcon(name)}<span class="sheet-stat-name" tabindex="0">${esc(name)}${statTip(row)}</span><span class="sheet-stat-value${shift<0?" is-malus":shift>0?" is-bonus":""}" tabindex="0">${fmt(value)}${statPopover(c,name,value,equipmentDetail(effect,"Total"))}</span></div>`;
  };
  // Magie en armure (Idan, 2026-11-09 : « Il faut la faire apparaître dans l'onglet Magie ») : à côté de la Puissance
  // magique et de la Réserve de mana ; à quoi elle sert au survol, la compagnie au survol de sa valeur.
  const armorSkill=game.referenceData?.characterSheetCopy?.skills_layout?.magie_en_armure;
  const armorMagic=armorSkill&&Number.isFinite(skillValue(c,"martial",armorSkill))
    ?`<div class="sheet-stat magic-stat">${statIcon(armorSkill)}<span class="sheet-stat-name" tabindex="0">${esc(armorSkill)}${statTip({nom:armorSkill,usage:skillUsage(armorSkill)})}</span>${skillValueCell(c,"martial",armorSkill)}</div>`:"";
  return `<section class="sheet-magic">
    <aside class="sheet-portrait">
      ${renderEvaluation(c)}${renderAvatar(c,{variant:"detail",kind:"full"})}
      <em class="roster-status roster-status--${status.kind}">${esc(status.label)}</em>
    </aside>
    <div class="sheet-magic-main">
      <div class="magic-stats${armorMagic?" magic-stats--3":""}">${stat("Puissance magique")}${stat("Réserve de mana")}${armorMagic}</div>
      <div class="magic-favorites">${top.map((x,i)=>`<div class="magic-favorite school--${esc(pictoSlug(x.name))}${known.has(x.name)?"":" is-unknown"}">${schoolIcon(x.name)}<span class="magic-favorite-name"><small>École n° ${i+1}</small><strong>${esc(x.name)}</strong></span><span class="sheet-stat-value${shift(x.name)<0?" is-malus":shift(x.name)>0?" is-bonus":""}" tabindex="0">${fmt(Math.round(x.value))}${comparePopover(c,Math.round(x.value),m=>sheetEquippedValue(m,x.name),equipmentDetail(effects[x.name],"Total"))}</span></div>`).join("")}</div>
      <div class="magic-bottom">
        <section class="magic-wheel-card"><h4>Écoles de magie</h4>${renderMagicWheel(c,schoolValue)}<p>Chaque école s’oppose aux deux écoles d’en face.</p></section>
        ${renderCharacterSpellbook(c)}
      </div>
    </div>
  </section>`;
}

// Icône d'un sort (Idan, 2026-10-25) : le parchemin du sort sous le cadre de son école (spells.json : icone, cadre).
function spellIconHtml(spell) {
  if (!spell?.icone && !spell?.cadre) return "";
  return `<span class="spell-icon" aria-hidden="true">`
    + `${spell.icone ? `<img src="assets/${esc(spell.icone)}" alt="" loading="lazy">` : ""}`
    + `${spell.cadre ? `<img src="assets/${esc(spell.cadre)}" alt="" loading="lazy">` : ""}</span>`;
}

// Infobulle d'un sort du grimoire (Idan, 2026-10-30 : « on doit savoir à qui il sert, combien de mana il utilise ») :
// ce qu'il fait (spells.json, description : la cible et l'action y sont), puis ses chiffres pour ce mercenaire, avec sa maîtrise et son équipement :
// mana, réussite, portée, effet, durée, zone — les mêmes que l'écran de combat (game-core/magic.js).
const SPELL_EFFECT_LABELS = {soin:"Soins", soin_de_zone:"Soins", soin_sur_duree:"Soins par tour", degats:"Dégâts", degats_zone:"Dégâts",
  degats_rebonds:"Dégâts", degats_paire:"Dégâts", degats_sans_resistance:"Dégâts", arme_elementaire:"Dégâts par coup", tempete:"Dégâts par frappe",
  transfert_pv:"PV donnés", degats_sur_duree:"Dégâts par tour", aura_de_feu:"Dégâts par tour", mur_de_flammes:"Dégâts par brûlure",
  blizzard:"Dégâts par tour", rend_mana:"Mana rendu", malediction:"Dégâts par tour", siphon_mana:"Mana volé", pacte_de_sang:"Mana regagné"};
const SPELL_MANA_EFFECTS = ["rend_mana", "siphon_mana", "pacte_de_sang"];
// Ses chiffres pour ce mercenaire, équipement compris ([{cle, label, value, texte}]) : l'infobulle du grimoire et la carte du
// sort de la fiche complète (Idan, 2026-12-08 : « sa portée et ses dégâts calculés pour le mercenaire »). texte : la valeur
// telle que la description la cite ({effet} : « 9 à 35 », sans unité).
function spellFigures(c, row) {
  const magic = typeof magicRules === "function" ? magicRules() : null;
  const unit = {character:c, activeSet:1};
  const line = (cle, label, value, texte = value) => ({cle, label, value:String(value), texte:String(texte)});
  const lines = [];
  if (row?.code && magic) {
    const range = magic.range(unit, row.code), duration = magic.duration(unit, row.code), radius = magic.zoneRadius(unit, row.code);
    const amount = SPELL_EFFECT_LABELS[row.effet] && magic.dice(row.code).count ? magic.effectRange(unit, row.code) : null;
    const bonus = row.bonus_unite ? magic.bonus(unit, row.code) : 0;
    lines.push(line("mana", "Mana", magic.manaCost(unit, row.code)), line("reussite", "Réussite", `${Math.round(magic.castChance(unit, row.code).p)} %`));
    if (range > 0) lines.push(line("portee", "Portée", `${range} case${range > 1 ? "s" : ""}`));
    if (amount) lines.push(line("effet", SPELL_EFFECT_LABELS[row.effet], `${amount.min} à ${amount.max} ${SPELL_MANA_EFFECTS.includes(row.effet) ? "mana" : "PV"}`, `${amount.min} à ${amount.max}`));
    // Désespoir, Brouillage mental : un malus sur la cible (colonne malus) ; le Brouillage retire des % de réussite.
    if (bonus > 0) lines.push(row.malus || row.effet === "nuee" ? line("bonus", "Malus", row.effet === "brouillage" ? `−${bonus} % de réussite` : row.bonus_unite === "pourcentage" ? `−${bonus} %` : `−${bonus}`)
      : line("bonus", "Bonus", row.bonus_unite === "pourcentage" ? `+${bonus} %` : `+${bonus}`));
    if (duration > 0) lines.push(line("duree", "Durée", `${duration} tour${duration > 1 ? "s" : ""}`));
    if (radius > 0) lines.push(line("zone", "Zone", `${radius} case${radius > 1 ? "s" : ""} autour`, `${radius} case${radius > 1 ? "s" : ""}`));
  }
  return lines;
}
// Les valeurs qu'une description peut citer, entre accolades (Idan, 2026-12-08 : « Invoque 1D6 loups en rouge et ne parle
// pas de 1 de plus par maîtrise… Soit, c'est fixe, soit c'est une variable qu'on fixe à l'instant où on regarde la
// fiche ») : ses chiffres (spellFigures, par leur clé), le bonus d'un sort qui en donne sans unité (Armure de feu), la
// longueur d'un mur ou d'une ligne, le nombre d'invocations (« 1D6+1 » : les dés, plus ce que sa maîtrise ajoute), le recul
// d'un déplacement forcé, la part d'un zombie relevé, l'entretien d'une invocation et sa chance de la garder chaque tour.
function spellValues(c, row) {
  const magic = typeof magicRules === "function" ? magicRules() : null;
  const values = Object.fromEntries(spellFigures(c, row).map(l => [l.cle, l.texte]));
  if (!row?.code || !magic) return values;
  const unit = {character:c, activeSet:1}, cases = n => `${n} case${n > 1 ? "s" : ""}`;
  // Le Gel : un malus sans unité (−26 en Vitesse et en Dextérité).
  if (values.bonus == null && row.bonus_base != null) { const b = magic.bonus(unit, row.code); if (b > 0) values.bonus = `${row.effet === "malus_caracteristiques" ? "−" : "+"}${b}`; }
  const length = typeof magic.zoneLength === "function" ? magic.zoneLength(unit, row.code) : 0;
  if (length > 0) values.longueur = cases(length);
  if (row.deplacement_base != null && typeof magic.forceSteps === "function") { const n = magic.forceSteps(unit, row.code); if (n > 0) values.recul = cases(n); }
  if (row.invocation_nb_des && row.invocation_de) {
    const step = Number(row.invocation_pas_maitrise) || 0, plus = step > 0 ? Math.floor(magic.mastery(unit, row.code) / step) : 0;
    values.nombre = `${row.invocation_nb_des}D${row.invocation_de}${plus ? "+" + plus : ""}`;
  }
  if (row.effet === "resurrection" && typeof magic.zombieShare === "function") values.part = `${Math.round(magic.zombieShare(unit, row.code))} %`;
  if (row.entretien_mana && typeof magic.upkeepCost === "function") {
    values.entretien = `${magic.upkeepCost(unit, row.code)} mana`;
    if (typeof magic.holdChance === "function") values.maintien = `${Math.round(magic.holdChance(unit, row.code))} %`;
  }
  return values;
}
// Sa description pour ce mercenaire : [{t} | {v, cle}] (le texte, et chaque valeur citée), et les clés citées.
function spellText(c, row, override = null) {
  const values = {...spellValues(c, row), ...override}, used = new Set(), parts = [];
  String(row?.description || "").split(/(\{[a-z_]+\})/).forEach(bout => {
    const cle = bout.match(/^\{([a-z_]+)\}$/)?.[1];
    if (cle && values[cle] != null) { parts.push({v:values[cle], cle}); used.add(cle); }
    else if (bout && parts.at(-1)?.t != null) parts.at(-1).t += bout;
    else if (bout) parts.push({t:bout});
  });
  return {parts, used};
}
// Un sort que personne ne lance encore (un manuel chez un marchand ou à l'Intendance) : sa description avec ses valeurs de
// départ, à maîtrise 0 (Idan, 2026-12-21 : « {portee}, {duree} » s'affichaient tels quels sur la carte du manuel). Son
// effet dépend de la Puissance magique du lanceur : sa formule plutôt que « 0 à 0 » (Idan, 2026-12-24 : « une formule
// simple ? On marque 3D6 × la puissance magique ou quelque chose comme ça »).
function spellEffectFormula(row) {
  const f = typeof magicRules === "function" && row?.code ? magicRules()?.effectFormula?.(row.code) : null;
  if (!f) return null;
  // « 10 % (2D6 Puissance magique) » (Idan, 2026-12-25 : « ça me semble plus joli ») ; insécable, sur une ligne.
  const percent = String(Math.round(f.perPower * 1000) / 10).replace(".", ",");
  return `${percent} % (${f.dice} Puissance magique)`.replace(/ /g, "\u00a0");
}
function spellTextBase(row) {
  const formula = spellEffectFormula(row);
  return spellText({stats:{}, skills:{}, spells:[]}, row, formula ? {effet:formula} : null).parts.map(p => p.v ?? p.t).join("");
}
function spellTip(c, row) {
  if (!row?.code) return "";
  const lines = spellFigures(c, row).map(l => `<div><dt>${esc(l.label)}</dt><dd>${esc(l.value)}</dd></div>`);
  const text = spellText(c, row).parts.map(p => esc(p.v ?? p.t)).join("");
  return `<span class="sheet-stat-tip spell-tip" role="tooltip"><strong>${esc(row.nom)}</strong><span>${esc(row.ecole)}</span>`
    + `<em>${text}</em>${lines.length ? `<dl>${lines.join("")}</dl>` : ""}</span>`;
}

// Grimoire : mercenary.spells = [{code, name, school, mastery}] (mastery : niveau du sort, 1 à 100).
function renderCharacterSpellbook(c) {
  const spells = Array.isArray(c.spells) ? c.spells : [];
  const rows = game.referenceData?.spells?.rows || [];
  return `<section class="magic-grimoire"><h4>Grimoire</h4>${spells.length
    ? `<div class="magic-spells">${spells.map(spell => {
      const row = rows.find(s => s.code === spell.code || s.nom === (spell.name || spell.nom));
      return `<div class="sheet-skill magic-spell">${spellIconHtml(row)}<span class="sheet-stat-name"${row ? ' tabindex="0"' : ""}>${esc(row?.nom || spell.name || spell.nom || "Sort")}<small>${esc(row?.ecole || spell.school || "")}</small>${spellTip(c, row)}</span><span class="sheet-stat-value">${fmt(Number(spell.mastery))}</span></div>`;
    }).join("")}</div>`
    : `<p class="muted">Aucun sort connu.</p>`}</section>`;
}

function renderSheetTab(c, tab) {
  if (tab === "stats") return renderStatsTab(c);
  if (tab === "skills") return renderSkillsTab(c);
  if (tab === "camp") return renderCampTab(c);
  if (tab === "history") return renderHistoryTab(c);
  if (tab === "equipment") return renderEquipment(c);
  if (tab === "magic") return renderMagicTab(c);
  return renderProfileTab(c);
}

// Les tags (Idan, 2026-11-22 ; doc 20 §12 : « le tagging est fait automatiquement à chaque update du mercenaire ») : les
// tests de l'atelier des tags (le Design Lab, sinon la copie du dépôt ; game-core/tag-engine.js), recalculés à chaque
// affichage sur ce que l'intendant voit de chacun (game-core/company-tags.js : son biais, gardé sur le mercenaire). Plus
// d'onglet ni de demande à l'intendant : ils s'affichent sur la fiche au survol.
function companyTagRules() {
  const reference = game.referenceData;
  if (!reference?.tagWorkshop || typeof MercenairesCompanyTags === "undefined" || typeof MercenairesTagEngine === "undefined") return null;
  if (game.companyTagRulesFor !== reference) {
    game.companyTagRules = MercenairesCompanyTags.createCompanyTags({reference, workshop: reference.tagWorkshop,
      variables: MercenairesTagEngine.createTagVariables({reference, engine: combatEngine(), gear: equipmentEffectRules(), magic: magicRules(),
        stars: starRules(), profile: profileRules()}),
      stars: starRules(), affinity: affinityRules()});
    game.companyTagRulesFor = reference;
  }
  return game.companyTagRules;
}
// La compagnie telle que l'intendant la voit : le capitaine et les mercenaires, l'intendant (le nommé, sinon Cruxor ;
// aucun : aucun tag), les étoiles de la compagnie ; view : ce qu'il voit de chacun, calculé une fois.
function companyTagContext() {
  const rules = companyTagRules(), c = game.campaign;
  if (!rules) return null;
  const members = teamCharacters();
  const steward = c && typeof stewardRules === "function" ? stewardRules().personOf(c) : null;
  const companyStars = c && typeof campaignRules === "function" ? campaignRules().companyRenownLevel(c) : 1;
  // Sa place : capitaine, lieutenant ou rien (l'aura d'officier, Commandement).
  const company = c?.company;
  const roleOf = m => company && m.id === company.captainId ? "capitaine" : (company?.lieutenantIds || []).includes(m.id) ? "lieutenant" : "";
  return {rules, members, steward, companyStars, roleOf, view: rules.company({members, steward, companyStars, roleOf})};
}
// Les tags affichés de chaque membre de la compagnie : Map membre → [{id, name, note, parent}] (hors de la compagnie : rien ; une
// copie d'un membre, comme l'aperçu du mode dieu : ceux du membre).
function mercenaryTagLists(list, ctx = companyTagContext()) {
  const out = new Map();
  if (!ctx) return out;
  for (const c of list) {
    const member = ctx.members.includes(c) ? c : ctx.members.find(m => c?.id != null && m.id === c.id);
    if (!member) { out.set(c, []); continue; }
    out.set(c, ctx.rules.tagsOf(member, ctx).affiches.map(t => ({id: t.id, name: t.nom.trim(), note: String(t.note || "").trim(),
      parent: t.parents.length ? ctx.rules.tree.nomTag(t.parents[0]).trim() : "",
      // Son type sur les fiches (Idan, 2026-11-29 ; data/reference/tag-types.json).
      type: ctx.rules.tree.typeDe ? ctx.rules.tree.typeDe(t.id, game.referenceData?.tagTypes) : "autre"})));
  }
  return out;
}
const mercenaryTagList = c => mercenaryTagLists([c]).get(c) || [];

function renderSheet() {
  const c = game.sheetCharacter;
  if (!c) return;
  const tabs = sheetTabsFor(c);
  const tab = tabs.some(([key]) => key === game.sheetTab) ? game.sheetTab : "profile";
  $("dialog-tabs").innerHTML = tabs.map(([key,label]) =>
    `<button type="button" role="tab" class="sheet-tab${key === tab ? " active" : ""}" aria-selected="${key === tab}" data-sheet-tab="${key}">${esc(label)}</button>`
  ).join("");
  $("dialog-content").innerHTML = renderSheetTab(c, tab);
  $("dialog-content").setAttribute("aria-label", tabs.find(([key]) => key === tab)[1]);
  // La fiche complète d'après la bible (full-sheet-ui.js), par-dessus : la fiche classique reste dessous, pour ses onglets.
  if (typeof renderFicheComplete === "function") renderFicheComplete(c);
}

// Ordre de passage d'une fiche à l'autre (Idan, 2026-10-24) : le capitaine, puis les mercenaires dans l'ordre
// de l'écran « Mes mercenaires ». Une fiche hors de la compagnie (candidat) n'a pas de flèches.
function sheetOrder(){
  const team=teamCharacters();
  const captain=team.find(m=>m===game.captain||m.id===game.campaign?.company.captainId);
  return [captain,...sortMercenaryRoster(team.filter(m=>m!==captain))].filter(Boolean);
}
function renderSheetNav(c){
  const order=sheetOrder(),index=order.indexOf(c);
  for(const [id,step] of [["sheet-prev",-1],["sheet-next",1]]){
    const button=$(id),target=index>=0&&order.length>1?order[(index+step+order.length)%order.length]:null;
    button.hidden=!target;
    button.dataset.sheetStep=String(step);
    button.dataset.bulle=target?(step<0?"Précédent : ":"Suivant : ")+target.name:"";
  }
}
function stepSheet(step){
  const order=sheetOrder(),index=order.indexOf(game.sheetCharacter);
  if(index<0||order.length<2) return;
  showCharacter(order[(index+step+order.length)%order.length]);
}

// Domaine du mercenaire : Combat rapproché, Distance ou Mage (domains.json) ; il évolue avec le titre
// (refreshMercenaryDomains, plus bas) et colore le cadre de combat. Les mercenaires d'avant le domaine prennent le profil de
// leur équipement de départ, qui en tenait lieu. Le picto à côté du nom, dans la fiche, est retiré (Idan, 2026-11-12 : « On
// retire l'icône arc / cac / magie à côté du nom »).
function mercenaryDomain(c) { return c?.domain || c?.equipment?.profile?.type || null; }
// Domaine évolutif (Idan, 2026-11-06 : « le statut (l'icône) évolue dans le temps », « un message dans le journal, mais on
// utilise le terme de combat rapproché ») : le titre recalculé (game-core/mercenary-profile.js, titleDomain) ; à la fin
// d'une mission, après un changement d'équipement et chaque matin au camp. Renvoie ceux qui ont changé.
const DOMAIN_SHIFT = {melee: "passe au combat rapproché", ranged: "passe au combat à distance", magic: "passe à la magie"};
function refreshMercenaryDomains(characters, {log = null} = {}) {
  const rules = profileRules();
  if (!rules?.titleDomain) return [];
  const changed = [];
  for (const c of characters || []) {
    if (!c?.stats) continue;
    const next = rules.titleDomain(rules.evaluate(c, evaluationContext(c)));
    if (!next || next === mercenaryDomain(c) || !DOMAIN_SHIFT[next]) continue;
    c.domain = next;
    changed.push(c);
    const message = c.name + " " + DOMAIN_SHIFT[next] + ".";
    if (typeof gameAction === "function") gameAction(message);
    if (log) log(message);
  }
  return changed;
}

// Renommer (Idan, 2026-11-07 : « renommer un mercenaire ou un animal librement ») : le crayon à côté du nom ouvre un
// champ ; Entrée ou un clic ailleurs valide, Échap annule. onDone(nom) ou onDone(null).
function renameButton(kind,id){
  return `<button type="button" class="rename-btn" data-rename="${esc(kind)}" data-rename-id="${esc(id)}" data-bulle="Renommer" aria-label="Renommer">✎</button>`;
}
function renameField(host,current,onDone){
  if(!host) return;
  const input=document.createElement("input");
  Object.assign(input,{type:"text",maxLength:40,value:current,className:"rename-input"});
  input.setAttribute("aria-label","Nouveau nom");
  host.replaceChildren(input);
  input.focus();
  input.select();
  let done=false;
  const finish=keep=>{ if(done) return; done=true; onDone(keep?input.value:null); };
  input.addEventListener("keydown",event=>{
    if(event.key==="Enter"){ event.preventDefault(); finish(true); }
    else if(event.key==="Escape"){ event.preventDefault(); event.stopPropagation(); finish(false); }
  });
  input.addEventListener("blur",()=>finish(true));
}
const renamable=c=>Boolean(game.campaign?.company.roster.some(m=>m===c||m.id===c?.id));
function renameSheetCharacter(){
  const c=game.sheetCharacter;
  if(!renamable(c)) return;
  renameField($("dialog-name"),c.name,name=>{
    if(name!=null&&campaignRules().renameMember(game.campaign,c.id,name).ok){ saveGame(); renderGame(); }
    showCharacter(c);
  });
}

function showCharacter(c) {
  $("dialog-name").innerHTML = esc(c.name) + (renamable(c) ? renameButton("member", c.id) : "");
  game.sheetCharacter = c;
  renderSheetNav(c);
  renderSheet();
  // Changer de fiche depuis la fiche (portraits du min et du max) : la fenêtre est déjà ouverte.
  if (!$("character-dialog").open) $("character-dialog").showModal();
}

function fillSelect(select, values, includeNone=false) {
  select.innerHTML = `${includeNone ? '<option value="">Aucune</option>' : ""}${values.map(x => `<option value="${esc(x)}">${esc(x)}</option>`).join("")}`;
}

function updateCultureSelect() {
  const people = $("captain-people").value;
  fillSelect($("captain-culture"), culturesForPeople(people));
  updateOriginSelect();
  fillSelect($("captain-ascendance"), compatibleAscendances(people), true);
}

function updateOriginSelect() {
  fillSelect($("captain-origin"), originsForCulture($("captain-culture").value));
}

function openSetup() {
  $("game-over-panel").classList.add("hidden");
  $("setup-panel").classList.remove("hidden");
  $("game-panel").classList.add("hidden");
}

function showFatal(error) {
  console.error(error);
  $("engine-audit").classList.add("audit-error");
  $("audit-status").textContent = "Erreur moteur";
  $("audit-status").classList.add("badge-warn");
  $("audit-metrics").innerHTML = `<div class="fatal-error">${esc(error.message || error)}</div>`;
}

function createGameFromSetup(){
  game.idCounter = 1;
  game.captain = createCaptainFromForm();
  // Le portrait choisi par le joueur prime sur l'attribution automatique.
  const created=typeof captainCreation!=="undefined"?captainCreation.result:null;
  const pickedAvatar=created?(game.referenceData?.avatars?.rows||[]).find(a=>a.id===created.avatar):null;
  if(pickedAvatar){
    game.captain.avatar={id:pickedAvatar.id,full:pickedAvatar.full,portrait:pickedAvatar.portrait};
    if(pickedAvatar.sex) game.captain.sex=pickedAvatar.sex;
  }
  game.campaign = null;
  game.initialSquad = createInitialSquad(game.captain);
  game.generated = [];
  startCampaign(game.captain, game.initialSquad);
  // La compagnie : son nom et son blason (création du capitaine, Idan, 2026-11-12).
  if(game.campaign&&created){
    if(created.company?.trim()) game.campaign.company.name=created.company.trim();
    if(created.blason) game.campaign.company.blason=created.blason;
  }
  saveGame();
  renderGame();
}

async function init() {
  try {
    await initializeGenerator();
    renderAudit();

    fillSelect($("captain-people"), peopleNames());
    fillSelect($("captain-alignment"), alignmentNames());
    updateCultureSelect();

    initializeMissionUi();
    initializeTavernUi();
    initializeExpeditionUi();
    initializeCampBuildingsUi();
    if(typeof initializeCanteenUi==="function") initializeCanteenUi();
    if(typeof initializeCellarUi==="function") initializeCellarUi();
    initializeSaveUi();
    initializeScreenUi();
    initializeIntroUi();

    $("new-game-btn").addEventListener("click", openIntro);
    $("cancel-setup-btn").addEventListener("click", () => $("setup-panel").classList.add("hidden"));
    $("captain-people").addEventListener("change", updateCultureSelect);
    $("captain-culture").addEventListener("change", updateOriginSelect);

    $("create-game-btn").addEventListener("click",()=>confirmOverwriteSave(createGameFromSetup));

    $("generate-merc-btn").addEventListener("click", () => {
      const c = createCharacter({captain: game.captain, role: "Candidat"});
      game.generated.unshift(c);
      renderGenerated();
    });

    // Classer par : réputation, salaire, affinité, ou une compétence (« armes:Arc » ; roster-facets-ui.js).
    $("roster-sort").addEventListener("change",event=>{
      if(event.target.value){
        rosterSortKey=event.target.value;
        if(typeof rosterResetPage==="function") rosterResetPage();
        renderMercenaryRoster();
      }
    });
    $("roster-sort-direction").addEventListener("click",()=>{
      rosterSortDescending=!rosterSortDescending;
      if(typeof rosterResetPage==="function") rosterResetPage();
      renderMercenaryRoster();
    });
    if(typeof bindRosterFacets==="function") bindRosterFacets();

    document.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-character-id]");
      if (!btn) return;
      const c = allCharacters().find(x => x.id === Number(btn.dataset.characterId));
      if (c) showCharacter(c);
    });
    // L'icône de discussion de la carte du directeur (camp-buildings-ui.js) : sa fiche complète, la bulle Discuter ouverte.
    document.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-character-talk]");
      if (!btn) return;
      const c = allCharacters().find(x => String(x.id) === btn.dataset.characterTalk);
      // La règle du bouton Discuter de sa fiche (full-sheet-ui.js, ficheParlable).
      if (!c || (typeof ficheParlable === "function" && !ficheParlable(c).ok)) return;
      showCharacter(c);
      if (typeof ficheDiscuter === "function") ficheDiscuter(c);
    });

    $("close-dialog").addEventListener("click", () => $("character-dialog").close());
    for (const id of ["sheet-prev","sheet-next"]) $(id).addEventListener("click", event => stepSheet(Number(event.currentTarget.dataset.sheetStep)));
    $("dialog-name").addEventListener("click", event => { if (event.target.closest("[data-rename='member']")) renameSheetCharacter(); });
    // Flèches du clavier : fiche précédente ou suivante, hors champ de saisie.
    $("character-dialog").addEventListener("keydown", event => {
      // (Le champ peut être dans un bloc de la fiche complète, dans sa bulle : on regarde ce qui a vraiment le clavier.)
      const target = event.composedPath?.()[0] || event.target;
      if (!["ArrowLeft","ArrowRight"].includes(event.key) || target.closest?.("input,select,textarea")) return;
      event.preventDefault();
      stepSheet(event.key === "ArrowLeft" ? -1 : 1);
    });
    $("dialog-tabs").addEventListener("click", event => {
      const btn = event.target.closest("[data-sheet-tab]");
      if (!btn) return;
      game.sheetTab = btn.dataset.sheetTab;
      renderSheet();
      $("character-dialog").scrollTop = 0;
    });
    // Fenêtre d'une catégorie de compétences (Idan, 2026-10-30) : par-dessus l'onglet ; un clic à côté ou × la ferme.
    $("dialog-content").addEventListener("click", event => {
      const host = $("sheet-skill-overlay-host");
      if (!host) return;
      const open = event.target.closest("[data-skill-open]");
      if (open && game.sheetCharacter) { host.innerHTML = skillOverlay(game.sheetCharacter, open.dataset.skillGroup, open.dataset.skillOpen); return; }
      // × ou un clic n'importe où hors de la fenêtre la ferme.
      if (host.innerHTML && (event.target.closest(".sheet-skill-close") || !event.target.closest(".sheet-skill-window"))) host.innerHTML = "";
    });
    $("dialog-content").addEventListener("keydown", event => {
      if (!["Enter"," "].includes(event.key)) return;
      const open = event.target.closest?.("[data-skill-open]");
      if (open) { event.preventDefault(); open.click(); }
    });
    // Portrait du min ou du max d'une caractéristique : on passe à sa fiche, sur le même onglet.
    $("dialog-content").addEventListener("click", event => {
      const btn = event.target.closest("[data-sheet-open]");
      if (!btn) return;
      const member = teamCharacters().find(m => String(m.id) === btn.dataset.sheetOpen);
      if (member && member !== game.sheetCharacter) showCharacter(member);
    });
    // Onglet Caractéristiques : le grand détail se place sous ou au-dessus de la ligne survolée.
    const placeStat = event => {
      const value = event.target.closest(".sheet-stats .sheet-stat-value");
      if (value && !value.contains(event.relatedTarget)) placeStatPopover(value);
    };
    $("dialog-content").addEventListener("mouseover", placeStat);
    $("dialog-content").addEventListener("focusin", placeStat);
    // Le jeu démarre sur le menu principal (accueil) ; « Nouvelle partie » ouvre la création.
  } catch (error) {
    showFatal(error);
  }
}

init();
