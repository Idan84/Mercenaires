"use strict";

(function(root, factory) {
  const node = typeof module !== "undefined" && module.exports;
  // Les emplacements de gemme, tirés à la création d'un objet (gems.js ; Idan, 2026-12-24).
  const gems = node ? require("./gems.js") : root.MercenairesGems;
  const api = factory(gems);
  if (node) module.exports = api;
  root.MercenairesCore = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function(Gems) {
  const CORE_STAT_FAMILY = "Caractéristique";
  const RESISTANCE_FAMILY = "Résistance";

  function normalizeKey(value) {
    return String(value ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/’/g, "'")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "");
  }

  function sum(values) {
    return values.reduce((a, b) => a + b, 0);
  }

  function maxNumeric(values, fallback = 0) {
    const nums = values.filter(Number.isFinite);
    return nums.length ? Math.max(...nums) : fallback;
  }

  // options.affinity (facultatif) : createAffinityRules(...) de game-core/affinity.js, pour le facteur
  // d'affinité du salaire demandé ; sans lui, le facteur vaut 1.
  // options.titleDomain (facultatif) : character → le domaine que dit son titre (mercenary-profile.js, titleDomain après
  // evaluate), ou null ; sans lui, le domaine reste celui tiré.
  function createGenerator(reference, options = {}) {
    const random = options.random || Math.random;
    // Gemmes magiques : les emplacements d'un objet à tier, tirés à sa création (« Aléatoire à la création d'un
    // équipement » ; Idan, 2026-12-24), et de nouveau quand on lui donne un autre tier (coffre, marchand).
    // Leur hasard est à part (options.gemRandom) : ils ne décalent pas les autres tirages. Dans le jeu, Math.random ; avec
    // un hasard fixé (tests, scripts), un hasard fixé lui aussi.
    const gemRandom = options.gemRandom || (options.random ? Gems?.seededRandom?.(1) : null) || Math.random;
    const gemRules = Gems?.createGemRules ? Gems.createGemRules({reference, random:gemRandom}) : null;
    const withGemSlots = item => gemRules ? gemRules.withSlots(item) : item;
    const nameGenerator = options.nameGenerator || ((people, id) => `${people || "Mercenaire"} ${id || ""}`.trim());

    const rows = {};
    for (const [name, payload] of Object.entries(reference)) rows[name] = payload?.rows || [];

    const peopleRows = rows.peoples || [];
    const cultureRows = rows.cultures || [];
    const originRows = rows.socialOrigins || [];
    const alignmentRows = rows.alignments || [];
    const ancestryRows = rows.ancestries || [];
    const ancestryCompatRows = rows.ancestryCompatibility || [];
    const cultureOriginRows = rows.cultureOriginCompatibility || [];
    const ancestryLevelRows = rows.ancestryLevels || [];
    const d6Rows = rows.d6Scale || [];
    const matrixRows = rows.generationMatrix || [];
    const skillRows = rows.skills || [];
    const characteristicRows = rows.characteristics || [];
    const formulaConstantRows = rows.formulaConstants || [];
    const weaponRows = rows.weapons || [];
    const baseArmorRows = rows.baseArmors || [];
    const bootsRows = rows.boots || [];
    const beltRows = rows.belts || [];
    const amuletRows = rows.amulets || [];
    const capeRows = rows.capes || [];
    const gloveRows = rows.gloves || [];
    const pantsRows = rows.pants || [];
    const ringRows = rows.rings || [];
    const helmetRows = rows.helmets || [];
    const potionRows = rows.potions || [];
    const spellRows = rows.spells || [];
    const mountRows = rows.mounts || [];
    const itemQualityRows = rows.itemQualities || [];
    const equipmentSlotRows = rows.equipmentSlots || [];
    const binaryAptitudeRows = rows.binaryAptitudeGrants || [];
    const domainRows = rows.domains || [];
    // Les trois domaines du mercenaire (doc 02), dans l'ordre de domains.json et du profil d'équipement.
    const DOMAIN_CODES = ["melee", "ranged", "magic"];
    const alignmentGeneration = reference.alignmentGeneration || {};
    const startingEquipmentGeneration = reference.startingEquipmentGeneration || {};

    const peopleByName = new Map(peopleRows.map(r => [r.nom, r]));
    const cultureByName = new Map(cultureRows.map(r => [r.nom, r]));
    const magicSchoolNames = skillRows.filter(r => r.domaine === "Magie" && r.niveau === "Catégorie").map(r => r.nom);
    const skillByName = new Map(skillRows.map(r => [r.nom, r]));
    // Compétence tirée pour un mercenaire (skills.json, colonne mercenaire ; Idan, 2026-11-02) : Armes naturelles reste
    // aux créatures, Combat à mains nues est désactivé pour l'instant.
    const mercenarySkill = name => skillByName.has(name) && skillByName.get(name).mercenaire !== false;
    const charByName = new Map(characteristicRows.map(r => [r.nom, r]));
    const matrixByTarget = new Map(matrixRows.map(r => [r.cible, r]));
    const constants = new Map(formulaConstantRows.map(r => [r.code, Number(r.valeur)]));
    const weaponByName = new Map(weaponRows.map(r => [r.nom, r]));
    const itemQualityByCode = new Map(itemQualityRows.map(r => [r.code, r]));

    const childrenByParent = new Map();
    for (const skill of skillRows) {
      if (!skill.parent) continue;
      if (!childrenByParent.has(skill.parent)) childrenByParent.set(skill.parent, []);
      childrenByParent.get(skill.parent).push(skill);
    }

    const ancestryLevels = [...ancestryLevelRows]
      .sort((a, b) => Number(a.multiplicateur_d_effet) - Number(b.multiplicateur_d_effet))
      .map((row, i) => ({...row, level: i + 1}));

    const standardD6 = new Map(d6Rows.map(r => [Number(r.intensite), Number(r.standard_nombre_de_d6)]));
    const ancestryD6 = new Map(
      d6Rows.map(r => [Number(r.intensite), {
        1: Number(r.ascendance_niveau_1_d6),
        2: Number(r.ascendance_niveau_2_d6),
        3: Number(r.ascendance_niveau_3_d6)
      }])
    );

    const fundamentalStats = characteristicRows
      .filter(r => r.genere_a_la_creation === true && r.famille === CORE_STAT_FAMILY && r.type_de_valeur === "Numérique")
      .sort((a,b) => (a.ordre ?? 999) - (b.ordre ?? 999));

    const PHYSICAL_GROUP = "Résistance physique";
    const PHYSICAL_RESISTANCES = ["Résistance au tranchant", "Résistance au perforant", "Résistance au contondant"];
    const resistances = characteristicRows
      .filter(r => r.genere_a_la_creation === true && r.famille === RESISTANCE_FAMILY && r.type_de_valeur === "Numérique")
      .sort((a,b) => (a.ordre ?? 999) - (b.ordre ?? 999));

    const cosmeticFields = characteristicRows
      .filter(r => r.genere_a_la_creation === true && r.famille === "Cosmétique")
      .map(r => r.nom);

    function roll(sides) {
      return Math.floor(random() * sides) + 1;
    }

    function rollDice(count, sides) {
      let total = 0;
      for (let i = 0; i < count; i++) total += roll(sides);
      return total;
    }

    function randomBetween(min, max) {
      return min + (max - min) * random();
    }

    function weightedChoice(entries) {
      const valid = entries.filter(e => Number(e.weight) > 0);
      if (!valid.length) throw new Error("Weighted choice without positive weights");
      const total = sum(valid.map(e => Number(e.weight)));
      let cursor = random() * total;
      for (const entry of valid) {
        cursor -= Number(entry.weight);
        if (cursor <= 0) return entry.value;
      }
      return valid[valid.length - 1].value;
    }

    function randomChoice(values) {
      if (!values.length) throw new Error("Random choice from empty list");
      return values[Math.floor(random() * values.length)];
    }

    function constant(code, fallback) {
      const value = constants.get(code);
      return Number.isFinite(value) ? value : fallback;
    }
    // Échelle des écoles de magie à la génération (Idan, 2026-11-05 : « Division par deux »).
    const schoolScale = constant("generation.magic.school_scale", 0.5);
    // Compétences non pratiquées (Idan, 2026-11-06 : « que ce soit pour les armes ou la magie, je te propose qu'on passe à 1
    // ceux qui ont 20 ou moins » ; catégories et styles aussi ; en fin de génération, après le domaine) : une arme précise,
    // une catégorie d'arme, un style ou une école à 20 ou moins passe à 1 ; un sort ne se tire pas dans une telle école.
    const unpracticedMax = constant("generation.skills.unpracticed_max", 20);
    const unpracticedValue = constant("generation.skills.unpracticed_value", 1);
    // Une catégorie d'armes non pratiquée vaut 0 (Idan, 2026-11-23 : « Fais passer les armes à 1 ») : sur la fiche, une arme
    // montre arme + catégorie, et une arme jamais pratiquée y vaut 1 + 0 = 1.
    const unpracticedCategoryValue = constant("generation.skills.unpracticed_category_value", 0);

    function culturesForPeople(people) {
      return cultureRows
        .filter(r => String(r.peuples || "").split(",").map(x => x.trim()).includes(people))
        .map(r => r.nom);
    }

    function originsForCulture(culture) {
      return cultureOriginRows
        .filter(r => r.culture === culture && r.possible === true && r.origine_sociale)
        .map(r => r.origine_sociale);
    }

    function compatibleAncestries(people) {
      return ancestryCompatRows
        .filter(r => r.peuple === people && r.possible === true && r.ascendance)
        .map(r => ({name: r.ascendance, weight: Number(r.poids_relatif) || 1}));
    }

    function isAncestryCompatible(people, ancestry) {
      return compatibleAncestries(people).some(x => x.name === ancestry);
    }

    function isCultureCompatible(people, culture) {
      return culturesForPeople(people).includes(culture);
    }

    function isOriginCompatible(culture, origin) {
      return originsForCulture(culture).includes(origin);
    }

    function alignmentPosition(name) {
      const grid = alignmentGeneration.grid || [];
      for (let row = 0; row < grid.length; row++) {
        const col = (grid[row] || []).indexOf(name);
        if (col >= 0) return {row, col};
      }
      return null;
    }

    function adjacentAlignments(name) {
      const position = alignmentPosition(name);
      const grid = alignmentGeneration.grid || [];
      if (!position) return [];
      const result = [];
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const row = grid[position.row + dr];
          const value = row?.[position.col + dc];
          if (value) result.push(value);
        }
      }
      return result;
    }

    function applyCaptainAlignmentInfluence(entries, captain) {
      if (!captain?.alignment) return entries;

      const bonus = constant("generation.captain.alignment_bonus_pp", 15) / 100;
      if (!(bonus > 0)) return entries;

      const captainEntry = entries.find(entry => entry.name === captain.alignment);
      if (!captainEntry) return entries;

      const current = Number(captainEntry.probability) || 0;
      const target = Math.min(1, current + bonus);
      const otherTotal = 1 - current;
      if (otherTotal <= 0) return entries;

      const scale = (1 - target) / otherTotal;
      return entries.map(entry => {
        const baseProbability = Number(entry.probability) || 0;
        const probability = entry.name === captain.alignment ? target : baseProbability * scale;
        return {...entry, baseProbability, probability, captainDelta: probability - baseProbability};
      });
    }

    function alignmentDistributionForPeople(people, culture = null, captain = null) {
      const cultureOverride = culture ? alignmentGeneration.culture_overrides?.[culture] : null;
      const principal = cultureOverride || peopleByName.get(people)?.alignement_principal;
      const all = alignmentRows.map(r => r.nom);
      if (!principal || !all.includes(principal)) {
        const fallback = all.map(name => ({name, probability: all.length ? 1 / all.length : 0, bucket:"fallback"}));
        return applyCaptainAlignmentInfluence(fallback, captain);
      }

      const distribution = alignmentGeneration.distribution || {};
      const principalProbability = Number(distribution.principal) || 0.4;
      const nearbyTotal = Number(distribution.nearby_total) || 0.45;
      const distantTotal = Number(distribution.distant_total) || 0.15;
      const nearby = adjacentAlignments(principal).filter(name => name !== principal);
      const nearbySet = new Set(nearby);
      const distant = all.filter(name => name !== principal && !nearbySet.has(name));

      const entries = [{name: principal, probability: principalProbability, bucket:"principal"}];

      if (distant.length === 0) {
        const remaining = 1 - principalProbability;
        for (const name of nearby) entries.push({name, probability: nearby.length ? remaining / nearby.length : 0, bucket:"nearby"});
        return applyCaptainAlignmentInfluence(entries, captain);
      }

      for (const name of nearby) entries.push({name, probability: nearby.length ? nearbyTotal / nearby.length : 0, bucket:"nearby"});
      for (const name of distant) entries.push({name, probability: distant.length ? distantTotal / distant.length : 0, bucket:"distant"});

      return applyCaptainAlignmentInfluence(entries, captain);
    }

    function chooseAlignment(people, culture = null, captain = null) {
      const distribution = alignmentDistributionForPeople(people, culture, captain);
      return weightedChoice(distribution.map(entry => ({value: entry.name, weight: entry.probability})));
    }
    function rollAncestryLevel() {
      const selected = weightedChoice(ancestryLevels.map(r => ({value: r, weight: Number(r.probabilite_de_base) || 0})));
      return {level: selected.level, name: selected.nom, multiplier: selected.multiplicateur_d_effet};
    }

    function modifierDiceCount(intensity, kind, ancestryLevel = 1) {
      const n = Math.abs(Number(intensity) || 0);
      if (!n) return 0;
      if (kind === "ascendance") return ancestryD6.get(n)?.[ancestryLevel] || 0;
      return standardD6.get(n) || 0;
    }

    function identitySources(identity) {
      const result = [
        {name: identity.people, kind: "people"},
      ];
      if (identity.ascendance) {
        result.push({name: identity.ascendance, kind: "ascendance", ancestryLevel: identity.ascendanceLevel});
      }
      result.push(
        {name: identity.culture, kind: "culture"},
        {name: identity.origin, kind: "origin"}
      );
      return result.filter(x => x.name);
    }

    function matrixContributions(target, identity) {
      const row = matrixByTarget.get(target);
      if (!row) return [];
      return identitySources(identity).map(source => {
        const intensity = Number(row[normalizeKey(source.name)]) || 0;
        return {...source, intensity};
      }).filter(x => x.intensity !== 0);
    }

    function rollContribution(contribution) {
      const count = modifierDiceCount(contribution.intensity, contribution.kind, contribution.ancestryLevel);
      const rolled = count ? rollDice(count, 6) : 0;
      return {
        ...contribution,
        dice: count ? `${count}D6` : "0D6",
        roll: rolled,
        delta: Math.sign(contribution.intensity) * rolled
      };
    }

    function hasPositiveGenerationModifier(skillName, identity) {
      let current = skillName;
      const visited = new Set();
      while (current && !visited.has(current)) {
        visited.add(current);
        if (matrixContributions(current, identity).some(x => x.intensity > 0)) return true;
        current = skillByName.get(current)?.parent || null;
      }
      return false;
    }

    function generateBaseCharacteristics(trace) {
      const stats = {};
      for (const row of fundamentalStats) {
        const dice = rollDice(3, 20);
        const value = 20 + dice;
        stats[row.nom] = value;
        trace.characteristics[row.nom] = {base: value, baseFormula: "20 + 3D20", contributions: [], final: value};
      }
      const resistanceValues = {};
      // Les trois résistances physiques (Idan, 2026-12-24 : elles remplacent la Résistance physique) partent d'un seul jet.
      let physicalRoll = null;
      for (const row of resistances) {
        const physical = PHYSICAL_RESISTANCES.includes(row.nom);
        const value = physical && physicalRoll !== null ? physicalRoll : roll(6);
        if (physical) physicalRoll = value;
        resistanceValues[row.nom] = value;
        trace.resistances[row.nom] = {base: value, baseFormula: "1D6", contributions: [], final: value};
      }
      return {stats, resistances: resistanceValues};
    }

    function applyIdentityStatModifiers(character, identity, trace) {
      for (const row of matrixRows) {
        if (!["Caractéristique", "Résistance"].includes(row.type)) continue;
        const bucket = row.type === "Caractéristique" ? character.stats : character.resistances;
        const traceBucket = row.type === "Caractéristique" ? trace.characteristics : trace.resistances;
        // « Résistance physique » : le groupe des trois résistances physiques, un seul tirage pour les trois.
        const targets = row.cible === PHYSICAL_GROUP ? PHYSICAL_RESISTANCES : [row.cible];
        if (!targets.every(name => name in bucket)) continue;
        const contributions = matrixContributions(row.cible, identity).map(rollContribution);
        if (!contributions.length) continue;
        for (const name of targets) {
          bucket[name] += sum(contributions.map(x => x.delta));
          const minimum = Number(charByName.get(name)?.minimum);
          if (Number.isFinite(minimum)) bucket[name] = Math.max(minimum, bucket[name]);
          traceBucket[name].contributions.push(...contributions);
          traceBucket[name].final = bucket[name];
        }
      }
      for (const [name, t] of Object.entries(trace.characteristics)) t.final = character.stats[name];
      for (const [name, t] of Object.entries(trace.resistances)) t.final = character.resistances[name];
    }

    // Cultures sans école de magie (12-magic.md ; Idan, 2026-10-25) : elles n'ont que deux tirages de sorts ; en
    // compensation, +1D6 à une caractéristique (cultures.json, compensation_sans_ecole : Courage pour les nains des
    // montagnes et les nains esclaves, Force pour les ogres des cités humaines et des montagnes).
    function applyNoSchoolCompensation(character, trace) {
      const stat = cultureByName.get(character.culture)?.compensation_sans_ecole;
      if (!stat || !(stat in character.stats)) return;
      const count = constant("generation.spells.no_school_bonus_d6", 1);
      const rolled = rollDice(count, 6);
      character.stats[stat] += rolled;
      const statTrace = trace.characteristics[stat];
      if (!statTrace) return;
      statTrace.contributions.push({name: character.culture + " (sans école de magie)", kind: "culture", intensity: 1, dice: `${count}D6`, roll: rolled, delta: rolled});
      statTrace.final = character.stats[stat];
    }

    // Sorts connus à la création (12-magic.md ; Idan, 2026-10-25), capitaine compris : trois tirages, dans l'ordre l'école
    // de la culture (cultures.json, ecole_magie ; pas de tirage pour une culture sans école), la meilleure école, la
    // deuxième meilleure. Chance = min(75, École × Intelligence / 150) %, × 1,1 pour un deuxième sort, × 1,3 pour un
    // troisième. Le sort est tiré au hasard parmi ceux de l'école qu'il ne connaît pas encore (rien si l'école n'en a pas
    // ou plus : deux sorts d'une même école sont possibles, jamais deux fois le même) ; il démarre au niveau 1.
    function drawStartingSpells(character) {
      const known = [];
      const draws = [];
      if (!spellRows.length) return {known, draws};
      const values = character.skills.magic || {};
      const level = school => Number(values[school]) || 0;
      const ranked = [...magicSchoolNames].sort((a, b) => level(b) - level(a));
      const intelligence = Number(character.stats.Intelligence) || 0;
      const multipliers = [1, constant("generation.spells.second_spell_multiplier", 1.1), constant("generation.spells.third_spell_multiplier", 1.3)];
      const steps = [["culture", cultureByName.get(character.culture)?.ecole_magie || null], ["best", ranked[0]], ["second", ranked[1]]];
      for (const [source, school] of steps) {
        if (!school) continue;
        const base = level(school) <= unpracticedMax ? 0
          : Math.min(constant("generation.spells.chance_max", 75), level(school) * intelligence / constant("generation.spells.chance_divisor", 75));
        const chance = base * multipliers[Math.min(known.length, multipliers.length - 1)];
        const available = spellRows.filter(spell => spell.ecole === school && !known.some(k => k.code === spell.code));
        const draw = {source, school, chance, roll: null, spell: null};
        if (available.length) {
          draw.roll = random() * 100;
          if (draw.roll < chance) {
            const spell = available[Math.floor(random() * available.length)];
            known.push({code: spell.code, name: spell.nom, school, mastery: constant("generation.spells.starting_level", 1)});
            draw.spell = spell.code;
          }
        }
        draws.push(draw);
      }
      return {known, draws};
    }

    // Rattrapage du mage (Idan, 2026-11-01 : « Un profil mage sans sort, c'est quand même problématique… Qu'il connaisse
    // au moins un sort de sa meilleure école ») : un Mage qui n'a rien tiré apprend un sort au hasard dans sa meilleure
    // école, une fois le domaine accentué.
    // Armes précises, catégories d'armes, styles et écoles à unpracticedMax ou moins → unpracticedValue (Idan, 2026-11-06),
    // 0 compris (« On remonte les 0 à 1 ») : un malus de peuple, de culture ou de domaine ne descend plus sous 1. Sauf les
    // catégories d'armes → unpracticedCategoryValue (0, Idan, 2026-11-23) ; Boucliers est un style et reste à 1.
    const martialStyles = ["Combat à une main", "Combat à deux mains", "Combat à deux armes", "Boucliers"];
    const weaponCategoryNames = new Set(weaponRows.map(w => skillByName.get(w.nom)?.parent).filter(c => c && !martialStyles.includes(c)));
    const unpracticedMartial = new Set([
      ...weaponRows.map(w => w.nom),
      ...weaponCategoryNames,
      ...martialStyles
    ]);
    function clearUnpracticedSkills(character, trace) {
      const cleared = [];
      const clear = (group, name) => {
        const values = character.skills[group];
        const before = values?.[name];
        const target = group === "martial" && weaponCategoryNames.has(name) ? unpracticedCategoryValue : unpracticedValue;
        if (!Number.isFinite(before) || before === target || before > unpracticedMax) return;
        values[name] = target;
        cleared.push(name);
        const entry = trace.skills[name];
        if (entry) { entry.contributions.push({name: "Non pratiquée (20 ou moins)", kind: "unpracticed", delta: target - before}); entry.final = target; }
      };
      for (const name of unpracticedMartial) clear("martial", name);
      for (const name of magicSchoolNames) clear("magic", name);
      return cleared;
    }

    // Choix du capitaine dans l'assistant de création (Idan, 2026-11-12 : « on laisse un tout petit peu plus de choix au
    // joueur… on peut se retrouver à jouer un healer alors qu'on est un bourrin ») :
    // - arme favorite : +3D6 dans l'arme, +2D6 dans sa famille ;
    // - tenue : les ports d'armure qu'il souhaite (0 aucun, 1 légère, 2 + intermédiaire, 3 + lourde) ;
    // - esprit : +2D6 dans l'école choisie ; « Franchement aucune ! » : les points de ses écoles (au-dessus de la valeur
    //   « non pratiquée ») sont répartis au hasard, point par point, dans ses caractéristiques non magiques, et il perd
    //   ses sorts ;
    // - caractère : +2D6 dans la caractéristique.
    // Appliqués une fois le profil tiré (après la remise à 1 des compétences non pratiquées, pour que le gain se voie) et
    // avant les valeurs dérivées (PV, réputation, équipement, salaire).
    const ARMOR_PORT_TYPES = ["légère", "intermédiaire", "lourde"];
    const MAGIC_STATS = new Set(["Puissance magique", "Réserve de mana"]);
    function applyCaptainChoices(character, choices, trace) {
      const applied = {};
      const note = (target, label, dice, roll, delta) => {
        const entry = trace.skills[target] || trace.characteristics[target];
        if (!entry) return;
        entry.contributions.push({name: label, kind: "captain-choice", dice, roll, delta});
        entry.final = character.skills.martial?.[target] ?? character.skills.magic?.[target] ?? character.stats[target];
      };
      const addSkill = (group, name, dice, label) => {
        if (!character.skills[group] || !Number.isFinite(Number(character.skills[group][name]))) return null;
        const rolled = rollDice(dice, 6);
        character.skills[group][name] = Number(character.skills[group][name]) + rolled;
        note(name, label, dice + "D6", rolled, rolled);
        return {name, dice: dice + "D6", roll: rolled, value: character.skills[group][name]};
      };
      if (choices.weapon && weaponByName.has(choices.weapon)) {
        applied.weapon = addSkill("martial", choices.weapon, constant("generation.captain.favorite_weapon_d6", 3), "Arme favorite");
        const family = skillByName.get(choices.weapon)?.parent;
        if (family) applied.weaponFamily = addSkill("martial", family, constant("generation.captain.favorite_weapon_family_d6", 2), "Arme favorite (famille)");
      }
      const ports = Number(choices.armorPorts);
      if (Number.isInteger(ports) && ports >= 0) {
        applied.armorPorts = ARMOR_PORT_TYPES.slice(0, Math.min(ports, ARMOR_PORT_TYPES.length)).map(type => {
          character.skills.martial["Port d’armure " + type] = true;
          return type;
        });
      }
      if (choices.noMagic) {
        let points = 0;
        for (const school of magicSchoolNames) {
          const value = Number(character.skills.magic?.[school]);
          if (!Number.isFinite(value) || value <= unpracticedValue) continue;
          points += value - unpracticedValue;
          character.skills.magic[school] = unpracticedValue;
          note(school, "Aucune affinité spirituelle", null, null, unpracticedValue - value);
        }
        const targets = Object.keys(character.stats).filter(name => !MAGIC_STATS.has(name) && Number.isFinite(character.stats[name]));
        const gains = {};
        for (let i = 0; i < Math.round(points) && targets.length; i++) {
          const name = targets[Math.floor(random() * targets.length)];
          gains[name] = (gains[name] || 0) + 1;
        }
        for (const [name, delta] of Object.entries(gains)) {
          character.stats[name] += delta;
          note(name, "Points de magie redistribués", null, null, delta);
        }
        applied.noMagic = {points: Math.round(points), gains, spellsLost: (character.spells || []).map(s => s.code)};
        character.spells = [];
      } else if (choices.school && magicSchoolNames.includes(choices.school)) {
        applied.school = addSkill("magic", choices.school, constant("generation.captain.spirit_school_d6", 2), "Affinité spirituelle");
      }
      if (choices.stat && Number.isFinite(character.stats[choices.stat])) {
        const dice = constant("generation.captain.character_stat_d6", 2);
        const rolled = rollDice(dice, 6);
        character.stats[choices.stat] += rolled;
        note(choices.stat, "Caractère", dice + "D6", rolled, rolled);
        applied.stat = {name: choices.stat, dice: dice + "D6", roll: rolled, value: character.stats[choices.stat]};
      }
      character.weaponPreferences = computeWeaponPreferences(character.skills);
      // Sans magie, un capitaine mage change de domaine (sans nouvelle accentuation).
      if (choices.noMagic && character.domain === "magic") {
        const domain = chooseDomain(character).code;
        applied.domain = {from: character.domain, to: domain};
        character.domain = domain;
      }
      return applied;
    }

    function grantMageSpell(character) {
      if (character.domain !== "magic" || (character.spells || []).length || !spellRows.length) return null;
      const values = character.skills.magic || {};
      const level = school => Number(values[school]) || 0;
      const school = [...magicSchoolNames].filter(name => spellRows.some(spell => spell.ecole === name))
        .sort((a, b) => level(b) - level(a))[0];
      if (!school) return null;
      const available = spellRows.filter(spell => spell.ecole === school);
      const spell = available[Math.floor(random() * available.length)];
      character.spells = [{code: spell.code, name: spell.nom, school, mastery: constant("generation.spells.starting_level", 1)}];
      return {school, spell: spell.code};
    }

    function createSkillStore() {
      return {
        martial: {},
        animal: {},
        magic: {},
        craft: {},
        camp: {},
        technique: {},
        social: {},
        physiology: {}
      };
    }

    function addPending(trace, target, reason, domain = "Compétence") {
      if (trace.pending.some(x => x.target === target && x.reason === reason)) return;
      trace.pending.push({target, domain, reason});
    }

    function setRawSkill(skills, trace, group, name, raw, details = {}) {
      skills[group][name] = raw;
      trace.skills[name] = {
        group,
        raw,
        rawFormula: details.rawFormula || null,
        generationBonus: details.generationBonus || false,
        generationBonusSources: details.generationBonusSources || [],
        contributions: [],
        final: raw
      };
    }

    function generationBonusSources(skillName, identity) {
      const result = [];
      let current = skillName;
      const visited = new Set();
      while (current && !visited.has(current)) {
        visited.add(current);
        const positives = matrixContributions(current, identity).filter(x => x.intensity > 0);
        for (const p of positives) result.push({...p, target: current});
        current = skillByName.get(current)?.parent || null;
      }
      return result;
    }

    function automaticAptitudeSources(row, identity) {
      const automatic = row.automatic || {};
      const sources = [];
      if ((automatic.peoples || []).includes(identity.people)) sources.push({kind:"people",name:identity.people});
      if (identity.ascendance && (automatic.ancestries || []).includes(identity.ascendance)) sources.push({kind:"ascendance",name:identity.ascendance});
      if ((automatic.cultures || []).includes(identity.culture)) sources.push({kind:"culture",name:identity.culture});
      if ((automatic.origins || []).includes(identity.origin)) sources.push({kind:"origin",name:identity.origin});
      return sources;
    }

    function probabilityAptitudeSources(row, identity) {
      const bonuses = row.bonuses_pp || {};
      const sources = [];
      const candidates = [
        ["people", identity.people, bonuses.peoples || {}],
        ["ascendance", identity.ascendance, bonuses.ancestries || {}],
        ["culture", identity.culture, bonuses.cultures || {}],
        ["origin", identity.origin, bonuses.origins || {}]
      ];
      for (const [kind, name, map] of candidates) {
        if (!name) continue;
        const pp = Number(map[name]) || 0;
        if (pp) sources.push({kind,name,pp});
      }
      return sources;
    }

    function applyArmorHierarchy(skills, trace) {
      const heavy = "Port d’armure lourde";
      const intermediate = "Port d’armure intermédiaire";
      const light = "Port d’armure légère";

      if (skills.martial[heavy]) {
        skills.martial[intermediate] = true;
        skills.martial[light] = true;
        if (trace.skills[intermediate]) {
          trace.skills[intermediate].final = true;
          trace.skills[intermediate].inheritedFrom = heavy;
        }
        if (trace.skills[light]) {
          trace.skills[light].final = true;
          trace.skills[light].inheritedFrom = heavy;
        }
      } else if (skills.martial[intermediate]) {
        skills.martial[light] = true;
        if (trace.skills[light]) {
          trace.skills[light].final = true;
          trace.skills[light].inheritedFrom = intermediate;
        }
      }
    }

    function generateBinaryAptitudes(skills, identity, trace) {
      const armorRules = reference.binaryAptitudeGrants?.armor_rules || {};
      const magicValues = Object.values(skills.magic || {}).filter(Number.isFinite);
      const maxMagic = maxNumeric(magicValues, 0);

      for (const row of binaryAptitudeRows) {
        const group = row.domaine === "Physiologie" ? "physiology" : "martial";
        let value = false;
        let formula = "Binaire";
        let generationBonusSources = [];
        const details = {
          mode: row.mode || "disabled",
          magicMax: maxMagic
        };

        if (row.mode === "automatic") {
          const sources = automaticAptitudeSources(row, identity);
          value = sources.length > 0;
          formula = "Automatique selon identité";
          generationBonusSources = sources;
          details.sources = sources;
        } else if (row.mode === "probability") {
          const sources = probabilityAptitudeSources(row, identity);
          let probabilityBeforePenalty = sum(sources.map(x => x.pp));
          let warriorBonus = 0;
          let magicMultiplier = 1;

          if (row.armor === true) {
            const warriorThreshold = Number(armorRules.warrior_magic_threshold);
            if (Number.isFinite(warriorThreshold) && maxMagic <= warriorThreshold) {
              warriorBonus = Number(armorRules.warrior_bonus_pp?.[row.aptitude]) || 0;
              if (warriorBonus) probabilityBeforePenalty += warriorBonus;
            }

            const penaltyThreshold = Number(armorRules.magic_penalty_threshold);
            if (Number.isFinite(penaltyThreshold) && maxMagic > penaltyThreshold) {
              magicMultiplier = Number(armorRules.magic_penalty_multiplier) || 1;
            }
          }

          const probability = Math.max(0, Math.min(100, probabilityBeforePenalty * magicMultiplier));
          const percentileRoll = random() * 100;
          value = percentileRoll < probability;
          formula = "Somme bonus identité/profil → jet %";
          generationBonusSources = sources;
          Object.assign(details, {
            sources,
            probabilityBeforePenalty,
            warriorBonus,
            magicMultiplier,
            probability,
            percentileRoll
          });
        } else if (row.mode === "disabled") {
          value = false;
          formula = row.reason || "Désactivé";
          details.reason = row.reason || null;
        }

        skills[group][row.aptitude] = value;
        trace.skills[row.aptitude] = {
          group,
          raw: value,
          rawFormula: formula,
          generationBonus: false,
          generationBonusSources,
          contributions: [],
          final: value,
          binary: true,
          ...details
        };
      }

      applyArmorHierarchy(skills, trace);
    }

    function generateRawSkills(character, identity, trace) {
      const skills = createSkillStore();

      const martialSubskills = skillRows.filter(r => r.niveau === "Sous-catégorie" && String(r.domaine || "").includes("Martial"));
      for (const skill of martialSubskills) {
        const bonusSources = generationBonusSources(skill.nom, identity);
        const hasBonus = bonusSources.length > 0;
        const raw = hasBonus ? rollDice(2, 20) : roll(20);
        setRawSkill(skills, trace, "martial", skill.nom, raw, {
          rawFormula: hasBonus ? "2D20" : "1D20",
          generationBonus: hasBonus,
          generationBonusSources: bonusSources
        });
      }

      const isRangedWeapon = weapon => /Armes de tir|Armes à feu/.test(String(weapon.domaine || ""));
      const isShield = weapon => /Boucliers/.test(String(weapon.domaine || ""));
      const oneHandMeleeValues = weaponRows
        .filter(w => !isRangedWeapon(w) && !isShield(w) && ["1 main", "Au choix"].includes(w.prise))
        .map(w => skills.martial[w.nom])
        .filter(Number.isFinite);
      const twoHandMeleeValues = weaponRows
        .filter(w => !isRangedWeapon(w) && !isShield(w) && ["2 mains", "Au choix"].includes(w.prise))
        .map(w => skills.martial[w.nom])
        .filter(Number.isFinite);

      const specialMartial = new Set([
        "Pièges",
        "Discrétion",
        "Combat à deux armes",
        "Combat à une main",
        "Combat à mains nues",
        "Combat à deux mains",
        "Armes naturelles",
        "Magie en armure"
      ]);

      // Pièges, Discrétion et Combat à mains nues partent des caractéristiques (≈ 60) ; le facteur les ramène
      // à l'échelle des armes, tirées au 1D20 / 2D20 (Idan, 2026-10-21).
      const statSkillFactor = constant("generation.martial.stat_skill_factor", 0.5);
      const factorText = String(statSkillFactor).replace(".", ",");

      if (skillByName.has("Pièges")) {
        setRawSkill(
          skills, trace, "martial", "Pièges",
          ((character.stats.Intelligence + character.stats.Perception) / 2) * randomBetween(0.8, 1.2) * statSkillFactor,
          {rawFormula: `Moyenne(Intelligence, Perception) × Rand(0,8 ; 1,2) × ${factorText}`}
        );
      }

      if (skillByName.has("Discrétion")) {
        setRawSkill(
          skills, trace, "martial", "Discrétion",
          ((character.stats.Dextérité + character.stats.Perception + character.stats.Esquive) / 3) * randomBetween(0.8, 1.2) * statSkillFactor,
          {rawFormula: `Moyenne(Dextérité, Perception, Esquive) × Rand(0,8 ; 1,2) × ${factorText}`}
        );
      }

      if (skillByName.has("Combat à deux armes")) {
        setRawSkill(
          skills, trace, "martial", "Combat à deux armes",
          maxNumeric(oneHandMeleeValues) * randomBetween(0.8, 1.2),
          {rawFormula: "Max(armes de mêlée 1 main) × Rand(0,8 ; 1,2)"}
        );
      }

      // Combat à une main (Idan, 2026-11-02) : comme Combat à deux armes, la meilleure arme de mêlée à une main.
      if (mercenarySkill("Combat à une main")) {
        setRawSkill(
          skills, trace, "martial", "Combat à une main",
          maxNumeric(oneHandMeleeValues) * randomBetween(0.8, 1.2),
          {rawFormula: "Max(armes de mêlée 1 main) × Rand(0,8 ; 1,2)"}
        );
      }

      if (mercenarySkill("Combat à mains nues")) {
        setRawSkill(
          skills, trace, "martial", "Combat à mains nues",
          ((character.stats.Force + character.stats.Dextérité) / 2) * randomBetween(0.8, 1.2) * statSkillFactor,
          {rawFormula: `Moyenne(Force, Dextérité) × Rand(0,8 ; 1,2) × ${factorText}`}
        );
      }

      if (skillByName.has("Combat à deux mains")) {
        setRawSkill(
          skills, trace, "martial", "Combat à deux mains",
          maxNumeric(twoHandMeleeValues) * randomBetween(0.8, 1.2),
          {rawFormula: "Max(armes de mêlée 2 mains) × Rand(0,8 ; 1,2)"}
        );
      }

      if (mercenarySkill("Armes naturelles")) {
        setRawSkill(skills, trace, "martial", "Armes naturelles", 0, {rawFormula: "0"});
      }

      const martialCategories = skillRows.filter(r => r.niveau === "Catégorie" && r.domaine === "Martial");
      for (const category of martialCategories) {
        if (specialMartial.has(category.nom)) continue;
        const children = (childrenByParent.get(category.nom) || [])
          .map(x => skills.martial[x.nom])
          .filter(Number.isFinite);
        if (!children.length) {
          skills.martial[category.nom] = null;
          addPending(trace, category.nom, "Catégorie martiale sans sous-catégorie : règle de tirage brut non définie.");
          continue;
        }
        const factor = randomBetween(0.8, 1.2);
        const raw = maxNumeric(children) * factor;
        setRawSkill(skills, trace, "martial", category.nom, raw, {
          rawFormula: "Max(sous-catégories) × Rand(0,8 ; 1,2)"
        });
      }

      const animalChildren = skillRows.filter(r => r.parent === "Compagnon animal");
      for (const skill of animalChildren) {
        const bonusSources = generationBonusSources(skill.nom, identity);
        const hasBonus = bonusSources.length > 0;
        let raw;
        let formula;
        if (hasBonus) {
          raw = rollDice(2,20);
          formula = "2D20";
        } else if (random() < 0.5) {
          raw = 1;
          formula = "50 % → 1";
        } else {
          raw = roll(20);
          formula = "50 % → 1D20";
        }
        setRawSkill(skills, trace, "animal", skill.nom, raw, {
          rawFormula: formula,
          generationBonus: hasBonus,
          generationBonusSources: bonusSources
        });
      }
      const animalValues = Object.values(skills.animal).filter(Number.isFinite);
      if (animalValues.length) {
        setRawSkill(skills, trace, "animal", "Compagnon animal", maxNumeric(animalValues) * randomBetween(0.8,1.2), {
          rawFormula: "Max(sous-compétences) × Rand(0,8 ; 1,2)"
        });
      }

      // Écoles de magie à l'échelle des armes (Idan, 2026-11-05 : « l'échelle arme / magie devrait être identique.
      // Division par deux ») : tout est divisé par deux (generation.magic.school_scale), le tirage
      // Moyenne(Int, PM, Mana) × Rand(0,5 ; 1,5) comme les dés de la Matrice (applySkillModifiers).
      const magicSchools = skillRows.filter(r => r.domaine === "Magie" && r.niveau === "Catégorie");
      const magicBase = (character.stats.Intelligence + character.stats["Puissance magique"] + character.stats["Réserve de mana"]) / 3;
      for (const skill of magicSchools) {
        const bonusSources = generationBonusSources(skill.nom, identity);
        const hasBonus = bonusSources.length > 0;
        const present = hasBonus || random() < 0.5;
        const raw = present ? magicBase * randomBetween(0.5, 1.5) * schoolScale : 1;
        setRawSkill(skills, trace, "magic", skill.nom, raw, {
          rawFormula: present ? "Moyenne(Int, PM, Mana) × Rand(0,5 ; 1,5) × " + String(schoolScale).replace(".", ",") : "1",
          generationBonus: hasBonus,
          generationBonusSources: bonusSources
        });
      }

      const campSkills = skillRows.filter(r => r.domaine === "Camp" && r.niveau === "Catégorie");
      const campFactor = 1 + (character.stats.Charisme + character.stats.Intelligence) / 100;
      for (const skill of campSkills) {
        setRawSkill(skills, trace, "camp", skill.nom, campFactor * rollDice(6,6), {
          rawFormula: "(1 + (Charisme + Intelligence) / 100) × 6D6"
        });
      }

      const craftSkills = skillRows.filter(r => r.parent === "Artisanat");
      const craftFactor = 1 + (character.stats.Dextérité + character.stats.Intelligence) / 100;
      for (const skill of craftSkills) {
        setRawSkill(skills, trace, "craft", skill.nom, craftFactor * rollDice(6,6), {
          rawFormula: "(1 + (Dextérité + Intelligence) / 100) × 6D6"
        });
      }

      if (skillByName.has("Régénération")) {
        setRawSkill(skills, trace, "physiology", "Régénération", 0, {rawFormula: "0"});
      }

      const socialSkills = skillRows.filter(r => r.domaine === "Social" && r.niveau === "Catégorie");
      for (const skill of socialSkills) {
        setRawSkill(skills, trace, "social", skill.nom, rollDice(10,6), {rawFormula: "10D6"});
      }

      return skills;
    }

    function findSkillLocation(skills, target) {
      for (const [group, values] of Object.entries(skills)) {
        if (Object.prototype.hasOwnProperty.call(values, target)) return {group, values};
      }
      return null;
    }

    function applySkillModifiers(skills, identity, trace) {
      for (const row of matrixRows.filter(r => r.type === "Compétence")) {
        const location = findSkillLocation(skills, row.cible);
        if (!location) continue;
        const current = location.values[row.cible];
        if (!Number.isFinite(current)) continue;
        let contributions = matrixContributions(row.cible, identity).map(rollContribution);
        if (!contributions.length) continue;
        // Une école de magie : les dés de la Matrice divisés par deux aussi (2026-11-05).
        if (location.group === "magic" && schoolScale !== 1) contributions = contributions.map(x => ({...x, scale:schoolScale, delta:x.delta * schoolScale}));
        const final = Math.max(0, current + sum(contributions.map(x => x.delta)));
        location.values[row.cible] = final;
        trace.skills[row.cible].contributions.push(...contributions);
        trace.skills[row.cible].final = final;
      }
      // Ajustements en D6 d'un peuple, hors échelle de la Matrice (peoples.json, ajustements_d6 ; Idan, 2026-10-29 :
      // −1D6 de Discrétion aux Ogres).
      for (const [target, count] of Object.entries(peopleByName.get(identity.people)?.ajustements_d6 || {})) {
        const location = findSkillLocation(skills, target);
        if (!count || !location || !Number.isFinite(location.values[target])) continue;
        const rolled = rollDice(Math.abs(count), 6);
        const delta = Math.sign(count) * rolled;
        location.values[target] = Math.max(0, location.values[target] + delta);
        trace.skills[target]?.contributions.push({name: identity.people, kind: "people", intensity: Math.sign(count), dice: `${Math.abs(count)}D6`, roll: rolled, delta});
      }
      for (const [name, entry] of Object.entries(trace.skills)) {
        const location = findSkillLocation(skills, name);
        if (location && Number.isFinite(location.values[name])) entry.final = location.values[name];
      }
    }

    function numericSkillValues(group) {
      return Object.values(group || {}).filter(Number.isFinite);
    }

    function weaponPreferenceScore(skills, weapon) {
      const specific = skills.martial[weapon.nom];
      const categoryName = skillByName.get(weapon.nom)?.parent || null;
      const category = categoryName ? skills.martial[categoryName] : null;
      if (!Number.isFinite(specific) || !Number.isFinite(category)) return null;
      return {
        weapon: weapon.nom,
        category: categoryName,
        categoryScore: category,
        specificScore: specific,
        score: category + specific,
        prise: weapon.prise,
        domaine: weapon.domaine
      };
    }

    function bestWeaponPreference(skills, predicate) {
      const candidates = weaponRows
        .filter(predicate)
        .map(weapon => weaponPreferenceScore(skills, weapon))
        .filter(Boolean)
        .sort((a,b) => b.score - a.score || a.weapon.localeCompare(b.weapon, "fr"));
      return candidates[0] || null;
    }

    function computeWeaponPreferences(skills) {
      const ranged = weapon => /Armes de tir|Armes à feu/.test(String(weapon.domaine || ""));
      const shield = weapon => /Boucliers/.test(String(weapon.domaine || ""));
      const melee = weapon => !ranged(weapon) && !shield(weapon);

      return {
        oneHand: bestWeaponPreference(skills, weapon => melee(weapon) && ["1 main", "Au choix"].includes(weapon.prise)),
        twoHands: bestWeaponPreference(skills, weapon => melee(weapon) && ["2 mains", "Au choix"].includes(weapon.prise)),
        ranged: bestWeaponPreference(skills, weapon => ranged(weapon))
      };
    }

    function isRangedWeapon(weapon) {
      return /Armes de tir|Armes à feu/.test(String(weapon?.domaine || ""));
    }

    function isShieldWeapon(weapon) {
      return /Boucliers/.test(String(weapon?.domaine || ""));
    }

    function isMeleeWeapon(weapon) {
      return !isRangedWeapon(weapon) && !isShieldWeapon(weapon);
    }

    function mean(values) {
      const numeric = values.filter(Number.isFinite);
      return numeric.length ? sum(numeric) / numeric.length : 0;
    }

    function computeEquipmentProfile(character) {
      const bestMelee = bestWeaponPreference(character.skills, isMeleeWeapon);
      const bestRanged = bestWeaponPreference(character.skills, isRangedWeapon);
      const bestMagicEntry = Object.entries(character.skills.magic || {})
        .filter(([,value]) => Number.isFinite(value))
        .sort((a,b) => b[1] - a[1] || a[0].localeCompare(b[0], "fr"))[0] || null;
      const bestMagic = bestMagicEntry ? bestMagicEntry[1] : 0;

      const scores = {
        melee: 0.6 * ((bestMelee?.score || 0) / 2) + 0.4 * mean([
          character.stats.Force, character.stats.Dextérité, character.stats.Endurance, character.stats.Courage
        ]),
        ranged: 0.6 * ((bestRanged?.score || 0) / 2) + 0.4 * mean([
          character.stats.Dextérité, character.stats.Perception, character.stats.Vitesse
        ]),
        // Même échelle que les armes : la meilleure école est aussi divisée par 2 (décision Idan + Chatty, Issue #12).
        // L'école est à l'échelle d'une arme (2026-11-05) : plus divisée par 2, contrairement à arme + catégorie.
        magic: 0.6 * bestMagic + 0.4 * mean([
          character.stats.Intelligence, character.stats["Puissance magique"], character.stats["Réserve de mana"]
        ])
      };

      const type = Object.entries(scores)
        .sort((a,b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] || "melee";

      return {
        type,
        scores,
        bestMelee,
        bestRanged,
        bestMagic: bestMagicEntry ? {school:bestMagicEntry[0], score:bestMagicEntry[1]} : null
      };
    }

    function equipmentTierDistribution(reputation) {
      const anchors = [...(startingEquipmentGeneration.rows || [])]
        .filter(row => Number.isFinite(Number(row.reputation)))
        .sort((a,b) => Number(a.reputation) - Number(b.reputation));
      if (!anchors.length) return {1:0.9,2:0.09,3:0.01};

      const rep = Number(reputation) || 0;
      if (rep <= Number(anchors[0].reputation)) return {1:Number(anchors[0].t1),2:Number(anchors[0].t2),3:Number(anchors[0].t3)};
      const last = anchors[anchors.length - 1];
      if (rep >= Number(last.reputation)) return {1:Number(last.t1),2:Number(last.t2),3:Number(last.t3)};

      for (let i = 0; i < anchors.length - 1; i++) {
        const a = anchors[i];
        const b = anchors[i + 1];
        const ar = Number(a.reputation);
        const br = Number(b.reputation);
        if (rep < ar || rep > br) continue;
        const t = (rep - ar) / (br - ar);
        return {
          1: Number(a.t1) + (Number(b.t1) - Number(a.t1)) * t,
          2: Number(a.t2) + (Number(b.t2) - Number(a.t2)) * t,
          3: Number(a.t3) + (Number(b.t3) - Number(a.t3)) * t
        };
      }
      return {1:0.9,2:0.09,3:0.01};
    }

    function rollEquipmentTier(reputation) {
      const distribution = equipmentTierDistribution(reputation);
      return weightedChoice([1,2,3].map(tier => ({value:tier, weight:distribution[tier]})));
    }

    function highestArmorClass(skills) {
      if (skills.martial["Port d’armure lourde"] === true) return "Lourde";
      if (skills.martial["Port d’armure intermédiaire"] === true) return "Intermédiaire";
      if (skills.martial["Port d’armure légère"] === true) return "Légère";
      return "Vêtement";
    }

    function qualityForTier(tier) {
      const qualityCode = startingEquipmentGeneration.quality_by_tier?.[String(tier)] || ({1:"worn",2:"standard",3:"luxury",4:"deluxe"})[tier];
      return itemQualityByCode.get(qualityCode) || {code:qualityCode,nom:`T${tier}`};
    }

    let itemSequence = 0;
    function makeItemId(character, slot) {
      itemSequence += 1;
      const owner = character.id ?? "anon";
      const randomPart = Math.floor(random() * 0x7fffffff).toString(36);
      return `item-${owner}-${itemSequence}-${randomPart}`;
    }

    function createItemInstance(character, payload) {
      const tier = rollEquipmentTier(character.reputation);
      const quality = qualityForTier(tier);
      return withGemSlots({
        id: makeItemId(character, payload.slot),
        templateId: payload.templateId,
        name: payload.name,
        itemType: payload.itemType,
        slot: payload.slot,
        owner: character.id ?? null,
        tier,
        qualityCode: quality.code || null,
        qualityName: quality.nom || null,
        category: payload.category || null,
        combatFamily: payload.combatFamily || null,
        grip: payload.grip || null,
        description: payload.description || null
      });
    }

    function weaponItem(character, preference, slot) {
      if (!preference) return null;
      const template = weaponByName.get(preference.weapon);
      if (!template) return null;
      return createItemInstance(character, {
        templateId:`weapon:${normalizeKey(template.nom)}`,
        name:template.nom,
        itemType:"weapon",
        slot,
        category:preference.category,
        combatFamily:isRangedWeapon(template) ? "ranged" : "melee",
        grip:template.prise
      });
    }

    function armorItem(character, armorClass) {
      const candidates = baseArmorRows.filter(row => row.type_armure === armorClass);
      if (!candidates.length) return null;
      const template = randomChoice(candidates);
      return createItemInstance(character, {
        templateId:`armor:${template.code || normalizeKey(template.nom)}`,
        name:template.nom,
        itemType:"armor",
        slot:"armor",
        category:armorClass,
        description:template.description
      });
    }

    // Bottes, ceinture, amulette, cape, gants, culotte et bague (Idan, 2026-10-24) : un des types de boots.json, belts.json,
    // amulets.json, capes.json, gloves.json, pants.json ou rings.json ; tier selon la réputation, comme le reste.
    const STAT_GEAR = {
      boots:{rows:bootsRows, slot:"boots", category:"Bottes"},
      belt:{rows:beltRows, slot:"belt", category:"Ceinture"},
      amulet:{rows:amuletRows, slot:"amulet", category:"Amulette"},
      cape:{rows:capeRows, slot:"cape", category:"Cape"},
      gloves:{rows:gloveRows, slot:"gloves", category:"Gants"},
      pants:{rows:pantsRows, slot:"pants", category:"Culotte"},
      ring:{rows:ringRows, slot:"ring_1", category:"Bague"},
      // Casques et chapeaux (Idan, 2026-10-25).
      helmet:{rows:helmetRows, slot:"head", category:"Casque"}
    };
    function statGearItem(character, itemType, template) {
      if (!template) return null;
      const gear = STAT_GEAR[itemType];
      return createItemInstance(character, {
        templateId:`${itemType}:${template.code || normalizeKey(template.nom)}`,
        name:template.nom,
        itemType,
        slot:gear.slot,
        category:gear.category
      });
    }

    // Stock d'armes de la compagnie à sa création (Idan, 2026-10-23) : 2D20 armes tirées parmi toutes celles du
    // référentiel (boucliers compris), doublons possibles. Poids d'une arme = 1 + 2 × A, au moins 0,25 ; A additionne
    // les intensités de la matrice de génération du peuple et de la culture du capitaine, sur l'arme et sur sa
    // catégorie. Tier de chaque arme : table de l'équipement de départ, à la réputation du capitaine.
    // Les armes du stock n'ont pas de propriétaire : elles attendent à l'Intendance.
    function captainWeaponAffinity(weapon, captain) {
      const targets = [weapon.nom, skillByName.get(weapon.nom)?.parent].filter(Boolean);
      const sources = [captain.people, captain.culture].filter(Boolean).map(normalizeKey);
      return sum(targets.flatMap(target => sources.map(key => Number(matrixByTarget.get(target)?.[key]) || 0)));
    }

    function startingStockWeight(weapon, captain) {
      const k = constant("company.starting_stock.affinity_weight", 2);
      const floor = constant("company.starting_stock.min_weight", 0.25);
      return Math.max(floor, 1 + k * captainWeaponAffinity(weapon, captain));
    }

    function createStartingStock(captain) {
      const count = rollDice(constant("company.starting_stock.dice_count", 2), constant("company.starting_stock.dice_sides", 20));
      const entries = weaponRows.map(weapon => ({value:weapon, weight:startingStockWeight(weapon, captain)}));
      return Array.from({length:count}, () => {
        const weapon = weightedChoice(entries);
        const item = weaponItem(captain, {weapon:weapon.nom, category:skillByName.get(weapon.nom)?.parent || null}, null);
        return {...item, owner:null};
      });
    }

    // Armures du stock de départ (Idan, 2026-10-24) : 1D6 armures de chaque type (Vêtement, Légère, Intermédiaire,
    // Lourde), chacune tirée au hasard dans son type ; tier par la même table, à la réputation du capitaine.
    function createStartingArmorStock(captain) {
      const count = () => rollDice(constant("company.starting_stock.armor_dice_count", 1), constant("company.starting_stock.armor_dice_sides", 6));
      const types = [...new Set(baseArmorRows.map(row => row.type_armure).filter(Boolean))];
      return types.flatMap(type => Array.from({length:count()}, () => ({...armorItem(captain, type), owner:null})));
    }

    // Bottes, ceintures, amulettes, capes, gants, culottes et bagues du stock de départ (Idan, 2026-10-24) : 1D6 de chaque,
    // chacun d'un
    // type tiré au hasard.
    function createStartingStatGearStock(captain, itemType, prefix) {
      const gear = STAT_GEAR[itemType];
      if (!gear.rows.length) return [];
      const count = rollDice(constant(`company.starting_stock.${prefix}_dice_count`, 1), constant(`company.starting_stock.${prefix}_dice_sides`, 6));
      return Array.from({length:count}, () => ({...statGearItem(captain, itemType, randomChoice(gear.rows)), owner:null}));
    }
    function createStartingBootsStock(captain) { return createStartingStatGearStock(captain, "boots", "boots"); }
    function createStartingBeltStock(captain) { return createStartingStatGearStock(captain, "belt", "belt"); }
    function createStartingAmuletStock(captain) { return createStartingStatGearStock(captain, "amulet", "amulet"); }
    function createStartingCapeStock(captain) { return createStartingStatGearStock(captain, "cape", "cape"); }
    function createStartingGlovesStock(captain) { return createStartingStatGearStock(captain, "gloves", "gloves"); }
    function createStartingPantsStock(captain) { return createStartingStatGearStock(captain, "pants", "pants"); }
    function createStartingRingStock(captain) { return createStartingStatGearStock(captain, "ring", "ring"); }
    function createStartingHelmetStock(captain) { return createStartingStatGearStock(captain, "helmet", "helmet"); }

    // Potions et fioles (Idan, 2026-10-29) : objets de ceinture à usage unique (potions.json), sans tier ni qualité
    // pour l'instant ; elles vont dans les emplacements belt_item_1 à belt_item_4.
    function potionItem(character, template) {
      if (!template) return null;
      return {
        id: makeItemId(character, "belt_item"),
        templateId: `potion:${template.code || normalizeKey(template.nom)}`,
        name: template.nom,
        itemType: "potion",
        slot: null,
        owner: character.id ?? null,
        tier: 1,
        qualityCode: null,
        qualityName: null,
        category: "Potion",
        combatFamily: null,
        grip: null,
        description: template.description || null
      };
    }
    // Stock de départ : 1D6 fioles de chaque sorte, comme les autres objets (Idan, 2026-10-29).
    function createStartingPotionStock(captain) {
      const count = () => rollDice(constant("company.starting_stock.potion_dice_count", 1), constant("company.starting_stock.potion_dice_sides", 6));
      return potionRows.flatMap(template => Array.from({length:count()}, () => ({...potionItem(captain, template), owner:null})));
    }

    // Coffre d'un camp ennemi (doc 17 §8) : un objet à bonus tiré au hasard (bottes, ceinture, amulette, cape, gants,
    // culotte ou bague), tier selon la réputation du personnage donné, sans propriétaire.
    // Objet du coffre d'un camp (Idan, 2026-10-25 : « il faut pouvoir trouver de l'équipement T2 ou T3 à ce stade ») :
    // une famille tirée au hasard (arme, armure, bottes, ceinture, amulette, cape, gants, culotte, bague, casque), puis un
    // objet de cette famille, au tier donné et à sa qualité, sans propriétaire.
    function createChestItem(character, tier) {
      const families = ["weapon", "armor", ...Object.keys(STAT_GEAR).filter(kind => STAT_GEAR[kind].rows.length)];
      const family = randomChoice(families);
      let item;
      if (family === "weapon") {
        const weapon = randomChoice(weaponRows);
        item = weaponItem(character, {weapon:weapon.nom, category:skillByName.get(weapon.nom)?.parent || null}, null);
      } else if (family === "armor") {
        item = armorItem(character, randomChoice([...new Set(baseArmorRows.map(row => row.type_armure).filter(Boolean))]));
      } else {
        item = statGearItem(character, family, randomChoice(STAT_GEAR[family].rows));
      }
      if (!item) return null;
      const quality = qualityForTier(tier);
      return withGemSlots({...item, tier, qualityCode:quality.code || null, qualityName:quality.nom || null, owner:null});
    }

    // Un objet précis, désigné par son type et son nom, à un tier donné et à sa qualité, sans propriétaire (marchands,
    // Idan 2026-10-30). itemType : weapon, armor, potion ou un objet à bonus (boots, belt, amulet…). null s'il est inconnu.
    // Pour un objet à bonus, name = null tire un objet de sa famille au hasard.
    function createItemByName(itemType, name, tier = 1) {
      const holder = {id:"shop", reputation:0};
      let item = null;
      if (itemType === "weapon") {
        item = weaponItem(holder, {weapon:name, category:skillByName.get(name)?.parent || null}, null);
      } else if (itemType === "armor") {
        const row = baseArmorRows.find(r => r.nom === name);
        item = row ? createItemInstance(holder, {templateId:`armor:${row.code || normalizeKey(row.nom)}`, name:row.nom,
          itemType:"armor", slot:"armor", category:row.type_armure, description:row.description}) : null;
      } else if (itemType === "potion") {
        const row = potionRows.find(r => r.nom === name);
        return row ? {...potionItem(holder, row), owner:null} : null;
      } else if (itemType === "manual") {
        // Manuel de sort (Idan, 2026-10-31 ; spell-manuals.js) : sans tier ni qualité, sa catégorie est son école.
        const spell = spellRows.find(r => r.code === name || r.nom === name || "Manuel : " + r.nom === name);
        return spell ? {id:makeItemId(holder, "manual"), templateId:`manual:${spell.code}`, name:`Manuel : ${spell.nom}`,
          itemType:"manual", slot:null, category:spell.ecole, spellCode:spell.code, school:spell.ecole,
          description:spell.description || null, owner:null} : null;
      } else if (itemType === "mount") {
        // Monture (Idan, 2026-11-07 ; mounts.json) : un animal, sans tier ni qualité ; il loge aux Écuries (stables.js) ;
        // son rang pour un échange (rang_echange) tient lieu de tier quand on le propose à un mercenaire.
        const row = mountRows.find(r => r.nom === name || r.code === name);
        return row ? {id:makeItemId(holder, "mount"), templateId:`mount:${row.code}`, name:row.nom, itemType:"mount", slot:"mount",
          category:row.espece || null, mountCode:row.code, exchangeTier:Number(row.rang_echange) || 1, owner:null} : null;
      } else if (STAT_GEAR[itemType]) {
        // Sans nom : un objet de la famille tiré au hasard (accessoires sur les morts, Idan, 2026-11-08).
        const list = STAT_GEAR[itemType].rows;
        const row = name == null ? (list.length ? randomChoice(list) : null) : list.find(r => r.nom === name);
        item = row ? statGearItem(holder, itemType, row) : null;
      }
      if (!item) return null;
      const quality = qualityForTier(tier);
      return withGemSlots({...item, tier, qualityCode:quality.code || null, qualityName:quality.nom || null, owner:null});
    }

    function createLootItem(character) {
      const kinds = Object.keys(STAT_GEAR).filter(kind => STAT_GEAR[kind].rows.length);
      if (!kinds.length) return null;
      const kind = randomChoice(kinds);
      return {...statGearItem(character, kind, randomChoice(STAT_GEAR[kind].rows)), owner:null};
    }

    // Domaine du mercenaire (Idan, 2026-11-01 : « après la première partie de la génération, un grand domaine, et
    // accentuer celui-ci ») : Combat rapproché, Distance ou Mage ; il évolue ensuite avec le titre (doc 19). C'est le
    // profil déjà calculé pour l'équipement de départ et l'avatar (computeEquipmentProfile) ; un sort tiré le fait passer Mage si sa magie est à
    // generation.domain.spell_margin points ou moins du meilleur score (« il a tiré un sort de l'eau, on pousse vers ça »).
    // forced : domaine imposé par le garde-fou de l'escouade initiale (createInitialSquad), après l'échec des tirages normaux.
    function chooseDomain(character, forced = null) {
      const profile = computeEquipmentProfile(character);
      if (DOMAIN_CODES.includes(forced)) return {code: forced, profile, tipped: false, forced: true};
      const best = Math.max(profile.scores.melee, profile.scores.ranged);
      const tipped = profile.type !== "magic" && (character.spells || []).length > 0
        && profile.scores.magic >= best - constant("generation.domain.spell_margin", 5);
      return {code: tipped ? "magic" : profile.type, profile, tipped};
    }

    // Accentuation (dosage B, Idan, 2026-11-01) : des déplacements, en moyenne à somme nulle. Comme on pousse ses meilleures
    // compétences, sa réputation (qui compte ses 3 meilleures) monte un peu : +5 % en moyenne (doc 02). nD6 en plus sur les deux caractéristiques du domaine, nD6 en moins sur deux autres (domains.json) ; nD10 en plus
    // sur l'arme qu'il utilise vraiment et sa catégorie, nD10 en moins sur la meilleure arme de l'autre famille et sa
    // catégorie ; un mage gagne 2 × nD10 dans l'école de son sort (sinon sa meilleure) et perd nD10 sur sa meilleure arme de
    // mêlée et sa meilleure arme de tir. Sans domains.json (tests partiels), le domaine est posé sans accentuation.
    function accentuateDomain(character, choice, trace) {
      const row = domainRows.find(r => r.code === choice.code);
      if (!row) return [];
      const label = "Domaine : " + row.nom;
      const statDice = constant("generation.domain.stat_dice", 2), skillDice = constant("generation.domain.skill_dice", 2);
      const moves = [];
      const moveStat = (name, sign) => {
        if (!Number.isFinite(character.stats[name])) return;
        const rolled = rollDice(statDice, 6), before = character.stats[name];
        const minimum = Number(charByName.get(name)?.minimum);
        character.stats[name] = Math.max(Number.isFinite(minimum) ? minimum : 0, before + sign * rolled);
        const delta = character.stats[name] - before;
        moves.push({target: name, delta});
        const entry = trace.characteristics[name];
        if (entry) { entry.contributions.push({name: label, kind: "domain", intensity: sign, dice: `${statDice}D6`, roll: rolled, delta}); entry.final = character.stats[name]; }
      };
      const moveSkill = (group, name, sign, factor = 1) => {
        const values = character.skills[group];
        if (!name || !values || !Number.isFinite(values[name])) return;
        const rolled = rollDice(skillDice, 10) * factor, before = values[name];
        values[name] = Math.max(0, before + sign * rolled);
        const delta = values[name] - before;
        moves.push({target: name, delta});
        const entry = trace.skills[name];
        if (entry) { entry.contributions.push({name: label, kind: "domain", intensity: sign, dice: `${factor > 1 ? factor + " × " : ""}${skillDice}D10`, roll: rolled, delta}); entry.final = values[name]; }
      };
      for (const name of row.plus || []) moveStat(name, 1);
      for (const name of row.moins || []) moveStat(name, -1);
      const {bestMelee, bestRanged} = choice.profile;
      if (choice.code === "magic") {
        const school = (character.spells || [])[0]?.school || choice.profile.bestMagic?.school || null;
        moveSkill("magic", school, 1, constant("generation.domain.school_factor", 1));
        moveSkill("martial", bestMelee?.weapon, -1);
        moveSkill("martial", bestRanged?.weapon, -1);
      } else {
        const [own, other] = choice.code === "melee" ? [bestMelee, bestRanged] : [bestRanged, bestMelee];
        moveSkill("martial", own?.weapon, 1);
        moveSkill("martial", own?.category, 1);
        moveSkill("martial", other?.weapon, -1);
        moveSkill("martial", other?.category, -1);
      }
      return moves;
    }

    // Seconde main (Idan, 2026-11-04 : « un bouclier pour ceux qui ont bouclier comme bonne compétence et à minima une dague
    // dans la seconde main pour ceux qui ont 2 armes » ; « parfait ») : seulement si l'arme principale est une arme de corps
    // à corps tenue à une main (« 1 main » ou « Au choix »). Boucliers ≥ 50 : le bouclier qu'il maîtrise le mieux ; Combat
    // à deux armes ≥ 50 : sa meilleure arme légère de corps à corps à une main, la Dague par défaut ; les deux : la meilleure des
    // deux compétences décide. Arme légère (Idan, 2026-11-05 : « Oui armes légères » ; « 8 avec le fouet ») : malus de
    // vitesse de base ≤ 8 (Dague, Sai, Fouet, Bâton court, Kukri, Épée courte, Nunchaku, Estoc, Hachette). Constantes :
    // generation.off_hand.shield_min, generation.off_hand.dual_min, generation.off_hand.light_max_speed_malus. Tier : la
    // même table que le reste de l'équipement de départ.
    function offHandItem(character, primary) {
      const template = primary && weaponByName.get(primary.name);
      if (!template || !isMeleeWeapon(template) || !["1 main", "Au choix"].includes(template.prise)) return null;
      const martial = character.skills.martial || {};
      const shield = Number(martial.Boucliers) || 0, dual = Number(martial["Combat à deux armes"]) || 0;
      const shieldOk = shield >= constant("generation.off_hand.shield_min", 50);
      const dualOk = dual >= constant("generation.off_hand.dual_min", 50);
      if (!shieldOk && !dualOk) return null;
      const dagger = weaponByName.get("Dague");
      const preference = shieldOk && (!dualOk || shield >= dual)
        ? bestWeaponPreference(character.skills, isShieldWeapon)
        : bestWeaponPreference(character.skills, weapon => isMeleeWeapon(weapon) && ["1 main", "Au choix"].includes(weapon.prise)
          && Number(weapon.malus_vitesse_arme_base) <= constant("generation.off_hand.light_max_speed_malus", 8)
          && Number(character.skills.martial?.[weapon.nom]) > unpracticedValue)
          || (dagger ? {weapon:dagger.nom, category:skillByName.get(dagger.nom)?.parent || null} : null);
      return weaponItem(character, preference, "weapon_set_1_off");
    }

    function generateStartingEquipment(character) {
      const profile = computeEquipmentProfile(character);
      // Le domaine, fixé à vie, décide de l'arme de départ (et donc de l'avatar).
      if (character.domain) profile.type = character.domain;
      const slots = Object.fromEntries(equipmentSlotRows.map(slot => [slot.id, null]));
      const items = [];

      let primaryPreference;
      if (profile.type === "melee") primaryPreference = profile.bestMelee;
      else if (profile.type === "ranged") primaryPreference = profile.bestRanged;
      else {
        const options = [profile.bestMelee, profile.bestRanged].filter(Boolean).sort((a,b) => b.score - a.score);
        primaryPreference = options[0] || null;
      }

      const primary = weaponItem(character, primaryPreference, "weapon_set_1_main");
      if (primary) {
        items.push(primary);
        slots.weapon_set_1_main = primary.id;
      }

      const secondaryChance = Number(startingEquipmentGeneration.secondary_weapon_chance);
      if (primary && random() < (Number.isFinite(secondaryChance) ? secondaryChance : 0.5)) {
        const complementary = primary.combatFamily === "ranged" ? profile.bestMelee : profile.bestRanged;
        // Une arme qu'il a pratiquée (au-dessus de 1 : Idan, 2026-11-06, « fais les deux »), pas une arme non pratiquée.
        if (complementary && complementary.specificScore > unpracticedValue) {
          const secondary = weaponItem(character, complementary, "weapon_set_2_main");
          if (secondary) {
            items.push(secondary);
            slots.weapon_set_2_main = secondary.id;
          }
        }
      }

      const armorClass = highestArmorClass(character.skills);
      const armor = armorItem(character, armorClass);
      if (armor) {
        items.push(armor);
        slots.armor = armor.id;
      }

      // Bottes, ceinture, amulette, cape, gants, culotte, puis bague (Idan, 2026-10-24) : 5 % de chance chacun, d'un type
      // tiré au hasard ; la bague va dans le premier emplacement de bague.
      for (const [itemType, chanceKey] of [["boots","boots_chance"],["belt","belt_chance"],["amulet","amulet_chance"],["cape","cape_chance"],["gloves","gloves_chance"],["pants","pants_chance"],["ring","ring_chance"],["helmet","helmet_chance"]]) {
        const gear = STAT_GEAR[itemType];
        const chance = Number(startingEquipmentGeneration[chanceKey]);
        if (gear.rows.length && random() < (Number.isFinite(chance) ? chance : 0.05)) {
          const item = statGearItem(character, itemType, randomChoice(gear.rows));
          items.push(item);
          slots[gear.slot] = item.id;
        }
      }
      // Une fiole (Idan, 2026-10-29) : 5 % de chance, d'une sorte tirée au hasard, dans le premier emplacement de ceinture.
      const potionChance = Number(startingEquipmentGeneration.potion_chance);
      if (potionRows.length && random() < (Number.isFinite(potionChance) ? potionChance : 0.05)) {
        const potion = {...potionItem(character, randomChoice(potionRows)), slot:"belt_item_1"};
        items.push(potion);
        slots.belt_item_1 = potion.id;
      }
      // La main secondaire, en dernier pour ne rien changer aux autres tirages.
      const offHand = offHandItem(character, primary);
      if (offHand) {
        items.push(offHand);
        slots.weapon_set_1_off = offHand.id;
      }

      return {
        profile:{
          type:profile.type,
          scores:profile.scores,
          bestMagic:profile.bestMagic
        },
        armorClass,
        slots,
        items
      };
    }
    function calcReputation(character) {
      // Les trois résistances physiques comptent pour une seule (leur moyenne), comme l'ancienne Résistance physique.
      const physical = PHYSICAL_RESISTANCES.map(name => character.resistances[name]).filter(Number.isFinite);
      const pool = [
        ...fundamentalStats.map(r => character.stats[r.nom]),
        ...resistances.filter(r => !PHYSICAL_RESISTANCES.includes(r.nom)).map(r => character.resistances[r.nom]),
        ...(physical.length ? [sum(physical) / physical.length] : [])
      ].filter(Number.isFinite);

      const martialTop = numericSkillValues(character.skills.martial).sort((a,b)=>b-a).slice(0,3);
      const magicTop = numericSkillValues(character.skills.magic).sort((a,b)=>b-a).slice(0,3);
      pool.push(...martialTop, ...magicTop);
      pool.push(
        maxNumeric(numericSkillValues(character.skills.craft)),
        maxNumeric(numericSkillValues(character.skills.animal)),
        maxNumeric(numericSkillValues(character.skills.camp)),
        maxNumeric(numericSkillValues(character.skills.physiology))
      );
      const socialMax = maxNumeric(numericSkillValues(character.skills.social));
      pool.push(socialMax, socialMax);

      const positive = pool.filter(v => v > 0);
      const mean = sum(positive) / positive.length;
      const max = Math.max(...positive);
      const min = Math.min(...positive);
      const calculated = mean
        * (1 + character.stats.Charisme / 100)
        * (1 + max / 100)
        * (1 + min / 100);

      character.reputationBreakdown = {
        pool: positive,
        mean,
        max,
        min,
        calculated,
        careerDelta: character.reputationCareerDelta || 0
      };
      return calculated + (character.reputationCareerDelta || 0);
    }

    // Recalcul de la part calculée après progression (doc 09, Idan, 2026-11-08 : « brancher le recalcul ») : même formule
    // qu'à la création, sur les valeurs du jour ; le delta de carrière est gardé tel quel.
    function recalculateReputation(character) {
      if (!character?.stats || !character?.skills) return null;
      const before = Number(character.reputation) || 0;
      const after = calcReputation(character);
      if (!Number.isFinite(after)) return null;
      character.reputation = after;
      return {before, after};
    }

    // Affinité avec le capitaine qui recrute (09 §4 ; Idan, 2026-10-20) : ±20 % au plus, une bonne
    // affinité fait baisser le salaire demandé. Pas de capitaine (capitaine lui-même, ennemis) : facteur 1.
    function salaryAffinityFactor(character, captain) {
      const result = captain && options.affinity ? options.affinity.affinity(captain, character) : null;
      if (!result?.ok) return {affinity: null, factor: 1};
      return {affinity: result.total, factor: 1 - constant("salary.affinity.max_effect", 0.2) * result.total / 100};
    }

    // Salaire demandé (09 §4) pour une affinité avec le capitaine donnée (null : facteur 1). Aussi le salaire théorique d'un
    // membre de la compagnie, avec ses valeurs du jour (renégociation salariale, Idan, 2026-11-04 ; salary-review.js).
    function salaryDemand(character, affinityTotal = null) {
      const base = Math.max(1, character.reputation / 30);
      const pretensions = 1 + (character.salaryPretension - 35) / 100;
      const intelligence = 1 + 0.25 * Math.pow((character.stats.Intelligence - 100) / 100, 2);
      const factor = affinityTotal == null ? 1 : 1 - constant("salary.affinity.max_effect", 0.2) * affinityTotal / 100;
      return Math.round(10 * base * pretensions * intelligence * factor);
    }

    function calcSalary(character, captain = null) {
      return salaryDemand(character, salaryAffinityFactor(character, captain).affinity);
    }

    function choosePeople(captain) {
      const peopleBonus = constant("generation.captain.people_bonus_pp", 9) / 100;
      const otherMalus = constant("generation.captain.other_people_malus_pp", -1) / 100;
      return weightedChoice(peopleRows.map(row => ({
        value: row.nom,
        weight: Math.max(0.000001, Number(row.probabilite_de_base) + (captain ? (row.nom === captain.people ? peopleBonus : otherMalus) : 0))
      })));
    }

    function chooseCulture(people, captain) {
      const cultures = culturesForPeople(people);
      if (!cultures.length) throw new Error(`No culture configured for ${people}`);
      const multiplier = constant("generation.captain.culture_weight_multiplier", 2);
      return weightedChoice(cultures.map(culture => ({
        value: culture,
        weight: captain && culture === captain.culture ? multiplier : 1
      })));
    }

    function chooseOrigin(culture) {
      const origins = originsForCulture(culture);
      if (!origins.length) throw new Error(`No social origin configured for ${culture}`);
      return randomChoice(origins);
    }

    function chooseAncestry(people, captain) {
      const peopleConfig = peopleByName.get(people);
      const presence = Number(peopleConfig?.probabilite_d_ascendance) || 0;
      if (random() >= presence) return {name: null, level: null, levelName: null};

      const compatible = compatibleAncestries(people);
      if (!compatible.length) throw new Error(`No ancestry compatibility configured for ${people}`);
      const captainMultiplier = constant("generation.captain.ascendance_weight_multiplier", 2);
      const name = weightedChoice(compatible.map(entry => ({
        value: entry.name,
        weight: entry.weight * (
          captain && captain.people === people && captain.ascendance === entry.name
            ? captainMultiplier
            : 1
        )
      })));
      const level = rollAncestryLevel();
      return {name, level: level.level, levelName: level.name};
    }

    function validateForcedIdentity({people, culture, origin, ascendance}) {
      if (!peopleByName.has(people)) throw new Error(`Unknown people: ${people}`);
      if (culture && !isCultureCompatible(people, culture)) throw new Error(`Culture ${culture} is not compatible with ${people}`);
      if (culture && origin && !isOriginCompatible(culture, origin)) throw new Error(`Origin ${origin} is not compatible with ${culture}`);
      if (ascendance && !isAncestryCompatible(people, ascendance)) throw new Error(`Ancestry ${ascendance} is not compatible with ${people}`);
    }

    function createMercenary(createOptions = {}) {
      const captain = createOptions.captain ?? null;
      const people = createOptions.forcedPeople || choosePeople(captain);
      const culture = createOptions.forcedCulture || chooseCulture(people, captain);
      const origin = createOptions.forcedOrigin || chooseOrigin(culture);
      let ancestry;

      if (Object.prototype.hasOwnProperty.call(createOptions, "forcedAscendance")) {
        const forced = createOptions.forcedAscendance || null;
        // « draw » : niveau tiré comme pour une ascendance naturelle (mesures du besoin en avatars).
        const drawn = forced && createOptions.forcedAscendanceLevel === "draw" ? rollAncestryLevel() : null;
        ancestry = drawn ? {name: forced, level: drawn.level, levelName: drawn.name} : forced ? {
          name: forced,
          level: Number(createOptions.forcedAscendanceLevel) || 3,
          levelName: ancestryLevels.find(x => x.level === (Number(createOptions.forcedAscendanceLevel) || 3))?.nom || null
        } : {name:null, level:null, levelName:null};
      } else {
        ancestry = chooseAncestry(people, captain);
      }

      validateForcedIdentity({people, culture, origin, ascendance: ancestry.name});

      const alignment = createOptions.forcedAlignment || chooseAlignment(people, culture, captain);
      const identity = {
        people,
        culture,
        origin,
        alignment,
        ascendance: ancestry.name,
        ascendanceLevel: ancestry.level
      };

      const trace = {
        identity: {
          ...identity,
          ascendanceLevelName: ancestry.levelName,
          alignmentPrincipal: alignmentGeneration.culture_overrides?.[culture] || peopleByName.get(people)?.alignement_principal || null,
          alignmentPrincipalSource: alignmentGeneration.culture_overrides?.[culture] ? "culture" : "people",
          alignmentDistribution: alignmentDistributionForPeople(people, culture, captain),
          alignmentCaptainInfluence: captain?.alignment ? {
            alignment: captain.alignment,
            bonusPp: constant("generation.captain.alignment_bonus_pp", 15)
          } : null
        },
        characteristics: {},
        resistances: {},
        skills: {},
        cosmetics: cosmeticFields.map(target => ({
          target,
          status: target === "Nom du mercenaire" ? "generated" : "deferred",
          reason: target === "Nom du mercenaire"
            ? "Nom provisoire généré actuellement."
            : "Champ cosmétique : sera généré après le profil mécanique et pourra dépendre de ses caractéristiques."
        })),
        pending: []
      };

      const base = generateBaseCharacteristics(trace);
      const generatedIdentity = createOptions.name ? null : nameGenerator(people, createOptions.id, culture);
      const fullName = createOptions.name || (typeof generatedIdentity === "string" ? generatedIdentity : generatedIdentity?.name) || people;
      const character = {
        id: createOptions.id ?? null,
        name: fullName,
        firstName: createOptions.firstName || (generatedIdentity && typeof generatedIdentity === "object" ? generatedIdentity.firstName : null) || null,
        familyName: createOptions.familyName || (generatedIdentity && typeof generatedIdentity === "object" ? generatedIdentity.familyName : null) || null,
        // Réservoir et sexe du nom tiré, pour le réaccorder au sexe de l'avatar (game-core/names.js).
        naming: (generatedIdentity && typeof generatedIdentity === "object" ? generatedIdentity.naming : null) || null,
        role: createOptions.role || "Mercenaire",
        people,
        culture,
        origin,
        alignment,
        ascendance: ancestry.name,
        ascendanceLevel: ancestry.level,
        ascendanceLevelName: ancestry.levelName,
        stats: base.stats,
        resistances: base.resistances,
        age: null,
        size: null,
        corpulence: null,
        biography: null,
        reputationCareerDelta: Number(createOptions.reputationCareerDelta) || 0,
        generationTrace: trace
      };

      applyIdentityStatModifiers(character, identity, trace);
      applyNoSchoolCompensation(character, trace);
      character.skills = generateRawSkills(character, identity, trace);
      applySkillModifiers(character.skills, identity, trace);
      generateBinaryAptitudes(character.skills, identity, trace);
      character.weaponPreferences = computeWeaponPreferences(character.skills);
      const startingSpells = drawStartingSpells(character);
      character.spells = startingSpells.known;
      trace.spells = startingSpells.draws;
      // Domaine (Idan, 2026-11-01) : choisi d'après les tirages, puis accentué ; les préférences d'armes suivent.
      const domainChoice = chooseDomain(character, createOptions.forcedDomain);
      character.domain = domainChoice.code;
      const domainMoves = accentuateDomain(character, domainChoice, trace);
      trace.domain = {code: domainChoice.code, scores: domainChoice.profile.scores, tippedBySpell: domainChoice.tipped, forced: Boolean(domainChoice.forced), moves: domainMoves};
      if (domainMoves.length) character.weaponPreferences = computeWeaponPreferences(character.skills);
      trace.mageSpell = grantMageSpell(character);
      trace.unpracticed = clearUnpracticedSkills(character, trace);
      if (trace.unpracticed.length) character.weaponPreferences = computeWeaponPreferences(character.skills);
      if (createOptions.captainChoices) trace.captainChoices = applyCaptainChoices(character, createOptions.captainChoices, trace);

      character.salaryPretension = rollDice(10,6);
      character.pvMax = Math.ceil(3 * (
        character.stats.Constitution
        + 0.2 * character.stats.Endurance
        + 0.1 * character.stats.Volonté
      ));
      character.pv = character.pvMax;
      character.mana = character.stats["Réserve de mana"];
      character.reputation = calcReputation(character);
      const startingEquipment = generateStartingEquipment(character);
      character.equipment = {
        profile: startingEquipment.profile,
        armorClass: startingEquipment.armorClass,
        slots: startingEquipment.slots
      };
      character.items = startingEquipment.items;
      character.salary = calcSalary(character, captain);
      // Magie en armure (Idan, 2026-11-09 : « Les nains comment 2D6 de magie en armure, tous les autres à 1 ») : tirée en
      // dernier, pour ne rien changer aux autres tirages.
      if (skillByName.has("Magie en armure")) {
        const dwarf = character.people === "Nain";
        const dice = constant("generation.magic_armor.dwarf_d6", 2);
        setRawSkill(character.skills, trace, "martial", "Magie en armure",
          dwarf ? rollDice(dice, 6) : constant("generation.magic_armor.base", 1),
          {rawFormula: dwarf ? dice + "D6 (nain)" : "1"});
      }

      trace.derived = {
        pvMax: {formula: "ceil(3 × (Constitution + 0,2×Endurance + 0,1×Volonté))", value: character.pvMax},
        mana: {formula: "Réserve de mana", value: character.mana},
        salaryPretension: {formula: "10D6", value: character.salaryPretension},
        reputation: {value: character.reputation},
        salary: {
          formula: "round(10 × max(1, Réputation / 30) × FacteurPrétentions × FacteurIntelligence × FacteurAffinité)",
          ...salaryAffinityFactor(character, captain),
          value: character.salary
        },
        weaponPreferences: character.weaponPreferences,
        startingEquipment: {
          profile: character.equipment.profile,
          armorClass: character.equipment.armorClass,
          itemIds: character.items.map(item => item.id)
        }
      };

      // À la naissance, le domaine suit le titre (Idan, 2026-12-24 : « Option 1 ») : un mage né avec une hache double et la
      // Force qui va avec naît au combat rapproché, plutôt que d'y passer au premier matin. Pas pour un domaine imposé
      // (l'escouade de départ) ni pour le capitaine (ses choix de création décident).
      if (options.titleDomain && !createOptions.forcedDomain && !createOptions.captainChoices && character.role !== "Capitaine") {
        const titled = options.titleDomain(character);
        if (titled && DOMAIN_CODES.includes(titled) && titled !== character.domain) {
          trace.domain.byTitle = {from: character.domain, to: titled};
          character.domain = titled;
        }
      }

      return character;
    }

    function createCaptain(createOptions = {}) {
      return createMercenary({
        ...createOptions,
        captain: null,
        forcedAscendanceLevel: createOptions.forcedAscendance ? 3 : null,
        role: createOptions.role || "Capitaine"
      });
    }

    function rollInitialSquadSize(captain) {
      const hasAscendance = Boolean(captain.ascendance);
      switch (captain.people) {
        case "Ogre":
          return roll(3) + (hasAscendance ? 0 : 1);
        case "Elfe":
        case "Reptilien":
        case "Homme-bête":
          return rollDice(2,6) + (hasAscendance ? 0 : 3);
        case "Nain":
        case "Orc":
        case "Humain":
          return rollDice(3,6) + (hasAscendance ? 0 : 4);
        case "Gnome":
        case "Gobelin":
        case "Halfling":
          return rollDice(4,6) + (hasAscendance ? 0 : 6);
        default:
          return rollDice(2,6) + 3;
      }
    }

    // Garde-fou de l'escouade initiale (Idan, 2026-11-01 : « Il faut 1 mage / 1 distance et 1 CAC sur une escouade. On peut
    // forcer la génération d'un ou deux mercenaires en plus si la chance n'a pas souri ») : pour chaque domaine absent de
    // l'escouade (le capitaine ne compte pas), un mercenaire de plus, du même peuple et de la même culture. On le tire
    // normalement jusqu'à generation.initial_squad.domain_attempts fois ; si aucun tirage ne tombe dans le domaine, le
    // dernier est tiré avec ce domaine imposé (et accentué vers lui). L'escouade compte toujours au moins 1 mercenaire :
    // au plus 2 en plus. Chaque place en plus ne prend qu'un identifiant, quel que soit le nombre de tirages.
    function createInitialSquad(captain, createOptions = {}) {
      const count = rollInitialSquadSize(captain);
      const nextId = index => typeof createOptions.nextId === "function" ? createOptions.nextId(index) : null;
      const draw = (id, extra = {}) => createMercenary({
        ...createOptions,
        captain,
        forcedPeople: captain.people,
        forcedCulture: captain.culture,
        role: createOptions.role || "Mercenaire initial",
        id,
        ...extra
      });
      const squad = Array.from({length: count}, (_, index) => draw(nextId(index)));
      const missing = DOMAIN_CODES.filter(code => !squad.some(m => m.domain === code));
      const attempts = Math.max(1, constant("generation.initial_squad.domain_attempts", 30));
      for (const code of missing) {
        const id = nextId(squad.length);
        let recruit = null, tries = 0;
        while (!recruit && tries < attempts) {
          tries++;
          const candidate = draw(id);
          if (candidate.domain === code) recruit = candidate;
        }
        if (!recruit) { tries++; recruit = draw(id, {forcedDomain: code}); }
        recruit.generationTrace.squadGuard = {domain: code, attempts: tries, forced: recruit.generationTrace.domain.forced};
        squad.push(recruit);
      }
      return squad;
    }

    function classifySkill(skill) {
      if (skill.nom === "Sort à créer") return {status:"placeholder", reason:"Sort placeholder, pas une compétence initiale."};
      if (skill.mercenaire === false) return {status:"disabled", reason:"Pas tirée pour les mercenaires (skills.json, mercenaire)."};
      if (skill.nom === "Combat à une main") return {status:"derived", rule:"Max arme de mêlée 1 main × Rand(0,8 ; 1,2)"};
      if (skill.niveau === "Sous-catégorie" && String(skill.domaine || "").includes("Martial")) return {status:"generated", rule:"Martial 1D20 / 2D20"};
      if (skill.parent === "Compagnon animal") return {status:"generated", rule:"Animal"};
      if (skill.nom === "Compagnon animal") return {status:"derived", rule:"Max × Rand(0,8 ; 1,2)"};
      if (skill.domaine === "Magie" && skill.niveau === "Catégorie") return {status:"generated", rule:"École de magie"};
      if (skill.domaine === "Camp" && skill.niveau === "Catégorie") return {status:"generated", rule:"Camp 6D6 pondéré"};
      if (skill.parent === "Artisanat") return {status:"generated", rule:"Artisanat 6D6 pondéré"};
      if (skill.nom === "Pièges") return {status:"derived", rule:`Moyenne(Intelligence, Perception) × Rand(0,8 ; 1,2) × ${String(constant("generation.martial.stat_skill_factor", 0.5)).replace(".", ",")}`};
      if (skill.nom === "Discrétion") return {status:"derived", rule:`Moyenne(Dextérité, Perception, Esquive) × Rand(0,8 ; 1,2) × ${String(constant("generation.martial.stat_skill_factor", 0.5)).replace(".", ",")}`};
      if (skill.nom === "Combat à deux armes") return {status:"derived", rule:"Max arme de mêlée 1 main × Rand(0,8 ; 1,2)"};
      if (skill.nom === "Combat à mains nues") return {status:"derived", rule:`Moyenne(Force, Dextérité) × Rand(0,8 ; 1,2) × ${String(constant("generation.martial.stat_skill_factor", 0.5)).replace(".", ",")}`};
      if (skill.nom === "Combat à deux mains") return {status:"derived", rule:"Max arme de mêlée 2 mains × Rand(0,8 ; 1,2)"};
      if (skill.nom === "Armes naturelles") return {status:"generated", rule:"0 puis modificateurs"};
      if (skill.nom === "Magie en armure") return {status:"generated", rule:"Nains 2D6, autres 1"};
      if (skill.nom === "Régénération") return {status:"generated", rule:"0 puis modificateurs"};
      if (skill.domaine === "Social" && skill.niveau === "Catégorie") return {status:"generated", rule:"10D6"};
      if (skill.niveau === "Catégorie" && skill.domaine === "Martial") {
        const children = childrenByParent.get(skill.nom) || [];
        return children.length
          ? {status:"derived", rule:"Max × Rand(0,8 ; 1,2)"}
          : {status:"pending", reason:"Catégorie martiale sans sous-catégorie et sans tirage brut défini."};
      }
      if (skill.niveau === "Aptitude") {
        const configured = binaryAptitudeRows.find(r => r.aptitude === skill.nom);
        if (configured) {
          if (configured.mode === "disabled") {
            return {status:"binary-disabled", reason:configured.reason || "Désactivée pour cette version."};
          }
          if (configured.mode === "automatic" || configured.mode === "probability") {
            return {status:"binary", rule:configured.mode === "automatic" ? "Automatique selon identité" : "Probabilité selon identité/profil"};
          }
          return {status:"binary-pending", reason:"Aptitude binaire sans règle de génération."};
        }
        return {status:"catalog", reason:"Acquisition/effet hors pipeline brut actuel."};
      }
      return {status:"catalog", reason:"Pas de règle de génération brute V1."};
    }

    function auditReferenceData() {
      const issues = [];
      const peopleProbability = sum(peopleRows.map(r => Number(r.probabilite_de_base) || 0));
      const ancestryLevelProbability = sum(ancestryLevelRows.map(r => Number(r.probabilite_de_base) || 0));
      if (Math.abs(peopleProbability - 1) > 1e-9) issues.push(`People probability sum = ${peopleProbability}`);
      if (Math.abs(ancestryLevelProbability - 1) > 1e-9) issues.push(`Ancestry level probability sum = ${ancestryLevelProbability}`);

      for (const p of peopleRows) {
        if (!culturesForPeople(p.nom).length) issues.push(`No culture for ${p.nom}`);
        if (!compatibleAncestries(p.nom).length) issues.push(`No ancestry compatibility for ${p.nom}`);
        const alignmentDistribution = alignmentDistributionForPeople(p.nom);
        const alignmentProbability = sum(alignmentDistribution.map(x => x.probability));
        if (!p.alignement_principal || !alignmentRows.some(a => a.nom === p.alignement_principal)) {
          issues.push(`Invalid principal alignment for ${p.nom}: ${p.alignement_principal || "missing"}`);
        }
        if (Math.abs(alignmentProbability - 1) > 1e-9) {
          issues.push(`Alignment probability sum for ${p.nom} = ${alignmentProbability}`);
        }
      }
      for (const c of cultureRows) {
        if (!originsForCulture(c.nom).length) issues.push(`No origin for ${c.nom}`);
      }

      const requiredEquipmentSlots = ["armor","weapon_set_1_main","weapon_set_2_main","ring_1","ring_6","belt_item_1","belt_item_4","mount"];
      const equipmentSlotIds = new Set(equipmentSlotRows.map(row => row.id));
      for (const slot of requiredEquipmentSlots) if (!equipmentSlotIds.has(slot)) issues.push(`Missing equipment slot ${slot}`);
      for (const armorClass of ["Vêtement","Légère","Intermédiaire","Lourde"]) {
        if (!baseArmorRows.some(row => row.type_armure === armorClass)) issues.push(`Missing armor class ${armorClass}`);
      }
      for (const anchor of startingEquipmentGeneration.rows || []) {
        const total = Number(anchor.t1) + Number(anchor.t2) + Number(anchor.t3);
        if (Math.abs(total - 1) > 1e-9) issues.push(`Equipment tier probability sum at reputation ${anchor.reputation} = ${total}`);
      }

      const skillCoverage = skillRows.map(skill => ({name: skill.nom, ...classifySkill(skill)}));
      const matrixCoverage = matrixRows.map(row => {
        if (["Caractéristique","Résistance"].includes(row.type)) {
          const known = charByName.has(row.cible) || (row.cible === PHYSICAL_GROUP && PHYSICAL_RESISTANCES.every(n => charByName.has(n)));
          return {target: row.cible, type: row.type, status: known ? "active" : "missing-target"};
        }
        if (row.type === "Compétence") {
          const skill = skillByName.get(row.cible);
          if (!skill) return {target:row.cible, type:row.type, status:"missing-target"};
          const classification = classifySkill(skill);
          return {
            target: row.cible,
            type: row.type,
            status: ["generated","derived","binary"].includes(classification.status) ? "active" : classification.status === "disabled" ? "disabled" : "blocked",
            reason: classification.reason || null
          };
        }
        return {target:row.cible, type:row.type, status:"ignored"};
      });

      const characteristicCoverage = characteristicRows
        .filter(r => r.genere_a_la_creation === true)
        .map(r => {
          if (r.famille === CORE_STAT_FAMILY || r.famille === RESISTANCE_FAMILY) return {name:r.nom,status:"generated"};
          if (r.nom === "Réputation") return {name:r.nom,status:"derived"};
          if (r.nom === "Prétentions salariales") return {name:r.nom,status:"generated"};
          if (r.nom === "Nom du mercenaire") return {name:r.nom,status:"generated"};
          if (r.famille === "Cosmétique") return {
            name:r.nom,
            status:r.nom === "Nom du mercenaire" ? "generated" : "cosmetic",
            reason:"Champ descriptif non-codant, généré après le profil mécanique."
          };
          return {name:r.nom,status:"catalog"};
        });

      return {
        counts: {
          peoples: peopleRows.length,
          cultures: cultureRows.length,
          ancestryCompatibilities: ancestryCompatRows.length,
          cultureOriginCompatibilities: cultureOriginRows.length,
          matrixRows: matrixRows.length,
          skills: skillRows.length,
          generatedCharacteristics: characteristicRows.filter(r => r.genere_a_la_creation === true).length,
          binaryAptitudes: binaryAptitudeRows.length,
          baseArmors: baseArmorRows.length,
          equipmentSlots: equipmentSlotRows.length
        },
        probabilities: {peopleProbability, ancestryLevelProbability},
        issues,
        characteristicCoverage,
        skillCoverage,
        matrixCoverage,
        cosmetics: characteristicCoverage
          .filter(x => x.status === "cosmetic")
          .map(x => ({target:x.name,reason:x.reason})),
        pending: skillCoverage
          .filter(x => x.status === "pending")
          .map(x => ({target:x.name,reason:x.reason})),
        binaryPending: skillCoverage
          .filter(x => x.status === "binary-pending")
          .map(x => ({target:x.name,reason:x.reason})),
        binaryDisabled: skillCoverage
          .filter(x => x.status === "binary-disabled")
          .map(x => ({target:x.name,reason:x.reason}))
      };
    }

    return {
      createMercenary,
      createCaptain,
      // Le domaine comme à la naissance (doc 02), refait sur ses valeurs du jour par l'onglet Compétences de la fiche
      // (game-core/combat-style.js ; Idan, 2026-12-20).
      chooseDomain,
      salaryDemand,
      recalculateReputation,
      createInitialSquad,
      rollInitialSquadSize,
      auditReferenceData,
      culturesForPeople,
      originsForCulture,
      compatibleAncestries,
      isAncestryCompatible,
      isCultureCompatible,
      isOriginCompatible,
      alignmentDistributionForPeople,
      adjacentAlignments,
      equipmentTierDistribution,
      startingStockWeight,
      createStartingStock,
      createStartingArmorStock,
      createStartingBootsStock,
      createStartingBeltStock,
      createStartingAmuletStock,
      createStartingCapeStock,
      createStartingGlovesStock,
      createStartingPantsStock,
      createStartingRingStock,
      createStartingHelmetStock,
      createStartingPotionStock,
      potionItem,
      createItemByName,
      createLootItem,
      createChestItem,
      people: () => peopleRows.map(r => r.nom),
      alignments: () => alignmentRows.map(r => r.nom),
      ancestries: () => ancestryRows.map(r => r.nom),
      normalizeKey
    };
  }

  return {createGenerator, normalizeKey};
});
