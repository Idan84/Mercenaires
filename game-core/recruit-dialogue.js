"use strict";

// Dialogue de recrutement à la Taverne (Idan, 2026-10-21 ; refonte doc 14 §6 bis, Idan, 2026-11-19 et 2026-11-22) : le
// candidat salue selon son affinité avec le capitaine, puis on ne pose que des questions dont la réponse remplit une case
// de sa fiche (titre, armes, armure, magie, salaire et prime), regroupées sous « Puis-je en savoir plus sur vous ? »,
// toutes au vouvoiement (Idan, 2026-11-22 : « on a un langage décalé presque corporate »). L'aubergiste répond sur son
// titre et son affinité. Textes : data/reference/tavern-dialogue.json ; la négociation
// elle-même reste dans tavern.js (doc 14 §9).
(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.MercenairesRecruitDialogue=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  // Les constantes de formula-constants.json (reference-tables.js).
  const Tables=globalThis.MercenairesTables||require("./reference-tables.js");
  // Les tirages au hasard (random.js).
  const Random=globalThis.MercenairesRandom||require("./random.js");
  // Les questions sur lui (« Puis-je en savoir plus sur vous ? »), dans l'ordre du menu.
  const ABOUT_QUESTIONS=["title","tags","set1","set2","armor","magic"];

  function isFemale(m){
    return String(m?.sex||"").trim().toLowerCase().startsWith("f");
  }

  function firstName(m){
    return m?.firstName||String(m?.name||"").trim().split(/\s+/)[0]||"";
  }

  function capitalize(text){
    return text?text[0].toLocaleUpperCase("fr")+text.slice(1):text;
  }

  // {masculin|féminin} selon le sexe ; {clé} remplacée par vars.clé ; {Clé} avec une majuscule initiale.
  // « de » devant un nom, élidé devant une voyelle, un y ou un h : « de Krogar », « d’Elrion », « d’Halvard », « d’Eau »
  // (Idan, 2026-12-20 : la règle de la fiche). La seule : la fiche, les échanges, la compagnie, les écoles, les lieux, les
  // missions la lisent (audit, Idan, 2026-12-27 : huit copies, cinq règles).
  function de(name){
    const n=String(name??"");
    return (/^[aeiouyàâäéèêëîïôöûùüœh]/i.test(n)?"d’":"de ")+n;
  }
  // Le refus faute d'or, le même partout (Idan, 2026-12-27 : « Pas assez d’or ») : marchands, marché du village,
  // chantiers, Taverne, Cave.
  const notEnoughGold="Pas assez d’or.";
  // Ce qu'on donne pour un manuel de sort n'en est pas un, le même partout : apprendre, étudier, copier (l'Enchanteur).
  const notManual="Ce n’est pas un manuel de sort.";
  // Un set sans arme, le même partout (Idan, 2026-12-27 : « Sans arme ») : fiche, fiche au survol, combat, Mes mercenaires.
  const noWeapon="Sans arme";
  // La recrue du jour, qui n'est pas encore au camp (Idan, 2026-12-27 : « Disponible demain ») : son cartel au dortoir et
  // les boutons des listes de nomination.
  const availableTomorrow="Disponible demain";
  // Le nom du salaire, le même partout (Idan, 2026-12-27 : « Salaire quotidien ») : fiches, Taverne, galerie, facettes.
  const dailySalary="Salaire quotidien";
  // La part du butin (Idan, 2027-01-01 : elle remplace la prime de mission), son nom et son chiffre, les mêmes partout :
  // au 0,1 % près (« 1,5 % », « 2 % »).
  const lootShare="Part du butin";
  // Le nombre seul (« 1,5 »), pour un champ de saisie ; shareText y ajoute « % ».
  function shareNumber(value){
    const n=Math.round((Number(value)||0)*10)/10;
    return n.toLocaleString("fr-FR",{maximumFractionDigits:1});
  }
  function shareText(value){ return shareNumber(value)+"\u00a0%"; }
  // Absent du camp, la même phrase partout (audit, Idan, 2026-12-27 : quatorze copies, « Il » jamais accordé) : parti en
  // mission, ou sa mission programmée part demain matin. "" sans mission.
  function missionReason(m,expedition){
    if(!expedition) return "";
    return fill(expedition.status==="scheduled"?"{Il|Elle} part en mission demain.":"{Il|Elle} est en mission.",{},isFemale(m));
  }
  function fill(template,vars={},female=false){
    return String(template||"").replace(/\{([^{}]*)\}/g,(all,key)=>{
      if(key.includes("|")){
        const [masculine,feminine]=key.split("|");
        return female?feminine:masculine;
      }
      const name=key.charAt(0).toLowerCase()+key.slice(1);
      if(!(name in vars)) return all;
      const value=String(vars[name]);
      return key===name?value:capitalize(value);
    });
  }
  // Une phrase pour un mercenaire, la même partout (inventaire d'uniformisation, A12 et C6) : {prenom}, {nom} et l'accord
  // selon son sexe ; vars complète ou remplace. m absent : prénom et nom vides, au masculin.
  function fillFor(m,template,vars={}){
    return fill(template,{prenom:firstName(m),nom:m?.name||"",...vars},isFemale(m));
  }

  // Choix stable d'une variante : un même mercenaire répond toujours de la même façon.
  const hash=Random.hash;

  function createRecruitDialogue({reference}={}){
    const copy=reference?.tavernDialogue||{};
    const keeper=copy.tavernkeeper||{};
    const weaponForms=new Map((copy.weapons||[]).map(r=>[r.nom,r.avec_article]));
    // Deux armes identiques (Idan, 2026-11-24 : « On met les deux, ça rend les dialogues plus vivants ! ») : « deux
    // nunchakus » ou « un nunchaku dans chaque main », une chance sur deux, stable pour un même mercenaire.
    const weaponPairs=new Map((copy.weapons||[]).map(r=>[r.nom,[r.deux,r.chaque_main].filter(Boolean)]));
    const constant=Tables.constants(reference);
    const AFFINITY_WORD=constant("tavern.affinity_word.threshold",33.3);

    function say(list,m,seed,vars={}){
      const options=Array.isArray(list)?list:[];
      if(!options.length) return "";
      const template=options[hash((m?.id??m?.name)+"|"+seed)%options.length];
      return fillFor(m,template,vars);
    }

    function greeting(m,affinity){
      const a=Math.max(-100,Math.min(100,Math.round(Number(affinity)||0)));
      const row=(copy.greetings||[]).find(r=>a>=r.min&&a<=r.max);
      return row?fillFor(m,row.texte):"";
    }

    // Ses armes, avec leur article : « l’épée longue et l’écu ».
    function withArticles(names,m=null){
      const list=names||[], pairs=list.length===2&&list[0]===list[1]?weaponPairs.get(list[0])||[]:[];
      if(pairs.length) return pairs[hash((m?.id??m?.name??"")+"|paire|"+list[0])%pairs.length];
      return list.map(name=>weaponForms.get(name)||String(name||"").toLocaleLowerCase("fr")).join(" et ");
    }

    // « de Feu », « d'Eau ».
    const ofSchool=de;
    // Ses écoles, d'une seule réponse (Idan, 2026-11-22 : « on lui demande s'il connait des sorts, il répond en listant les
    // écoles ») : « d’Eau, de Feu et de Vie ».
    function schoolList(names){
      const parts=(names||[]).map(ofSchool);
      return parts.length>1?parts.slice(0,-1).join(", ")+" et "+parts.at(-1):parts.join("");
    }

    // Les réponses du candidat : title / no_title, set1 / set1_none, set2 / set2_none, armor / armor_clothes /
    // armor_none, magic / no_magic (vars : titre, armes, armure, ecoles).
    function answer(kind,m,vars={}){
      return say(copy.answers?.[kind],m,kind,vars);
    }

    // Répliques : salary, offer, sign, counter, left, accepted, floor, dorm_full, dorm_full_ogre, dorm_full_note ; welcome, la
    // phrase d'accueil du pop-up après la signature, et left_gone, celle du pop-up du départ (Idan, 2026-11-26).
    // seed permet de varier la contre-proposition d'un tour de négociation à l'autre.
    function line(kind,m,vars={},seed=0){
      return say(copy.lines?.[kind],m,kind+"|"+seed,vars);
    }

    // Ce qu'on sait d'un candidat (tavern.candidates[] : {mercenary, …}), gardé sur lui tant qu'il est à la taverne : la
    // fiche garde ce qu'on a appris, une question posée disparaît, une réponse reste figée (doc 14 §6 bis).
    // {asked: {title, tags, set1, set2, armor, magic, steward} (ce qu'on lui a demandé), salary (il a dit ses prétentions), title (le
    // titre qu'il se donne), keeperTitle (celui que donne le tavernier), stewardTitle (celui que donne l'intendant),
    // affinity (l'estimation du tavernier), tags,
    // keeperTags, stewardTags (les noms de ses tags : ce qu'il annonce, ce que dit le tavernier, ce que voit l'intendant)}
    function known(candidate){
      const k=candidate.recruitKnown||(candidate.recruitKnown={});
      k.asked=k.asked||{};
      return k;
    }
    // Les questions qu'il reste à lui poser sur lui.
    function aboutLeft(k){
      return ABOUT_QUESTIONS.filter(key=>!k.asked?.[key]);
    }
    // Le titre sur sa fiche : la source la plus fiable qu'on ait, comme pour ses tags : l'intendant (Idan, 2026-11-28 :
    // « il devrait donner aussi le titre »), puis le tavernier (Idan, 2026-11-22 : « priorité au tavernier »), puis le sien ;
    // null tant qu'on ne sait rien.
    function shownTitle(k){
      return k.stewardTitle??k.keeperTitle??k.title??null;
    }
    // Ses tags sur sa fiche (Idan, 2026-11-24 : « tes suggestions sont parfaites ») : la source la plus fiable qu'on ait,
    // l'intendant, puis le tavernier, puis ce qu'il annonce lui-même ; {source, names}, ou null tant qu'on ne sait rien.
    function shownTags(k){
      for(const [source,names] of [["steward",k.stewardTags],["keeper",k.keeperTags],["candidate",k.tags]])
        if(Array.isArray(names)) return {source,names};
      return null;
    }
    // D'où viennent ses tags, en quelques mots (« D'après le tavernier »).
    function tagSourceLabel(source,m){
      return fill(copy.tag_sources?.[source],{},isFemale(m));
    }
    // Une liste de tags dite à voix haute : « Veinard, Roc et Éclaireur ».
    function listNames(names){
      const list=(names||[]).filter(Boolean);
      return list.length>1?list.slice(0,-1).join(", ")+" et "+list.at(-1):list[0]||"";
    }
    // L'intendant donne son avis sur un candidat : l'option du menu, sa question, sa réponse.
    function stewardOption(){ return copy.steward?.option||""; }
    function stewardAsk(steward){ return fill(copy.steward?.ask,{intendant:firstName(steward)}); }
    // Son avis : les tags qu'il voit, et le titre qu'il en tire (Idan, 2026-11-28) quand ce n'est pas son seul tag.
    function stewardAnswer(steward,m,names,title=null){
      if(!names.length) return say(copy.steward?.none,m,"steward-none");
      const who=steward?.id??steward?.name,vars={tags:listNames(names)};
      return title&&!(names.length===1&&names[0]===title)
        ?say(copy.steward?.answers_title,m,"steward-title|"+who,{...vars,titre:title})
        :say(copy.steward?.answers,m,"steward|"+who,vars);
    }

    // L'affinité en un mot, chacun pour un tiers de l'échelle (doc 14 §7) : Hostile, Neutre, Amical.
    function affinityWord(points){
      const p=Number(points)||0;
      return p<-AFFINITY_WORD?"Hostile":p>AFFINITY_WORD?"Amical":"Neutre";
    }

    // Le candidat tel qu'on le décrit (doc 14 §7) : ses capacités (caractéristiques, résistances, compétences) passées par
    // estimate(valeur) — sa vantardise, ou la précision de l'aubergiste —, arrondies. Le reste ne change pas.
    function described(m,estimate){
      const scale=obj=>Object.fromEntries(Object.entries(obj||{}).map(([key,value])=>[key,
        typeof value==="number"?Math.round(estimate(value)):value&&typeof value==="object"&&!Array.isArray(value)?scale(value):value]));
      return {...m,stats:scale(m.stats),resistances:scale(m.resistances),skills:scale(m.skills)};
    }

    // Répliques de l'aubergiste : greeting, ask_who, nobody, ask_what, no_gold, title, no_title (m : candidat dont on
    // parle).
    function keeperLine(key,vars={},m=null){
      return fill(keeper[key],{...(m?{prenom:firstName(m)}:{}),...vars},isFemale(m));
    }
    // Ses deux questions sur un candidat (title, affinity) et ses réponses.
    function keeperQuestion(kind,m){
      return fillFor(m,keeper.questions?.[kind]);
    }
    function keeperAnswer(kind,m,vars={}){
      return say(keeper.answers?.[kind],m,"keeper|"+kind,vars);
    }

    return {
      keeper,
      keeperLine,
      keeperQuestion,
      keeperAnswer,
      questions:copy.questions||{},
      aboutQuestions:ABOUT_QUESTIONS.slice(),
      ofSchool,
      schoolList,
      withArticles,
      greeting,
      answer,
      line,
      known,
      aboutLeft,
      shownTitle,
      shownTags,
      tagSourceLabel,
      listNames,
      stewardOption,
      stewardAsk,
      stewardAnswer,
      affinityWord,
      described
    };
  }

  return {createRecruitDialogue,fill,fillFor,firstName,isFemale,de,notEnoughGold,notManual,noWeapon,availableTomorrow,dailySalary,lootShare,shareNumber,shareText,missionReason};
});
