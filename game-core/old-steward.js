"use strict";

// Cruxor Limortel, l'ancien intendant (Idan, 2026-11-12) : « un vieux qui était intendant avant le nouveau capitaine,
// qui veut juste partir à la retraite, et qui demande en permanence à être remplacé. Il a 30 d'intendance (Idan, 2026-11-22 ; 10 avant) et il est là
// par défaut. »
// - Il fait tout ce que fait un intendant (estimations à la Taverne, appui des échanges et des apprentissages, prix des
//   marchands, tags), avec son Intendance (old-steward.json, intendance).
// - Ce n'est pas un mercenaire : ni salaire, ni place au dortoir, ni fiche, ni mission. Il n'est pas dans la compagnie
//   (company.oldSteward : depuis quand, et le jour de son départ).
// - L'affinité d'un mercenaire envers lui : exactement celle qu'il a pour le capitaine (Idan : « B »).
// - Dès qu'un mercenaire devient intendant, il quitte le poste pour de bon et reste comme mercenaire (Idan, 2026-12-24 :
//   « si on le retire de l'intendance, on le garde comme mercenaire ! » ; campaign.js, enlistOldSteward).
// Données : data/reference/old-steward.json. Interface : prototype-web/steward-ui.js.
(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.MercenairesOldSteward=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  // Les constantes de formula-constants.json (reference-tables.js).
  const Tables=globalThis.MercenairesTables||require("./reference-tables.js");
  const ID="cruxor";
  const num=(v,f=0)=>{ const n=Number(v); return Number.isFinite(n)?n:f; };
  const rosterOf=state=>state?.company?.roster||[];
  const captainOf=state=>rosterOf(state).find(m=>m.id===state?.company?.captainId)||null;
  const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

  function createOldSteward({reference}={}){
    const D=reference?.oldSteward||{};
    const constant=Tables.constants(reference);
    const HELP={skill:constant("equipment_deal.steward_skill_weight",0.2),
      affinity:constant("equipment_deal.steward_affinity_weight",0.25)};
    // Au début d'une partie : il est là.
    const start=day=>({since:num(day,1),retiredDay:null});
    // Il tient l'Intendance tant qu'il n'est pas parti et qu'aucun mercenaire n'est intendant.
    const present=state=>{
      const old=state?.company?.oldSteward;
      return Boolean(old&&old.retiredDay==null&&state.company.intendantId==null);
    };
    // Lui, comme un intendant (ce que lisent les règles : son nom, son Intendance). Son image aussi comme avatar, adresse
    // depuis la racine du site, comme sa version mercenaire (campaign.js) : les bulles de discussion lisent l'avatar, sans
    // lui on voyait ses initiales (Idan, 2026-12-28 : « Avatar de Cruxor »).
    function person(state){
      if(!present(state)) return null;
      const face=D.portrait?"/"+String(D.portrait).replace(/^\/+/,""):null;
      return {id:ID,npc:true,name:D.nom||"Cruxor Limortel",sex:D.sexe||"M",portrait:D.portrait||null,
        avatar:face?{id:"cruxor",portrait:face,full:face}:null,
        skills:{camp:{Intendance:num(D.intendance,30)}},stats:{},resistances:{}};
    }
    // L'intendant de la compagnie : le mercenaire nommé, sinon lui.
    function stewardOf(state){
      const id=state?.company?.intendantId;
      if(id!=null) return rosterOf(state).find(m=>m.id===id)||null;
      return person(state);
    }
    const isOld=steward=>Boolean(steward?.npc&&steward.id===ID);
    // L'affinité d'un mercenaire envers l'intendant : envers lui, celle qu'il a pour le capitaine (acquis compris) ;
    // envers un mercenaire, la règle de toujours (peuple, culture, alignement). affinity : affinity.js.
    function feeling(state,steward,m,affinity){
      if(!steward||!m||!affinity) return 0;
      if(isOld(steward)) return num(affinity.memberAffinity?.(captainOf(state),m)?.total);
      return num(affinity.affinity?.(steward,m)?.total);
    }
    // L'appui de l'intendant (Idan, 2026-10-24 ; formule de JC validée) : + 0,2 × son Intendance + 0,25 × l'affinité du
    // mercenaire envers lui. Pas d'aide quand c'est à l'intendant lui-même qu'on parle. Échanges d'équipement, sorts,
    // aptitudes, bois : une seule règle (audit, Idan, 2026-12-27 : elle était recopiée dans 4 modules). {steward, bonus}.
    function help(state,m,affinity){
      const steward=stewardOf(state);
      // Blessé, l'officier n'apporte plus l'effet de son poste (Idan, 2026-12-30 : « Oui ! »).
      if(!steward||steward===m||steward.recovery?.kind==="wounded") return {steward:null,bonus:0};
      const skill=clamp(Number(steward.skills?.camp?.Intendance)||0,0,100);
      return {steward,bonus:HELP.skill*skill+HELP.affinity*feeling(state,steward,m,affinity)};
    }
    // Un mercenaire devient intendant : il quitte le poste pour de bon (il reste comme mercenaire). true s'il vient de le
    // quitter.
    function retire(state){
      const old=state?.company?.oldSteward;
      if(!old||old.retiredDay!=null) return false;
      old.retiredDay=num(state.day,1);
      return true;
    }
    const retired=state=>state?.company?.oldSteward?.retiredDay!=null;
    return {ID,copy:D,start,present,person,stewardOf,isOld,feeling,help,retire,retired};
  }

  return {ID,createOldSteward};
});
