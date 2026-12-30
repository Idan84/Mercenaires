"use strict";

// Le style de combat de la fiche (onglet Compétences ; Idan, 2026-12-20 ; doc 03, « Fiche : onglet Compétences, le style
// de combat ») : sa nature, pas son équipement (« Ici, c'est sa nature »). Chaque matin, le domaine est recalculé comme à
// la naissance (doc 02 : chooseDomain du générateur), « ça n'a d'impact que dans l'onglet compétences ». Trois branches :
// - Magicien : un sort qui compte (réussite au-dessus du seuil, assez de mana pour le lancer une fois ; sinon, pas mage :
//   le meilleur score suivant) ; son école, la plus haute parmi celles où il a un sort qui compte (à égalité, le plus de
//   sorts) ; mage de contact s'il a un sort de contact ; son arme : au contact, sa meilleure arme de mêlée (arme +
//   catégorie), les armes magiques à 130 % ; à distance, deux bâtons courts, ou le bâton long si sa Réserve tient 8 sorts.
// - Tireur : sa meilleure arme de tir (arme + catégorie), pistolet compris.
// - Guerrier : son style, sa valeur de style la plus haute (Combat à deux armes, à deux mains, à une main, Boucliers) ;
//   son arme, la meilleure pour ce style (deux armes : la main secondaire, sa meilleure arme légère, sinon la dague).
// L'armure, parmi celles qu'il sait porter : la meilleure mesure contre les vrais ennemis du jeu (normal, vétéran, élite ;
// enemy-archetypes.json), au niveau 1, sans tier (ni bonus ni malus de tier) : le mage, la réussite de ses sorts ÷ les dégâts qu'il prend ;
// le tireur, ses dégâts ÷ ceux qu'il prend, Discrétion comprise (caché, il ne prend rien et tire dans le dos) ; le
// guerrier, ses dégâts ÷ ceux qu'il prend au contact (le bouclier bloque, le saï pare).
// Module pur (portage Unreal) : le moteur de combat, la magie, le profil (game-core/mercenary-profile.js : strike,
// setDamage, perTurn) et les missions (applyArchetype) viennent de l'appelant.
(function(root,factory){
  // Les armes, leurs catégories et les styles de combat (martial.js).
  const martial=typeof module!=="undefined"&&module.exports?require("./martial.js"):root.MercenairesMartial;
  const api=factory(martial);
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.MercenairesCombatStyle=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(Martial){
  // Les constantes de formula-constants.json (reference-tables.js).
  const Tables=globalThis.MercenairesTables||require("./reference-tables.js");
  const rows=data=>Array.isArray(data)?data:(data?.rows||[]);
  const mean=values=>values.length?values.reduce((s,x)=>s+x,0)/values.length:0;
  const LEVELS=["normal","vétéran","d’élite"];
  const RANGED=new Set(["Armes de tir","Armes à feu"]);
  const NOT_MELEE=new Set(["Armes de tir","Armes à feu","Boucliers","Armes naturelles"]);
  const STYLES=[["deux_armes","Combat à deux armes"],["deux_mains","Combat à deux mains"],["bouclier","Boucliers"],["une_main","Combat à une main"]];
  // Les écoles qui servent du Charisme (il tient ses invocations et renforce ses morts relevés, doc 12) : le fouet est leur
  // arme magique.
  const CHARISMA_SCHOOLS=new Set(["Invocation","Nécromancie"]);
  // Un sort de contact : une attaque à portée 1 (un ennemi, une case), ou un renfort de son arme (doc 03).
  const CONTACT_EFFECTS=new Set(["arme_elementaire","aura_de_feu"]);

  function createCombatStyleRules({reference,engine,magic,profile,missions,ports,chooseDomain}={}){
    const constant=Tables.constants(reference);
    const K={boost:constant("fiche.style.magic_weapon_boost",1.3),longStaff:constant("fiche.style.long_staff_casts",8),
      turns:constant("fiche.style.fight_turns",15),observers:constant("fiche.style.observers",5),
      minChance:constant("fiche.style.spell_min_chance",50)};
    const weaponRows=new Map(rows(reference?.weapons).map(w=>[w.nom,w]));
    const armors=rows(reference?.baseArmors);
    // Les armes et leur catégorie (martial.js).
    const arms=Martial.createMartial(reference);
    const weaponsIn=test=>arms.weapons().filter(name=>test(arms.familyOf(name))&&weaponRows.has(name));
    const gripOf=name=>weaponRows.get(name)?.prise||null;
    const meleeWeapons=weaponsIn(family=>!NOT_MELEE.has(family));
    const rangedWeapons=weaponsIn(family=>RANGED.has(family));
    const shields=weaponsIn(family=>family==="Boucliers");
    const oneHand=name=>["1 main","Au choix"].includes(gripOf(name));
    const twoHand=name=>["2 mains","Au choix"].includes(gripOf(name));
    // Arme légère : malus de vitesse de base de 8 au plus (doc 05, « Main secondaire »).
    const light=name=>{ const m=Number(weaponRows.get(name)?.malus_vitesse_arme_base); return Number.isFinite(m)&&m<=8; };

    // Sa valeur à la fiche : arme + catégorie (doc 03, « la valeur des armes »), sans objet.
    const martial=(c,name)=>Number(c?.skills?.martial?.[name])||0;
    const value=(c,name)=>arms.weaponValue(name,n=>martial(c,n));
    const bestOf=(c,list,weight=()=>1)=>list.map(name=>({name,score:value(c,name)*weight(name),raw:value(c,name)}))
      .sort((a,b)=>b.score-a.score||b.raw-a.raw||a.name.localeCompare(b.name,"fr"))[0]||null;

    // Un mercenaire équipé pour l'essai : ses objets retirés (sa nature), le kit donné au niveau 1, sans tier (item-rules.js :
    // ni bonus ni malus de tier).
    function kit(c,{main=null,off=null,armor="Vêtements",twoHands=false}={}){
      const items=[],slots={};
      const add=(id,name,itemType,slot)=>{ items.push({id,name,itemType,slot,owner:c?.id??null}); slots[slot]=id; };
      if(main) add("style-main",main,"weapon","weapon_set_1_main");
      if(off) add("style-off",off,"weapon","weapon_set_1_off");
      if(armor) add("style-armor",armor,"armor","armor");
      return {character:{...c,items,equipment:{...(c?.equipment||{}),slots}},activeSet:1,twoHandGrip:twoHands};
    }
    const bare=c=>kit(c,{armor:null});

    // Les armures qu'il sait porter (game-core/armor-ports.js), Vêtements compris.
    const wearable=c=>armors.filter(a=>{
      const need=ports?.CLASSES?.indexOf(a.type_armure)??-1;
      return need<0||(ports?.portLevel?.(c)||0)>=need+1;
    });

    // Les ennemis de mesure : les fiches normal, vétéran et élite armées (pas les armes naturelles), une fois.
    let refs=null;
    function opponents(){
      if(refs) return refs;
      refs=[];
      for(const arch of rows(reference?.enemyArchetypes)){
        if(!LEVELS.includes(arch.niveau)||arch.attaque||!(arch.armes||[]).length) continue;
        try{
          const base={id:"style-"+arch.code,name:arch.nom,stats:{},resistances:{},skills:{martial:{},magic:{},social:{}},
            equipment:{slots:{}},spells:[]};
          const character=missions.applyArchetype(base,arch,{idPrefix:"style-"+arch.code,name:arch.nom});
          const unit={character,activeSet:1};
          const weapon=engine.weaponTemplate(engine.activeWeaponItem(unit));
          if(!weapon) continue;
          refs.push({unit,ranged:engine.isRangedWeapon(weapon)});
        }catch{ /* une fiche qu'on ne sait pas monter : sans elle */ }
      }
      return refs;
    }
    const midRange=unit=>Math.max(1,Math.round((Number(engine.weaponRange(unit).max)||2)/2));
    // Les dégâts qu'il prend par attaque (toucher × dégâts), au contact ou au tir.
    function taken(unit,ranged){
      const list=opponents().filter(o=>o.ranged===ranged);
      return mean(list.map(o=>profile.strike(o.unit,unit,ranged?"ranged":"melee",ranged?midRange(o.unit):1).damage));
    }

    // ---- Le domaine, comme à la naissance ----
    // Un sort qui compte : il le réussit au-dessus du seuil, sans objet, et sa Réserve le lance au moins une fois.
    function countingSpells(c){
      const unit=bare(c);
      return (c?.spells||[]).map(s=>magic.spell(s.code)).filter(Boolean).filter(s=>
        magic.castChance(unit,s.code).p>K.minChance&&magic.manaMax(unit)>=magic.manaCost(unit,s.code));
    }
    function domainOf(c){
      const choice=chooseDomain(c);
      if(choice.code!=="magic"||countingSpells(c).length) return choice.code;
      const s=choice.profile?.scores||{};
      return (Number(s.ranged)||0)>(Number(s.melee)||0)?"ranged":"melee";
    }

    // ---- L'armure : la meilleure mesure parmi celles qu'il sait porter ----
    // ideale : la meilleure de toutes, s'il ne sait pas la porter et qu'elle est d'un autre type (le conseil de l'onglet
    // Compétences, Idan, 2026-12-20 : « Il serait meilleur en armure lourde s'il l'apprenait »).
    function bestArmor(c,measure){
      const scores=new Map(),of=a=>{ if(!scores.has(a.nom)) scores.set(a.nom,measure(a.nom));return scores.get(a.nom); };
      const pick=list=>list.map(a=>({armor:a,score:of(a)})).filter(x=>Number.isFinite(x.score)).sort((a,b)=>b.score-a.score)[0]||null;
      const best=pick(wearable(c))||{armor:armors.find(a=>a.type_armure==="Vêtement")};
      const out={nom:best.armor?.nom||"Vêtements",type:best.armor?.type_armure||"Vêtement"};
      const top=pick(armors);
      if(top&&top.armor.type_armure!==out.type&&!wearable(c).includes(top.armor)&&!(top.score<=best.score))
        out.ideale={nom:top.armor.nom,type:top.armor.type_armure};
      return out;
    }

    // ---- Magicien ----
    function mage(c){
      const spells=countingSpells(c);
      const bySchool=new Map();
      for(const s of spells) bySchool.set(s.ecole,(bySchool.get(s.ecole)||0)+1);
      const school=[...bySchool.keys()].sort((a,b)=>(Number(c.skills?.magic?.[b])||0)-(Number(c.skills?.magic?.[a])||0)
        ||bySchool.get(b)-bySchool.get(a)||a.localeCompare(b,"fr"))[0]||null;
      const contact=spells.some(s=>CONTACT_EFFECTS.has(s.effet)||(["ennemi","case"].includes(s.cible)&&Number(s.portee_base)<=1));
      const magical=name=>{
        const bonus=weaponRows.get(name)?.bonus_caracteristique;
        return bonus===school||bonus==="Puissance magique"||bonus==="Réserve de mana"||(bonus==="Charisme"&&CHARISMA_SCHOOLS.has(school));
      };
      let arme;
      if(contact){
        arme=[bestOf(c,meleeWeapons,name=>magical(name)?K.boost:1)?.name].filter(Boolean);
      }else{
        const unit=bare(c),cost=mean(spells.map(s=>magic.manaCost(unit,s.code)));
        arme=cost>0&&magic.manaMax(unit)/cost>=K.longStaff?["Bâton long"]:["Bâton court","Bâton court"];
      }
      const armure=bestArmor(c,armor=>{
        const unit=kit(c,{armor});
        const success=mean(spells.map(s=>magic.castChance(unit,s.code).p));
        return success/Math.max(1e-6,taken(unit,!contact));
      });
      return {branche:"magie",ecole:school,contact,arme,armure};
    }

    // ---- Tireur ----
    function shooter(c){
      const weapon=bestOf(c,rangedWeapons)?.name||null;
      const all=opponents(),T=K.turns,N=K.observers;
      const armure=bestArmor(c,armor=>{
        const unit=kit(c,{main:weapon,armor}),dist=midRange(unit);
        const done=mean(all.map(o=>profile.setDamage(unit.character,1,true,o.unit)||0));
        const back=mean(all.map(o=>profile.strike(unit,o.unit,"ranged",dist,{backstab:true}).damage));
        const hit=taken(unit,true);
        // Caché : au début de chaque tour, N ennemis tentent de le repérer ; h, la part des tours où il reste caché.
        const stay=Math.pow(1-mean(all.map(o=>engine.detectionChance(o.unit,unit,dist)/100)),N);
        let h=0,s=1;
        for(let t=0;t<T;t++){ s*=stay; h+=s; }
        h/=T;
        return (h*back+(1-h)*done)/Math.max(1e-6,(1-h)*hit);
      });
      return {branche:"tir",arme:weapon?[weapon]:[],armure};
    }

    // ---- Guerrier ----
    function fighter(c){
      const style=STYLES.map(([key,skill])=>({key,v:martial(c,skill)})).sort((a,b)=>b.v-a.v)[0].key;
      const main1=bestOf(c,meleeWeapons.filter(oneHand))?.name||"Dague";
      const offhand=(()=>{ const b=bestOf(c,meleeWeapons.filter(n=>oneHand(n)&&light(n))); return b&&b.raw>1?b.name:"Dague"; })();
      const kitOf={
        deux_armes:{main:main1,off:offhand},
        deux_mains:{main:bestOf(c,meleeWeapons.filter(twoHand))?.name||main1,twoHands:true},
        bouclier:{main:main1,off:bestOf(c,shields)?.name||"Rondache"},
        une_main:{main:main1}
      }[style];
      const all=opponents();
      const armure=bestArmor(c,armor=>{
        const unit=kit(c,{...kitOf,armor});
        const dual=engine.isDualWielding(unit);
        const done=mean(all.map(o=>dual?(profile.setDamage(unit.character,1,false,o.unit)||0):profile.perTurn(unit,o.unit,"melee",1)));
        const block=(Number(engine.blockChance(unit))||0)/100,parry=Math.min(100,Number(engine.parryChance(unit,"melee"))||0)/100;
        return done/Math.max(1e-6,taken(unit,false)*(1-block)*(1-parry));
      });
      return {branche:"guerrier",style,arme:[kitOf.main,kitOf.off].filter(Boolean),armure};
    }

    // Son style du jour : {branche, ecole?, contact?, style?, arme: [noms], armure: {nom, type, ideale?: {nom, type}}}.
    function styleOf(c){
      if(!c?.stats||!c?.skills) return null;
      const domain=domainOf(c);
      return domain==="magic"?mage(c):domain==="ranged"?shooter(c):fighter(c);
    }

    return {styleOf,domainOf,countingSpells,opponents,constants:K,STYLES};
  }

  return {createCombatStyleRules};
});
