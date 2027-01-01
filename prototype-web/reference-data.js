"use strict";

const REFERENCE_FILES = {
  peoples: "peoples.json",
  cultures: "cultures.json",
  socialOrigins: "social-origins.json",
  alignments: "alignments.json",
  ancestries: "ancestries.json",
  ancestryCompatibility: "ancestry-compatibility.json",
  cultureOriginCompatibility: "culture-origin-compatibility.json",
  ancestryLevels: "ancestry-levels.json",
  d6Scale: "d6-generation-scale.json",
  generationMatrix: "generation-matrix.json",
  skills: "skills.json",
  characteristics: "characteristics.json",
  formulaConstants: "formula-constants.json",
  weapons: "weapons.json",
  baseArmors: "base-armors.json",
  boots: "boots.json",
  belts: "belts.json",
  amulets: "amulets.json",
  capes: "capes.json",
  gloves: "gloves.json",
  pants: "pants.json",
  rings: "rings.json",
  helmets: "helmets.json",
  enemyArchetypes: "enemy-archetypes.json",
  summonArchetypes: "summon-archetypes.json",
  terrainDecors: "terrain-decors.json",
  combatCells: "combat-cells.json",
  combatEdges: "combat-edges.json",
  terrainSkills: "terrain-skills.json",
  missionLandscapes: "mission-landscapes.json",
  mounts: "mounts.json",
  mountAvatars: "mount-avatars.json",
  animalNames: "animal-names.json",
  potions: "potions.json",
  poisons: "poisons.json",
  oneShotMissions: "one-shot-missions.json",
  dormitoryQuality: "dormitory-quality.json",
  campBuildings: "camp-buildings.json",
  roleNames: "role-names.json",
  guardContractCopy: "guard-contract-copy.json",
  requirementTags: "requirement-tags.json",
  guardContractLevels: "guard-contract-levels.json",
  buildingAdvice: "building-advice.json",
  guardContractTexts: "guard-contract-texts.json",
  guardContractPhrases: "guard-contract-phrases.json",
  campBuildingLevelTitles: "camp-building-level-titles.json",
  buildingMaps: "building-maps.json",
  parchemins: "parchemins.json",
  canteenDishes: "canteen-dishes.json",
  tavernKeeperScenes: "tavern-keeper-scenes.json",
  itemTiers: "item-tiers.json",
  equipmentSlots: "equipment-slots.json",
  startingEquipmentGeneration: "starting-equipment-generation.json",
  binaryAptitudeGrants: "binary-aptitude-grants.json",
  alignmentGeneration: "alignment-generation.json",
  peopleAffinity: "people-affinity.json",
  reputationStars: "reputation-stars.json",
  affinityPhrases: "affinity-phrases.json",
  campCalendar: "camp-calendar.json",
  equipmentSilhouetteFiles: "equipment-silhouettes.json",
  characterNames: "character-names.json",
  biographies: "biographies.json",
  captainCreationCopy: "captain-creation-copy.json",
  characterSheetCopy: "character-sheet-copy.json",
  tavernDialogue: "tavern-dialogue.json",
  equipmentDialogue: "equipment-dialogue.json",
  stewardDialogue: "steward-dialogue.json",
  medicDialogue: "medic-dialogue.json",
  schoolDirectorDialogue: "school-director-dialogue.json",
  campMastersDialogue: "camp-masters-dialogue.json",
  spellStudyDialogue: "spell-study-dialogue.json",
  armorStudyDialogue: "armor-study-dialogue.json",
  poisonStudyDialogue: "poison-study-dialogue.json",
  lumberDialogue: "lumber-dialogue.json",
  mineDialogue: "mine-dialogue.json",
  persuasionDialogue: "persuasion-dialogue.json",
  palaceDialogue: "palace-dialogue.json",
  alchemyDialogue: "alchemy-dialogue.json",
  craftDialogue: "craft-dialogue.json",
  dungeonDialogue: "dungeon-dialogue.json",
  memorial: "memorial.json",
  duelDialogue: "duel-dialogue.json",
  scoutDialogue: "scout-dialogue.json",
  historyHighlights: "history-highlights.json",
  cellarDialogue: "cellar-dialogue.json",
  desertionDialogue: "desertion-dialogue.json",
  salaryReviewDialogue: "salary-review-dialogue.json",
  socialPolicyCopy: "social-policy-copy.json",
  debtsCopy: "debts-copy.json",
  mutinyDialogue: "mutiny-dialogue.json",
  usurerDialogue: "usurer-dialogue.json",
  lieutenantDialogue: "lieutenant-dialogue.json",
  bodyguardMissions: "bodyguard-missions.json",
  merchants: "merchants.json",
  villageMerchant: "village-merchant.json",
  mercenaryProfile: "mercenary-profile.json",
  mercenaryTitles: "mercenary-titles.json",
  oldSteward: "old-steward.json",
  dayNews: "day-news.json",
  spells: "spells.json",
  domains: "domains.json",
  itemTitles: "item-titles.json",
  renamedNames: "renamed-names.json",
  cultureColors: "culture-colors.json",
  cultureKits: "culture-kits.json",
  ficheComplete: "fiche-complete.json",
  tagWorkshop: "tag-workshop.json",
  tagConsolation: "tag-consolation.json",
  tagTypes: "tag-types.json",
  combatStates: "combat-states.json"
};

// La version de la mise en ligne (scripts/build-site.sh : « reference-data.js?v=<commit> ») : les données la portent
// aussi, sinon le cache des navigateurs (7 jours) garde les anciennes après une mise en ligne (Idan, 2026-12-29 : la
// ligne « Apprivoiser » de la Grange n'apparaissait pas). En local, sans version : rien ne change.
const DATA_VERSION = typeof document !== "undefined" && document.currentScript?.src
  ? new URL(document.currentScript.src).searchParams.get("v") || "" : "";

async function loadReferenceData(base = "/data/") {
  const entries = await Promise.all(Object.entries(REFERENCE_FILES).map(async ([key, file]) => {
    const response = await fetch(base + file + (DATA_VERSION ? "?v=" + DATA_VERSION : ""));
    if (!response.ok) throw new Error(`Impossible de charger ${file} (${response.status})`);
    return [key, await response.json()];
  }));
  const data = Object.fromEntries(entries);
  const montures = loadMountAvatarCatalog(data);
  const ennemis = loadEnemyAvatarCatalog(data);
  [data.avatars, data.equipmentSilhouettes, data.tagWorkshop, data.cultureColors] = await Promise.all([loadAvatarCatalog(data, base),
    loadSilhouetteCatalog(data), loadTagWorkshop(data.tagWorkshop), loadCultureColors(data.cultureColors)]);
  data.mountAvatars = await montures;
  data.enemyAvatars = await ennemis;
  return data;
}

// Avatars des ennemis (Idan, 2026-12-25 : « On peut les intégrer comme les PNG equipement ? Je mets tout sur Hostinger
// et tu fais ta tambouille ? ») : déposés dans media/Avatars_Ennemis, indexés par api/ennemis.php, rangés par ligne et
// par tier (buildEnemyAvatarCatalog). Sans index (serveur local sans PHP) : aucun, les pions ennemis gardent leurs
// initiales.
async function loadEnemyAvatarCatalog(reference) {
  const catalog = globalThis.MercenairesAvatarCatalog, none = { rows: [], warnings: [] };
  try {
    let index = null;
    for (let i = 0; i <= AVATAR_INDEX_RETRIES && (!index || index.complete === false); i++) {
      const response = await fetch("/api/ennemis.php", { cache: "no-cache" });
      if (!response.ok || !/json/i.test(response.headers.get("content-type") || "")) return none;
      index = await response.json();
    }
    const built = catalog.buildEnemyAvatarCatalog(index.files || [], reference,
      { baseUrl: catalog.fileUrl("/", index.base || "media/Avatars_Ennemis") });
    if (built.warnings.length) console.warn("Avatars des ennemis Hostinger :", built.warnings);
    return built;
  } catch {
    return none;
  }
}

// Avatars des montures (Idan, 2026-12-22 : « comme les avatars de mercenaires, un dossier sur le FTP dans lequel le jeu
// va piocher un truc dispo ») : déposés sur Hostinger dans media/Avatars_Montures, indexés par api/montures.php, réunis
// à ceux de Git (mount-avatars.json) ; à identifiant égal, Hostinger l'emporte. Sans index (serveur local sans PHP) :
// ceux de Git seuls ; un type sans avatar garde le cadre provisoire de la fiche.
async function loadMountAvatarCatalog(reference) {
  const catalog = globalThis.MercenairesAvatarCatalog, git = reference.mountAvatars || { rows: [] };
  try {
    let index = null;
    for (let i = 0; i <= AVATAR_INDEX_RETRIES && (!index || index.complete === false); i++) {
      const response = await fetch("/api/montures.php", { cache: "no-cache" });
      if (!response.ok || !/json/i.test(response.headers.get("content-type") || "")) return git;
      index = await response.json();
    }
    const built = catalog.buildMountAvatarCatalog(index.files || [], reference,
      { baseUrl: catalog.fileUrl("/", index.base || "media/Avatars_Montures") });
    if (built.warnings.length) console.warn("Avatars des montures Hostinger :", built.warnings);
    const deGit = new Map((git.rows || []).map(r => [r.code, r.avatars || []]));
    const rows = built.rows.map(r => ({ code: r.code, avatars: catalog.mergeCatalogs(deGit.get(r.code), r.avatars) }));
    return { ...git, row_count: rows.length, rows, warnings: built.warnings };
  } catch {
    return git;
  }
}

// L'atelier des tags en direct (Idan, 2026-11-22 : « je veux que le jeu lise les datas de l'atelier ») : la dernière version
// enregistrée dans le Design Lab (design/atelier/ → media/atelier/actuel.json ; doc 20 §12). Sans elle (serveur local,
// tests, réseau), la copie du dépôt (data/reference/tag-workshop.json).
async function loadTagWorkshop(workshop) {
  try {
    const response = await fetch("/media/atelier/actuel.json?t=" + Date.now(), { cache: "no-store" });
    if (!response.ok || !/json/i.test(response.headers.get("content-type") || "")) return workshop;
    const live = await response.json();
    const doc = live?.doc;
    return doc && Array.isArray(doc.tags) && Array.isArray(doc.tests) ? { ...doc, version: live.version, date: live.date } : workshop;
  } catch {
    return workshop;
  }
}

// Les couleurs des cultures réglées dans la Design Lab (Idan, 2026-12-26 : Charte → Couleurs des cultures,
// design/api/couleurs.php → media/couleurs-cultures/actuel.json) : elles priment sur celles du dépôt
// (data/reference/culture-colors.json), culture par culture. Avec elles, le style du HUD de la culture (row.hud :
// sombre, doré, ou personnalisé avec ses trois couleurs ; screen-ui.js, applyHudBar). Sans elles (serveur local,
// tests, réseau), celles du dépôt.
const CULTURE_HEX = /^#[0-9a-f]{6}$/i;
function cultureHudSetting(value) {
  if (!value || !["sombre", "dore", "perso"].includes(value.style)) return null;
  if (value.style !== "perso") return { style: value.style };
  const colors = ["texte", "fond", "chiffres"].map(key => value[key]);
  return colors.every(hex => typeof hex === "string" && CULTURE_HEX.test(hex))
    ? { style: "perso", texte: colors[0].toLowerCase(), fond: colors[1].toLowerCase(), chiffres: colors[2].toLowerCase() } : null;
}
// Et le réglage de son cuir (row.cuir : taille, voile ; culture-cuirs.js, la recette de tous les cuirs de la culture).
function mergeCultureColors(table, live) {
  const object = value => value && typeof value === "object" && !Array.isArray(value) ? value : null;
  const couleurs = object(live?.couleurs), huds = object(live?.hud), cuirs = object(live?.cuirs);
  if (!table || !Array.isArray(table.rows) || (!couleurs && !huds && !cuirs)) return table;
  const propre = typeof CultureCuirs !== "undefined" ? CultureCuirs.propre : () => null;
  const rows = table.rows.map(row => {
    const hex = couleurs?.[row.cle], hud = cultureHudSetting(huds?.[row.cle]), cuir = propre(cuirs?.[row.cle]);
    const next = typeof hex === "string" && CULTURE_HEX.test(hex) ? { ...row, couleur: hex.toLowerCase(), couleur_depot: row.couleur } : row;
    return { ...next, ...(hud ? { hud } : {}), ...(cuir ? { cuir } : {}) };
  });
  return { ...table, rows, reglage: { version: live.version, date: live.date } };
}
async function loadCultureColors(table) {
  try {
    const response = await fetch("/media/couleurs-cultures/actuel.json?t=" + Date.now(), { cache: "no-store" });
    if (!response.ok || !/json/i.test(response.headers.get("content-type") || "")) return table;
    return mergeCultureColors(table, await response.json());
  } catch {
    return table;
  }
}

// Silhouettes d'équipement (Idan, 2026-10-21) : déposées sur Hostinger dans media/Avatars_Equipements,
// indexées par api/silhouettes.php. Sans index (serveur local sans PHP), la fiche garde son mannequin.
async function loadSilhouetteCatalog(reference) {
  const catalog = globalThis.MercenairesAvatarCatalog;
  try {
    const response = await fetch("/api/silhouettes.php", { cache: "no-cache" });
    if (!response.ok || !/json/i.test(response.headers.get("content-type") || "")) return { rows: [], warnings: [] };
    const hosted = await response.json();
    const built = catalog.buildSilhouetteCatalog(hosted.files || [], reference, { baseUrl: catalog.fileUrl("/", hosted.base || "media/Avatars_Equipements") });
    if (built.warnings.length) console.warn("Silhouettes Hostinger :", built.warnings);
    return built;
  } catch {
    return { rows: [], warnings: [] };
  }
}

// Avatars : ceux de Git (data/avatars.json) et ceux qu'Idan dépose sur Hostinger (media/avatars/,
// indexés par api/avatars.php). À identifiant égal, Hostinger l'emporte. Si l'un des deux manque
// (serveur local sans PHP, dossier vide…), on fait avec l'autre ; sans aucun, portraits génériques.
const AVATAR_INDEX_RETRIES = 5;
async function loadAvatarCatalog(reference, base = "/data/") {
  const catalog = globalThis.MercenairesAvatarCatalog;
  const fetchJson = async url => {
    try {
      const response = await fetch(url, { cache: "no-cache" });
      if (!response.ok || !/json/i.test(response.headers.get("content-type") || "")) return null;
      return await response.json();
    } catch {
      return null;
    }
  };
  // api/avatars.php lit les nouvelles images quelques secondes par appel (« complete »: false tant qu'il en reste) : on le
  // redemande jusqu'à ce que l'index soit complet, quelques fois au plus (Idan, 2026-11-03 : « ça lit pas tout »).
  const readIndex = async () => {
    let index = await fetchJson("/api/avatars.php");
    for (let i = 0; index && index.complete === false && i < AVATAR_INDEX_RETRIES; i++) index = await fetchJson("/api/avatars.php");
    return index;
  };
  const [git, hosted] = await Promise.all([fetchJson(base + "avatars.json"), readIndex()]);
  const baseUrl = catalog.fileUrl("/", hosted?.base || "media/avatars");
  const media = hosted && Array.isArray(hosted.files) ? catalog.buildAvatarCatalog(hosted.files, reference, { baseUrl }) : { rows: [], warnings: [] };
  if (media.warnings.length) console.warn("Avatars Hostinger :", media.warnings);
  const rows = catalog.mergeCatalogs(git?.rows || [], media.rows);
  return { row_count: rows.length, rows, warnings: media.warnings, complete: hosted ? hosted.complete !== false : true,
    sources: { git: git?.rows?.length || 0, hostinger: media.rows.length } };
}
