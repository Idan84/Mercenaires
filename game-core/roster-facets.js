"use strict";

// Tous les mercenaires : les filtres à facettes (Idan, 2026-12-22 : « un truc à la Facet ! J'imagine quand il y aura 100 ou
// 150 mercenaires... Je pense qu'on aura besoin de savoir à qui donner l'arc... donc beaucoup de choix » ; liste des
// facettes validée le même jour : « Ok pour la liste »). Module pur, sans interface : il reçoit des profils déjà
// calculés (prototype-web/roster-facets-ui.js) et la sélection du joueur ; il rend la liste filtrée et triée, le nombre
// de mercenaires de chaque valeur, et le rang de chacun dans une compétence.
//
// - Profil : {id, nom, capitaine, valeurs:{<facette>:[valeurs]}, scores:{<facette>:{<valeur>:nombre}}, tri:{<clé>:nombre}}.
// - Sélection : {<facette>:[valeurs]}. Dans une facette, une valeur ou une autre ; d'une facette à l'autre, toutes.
// - Facette classée (armes, écoles, métiers du camp) : un mercenaire n'y a une valeur que si son score dépasse 1, comme le
//   rang de la fiche (les membres à 1 ne sont pas classés). En choisir une trie la liste du meilleur au moins bon (son
//   meilleur score parmi les valeurs choisies), le capitaine compris.
// - Sinon, le tri du joueur (réputation, salaire, affinité), le capitaine en premier (Idan, 2026-12-01) ; à égalité, le nom.
// - Le nombre d'une valeur : les mercenaires qu'on aurait en la cochant aussi, les autres facettes restant telles quelles.
(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.MercenairesRosterFacets=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  const SEUIL_CLASSE=1;

  // Le texte sans accents ni majuscules, pour la recherche par nom.
  function plain(text){
    return String(text||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("fr").trim();
  }

  // Les valeurs d'un profil dans une facette : celles qu'il porte, ou, pour une facette classée, ses scores au-dessus de 1.
  function valuesOf(profile,facet){
    if(facet.classee){
      const scores=profile.scores?.[facet.cle]||{};
      return Object.keys(scores).filter(v=>Number(scores[v])>SEUIL_CLASSE);
    }
    return profile.valeurs?.[facet.cle]||[];
  }

  function chosen(selection,key){ return (selection?.[key]||[]).filter(v=>v!=null&&v!==""); }

  function matches(profile,facets,selection,{recherche="",sauf=null}={}){
    const q=plain(recherche);
    if(q&&!plain(profile.nom).includes(q)) return false;
    for(const facet of facets){
      if(facet.cle===sauf) continue;
      const want=chosen(selection,facet.cle);
      if(!want.length) continue;
      const own=new Set(valuesOf(profile,facet));
      if(!want.some(v=>own.has(v))) return false;
    }
    return true;
  }

  function filter(profiles,facets,selection,options={}){
    return profiles.filter(p=>matches(p,facets,selection,options));
  }

  // Pour chaque facette : ses valeurs, chacune avec son nombre. Une valeur cochée reste listée, même à 0.
  function counts(profiles,facets,selection,options={}){
    const out={};
    for(const facet of facets){
      const pool=profiles.filter(p=>matches(p,facets,selection,{...options,sauf:facet.cle}));
      const n=new Map();
      for(const p of profiles) for(const v of valuesOf(p,facet)) if(!n.has(v)) n.set(v,0);
      for(const p of pool) for(const v of new Set(valuesOf(p,facet))) n.set(v,(n.get(v)||0)+1);
      for(const v of chosen(selection,facet.cle)) if(!n.has(v)) n.set(v,0);
      out[facet.cle]=n;
    }
    return out;
  }

  // Les valeurs cochées dans les facettes classées : [{facette, valeur}].
  function rankedChoices(facets,selection){
    return facets.filter(f=>f.classee).flatMap(f=>chosen(selection,f.cle).map(valeur=>({facette:f.cle,valeur})));
  }

  function bestScore(profile,choices){
    let best=-Infinity;
    for(const c of choices){
      const v=Number(profile.scores?.[c.facette]?.[c.valeur]);
      if(Number.isFinite(v)&&v>best) best=v;
    }
    return best;
  }

  function byName(a,b){ return String(a.nom||"").localeCompare(String(b.nom||""),"fr"); }

  function sort(profiles,facets,selection,{cle="reputation",descendant=true}={}){
    const choices=rankedChoices(facets,selection);
    if(choices.length){
      return [...profiles].sort((a,b)=>(bestScore(b,choices)-bestScore(a,choices))||byName(a,b));
    }
    const value=p=>{ const v=p.tri?.[cle];return v==null||!Number.isFinite(Number(v))?null:Number(v); };
    return [...profiles].sort((a,b)=>{
      if(a.capitaine!==b.capitaine) return a.capitaine?-1:1;
      const av=value(a),bv=value(b);
      if(av===null) return bv===null?byName(a,b):1;
      if(bv===null) return -1;
      return (descendant?bv-av:av-bv)||byName(a,b);
    });
  }

  // Le rang de chacun dans une valeur classée, sur toute la compagnie : les ex aequo partagent leur rang ; à 1 ou moins,
  // pas classé. {id: {score, rang, sur}}.
  function ranks(profiles,facette,valeur){
    const scored=profiles.map(p=>({id:p.id,score:Number(p.scores?.[facette]?.[valeur])}))
      .filter(x=>Number.isFinite(x.score));
    const classes=scored.filter(x=>x.score>SEUIL_CLASSE);
    const out={};
    for(const x of scored){
      const rang=x.score>SEUIL_CLASSE?1+classes.filter(y=>y.score>x.score).length:null;
      out[x.id]={score:x.score,rang,sur:classes.length};
    }
    return out;
  }

  // Tout d'un coup : la liste à afficher, les nombres, les valeurs classées choisies.
  function view(profiles,facets,selection,{recherche="",cle,descendant}={}){
    const shown=sort(filter(profiles,facets,selection,{recherche}),facets,selection,{cle,descendant});
    return {liste:shown,nombres:counts(profiles,facets,selection,{recherche}),classees:rankedChoices(facets,selection)};
  }

  return {SEUIL_CLASSE,plain,valuesOf,filter,counts,sort,ranks,rankedChoices,view};
});
