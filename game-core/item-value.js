"use strict";

// Valeur d'un objet en pièces d'or (Idan, 2026-10-24 : « une valeur en pièce d'or à l'équipement en caché », pour les
// futurs marchands). Cachée : rien ne l'affiche au joueur.
// Valeur = prix de base (prix_base de l'arme, de l'armure ou de l'objet à bonus)
//        × multiplicateur du tier (formula-constants.json, economy.item_value.tier_<n>_multiplier : T1 0,6, T2 3, T3 12,
//          T4 62,5 ; Idan, 2026-12-28 : « Tier et qualité, c'est la même chose », un seul multiplicateur par tier)
//        × 1,2 par emplacement de gemme, multiplié (gems.slots.value_factor ; Idan, 2026-12-24 : « Chaque emplacement
//          augmente la valeur de l’objet de 20% » ; « Se multiplie »), arrondie à la pièce.
// Le prix d'achat ou de revente chez un marchand viendra avec les marchands (intendant, etc.).
(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.MercenairesItemValue=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  // Les constantes de formula-constants.json (reference-tables.js).
  const Tables=globalThis.MercenairesTables||require("./reference-tables.js");
  // Les potions et leurs tiers (potions.js).
  const Potions=globalThis.MercenairesPotions||require("./potions.js");
  const rows=data=>Array.isArray(data)?data:(data?.rows||[]);
  const TIER_FALLBACK={1:0.6,2:3,3:12,4:62.5};

  function createItemValues({reference}={}){
    const byName=data=>new Map(rows(data).map(r=>[r.nom,r]));
    const weapons=byName(reference?.weapons);
    const armors=rows(reference?.baseArmors);
    const statGear={boots:byName(reference?.boots),belt:byName(reference?.belts),amulet:byName(reference?.amulets),
      cape:byName(reference?.capes),gloves:byName(reference?.gloves),pants:byName(reference?.pants),ring:byName(reference?.rings),
      helmet:byName(reference?.helmets)};
    // Potions (Idan, 2027-01-01) : prix de base × multiplicateur du tier, comme tout objet ; la Fiole de poison, sans
    // tier pour l'instant, vaut son prix de base.
    const potions=Potions.createPotionRules({reference});
    // Manuels de sorts (Idan, 2026-10-31 ; spell-manuals.js) : la même valeur pour tous les sorts (economy.manual_value ;
    // Idan, 2026-11-01 : « Un sort, on le fixe à 3000 PO »), sans tier.
    const spells=rows(reference?.spells);
    const spellCodes=new Set(spells.map(s=>s.code));
    // Montures (Idan, 2026-11-07 : « la valeur d'un animal soit de 300 x coût d'entretien ») : sans tier.
    const mounts=new Map(rows(reference?.mounts).map(m=>[m.code,m]));
    const constant=Tables.constants(reference);

    function template(item){
      if(item?.itemType==="weapon") return weapons.get(item.name)||null;
      if(item?.itemType==="armor"){
        const code=String(item.templateId||"").replace(/^armor:/,"");
        return armors.find(a=>a.code===code)||armors.find(a=>a.nom===item.name)||null;
      }
      if(item?.itemType==="potion") return potions.row(item);
      return statGear[item?.itemType]?.get(item?.name)||null;
    }

    function tierMultiplier(tier){
      const t=Number(tier)||1,value=constant(`economy.item_value.tier_${t}_multiplier`);
      return Number.isFinite(value)?value:(TIER_FALLBACK[t]||1);
    }

    function manualValue(item){
      const known=spellCodes.has(item?.spellCode)||spells.some(s=>"Manuel : "+s.nom===item?.name);
      const value=constant("economy.manual_value");
      return known&&Number.isFinite(value)?value:null;
    }

    // Prix de base de l'objet, ou null s'il n'a pas de modèle connu (casques à venir, objets de quête…).
    function basePrice(item){
      if(item?.itemType==="manual") return manualValue(item);
      const price=Number(template(item)?.prix_base);
      return Number.isFinite(price)?price:null;
    }

    // Les emplacements de gemme (item.gemSlots, gems.js) : × 1,2 chacun.
    function gemMultiplier(item){
      const n=Math.max(0,Math.floor(Number(item?.gemSlots)||0)),factor=constant("gems.slots.value_factor");
      return Math.pow(Number.isFinite(factor)?factor:1.2,n);
    }

    function mountValue(item){
      const upkeep=Number(mounts.get(item?.mountCode)?.entretien),per=constant("economy.mount_value_per_upkeep");
      return Number.isFinite(upkeep)&&Number.isFinite(per)?Math.round(upkeep*per):null;
    }
    // Valeur en pièces d'or, ou null si l'objet n'a pas de prix de base.
    function value(item){
      if(item?.itemType==="manual") return manualValue(item);
      if(item?.itemType==="mount") return mountValue(item);
      const base=basePrice(item);
      if(base===null) return null;
      const potion=item?.itemType==="potion"?potions.row(item):null;
      const tier=potion&&!potions.tiered(potion)?1:tierMultiplier(potion?potions.tierOf(item,potion):item.tier);
      return Math.round(base*tier*gemMultiplier(item));
    }

    return {value,basePrice,tierMultiplier,gemMultiplier};
  }

  return {createItemValues};
});
