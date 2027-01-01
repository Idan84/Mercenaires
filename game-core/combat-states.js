"use strict";

// Les états d'un combattant, pour les pictos au-dessus de son socle (vue ISO ; Chatty, assets-src/Pions/etats/ ; tableau
// validé par Idan, 2026-12-29 : « Valider le tableau »). Les états, leur famille, leur picto et l'ordre :
// data/reference/combat-states.json. Ici, ce qui allume chaque état, d'après l'unité de combat.
// - Compter les effets actifs distincts (Chatty) : le malus et le bonus portent leur nombre (la pastille de 2 à 9) et la
//   liste de leurs sorts (le détail au survol) ; un effet qui a son propre picto (l'arme enchantée, la régénération) ne
//   compte pas une seconde fois dans le bonus. Un bonus de caractéristique négatif est un malus (la Nuée d'insectes) ;
//   la Frénésie compte une fois, dans le malus, et pas son bonus de Force.
// - Ce que l'unité seule ne dit pas, l'écran le donne (probes) : vole-t-il, est-ce un mort-vivant, est-il encerclé,
//   essoufflé, régénère-t-il naturellement, tel sort est-il un malus.
// - Une ligne peut avoir sa propre couleur (chaque poison, la couleur du sien) ; sinon, celle de sa famille.
// - Quatre pictos au plus (max_par_pion), dans l'ordre des familles puis des lignes de la table ; le reste au survol.
(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.MercenairesCombatStates=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  function createCombatStateRules({reference}={}){
    const data=reference?.combatStates||{};
    const families=new Map((data.familles||[]).map((f,i)=>[f.code,{...f,order:i}]));
    const rows=(data.rows||[]).map((r,i)=>({...r,order:i}));
    const MAX=Number(data.max_par_pion)||4;
    const count=list=>list.filter(Boolean).length;
    const POISON="empoisonne_";

    const yes=(f,unit)=>{ try{ return Boolean(f?.(unit)); }catch{ return false; } };
    // Les effets distincts du malus et du bonus : leurs codes de sort.
    function effects(unit,probes={}){
      const isMalus=(code,fx)=>Number(fx?.value)<0||yes(()=>probes.isMalus?.(code));
      const buffs=Object.entries(unit?.statBuffs||{}).filter(([code])=>code!==unit?.frenzy?.code);
      const distinct=list=>[...new Set(list.filter(Boolean))];
      return {
        malus:distinct([unit?.statMalus&&(unit.statMalus.code||"statMalus"),unit?.mindFog&&(unit.mindFog.code||"mindFog"),
          unit?.frenzy&&(unit.frenzy.code||"frenzy"),...buffs.filter(([code,fx])=>isMalus(code,fx)).map(([code])=>code)]),
        bonus:distinct([...buffs.filter(([code,fx])=>!isMalus(code,fx)).map(([code])=>code),
          ...Object.values(unit?.elementalBonus||{}).map(b=>b?.code),
          // Potions de résistance et de peau de pierre (mission.js, resistanceFloor).
          ...Object.values(unit?.resistanceFloor||{}).map(b=>b?.code&&"potion:"+b.code)])
      };
    }
    // Combien d'effets de chaque sorte porte l'unité (0 : éteint).
    function counts(unit,probes={}){
      const fx=effects(unit,probes),regenerates=yes(probes.naturalRegeneration,unit);
      return {
        // Un état par poison (empoisonne_<code>, Idan, 2027-01-01) : les trois se cumulent.
        ...Object.fromEntries(rows.filter(r=>r.code.startsWith(POISON))
          .map(r=>[r.code,count([unit?.poisoned?.[r.code.slice(POISON.length)]])])),
        endormi:count([unit?.asleep]),
        incapable:count([unit?.paralyzed||unit?.frozen]),
        immobilise:count([unit?.pinned]),
        // La brûlure ne compte que pour qui régénère : elle lui coupe sa régénération au tour suivant.
        en_feu:count([regenerates&&unit?.burned]),
        malus:fx.malus.length,
        sentinelle:count([unit?.sentinel]),
        encercle:count([yes(probes.encircled,unit)]),
        a_terre:count([unit?.prone]),
        en_fuite:count([unit?.fleeing]),
        fatigue:count([unit?.fatigued||yes(probes.winded,unit)]),
        bonus:fx.bonus.length,
        regeneration:count([unit?.regeneration||regenerates]),
        arme_enchantee:count([unit?.weaponEnchant||unit?.weaponPoison]),
        volant:count([yes(probes.flies,unit)]),
        mort_vivant:count([yes(probes.undead,unit)]),
        cache:count([unit?.camouflaged]),
        invocation:count([unit?.summon])
      };
    }
    // Les états allumés, dans l'ordre de la table : { code, nom, famille, couleur, picto, nombre, effets } (effets : les
    // codes des sorts du malus ou du bonus).
    function statesOf(unit,probes={}){
      if(!unit||unit.alive===false) return [];
      const n=counts(unit,probes),fx=effects(unit,probes);
      return rows.filter(r=>n[r.code]>0).map(r=>{
        const f=families.get(r.famille)||{order:families.size};
        return {code:r.code,nom:r.nom,famille:r.famille,couleur:r.couleur||f.couleur||"#FFFFFF",picto:r.picto,nombre:n[r.code],
          effets:fx[r.code]||[],rank:f.order*1000+r.order};
      }).sort((a,b)=>a.rank-b.rank).map(({rank,...s})=>s);
    }
    // Ceux qui ont une place sur le pion (quatre au plus).
    const shown=(states,max=MAX)=>states.slice(0,max);
    // Le chiffre de la pastille (Chatty, INTEGRATION.md) : rien à un, de 2 à 9 ; au-delà, 9 (Idan, 2026-12-29 :
    // « Garder 9 »), la liste exacte au survol.
    const badge=nombre=>nombre>=2?Math.min(9,nombre):null;
    return {MAX,counts,effects,statesOf,shown,badge};
  }
  return {createCombatStateRules};
});
