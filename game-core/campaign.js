"use strict";

// État de partie persistant (07-architecture.md) et horloge stratégique unique AdvanceTime(days),
// résolue jour par jour (10-mission-time-and-unavailability.md). L'état est un objet JSON pur.
(function(root,factory){
  const history=typeof module!=="undefined"&&module.exports?require("./history.js"):root.MercenairesHistory;
  const regeneration=typeof module!=="undefined"&&module.exports?require("./regeneration.js"):root.MercenairesRegeneration;
  // Entraînement libre à l'École de magie (facultatif hors du jeu : une page sans ce script n'a pas d'entraînement).
  const training=typeof module!=="undefined"&&module.exports?require("./school-training.js"):root.MercenairesSchoolTraining;
  // Apprentissage des sorts à l'École (facultatif de même).
  const study=typeof module!=="undefined"&&module.exports?require("./spell-study.js"):root.MercenairesSpellStudy;
  // Postes du camp : le directeur de l'École et les maîtres.
  const posts=typeof module!=="undefined"&&module.exports?require("./camp-posts.js"):root.MercenairesCampPosts;
  // Ports d'armure : pas d'armure sans son port.
  const armorPorts=typeof module!=="undefined"&&module.exports?require("./armor-ports.js"):root.MercenairesArmorPorts;
  // Apprendre un port d'armure à l'Académie (facultatif hors du jeu, comme l'apprentissage des sorts).
  const armorStudy=typeof module!=="undefined"&&module.exports?require("./armor-study.js"):root.MercenairesArmorStudy;
  // Cabane du bûcheron et Guilde des mineurs : le bois et la pierre de chaque matin (facultatif hors du jeu, de même).
  const lumber=typeof module!=="undefined"&&module.exports?require("./lumber.js"):root.MercenairesLumber;
  // L'agenda : les apprentissages et les corvées qui retiennent un mercenaire au camp, en une seule liste.
  const agenda=typeof module!=="undefined"&&module.exports?require("./agenda.js"):root.MercenairesAgenda;
  // Le Cachot : on peut y jeter n'importe quel membre (facultatif hors du jeu, de même).
  const dungeon=typeof module!=="undefined"&&module.exports?require("./dungeon.js"):root.MercenairesDungeon;
  // La désertion : le test du matin, la Tour de guet, la scène (facultatif hors du jeu, de même).
  const desertion=typeof module!=="undefined"&&module.exports?require("./desertion.js"):root.MercenairesDesertion;
  // La renégociation salariale : une étoile gagnée, il vient réclamer (facultatif hors du jeu, de même).
  const salaryReview=typeof module!=="undefined"&&module.exports?require("./salary-review.js"):root.MercenairesSalaryReview;
  // La politique sociale : le salaire des blessés et des corvées, leur affinité.
  const socialPolicy=typeof module!=="undefined"&&module.exports?require("./social-policy.js"):root.MercenairesSocialPolicy;
  // Les Écuries : les montures capturées, leur entretien (facultatif hors du jeu, de même).
  const stables=typeof module!=="undefined"&&module.exports?require("./stables.js"):root.MercenairesStables;
  // Apprivoiser une monture à la Grange du dresseur (facultatif hors du jeu, de même).
  const taming=typeof module!=="undefined"&&module.exports?require("./taming.js"):root.MercenairesTaming;
  // La Cantine, salle de la Taverne : le plat du jour (facultatif hors du jeu, de même).
  const canteen=typeof module!=="undefined"&&module.exports?require("./canteen.js"):root.MercenairesCanteen;
  // Le Mémorial : les morts de la compagnie (facultatif hors du jeu, de même).
  const memorial=typeof module!=="undefined"&&module.exports?require("./memorial.js"):root.MercenairesMemorial;
  // Le Défi du capitaine : le combat singulier (facultatif hors du jeu, de même).
  const duel=typeof module!=="undefined"&&module.exports?require("./duel.js"):root.MercenairesDuel;
  // La Cave (Idan, 2026-11-10) : la bagarre du jour et les paris.
  const cellar=typeof module!=="undefined"&&module.exports?require("./cellar.js"):root.MercenairesCellar;
  // Les dettes (Idan, 2026-11-10) : la caisse ne descend jamais sous 0 ; ce qu'elle ne paie pas est dû au mercenaire.
  const debts=typeof module!=="undefined"&&module.exports?require("./debts.js"):root.MercenairesDebts;
  // La mutinerie (Idan, 2026-11-10) : ceux à qui l'on doit de l'argent viennent le réclamer au capitaine.
  const mutiny=typeof module!=="undefined"&&module.exports?require("./mutiny.js"):root.MercenairesMutiny;
  // L'usurier (Idan, 2026-11-11) : l'emprunt, l'échéance, les voleurs.
  const usurer=typeof module!=="undefined"&&module.exports?require("./usurer.js"):root.MercenairesUsurer;
  // Les progrès (Idan, 2026-11-29) : ce qui monte et baisse chez chacun, depuis son recrutement (facultatif hors du jeu).
  const progressHistory=typeof module!=="undefined"&&module.exports?require("./progress-history.js"):root.MercenairesProgressHistory;
  // Le livre de comptes de chacun (Idan, 2026-12-10 : l'onglet Contrat) et la valeur du butin (facultatifs hors du jeu).
  const ledger=typeof module!=="undefined"&&module.exports?require("./ledger.js"):root.MercenairesLedger;
  const itemValue=typeof module!=="undefined"&&module.exports?require("./item-value.js"):root.MercenairesItemValue;
  // Le marchand du village (Idan, 2026-12-23) : son étal, le cours du bois et de la pierre (facultatif hors du jeu).
  const villageMarket=typeof module!=="undefined"&&module.exports?require("./village-market.js"):root.MercenairesVillageMarket;
  const stars=typeof module!=="undefined"&&module.exports?require("./stars.js"):root.MercenairesStars;
  // Le salaire du contrat (tavern.js, contractSalary).
  const tavernModule=typeof module!=="undefined"&&module.exports?require("./tavern.js"):root.MercenairesTavern;
  // Le gabarit (body-size.js).
  const bodySize=typeof module!=="undefined"&&module.exports?require("./body-size.js"):root.MercenairesBodySize;
  const words=typeof module!=="undefined"&&module.exports?require("./recruit-dialogue.js"):root.MercenairesRecruitDialogue;
  // Les contrats de garde du corps (Idan, 2026-12-30) : le client du matin, ses prérequis (facultatif hors du jeu).
  const guardContracts=typeof module!=="undefined"&&module.exports?require("./guard-contracts.js"):root.MercenairesGuardContracts;
  // Les rôles (Idan, 2026-12-30) : officier, travail ou entraînement, un seul à la fois.
  const roles=typeof module!=="undefined"&&module.exports?require("./roles.js"):root.MercenairesRoles;
  // Le conseil de construction de l'intendant (Idan, 2026-12-31 ; facultatif hors du jeu).
  const buildingAdvice=typeof module!=="undefined"&&module.exports?require("./building-advice.js"):root.MercenairesBuildingAdvice;
  const api=factory(history,regeneration,training,study,posts,armorPorts,armorStudy,lumber,agenda,dungeon,desertion,salaryReview,socialPolicy,stables,taming,canteen,memorial,duel,cellar,debts,mutiny,usurer,progressHistory,ledger,itemValue,villageMarket,stars,words,bodySize,tavernModule,guardContracts,roles,buildingAdvice);
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.MercenairesCampaign=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(History,Regeneration,Training,Study,Posts,ArmorPorts,ArmorStudy,Lumber,Agenda,Dungeon,Desertion,SalaryReview,SocialPolicy,Stables,Taming,Canteen,Memorial,Duel,Cellar,Debts,Mutiny,Usurer,ProgressHistory,Ledger,ItemValue,VillageMarket,Stars,Words,BodySize,TavernModule,GuardContracts,Roles,BuildingAdvice){
  // Les constantes de formula-constants.json (reference-tables.js).
  const Tables=globalThis.MercenairesTables||require("./reference-tables.js");
  // Les tirages au hasard (random.js).
  const Random=globalThis.MercenairesRandom||require("./random.js");
  // Les places d'un lieu du camp (camp-places.js : 1 + 2 + … + niveau).
  const CampPlaces=globalThis.MercenairesCampPlaces||require("./camp-places.js");
  // Sauvegarde : l'état de partie complet, sérialisé en JSON avec un format et une version.
  // La trace de génération des mercenaires (détail de calcul pour le Design Lab, ~85 % du poids)
  // n'est pas sauvegardée : un mercenaire passe d'environ 36 Ko à 5 Ko.
  const SAVE_FORMAT="mercenaires-save";
  const SAVE_VERSION=1;

  function withoutGenerationTrace(key,value){
    return key==="generationTrace"?undefined:value;
  }

  function serializeCampaign(state,extra={}){
    return JSON.stringify({
      format:SAVE_FORMAT,
      version:SAVE_VERSION,
      savedAt:new Date().toISOString(),
      day:state.day,
      company:state.company.name,
      state,
      extra
    },withoutGenerationTrace);
  }

  function restoreCampaign(text){
    let data;
    try{ data=JSON.parse(text); }catch(error){ return {ok:false,reason:"Sauvegarde illisible."}; }
    if(data?.format!==SAVE_FORMAT) return {ok:false,reason:"Ce n'est pas une sauvegarde de Mercenaires."};
    if(data.version!==SAVE_VERSION) return {ok:false,reason:"Version de sauvegarde non prise en charge : "+data.version+"."};
    const state=data.state;
    if(!Number.isInteger(state?.day)||!Array.isArray(state?.company?.roster)||!Array.isArray(state?.tavern?.candidates)){
      return {ok:false,reason:"Sauvegarde incomplète."};
    }
    return {ok:true,state,extra:data.extra||{},savedAt:data.savedAt||null};
  }


  // generator : createGenerator(...) ; tavern : createTavernRules(...) ; reference : data/reference/ ;
  // biographies (facultatif) : createBiographyRules(...) de game-core/biography.js.
  // avatars (facultatif) : createAvatarRules(...) de game-core/avatars.js.
  // progression (facultatif) : createProgressionRules(...) de game-core/progression.js.
  // affinity (facultatif) : createAffinityRules(...) de game-core/affinity.js (négociation à la Taverne).
  // missions (facultatif) : createMissionRules(...) de game-core/missions.js (tableau des contrats de la Taverne).
  // lieutenants : règles des lieutenants (lieutenants.js) ; leurs demandes de la veille sont jouées chaque matin.
  // bodyguard : règles des missions de garde du corps (bodyguard.js).
  // merchants (facultatif) : createMerchantRules(...) de game-core/merchants.js (le marchand du jour, doc 18).
  function createCampaignRules({generator,tavern,reference,biographies=null,avatars=null,progression=null,affinity=null,names=null,missions=null,lieutenants=null,bodyguard=null,magic=null,merchants=null,statOf=null,animalValueOf=null,random=Math.random,marketRandom=Math.random}){
    const STARTING_GOLD=Tables.constant(reference,"company.gold.initial",10000);
    // Les progrès de chacun (progress-history.js) : relevés au recrutement puis à chaque passage du jour.
    const progressRules=ProgressHistory?ProgressHistory.createProgressHistoryRules({reference,progression}):null;
    // De la réputation de carrière (la part qui s'ajoute à la réputation calculée ; progression.js, applyReputation).
    function addCareerReputation(m,amount){
      if(!m||!amount) return;
      m.reputationCareerDelta=(Number(m.reputationCareerDelta)||0)+amount;
      m.reputation=(Number(m.reputation)||0)+amount;
      if(m.reputationBreakdown) m.reputationBreakdown.careerDelta=m.reputationCareerDelta;
    }
    // Des points d'XP par nom de caractéristique, de résistance ou de compétence ({Force: 5, Hachette: 5, « Résistance au
    // poison »: 5}), au format de progression.js : une arme, une catégorie ou un style gagné fait reculer les autres, comme
    // au combat et à l'entraînement (progression.martialSpread). Ce qu'il n'a pas est ignoré. La cause va à l'onglet
    // Évolution.
    function gainNamedXp(m,gains,cause){
      if(!m||!gains||!progression) return;
      const xp={};
      for(const [name,value] of Object.entries(gains)){
        if(m.stats&&name in m.stats){ (xp.stats||(xp.stats={}))[name]=value; continue; }
        if(m.resistances&&name in m.resistances){ (xp.resistances||(xp.resistances={}))[name]=value; continue; }
        const group=Object.keys(m.skills||{}).find(g=>name in (m.skills[g]||{}));
        if(group) ((xp.skills||(xp.skills={}))[group]||(xp.skills[group]={}))[name]=value;
      }
      if(xp.skills?.martial&&progression.martialSpread) xp.skills.martial=progression.martialSpread(m,xp.skills.martial);
      const apply=()=>progression.apply(m,xp);
      if(progressRules) progressRules.track(m,cause,apply); else apply();
    }
    // Le livre de comptes de chacun (ledger.js ; Idan, 2026-12-10 : l'onglet Contrat) : ce qu'il coûte, touche, rapporte.
    const ledgerRules=Ledger?Ledger.createLedgerRules():null;
    const itemValues=ItemValue?ItemValue.createItemValues({reference}):null;
    // Le marchand du village (Idan, 2026-12-23 ; village-market.js) : il faut le générateur pour son étal. Son hasard est à
    // part (marketRandom) : ses tirages de chaque matin ne décalent pas ceux du reste de la campagne.
    const villageRules=VillageMarket&&generator?.createItemByName?VillageMarket.createVillageMarket({reference,generator,random:marketRandom}):null;
    // Le prix du jour d'une unité de bois ou de pierre : le cours du village (Idan, 2026-12-23 : les corvées comptent au
    // cours du jour) ; sans lui, une constante.
    const resourcePrice=(state,resource)=>villageRules?villageRules.price(state,resource)
      :Tables.constant(reference,`economy.resources.${resource}_price`,1);
    // La cause de ce qu'une source fait bouger (Idan, 2026-12-09 : « Entraînement 56 % » ; affinées le 2026-12-10 ;
    // progress-history.js, track) : l'entraînement et sa salle, les apprentissages (sort, port d'armure, empoisonnement),
    // l'apprivoisement, soigner les blessés, la bonne alimentation ; en mission, chaque action (missionCause). Les baisses
    // d'écoles et d'armes, l'enseignement ont leur propre cause (progress-history.js).
    const tracked=(state,cause,fn)=>progressRules?progressRules.trackAll(rosterOf(state),cause,fn):fn();
    // La salle où il s'est entraîné ce matin : « Entraînement : Ludus ».
    const trainingCause=(m,key,delta,result)=>{
      const code=(result?.entries||[]).find(e=>e.id===m.id)?.code;
      return code?"entrainement:"+code:"entrainement";
    };
    // En mission (Idan, 2026-12-10) : la magie au combat (sorts, écoles, Puissance magique, mana dépensé) ; la lâcheté
    // (la Vitesse de la fuite), les ennemis vaincus (le Charisme des adversaires abattus), les tirs (la Perception des
    // tirs de loin) ; tout le reste, le combat en mission (why : l'XP de chaque caractéristique par cause,
    // progression.gains). Un combat au camp (défi, mutinerie, voleurs, la Cave) : le combat au camp, la magie à part.
    const missionCause=(why,camp)=>(m,key)=>{
      const group=key.slice(0,key.indexOf(":")),name=key.slice(key.indexOf(":")+1);
      if(group==="magic"||group==="spell") return "magie_combat";
      const weights=group==="stats"?why[name]:null;
      if(camp) return weights&&Object.keys(weights).every(k=>k==="magie_combat")?"magie_combat":"combat_camp";
      return weights||"combat_mission";
    };
    // Bois et pierre (Idan, 2026-11-18 : « Stock de départ : fixe à 500 pour l'instant »).
    const STARTING_WOOD=Tables.constant(reference,"camp.resources.start_wood",1000);
    const STARTING_STONE=Tables.constant(reference,"camp.resources.start_stone",1000);
    // Régénération (sang de troll ; Idan, 2026-11-01) : une blessure guérit plus vite au camp (regeneration.js).
    const regeneration=Regeneration?Regeneration.createRegenerationRules({reference}):null;
    // Dispensaire (Idan, 2026-11-01) : la durée, déjà bornée de 7 à 60 jours, × (1 − 10 % par niveau), au moins 1 jour.
    const woundDaysFor=(mercenary,days,state=null)=>{
      const base=regeneration?regeneration.campDays(mercenary,days):days;
      const factor=state?woundCareFactor(state):1;
      return factor<1&&base>0?Math.max(1,Math.ceil(base*factor-1e-9)):base;
    };
    // Médecin (Idan, 2026-11-01 ; nomination : medic.js) : en poste, il raccourcit les blessures de Médecine / 250, en
    // plus du Dispensaire ; il apporte sa Médecine en Renommée ; il gagne 40 XP de Médecine par jour de blessure guéri.
    const MEDIC={divisor:Tables.constant(reference,"medic.wound.skill_divisor",250),renown:Tables.constant(reference,"medic.renown.skill_share",1),
      xpPerDay:Tables.constant(reference,"medic.xp.per_wound_day",40)};
    function medicOf(state){
      const id=state?.company?.medicId;
      return id==null?null:(state.company.roster||[]).find(m=>m.id===id)||null;
    }
    // Un officier blessé garde son poste, sans son effet (Idan, 2026-12-30 : « Blessé l'empêche d'avoir les gains de son
    // rôle » ; « Oui ! » pour les officiers) : le médecin, le directeur, les maîtres.
    const onDuty=m=>m&&m.recovery?.kind!=="wounded"?m:null;
    // L'intendant (Idan, 2027-01-01 : « Celui qui a le poste d'intendant gagne une compétence : Détection des objets :
    // Chaque objet du coffre a son niveau d'intendance / 10 % de chance de gagner un tier (sauf s'il n'existe pas de tier
    // supérieur pour cet objet). Il gagne 5xp d'intendance par jour ») : en poste et pas blessé.
    const STEWARD={detectionDivisor:Tables.constant(reference,"steward.detection.divisor",10),
      xpPerDay:Tables.constant(reference,"steward.xp.per_day",5)};
    const stewardOnDuty=state=>onDuty(intendantOf(state));
    // Au retour de l'escouade, les objets du coffre arrivent à l'Intendance (pas le butin des morts) : ceux qu'il repère
    // gagnent un tier (item-value.js, hasTierAbove). Rien ne l'annonce : le joueur ne voit jamais le tier.
    function detectChestItems(state,items){
      const steward=stewardOnDuty(state);
      const chance=Math.max(0,Number(steward?.skills?.camp?.Intendance)||0)/STEWARD.detectionDivisor;
      if(!steward||!itemValues||!(chance>0)) return [];
      const found=[];
      for(const item of items){
        if(!itemValues.hasTierAbove(item)||!(random()*100<chance)) continue;
        item.tier=Number(item.tier)+1;
        found.push(item);
      }
      return found;
    }
    const medicSkill=state=>Math.max(0,Number(onDuty(medicOf(state))?.skills?.camp?.["Médecine"])||0);
    function medicCareFactor(state){ return onDuty(medicOf(state))?Math.max(0,1-medicSkill(state)/MEDIC.divisor):1; }
    function medicRenown(state){ return onDuty(medicOf(state))?Math.round(MEDIC.renown*medicSkill(state)):0; }
    // Directeur de l'École de magie (Idan, 2026-11-01) et maîtres du Ludus, de l'Académie et du Cercle (Idan, 2026-11-03) ;
    // nomination : school-director.js ; postes : camp-posts.js. Chacun aide à l'entraînement libre dans son bâtiment.
    const postOf=(state,m)=>Posts?Posts.postOf(state,m):null;
    function directorOf(state){
      const id=state?.company?.directorId;
      return id==null?null:(state.company.roster||[]).find(m=>m.id===id)||null;
    }
    // À leur poste (intendant, médecin, directeur de l'École, maîtres) : ni entraînement libre, ni corvée. Les
    // maîtres et l'intendant partent en mission (Idan, 2026-12-01 : « Les maîtres des écoles ou même l'intendant peuvent
    // partir en mission. C'est trop coûteux sinon et ça permet de naturellement tourner. La seule contrainte pour eux, c'est
    // qu'ils ne peuvent pas avoir une occupation autre… le maître peut s'absenter pour aller se battre mais pas
    // s'entraîner ») ; le médecin aussi (« oui le médecin, en première ligne ! »). Leur poste compte pendant leur absence
    // (« comme si de rien n'était. Ils bossent en remote depuis la forêt ! ») ; ils peuvent apprendre (« non trop
    // restrictif »).
    // Depuis les rôles (Idan, 2026-12-30 : « Rôle : Officier ( plus spécifiquement, Lieutenant, Medecin, Maitre des
    // lames...) ») : un officier, lieutenant compris, n'a pas d'autre rôle (roles.js) ; les apprentissages sont un
    // sous-rôle de l'entraînement.
    const offField=(state,m)=>Boolean(m)&&(m.id===state.company.intendantId||(state.company.medicId!=null&&m.id===state.company.medicId)
      ||Boolean(postOf(state,m))||(state.company.lieutenantIds||[]).includes(m.id));
    // Fatigue au retour (mission, garde du corps). Qualité du dortoir d'abord (Idan, 2026-11-08 : « La qualité du dortoir
    // réduit la fatigue de 10 % par niveau » ; dormitory-quality.json, fatigue) : arrondi au jour supérieur, et au niveau
    // 10, plus de fatigue du tout (0 jour). Puis les Bains chauds (Idan, 2026-11-01) : un jour de moins par niveau, au
    // moins 1 jour. Nos animaux ne dorment pas au dortoir : {dormitory:false} (Écuries, Chenil), les Bains seulement.
    function fatigueDaysFor(days,state,{dormitory=true}={}){
      const cut=dormitory?dormitoryFatigueCut(state):0;
      const left=Math.ceil((Number(days)||0)*(100-cut)/100);
      if(left<=0) return 0;
      return Math.max(1,left-fatigueRelief(state));
    }
    // Un retour fatigué : la récupération, ou null s'il n'y a plus de fatigue du tout.
    const fatigueRecovery=(days,state)=>{
      const daysLeft=fatigueDaysFor(days,state);
      return daysLeft>0?{kind:"fatigued",daysLeft,sinceDay:state.day}:null;
    };
    // Les jours d'indisponibilité au camp d'un résultat de fin de mission (mission-end.js) : sa blessure selon la
    // régénération, le Dispensaire et le médecin ; sa fatigue selon le dortoir et les Bains (0 : reposé). Le bilan de
    // l'écran de mission affiche ces jours-là, pas les jours bruts.
    function recoveryDaysFor(state,mercenary,result){
      if(!result||result.dead) return 0;
      if(result.wounded) return woundDaysFor(mercenary,result.woundDays,state);
      return fatigueDaysFor(result.fatigueDays,state);
    }
    const STARTING_DORMITORY_CAPACITY=Tables.constant(reference,"camp.dormitory.initial_capacity",25);
    // Le Village (Idan, 2026-12-30 : « au début, elle est de 1 ») : son niveau compte dans la chance des contrats de garde.
    const VILLAGE_START_LEVEL=Tables.constant(reference,"village.level.start",1);
    const RENOWN_RANK_EXPONENT=Tables.constant(reference,"company.renown.rank_exponent",1.5);
    const RENOWN_HERITAGE_SHARE=Tables.constant(reference,"company.renown.heritage_share",0.2);
    // Qualité des recrues (14 §5 ; Idan, 2026-10-20) : le tavernier présente le meilleur de N prétendants,
    // N = 1 + ⌊(Renommée − 500) / 250⌋, borné de 1 à 5.
    const SUITORS={base:Tables.constant(reference,"tavern.renown.suitors_base",500),
      step:Tables.constant(reference,"tavern.renown.suitors_step",250),max:Tables.constant(reference,"tavern.renown.suitors_max",5)};
    function rosterOf(state){ return state.company.roster; }

    // Renommée de compagnie (09 §2 ; Idan, 2026-10-20, issue #111). Les membres vivants autres que le
    // capitaine sont classés par réputation décroissante ; le rang i compte pour réputation / i^1,5. Le capitaine est
    // toujours 1er (100 %) : le meilleur mercenaire est 2e (Idan, 2026-11-08 : « on descend d'un cran »).
    // À réputation égale, le plus ancien dans la compagnie (ordre du roster) est mieux classé.
    function renownRanking(state){
      return rosterOf(state)
        .filter(m=>m.id!==state.company.captainId)
        .map((m,seniority)=>({m,seniority,reputation:Number(m.reputation)||0}))
        .sort((a,b)=>b.reputation-a.reputation||a.seniority-b.seniority)
        .map(({m,reputation},index)=>({
          id:m.id,name:m.name,reputation,rank:index+2,
          contribution:reputation/Math.pow(index+2,RENOWN_RANK_EXPONENT)
        }));
    }

    // Renommée = réputation entière du capitaine + parts pondérées des membres vivants + héritage des morts.
    // Pas de plafond ; l'héritage ne se perd pas.
    function companyRenown(state){
      const captain=rosterOf(state).find(m=>m.id===state.company.captainId);
      const ranking=renownRanking(state);
      const heritageEntries=state.company.renownHeritage||[];
      const parts={
        captain:Number(captain?.reputation)||0,
        members:ranking.reduce((sum,x)=>sum+x.contribution,0),
        heritage:heritageEntries.reduce((sum,x)=>sum+(Number(x.heritage)||0),0),
        // Points de mission (doc 09 §2) : pour l'instant, la renommée perdue sur un contrat échoué (doc 17 §8).
        missions:Number(state.company.missionRenown)||0,
        // Camp (Idan, 2026-10-25) : la Renommée des niveaux de qualité atteints par le dortoir.
        camp:dormitoryQualityRenown(state),
        // Médecin (Idan, 2026-11-01) : sa Médecine, tant qu'il est en poste.
        medic:medicRenown(state)
      };
      return {total:parts.captain+parts.members+parts.heritage+parts.missions+parts.camp+parts.medic,parts,ranking,heritageEntries};
    }

    // Biographie figée sur le mercenaire ; une bio n'est jamais réutilisée dans une même sauvegarde,
    // même après la mort de son mercenaire (proposition Chatty, doc 15). Seuls les membres de la
    // compagnie en ont une : la bio est découverte au recrutement, pas à la Taverne (Idan, 2026-10-04).
    function assignBiography(state,mercenary){
      // Un personnage unique (Cruxor) garde ce qu'il a : pas de biographie tirée.
      if(!biographies||mercenary.biography?.id||mercenary.unique) return mercenary.biography||null;
      state.biographiesUsed=state.biographiesUsed||[];
      const used=new Set(state.biographiesUsed);
      const bio=biographies.assign(mercenary,used);
      if(bio&&!state.biographiesUsed.includes(bio.id)) state.biographiesUsed.push(bio.id);
      return bio;
    }

    // Avatars (décisions Idan du 2026-10-04) : attribués dès la création de la compagnie et dès
    // l'arrivée à la Taverne, puisque la carte du candidat montre son visage. Un visage n'est jamais
    // porté par deux mercenaires présents (compagnie et Taverne) ; un candidat qui repart libère le
    // sien ; celui d'un mort n'est plus attribué (state.avatarsRetired).
    function avatarsInUse(state){
      const present=[...rosterOf(state),...state.tavern.candidates.map(c=>c.mercenary)];
      return new Set([...present.map(m=>m.avatar?.id).filter(Boolean),...(state.avatarsRetired||[])]);
    }

    // Le nom généré suit le sexe donné par l'avatar (Idan, 2026-10-21 ; game-core/names.js).
    function assignAvatar(state,mercenary){
      // Un personnage unique (Cruxor) garde son portrait, qui n'est pas au catalogue.
      if(mercenary.unique) return mercenary.avatar||null;
      const avatar=avatars?avatars.assign(mercenary,avatarsInUse(state)):(mercenary.avatar||null);
      names?.fitSex(mercenary);
      return avatar;
    }

    // Parties sauvegardées avant les avatars, nouveaux avatars ajoutés au catalogue, avatar retiré du
    // catalogue ou dont les fichiers ont changé : on complète. Renvoie true si l'état a changé, pour que
    // l'interface sauvegarde.
    function ensureAvatars(state){
      if(!avatars) return false;
      const everyone=()=>[...rosterOf(state),...state.tavern.candidates.map(c=>c.mercenary)];
      const snapshot=()=>JSON.stringify(everyone().map(m=>[m.avatar||null,m.sex||null]));
      const before=snapshot();
      state.avatarsRetired=state.avatarsRetired||[];
      for(const m of everyone()) assignAvatar(state,m);
      return snapshot()!==before;
    }

    // Parties sauvegardées avant les biographies : on complète les membres qui n'en ont pas.
    // Renvoie true si l'état a changé, pour que l'interface le sauvegarde aussitôt (review Chatty, PR #34).
    function ensureBiographies(state){
      const before=JSON.stringify(state.biographiesUsed||null);
      state.biographiesUsed=state.biographiesUsed||[];
      const everyone=[...rosterOf(state),...state.tavern.candidates.map(c=>c.mercenary)];
      for(const m of everyone){
        if(m.biography?.id&&!state.biographiesUsed.includes(m.biography.id)) state.biographiesUsed.push(m.biography.id);
      }
      for(const m of rosterOf(state)) assignBiography(state,m);
      return JSON.stringify(state.biographiesUsed)!==before;
    }

    // Parties sauvegardées avant le stock d'armes de départ (Idan, 2026-10-23) : la compagnie reçoit le sien,
    // tiré pour son capitaine. Renvoie true si l'état a changé, pour que l'interface sauvegarde.
    // Parties sauvegardées avant l'historique (Idan, 2026-10-24) : chaque membre reçoit le sien, à partir de son jour
    // d'arrivée (contrat), sans les missions passées, qui n'ont pas été comptées. Renvoie true si l'état a changé.
    function ensureHistories(state){
      let changed=false;
      for(const m of rosterOf(state)){
        if(m.history) continue;
        const since=Number(m.contract?.signedDay)||1;
        History.historyOf(m,since);
        if(m.id===state.company.captainId) History.record(m,since,"founded");
        else History.record(m,since,"joined",{initial:Boolean(m.contract?.initial)});
        changed=true;
      }
      return changed;
    }

    // Armures, bottes, ceintures, amulettes, capes, gants, culottes et bagues du stock (Idan, 2026-10-24) : donnés une seule
    // fois, même à
    // une partie commencée avant.
    // Arme à deux mains (Idan, 2026-10-25 : la fronde passe à deux mains) : dans une partie commencée avant, l'objet tenu
    // en main secondaire avec elle retourne à l'Intendance, sans propriétaire.
    const TWO_HANDED=new Set((reference?.weapons?.rows||[]).filter(w=>w.prise==="2 mains").map(w=>w.nom));
    function ensureTwoHandedGrips(state){
      let changed=false;
      for(const m of rosterOf(state)){
        const slots=m.equipment?.slots||{},held=id=>(m.items||[]).find(item=>item.id===id)||null;
        for(const set of [1,2]){
          const main=held(slots[`weapon_set_${set}_main`]),off=held(slots[`weapon_set_${set}_off`]);
          if(!main||!off||!TWO_HANDED.has(main.name)) continue;
          m.items=m.items.filter(item=>item!==off);
          slots[`weapon_set_${set}_off`]=null;
          if(!Array.isArray(state.company.stock)) state.company.stock=[];
          state.company.stock.push({...off,owner:null,slot:null});
          changed=true;
        }
      }
      return changed;
    }

    // Combat à une main (Idan, 2026-11-02) : dans une partie commencée avant, les mercenaires et les candidats de la Taverne
    // reçoivent le style, comme à la génération mais sans tirage : leur meilleure arme de mêlée à une main.
    const ONE_HAND_MELEE=(reference?.weapons?.rows||[]).filter(w=>["1 main","Au choix"].includes(w.prise)
      &&!/Armes de tir|Armes à feu|Boucliers/.test(String(w.domaine||""))).map(w=>w.nom);
    function ensureOneHandedStyle(state){
      let changed=false;
      for(const m of [...rosterOf(state),...(state.tavern?.candidates||[]).map(c=>c.mercenary)]){
        const martial=m?.skills?.martial;
        if(!martial||"Combat à une main" in martial) continue;
        martial["Combat à une main"]=Math.max(0,...ONE_HAND_MELEE.map(name=>Number(martial[name])||0));
        changed=true;
      }
      return changed;
    }
    // Ancienne partie (Idan, 2026-11-03 : sans le port de son type, pas d'armure) : une armure portée sans son port
    // retourne dans l'inventaire du mercenaire, au dortoir.
    const armorPorts=ArmorPorts?ArmorPorts.createArmorPorts(reference):null;
    function ensureArmorPorts(state){
      if(!armorPorts) return false;
      let changed=false;
      for(const m of rosterOf(state)){
        const slots=m?.equipment?.slots,id=slots?.armor;
        const item=id?(m.items||[]).find(x=>x.id===id):null;
        if(!item||armorPorts.canWear(m,item).ok) continue;
        slots.armor=null;
        item.slot=null;
        changed=true;
      }
      return changed;
    }

    // Primes de mission divisées par deux (Idan, 2026-10-25 : « les temps sont durs ») : dans une partie commencée avant,
    // les contrats signés et les négociations en cours à la Taverne, une seule fois.
    function ensureHalvedMissionBonuses(state){
      if(state.company.missionBonusHalved) return false;
      const half=value=>Math.round((Number(value)||0)/2);
      for(const m of rosterOf(state)) if(m.contract&&m.contract.missionBonus!=null) m.contract.missionBonus=half(m.contract.missionBonus);
      for(const candidate of state.tavern?.candidates||[]){
        const n=candidate.negotiation;
        if(!n) continue;
        n.bonus=half(n.bonus);
        if(n.refused) n.refused.bonus=half(n.refused.bonus);
        if(n.agreed) n.agreed.bonus=half(n.agreed.bonus);
      }
      state.company.missionBonusHalved=true;
      return true;
    }

    function ensureStartingStock(state){
      const company=state.company;
      const captain=rosterOf(state).find(m=>m.id===company.captainId);
      let changed=false;
      if(!Array.isArray(company.stock)){
        company.stock=captain?generator.createStartingStock(captain):[];
        changed=true;
      }
      if(!company.startingArmors){
        if(captain) company.stock.push(...generator.createStartingArmorStock(captain));
        company.startingArmors=true;
        changed=true;
      }
      if(!company.startingBoots){
        if(captain) company.stock.push(...generator.createStartingBootsStock(captain));
        company.startingBoots=true;
        changed=true;
      }
      if(!company.startingBelts){
        if(captain) company.stock.push(...generator.createStartingBeltStock(captain));
        company.startingBelts=true;
        changed=true;
      }
      if(!company.startingAmulets){
        if(captain) company.stock.push(...generator.createStartingAmuletStock(captain));
        company.startingAmulets=true;
        changed=true;
      }
      if(!company.startingCapes){
        if(captain) company.stock.push(...generator.createStartingCapeStock(captain));
        company.startingCapes=true;
        changed=true;
      }
      if(!company.startingGloves){
        if(captain) company.stock.push(...generator.createStartingGlovesStock(captain));
        company.startingGloves=true;
        changed=true;
      }
      if(!company.startingPants){
        if(captain) company.stock.push(...generator.createStartingPantsStock(captain));
        company.startingPants=true;
        changed=true;
      }
      if(!company.startingRings){
        if(captain) company.stock.push(...generator.createStartingRingStock(captain));
        company.startingRings=true;
        changed=true;
      }
      // Casques et chapeaux (Idan, 2026-10-25) : 1D6, comme les autres objets à bonus.
      if(!company.startingHelmets){
        if(captain&&generator.createStartingHelmetStock) company.stock.push(...generator.createStartingHelmetStock(captain));
        company.startingHelmets=true;
        changed=true;
      }
      // Potions et fioles (Idan, 2026-10-29) : les parties en cours les reçoivent aussi.
      if(!company.startingPotions){
        if(captain&&generator.createStartingPotionStock) company.stock.push(...generator.createStartingPotionStock(captain));
        company.startingPotions=true;
        changed=true;
      }
      return changed;
    }

    // Noms changés par Idan (data/reference/renamed-names.json : « Nains des plaines » → « Nains du chaos »,
    // « Massue / Gourdin » → « Massue »…). Dans une partie sauvegardée avant, l'ancien nom est remplacé partout
    // où il figure, en valeur (culture, objet, arme de prédilection) comme en clé (compétences), ainsi que
    // l'identifiant de modèle d'une arme. Renvoie true si l'état a changé, pour que l'interface sauvegarde.
    const RENAMES=new Map();
    for(const row of reference?.renamedNames?.rows||[]){
      RENAMES.set(row.ancien,row.nouveau);
      if(row.famille==="arme"&&generator?.normalizeKey) RENAMES.set("weapon:"+generator.normalizeKey(row.ancien),"weapon:"+generator.normalizeKey(row.nouveau));
    }
    function ensureRenamedNames(value){
      if(!value||typeof value!=="object") return false;
      let changed=false;
      for(const key of Object.keys(value)){
        const item=value[key];
        if(typeof item==="string"&&RENAMES.has(item)){ value[key]=RENAMES.get(item); changed=true; }
        else if(item&&typeof item==="object"&&ensureRenamedNames(item)) changed=true;
        if(!Array.isArray(value)&&RENAMES.has(key)){
          const next=RENAMES.get(key);
          if(!(next in value)) value[next]=value[key];
          delete value[key];
          changed=true;
        }
      }
      return changed;
    }

    // Un candidat de la Taverne est généré avec les biais du capitaine, comme tout nouveau mercenaire.
    function suitorCount(state){
      const n=1+Math.floor((companyRenown(state).total-SUITORS.base)/SUITORS.step);
      return Math.max(1,Math.min(SUITORS.max,n));
    }

    // Chaque nouveau candidat est le plus réputé de N prétendants tirés avec le même identifiant.
    function candidateFactory(state){
      return ()=>{
        const captain=captainOf(state);
        const id=state.nextId++;
        let mercenary=null;
        for(let i=suitorCount(state);i>0;i--){
          const suitor=generator.createMercenary({id,captain});
          if(!mercenary||suitor.reputation>mercenary.reputation) mercenary=suitor;
        }
        assignAvatar(state,mercenary);
        return mercenary;
      };
    }

    function captainOf(state){
      return state.company.roster.find(m=>m.id===state.company.captainId)||null;
    }

    // L'escouade initiale est sous contrat (décision Idan, 2026-10-04), aux conditions qu'elle demande :
    // salaire demandé et prime de mission demandée (09-reputation §4 et §6). Le capitaine n'a pas de contrat.
    function giveInitialContract(state,mercenary){
      if(mercenary.contract||mercenary.id===state.company.captainId) return false;
      mercenary.contract={dailySalary:Number(mercenary.salary)||0,missionBonus:tavern.missionBonusDemand(mercenary),signedDay:state.day,initial:true};
      return true;
    }

    // Parties sauvegardées avant les contrats initiaux : on les complète. Renvoie true si l'état a changé.
    function ensureInitialContracts(state){
      let changed=false;
      for(const m of rosterOf(state)) changed=giveInitialContract(state,m)||changed;
      return changed;
    }

    // Masse salariale journalière : tous les membres sous contrat, blessés et fatigués compris.
    // Au cachot, pas de salaire (Idan, 2026-11-04).
    const salaried=state=>rosterOf(state).filter(m=>!m.dungeon);
    // Politique sociale (Idan, 2026-11-04 ; social-policy.js) : un blessé touche le taux des blessés (50 % par défaut) ; le
    // travail, tout son salaire (Idan, 2026-12-30 : plus de curseur pour le travail).
    const social=SocialPolicy?SocialPolicy.createSocialPolicyRules({reference}):null;
    const salaryToday=(state,m)=>TavernModule.contractSalary(m)*(social?social.payFactor(state,m):1);
    function payroll(state){
      return Math.round(salaried(state).reduce((sum,m)=>sum+salaryToday(state,m),0));
    }
    // Le salaire moyen de ses mercenaires (Idan, 2026-11-29 : « Salaire moyen », sur la fiche du capitaine ; « des valeurs
    // qu'on réutilisera à d'autres endroits ») : la moyenne des salaires journaliers de leurs contrats, le capitaine exclu,
    // arrondie à la pièce ; null sans mercenaire.
    function averageSalary(state){
      const list=rosterOf(state).filter(m=>m.id!==state.company.captainId);
      return list.length?Math.round(list.reduce((sum,m)=>sum+TavernModule.contractSalary(m),0)/list.length):null;
    }

    // Les dettes (Idan, 2026-11-10 ; règles : debts.js) : la caisse ne descend jamais sous 0 ; quand elle ne suffit pas,
    // chacun est payé au prorata et le reste lui est dû.
    const baseDebtRules=Debts?Debts.createDebtRules({reference}):null;
    // Rembourser sa dette, c'est lui verser ce qu'on lui devait (son livre de comptes).
    const debtRules=baseDebtRules?{...baseDebtRules,repay(state,id){
      const result=baseDebtRules.repay(state,id),m=rosterOf(state).find(x=>String(x.id)===String(id));
      if(result?.ok&&m&&ledgerRules) ledgerRules.addPaid(m,result.amount,state.day);
      return result;
    }}:null;
    // Payer une note (lines : { creditor, amount, kind }) ; sans le module des dettes, la caisse paie tout.
    function settleBill(state,lines){
      if(debtRules) return debtRules.settle(state,lines,{day:state.day});
      const bill=Math.round(lines.reduce((sum,l)=>sum+(Number(l.amount)||0),0));
      state.company.gold=Math.max(0,(Number(state.company.gold)||0)-bill);
      return {due:bill,paid:bill,owed:0,lines:lines.map(l=>({...l,missing:0})),unpaid:[]};
    }
    const salaryLines=state=>salaried(state).map(m=>({creditor:m,amount:salaryToday(state,m),kind:"salary"})).filter(l=>l.amount>0);
    // L'entretien des montures (Idan, 2026-11-10 : « le mercenaire subvient aux besoins de sa monture en attendant. On lui
    // doit cet argent. Les autres, c'est le dresseur. Sinon, elles sont relâchées ») : la monture d'un mercenaire, on le lui
    // doit ; une monture sans propriétaire, au Dresseur ; sans Dresseur, personne (elle sera relâchée). Celle du capitaine
    // (Idan, 2026-11-10 : « On augmente la dette envers le dresseur. Sinon, on relâche la monture ») : comme une monture
    // sans propriétaire.
    function upkeepLines(state){
      if(!stableRules) return [];
      const trainer=holderOfPost("trainer")(state);
      return stableRules.mountsOf(state).map(item=>{
        const owner=stableRules.ownerOf(state,item);
        const captain=Boolean(owner&&owner.id===state.company.captainId);
        return {creditor:owner&&!captain?owner:trainer||null,amount:stableRules.upkeepOf(item),kind:"upkeep",mount:item,owner:owner||null,captain};
      }).filter(l=>l.amount>0);
    }

    // Salaire journalier versé chaque jour (avec l'entretien des montures, upkeep : true, sur la même note : le prorata
    // vaut pour tous). Chaque jour de blessure, l'affinité d'un blessé sous contrat bouge selon le taux des blessés :
    // (taux − 50) ÷ 25.
    function paySalaries(state,{upkeep=false}={}){
      const paid=salaried(state).filter(m=>TavernModule.contractSalary(m)>0);
      const salaries=salaryLines(state),mounts=upkeep?upkeepLines(state):[];
      const bill=settleBill(state,[...salaries,...mounts]);
      const sum=(list,key)=>list.reduce((s,l)=>s+(Number(l[key])||0),0);
      const billed=bill.lines.filter(l=>l.kind==="salary"),kept=bill.lines.filter(l=>l.kind==="upkeep");
      // Son livre : le salaire du jour (dû, et ce qui a été versé) ; l'entretien de sa monture (dû).
      if(ledgerRules){
        for(const l of billed){ ledgerRules.addDue(l.creditor,"salary",l.amount,state.day); ledgerRules.addPaid(l.creditor,l.amount-(Number(l.missing)||0),state.day); }
        for(const l of kept) if(l.owner&&!l.captain) ledgerRules.addDue(l.owner,"upkeep",l.amount,state.day);
      }
      const total=Math.round(sum(salaries,"amount")),owed=sum(billed,"missing");
      // Sans Dresseur : la monture impayée sans propriétaire, ou celle du capitaine, est relâchée.
      const released=[];
      for(const l of bill.unpaid){
        if(l.kind!=="upkeep"||!stableRules) continue;
        if(l.captain){ stableRules.remove(state,l.mount); released.push(l.mount); }
        else if(!l.owner&&stableRules.release(state,l.mount.id)?.ok) released.push(l.mount);
      }
      const stable=upkeep&&stableRules?{total:Math.round(sum(mounts,"amount")),paid:Math.max(0,Math.round(sum(mounts,"amount"))-sum(kept,"missing")),
        owed:sum(kept.filter(l=>l.creditor),"missing"),
        count:stableRules.mountsOf(state).length+released.length,released,
        debts:kept.filter(l=>l.creditor&&l.missing>0).map(l=>({id:l.creditor.id,name:l.creditor.name,mount:l.mount.petName||l.mount.name,amount:l.missing}))}:null;
      const delta=social?social.woundedAffinity(state):0;
      const wounded=paid.filter(m=>m.id!==state.company.captainId&&isWounded(m)).map(m=>{
        if(delta) m.affinityAcquired=(Number(m.affinityAcquired)||0)+delta;
        return {id:m.id,salary:salaryToday(state,m),affinityDelta:delta||0};
      });
      const debts=billed.filter(l=>l.missing>0).map(l=>({id:l.creditor.id,name:l.creditor.name,amount:l.missing}));
      return {total,paid:Math.max(0,total-owed),owed,count:paid.length,wounded,debts,...(stable?{stable}:{})};
    }

    function createCampaign({captain,squad=[],companyName=null}){
      const ids=[captain,...squad].map(m=>Number(m.id)||0);
      const state={
        day:1,
        nextId:Math.max(0,...ids)+1,
        company:{
          // L'élision de la fiche (recruit-dialogue.js, de).
          name:companyName||"Compagnie "+(Words?Words.de(captain.name):"de "+captain.name),
          gold:STARTING_GOLD,
          wood:STARTING_WOOD,
          stone:STARTING_STONE,
          captainId:captain.id,
          roster:[captain,...squad],
          intendantId:null,
          // Cruxor Limortel, l'ancien intendant (Idan, 2026-11-12 ; old-steward.js) : là dès le premier jour. Il est
          // mercenaire et intendant dès le jour 1 (enlistOldSteward, plus bas).
          oldSteward:{since:1,retiredDay:null},
          medicId:null,
          directorId:null,
          doctoreId:null,
          veteranId:null,
          bladeMasterId:null,
          pleasureMasterId:null,
          trainerId:null,
          // Les bâtiments déjà là au début (camp-buildings.json, niveau_depart ; Idan, 2026-12-30 : la Cabane et la Guilde).
          camp:{dormitoryCapacity:STARTING_DORMITORY_CAPACITY,buildings:startingBuildings(),villageLevel:VILLAGE_START_LEVEL},
          renownHeritage:[],
          // Armes et armures de rechange de la compagnie, sans propriétaire, listées à l'Intendance (Idan, 2026-10-23
          // et 2026-10-24).
          stock:[...generator.createStartingStock(captain),...generator.createStartingArmorStock(captain),
            ...generator.createStartingBootsStock(captain),...generator.createStartingBeltStock(captain),
            ...generator.createStartingAmuletStock(captain),...generator.createStartingCapeStock(captain),
            ...generator.createStartingGlovesStock(captain),...generator.createStartingPantsStock(captain),
            ...generator.createStartingRingStock(captain),...generator.createStartingHelmetStock(captain),
            ...(generator.createStartingPotionStock?generator.createStartingPotionStock(captain):[])],
          missionBonusHalved:true,
          startingArmors:true,
          startingBoots:true,
          startingBelts:true,
          startingAmulets:true,
          startingCapes:true,
          startingGloves:true,
          startingPants:true,
          startingRings:true,
          startingHelmets:true,
          startingPotions:true
        },
        tavern:tavern.createTavernState(),
        biographiesUsed:[],
        avatarsRetired:[]
      };
      // L'avatar avant la bio : le sexe vient de l'image (doc 15).
      for(const m of state.company.roster){
        giveInitialContract(state,m);
        assignAvatar(state,m);
        assignBiography(state,m);
      }
      // Places de la Taverne : 3 + niveau de renommée (Idan, 2026-11-04).
      if(tavern.slotsFor) state.tavern.slots=tavern.slotsFor(companyRenown(state).total);
      tavern.fillTavern(state.tavern,state.day,candidateFactory(state));
      fillTavernBoard(state);
      // Historique (Idan, 2026-10-24) : le capitaine fonde la compagnie, l'escouade de départ l'accompagne.
      History.record(captain,state.day,"founded");
      for(const m of squad) History.record(m,state.day,"joined",{initial:true});
      // Les progrès partent d'ici : le capitaine et l'escouade de départ.
      if(progressRules) for(const m of state.company.roster) progressRules.start(m,state.day);
      if(ledgerRules) for(const m of state.company.roster) ledgerRules.start(m,state.day);
      // Cruxor (Idan, 2027-01-01 : « L'intendant est un officier et cruxor rejoint toutes les compagnies dès le jour 1 !
      // Salaire à 10 PO et 1% ! ») : mercenaire dès le jour 1, et intendant ; l'ancien intendant hors compagnie
      // (old-steward.js, person) n'apparaît plus.
      const cruxor=enlistOldSteward(state,{initial:true});
      if(cruxor){
        state.company.intendantId=cruxor.id;
        state.company.intendantSince=state.day;
        state.company.oldSteward.retiredDay=state.day;
      }
      return state;
    }

    // Dortoir (Idan, 2026-10-24) : un ogre prend deux places ; un halfling, un gnome ou un gobelin une demi ; tout autre
    // mercenaire une (peoples.json, places_dortoir) ; le capitaine n'en prend pas. L'intendant, le médecin et les maîtres
    // dorment au dortoir (Idan, 2026-12-01 : « On va les laisser en dortoir. J'ai trop de places actuellement »). Le
    // prisonnier du Cachot n'y compte pas (Idan, 2026-12-27 : « Il ne compte nulle part, ne mange pas à la cantine.
    // D'ailleurs, il ne compte pas au dortoir non plus »).
    // Les places d'un peuple : body-size.js (le gabarit, qui est le même).
    const bodySizes=BodySize.createBodySize(reference);
    function dormitoryPlaces(mercenary){
      return bodySizes.ofPeople(mercenary?.people);
    }
    function dormitoryUsed(state){
      const company=state.company;
      return rosterOf(state).filter(m=>m.id!==company.captainId&&!m.dungeon)
        .reduce((sum,m)=>sum+dormitoryPlaces(m),0);
    }
    function dormitoryFree(state){
      return state.company.camp.dormitoryCapacity-dormitoryUsed(state);
    }
    // Sans lit (Idan, 2026-12-27 : « On accepte le débordement, mais on empêche le recrutement. S'il n'y a pas de lit pour
    // lui, il reste en permanence dans un état fatigué ») : le prisonnier libéré quand le dortoir est plein (noBed). Le
    // recrutement attend une place (dormitoryFree, hire). Tant que le dortoir déborde, il est fatigué (recovery.noBed, qui ne
    // se compte pas en jours) ; dès qu'il y a un lit (une place libérée, un dortoir agrandi), sa fatigue s'arrête. Blessé, sa
    // blessure passe d'abord.
    function settleBeds(state){
      const over=dormitoryFree(state)<0;
      for(const m of rosterOf(state)){
        if(!m.noBed) continue;
        if(!over){ delete m.noBed; if(m.recovery?.noBed) delete m.recovery; continue; }
        if(isWounded(m)) continue;
        m.recovery={kind:"fatigued",daysLeft:1,sinceDay:m.recovery?.noBed?m.recovery.sinceDay:state.day,noBed:true};
      }
    }
    function bedAfterRelease(state,m){
      if(dormitoryFree(state)<0) m.noBed=true;
      settleBeds(state);
    }

    // Le prix des chantiers (Idan, 2026-12-24 : « on differe par la logique... mais au debut plutot du bois, quand on
    // monte, plus de pierres ») : en plus de l'or, du bois et de la pierre, pour 40 % du prix en or, comptés en unités.
    // Au premier niveau, 80 % de bois ; au dernier, 20 % ; entre les deux, la part du bois baisse d'autant à chaque niveau.
    // Le penchant du chantier la décale de 15 points : +1 plus de bois, −1 plus de pierre (camp-buildings.json, penchant ;
    // constantes du dortoir). Arrondi à 10. Payés au lancement, avec l'or.
    const BUILD={
      growth:Tables.constant(reference,"camp.build.gold_growth",1.6),
      share:Tables.constant(reference,"camp.build.material_share",0.4),
      first:Tables.constant(reference,"camp.build.wood_share_first",0.8),
      last:Tables.constant(reference,"camp.build.wood_share_last",0.2),
      lean:Tables.constant(reference,"camp.build.lean",0.15),
      round:Tables.constant(reference,"camp.build.round",10),
      slavesGold:Tables.constant(reference,"camp.build.slaves_gold_factor",1.5),
      slavesTime:Tables.constant(reference,"camp.build.slaves_time_divisor",2)
    };
    const PENCHANTS={bois:1,pierre:-1};
    const roundBuild=value=>Math.round(value/BUILD.round)*BUILD.round;
    // Le bois et la pierre du niveau n sur last niveaux, pour gold PO, selon le penchant (+1, 0 ou −1).
    function buildMaterials(gold,n,last,lean=0){
      const step=last>1?(Math.min(n,last)-1)/(last-1):0;
      const wood=Math.min(1,Math.max(0,BUILD.first-step*(BUILD.first-BUILD.last)+BUILD.lean*(Number(lean)||0)));
      const units=BUILD.share*gold;
      return {wood:roundBuild(units*wood),stone:roundBuild(units*(1-wood))};
    }
    // Faire venir des esclaves (Idan, 2026-12-24 : « augmente le prix en or de 50% mais réduit le temps de construction par
    // 2 ») : l'or × 1,5 (arrondi à 10), les jours ÷ 2 (arrondis au-dessus, au moins un) ; le bois et la pierre ne changent pas.
    function withSlaves(cost){
      if(!cost) return cost;
      return {...cost,gold:roundBuild(cost.gold*BUILD.slavesGold),days:Math.max(1,Math.ceil(cost.days/BUILD.slavesTime)),slaves:true};
    }
    // Ce qui manque pour payer un chantier : la raison, ou null.
    function buildShortfall(state,cost){
      const company=state.company;
      if((Number(company.gold)||0)<cost.gold) return Words?Words.notEnoughGold:"Pas assez d’or.";
      if((Number(company.wood)||0)<(Number(cost.wood)||0)) return "Pas assez de bois : il en faut "+cost.wood+".";
      if((Number(company.stone)||0)<(Number(cost.stone)||0)) return "Pas assez de pierre : il en faut "+cost.stone+".";
      return null;
    }
    function payBuild(state,cost){
      const company=state.company;
      company.gold-=cost.gold;
      company.wood=(Number(company.wood)||0)-(Number(cost.wood)||0);
      company.stone=(Number(company.stone)||0)-(Number(cost.stone)||0);
    }
    // Le chantier lancé, avec ou sans esclaves.
    function buildCostFor(cost,slaves){ return slaves?withSlaves(cost):cost; }

    // Agrandir le dortoir (Idan, 2026-10-25) : +5 places à chaque agrandissement, sans limite ; chacun coûte plus d'or
    // et de jours que le précédent. Le k-ième (k = 1 pour passer de 25 à 30 places) coûte 100 × 1,2^(k−1) PO, arrondi à
    // 10, et dure 2 + ⌊(k−1)/3⌋ jours (camp.dormitory.expansion_*). Un chantier à la fois ; l'or est payé au lancement,
    // les places sont prêtes le jour où le chantier se termine.
    const DORM_EXPANSION={
      places:Tables.constant(reference,"camp.dormitory.expansion_places",5),
      gold:Tables.constant(reference,"camp.dormitory.expansion_gold_base",100),
      growth:Tables.constant(reference,"camp.dormitory.expansion_gold_growth",1.2),
      days:Tables.constant(reference,"camp.dormitory.expansion_days_base",2),
      every:Tables.constant(reference,"camp.dormitory.expansion_days_every",3),
      // Bois et pierre (Idan, 2026-12-24) : plutôt du bois ; la part de la pierre monte jusqu'au dixième agrandissement.
      lean:Tables.constant(reference,"camp.dormitory.expansion_lean",1),
      steps:Tables.constant(reference,"camp.dormitory.expansion_material_steps",10)
    };
    function dormitoryExpansionCost(number){
      const gold=Math.round(DORM_EXPANSION.gold*Math.pow(DORM_EXPANSION.growth,number-1)/10)*10;
      return {number,places:DORM_EXPANSION.places,gold,...buildMaterials(gold,number,DORM_EXPANSION.steps,DORM_EXPANSION.lean),
        days:DORM_EXPANSION.days+Math.floor((number-1)/DORM_EXPANSION.every)};
    }
    // Le prochain agrandissement, ou celui qui est en chantier.
    function nextDormitoryExpansion(state){
      return dormitoryExpansionCost((Number(state.company.camp.dormitoryExpansions)||0)+1);
    }
    function startDormitoryExpansion(state,{slaves=false}={}){
      const camp=state.company.camp;
      if(camp.construction) return {ok:false,reason:"Un chantier est déjà en cours au dortoir."};
      const next=buildCostFor(nextDormitoryExpansion(state),slaves),short=buildShortfall(state,next);
      if(short) return {ok:false,reason:short,cost:next};
      payBuild(state,next);
      camp.construction={kind:"dormitory",...next,startDay:state.day,endDay:state.day+next.days};
      return {ok:true,construction:camp.construction};
    }

    // Qualité du dortoir (Idan, 2026-10-25) : dix niveaux au-dessus du niveau 0 (dormitory-quality.json : nom, prix,
    // jours, Renommée, affinité). Même chantier que l'agrandissement : un seul à la fois au dortoir. À la fin du chantier,
    // la compagnie gagne la Renommée du niveau, pour de bon, et chaque membre de la compagnie (en expédition compris ;
    // pas le capitaine) gagne l'affinité du niveau avec le capitaine. Les recrues arrivées après n'ont rien.
    const QUALITY_LEVELS=(reference?.dormitoryQuality?.rows||[]).slice().sort((a,b)=>a.niveau-b.niveau);
    const QUALITY_LEAN=Tables.constant(reference,"camp.dormitory.quality_lean",0);
    function dormitoryQualityLevel(state){ return Number(state.company.camp?.dormitoryQuality)||0; }
    function dormitoryQuality(state){
      const level=dormitoryQualityLevel(state);
      return QUALITY_LEVELS.find(q=>q.niveau===level)||{niveau:level,nom:"Niveau "+level};
    }
    // Le pourcentage de jours de fatigue en moins (0 à 100) au niveau de qualité actuel.
    function dormitoryFatigueCut(state){
      return Math.min(100,Math.max(0,Number(dormitoryQuality(state).fatigue)||0));
    }
    function dormitoryQualityRenown(state){
      const level=dormitoryQualityLevel(state);
      return QUALITY_LEVELS.filter(q=>q.niveau>0&&q.niveau<=level).reduce((sum,q)=>sum+(Number(q.renommee)||0),0);
    }
    // Le prochain niveau, ou null au niveau maximal.
    function nextDormitoryQuality(state){
      const row=QUALITY_LEVELS.find(q=>q.niveau===dormitoryQualityLevel(state)+1);
      if(!row) return null;
      // Bois et pierre (Idan, 2026-12-24) : de la paillasse, surtout du bois, aux quartiers de seigneur, surtout de la pierre.
      const gold=Number(row.prix)||0,last=QUALITY_LEVELS.length?QUALITY_LEVELS[QUALITY_LEVELS.length-1].niveau:10;
      return {level:row.niveau,name:row.nom,gold,...buildMaterials(gold,row.niveau,last,QUALITY_LEAN),days:Number(row.jours)||0,
        renown:Number(row.renommee)||0,affinity:Number(row.affinite)||0,fatigue:Number(row.fatigue)||0};
    }
    function startDormitoryQuality(state,{slaves=false}={}){
      const camp=state.company.camp;
      if(camp.construction) return {ok:false,reason:"Un chantier est déjà en cours au dortoir."};
      const next=buildCostFor(nextDormitoryQuality(state),slaves);
      if(!next) return {ok:false,reason:"Le dortoir est déjà au niveau de qualité maximal."};
      const short=buildShortfall(state,next);
      if(short) return {ok:false,reason:short,cost:next};
      payBuild(state,next);
      camp.construction={kind:"dormitory_quality",...next,startDay:state.day,endDay:state.day+next.days};
      return {ok:true,construction:camp.construction};
    }

    // Quartiers du lieutenant (Idan, 2026-10-25) : ils se construisent au dortoir, un par niveau pair de qualité (le
    // premier dès le niveau 0, le deuxième au niveau 2… le sixième au niveau 10). Le k-ième coûte 1 000 × k² PO et dure
    // 5 × k jours (camp.lieutenant_quarter.*, formule de JC). Même chantier que le dortoir : un seul à la fois. Un
    // quartier loge un lieutenant.
    const LIEUTENANT_QUARTER={
      gold:Tables.constant(reference,"camp.lieutenant_quarter.gold_base",1000),
      days:Tables.constant(reference,"camp.lieutenant_quarter.days_base",5),
      step:Tables.constant(reference,"camp.lieutenant_quarter.quality_step",2),
      // Bois et pierre (Idan, 2026-12-24) : plutôt de la pierre.
      lean:Tables.constant(reference,"camp.lieutenant_quarter.lean",-1)
    };
    const MAX_DORMITORY_QUALITY=QUALITY_LEVELS.length?QUALITY_LEVELS[QUALITY_LEVELS.length-1].niveau:10;
    function lieutenantQuarters(state){ return Number(state.company.camp?.lieutenantQuarters)||0; }
    function lieutenantQuarterCost(number){
      const gold=LIEUTENANT_QUARTER.gold*number*number,last=Math.floor(MAX_DORMITORY_QUALITY/LIEUTENANT_QUARTER.step)+1;
      return {number,gold,...buildMaterials(gold,number,last,LIEUTENANT_QUARTER.lean),days:LIEUTENANT_QUARTER.days*number,
        quality:LIEUTENANT_QUARTER.step*(number-1)};
    }
    // Le prochain quartier, avec le niveau de dortoir qu'il demande ; null quand tous sont construits.
    function nextLieutenantQuarter(state){
      const next=lieutenantQuarterCost(lieutenantQuarters(state)+1);
      return next.quality<=MAX_DORMITORY_QUALITY?next:null;
    }
    function startLieutenantQuarter(state,{slaves=false}={}){
      const camp=state.company.camp;
      if(camp.construction) return {ok:false,reason:"Un chantier est déjà en cours au dortoir."};
      const next=buildCostFor(nextLieutenantQuarter(state),slaves);
      if(!next) return {ok:false,reason:"Tous les quartiers du lieutenant sont construits."};
      if(dormitoryQualityLevel(state)<next.quality) return {ok:false,reason:"Il faut un dortoir de niveau "+next.quality+".",cost:next};
      const short=buildShortfall(state,next);
      if(short) return {ok:false,reason:short,cost:next};
      payBuild(state,next);
      camp.construction={kind:"lieutenant_quarter",...next,startDay:state.day,endDay:state.day+next.days};
      return {ok:true,construction:camp.construction};
    }

    // Chaque matin : le chantier terminé ajoute ses places au dortoir, monte sa qualité ou livre un quartier du lieutenant.
    function advanceConstruction(state){
      const camp=state.company.camp,work=camp.construction;
      if(!work||state.day<work.endDay) return null;
      camp.construction=null;
      if(work.kind==="lieutenant_quarter"){
        camp.lieutenantQuarters=work.number;
        return {kind:work.kind,number:work.number};
      }
      if(work.kind==="dormitory_quality"){
        camp.dormitoryQuality=work.level;
        const members=rosterOf(state).filter(m=>m.id!==state.company.captainId);
        for(const m of members) m.affinityAcquired=(Number(m.affinityAcquired)||0)+work.affinity;
        return {kind:work.kind,level:work.level,name:work.name,renown:work.renown,affinity:work.affinity,members:members.length};
      }
      camp.dormitoryCapacity+=work.places;
      camp.dormitoryExpansions=work.number;
      return {kind:work.kind,places:work.places,capacity:camp.dormitoryCapacity};
    }

    // Bâtiments du camp (Idan, 2026-11-01 ; camp-buildings.json, doc 11 §7 et §9) : le Dispensaire raccourcit les
    // blessures, les Bains chauds la fatigue et rechargent plus de mana ; l'École de magie (10 niveaux) et ses salles, une
    // par école de magie, n'ont pas encore d'effet. Le niveau n coûte prix_base × 1,6^(n−1) PO, arrondi à 10, plus son
    // bois et sa pierre (Idan, 2026-12-24 : prix_base par famille, une salle la moitié de son bâtiment), et jours_base × n
    // jours. Un
    // chantier par bâtiment (chaque salle a le sien), en parallèle de celui du dortoir ; l'or est payé au lancement, le
    // niveau est atteint le matin du dernier jour. Une salle (colonne requiert) monte au plus jusqu'au niveau atteint par
    // son bâtiment : le niveau en chantier ne compte pas.
    const CAMP_BUILDINGS=new Map((reference?.campBuildings?.rows||[]).map(row=>[row.code,row]));
    // Les bâtiments construits dès le début d'une partie (niveau_depart).
    function startingBuildings(){
      return Object.fromEntries([...CAMP_BUILDINGS.values()].filter(r=>Number(r.niveau_depart)>0)
        .map(r=>[r.code,{level:Number(r.niveau_depart),construction:null}]));
    }
    function campBuildingRow(code){ return CAMP_BUILDINGS.get(code)||null; }
    function campBuildingCodes(){ return [...CAMP_BUILDINGS.keys()]; }
    // Les salles d'un bâtiment (École de magie : une par école), dans l'ordre des données.
    function campRoomCodes(parent){ return [...CAMP_BUILDINGS.values()].filter(row=>row.requiert===parent).map(row=>row.code); }
    function buildingLevel(state,code){ return Number(state?.company?.camp?.buildings?.[code]?.level)||0; }
    function buildingWork(state,code){ return state?.company?.camp?.buildings?.[code]?.construction||null; }
    // Les places d'un lieu à un niveau : 1 + 2 + … + niveau, 55 au niveau 10 (camp-places.js, la règle de tous les lieux).
    const placesAt=CampPlaces.placesAt;
    // Les places d'un bâtiment ou d'une salle (colonne places) ; aucune avant la construction. La ligne d'amélioration dit
    // celles que le niveau suivant ajoute (camp-buildings-ui.js, campUpgradeGain).
    function buildingPlaces(state,code){ return buildingPlacesAt(code,buildingLevel(state,code)); }
    function buildingPlacesAt(code,level){ return CAMP_BUILDINGS.get(code)?.places?placesAt(level):0; }
    // Les ailes de la Grange (Idan, 2026-11-07) : on s'y entraîne avec son animal, qui y loge (stables.js).
    function animalWing(row){ return Boolean(row?.places)&&Boolean(Stables)&&row.requiert===Stables.BARN; }
    // Une salle à la fois (Idan, 2026-12-26 : « Que ce soit pour la magie ou le ludus, on ne peut construire qu'une salle
    // à la fois, comme le dortoir ») : la salle de ce bâtiment qui est en chantier (construction ou amélioration), ou null.
    function roomInWork(state,parent,except=null){
      const code=campRoomCodes(parent).find(key=>key!==except&&buildingWork(state,key));
      return code?{code,name:CAMP_BUILDINGS.get(code).nom,construction:buildingWork(state,code)}:null;
    }
    // Le prochain niveau ; pour une salle, requires dit le niveau du bâtiment qu'il faut d'abord atteindre (locked), et
    // busy la salle du même bâtiment déjà en chantier.
    function nextBuildingLevel(state,code){
      const row=CAMP_BUILDINGS.get(code);
      if(!row) return null;
      const level=buildingLevel(state,code)+1;
      if(level>(Number(row.niveaux)||0)) return null;
      const gold=roundBuild((Number(row.prix_base)||0)*Math.pow(BUILD.growth,level-1));
      const next={code,name:row.nom,level,gold,...buildMaterials(gold,level,Number(row.niveaux)||1,PENCHANTS[row.penchant]||0),
        days:(Number(row.jours_base)||0)*level};
      const parent=row.requiert?CAMP_BUILDINGS.get(row.requiert):null;
      if(parent){
        next.requires={code:parent.code,name:parent.nom,level};
        next.locked=buildingLevel(state,parent.code)<level;
        const busy=roomInWork(state,parent.code,code);
        if(busy) next.busy={code:busy.code,name:busy.name};
      }
      return next;
    }
    function startBuilding(state,code,{slaves=false}={}){
      const row=CAMP_BUILDINGS.get(code);
      if(!row) return {ok:false,reason:"Bâtiment inconnu."};
      const camp=state.company.camp;
      camp.buildings=camp.buildings||{};
      const building=camp.buildings[code]||(camp.buildings[code]={level:0,construction:null});
      if(building.construction) return {ok:false,reason:"Un chantier est déjà en cours : "+row.nom+"."};
      const next=nextBuildingLevel(state,code);
      if(!next) return {ok:false,reason:row.nom+" : niveau maximal."};
      if(next.locked) return {ok:false,reason:row.nom+" : il faut d’abord "+next.requires.name+" au niveau "+next.level+".",cost:next};
      if(next.busy) return {ok:false,reason:"Une salle est déjà en chantier : "+next.busy.name+"."};
      const cost=buildCostFor(next,slaves),short=buildShortfall(state,cost);
      if(short) return {ok:false,reason:short,cost};
      payBuild(state,cost);
      const {requires,locked,busy,...work}=cost;
      building.construction={kind:"building",...work,startDay:state.day,endDay:state.day+cost.days};
      return {ok:true,construction:building.construction};
    }
    // L'entraînement dans les salles (Idan, 2026-12-30 ; règles : school-training.js) : chaque matin, ceux qu'on y a
    // affectés (runSchoolDay). La journée est gardée dans camp.schoolDay pour l'affichage.
    const schoolTraining=Training?Training.createSchoolTrainingRules({reference,progression}):null;
    const SCHOOL_HALL="magic_school";
    // Les salles construites : la salle généraliste (l'École elle-même) puis les salles des écoles.
    function schoolRooms(state){
      if(!(buildingLevel(state,SCHOOL_HALL)>0)) return [];
      return [SCHOOL_HALL,...campRoomCodes(SCHOOL_HALL)].filter(code=>buildingLevel(state,code)>0).map(code=>({
        code,name:CAMP_BUILDINGS.get(code).nom,school:CAMP_BUILDINGS.get(code).ecole||null,
        level:buildingLevel(state,code),places:buildingPlaces(state,code)}));
    }
    // Bâtiments d'entraînement (Idan, 2026-11-03) : l'École de magie, le Ludus, l'Académie de la survie et le Cercle des
    // Fines Lames (ceux qui ont des places) ; chaque salle principale construite, puis ses ailes construites, avec ce
    // qu'elles travaillent (entraine, l'école, ou la Puissance magique pour la salle généraliste) et la caractéristique
    // qui fait le gain (apprend_avec du bâtiment).
    // Un bâtiment sans places à lui compte aussi s'il a une salle d'entraînement : les Bains chauds et leur Sauna (Idan,
    // 2026-11-04) ; sa salle principale, sans places, n'entraîne rien.
    // Une salle d'entraînement : des places et quelque chose à y apprendre (sa compétence, son école, la Puissance magique du
    // hall de l'École). La Cabane et la Guilde ont des places pour leurs ouvriers, sans entraînement (Idan, 2026-12-31 :
    // « Ça devient juste un lieu de travail »).
    const hasPlaces=row=>Boolean(row?.places)&&Boolean(row.entraine||row.ecole||row.code===SCHOOL_HALL);
    const TRAINING_HALLS=[...CAMP_BUILDINGS.values()].filter(row=>!row.requiert
      &&(hasPlaces(row)||campRoomCodes(row.code).some(code=>hasPlaces(CAMP_BUILDINGS.get(code))))).map(row=>row.code);
    const MEMORIAL={code:"memorial",name:reference?.memorial?.panel?.name||"Mémorial",school:"Nécromancie",
      deathsPerLevel:Math.max(1e-9,Tables.constant(reference,"camp.memorial.deaths_per_level",10)),
      places:Math.max(0,Math.floor(Tables.constant(reference,"camp.memorial.places",1)))};
    // Une salle réservée (les ailes des animaux) : school-training.js, allows.
    const roomAllows=(room,m)=>Training?Training.allows(room,m):!room?.only;
    function trainingRooms(state){
      const rooms=[];
      for(const hall of TRAINING_HALLS){
        if(!(buildingLevel(state,hall)>0)) continue;
        const hallRow=CAMP_BUILDINGS.get(hall);
        for(const code of [hall,...campRoomCodes(hall)].filter(code=>buildingLevel(state,code)>0&&hasPlaces(CAMP_BUILDINGS.get(code)))){
          const row=CAMP_BUILDINGS.get(code);
          const room={code,building:hall,name:row.nom,label:code===SCHOOL_HALL?"Salle généraliste":row.nom,school:row.ecole||null,
            trains:row.entraine||row.ecole||(code===SCHOOL_HALL?"Puissance magique":null),learnWith:hallRow.apprend_avec||"Intelligence",
            level:buildingLevel(state,code),places:buildingPlaces(state,code)};
          // Avec son compagnon (Idan, 2026-11-07) : il gagne seulement s'il y a son animal apprivoisé, pas au repos (only) ;
          // il y entre avec un animal à lui qui y loge, même à apprivoiser (enter ; taming.js, Idan, 2026-12-30).
          if(animalWing(row)&&stableRules){
            room.animal=true;
            const owned=stableRules.mountsIn(state,code).filter(i=>i.owner!=null&&!i.recovery);
            room.only=new Set(owned.filter(i=>Stables.readyFor(i.owner,i)).map(i=>i.owner));
            room.enter=new Set(owned.map(i=>i.owner));
          }
          rooms.push(room);
        }
      }
      // Le Mémorial (Idan, 2026-11-09 : « un mercenaire peut aller s'entrainer de lui même pour la nécromancie, comme dans
      // l'école de magie. L'xp depend ici du nombre de morts dans la compagnie ») : une place (camp.memorial.places), le
      // test et le gain d'une salle de l'École sans directeur ; niveau = morts ÷ 10 (camp.memorial.deaths_per_level), sans
      // arrondi ni plafond, dès le premier mort.
      const deaths=memorialRules?memorialRules.deaths(state):0;
      if(deaths>0&&MEMORIAL.places>0) rooms.push({code:MEMORIAL.code,building:MEMORIAL.code,name:MEMORIAL.name,label:MEMORIAL.name,
        school:MEMORIAL.school,trains:MEMORIAL.school,learnWith:"Intelligence",schoolTest:true,level:deaths/MEMORIAL.deathsPerLevel,
        places:MEMORIAL.places});
      return rooms;
    }
    // L'agenda (agenda.js ; Idan, 2026-11-04) : chaque apprentissage et chaque corvée y est inscrit une fois, et lui demande
    // ce qui retient un mercenaire ailleurs ; une seule activité à la fois, une seule corvée par jour.
    const agenda=Agenda?Agenda.createAgenda():null;
    const elsewhere=key=>(state,id)=>agenda?agenda.elsewhere(key,state,id):null;
    // Apprentissage des sorts (Idan, 2026-11-02 ; règles : spell-study.js) : l'élève apprend dans la salle de l'école du
    // sort, sans y prendre de place, parallèlement à son entraînement (Idan, 2026-12-30) ; parti en mission, l'élève est en
    // pause (Idan, 2026-12-01).
    const spellStudy=Study?Study.createSpellStudyRules({reference,random,affinity,progression,camp:{
      roomOfSchool:school=>{
        const row=[...CAMP_BUILDINGS.values()].find(r=>r.requiert===SCHOOL_HALL&&r.ecole===school);
        return row?{code:row.code,name:row.nom}:null;
      },
      buildingLevel,directorOf:state=>onDuty(directorOf(state)),expeditionOf,awayOf:(state,id)=>awayOf(state,id),busyElsewhere:elsewhere("spell"),
      trainingRoomOf:(state,m)=>trainingRoomOf(state,m)}}):null;
    // Apprendre un port d'armure à l'Académie, l'Empoisonnement des armes au Labo d'alchimie (Idan, 2026-11-03 ; règles :
    // armor-study.js) : sans y prendre de place (Idan, 2026-12-30) ; en mission, en pause. L'armure : il s'entraîne à
    // l'Académie, le Vétéran aide. Le poison (Idan, 2027-01-01 : « on le reserve à un mec qui bosse dans le labo » ; plus
    // de maître) : il travaille au Labo (work, son travail), et continue pendant qu'il apprend.
    const holderOfPost=key=>state=>Posts?Posts.holderOf(state,Posts.postByKey(key)):null;
    // Le maître à son poste, pour son effet : pas blessé.
    const masterOnDuty=key=>state=>onDuty(holderOfPost(key)(state));
    const workPlaceOf=work=>(state,m)=>CHORE_RULES()[work]?.entryOf(state,m?.id)?CHORE_RULES()[work].HALL:null;
    const aptitudeRules=(course,{master=null,work=null}={})=>ArmorStudy?ArmorStudy.createAptitudeStudyRules({reference,random,affinity,progression,course,camp:{
      buildingLevel,expeditionOf,awayOf:(state,id)=>awayOf(state,id),masterOf:master?masterOnDuty(master):()=>null,
      // Son travail ne le retient pas : il y apprend.
      busyElsewhere:work?(state,id)=>agenda?agenda.elsewhere([course,work],state,id):null:elsewhere(course),
      placeOf:work?workPlaceOf(work):(state,m)=>trainingBuildingOf(state,m)}}):null;
    const armorStudy=aptitudeRules("armor",{master:"veteran"});
    const poisonStudy=aptitudeRules("poison",{work:"alchemy"});
    // Apprivoiser une monture à la Grange du dresseur (Idan, 2026-11-07 ; règles : taming.js) : le Dresseur aide ; parti en
    // mission, l'élève est en pause (Idan, 2026-12-01).
    const tamingRules=Taming?Taming.createTamingRules({reference,random,progression,camp:{
      buildingLevel,expeditionOf,awayOf:(state,id)=>awayOf(state,id),trainerOf:masterOnDuty("trainer"),busyElsewhere:elsewhere("taming"),
      // Un sous-rôle de l'entraînement (Idan, 2026-12-30) : l'aile qui loge l'animal (stables.js).
      trainingRoomOf:(state,m)=>trainingRoomOf(state,m),
      wingOf:item=>{ if(!stableRules) return null; const code=stableRules.houseOf(item); return {code,at:stableRules.houseWords(code).at}; },
      // Sa valeur dans la famille, avec le Chapeau du dresseur (fournie par le jeu : combat-engine.js, animalValue).
      ...(animalValueOf?{animalValue:(m,family)=>animalValueOf(m,family)}:{})}}):null;
    // Cabane du bûcheron (Idan, 2026-11-03) et Guilde des mineurs (Idan, 2026-11-04) (règles : lumber.js) : les bûcherons et
    // les mineurs du jour, retenus au camp toute la journée ; le bois et la pierre de la journée (Idan, 2026-11-18).
    const campWorkRules=course=>Lumber?Lumber.createLumberRules({reference,random,affinity,course,camp:{
      buildingLevel,expeditionOf,offField:(state,m)=>offField(state,m),villageLevel:state=>villageLevel(state),
      // La Force avec l'équipement (Idan, 2026-12-30 : « C'est la Force AVEC l'équipement »).
      statOf:(m,name)=>statOf?statOf(m,name):Number(m?.stats?.[name])||0,
      // Un seul rôle (Idan, 2026-12-30) : lui donner ce travail lui retire l'autre (roles.js).
      leaveRole:(state,id)=>{ const m=rosterOf(state).find(x=>x.id===id); if(m&&Roles) Roles.vacate(state,m,{keep:"work:"+course}); },
      busyElsewhere:(state,id)=>dungeonRules?.busyReason(state,id)||null,
      masterOf:masterOnDuty("pleasureMaster"),drawItem:(matiere,tier)=>drawCraftItem(matiere,tier),
      drawPotion:tier=>drawPotion(tier),
      // La fabrication (Idan, 2026-12-31) : la matière cachée d'un objet, et un objet neuf de ce modèle à ce tier.
      matterOf:item=>matterOf(item),
      createItem:(type,name,tier)=>typeof generator?.createItemByName==="function"?generator.createItemByName(type,name,tier):null,
      // L'emplacement de gemme (Idan, 2026-12-31) : son coût suit la valeur de l'objet (item-value.js).
      valueOf:item=>itemValues?itemValues.value(item):0}}):null;
    const lumberjacks=campWorkRules("lumber");
    const miners=campWorkRules("mine");
    // Palais des plaisirs (Idan, 2026-11-04) : on y fait travailler des mercenaires, qui rapportent de l'or.
    const palaceWorkers=campWorkRules("palace");
    // Le Labo d'alchimie (Idan, 2027-01-01 : « juste un travail comme bûcherons ou mineurs ») : ses alchimistes.
    const alchemists=campWorkRules("alchemy");
    // Les ateliers du Village et leur métier (Idan, 2026-12-30 ; lumber.js, CRAFTS) : Forgeron, Tanneur, Bijoutier,
    // Couturier, Pyrotechnicien, Ébéniste.
    const craftWorkers=Lumber?Object.fromEntries(Lumber.CRAFTS.map(code=>[code,campWorkRules(code)])):{};
    // Les objets d'une matière (doc 05, matiere), dans toutes les tables d'objets, tirés à chances égales ; leur valeur
    // (item-value.js) dit quand le surplus d'un ouvrier les paie.
    const ITEM_TABLES=[["weapons","weapon"],["baseArmors","armor"],["helmets","helmet"],["boots","boots"],["belts","belt"],
      ["amulets","amulet"],["capes","cape"],["gloves","gloves"],["pants","pants"],["rings","ring"]];
    const itemsOfMatter=matiere=>ITEM_TABLES.flatMap(([table,type])=>(reference?.[table]?.rows||[])
      .filter(r=>r.matiere===matiere).map(r=>({type,name:r.nom})));
    // La matière d'un objet (sa ligne dans sa table, par son type et son nom) ; null pour ce qui n'en a pas.
    let MATTER=null;
    function matterOf(item){
      if(!MATTER) MATTER=new Map(ITEM_TABLES.flatMap(([table,type])=>(reference?.[table]?.rows||[]).map(r=>[type+"|"+r.nom,r.matiere||null])));
      return item?MATTER.get(item.itemType+"|"+item.name)||null:null;
    }
    function drawCraftItem(matiere,tier){
      const list=itemsOfMatter(matiere);
      if(!list.length||typeof generator?.createItemByName!=="function") return null;
      const pick=list[Math.min(list.length-1,Math.floor(random()*list.length))];
      const item=generator.createItemByName(pick.type,pick.name,tier);
      return item?{tier,value:itemValues?itemValues.value(item):0,item}:null;
    }
    // La potion que prépare le Labo (Idan, 2027-01-01 : « On ne choisit rien sur les potions et les poisons, c'est au
    // hasard » ; « Tier pas fixe. Un haut labo peut faire tous les tiers, au hasard ») : l'une des potions et fioles
    // (potions.json), à chances égales, d'un tier tiré entre 1 et celui du Labo (le plus haut d'une potion au plus).
    let POTION_TOP=null;
    function drawPotion(maxTier){
      const list=(reference?.potions?.rows||[]).filter(r=>r.nom);
      if(!list.length||typeof generator?.createItemByName!=="function") return null;
      // Les tiers des potions (potions.js, TIERS), chargé avant ce module dans le jeu.
      if(POTION_TOP==null){
        const Potions=globalThis.MercenairesPotions||(typeof require==="function"?require("./potions.js"):null);
        POTION_TOP=Math.max(1,...(Potions?.createPotionRules({reference}).TIERS||[1]));
      }
      const top=Math.max(1,Math.min(Number(maxTier)||1,POTION_TOP));
      const pick=list[Math.min(list.length-1,Math.floor(random()*list.length))];
      const tier=Math.min(top,1+Math.floor(random()*top));
      const item=generator.createItemByName("potion",pick.nom,tier);
      return item?{tier,value:itemValues?itemValues.value(item):0,item}:null;
    }
    // L'ordre d'inscription est celui des raisons affichées.
    // Le Cachot (Idan, 2026-11-04 ; règles : dungeon.js) : en y entrant, il perd son poste, quitte sa corvée et son
    // apprentissage (les règles de chacun : sortir de l'École coûte ce que ça coûte) ; il y reste jusqu'à ce qu'on le libère.
    function leaveForDungeon(state,m){
      // Son rôle (roles.js : officier, travail, garde du corps, salle), puis ses apprentissages.
      const left=Roles?Roles.vacate(state,m):[];
      const own=spellStudy?.studyOf(state,m.id);
      if(own){ spellStudy.stop(state,own.id); left.push("spell"); }
      const taught=spellStudy?.studiesOf(state).find(s=>s.teacherId===m.id);
      if(taught){ spellStudy.releaseTeacher(state,taught.id); left.push("teach"); }
      for(const aptitude of [armorStudy,poisonStudy]){
        const study=aptitude?.studyOf(state,m.id);
        if(study){ aptitude.stop(state,study.id); left.push(aptitude.course); }
      }
      const taming=tamingRules?.tamingOf(state,m.id);
      if(taming){ tamingRules.stop(state,taming.id); left.push("taming"); }
      return left;
    }
    const dungeonRules=Dungeon?Dungeon.createDungeonRules({reference,camp:{buildingLevel,expeditionOf,leave:leaveForDungeon,released:bedAfterRelease}}):null;
    // La Cantine (Idan, 2026-11-08 ; règles : canteen.js) : salle de la Taverne, le plat du jour pour ceux qui sont au camp.
    const canteenRules=Canteen?Canteen.createCanteenRules({reference,progression,random,camp:{buildingLevel,awayOf:(state,id)=>awayOf(state,id)}}):null;
    // Les Écuries (Idan, 2026-11-07 ; règles : stables.js) : les montures capturées, leurs places et leur entretien.
    const stableRules=Stables?Stables.createStableRules({reference,random,camp:{buildingLevel},
      makeItem:(type,name)=>typeof generator?.createItemByName==="function"?generator.createItemByName(type,name):null}):null;
    // Le Mémorial (Idan, 2026-11-09 ; règles : memorial.js) : chaque mort de la compagnie y entre, avec la cause de sa mort.
    const memorialRules=Memorial?Memorial.createMemorialRules({reference,random}):null;
    // Le Défi du capitaine (Idan, 2026-11-09 ; règles : duel.js) : la disponibilité, puis l'issue du combat singulier.
    const duelRules=Duel?Duel.createDuelRules({reference,affinity,progression}):null;
    // Le capitaine peut défier un membre (pas lui-même) : tous deux au camp, ni blessés ni fatigués, ni au cachot (« sauf
    // le au plus un défi par jour » : pas de limite par jour).
    function canChallenge(state,mercenaryId){
      const captain=captainOf(state),m=rosterOf(state).find(x=>String(x.id)===String(mercenaryId));
      if(!duelRules||!captain) return {ok:false,reason:"Pas de capitaine."};
      if(!m) return {ok:false,reason:"Mercenaire introuvable."};
      if(m===captain) return {ok:false,reason:"Le capitaine ne peut pas se défier lui-même."};
      const away=(x,who)=>{
        if(x.recovery) return who+(isWounded(x)?" est blessé.":" est fatigué.");
        if(expeditionOf(state,x.id)) return who+" est en mission.";
        if(x.dungeon) return who+" est au cachot.";
        return null;
      };
      const reason=away(captain,"Le capitaine")||away(m,m.name);
      return reason?{ok:false,reason}:{ok:true,captain,mercenary:m};
    }
    // L'issue du duel : aftermath, la fin de combat des deux (mission-end.js : la mise à mort, le jet de blessure de
    // l'épargné) ; won : le capitaine a gagné ; killed : il l'a mis à mort. Fin de mission sans prime ni réputation, puis
    // l'affinité de la compagnie et l'XP du capitaine (duel.js) et une ligne d'historique pour chacun.
    function applyDuel(state,{mercenaryId,won=false,killed=false,aftermath}){
      const captain=captainOf(state),m=rosterOf(state).find(x=>String(x.id)===String(mercenaryId));
      if(!duelRules||!captain||!m||!aftermath) return null;
      const report=applyMissionAftermath(state,aftermath,{duel:true,stars:1});
      const dead=!rosterOf(state).includes(m);
      const effects=report.gameOver?null:tracked(state,"combat_camp",()=>duelRules.applyEffects(state,{captain,challenged:m,won,killed:won&&killed&&dead}));
      const outcome=!won?"lost":killed&&dead?"killed":"spared";
      if(!report.gameOver) History.record(captain,state.day,"duel_fought",{opponent:m.name,role:"captain",outcome});
      if(!dead) History.record(m,state.day,"duel_fought",{opponent:captain.name,role:"challenged",outcome});
      return {...report,duel:{won,killed:outcome==="killed",outcome,mercenary:m,effects}};
    }
    // Le combat de la mutinerie (Idan, 2026-11-10 : « Oui, épargner ou mise à mort et dettes toujours dues. On est tranquille
    // pour la journée. Le capitaine gagne les même bonus pour chaque mutin qu'en défie » ; « S'il perd. Game Over ! ») :
    // aftermath, la fin de combat de tous (le capitaine, ses alliés, les mutins : mise à mort ou épargné), sans prime ni
    // réputation ; verdicts : { id: true } pour chaque mutin mis à mort ; allies : les ids de ceux qui se sont battus avec lui.
    function applyMutinyFight(state,{won=false,verdicts={},aftermath,allies=[]}){
      const captain=captainOf(state),mutineers=mutinyRules?mutinyRules.fighters(state):[];
      if(!captain||!aftermath||!mutinyRules?.fighting(state)) return null;
      const report=applyMissionAftermath(state,aftermath,{duel:true,stars:1,deathEvent:"mutiny"});
      if(!won){
        state.gameOver={day:state.day,reason:report.gameOver?"captain-dead":"mutiny"};
        report.gameOver=true;
        mutinyRules.fought(state);
        return {...report,mutiny:{won:false,mutineers,effects:[]}};
      }
      const effects=[];
      if(!report.gameOver){
        for(const m of mutineers){
          const killed=Boolean(verdicts[m.id])&&!rosterOf(state).includes(m);
          effects.push({mercenary:m,killed,...tracked(state,"combat_camp",()=>duelRules.applyEffects(state,{captain,challenged:m,won:true,killed}))});
          if(!killed) History.record(m,state.day,"mutiny_fought",{role:"mutineer",outcome:"spared"});
        }
        History.record(captain,state.day,"mutiny_fought",{role:"captain",outcome:"won",count:mutineers.length});
        for(const id of allies){ const m=rosterOf(state).find(x=>x.id===id); if(m) History.record(m,state.day,"mutiny_fought",{role:"ally",outcome:"won"}); }
      }
      mutinyRules.fought(state);
      return {...report,mutiny:{won:true,mutineers,effects}};
    }
    // L'usurier (Idan, 2026-11-11 ; règles : usurer.js) : la limite se lit en étoiles de la compagnie.
    const usurerRules=Usurer?Usurer.createUsurerRules({reference,random,camp:{starsOf:state=>companyRenownLevel(state),awayOf:(state,id)=>awayOf(state,id)}}):null;
    // Le combat final contre les voleurs de l'usurier (« sauf miracle, c'est un combat qui se termine en game over. Si le
    // capitaine gagne, il récupère l'XP, l'equipement et l'usurier lui indique que la médiation musclée à fonctionné et
    // qu'il n'a plus de dettes (mais il ne pourra plus emprunter...) ») : aftermath, la fin de combat du capitaine (son XP),
    // sans prime ni réputation ; loot, l'équipement des voleurs tombés, à l'Intendance ; perdu, la partie est finie.
    function applyUsurerFight(state,{won=false,aftermath,loot=[]}){
      const captain=captainOf(state);
      if(!usurerRules||!captain||!aftermath||usurerRules.pending(state)?.kind!=="final") return null;
      const report=applyMissionAftermath(state,aftermath,{duel:true,stars:companyRenownLevel(state),deathEvent:"usurer"});
      if(!won||report.gameOver){
        state.gameOver={day:state.day,reason:report.gameOver?"captain-dead":"usurer"};
        report.gameOver=true;
        return {...report,usurer:{won:false,loot:[]}};
      }
      if(!Array.isArray(state.company.stock)) state.company.stock=[];
      state.company.stock.push(...loot);
      usurerRules.settleFinal(state,{won:true});
      History.record(captain,state.day,"usurer_fight",{outcome:"won"});
      return {...report,usurer:{won:true,loot}};
    }
    // La Cave (Idan, 2026-11-10 ; règles : cellar.js) : la bagarre du jour entre deux mercenaires aux alignements opposés, et
    // les paris du capitaine.
    const cellarRules=Cellar?Cellar.createCellarRules({reference,affinity,progression,random,
      camp:{buildingLevel,expeditionOf:(state,id)=>expeditionOf(state,id)}}):null;
    // L'issue de la bagarre : aftermath, la fin de combat du perdant (jet de blessure, sinon fatigue ; mission-end.js) et du
    // gagnant (ni blessure ni fatigue) ; fin de mission sans prime ni réputation (comme un duel), puis le pari, l'XP
    // d'Intimidation du gagnant et une ligne d'historique pour chacun.
    function applyCellarFight(state,{winnerId,aftermath,fled=false}){
      const c=cellarRules?.tonight(state);
      if(!c||c.none||c.done||!aftermath||!c.fighters.includes(winnerId)) return null;
      const report=applyMissionAftermath(state,aftermath,{duel:true,stars:1});
      const settled=tracked(state,"combat_camp",()=>cellarRules.settle(state,{winnerId,fled}));
      const [winner,loser]=[winnerId,settled.loserId].map(id=>rosterOf(state).find(m=>m.id===id)||null);
      if(winner) History.record(winner,state.day,"cellar_fight",{opponent:loser?.name||"",outcome:"won"});
      if(loser) History.record(loser,state.day,"cellar_fight",{opponent:winner?.name||"",outcome:fled?"fled":"lost"});
      return {...report,cellar:{...settled,winner,loser,fled:Boolean(fled)}};
    }
    // Héritage (issue #111) : 20 % de la part du défunt juste avant son retrait (standing : sa place au classement), figés
    // pour toujours et comptés une seule fois. Le capitaine n'en laisse pas : sa mort met fin à la partie.
    function recordHeritage(state,mercenary,standing){
      const heritage=state.company.renownHeritage||(state.company.renownHeritage=[]);
      if(!standing||heritage.some(h=>h.id===mercenary.id)) return null;
      const entry={id:mercenary.id,name:mercenary.name,day:state.day,reputation:standing.reputation,
        rank:standing.rank,contribution:standing.contribution,heritage:standing.contribution*RENOWN_HERITAGE_SHARE};
      heritage.push(entry);
      return entry;
    }
    // Il quitte la compagnie (désertion, duel ; Idan, 2026-11-04) : poste, corvée, apprentissage (comme pour le Cachot) ;
    // son avatar n'est plus tiré à la Taverne. Déserteur : il part avec ce qu'il porte et son sac (« il part avec son sac
    // aussi ! »). Mort en duel : héritage de renommée (« Il est mort dans un combat ») ; ses affaires vont à l'Intendance.
    function leaveCompany(state,m,how){
      const standing=how==="duel"?companyRenown(state).ranking.find(x=>x.id===m.id):null;
      const left=leaveForDungeon(state,m);
      delete m.dungeon;
      const roster=rosterOf(state);
      roster.splice(roster.indexOf(m),1);
      if(m.avatar?.id) (state.avatarsRetired=state.avatarsRetired||[]).push(m.avatar.id);
      if(how!=="duel") return {left};
      const heritage=recordHeritage(state,m,standing);
      // Le Mémorial : mort en combat singulier contre le capitaine.
      const captain=captainOf(state);
      const memorial=memorialRules?memorialRules.record(state,m,{cause:{kind:"duel",by:captain?{name:captain.name,proper:true}:null}}):null;
      debtRules?.forget(state,m.id);
      const items=m.items||[];
      if(items.length){
        if(!Array.isArray(state.company.stock)) state.company.stock=[];
        state.company.stock.push(...items.map(item=>({...item,owner:null,slot:null})));
      }
      m.items=[];
      if(m.equipment?.slots) for(const slot of Object.keys(m.equipment.slots)) m.equipment.slots[slot]=null;
      return {left,heritage,items,memorial};
    }
    // Désertion (Idan, 2026-11-04 ; règles : desertion.js) : l'affinité avec le capitaine, celle envers un lieutenant, la
    // Discrétion avec l'équipement (statOf, fourni par le jeu).
    const captainBondOf=(state,m)=>{
      const captain=captainOf(state);
      const bond=captain&&affinity?affinity.memberAffinity(captain,m):null;
      return bond?.ok?{total:bond.total,raw:bond.initial+bond.acquired+(bond.gear||0)}:null;
    };
    // La mutinerie (Idan, 2026-11-10 ; règles : mutiny.js) : ceux à qui l'on doit de l'argent ; « le mutin ne déserte plus ! ».
    const mutinyRules=Mutiny&&debtRules?Mutiny.createMutinyRules({reference,random,debts:debtRules,camp:{awayOf,statOf,affinityOf:captainBondOf}}):null;
    const desertionRules=Desertion&&affinity?Desertion.createDesertionRules({reference,random,camp:{buildingLevel,awayOf,statOf,
      affinityOf:captainBondOf,
      bondOf:(lieutenant,m)=>{ const bond=affinity.affinity(lieutenant,m); return bond?.ok?bond.total:0; },
      inMutiny:(state,m)=>Boolean(mutinyRules?.inMutiny(state,m)),
      remove:leaveCompany}}):null;
    // Renégociation salariale (Idan, 2026-11-04 ; règles : salary-review.js) : son salaire théorique (la formule du
    // recrutement, generator.salaryDemand), sa résistance à la négociation (tavern.js).
    const salaryReviewRules=SalaryReview&&affinity&&generator?.salaryDemand?SalaryReview.createSalaryReviewRules({reference,random,camp:{awayOf,
      affinityOf:(state,m)=>{
        const captain=captainOf(state);
        const bond=captain?affinity.memberAffinity(captain,m):null;
        return bond?.ok?bond.total:0;
      },
      salaryDemand:(m,affinityTotal)=>generator.salaryDemand(m,affinityTotal),
      resistance:(m,affinityTotal)=>tavern?.negotiationResistance?tavern.negotiationResistance(m,affinityTotal):50}}):null;
    // Contrats de garde du corps (Idan, 2026-12-30 ; règles : guard-contracts.js) : le client du matin, au Cercle des Fines
    // Lames ; l'offre ne vaut que ce jour-là. Le mercenaire affecté reste au camp (« c'est juste un boulot dans le
    // village ») : il quitte sa salle et sa corvée, un maître perd son poste (« C'est l'un ou l'autre ») ; ni mission, ni
    // salle, ni corvée, ni apprentissage, ni poste tant qu'il est sous contrat : on le retire d'abord, et le contrat est
    // perdu. La compagnie touche le montant chaque matin, dès le lendemain ; s'il ne remplit plus un prérequis (fiche avec
    // l'équipement, sans les effets temporaires), le contrat est perdu.
    // company.guardOffer : l'offre du jour ; company.guardContracts : [{...offre, memberId, startDay}].
    const GUARD_HALL="blade_circle";
    const SPELL_TAGS=new Map((Array.isArray(reference?.spells)?reference.spells:reference?.spells?.rows||[]).map(row=>[row.code,row.tags||[]]));
    const guardRules=GuardContracts?GuardContracts.createGuardContractRules({reference,random,camp:{
      statOf:(m,name)=>statOf?statOf(m,name):Number(m?.stats?.[name])||0,
      // Sait-il porter ce type d'armure (Idan, 2026-12-30 : [Armure lourde], « sait la porter ») : armor-ports.js.
      canWear:(m,type)=>Boolean(armorPorts)&&armorPorts.portLevel(m)>=armorPorts.CLASSES.indexOf(type)+1,
      knowsSpellTag:(m,tag)=>(m?.spells||[]).some(s=>(SPELL_TAGS.get(s.code)||[]).some(x=>x===tag||x.startsWith(tag+"/")))}}):null;
    function villageLevel(state){ return Number(state?.company?.camp?.villageLevel)||0; }
    function guardContracts(state){ return state?.company?.guardContracts||[]; }
    function guardContractOf(state,m){ return m?guardContracts(state).find(c=>c.memberId===m.id)||null:null; }
    // L'offre du jour, ou null (celle d'hier est perdue : « Aujourd'hui ou c'est trop tard »).
    function guardOffer(state){ const offer=state?.company?.guardOffer; return offer&&offer.day===state.day?offer:null; }
    // Le Maître des lames, pour la chance et le niveau : sa Dextérité et ses étoiles ; null sans Maître.
    function guardMaster(state){
      const m=masterOnDuty("bladeMaster")(state);
      return m?{dexterity:Number(m.stats?.["Dextérité"])||0,stars:starRules?.personal(m.reputation)?.level||0}:null;
    }
    function guardChance(state){
      return guardRules?guardRules.offerChance({circle:buildingLevel(state,GUARD_HALL),village:villageLevel(state),master:guardMaster(state)}):0;
    }
    const guardReason=m=>Words.fillFor(m,"{Il|Elle} est garde du corps au village.");
    // Peut-on l'affecter au contrat du jour : {ok, offer} ou {ok:false, reason, missing}.
    function canAssignGuard(state,m){
      const offer=guardOffer(state),company=state.company;
      if(!offer) return {ok:false,reason:"Pas de contrat aujourd’hui."};
      if(!m) return {ok:false,reason:"Mercenaire introuvable."};
      if(m.id===company.captainId) return {ok:false,reason:"Le capitaine ne peut pas être garde du corps."};
      if(guardContractOf(state,m)) return {ok:false,reason:Words.fillFor(m,"{Il|Elle} est déjà garde du corps.")};
      if(dungeonRules?.busyReason(state,m.id)) return {ok:false,reason:dungeonRules.busyReason(state,m.id)};
      if(expeditionOf(state,m.id)) return {ok:false,reason:Words.fillFor(m,"{Il|Elle} est en mission.")};
      const fit=guardRules?guardRules.meets(offer,m):{ok:false,missing:[]};
      if(!fit.ok) return {ok:false,reason:Words.fillFor(m,"{Il|Elle} ne remplit pas les prérequis."),missing:fit.missing};
      return {ok:true,offer};
    }
    // L'affecter : il quitte son rôle (roles.js : salle, travail, poste) ; le contrat commence demain matin.
    function assignGuard(state,mercenaryId){
      const m=rosterOf(state).find(x=>x.id===mercenaryId);
      const check=canAssignGuard(state,m);
      if(!check.ok) return check;
      const company=state.company,left=Roles?Roles.vacate(state,m,{keep:"work:guard"}):[];
      const contract={...check.offer,memberId:m.id,startDay:state.day+1};
      company.guardContracts=[...guardContracts(state),contract];
      delete company.guardOffer;
      return {ok:true,contract,mercenary:m,left};
    }
    function endGuardContract(state,mercenaryId){
      const contract=guardContracts(state).find(c=>c.memberId===mercenaryId)||null;
      if(contract) state.company.guardContracts=guardContracts(state).filter(c=>c!==contract);
      return contract;
    }
    // Depuis combien de matins il est en poste (0 la veille du premier) et ce que le contrat a rapporté (Idan, 2026-12-31 :
    // « en poste depuis X jours. Chiffre d'affaires généré : XXX PO »).
    function guardContractStats(state,contract){
      return {days:Math.max(0,(Number(state?.day)||0)-(Number(contract?.startDay)||0)+1),earned:Number(contract?.earned)||0};
    }
    // Le retirer : le contrat est perdu.
    function withdrawGuard(state,mercenaryId){
      const contract=endGuardContract(state,mercenaryId);
      return contract?{ok:true,contract}:{ok:false,reason:"Pas de contrat."};
    }
    // Remplit-il encore ses prérequis (après un changement d'équipement) ; sinon, le contrat est perdu.
    // {lost:false} ou {lost:true, contract, missing}.
    function checkGuard(state,m){
      const contract=guardContractOf(state,m);
      if(!contract||!guardRules) return {lost:false};
      const fit=guardRules.meets(contract,m);
      if(fit.ok) return {lost:false};
      endGuardContract(state,m.id);
      return {lost:true,contract,missing:fit.missing};
    }
    // Le matin : les contrats paient (ou sont perdus) avec les rentrées ; le client, s'il vient, à la fin du matin
    // (guardClient). {paid, lost}.
    function guardMorning(state){
      const paid=[],lost=[];
      for(const contract of guardContracts(state)){
        const m=rosterOf(state).find(x=>x.id===contract.memberId);
        const fit=m&&guardRules?guardRules.meets(contract,m):{ok:false,missing:[]};
        if(!fit.ok){ endGuardContract(state,contract.memberId); lost.push({contract,mercenary:m||null,missing:fit.missing}); continue; }
        if(state.day<contract.startDay) continue;
        // Blessé : il garde son contrat, sans paie ce jour-là.
        if(isWounded(m)) continue;
        state.company.gold=(Number(state.company.gold)||0)+contract.amount;
        contract.earned=(Number(contract.earned)||0)+contract.amount;
        if(ledgerRules) ledgerRules.addEarned(m,"bodyguard",contract.amount,state.day);
        const reputation=Number(guardRules.constants.reputation)||0;
        addCareerReputation(m,reputation);
        // Son XP du jour, dans un domaine (guard-contracts.js, dailyXp) ; l'onglet Évolution note « Garde du corps ».
        const gain=guardRules.dailyXp(contract),xp=guardRules.xpFor(m,gain);
        if(xp&&progression){
          const apply=()=>progression.apply(m,xp);
          if(progressRules) progressRules.track(m,"garde_du_corps",apply); else apply();
        }
        paid.push({contract,mercenary:m,amount:contract.amount,reputation,xp:xp?gain:null});
      }
      return {paid,lost};
    }
    // Peut-être un client ce matin : l'offre du jour, ou null (celle d'hier est perdue).
    function guardClient(state){
      const offer=guardRules?guardRules.createOffer({day:state.day,circle:buildingLevel(state,GUARD_HALL),
        village:villageLevel(state),master:guardMaster(state)}):null;
      if(offer) state.company.guardOffer=offer; else delete state.company.guardOffer;
      return offer;
    }
    const guardAgenda={busyReason:(state,id)=>guardContractOf(state,{id})?guardReason(rosterOf(state).find(x=>x.id===id)):null};
    agenda?.add("dungeon",dungeonRules).add("guard",guardAgenda).add("spell",spellStudy).add("armor",armorStudy).add("poison",poisonStudy).add("taming",tamingRules)
      .add("lumber",lumberjacks,{chore:true}).add("mine",miners,{chore:true}).add("palace",palaceWorkers,{chore:true})
      .add("alchemy",alchemists,{chore:true});
    for(const [code,rules] of Object.entries(craftWorkers)) agenda?.add(code,rules,{chore:true});
    // Ce qui le retient demain (mission, garde du corps : au jour J, on organise J+1) ; une corvée, tant qu'on ne l'a pas
    // retiré (Idan, 2026-11-04).
    const studyBusy=(state,m)=>m&&agenda?agenda.tomorrowReason(state,m.id):null;
    // Partir en mission malgré une activité au camp (Idan, 2026-12-01 : « les mecs qui sont en entraînement, en domptage,
    // bref qui sont au camp, faut qu'ils puissent partir le lendemain sans les retirer » ; « En pause ») : un apprentissage
    // ou un dressage attend son retour (spell-study.js, armor-study.js, taming.js) ; sa corvée et sa salle aussi (Idan,
    // 2026-12-30). Seul le Cachot retient un mercenaire.
    const CHORE_RULES=()=>({lumber:lumberjacks,mine:miners,palace:palaceWorkers,alchemy:alchemists,...craftWorkers});
    function missionBlocker(state,m){ return m&&dungeonRules?dungeonRules.busyReason(state,m.id)||null:null; }
    // Son activité au camp, pour le cartouche de l'écran de mission : {key, reason, chore} ou null.
    function campActivityOf(state,m){
      const entry=m&&agenda?agenda.entryOf(state,m.id):null;
      return entry?{...entry,chore:entry.key in CHORE_RULES()}:null;
    }
    // L'affectation à l'entraînement (Idan, 2026-12-30 : « Ils n'y vont plus seul. Il faut les affecter. Par contre, quand
    // ils y sont, ils restent jusqu'à nouvel ordre ») : m.trainingRoom, le code de sa salle, capitaine compris ; sans
    // affectation, il se repose et ne progresse pas. Il garde sa place blessé ou fatigué, et pendant un apprentissage (sans
    // rien gagner ces jours-là si blessé) ; en mission, il la quitte et la reprend au retour si elle est libre ; nommé à un
    // poste ou envoyé au Travail, il la quitte (roles.js, un seul rôle ; Idan, 2026-12-30).
    function trainingRoomOf(state,m){
      const code=m?.trainingRoom||null;
      return code&&!offField(state,m)&&trainingRooms(state).some(room=>room.code===code)?code:null;
    }
    // Le rôle d'un mercenaire (Idan, 2026-12-30 ; roles.js) : {family : "officer", "work" ou "training", key, name (le nom
    // du poste, du travail ou de la salle), familyName}, ou null : il est Pilier de comptoir (roleName).
    const roleNames=Roles?Roles.createRoles({reference}):null;
    function roleOf(state,m){
      const stored=m&&Roles?Roles.storedRoleOf(state,m):null;
      if(!stored) return null;
      const familyName=roleNames.nameOf(stored.family,m);
      if(stored.family==="officer") return {...stored,name:Posts?Posts.postName(stored.key,m,"nom"):stored.key,familyName};
      if(stored.family==="work") return {...stored,name:roleNames.nameOf(stored.key,m),familyName};
      const code=trainingRoomOf(state,m);
      if(!code) return null;
      const room=trainingRooms(state).find(r=>r.code===code);
      return {family:"training",key:code,name:room?.label||room?.name||CAMP_BUILDINGS.get(code)?.nom||code,familyName};
    }
    // Le nom de son rôle, ou « Pilier de comptoir ».
    function roleName(state,m){ return roleOf(state,m)?.name||(roleNames?roleNames.nameOf("none",m):""); }
    // Sans rôle : libre pour en prendre un (le filtre « Disponibles » des écrans).
    function hasRole(state,m){ return Boolean(roleOf(state,m)); }
    function trainingBuildingOf(state,m){
      const code=trainingRoomOf(state,m);
      return code?CAMP_BUILDINGS.get(code)?.requiert||code:null;
    }
    function roomAssignees(state,code){ return rosterOf(state).filter(m=>trainingRoomOf(state,m)===code); }
    // Les places prises dans une salle : ceux qui y sont affectés ; un apprentissage n'en prend pas (Idan, 2026-12-30).
    function roomPlacesUsed(state,code){ return roomAssignees(state,code).length; }
    // L'ordre est suivi s'il reste une place (Idan, 2026-12-30) ; sinon « Plus de place. ».
    function canAssignTraining(state,m,code){
      if(!m) return {ok:false,reason:"Mercenaire introuvable."};
      const room=trainingRooms(state).find(r=>r.code===code);
      if(!room) return {ok:false,reason:"Cette salle n’est pas construite."};
      if(trainingRoomOf(state,m)===code) return {ok:false,reason:Words.fillFor(m,"Déjà {affecté|affectée} ici.")};
      if(room.enter&&!room.enter.has(m.id)) return {ok:false,reason:"Cette aile est réservée à ceux qui y ont leur animal."};
      if(dungeonRules?.busyReason(state,m.id)) return {ok:false,reason:dungeonRules.busyReason(state,m.id)};
      const away=awayOf(state,m.id);
      if(away) return {ok:false,reason:Words.missionReason(m,away)};
      if(roomPlacesUsed(state,code)>=room.places) return {ok:false,reason:"Plus de place."};
      return {ok:true,room};
    }
    // L'affecter : il quitte son autre rôle (roles.js : poste, travail, contrat) ; il s'y entraîne dès demain matin.
    function assignTraining(state,mercenaryId,code){
      const m=rosterOf(state).find(x=>x.id===mercenaryId);
      const check=canAssignTraining(state,m,code);
      if(!check.ok) return check;
      const left=Roles?Roles.vacate(state,m,{keep:"training"}):[];
      m.trainingRoom=code;
      return {ok:true,room:check.room,mercenary:m,left,chores:left.filter(k=>k in CHORE_RULES())};
    }
    // Le retirer de sa salle : il se repose dès demain.
    function removeTraining(state,mercenaryId){
      const m=rosterOf(state).find(x=>x.id===mercenaryId);
      if(!m?.trainingRoom) return {ok:false,reason:Words.fillFor(m,"{Il|Elle} n’est {affecté|affectée} à aucune salle.")};
      const code=m.trainingRoom;
      delete m.trainingRoom;
      return {ok:true,code,mercenary:m};
    }
    // Le capitaine, comme les autres : sa salle, ou null.
    function captainTraining(state){ return trainingRoomOf(state,captainOf(state)); }
    function setCaptainTraining(state,code){
      const captain=captainOf(state);
      if(!code) return captain?.trainingRoom?{...removeTraining(state,captain.id),code:null}:{ok:true,code:null};
      const result=assignTraining(state,captain?.id,code);
      return result.ok?{...result,code}:result;
    }
    // S'entraîne-t-il aujourd'hui dans sa salle : au camp, ni blessé ni fatigué, ni retenu (un apprentissage, le Cachot).
    // Blessé, il ne gagne rien ; fatigué, si (Idan, 2026-12-30 : « Fatigué nuit à ses carac en mission »).
    function trainingAvailable(state,m){ return Boolean(m)&&!isWounded(m)&&!expeditionOf(state,m.id)&&!(agenda&&agenda.reason(state,m.id)); }
    function runSchoolDay(state){
      const camp=state.company.camp;
      const rooms=trainingRooms(state);
      // Nommé à un poste : il a quitté sa salle.
      for(const m of rosterOf(state)) if(m.trainingRoom&&offField(state,m)) delete m.trainingRoom;
      if(!schoolTraining||!rooms.length){ delete camp.schoolDay; return null; }
      const trainees=rosterOf(state).filter(m=>trainingRoomOf(state,m)&&trainingAvailable(state,m))
        .map(m=>({mercenary:m,code:m.trainingRoom}));
      const masters=Object.fromEntries(Object.entries(Posts?Posts.mastersOf(state):{magic_school:directorOf(state)}).filter(([,m])=>onDuty(m)));
      const result=schoolTraining.runDay({rooms,trainees,masters});
      camp.schoolDay={day:state.day,directorXp:result.directorXp,masterXp:result.masterXp,
        entries:result.entries.map(e=>({id:e.id,code:e.code,xp:e.xp}))};
      return {day:state.day,entries:result.entries,directorXp:result.directorXp,masterXp:result.masterXp,director:directorOf(state)};
    }
    // La journée d'entraînement du jour (gardée le matin) : { day, entries, directorXp } ou null.
    function schoolDayOf(state){
      const day=state?.company?.camp?.schoolDay;
      return day&&day.day===state.day?day:null;
    }
    // Ce qu'il a gagné aujourd'hui dans sa salle : son entrée, ou null.
    function schoolEntryOf(state,mercenaryId){
      return schoolDayOf(state)?.entries.find(e=>e.id===mercenaryId)||null;
    }

    // Chaque matin : les chantiers terminés montent leur bâtiment d'un niveau.
    function advanceBuildings(state){
      const done=[];
      for(const [code,building] of Object.entries(state.company.camp.buildings||{})){
        const work=building?.construction;
        if(!work||state.day<work.endDay) continue;
        building.construction=null;
        building.level=work.level;
        done.push({kind:"building",code,name:work.name,level:work.level});
      }
      return done;
    }
    function woundCareFactor(state){
      return Math.max(0,1-(Number(CAMP_BUILDINGS.get("dispensary")?.soins_par_niveau)||0)*buildingLevel(state,"dispensary"))*medicCareFactor(state);
    }
    function fatigueRelief(state){
      return (Number(CAMP_BUILDINGS.get("baths")?.fatigue_jours_par_niveau)||0)*buildingLevel(state,"baths");
    }
    function manaBonusPercent(state){
      return (Number(CAMP_BUILDINGS.get("baths")?.mana_par_niveau)||0)*buildingLevel(state,"baths");
    }
    // Cercle des Fines Lames : la part en plus sur le paiement d'une garde du corps (0,05 par niveau ; 0 sans le Cercle).
    function bodyguardPayBonus(state){
      let bonus=0;
      for(const row of CAMP_BUILDINGS.values()) bonus+=(Number(row.garde_paie_par_niveau)||0)*buildingLevel(state,row.code);
      return Math.round(bonus*1000)/1000;
    }
    function campBuildingEffects(state){
      return {woundFactor:woundCareFactor(state),medicFactor:medicCareFactor(state),fatigueRelief:fatigueRelief(state),manaBonus:manaBonusPercent(state),
        bodyguardPay:bodyguardPayBonus(state),stablePlaces:stableRules?stableRules.places(state):0,
        kennelPlaces:stableRules?stableRules.places(state,stableRules.KENNEL):0,
        greenhousePlaces:stableRules?.GREENHOUSE?stableRules.places(state,stableRules.GREENHOUSE):0,
        wallowPlaces:stableRules?.WALLOW?stableRules.places(state,stableRules.WALLOW):0,
        // La Tour de guet : la chance de repérer un déserteur de Discrétion moyenne (desertion.js).
        watchtowerSpot:desertionRules?desertionRules.towerChance(buildingLevel(state,desertionRules.TOWER)):0};
    }

    // Indisponibilité après mission (10-mission-time §4 à §6) : un blessé ne peut pas partir en mission tant que son
    // compteur de jours n'est pas écoulé. Un fatigué, si (Idan, 2026-11-10 : « Un mercenaire fatigué peut partir dans toutes
    // les missions ») : ses jours continuent de s'écouler en route (fatigueOnArrival).
    // state (facultatif) : un mercenaire parti en expédition, ou dont la mission est programmée, n'est pas disponible non
    // plus.
    // Blessé (doc 10 §4 à §6) : il ne part pas en mission ; un fatigué, si.
    function isWounded(m){ return m?.recovery?.kind==="wounded"; }
    function isAvailable(mercenary,state=null){
      return !isWounded(mercenary)&&!(state&&expeditionOf(state,mercenary.id));
    }
    // Peut-il partir en mission : disponible (ni blessé ni déjà en expédition) et pas retenu au Cachot ; une corvée ou un
    // apprentissage n'empêchent rien (Idan, 2026-12-01). La galerie de départ, departExpedition et canGuard lisent
    // isAvailable et missionBlocker (audit, Idan, 2026-12-27).
    function canJoinExpedition(state,m){ return Boolean(m)&&isAvailable(m,state)&&!missionBlocker(state,m); }
    // Encore fatigué au début du combat (Idan, 2026-11-10 : « il est fatigué pour 4 jours, mais la mission est à 5 jours de
    // marche, il commencera normal. Sinon, il commencera la mission fatigué avec 80% de ses stats pour tout le combat ») :
    // les jours de fatigue qui lui resteront à l'arrivée (0 : reposé). Départ le lendemain matin, puis offer.distance jours de
    // marche ; sans offre (Mission Test), le combat est tout de suite.
    function fatigueOnArrival(mercenary,offer=null){
      if(mercenary?.recovery?.kind!=="fatigued") return 0;
      const road=offer?1+(Number(offer.distance)||0):0;
      return Math.max(0,(Number(mercenary.recovery.daysLeft)||0)-road);
    }

    function recoverOneDay(state){
      const recovered=[];
      const medic=onDuty(medicOf(state));
      for(const mercenary of rosterOf(state)){
        // Sans lit : fatigué tant qu'il n'a pas de lit, pas en jours (settleBeds).
        if(!mercenary.recovery||mercenary.recovery.noBed) continue;
        mercenary.recovery.daysLeft-=1;
        if(mercenary.recovery.daysLeft<=0){
          const entry={mercenary,kind:mercenary.recovery.kind};
          // Médecin : XP de Médecine à chaque blessé guéri, selon les jours que la blessure a duré.
          if(medic&&medic!==mercenary&&entry.kind==="wounded"){
            const days=Math.max(1,state.day-(Number(mercenary.recovery.sinceDay)||state.day));
            entry.medicXp=MEDIC.xpPerDay*days;
            if(progression) progression.apply(medic,{skills:{camp:{"Médecine":entry.medicXp}}});
          }
          recovered.push(entry);
          delete mercenary.recovery;
        }
      }
      return recovered;
    }

    // Une journée stratégique. Ordre : guérison et repos, rentrées, salaires du jour, puis Taverne
    // (départs du matin, puis remplissage des places libres).
    function advanceOneDay(state){
      // Les progrès de la journée qui finit (retour de mission, entraînements du jour), au jour qui finit.
      if(progressRules) progressRules.recordAll(rosterOf(state),state.day);
      state.day+=1;
      const recovered=tracked(state,"soins",()=>recoverOneDay(state));
      settleBeds(state);
      // Les rentrées avant les dépenses (Idan, 2026-12-01 : « fais les rentrées avant les dépenses, c'est plus simple ») :
      // la récompense d'une escouade qui rentre, l'or du Palais des plaisirs et l'acompte des gardes du corps qui partent
      // ce matin arrivent avant la paie.
      const expeditions=advanceExpeditions(state);
      const palace=palaceWorkers?palaceWorkers.morning(state):null;
      if(ledgerRules) for(const w of palace?.workers||[]) if(w.mercenary) ledgerRules.addEarned(w.mercenary,"palace",w.gold,state.day);
      // Les contrats de garde du corps (Idan, 2026-12-30) : le montant de chacun, puis peut-être un client pour aujourd'hui.
      const guard=guardMorning(state);
      payDepartureAdvances(state);
      // Les salaires et l'entretien des montures, chaque matin, sur une même note (les dettes : debts.js).
      const salaries=paySalaries(state,{upkeep:true});
      const stable=stableRules?{...(salaries.stable||{total:0,owed:0,count:0,released:[],debts:[]}),recovered:stableRules.recoverOneDay(state)}:null;
      const tavernReport=tavern.tavernMorning(state.tavern,state.day,candidateFactory(state),tavern.slotsFor?.(companyRenown(state).total));
      const offersLost=expireBoardOffers(state);
      const built=advanceConstruction(state);
      const buildings=advanceBuildings(state);
      // La Cabane et ses bûcherons : du bois ; la Guilde et ses mineurs : de la pierre.
      const lumber=lumberjacks?lumberjacks.morning(state):null;
      const mine=miners?miners.morning(state):null;
      // Les alchimistes du Labo : l'XP du travail, et les potions de leur cagnotte pour l'Intendance (lumber.js).
      const alchemy=alchemists?alchemists.morning(state):null;
      // Le bois et la pierre de ses corvées, et leur valeur au prix du jour (Idan, 2026-12-10 : « Mets 1 PO par unité pour
      // l'instant. On ajustera plus tard »).
      if(ledgerRules) for(const done of [lumber,mine]) for(const w of done?.workers||[]) if(w.mercenary){
        ledgerRules.addGoods(w.mercenary,done.resource,w.output,state.day);
        ledgerRules.addEarned(w.mercenary,done.resource,w.output*resourcePrice(state,done.resource),state.day);
      }
      // L'XP du travail (Idan, 2026-12-30 : « Les bûcherons et les mineurs gagnent de l'xp ! ») : chaque ouvrier qui a
      // travaillé ce matin (camp-buildings.json, xp_travail) ; l'onglet Évolution note « Travail ».
      // Les ateliers (Idan, 2026-12-30) : l'or de la journée, et les objets du surplus dans le sac de chacun, sans
      // l'annoncer (Idan, 2026-12-31 : « C'est un peu une surprise au joueur s'il fait attention »).
      const crafts=Object.fromEntries(Object.entries(craftWorkers).map(([code,rules])=>[code,rules?rules.morning(state):null]));
      for(const done of Object.values(crafts)) for(const w of done?.workers||[]) if(w.mercenary){
        if(ledgerRules) ledgerRules.addEarned(w.mercenary,"craft",w.gold,state.day);
        for(const item of w.items||[]) (w.mercenary.items||(w.mercenary.items=[])).push({...item,owner:w.mercenary.id,slot:null});
      }
      // Le Labo : sa part dans la cagnotte, comme l'or d'un atelier (Artisanat).
      if(ledgerRules) for(const w of alchemy?.workers||[]) if(w.mercenary) ledgerRules.addEarned(w.mercenary,"craft",Number(w.gold)||0,state.day);
      // Dans un atelier, chacun la sienne : la compétence du métier selon ce qu'il forge (lumber.js).
      for(const done of [lumber,mine,palace,alchemy,...Object.values(crafts)]) for(const w of done?.workers||[]) if(w.mercenary) gainNamedXp(w.mercenary,w.xp||done.xp,"travail");
      // L'intendant : son XP d'Intendance du jour, notée « Travail » comme celle des ouvriers.
      const steward=stewardOnDuty(state);
      if(steward&&STEWARD.xpPerDay>0) gainNamedXp(steward,{Intendance:STEWARD.xpPerDay},"travail");
      // Le Cachot : −2 d'affinité par jour pour chaque prisonnier.
      const dungeon=dungeonRules?dungeonRules.morning(state):null;
      // Demandes au lieutenant (Idan, 2026-10-25) : le résultat tombe le lendemain matin.
      const lieutenantReports=lieutenants?lieutenants.resolveRequests(state):[];
      const mana=rechargeCampMana(state);
      // Missions programmées la veille : l'escouade a dormi au camp (mana rechargé), elle part ce matin.
      expeditions.departed=departScheduled(state);
      // Le marchand de la veille repart ; un autre passe peut-être (doc 18 ; Idan, 2026-10-30).
      const merchant=merchants?merchants.morning(state,{renown:companyRenown(state).total}):null;
      // Le marchand du village (Idan, 2026-12-23) : les cours du jour (son étal se tire à la première visite).
      const village=villageRules?villageRules.morning(state):null;
      // Apprentissage des sorts (Idan, 2026-11-02) : un test par élève ; ceux qui savent sortent de l'École.
      const study=spellStudy?tracked(state,"apprentissage_sort",()=>spellStudy.advance(state)):null;
      // Ports d'armure à l'Académie, empoisonnement au Labo (Idan, 2026-11-03) : de même.
      const armor=armorStudy?tracked(state,"apprentissage_armure",()=>armorStudy.advance(state)):null;
      const poison=poisonStudy?tracked(state,"apprentissage_poison",()=>poisonStudy.advance(state)):null;
      // Apprivoisement (Idan, 2026-11-07) : les deux tests du matin, à la Grange du dresseur.
      const tamingReport=tamingRules?tracked(state,"apprivoisement",()=>tamingRules.advance(state)):null;
      // Entraînement libre (Idan, 2026-11-02) : ceux qui restent au camp choisissent leur journée.
      const school=tracked(state,trainingCause,()=>runSchoolDay(state));
      // La Cantine (Idan, 2026-11-08) : le plat du jour pour tous ceux qui sont au camp, blessés et fatigués compris.
      const canteen=canteenRules?tracked(state,"alimentation",()=>canteenRules.morning(state)):null;
      // La mutinerie (Idan, 2026-11-10) : l'affinité de ceux à qui l'on doit de l'argent, puis les tests du matin.
      const mutiny=mutinyRules?mutinyRules.morning(state):null;
      // L'usurier (Idan, 2026-11-11) : sa visite, l'échéance, les voleurs.
      const usurer=usurerRules?usurerRules.morning(state):null;
      // Désertion (Idan, 2026-11-04) : après tout ce qui fait bouger l'affinité du matin.
      const desertion=desertionRules?desertionRules.morning(state):null;
      // La part calculée de la réputation suit la progression (doc 09 ; Idan, 2026-11-08) : recalculée chaque matin, après
      // l'entraînement et la guérison, avant la renégociation salariale.
      if(generator?.recalculateReputation) for(const m of rosterOf(state)) generator.recalculateReputation(m);
      // Renégociation salariale (Idan, 2026-11-04) : ceux qui ont gagné une étoile.
      const salaryReview=salaryReviewRules?salaryReviewRules.morning(state):null;
      // Le client du Cercle des Fines Lames, à la fin du matin (Idan, 2026-12-30 : « Ca arrive en notification »).
      guard.offer=guardClient(state);
      // Les progrès de la nuit et du matin (entraînement libre, apprentissages, Cantine…), au nouveau jour ; les nouvelles du
      // jour les racontent (Idan, 2026-12-01 : « John a gagné un point en force ») : {id, mercenary, gains}, les hausses du
      // jour comme la fiche les montre (une arme par catégorie ; progress-history.js, highlights).
      const progress=[];
      if(progressRules) for(const m of rosterOf(state)){
        if(!progressRules.record(m,state.day)) continue;
        const gains=progressRules.highlights(m,state.day,1,5);
        if(gains.length) progress.push({id:m.id,mercenary:m,gains});
      }
      return {day:state.day,progress,recovered,salaries,tavern:tavernReport,offersLost,expeditions,built,buildings,lieutenants:lieutenantReports,mana,merchant,village,school,study,armorStudy:armor,poisonStudy:poison,lumber,mine,palace,alchemy,crafts,guard,dungeon,desertion,mutiny,usurer,salaryReview,stable,taming:tamingReport,canteen};
    }

    // Recharge du mana (doc 12 ; Idan, 2026-10-25) : chaque jour, pour les membres présents au camp, pas pour ceux qui sont
    // en route (contrat ou garde du corps). Formule : magic.js (rechargeMana).
    function rechargeCampMana(state){
      if(!magic) return [];
      // Nos montures au camp (la licorne ; Idan, 2026-11-07 : « Mana de la licorne »), comme nos mercenaires.
      if(stableRules) for(const item of stableRules.mountsOf(state)){
        if(item.owner!=null&&awayOf(state,item.owner)) continue;
        const sheet=item.sheet;
        if(sheet&&Number(sheet.stats?.["Réserve de mana"])>0) magic.rechargeMana(sheet,{bonusPercent:manaBonusPercent(state)});
      }
      return rosterOf(state).filter(m=>!awayOf(state,m.id))
        .map(m=>({id:m.id,...magic.rechargeMana(m,{bonusPercent:manaBonusPercent(state)})})).filter(x=>x.gained>0);
    }

    // Taverne à 5 missions (Idan, 2026-11-01 : « la taverne a 5 missions […] Totalement aléatoire sur le type de
    // missions ») : 5 cases ; chaque case tire un type de mission au hasard, chacun avec la même chance (contrat « Faire le
    // ménage » ou garde du corps). Une offre non signée qui dépasse sa date est prise par une autre compagnie : une autre
    // la remplace aussitôt. Une offre signée laisse sa case vide 24 heures : la mission suivante arrive le lendemain.
    // Le contrat est au niveau de la Renommée (missions.js) ; la garde du corps suit le meilleur mercenaire (bodyguard.js).
    // Cases du tableau (Idan, 2026-11-08 : « Cases : 3 + Nombre d'étoiles de la compagnie ») : 3 + 1 par étoile de
    // renommée, de 1 à 15 (les métaux ne sont que l'affichage : 1★ d'argent = 6 étoiles). Si la renommée baisse, une case
    // en trop disparaît quand elle se libère.
    const TAVERN_SLOTS=Tables.constant(reference,"tavern.missions.slots",3);
    const TAVERN_SLOTS_PER_LEVEL=Tables.constant(reference,"tavern.missions.slots_per_renown_level",1);
    const TAVERN_EMPTY_DAYS=Tables.constant(reference,"tavern.missions.empty_days",1);
    // Le niveau d'étoiles : stars.js, la règle de la fiche (audit, Idan, 2026-12-27 : il était recopié dans 7 modules).
    const starRules=Stars?Stars.createStarRules({reference}):null;
    function companyRenownLevel(state){ return starRules?.company(companyRenown(state).total)?.level||1; }
    function boardSize(state){ return TAVERN_SLOTS+TAVERN_SLOTS_PER_LEVEL*companyRenownLevel(state); }
    const offerKind=offer=>offer?.kind==="bodyguard"?"bodyguard":"cleanup";
    // Le poids de chaque type au tirage d'une case (tavern.missions.weight_*) ; la garde du corps est à 0 depuis le
    // 2026-12-30 (Idan : « On supprime les gardes du corps des missions »), son code reste.
    const KIND_WEIGHTS={cleanup:Tables.constant(reference,"tavern.missions.weight_cleanup",1),
      bodyguard:Tables.constant(reference,"tavern.missions.weight_bodyguard",0),hunt:Tables.constant(reference,"tavern.missions.weight_hunt",1)};
    // Un type à 0 n'est jamais tiré ; sans aucun type, la case reste vide.
    function missionKinds(){
      return [missions&&"cleanup",bodyguard&&"bodyguard",missions?.createHunt&&"hunt"].filter(k=>k&&KIND_WEIGHTS[k]>0);
    }
    function pickKind(kinds){ return Random.weighted(kinds,k=>KIND_WEIGHTS[k]||0,random); }
    function createBoardOffer(state,kind){
      if(kind==="hunt") return missions.createHunt({day:state.day,renown:companyRenown(state).total});
      if(kind!=="bodyguard") return missions.createOffer({day:state.day,renown:companyRenown(state).total});
      const offer=bodyguard.createOffer({day:state.day,companyLevel:companyRenownLevel(state)});
      // Cercle des Fines Lames (Idan, 2026-11-03 : « On garde juste l'augmentation de la prime ») : on y croise des nobles,
      // la garde du corps paie mieux, × (1 + 5 % par niveau du Cercle), arrondi à 10 PO ; la fréquence ne change pas.
      const bonus=bodyguardPayBonus(state);
      if(bonus>0&&offer){
        offer.basePayment=offer.payment;
        offer.payBonus=bonus;
        offer.payment=Math.round(offer.payment*(1+bonus)/10)*10;
      }
      return offer;
    }
    // Le tableau ; une ancienne sauvegarde (une offre de contrat, une de garde du corps) passe ses offres aux premières cases.
    function boardOf(state){
      if(!state.tavernBoard){
        const old=[state.missionBoard?.offer,state.bodyguardBoard?.offer].filter(Boolean);
        state.tavernBoard={slots:Array.from({length:Math.max(boardSize(state),old.length)},(_,i)=>({offer:old[i]||null,emptyUntil:null}))};
      }
      delete state.missionBoard;
      delete state.bodyguardBoard;
      const size=boardSize(state),slots=state.tavernBoard.slots;
      while(slots.length<size) slots.push({offer:null,emptyUntil:null});
      // Renommée en baisse : les cases vides en trop disparaissent (une offre en cours garde la sienne).
      for(let i=slots.length-1;i>=0&&slots.length>size;i--) if(!slots[i].offer) slots.splice(i,1);
      return state.tavernBoard;
    }
    // Remplit les cases libres (et celles dont les 24 heures sont passées). true si une offre est arrivée.
    function fillTavernBoard(state){
      const kinds=missionKinds();
      if(!kinds.length) return false;
      let changed=false;
      for(const slot of boardOf(state).slots){
        if(slot.offer||(slot.emptyUntil!=null&&state.day<slot.emptyUntil)) continue;
        slot.offer=createBoardOffer(state,pickKind(kinds));
        slot.emptyUntil=null;
        delete slot.takenId;
        changed=true;
      }
      return changed;
    }
    function boardOffers(state){ return boardOf(state).slots.map(slot=>slot.offer).filter(Boolean); }
    // Une offre du tableau, par son identifiant ou son type (la première venue).
    function boardOffer(state,{id=null,kind=null}={}){
      return boardOffers(state).find(o=>(id==null||o.id===id)&&(kind==null||offerKind(o)===kind))||null;
    }
    // La case garde l'identifiant du contrat pris : une annulation le remet dans sa case.
    function takeBoardOffer(state,offer){
      const slot=boardOf(state).slots.find(x=>x.offer?.id===offer.id);
      if(slot){ slot.offer=null; slot.emptyUntil=state.day+TAVERN_EMPTY_DAYS; slot.takenId=offer.id; }
    }
    function expireBoardOffers(state){
      const lost=[];
      for(const slot of boardOf(state).slots){
        if(!slot.offer||state.day<=slot.offer.expiresDay) continue;
        lost.push(slot.offer);
        slot.offer=null;
        slot.emptyUntil=null;
      }
      fillTavernBoard(state);
      return lost;
    }

    // Expéditions (doc 17, Idan 2026-10-24) : l'escouade part et le joueur continue de gérer son camp. Au bout des jours
    // de marche, elle arrive : le combat attend le joueur (« Commencer le combat »). Après le combat, les survivants
    // rentrent en autant de jours ; la récompense, le coffre, le butin et les primes arrivent avec eux. Plusieurs
    // escouades peuvent être en route en même temps.
    // Mission programmée (Idan, 2026-10-30 : « les soldats partent en mission le lendemain matin… on doit pouvoir encore
    // leur parler et les équiper. C'est fondamental. ») : signée, l'expédition attend au camp (status « scheduled »)
    // jusqu'au matin suivant ; ses membres ne partent pas sur une autre mission, mais on leur parle et on les équipe.
    // expeditionOf : la mission d'un mercenaire, programmée ou partie ; awayOf : seulement s'il a quitté le camp.
    function expeditionsOf(state){ return state.expeditions||(state.expeditions=[]); }
    function expeditionOf(state,mercenaryId){ return expeditionsOf(state).find(e=>e.memberIds.includes(mercenaryId))||null; }
    function awayOf(state,mercenaryId){ const e=expeditionOf(state,mercenaryId); return e&&e.status!=="scheduled"?e:null; }
    // La phrase commune (recruit-dialogue.js, missionReason), accordée.
    function busyReason(state,mercenaryId){
      const m=(state.company?.roster||[]).find(x=>x.id===mercenaryId);
      return Words.missionReason(m,expeditionOf(state,mercenaryId)||{status:"away"});
    }
    // Le matin du départ : contrat en route (« outbound »), garde du corps absent (« away »). L'acompte de la garde du
    // corps arrive ce matin-là (Idan, 2026-11-02 : « On reçoit l'argent le lendemain matin ! »).
    // L'acompte, avant la paie du matin (les rentrées avant les dépenses) ; departScheduled ne le paie qu'une fois.
    function payDepartureAdvances(state){
      for(const expedition of expeditionsOf(state)){
        if(expedition.status!=="scheduled"||state.day<expedition.departDay) continue;
        // payOnDeparture : les gardes signées avant cette règle ont déjà été payées à la signature (ancienne sauvegarde).
        if(expedition.kind==="bodyguard"&&expedition.payOnDeparture&&!expedition.paid){
          expedition.paid=Number(expedition.offer.payment)||0;
          state.company.gold+=expedition.paid;
          if(ledgerRules) ledgerRules.share(rosterOf(state).filter(m=>expedition.memberIds.includes(m.id)),"bodyguard",expedition.paid,state.day,expedition.sent||expedition.memberIds.length);
        }
      }
    }
    function departScheduled(state){
      payDepartureAdvances(state);
      const departed=[];
      for(const expedition of expeditionsOf(state)){
        if(expedition.status!=="scheduled"||state.day<expedition.departDay) continue;
        expedition.status=expedition.kind==="bodyguard"?"away":"outbound";
        // Chacun quitte son rôle, sauf un officier ; il le reprendra au retour si la place est libre.
        expedition.leftRoles=[];
        for(const id of expedition.memberIds){
          const role=leaveRoleForMission(state,rosterOf(state).find(m=>m.id===id));
          if(role) expedition.leftRoles.push({id,...role});
        }
        departed.push(expedition);
      }
      return departed;
    }
    // Au jour J, on organise J+1 (Idan, 2026-11-02) : une mission signée aujourd'hui peut encore être annulée avant le
    // départ du lendemain matin. Le contrat retourne dans sa case du tableau ; la garde du corps n'a encore rien payé.
    function cancelExpedition(state,expeditionId){
      const list=expeditionsOf(state);
      const expedition=list.find(e=>e.id===expeditionId);
      if(!expedition) return {ok:false,reason:"Mission introuvable."};
      if(expedition.status!=="scheduled") return {ok:false,reason:"L’escouade est déjà partie."};
      list.splice(list.indexOf(expedition),1);
      // Ancienne sauvegarde : une garde du corps payée à la signature rend son paiement.
      if(expedition.kind==="bodyguard"&&!expedition.payOnDeparture) state.company.gold=Math.max(0,state.company.gold-(Number(expedition.offer.payment)||0));
      const slots=boardOf(state).slots;
      const slot=slots.find(x=>!x.offer&&x.takenId===expedition.offer.id)
        ||slots.find(x=>!x.offer&&x.emptyUntil===expedition.signedDay+TAVERN_EMPTY_DAYS)||slots.find(x=>!x.offer);
      if(slot){ slot.offer=expedition.offer; slot.emptyUntil=null; delete slot.takenId; }
      return {ok:true,expedition,returned:Boolean(slot)};
    }
    // Le chef de mission (Idan, 2027-01-01 : « Donner un intéret supplementaire aux officiers (lieutenant et tous les postes
    // nommés) en obligeant un chef de mission, le capitaine ou un officier à minima ») : une mission du tableau ne part pas
    // sans le capitaine ou un officier (roles.js : lieutenant, intendant, médecin, directeur de l'École, maîtres). Ni les
    // chasses ni les gardes du corps (« Chasses et Garde du corps ne sont pas des missions pour moi »).
    const LEADER_REASON="Il faut le capitaine ou un officier pour partir.";
    const canLead=(state,m)=>Boolean(m)&&(m.id===state?.company?.captainId||Boolean(Roles?.officerKeyOf(state,m)));
    const needsLeader=offer=>Boolean(offer)&&!offer.hunt&&offer.kind!=="bodyguard";
    function departExpedition(state,memberIds,offerId=null){
      const offer=boardOffer(state,{id:offerId,kind:"cleanup"});
      if(!offer) return {ok:false,reason:offerId==null?"Aucun contrat au tableau.":"Ce contrat n’est plus au tableau."};
      const roster=new Set(rosterOf(state).map(m=>m.id));
      const ids=[...new Set(memberIds)].filter(id=>roster.has(id));
      if(!ids.length) return {ok:false,reason:"Aucun mercenaire choisi."};
      if(ids.some(id=>expeditionOf(state,id))) return {ok:false,reason:"Un de ces mercenaires est déjà en mission."};
      const wounded=rosterOf(state).find(m=>ids.includes(m.id)&&isWounded(m));
      const she=Words.isFemale(wounded);
      if(wounded) return {ok:false,reason:wounded.name+(she?" est blessée : elle":" est blessé : il")+" doit d’abord guérir."};
      const blocked=ids.map(id=>missionBlocker(state,{id})).find(Boolean);
      if(blocked) return {ok:false,reason:blocked};
      if(needsLeader(offer)&&!rosterOf(state).some(m=>ids.includes(m.id)&&canLead(state,m))) return {ok:false,reason:LEADER_REASON};
      // Départ le lendemain matin, puis les jours de marche.
      const expedition={id:offer.id,offer,memberIds:ids,sent:ids.length,signedDay:state.day,departDay:state.day+1,arriveDay:state.day+1+offer.distance,status:"scheduled"};
      expeditionsOf(state).push(expedition);
      takeBoardOffer(state,offer);
      return {ok:true,expedition};
    }
    // Fin du combat : les morts quittent l'expédition, les autres prennent le chemin du retour. La renommée perdue sur un
    // échec compte tout de suite ; l'or, les objets et les primes attendent le retour. result : missions.outcome(...),
    // bonuses : [{id, bonus}] dues aux survivants (applyMissionAftermath, deferBonuses).
    function completeExpeditionCombat(state,expeditionId,{result,bonuses=[]}={}){
      const expedition=expeditionsOf(state).find(e=>e.id===expeditionId);
      if(!expedition||!result) return null;
      const roster=new Set(rosterOf(state).map(m=>m.id));
      expedition.memberIds=expedition.memberIds.filter(id=>roster.has(id));
      if(result.renown) state.company.missionRenown=(Number(state.company.missionRenown)||0)+result.renown;
      expedition.pending={victory:result.victory,reward:result.reward,chestGold:result.chestGold,items:[...result.loot,...result.chestItems],
        chestIds:result.chestItems.map(it=>it.id),bonuses:bonuses.map(b=>({id:b.id,bonus:b.bonus})),mounts:[...(result.mounts||[])]};
      expedition.status="returning";
      expedition.returnDay=state.day+expedition.offer.distance;
      return expedition.memberIds.length?{expedition}:finishExpedition(state,expedition);
    }
    // Retour au camp : l'or (récompense et coffre) et les objets rejoignent la compagnie, les primes sont versées aux
    // survivants encore dans la compagnie. Personne ne rentre : rien n'arrive.
    function finishExpedition(state,expedition){
      const pending=expedition.pending||{},back=expedition.memberIds.length>0,roster=new Set(rosterOf(state).map(m=>m.id));
      const report={expedition,gold:0,items:0,bonusPaid:0};
      if(back){
        report.gold=(Number(pending.reward)||0)+(Number(pending.chestGold)||0);
        state.company.gold+=report.gold;
        if(!Array.isArray(state.company.stock)) state.company.stock=[];
        const chest=new Set(pending.chestIds||[]);
        report.detected=detectChestItems(state,(pending.items||[]).filter(it=>chest.has(it.id)));
        state.company.stock.push(...(pending.items||[]));
        report.items=(pending.items||[]).length;
        // Les primes des survivants encore là, sur une même note (au prorata si la caisse ne suffit pas ; debts.js).
        const due=(pending.bonuses||[]).filter(b=>roster.has(b.id)).map(b=>({creditor:rosterOf(state).find(m=>m.id===b.id),amount:b.bonus,kind:"bonus"}));
        const bill=settleBill(state,due);
        report.bonusPaid=bill.paid;
        report.bonusOwed=bill.owed;
        // Son livre : la récompense, l'or du coffre et la valeur du butin, partagés entre les mercenaires envoyés ; sa prime
        // (due, et ce qui a été versé).
        if(ledgerRules){
          const loot=(pending.items||[]).reduce((s,it)=>s+(Number(itemValues?.value(it))||0),0);
          ledgerRules.share(rosterOf(state).filter(m=>expedition.memberIds.includes(m.id)),"missions",report.gold+loot,state.day,expedition.sent||expedition.memberIds.length);
          for(const l of bill.lines){ ledgerRules.addDue(l.creditor,"bonus",l.amount,state.day); ledgerRules.addPaid(l.creditor,l.amount-(Number(l.missing)||0),state.day); }
        }
        // Les montures capturées rentrent avec l'escouade : une place aux Écuries chacune, sinon relâchées.
        if(stableRules&&pending.mounts?.length) report.mounts=stableRules.admit(state,pending.mounts);
      }
      expedition.status="done";
      state.expeditions=expeditionsOf(state).filter(e=>e!==expedition);
      // De retour : chacun reprend son rôle si la place est libre (sinon, Pilier de comptoir).
      if(back) report.roles=expedition.memberIds.map(id=>resumeRoleAfterMission(state,rosterOf(state).find(m=>m.id===id))).filter(Boolean);
      return report;
    }
    // En mission (Idan, 2026-12-30 : « Il perd alors son rôle pendant la mission sauf les roles Officiers. Il récupère
    // automatiquement son rôle en revenant si une place est libre. ( Pendant la mission, il perd sa place à l'entrainement,
    // on peut y affecter quelqu'un d'autre.) En garde du corps, il ne peut pas retrouver son rôle, car à la perte le contrat
    // se termine ») : m.missionRole, le rôle qu'il reprendra.
    function leaveRoleForMission(state,m){
      const role=m&&Roles?Roles.storedRoleOf(state,m):null;
      if(!role||role.family==="officer") return null;
      if(role.key!=="guard") m.missionRole={family:role.family,key:role.key}; else delete m.missionRole;
      Roles.vacate(state,m);
      return role;
    }
    // {id, role, resumed} ou null (il n'avait rien à reprendre). Nommé officier entre-temps : il le reste.
    function resumeRoleAfterMission(state,m){
      const role=m?.missionRole;
      if(!role) return null;
      delete m.missionRole;
      let resumed=false;
      if(!(Roles&&Roles.storedRoleOf(state,m))){
        if(role.family==="training") resumed=assignTraining(state,m.id,role.key).ok;
        else if(role.family==="work") resumed=Boolean(CHORE_RULES()[role.key]?.send(state,m.id).ok);
      }
      return {id:m.id,role,resumed};
    }
    // Une escouade arrivée attend ses ordres (Idan, 2026-10-24) : pas de jour suivant tant que son combat n'est pas livré.
    function canAdvanceDay(state){
      // Un mercenaire repéré par la Tour de guet attend qu'on décide de son sort (Idan, 2026-11-04).
      const leaving=desertionRules?desertionRules.canAdvance(state):{ok:true};
      if(!leaving.ok) return {...leaving,desertion:leaving.id};
      // Des mutins attendent le capitaine (Idan, 2026-11-10).
      const rising=mutinyRules?mutinyRules.canAdvance(state):{ok:true};
      if(!rising.ok) return {...rising,mutiny:true};
      // L'usurier attend une réponse (Idan, 2026-11-11).
      const lender=usurerRules?usurerRules.canAdvance(state):{ok:true};
      if(!lender.ok) return {...lender,usurer:true};
      // Un mercenaire réclame une augmentation (Idan, 2026-11-04) : on lui répond d'abord.
      const asking=salaryReviewRules?salaryReviewRules.canAdvance(state):{ok:true};
      if(!asking.ok) return {...asking,salaryReview:asking.id};
      const waiting=expeditionsOf(state).find(e=>e.status==="arrived");
      return waiting?{ok:false,reason:"Une escouade attend vos ordres : livrez son combat avant de passer au jour suivant.",expedition:waiting}:{ok:true};
    }
    function advanceExpeditions(state){
      const arrived=[],returned=[],bodyguards=[];
      for(const expedition of [...expeditionsOf(state)]){
        if(expedition.status==="scheduled") continue;
        if(expedition.kind==="bodyguard"){
          if(state.day>=expedition.returnDay) bodyguards.push(finishBodyguard(state,expedition));
          continue;
        }
        if(expedition.status==="outbound"&&state.day>=expedition.arriveDay){ expedition.status="arrived"; arrived.push(expedition); }
        else if(expedition.status==="returning"&&state.day>=expedition.returnDay) returned.push(finishExpedition(state,expedition));
      }
      return {arrived,returned,bodyguards,waiting:expeditionsOf(state).filter(e=>e.status==="arrived")};
    }

    // Garde du corps (Idan, 2026-10-25 ; règles : bodyguard.js) : une case du tableau de la Taverne, comme le contrat.
    // Les offres montent avec le meilleur mercenaire de la compagnie (capitaine et intendant non compris).
    function bestMercenaryLevel(state){
      const company=state.company;
      return rosterOf(state).filter(m=>m.id!==company.captainId&&!offField(state,m))
        .reduce((best,m)=>Math.max(best,bodyguard.levelOf(m.reputation)),0);
    }
    // Qui peut partir : un mercenaire au camp, disponible (pas blessé ; fatigué, il peut), du niveau demandé ; ni le
    // capitaine (l'intendant, le médecin et les maîtres, oui : Idan, 2026-12-01).
    function canGuard(state,m,offer=boardOffer(state,{kind:"bodyguard"})){
      if(!m||!offer) return {ok:false,reason:"Aucune offre."};
      if(m.id===state.company.captainId) return {ok:false,reason:"Le capitaine reste à la compagnie."};
      if(missionBlocker(state,m)) return {ok:false,reason:missionBlocker(state,m)};
      if(!isAvailable(m,state)) return {ok:false,reason:m.recovery?"Il doit d’abord se remettre.":busyReason(state,m.id)};
      if(bodyguard.levelOf(m.reputation)<offer.level) return {ok:false,reason:"Réputation trop faible."};
      return {ok:true};
    }
    // Signature : les gardes partent le lendemain matin (mission programmée) et sont absents jusqu'au retour ; l'acompte
    // arrive le matin du départ (departScheduled).
    function departBodyguard(state,memberIds,offerId=null){
      const offer=bodyguard?boardOffer(state,{id:offerId,kind:"bodyguard"}):null;
      if(!offer) return {ok:false,reason:"Aucune offre de garde du corps."};
      const ids=[...new Set(memberIds)];
      if(ids.length!==offer.count) return {ok:false,reason:`Il faut ${offer.count} mercenaire${offer.count>1?"s":""}.`};
      const members=ids.map(id=>rosterOf(state).find(m=>m.id===id));
      for(const m of members){ const ok=canGuard(state,m,offer); if(!ok.ok) return {ok:false,reason:(m?.name?m.name+" : ":"")+ok.reason}; }
      const expedition={id:offer.id,kind:"bodyguard",offer,memberIds:ids,sent:ids.length,signedDay:state.day,departDay:state.day+1,returnDay:state.day+1+offer.days,status:"scheduled",payOnDeparture:true};
      expeditionsOf(state).push(expedition);
      takeBoardOffer(state,offer);
      return {ok:true,expedition,gold:offer.payment};
    }
    // Retour : chacun tire son sort (rentré, fatigué, blessé), gagne un peu de réputation et touche sa prime ; la
    // compagnie gagne un peu de renommée.
    function finishBodyguard(state,expedition){
      const results=[],bonuses=[];
      for(const id of expedition.memberIds){
        const m=rosterOf(state).find(x=>x.id===id);
        if(!m) continue;
        const back=bodyguard.rollReturn();
        if(back.issue==="fatigue"){ const rest=fatigueRecovery(back.days,state); if(rest) m.recovery=rest; }
        if(back.issue==="blesse") m.recovery={kind:"wounded",daysLeft:woundDaysFor(m,back.days,state),sinceDay:state.day};
        const reputation=bodyguard.reputationGain(back.issue);
        addCareerReputation(m,reputation);
        const bonus=Number(m.contract?.missionBonus)||0;
        if(bonus>0) bonuses.push({creditor:m,amount:bonus,kind:"bonus"});
        // Les jours de repos réels (dortoir, Bains, Dispensaire, médecin) ; 0 si le dortoir efface la fatigue.
        const days=back.issue==="blesse"?m.recovery.daysLeft:back.issue==="fatigue"?(m.recovery?.daysLeft||0):back.days;
        History.record(m,state.day,"bodyguard",{issue:back.issue,days,client:expedition.offer.client});
        results.push({mercenary:m,issue:back.issue,days,reputation,bonus});
      }
      // Les primes, sur une même note (au prorata si la caisse ne suffit pas ; debts.js).
      const bill=settleBill(state,bonuses);
      for(const l of bill.lines){ const r=results.find(x=>x.mercenary===l.creditor); if(r) r.owed=l.missing; }
      const renown=results.length?bodyguard.renownGain():0;
      if(renown) state.company.missionRenown=(Number(state.company.missionRenown)||0)+renown;
      state.expeditions=expeditionsOf(state).filter(e=>e!==expedition);
      return {expedition,results,bonusPaid:bill.paid,bonusOwed:bill.owed,renown};
    }

    // AdvanceTime(5) = cinq résolutions successives d'une journée. Seul un nombre entier de jours ≥ 0 est accepté.
    function advanceTime(state,days=1){
      if(!Number.isInteger(days)||days<0) throw new RangeError("AdvanceTime : nombre de jours entier ≥ 0 attendu, reçu "+days);
      const reports=[];
      for(let i=0;i<days;i++) reports.push(advanceOneDay(state));
      return reports;
    }

    // §10 — Signature : un accord conclu, et assez de places libres au Dortoir (deux pour un ogre, une demi pour un
    // halfling, un gnome ou un gobelin).
    function signCandidate(state,mercenaryId){
      const candidate=tavern.findCandidate(state.tavern,mercenaryId);
      if(!candidate) return {ok:false,reason:"Candidat introuvable."};
      const agreed=candidate.negotiation?.agreed;
      if(!agreed) return {ok:false,reason:"Aucun accord conclu avec ce candidat."};
      const places=dormitoryPlaces(candidate.mercenary);
      if(dormitoryFree(state)<places) return {ok:false,dormFull:true,places,
        reason:places>1?"Dortoir plein : il faut deux places pour un ogre.":"Dortoir plein : impossible de finaliser le recrutement."};
      const mercenary=candidate.mercenary;
      // Au jour J, on organise J+1 (Idan, 2026-11-02 : « on recrute immédiatement, mais on paye le salaire à j+1 et elle
      // peut partir en mission ou faire des actions concrètes à j+1. Seul l'équipement est immédiat ») : il rejoint la
      // compagnie tout de suite (on l'équipe, on planifie sa journée de demain) ; un poste attend le lendemain matin.
      mercenary.contract={dailySalary:agreed.salary,missionBonus:agreed.bonus,signedDay:state.day,joinDay:state.day+1};
      rosterOf(state).push(mercenary);
      History.record(mercenary,state.day,"joined",{initial:false});
      // Ses progrès partent de sa signature (progress-history.js).
      if(progressRules) progressRules.start(mercenary,state.day);
      if(ledgerRules) ledgerRules.start(mercenary,state.day);
      assignBiography(state,mercenary);
      tavern.removeCandidate(state.tavern,candidate);
      return {ok:true,mercenary};
    }

    // Cruxor Limortel reste comme mercenaire (Idan, 2026-12-24 : « si on le retire de l'intendance, on le garde comme
    // mercenaire ! On lui fait une fiche de soldat tres mauvais. Il coute 10 Po de salaire ») : quand un mercenaire devient
    // intendant, il rejoint la compagnie, même si le dortoir est plein. Humain des Cités libres, Érudit, Loyal neutre ;
    // une recrue de niveau 1 tirée normalement, puis toutes ses valeurs divisées par 2 (« La moitié d'une recrue ») ; il
    // garde ses 30 d'Intendance ; son portrait, sans biographie tirée ; son titre et son équipement. Salaire fixe, jamais
    // renégocié. L'aptitude Immortel : ses jets de mort en mission sont toujours réussis, ses blessures durent deux fois
    // plus (mission-end.js). Données : old-steward.json,
    // mercenaire. Une seule fois : null s'il est déjà là ou s'il n'y a pas de quoi le créer.
    function enlistOldSteward(state,{initial=false}={}){
      const D=reference?.oldSteward,M=D?.mercenaire,old=state?.company?.oldSteward;
      if(!M||!generator?.createMercenary||!old||old.memberId!=null) return null;
      const id=state.nextId++;
      const m=generator.createMercenary({id,captain:captainOf(state),forcedPeople:M.peuple,forcedCulture:M.culture,
        forcedOrigin:M.origine,forcedAlignment:M.alignement,forcedAscendance:null});
      const share=Number(M.part_des_valeurs)||0.5,cut=v=>Math.max(0,Math.round((Number(v)||0)*share));
      for(const k of Object.keys(m.stats||{})) m.stats[k]=Math.max(1,cut(m.stats[k]));
      for(const group of Object.values(m.skills||{})) for(const k of Object.keys(group||{}))
        if(typeof group[k]!=="boolean") group[k]=cut(group[k]); // les aptitudes oui/non restent oui/non
      for(const k of Object.keys(m.resistances||{})) m.resistances[k]=cut(m.resistances[k]);
      if(m.skills?.camp) m.skills.camp.Intendance=Number(D.intendance)||30;
      m.pvMax=Math.ceil(3*((m.stats.Constitution||0)+0.2*(m.stats.Endurance||0)+0.1*(m.stats["Volonté"]||0)));
      m.pv=m.pvMax;
      m.mana=Number(m.stats["Réserve de mana"])||0;
      generator.recalculateReputation?.(m);
      const [first,...rest]=String(D.nom||"Cruxor Limortel").split(" ");
      Object.assign(m,{name:D.nom||"Cruxor Limortel",firstName:first,familyName:rest.join(" ")||null,sex:D.sexe||"M",unique:D.code||"cruxor",
        avatar:{id:D.code||"cruxor",portrait:M.portrait||null,full:M.plein_pied||M.portrait||null},biography:null,
        salary:Number(M.salaire)||0});
      // Ses aptitudes : Immortel (ses jets de mort en mission réussis, ses blessures deux fois plus longues ; mission-end.js).
      for(const name of M.aptitudes||[]) if(m.skills?.physiology) m.skills.physiology[name]=true;
      delete m.naming;
      // Son titre (Idan, 2026-12-24 : « L'immortel, quoi d'autre ? (ça fera une répétition, ça m'amuse ! :) ») et son
      // équipement, à la place de celui de la recrue (« Il a une armure lourde, un pavois et une épée courte, le tout en
      // T3 ! » ; l'Armure de plates).
      if(M.titre) m.fixedTitle=M.titre;
      const gear=(M.equipement||[]).map(g=>({slot:g.emplacement,item:generator.createItemByName?.(g.type,g.nom,Number(g.tier)||1)}))
        .filter(g=>g.item&&g.slot);
      if(gear.length){
        const slots=Object.fromEntries(Object.keys(m.equipment?.slots||{}).map(k=>[k,null]));
        m.items=gear.map(({slot,item})=>({...item,id:item.id.replace("-shop-","-"+m.id+"-"),owner:m.id,slot}));
        for(const item of m.items) slots[item.slot]=item.id;
        const armor=m.items.find(item=>item.itemType==="armor");
        m.equipment={...m.equipment,slots,...(armor?{armorClass:armor.category}:{})};
      }
      // Sa part du butin (Idan, 2027-01-01 : « Salaire à 10 PO et 1% ! ») : notée pour les parts, qui remplaceront la
      // prime (doc 09 §6).
      m.contract={dailySalary:Number(M.salaire)||0,missionBonus:Number(M.prime)||0,missionShare:Number(M.part_du_butin)||0,
        signedDay:state.day,joinDay:state.day,fixedSalary:true};
      rosterOf(state).push(m);
      History.record(m,state.day,"joined",{initial,oldSteward:true});
      if(progressRules) progressRules.start(m,state.day);
      if(ledgerRules) ledgerRules.start(m,state.day);
      old.memberId=m.id;
      return m;
    }

    // Négociation rompue : le candidat quitte immédiatement la Taverne ; sa place sera remplie le lendemain matin.
    function offerToCandidate(state,mercenaryId,offer){
      const candidate=tavern.findCandidate(state.tavern,mercenaryId);
      if(!candidate) return {outcome:"invalid",reason:"Candidat introuvable."};
      const captain=captainOf(state);
      const bond=captain&&affinity?affinity.memberAffinity(captain,candidate.mercenary):null;
      const result=tavern.makeOffer(candidate,offer,{affinity:bond?.ok?bond.total:0});
      if(result.outcome==="left") tavern.removeCandidate(state.tavern,candidate);
      return result;
    }

    // L'Intendant est un rôle que le joueur donne à un mercenaire de la compagnie (steward.js : la nomination) ;
    // sans lui, la compagnie n'a pas d'Intendant (décision Idan, PR #11).
    function intendantOf(state){
      return rosterOf(state).find(m=>m.id===state.company.intendantId)||null;
    }

    // Le conseil de construction de l'intendant (Idan, 2026-12-31 ; règles : building-advice.js). codes : les cartes des
    // listes de Construction (camp-buildings-ui.js) ; slaves : le prix avec des esclaves, si on les a choisis. Seulement
    // celles qu'on peut lancer (ni chantier, ni niveau du bâtiment requis, ni autre salle du bâtiment en chantier).
    // Les talents : les salles d'entraînement construites (sans les ailes des animaux ni le Mémorial) et celles qu'on
    // peut lancer ; chacun y vaut ce que la salle travaille (school-training.js, valueOf). La compagnie, sans les
    // prisonniers ; le capitaine compte pour le rang, pas comme talent. null sans intendant.
    const adviceRules=BuildingAdvice?BuildingAdvice.createBuildingAdviceRules({reference}):null;
    function buildingAdvice(state,codes,{slaves=false}={}){
      const steward=intendantOf(state);
      if(!steward||!adviceRules) return null;
      const company=state.company,have=key=>Number(company[key])||0,candidates=[];
      for(const code of codes||[]){
        const next=buildingWork(state,code)?null:nextBuildingLevel(state,code);
        if(!next||next.locked||next.busy) continue;
        const cost=buildCostFor(next,slaves);
        const missing={gold:Math.max(0,cost.gold-have("gold")),wood:Math.max(0,(Number(cost.wood)||0)-have("wood")),
          stone:Math.max(0,(Number(cost.stone)||0)-have("stone"))};
        candidates.push({code,level:next.level,gold:cost.gold,missing,affordable:!missing.gold&&!missing.wood&&!missing.stone,
          adds:buildingPlacesAt(code,next.level)-buildingPlacesAt(code,next.level-1)});
      }
      const members=rosterOf(state).filter(m=>!m.dungeon);
      const placeOf=row=>({code:row.code,school:row.ecole||null,trains:row.entraine||row.ecole||(row.code===SCHOOL_HALL?"Puissance magique":null)});
      const places=[
        ...trainingRooms(state).filter(r=>!r.animal&&r.code!==MEMORIAL.code)
          .map(r=>({code:r.code,room:r,open:roomPlacesUsed(state,r.code)<r.places})),
        ...candidates.map(c=>CAMP_BUILDINGS.get(c.code)).filter(row=>!buildingLevel(state,row.code)&&hasPlaces(row)&&!animalWing(row))
          .map(row=>({code:row.code,room:placeOf(row),open:false}))];
      const value=(m,room)=>schoolTraining?schoolTraining.valueOf(m,room):0;
      const lastDesertion=Math.max(-Infinity,...(company.deserters||[]).map(d=>Number(d.day)).filter(Number.isFinite));
      return adviceRules.advise({intendance:Number(steward.skills?.camp?.Intendance)||0,candidates,places,
        members:members.map(m=>({id:m.id,room:trainingRoomOf(state,m),counts:m.id!==company.captainId,
          values:Object.fromEntries(places.map(p=>[p.code,value(m,p.room)]))})),
        camp:{count:members.length,wounded:members.filter(isWounded).length,
          fatigued:members.filter(m=>m.recovery?.kind==="fatigued").length,
          daysSinceDesertion:Number.isFinite(lastDesertion)?state.day-lastDesertion:null,gold:have("gold"),payroll:payroll(state)}});
    }

    // Bilan de fin de mission appliqué à la compagnie (10-mission-time §7 et §8, décisions Idan du 2026-10-03) :
    // les morts quittent la compagnie, les blessés et les fatigués deviennent indisponibles,
    // la prime de mission de chaque survivant sous contrat est payée, et la mort du capitaine met fin à la partie.
    // aftermath : résultat de MercenairesMissionEnd.resolveMissionEnd. Les participants hors compagnie sont ignorés.
    // Un bilan déjà appliqué ne crédite pas une seconde fois l'XP, la réputation ni les primes.
    const appliedAftermaths=new WeakMap();
    // options.deferBonuses : les primes ne sont pas versées tout de suite (report.bonusesDue) ; une expédition les verse au
    // retour de l'escouade (doc 17).
    // Nos montures en fin de mission (Idan, 2026-11-07 : « elle a la même fiche qu'un mercenaire ») : results de
    // resolveMissionEnd ; leur repos se compte comme celui de nos mercenaires (Dispensaire, médecin, bains chauds).
    // Renommer un mercenaire librement (Idan, 2026-11-07 : « renommer un mercenaire ou un animal librement »).
    function renameMember(state,id,name){
      const member=(state?.company?.roster||[]).find(m=>String(m.id)===String(id));
      const clean=Stables?Stables.cleanName(name):String(name??"").trim().slice(0,40);
      if(!member) return {ok:false,reason:"Mercenaire introuvable."};
      if(!clean) return {ok:false,reason:"Il faut un nom."};
      const before=member.name;
      // Le prénom (les dialogues l'emploient) : le premier mot ; le reste, le nom de famille.
      const [first,...rest]=clean.split(" ");
      Object.assign(member,{name:clean,firstName:first,familyName:rest.join(" ")||null});
      return {ok:true,member,before,name:clean};
    }

    // stars : le niveau de la mission (multiplicateur d'étoiles de l'XP, Idan, 2026-11-08) ; 1 sans mission.
    function applyMountAftermath(state,results,{stars=1}={}){
      return stableRules?stableRules.applyAftermath(state,results,{woundDays:days=>woundDaysFor({},days,state),
        fatigueDays:days=>fatigueDaysFor(days,state,{dormitory:false}),
        learn:(sheet,progress)=>progression?progression.apply(sheet,progression.gains(progress,sheet,{stars})):[]}):null;
    }
    // options.duel : le Défi du capitaine (applyDuel) — ni prime, ni réputation, ni « retour de mission » dans l'historique.
    function applyMissionAftermath(state,aftermath,options={}){
      if(appliedAftermaths.has(aftermath)) return appliedAftermaths.get(aftermath);
      const duel=Boolean(options.duel);
      const report={deaths:[],wounded:[],fatigued:[],bonuses:[],bonusPaid:0,bonusesDue:[],gameOver:false,progression:[],heritage:[]};
      // Classement du début de mission : les morts d'une même mission sont pondérés sur ce même classement,
      // quel que soit l'ordre des résultats (Idan, 2026-10-20).
      const renownBefore=companyRenown(state);
      const standingAtStart=new Map(renownBefore.ranking.map(x=>[x.id,x]));
      for(const result of aftermath.results){
        const roster=rosterOf(state);
        const mercenary=roster.find(m=>m.id===result.id);
        if(!mercenary) continue;
        if(result.dead){
          // Héritage (issue #111) : 20 % de la part du défunt juste avant son retrait, figés pour toujours
          // et comptés une seule fois. Le capitaine n'en laisse pas : sa mort met fin à la partie.
          const entry=recordHeritage(state,mercenary,standingAtStart.get(mercenary.id));
          if(entry) report.heritage.push(entry);
          // Le Mémorial (Idan, 2026-11-09) : sa dernière mission dans son historique, puis son portrait, la cause de sa
          // mort (result.cause, notée quand il est tombé) et son épitaphe.
          if(duel) History.record(mercenary,state.day,options.deathEvent||"duel",{});
          else History.recordDeath(mercenary,state.day,{progress:result.progress,captured:Boolean(result.captured)});
          if(memorialRules){
            const cause=result.captured?{kind:"captured"}:result.cause||null;
            const memorial=memorialRules.record(state,mercenary,{cause});
            if(memorial) (report.memorial=report.memorial||[]).push(memorial);
          }
          roster.splice(roster.indexOf(mercenary),1);
          // Sa mort éteint ce que la compagnie lui devait.
          debtRules?.forget(state,mercenary.id);
          if(state.company.intendantId===mercenary.id) state.company.intendantId=null;
          if(state.company.medicId===mercenary.id) state.company.medicId=null;
          if(Posts) Posts.release(state,mercenary);
          // Ses montures repartent dans l'enclos (Idan, 2026-11-07), qu'il la montât ou non.
          const mounts=stableRules?stableRules.returnToStable(state,mercenary):[];
          if(mounts.length) report.mountsReturned=(report.mountsReturned||[]).concat(mounts);
          // Son inventaire, gardé au dortoir, retourne à l'Intendance (Idan, 2026-10-30) ; ce qu'il portait reste avec
          // lui (butin d'une victoire, perdu sur une défaite).
          const worn=new Set(Object.values(mercenary.equipment?.slots||{}).filter(Boolean));
          const kept=(mercenary.items||[]).filter(item=>!worn.has(item.id));
          if(kept.length){
            if(!Array.isArray(state.company.stock)) state.company.stock=[];
            state.company.stock.push(...kept.map(item=>({...item,owner:null,slot:null})));
            mercenary.items=mercenary.items.filter(item=>worn.has(item.id));
            report.inventoryReturned=(report.inventoryReturned||[]).concat(kept);
          }
          if(mercenary.avatar?.id) (state.avatarsRetired=state.avatarsRetired||[]).push(mercenary.avatar.id);
          report.deaths.push(mercenary);
          continue;
        }
        // XP naturelle de la mission (08-progression-and-experience.md §2 ; Idan, 2026-10-06) : appliquée
        // en fin de mission aux survivants, y compris ceux qui ont fui le combat.
        // Réputation de carrière (09 §1) : retour de mission, critiques et ennemis blessés / mis hors combat.
        const why={};
        if(progression){
          const xp=progression.gains(result.progress,mercenary,{stars:options.stars,why});
          const changes=progression.apply(mercenary,xp);
          // Un duel ne rapporte pas de réputation (ni retour de mission, ni adversaire abattu).
          const gain=duel?null:progression.reputationGains(result.progress,{wounded:result.wounded});
          report.progression.push({mercenary,xp,changes,reputation:gain?{...gain,...progression.applyReputation(mercenary,gain)}:null});
        }
        // Tout ce que la mission a fait bouger (en mission : les compagnons animaux), par cause (missionCause).
        if(progressRules) progressRules.claim(mercenary,missionCause(why,Boolean(options.duel)));
        const days=recoveryDaysFor(state,mercenary,result);
        if(result.wounded){
          mercenary.recovery={kind:"wounded",daysLeft:days,sinceDay:state.day};
          report.wounded.push(mercenary);
        }else{
          const rest=fatigueRecovery(result.fatigueDays,state);
          if(rest){ mercenary.recovery=rest; report.fatigued.push(mercenary); }
        }
        // Historique : une mission de plus, ses adversaires abattus, ses coups encaissés, sa blessure ou sa fatigue au camp
        // (un duel s'écrit à part).
        if(!duel) History.recordMission(mercenary,state.day,{progress:result.progress,wounded:result.wounded,days,
          nearDeath:result.death&&!result.dead?Number(result.death.p)||0:0});
        // §8 — La prime de mission individuelle n'est payée que si le mercenaire revient ; pas à celui qui a fui hors de
        // la carte (Idan, 2026-10-24, doc 17 §8).
        const bonus=result.offMap||duel?0:Number(mercenary.contract?.missionBonus)||0;
        if(bonus>0&&options.deferBonuses) report.bonusesDue.push({id:mercenary.id,mercenary,bonus});
        else if(bonus>0) report.bonuses.push({mercenary,bonus});
      }
      // Les primes, sur une même note (au prorata si la caisse ne suffit pas ; debts.js) : la part impayée est due.
      if(report.bonuses.length){
        const bill=settleBill(state,report.bonuses.map(b=>({creditor:b.mercenary,amount:b.bonus,kind:"bonus"})));
        report.bonusPaid=bill.paid;
        report.bonusOwed=bill.owed;
        report.bonuses=report.bonuses.map((b,i)=>({...b,owed:bill.lines[i]?.missing||0}));
      }
      if(aftermath.captainDead){
        state.gameOver={day:state.day,reason:"captain-dead"};
        report.gameOver=true;
      }
      report.renown={before:renownBefore.total,after:companyRenown(state).total};
      appliedAftermaths.set(aftermath,report);
      return report;
    }

    // Les questions à l'aubergiste (doc 14 §6 bis) : chacune coûte de l'or (tavern.advice.cost), même déjà posée ; la
    // réponse reste figée (tavern.keeperAnswer). compute(draw) : la réponse, estimée avec draw() (±10 %).
    function askTavernkeeper(state,mercenaryId,key,compute){
      const candidate=tavern.findCandidate(state.tavern,mercenaryId);
      if(!candidate) return {ok:false,reason:"Candidat introuvable."};
      const cost=Tables.constant(reference,"tavern.advice.cost",1);
      if(state.company.gold<cost) return {ok:false,reason:"gold",cost};
      const result=tavern.keeperAnswer(candidate,key,compute);
      if(!result) return {ok:false,reason:"Réponse inconnue : "+key};
      state.company.gold-=cost;
      return {ok:true,cost,...result};
    }

    return {
      STARTING_GOLD,
      STARTING_DORMITORY_CAPACITY,
      progressRules,ledgerRules,
      createCampaign,
      advanceTime,
      fillTavernBoard,boardOffers,boardOffer,boardSize,companyRenownLevel,
      canGuard,
      departBodyguard,
      bestMercenaryLevel,
      tavernSlots:state=>boardOf(state).slots,
      expeditionOf,
      awayOf,
      missionBlocker,campActivityOf,
      busyReason,
      departScheduled,
      canAdvanceDay,
      departExpedition,cancelExpedition,LEADER_REASON,canLead,needsLeader,
      completeExpeditionCombat,
      dormitoryFree,
      dormitoryUsed,
      campBuildingRow,campBuildingCodes,campRoomCodes,buildingLevel,placesAt,buildingPlaces,buildingPlacesAt,schoolRooms,trainingRooms,captainTraining,setCaptainTraining,
      villageMarket:villageRules,roleOf,roleName,hasRole,roleNames,guardRules,villageLevel,guardContracts,guardContractOf,guardContractStats,guardOffer,guardChance,canAssignGuard,assignGuard,withdrawGuard,checkGuard,guardMorning,guardClient,trainingRoomOf,roomAssignees,roomPlacesUsed,canAssignTraining,assignTraining,removeTraining,runSchoolDay,schoolDayOf,schoolEntryOf,roomAllows,schoolTraining,spellStudy,armorStudy,poisonStudy,lumberjacks,miners,palaceWorkers,alchemists,craftWorkers,dungeonRules,canteenRules,desertionRules,memorialRules,duelRules,canChallenge,applyDuel,cellarRules,applyCellarFight,debtRules,mutinyRules,applyMutinyFight,usurerRules,applyUsurerFight,salaryReviewRules,stableRules,tamingRules,socialPolicy:social,agenda,studyBusy,buildingWork,roomInWork,nextBuildingLevel,startBuilding,campBuildingEffects,
      buildMaterials,withSlaves,buildShortfall,
      woundDaysFor,fatigueDaysFor,recoveryDaysFor,dormitoryFatigueCut,enlistOldSteward,
      dormitoryPlaces,
      dormitoryExpansionCost,
      nextDormitoryExpansion,
      startDormitoryExpansion,
      dormitoryQuality,
      nextDormitoryQuality,
      startDormitoryQuality,
      lieutenantQuarters,
      lieutenantQuarterCost,
      nextLieutenantQuarter,
      startLieutenantQuarter,
      signCandidate,
      offerToCandidate,
      askTavernkeeper,
      intendantOf,buildingAdvice,adviceRules,
      medicOf,medicCareFactor,medicRenown,
      isAvailable,
      canJoinExpedition,
      fatigueOnArrival,
      applyMissionAftermath,
      applyMountAftermath,
      renameMember,
      companyRenown,
      suitorCount,
      assignBiography,
      ensureBiographies,
      ensureInitialContracts,
      ensureAvatars,
      ensureRenamedNames,
      ensureStartingStock,
      ensureHalvedMissionBonuses,
      ensureTwoHandedGrips,
      ensureOneHandedStyle,
      ensureArmorPorts,
      ensureHistories,
      payroll,
      averageSalary,
      paySalaries
    };
  }

  return {createCampaignRules,serializeCampaign,restoreCampaign,SAVE_VERSION};
});
