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
// - Chaque matin de travail : affinité −1 (camp.lumber.daily_affinity).
// - Effet (Idan, 2026-11-18 : « ils rapportent du bois et de la pierre » ; « Cabane et Guilde produisent ») : chaque matin,
//   du bois (Cabane) ou de la pierre (Guilde) dans les réserves de la compagnie (company.wood, company.stone) :
//   - le bâtiment : 20 × 0,5 × étoiles de renommée de la compagnie × niveau du bâtiment (camp.resources.hall_*) ;
//   - chaque ouvrier : 15 × (Force ÷ 50)² (camp.resources.worker_*) : « envoyer un mec très fort, c'est très utile, un
//     gobelin avec 10 en force, ça rapporte rien ».
//
// Le Palais des plaisirs (Idan, 2026-11-04 : « On peut y faire travailler nos mercenaires, ils rapportent des pièces d'or en
// fonction de leur charisme et de leur réputation » ; « Il faut que ça soit rentable » ; « Le maître augmente les gains » ;
// « Parfait ») : course "palace", même affectation, sans test non plus (Idan, 2026-12-30), −1 d'affinité par jour. Chaque
// matin, chacun rapporte Charisme × (1 + 0,2 × niveau de réputation) PO (camp.palace.reputation_weight ; niveau 1 à 15,
// reputation-stars.json), × (1 + Charisme du Maître des plaisirs ÷ 200) s'il y en a un (camp.palace.master_divisor).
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
      notAssigned:"Il ne travaille pas au Palais."}}
  };

  // course : "lumber" (Cabane, par défaut), "mine" (Guilde) ou "palace" (Palais des plaisirs).
  // camp : { buildingLevel(state, code), expeditionOf(state, id), busyElsewhere(state, id) → raison ou null (un
  //          apprentissage, l'autre corvée), offField(state, m) (intendant, médecin, maîtres : à leur poste),
  //          companyLevel(state) → étoiles de renommée de la compagnie (1 à 15), masterOf(state) → le Maître des plaisirs }
  //          (campaign.js).
  function createLumberRules({reference,random=Math.random,affinity=null,camp,course="lumber"}={}){
    const COURSE=COURSES[course]||COURSES.lumber,T=COURSE.text,hall=COURSE.hall;
    const k=(code,fallback)=>Tables.constant(reference,code,fallback);
    const C={
      hallYield:k("camp.resources.hall_yield",20),starWeight:k("camp.resources.hall_star_weight",0.5),
      workerYield:k("camp.resources.worker_yield",15),forceRef:k("camp.resources.worker_force_ref",50),
      forceExponent:k("camp.resources.worker_force_exponent",2),
      daily:k(COURSE.prefix+".daily_affinity",k("camp.lumber.daily_affinity",-1)),
      reputationWeight:k("camp.palace.reputation_weight",0.2),masterDivisor:k("camp.palace.master_divisor",200)
    };
    const rosterOf=state=>state?.company?.roster||[];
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
    // La perte d'affinité de chaque matin de travail (plus de relance : Idan, 2026-12-30).
    const dailyLoss=()=>C.daily;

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
      return {ok:true,entry};
    }

    // Le bois ou la pierre d'une journée : le bâtiment (niveau × étoiles de renommée), puis chaque ouvrier selon sa Force.
    const hallOutput=state=>Math.round(C.hallYield*C.starWeight*(Number(camp.companyLevel?.(state))||1)
      *(Number(camp.buildingLevel(state,hall))||0));
    const workerOutput=m=>Math.round(C.workerYield*Math.pow(Math.max(0,stat(m,"Force"))/C.forceRef,C.forceExponent));
    // Chaque matin : ceux qui travaillent aujourd'hui perdent un peu d'affinité ; le bâtiment et ses ouvriers rapportent.
    // Blessé, il garde son travail sans y travailler ; un fatigué travaille (« Le travail, c'est la santé »).
    function morning(state){
      const list=entriesOf(state);
      for(let i=list.length-1;i>=0;i--) if(!memberOf(state,list[i].id)) list.splice(i,1);
      const workers=working(state).filter(e=>!camp.expeditionOf(state,e.id)&&memberOf(state,e.id)?.recovery?.kind!=="wounded");
      const report=[];
      for(const worker of workers){
        const m=memberOf(state,worker.id);
        // La politique sociale (Idan, 2026-11-04) : × (2 − taux ÷ 100) selon le salaire de la corvée.
        const delta=isCaptain(state,m)?0:(dailyLoss()*(camp.lossFactor?camp.lossFactor(state):1))||0;
        if(delta) m.affinityAcquired=(Number(m.affinityAcquired)||0)+delta;
        report.push({id:worker.id,affinityDelta:delta,mercenary:m});
      }
      // Au Palais : de l'or, chacun selon son Charisme et sa réputation (et le Maître des plaisirs).
      if(COURSE.effect==="gold"){
        let gold=0;
        for(const r of report){ r.gold=earnings(state,r.mercenary); gold+=r.gold; }
        state.company.gold=(Number(state.company.gold)||0)+gold;
        return {workers:report,gold};
      }
      // Cabane et Guilde : du bois ou de la pierre, même sans ouvrier.
      const resource=COURSE.resource,fromHall=hallOutput(state);
      let total=fromHall;
      for(const r of report){ r.output=workerOutput(r.mercenary); total+=r.output; }
      state.company[resource]=(Number(state.company[resource])||0)+total;
      return {workers:report,resource,hall:fromHall,total};
    }

    return {constants:C,HALL:hall,course,slots,entriesOf,entryOf,working,busyReason,tomorrowReason,dailyLoss,reputationLevel,earnings,canSend,send,
      withdraw,cancel:withdraw,morning,hallOutput,workerOutput};
  }

  return {createLumberRules,HALL,COURSES};
});
