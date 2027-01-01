"use strict";

// Cabane du bûcheron (Idan, 2026-11-03 : « On peut envoyer 1 mercenaire par niveau de cabane ») et Guilde des mineurs
// (Idan, 2026-11-04 ; le test « pareil ») : course "lumber" ou "mine". Module pur : campaign.js lui donne le camp et appelle
// morning(state) chaque matin.
//
// Le Travail (Idan, 2026-11-04 : « on va mettre les mercenaires en durée indéterminée. On peut les retirer quand on le
// souhaite. Par contre, chaque jour fait baisser l'affinité » ; « -1 par jour c'est bien » ; « Oui Go ! ») :
// - Places : 1 + 2 + … + niveau du bâtiment (Idan, 2026-12-30 : « +n places (n étant le niveau) » ; la règle des
//   places de tous les lieux, campaign.js, placesAt), prises tant qu'il y reste.
// - On l'envoie aujourd'hui : il commence demain matin, puis chaque jour jusqu'à ce qu'on le retire ; retiré, il est libre
//   le lendemain. Un seul travail à la fois ; en mission, il le quitte et le reprend à son retour si la place est libre
//   (campaign.js, Idan, 2026-12-30) ; blessé, il le garde sans y travailler.
// - Depuis les rôles (Idan, 2026-12-30 : « pas de refus de corvées. D'ailleurs, il faut retirer le terme corvée, mais
//   mettre Travail ») : c'est un rôle de travail ; il y va sans test et quitte son autre rôle (roles.js) ; le capitaine
//   ne travaille pas. Un blessé garde son travail sans rien rapporter.
// - Plus de perte d'affinité (Idan, 2026-12-30 : « On vire la perte d'affinité, on remplacera par le bonheur après »).
// - Effet (Idan, 2026-11-18 : « ils rapportent du bois et de la pierre » ; revu le 2026-12-30) : chaque matin, du bois
//   (Cabane) ou de la pierre (Guilde) dans les réserves de la compagnie (company.wood, company.stone), seulement ce que
//   rapportent ses ouvriers (« Rien tant que personne ne bosse ! ») : chacun 40 × (Force ÷ 50)², la Force avec
//   l'équipement (camp.resources.worker_* ; « un gobelin avec 10 en force, ça rapporte rien »), × 1 + (niveau du
//   bâtiment + niveau du Village) ÷ 100 (camp.resources.hall_divisor ; « Le batiment multiplie le montant rapporté »),
//   × 1 + (outil − 50) ÷ 100, l'outil : Hachette ou Pic de guerre, arme + catégorie (Idan, 2027-01-01 ; outil_travail,
//   camp.resources.tool_*).
//
// Le Palais des plaisirs (Idan, 2026-11-04 : « On peut y faire travailler nos mercenaires, ils rapportent des pièces d'or en
// fonction de leur charisme et de leur réputation » ; « Il faut que ça soit rentable » ; « Le maître augmente les gains » ;
// « Parfait ») : course "palace", même affectation, sans test ni perte d'affinité (Idan, 2026-12-30). Chaque
// matin, chacun rapporte Charisme × (1 + 0,2 × niveau de réputation) PO (camp.palace.reputation_weight ; niveau 1 à 15,
// reputation-stars.json), × (1 + Charisme du Maître des plaisirs ÷ 200) s'il y en a un (camp.palace.master_divisor).
//
// Le Labo d'alchimie (Idan, 2027-01-01 : « juste un travail comme bûcherons ou mineurs ») : course "alchemy", même
// affectation ; chaque matin, l'XP du travail (xp_travail : +5 Résistance au poison), et des potions, comme un atelier
// (« calque les fonctionnements pour que ça soit harmonisé ») : son métier, l'Alchimie (metier, sans matière) ; chacun
// prépare 100 × (valeur ÷ 100)², au plus les débouchés, au prorata ; tout va dans une cagnotte commune (« ils se
// cumulent... Le total de l'or rapporté permet de faire des potions ») ; dès qu'elle atteint la valeur de la potion
// qu'on prépare, tirée au hasard et en secret (camp.drawPotion : une des potions et fioles, d'un tier au hasard jusqu'à
// ⌈niveau du Labo ÷ 2⌉ ; « Tier pas fixe. Un haut labo peut faire tous les tiers, au hasard »), elle va à l'Intendance ;
// l'XP de l'Alchimie, 0,5 par PO qu'il prépare, autant à Artisanat.
//
// Les ateliers du Village (Idan, 2026-12-30 : « je voudrais une formule ou le forgeron rapporte en Or, environ 75 Po à la
// creation avec un systeme qui bloque autant par son niveau que par le niveau de la ville » ; « On va même généraliser ça
// à tous les métiers : Tanneur / Bijoutier / Couturier / Pyrotechnicien / Ebeniste, chacun avec sa "matière" et sa
// compétence ») : course = le code de l'atelier (camp-buildings.json, metier), même affectation. Chaque matin :
// - chacun forge 100 × (valeur ÷ 100)² PO, valeur = métier + Artisanat (camp.craft.yield, skill_ref, exponent) ;
// - les débouchés de l'atelier : 50 × 1,5^niveau du Village + 100 PO (camp.craft.market_* ; « On prend 50 × 1,5^niveau
//   + 100 »), et chaque ouvrier en plus en ajoute la moitié de ce qu'a ajouté le précédent (« 3 Forgeron c'est 175%. 4,
//   187,5% ») ;
// - l'or : ce qu'ils forgent, au plus les débouchés, partagé au prorata de ce que chacun forge ;
// - le surplus de chacun, divisé par 2 (« on divise le surplus/2 »), s'accumule ; dès qu'il atteint la valeur d'un objet
//   de la matière tiré au hasard, au tier ⌈niveau de l'atelier ÷ 2⌉ (« le T = Niveau de la forge / 2 », le plus haut tier
//   connu au plus), l'objet va dans son sac (campaign.js le lui donne) ;
// - l'XP de son métier : 0,5 par PO qu'il forge, avant les débouchés (camp.craft.skill_xp_per_gold ; Idan, 2026-12-31) ;
// - la fabrication : cinq objets de sa matière pour un du tier au-dessus (planCraft : sa file ; craftOne, le matin).
// L'Enchanteur (Idan, 2027-01-01 : « Ils travaillent avec les mêmes règles que les forgerons, avec la compétence
// Enchantement. Ils gagnent aussi en xp en puissance magique, 5/jour ») : un atelier sans matière ; son surplus devient
// des fragments de gemmes magiques (forgeFragments) ; il copie les manuels de sorts (planCopy : sa file, plusieurs jours).
(function(root,factory){
  const Stars=typeof module!=="undefined"&&module.exports?require("./stars.js"):root.MercenairesStars;
  const Words=typeof module!=="undefined"&&module.exports?require("./recruit-dialogue.js"):root.MercenairesRecruitDialogue;
  const api=factory(Stars,Words);
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.MercenairesLumber=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(Stars,Words){
  // Les constantes de formula-constants.json (reference-tables.js).
  const Tables=globalThis.MercenairesTables||require("./reference-tables.js");
  // Les places (camp-places.js, la règle de tous les lieux).
  const CampPlaces=globalThis.MercenairesCampPlaces||require("./camp-places.js");
  // Un métier et sa catégorie, Artisanat (skill-categories.js).
  const SkillCategories=globalThis.MercenairesSkillCategories||require("./skill-categories.js");
  // La valeur d'une arme, arme + catégorie (martial.js) : l'outil du bûcheron et du mineur.
  const Martial=globalThis.MercenairesMartial||require("./martial.js");
  const HALL="lumber_camp";
  const COURSES={
    lumber:{hall:"lumber_camp",key:"lumberjacks",prefix:"camp.lumber",resource:"wood",text:{
      noHall:"Il faut d’abord construire la Cabane du bûcheron.",already:"Il bûcheronne déjà.",
      full:"La Cabane n’a plus de place.",tomorrow:"Il part bûcheronner demain matin.",working:"Il bûcheronne.",
      notAssigned:"Il ne bûcheronne pas."}},
    mine:{hall:"miners_guild",key:"miners",prefix:"camp.mine",resource:"stone",text:{
      noHall:"Il faut d’abord construire la Guilde des mineurs.",already:"Il travaille déjà à la mine.",
      full:"La Guilde n’a plus de place.",tomorrow:"Il descend à la mine demain matin.",working:"Il travaille à la mine.",
      notAssigned:"Il ne travaille pas à la mine."}},
    palace:{hall:"pleasure_palace",key:"palaceWorkers",prefix:"camp.palace",effect:"gold",text:{
      noHall:"Il faut d’abord construire le Palais des plaisirs.",already:"Il travaille déjà au Palais.",
      full:"Le Palais n’a plus de place.",tomorrow:"Il commence au Palais demain matin.",working:"Il travaille au Palais.",
      notAssigned:"Il ne travaille pas au Palais."}},
    // Le Labo d'alchimie (Idan, 2027-01-01 : « Le poste n'est plus un poste de maître, mais juste un travail comme
    // bûcherons ou mineurs ») : ses alchimistes, sans salle ni entraînement.
    alchemy:{hall:"alchemy_lab",key:"alchemists",prefix:"camp.alchemy",effect:"alchemy",text:{
      noHall:"Il faut d’abord construire le Labo d’alchimie.",already:"Il travaille déjà au Labo.",
      full:"Le Labo n’a plus de place.",tomorrow:"Il commence au Labo demain matin.",working:"Il travaille au Labo.",
      notAssigned:"Il ne travaille pas au Labo."}}
  };

  // Les ateliers de métier : leur liste dans company.camp (craft_<code>) ; leur métier est dans camp-buildings.json.
  // L'Enchanteur (Idan, 2027-01-01 : « Ils travaillent avec les mêmes règles que les forgerons, avec la compétence
  // Enchantement ») : sans matière, il copie les manuels de sorts (metier.copie).
  const CRAFTS=["blacksmith","tanner","jeweler","tailor","pyrotechnist","cabinetmaker","enchanter"];
  // La catégorie des métiers (skills.json : leur parent), une compétence de camp.
  const CRAFT_FAMILY=SkillCategories.CATEGORIES.craft.name;
  for(const hall of CRAFTS) COURSES[hall]={hall,key:"craft_"+hall,effect:"craft"};
  // Les phrases d'un atelier, avec l'endroit où il travaille (« chez le Forgeron »).
  function craftText(row,recipe=5){
    const at=row?.metier?.chez||"à l’atelier";
    const who=String(row?.dans_la_phrase||"l’artisan").replace(/^./,c=>c.toUpperCase());
    return {noHall:"Il faut d’abord bâtir l’atelier.",already:`Il travaille déjà ${at}.`,full:`Plus de place ${at}.`,
      tomorrow:`Il commence ${at} demain matin.`,working:`Il travaille ${at}.`,notAssigned:`Il ne travaille pas ${at}.`,
      // La fabrication (sans le mot « tier » : le joueur ne le voit jamais).
      recipe:`Il lui faut ${recipe} objets.`,refused:`${who} n’en fera rien.`,
      mixed:"Ces objets ne se valent pas.",cap:"L’atelier n’est pas assez grand pour en faire mieux.",
      noCraft:"Il n’a rien à fabriquer.",
      // L'emplacement de gemme : un objet qu'il ne peut pas sertir de plus (sa matière, son maximum).
      socketRefused:`${who} ne peut rien y ajouter.`,gold:Words?.notEnoughGold||"Pas assez d’or.",
      // La copie d'un manuel (l'Enchanteur) : ce n'en est pas un, ou il ne connaît rien à son école.
      notManual:Words.notManual,noSchool:"Il ne connaît rien à cette école."};
  }

  // course : "lumber" (Cabane, par défaut), "mine" (Guilde), "palace" (Palais des plaisirs), "alchemy" (Labo) ou un
  // atelier (CRAFTS).
  // camp : { buildingLevel(state, code), expeditionOf(state, id), busyElsewhere(state, id) → raison ou null (un
  //          apprentissage, l'autre corvée), offField(state, m) (intendant, médecin, maîtres : à leur poste),
  //          villageLevel(state), statOf(m, nom) → la valeur avec l'équipement, masterOf(state) → le Maître des plaisirs,
  //          drawItem(matière, tier) → {tier, value, item} : un objet de la matière tiré au hasard, et sa valeur,
  //          matterOf(item) → sa matière (ou null), createItem(type, nom, tier) → un objet neuf, valueOf(item) → sa
  //          valeur en PO (item-value.js), drawPotion(tier) → {tier, value, item} : une potion au hasard, d'un tier
  //          entre 1 et celui-ci } (campaign.js).
  function createLumberRules({reference,random=Math.random,affinity=null,camp,course="lumber"}={}){
    const COURSE=COURSES[course]||COURSES.lumber,hall=COURSE.hall;
    const ROW=(reference?.campBuildings?.rows||[]).find(r=>r.code===hall)||null;
    const k=(code,fallback)=>Tables.constant(reference,code,fallback);
    const C={
      hallDivisor:k("camp.resources.hall_divisor",100),
      workerYield:k("camp.resources.worker_yield",40),forceRef:k("camp.resources.worker_force_ref",50),
      forceExponent:k("camp.resources.worker_force_exponent",2),
      toolRef:k("camp.resources.tool_ref",50),toolDivisor:k("camp.resources.tool_divisor",100),
      reputationWeight:k("camp.palace.reputation_weight",0.2),masterDivisor:k("camp.palace.master_divisor",200),
      craftYield:k("camp.craft.yield",100),craftSkillRef:k("camp.craft.skill_ref",100),craftExponent:k("camp.craft.exponent",2),
      marketBase:k("camp.craft.market_base",50),marketGrowth:k("camp.craft.market_growth",1.5),marketFlat:k("camp.craft.market_flat",100),
      marketExtraShare:k("camp.craft.market_extra_share",0.5),
      surplusShare:k("camp.craft.surplus_share",0.5),tierDivisor:k("camp.craft.tier_divisor",2),
      craftXpPerGold:k("camp.craft.skill_xp_per_gold",0.5),
      recipeCount:k("camp.craft.recipe_count",5),recipeTierBonus:k("camp.craft.recipe_tier_bonus",1),
      gemSkillCap:k("camp.craft.gem_skill_cap",95),gemSkillDivisor:k("camp.craft.gem_skill_divisor",2),masterpieceDivisor:k("camp.craft.masterpiece_divisor",10),
      gemVariationChance:k("gems.slots.variation_chance",50),gemDice:k("gems.slots.variation_dice",3),gemMin:k("gems.slots.min",0),
      gemValueFactor:k("gems.slots.value_factor",1.2),
      socketMax:k("camp.craft.socket_max",12),socketChanceCap:k("camp.craft.socket_chance_cap",95),
      socketTierRef:k("camp.craft.socket_tier_ref",6),
      copyDays:k("camp.craft.copy_days",40),copySkillRef:k("camp.craft.copy_skill_ref",50),
      copyExponent:k("camp.craft.copy_exponent",3),copyLevelFactor:k("camp.craft.copy_level_factor",0.1),
      copySchoolMin:k("camp.craft.copy_school_min",1),fragmentValue:k("gems.fragment_value",1)
    };
    const T=COURSE.text||craftText(ROW,C.recipeCount);
    const rosterOf=state=>state?.company?.roster||[];
    const stockOf=state=>state.company.stock||(state.company.stock=[]);
    const memberOf=(state,id)=>rosterOf(state).find(m=>m.id===id)||null;
    const captainOf=state=>memberOf(state,state.company.captainId);
    const isCaptain=(state,m)=>Boolean(m)&&m.id===state.company.captainId;
    const no=reason=>({ok:false,reason});
    const stat=(m,name)=>Number(m?.stats?.[name])||0;
    // Niveau de réputation (1 à 15 : reputation-stars.json, colonne reputation_min). Le niveau d'étoiles : stars.js, la règle de la fiche (audit, Idan, 2026-12-27 : il était recopié dans 7 modules).
    const starRules=Stars?Stars.createStarRules({reference}):null;
    function reputationLevel(m){ return starRules?.personal(m?.reputation)?.level||1; }
    // Au Palais : ce qu'il rapporte en une journée (PO).
    function earnings(state,m){
      const master=camp.masterOf?.(state)||null;
      const masterFactor=master?1+stat(master,"Charisme")/C.masterDivisor:1;
      return Math.round(stat(m,"Charisme")*(1+C.reputationWeight*reputationLevel(m))*masterFactor);
    }

    // Les bûcherons (camp.lumberjacks), les mineurs (camp.miners), le Palais (camp.palaceWorkers) : [{ id, startDay }].
    function entriesOf(state){
      const camp_=state.company.camp;
      if(!Array.isArray(camp_[COURSE.key])) camp_[COURSE.key]=[];
      const list=camp_[COURSE.key];
      // Un officier n'a pas d'autre rôle (roles.js, vacate le retire déjà à la nomination) : filet de sécurité.
      for(let i=list.length-1;i>=0;i--){
        const m=camp.offField?memberOf(state,list[i].id):null;
        if(m&&camp.offField(state,m)) list.splice(i,1);
      }
      return list;
    }
    const slots=state=>CampPlaces.placesAt(camp.buildingLevel(state,hall));
    const entryOf=(state,id)=>entriesOf(state).find(e=>e.id===id)||null;
    const working=(state,day=state.day)=>entriesOf(state).filter(e=>e.startDay<=day);
    function busyReason(state,mercenaryId){
      const entry=entryOf(state,mercenaryId);
      if(!entry) return null;
      return entry.startDay>state.day?T.tomorrow:T.working;
    }
    // Retenu demain (pour organiser J+1) : tant qu'on ne l'a pas retiré, il y est encore demain.
    const tomorrowReason=busyReason;

    // Le rôle de travail (Idan, 2026-12-30 : « On peut librement affecter n'importe qui n'importe ou dans la limite de ce
    // que le jeu nous permet » ; « pas de refus ») : il y va, sans test ; il quitte son autre rôle (camp.leaveRole). Le
    // capitaine, non (« Le capitaine peut avoir uniquement les roles d'entrainement »). Un blessé garde son travail
    // sans rien rapporter.
    function canSend(state,m){
      if(!m) return no("Mercenaire introuvable.");
      if(isCaptain(state,m)) return no("Le capitaine ne prend que l’entraînement.");
      if(!(slots(state)>0)) return no(T.noHall);
      if(entryOf(state,m.id)) return no(T.already);
      const expedition=camp.expeditionOf(state,m.id);
      if(expedition) return no(Words.missionReason(m,expedition));
      const busy=camp.busyElsewhere?.(state,m.id);
      if(busy) return no(busy);
      if(entriesOf(state).length>=slots(state)) return no(T.full);
      return {ok:true};
    }
    function assign(state,m){
      // Un seul rôle : il quitte l'autre avant de prendre celui-ci.
      if(camp.leaveRole) camp.leaveRole(state,m.id); else camp.leaveTraining?.(state,m.id);
      const entry={id:m.id,startDay:state.day+1};
      entriesOf(state).push(entry);
      return entry;
    }
    // L'affecter, à partir de demain.
    function send(state,mercenaryId){
      const m=memberOf(state,mercenaryId);
      const check=canSend(state,m);
      if(!check.ok) return check;
      return {ok:true,accepted:true,mercenary:m,entry:assign(state,m)};
    }
    // Le retirer (avant de commencer, ou en cours) : il est libre dès demain ; l'affinité perdue ne revient pas.
    function withdraw(state,mercenaryId){
      const list=entriesOf(state),i=list.findIndex(e=>e.id===mercenaryId);
      if(i<0) return no(T.notAssigned);
      const [entry]=list.splice(i,1);
      // Ses fabrications prévues : leurs objets reviennent au stock (et l'or d'un emplacement de gemme).
      for(const craft of entry.crafts||[]) giveBack(state,craft);
      delete entry.crafts;
      return {ok:true,entry};
    }

    // Le bois ou la pierre d'une journée : rien sans ouvrier ; chacun selon sa Force (avec l'équipement), × le bâtiment et
    // le Village.
    const hallFactor=state=>1+((Number(camp.buildingLevel(state,hall))||0)+(Number(camp.villageLevel?.(state))||0))/C.hallDivisor;
    // L'XP de chaque ouvrier, chaque matin de travail (camp-buildings.json, xp_travail ; Idan, 2026-12-30 : « Les
    // bûcherons et les mineurs gagnent de l'xp ! ») ; campaign.js l'applique.
    const xpGains=ROW?.xp_travail||null;

    // Un atelier : ce que forge un ouvrier (sa compétence du métier), les débouchés pour n ouvriers, le tier de ses objets.
    // Le Labo aussi (l'Alchimie), sans matière : ni objets de sa matière, ni fabrication, ni emplacement de gemme.
    const METIER=ROW?.metier||null,MATTER=METIER?.matiere||null;
    // La valeur du métier : le métier + Artisanat, comme une arme + sa catégorie (Idan, 2026-12-31 : « Oui, on aligne.
    // On fait comme pour les armes ») ; la même que la fiche montre (skill-categories.js).
    const craftSkill=m=>METIER?SkillCategories.shownValue("craft",METIER.competence,(g,n)=>Number(m?.skills?.[g]?.[n])||0):0;
    const craftOutput=m=>METIER?Math.round(C.craftYield*Math.pow(Math.max(0,craftSkill(m))/C.craftSkillRef,C.craftExponent)):0;
    function marketFactor(workers){
      let factor=0,share=1;
      for(let i=0;i<workers;i++){ factor+=share; share*=C.marketExtraShare; }
      return factor;
    }
    const market=(state,workers)=>(C.marketBase*Math.pow(C.marketGrowth,Number(camp.villageLevel?.(state))||0)+C.marketFlat)*marketFactor(workers);
    // Le plus haut tier connu (economy.item_value.tier_N_multiplier) : le T5 viendra (« un fall back sur T4 »).
    const MAX_TIER=(()=>{ let t=1; while(Tables.constant(reference,`economy.item_value.tier_${t+1}_multiplier`,null)!=null) t++; return t; })();
    const craftTier=state=>Math.min(MAX_TIER,Math.max(1,Math.ceil((Number(camp.buildingLevel(state,hall))||0)/C.tierDivisor)));
    // Un cumul vers des objets : l'objet qu'on prépare (tiré au hasard ; tiré de nouveau s'il n'est plus à jour) sort dès
    // que le cumul en atteint la valeur.
    function fillPot(pot,amount,draw,stale=()=>false){
      pot.stock=(Number(pot.stock)||0)+amount;
      const items=[];
      for(let n=0;n<50;n++){
        if(!pot.next||stale(pot.next)) pot.next=draw()||null;
        if(!pot.next||!(pot.next.value>0)||pot.stock<pot.next.value) break;
        pot.stock-=pot.next.value;
        items.push(pot.next.item);
        pot.next=null;
      }
      return items;
    }
    // Le surplus d'un ouvrier vers les objets de son sac : un objet de la matière, au tier de l'atelier.
    function forgeItems(state,entry,surplus){
      const tier=craftTier(state);
      return fillPot(entry,surplus*C.surplusShare,()=>camp.drawItem?.(MATTER,tier),next=>next.tier!==tier);
    }
    // L'Enchanteur, sans matière (Idan, 2027-01-01 : « Il devient du fragment de gemmes magiques. Note le pour l'instant
    // à 1 fragment = 1 PO ») : son surplus, divisé par 2, s'accumule comme celui des ateliers, et chaque fragment payé va
    // au stock de la compagnie (company.gemFragments, comme le bois et la pierre). Retiré, il perd le reste.
    function forgeFragments(state,entry,surplus){
      entry.stock=(Number(entry.stock)||0)+surplus*C.surplusShare;
      const n=C.fragmentValue>0?Math.floor(entry.stock/C.fragmentValue):0;
      entry.stock-=n*C.fragmentValue;
      if(n>0) state.company.gemFragments=(Number(state.company.gemFragments)||0)+n;
      return n;
    }
    // Le Labo : sa cagnotte commune (company.camp.alchemyPot), vers des potions pour l'Intendance.
    const potOf=state=>state.company.camp.alchemyPot||(state.company.camp.alchemyPot={stock:0,next:null});
    const brew=(state,amount)=>fillPot(potOf(state),amount,()=>camp.drawPotion?.(craftTier(state)));
    // Ce que chacun rapporte : ce qu'il forge, au plus les débouchés de l'équipe, au prorata de ce que chacun forge.
    function craftShares(state,members){
      const outputs=members.map(craftOutput),made=outputs.reduce((sum,x)=>sum+x,0),cap=market(state,members.length);
      const ratio=made>cap?cap/made:1;
      return {cap,shares:outputs.map(output=>({output,gold:Math.round(output*ratio)}))};
    }
    // Ceux qui sont là un matin : ni en mission, ni blessés (un fatigué travaille : « Le travail, c'est la santé »).
    const present=(state,e)=>!camp.expeditionOf(state,e.id)&&Boolean(memberOf(state,e.id))
      &&memberOf(state,e.id).recovery?.kind!=="wounded";
    // Il fabrique ce matin-là (la première de sa file, organisée au plus tard la veille) : il ne travaille pas à l'atelier.
    const craftsOn=(e,day)=>Boolean(e.crafts?.length)&&e.crafts[0].from<=day;
    const atWork=(state,day=state.day)=>working(state,day).filter(e=>present(state,e)&&!craftsOn(e,day));
    // Ce qu'il rapportera demain matin, avec l'équipe de demain (la page de l'atelier) ; 0 s'il n'y travaille pas.
    function craftEarnings(state,m){
      const crew=atWork(state,state.day+1).map(e=>memberOf(state,e.id)),i=crew.findIndex(x=>x.id===m?.id);
      return i<0?0:craftShares(state,crew).shares[i].gold;
    }
    // Au Labo, ce qu'on en montre (Idan, 2027-01-01 : « on marque % de fabriquer un potion (on calcule en T1) ») : sa
    // part de demain sur la valeur moyenne d'une potion T1 (les 15, tirées à chances égales), au plus 100 %.
    let POTION_T1=null;
    function potionT1(){
      if(POTION_T1==null){
        const values=(reference?.potions?.rows||[]).filter(r=>r.nom)
          .map(r=>Number(camp.valueOf?.(camp.createItem?.("potion",r.nom,1)))||0).filter(v=>v>0);
        POTION_T1=values.length?values.reduce((a,b)=>a+b,0)/values.length:0;
      }
      return POTION_T1;
    }
    function potionChance(state,m){
      const base=potionT1();
      return base>0?Math.min(100,Math.round(100*craftEarnings(state,m)/base)):0;
    }
    // La fabrication (Idan, 2026-12-31 : « le craft par destruction d'objets » ; « Tout me va ! ») : cinq objets de sa
    // matière (camp.craft.recipe_count), de même tier, pour un objet du tier au-dessus, au plus un tier de plus que le
    // surplus (camp.craft.recipe_tier_bonus) et le plus haut tier connu (le T5 viendra). Le modèle : celui d'un des cinq,
    // tiré au hasard (cinq identiques : le même). Un par artisan et par jour, organisé au plus tard la veille comme un
    // apprentissage, et du travail d'avance (Idan, 2026-12-31 : « On vient avec 50 items, il a du boulot pour 10 jours ! ») :
    // une file, la première chaque matin où il est là ; ses objets sortent du stock ; ce jour-là il ne travaille pas à
    // l'atelier (ni or, ni XP). Les
    // gemmes : la règle de la création (gems.js), mais la compétence du métier fait pencher la variation vers le haut (au
    // plus 95 %) ; un chef-d'œuvre une fois sur Chance ÷ 10 % : le maximum d'emplacements (tier + 3).
    const recipeCap=state=>Math.min(MAX_TIER,craftTier(state)+C.recipeTierBonus);
    const accepts=(state,item)=>Boolean(MATTER)&&Boolean(item)&&!item.forSale&&Number(item.tier)>0
      &&camp.matterOf?.(item)===MATTER&&Number(item.tier)<recipeCap(state);
    // Ce que l'artisan accepte dans le stock (l'écran ne montre que ceux-là : la matière reste cachée).
    const craftChoices=state=>stockOf(state).filter(item=>accepts(state,item));
    function canCraft(state,m,itemIds){
      const entry=MATTER&&m?entryOf(state,m.id):null;
      if(!entry) return no(T.notAssigned);
      const ids=[...new Set((itemIds||[]).map(String))];
      if(ids.length!==C.recipeCount) return no(T.recipe);
      const items=ids.map(id=>stockOf(state).find(i=>String(i.id)===id));
      if(items.some(i=>!i||i.forSale||!(Number(i.tier)>0)||camp.matterOf?.(i)!==MATTER)) return no(T.refused);
      if(new Set(items.map(i=>Number(i.tier))).size>1) return no(T.mixed);
      if(Number(items[0].tier)>=recipeCap(state)) return no(T.cap);
      return {ok:true,items,tier:Number(items[0].tier)+1};
    }
    // Sa file : les fabrications prévues, dans l'ordre.
    const craftQueue=(state,mercenaryId)=>entryOf(state,mercenaryId)?.crafts||[];
    // L'ajouter au bout de sa file (au plus tôt demain) : les cinq objets sortent du stock.
    function planCraft(state,mercenaryId,itemIds){
      const m=memberOf(state,mercenaryId),check=canCraft(state,m,itemIds);
      if(!check.ok) return check;
      state.company.stock=stockOf(state).filter(i=>!check.items.includes(i));
      const entry=entryOf(state,m.id),craft={from:state.day+1,tier:check.tier,items:check.items};
      (entry.crafts||(entry.crafts=[])).push(craft);
      return {ok:true,mercenary:m,craft,queue:entry.crafts.length};
    }
    // Annuler une fabrication de sa file (par sa place ; la dernière par défaut) : ses objets reviennent au stock.
    function cancelCraft(state,mercenaryId,index=null){
      const entry=entryOf(state,mercenaryId),queue=entry?.crafts||[];
      const i=index==null?queue.length-1:Number(index);
      if(!(i>=0&&i<queue.length)) return no(T.noCraft);
      const [craft]=queue.splice(i,1);
      giveBack(state,craft);
      if(!queue.length) delete entry.crafts;
      return {ok:true,craft,queue:queue.length};
    }
    // Ce qu'un travail prévu rend quand on l'annule : ses objets ; l'emplacement de gemme, son objet et son or ; la copie,
    // son manuel (la copie commencée est perdue).
    function giveBack(state,craft){
      if(craft.kind==="copy"){ stockOf(state).push(craft.item); return; }
      if(craft.kind!=="socket"){ stockOf(state).push(...craft.items); return; }
      stockOf(state).push(craft.item);
      state.company.gold=(Number(state.company.gold)||0)+(Number(craft.cost)||0);
    }

    // Copier un manuel de sort chez l'Enchanteur (Idan, 2027-01-01 : « On peut leur demander de dupliquer un manuel de
    // sort. Cela prend du temps calculé en fonction de leur compétence dans l'école de magie et de leur capacité
    // d'enchantement. Il faut bien entendu leur laisser le manuel pour qu'ils le copient. On en récupère deux » ; « Le
    // niveau de l'atelier raccourci la copie » ; « on peut multiplier par 2 le temps de copie ») : un manuel du stock (pas
    // à vendre) ; il lui faut au moins 1 dans son école (camp.craft.copy_school_min ; « L'enchanteur qui doit le copié à
    // à minima 1 dans l'école »), pas de connaître le sort. Jours = 40 × (50 ÷ X)³ ÷ (1 + 0,1 × niveau de l'atelier),
    // arrondi au jour supérieur, entre 1 et 40 ; X = (Enchantement + Artisanat + école du sort) ÷ 2. La durée est fixée
    // en la prévoyant ; elle prend sa file, un jour de présence après l'autre (ni or ni XP ces jours-là) ; au bout, le
    // manuel et sa copie vont au stock. Annulée, ou l'enchanteur retiré : le manuel revient, la copie commencée est perdue.
    const COPIES=Boolean(METIER?.copie);
    const copyable=item=>COPIES&&item?.itemType==="manual"&&!item.forSale;
    const schoolOfItem=item=>item?.school||item?.category||null;
    const schoolValue=(m,school)=>Number(m?.skills?.magic?.[school])||0;
    // Les manuels du stock qu'on peut lui confier (l'écran ne montre que ceux-là).
    const copyChoices=state=>COPIES?stockOf(state).filter(copyable):[];
    function copyDays(state,m,item){
      const x=(craftSkill(m)+schoolValue(m,schoolOfItem(item)))/2;
      const level=Number(camp.buildingLevel(state,hall))||0;
      const days=x>0?C.copyDays*Math.pow(C.copySkillRef/x,C.copyExponent)/(1+C.copyLevelFactor*level):C.copyDays;
      return Math.max(1,Math.min(C.copyDays,Math.ceil(days-1e-9)));
    }
    function canCopy(state,m,itemId){
      const entry=COPIES&&m?entryOf(state,m.id):null;
      if(!entry) return no(T.notAssigned);
      const item=stockOf(state).find(i=>String(i.id)===String(itemId));
      if(!copyable(item)) return no(T.notManual);
      if(schoolValue(m,schoolOfItem(item))<C.copySchoolMin) return no(T.noSchool);
      return {ok:true,item,days:copyDays(state,m,item)};
    }
    // L'ajouter au bout de sa file : le manuel sort du stock.
    function planCopy(state,mercenaryId,itemId){
      const m=memberOf(state,mercenaryId),check=canCopy(state,m,itemId);
      if(!check.ok) return check;
      state.company.stock=stockOf(state).filter(i=>i!==check.item);
      const entry=entryOf(state,m.id),craft={kind:"copy",from:state.day+1,item:check.item,days:check.days,done:0};
      (entry.crafts||(entry.crafts=[])).push(craft);
      return {ok:true,mercenary:m,craft,queue:entry.crafts.length,days:check.days};
    }
    // Les jours de sa file, dans l'ordre (une copie en prend plusieurs) : ce qu'il reste à faire de chacun.
    const daysLeft=craft=>craft?.kind==="copy"?Math.max(1,(Number(craft.days)||1)-(Number(craft.done)||0)):1;
    const queueDays=(state,mercenaryId)=>craftQueue(state,mercenaryId).reduce((sum,craft)=>sum+daysLeft(craft),0);

    // Ajouter un emplacement de gemme (Idan, 2026-12-31 : « On veut pouvoir lui ajouter un emplacement de gemmes. Peu
    // importe le tier, le max est de 12. Les chances de succès diminuent en fonction du nombre de gemmes déjà présentes et
    // du tier élevé de l'objet. Ça doit nous coûter quelque chose » ; « ok » aux propositions de JC) : un objet de sa
    // matière, à moins de 12 emplacements (camp.craft.socket_max). Il prend une journée de sa file, comme une fabrication
    // (ni or ni XP ce jour-là), et coûte ce que l'emplacement ajoute à la valeur de l'objet (valeur × (1,2 − 1) :
    // gems.slots.value_factor), payé en le prévoyant, rendu si on l'annule. Chance = min(95, valeur du métier) × (1 −
    // emplacements ÷ 12) × (6 − tier) ÷ 6 (camp.craft.socket_chance_cap, socket_tier_ref) ; tirée le matin. Un échec :
    // l'or et la journée sont perdus, l'objet garde ses emplacements.
    const socketable=item=>Boolean(MATTER)&&Boolean(item)&&!item.forSale&&Number(item.tier)>0
      &&camp.matterOf?.(item)===MATTER&&(Number(item.gemSlots)||0)<C.socketMax;
    // Ce qu'il peut sertir dans le stock (l'écran ne montre que ceux-là).
    const socketChoices=state=>stockOf(state).filter(socketable);
    const socketCost=item=>Math.round((Number(camp.valueOf?.(item))||0)*(C.gemValueFactor-1));
    function socketChance(m,item){
      const slots=Number(item?.gemSlots)||0,tier=Number(item?.tier)||0;
      return Math.min(C.socketChanceCap,craftSkill(m))*Math.max(0,1-slots/C.socketMax)*Math.max(0,C.socketTierRef-tier)/C.socketTierRef;
    }
    function canSocket(state,m,itemId){
      const entry=MATTER&&m?entryOf(state,m.id):null;
      if(!entry) return no(T.notAssigned);
      const item=stockOf(state).find(i=>String(i.id)===String(itemId));
      if(!socketable(item)) return no(T.socketRefused);
      const cost=socketCost(item);
      if((Number(state.company.gold)||0)<cost) return no(T.gold);
      return {ok:true,item,cost,chance:socketChance(m,item)};
    }
    // L'ajouter au bout de sa file : l'objet sort du stock, l'or est payé.
    function planSocket(state,mercenaryId,itemId){
      const m=memberOf(state,mercenaryId),check=canSocket(state,m,itemId);
      if(!check.ok) return check;
      state.company.stock=stockOf(state).filter(i=>i!==check.item);
      state.company.gold=(Number(state.company.gold)||0)-check.cost;
      const entry=entryOf(state,m.id),craft={kind:"socket",from:state.day+1,item:check.item,cost:check.cost};
      (entry.crafts||(entry.crafts=[])).push(craft);
      return {ok:true,mercenary:m,craft,queue:entry.crafts.length,chance:check.chance};
    }
    const luck=m=>camp.statOf?Number(camp.statOf(m,"Chance"))||0:stat(m,"Chance");
    // Les emplacements de l'objet fabriqué : le chef-d'œuvre, sinon la variation de gems.js, penchée par sa compétence.
    function craftSlots(tier,m){
      if(random()*100<luck(m)/C.masterpieceDivisor) return {slots:tier+C.gemDice,masterpiece:true};
      const varies=random()*100<C.gemVariationChance;
      const die=Math.floor(random()*C.gemDice)+1;
      const up=random()*100<Math.min(C.gemSkillCap,craftSkill(m)/C.gemSkillDivisor);
      return {slots:Math.max(C.gemMin,tier+(varies?(up?1:-1)*die:0)),masterpiece:false};
    }
    // Le matin de la fabrication : les cinq objets sont détruits, l'objet fabriqué va au stock de la compagnie.
    function craftOne(state,entry){
      const m=memberOf(state,entry.id);
      // La copie d'un manuel : un jour de plus ; au dernier, le manuel et sa copie vont au stock.
      const first=entry.crafts[0];
      if(first.kind==="copy"){
        first.done=(Number(first.done)||0)+1;
        if(first.done<first.days) return null;
        entry.crafts.shift();
        if(!entry.crafts.length) delete entry.crafts;
        const copy=camp.createItem?.(first.item.itemType,first.item.spellCode||first.item.name,first.item.tier)||null;
        stockOf(state).push(first.item,...(copy?[copy]:[]));
        return {id:m.id,mercenary:m,item:first.item,copy:Boolean(copy),days:first.days};
      }
      const craft=entry.crafts.shift();
      if(!entry.crafts.length) delete entry.crafts;
      // Un emplacement de gemme : réussi, il s'ajoute ; l'objet revient au stock dans tous les cas.
      if(craft.kind==="socket"){
        const chance=socketChance(m,craft.item),success=random()*100<chance;
        if(success) craft.item.gemSlots=(Number(craft.item.gemSlots)||0)+1;
        stockOf(state).push(craft.item);
        return {id:m.id,mercenary:m,item:craft.item,socket:true,success,chance,slots:Number(craft.item.gemSlots)||0};
      }
      const {items,tier}=craft;
      const pick=items[Math.min(items.length-1,Math.floor(random()*items.length))];
      const made=camp.createItem?.(pick.itemType,pick.name,tier)||null;
      // Sans objet créé (un modèle disparu des données) : rien n'est perdu.
      if(!made){ stockOf(state).push(...items); return null; }
      const gems=craftSlots(tier,m);
      made.gemSlots=gems.slots;
      stockOf(state).push(made);
      return {id:m.id,mercenary:m,item:made,tier,masterpiece:gems.masterpiece,used:items.map(i=>i.name)};
    }
    const force=m=>camp.statOf?Number(camp.statOf(m,"Force"))||0:stat(m,"Force");
    // L'outil (Idan, 2027-01-01 : « un bonus / malus en fonction de la hachette et du pic de guerre. Genre au dessus /
    // dessous de 50 ») : camp-buildings.json, outil_travail ; sa valeur montrée (arme + catégorie) ;
    // × 1 + (valeur − 50) ÷ 100, jamais sous 0.
    const TOOL=ROW?.outil_travail||null,arms=Martial.createMartial(reference);
    const toolValue=m=>TOOL?arms.weaponValue(TOOL,n=>Number(m?.skills?.martial?.[n])||0):null;
    const toolFactor=m=>TOOL?Math.max(0,1+(toolValue(m)-C.toolRef)/C.toolDivisor):1;
    const workerOutput=(state,m)=>Math.round(C.workerYield*Math.pow(Math.max(0,force(m))/C.forceRef,C.forceExponent)
      *toolFactor(m)*hallFactor(state));
    // Chaque matin : ceux qui travaillent aujourd'hui rapportent. Blessé, il garde son travail sans y travailler ; un fatigué
    // travaille (« Le travail, c'est la santé »).
    function morning(state){
      const list=entriesOf(state);
      for(let i=list.length-1;i>=0;i--) if(!memberOf(state,list[i].id)) list.splice(i,1);
      const report=atWork(state).map(worker=>({id:worker.id,mercenary:memberOf(state,worker.id)}));
      // Au Palais : de l'or, chacun selon son Charisme et sa réputation (et le Maître des plaisirs).
      if(COURSE.effect==="gold"){
        let gold=0;
        for(const r of report){ r.gold=earnings(state,r.mercenary); gold+=r.gold; }
        state.company.gold=(Number(state.company.gold)||0)+gold;
        return {workers:report,gold,xp:xpGains};
      }
      // Un atelier et le Labo : ce qu'ils forgent, au plus les débouchés, au prorata.
      const shared=()=>{
        const {cap,shares}=craftShares(state,report.map(r=>r.mercenary));
        report.forEach((r,i)=>Object.assign(r,shares[i]));
        // L'XP de son métier : 0,5 par PO qu'il forge, avant les débouchés (Idan, 2026-12-31 : « 0,5 XP par PO ») ; autant
        // à Artisanat, comme une catégorie (Compagnon animal reçoit l'XP de chaque famille).
        for(const r of report){ const xp=r.output*C.craftXpPerGold; r.xp={...(xpGains||{}),[METIER.competence]:xp,[CRAFT_FAMILY]:xp}; }
        return cap;
      };
      // Un atelier : l'or ; le surplus vers son sac.
      if(COURSE.effect==="craft"){
        const cap=shared();
        let gold=0,fragments=0;
        for(const r of report){
          gold+=r.gold;
          // Sans matière (l'Enchanteur) : des fragments de gemmes au stock de la compagnie.
          if(MATTER) r.items=forgeItems(state,entryOf(state,r.id),r.output-r.gold);
          else fragments+=r.fragments=forgeFragments(state,entryOf(state,r.id),r.output-r.gold);
        }
        state.company.gold=(Number(state.company.gold)||0)+gold;
        const made=working(state).filter(e=>craftsOn(e,state.day)&&present(state,e)).map(e=>craftOne(state,e)).filter(Boolean);
        return {workers:report,gold,market:Math.round(cap),tier:craftTier(state),matiere:METIER?.matiere||null,xp:xpGains,made,fragments};
      }
      // Au Labo : l'XP du travail (Idan, 2027-01-01 : « Rajoute simplement de l'xp en resistance au poison pour les
      // alchimistes. 5xp / par jour ») ; leur part dans la cagnotte, et les potions qu'elle paie, pour l'Intendance.
      if(COURSE.effect==="alchemy"){
        const cap=METIER?shared():0;
        const brewed=report.reduce((sum,r)=>sum+(Number(r.gold)||0),0);
        const potions=METIER&&report.length?brew(state,brewed):[];
        stockOf(state).push(...potions);
        return {workers:report,brewed,market:Math.round(cap),tier:craftTier(state),potions,xp:xpGains};
      }
      // Cabane et Guilde : du bois ou de la pierre, ce que rapportent ses ouvriers.
      const resource=COURSE.resource;
      let total=0;
      for(const r of report){ r.output=workerOutput(state,r.mercenary); total+=r.output; }
      state.company[resource]=(Number(state.company[resource])||0)+total;
      return {workers:report,resource,factor:hallFactor(state),total,xp:xpGains};
    }

    return {constants:C,HALL:hall,course,resource:COURSE.resource||null,slots,entriesOf,entryOf,working,busyReason,tomorrowReason,
      reputationLevel,earnings,canSend,send,withdraw,cancel:withdraw,morning,hallFactor,workerOutput,xpGains,tool:TOOL,
      toolValue,toolFactor,
      metier:METIER,potOf,potionT1,potionChance,craftSkill,craftOutput,marketFactor,market,craftTier,craftShares,craftEarnings,
      recipeCap,craftChoices,canCraft,craftQueue,planCraft,cancelCraft,craftSlots,
      socketChoices,socketCost,socketChance,canSocket,planSocket,
      copies:COPIES,copyChoices,copyDays,canCopy,planCopy,daysLeft,queueDays};
  }

  return {createLumberRules,HALL,COURSES,CRAFTS};
});
