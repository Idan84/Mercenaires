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
// - Ses prérequis, des tags (Idan, 2026-12-30 ; requirement-tags.json) tirés selon son niveau (guard-contract-levels.json),
//   à chances égales (« Oui ») : le genre, un préjugé (peuple, origine, sang, alignement), des tags physiques, mentaux
//   et spéciaux ; un tag de valeur est validé à 25 × le niveau du contrat (guard.tag.per_level), lu sur la fiche avec
//   l'équipement, sans les effets temporaires. Le parchemin présente les tags séparément du récit
//   (guard-contract-texts.json, Chatty, une ou plusieurs variantes par combinaison ; niveaux 7 à 10 : le texte du
//   niveau 6 et une phrase par tag de plus, guard-contract-phrases.json).
// - Le mercenaire affecté : la compagnie touche le montant chaque matin ; lui garde son salaire et gagne, chaque matin
//   payé, +1 de réputation (guard.daily.reputation) et 10 XP (guard.daily.xp) dans un domaine tiré à chances égales :
//   ce que demandent les tags du contrat (la valeur d'un tag de seuil, Médecine, l'école d'un tag de sorts), sinon
//   Courage, Intimidation, Volonté ou Charisme (guard-contract-levels.json, colonne xp ; Idan, 2026-12-30). On le
//   retire quand on veut : le contrat est perdu ; de même s'il ne remplit plus un prérequis (l'écran prévient avant un
//   changement d'équipement).
(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.MercenairesGuardContracts=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  // Les constantes de formula-constants.json (reference-tables.js) et les tirages communs (random.js).
  const Tables=globalThis.MercenairesTables||require("./reference-tables.js");
  const Random=globalThis.MercenairesRandom||require("./random.js");
  // Le féminin, une seule source (recruit-dialogue.js, isFemale).
  const Words=globalThis.MercenairesRecruitDialogue||require("./recruit-dialogue.js");
  const rows=data=>Array.isArray(data)?data:(data?.rows||[]);
  // Un nom en minuscules, sans accents ni espaces (« Supremaciste_Homme-bête » → « supremaciste-homme-bete »).
  const slug=text=>String(text||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim()
    .replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
  // Les groupes d'Idan : Genre, Physique, Mental, Spécial ; toute autre famille de requirement-tags.json est un préjugé.
  const GROUPS=["Genre","Physique","Mental","Spécial"],PREJUDICE="Préjugé",EXTRA=["Physique","Mental","Spécial"];
  const groupOf=row=>GROUPS.includes(row?.famille)?row.famille:PREJUDICE;
  // Le code d'un texte : g<niveau>-<genre>-<préjugé>-<tag> (guard-contract-texts.json) ; g1 au niveau 1, sans tag.
  const textCode=(level,parts)=>["g"+level,...parts.filter(Boolean).map(slug)].join("-");
  // Les combinaisons de k éléments d'une liste, dans son ordre.
  function choose(list,k){
    if(k<=0) return [[]];
    if(list.length<k) return [];
    const [head,...tail]=list;
    return [...choose(tail,k-1).map(c=>[head,...c]),...choose(tail,k)];
  }

  // camp : { statOf(m, nom) → la valeur de la fiche avec l'équipement (caractéristique ou compétence) ;
  //          canWear(m, type) → sait-il porter ce type d'armure ; knowsSpellTag(m, tag) → connaît-il un sort de ce tag
  //          (spells.json, tags) }.
  function createGuardContractRules({reference,random=Math.random,camp={}}={}){
    const k=code=>Tables.constant(reference,code,NaN);
    const C={
      base:k("guard.offer.base"),circleDivisor:k("guard.offer.circle_divisor"),villageDivisor:k("guard.offer.village_divisor"),
      masterDivisor:k("guard.offer.master_divisor"),spread:k("guard.level.spread"),maxLevel:k("guard.level.max"),
      amountBase:k("guard.amount.base"),amountGrowth:k("guard.amount.growth"),amountDie:k("guard.amount.die"),
      reputation:k("guard.daily.reputation"),xp:k("guard.daily.xp"),perLevel:k("guard.tag.per_level")
    };
    const TAGS=rows(reference?.requirementTags),TAG=new Map(TAGS.map(r=>[r.tag,r]));
    const LEVELS=new Map(rows(reference?.guardContractLevels).map(r=>[Number(r.niveau),r]));
    // Les textes d'une combinaison : sa première ligne et ses variantes (colonne variante).
    const TEXTS=rows(reference?.guardContractTexts).reduce((map,r)=>map.set(r.code,[...(map.get(r.code)||[]),r]),new Map());
    // Les phrases d'un tag (niveaux 7 à 10) : la première et ses variantes.
    const PHRASES=rows(reference?.guardContractPhrases).reduce((map,r)=>map.set(r.tag,[...(map.get(r.tag)||[]),r]),new Map());
    // Une variante écrite, au hasard, à chances égales (sans tirage s'il n'y en a qu'une) ; null si aucune.
    const pickWritten=(list,key)=>{
      const written=(list||[]).filter(r=>r[key]);
      return written.length>1?Random.pick(written,random):written[0]||null;
    };
    // Le niveau dont les niveaux « repris » reprennent le texte : le plus haut qui a le sien (6).
    const BASE_LEVEL=Math.max(0,...[...LEVELS.values()].filter(r=>r.texte==="propre").map(r=>Number(r.niveau)));
    const tagsIn=group=>TAGS.filter(r=>groupOf(r)===group).map(r=>r.tag);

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

    // Les choix d'un emplacement : nombre tags d'une même famille parmi familles (« 2xPhysique ou 2xMental »).
    function slotOptions(slot){ return (slot?.familles||[]).flatMap(group=>choose(tagsIn(group),Number(slot.nombre)||1)); }
    const slotsOf=level=>LEVELS.get(Number(level))?.emplacements||[];
    // Toutes les combinaisons d'un niveau, chacune la liste de ses tags dans l'ordre des emplacements.
    function combosOf(level){
      return slotsOf(level).reduce((acc,slot)=>acc.flatMap(c=>slotOptions(slot).map(o=>[...c,...o])),[[]]);
    }
    // Les tags d'un contrat, à chances égales : chaque emplacement tire un de ses choix, donc chaque combinaison du niveau
    // a la même chance.
    function drawTags(level){
      return slotsOf(level).flatMap(slot=>{ const options=slotOptions(slot); return options.length?Random.pick(options,random):[]; });
    }

    // Ce que l'identité regarde sur le mercenaire (requirement-tags.json, colonne cle).
    const FIELD={sexe:m=>Words.isFemale(m)?"femme":m?.sex?"homme":null,peuple:m=>m?.people,origine:m=>m?.origin,
      ascendance:m=>m?.ascendance,alignement:m=>m?.alignment};
    const spellCount=(m,school)=>(m?.spells||[]).filter(s=>!school||s.school===school).length;
    const value=(m,name)=>Number(camp.statOf?.(m,name))||0;
    // Un seuil unique pour le parchemin et le filtre des mercenaires, y compris les nombres de sorts.
    function requirementFor(tag,level){
      const row=TAG.get(tag);
      let need=null;
      switch(row?.regle){
        case "seuil":
        case "sort_ou_seuil": need=C.perLevel*(Number(level)||0); break;
        case "au_moins_niveau": need=Number(level); break;
        case "au_moins_demi_niveau": need=Math.floor(Number(level)/2); break;
      }
      return {row,need};
    }
    // Un tag est-il rempli par ce mercenaire, pour un contrat de ce niveau ?
    function meetsTag(tag,m,level){
      const {row,need}=requirementFor(tag,level),v=row?.valeurs||[];
      if(!row||!m) return false;
      const field=FIELD[row.cle]?.(m);
      switch(row.regle){
        case "parmi": return v.includes(field);
        case "hors": return Boolean(field)&&!v.includes(field);
        case "une": return Boolean(m.ascendance);
        case "aucune": return !m.ascendance;
        case "seuil": return value(m,v[0])>=need;
        case "sait_porter": return Boolean(camp.canWear?.(m,v[0]));
        case "au_moins_niveau":
        case "au_moins_demi_niveau": return spellCount(m,v[0])>=need;
        case "sort_ou_seuil": return Boolean(camp.knowsSpellTag?.(m,"role/soin"))||value(m,v[0])>=need;
        default: return false;
      }
    }
    // Tous ses tags : {ok, missing : les tags qu'il ne remplit pas}.
    function meets(contract,m){
      const missing=(contract?.tags||[]).filter(tag=>!meetsTag(tag,m,contract.level));
      return {ok:Boolean(m)&&missing.length===0,missing};
    }

    // Le texte d'un contrat (titre, texte, image) : sa ligne (niveaux 1 à 6), ou celle du niveau 6 avec le genre, le
    // préjugé et le premier autre tag, puis une phrase par tag de plus (niveaux 7 à 10) ; null sans ligne.
    // Plusieurs variantes écrites (Idan, 2026-12-30 : « un systeme de description alternatives » ; pour les phrases :
    // « on peut faire des variantes ? ») : une au hasard, à chances égales, tirée à l'arrivée du client. Un texte vide
    // reste vide : l'écran dit « Descriptif en cours de rédaction ».
    function textOf(level,tags){
      const row=LEVELS.get(Number(level));
      if(!row||row.texte==="aucun") return null;
      const of=group=>(tags||[]).filter(t=>groupOf(TAG.get(t))===group);
      const extras=(tags||[]).filter(t=>EXTRA.includes(groupOf(TAG.get(t))));
      const own=row.texte==="propre";
      const identity=[of("Genre")[0],of(PREJUDICE)[0]];
      const variantsFor=tag=>TEXTS.get(textCode(own?Number(level):BASE_LEVEL,[...identity,tag]))||[];
      // Deux aptitudes de même famille (niveau 9) arrivent dans l'ordre de la table. Sans ce choix,
      // « Fort » serait toujours dans le texte de base. Seul l'ordre du récit change, jamais les tags du contrat.
      if(!own&&extras.length>=2&&groupOf(TAG.get(extras[0]))===groupOf(TAG.get(extras[1]))){
        const orders=[0,1].filter(i=>variantsFor(extras[i]).some(r=>r.texte)&&PHRASES.get(extras[1-i])?.some(r=>r.phrase));
        if((orders.length>1?Random.pick(orders,random):orders[0])===1) [extras[0],extras[1]]=[extras[1],extras[0]];
      }
      const variants=variantsFor(extras[0]);
      const base=pickWritten(variants,"texte")||variants[0];
      if(!base) return null;
      const added=own?[]:extras.slice(1).map(t=>pickWritten(PHRASES.get(t),"phrase")?.phrase||"").filter(Boolean);
      return {code:base.code,variante:Number(base.variante)||1,titre:base.titre||"",
        texte:base.texte?[base.texte,...added].join(" "):"",image:base.image||null};
    }

    // L'XP de garde (Idan, 2026-12-30 : « 10 points d'xp » ; « Pour le reste, on suit ton idée ») : les domaines que
    // demandent ses tags (un tag de seuil : sa valeur ; Guérisseur : Médecine ; Pyromancien, Télékinésiste : l'école),
    // sinon ceux de son niveau (guard-contract-levels.json, colonne xp).
    const XP_RULES=["seuil","sort_ou_seuil","au_moins_demi_niveau"];
    function xpDomains(contract){
      const own=[...new Set((contract?.tags||[]).map(t=>TAG.get(t)).filter(r=>XP_RULES.includes(r?.regle)&&r.valeurs?.[0])
        .map(r=>r.valeurs[0]))];
      return own.length?own:[...(LEVELS.get(Number(contract?.level))?.xp||[])];
    }
    // Le gain d'un matin : {domain, xp}, un domaine tiré à chances égales ; null sans domaine ni XP.
    function dailyXp(contract){
      const domains=xpDomains(contract);
      if(!domains.length||!(C.xp>0)) return null;
      return {domain:domains.length>1?Random.pick(domains,random):domains[0],xp:C.xp};
    }
    // Ce gain au format de progression.js (apply) : une caractéristique, ou la compétence de son groupe ; null si le
    // mercenaire n'a pas cette valeur.
    function xpFor(m,gain){
      if(!m||!gain) return null;
      if(m.stats&&gain.domain in m.stats) return {stats:{[gain.domain]:gain.xp}};
      const group=Object.keys(m.skills||{}).find(g=>gain.domain in (m.skills[g]||{}));
      return group?{skills:{[group]:{[gain.domain]:gain.xp}}}:null;
    }

    // L'offre du matin, ou null (pas de client aujourd'hui).
    function createOffer({day=1,circle=0,village=0,master=null}={}){
      const chance=offerChance({circle,village,master});
      if(!(chance>0)||random()>=chance) return null;
      const level=rollLevel({circle,masterStars:master?.stars});
      if(!level) return null;
      const tags=drawTags(level),die=Random.die(C.amountDie,random);
      return {id:`guard-${day}-${Math.floor(random()*1e9).toString(36)}`,day,level,die,amount:amount(level,die),tags,
        text:textOf(level,tags)};
    }

    return {constants:C,BASE_LEVEL,offerChance,rollLevel,amount,slotOptions,combosOf,drawTags,requirementFor,meetsTag,meets,textOf,
      xpDomains,dailyXp,xpFor,createOffer,groupOf,textCode,slug};
  }

  return {createGuardContractRules};
});
