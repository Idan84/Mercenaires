"use strict";

// Les progrès d'un mercenaire (Idan, 2026-11-29 : « fais qu'on garde progressions / régressions », « depuis le
// recrutement et qu'on puisse afficher sur 12 derniers mois / 3 derniers mois / 30 jours / 7 jours »).
// Ce qui a monté ou baissé, en points entiers, tels que la fiche les affiche (arrondi au point) : caractéristiques,
// résistances, compétences (une aptitude binaire compte 1 quand il l'a), écoles de magie et maîtrise des sorts (un sort
// appris apparaît). Aucune règle de jeu ici : un relevé, que l'interface racontera.
// Les armes comme la fiche les montre (doc 03, « Fiche : la valeur des armes » ; Idan, 2026-11-23 : « on affiche
// uniquement l'arme avec la valeur arme+cat » ; 2026-11-29 : la catégorie « restait chez nous pour la technique, mais pas
// en affichage joueur ») : une arme vaut arme + catégorie, un bouclier bouclier + Boucliers ; une catégorie d'armes n'est
// pas relevée (sa progression se lit sur ses armes) ; les styles gardent leur valeur. De même un métier et une famille
// d'animaux (skill-categories.js ; Idan, 2026-12-31 : « On fait comme pour les armes ») : métier + Artisanat, famille +
// Compagnon animal ; Artisanat et Compagnon animal ne sont pas relevés.
// Données pures (JSON) sur le mercenaire, mercenary.progress :
// - since : jour du premier relevé (le recrutement ; pour un membre d'une partie commencée avant, le premier jour suivi) ;
// - base : ses valeurs ce jour-là ; last : ses valeurs au dernier relevé (une valeur absente vaut 0) ;
// - xlast : l'XP de chaque valeur au dernier relevé (Idan, 2026-12-10 : « Oui pour la courbe en XP ») ;
// - days : ce qui a changé, jour par jour, sur les derniers jours (assez pour « 7 jours » et « 30 jours » exacts) : d, les
//   points ; x, l'XP ; c, les causes ;
// - weeks : au-delà, regroupé par semaine (jours 1 à 7 = semaine 0), sur un an ; plus ancien, oublié (« depuis le
//   recrutement » se lit sur base).
// Le relevé se fait au passage du jour (campaign.js) : une fois pour la journée qui finit (missions, entraînements du
// jour), une fois pour la nuit et le matin du nouveau jour.
// La cause d'un changement (Idan, 2026-12-09 : « Parfait pour noter l'évolution. On garde quelque chose de simple :
// Entraînement 56 % » ; affinées le 2026-12-10), en XP : campaign.js entoure chaque source (track) ; ce qu'elle fait
// bouger attend le relevé dans causes ({clé: {cause: XP}}), puis rejoint son jour (days[].c, weeks[].c, même forme). Une
// école qui baisse : la magie opposée ; une arme ou un style qui baisse : au détriment des autres ; la Transmission du
// savoir qui monte : l'enseignement (doc 08) ; le reste : la cause de la source. Ce qu'aucune source n'a noté n'a pas de
// cause.
(function(root,factory){
  // Les armes, leurs catégories et les styles de combat (martial.js).
  const martial=typeof module!=="undefined"&&module.exports?require("./martial.js"):root.MercenairesMartial;
  // Les métiers et Artisanat, les familles d'animaux et Compagnon animal (skill-categories.js).
  const categories=typeof module!=="undefined"&&module.exports?require("./skill-categories.js"):root.MercenairesSkillCategories;
  const api=factory(martial,categories);
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.MercenairesProgressHistory=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(Martial,SkillCategories){
  // Les constantes de formula-constants.json (reference-tables.js).
  const Tables=globalThis.MercenairesTables||require("./reference-tables.js");
  // Les périodes proposées à l'affichage, en jours (formula-constants.json, progress_history.period.*).
  const DEFAULT_PERIODS={week:7,month:30,quarter:91,year:365};
  const WEEK=7;

  // Les valeurs suivies d'un mercenaire, en points entiers ; une valeur nulle est omise (absente = 0).
  // martial (facultatif) : {parentOf, families}, pour lire les armes, les métiers et les familles d'animaux comme la fiche
  // (sinon les valeurs brutes).
  function valuesOf(mercenary,martial=null){
    const out={};
    const put=(key,value)=>{
      const n=typeof value==="boolean"?(value?1:0):Number(value);
      if(!Number.isFinite(n)) return;
      const rounded=Math.round(n);
      if(rounded!==0) out[key]=rounded;
    };
    for(const [name,value] of Object.entries(mercenary?.stats||{})) put("stats:"+name,value);
    for(const [name,value] of Object.entries(mercenary?.resistances||{})) put("resistances:"+name,value);
    for(const [group,values] of Object.entries(mercenary?.skills||{})){
      if(!values||typeof values!=="object") continue;
      for(const [name,value] of Object.entries(values)){
        if(group==="martial"&&martial){
          if(martial.families.has(name)) continue;
          const family=martial.parentOf.get(name);
          if(family&&Number.isFinite(Number(value))){ put("martial:"+name,Number(value)+(Number(values[family])||0)); continue; }
        }
        if(martial){
          if(SkillCategories.isCategory(group,name)) continue;
          const category=SkillCategories.categoryOf(group,name);
          if(category&&Number.isFinite(Number(value))){
            put(group+":"+name,Number(value)+(Number(mercenary.skills?.[category.group]?.[category.name])||0));
            continue;
          }
        }
        put(group+":"+name,value);
      }
    }
    // Un sort connu compte au moins 1, même avant d'avoir une maîtrise.
    for(const spell of mercenary?.spells||[]){
      if(!spell?.code) continue;
      const mastery=Number(spell.mastery);
      put("spell:"+spell.code,Number.isFinite(mastery)?Math.max(1,Math.round(mastery)):1);
    }
    return out;
  }

  // Ce qui sépare deux relevés : {clé: écart}, sans les écarts nuls.
  function difference(now,before){
    const diff={};
    for(const key of new Set([...Object.keys(now),...Object.keys(before)])){
      const delta=(now[key]||0)-(before[key]||0);
      if(delta) diff[key]=delta;
    }
    return diff;
  }

  function addInto(target,diff){
    for(const [key,delta] of Object.entries(diff||{})){
      const sum=(target[key]||0)+delta;
      if(sum) target[key]=sum; else delete target[key];
    }
    return target;
  }

  // Les causes d'un relevé dans celles d'un autre : {clé: {cause: écart}}, sans les écarts nuls.
  function addCauses(target,causes){
    for(const [key,byCause] of Object.entries(causes||{})){
      const into=target[key]||(target[key]={});
      addInto(into,byCause);
      if(!Object.keys(into).length) delete target[key];
    }
    return target;
  }

  function splitKey(key){
    const at=key.indexOf(":");
    return {group:key.slice(0,at),name:key.slice(at+1)};
  }

  // progression (facultatif) : createProgressionRules(...) de progression.js, pour l'XP de chaque valeur.
  function createProgressHistoryRules({reference=null,progression=null}={}){
    // Une période nulle ou négative ne compte pas : le secours la remplace.
    const constant=(code,fallback)=>{
      const value=Tables.constant(reference,code,NaN);
      return value>0?value:fallback;
    };
    const PERIODS={
      week:constant("progress_history.period.week",DEFAULT_PERIODS.week),
      month:constant("progress_history.period.month",DEFAULT_PERIODS.month),
      quarter:constant("progress_history.period.quarter",DEFAULT_PERIODS.quarter),
      year:constant("progress_history.period.year",DEFAULT_PERIODS.year)
    };
    // Jour par jour sur la plus longue période exacte (30 jours) ; par semaine jusqu'à la plus longue (un an).
    const DAILY_DAYS=Math.max(PERIODS.week,PERIODS.month)+1;
    const KEPT_DAYS=Math.max(...Object.values(PERIODS))+WEEK;
    // Les armes et leur catégorie ; les styles de combat gardent leur valeur (martial.js).
    const arms=Martial.createMartial(reference);
    const parentOf=new Map(arms.weapons().map(name=>[name,arms.familyOf(name)]));
    const martial=parentOf.size?{parentOf,families:new Set([...parentOf.values()].filter(f=>!arms.isStyle(f)))}:null;
    const shownValues=mercenary=>valuesOf(mercenary,martial);
    // L'XP de chaque valeur suivie (Idan, 2026-12-10 : « Oui pour la courbe en XP »), sous les mêmes clés : l'XP gardée
    // (mercenary.xp) si elle répond encore à la valeur, sinon celle d'où la valeur part (progression.js) ; une arme : son
    // XP et celle de sa catégorie, comme sa valeur ; une aptitude binaire : pas d'XP. Sans la progression : les points.
    function xpValues(mercenary){
      if(!progression) return shownValues(mercenary);
      const P=progression,store=mercenary?.xp||{},out={};
      const put=(key,xp)=>{ const n=Math.round(Number(xp)); if(Number.isFinite(n)&&n) out[key]=(out[key]||0)+n; };
      const ofLevel=(stored,v)=>Number.isFinite(stored)&&P.levelForXp(stored)===v?stored:P.startingXp(v);
      const ofContinuous=(stored,v)=>Number.isFinite(stored)&&Math.abs(P.continuousLevel(stored)-v)<1e-6?stored:P.xpForContinuous(v);
      for(const family of ["stats","resistances"]) for(const [name,value] of Object.entries(mercenary?.[family]||{})){
        const v=Number(value);
        if(Number.isFinite(v)&&typeof value!=="boolean") put(family+":"+name,ofLevel(store[family]?.[name],v));
      }
      const xpAt=(group,name)=>{
        const v=mercenary?.skills?.[group]?.[name];
        return typeof v==="boolean"||!Number.isFinite(Number(v))?null:ofContinuous(store.skills?.[group]?.[name],Number(v));
      };
      for(const [group,values] of Object.entries(mercenary?.skills||{})){
        if(!values||typeof values!=="object") continue;
        const xpOf=name=>xpAt(group,name);
        for(const name of Object.keys(values)){
          const xp=xpOf(name);
          if(xp==null) continue;
          if(group==="martial"&&martial){
            if(martial.families.has(name)) continue;
            const family=martial.parentOf.get(name);
            if(family&&xpOf(family)!=null){ put("martial:"+name,xp+xpOf(family)); continue; }
          }
          if(martial){
            if(SkillCategories.isCategory(group,name)) continue;
            const category=SkillCategories.categoryOf(group,name);
            if(category&&xpAt(category.group,category.name)!=null){ put(group+":"+name,xp+xpAt(category.group,category.name)); continue; }
          }
          put(group+":"+name,xp);
        }
      }
      for(const spell of mercenary?.spells||[]){
        if(!spell?.code) continue;
        put("spell:"+spell.code,ofContinuous(store.spells?.[spell.code],Math.max(1,Number(spell.mastery)||1)));
      }
      return out;
    }

    const weekOf=day=>Math.floor((day-1)/WEEK);
    const weekEnd=week=>WEEK*week+WEEK;

    // Le premier relevé : au recrutement (ou à la création de la compagnie).
    function start(mercenary,day){
      const values=shownValues(mercenary);
      mercenary.progress={since:Number(day)||1,base:{...values},last:values,xlast:xpValues(mercenary),days:[],weeks:[]};
      return mercenary.progress;
    }

    function progressOf(mercenary,day){
      const p=mercenary.progress;
      if(!p||typeof p!=="object"||!p.last) return start(mercenary,day);
      if(!Array.isArray(p.days)) p.days=[];
      if(!Array.isArray(p.weeks)) p.weeks=[];
      return p;
    }

    // Les jours trop anciens passent dans leur semaine ; les semaines au-delà d'un an sont oubliées.
    function compact(p,day){
      while(p.days.length&&p.days[0].day<=day-DAILY_DAYS){
        const old=p.days.shift(),week=weekOf(old.day);
        let bucket=p.weeks.find(w=>w.week===week);
        if(!bucket){ bucket={week,d:{}}; p.weeks.push(bucket); p.weeks.sort((a,b)=>a.week-b.week); }
        addInto(bucket.d,old.d);
        if(old.x) bucket.x=addInto(bucket.x||{},old.x);
        if(old.c) bucket.c=addCauses(bucket.c||{},old.c);
        if(!Object.keys(bucket.d).length&&!Object.keys(bucket.x||{}).length) p.weeks.splice(p.weeks.indexOf(bucket),1);
      }
      p.weeks=p.weeks.filter(w=>weekEnd(w.week)>day-KEPT_DAYS);
    }

    // Le relevé d'un mercenaire au jour donné : ce qui a changé depuis le précédent, ou null. Un mercenaire jamais
    // relevé (partie commencée avant) commence ici.
    function record(mercenary,day){
      const fresh=!mercenary.progress;
      const p=progressOf(mercenary,day);
      if(fresh) return null;
      const now=shownValues(mercenary),diff=difference(now,p.last);
      const xnow=xpValues(mercenary),xdiff=p.xlast?difference(xnow,p.xlast):{};
      if(Object.keys(diff).length||Object.keys(xdiff).length){
        let bucket=p.days[p.days.length-1];
        if(!bucket||bucket.day!==day){ bucket={day,d:{}}; p.days.push(bucket); }
        addInto(bucket.d,diff);
        if(Object.keys(xdiff).length) bucket.x=addInto(bucket.x||{},xdiff);
        const causes=Object.fromEntries(Object.entries(p.causes||{}).filter(([key])=>xdiff[key]));
        if(Object.keys(causes).length) bucket.c=addCauses(bucket.c||{},causes);
        if(!Object.keys(bucket.d).length&&!Object.keys(bucket.x||{}).length) p.days.pop();
        p.last=now;
      }
      p.xlast=xnow;
      delete p.causes;
      compact(p,day);
      return Object.keys(diff).length?diff:null;
    }

    function recordAll(roster,day){
      for(const mercenary of roster||[]) record(mercenary,day);
    }

    // Ce qui a monté ou baissé sur les derniers `days` jours (jour en cours compris), ou depuis le recrutement si days est
    // null. Liste de {key, group, name, from, to, delta}, les progrès d'abord puis les régressions, chacun du plus fort
    // au plus faible. La période de « 3 mois » ou « 12 mois » se lit par semaines entières (à quelques jours près).
    function changes(mercenary,day,days=null){
      const p=mercenary?.progress;
      if(!p?.last) return [];
      const now=shownValues(mercenary);
      let diff;
      if(days==null) diff=difference(now,p.base||{});
      else{
        diff=difference(now,p.last);
        const from=(Number(day)||0)-Number(days);
        for(const bucket of p.days||[]) if(bucket.day>from) addInto(diff,bucket.d);
        for(const bucket of p.weeks||[]) if(weekEnd(bucket.week)>from) addInto(diff,bucket.d);
      }
      // Une catégorie cachée (Artisanat, Compagnon animal) n'est jamais montrée, même relevée avant le 2026-12-31.
      return Object.entries(diff).map(([key,delta])=>({key,...splitKey(key),from:(now[key]||0)-delta,to:now[key]||0,delta}))
        .filter(c=>!(martial&&SkillCategories.isCategory(c.group,c.name)))
        .sort((a,b)=>(b.delta>0)-(a.delta>0)||Math.abs(b.delta)-Math.abs(a.delta)||a.key.localeCompare(b.key,"fr"));
    }

    // Les plus forts progrès de la période, pour une case de la fiche (Idan, 2026-11-29 : « les 3 progrès les plus
    // importants ») : les hausses seulement ; une seule arme par catégorie (une hausse de la catégorie fait monter toutes
    // ses armes d'autant), un seul métier, une seule famille d'animaux : la plus forte hausse, puis la meilleure valeur.
    function highlights(mercenary,day,days=null,count=3){
      const seen=new Set(),out=[];
      const gains=changes(mercenary,day,days).filter(c=>c.delta>0)
        .sort((a,b)=>b.delta-a.delta||b.to-a.to||a.key.localeCompare(b.key,"fr"));
      for(const c of gains){
        const family=familyOf(c.name,c.group);
        if(family){ if(seen.has(c.group+":"+family)) continue; seen.add(c.group+":"+family); }
        out.push(c);
        if(out.length>=count) break;
      }
      return out;
    }

    // Les causes (Idan, 2026-12-09 ; affinées le 2026-12-10), en XP : ce qui a bougé pendant fn, pour les mercenaires
    // suivis. cause : un nom, ou (mercenaire, clé, écart) => un nom ou {nom: poids} (l'écart se partage selon les poids).
    // Une école qui baisse : la magie opposée ; une arme ou un style qui baisse : au détriment des autres ; la
    // Transmission du savoir qui monte : l'enseignement (le maître, le professeur, le directeur).
    const LOSS_CAUSES={magic:"magie_opposee",martial:"detriment"};
    const GAIN_CAUSES={"camp:Transmission du savoir":"enseignement"};
    function attribute(mercenary,diff,cause){
      const p=mercenary?.progress;
      if(!p?.last||!cause) return;
      const causes=p.causes||(p.causes={});
      for(const [key,delta] of Object.entries(diff)){
        const fixed=delta<0?LOSS_CAUSES[splitKey(key).group]:GAIN_CAUSES[key];
        const by=fixed||(typeof cause==="function"?cause(mercenary,key,delta):cause);
        if(!by) continue;
        if(typeof by==="string"){ addCauses(causes,{[key]:{[by]:delta}}); continue; }
        // Des poids : l'écart se partage, le reste de l'arrondi au plus gros.
        const parts=Object.entries(by).map(([name,w])=>[name,Math.abs(Number(w)||0)]).filter(([,w])=>w>0),total=parts.reduce((a,[,w])=>a+w,0);
        if(!total) continue;
        const shares=parts.map(([name,w])=>[name,Math.trunc(delta*w/total)]).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]));
        shares[0][1]+=delta-shares.reduce((a,[,v])=>a+v,0);
        addCauses(causes,{[key]:Object.fromEntries(shares)});
      }
      if(!Object.keys(causes).length) delete p.causes;
    }
    function trackAll(roster,cause,fn){
      const before=(roster||[]).filter(m=>m?.progress?.last).map(m=>[m,xpValues(m)]);
      const result=fn();
      const named=typeof cause==="function"?(m,key,delta)=>cause(m,key,delta,result):cause;
      for(const [m,values] of before) attribute(m,difference(xpValues(m),values),named);
      return result;
    }
    const track=(mercenary,cause,fn)=>trackAll([mercenary],cause,fn);
    // Ce qui a changé depuis le dernier relevé sans cause notée (en mission : les compagnons animaux) va à cause.
    function claim(mercenary,cause){
      const p=mercenary?.progress;
      if(!p?.last) return;
      const diff=difference(xpValues(mercenary),p.xlast||xpValues(mercenary));
      for(const [key,byCause] of Object.entries(p.causes||{})) for(const delta of Object.values(byCause)) diff[key]=(diff[key]||0)-delta;
      attribute(mercenary,Object.fromEntries(Object.entries(diff).filter(([,d])=>d)),cause);
    }
    // Les causes d'une valeur sur les derniers `days` jours (null : depuis le recrutement), en XP : [{cause, delta,
    // part}], de la plus forte à la plus faible (en valeur absolue) ; part : sa part de toute l'XP qui a bougé ; ce
    // qu'aucune source n'a noté : cause null.
    function causesOf(mercenary,day,key,days=null){
      const p=mercenary?.progress;
      if(!p?.last) return [];
      const from=days==null?-Infinity:(Number(day)||0)-Number(days);
      const sums={};
      let orphan=0;
      const add=(total,byCause)=>{
        let rest=total||0;
        for(const [cause,delta] of Object.entries(byCause||{})){ sums[cause]=(sums[cause]||0)+delta; rest-=delta; }
        orphan+=rest;
      };
      for(const b of p.days||[]) if(b.day>from) add(b.x?.[key],b.c?.[key]);
      for(const b of p.weeks||[]) if(weekEnd(b.week)>from) add(b.x?.[key],b.c?.[key]);
      if(p.xlast) add((xpValues(mercenary)[key]||0)-(p.xlast[key]||0),p.causes?.[key]);
      const list=[...Object.entries(sums).map(([cause,delta])=>({cause,delta})),{cause:null,delta:orphan}].filter(x=>x.delta);
      const total=list.reduce((a,x)=>a+Math.abs(x.delta),0);
      return list.map(x=>({...x,part:Math.abs(x.delta)/(total||1)}))
        .sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta)||String(a.cause).localeCompare(String(b.cause)));
    }

    // Sa valeur à la fin du jour t (Idan, 2026-12-09 : l'onglet Évolution), relue à rebours depuis aujourd'hui : les jours,
    // les semaines (leurs changements comptent à leur dernier jour) et ce qui n'est pas encore relevé (aujourd'hui) ; en
    // points, ou son XP ({xp:true} ; Idan, 2026-12-10 : « Oui pour la courbe en XP »). null avant son premier relevé ou
    // sans relevé.
    function valueAt(mercenary,day,key,t,{xp=false}={}){
      const p=mercenary?.progress;
      if(!p?.last||t<(Number(p.since)||1)||(xp&&!p.xlast)) return null;
      const today=Number(day)||0,now=(xp?xpValues:shownValues)(mercenary)[key]||0;
      if(t>=today) return now;
      const field=xp?"x":"d";
      let value=(xp?p.xlast:p.last)[key]||0;
      for(const b of p.days||[]) if(b.day>t) value-=b[field]?.[key]||0;
      for(const b of p.weeks||[]) if(weekEnd(b.week)>t) value-=b[field]?.[key]||0;
      return value;
    }

    // La courbe d'une valeur sur les derniers `days` jours (Idan, 2026-12-09 : « un graph avec l'évolution sur la
    // période ») : {from, to, points:[{day, value}]}, sa valeur (ou son XP : {xp:true}) à la fin de chaque jour (de chaque
    // semaine au-delà de 31 jours ; le dernier point : aujourd'hui), depuis son arrivée s'il est arrivé pendant la période.
    // null sans relevé.
    function series(mercenary,day,key,days,{xp=false}={}){
      const p=mercenary?.progress;
      if(!p?.last||(xp&&!p.xlast)) return null;
      const today=Number(day)||0;
      const from=Math.min(today,Math.max(Number(p.since)||1,today-Number(days)));
      const step=today-from>Math.max(PERIODS.week,PERIODS.month)+1?WEEK:1,points=[];
      for(let t=from;t<today;t+=step) points.push({day:t,value:valueAt(mercenary,today,key,t,{xp})});
      points.push({day:today,value:valueAt(mercenary,today,key,today,{xp})});
      return {from,to:today,points};
    }

    // La catégorie d'une arme (skills.json), d'un métier (Artisanat) ou d'une famille d'animaux (Compagnon animal), pour
    // n'en montrer qu'une par catégorie ; null pour le reste.
    function familyOf(name,group="martial"){
      if(group==="martial") return martial?.parentOf.get(name)||null;
      return martial?SkillCategories.categoryOf(group,name)?.name||null:null;
    }

    return {PERIODS,valuesOf:shownValues,xpValues,start,record,recordAll,changes,highlights,valueAt,series,familyOf,track,trackAll,claim,causesOf};
  }

  return {DEFAULT_PERIODS,valuesOf,difference,createProgressHistoryRules};
});
