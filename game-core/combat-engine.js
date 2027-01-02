"use strict";

(function(root,factory){
  // La grille carrée (game-core/combat-grid.js) : les cases et les arêtes du décor.
  const grid=typeof module!=="undefined"&&module.exports?require("./combat-grid.js"):root.MercenairesCombatGrid;
  // La courbe des jets (game-core/odds.js).
  const odds=typeof module!=="undefined"&&module.exports?require("./odds.js"):root.MercenairesOdds;
  // Le gabarit (body-size.js).
  const bodySize=typeof module!=="undefined"&&module.exports?require("./body-size.js"):root.MercenairesBodySize;
  // Les armes et leur catégorie (martial.js).
  const martial=typeof module!=="undefined"&&module.exports?require("./martial.js"):root.MercenairesMartial;
  // Le tier d'un objet et ses multiplicateurs (item-rules.js).
  const itemRules=typeof module!=="undefined"&&module.exports?require("./item-rules.js"):root.MercenairesItemRules;
  const api=factory(grid,odds,bodySize,martial,itemRules);
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.MercenairesCombat=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(CombatGrid,Odds,BodySize,Martial,ItemRules){
  // Les constantes de formula-constants.json (reference-tables.js).
  const Tables=globalThis.MercenairesTables||require("./reference-tables.js");
  // Les tirages au hasard (random.js).
  const Random=globalThis.MercenairesRandom||require("./random.js");
  // Les trois types physiques ; resistance : la résistance du corps à ce type (Idan, 2026-12-24 : « On remplace Résistance
  // physique par Contondant / Tranchant / Perforant »).
  const PHYSICAL_TYPES=[
    {name:"tranchant",weapon:"puissance_tranchante_base",armor:"resistance_tranchant",resistance:"Résistance au tranchant"},
    {name:"perforant",weapon:"puissance_perforante_base",armor:"resistance_perforant",resistance:"Résistance au perforant"},
    {name:"contondant",weapon:"puissance_contondante_base",armor:"resistance_contondant",resistance:"Résistance au contondant"}
  ];
  // « Résistance physique » reste le nom du groupe des trois : ce qui la donne (cape, Peau de pierre, salle d'entraînement)
  // les monte toutes les trois, et c'est la valeur des trois pour une créature qui n'en précise pas une seule.
  const PHYSICAL_GROUP="Résistance physique";
  const PHYSICAL_RESISTANCES=PHYSICAL_TYPES.map(t=>t.resistance);
  // Une source qui sert target sert-elle stat ?
  const servesStat=(target,stat)=>target===stat||(target===PHYSICAL_GROUP&&PHYSICAL_RESISTANCES.includes(stat));
  // Dégâts élémentaires (doc 12, Idan 2026-10-25) : la résistance du personnage et la valeur de l'armure portée.
  const ELEMENTS={
    feu:{resistance:"Résistance au feu",armor:"resistance_brulant"},
    froid:{resistance:"Résistance au froid",armor:"resistance_glacant"},
    foudre:{resistance:"Résistance à la foudre",armor:"resistance_foudroyant"},
    // Poison (Crachat de venin ; Idan, 2026-10-27) : seule la Résistance au poison protège, l'armure ne compte pas.
    poison:{resistance:"Résistance au poison",armor:null}
  };
  // Les types qu'une arme peut se voir ajouter (Idan, 2026-12-24 : « On passe à "ajoute un choix" ») : une gemme de Feu,
  // de Glace ou de Foudre ajoute son élément aux choix de l'arme (item.addedDamageTypes). Plus d'acide (Idan, 2026-12-28 :
  // « On vire les dégats corrosifs »).
  const ADDED_DAMAGE_TYPES=["feu","froid","foudre"];
  // Les résistances magiques, où l'Endurance compte aussi (Idan, 2026-12-24) : pas le poison.
  const MAGIC_ELEMENTS=["feu","froid","foudre"];

  function createCombatEngine(reference,options={}){
    const random=options.random||Math.random;
    // Altitude (doc 04 ; Idan, 2026-11-06) : options.heightOf(unit) = la hauteur de sa case (0 à 3), donnée par la carte.
    const heightOf=typeof options.heightOf==="function"?options.heightOf:null;
    // L'essoufflement (Idan, 2026-12-24) : options.combatTurn(unit) = le tour du combat (1 au premier), donné par l'écran ;
    // sans lui (la fiche, la préparation), personne ne s'essouffle.
    const combatTurn=typeof options.combatTurn==="function"?options.combatTurn:null;
    // Grille carrée : options.gridMap() = la carte des cases et des arêtes (combat-grid.js, createMap), donnée par l'écran.
    const gridMapOf=typeof options.gridMap==="function"?options.gridMap:()=>null;
    const rows={};
    for(const [name,payload] of Object.entries(reference||{})) rows[name]=payload?.rows||[];
    // Grille carrée (doc 04, « Le modèle de la case ») : le coût d'un pas, l'Esquive du terrain, la vue des arêtes.
    const grid=CombatGrid?CombatGrid.createCombatGrid({reference}):null;

    const weapons=rows.weapons||[];
    const armors=rows.baseArmors||[];
    const skills=rows.skills||[];
    // Les familles d'animaux (skills.json : les enfants de Compagnon animal ; animalValue, plus bas).
    const ANIMAL="Compagnon animal";
    const ANIMAL_FAMILIES=skills.filter(r=>r.parent===ANIMAL).map(r=>r.nom);
    const boots=rows.boots||[];
    const belts=rows.belts||[];
    const amulets=rows.amulets||[];
    const capes=rows.capes||[];
    const gloves=rows.gloves||[];
    const pants=rows.pants||[];
    const rings=rows.rings||[];
    const helmets=rows.helmets||[];
    const helmetByName=new Map(helmets.map(x=>[x.nom,x]));

    const weaponByName=new Map(weapons.map(x=>[x.nom,x]));
    const armorByCode=new Map(armors.map(x=>[x.code,x]));
    // Le tier d'un objet : son nom et ses multiplicateurs (item-tiers.json, item-rules.js).
    const tierModifiers=ItemRules.tierTable(rows.itemTiers);
    const skillByName=new Map(skills.map(x=>[x.nom,x]));
    // Équipement à bonus de caractéristique : l'emplacement et ses modèles (bottes, ceinture, amulette, cape, gants,
    // culotte, et les six bagues, qui se cumulent).
    const STAT_GEAR=[{slot:"boots",byName:new Map(boots.map(x=>[x.nom,x]))},{slot:"belt",byName:new Map(belts.map(x=>[x.nom,x]))},
      {slot:"amulet",byName:new Map(amulets.map(x=>[x.nom,x]))},{slot:"cape",byName:new Map(capes.map(x=>[x.nom,x]))},
      {slot:"gloves",byName:new Map(gloves.map(x=>[x.nom,x]))},{slot:"pants",byName:new Map(pants.map(x=>[x.nom,x]))},
      ...[1,2,3,4,5,6].map(k=>({slot:"ring_"+k,byName:new Map(rings.map(x=>[x.nom,x]))})),{slot:"head",byName:helmetByName}];
    // Écoles de magie (skills.json) et leurs deux écoles opposées.
    const MAGIC_SCHOOLS=skills.filter(x=>x.domaine==="Magie"&&x.niveau==="Catégorie").map(x=>x.nom);
    const opposites=school=>String(skillByName.get(school)?.ecoles_opposees||"").split(",").map(x=>x.trim()).filter(Boolean);

    function die(sides){ return Random.die(sides,random); }
    function d100(){ return die(100); }
    function clamp(v,min,max){ return Math.max(min,Math.min(max,v)); }
    function constant(code,fallback){ return Tables.constant(reference,code,fallback); }
    const ONE_HAND_DODGE=constant("combat.one_handed.dodge_factor",0.2);
    // La Force au tir (Idan, 2026-12-20 : la fronde, « Perception + Force/5 pour blesser, et B pour les dégâts ») : une arme
    // de tir marquée force_au_tir (weapons.json) ajoute cette part de la Force à la Perception pour blesser, et multiplie ses
    // dégâts par 2 × Force / 100, comme au corps à corps.
    const RANGED_FORCE_SHARE=constant("combat.ranged.force_share",0.2);
    const forceAtRange=weapon=>Boolean(weapon?.force_au_tir);
    // Partir fatigué (Idan, 2026-11-10 : « Il aura juste un malus de 20% de ses stats pour tout s'il commence le combat
    // encore fatigué ») : unit.fatigued, posé au début du combat (makeMissionUnit). Ses caractéristiques, résistances et
    // compétences comptent pour 1 − malus ; l'équipement en pourcentage suit. Ses PV max restent entiers (maxHp).
    const FATIGUE={malus:constant("combat.fatigue.malus",0.2)};
    // Les coefficients du mouvement, de l'initiative, des PV, du Courage, du tir et de la vitesse d'arme : un seul
    // endroit, lu dans formula-constants.json (inventaire d'uniformisation, A1). Les PV (formule pv-maximum-v1) n'y sont
    // pas encore : leurs coefficients restent ici, et la fiche les lit d'ici (equipment-effects.js).
    const MOVEMENT={endurance:constant("combat.movement.endurance_coefficient",0.25),
      will:constant("combat.movement.will_coefficient",0.1),divisor:constant("combat.movement.hex_divisor",15)};
    const INITIATIVE={intelligence:constant("combat.initiative.intelligence_coefficient",0.25),
      courage:constant("combat.initiative.courage_coefficient",0.1),will:constant("combat.initiative.will_coefficient",0.05)};
    const HP={factor:3,endurance:0.2,will:0.1};
    const COURAGE={will:constant("combat.courage.will_coefficient",0.25),
      intimidation:constant("combat.courage.intimidation_coefficient",0.25),
      outnumbered:constant("combat.courage.outnumbered_penalty_per_enemy",10),
      min:constant("combat.courage.min_hold_probability",5),max:constant("combat.courage.max_hold_probability",95),
      noWound:constant("combat.courage.no_wound_flee_multiplier",0.5),
      recoveryPerTurn:constant("combat.flee.recovery_bonus_per_turn",10)};
    const RANGED_FALLOFF={free:constant("combat.ranged.free_range_fraction",0.25),
      penalty:constant("combat.ranged.max_distance_delta_penalty",40)};
    const OPPORTUNITY_DODGE=constant("combat.opportunity.defender_dodge_multiplier",0.5);
    const HIT_CURVE={min:constant("combat.melee.hit.min",10),max:constant("combat.melee.hit.max",90),
      scale:constant("combat.melee.hit.scale",20)};
    const SPEED_MASTERY_DIVISOR=constant("combat.weapon.speed.mastery_divisor",400);
    function fatigueFactor(unit){ return unit?.fatigued?1-FATIGUE.malus:1; }
    // La même unité, reposée : les PV max, et la fin de mission (jets de mort, de blessure, durée de fatigue).
    function rested(unit){ return unit?.fatigued?{...unit,fatigued:false}:unit; }
    function skillValue(unit,group,name){ return (Number(unit?.character?.skills?.[group]?.[name])||0)*fatigueFactor(unit); }
    // Critiques (Idan, 2026-12-24 : « Ça me va très bien qu'un mec chanceux et bien équipé fasse plein de critiques ») :
    // plus de plafond, seulement un minimum.
    const CRIT={
      min:constant("combat.melee.crit.min",1),
      luckDivisor:constant("combat.melee.crit.luck_divisor",10),
      fumbleThreshold:constant("combat.melee.fumble.threshold",96)
    };
    // Aura du capitaine (Idan, 2026-10-24) : courage × son Courage + charisma × son Charisme, en Courage pour ses alliés
    // à range cases ou moins.
    const AURA={
      courage:constant("captain.aura.courage_ratio",0.35),
      charisma:constant("captain.aura.charisma_ratio",0.25),
      range:constant("captain.aura.range_hex",10),
      lieutenant:constant("lieutenant.aura.share",0.5)
    };
    const CHAIN={
      max:constant("combat.melee.chain.max_probability",100),
      rangedDivisor:constant("combat.ranged.chain.divisor",1.5)
    };
    // Approximation projectile V1 ; couloir de tir décidé par Idan le 2026-10-08.
    // Résistances (Idan, 2026-12-24) : une valeur par type de dégâts retire d'abord fixedShare × sa valeur en PV, puis son %
    // du reste ; à immunity ou plus, plus rien ; une valeur négative n'a pas de part fixe et ajoute des dégâts, jusqu'à min.
    // L'Endurance ajoute Endurance / enduranceDivisor aux trois résistances physiques, et Endurance / magicEnduranceDivisor
    // aux résistances magiques, feu, froid et foudre (Idan, 2026-12-24 : « On est endurant, on résiste aux petits coups de
    // froid, ou à un coup de jus ! »).
    const RESIST={
      fixedShare:constant("combat.resistance.fixed_share",0.5),
      enduranceDivisor:constant("combat.resistance.endurance_divisor",10),
      magicEnduranceDivisor:constant("combat.resistance.magic_endurance_divisor",20),
      immunity:constant("combat.resistance.immunity",100),
      min:constant("combat.elemental.protection_min",-50),
      backstabArmor:constant("combat.backstab.damage_type_resistance_multiplier",0.5)
    };
    const ELEMENTAL={min:RESIST.min};
    const WINDED={holdDivisor:constant("combat.speed_fatigue.hold_divisor",10),lossPerTurn:constant("combat.speed_fatigue.loss_per_turn",5)};
    const STEALTH={
      offset:constant("combat.stealth.offset",40),
      gap:constant("combat.stealth.gap_factor",2),
      distance:constant("combat.stealth.distance_factor",5),
      scale:constant("combat.stealth.scale",15),
      min:constant("combat.stealth.min",0.1),
      max:constant("combat.stealth.max",95),
      // L'éclaireur se cache comme derrière une couverture totale (Idan, 2026-11-09) : + scoutCover à sa Discrétion.
      scoutCover:constant("combat.stealth.cover_total",60),
      // Se cacher (Idan, 2026-11-17) : action rapide, s'il n'est pas encore repéré ; + hide, plus le « Se cacher » de sa case.
      hide:constant("combat.stealth.hide_bonus",10),
      scoutDistance:constant("combat.scout.distance",8)
    };
    // Poisons (Idan, 2027-01-01, tableau « Gemmes magiques », onglet Poisons) : les trois couleurs, le venin et la
    // protection (poisons.js ; poisons.json et combat.poison.*). Sans poisons.json, rien n'empoisonne.
    const Poisons=(globalThis.MercenairesPoisons||require("./poisons.js")).createPoisonRules({reference});
    const POISON={turns:Poisons.TURNS};
    // Décor (doc 04 ; Idan, 2026-11-06) : une case lente traversée par une charge ajoute fallPerSlowStep × (coût − 1) % de
    // chute. (La couverture est remplacée par l'Esquive du terrain : grille carrée, Idan, 2026-11-17.)
    const CHARGE_FALL={
      base:constant("combat.charge.base_fall_probability",2),
      perSlowStep:constant("combat.charge.fall_per_slow_step",5)
    };
    // Altitude : + hitPerLevel au Toucher par niveau au-dessus de la cible, autant de moins par niveau en dessous.
    const ALTITUDE={
      hitPerLevel:constant("combat.altitude.hit_per_level",10),
      climbCost:constant("combat.altitude.climb_cost",1),
      cliff:constant("combat.altitude.cliff",2),
      max:constant("combat.altitude.max",3)
    };
    // Taille (créatures sur plusieurs cases ; Idan, 2026-11-06 : « Un cheval, deux cases », une grande créature plus facile
    // à toucher « Oui » ; cases carrées, 2026-11-17 : « cheval 1×2 », « cerbère 2×2 », énorme 3×3, « Il se déplace par
    // rapport à sa tête ») : character.taille = normale (1 case), longue (1×2 : la tête et le corps derrière elle, une
    // monture), grande (2×2 : la tête, sa voisine à main gauche, et les deux cases derrière) ou énorme (3×3 : une case et les
    // 8 autour). unit.q, unit.r = sa case d'ancrage (la tête, le centre) ; unit.facing = son sens (0 est, 1 nord, 2 ouest,
    // 3 sud). Toutes les distances se mesurent de case la plus proche à case la plus proche.
    const SIZE={
      hit:{normale:0,longue:constant("combat.taille.toucher_longue",0),grande:constant("combat.taille.toucher_grande",10),
        enorme:constant("combat.taille.toucher_enorme",20)}
    };
    // Cases carrées (doc 04, « Passage aux cases carrées ») : q = la colonne, r = la ligne ; les 4 directions (est, nord,
    // ouest, sud) et les 8 autour (avec les diagonales).
    const HEX_DIRS=[{q:1,r:0},{q:0,r:-1},{q:-1,r:0},{q:0,r:1}];
    const AROUND=[{q:1,r:0},{q:1,r:-1},{q:0,r:-1},{q:-1,r:-1},{q:-1,r:0},{q:-1,r:1},{q:0,r:1},{q:1,r:1}];
    const SIZES=["normale","longue","grande","enorme"];
    // Combat à cheval (Idan, 2026-11-07 ; doc 04) : unit.mount = son cheval, une unité à part entière (PV, effets), posée
    // sous lui (mêmes cases) tant qu'il le monte ; mount.rider = le cavalier. Le couple a la taille du cheval (un destrier :
    // longue, 2 cases) et son déplacement ; un seul test de Courage pour les deux, avec le Courage et la Volonté partagés.
    const MOUNT={
      meleeLevel:constant("combat.monture.hauteur_cac",1),
      chargeForce:constant("combat.monture.force_charge",0.5),
      shareDivisor:constant("combat.monture.partage_diviseur",100)
    };
    // Charge aérienne (doc 04 ; Idan, 2026-11-09 : « ils peuvent charger en passant au dessus des ennemis. 50% de contre
    // charge en moins et tous les jets ( toucher/ blessé/ dégâts)X1.2 » ; « 50% de toucher en moins ») : bonus, le facteur
    // du chargeur (Toucher, dégâts) ; counter, celui du Toucher d'une contre-charge contre elle.
    const AERIAL={
      bonus:constant("combat.charge_aerienne.bonus",1.2),
      counter:constant("combat.charge_aerienne.contre_charge",0.5)
    };
    // Qui charge par les airs : une bête qui l'a « toujours », seule ou montée ; montée, son cavalier avec elle (« montée » :
    // seulement avec un cavalier ; Idan, 2026-11-09, le papillon géant). Une capacité de fiche (character.aerialCharge).
    function aerialCharger(unit){
      const m=mountOf(unit);
      if(m) return Boolean(m.character?.aerialCharge);
      return unit?.character?.aerialCharge==="toujours"||terrainSkillsOf(unit).some(s=>s.charge_aerienne==="toujours");
    }
    // Capacités de terrain (doc 04 ; Idan, 2026-11-09 : le vol des sangs féeriques, Déplacement aquatique, Respiration
    // aquatique, Déplacement sylvain ; terrain-skills.json) : un peuple, une culture, un sang à partir d'un niveau (3 :
    // bâtard), une invocation (son archétype).
    const terrainSkillRows=rows.terrainSkills||[];
    function terrainSkillsOf(unit){
      const c=unit?.character;
      if(!c||!terrainSkillRows.length) return [];
      return terrainSkillRows.filter(s=>(s.peuples||[]).includes(c.people)||(s.cultures||[]).includes(c.culture)
        ||(s.invocations||[]).includes(c.archetype)
        ||(s.ascendances||[]).some(a=>a.nom===c.ascendance&&(Number(c.ascendanceLevel)||0)>=(Number(a.niveau_min)||1)));
    }
    // Ce qu'elles lui donnent, case par case (grille carrée : terrain-skills.json, cases) : combat-grid.js, skillEffect.
    // Il vole par lui-même (le sang féerique) ; monté, c'est sa monture qui compte.
    function skillFlies(unit){ return !mountOf(unit)&&terrainSkillsOf(unit).some(s=>s.vol===true); }
    const MOUNT_SHARED=["Courage","Volonté"];
    // Gabarit (body-size.js) : les places du dortoir du peuple, ou celui de la monture. On ne monte qu'une bête plus grande
    // que soi.
    const sizes=BodySize.createBodySize(reference);
    const bodySize=unit=>sizes.of(unit?.character);
    function canRide(rider,mount){ return sizes.canRide(rider?.character,mount?.character); }
    function mountOf(unit){ const m=unit?.mount; return m&&m.alive!==false&&!m.offMap&&unit.alive!==false?m:null; }
    // Le couple : un cheval monté répond par son cavalier (Courage, sous-nombre).
    function pairOf(unit){ const r=unit?.rider; return r&&r.mount===unit&&r.alive!==false&&!r.offMap?r:unit; }
    function ridden(unit){ return pairOf(unit)!==unit; }
    function sizeOf(unit){
      const m=mountOf(unit);
      if(m) return sizeOf(m);
      const t=unit?.character?.taille; return SIZES.includes(t)?t:"normale";
    }
    function isLarge(unit){ return sizeOf(unit)!=="normale"; }
    // Les cases d'une taille posée en (q, r) avec le sens facing.
    function footprintAt(q,r,size="normale",facing=0){
      const f=((Number(facing)||0)%4+4)%4,d=HEX_DIRS[f],e=HEX_DIRS[(f+1)%4];
      if(size==="longue") return [{q,r},{q:q-d.q,r:r-d.r}];
      if(size==="grande") return [{q,r},{q:q+e.q,r:r+e.r},{q:q-d.q,r:r-d.r},{q:q+e.q-d.q,r:r+e.r-d.r}];
      if(size==="enorme") return [{q,r},...AROUND.map(x=>({q:q+x.q,r:r+x.r}))];
      return [{q,r}];
    }
    // Les cases d'un personnage (une case, ou son empreinte) ; d'une simple case, elle-même.
    function footprint(unit){
      if(!unit) return [];
      return unit.character?footprintAt(unit.q,unit.r,sizeOf(unit),unit.facing):[{q:unit.q,r:unit.r}];
    }
    // Plus facile à toucher : + SIZE.hit[taille] au Toucher (corps à corps, tir, sorts qui visent).
    function sizeHitBonus(defender){ return Number(SIZE.hit[sizeOf(defender)])||0; }
    const heightDiffOf=(attacker,defender)=>heightOf?(Number(heightOf(attacker))||0)-(Number(heightOf(defender))||0):0;
    // Mode sentinelle (Idan, 2026-11-06) : le tir de sentinelle gagne en précision (au Toucher) et enchaîne comme au corps à
    // corps (Enchaînement de tirs : diviseur par N au lieu de 1,5 × N).
    const SENTINEL={
      precision:constant("combat.sentinel.precision_bonus",20),
      chainDivisor:constant("combat.sentinel.chain_divisor",1)
    };
    const STRAY={
      initial:constant("combat.ranged.stray.initial_factor",0.35),
      decay:constant("combat.ranged.stray.decay_factor",0.5),
      coneAngle:constant("combat.ranged.stray.cone_angle",30),
      startRatio:constant("combat.ranged.stray.corridor_start_ratio",0.5)
    };
    const DUAL={dexterityBase:constant("combat.dual_wield.dexterity_denominator_base",2)};
    const BLOCK={
      min:constant("combat.shield.block.min_probability",5),
      max:constant("combat.shield.block.max_probability",80)
    };

    // Distance en losange (cases carrées) : une case en diagonale est à 2 cases. Le nom vient des hexagones.
    function hexDistance(a,b){ return Math.abs(a.q-b.q)+Math.abs(a.r-b.r); }
    // Distance entre deux personnages ou cases : de case la plus proche à case la plus proche (une grande créature).
    function axialDistance(a,b){
      if(!isLarge(a)&&!isLarge(b)) return hexDistance(a,b);
      let best=Infinity;
      for(const x of footprint(a)) for(const y of footprint(b)) best=Math.min(best,hexDistance(x,y));
      return best;
    }
    // Cases traversées par une ligne droite de a à b, extrémités comprises (ligne de vue : Brouillard, doc 12). Sur les
    // cases carrées, la ligne avance d'une case par pas, en diagonale quand il le faut (« si rien n'est dans la diago, ça
    // passe »). Un petit décalage fixe tranche quand la ligne passe exactement entre deux cases : toujours du même côté.
    function hexLine(a,b,nudge={q:1e-6,r:1e-6}){
      const n=Math.max(Math.abs(b.q-a.q),Math.abs(b.r-a.r)),cells=[];
      for(let i=0;i<=n;i++){
        const t=n?i/n:0;
        const x=a.q+(b.q-a.q)*t+(i&&i<n?nudge.q:0),y=a.r+(b.r-a.r)*t+(i&&i<n?nudge.r:0);
        cells.push({q:Math.round(x)||0,r:Math.round(y)||0}); // jamais −0 (une ligne poussée vers le négatif)
      }
      return cells;
    }
    // La ligne qui frôle (Idan, 2026-11-14 : « Frôler ne bloque pas ») : quand la ligne droite passe pile sur le bord entre
    // deux cases, hexLine choisit toujours le même côté (un mur collé à droite du tireur coupait plus de tirs qu'à gauche).
    // Les deux lignes, poussées d'un côté puis de l'autre (le décalage 1/2 ne longe aucun bord) ; identiques sans bord frôlé.
    function hexLineSides(a,b){
      return [hexLine(a,b,{q:1e-6,r:2e-6}),hexLine(a,b,{q:-1e-6,r:-2e-6})];
    }

    function itemBySlot(unit,slot){
      const id=unit.character.equipment?.slots?.[slot];
      return id?(unit.character.items||[]).find(x=>x.id===id)||null:null;
    }

    // Combat à deux armes CAC V1 : pendant l'attaque de la main secondaire (unit.attackHand === "off"), les
    // deux mains sont permutées : l'arme secondaire devient l'arme qui frappe et toutes les règles
    // (portée, maîtrise, prise, dégâts, recharge…) s'appliquent à elle.
    function activeWeaponItem(unit){ return unit.attackHand==="off"?offhandSlotItem(unit):itemBySlot(unit,"weapon_set_"+unit.activeSet+"_main"); }
    function activeOffhandItem(unit){ return unit.attackHand==="off"?itemBySlot(unit,"weapon_set_"+unit.activeSet+"_main"):offhandSlotItem(unit); }
    // Prise d'arme et mode deux mains V1 : une arme « 2 mains » exige une main secondaire vide (ni bouclier
    // ni seconde arme). Un objet rangé en main secondaire à côté d'elle, ou une arme « 2 mains » rangée en main
    // secondaire, n'est donc pas tenu : il ne bloque pas, ne frappe pas et ne ralentit pas.
    function offhandSlotItem(unit){
      const off=itemBySlot(unit,"weapon_set_"+unit.activeSet+"_off");
      if(!off) return null;
      const main=itemBySlot(unit,"weapon_set_"+unit.activeSet+"_main");
      if(Martial.isTwoHanded(weaponTemplate(main))||Martial.isTwoHanded(weaponTemplate(off))) return null;
      return off;
    }
    function armorItem(unit){ return itemBySlot(unit,"armor"); }
    // Le bouclier tenu en main : dans le set actif (Idan, 2026-11-09 : rangé dans l'autre set, il ne gêne pas les sorts).
    function heldShieldItem(unit){
      const items=[itemBySlot(unit,"weapon_set_"+unit.activeSet+"_main"),offhandSlotItem(unit)];
      return items.find(item=>item&&isShield(weaponTemplate(item)))||null;
    }
    // Bottes, ceinture, amulette et cape (Idan, 2026-10-24) : + bonus_t<tier> % de la valeur de base qu'elles servent
    // (Vitesse, Esquive, Perception pour les bottes ; Réserve de mana, Endurance, Courage pour la ceinture ; Puissance
    // magique, Volonté, Chance pour l'amulette ; Esquive, Discrétion pour la cape ; Pièges, Dextérité, Force pour les
    // gants ; Charisme, Intimidation pour la culotte ; Chance, Courage ou une école de magie pour chaque bague), ou
    // + bonus_t<tier> points quand
    // type_bonus vaut « points » (cape de résistance physique : la Résistance physique est trop petite pour un pourcentage).
    // Le Slip d'Affinité (« Affinité », en points) ne sert aucune valeur du combat : affinity.js l'ajoute à l'affinité.
    // Bague de magie (Idan, 2026-10-24) : − malus_opposees_t<tier> % de la maîtrise de base des deux écoles opposées à la
    // sienne (percent négatif). Plusieurs bagues identiques se cumulent : une ligne par bague.
    // Casques et chapeaux (Idan, 2026-10-25) : Constitution, Intelligence ou Compagnon animal ; le Casque de constitution
    // retire aussi malus_t<tier> % de la valeur de base de malus_caracteristique (Puissance magique), et sa Vitesse
    // (headgearSpeedPenalty).
    // baseValue : caractéristique, résistance ou compétence (Discrétion, Pièges, Intimidation, écoles de magie) ;
    // gearBonuses : une ligne par
    // objet qui la sert ;
    // statWithGear : la valeur bonifiée.
    function baseValue(unit,stat){
      const c=unit.character,f=fatigueFactor(unit);
      if(c.stats&&stat in c.stats) return (Number(c.stats[stat])||0)*f;
      if(c.resistances&&stat in c.resistances) return (Number(c.resistances[stat])||0)*f;
      if(c.resistances&&PHYSICAL_RESISTANCES.includes(stat)&&PHYSICAL_GROUP in c.resistances) return (Number(c.resistances[PHYSICAL_GROUP])||0)*f;
      for(const group of ["martial","social","magic","animal"]) if(c.skills?.[group]&&stat in c.skills[group]) return (Number(c.skills[group][stat])||0)*f;
      return 0;
    }
    function gearBonuses(unit,stat){
      const base=baseValue(unit,stat);
      return STAT_GEAR.map(({slot,byName})=>{
        const item=itemBySlot(unit,slot),template=item?byName.get(item.name):null;
        // Le Chapeau du dresseur sert les familles d'animaux, pas Compagnon animal seul (animalGearBonuses).
        if(!template||template.caracteristique===ANIMAL) return null;
        if(!servesStat(template.caracteristique,stat)){
          if(servesStat(template.malus_caracteristique,stat)){
            const malus=ItemRules.tierValue(template,"malus",item);
            return malus?{item,slot,percent:-malus,bonus:-base*malus/100}:null;
          }
          const malus=ItemRules.tierValue(template,"malus_opposees",item);
          return malus&&opposites(template.caracteristique).includes(stat)?{item,slot,percent:-malus,bonus:-base*malus/100}:null;
        }
        const value=ItemRules.tierValue(template,"bonus",item);
        if(template.type_bonus==="points") return {item,slot,points:value,bonus:value};
        return {item,slot,percent:value,bonus:base*value/100};
      }).concat(heldWeaponBonuses(unit,stat,base)).filter(Boolean);
    }
    // Armes tenues dans le set actif qui servent une caractéristique (weapons.json, bonus_caracteristique et
    // bonus_t1 à bonus_t4 ; Idan, 2026-10-29, par tier depuis le 2026-11-05) : Bâton long (Puissance magique), Bâton court
    // (Réserve de mana), Fouet (Charisme), Trident (Eau) : 5 / 10 / 15 / 20 % ; Marteau de guerre (Foudre), Épée à deux mains
    // (Feu) : 3 / 6 / 9 / 12 %. Deux bâtons courts se cumulent.
    const weaponTierValue=(weapon,prefix,item)=>ItemRules.tierValue(weapon,prefix,item);
    function heldWeaponBonuses(unit,stat,base){
      return [activeWeaponItem(unit),activeOffhandItem(unit)].map(item=>{
        const weapon=weaponTemplate(item),value=weaponTierValue(weapon,"bonus",item);
        return servesStat(weapon?.bonus_caracteristique,stat)&&value?{item,slot:"weapon",percent:value,bonus:base*value/100}:null;
      });
    }
    // Avec l'équipement, et les sorts en cours, posés et retirés par l'écran de combat : le malus du Gel
    // (unit.statMalus = {stats, malus}) et les bonus de la Transmutation (unit.statBuffs = {code: {stats, value, unit}} :
    // un pourcentage de la valeur de base, comme l'équipement, ou des points).
    // Les poisons retirent ensuite leur part (poisonLoss : Vitesse, Puissance magique, Force).
    function statWithGear(unit,stat){
      const value=baseValue(unit,stat)+gearBonuses(unit,stat).reduce((sum,x)=>sum+x.bonus,0)+spellStatBonus(unit,stat)
        -spellStatMalus(unit,stat);
      return value*(1-poisonLoss(unit,stat));
    }
    function spellStatBonus(unit,stat){
      let total=0;
      for(const fx of Object.values(unit?.statBuffs||{})){
        if(!(fx.stats||[]).some(x=>servesStat(x,stat))) continue;
        const value=Number(fx.value)||0;
        total+=fx.unit==="pourcentage"?baseValue(unit,stat)*value/100:value;
      }
      return total;
    }
    function spellStatMalus(unit,stat){
      const fx=unit?.statMalus;
      return fx&&(fx.stats||[]).some(x=>servesStat(x,stat))?Number(fx.malus)||0:0;
    }
    // Arme naturelle d'une créature invoquée (summon-archetypes.json, attaque) : son gabarit voyage avec l'objet.
    function weaponTemplate(item){ return item?item.template||weaponByName.get(item.name)||null:null; }

    function armorTemplate(item){
      if(!item) return null;
      const code=String(item.templateId||"").replace(/^armor:/,"");
      return armorByCode.get(code)||armors.find(x=>x.nom===item.name)||null;
    }


    // La catégorie d'une arme (martial.js) ; une arme naturelle ou de créature : celle de son objet.
    const arms=Martial.createMartial(reference);
    function weaponCategory(character,weapon){
      return arms.familyOf(weapon?.nom)
        || character.items?.find(x=>x.name===weapon?.nom)?.category
        || null;
    }

    function mastery(unit,weapon){
      const category=weaponCategory(unit.character,weapon);
      return {
        category,
        categoryScore:skillValue(unit,"martial",category),
        weaponScore:skillValue(unit,"martial",weapon?.nom)
      };
    }

    function isShield(weapon){
      return Martial.isShield(weapon);
    }

    // Combat à deux armes CAC V1 : une arme (pas un bouclier) dans chaque main du set actif.
    function isDualWielding(unit){
      const main=weaponTemplate(itemBySlot(unit,"weapon_set_"+unit.activeSet+"_main"));
      const off=weaponTemplate(offhandSlotItem(unit));
      return Boolean(main&&off&&!isShield(main)&&!isShield(off));
    }
    // Dextérité effective = Dextérité (avec les gants), ou Dextérité / (2 − maîtrise Combat à deux armes / 100) à deux armes.
    // Nunchaku (weapons.json, attaque_caracteristique, attaque_source et attaque_part ; Idan, 2026-10-29) : en attaquant
    // avec lui, + 10 % de sa Télékinésie en Dextérité.
    function attackStatBonus(unit,stat){
      const weapon=weaponTemplate(activeWeaponItem(unit));
      return weapon?.attaque_caracteristique===stat?(Number(weapon.attaque_part)||0)*statWithGear(unit,weapon.attaque_source):0;
    }
    // Malus de Dextérité des armures (Idan, 2026-12-24 : « je mettrai un malus de dextérité aux grosses armures » ; « on met
    // le malus de dextérité partout ») : base-armors.json, malus_dexterite_base, suivant le tier comme l'Esquive. Il
    // compte au Toucher, aux enchaînements, aux critiques et au blocage du bouclier.
    function armoredDexterity(unit){ return Math.max(0,statWithGear(unit,"Dextérité")-armorMobility(unit).dexterity); }
    function effectiveDexterity(unit){
      const dexterity=armoredDexterity(unit)+attackStatBonus(unit,"Dextérité");
      if(!isDualWielding(unit)) return dexterity;
      const skill=clamp(skillValue(unit,"martial","Combat à deux armes"),0,100);
      return dexterity/(DUAL.dexterityBase-skill/100);
    }
    // Plusieurs coups d'une arme naturelle (le cerbère, trois morsures ; Idan, 2026-11-09 : « Il a 3 attaques de morsures
    // séparés » ; « comme le combat à deux armes, chacune frappe une fois avec son propre jet ») : weapons.attaques.
    function strikeCount(unit){
      if(isDualWielding(unit)) return 1;
      return Math.max(1,Math.floor(Number(weaponTemplate(itemBySlot(unit,"weapon_set_"+unit.activeSet+"_main"))?.attaques)||1));
    }
    // Plusieurs coups par séquence : deux armes, ou une arme naturelle à plusieurs coups.
    function severalStrikes(unit){ return isDualWielding(unit)||strikeCount(unit)>1; }
    // Les mains qui peuvent frapper cette cible à cette distance, chacune avec son mode (arme principale d'abord).
    function usableHands(unit,distance){
      const hands=isDualWielding(unit)?["main","off"]:Array.from({length:strikeCount(unit)},()=>"main");
      return hands.map(hand=>withHand(unit,hand,()=>{
        const weapon=weaponTemplate(activeWeaponItem(unit));
        const mode=isRangedWeapon(weapon)?"ranged":"melee";
        return canAttackAtDistance(unit,distance,mode)?{hand,mode,weapon:weapon.nom}:null;
      })).filter(Boolean);
    }
    function withHand(unit,hand,fn){
      const before=unit.attackHand;
      unit.attackHand=hand==="off"?"off":undefined;
      try{ return fn(); }finally{ if(before===undefined) delete unit.attackHand; else unit.attackHand=before; }
    }

    function isRangedWeapon(weapon){
      return /Armes de tir|Armes à feu/.test(String(weapon?.domaine||""));
    }

    function isMeleeWeapon(weapon){
      return Boolean(weapon)&&!isRangedWeapon(weapon)&&!isShield(weapon);
    }

    // Prise d'arme (Idan, 2026-11-02) : une arme « Au choix » tenue seule l'est à une main par défaut, la main libre ;
    // elle n'est empoignée à deux mains que pour une attaque choisie à deux mains (unit.twoHandGrip, jusqu'à la
    // prochaine activation du combattant).
    function usesTwoHands(unit,weapon){
      if(!weapon) return false;
      if(Martial.isTwoHanded(weapon)) return true;
      return weapon.prise==="Au choix"&&!activeOffhandItem(unit)&&unit.twoHandGrip===true;
    }
    // Une arme « Au choix » tenue seule, l'autre main vide : on peut l'empoigner à deux mains.
    function canGripTwoHands(unit){
      const weapon=weaponTemplate(itemBySlot(unit,"weapon_set_"+unit.activeSet+"_main"));
      return weapon?.prise==="Au choix"&&!offhandSlotItem(unit);
    }
    // L'IA (ennemis, combat automatique) empoigne à deux mains quand Combat à deux mains vaut au moins Combat à une main.
    function prefersTwoHands(unit){
      const martial=unit.character?.skills?.martial||{};
      return (Number(martial["Combat à deux mains"])||0)>=(Number(martial["Combat à une main"])||0);
    }
    // Combat à une main (Idan, 2026-11-02) : une arme à une main tenue seule, l'autre main vide (le pistolet compris,
    // une arme « Au choix » tant qu'elle n'est pas empoignée à deux mains) : Esquive + 0,2 × Combat à une main.
    function fightsOneHanded(unit){
      const weapon=weaponTemplate(itemBySlot(unit,"weapon_set_"+unit.activeSet+"_main"));
      if(!weapon||isShield(weapon)||offhandSlotItem(unit)) return false;
      return weapon.prise==="1 main"||(weapon.prise==="Au choix"&&unit.twoHandGrip!==true);
    }
    function oneHandDodge(unit){
      return fightsOneHanded(unit)?ONE_HAND_DODGE*skillValue(unit,"martial","Combat à une main"):0;
    }

    // Malus de Discrétion des armures (Idan, 2026-11-12 : « je pense qu'il faudrait mettre des malus de discrétion sur les
    // grosses armures » ; les mêmes points que l'Esquive, validés) : base-armors.json, malus_discretion_base.
    function armorMobility(unit){
      const item=armorItem(unit),armor=armorTemplate(item);
      if(!armor) return {speed:0,dodge:0,stealth:0,dexterity:0};
      const q=tierModifiers(item);
      const malus=Number(q.multiplicateur_malus)||1;
      return {
        speed:(Number(armor.malus_vitesse_base)||0)*malus,
        dodge:(Number(armor.malus_esquive_base)||0)*malus,
        stealth:(Number(armor.malus_discretion_base)||0)*malus,
        dexterity:(Number(armor.malus_dexterite_base)||0)*malus
      };
    }
    // La Discrétion portée : les objets (cape) moins l'armure.
    function effectiveStealth(unit){ return Math.max(0,statWithGear(unit,"Discrétion")-armorMobility(unit).stealth); }

    // Vitesse combat effective CAC V1 : les malus de tous les objets tenus s'additionnent (arme principale et
    // main secondaire : seconde arme ou bouclier).
    function weaponSpeedPenalty(unit){
      return heldItemSpeedPenalty(unit,activeWeaponItem(unit))+heldItemSpeedPenalty(unit,activeOffhandItem(unit));
    }

    // Malus vitesse arme effectif V1, pour un objet tenu.
    function heldItemSpeedPenalty(unit,item){
      const weapon=weaponTemplate(item);
      if(!weapon) return 0;
      const q=tierModifiers(item),m=mastery(unit,weapon);
      const tierPenalty=(Number(weapon.malus_vitesse_arme_base)||0)*(Number(q.multiplicateur_malus)||1);
      const masteryFactor=Math.max(0,1-(m.categoryScore+m.weaponScore)/SPEED_MASTERY_DIVISOR);
      // Plus de malus divisé par deux pour une arme « Au choix » à deux mains (Idan, 2026-11-02).
      return Math.max(0,tierPenalty*masteryFactor);
    }

    // Poids du casque (Idan, 2026-10-25) : vitesse_t<tier> points de Vitesse en moins (Casque de constitution).
    function headgearSpeedPenalty(unit){
      const item=itemBySlot(unit,"head"),template=item?helmetByName.get(item.name):null;
      return template?ItemRules.tierValue(template,"vitesse",item):0;
    }

    // Essoufflement (Idan, 2026-12-24 : « La vitesse devrait décroître à chaque tour en fonction de l'endurance du
    // mercenaire » ; « la Vitesse tient Endurance / 10 tours, puis perd 5 % par tour » ; « Le plancher, c'est que le
    // mercenaire puisse avancer d'une case minimum ») : le % de Vitesse perdu à ce tour, de 0 à 100. La Vitesse ne
    // descend jamais sous 1, et le déplacement reste d'au moins une case (movementBase).
    function speedFatigue(unit){
      if(!combatTurn) return 0;
      const turn=Number(combatTurn(unit))||1,hold=Math.floor(statWithGear(unit,"Endurance")/WINDED.holdDivisor);
      return Math.min(100,Math.max(0,(turn-hold)*WINDED.lossPerTurn));
    }
    function freshSpeed(unit){
      return Math.max(1,(statWithGear(unit,"Vitesse")||1)-armorMobility(unit).speed-weaponSpeedPenalty(unit)-headgearSpeedPenalty(unit));
    }
    function effectiveSpeed(unit){
      const fresh=freshSpeed(unit),loss=speedFatigue(unit);
      return loss?Math.max(1,fresh*(1-loss/100)):fresh;
    }

    function effectiveDodge(unit){
      if(unit.prone) return 0;
      return Math.max(1,(statWithGear(unit,"Esquive")||1)-armorMobility(unit).dodge+oneHandDodge(unit));
    }

    // PV maximum (formula pv-maximum-v1) : ceil(3 × (Constitution + 0,2 × Endurance + 0,1 × Volonté)), avec l'équipement
    // et ce que le mercenaire a gagné en mission (Idan, 2026-10-25). Les ennemis gardent les PV de leur fiche (doc 17 §10).
    function maxHp(unit){
      if(unit?.fatigued) return maxHp(rested(unit));
      const c=unit?.character;
      if(c?.archetype) return Number(c.pvMax)||1;
      const score=statWithGear(unit,"Constitution")+HP.endurance*statWithGear(unit,"Endurance")+HP.will*statWithGear(unit,"Volonté");
      return Math.max(1,Math.ceil(HP.factor*score-1e-9));
    }

    function movementBase(unit){
      // À cheval, c'est le cheval qui marche.
      const m=mountOf(unit);
      if(m) return movementBase(m);
      const score=effectiveSpeed(unit)
        +MOVEMENT.endurance*statWithGear(unit,"Endurance")
        +MOVEMENT.will*statWithGear(unit,"Volonté");
      return Math.max(1,Math.ceil(score/MOVEMENT.divisor));
    }

    // Le Chapeau d'intelligence compte (Idan, 2026-10-25).
    function initiative(unit){
      return effectiveSpeed(unit)
        +INITIATIVE.intelligence*statWithGear(unit,"Intelligence")
        +INITIATIVE.courage*statWithGear(unit,"Courage")
        +INITIATIVE.will*statWithGear(unit,"Volonté");
    }

    function weaponRange(unit){
      const weapon=weaponTemplate(activeWeaponItem(unit));
      if(!weapon) return {min:1,max:1};
      const min=Number(weapon.portee_min_hex);
      const max=Number(weapon.portee_max_hex);
      return {
        min:Number.isFinite(min)&&min>0?min:1,
        max:Number.isFinite(max)&&max>0?max:1
      };
    }

    // Armes à feu — recharge V1 : une arme à recharge (skills.json, recharge_action_rapide) doit être chargée
    // pour tirer et se décharge après son tir ; une Action rapide recharge une arme. Pas de munitions ordinaires.
    // État propre à la mission : unit.unloaded liste les armes déchargées ; tout est chargé au départ.
    function needsLoading(weapon){
      return Boolean(skillByName.get(weapon?.nom)?.recharge_action_rapide);
    }
    function isLoaded(unit,item){
      return !item||!needsLoading(weaponTemplate(item))||!(unit.unloaded||[]).includes(item.id);
    }
    function heldUnloaded(unit){
      return [activeWeaponItem(unit),activeOffhandItem(unit)].find(item=>item&&!isLoaded(unit,item))||null;
    }
    function canReload(unit){ return Boolean(heldUnloaded(unit)); }
    // Recharge une arme tenue (arme principale d'abord) ; renvoie l'objet rechargé, ou null.
    function reload(unit){
      const item=heldUnloaded(unit);
      if(item) unit.unloaded=unit.unloaded.filter(id=>id!==item.id);
      return item;
    }

    function canAttackAtDistance(unit,distance,mode){
      if(!isLoaded(unit,activeWeaponItem(unit))) return false;
      const weapon=weaponTemplate(activeWeaponItem(unit));
      if(!weapon) return false;
      if(mode==="ranged"&&!isRangedWeapon(weapon)) return false;
      if(mode==="melee"&&!isMeleeWeapon(weapon)) return false;
      const range=weaponRange(unit);
      return distance>=range.min&&distance<=range.max;
    }

    function effectiveArmorResistance(unit,type){
      const item=armorItem(unit),armor=armorTemplate(item);
      if(!armor) return 0;
      const meta=PHYSICAL_TYPES.find(x=>x.name===type);
      if(!meta) return 0;
      return ItemRules.resistance(Number(armor[meta.armor])||0,Number(tierModifiers(item).multiplicateur_bonus)||1);
    }

    // La valeur de l'armure portée contre un élément (« brûlant », « glaçant », « foudroyant » ; les plates
    // font brûler davantage), selon son tier.
    function armorElementalResistance(unit,element){
      const item=armorItem(unit),armor=armorTemplate(item),meta=ELEMENTS[element];
      if(!armor||!meta?.armor) return 0;
      return ItemRules.resistance(Number(armor[meta.armor])||0,Number(tierModifiers(item).multiplicateur_bonus)||1);
    }
    // Résistance à un type de dégâts (Idan, 2026-12-24 : « l'armure donne simplement des bonus de résistances physiques et
    // élémentaires » ; « On traite la magie comme les 3 dégâts physiques ») : celle du corps (+ Endurance / 10 pour les
    // trois types physiques) + l'armure portée + les bonus en cours (unit.elementalBonus, par exemple Armure de feu).
    // armorFactor : la part de l'armure qui compte (critique au Toucher, le défaut de l'armure : 0 ; dans le dos : 0,5) ;
    // un malus d'armure compte toujours en entier.
    function bodyResistance(unit,type){
      const physical=PHYSICAL_TYPES.find(t=>t.name===type);
      if(physical) return statWithGear(unit,physical.resistance)+Math.floor(statWithGear(unit,"Endurance")/RESIST.enduranceDivisor);
      const meta=ELEMENTS[type];
      if(!meta?.resistance) return 0;
      const endurance=MAGIC_ELEMENTS.includes(type)?Math.floor(statWithGear(unit,"Endurance")/RESIST.magicEnduranceDivisor):0;
      return statWithGear(unit,meta.resistance)+endurance;
    }
    function armorTypeResistance(unit,type){
      return PHYSICAL_TYPES.some(t=>t.name===type)?effectiveArmorResistance(unit,type):armorElementalResistance(unit,type);
    }
    // Potion de résistance ou de peau de pierre (Idan, 2027-01-01 : « Ça monte jusqu'à 25 / 50 / 75 / 100. C'est à dire, peu
    // importe l'armure qu'il a déjà de base ») : unit.resistanceFloor = {type: {value, turns}} ; la résistance vaut au
    // moins cette valeur, critique et coup dans le dos compris (100 : immunité).
    function typeResistance(unit,type,{armorFactor=1}={}){
      const resistance=bodyResistance(unit,type),worn=armorTypeResistance(unit,type);
      const armor=worn>0?worn*armorFactor:worn;
      const bonus=Number(unit?.elementalBonus?.[type]?.bonus)||0,floor=Number(unit?.resistanceFloor?.[type]?.value)||0;
      const total=floor?Math.max(resistance+armor+bonus,floor):resistance+armor+bonus;
      return {resistance,armor,bonus,...(floor?{floor}:{}),total,applied:Math.max(total,RESIST.min)};
    }
    // Les dégâts qui passent une résistance : la part fixe (fixedShare × la valeur, si elle est positive), puis le %.
    function resistedAmount(amount,applied){
      if(applied>=RESIST.immunity) return {fixed:0,damage:0,immune:true};
      const fixed=applied>0?applied*RESIST.fixedShare:0;
      return {fixed,damage:Math.max(0,Math.ceil(Math.max(0,amount-fixed)*(1-applied/100)-1e-9))};
    }
    // L'ancien nom, gardé pour les sorts et les tags : la résistance à un élément.
    function elementalProtection(unit,element,options={}){
      if(!ELEMENTS[element]) return {resistance:0,armor:0,bonus:0,total:0,applied:0};
      return typeResistance(unit,element,options);
    }
    // Des dégâts d'un type (élément ou type physique) sur une unité : sa résistance, puis la Prison de glace. À 100 % ou
    // plus, immunisé (Idan, 2026-12-24 : l'absorption reviendra par une compétence) ; heal reste à 0.
    function elementalDamage(unit,element,amount,options={}){
      const protection=typeResistance(unit,element,options);
      if(element==="poison"&&poisonImmune(unit)) return {...protection,amount,damage:0,heal:0,immune:true};
      const passed=resistedAmount(amount,protection.applied);
      return {...protection,amount,fixed:passed.fixed,damage:iced(unit,passed.damage),heal:0,...(passed.immune?{immune:true}:{})};
    }
    // Prison de glace (Eau ; Idan, 2026-10-31) : figé dans la glace, on ne subit que unit.frozen.factor des dégâts (0,5) :
    // coups d'armes, toucher spectral, dégâts physiques et élémentaires des sorts. Les dégâts « sans aucune résistance »
    // (Restitution, Nécrose…) passent entiers.
    function iced(unit,damage){
      return unit?.frozen?Math.max(0,Math.ceil(damage*(Number(unit.frozen.factor)||0.5)-1e-9)):damage;
    }
    // Sommeil (Illusion) : un dormeur blessé se réveille ; l'écran de combat l'annonce (unit.wokeUp).
    function wake(unit,damage){
      if(damage>0&&unit?.asleep){ unit.asleep=null; unit.wokeUp=true; }
    }

    // Dégâts physiques d'un sort (Télékinésie ; Idan, 2026-10-28 : « ça passe par l'armure », contondant ; 2026-12-24 :
    // plus d'étape Blesser) : la résistance de la cible au type, armure comprise, comme pour un coup d'arme. Ne touche pas
    // aux PV : l'écran de combat les applique.
    function spellPhysicalHit(caster,target,amount,{type="contondant"}={}){
      const hit=spellPhysicalDamage(target,amount,{type});
      return {type,...hit,wound:hit.damage>0};
    }
    // Les dégâts d'un sort physique (aussi pour l'aperçu des sorts) : la résistance de la cible au type, armure comprise.
    function spellPhysicalDamage(target,amount,{type="contondant",armorFactor=1}={}){
      const r=typeResistance(target,type,{armorFactor}),passed=resistedAmount(amount,r.applied);
      return {resistance:r.applied,armor:r.armor,fixed:passed.fixed,damage:iced(target,passed.damage),...(passed.immune?{immune:true}:{})};
    }

    // Lancer d'arme (Télékinésie ; Idan, 2026-10-31, chiffres de JC3) : l'arme de corps à corps tenue, lancée par l'esprit
    // puis ramenée : ses dés × le multiplicateur de son tier × (2 × Puissance magique / 100) × (0,5 + Maîtrise / 100), puis les dégâts d'un
    // sort physique (spellPhysicalHit) avec le type de l'arme qui passe le mieux la résistance de la cible. null sans arme.
    function weaponThrow(caster,target,{mastery=0,critical=false}={}){
      const item=activeWeaponItem(caster),weapon=weaponTemplate(item);
      if(!weapon||!isMeleeWeapon(weapon)) return null;
      const rolled=rollWeaponDamage(weapon,critical?"max":null);
      const amount=Math.ceil(10*rolled.total*(Number(tierModifiers(item).multiplicateur_bonus)||1)
        *(2*statWithGear(caster,"Puissance magique")/100)*(0.5+mastery/100)-1e-9);
      const passes=type=>spellPhysicalDamage(target,amount,{type}).damage;
      const best=[...damageMatchups(target,weapon)].sort((a,b)=>passes(b.type)-passes(a.type))[0]||{type:"contondant"};
      return {weapon:item.name,weaponRoll:rolled.total,amount,...spellPhysicalHit(caster,target,amount,{type:best.type})};
    }

    // Discrétion et camouflage (doc 04 ; Idan, 2026-10-28) : un personnage que l'ennemi n'a jamais vu est camouflé
    // (unit.camouflaged) ; au début de chaque tour, chaque personnage tente de repérer chaque ennemi encore camouflé dans sa
    // ligne de vue : P = 100 / (1 + e^(−Δ/15)), Δ = Perception − (Discrétion + couverture) + 40 − 5 × distance, de 5 à 95 %.
    // cover : un bonus de Discrétion (grille carrée : le « Se cacher » de sa case ; l'éclaireur : STEALTH.scoutCover).
    // Un cavalier (Idan, 2026-11-07 : « Quand un cavalier est sur une monture, c'est la discrétion minimale des deux qui est
    // prise en compte. ( Dur de se camoufler sur un dragon) ») : la plus basse du cavalier et de sa monture.
    function stealthOf(unit){
      const own=effectiveStealth(unit),m=mountOf(unit);
      return m?Math.min(own,effectiveStealth(m)):own;
    }
    // Une courbe qui récompense la discrétion et la perception (Idan, 2026-11-09 : « on fait une courbe qui récompense
    // grandement la discrétion et la perception » ; « Partons sur B ») : l'écart Perception − (Discrétion + couverture) compte
    // STEALTH.gap fois (× 2), et la chance descend jusqu'à 0,1 % (au lieu de 5 %).
    function detectionChance(observer,target,distance,cover=0){
      const delta=STEALTH.gap*(statWithGear(observer,"Perception")-(stealthOf(target)+cover))+STEALTH.offset-STEALTH.distance*distance;
      return clamp(100/(1+Math.exp(-delta/STEALTH.scale)),STEALTH.min,STEALTH.max);
    }
    // Un jet au centième (0,01 à 100) : une chance de 0,1 % reste possible.
    function rollDetection(observer,target,distance,cover=0){
      const p=detectionChance(observer,target,distance,cover),roll=Math.max(1,Math.ceil(random()*10000))/100;
      return {p,roll,spotted:roll<=p};
    }
    // L'éclaireur (doc 04 ; Idan, 2026-11-09 : « On peut, avant le combat envoyer un éclaireur choisi parmi les mercenaires
    // de la mission. Il peut ne pas revenir ! ( Test en fonction de sa discrétion et la perception de chaque ennemi) La chance
    // de se faire repérer reste faible » ; « on ne peut pas envoyer un compagnon animal seul. Il peut y aller avec son maître,
    // donc discrétion de son maître ») : chaque ennemi tente de le repérer, à combat.scout.distance cases, l'éclaireur
    // derrière une couverture totale, avec sa propre Discrétion (son animal le suit) ; un seul succès : il est capturé. Sinon,
    // il cherche à son tour chaque ennemi, à la même distance, à découvert : ceux qu'il voit commencent le combat repérés (« il
    // peut en avoir qu'il ne voit pas »). Renvoie {captured, by, capture: [jets], looks: [jets], spotted: [ennemis vus]}.
    function resolveScouting(scout,enemies=[]){
      const alone={character:scout?.character,activeSet:scout?.activeSet||1},d=STEALTH.scoutDistance,capture=[];
      for(const foe of enemies){
        const r=rollDetection(foe,alone,d,STEALTH.scoutCover);
        capture.push({foe,...r});
        if(r.spotted) return {captured:true,by:foe,capture,looks:[],spotted:[]};
      }
      const looks=enemies.map(foe=>({foe,...rollDetection(alone,foe,d,0)}));
      return {captured:false,by:null,capture,looks,spotted:looks.filter(x=>x.spotted).map(x=>x.foe)};
    }

    // Fiole de poison (Idan, 2026-11-03 : « Seul ceux qui ont la compétence peuvent empoisonner leur arme en utilisant une
    // potion ») : il faut l'aptitude Empoisonnement des armes. La sarbacane, elle, empoisonne d'elle-même.
    const POISONER="Empoisonnement des armes";
    function canPoisonWeapon(unit){ return unit?.character?.skills?.martial?.[POISONER]===true; }
    // Une arme qui peut porter le poison (Idan, 2026-11-12 : « Les armes contondantes ne peuvent pas être empoisonnées…
    // Les armes à feu non plus » ; « toutes les armes qui ne font pas de dégâts tranchants ou perforants ») : il lui faut
    // une puissance tranchante ou perforante, et ce n'est pas une arme à feu.
    function poisonableWeapon(weapon){
      if(!weapon||/Armes à feu/.test(String(weapon.domaine||""))) return false;
      return (Number(weapon.puissance_tranchante_base)||0)>0||(Number(weapon.puissance_perforante_base)||0)>0;
    }
    // Poisons (Idan, 2027-01-01 ; poisons.js, doc 12) : unit.poisoned = l'état par couleur ({code: {tier, loss, venom,
    // turns, source}}), null sans poison. Protection = Constitution / 2 + Résistance au poison (équipement compris), de 0
    // à 95 % : chaque malus et le venin valent × (1 − protection) (Idan : « je voudrais non pas une résistance, mais un
    // affaiblissement de l'empoisonnement »). Morts-vivants (Idan, 2026-11-06 : « Oui insensible aux poisons ») :
    // character.immunePoison, ni malus ni venin.
    function poisonImmune(unit){ return Boolean(unit?.character?.immunePoison); }
    function poisonProtection(unit){
      return Poisons.protection({constitution:statWithGear(unit,"Constitution"),
        resistance:statWithGear(unit,"Résistance au poison")});
    }
    // La part perdue d'une caractéristique (0 à 1) : les couleurs qui la visent s'ajoutent, × (1 − protection).
    function poisonLoss(unit,stat){
      const state=unit?.poisoned;
      if(!state||typeof state!=="object"||!Object.keys(state).some(code=>Poisons.row(code)?.caracteristique===stat)) return 0;
      return Poisons.statLoss(state,stat,poisonProtection(unit));
    }
    // Empoisonner (poisons.js, ofTier ou ofFactor ; sourceId : qui empoisonne) : une autre couleur s'ajoute, la même garde
    // le plus fort et relance ses 3 tours. Rend la couleur posée, ou null (mort-vivant, hors combat).
    function applyPoison(unit,poison,sourceId=null){
      if(!unit||!poison||!Poisons.row(poison.code)||poisonImmune(unit)||unit.alive===false) return null;
      unit.poisoned=Poisons.afflict(unit.poisoned||{},{...poison,...(sourceId!=null?{source:sourceId}:{})});
      return unit.poisoned[poison.code];
    }
    // Au début de chaque activation de l'empoisonné : les couleurs finies s'en vont, le venin de la plus forte des autres
    // frappe (PV max × venin × (1 − protection)). L'écran de combat retire les PV ; la mort revient à source.
    function resolvePoison(unit){
      const state=unit?.poisoned;
      if(!state||typeof state!=="object") return null;
      if(poisonImmune(unit)){ unit.poisoned=null; return {immune:true,damage:0,venom:0,expired:Object.keys(state)}; }
      const protection=poisonProtection(unit),t=Poisons.tick(state);
      unit.poisoned=Object.keys(t.state).length?t.state:null;
      return {venom:t.venom,protection,damage:Poisons.venomDamage(t.venom,maxHp(unit),protection),expired:t.expired,
        source:t.source};
    }
    // Purge (Vie) : tous les poisons partent, les trois couleurs et le venin.
    function purgePoison(unit){ if(unit) unit.poisoned=null; }
    // La couleur que choisit l'IA (Idan : bleu contre un lanceur de sorts, vert contre un combattant au contact, jaune
    // sinon) : des sorts connus, une arme de corps à corps en main.
    function poisonColorFor(defender){
      return Poisons.aiChoice({caster:(defender?.character?.spells||[]).length>0,
        melee:isMeleeWeapon(weaponTemplate(activeWeaponItem(defender)))});
    }
    // Le poison d'une arme qui empoisonne d'elle-même : la morsure d'araignée géante, sa couleur (attaque : poison), valeurs
    // T1 × le facteur de son invocateur (character.venomFactor), plafonnées à T4 ; la piqûre du papillon vénéneux, le
    // palier de la valeur de son maître dans sa famille (Papillons, Compagnon animal compris) ; la sarbacane, son tier.
    function weaponPoisonOf(attacker,weapon,item,color){
      if(weapon?.poison) return Poisons.ofFactor(weapon.poison,Number(attacker?.character?.venomFactor)||1);
      const family=attacker?.character?.mountSkill;
      if(attacker?.master&&family) return Poisons.ofTier(color,Poisons.butterflyTier(animalValue(attacker.master,family)));
      return Poisons.ofTier(color,ItemRules.tierOf(item));
    }

    // Les types de dégâts d'une arme (Idan, 2026-12-24 : « La PA d'une arme... bah, ça devrait pas exister ? Elle a un type de
    // dégât, ça oui ») : ceux dont la colonne puissance_*_base de l'arme est positive. armorFactor : la part de l'armure qui
    // compte aux dégâts (critique au Toucher, le défaut de l'armure : 0 ; Frappe dans le dos : RESIST.backstabArmor).
    function armorFactorFor(context={}){ return context.ignoreArmor?0:context.backstab?RESIST.backstabArmor:1; }
    function damageMatchups(defender,weapon,context={}){
      const armorFactor=armorFactorFor(context);
      return PHYSICAL_TYPES.filter(type=>(Number(weapon?.[type.weapon])||0)>0).map(type=>({type:type.name,
        resistance:typeResistance(defender,type.name,{armorFactor}).applied,armorFactor}));
    }

    // Les choix ajoutés à l'arme tenue (item.addedDamageTypes) : un coup de feu, de froid ou de foudre, qui suit la
    // même règle qu'un type physique (sa résistance, armure comprise).
    function addedDamageTypes(item){
      const list=Array.isArray(item?.addedDamageTypes)?item.addedDamageTypes:[];
      return [...new Set(list.map(String).filter(type=>ADDED_DAMAGE_TYPES.includes(type)))];
    }
    function elementalMatchups(weapon,item,context={}){
      const armorFactor=armorFactorFor(context);
      return addedDamageTypes(item).map(element=>({type:element,element,armorFactor}));
    }
    // Ce qui passe vraiment d'un coup de ce type : les dégâts d'un coup moyen après la résistance de la cible.
    function choiceScore(attacker,defender,mode,candidate,context={}){
      const amount=weaponBlow(attacker,mode,Number(context.chargePower)||0,{roll:"avg"}).amount;
      const r=typeResistance(defender,candidate.type,{armorFactor:candidate.armorFactor??1});
      return resistedAmount(amount,r.applied).damage;
    }
    // Sélection du type de dégâts par Intelligence : D100 < Intelligence, le meilleur ; D100 / 2 > Intelligence, le pire ;
    // sinon, le plus proche de la moyenne.
    function selectAmongChoices(attacker,defender,candidates,context={}){
      const mode=context.mode||"melee";
      const scored=candidates.map(c=>({...c,score:choiceScore(attacker,defender,mode,c,context)}));
      const sorted=[...scored].sort((a,b)=>a.score-b.score);
      const intelligence=statWithGear(attacker,"Intelligence");
      const roll=d100();
      if(roll<intelligence) return {...sorted[sorted.length-1],intelligenceRoll:roll,choice:"meilleur"};
      if((roll/2)>intelligence) return {...sorted[0],intelligenceRoll:roll,choice:"pire"};
      const avg=scored.reduce((sum,x)=>sum+x.score,0)/scored.length;
      const chosen=[...scored].sort((a,b)=>Math.abs(a.score-avg)-Math.abs(b.score-avg))[0];
      return {...chosen,intelligenceRoll:roll,choice:"moyen"};
    }
    function selectDamageMatchup(attacker,defender,weapon,context={}){
      const candidates=[...damageMatchups(defender,weapon,context),...elementalMatchups(weapon,activeWeaponItem(attacker),context)];
      if(!candidates.length) return {type:"contondant",armorFactor:armorFactorFor(context)};
      return selectAmongChoices(attacker,defender,candidates,context);
    }

    // Toucher et blesser : la courbe commune (odds.js), ses bornes et sa pente lues dans les données (combat.melee.hit.*).
    function logistic(delta){
      return Odds.curve(delta,HIT_CURVE.scale,HIT_CURVE);
    }

    // Attaque d'opportunité V1 : Esquive ×0,5 et Perception défensive annulée.
    // Frappe dans le dos V1 : Perception défensive annulée.
    // Précision et Puissance (Idan, 2026-10-30 : la case des dégâts de la fiche les montre en scores) : la part de
    // l'attaquant dans le delta du Toucher et sa force (l'ancienne étape Blesser), sans la cible, la distance ni la charge.
    // Précision = Dextérité effective + 0,2 × (maîtrises de catégorie et d'arme + Perception + Vitesse au combat
    // + Combat à deux mains si l'arme est réellement maniée à deux mains au corps à corps : Idan, 2026-12-24, « A ») ;
    // Puissance = Force (Perception au tir, + 0,2 × Force avec une fronde) + 0,2 × (maîtrises de catégorie et d'arme
    // + Combat à deux mains si l'arme est réellement maniée à deux mains au corps à corps).
    // over.mastery : {categoryScore, weaponScore} à la place de celles de l'arme, sans Combat à deux mains (un sort qui vole
    // comme une flèche : sa Maîtrise compte pour les deux ; magic.js, hitChance).
    function attackPrecision(attacker,over={}){
      const weapon=over.mastery?null:weaponTemplate(activeWeaponItem(attacker)),m=over.mastery||mastery(attacker,weapon);
      // Combat à deux mains ne comptait que pour blesser ; l'étape Blesser partie, il compte pour toucher (Idan, 2026-12-24).
      const twoHands=weapon&&!isRangedWeapon(weapon)&&usesTwoHands(attacker,weapon)?skillValue(attacker,"martial","Combat à deux mains"):0;
      return effectiveDexterity(attacker)
        +0.2*(m.categoryScore+m.weaponScore+statWithGear(attacker,"Perception")+effectiveSpeed(attacker)+twoHands);
    }
    function attackPower(attacker,mode){
      const weapon=weaponTemplate(activeWeaponItem(attacker));
      const m=mastery(attacker,weapon);
      if(mode==="ranged") return statWithGear(attacker,"Perception")
        +(forceAtRange(weapon)?RANGED_FORCE_SHARE*statWithGear(attacker,"Force"):0)+0.2*(m.categoryScore+m.weaponScore);
      const twoHands=usesTwoHands(attacker,weapon)?skillValue(attacker,"martial","Combat à deux mains"):0;
      return statWithGear(attacker,"Force")+0.2*(m.categoryScore+m.weaponScore+twoHands);
    }

    function hitProbability(attacker,defender,mode,distance,context={}){
      const defensivePerception=context.opportunity||context.backstab?0:statWithGear(defender,"Perception");
      const dodgeFactor=context.opportunity?OPPORTUNITY_DODGE:1;
      let delta=attackPrecision(attacker,{mastery:context.mastery})
        -dodgeFactor*effectiveDodge(defender)
        -0.2*(defensivePerception+effectiveSpeed(defender));
      if(context.sentinel&&mode==="ranged") delta+=SENTINEL.precision;
      delta+=sizeHitBonus(defender);
      // Altitude : context.heightDiff = hauteur de l'attaquant − hauteur du défenseur (au tir comme au corps à corps).
      delta+=ALTITUDE.hitPerLevel*(Number(context.heightDiff)||0);
      // À cheval (Idan, 2026-11-07) : au corps à corps, le cavalier compte comme un niveau plus haut (rien contre le cheval).
      if(mode==="melee") delta+=ALTITUDE.hitPerLevel*MOUNT.meleeLevel*((mountOf(attacker)?1:0)-(mountOf(defender)?1:0));

      // context.reach : la portée d'un sort à la place de celle de l'arme.
      if(mode==="ranged"){
        const max=context.reach??weaponRange(attacker).max;
        const free=Math.ceil(max*RANGED_FALLOFF.free);
        if(distance>free&&max>free){
          delta-=RANGED_FALLOFF.penalty*(distance-free)/(max-free);
        }
      }
      // Esquive du terrain (grille carrée, doc 04 ; Idan, 2026-11-17 : « On vire tout le système de couverture ») :
      // context.terrainDodge, l'Esquive de la case et de l'arête de la cible (déjà doublée en charge), s'ajoute à la sienne :
      // face à une attaque à 50 %, +20 la ramène à 32 % environ, +40 à 20 % ; jamais sous 10 %.
      delta-=Number(context.terrainDodge)||0;
      // context.factor : la charge aérienne (× 1,2 pour le chargeur, × 0,5 pour la contre-charge), au plus 100 %.
      return Math.min(100,clamp(logistic(delta),10,90)*(Number(context.factor)||1));
    }

    // Puissance de charge (doc 04) : la course × le bonus de charge de l'arme (bonus_charge_base, 1 par défaut) × le
    // multiplicateur de son tier. Lue par le combat, les titres et les tags (chacun avec sa course).
    function chargePowerOf(item,distance,weapon=weaponTemplate(item)){
      return Number(distance)*(Number(weapon?.bonus_charge_base)||1)*(Number(tierModifiers(item)?.multiplicateur_bonus)||1);
    }

    // Charge à cheval (Idan, 2026-11-07) : la moitié de la Force du cheval s'ajoute à celle du cavalier.
    function mountChargeForce(attacker,chargePower=0){
      const m=Number(chargePower)>0?mountOf(attacker):null;
      return m?MOUNT.chargeForce*statWithGear(m,"Force"):0;
    }
    function parseDice(expr){
      const m=String(expr||"").trim().match(/^(\d+)D(\d+)$/i);
      return m?{count:Number(m[1]),sides:Number(m[2])}:{count:1,sides:4};
    }

    // roll : "max" (Critique de blessure positif) ou "min" (Échec critique de blessure) remplace le jet.
    function rollWeaponDamage(weapon,roll=null){
      const dice=parseDice(weapon?.degats_pv_base);
      let total=0;
      if(roll==="max") total=dice.count*dice.sides;
      else if(roll==="min") total=dice.count;
      else if(roll==="avg") total=dice.count*(dice.sides+1)/2;
      else for(let i=0;i<dice.count;i++) total+=die(dice.sides);
      return {total,dice:dice.count+"D"+dice.sides};
    }

    // fixed.roll : jet de dégâts imposé ("max" / "min" / "avg"). Pour le contrecoup d'un échec critique, defender est
    // l'attaquant lui-même.
    // La force d'un coup d'arme avant toute protection : dés × multiplicateur du tier (× 1,5 à deux mains pour une arme « Au choix »,
    // × l'élan d'une charge) × 10 × le facteur de Force.
    function weaponBlow(attacker,mode,chargePower=0,fixed={}){
      const item=activeWeaponItem(attacker),weapon=weaponTemplate(item);
      const rolled=rollWeaponDamage(weapon,fixed.roll);
      const q=tierModifiers(item);
      let effective=rolled.total*(Number(q.multiplicateur_bonus)||1);

      if(mode==="melee"&&weapon?.prise==="Au choix"&&usesTwoHands(attacker,weapon)) effective*=1.5;
      if(chargePower>0) effective*=1+chargePower/100;

      const strengthFactor=mode==="melee"
        ? 2*(statWithGear(attacker,"Force")+mountChargeForce(attacker,chargePower))/100
        : forceAtRange(weapon)?2*statWithGear(attacker,"Force")/100:1;
      return {amount:10*effective*strengthFactor,weaponRoll:rolled.total,weaponDice:rolled.dice,tierMultiplier:Number(q.multiplicateur_bonus)||1};
    }
    // Les dégâts d'un coup physique (Idan, 2026-12-24 : « On touche, puis on blesse, puis on fait des dégâts » ; l'étape
    // Blesser disparaît) : la force du coup, puis la résistance de la cible au type (fixed.type, contondant par défaut),
    // armure comptée à fixed.armorFactor (1 par défaut).
    function physicalDamage(attacker,defender,mode,chargePower=0,fixed={}){
      const blow=weaponBlow(attacker,mode,chargePower,fixed),type=fixed.type||"contondant";
      const r=typeResistance(defender,type,{armorFactor:fixed.armorFactor??1}),passed=resistedAmount(blow.amount,r.applied);
      return {
        ...(passed.immune?{immune:true}:{}),
        damage:iced(defender,passed.damage),
        weaponRoll:blow.weaponRoll,
        weaponDice:blow.weaponDice,
        resistance:r.applied,
        armor:r.armor,
        fixed:passed.fixed,
        tierMultiplier:blow.tierMultiplier
      };
    }
    // Un coup d'arme élémentaire (un choix ajouté) : la même règle avec la résistance à l'élément.
    function elementalWeaponDamage(attacker,defender,mode,chargePower,matchup,fixed={}){
      const blow=weaponBlow(attacker,mode,chargePower,fixed);
      const hit=elementalDamage(defender,matchup.element,blow.amount,{armorFactor:matchup.armorFactor??1});
      return {damage:hit.damage,heal:0,element:matchup.element,protection:hit.applied,resistance:hit.applied,armor:hit.armor,
        fixed:hit.fixed,weaponRoll:blow.weaponRoll,weaponDice:blow.weaponDice,tierMultiplier:blow.tierMultiplier,
        ...(hit.immune?{immune:true}:{})};
    }

    // Blocage bouclier physique V1 : bouclier tenu en main secondaire du set actif ; null sans bouclier.
    // Maîtrise effective = moyenne de la catégorie Boucliers et du bouclier précis ; le bonus de blocage
    // (skills.json, bonus_blocage_base) suit le tier.
    function blockChance(unit){
      const item=activeOffhandItem(unit),shield=weaponTemplate(item);
      if(!isShield(shield)) return null;
      const m=mastery(unit,shield);
      const bonus=(Number(skillByName.get(shield.nom)?.bonus_blocage_base)||0)*(Number(tierModifiers(item).multiplicateur_bonus)||1);
      const dexterity=armoredDexterity(unit);
      return clamp((dexterity+(m.categoryScore+m.weaponScore)/2)/2+bonus,BLOCK.min,BLOCK.max);
    }

    // Le bouclier peut-il bloquer ce coup (Idan, 2026-11-04) ? Pas dans le dos, et un seul blocage réussi par tour.
    function shieldReady(unit,{backstab=false}={}){ return !backstab&&!unit?.shieldBlocked; }
    // Au début de chaque tour : chacun retrouve son blocage.
    function resetShieldBlocks(units){ for(const unit of units||[]) if(unit) delete unit.shieldBlocked; }

    // Critique positif CAC V1 : Chance / 10 %, au moins 1 %, après un Toucher réussi (le défaut de l'armure, puis les dégâts
    // maximum).
    // 04-combat « Critiques physiques V1 » : la V1 distance réutilise ce même principe.
    // Le défaut de l'armure (Idan, 2026-12-24 : la Dextérité en perforant « On l'ajoute soit à chance de faire un critique »)
    // : pour un coup perforant au corps à corps (context.type, context.mode), la Dextérité (malus d'armure compris)
    // s'ajoute à la Chance.
    function criticalChance(unit,context={}){
      const dexterity=context.mode==="melee"&&context.type==="perforant"?armoredDexterity(unit):0;
      return Math.max(CRIT.min,(statWithGear(unit,"Chance")+dexterity)/CRIT.luckDivisor);
    }
    // Échec critique (Toucher ou jet du coup) : naturel ≥ 96, puis D100 > Chance pour qu'il soit confirmé.
    function fumbleTest(unit,naturalRoll){
      if(naturalRoll<CRIT.fumbleThreshold) return {fumble:false};
      const fumbleRoll=d100();
      return {fumbleRoll,fumble:fumbleRoll>statWithGear(unit,"Chance")};
    }

    // Enchaînement d'attaques CAC V1 : P_N = min(100, (Dextérité effective + Vitesse combat effective) / N).
    // Enchaînement de tirs distance V1 : même calcul divisé par 1,5 × N, armes « Répétable » seulement.
    function isRepeatable(weapon){
      return skillByName.get(weapon?.nom)?.cadence_tir==="Répétable";
    }
    // sentinel : tir de sentinelle (Idan, 2026-11-06), il enchaîne comme au corps à corps.
    function chainChance(attacker,n,mode,{sentinel=false}={}){
      const divisor=mode==="ranged"?(sentinel?SENTINEL.chainDivisor:CHAIN.rangedDivisor)*n:n;
      return Math.min(CHAIN.max,(effectiveDexterity(attacker)+effectiveSpeed(attacker))/divisor);
    }
    // L'attaque précédente doit avoir réellement touché (ni bloquée ni parée), sans échec critique, contre une cible
    // encore vivante. Un critique positif n'arrête pas la chaîne.
    function canChain(attacker,defender,result,mode){
      if(!result?.ok||!result.hit||result.blocked||result.parried||result.fumble||result.woundFumble) return false;
      if(!attacker.alive||!defender.alive) return false;
      return mode!=="ranged"||isRepeatable(weaponTemplate(activeWeaponItem(attacker)));
    }
    // Tente d'ouvrir l'attaque numéro n (n ≥ 2) ; null si la chaîne s'arrête d'elle-même.
    function rollChain(attacker,defender,result,n,mode,{sentinel=false}={}){
      if(!canChain(attacker,defender,result,mode)) return null;
      const p=chainChance(attacker,n,mode,{sentinel}),roll=d100();
      return {n,p,roll,continues:roll<=p};
    }

    // Contre-charge V1 : la cible directe d'une charge réagit une fois si son arme active le permet
    // (contre_charge) et, pour une arme à feu, si elle est chargée. Un personnage En fuite ne réagit pas.
    // Renvoie {at, mode} (at = cases parcourues par le chargeur avant la réaction), ou null :
    // - arme à distance : à mi-course, arrondie au-dessus pour une course impaire (2N+1 → N+1, Idan 2026-10-08) ;
    // - mêlée / arme d'hast : première case du trajet dans la portée de contact de l'arme.
    // À deux armes (décision Idan, 2026-10-08), chaque arme qui le permet riposte une fois, à son propre moment :
    // counterchargeTriggers renvoie ces réactions, dans l'ordre de la course ({at, mode, hand}).
    // Déjà au corps à corps, on ne contre-charge pas (Idan, 2026-12-29 : « on ne peut pas contre charger si on est deja au
    // corps à corps ») : un autre adversaire que le chargeur, au contact, qui le menace (opponents : ceux de la cible).
    function engagedInMelee(unit,opponents=[],except=null){
      return opponents.some(o=>o!==except&&o?.alive!==false&&axialDistance(o,unit)===1&&threatens(o,unit));
    }
    function counterchargeTriggers(reactor,charger,charge,opponents=[]){
      if(!reactor?.alive||reactor.fleeing) return [];
      if(engagedInMelee(reactor,opponents,charger)) return [];
      const path=charge?.path||[];
      const hands=isDualWielding(reactor)?["main","off"]:["main"];
      return hands.map(hand=>withHand(reactor,hand,()=>{
        const item=activeWeaponItem(reactor),weapon=weaponTemplate(item);
        if(!weapon?.contre_charge||!isLoaded(reactor,item)) return null;
        const mode=isRangedWeapon(weapon)?"ranged":"melee";
        const inReach=at=>at>=1&&at<=path.length&&canAttackAtDistance(reactor,axialDistance(reactor,path[at-1]),mode);
        if(mode==="ranged"){
          const at=Math.ceil(path.length/2);
          return inReach(at)?{at,mode,hand}:null;
        }
        for(let at=1;at<=path.length;at++) if(inReach(at)) return {at,mode,hand};
        return null;
      })).filter(Boolean).sort((x,y)=>x.at-y.at);
    }
    function counterchargeTrigger(reactor,charger,charge,opponents=[]){
      return counterchargeTriggers(reactor,charger,charge,opponents)[0]||null;
    }

    // Combat à deux armes CAC V1 : la séquence n s'ouvre si au moins une attaque de la séquence précédente a
    // réellement touché, sans échec critique, contre une cible encore vivante ; P_n = min(100, (Dextérité
    // effective + Vitesse combat effective) / n). Une paire sans arme de mêlée s'arrête à sa paire de base.
    function rollPairChain(attacker,defender,results,n){
      if(!results.length||results.some(r=>r.fumble||r.woundFumble)) return null;
      if(!results.some(r=>r.ok&&r.hit&&!r.blocked)||!results.some(r=>r.mode==="melee")) return null;
      if(!attacker.alive||!defender.alive) return null;
      const p=chainChance(attacker,n,"melee"),roll=d100();
      return {n,p,roll,continues:roll<=p};
    }

    // Chaque attaque résolue est signalée au crochet options.onAttack(attaquant, défenseur, options,
    // résultat), par exemple pour le journal de progression (game-core/progression.js).
    // attackOptions.hand = "off" : attaque avec l'arme de la main secondaire (combat à deux armes).
    function resolveAttack(attacker,defender,attackOptions={}){
      const result=withHand(attacker,attackOptions.hand,()=>resolveAttackRolls(attacker,defender,attackOptions));
      if(attackOptions.hand==="off") result.hand="off";
      if(typeof options.onAttack==="function"){
        options.onAttack(attacker,defender,attackOptions,result);
        if(result.stray?.unit) options.onAttack(attacker,result.stray.unit,attackOptions,result.stray.result);
      }
      return result;
    }

    function resolveAttackRolls(attacker,defender,options={}){
      const mode=options.mode||"melee";
      const distance=Number(options.distance)||axialDistance(attacker,defender);
      const item=activeWeaponItem(attacker),weapon=weaponTemplate(item);
      if(!weapon) return {ok:false,reason:"Aucune arme active."};
      if(!isLoaded(attacker,item)) return {ok:false,reason:item.name+" est déchargé : une action rapide le recharge."};
      if(!canAttackAtDistance(attacker,distance,mode)) return {ok:false,reason:"Cible hors portée ou arme incompatible."};

      // Toute attaque d'opportunité bénéficie de Frappe dans le dos (Attaque d'opportunité CAC V1),
      // de même que toute attaque au CAC contre une cible encerclée (Encerclement CAC V1).
      // Une cible En fuite subit aussi une Frappe dans le dos (Frappe dans le dos V1).
      const opportunity=Boolean(options.opportunity);
      const encircled=mode==="melee"&&Boolean(options.encircled);
      const fleeingTarget=Boolean(defender.fleeing);
      // Attaque depuis le camouflage (Idan, 2026-10-28) : une attaque non détectée, donc une Frappe dans le dos V1.
      const hidden=Boolean(attacker.camouflaged)&&attacker.team!==defender.team;
      const backstab=opportunity||encircled||fleeingTarget||hidden||Boolean(options.backstab);
      if(opportunity&&(mode!=="melee"||Number(options.chargeDistance)>0)) return {ok:false,reason:"Une attaque d'opportunité est un coup de mêlée simple."};
      // Le coup part : une arme à recharge est désormais déchargée, qu'il touche ou non.
      if(needsLoading(weapon)) attacker.unloaded=[...(attacker.unloaded||[]),item.id];

      // options.chargeFollowUp : seconde arme d'une charge à deux armes (décision Idan, 2026-10-08) ; la chute
      // de charge n'est tirée qu'une fois, pour la première arme.
      let chargePower=0;
      if(Number(options.chargeDistance)>0){
        // Chute de charge : 2 % ; plus, à travers un décor lent (Idan, 2026-11-06 : « pieds dans le tapis »),
        // options.chargeSlowSteps = la somme des (coût − 1) des cases lentes de la course.
        const pFall=CHARGE_FALL.base+CHARGE_FALL.perSlowStep*(Number(options.chargeSlowSteps)||0);
        const fallRoll=options.chargeFollowUp?100:d100();
        if(fallRoll<=pFall){
          attacker.prone=true;
          return {ok:true,mode,weapon:weapon.nom,charge:true,chargeFall:true,fallRoll,pFall,hit:false,wound:false,damage:0};
        }
        chargePower=chargePowerOf(item,options.chargeDistance,weapon);
      }

      // Tir de sentinelle (Idan, 2026-11-06) : + SENTINEL.precision au Toucher.
      const sentinel=mode==="ranged"&&Boolean(options.sentinel);
      // Esquive du terrain : au tir, et contre une charge (options.terrainDodge, celle de sa case et de son arête).
      const terrainDodge=mode==="ranged"||chargePower>0?Number(options.terrainDodge)||0:0;
      const heightDiff=options.heightDiff??heightDiffOf(attacker,defender);
      // Charge aérienne (doc 04 ; Idan, 2026-11-09) : options.aerialCharge, une arme qui frappe dans la charge (Toucher,
      // dégâts × AERIAL.bonus) ; options.againstAerialCharge, une contre-charge contre elle (Toucher × AERIAL.counter).
      const aerial=mode==="melee"&&Boolean(options.aerialCharge);
      const hitFactor=(aerial?AERIAL.bonus:1)*(options.againstAerialCharge?AERIAL.counter:1);
      const tags={chargePower,opportunity,encircled,fleeingTarget,backstab,hidden,...(sentinel?{sentinel}:{}),...(terrainDodge?{terrainDodge}:{}),...(heightDiff?{heightDiff}:{}),
        ...(aerial?{aerialCharge:true}:{}),...(options.againstAerialCharge?{againstAerialCharge:true}:{})};
      // Champ de protection (Télékinésie, doc 12) : avant le Toucher, le projectile a projectileShield.chance % d'être dévié.
      if(mode==="ranged"&&defender.projectileShield){
        const pDeflect=Number(defender.projectileShield.chance)||0,deflectRoll=d100();
        if(deflectRoll<=pDeflect) return {ok:true,mode,weapon:weapon.nom,distance,deflected:true,pDeflect,deflectRoll,hit:false,wound:false,damage:0,...tags};
      }
      const pHit=hitProbability(attacker,defender,mode,distance,{opportunity,backstab,sentinel,terrainDodge,heightDiff,factor:hitFactor});
      const hitRoll=d100(),hit=hitRoll<=pHit;
      // twoHanded : arme tenue à deux mains (XP de Combat à deux mains) ; oneHanded : arme à une main tenue seule (XP de
      // Combat à une main).
      // rangeMax : la portée de l'arme au tir (XP de Perception d'un tir au loin ; Idan, 2026-11-08).
      const head={ok:true,mode,weapon:weapon.nom,distance,pHit,hitRoll,twoHanded:usesTwoHands(attacker,weapon),
        oneHanded:attacker.attackHand!=="off"&&fightsOneHanded(attacker),...(mode==="ranged"?{rangeMax:weaponRange(attacker).max}:{})};
      if(!hit){
        // Échec critique CAC V1 : un naturel 96–100 déclenche un test de Chance ; raté → Au sol.
        const fumble=fumbleTest(attacker,hitRoll);
        if(fumble.fumble) attacker.prone=true;
        const missed={...head,hit:false,...fumble,wound:false,damage:0,...tags};
        // Approximation projectile V1 : options.bystanders = les autres combattants présents.
        if(mode==="ranged"&&Array.isArray(options.bystanders)) missed.stray=resolveStray(attacker,defender,options.bystanders,weapon);
        return missed;
      }
      return {...head,hit:true,...resolveHit(attacker,defender,mode,{chargePower,backstab,aerial,poisonColor:options.poisonColor}),
        ...tags};
    }

    // Suite d'un Toucher réussi (Idan, 2026-12-24 : « On touche, puis on fait des dégâts ») : blocage, choix du type de
    // dégâts, critique au Toucher (le défaut de l'armure : elle ne compte pas), parade, jet du coup (dégâts maximum ou
    // échec critique), dégâts après la résistance de la cible au type.
    function resolveHit(attacker,defender,mode,{chargePower=0,backstab=false,aerial=false,poisonColor=null}={}){
      const weapon=weaponTemplate(activeWeaponItem(attacker));
      const psychic=weapon?.degats_type==="psychique";

      // Blocage bouclier physique V1 : après le Toucher, avant le critique ; au CAC comme au tir. Un coup bloqué ne compte
      // pas comme un toucher réel : ni critique, ni dégâts.
      // Fléau d'armes (Idan, 2026-10-29) : la chance de blocage du bouclier adverse baisse de malus_blocage_pourcentage %.
      // Idan, 2026-11-04 (« 3 + limiter à un blocage par tour. C'est surtout ça le problème ») : pas de blocage contre une
      // Frappe dans le dos (opportunité, encerclé, en fuite, attaque non détectée) ; un seul blocage réussi par tour
      // (defender.shieldBlocked, remis à zéro au début de chaque tour : shieldReady).
      const blockCut=Number(weapon?.malus_blocage_pourcentage)||0,baseBlock=shieldReady(defender,{backstab})?blockChance(defender):null;
      const pBlock=baseBlock!==null&&blockCut?baseBlock*(1-blockCut/100):baseBlock;
      const block={};
      if(pBlock!==null){
        const blockRoll=d100();
        Object.assign(block,{pBlock,blockRoll,blocked:blockRoll<=pBlock,shield:weaponTemplate(activeOffhandItem(defender)).nom});
        if(block.blocked){ defender.shieldBlocked=true; return {...block,wound:false,damage:0}; }
      }

      if(psychic){
        const pCritical=criticalChance(attacker),criticalHitRoll=d100(),criticalHit=criticalHitRoll<=pCritical;
        return {...block,pCritical,criticalHitRoll,criticalHit,...psychicStrike(attacker,defender,weapon,criticalHit)};
      }
      const chosen=selectDamageMatchup(attacker,defender,weapon,{backstab,mode,chargePower});
      const pCritical=criticalChance(attacker,{type:chosen.type,mode});
      const criticalHitRoll=d100(),criticalHit=criticalHitRoll<=pCritical;
      const matchup=criticalHit?{...chosen,armorFactor:0}:chosen;
      const crit={...block,pCritical,criticalHitRoll,criticalHit};
      // Parade du saï (Idan, 2026-10-29) : au corps à corps, un coup tranchant est paré à pParry % ; un coup paré ne compte
      // pas comme un toucher réel : ni dégâts.
      const pParry=mode==="melee"?parryChance(defender,matchup.type):0;
      if(pParry>0){
        const parryRoll=d100();
        if(parryRoll<=pParry) return {...crit,matchup,pParry,parryRoll,parried:true,parryWeapon:parryWeapon(defender,matchup.type),wound:false,damage:0};
        Object.assign(crit,{pParry,parryRoll});
      }
      // Le jet du coup : D100 ≤ Chance / 10, les dégâts de l'arme au maximum (Critique de blessure positif CAC V1) ;
      // naturel 96–100 puis test de Chance raté (Échec critique de blessure CAC V1), le contrecoup : l'attaquant encaisse
      // les dégâts minimum de son propre coup, réduits par sa propre résistance au type, et la cible rien.
      const pCriticalWound=criticalChance(attacker),criticalWoundRoll=d100(),criticalWound=criticalWoundRoll<=pCriticalWound;
      Object.assign(crit,{pCriticalWound,criticalWoundRoll,criticalWound});
      if(!criticalWound){
        const woundFumble=fumbleTest(attacker,criticalWoundRoll);
        if(woundFumble.fumble){
          const self=physicalDamage(attacker,attacker,mode,chargePower,{roll:"min",type:matchup.type});
          attacker.hp-=self.damage;
          attacker.damageTaken=(Number(attacker.damageTaken)||0)+self.damage;
          if(attacker.hp<=0) attacker.alive=false;
          return {...crit,matchup,wound:false,woundFumbleRoll:woundFumble.fumbleRoll,woundFumble:true,selfDamage:self.damage,
            attackerHp:attacker.hp,attackerDown:!attacker.alive,damage:0};
        }
        if(woundFumble.fumbleRoll!=null) Object.assign(crit,{woundFumbleRoll:woundFumble.fumbleRoll,woundFumble:false});
      }
      const roll=criticalWound?{roll:"max"}:{};
      const dealt=matchup.element
        ?elementalWeaponDamage(attacker,defender,mode,chargePower,matchup,roll)
        :physicalDamage(attacker,defender,mode,chargePower,{...roll,type:matchup.type,armorFactor:matchup.armorFactor});
      // Charge aérienne : les dégâts × AERIAL.bonus.
      // Une piqûre sans dégâts (le papillon vénéneux ; Idan, 2026-11-09 : « Son attaque ne fait pas de dégâts, mais
      // empoisonne comme une sarbacane ») : le coup qui blesse n'enlève aucun PV, mais il empoisonne.
      const harmless=Boolean(weapon?.sans_degats);
      const damageData=harmless?{...dealt,damage:0}:aerial?{...dealt,damage:Math.round(dealt.damage*AERIAL.bonus)}:dealt;
      // Les PV restent signés : la profondeur sous 0 sert au jet de mort de fin de mission (Issue #13).
      defender.hp-=damageData.damage;
      wake(defender,damageData.damage);
      // Les soins n'effacent pas l'usure : la fatigue de fin de mission se calcule sur le cumul (10-mission-time §5).
      defender.damageTaken=(Number(defender.damageTaken)||0)+damageData.damage;
      if(defender.hp<=0) defender.alive=false;

      // Poisons (Idan, 2027-01-01 ; doc 12) : le coup qui blesse empoisonne. L'arme qui empoisonne d'elle-même
      // (weaponPoisonOf : sarbacane, piqûre, morsure) ; la couleur se choisit à chaque coup (options.poisonColor ; l'IA :
      // poisonColorFor). L'arme enduite (attacker.weaponPoison = {code, tier, itemId}, l'objet tenu) empoisonne aussi, de la
      // couleur et au tier de sa fiole, au corps à corps comme au tir. Les deux à la fois s'ajoutent (l'écran les pose).
      const held=activeWeaponItem(attacker);
      const coated=attacker.weaponPoison&&attacker.weaponPoison.itemId!=null&&attacker.weaponPoison.itemId===held?.id
        &&poisonableWeapon(weaponTemplate(held));
      const wounded=(damageData.damage>0||harmless)&&defender.alive&&!poisonImmune(defender);
      const poisons=wounded?[weapon?.empoisonne?weaponPoisonOf(attacker,weapon,held,poisonColor||poisonColorFor(defender)):null,
        coated?Poisons.ofTier(attacker.weaponPoison.code,attacker.weaponPoison.tier):null].filter(Boolean):[];
      return {...crit,matchup,wound:damageData.damage>0||harmless,...damageData,targetHp:defender.hp,targetDown:!defender.alive,
        ...(poisons.length?{poisons}:{})};
    }

    // Parade (weapons.json, parade_type et parade_chance ; Idan, 2026-10-29) : chaque arme tenue dans le set actif qui pare ce
    // type de dégâts ajoute sa chance : un saï 5 %, deux saïs 10 %.
    function parryItems(unit,type){
      return [activeWeaponItem(unit),activeOffhandItem(unit)].filter(item=>weaponTemplate(item)?.parade_type===type);
    }
    function parryChance(unit,type){
      return parryItems(unit,type).reduce((sum,item)=>sum+(Number(weaponTemplate(item).parade_chance)||0),0);
    }
    function parryWeapon(unit,type){ return parryItems(unit,type)[0]?.name||null; }

    // Toucher spectral (Idan, 2026-10-28) : dégâts psychiques, sans Blesser ni armure ni résistance : 10 × dés × Volonté de
    // l'attaquant / Volonté de la cible (de × 0,5 à × 2), dés au maximum sur un coup critique.
    function psychicStrike(attacker,defender,weapon,critical=false){
      const rolled=rollWeaponDamage(weapon,critical?"max":null);
      const will=clamp(statWithGear(attacker,"Volonté")/Math.max(1,statWithGear(defender,"Volonté")),0.5,2);
      const damage=iced(defender,Math.max(0,Math.ceil(10*rolled.total*will-1e-9)));
      defender.hp-=damage;
      wake(defender,damage);
      defender.damageTaken=(Number(defender.damageTaken)||0)+damage;
      if(defender.hp<=0) defender.alive=false;
      return {psychic:true,will,weaponRoll:rolled.total,weaponDice:rolled.dice,wound:true,damage,targetHp:defender.hp,targetDown:!defender.alive};
    }

    // Approximation projectile V1. Couloir de tir (Idan, 2026-10-08) : cône de 30° depuis le tireur, centré sur
    // l'axe tireur → cible, compté de la moitié de la distance de la cible jusqu'à la portée max de l'arme.
    function cartesian(h){ return {x:h.q,y:h.r}; }
    // maxRange : portée du tir (celle de l'arme active par défaut ; un sort comme Trait de feu donne la sienne).
    function inFiringCorridor(shooter,target,unit,maxRange=weaponRange(shooter).max){
      const reach=axialDistance(shooter,unit);
      if(reach<STRAY.startRatio*axialDistance(shooter,target)||reach>maxRange) return false;
      const s=cartesian(shooter),t=cartesian(target),u=cartesian(unit);
      const ax=t.x-s.x,ay=t.y-s.y,bx=u.x-s.x,by=u.y-s.y;
      const cos=(ax*bx+ay*by)/(Math.hypot(ax,ay)*Math.hypot(bx,by));
      return cos>=Math.cos(STRAY.coneAngle/2*Math.PI/180)-1e-9;
    }
    // Candidats : alliés et ennemis du couloir, du plus proche de la cible initiale au plus lointain ;
    // à égalité, un ennemi du tireur d'abord, puis le plus proche du tireur.
    function strayCandidates(shooter,target,units,maxRange=weaponRange(shooter).max){
      const ally=u=>Boolean(shooter.team)&&u.team===shooter.team;
      return units
        .filter(u=>u!==shooter&&u!==target&&u.alive&&!u.offMap&&inFiringCorridor(shooter,target,u,maxRange))
        .sort((a,b)=>axialDistance(a,target)-axialDistance(b,target)||ally(a)-ally(b)||axialDistance(shooter,a)-axialDistance(shooter,b));
    }
    // P_accident,i = P_toucher(candidat) × 0,35 × 0,5^(i−1) ; le premier touché devient la cible réelle
    // (blocage, critique, dégâts). Ne s'applique pas aux armes de zone.
    function resolveStray(shooter,target,units,weapon){
      if(skillByName.get(weapon.nom)?.attaque_de_zone) return null;
      const tries=[];
      let factor=STRAY.initial;
      for(const unit of strayCandidates(shooter,target,units)){
        const distance=axialDistance(shooter,unit),backstab=Boolean(unit.fleeing);
        const p=hitProbability(shooter,unit,"ranged",distance,{backstab})*factor,roll=d100();
        tries.push({unit,p,roll});
        if(roll<=p){
          const result={ok:true,mode:"ranged",weapon:weapon.nom,distance,pHit:p,hitRoll:roll,hit:true,accidental:true,
            ...resolveHit(shooter,unit,"ranged",{backstab}),chargePower:0,opportunity:false,encircled:false,fleeingTarget:backstab,backstab};
          return {tries,unit,result};
        }
        factor*=STRAY.decay;
      }
      return {tries,unit:null,result:null};
    }

    // Attaque d'opportunité CAC V1 : un combattant menace les hexagones atteignables par son arme de mêlée active.
    // Un personnage En fuite ne menace personne : il ne fait pas d'attaque d'opportunité (décision Idan, Issue #8).
    // À deux armes, chaque arme de mêlée tenue menace sa propre portée.
    // Le cheval monté menace aussi, de son arme naturelle (Idan, 2026-11-07 : « pourquoi la monture ne fait pas des
    // attaques d'opportunités ? » ; « oui »).
    function threatens(unit,hex){
      if(!unit?.alive||unit.fleeing) return false;
      const distance=axialDistance(unit,hex);
      if(distance===1&&!meleeReach(unit,hex)) return false;
      return usableHands(unit,distance).some(h=>h.mode==="melee");
    }
    // Au contact, on frappe à travers l'arête qui sépare les deux (grille carrée : pas à travers une palissade ni une
    // meurtrière, « on ne tape pas au cac à travers une meurtrière » ; « du bois plein. On fait le tour »). Une grande
    // créature frappe si l'une de ses cases au contact le peut.
    function meleeReach(a,b){
      const map=gridMapOf();
      if(!grid||!map) return true;
      const from=a?.character?footprint(a):[a],to=b?.character?footprint(b):[b];
      return from.some(x=>to.some(y=>hexDistance(x,y)===1&&grid.meleeThrough(map,x,y)));
    }

    // Sortir de la zone menacée déclenche la réaction ; s'y déplacer ne déclenche rien.
    function opportunityReactors(opponents,from,to){
      // Figé dans la glace (Prison de glace), endormi (Sommeil) ou simple double illusoire (Création de double) : il ne réagit pas.
      return opponents.filter(o=>!inert(o)&&threatens(o,from)&&!threatens(o,to));
    }
    function inert(unit){ return Boolean(unit?.frozen||unit?.asleep||unit?.decoy); }

    // Tir ou sort qui vise un cavalier (Idan, 2026-11-07 : « À distance, jet qui dépend de la taille de la monture par rapport
    // au cavalier ») : le cheval est visé à gabarit du cheval ÷ (gabarit du cheval + gabarit du cavalier) ; un humain sur
    // un destrier : 2 ÷ 3.
    function mountHitChance(rider){
      const m=mountOf(rider);
      if(!m) return 0;
      const a=bodySize(m),b=bodySize(rider);
      return 100*a/(a+b);
    }
    function rollShotTarget(rider){
      const m=mountOf(rider);
      if(!m) return {target:rider,mount:false};
      const p=mountHitChance(rider),roll=d100();
      return {target:roll<=p?m:rider,mount:roll<=p,p,roll};
    }

    // Tirer sur une autre cible que l'adversaire qui menace déclenche sa réaction.
    function rangedOpportunityReactors(opponents,shooter,target){
      return opponents.filter(o=>o!==target&&!inert(o)&&threatens(o,shooter));
    }

    // Encerclement CAC V1 : au moins deux adversaires au contact, armés pour le CAC. Cases carrées (doc 04, Idan,
    // 2026-11-17 : « deux adversaires sur des côtés opposés », pris en tenaille) : l'un à l'est et l'autre à l'ouest de
    // ses cases, ou l'un au nord et l'autre au sud.
    function isEncircled(target,opponents){
      const contact=opponents.filter(o=>axialDistance(o,target)===1&&threatens(o,target));
      const cells=footprint(target).length?footprint(target):[target];
      const qs=cells.map(c=>c.q),rs=cells.map(c=>c.r),box={q0:Math.min(...qs),q1:Math.max(...qs),r0:Math.min(...rs),r1:Math.max(...rs)};
      const has=side=>contact.some(o=>footprint(o.character?o:{q:o.q,r:o.r}).some(c=>side(c)));
      return (has(c=>c.q<box.q0)&&has(c=>c.q>box.q1))||(has(c=>c.r<box.r0)&&has(c=>c.r>box.r1));
    }

    // Intimidation de l'adversaire, avec la Culotte d'Intimidation (Idan, 2026-10-24). Un couple (Idan, 2026-11-07 : « pour
    // l'intimidation, on prend la plus haute des deux... Le gobelin sur le dragon... Bah, c'est pas l'intimidation du Gobelin
    // qui compte ! ») : la plus haute du cavalier et de sa monture.
    function intimidation(unit){
      if(!unit?.character) return 0;
      const pair=pairOf(unit),horse=mountOf(pair);
      return horse?Math.max(statWithGear(pair,"Intimidation"),statWithGear(horse,"Intimidation")):statWithGear(unit,"Intimidation");
    }

    // La formule de l'aura (Idan, 2026-10-24) : 35 % de son Courage + 25 % de son Charisme, équipement compris ; un
    // lieutenant (Idan, 2026-10-25) : × lieutenant.aura.share (la moitié). Sans arrondi : les titres de la fiche
    // (mercenary-profile.js) sont étalonnés sur cette valeur ; le combat l'arrondit.
    function auraFormula(unit,{lieutenant=false}={}){
      const formula=AURA.courage*statWithGear(unit,"Courage")+AURA.charisma*statWithGear(unit,"Charisme");
      return lieutenant?AURA.lieutenant*formula:formula;
    }
    // Bonus de l'aura d'un capitaine : la formule, arrondie.
    function captainAuraBonus(captain){ return Math.round(auraFormula(captain)); }

    // Aura du capitaine (Idan, 2026-10-24) : tant qu'il est sur le champ de bataille (vivant, sur la carte), le capitaine
    // (unit.isCaptain) donne captainAuraBonus en Courage à ses alliés situés à AURA.range cases ou moins, pour leurs tests
    // de Courage et leurs reprises de contrôle. Lui-même n'en profite pas. units : tous les combattants de la mission.
    function captainAura(unit,units=[]){
      const captain=(units||[]).find(u=>u.isCaptain&&u!==unit&&u.team===unit.team&&u.alive&&!u.offMap);
      return captain&&axialDistance(captain,unit)<=AURA.range?captainAuraBonus(captain):0;
    }

    // Aura d'un lieutenant : la formule du capitaine sur ses propres caractéristiques, × la moitié, arrondie ; même portée
    // que le capitaine.
    function lieutenantAuraBonus(lieutenant){ return Math.round(auraFormula(lieutenant,{lieutenant:true})); }

    // Aura reçue (Idan, 2026-10-25 : les auras ne s'additionnent pas) : la plus forte des auras alliées à portée, celle du
    // capitaine (unit.isCaptain) ou d'un lieutenant (unit.isLieutenant), vivants et sur la carte. Lui-même n'en profite
    // pas. {bonus, from : "captain" | "lieutenant" | null, source : le combattant qui la donne}.
    function allyAura(unit,units=[]){
      let best={bonus:0,from:null,source:null};
      for(const ally of units||[]){
        if(ally===unit||ally.team!==unit.team||!ally.alive||ally.offMap||!(ally.isCaptain||ally.isLieutenant)) continue;
        if(axialDistance(ally,unit)>AURA.range) continue;
        const bonus=ally.isCaptain?captainAuraBonus(ally):lieutenantAuraBonus(ally);
        if(bonus>best.bonus) best={bonus,from:ally.isCaptain?"captain":"lieutenant",source:ally};
      }
      // Le fouet s'ajoute à l'aura du capitaine ou du lieutenant (whip : sa part, comprise dans bonus).
      const whip=weaponAuraBonus(unit,"Courage",units);
      return {...best,bonus:best.bonus+whip,whip};
    }
    // Fouet (weapons.json, aura_caracteristique, aura_t1 à aura_t4 et aura_portee ; Idan, 2026-10-29, par tier depuis le
    // 2026-11-05 : 5 / 10 / 15 / 20 %) : un allié qui le tient dans son set actif donne ce pourcentage de la valeur de base
    // aux autres alliés à aura_portee cases ou moins ; plusieurs fouets ne se cumulent pas (le plus fort compte).
    function weaponAuraBonus(unit,stat,units=[]){
      let best=0;
      for(const ally of units||[]){
        if(ally===unit||ally.team!==unit.team||!ally.alive||ally.offMap) continue;
        for(const item of [activeWeaponItem(ally),activeOffhandItem(ally)]){
          const weapon=weaponTemplate(item);
          if(weapon?.aura_caracteristique!==stat||axialDistance(ally,unit)>(Number(weapon.aura_portee)||0)) continue;
          best=Math.max(best,baseValue(unit,stat)*weaponTierValue(weapon,"aura",item)/100);
        }
      }
      return best;
    }

    // Courage post-attaque CAC V1 / Courage post-tir V1, avec le malus de Courage en sous-nombre V1 et l'aura (capitaine ou lieutenant).
    // Une famille d'animaux (Équidés…) : la sienne + Compagnon animal (skill-categories.js), et le Chapeau du dresseur (Idan,
    // 2026-12-31 : « on transforme en bonus pour chaque type d'animal. On garde l'intitulé sur le chapeau, mais ça
    // s'applique 9 fois ») : son pourcentage de cette valeur, pour chacune des neuf familles. Sans famille : Compagnon
    // animal seul, sans chapeau.
    const isAnimalFamily=family=>ANIMAL_FAMILIES.includes(family);
    function animalBase(unit,family){
      return skillValue(unit,"animal",ANIMAL)+(isAnimalFamily(family)?skillValue(unit,"animal",family):0);
    }
    function animalGearBonuses(unit,family){
      if(!isAnimalFamily(family)) return [];
      const base=animalBase(unit,family);
      return STAT_GEAR.map(({slot,byName})=>{
        const item=itemBySlot(unit,slot),template=item?byName.get(item.name):null;
        if(template?.caracteristique!==ANIMAL) return null;
        const value=ItemRules.tierValue(template,"bonus",item);
        return template.type_bonus==="points"?{item,slot,points:value,bonus:value}:{item,slot,percent:value,bonus:base*value/100};
      }).filter(Boolean);
    }
    function animalValue(unit,family){
      return animalBase(unit,family)+animalGearBonuses(unit,family).reduce((sum,x)=>sum+x.bonus,0);
    }
    // Monté (Idan, 2026-11-07) : le Courage et la Volonté du couple = ceux du cheval + (ceux du cavalier − ceux du cheval)
    // × part ; part = la valeur du cavalier dans la famille de la monture (Compagnon animal compris, le chapeau aussi) ÷ 100,
    // au plus 1.
    function riderShare(unit){
      const m=mountOf(unit);
      if(!m) return 1;
      return clamp(animalValue(unit,m.character?.mountSkill||null)/MOUNT.shareDivisor,0,1);
    }
    function mentalStat(unit,stat){
      const own=statWithGear(unit,stat),m=mountOf(unit);
      if(!m||!MOUNT_SHARED.includes(stat)) return own;
      const horse=statWithGear(m,stat);
      return horse+(own-horse)*riderShare(unit);
    }
    function courageHold(subject,opponent,surplus=0,aura=0){
      return clamp(mentalStat(subject,"Courage")+aura+COURAGE.will*mentalStat(subject,"Volonté")
        -COURAGE.intimidation*intimidation(opponent)-COURAGE.outnumbered*surplus,COURAGE.min,COURAGE.max);
    }
    // Peur (Illusion ; Idan, 2026-10-28 : « la volonté du mage… ici, c'est la force mentale ») : le même test de Courage, la
    // Maîtrise du sort et la Volonté du lanceur tenant le rôle de l'Intimidation de l'adversaire. Un personnage déjà en fuite
    // ou en frénésie ne teste pas.
    function fearHold(subject,caster,mastery,aura=0){
      return clamp(mentalStat(subject,"Courage")+aura+COURAGE.will*mentalStat(subject,"Volonté")
        -COURAGE.intimidation*(mastery+statWithGear(caster,"Volonté")),COURAGE.min,COURAGE.max);
    }
    // Sans peur : en frénésie (Illusion) ou mort-vivant (zombie, spectre : Idan, 2026-10-28) ; jamais de test de Courage.
    function fearless(unit){ return Boolean(unit?.frenzy||unit?.character?.undead); }
    function resolveFear(subject,caster,mastery,units=[]){
      subject=pairOf(subject);
      if(!subject||subject.alive===false||subject.fleeing||fearless(subject)) return null;
      const aura=allyAura(subject,units),pHold=fearHold(subject,caster,mastery,aura.bonus),roll=d100();
      return {subject,source:caster,pHold,roll,flees:roll>pHold,aura:aura.bonus,auraFrom:aura.from,auraSource:aura.source,whip:aura.whip};
    }

    // Courage en sous-nombre V1 : mêlée locale = groupe connecté de combattants liés par leurs zones de menace CAC.
    function localMelee(subject,units){
      subject=pairOf(subject);
      const alive=units.filter(u=>u.alive);
      const linked=(a,b)=>a.team!==b.team&&(threatens(a,b)||threatens(b,a));
      const group=new Set([subject]),queue=[subject];
      while(queue.length){
        const cur=queue.shift();
        for(const other of alive) if(!group.has(other)&&linked(cur,other)){ group.add(other); queue.push(other); }
      }
      const allies=[...group].filter(u=>u.team===subject.team).length;
      const enemies=group.size-allies;
      return {allies,enemies,surplus:Math.max(0,enemies-allies)};
    }

    // Qui teste son Courage après une attaque, et avec quelle probabilité de tenir.
    // context : { defenderSurplus, attackerEncircles, units } (units : pour l'aura du capitaine ou d'un lieutenant).
    function resolveCourage(attacker,defender,result,context={}){
      if(!result?.ok||result.chargeFall) return null;
      let subject,source,pHold,rule,aura;
      if(result.wound){
        // Un cheval monté : c'est le couple qui teste, par son cavalier (Idan, 2026-11-07).
        defender=pairOf(defender);
        // Une cible déjà En fuite ne reteste pas (décision Idan, Issue #8) ; en frénésie (Illusion), plus de peur.
        if(!defender.alive||defender.fleeing||fearless(defender)) return null;
        const surplus=result.mode==="melee"?Math.max(0,Number(context.defenderSurplus)||0):0;
        subject=defender;source=attacker;
        aura=allyAura(defender,context.units);
        pHold=courageHold(defender,attacker,surplus,aura.bonus);
        rule=surplus>0?"outnumbered":"wounded";
      }else{
        // Tir : le tireur ne teste jamais. CAC : un attaquant qui participe à un encerclement ne teste pas.
        if(result.mode!=="melee"||!attacker.alive||attacker.fleeing||fearless(attacker)||context.attackerEncircles) return null;
        subject=attacker;source=defender;
        aura=allyAura(attacker,context.units);
        pHold=100-(100-courageHold(attacker,defender,0,aura.bonus))*COURAGE.noWound;
        rule="no-wound";
      }
      const roll=d100();
      return {subject,source,pHold,roll,flees:roll>pHold,rule,aura:aura.bonus,auraFrom:aura.from,auraSource:aura.source,whip:aura.whip};
    }

    // Reprise de contrôle — En fuite V1 ; ennemi de référence = ennemi actif le plus proche (vivant, pas En fuite) ;
    // aura alliée (capitaine ou lieutenant) si units est donné.
    function recoveryChance(unit,referenceEnemy,fleeTurn,units=[]){
      return clamp(mentalStat(unit,"Courage")+allyAura(unit,units).bonus+COURAGE.will*mentalStat(unit,"Volonté")
        -COURAGE.intimidation*intimidation(referenceEnemy)+COURAGE.recoveryPerTurn*fleeTurn,COURAGE.min,COURAGE.max);
    }

    function rollRecovery(unit,referenceEnemy,fleeTurn,units=[]){
      const p=recoveryChance(unit,referenceEnemy,fleeTurn,units),roll=d100();
      const aura=allyAura(unit,units);
      return {p,roll,recovered:roll<=p,aura:aura.bonus,auraFrom:aura.from,auraSource:aura.source,whip:aura.whip};
    }

    // Comportement automatique — En fuite V1 : 1 Course effrénée, 2 Cachons-nous, 3 Feu à volonté.
    function rollFleeBehavior(){ return die(3); }

    function canSwitchWeaponSet(unit){
      const other=unit.activeSet===1?2:1;
      return Boolean(itemBySlot(unit,"weapon_set_"+other+"_main"));
    }

    function switchWeaponSet(unit){
      if(!canSwitchWeaponSet(unit)) return false;
      unit.activeSet=unit.activeSet===1?2:1;
      return true;
    }

    // La ligne de cases la plus droite de a vers b, sans diagonale (un pas par un côté à chaque fois) : un escalier en
    // biais, d'axialDistance(a, b) pas. Elle commence par a et finit par b.
    function squareWalk(a,b){
      const nq=Math.abs(b.q-a.q),nr=Math.abs(b.r-a.r),sq=Math.sign(b.q-a.q),sr=Math.sign(b.r-a.r),cells=[{q:a.q,r:a.r}];
      let q=a.q,r=a.r;
      for(let iq=0,ir=0;iq<nq||ir<nr;){
        if((0.5+iq)/nq<(0.5+ir)/nr){ q+=sq;iq++; } else { r+=sr;ir++; }
        cells.push({q,r});
      }
      return cells;
    }

    function chargeData(attacker,defender){
      const weapon=weaponTemplate(activeWeaponItem(attacker));
      if(!isMeleeWeapon(weapon)) return {valid:false};

      // Charge en ligne droite (Idan, 2026-11-04 : « La charge devrait être possible si dans la ligne droite entre le chargeur
      // et le chargé, il n'y a aucun obstacle ou personnage ») : dans n'importe quelle direction, la ligne droite
      // d'hexagones entre les deux (hexLine) ; le chemin, ce sont ses cases entre les deux, la dernière au contact de la
      // cible. L'écran de combat vérifie qu'aucune n'est occupée. step : la direction de la dernière case vers la cible.
      // Une grande créature ne charge pas encore (à venir avec les bêtes) ; contre elle, on charge sa case la plus proche. Un
      // cavalier charge (Idan, 2026-11-07) : la ligne part de sa tête, le corps suit, avec le déplacement du cheval.
      // Le pégase seul charge par les airs (Idan, 2026-11-09 : « Pegase seul l'a également ») : comme un couple.
      if(isLarge(attacker)&&!mountOf(attacker)&&!aerialCharger(attacker)) return {valid:false};
      const distance=axialDistance(attacker,defender);
      if(distance<2) return {valid:false};
      const aim=footprint(defender).reduce((best,c)=>!best||hexDistance(attacker,c)<hexDistance(attacker,best)?c:best,null);
      // Cases carrées (Idan, 2026-11-17 : « 2 pour la diagonale ») : dans n'importe quelle direction ; en biais, la course
      // va de case en case par les côtés (squareWalk), au plus près de la ligne droite : elle se compte en losange, et le
      // chargeur finit collé à la cible par un côté.
      const path=squareWalk(attacker,aim).slice(1,-1);
      const destination=path[path.length-1];
      const step={q:aim.q-destination.q,r:aim.r-destination.r};

      const travel=path.length;
      const base=movementBase(attacker);
      return {
        valid:travel>=base&&travel<=2*base,
        travel,
        path,
        destination,
        step,
        min:base,
        max:2*base
      };
    }

    return {
      axialDistance,
      hexDistance,
      SIZE,
      MOUNT,
      mountOf,
      pairOf,
      bodySize,
      canRide,
      chargePower:chargePowerOf,
      riderShare,
      ANIMAL_FAMILIES,
      animalBase,
      animalGearBonuses,
      animalValue,
      stealthOf,
      mentalStat,
      mountChargeForce,
      aerialCharger,terrainSkillsOf,skillFlies,grid,meleeReach,
      AERIAL,
      mountHitChance,
      rollShotTarget,
      sizeOf,
      isLarge,
      footprintAt,
      footprint,
      sizeHitBonus,
      hexLine,
      hexLineSides,
      POISON,
      STEALTH,
      SENTINEL,
      CHARGE_FALL,
      ALTITUDE,
      SCOUT_COVER:STEALTH.scoutCover,HIDE_BONUS:STEALTH.hide,resolveScouting,
      detectionChance,
      rollDetection,
      spellPhysicalHit,
      spellPhysicalDamage,
      weaponThrow,
      fearHold,
      parryChance,
      attackStatBonus,
      resolveFear,
      poisonProtection,
      poisonLoss,
      poisonImmune,
      applyPoison,
      purgePoison,
      poisonColorFor,
      poisonRules:Poisons,
      canPoisonWeapon,
      poisonableWeapon,
      effectiveStealth,
      resolvePoison,
      activeWeaponItem,
      activeOffhandItem,
      withHand,
      weaponTemplate,
      armorItem,heldShieldItem,tierModifiers,
      itemBySlot,
      armorTemplate,
      baseValue,
      FATIGUE,
      WINDED,
      fatigueFactor,
      rested,
      skillValue,
      MAGIC_SCHOOLS,
      gearBonuses,
      statWithGear,
      headgearSpeedPenalty,
      isRangedWeapon,
      isMeleeWeapon,
      armorMobility,
      heldItemSpeedPenalty,
      usesTwoHands,
      canGripTwoHands,
      prefersTwoHands,
      fightsOneHanded,
      oneHandDodge,
      effectiveSpeed,
      freshSpeed,
      speedFatigue,
      effectiveDodge,
      movementBase,
      initiative,
      weaponRange,
      canAttackAtDistance,
      attackPrecision,
      attackPower,
      forceAtRange,
      hitProbability,
      damageMatchups,
      addedDamageTypes,
      ADDED_DAMAGE_TYPES,
      elementalMatchups,
      elementalWeaponDamage,
      effectiveArmorResistance,
      selectDamageMatchup,
      typeResistance,
      resistedAmount,
      bodyResistance,
      armoredDexterity,
      RESIST,
      PHYSICAL_GROUP,
      PHYSICAL_RESISTANCES,
      PHYSICAL_TYPES,
      physicalDamage,
      criticalChance,
      isDualWielding,
      strikeCount,
      severalStrikes,
      effectiveDexterity,
      usableHands,
      blockChance,
      shieldReady,
      resetShieldBlocks,
      isRepeatable,
      needsLoading,
      isLoaded,
      canReload,
      reload,
      chainChance,
      rollChain,
      rollPairChain,
      resolveAttack,
      canSwitchWeaponSet,
      switchWeaponSet,
      chargeData,
      counterchargeTrigger,
      counterchargeTriggers,
      engagedInMelee,
      inFiringCorridor,
      strayCandidates,
      STRAY,
      elementalProtection,
      elementalDamage,
      threatens,
      isEncircled,
      intimidation,
      captainAura,
      captainAuraBonus,
      lieutenantAuraBonus,
      auraFormula,
      AURA,
      allyAura,
      maxHp,
      HP,
      INITIATIVE,
      courageHold,
      localMelee,
      resolveCourage,
      recoveryChance,
      rollRecovery,
      rollFleeBehavior,
      opportunityReactors,
      rangedOpportunityReactors,
      inert,
      wake
    };
  }

  return {createCombatEngine};
});
