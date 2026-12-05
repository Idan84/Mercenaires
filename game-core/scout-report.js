"use strict";

// Le récit de l'éclaireur (Idan, 2026-12-04 : « Marcel revient ( ou pas) et raconte. "Ils sont 4 orcs sauvages.... 8
// dragons etc..." » ; textes validés le 2026-12-04, data/reference/scout-dialogue.json) : ce qu'il a vu, regroupé par
// sorte d'ennemi, sans leur niveau (« parfait comme ça ») ; le nombre en lettres jusqu'à douze ; leur chef à la fin. La fin
// du récit reste vague, qu'il ait tout vu ou non : on ne doit pas deviner s'il en manque.
//
// - sorte d'un ennemi : le nom de sa ligne au niveau normal (enemy-archetypes.json : « Lancier gobelin » pour un Lancier
//   gobelin vétéran) ; le chef du camp (character.chief, missions.js) : « leur chef » ; une bête de chasse : le nom et le
//   pluriel de la chasse (one-shot-missions.json, bete.nom et bete.pluriel) ;
// - pluriel : chaque mot avant « de », les deux moitiés d'un mot composé ; un mot en s, x ou z ne change pas ; les
//   exceptions et les noms féminins sont dans les données (noms.pluriels, noms.feminins).
// Module pur (portage Unreal : une fonction de texte).
(function(root,factory){
  const node=typeof module!=="undefined"&&module.exports;
  const api=factory(node?require("./recruit-dialogue.js"):root.MercenairesRecruitDialogue);
  if(node) module.exports=api;
  root.MercenairesScoutReport=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(Dialogue){
  const NOMBRES=["zéro","un","deux","trois","quatre","cinq","six","sept","huit","neuf","dix","onze","douze"];
  const rows=table=>Array.isArray(table)?table:Array.isArray(table?.rows)?table.rows:[];
  const lower=text=>String(text||"").toLocaleLowerCase("fr");
  const isFemale=c=>String(c?.sex||"").trim().toLowerCase().startsWith("f");
  const fill=(text,vars={},female=false)=>Dialogue?.fill?Dialogue.fill(String(text||""),vars,female)
    :String(text||"").replace(/\{([^{}]*)\}/g,(all,key)=>key.includes("|")?key.split("|")[female?1:0]:key in vars?String(vars[key]):all);

  function createScoutReportRules({reference,random=Math.random}={}){
    const copy=reference?.scoutDialogue||{};
    const archetypes=new Map(rows(reference?.enemyArchetypes).map(a=>[a.code,a]));
    const lineNames=new Map();
    for(const a of archetypes.values()) if(a.niveau==="normal") lineNames.set(a.faction+"|"+a.ligne,a.nom);
    const plurals=copy.noms?.pluriels||{},feminines=new Set(copy.noms?.feminins||[]);

    // Un nombre en lettres jusqu'à douze ; un ou une selon le nom.
    const number=(n,feminine=false)=>n===1?(feminine?"une":"un"):NOMBRES[n]||String(n);
    const pluralWord=word=>/[sxz]$/i.test(word)?word:word+"s";
    function plural(label){
      if(plurals[label]) return plurals[label];
      let stop=false;
      return lower(String(label).split(" ").map(word=>{
        if(stop||/^(de|des|du)$/i.test(word)||/^d[’']/i.test(word)){ stop=true; return word; }
        return word.split("-").map(pluralWord).join("-");
      }).join(" "));
    }
    // Sa sorte : le chef du camp, sa ligne (sans le niveau), ou la bête de la chasse.
    function kindOf(c,beast=null){
      if(c?.chief) return {key:"chef",chief:true};
      const a=archetypes.get(c?.archetype);
      if(a){ const label=lineNames.get(a.faction+"|"+a.ligne)||a.nom; return {key:label,label,feminine:feminines.has(label)}; }
      if(beast){ const label=beast.name||c?.name||""; return {key:"bête:"+label,label,pluralLabel:beast.plural||null,feminine:feminines.has(label)}; }
      const label=c?.name||"";
      return {key:"nom:"+label,label,feminine:feminines.has(label)};
    }
    const join=parts=>parts.length<2?parts.join(""):parts.slice(0,-1).join(", ")+" et "+parts[parts.length-1];
    // « trois lanciers gobelins, deux frondeurs gobelins, un chaman et leur chef » : les plus nombreux d'abord.
    function listOf(seen,beast=null){
      const groups=new Map();let chiefs=0;
      for(const c of seen){
        const kind=kindOf(c,beast);
        if(kind.chief){ chiefs+=1; continue; }
        const group=groups.get(kind.key)||{...kind,n:0};
        group.n+=1;
        groups.set(kind.key,group);
      }
      const parts=[...groups.values()].sort((a,b)=>b.n-a.n)
        .map(g=>g.n===1?number(1,g.feminine)+" "+lower(g.label):number(g.n)+" "+(g.pluralLabel?lower(g.pluralLabel):plural(g.label)));
      if(chiefs===1) parts.push(copy.chef||"leur chef");
      else if(chiefs>1) parts.push(fill(copy.chefs||"leurs {nombre} chefs",{nombre:number(chiefs)}));
      return join(parts);
    }
    // La phrase du compte : personne, un seul, ou « Ils sont huit : … ».
    function countLine(seen,beast=null){
      if(!seen.length) return copy.personne||"";
      const liste=listOf(seen,beast);
      if(seen.length===1) return fill(kindOf(seen[0],beast).feminine?copy.seule:copy.seul,{liste});
      return fill(copy.compte,{nombre:number(seen.length),liste});
    }
    const pick=list=>Array.isArray(list)?list[Math.floor(random()*list.length)]||list[0]||"":String(list||"");
    // Toute la séquence : l'attente (deux lignes), puis son récit (revenu) ou son absence (capturé).
    function sequence(scout,{captured=false,seen=[],beast=null}={}){
      const female=isFemale(scout),vars={prenom:scout?.name||""};
      const say=text=>fill(text,vars,female);
      if(captured) return {captured:true,wait:[say(copy.attente),say(copy.sans_retour)],lost:[say(copy.perdu),say(copy.perdu_espoir)]};
      return {captured:false,wait:[say(copy.attente),say(copy.retour)],report:[say(pick(copy.ouverture)),countLine(seen,beast),say(pick(copy.fin))]};
    }
    return {copy,number,plural,kindOf,listOf,countLine,sequence};
  }
  return {createScoutReportRules};
});
