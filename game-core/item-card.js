"use strict";

// Carte d'objet (Idan, 2026-10-24 : « faire une carte jeu et pas dev ») : titre selon le tier
// (data/reference/item-titles.json) et effets de l'arme ou de l'armure, tels que le combat les applique
// (combat-engine.js) :
// - qualité (item-qualities.json) : dégâts, bonus de charge et de blocage × multiplicateur qualité ; lourdeur
//   d'arme, gêne d'armure et altération magique × multiplicateur malus ; résistance d'armure × multiplicateur
//   qualité si elle est positive, ÷ sinon ;
// - types de dégâts (tranchant, perforant, contondant : les colonnes puissance_*_base positives) ;
// - bottes (boots.json), ceintures (belts.json), amulettes (amulets.json), capes (capes.json) et gants (gloves.json) :
//   + bonus_t<tier> % de
//   la valeur de base qu'elles servent, ou + bonus_t<tier> points (type_bonus « points ») ;
//   la qualité ne le change pas.
// - ses emplacements de gemme (gems.js ; Idan, 2026-12-24 : « faut aussi faire des petites cases vides sur la fiche de
//   l'equipement ») : leur nombre, les paires liées, le dernier seul.
// Renvoie des valeurs, pas du texte : l'interface les met en forme.
(function(root,factory){
  const node=typeof module!=="undefined"&&module.exports;
  // La qualité d'un objet sur une résistance (item-quality.js), comme le combat la compte.
  const api=factory(node?require("./gems.js"):root.MercenairesGems,node?require("./item-quality.js"):root.MercenairesItemQuality);
  if(node) module.exports=api;
  root.MercenairesItemCard=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(Gems,ItemQuality){
  const POWERS=[["Tranchant","puissance_tranchante_base"],["Perforant","puissance_perforante_base"],["Contondant","puissance_contondante_base"]];
  const RESISTANCES=[["Tranchant","resistance_tranchant"],["Perforant","resistance_perforant"],["Contondant","resistance_contondant"],
    ["Brûlant","resistance_brulant"],["Glaçant","resistance_glacant"],["Foudroyant","resistance_foudroyant"],["Corrosif","resistance_corrosif"]];
  const rows=data=>Array.isArray(data)?data:(data?.rows||[]);
  const number=value=>Number(value)||0;

  // gearQuality (facultatif) : la qualité que le combat donne à un objet sans qualité propre (un casque : celle de son tier ;
  // combat-engine.js), pour que la carte dise le même malus que le jeu.
  function createItemCards({reference,gearQuality}={}){
    const weapons=new Map(rows(reference?.weapons).map(r=>[r.nom,r]));
    const skills=new Map(rows(reference?.skills).map(r=>[r.nom,r]));
    const armors=rows(reference?.baseArmors);
    // Équipement à bonus de caractéristique, par type d'objet : catégorie affichée et modèles.
    const statGear={boots:{category:"Bottes",byName:new Map(rows(reference?.boots).map(r=>[r.nom,r]))},
      belt:{category:"Ceinture",byName:new Map(rows(reference?.belts).map(r=>[r.nom,r]))},
      amulet:{category:"Amulette",byName:new Map(rows(reference?.amulets).map(r=>[r.nom,r]))},
      cape:{category:"Cape",byName:new Map(rows(reference?.capes).map(r=>[r.nom,r]))},
      gloves:{category:"Gants",byName:new Map(rows(reference?.gloves).map(r=>[r.nom,r]))},
      pants:{category:"Culotte",byName:new Map(rows(reference?.pants).map(r=>[r.nom,r]))},
      ring:{category:"Bague",byName:new Map(rows(reference?.rings).map(r=>[r.nom,r]))},
      helmet:{category:"Casque",byName:new Map(rows(reference?.helmets).map(r=>[r.nom,r]))}};
    const potions=new Map(rows(reference?.potions).map(r=>[r.nom,r]));
    const qualities=new Map(rows(reference?.itemQualities).map(r=>[r.code,r]));
    const titles=new Map(rows(reference?.itemTitles).map(r=>[r.nom,r]));

    function quality(item){
      const q=qualities.get(item?.qualityCode)||{};
      return {
        code:item?.qualityCode||null,
        name:q.nom||item?.qualityName||null,
        good:Number(q.multiplicateur_qualite)||1,
        bad:Number(q.multiplicateur_malus)||1
      };
    }

    function title(item){
      return titles.get(item?.name)?.["t"+item?.tier]||item?.name||"";
    }

    function armorTemplate(item){
      const code=String(item?.templateId||"").replace(/^armor:/,"");
      return armors.find(a=>a.code===code)||armors.find(a=>a.nom===item?.name)||null;
    }

    // Une valeur par tier (T1 à T4) d'une arme : bonus_t<n>, aura_t<n>.
    function tierValue(weapon,prefix,item){
      const tier=Math.min(4,Math.max(1,Math.round(Number(item?.tier)||1)));
      return number(weapon?.[prefix+"_t"+tier]);
    }
    function weaponCard(item,weapon,q){
      const skill=skills.get(weapon.nom)||{};
      const min=Number(weapon.portee_min_hex),max=Number(weapon.portee_max_hex);
      // Un tireur ne charge pas (combat-engine.js, chargeData : armes de corps à corps seules) : pas de charge affichée pour
      // les armes de tir et à feu, malgré leur bonus dans les données (Idan, 2026-12-22 : « On a un problème avec la charge de
      // l'arc » ; « Cacher la Charge »).
      const charge=/Armes de tir|Armes à feu/.test(String(weapon.domaine||""))?0:Number(weapon.bonus_charge_base);
      const block=Number(skill.bonus_blocage_base);
      return {
        kind:"weapon",
        category:skill.parent||item.category||null,
        grip:weapon.prise||null,
        damage:{dice:weapon.degats_pv_base||null,factor:q.good},
        powers:POWERS.map(([type,key])=>({type,value:number(weapon[key])})).filter(p=>p.value>0),
        range:{min:Number.isFinite(min)&&min>0?min:1,max:Number.isFinite(max)&&max>0?max:1},
        weight:number(weapon.malus_vitesse_arme_base)*q.bad,
        charge:charge>0?charge*q.good:null,
        block:block>0?block*q.good:null,
        // Bâtons, fouet, trident… (Idan, 2026-10-29) : + un pourcentage d'une caractéristique, tant qu'ils sont tenus ;
        // selon le tier (bonus_t1 à bonus_t4 ; Idan, 2026-11-05).
        stat:weapon.bonus_caracteristique&&tierValue(weapon,"bonus",item)>0
          ?{name:weapon.bonus_caracteristique,percent:tierValue(weapon,"bonus",item)}:null,
        // Parade (Idan, 2026-10-29) : le saï pare un coup tranchant sur 20 (deux saïs : 10 %).
        parry:weapon.parade_type&&number(weapon.parade_chance)>0?{type:weapon.parade_type,chance:number(weapon.parade_chance)}:null,
        // Fouet : + un pourcentage (aura_t1 à aura_t4) d'une caractéristique aux alliés proches ; Fléau : le bouclier adverse
        // bloque moins.
        aura:weapon.aura_caracteristique&&tierValue(weapon,"aura",item)>0
          ?{name:weapon.aura_caracteristique,percent:tierValue(weapon,"aura",item),range:number(weapon.aura_portee)}:null,
        blockCut:number(weapon.malus_blocage_pourcentage)>0?number(weapon.malus_blocage_pourcentage):null,
        // Sarbacane : la fléchette qui blesse empoisonne ; Nunchaku : + 10 % de Télékinésie en Dextérité pour attaquer.
        poison:Boolean(weapon.empoisonne),
        forceAtRange:Boolean(weapon.force_au_tir),
        attackBonus:weapon.attaque_caracteristique&&number(weapon.attaque_part)>0
          ?{stat:weapon.attaque_caracteristique,source:weapon.attaque_source,percent:Math.round(number(weapon.attaque_part)*100)}:null,
        counterCharge:Boolean(weapon.contre_charge),
        reload:Boolean(skill.recharge_action_rapide),
        chainShots:skill.cadence_tir==="Répétable",
        area:Boolean(skill.attaque_de_zone),
        examples:skill.exemples||null
      };
    }

    function armorCard(item,armor,q){
      return {
        kind:"armor",
        category:armor.type_armure||item.category||null,
        resistances:RESISTANCES.map(([type,key])=>{
          return {type,value:ItemQuality.resistance(number(armor[key]),q.good)};
        }),
        dodge:number(armor.malus_esquive_base)*q.bad,
        speed:number(armor.malus_vitesse_base)*q.bad,
        // Discrétion (Idan, 2026-11-12 : les grosses armures, les mêmes points que l'Esquive) ; combat-engine.js, armorMobility.
        stealth:number(armor.malus_discretion_base)*q.bad,
        // Dextérité (Idan, 2026-12-24 : « je mettrai un malus de dextérité aux grosses armures ») ; combat-engine.js,
        // armorMobility.
        dexterity:number(armor.malus_dexterite_base)*q.bad,
        magic:number(armor.alteration_magique_base)*q.bad,
        description:armor.description||null
      };
    }

    // Bague de magie (Idan, 2026-10-24) : malus en % sur les deux écoles opposées (skills.json, ecoles_opposees).
    // Casque de constitution (Idan, 2026-10-25) : malus en % sur une caractéristique (malus_caracteristique) et Vitesse.
    function gearMalus(item){
      const q=gearQuality?gearQuality(item):null;
      return Number(q?.multiplicateur_malus)||quality(item).bad;
    }
    function statGearCard(item,template){
      const tier=Number(item.tier)||1;
      const own=template.malus_caracteristique?number(template["malus_t"+tier]):0;
      const malus=own||number(template["malus_opposees_t"+tier]);
      const opposites=own?[template.malus_caracteristique]
        :malus?String(skills.get(template.caracteristique)?.ecoles_opposees||"").split(",").map(x=>x.trim()).filter(Boolean):[];
      return {kind:item.itemType,category:statGear[item.itemType].category,stat:template.caracteristique,
        bonus:number(template["bonus_t"+tier]),points:template.type_bonus==="points",malus,opposites,speed:number(template["vitesse_t"+tier]),
        // Casques (Idan, 2026-11-09 : « encore 5 pour les casques ») : l'altération magique × le malus de leur qualité, comme
        // magic.js (gearPenaltyLines) la compte.
        magic:number(template.alteration_magique_base)*gearMalus(item)};
    }

    // Carte d'un objet, ou null si ce n'est ni une arme, ni une armure, ni des bottes, une ceinture, une amulette, une
    // cape, des gants, une culotte ou une bague connus.
    function card(item){
      if(!item) return null;
      const q=quality(item);
      const slots=Number(item.gemSlots);
      const gems=Number.isFinite(slots)&&slots>0&&Gems?Gems.links(slots):null;
      const head={title:title(item),name:item.name,tier:Number(item.tier)||1,quality:q,gems};
      // Potions et fioles (Idan, 2026-10-29) : leur effet, sans tier ni qualité.
      const potion=item.itemType==="potion"?potions.get(item.name):null;
      if(potion) return {...head,kind:"potion",category:"Potion",effect:potion.effet,percent:Number(potion.pourcentage)||0,
        turns:Number(potion.tours)||0,poison:Number(potion.degats_poison)||0,description:potion.description||null};
      if(item.itemType==="weapon"&&weapons.has(item.name)) return {...head,...weaponCard(item,weapons.get(item.name),q)};
      const gear=statGear[item.itemType]?.byName.get(item.name);
      if(gear) return {...head,...statGearCard(item,gear)};
      const armor=item.itemType==="armor"?armorTemplate(item):null;
      return armor?{...head,...armorCard(item,armor,q)}:null;
    }

    return {card,title};
  }

  return {createItemCards};
});
