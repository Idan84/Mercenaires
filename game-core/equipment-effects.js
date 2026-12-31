"use strict";

// Effets de l'équipement sur les caractéristiques de la fiche (Idan, 2026-10-24). Ce sont ceux que le combat
// applique déjà (combat-engine.js), avec le set d'armes 1 en main ; la caractéristique sauvegardée ne change pas :
// - Vitesse : + bottes de vitesse − handicap de vitesse de l'armure − poids des objets tenus (tier, maîtrise,
//   prise à deux mains) ;
// - Esquive : + bottes et cape d'esquive − handicap d'esquive de l'armure ;
// - Perception : + bottes de perception ;
// - Endurance, Courage, Réserve de mana : + ceinture (Idan, 2026-10-24) ;
// - Puissance magique, Volonté, Chance : + amulette (Idan, 2026-10-24) ;
// - Esquive, Discrétion : + cape (Idan, 2026-10-24) ; résistances au tranchant, au perforant et au contondant : + cape de
//   résistance physique (des points), + Endurance / 10, + l'armure portée pour le type (Idan, 2026-12-24) ;
//   Discrétion : − handicap de l'armure (Idan, 2026-11-12) ;
// - Force, Pièges : + gants (Idan, 2026-10-24) ;
// - Charisme, Intimidation : + culotte (Idan, 2026-10-24) ;
// - Chance, Courage : + bagues ; écoles de magie : + bague de l'école, − bagues des écoles opposées (Idan, 2026-10-24) ;
// - Constitution, Intelligence : + casque ou chapeau ; Puissance magique et Vitesse : − Casque de constitution (Idan,
//   2026-10-25) ; le Chapeau du dresseur : + son pourcentage de chacune des neuf familles d'animaux, Compagnon animal
//   compris (Idan, 2026-12-31 : « ça s'applique 9 fois » ; combat-engine.js, animalValue) ;
// - Initiative : calculée avec la Vitesse au combat, le Courage avec la ceinture, la Volonté avec l'amulette et
//   l'Intelligence avec le chapeau ;
// - Points de vie : PV max calculés avec la Constitution, l'Endurance et la Volonté équipées (Idan, 2026-10-25) ;
// - Dextérité : + gants de dextérité, − le malus de l'armure, réduite par le combat à deux armes ;
// - Résistances au feu, au froid et à la foudre : + ou − la valeur de l'armure pour l'élément (Idan, 2026-10-25).
// Chaque effet donne la valeur de base, la valeur équipée et les lignes du détail (objet ou raison, écart).
// Dégâts de chaque set d'armes (Idan, 2026-10-24) : ceux du combat avant la résistance de la cible.
(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.MercenairesEquipmentEffects=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  function createEquipmentEffects({engine}={}){
    function bareUnit(character){
      return {character:{...character,equipment:null,items:[]},activeSet:1};
    }

    function itemLabel(item){
      const tier=engine.tierModifiers?.(item)?.nom;
      return tier?`${item.name} (${tier})`:item.name;
    }

    // Bottes, ceinture, amulette, cape, gants, culotte et bagues (Idan, 2026-10-24) : + un pourcentage de la valeur de base, ou des points.
    // Une ligne par objet qui sert la valeur (gearBonuses, animalGearBonuses du moteur).
    const bonusLines=bonuses=>bonuses.filter(x=>x.bonus).map(x=>({label:itemLabel(x.item),delta:x.bonus,reason:"gear",
      ...(x.points!=null?{points:x.points}:{percent:x.percent})}));
    const gearLines=(unit,stat)=>bonusLines(engine.gearBonuses(unit,stat));

    function speedLines(unit){
      const lines=gearLines(unit,"Vitesse");
      const armor=engine.armorItem(unit),mobility=engine.armorMobility(unit);
      if(armor&&mobility.speed) lines.push({label:itemLabel(armor),delta:-mobility.speed,reason:"armor"});
      const helmet=engine.itemBySlot?.(unit,"head"),helmetWeight=engine.headgearSpeedPenalty?.(unit)||0;
      if(helmet&&helmetWeight) lines.push({label:itemLabel(helmet),delta:-helmetWeight,reason:"helmet"});
      for(const item of [engine.activeWeaponItem(unit),engine.activeOffhandItem(unit)]){
        if(!item) continue;
        const penalty=engine.heldItemSpeedPenalty(unit,item);
        if(!penalty) continue;
        // Plus de malus divisé par deux pour une arme « Au choix » à deux mains (Idan, 2026-11-02).
        lines.push({label:itemLabel(item),delta:-penalty,reason:"weight"});
      }
      return lines;
    }

    // { Vitesse, Esquive, Perception, Endurance, Courage, Réserve de mana, Puissance magique, Volonté, Chance, Résistance
    // physique, Discrétion, Force, Pièges, Charisme, Intimidation, écoles de magie, Initiative, Points de vie, Dextérité } :
    // {base, value,
    // lines} pour chaque valeur concernée.
    function effects(character){
      if(!engine||!character?.stats) return {};
      const unit={character,activeSet:1},bare=bareUnit(character);
      const result={};
      const add=(name,base,value,lines)=>{ result[name]={base,value,lines}; };

      add("Vitesse",Number(character.stats.Vitesse)||0,engine.effectiveSpeed(unit),speedLines(unit));
      const armor=engine.armorItem(unit),dodge=engine.armorMobility(unit).dodge;
      // Combat à une main (Idan, 2026-11-02) : arme à une main tenue seule dans le premier set.
      const oneHand=engine.oneHandDodge?engine.oneHandDodge(unit):0;
      add("Esquive",Number(character.stats.Esquive)||0,engine.effectiveDodge(unit),
        [...gearLines(unit,"Esquive"),...(armor&&dodge?[{label:itemLabel(armor),delta:-dodge,reason:"armor"}]:[]),
          ...(oneHand?[{label:"Combat à une main",delta:oneHand,reason:"style"}]:[])]);
      for(const stat of ["Perception","Endurance","Courage","Réserve de mana","Puissance magique","Volonté","Chance",
        "Discrétion","Force","Pièges","Charisme","Intimidation","Constitution","Intelligence",
        ...(engine.MAGIC_SCHOOLS||[])]){
        add(stat,engine.baseValue(unit,stat),engine.statWithGear(unit,stat),gearLines(unit,stat));
      }
      for(const family of engine.ANIMAL_FAMILIES||[]){
        add(family,engine.animalBase(unit,family),engine.animalValue(unit,family),bonusLines(engine.animalGearBonuses(unit,family)));
      }
      // Discrétion : moins le malus de l'armure (Idan, 2026-11-12).
      const stealth=engine.armorMobility(unit).stealth||0;
      if(stealth&&engine.effectiveStealth) add("Discrétion",engine.baseValue(unit,"Discrétion"),engine.effectiveStealth(unit),
        [...gearLines(unit,"Discrétion"),{label:itemLabel(armor),delta:-stealth,reason:"armor"}]);
      const speedGap=engine.effectiveSpeed(unit)-engine.effectiveSpeed(bare);
      // Les coefficients de l'initiative et des PV : ceux du moteur (combat-engine.js, INITIATIVE et HP).
      const INIT=engine.INITIATIVE,HP=engine.HP;
      const courageGap=INIT.courage*(engine.statWithGear(unit,"Courage")-engine.statWithGear(bare,"Courage"));
      const willGap=INIT.will*(engine.statWithGear(unit,"Volonté")-engine.statWithGear(bare,"Volonté"));
      const mindGap=INIT.intelligence*(engine.statWithGear(unit,"Intelligence")-engine.statWithGear(bare,"Intelligence"));
      add("Initiative",engine.initiative(bare),engine.initiative(unit),[
        ...(speedGap?[{label:"Vitesse au combat",delta:speedGap,reason:"speed"}]:[]),
        ...(courageGap?[{label:"Courage avec l’équipement",delta:courageGap,reason:"courage"}]:[]),
        ...(willGap?[{label:"Volonté avec l’équipement",delta:willGap,reason:"will"}]:[]),
        ...(mindGap?[{label:"Intelligence avec l’équipement",delta:mindGap,reason:"intelligence"}]:[])]);
      const hpGap=stat=>engine.statWithGear(unit,stat)-engine.statWithGear(bare,stat);
      add("Points de vie",engine.maxHp(bare),engine.maxHp(unit),[["Constitution",HP.factor],["Endurance",HP.factor*HP.endurance],["Volonté",HP.factor*HP.will]]
        .filter(([stat])=>hpGap(stat)).map(([stat,factor])=>({label:stat+" avec l’équipement",delta:factor*hpGap(stat),reason:"hp"})));
      // Résistances élémentaires (Idan, 2026-10-25) : + ou − la valeur de l'armure portée pour l'élément (plates −20 au feu,
      // écailles +35…), comme les dégâts de feu les comptent ; la protection appliquée vaut au moins −50, sans plafond ; +
      // Endurance / 20 (Idan, 2026-12-24).
      for(const [stat,element] of [["Résistance au feu","feu"],["Résistance au froid","froid"],["Résistance à la foudre","foudre"]]){
        const protection=engine.elementalProtection?.(unit,element);
        if(!protection) continue;
        const armor=engine.armorItem(unit),endurance=protection.resistance-engine.statWithGear(unit,stat);
        add(stat,engine.baseValue(unit,stat),protection.resistance+protection.armor,[...gearLines(unit,stat),
          ...(endurance?[{label:"Endurance",delta:endurance,reason:"endurance"}]:[]),
          ...(armor&&protection.armor?[{label:itemLabel(armor),delta:protection.armor,reason:"armorElement"}]:[])]);
      }
      // Résistances physiques (Idan, 2026-12-24) : celle du corps (cape comprise), + Endurance / 10, + l'armure portée pour le
      // type, comme les dégâts la comptent.
      for(const type of engine.PHYSICAL_TYPES||[]){
        const r=engine.typeResistance(unit,type.name),armor=engine.armorItem(unit);
        const endurance=r.resistance-engine.statWithGear(unit,type.resistance);
        add(type.resistance,engine.baseValue(unit,type.resistance),r.resistance+r.armor,[...gearLines(unit,type.resistance),
          ...(endurance?[{label:"Endurance",delta:endurance,reason:"endurance"}]:[]),
          ...(armor&&r.armor?[{label:itemLabel(armor),delta:r.armor,reason:"armorType"}]:[])]);
      }
      const dexterity=Number(character.stats["Dextérité"])||0,dual=engine.effectiveDexterity(unit);
      // Le malus de Dextérité de l'armure (Idan, 2026-12-24 : « on met le malus de dextérité partout »).
      const gloved=engine.statWithGear(unit,"Dextérité"),armored=engine.armoredDexterity(unit),dexArmor=engine.armorItem(unit);
      const weaponDex=engine.attackStatBonus?.(unit,"Dextérité")||0,held=engine.activeWeaponItem(unit);
      add("Dextérité",dexterity,dual,[...gearLines(unit,"Dextérité"),
        ...(dexArmor&&armored<gloved?[{label:itemLabel(dexArmor),delta:armored-gloved,reason:"armor"}]:[]),
        ...(weaponDex?[{label:itemLabel(held),delta:weaponDex,reason:"weaponAttack"}]:[]),
        ...(engine.isDualWielding(unit)?[{label:"Combat à deux armes",delta:dual-armored-weaponDex,reason:"dual"}]:[])]);
      return result;
    }

    // Cible sans résistance ni armure : les dégâts restent ceux d'avant la résistance.
    const TARGET={character:{resistances:{},items:[],equipment:null}};
    const capitalize=text=>text.charAt(0).toUpperCase()+text.slice(1);
    // Les types de l'arme (weapons.json : une puissance de type au-dessus de 0 donne le type).
    const POWER_COLUMN={tranchant:"puissance_tranchante_base",perforant:"puissance_perforante_base",contondant:"puissance_contondante_base"};

    // Un coup : jet minimum et maximum de l'arme (tier, prise à deux mains, Force en mêlée), Précision, critique et types
    // de l'arme (la Puissance reste calculée, plus montrée ni utilisée au combat depuis le 2026-12-24).
    // twoHands : l'arme « Au choix » tenue seule, empoignée à deux mains (« Attaquer à deux mains », Idan, 2026-11-02).
    function strike(character,set,hand,{twoHands:grip=false}={}){
      const unit={character,activeSet:set,attackHand:hand,twoHandGrip:grip};
      const item=engine.activeWeaponItem(unit),weapon=engine.weaponTemplate(item);
      if(!weapon) return null;
      const mode=engine.isRangedWeapon(weapon)?"ranged":"melee";
      const damage=roll=>engine.physicalDamage(unit,TARGET,mode,0,{roll});
      const low=damage("min"),high=damage("max");
      const twoHands=mode==="melee"&&weapon.prise==="Au choix"&&engine.usesTwoHands(unit,weapon);
      const factors=[
        low.tierMultiplier!==1?{label:engine.tierModifiers?.(item)?.nom||"Tier",factor:low.tierMultiplier}:null,
        twoHands?{label:"À deux mains",factor:1.5}:null,
        // La Force : au corps à corps, et au tir avec une fronde (weapons.json, force_au_tir ; Idan, 2026-12-20).
        mode==="melee"||engine.forceAtRange?.(weapon)?{label:"Force",factor:2*engine.statWithGear(unit,"Force")/100}:null
      ].filter(Boolean);
      // Le critique au Toucher (Idan, 2026-12-24 : « On ajoute une ligne Critique % ») : la meilleure chance parmi les types
      // de l'arme, comme l'aperçu de mission ; un coup perforant au contact y ajoute la Dextérité sous armure.
      const matchups=engine.damageMatchups(TARGET,weapon);
      const criticals=(matchups.length?matchups:[{type:"contondant"}]).map(m=>({type:capitalize(m.type),
        chance:engine.criticalChance(unit,{type:m.type,mode})}));
      const critical=Math.max(...criticals.map(x=>x.chance));
      return {hand,name:item.name,mode,twoHands,dice:low.weaponDice,min:low.damage,max:high.damage,factors,
        precision:engine.attackPrecision(unit),power:engine.attackPower(unit,mode),critical,criticals,
        types:matchups.map(m=>({type:capitalize(m.type),power:Number(weapon[POWER_COLUMN[m.type]])||0}))};
    }

    // [{set, strikes}] pour les sets 1 et 2 : l'arme principale, la main secondaire au combat à deux armes, et l'arme
    // « Au choix » tenue seule une seconde fois, empoignée à deux mains.
    function attacks(character){
      if(!engine||!character) return [];
      return [1,2].map(set=>{
        const unit={character,activeSet:set},dual=engine.isDualWielding(unit);
        const gripped=!dual&&engine.canGripTwoHands?.(unit)?strike(character,set,"main",{twoHands:true}):null;
        return {set,strikes:[strike(character,set,"main"),dual?strike(character,set,"off"):null,gripped].filter(Boolean)};
      });
    }

    return {effects,attacks};
  }

  return {createEquipmentEffects};
});
