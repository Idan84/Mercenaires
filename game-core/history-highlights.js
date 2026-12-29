"use strict";

// Les faits marquants d'un mercenaire, pour l'onglet Bio de la fiche complète (Idan, 2026-12-05 : « il faut hiérarchiser
// les infos. Savoir qu'il a accepté une arme y'a 6 mois, c'est cool mais pas indispensable » ; « fais les poids, je te
// fais confiance » ; « Les boss, c'est super important ») : chaque fait du journal (history.js) a un poids
// (data/reference/history-highlights.json) ; l'onglet montre les plus lourds, à égalité le plus récent. Le quotidien
// (poids 0) reste au journal complet.
//
// Deux faits viennent des retours de mission : sa mission la plus sanglante (une seule, à partir d'un nombre d'adversaires
// abattus) et une grave blessure (une longue convalescence). Le jet de mort n'est jamais nommé : « survit à une attaque
// qui aurait tué n'importe qui » (sa chance de mourir était forte) ou « survit à une grave blessure ».
// Module pur (portage Unreal : un tri pondéré). Les textes : character-sheet-copy.json (history.events).
(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.MercenairesHistoryHighlights=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  const rows=table=>Array.isArray(table)?table:Array.isArray(table?.rows)?table.rows:[];

  function createHistoryHighlightRules({reference}={}){
    const data=reference?.historyHighlights||{};
    const C={count:Number(data.nombre)||5,perKind:Number(data.max_par_fait)||2,graveDays:Number(data.grave_blessure_jours)||30,
      bloodyMin:Number(data.mission_sanglante_min)||3,deadlyChance:Number(data.attaque_mortelle_chance)||50};
    const weights=new Map(rows(data).map(r=>[r.fait+":"+(r.variante||""),r]));
    // Son poids : la ligne de sa variante, sinon celle du fait ; un fait inconnu ne remonte pas.
    const rowOf=(kind,variant)=>weights.get(kind+":"+(variant||""))||weights.get(kind+":")||null;

    // Les faits du journal qui peuvent remonter, avec leur variante ; les retours de mission donnent leurs deux faits.
    function facts(mercenary){
      const log=Array.isArray(mercenary?.history?.log)?mercenary.history.log:[];
      const out=[];
      let bloodiest=null;
      log.forEach((entry,index)=>{
        if(entry.kind==="mission"){
          if(entry.wounded&&Number(entry.days)>=C.graveDays) out.push({kind:"grave_wound",variant:null,entry,index});
          if(Number(entry.knockouts)>=C.bloodyMin&&(!bloodiest||entry.knockouts>bloodiest.entry.knockouts||entry.knockouts===bloodiest.entry.knockouts&&entry.day>=bloodiest.entry.day))
            bloodiest={kind:"mission",variant:"sanglante",entry,index};
          return;
        }
        let variant=entry.accepted===false?"refus":entry.success===false?"echec":null;
        if(entry.kind==="near_death") variant=Number(entry.chance)>=C.deadlyChance?"mortelle":"grave";
        out.push({kind:entry.kind,variant,entry,index});
      });
      if(bloodiest) out.push(bloodiest);
      return out;
    }
    // Les plus lourds d'abord, à égalité le plus récent ; au plus count, et au plus max (ou max_par_fait) de chaque sorte.
    function highlights(mercenary,{count=C.count}={}){
      const scored=facts(mercenary).map(f=>{ const row=rowOf(f.kind,f.variant); return {...f,weight:Number(row?.poids)||0,category:row?.categorie||"quotidien",max:Number(row?.max)||C.perKind}; })
        .filter(f=>f.weight>0)
        .sort((a,b)=>b.weight-a.weight||b.entry.day-a.entry.day||b.index-a.index);
      const taken=[],perKind=new Map();
      for(const f of scored){
        const key=f.kind+":"+(f.variant||"");
        const n=perKind.get(f.kind)||0;
        if(n>=f.max) continue;
        perKind.set(f.kind,n+1);
        taken.push({day:f.entry.day,kind:f.kind,variant:f.variant,weight:f.weight,category:f.category,entry:f.entry,key});
        if(taken.length>=count) break;
      }
      return taken;
    }
    // Les faits marquants par pages (Idan, 2026-12-05 : « deux flèches qui montrent les faits marquants suivants ») : la
    // première, ce que highlights choisit ; les suivantes, les autres faits pesés, des plus lourds aux plus légers, size par
    // page. L'ordre d'affichage d'une page (du plus récent au plus ancien) revient à la fiche.
    function pages(mercenary,{size=C.count}={}){
      const first=highlights(mercenary,{count:size});
      if(!first.length) return [];
      // Un retour de mission peut donner deux faits (une grave blessure, sa mission la plus sanglante) : un fait, c'est son
      // entrée du journal et sa sorte.
      const same=(a,b)=>a.entry===b.entry&&a.kind===b.kind&&(a.variant||"")===(b.variant||"");
      const rest=facts(mercenary).filter(f=>!first.some(t=>same(t,f)))
        .map(f=>{ const row=rowOf(f.kind,f.variant); return {day:f.entry.day,kind:f.kind,variant:f.variant,weight:Number(row?.poids)||0,
          category:row?.categorie||"quotidien",entry:f.entry,key:f.kind+":"+(f.variant||""),index:f.index}; })
        .filter(f=>f.weight>0)
        .sort((a,b)=>b.weight-a.weight||b.day-a.day||b.index-a.index)
        .map(({index,...f})=>f);
      const out=[first];
      for(let i=0;i<rest.length;i+=size) out.push(rest.slice(i,i+size));
      return out;
    }
    return {constants:C,rowOf,facts,highlights,pages};
  }
  return {createHistoryHighlightRules};
});
