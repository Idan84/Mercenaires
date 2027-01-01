"use strict";

// Potions et fioles (Idan, 2026-10-29 ; tiers du 2027-01-01, tableau « Gemmes magiques », onglet Potions) : les règles
// communes, lues par la carte d'objet, le combat, la fiche, le générateur et la valeur des objets.
// - Chaque potion existe en 4 tiers, un nom par tier (potions.json, nom_t1 à nom_t4 : « Petite », normale, « Grande »,
//   « Énorme » ; Idan : « oui », pour toutes). Le tier de l'objet (item.tier) décide ; son nom suit.
// - Effets (valeur_t1 à valeur_t4) : soins et mana 5 / 10 / 15 / 20 % du maximum ; Force, Dextérité, Perception,
//   Puissance magique + 30 / 60 / 120 / 250, Vitesse + 15 / 30 / 60 / 125, pendant 2 tours ; résistances au feu, au
//   froid, à la foudre et Peau de pierre (les trois physiques) montées à 25 / 50 / 75 / 100 pendant 1 tour, quelle que
//   soit l'armure (100 : immunité) ; téléportation à 3 / 5 / 8 / 12 cases (Idan : « sans ldv. Libre. Pas de restriction
//   et pas d'attaque d'opportunités »). Durées comptées comme un sort qu'on se lance soi-même.
// - Les trois fioles de poison (onglet Poisons) : paralysante, démanaïsante, affaiblissante, en 4 tiers ; cible : le
//   poison de poisons.json, posé au tier de la fiole sur l'arme active, tranchante ou perforante, pendant 3 tours.
// Textes : une seule façon de dire l'effet d'une potion, partout (carte, barre de combat, journal).
(function(root,factory){
  // Les colonnes par tier (item-rules.js).
  const api=factory(typeof module!=="undefined"&&module.exports?require("./item-rules.js"):root.MercenairesItemRules);
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.MercenairesPotions=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(ItemRules){
  const rows=data=>Array.isArray(data)?data:(data?.rows||[]);
  const TIERS=[1,2,3,4];
  const num=v=>v==null||v===""?null:Number(v);
  const PHYSICAL=["tranchant","perforant","contondant"];
  // L'élision « de / d’ » : celle du cœur (recruit-dialogue.js), lue au moment du texte.
  const of=word=>(globalThis.MercenairesRecruitDialogue||require("./recruit-dialogue.js")).de(word);
  const turnsText=n=>n+" tour"+(n>1?"s":"");

  function createPotionRules({reference}={}){
    const list=rows(reference?.potions);
    // Le nom d'une résistance sur la fiche (characteristics.json : « Résistance au feu », « Résistance à la foudre »…).
    const resistanceNames=rows(reference?.characteristics).map(c=>c.nom).filter(n=>/^Résistance /.test(n||""));
    const resistanceName=type=>resistanceNames.find(n=>n.endsWith(" "+type))||type;
    const byCode=new Map(list.map(r=>[r.code,r]));
    const byName=new Map();
    const column=(r,prefix,tier)=>ItemRules.tierColumn(r,prefix,tier);
    for(const r of list) for(const name of [r.nom,...TIERS.map(t=>column(r,"nom",t))]) if(name&&!byName.has(name)) byName.set(name,r);

    const tiered=r=>Boolean(r&&TIERS.every(t=>column(r,"nom",t)));
    // La ligne d'une potion : un objet (par son modèle, puis son nom), un nom (d'un tier ou de la famille) ou un code.
    function row(item){
      if(!item) return null;
      if(typeof item==="string") return byName.get(item)||byCode.get(item)||null;
      if(item.itemType&&item.itemType!=="potion") return null;
      return byCode.get(String(item.templateId||"").replace(/^potion:/,""))||byName.get(item.name)||null;
    }
    function tierOf(item,r=row(item)){
      if(!tiered(r)) return 1;
      const t=Math.round(Number(item?.tier)||0);
      return TIERS.includes(t)?t:1;
    }
    function nameOf(r,tier){ return tiered(r)?column(r,"nom",tier)||r.nom:r.nom; }
    // Ce que fait la potion de cet objet, à son tier.
    function effect(item){
      const r=row(item);
      if(!r) return null;
      const tier=tierOf(item,r);
      return {code:r.code,tier,tiered:tiered(r),name:nameOf(r,tier),effet:r.effet,
        value:tiered(r)?num(column(r,"valeur",tier)):null,turns:num(r.tours),
        stat:r.effet==="caracteristique"?r.cible:null,
        types:r.effet==="resistance"?String(r.cible||"").split(",").map(x=>x.trim()).filter(Boolean):[],
        poison:r.effet==="poison_arme"?r.cible||null:null,description:r.description||null};
    }
    // Les résistances d'une potion, dites comme le tableau d'Idan (« Tranchant, perforant et contondant »).
    function resistanceLabel(types){
      if(types.length===PHYSICAL.length&&PHYSICAL.every(t=>types.includes(t))) return "Tranchant, perforant et contondant";
      return types.map(resistanceName).join(", ");
    }
    // Le gain d'une potion de caractéristique : « +60 de Force ».
    function statText(fx){ return "+"+fx.value+" "+of(fx.stat); }
    // L'effet en quelques mots : « +10 % des PV max », « +60 de Force, 2 tours », « Résistance au feu à 50, 1 tour »…
    function text(fx){
      if(!fx) return "";
      if(fx.effet==="soin") return "+"+fx.value+" % des PV max";
      if(fx.effet==="mana") return "+"+fx.value+" % du mana max";
      if(fx.effet==="caracteristique") return statText(fx)+", "+turnsText(fx.turns);
      if(fx.effet==="resistance") return resistanceLabel(fx.types)+" à "+fx.value+(fx.value>=100?" (immunité)":"")
        +", "+turnsText(fx.turns);
      if(fx.effet==="teleportation") return "téléportation, "+fx.value+" cases";
      if(fx.effet==="poison_arme") return "arme empoisonnée "+turnsText(fx.turns);
      return "";
    }
    // Une potion tirée au hasard, pour une recrue (Idan, 2027-01-01 : « n'importe quelle potion t1 ou 2 pour une
    // recrue ») : les potions à tiers (pas les fioles de poison), à chances égales, T1 ou T2 à chances égales ; un seul
    // tirage pour les deux.
    function recruitPick(random=Math.random){
      const potions=list.filter(r=>tiered(r)&&r.effet!=="poison_arme");
      if(!potions.length) return null;
      const i=Math.min(potions.length*2-1,Math.floor(random()*potions.length*2));
      return {row:potions[Math.floor(i/2)],tier:i%2+1};
    }
    return {rows:list,row,tiered,tierOf,nameOf,effect,text,statText,resistanceLabel,recruitPick,TIERS};
  }

  return {createPotionRules};
});
