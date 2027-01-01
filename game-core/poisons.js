"use strict";

// Les poisons (Idan, 2027-01-01, tableau « Gemmes magiques », onglet Poisons) : les règles communes, sans combat ni
// écran (le moteur, l'IA et les écrans les lisent).
// - Trois couleurs (poisons.json) : Paralysant jaune (Vitesse), Démanaïsant bleu (Puissance magique), Affaiblissant
//   vert (Force) ; perte 30 / 50 / 75 / 100 % selon le tier, pendant 3 tours (combat.poison.turns).
// - Le venin (combat.poison.venom_tier_1 à t4) : 5 / 8 / 12 / 15 % des PV max au début de chaque activation ; « Un seul
//   venin » : celui de la plus forte couleur encore active (Idan : « Suit les couleurs »).
// - Effet réel = effet × (1 − protection) ; protection = Constitution / 2 + Résistance au poison, de 0 à 95 % (Idan :
//   « je voudrais non pas une résistance, mais un affaiblissement de l'empoisonnement »).
// - Les couleurs différentes s'ajoutent ; la même couleur garde le plus fort et relance ses 3 tours (Idan : « Le plus
//   fort reste »). Purge retire tout.
// - Les sources : un tier (fiole, sarbacane), un palier (Crachat de venin, Papillon vénéneux), ou un facteur (Araignées
//   géantes : valeurs T1 × facteur de l'invocateur, plafonnées aux valeurs T4).
// L'état d'un empoisonné : {code: {tier, loss, venom, turns, source}} ; loss et venom en %, avant la protection ;
// source : qui l'a posé (l'identifiant de l'unité ; la mort par le venin lui revient).
(function(root,factory){
  const node=typeof module!=="undefined"&&module.exports;
  // Les colonnes par tier (item-rules.js) ; les constantes (reference-tables.js).
  const api=factory(node?require("./item-rules.js"):root.MercenairesItemRules,
    node?require("./reference-tables.js"):root.MercenairesTables);
  if(node) module.exports=api;
  root.MercenairesPoisons=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(ItemRules,Tables){
  const rows=table=>Array.isArray(table)?table:(table?.rows||[]);
  const TIERS=[1,2,3,4];
  const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

  function createPoisonRules({reference}={}){
    const constant=Tables.constants(reference);
    const list=rows(reference?.poisons);
    const byCode=new Map(list.map(r=>[r.code,r]));
    const TURNS=constant("combat.poison.turns",3);
    const SHARE=constant("combat.poison.resist_constitution_share",0.5);
    const MIN=constant("combat.poison.protection_min",0),MAX=constant("combat.poison.resist_max",95);
    const venomOf=tier=>constant("combat.poison.venom_tier_"+tier,0);
    const loss=(r,tier)=>Number(ItemRules.tierColumn(r,"perte",tier))||0;
    // Le tier d'une valeur selon ses paliers (le plus haut atteint ; T1 sous le premier).
    const stepTier=(value,prefix)=>[4,3,2].find(t=>Number(value)>=constant(prefix+t+"_min",Infinity))||1;

    const row=code=>byCode.get(code)||null;
    // Protection, en % : Constitution / 2 + Résistance au poison (équipement compris), de 0 à 95 %.
    function protection({constitution=0,resistance=0}={}){
      return clamp(SHARE*(Number(constitution)||0)+(Number(resistance)||0),MIN,MAX);
    }
    // Un poison d'un tier (fiole, sarbacane, crachat, papillon) : sa perte et son venin.
    function ofTier(code,tier){
      const r=row(code);
      if(!r) return null;
      const t=TIERS.includes(Number(tier))?Number(tier):1;
      return {code,tier:t,loss:loss(r,t),venom:venomOf(t),turns:TURNS};
    }
    // Un poison d'araignée géante : les valeurs T1 × le facteur de l'invocateur, plafonnées aux valeurs T4.
    function ofFactor(code,factor){
      const r=row(code);
      if(!r) return null;
      const f=Math.max(0,Number(factor)||0);
      return {code,tier:null,loss:Math.min(loss(r,4),loss(r,1)*f),venom:Math.min(venomOf(4),venomOf(1)*f),turns:TURNS};
    }
    // Empoisonner : une autre couleur s'ajoute ; la même garde le plus fort et relance ses tours. Rend un nouvel état.
    function afflict(state,poison){
      const next={...(state||{})};
      if(!poison||!row(poison.code)) return next;
      const current=next[poison.code];
      const stronger=current&&(current.loss>poison.loss||current.loss===poison.loss&&current.venom>=poison.venom);
      const keep=stronger?current:poison;
      next[poison.code]={tier:keep.tier,loss:keep.loss,venom:keep.venom,turns:TURNS,
        ...(keep.source!=null?{source:keep.source}:{})};
      return next;
    }
    const active=state=>Object.entries(state||{}).filter(([code,fx])=>row(code)&&fx&&fx.turns>=0);
    // La part perdue d'une caractéristique (0 à 1), protection comprise : les couleurs qui la visent s'ajoutent.
    function statLoss(state,stat,protectionValue=0){
      const kept=1-clamp(Number(protectionValue)||0,0,100)/100;
      const lost=active(state).filter(([code])=>row(code).caracteristique===stat)
        .reduce((sum,[,fx])=>sum+fx.loss,0);
      return clamp(lost*kept/100,0,1);
    }
    // Le venin de ce tour, en % des PV max avant la protection : celui de la plus forte couleur active.
    function venom(state){ return active(state).reduce((best,[,fx])=>Math.max(best,Number(fx.venom)||0),0); }
    // Les PV que le venin retire : PV max × venin × (1 − protection), arrondi.
    function venomDamage(venomValue,maxHp,protectionValue=0){
      const kept=1-clamp(Number(protectionValue)||0,0,100)/100;
      return Math.max(0,Math.round((Number(maxHp)||0)*(Number(venomValue)||0)/100*kept));
    }
    // Début d'une activation de l'empoisonné : les couleurs déjà à 0 tour s'en vont ; les autres portent le venin du
    // tour (le plus fort) et perdent un tour. Une couleur posée pour 3 tours agit donc pendant 3 activations.
    function tick(state){
      const next={},expired=[];
      let venomValue=0,source=null;
      for(const [code,fx] of Object.entries(state||{})){
        if(!row(code)||!fx||!(fx.turns>0)){ expired.push(code); continue; }
        if((Number(fx.venom)||0)>venomValue){ venomValue=Number(fx.venom)||0; source=fx.source??null; }
        next[code]={...fx,turns:fx.turns-1};
      }
      return {state:next,expired,venom:venomValue,source};
    }
    // Purge : retire tous les poisons, les trois couleurs et le venin.
    function purge(){ return {}; }
    // Les paliers : Crachat de venin (15 × 1D4 × facteur du mage), Papillon vénéneux (valeur Papillons du maître).
    const spitTier=value=>stepTier(value,"combat.poison.spit_tier_");
    const butterflyTier=value=>stepTier(value,"combat.poison.butterfly_tier_");
    // Le choix de l'IA : bleu contre un lanceur de sorts, vert contre un combattant au contact, jaune sinon.
    function aiChoice({caster=false,melee=false}={}){
      const pick=stat=>list.find(r=>r.caracteristique===stat)?.code;
      return (caster&&pick("Puissance magique"))||(melee&&pick("Force"))||pick("Vitesse")||list[0]?.code||null;
    }
    return {rows:list,row,TIERS,TURNS,protection,ofTier,ofFactor,afflict,statLoss,venom,venomDamage,tick,purge,
      spitTier,butterflyTier,aiChoice};
  }
  return {createPoisonRules};
});
