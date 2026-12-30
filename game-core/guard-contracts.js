"use strict";

// Contrats de garde du corps (Idan, 2026-12-30 : « On va brancher des missions de garde du corps via le cercle des fines
// lames ») : un client du village demande un garde du corps ; on y affecte un mercenaire qui remplit ses prérequis,
// pour une durée indéterminée. Module pur : campaign.js lui donne l'état et ce qu'il faut lire du camp.
// - L'offre : chaque matin, si le Cercle des Fines Lames est bâti, P = 0,1 + niveau du Cercle ÷ 100 + niveau du Village
//   ÷ 100 + (Dextérité + étoiles du Maître des lames) ÷ 1000 (guard.offer.*) ; sans Maître, sa part vaut 0. Elle ne
//   vaut que ce jour-là (« Aujourd'hui ou c'est trop tard ») et arrive en notification.
// - Son niveau : tiré entre ⌈étoiles du Maître ÷ 2⌉ − 3 et ⌈étoiles du Maître ÷ 2⌉ + 3, chaque valeur avec la même
//   chance, puis ramené entre 1 et le niveau du Cercle (10 au plus ; guard.level.*).
// - Son montant, par jour : 20 × 1,5^niveau × 1D3 (guard.amount.*), le dé tiré à l'arrivée, arrondi à l'unité.
// - Ses prérequis (la table d'Idan, à venir : reference.guardContractRequirements) : une valeur (caractéristique ou
//   compétence, lue sur la fiche avec l'équipement, sans les effets temporaires), l'identité (sexe, peuple, culture,
//   origine) ou un oui/non (porte une armure lourde, connaît un sort de soin). Leurs tags choisissent le texte et
//   l'image (Chatty, à venir : reference.guardContractTexts).
// - Le mercenaire affecté : la compagnie touche le montant chaque matin ; lui garde son salaire et gagne de la
//   réputation (guard.daily.reputation). On le retire quand on veut : le contrat est perdu ; de même s'il ne remplit
//   plus un prérequis (l'écran prévient avant un changement d'équipement).
(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.MercenairesGuardContracts=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  // Les constantes de formula-constants.json (reference-tables.js) et les tirages communs (random.js).
  const Tables=globalThis.MercenairesTables||require("./reference-tables.js");
  const Random=globalThis.MercenairesRandom||require("./random.js");
  const rows=data=>Array.isArray(data)?data:(data?.rows||[]);
  // Un tag : la clé ou la valeur d'un prérequis, en minuscules, sans accents ni espaces (« Magie de la vie » →
  // « magie-de-la-vie »).
  const slug=text=>String(text||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim()
    .replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");

  // Ce que l'identité regarde sur le mercenaire (sexe : « homme » ou « femme »).
  const IDENTITY={sexe:"sex",peuple:"people",culture:"culture",origine:"origin"};

  // camp : { statOf(m, nom) → la valeur de la fiche avec l'équipement ; armorClassOf(m) → « Légère », « Intermédiaire »,
  //          « Lourde » ou null ; knowsSpellTag(m, tag) → connaît-il un sort de ce tag (spells.json, tags) }.
  function createGuardContractRules({reference,random=Math.random,camp={}}={}){
    const k=code=>Tables.constant(reference,code,NaN);
    const C={
      base:k("guard.offer.base"),circleDivisor:k("guard.offer.circle_divisor"),villageDivisor:k("guard.offer.village_divisor"),
      masterDivisor:k("guard.offer.master_divisor"),spread:k("guard.level.spread"),maxLevel:k("guard.level.max"),
      amountBase:k("guard.amount.base"),amountGrowth:k("guard.amount.growth"),amountDie:k("guard.amount.die"),
      reputation:k("guard.daily.reputation")
    };
    // Les oui/non (Idan, 2026-12-30 : « Je veux qu'il porte une armure lourde. Je veux qu'il sache lancer des sorts de
    // soin ») : clé → la question posée au camp. Les autres viendront avec la table des prérequis.
    const YES_NO={
      armure_lourde:m=>camp.armorClassOf?.(m)==="Lourde",
      sort_soin:m=>Boolean(camp.knowsSpellTag?.(m,"role/soin"))
    };

    // La chance qu'un client se présente ce matin : 0 sans Cercle. master : {dexterity, stars} ou null.
    function offerChance({circle=0,village=0,master=null}={}){
      if(!(Number(circle)>0)) return 0;
      const masterPart=master?(Number(master.dexterity)||0)+(Number(master.stars)||0):0;
      return C.base+Number(circle)/C.circleDivisor+(Number(village)||0)/C.villageDivisor+masterPart/C.masterDivisor;
    }
    // Le niveau du contrat : 0 sans Cercle.
    function rollLevel({circle=0,masterStars=0}={}){
      const cap=Math.min(C.maxLevel,Number(circle)||0);
      if(cap<1) return 0;
      const center=Math.ceil((Number(masterStars)||0)/2);
      const level=center-C.spread+Math.floor(random()*(2*C.spread+1));
      return Math.max(1,Math.min(cap,level));
    }
    // Le montant d'une journée pour un niveau et un dé.
    function amount(level,die){ return Math.round(C.amountBase*Math.pow(C.amountGrowth,level)*die); }

    // Un prérequis est-il rempli : {type:"valeur", cle, min} ; {type:"identite", cle, valeur} ; {type:"oui_non", cle}.
    function meetsOne(req,m){
      if(!req||!m) return false;
      if(req.type==="valeur") return (Number(camp.statOf?.(m,req.cle))||0)>=Number(req.min);
      if(req.type==="identite"){
        const field=IDENTITY[req.cle];
        return Boolean(field)&&slug(m[field])===slug(req.valeur);
      }
      if(req.type==="oui_non") return Boolean(YES_NO[req.cle]?.(m));
      return false;
    }
    // Tous ses prérequis : {ok, missing : les prérequis qu'il ne remplit pas}.
    function meets(contract,m){
      const missing=(contract?.requirements||[]).filter(req=>!meetsOne(req,m));
      return {ok:Boolean(m)&&missing.length===0,missing};
    }
    // Les tags d'un contrat : un par prérequis (la clé d'une valeur ou d'un oui/non, la valeur d'une identité).
    function tagsOf(requirements){
      return [...new Set((requirements||[]).map(req=>slug(req.type==="identite"?req.valeur:req.cle)).filter(Boolean))];
    }
    // Le texte et l'image : parmi ceux dont tous les tags sont dans le contrat, l'un de ceux qui en ont le plus ; null
    // sans texte qui convienne (l'écran montre alors la case d'attente de l'image et rien d'autre).
    function pickText(tags){
      const have=new Set(tags||[]);
      const fits=rows(reference?.guardContractTexts).filter(row=>(row.tags||[]).length&&(row.tags||[]).every(t=>have.has(slug(t))));
      if(!fits.length) return null;
      const best=Math.max(...fits.map(row=>row.tags.length));
      const row=Random.pick(fits.filter(r=>r.tags.length===best),random);
      return {texte:row.texte||"",image:row.image||null,tags:row.tags};
    }
    // Les prérequis d'un niveau (format provisoire, en attendant la table d'Idan : une ligne = un jeu de prérequis pour
    // un niveau, tiré selon son poids) ; [] sans ligne pour ce niveau.
    function drawRequirements(level){
      const pool=rows(reference?.guardContractRequirements).filter(row=>Number(row.niveau)===level&&Random.weight(row.poids)>0);
      const row=pool.length?Random.weighted(pool,r=>Random.weight(r.poids),random):null;
      return row?(row.prerequis||[]).map(req=>({...req})):[];
    }
    // L'offre du matin, ou null (pas de client aujourd'hui). Sans prérequis pour ce niveau (la table d'Idan, à venir),
    // le contrat n'en a pas : n'importe qui peut le prendre (Idan, 2026-12-30 : « les prerequis pour choisir les
    // mercenaires : on les ajoutera apres »).
    function createOffer({day=1,circle=0,village=0,master=null}={}){
      const chance=offerChance({circle,village,master});
      if(!(chance>0)||random()>=chance) return null;
      const level=rollLevel({circle,masterStars:master?.stars});
      if(!level) return null;
      const requirements=drawRequirements(level);
      const die=Random.die(C.amountDie,random),tags=tagsOf(requirements);
      return {id:`guard-${day}-${Math.floor(random()*1e9).toString(36)}`,day,level,die,amount:amount(level,die),
        requirements,tags,text:pickText(tags)};
    }

    return {constants:C,YES_NO:Object.keys(YES_NO),IDENTITY:Object.keys(IDENTITY),offerChance,rollLevel,amount,meetsOne,meets,
      tagsOf,pickText,drawRequirements,createOffer,slug};
  }

  return {createGuardContractRules};
});
