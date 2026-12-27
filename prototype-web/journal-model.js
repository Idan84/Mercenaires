"use strict";

// Le journal ne décide jamais de ce qui bloque le camp. Il relie un fait daté aux
// objets encore disponibles. Aucune référence à une fiche complète dans la sauvegarde.
const CompanyChronicle=(()=>{
  const normalize=s=>String(s??"").toLocaleLowerCase("fr").normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim();
  const faces=e=>e.faces||[];
  const member=id=>game.campaign.company.roster.find(m=>m.id===id);
  const candidate=id=>game.campaign.tavern?.candidates?.find(c=>c.mercenary?.id===id)?.mercenary;
  // Un mort de la compagnie : il est au Mémorial (memorial.js).
  const fallen=id=>Boolean(typeof memorialRules==="function"&&memorialRules()?.entryOf(game.campaign,id));
  // Le mot accordé au sexe de la personne ({masculin|féminin}, recruit-dialogue.js).
  const agreed=(text,face)=>{
    const words=typeof MercenairesRecruitDialogue!=="undefined"?MercenairesRecruitDialogue:null;
    return words?words.fill(text,{},words.isFemale(face)):String(text).replace(/\{([^|}]*)\|[^}]*\}/g,"$1");
  };
  function today(){
    if(game.dayNews?.day!==game.campaign.day) game.dayNews=dayNewsOf(game.campaign.day,null);
    return game.dayNews;
  }
  function record(event){
    const news=today();
    news.events=news.events||[];
    news.events.unshift({...event,faces:faces(event).filter(Boolean).map(dayNewsFace)});
  }
  function answer(key,outcome){
    const e=game.dayNews?.entries.find(row=>row.talk===key);
    if(e&&outcome) e.outcome=outcome;
  }
  function combat(m,victory){
    const results=m.aftermath.results;
    const people=results.map(r=>m.players.find(u=>u.character.id===r.id)?.character||r);
    const place=m.contract?.place?.nom||"";
    const text=(victory?"Victoire":"Défaite")+(place?" · "+place:"");
    const arrival=game.dayNews?.entries.find(e=>e.battle===m.expeditionId);
    if(arrival) arrival.outcome=text;
    // Mort ou morte, accordé (Idan, 2026-12-27 : « Runa est absente indéfiniment... Je pense qu'on peut écrire Morte ! »).
    record({icon:"swords",text,expedition:m.expeditionId,faces:people,
      results:results.map((r,i)=>r.dead?agreed("{Mort|Morte} au combat",people[i]):r.wounded?"Blessure":"Retour du combat")});
  }
  function rows(news){
    const paid=(news.salaries||0)+(news.upkeep||0);
    const costs=paid?[{icon:"gold",text:"Dépenses du matin",detail:[
      news.salaries?"Salaires · "+fmt(news.salaries)+" PO":"",
      news.upkeep?"Animaux · "+fmt(news.upkeep)+" PO":""
    ].filter(Boolean).join(" · "),paid:true,pinned:news.paidPinned}]:[];
    return [...(news.events||[]),...news.entries,...costs];
  }
  // Le bulletin vivant n'est enregistré qu'une fois. On le range au changement de jour.
  // Les marque-pages restent prioritaires quand les archives prennent de la place.
  function archive(){
    const news=game.dayNews;
    if(!news||news.day>=game.campaign.day) return;
    const add=rows(news).map(e=>({...e,day:news.day}));
    let size=0;
    game.journal=[...add,...(game.journal||[])].filter(e=>{
      if(size<=480000) size+=JSON.stringify(e).length;
      return e.pinned||size<=480000;
    });
  }
  function all(){
    const day=game.campaign.day;
    return [...rows(today()).map(e=>({day,e})),...(game.journal||[]).map(e=>({day:e.day,e}))];
  }
  function pin(row){
    row.e.pinned=!row.e.pinned;
    if(row.day===game.campaign.day&&row.e.paid) today().paidPinned=row.e.pinned;
  }
  function context(){
    const talks=pendingTalks();
    const pending=new Set(talks.map(t=>t.key));
    const waiting=new Set((game.campaign.expeditions||[]).filter(e=>e.status==="arrived").map(e=>e.id));
    return {pending,waiting,talks,day:game.campaign.day};
  }
  // Parties antérieures et événements apparus depuis la rédaction du bulletin.
  // Les liens manquants viennent exclusivement de la file réelle du camp.
  function reconnect(news,ctx){
    for(const t of ctx.talks){
      if(news.entries.some(e=>e.talk===t.key)) continue;
      const previous=news.entries.find(e=>!e.talk&&e.tone==="alert"&&e.text===t.label);
      if(previous) previous.talk=t.key;
      else news.entries.unshift({talk:t.key,icon:"alert",text:t.label});
    }
    for(const id of ctx.waiting){
      if(news.entries.some(e=>e.battle===id)) continue;
      const expedition=game.campaign.expeditions.find(e=>e.id===id);
      news.entries.unshift({battle:id,icon:"swords",text:"Escouade arrivée · "+expedition.offer.fields.lieu,
        faces:expedition.memberIds.map(member).filter(Boolean).map(dayNewsFace)});
    }
  }
  function required({day,e},ctx){
    if(day!==ctx.day) return false;
    return (e.talk&&ctx.pending.has(e.talk))||(e.battle!=null&&ctx.waiting.has(e.battle));
  }
  function status(row,ctx){
    const {e,day}=row;
    if(required(row,ctx)) return e.talk?(talkPutOff(e.talk)?"Entretien à reprendre":"Réponse attendue"):"Combat en attente";
    if(e.outcome) return e.outcome;
    if(e.talk||e.battle!=null) return "Affaire classée";
    if(e.go==="merchant"&&day!==ctx.day) return "Visite terminée";
    if(e.go==="tavern"){
      const n=faces(e).length;
      return n>1?n+" nouvelles têtes":n?"Une nouvelle tête":"Nouveaux visages";
    }
    if(e.debt) return fmt(e.debt.added)+" PO d’impayés ce matin";
    if(e.gains) return faces(e).length+" progression"+(faces(e).length>1?"s":"");
    if(e.icon==="heal"&&faces(e).length===1&&!e.detail) return e.text;
    if(!e.detail&&faces(e).length>3) return faces(e).length+" mercenaires";
    return e.detail||faces(e).map(f=>f.name).join(", ");
  }
  function title(e){
    if(e.talk==="usurer"&&e.phase==="visit") return "La visite de l’usurier";
    if(e.debt) return "Les dettes de la compagnie";
    if(e.go==="tavern") return "Du sang neuf à la taverne";
    if(e.icon==="heal"&&faces(e).length===1&&!e.detail) return e.faces[0].name;
    return e.text;
  }
  function matches(row,query,ctx){
    const {e}=row;
    return !query||normalize([title(e),e.text,e.detail,status(row,ctx),...faces(e).flatMap(f=>[f.name,member(f.id)?.name]),
      ...(e.gains||[]).flat(),...(e.results||[])].join(" ")).includes(normalize(query));
  }
  return {today,reconnect,archive,record,answer,combat,all,pin,context,required,status,title,matches,member,candidate,fallen,agreed,faces,normalize};
})();

