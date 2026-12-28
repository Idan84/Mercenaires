"use strict";

// Progression naturelle (08-progression-and-experience.md §1–2 ; décisions Idan du 2026-10-06) :
// - la valeur d'une caractéristique est son niveau : XP cumulée = coefficient × Niveau², par zones depuis le 2026-11-08
//   (xpForLevel) ;
// - pendant la mission, chaque combattant tient un journal de ce qu'il vit (charges tentées,
//   adversaires mis hors combat, blessures subies, cases parcourues en fuite, activations…) ;
// - en fin de mission, ce journal devient de l'XP : une caractéristique peut monter ou descendre,
//   l'XP ne descend jamais sous 0 ;
// - une valeur générée démarre dans la tranche de son niveau à la position
//   progression.xp_curve.start_position (0 = bas de la tranche, 0,5 = milieu), pour qu'une petite
//   perte ne fasse pas tomber un point dès la première mission.
// Compétences (décisions Idan du 2026-10-20) : même courbe, sans plafond (Idan, 2026-11-06 : « pas de plafond. La courbe
// d'expérience fait que c'est plus dur de monter, mais sky is the limit ! ») ; les valeurs générées ayant des décimales,
// une compétence est un niveau continu : 30,6 = niveau 30, à 60 % de la tranche vers 31. On progresse dans ce qu'on pratique au détriment des autres armes et styles.
// Magie (12-magic.md, étape 3 ; Idan, 2026-10-25) : chaque lancer donne de l'XP au sort et à son école (comme l'arme et
// sa catégorie) ; ses deux écoles opposées perdent la moitié du gain de l'école, un quart chacune.
// Toutes les valeurs sont des constantes d'équilibrage (data/reference/formula-constants.json).
(function(root,factory){
  // Les armes, leurs catégories et les styles de combat (martial.js).
  const martial=typeof module!=="undefined"&&module.exports?require("./martial.js"):root.MercenairesMartial;
  const api=factory(martial);
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.MercenairesProgression=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(Martial){
  // Les trois résistances physiques (Idan, 2026-12-24 : elles remplacent la Résistance physique), puis les éléments.
  const PHYSICAL=["Résistance au tranchant","Résistance au perforant","Résistance au contondant"];
  const RESISTANCES=[...PHYSICAL,"Résistance au feu","Résistance au froid","Résistance à la foudre","Résistance au poison"];
  // Type de dégâts (moteur de combat) → résistance correspondante ; un coup physique sans type (une chute, un choc) :
  // le contondant.
  const RESISTANCE_BY_DAMAGE={
    tranchant:"Résistance au tranchant",perforant:"Résistance au perforant",contondant:"Résistance au contondant",
    physique:"Résistance au contondant",
    feu:"Résistance au feu",froid:"Résistance au froid",foudre:"Résistance à la foudre",poison:"Résistance au poison",
    // L'acide (un choix ajouté par une gemme) : seule l'armure en protège, il ne fait progresser aucune résistance.
    corrosif:null
  };

  function referenceConstant(reference,code,fallback){
    const value=Number((reference?.formulaConstants?.rows||[]).find(r=>r.code===code)?.valeur);
    return Number.isFinite(value)?value:fallback;
  }

  // Journal d'un combattant pour une mission.
  // loadRatios : Charge ÷ Force relevée à chaque activation (Force : porter son équipement).
  // weaponUses : par arme, {attacks, hits, wounds} ; blocks : blocages par bouclier.
  function emptyLog(){
    return {
      activations:0,loadRatios:[],chargeAttempts:0,knockouts:0,fleeHexes:0,backstabWounds:0,wounds:{},hpHealed:0,
      criticalSuccesses:0,criticalFailures:0,
      chains:0,woundsTaken:0,heavyArmorHexes:0,courageHeld:0,recoveries:0,worstChoices:0,
      weaponUses:{},twoHandedAttacks:0,oneHandedAttacks:0,dualSequences:0,blocks:{},intimidations:0,
      enemyWounds:{},enemyKnockouts:{},bosses:[],
      spellCasts:{},manaSpent:0,spellCriticalSuccesses:0,spellCriticalFailures:0,
      animalUses:{},
      // XP de combat (Idan, 2026-11-08) : cases parcourues, PV encaissés, tours au contact, tirs au loin, sorts ennemis
      // résistés, tests de Courage tenus grâce à son aura.
      hexesMoved:0,damageTaken:0,contactTurns:0,longShots:0,spellsResisted:0,auraHolds:0,
      // Magie en armure (Idan, 2026-11-09) : les sorts ratés alors que l'équipement gêne encore.
      armorFailures:0
    };
  }
  function logOf(unit){ return unit.progress||(unit.progress=emptyLog()); }
  // Réputation personnelle d'un combattant (unité de mission ou personnage). Les gains de carrière ne sont
  // appliqués qu'en fin de mission : la valeur lue en cours de mission est celle du début de la mission.
  function reputationOf(unit){ return Number(unit?.reputation??unit?.character?.reputation)||0; }
  function unitKey(unit){ return String(unit?.id??unit?.character?.id??unit?.name); }
  // Le chef du camp mis hors combat (Idan, 2026-12-05 : « Les boss, c'est super important ») : son nom, pour l'historique
  // (history.js, un fait « boss »).
  function recordBoss(attacker,defender){
    const c=defender?.character;
    if(!c?.chief) return;
    const log=logOf(attacker);
    if(!Array.isArray(log.bosses)) log.bosses=[];
    log.bosses.push(String(c.name||"").replace(/\s*\([^)]*\)\s*$/,""));
  }

  // Après chaque attaque résolue par le moteur de combat (crochet onAttack de createCombatEngine).
  function recordAttack(attacker,defender,options,result){
    if(!result?.ok) return;
    // Une charge à deux armes reste une seule charge tentée : la seconde arme (chargeFollowUp) ne compte pas.
    if(Number(options?.chargeDistance)>0&&!options.chargeFollowUp) recordChargeAttempt(attacker);
    if(result.wound){
      // Moteur V1 : une attaque blesse avec une seule composante, physique (result.matchup.type) ; le Toucher spectral,
      // psychique, ne fait progresser aucune résistance.
      if(!result.psychic) recordWound(defender,result.matchup?.type);
      if(result.backstab) logOf(defender).backstabWounds++;
      // Esquive : chaque coup encaissé qui blesse (Idan, 2026-10-20).
      logOf(defender).woundsTaken++;
    }
    // Boucliers : chaque blocage du défenseur.
    if(result.blocked&&result.shield){
      const blocks=logOf(defender).blocks;
      blocks[result.shield]=(blocks[result.shield]||0)+1;
    }
    // Compétences d'armes : chaque attaque portée avec l'arme (pas la chute de charge, pas le projectile
    // perdu, qui est le même tir), avec ses touchers réels et ses blessures.
    if(result.weapon&&!result.chargeFall&&!result.accidental){
      const uses=logOf(attacker).weaponUses;
      const use=uses[result.weapon]||(uses[result.weapon]={attacks:0,hits:0,wounds:0});
      use.attacks++;
      if(result.hit&&!result.blocked&&!result.parried) use.hits++;
      if(result.wound) use.wounds++;
      if(result.twoHanded&&result.mode==="melee") logOf(attacker).twoHandedAttacks++;
      // Combat à une main (Idan, 2026-11-02) : chaque attaque avec une arme à une main tenue seule, mêlée ou tir.
      if(result.oneHanded) logOf(attacker).oneHandedAttacks=(logOf(attacker).oneHandedAttacks||0)+1;
    }
    // Compétences animales du cavalier (Idan, 2026-11-07 : « xp catégorie animal pour le cavalier ») : chaque attaque de sa
    // monture, comme une arme : la famille de la monture (Équidés…) comme l'arme, Compagnon animal comme sa catégorie ;
    // montée ou à pied à ses côtés (le loup qu'un humain emmène ; Idan : « Oui bien sur »).
    const rider=attacker?.character?.mount&&attacker.master&&attacker.master!==attacker?attacker.master:null;
    if(rider&&result.weapon&&!result.chargeFall&&!result.accidental){
      const family=attacker.character?.mountSkill||"Compagnon animal",uses=logOf(rider).animalUses||(logOf(rider).animalUses={});
      const use=uses[family]||(uses[family]={attacks:0,hits:0,wounds:0});
      use.attacks++;
      if(result.hit&&!result.blocked&&!result.parried) use.hits++;
      if(result.wound) use.wounds++;
    }
    // Intelligence : apprendre de ses erreurs quand il choisit le pire type de dégâts (Idan, 2026-10-20).
    if(result.matchup?.choice==="pire"&&!result.accidental) logOf(attacker).worstChoices++;
    // Perception (Idan, 2026-11-08 : « +20 par tir qui touche au-delà de la moitié de la portée ») : un tir qui touche
    // vraiment (ni bloqué ni paré) à plus de la moitié de la portée de l'arme.
    if(result.mode==="ranged"&&result.hit&&!result.blocked&&!result.parried&&Number(result.rangeMax)>0
      &&Number(result.distance)>Number(result.rangeMax)/2) logOf(attacker).longShots=(Number(logOf(attacker).longShots)||0)+1;
    const adversary=!(attacker.team&&attacker.team===defender.team);
    // Réputation (09 §1, Exploits et carrière) : participation à la blessure d'un adversaire, une seule fois
    // par ennemi, dès que le coup lui inflige des dégâts ; on garde sa réputation pour le bilan.
    if(result.wound&&Number(result.damage)>0&&adversary) logOf(attacker).enemyWounds[unitKey(defender)]=reputationOf(defender);
    // Charisme : adversaire mis hors combat par ce coup (Idan, 2026-10-06) ; pas un allié touché par accident.
    // Réputation : le même coup est le coup de grâce.
    if(result.targetDown&&adversary){
      logOf(attacker).knockouts++;
      logOf(attacker).enemyKnockouts[unitKey(defender)]=reputationOf(defender);
      recordBoss(attacker,defender);
    }
    // Les exploits de sa monture comptent pour son cavalier (Idan, 2026-11-07 : « réputation 1 ») : participation aux blessures
    // et coups de grâce, pour la réputation (une fois par ennemi, comme les siens) ; la monture garde son XP.
    const master=attacker?.master&&attacker.master!==attacker?attacker.master:null;
    if(master&&adversary){
      if(result.wound&&Number(result.damage)>0) logOf(master).enemyWounds[unitKey(defender)]=reputationOf(defender);
      if(result.targetDown) logOf(master).enemyKnockouts[unitKey(defender)]=reputationOf(defender);
    }
    // Chance : chaque critique (Toucher ou Blesser) et chaque échec critique confirmé.
    if(result.criticalHit) recordCritical(attacker,"success");
    if(result.criticalWound) recordCritical(attacker,"success");
    if(result.fumble) recordCritical(attacker,"failure");
    if(result.woundFumble){
      recordCritical(attacker,"failure");
      // Le contrecoup est une blessure subie par l'attaquant (« quelle que soit sa source »), du type de son coup.
      recordWound(attacker,result.matchup?.type||"physique");
    }
  }
  // Chaque composante de dégâts qui blesse effectivement (doc 08, Résistances) : dégâts mixtes, dégâts sur
  // la durée et coups multiples appelleront recordWound une fois par composante et par blessure.
  function recordWound(unit,damageType){
    const log=logOf(unit);
    const resistance=damageType in RESISTANCE_BY_DAMAGE?RESISTANCE_BY_DAMAGE[damageType]:RESISTANCE_BY_DAMAGE.physique;
    if(!resistance) return;
    log.wounds[resistance]=(log.wounds[resistance]||0)+1;
  }
  // Courage : la charge compte dès qu'elle est tentée, même ratée, finie en chute ou brisée avant le coup
  // (Idan, 2026-10-06). recordAttack la compte quand l'attaque de charge est résolue ; une charge arrêtée
  // avant son attaque (contre-charge, attaque d'opportunité) est signalée directement.
  function recordChargeAttempt(unit){ logOf(unit).chargeAttempts++; }
  // Chaque activation du combattant pendant la mission. carried = {load, force} au moment de l'activation :
  // un changement d'équipement en cours de mission ne réécrit pas l'XP de Force déjà acquise.
  function recordActivation(unit,carried=null){
    const log=logOf(unit);
    log.activations++;
    const force=Number(carried?.force)||0;
    if(force>0) (log.loadRatios||(log.loadRatios=[])).push((Number(carried.load)||0)/force);
  }
  // Chaque case parcourue en état de fuite.
  function recordFleeHex(unit){ logOf(unit).fleeHexes++; }
  // XP de combat (Idan, 2026-11-08). Vitesse : chaque case parcourue en combat, pas seulement en fuite (recordStep).
  // Constitution : les PV encaissés pendant la mission (le cumul du combattant, unit.damageTaken), comptés à la fin.
  function recordDamageTaken(unit,damage){ logOf(unit).damageTaken=Math.max(0,Number(damage)||0); }
  // Endurance : chaque activation commencée au contact d'un ennemi.
  function recordContactTurn(unit){ const log=logOf(unit); log.contactTurns=(Number(log.contactTurns)||0)+1; }
  // Volonté : chaque sort ennemi résisté (Paralysie, Sommeil, Prison de glace).
  function recordSpellResisted(unit,caster=null){
    if(!unit||(caster&&caster.team&&caster.team===unit.team)) return;
    const log=logOf(unit);
    log.spellsResisted=(Number(log.spellsResisted)||0)+1;
  }
  // Charisme : un allié tient son test de Courage avec l'aura de ce capitaine ou de ce lieutenant.
  function recordAuraHold(leader){
    if(!leader) return;
    const log=logOf(leader);
    log.auraHolds=(Number(log.auraHolds)||0)+1;
  }
  // Dextérité : chaque enchaînement réussi (attaque, tir ou séquence à deux armes supplémentaire).
  function recordChain(unit){ logOf(unit).chains++; }
  // Combat à deux armes : chaque séquence où les DEUX armes ont réellement frappé (revue Chatty du
  // 2026-10-20) : une seconde arme déchargée ou hors de portée ne donne rien.
  function recordDualSequence(unit,results){
    const hands=new Set((results||[]).filter(r=>r?.ok).map(r=>r.hand==="off"?"off":"main"));
    if(hands.has("main")&&hands.has("off")) logOf(unit).dualSequences++;
  }
  // Volonté : chaque test de Courage réussi et chaque reprise de contrôle en fuite.
  function recordCourageHeld(unit){ logOf(unit).courageHeld++; }
  function recordRecovery(unit){ logOf(unit).recoveries++; }
  // Intimidation : un adversaire rate son test de Courage face à ce combattant (pas un allié).
  function recordIntimidation(unit,subject){
    if(unit&&!(unit.team&&unit.team===subject?.team)) logOf(unit).intimidations++;
  }
  // Constitution : PV réellement restaurés par un soin (sort, régénération…), au mercenaire soigné.
  function recordHeal(unit,hp){ logOf(unit).hpHealed+=Math.max(0,Number(hp)||0); }
  // Chaque sort lancé, même raté (12-magic.md, étape 3 ; Idan, 2026-10-25). school : école du sort ; success : il
  // réussit ; effect : il a un vrai effet (PV soignés, dégâts qui passent la protection, effet posé, poison purgé) ;
  // mana : mana dépensé, même en cas d'échec ; critical : coup critique ; fumble : échec critique confirmé.
  function recordSpell(unit,{code,school=null,success=false,effect=false,mana=0,critical=false,fumble=false,hindered=false}={}){
    if(!unit||!code) return;
    const log=logOf(unit);
    // Magie en armure (Idan, 2026-11-09 : « On gagne [80] points d'XP à chaque echec de sort uniquement si on porte quelque
    // chose qui interfère ») : hindered, un malus d'équipement qui reste après la compétence.
    if(!success&&hindered) log.armorFailures=(Number(log.armorFailures)||0)+1;
    const casts=log.spellCasts||(log.spellCasts={});
    const cast=casts[code]||(casts[code]={school,casts:0,successes:0,effects:0});
    cast.casts++;
    if(success) cast.successes++;
    if(success&&effect) cast.effects++;
    log.manaSpent=(Number(log.manaSpent)||0)+Math.max(0,Number(mana)||0);
    // Chance et réputation : les critiques des sorts comptent comme ceux des armes (Idan, 2026-10-25).
    if(critical) log.spellCriticalSuccesses=(Number(log.spellCriticalSuccesses)||0)+1;
    if(fumble) log.spellCriticalFailures=(Number(log.spellCriticalFailures)||0)+1;
  }
  // Dégâts d'un sort ou d'une arme enflammée : chaque blessure d'un élément compte pour sa résistance (doc 08), et pour
  // le lanceur, comme un coup d'arme, la blessure et la mise hors combat d'un adversaire (Charisme, réputation).
  function recordSpellDamage(source,target,damage,{element=null,down=false}={}){
    if(!target||!(Number(damage)>0)) return;
    if(element) recordWound(target,element);
    if(!source||(source.team&&source.team===target.team)) return;
    logOf(source).enemyWounds[unitKey(target)]=reputationOf(target);
    if(down){
      logOf(source).knockouts++;
      logOf(source).enemyKnockouts[unitKey(target)]=reputationOf(target);
      recordBoss(source,target);
    }
  }
  // Critiques : success = critique positif, failure = échec critique confirmé.
  function recordCritical(unit,kind){
    if(kind==="success") logOf(unit).criticalSuccesses++;
    else if(kind==="failure") logOf(unit).criticalFailures++;
  }

  function createProgressionRules({reference}={}){
    const k=(code,fallback)=>referenceConstant(reference,code,fallback);
    const C={
      curve:k("progression.xp_curve.coefficient",10),
      // Courbe par zones (Idan, 2026-11-08) : largeur d'une zone et diviseur du coût d'un point, zone par zone.
      zoneWidth:k("progression.xp_curve.zone_width",50),
      zoneDivisors:[1,2,3,4].map(i=>k("progression.xp_curve.zone_"+i+"_divisor",[4,2,1,0.75][i-1])),
      startPosition:k("progression.xp_curve.start_position",0.5),
      chanceCriticalFailure:k("progression.chance.critical_failure_xp",120),
      chanceCriticalSuccess:k("progression.chance.critical_success_xp",-20),
      resistanceWound:k("progression.resistance.wound_xp",32),
      resistanceOthers:k("progression.resistance.other_resistances_xp",-1),
      constitutionHpHealed:k("progression.constitution.hp_healed_xp",4),
      courageChargeAttempt:k("progression.courage.charge_attempt_xp",200),
      speedFleeHex:k("progression.speed.flee_hex_xp",8),
      charismaKnockout:k("progression.charisma.knockout_xp",200),
      perceptionBackstabWound:k("progression.perception.backstab_wound_xp",40),
      forceLoadThreshold:k("progression.force.load_ratio_threshold",0.25),
      forceLoadXp:k("progression.force.load_ratio_xp",80),
      // Décisions Idan du 2026-10-20.
      dexterityChain:k("progression.dexterity.chain_xp",200),
      dodgeWoundTaken:k("progression.dodge.wound_taken_xp",40),
      enduranceHeavyArmorHex:k("progression.endurance.heavy_armor_hex_xp",8),
      willCourageHeld:k("progression.will.courage_held_xp",80),
      willRecovery:k("progression.will.recovery_xp",80),
      intelligenceWorstChoice:k("progression.intelligence.worst_choice_xp",120),
      skillWeaponAttack:k("progression.skill.weapon_attack_xp",40),
      skillWeaponHit:k("progression.skill.weapon_hit_xp",20),
      skillWeaponWound:k("progression.skill.weapon_wound_xp",20),
      skillTwoHandedAttack:k("progression.skill.two_handed_attack_xp",40),
      skillOneHandedAttack:k("progression.skill.one_handed_attack_xp",40),
      skillDualSequence:k("progression.skill.dual_sequence_xp",40),
      skillShieldBlock:k("progression.skill.shield_block_xp",40),
      skillIntimidation:k("progression.skill.intimidation_xp",200),
      mountReturn:k("progression.skill.mount_return_xp",200),
      // Régénération (sang de troll ; Idan, 2026-11-01) : elle monte à chaque brûlure, pour qui en a déjà.
      regenerationBurn:k("progression.regeneration.burn_xp",120),
      skillRegressionRatio:k("progression.skill.regression_ratio",0.5),
      // Magie (Idan, 2026-10-25).
      spellCast:k("progression.magic.spell_cast_xp",40),
      spellSuccess:k("progression.magic.spell_success_xp",20),
      spellEffect:k("progression.magic.spell_effect_xp",20),
      schoolRegressionRatio:k("progression.magic.opposite_regression_ratio",0.5),
      schoolFloor:k("progression.magic.school_floor",1),
      // Plancher des compétences (Idan, 2026-11-23 : « fais en sorte qu'on ne puisse pas perdre d'xp en dessous de 1 ») :
      // une perte (la régression) ne descend pas sous 1 ; une compétence déjà plus bas (une catégorie d'armes non
      // pratiquée, à 0) n'en perd pas davantage.
      skillFloor:k("progression.skills.floor",1),
      magicPowerSpellEffect:k("progression.magic_power.spell_effect_xp",80),
      manaReserveManaSpent:k("progression.mana_reserve.mana_spent_xp",8),
      // XP de combat (Idan, 2026-11-08).
      speedHexMoved:k("progression.speed.hex_moved_xp",1),
      constitutionDamageTaken:k("progression.constitution.damage_taken_xp",2),
      enduranceContactTurn:k("progression.endurance.contact_turn_xp",10),
      perceptionLongShot:k("progression.perception.long_shot_xp",20),
      willSpellResisted:k("progression.will.spell_resisted_xp",80),
      charismaAuraHold:k("progression.charisma.aura_hold_xp",40),
      magicArmorFailure:k("progression.magic_armor.failure_xp",80),
      // Multiplicateur d'étoiles (Idan, 2026-11-08) : × (1 + part par étoile au-delà de 1).
      starBonus:k("progression.mission.star_bonus",0.25)
    };
    // Réputation de carrière (09-reputation-renown-and-salaries.md §1, Exploits et carrière ; Idan, 2026-10-20).
    const R={
      criticalSuccess:k("reputation.career.critical_success",1),
      criticalFailure:k("reputation.career.critical_failure",-1),
      enemyWoundShare:k("reputation.career.enemy_wound_share",0.01),
      enemyKnockoutShare:k("reputation.career.enemy_knockout_share",0.1),
      returnWounded:k("reputation.career.return_wounded",5),
      returnUnhurt:k("reputation.career.return_unhurt",10)
    };
    const minimum=new Map((reference?.characteristics?.rows||[]).map(r=>[r.nom,Number(r.minimum)]));
    const weaponPenalty=new Map((reference?.weapons?.rows||[]).map(w=>[w.nom,Number(w.malus_vitesse_arme_base)||0]));
    const armorRows=reference?.baseArmors?.rows||[];
    // Compétences martiales : arme précise → catégorie (skills.json, parent).
    const skillRows=reference?.skills?.rows||[];
    const weaponNames=new Set((reference?.weapons?.rows||[]).map(w=>w.nom));
    const categoryOf=new Map(skillRows.filter(r=>weaponNames.has(r.nom)&&r.parent).map(r=>[r.nom,r.parent]));
    // Les styles de combat progressent l'un au détriment des autres ; « Boucliers » en fait partie et sort donc des
    // catégories d'armes. Combat à une main les rejoint (Idan, 2026-11-02).
    const STYLES=Martial.STYLES;
    // Écoles de magie : leurs deux écoles opposées (skills.json, ecoles_opposees).
    const oppositeSchools=new Map(skillRows.filter(r=>r.ecoles_opposees)
      .map(r=>[r.nom,String(r.ecoles_opposees).split(",").map(x=>x.trim()).filter(Boolean)]));
    const weaponCategories=new Set([...categoryOf.values()].filter(c=>!STYLES.includes(c)));
    const LOAD_SLOTS=["weapon_set_1_main","weapon_set_1_off","weapon_set_2_main","weapon_set_2_off","armor"];

    // Charge portée (Force, décision Idan du 2026-10-07) : malus de vitesse de base de l'armure et de
    // toutes les armes équipées (les deux sets, qu'il transporte), qui représente leur poids.
    function loadOf(mercenary){
      let load=0;
      for(const slot of LOAD_SLOTS){
        const id=mercenary?.equipment?.slots?.[slot];
        const item=id?(mercenary.items||[]).find(x=>x.id===id):null;
        if(!item) continue;
        if(slot==="armor"){
          const code=String(item.templateId||"").replace(/^armor:/,"");
          const armor=armorRows.find(a=>a.code===code)||armorRows.find(a=>a.nom===item.name);
          load+=Number(armor?.malus_vitesse_base)||0;
        }else{
          load+=weaponPenalty.get(item.name)||0;
        }
      }
      return load;
    }

    // Courbe XP → niveau par zones, lissée (Idan, 2026-11-08 : « De 0 à 50, c'est très facile (on divise par 4) De 51 à
    // 100, (on divise par 2) De 101 à 150 comme aujourd'hui De 151 à 200 on divise par 0,75 » ; « on lisse le tout » ;
    // « Après 200, on durcit encore un peu ») : le point n → n + 1 coûte coefficient × (2n + 1) (la courbe 10 × N²)
    // × un multiplicateur, arrondi. Le multiplicateur vaut 1 / diviseur au milieu de chaque zone (25 : ¼, 75 : ½, 125 : 1,
    // 175 : 1 / 0,75), varie en ligne droite d'un milieu à l'autre (pas de marche à 50 ni à 100), reste à ¼ sous 25 et
    // continue de monter au-delà de 175 avec la même pente. Repères : 50 = 7 561 XP, 100 = 48 970, 150 = 173 107,
    // 200 = 407 826, 250 = 784 210. Même courbe pour les caractéristiques, les compétences et les sorts.
    const ZONE_POINTS=C.zoneDivisors.map((d,i)=>[C.zoneWidth*(i+0.5),1/d]);
    const ZONE_SLOPE=(ZONE_POINTS.at(-1)[1]-ZONE_POINTS.at(-2)[1])/(ZONE_POINTS.at(-1)[0]-ZONE_POINTS.at(-2)[0]);
    function curveMultiplier(v){
      if(v<=ZONE_POINTS[0][0]) return ZONE_POINTS[0][1];
      for(let i=0;i<ZONE_POINTS.length-1;i++){
        const [x0,y0]=ZONE_POINTS[i],[x1,y1]=ZONE_POINTS[i+1];
        if(v<=x1) return y0+(y1-y0)*(v-x0)/(x1-x0);
      }
      const [xl,yl]=ZONE_POINTS.at(-1);
      return yl+ZONE_SLOPE*(v-xl);
    }
    // XP cumulée de chaque niveau entier, calculée au besoin (sans plafond).
    const XP_TABLE=[0];
    function growTable(level){
      while(XP_TABLE.length<=level){
        const n=XP_TABLE.length-1;
        XP_TABLE.push(XP_TABLE[n]+Math.max(1,Math.round(C.curve*(2*n+1)*curveMultiplier(n+0.5))));
      }
    }
    function xpForLevel(level){
      const n=Math.max(0,Math.floor(Number(level)||0));
      growTable(n);
      return XP_TABLE[n];
    }
    function levelForXp(xp){
      const x=Math.max(0,Number(xp)||0);
      while(XP_TABLE[XP_TABLE.length-1]<=x) growTable(XP_TABLE.length*2);
      let low=0,high=XP_TABLE.length-1;
      while(low<high){
        const mid=(low+high+1)>>1;
        if(XP_TABLE[mid]<=x+1e-9) low=mid; else high=mid-1;
      }
      return low;
    }
    // XP d'une valeur qui n'en a pas encore (valeur générée) : position dans la tranche de son niveau.
    function startingXp(value){
      const level=Math.max(0,Math.floor(Number(value)||0));
      return Math.round(xpForLevel(level)+C.startPosition*(xpForLevel(level+1)-xpForLevel(level)));
    }

    // Endurance : armure lourde (base-armors.json, type_armure) portée au moment du déplacement.
    function wearsHeavyArmor(mercenary){
      const id=mercenary?.equipment?.slots?.armor;
      const item=id?(mercenary.items||[]).find(x=>x.id===id):null;
      if(!item) return false;
      const code=String(item.templateId||"").replace(/^armor:/,"");
      const armor=armorRows.find(a=>a.code===code)||armorRows.find(a=>a.nom===item.name);
      return armor?.type_armure==="Lourde";
    }

    // Niveau continu d'une compétence : 30,6 = niveau 30, à 60 % de la tranche vers 31 (Idan, 2026-10-20).
    function continuousLevel(xp){
      const level=levelForXp(xp);
      const span=xpForLevel(level+1)-xpForLevel(level);
      return level+(Math.max(0,xp)-xpForLevel(level))/span;
    }
    function xpForContinuous(value){
      const v=Math.max(0,Number(value)||0),level=Math.floor(v);
      return xpForLevel(level)+(v-level)*(xpForLevel(level+1)-xpForLevel(level));
    }

    // Compétences martiales : XP de pratique, puis régression (Idan, 2026-10-20) : chaque gain fait perdre au
    // total ratio × gain, à parts égales, aux compétences que le mercenaire possède (valeur > 0) dans :
    // - les armes des autres catégories, pour un gain d'arme (pas les armes de la même catégorie) ;
    // - les autres catégories d'armes, pour un gain de catégorie ;
    // - les autres styles (une main, deux mains, deux armes, boucliers), pour un gain de style.
    function martialGains(l,mercenary){
      const raw={};
      const add=(name,xp)=>{ if(xp) raw[name]=(raw[name]||0)+xp; };
      for(const [weapon,use] of Object.entries(l.weaponUses||{})){
        const xp=use.attacks*C.skillWeaponAttack+use.hits*C.skillWeaponHit+use.wounds*C.skillWeaponWound;
        add(weapon,xp);
        const category=categoryOf.get(weapon);
        if(category) add(category,xp);
      }
      add("Combat à deux mains",l.twoHandedAttacks*C.skillTwoHandedAttack);
      add("Combat à une main",(l.oneHandedAttacks||0)*C.skillOneHandedAttack);
      add("Combat à deux armes",l.dualSequences*C.skillDualSequence);
      for(const [shield,count] of Object.entries(l.blocks||{})){
        add(shield,count*C.skillShieldBlock);
        add("Boucliers",count*C.skillShieldBlock);
      }
      // Magie en armure : chaque sort raté alors que l'équipement gêne encore (sans perte pour les autres compétences).
      add("Magie en armure",(Number(l.armorFailures)||0)*C.magicArmorFailure);
      return martialSpread(mercenary,raw);
    }
    // La régression d'un gain martial (combat ou entraînement au camp, Idan, 2026-11-03) : raw = { compétence: XP } →
    // ces gains, et les pertes qu'ils font subir aux autres armes, catégories ou styles possédés.
    function martialSpread(mercenary,raw){
      const result={...raw};
      const owned=mercenary?.skills?.martial||{};
      const has=name=>Number(owned[name])>0;
      for(const [name,xp] of Object.entries(raw)){
        if(xp<=0) continue;
        let others;
        if(STYLES.includes(name)) others=STYLES.filter(x=>x!==name&&has(x));
        else if(weaponCategories.has(name)) others=[...weaponCategories].filter(x=>x!==name&&has(x));
        else if(categoryOf.has(name)) others=[...categoryOf.keys()].filter(x=>categoryOf.get(x)!==categoryOf.get(name)&&has(x));
        else others=[];
        for(const other of others) result[other]=(result[other]||0)-C.skillRegressionRatio*xp/others.length;
      }
      for(const name of Object.keys(result)) if(!result[name]) delete result[name];
      return result;
    }

    // La régression d'un gain d'école (combat ou entraînement à l'École ; Idan, 2026-10-25) : raw = { école: XP } → ces
    // gains, et ratio × gain perdu par ses deux écoles opposées, à parts égales. Les sorts ne régressent pas.
    function magicSpread(raw){
      const result={...raw};
      for(const [school,xp] of Object.entries(raw)){
        const opposites=oppositeSchools.get(school)||[];
        for(const other of opposites) result[other]=(result[other]||0)-C.schoolRegressionRatio*xp/opposites.length;
      }
      return result;
    }

    // Magie : par lancer, XP au sort et à son école (lancer + réussite + vrai effet) ; chaque gain d'école fait reculer
    // ses deux écoles opposées (magicSpread).
    function magicGains(l){
      const schools={},spells={};
      for(const [code,cast] of Object.entries(l.spellCasts||{})){
        const xp=(Number(cast.casts)||0)*C.spellCast+(Number(cast.successes)||0)*C.spellSuccess+(Number(cast.effects)||0)*C.spellEffect;
        if(!xp) continue;
        spells[code]=(spells[code]||0)+xp;
        if(cast.school) schools[cast.school]=(schools[cast.school]||0)+xp;
      }
      const result=magicSpread(schools);
      for(const name of Object.keys(result)) if(!result[name]) delete result[name];
      return {schools:result,spells};
    }

    // Journal → XP par caractéristique, résistance et compétence (valeurs non nulles seulement).
    // Force : XP par activation = coefficient × max(0, Charge / Force − seuil).
    // Le mercenaire sert aux régressions de compétences (celles qu'il possède).
    // spells : XP de chaque sort lancé (par code), appliquée aux sorts du grimoire.
    // Multiplicateur d'étoiles (Idan, 2026-11-08 : « Multiplicateur selon les étoiles de la mission… le plus rapide à équilibrer
    // et ça boostera tout le monde ») : toute l'XP de la mission × (1 + 0,25 par étoile au-delà de 1) : 1★ × 1, 3★ × 1,5,
    // 5★ × 2, 10★ × 3,25, 15★ × 4,5. Sans mission (combat de test) : × 1.
    function starMultiplier(stars){
      const n=Math.max(1,Math.floor(Number(stars)||1));
      return 1+C.starBonus*(n-1);
    }
    function scaled(xp,factor){
      if(factor===1) return xp;
      const out={};
      for(const [key,value] of Object.entries(xp||{})){
        if(value&&typeof value==="object") out[key]=scaled(value,factor);
        else out[key]=Number(value)*factor;
      }
      return out;
    }
    // why (facultatif) : rempli, pour chaque caractéristique, de l'XP de base que chaque cause lui donne (Idan, 2026-12-10 :
    // les causes de l'onglet Évolution, « Combat en mission », « Magie au combat », « Lâcheté en mission », « Ennemis
    // vaincus », « Tirs en mission ») : {nom: {cause: XP}}.
    function gains(log,mercenary=null,{stars=1,why=null}={}){
      return scaled(baseGains(log,mercenary,why),starMultiplier(stars));
    }
    function baseGains(log,mercenary=null,why=null){
      const l={...emptyLog(),...(log||{})};
      const stats={},resistances={};
      const add=(target,name,xp,cause=null)=>{
        if(!xp) return;
        target[name]=(target[name]||0)+xp;
        if(why&&cause){ const w=why[name]||(why[name]={}); w[cause]=(w[cause]||0)+xp; }
      };
      const COMBAT="combat_mission",MAGIE="magie_combat";
      add(stats,"Chance",(l.criticalFailures+l.spellCriticalFailures)*C.chanceCriticalFailure
        +(l.criticalSuccesses+l.spellCriticalSuccesses)*C.chanceCriticalSuccess,COMBAT);
      add(stats,"Constitution",l.hpHealed*C.constitutionHpHealed+(Number(l.damageTaken)||0)*C.constitutionDamageTaken,COMBAT);
      add(stats,"Courage",l.chargeAttempts*C.courageChargeAttempt,COMBAT);
      add(stats,"Vitesse",l.fleeHexes*C.speedFleeHex,"lachete_mission");
      add(stats,"Vitesse",(Number(l.hexesMoved)||0)*C.speedHexMoved,COMBAT);
      add(stats,"Charisme",l.knockouts*C.charismaKnockout,"ennemis_vaincus");
      add(stats,"Charisme",(Number(l.auraHolds)||0)*C.charismaAuraHold,COMBAT);
      add(stats,"Perception",l.backstabWounds*C.perceptionBackstabWound,COMBAT);
      add(stats,"Perception",(Number(l.longShots)||0)*C.perceptionLongShot,"tirs_mission");
      add(stats,"Force",Math.round((l.loadRatios||[]).reduce((sum,ratio)=>sum+C.forceLoadXp*Math.max(0,ratio-C.forceLoadThreshold),0)),COMBAT);
      add(stats,"Dextérité",l.chains*C.dexterityChain,COMBAT);
      add(stats,"Esquive",l.woundsTaken*C.dodgeWoundTaken,COMBAT);
      add(stats,"Endurance",l.heavyArmorHexes*C.enduranceHeavyArmorHex+(Number(l.contactTurns)||0)*C.enduranceContactTurn,COMBAT);
      add(stats,"Volonté",l.courageHeld*C.willCourageHeld+l.recoveries*C.willRecovery+(Number(l.spellsResisted)||0)*C.willSpellResisted,COMBAT);
      add(stats,"Intelligence",l.worstChoices*C.intelligenceWorstChoice,COMBAT);
      // Puissance magique : chaque sort réussi qui a un vrai effet ; Réserve de mana : chaque point de mana dépensé.
      add(stats,"Puissance magique",Object.values(l.spellCasts||{}).reduce((sum,cast)=>sum+(Number(cast.effects)||0),0)*C.magicPowerSpellEffect,MAGIE);
      add(stats,"Réserve de mana",Math.round((Number(l.manaSpent)||0)*C.manaReserveManaSpent),MAGIE);
      // Chaque blessure : +XP à la résistance du type, −XP à chacune des quatre autres familles (une blessure physique ne
      // retire rien aux deux autres types physiques, comme l'ancienne Résistance physique unique).
      for(const [hit,count] of Object.entries(l.wounds||{})){
        for(const resistance of RESISTANCES){
          const sibling=resistance!==hit&&PHYSICAL.includes(resistance)&&PHYSICAL.includes(hit);
          if(!sibling) add(resistances,resistance,count*(resistance===hit?C.resistanceWound:C.resistanceOthers));
        }
      }
      for(const target of [stats,resistances]) for(const name of Object.keys(target)) if(!target[name]) delete target[name];
      const skills={};
      const martial=martialGains(l,mercenary);
      if(Object.keys(martial).length) skills.martial=martial;
      if(l.intimidations) skills.social={Intimidation:l.intimidations*C.skillIntimidation};
      // Compétences animales : les attaques de sa monture (comme celles d'une arme, mêmes XP).
      const animal={};
      for(const [family,use] of Object.entries(l.animalUses||{})){
        const xp=use.attacks*C.skillWeaponAttack+use.hits*C.skillWeaponHit+use.wounds*C.skillWeaponWound;
        if(!xp) continue;
        animal[family]=(animal[family]||0)+xp;
        if(family!=="Compagnon animal") animal["Compagnon animal"]=(animal["Compagnon animal"]||0)+xp;
      }
      if(Object.keys(animal).length) skills.animal=animal;
      const burns=Number(l.wounds?.["Résistance au feu"])||0;
      if(burns&&Number(mercenary?.skills?.physiology?.["Régénération"])>0) skills.physiology={"Régénération":burns*C.regenerationBurn};
      const magic=magicGains(l);
      if(Object.keys(magic.schools).length) skills.magic=magic.schools;
      return Object.keys(magic.spells).length?{stats,resistances,skills,spells:magic.spells}:{stats,resistances,skills};
    }

    // Applique l'XP au mercenaire (mercenary.xp garde l'XP de chaque valeur) ; renvoie les changements.
    // La valeur fait foi : si elle a changé par ailleurs, son XP repart de sa position de départ.
    function apply(mercenary,xp){
      const changes=[];
      mercenary.xp=mercenary.xp||{};
      for(const family of ["stats","resistances"]){
        const values=mercenary[family];
        for(const [name,delta] of Object.entries(xp?.[family]||{})){
          if(!values||!(name in values)) continue;
          const before=Number(values[name])||0;
          const store=mercenary.xp[family]||(mercenary.xp[family]={});
          const stored=store[name];
          const xpBefore=Number.isFinite(stored)&&levelForXp(stored)===before?stored:startingXp(before);
          // Plancher : 0 XP, ou l'XP du minimum de la valeur (characteristics.json) s'il est plus haut.
          const floor=Number.isFinite(minimum.get(name))?Math.max(0,minimum.get(name)):0;
          const xpAfter=Math.max(xpForLevel(floor),xpBefore+delta);
          const after=levelForXp(xpAfter);
          store[name]=xpAfter;
          values[name]=after;
          changes.push({family,name,xp:delta,before,after,xpBefore,xpAfter});
        }
      }
      // Compétences : niveau continu, sans plafond (Idan, 2026-11-06 : « sky is the limit »).
      for(const [group,entries] of Object.entries(xp?.skills||{})){
        const values=mercenary.skills?.[group];
        for(const [name,delta] of Object.entries(entries||{})){
          if(!values||!Number.isFinite(Number(values[name]))) continue;
          const before=Number(values[name]);
          const skillStore=mercenary.xp.skills||(mercenary.xp.skills={});
          const store=skillStore[group]||(skillStore[group]={});
          const stored=store[name];
          const xpBefore=Number.isFinite(stored)&&Math.abs(continuousLevel(stored)-before)<1e-6?stored:xpForContinuous(before);
          // Une école ne descend pas sous la valeur « sans l'école » de la génération (1) ; les autres compétences pas sous 1.
          const floor=xpForContinuous(Math.min(before,group==="magic"?C.schoolFloor:C.skillFloor));
          const xpAfter=Math.max(floor,xpBefore+delta);
          const after=Math.round(continuousLevel(xpAfter)*1e6)/1e6;
          store[name]=xpAfter;
          values[name]=after;
          changes.push({family:"skills",group,name,xp:delta,before,after,xpBefore,xpAfter});
        }
      }
      // Sorts du grimoire (mercenary.spells : {code, name, school, mastery}) : même courbe, niveau continu à partir de 1, sans plafond.
      // Un sort prêté pour un seul combat (bouton de test) n'est pas dans le grimoire : son XP reste dans le bilan.
      for(const [code,delta] of Object.entries(xp?.spells||{})){
        const known=(mercenary.spells||[]).find(x=>x.code===code);
        if(!known||!(delta>0)) continue;
        const before=Math.max(1,Number(known.mastery)||1);
        const store=mercenary.xp.spells||(mercenary.xp.spells={});
        const stored=store[code];
        const xpBefore=Number.isFinite(stored)&&Math.abs(continuousLevel(stored)-before)<1e-6?stored:xpForContinuous(before);
        // Sans plafond (Idan, 2026-11-06 : « oui libère les sorts »).
        const xpAfter=xpBefore+delta;
        const after=Math.round(continuousLevel(xpAfter)*1e6)/1e6;
        store[code]=xpAfter;
        known.mastery=after;
        changes.push({family:"spells",name:known.name||code,code,xp:delta,before,after,xpBefore,xpAfter});
      }
      return changes;
    }

    // Activation d'un combattant en mission, avec sa charge et sa Force du moment.
    function recordUnitActivation(unit){
      recordActivation(unit,{load:loadOf(unit.character),force:unit.character?.stats?.Force});
    }
    // Chaque case parcourue : Endurance si l'armure portée à ce moment est lourde.
    function recordStep(unit){
      if(wearsHeavyArmor(unit.character)) logOf(unit).heavyArmorHexes++;
      // Vitesse (Idan, 2026-11-08 : « +1 par case parcourue en combat »).
      logOf(unit).hexesMoved=(Number(logOf(unit).hexesMoved)||0)+1;
    }

    // Journal → gains de réputation d'un survivant. wounded = issue « Blessé » de fin de mission
    // (10-mission-time §7) ; la fatigue seule n'est pas une blessure : retour indemne. Les deux bonus de
    // retour sont exclusifs. Les parts de la réputation des ennemis gardent leurs décimales.
    function reputationGains(log,{wounded=false}={}){
      const l={...emptyLog(),...(log||{})};
      const total=values=>Object.values(values||{}).reduce((sum,v)=>sum+(Number(v)||0),0);
      const sources={
        criticalSuccesses:(l.criticalSuccesses+l.spellCriticalSuccesses)*R.criticalSuccess,
        criticalFailures:(l.criticalFailures+l.spellCriticalFailures)*R.criticalFailure,
        enemyWounds:total(l.enemyWounds)*R.enemyWoundShare,
        enemyKnockouts:total(l.enemyKnockouts)*R.enemyKnockoutShare,
        missionReturn:wounded?R.returnWounded:R.returnUnhurt
      };
      return {sources,total:total(sources)};
    }

    // ReputationPerso = ReputationCalculee + ReputationCareerDelta : le gain s'ajoute au delta persistant
    // et à la réputation totale ; la part calculée n'est pas touchée ici.
    function applyReputation(mercenary,gain){
      const before=Number(mercenary.reputation)||0;
      const delta=Number(gain?.total)||0;
      mercenary.reputationCareerDelta=(Number(mercenary.reputationCareerDelta)||0)+delta;
      mercenary.reputation=before+delta;
      if(mercenary.reputationBreakdown) mercenary.reputationBreakdown.careerDelta=mercenary.reputationCareerDelta;
      return {before,after:mercenary.reputation};
    }

    return {
      constants:C,reputationConstants:R,xpForLevel,levelForXp,startingXp,continuousLevel,xpForContinuous,loadOf,wearsHeavyArmor,
      gains,starMultiplier,apply,martialSpread,magicSpread,reputationGains,applyReputation,recordActivation:recordUnitActivation,recordStep
    };
  }

  return {
    createProgressionRules,emptyLog,recordActivation,recordAttack,recordChargeAttempt,recordWound,recordFleeHex,recordHeal,
    recordSpell,recordSpellDamage,
    recordCritical,recordChain,recordDualSequence,recordCourageHeld,recordRecovery,recordIntimidation,
    recordDamageTaken,recordContactTurn,recordSpellResisted,recordAuraHold,RESISTANCES,RESISTANCE_BY_DAMAGE
  };
});
