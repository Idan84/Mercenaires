"use strict";

// Les états d'un combattant, pour les pictos au-dessus de son socle (vue ISO ; Chatty, assets-src/Pions/etats/ ; tableau
// validé par Idan, 2026-12-29 : « Valider le tableau »). Les états, leur famille, leur picto et l'ordre :
// data/reference/combat-states.json. Ici, ce qui allume chaque état, d'après l'unité de combat.
// - Compter les effets actifs distincts (Chatty) : le malus et le bonus portent leur nombre ; un effet qui a son propre
//   picto (l'arme enchantée, la régénération) ne compte pas une seconde fois dans le bonus.
// - Ce que l'unité seule ne dit pas, l'écran le donne (probes) : vole-t-il, est-ce un mort-vivant, est-il encerclé,
//   essoufflé, régénère-t-il naturellement, tel sort est-il un malus.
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

    // Combien d'effets de chaque sorte porte l'unité (0 : éteint).
    function counts(unit,probes={}){
      const yes=f=>{ try{ return Boolean(f?.(unit)); }catch{ return false; } };
      const buffs=Object.keys(unit?.statBuffs||{});
      const isMalus=code=>yes(()=>probes.isMalus?.(code));
      const shields=new Set(Object.values(unit?.elementalBonus||{}).map(b=>b?.code).filter(Boolean));
      const regenerates=yes(probes.naturalRegeneration);
      return {
        empoisonne:count([unit?.poisoned]),
        endormi:count([unit?.asleep]),
        incapable:count([unit?.paralyzed||unit?.frozen]),
        immobilise:count([unit?.pinned]),
        // La brûlure ne compte que pour qui régénère : elle lui coupe sa régénération au tour suivant.
        en_feu:count([regenerates&&unit?.burned]),
        malus:count([unit?.statMalus,unit?.mindFog,unit?.frenzy,...buffs.filter(isMalus)]),
        sentinelle:count([unit?.sentinel]),
        encercle:count([yes(probes.encircled)]),
        a_terre:count([unit?.prone]),
        en_fuite:count([unit?.fleeing]),
        fatigue:count([unit?.fatigued||yes(probes.winded)]),
        bonus:buffs.filter(code=>!isMalus(code)).length+shields.size,
        regeneration:count([unit?.regeneration||regenerates]),
        arme_enchantee:count([unit?.weaponEnchant||unit?.weaponPoison]),
        volant:count([yes(probes.flies)]),
        mort_vivant:count([yes(probes.undead)]),
        cache:count([unit?.camouflaged]),
        invocation:count([unit?.summon])
      };
    }
    // Les états allumés, dans l'ordre de la table : { code, nom, famille, couleur, picto, nombre }.
    function statesOf(unit,probes={}){
      if(!unit||unit.alive===false) return [];
      const n=counts(unit,probes);
      return rows.filter(r=>n[r.code]>0).map(r=>{
        const f=families.get(r.famille)||{order:families.size};
        return {code:r.code,nom:r.nom,famille:r.famille,couleur:f.couleur||"#FFFFFF",picto:r.picto,nombre:n[r.code],rank:f.order*1000+r.order};
      }).sort((a,b)=>a.rank-b.rank).map(({rank,...s})=>s);
    }
    // Ceux qui ont une place sur le pion (quatre au plus).
    const shown=(states,max=MAX)=>states.slice(0,max);
    return {MAX,counts,statesOf,shown};
  }
  return {createCombatStateRules};
});
