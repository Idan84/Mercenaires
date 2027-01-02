"use strict";

// Le pigeon et le livre présentent les mêmes faits. Un lien est revérifié au clic.
const CampJournal=(()=>{
  const model=CompanyChronicle,{title,faces,member,candidate,fallen,agreed,status,required}=model;
  const dialog=()=>$("company-journal");
  const pictures={gold:"hud/picto-or",heal:"fiche/emblemes/regeneration",merchant:"hud/pictos-bas/marchand",
    march:"hud/pictos-bas/combat",swords:"hud/pictos-bas/combat",build:"hud/pictos-bas/construction",
    alert:"hud/pictos-bas/discussions",back:"hud/pictos-bas/chateau",up:"fiche/emblemes/vol",
    book:"hud/pictos-bas/journal",tavern:"journal/chope",guest:"journal/usurier",purse:"journal/bourse",
    bird:"journal/pigeon",pigeon:"hud/pictos-bas/nouvelles",left:"kit/fleches/gauche",right:"kit/fleches/droite"};
  // Une image attendue (null) : la case d'attente à sa place. La Construction a le casque de chantier de Chatty,
  // celui de la barre du bas (Idan, 2027-01-01 : « Picto de Chatty »).
  const icon=(key,size,cl="art")=>pictures[key]===null?`<span class="${cl} image-attente" style="width:${size}px;height:${size}px" aria-hidden="true"></span>`
    :`<img class="${cl}" src="assets/${pictures[key]||pictures.book}.webp" width="${size}" height="${size}" alt="">`;
  const button=(act,html,cl="btn",attrs="")=>`<button type="button" class="${cl}" data-log-act="${act}" ${attrs}>${html}</button>`;
  const pinIcon='<svg aria-hidden="true" viewBox="0 0 20 26"><path d="M2 2H18V24L10 18L2 24Z" stroke="currentColor" stroke-width="2"/></svg>';
  const labels={tavern:"Taverne",gold:"Finances",merchant:"Commerce",build:"Construction",heal:"Compagnie",alert:"Camp",
    march:"Mission",swords:"Combat",back:"Mission",book:"Formation",up:"Progrès"};
  const label=e=>e.talk?"Discussion":e.debt?"Finances":labels[e.icon]||"Camp";
  const selected=()=>state.rows[state.index];
  let state;
  function calendar(day){
    const c=game.referenceData?.campCalendar?campaignCalendarDate(day,game.referenceData):null;
    const short=c?c.short:"Jour "+day;
    return {short,date:c?c.weekday+" "+short:"Jour "+day,year:c?"An "+c.year:""};
  }
  function portrait(face,size){
    return `<span class="portrait" style="--portrait:${size}px">${renderAvatar(member(face.id)||candidate(face.id)||face,{variant:"compact",kind:"portrait"})}</span>`;
  }
  function art(e,size){
    if(e.talk==="usurer") return icon("guest",size);
    if(e.debt) return icon("purse",size);
    if(faces(e).length===1&&!e.go) return portrait(e.faces[0],Math.round(size*.86));
    return icon(e.icon,size);
  }
  function buildArt(e){
    const list=e.building&&typeof campBuildArt==="function"?campBuildArt(e.building,e.level):[];
    return list.length?'<div class="chantier">'+list.map(src=>'<img src="'+esc(src)+'" alt="">').join("")+'</div>':"";
  }
  function pager(key,page,total){
    if(total<=1) return "";
    const arrow=(delta,dir,name)=>button(key+delta,icon(dir,28),"arrow",`aria-label="${name}" ${page+delta<0||page+delta>=total?"disabled":""}`);
    return `<nav class="pager">${arrow(-1,"left","Page précédente")}<span>${page+1} / ${total}</span>${arrow(1,"right","Page suivante")}</nav>`;
  }
  function bullet(row){
    const {e}=row,urgent=required(row,state.ctx);
    const visit=e.talk==="usurer"&&e.phase==="visit";
    const kicker=urgent?(e.talk?"Réponse requise avant demain":"Avant demain"):e.outcome?"Affaire classée":label(e);
    let heading=title(e),desc=status(row,state.ctx);
    if(e.debt){
      heading=fmt(e.debt.added)+" PO d’impayés ce matin";
      desc="Au réveil, la compagnie devait "+fmt(e.debt.total)+" PO en tout.";
    }else if(visit&&urgent){
      heading="L’usurier attend au camp";desc=talkPutOff(e.talk)?"Entretien à reprendre.":"Il veut vous proposer un prêt.";
    }else if(e.go==="tavern"){
      const n=faces(e).length;
      desc=n? n===1?"« Une nouvelle tête à ma table, capitaine ! »":"« "+fmt(n)+" nouvelles têtes à ma table, capitaine ! »":e.text;
    }else if(urgent) desc=e.detail||desc;
    const action=urgent?e.talk?(visit?"Le recevoir":"Répondre"):"Voir l’escouade":e.go==="tavern"?"Voir les recrues":e.debt?"Voir les dettes":e.outcome?"Relire":"Consulter";
    const idx=state.rows.indexOf(row);
    const who=faces(e).length===1&&member(e.faces[0].id);
    const illustration=who?button("face:"+idx,art(e,118),"face",'data-merc-hover="'+esc(who.id)+'" aria-label="Fiche de '+esc(who.name)+'"'):art(e,118);
    return `<section class="bullet">${illustration}<div class="summary">
      <div class="small ${urgent?"redink":e.outcome?"green":""}">${esc(kicker)}</div>
      <h2>${esc(heading)}</h2><p>${esc(desc)}</p></div>
      <div class="buttonarea">${button((urgent?"act:":"row:")+idx,action,urgent?"btn red cap-btn":"btn cap-btn")}</div></section>`;
  }
  function letter(){
    const n=state.news,cal=calendar(n.day),ctx=state.ctx;
    const entries=state.rows.filter(r=>r.day===n.day&&n.entries.includes(r.e));
    entries.sort((a,b)=>Number(!!required(b,ctx))-Number(!!required(a,ctx)));
    const costs=[n.salaries?"Salaires −"+fmt(n.salaries)+" PO":"",n.upkeep?"Animaux −"+fmt(n.upkeep)+" PO":""].filter(Boolean);
    const now=debtTotal(game.campaign);
    if(now&&!entries.some(r=>r.e.debt?.total===now)) costs.push("Dettes actuelles "+fmt(now)+" PO");
    return `<article class="sheet"><header class="banner">${icon("bird",249,"bird")}
      <div class="headline"><div class="small">Les nouvelles du jour</div><h1>${esc(cal.date)}</h1></div>
      <div class="stamp"><b>Jour ${n.day}</b><em>${esc(cal.year)}</em></div><div class="brass"></div><div class="brass low"></div></header>
      <div class="page">${entries.slice(state.newsPage*3,state.newsPage*3+3).map(bullet).join("")||'<p class="empty">'+esc(dayPhrase("calme",n.day))+'</p>'}
      ${pager("news:",state.newsPage,Math.ceil(entries.length/3))}
      ${costs.length?'<div class="charges">'+esc(costs.join("　·　"))+'</div>':""}</div>
      <footer class="footer"><div class="cash">${icon("gold",68)}<div><span class="small">En caisse maintenant</span><b>${fmt(Math.round(game.campaign.company.gold))} PO</b></div></div>
      ${button("book",icon("book",57)+"Journal de bord","link")}${button("close","Retour au camp","btn red cap-btn")}</footer></article>`;
  }
  function filtered(){
    const {rows,ctx,tab,query}=state;
    if(tab==="recent") return rows.filter(r=>r.e.recent&&model.matches(r,query,ctx));
    return rows.filter(r=>!r.e.recent&&(tab==="all"||(tab==="todo"?required(r,ctx):r.e.pinned))&&model.matches(r,query,ctx));
  }
  function indexPage(){
    const {ctx,rows}=state,list=filtered();
    state.page=Math.max(0,Math.min(state.page,Math.ceil(list.length/5)-1));
    const visible=list.slice(state.page*5,state.page*5+5);
    if(!visible.includes(selected())){state.index=rows.indexOf(visible[0]);state.person=state.detail=null;}
    const tabs=[["all","Toutes"],["todo","À traiter · "+rows.filter(r=>required(r,ctx)).length],["pin","Suivies · "+rows.filter(r=>r.e.pinned).length]];
    if(rows.some(r=>r.e.recent)) tabs.push(["recent","Activité"]);
    let last=null,lines="";
    for(const row of visible){
      const {e,day}=row,on=selected()===row;
      if(last!==day){
        const cal=calendar(day);
        lines+='<div class="dated small">'+esc(cal.date+(cal.year!==calendar(ctx.day).year?" · "+cal.year:""))+'</div>';
        last=day;
      }
      const sub=status(row,ctx);
      lines+=button("pick:"+rows.indexOf(row),art(e,57)+
        `<span class="excerpt"><strong>${esc(title(e))}</strong><em class="${required(row,ctx)?"redink":e.outcome?"green":""}">${esc(sub)}</em></span>`+
        (e.pinned?pinIcon:on?icon("right",22):""),"entry "+(on?"on":""),on?'aria-current="true"':"");
    }
    const empty=state.query?"Aucune entrée trouvée.":state.tab==="todo"?"Aucune réponse en attente.":state.tab==="pin"?"Aucune affaire suivie.":"Rien à signaler pour le moment.";
    return '<div class="tabs">'+tabs.map(([k,t])=>button("tab:"+k,t,state.tab===k?"on":"")).join("")+'</div>'+
      (lines||'<div class="empty">'+empty+(rows.length?"<br><br>"+button("reset","Tout afficher","link redink"):"")+'</div>')+
      pager("index:",state.page,Math.ceil(list.length/5));
  }
  function action(key,caption){return '<div class="action">'+button(key,caption,"btn red cap-btn")+'</div>'}
  function debtPage(e){
    const {total,added}=e.debt;
    const line=(k,v,cl="")=>`<div class="line ${cl}"><span>${k}</span><b>${v} PO</b></div>`;
    return '<div class="account">'+
      line("Autres impayés au réveil",fmt(total-added))+line("Nouveaux impayés","+ "+fmt(added))+
      line("Total dû ce matin-là",fmt(total),"sum")+'</div>'+
      '<p class="note">Reste dû aujourd’hui — <b>'+fmt(debtTotal(game.campaign))+' PO</b></p>'+
      action("debts",currentSteward()?"Interroger l’intendant":"Ouvrir l’intendance");
  }
  function sliceDetail(list,count,render){
    const pages=Math.ceil(list.length/count);
    state.detail=Math.max(0,Math.min(pages-1,state.detail));
    const offset=state.detail*count;
    return list.slice(offset,offset+count).map((v,i)=>render(v,i+offset)).join("")+pager("detail:",state.detail,pages);
  }
  function peoplePage(e){
    return '<div class="people">'+sliceDetail(faces(e),3,(f,i)=>{
      const active=member(f.id),recruit=e.go==="tavern"&&candidate(f.id);
      const sub=e.gains?.[i]?.join(" · ")||e.results?.[i]||f.people||"";
      const place=active?"En compagnie":fallen(f.id)?agreed("{Mort|Morte}",f):recruit?"À la taverne":
        e.go==="tavern"?"A quitté la taverne":agreed("{Absent|Absente}",f);
      const attr=active?'data-merc-hover="'+esc(f.id)+'"':recruit?"":"disabled";
      return button("person:"+i,portrait(f,61)+'<strong>'+esc(f.name)+'<small>'+esc(sub)+'</small></strong><b>'+place+'</b>'+(active||recruit?icon("right",20):""),"tile",attr);
    })+'</div>';
  }
  function timeline(face){
    const linked=state.rows.filter(r=>faces(r.e).some(f=>f.id===face.id));
    if(state.detail===null) state.detail=Math.floor(linked.indexOf(selected())/4);
    return '<div class="trace">'+sliceDetail(linked,4,r=>{
      const pos=faces(r.e).findIndex(f=>f.id===face.id);
      const line=r.e.results?.[pos]||title(r.e);
      return button("row:"+state.rows.indexOf(r),'<em>'+esc(calendar(r.day).short)+'</em><span>'+esc(line)+'</span>'+icon("right",18),r===selected()?"here":"");
    })+'</div>';
  }
  function story(){
    const row=selected();
    const bar='<div class="storybar">'+button("news",icon("pigeon",39)+"Nouvelles du jour","link")+
      (row&&!row.e.recent?button("pin",pinIcon+(row.e.pinned?"Ne plus suivre":"Suivre"),row.e.pinned?"mark marked":"mark"):"")+'</div>';
    if(!row) return bar+'<div class="empty">'+icon("book",160)+'<h2>Journal de bord</h2></div>';
    const {day,e}=row,urgent=required(row,state.ctx);
    const focus=state.person===null?null:faces(e)[state.person];
    const solo=focus||(!urgent&&!e.go&&faces(e).length===1&&!e.talk&&!e.outcome?e.faces[0]:null);
    let heading=solo?solo.name:title(e),lead=e.gains?"":e.detail||"",body="";
    if(e.recent){
      heading="Activité de la compagnie";lead=e.text;
    }else if(e.debt){
      lead="La caisse n’a pas suffi à couvrir les frais du matin.";
      body=debtPage(e);
    }else if(urgent){
      lead=e.talk==="usurer"&&e.phase==="visit"?"L’usurier attend au camp pour vous proposer un prêt.":lead;
      body='<div class="terms"><b>'+esc(status(row,state.ctx))+'</b>Le jour suivant attend vos ordres.</div>'+
        action("act:"+state.index,e.talk?"Ouvrir la discussion":"Voir l’escouade");
    }else if(solo){
      const index=faces(e).indexOf(solo);
      lead=[e.text,e.gains?.[index]?.join(" · ")||e.results?.[index]||lead].filter(Boolean).join(" · ");
      body=timeline(solo)+(member(solo.id)?action("sheet:"+index,"Voir sa fiche"):'<p class="note">Ne fait plus partie de la compagnie.</p>');
    }else if(e.go==="tavern"){
      lead=e.text;
      body=peoplePage(e)+action("tavern","Aller à la taverne");
    }else if(e.go==="merchant"){
      const active=day===state.ctx.day&&merchantVisit()?.merchant;
      body=active&&(e.visitor==null||active.id===e.visitor)?action("merchant","Voir le marchand"):'<div class="terms">Cette visite est terminée.</div>';
    }else if(e.talk||e.battle!=null){
      lead=[e.text,e.detail].filter(Boolean).join(" · ");
      body='<div class="terms"><b>'+esc(status(row,state.ctx))+'</b>'+esc(calendar(day).date)+'</div>';
      if(faces(e).length) body+=peoplePage(e);
    }else if(faces(e).length) body=peoplePage(e);
    // Un chantier terminé : le lieu à son dernier niveau puis sa version actuelle (Idan, 2027-01-01, la blague « Big Mac »).
    else if(e.icon==="build") body=buildArt(e)+action("company","Voir les constructions");
    else if(e.paid) body=action("debts","Voir les comptes");
    return bar+'<div class="detail-body"><div class="hero">'+(solo?portrait(solo,132):art(e,135))+'</div>'+
      '<div class="small title">'+esc(label(e)+" · "+calendar(day).short)+'</div><h2>'+esc(heading)+'</h2>'+
      '<p class="lead">'+esc(lead)+'</p>'+body+'</div>';
  }
  function draw(){
    const d=dialog();
    if(state.view==="news") d.innerHTML=letter();
    else{
      if(!d.querySelector(".volume")){
        d.innerHTML=`<article class="volume"><section class="index"><h1>Journal de bord</h1>
          <label class="find"><span></span><input type="search" aria-label="Rechercher dans le journal" placeholder="Un nom, un lieu, un événement…" autocomplete="off"></label>
          <div class="list"></div></section><section class="story" aria-live="polite"></section></article>`;
      }
      const input=d.querySelector("input");
      if(input.value!==state.query) input.value=state.query;
      d.querySelector(".list").innerHTML=indexPage();
      d.querySelector(".story").innerHTML=story();
    }
    if(!d.open) d.showModal();
    $("hud-journal-btn")?.setAttribute("aria-expanded",String(state.view==="book"));
    // Les noms et les variantes de texte sont de longueur variable.
    for(const el of d.querySelectorAll(".summary h2,.summary p,.headline h1,.tile small,.story h2,.lead,.stamp b")){
      const style=getComputedStyle(el),height=parseFloat(style.maxHeight)||Infinity;
      let size=parseFloat(style.fontSize);
      el.style.maxHeight="none";
      while(size>20&&(el.offsetHeight>height||el.scrollWidth>el.clientWidth+1)) el.style.fontSize=--size+"px";
    }
  }
  function begin(view,news,morning=false){
    const ctx=model.context();
    model.reconnect(news,ctx);
    state={news,view,morning,rows:model.all(),ctx,tab:"all",index:0,newsPage:0,page:0,query:"",detail:null,person:null};
    // Les notes détaillées déjà conservées par la Taverne restent accessibles,
    // séparées des faits datés. Pas de doublon dans la sauvegarde.
    for(const log of game.tavernLog||[]){
      if(log.day>0&&log.message) state.rows.push({day:log.day,e:{recent:true,icon:"book",text:log.message}});
    }
    if(view==="book") focusRow(state.rows.findIndex(r=>required(r,state.ctx)));
    draw();
  }
  function focusRow(index){
    state.index=Math.max(0,index);
    state.view="book";
    state.detail=state.person=null;
    let pos=filtered().indexOf(selected());
    if(pos<0){state.tab="all";state.query="";pos=state.index;}
    state.page=Math.max(0,Math.floor(pos/5));
  }
  function deliver(news){
    if(!news.entries.length&&!game.pendingExpeditionDialog&&!pendingTalks().length){
      renderGame(); // Journée calme : le pigeon et les comptes restent consultables.
      return;
    }
    game.deliveringNews=true;
    try{ renderGame(); }finally{ game.deliveringNews=false; }
    begin("news",news,true);
  }
  function close(destination=false){
    const morning=state.morning;
    dialog().close();
    $("hud-journal-btn")?.setAttribute("aria-expanded","false");
    dialog().innerHTML="";
    state=null;
    if(!morning) return;
    const battle=game.pendingExpeditionDialog;
    game.pendingExpeditionDialog=null;
    if(!destination){
      checkMorningTalks();
      if(battle!=null) openExpeditionDialog(battle);
    }else{
      // Choisir une destination revient à « Plus tard » pour les autres scènes.
      for(const t of pendingTalks()) putOffTalk(t.key);
    }
  }
  function go(key,index){
    const chosen=selected(),row=state.rows[index],face=faces(chosen?.e||{})[index];
    if(key==="face"){
      const m=member(row.e.faces[0].id);
      if(m) showCharacter(m);
    }else if(key==="act"){
      if(!required(row,model.context())){ state.ctx=model.context();focusRow(index);draw();return; }
      close(true);
      if(row.e.talk) openTalk(row.e.talk);
      else openExpeditionDialog(row.e.battle);
    }else if(key==="sheet"||key==="person"){
      const active=member(face.id);
      if(active&&key==="sheet") showCharacter(active);
      else if(active){ state.person=index;state.detail=null;draw(); }
      else if(chosen.e.go==="tavern"&&candidate(face.id)){
        close(true); openCampScene("tavern");showTavernView("recruits");openRecruitTalk(face.id);
      }else draw();
    }else if(key==="debts"){
      close(true);
      openCampScene("quartermaster");
      if(currentSteward()&&openStewardTalk()) stewardTalk("debts");
    }else if(["tavern","merchant","company"].includes(key)){
      if(key==="merchant"&&(chosen.day!==game.campaign.day||!merchantVisit())){draw();return;}
      close(true);openCampScene(key);
      if(key==="tavern") showTavernView("recruits");
    }
  }
  function run(action){
    const [key,param]=action.split(":"),n=Number(param);
    if(key==="close"){close();return;}
    if(key==="book") focusRow(state.rows.findIndex(r=>required(r,state.ctx)));
    else if(key==="news"&&!param) state.view="news";
    else if(key==="news") state.newsPage+=n;
    else if(key==="row"||key==="pick") focusRow(n);
    else if(key==="pin"){model.pin(selected());saveGame();state.person=state.detail=null;}
    else if(key==="detail") state.detail+=n;
    else if(key==="index"){state.page+=n;state.index=-1;state.detail=state.person=null;}
    else if(key==="tab"||key==="reset"){
      if(key==="reset") state.query="";
      state.tab=param||"all";state.page=0;state.index=-1;state.detail=state.person=null;
    }else{go(key,n);return;}
    draw();
  }
  function bind(){
    const d=dialog();
    if(!d) return;
    $("hud-journal-btn")?.setAttribute("aria-controls",d.id);
    d.addEventListener("click",event=>{
      // Un clic hors du livre ou du bulletin (sur le fond) le ferme ; plus d'onglet × (Idan, 2026-12-27 : « on le vire,
      // juste un clic hors du livre »).
      if(event.target===d){close();return;}
      const b=event.target.closest("[data-log-act]");
      if(b&&!b.disabled){event.stopPropagation();run(b.dataset.logAct);}
    });
    d.addEventListener("input",event=>{
      if(event.target.type!=="search") return;
      state.query=event.target.value;state.page=0;state.index=-1;state.person=state.detail=null;draw();
    });
    d.addEventListener("cancel",event=>{event.preventDefault();close();});
    d.addEventListener("keydown",event=>{
      if(event.target.tagName==="INPUT"||!["ArrowLeft","ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      turn(event.key==="ArrowLeft"?-1:1,event.target);
    });
    let target;
    const wheel=pageWheel(dir=>turn(dir,target));
    d.addEventListener("wheel",ev=>{target=ev.target;wheel(ev);},{passive:false});
    function turn(dir,el){
      const section=el.closest(".story")?.querySelector(".pager")?".story":state.view==="news"?".page":".index";
      d.querySelector(section+' .pager button:'+(dir<0?"first":"last")+'-child:not(:disabled)')?.click();
    }
  }
  if(typeof document!=="undefined") document.addEventListener("DOMContentLoaded",bind);
  return {...model,deliver,bulletin:()=>begin("news",model.today()),open:()=>begin("book",model.today())};
})();

