"use strict";

// Le hall et les dix séries de portes partagent le repère du comparateur.
// Les 550 calques ont déjà reçu leur correction de perspective. Ne pas les déformer.
const magicSchoolUi=(()=>{
  const school="magic_school",dir="assets/magic-school/",tag=n=>String(n).padStart(2,"0");
  // Ordre de peinture du fond vers les branches de la Vie.
  const art=[
    ["transmutation","Transmutation",975,85,230,230],
    ["summoning","Invocation",1235,40,230,230],
    ["telekinesis","Telekinesie",880,210,230,230],
    ["lightning","Foudre",715,45,230,230],
    ["fire","Feu",475,15,250,250],
    ["illusion","Illusion",535,250,230,230],
    ["water","Eau",507,442,330,340],
    ["staff","Baton",970,300,380,420],
    ["necromancy","Necromancie",1104,0,560,936],
    ["life","Vie",0,0,620,936]
  ];
  // Zones de clic des battants, indépendantes du débord des ornements.
  const doors={
    life:[247,337,229,430], water:[622,510,96,123], illusion:[605,318,94,105],
    fire:[553,132,97,103], lightning:[790,151,78,87], transmutation:[1048,165,80,84],
    summoning:[1306,111,93,109], telekinesis:[946,280,96,99],
    staff:[1082,421,158,213], necromancy:[1470,238,163,502]
  };
  const rect=([x,y,w,h])=>"left:"+100*x/1664+"%;top:"+100*y/936+"%;width:"+100*w/1664+"%;height:"+100*h/936+"%";
  const codeOf=key=>"magic_room_"+key;
  const labels={magic_school:"Salle généraliste",director:"Nommer un directeur",build:"Construction des salles",books:"Bibliothèque",studies:"Apprentissages"};
  // Le zoom n'existe que pendant le passage. Le battant visé finit au centre
  // et le fondu masque la fin du mouvement avant de changer de décor.
  function approach(code){
    const [x,y,w,h]=doors[code.slice("magic_room_".length)];
    const scale=Math.min(8,Math.max(3,1200/h,832/(x+w/2),832/(1664-x-w/2)));
    const tx=(.5-(x+w/2)/1664)*100*scale;
    const ty=(.5-(y+h/2)/936)*100*scale;
    return "translate("+tx+"%,"+ty+"%) scale("+scale+")";
  }
  let lesson=null,picker=false,studyRoom="",selected="",page=0,passage=null;
  function cancelPassage(){
    if(!passage) return;
    const {animation,box}=passage;
    passage=null;
    animation.cancel();
    box.classList.remove("magic-entering");
  }
  function reset(){ cancelPassage();lesson=null;picker=false;studyRoom=selected="";page=0; }

  function hall(c,rules,level){
    const room=selected==="studies"?studyRoom:selected;
    if(room.startsWith("magic_room_")&&rules.buildingLevel(c,room)){
      // Les fonds dédiés des salles seront ajoutés à la prochaine étape.
      return `<div class="magic-interior" data-room="${room}" data-level="${rules.buildingLevel(c,room)}"></div>`;
    }
    const layers=art.map(([key,name,...bounds])=>{
      const n=rules.buildingLevel(c,codeOf(key));
      if(!n||n>level) return "";
      return `<img alt="" draggable="false" style="${rect(bounds)}" src="${dir}${name}-${tag(n)}-E${tag(level)}.webp">`;
    }).join("");
    const hits=labels[selected]?"":Object.entries(doors).map(([key,bounds])=>{
      const code=codeOf(key),row=rules.campBuildingRow(code),n=rules.buildingLevel(c,code);
      const text=row.nom+" · "+(n?"Niveau "+fmt(n):"À construire");
      return `<button type="button" class="magic-hit" data-school="${code}" style="${rect(bounds)}"
        aria-label="${esc(text)}" aria-pressed="${selected===code}"><span>${esc(text)}</span></button>`;
    }).join("");
    return `<div class="magic-hall">
      <div class="magic-camera"><img class="magic-base" alt="" src="${dir}Ecole-${tag(level)}.webp">${layers}</div>
      ${hits}
    </div>`;
  }

  function button(key,title){
    return `<button type="button" class="cap-btn" data-school="${key}">${esc(title)}</button>`;
  }
  function directorOfSchool(){
    return typeof currentSchoolDirector==="function"?currentSchoolDirector():null;
  }
  function vacancies(c,rules){
    return Object.keys(doors).map(codeOf).filter(code=>!rules.buildingLevel(c,code));
  }
  function menu(c,rules){
    const director=directorOfSchool();
    const manualCount=manuals(c).length;
    const vacant=vacancies(c,rules);
    const link=(key,title,sub,icon)=>`<button type="button" data-school="${key}" aria-pressed="${selected===key}">
      <img alt="" src="assets/${icon}.webp"><span>${title}<small>${esc(sub)}</small></span><i aria-hidden="true">›</i></button>`;
    const post=director?`<div class="magic-director">
      <button type="button" data-character-id="${esc(director.id)}" aria-label="Fiche de ${esc(director.name)}">${renderAvatar(director,{variant:"compact",kind:"portrait"})}</button>
      <div><em>Directeur</em><strong>${esc(director.name)}</strong>
      <button type="button" data-director-recall>Lui retirer le poste</button></div></div>`:
      link("director","Nommer un directeur","Poste vacant","dormitory/icones/mercenaires");
    return `<nav class="magic-menu" aria-label="Gestion de l’école">
      ${post}
      ${vacant.length?link("build",vacant.some(code=>!rules.buildingWork(c,code))?"Construire une salle":"Chantiers en cours",
        "Plans et chantiers","dormitory/icones/quartier"):""}
      ${link("books","Bibliothèque",manualCount?fmt(manualCount)+(manualCount===1?" manuel de sorts":" manuels de sorts"):"Aucun manuel","hud/pictos-bas/journal")}
      ${link(school,"Salle généraliste","Puissance magique","hud/pictos-bas/combat")}
    </nav>`;
  }
  function schoolIcon(row,cls){
    const icon=row.ecole?"ecole-"+row.ecole.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase():"batons";
    return `<img class="${cls}" alt="" src="assets/pictos/${icon}.webp">`;
  }
  function projects(c){
    const rules=campaignRules(),codes=vacancies(c,rules);
    const missing=new Set();
    const lines=codes.map(code=>{
      const row=rules.campBuildingRow(code),work=rules.buildingWork(c,code);
      const head=schoolIcon(row,"school-mark")+'<div><strong>'+esc(row.nom)+'</strong>';
      if(work)return '<article class="plan working">'+head+'<div class="price">'+DORMITORY_HOURGLASS+' Fin des travaux au jour '+work.endDay+'</div></div><em>En chantier</em></article>';
      const cost=campCost(rules.nextBuildingLevel(c,code)),lack=campLack(c,cost);
      const chip=(key,name,label)=>{
        if(lack[key])missing.add(label);
        return '<span class="dorm-cost'+(lack[key]?' is-short':'')+'" title="'+label+'"><img src="assets/hud/picto-'+name+'.webp" alt="'+label+'">'+fmt(cost[key])+'</span>';
      };
      return '<article class="plan">'+head+'<div class="price">'+chip("gold","or","Or")+chip("wood","bois","Bois")+chip("stone","pierre","Pierre")+
        '<span class="dorm-days">'+DORMITORY_HOURGLASS+cost.days+' j</span></div></div><button type="button" class="cap-btn" data-camp-build="'+code+'" aria-label="Construire · '+esc(row.nom)+'"'+(lack.text||cost.locked?' disabled':'')+'>Construire</button></article>';
    });
    const status=missing.size?'Ressources insuffisantes · '+Array.from(missing).join(' et '):'';
    return '<div class="plans-veil" data-school="" aria-hidden="true"></div><section class="dorm-sheet plans" role="dialog" aria-modal="true" aria-labelledby="plans-title">'+
      '<button class="plain-close" type="button" data-school="" aria-label="Fermer">×</button><header><h2 id="plans-title">Construction des salles</h2></header>'+
      '<div class="plans-grid">'+lines.join("")+'</div><footer>'+ (codes.some(code=>!rules.buildingWork(c,code))?slavesToggle()+'<em>Coût en or +50 % · Durée divisée par deux</em>':'Tous les chantiers sont en cours.')+
      '</footer><div class="shortfall" role="status">'+status+'</div></section>';
  }
  function offer(c,rules,code,n){
    const next=rules.nextBuildingLevel(c,code);
    return `<div class="magic-offer">${next&&!rules.buildingWork(c,code)?slavesToggle():""}${campBuildingAction(c,code,n,"cap-btn")}</div>`;
  }
  function sheet(c,rules,level){
    const code=selected==="studies"?studyRoom:selected.startsWith("magic_room_")?selected:school;
    const n=rules.buildingLevel(c,code),row=rules.campBuildingRow(code),home=!selected||Boolean(labels[selected]&&selected!=="studies");
    const main=code===school,title=home?"École de magie":main?"Salle généraliste":row.nom;
    const count=Object.keys(doors).filter(key=>rules.buildingLevel(c,codeOf(key))>0).length;
    const students=!home&&n?campTraineesLine(c,code,n):"";
    const training=!home&&n&&rules.trainingRooms(c).some(room=>room.code===code);
    return `<aside class="dorm-sheet magic-sheet">
      <header>
        <h2 tabindex="-1">${esc(title)}</h2>
        <div class="magic-state">${home?"Niveau "+fmt(level)+" · "+fmt(count)+" / "+fmt(Object.keys(doors).length)+" salles":campBuildingState(c,code,n)}</div>
      </header>
      ${home?menu(c,rules):main?"<strong>Puissance magique</strong>":row.ecole?"":`<p>${esc(row.description||"")}</p>`}
      ${!home&&n?`<div class="magic-pupils"><strong>Aujourd’hui</strong>${students||"<p>Aucun élève dans cette salle.</p>"}</div>`:""}
      ${training&&rules.captainTraining(c)!==code?`<button type="button" class="cap-btn" data-school-train="${code}">Entraîner le capitaine ici</button>`:""}
      ${!home&&n&&rules.spellStudy?.studiesOf(c).some(s=>s.room===code)?button("studies","Apprentissages"):""}
      ${training&&rules.captainTraining(c)===code?button(school,"Entraînement du capitaine"):""}
      ${home||!main?offer(c,rules,code,n):""}
      ${home?"":button("","Retour au hall")}
    </aside>`;
  }

  function parchment(title,caption,content,footer=""){
    return `<div class="plans-veil" data-school="" aria-hidden="true"></div>
      <section class="dorm-sheet plans ledger" role="dialog" aria-modal="true" aria-labelledby="plans-title">
        <button type="button" class="plain-close" data-school="" aria-label="Fermer">×</button>
        <header><h2 id="plans-title">${esc(title)}</h2><p>${esc(caption)}</p></header>
        ${content}${footer}
      </section>`;
  }
  function slice(list,size){
    const count=Math.max(1,Math.ceil(list.length/size));
    page=Math.min(page,count-1);
    const nav=count<2?"":`<nav class="school-pages">
      <button type="button" aria-label="Page précédente" data-school-step="-1" ${page?"":"disabled"}>‹</button>
      ${page+1} / ${count}
      <button type="button" aria-label="Page suivante" data-school-step="1" ${page+1<count?"":"disabled"}>›</button></nav>`;
    return {entries:list.slice(page*size,(page+1)*size),nav};
  }
  function people(c,item=null){
    const spell=item&&manualRules().spellOf(item),skill=spell?.ecole;
    const score=m=>Number(m.skills?.magic?.[skill])||0;
    const list=item?[...c.company.roster].sort((a,b)=>score(b)-score(a)):schoolPostCandidates(c);
    const {entries,count,current}=dispensaryUi.pageOf(list,page);
    page=current;
    const title=item?"Apprendre « "+(spell?.nom||item.name)+" »":"Nommer un directeur";
    const caption=item?"Par niveau décroissant en "+skill:"Par niveau décroissant dans la meilleure école de magie";
    const content=entries.map(m=>{
      if(!item){
        const arriving=Number(m.contract?.joinDay)>c.day;
        return dispensaryUi.registerEntry(m,"data-director-offer",arriving?"Arrivée demain":"Nommer","",directorSchoolText(m),arriving);
      }
      const rules=spellStudyRules(),known=(m.spells||[]).some(s=>s.code===spell?.code);
      const check=known?rules.canPerfect(c,m,item):rules.canStudy(c,m,item);
      const action=known?"data-study-perfect":"data-study-offer";
      const label=known?"Perfectionner":"Apprendre";
      const note=check.ok?(known?"Perfectionner · +"+fmt(rules.perfectXp(c,m,check.room.code))+" XP":""):check.reason;
      return dispensaryUi.registerEntry(m,action,label,note,skill+" "+fmt(score(m)),!check.ok,false,
        `data-study-item="${esc(item.id)}"`);
    }).join("");
    return dispensaryUi.registerHtml(title,caption,content||"<p>Aucun candidat disponible.</p>",page,count,{
      close:item?'data-school="books"':'data-school=""',prev:'data-school-step="-1"',next:'data-school-step="1"'
    });
  }
  function manuals(c){
    return (c.company.stock||[]).filter(item=>!item.forSale&&item.itemType==="manual");
  }
  function library(c,rules){
    const stock=manuals(c);
    const item=stock.find(m=>String(m.id)===lesson);
    if(item) return people(c,item);
    lesson=null;
    const groups=new Map();
    for(const book of stock){
      const key=book.spellCode||book.id;
      if(!groups.has(key)) groups.set(key,{book,count:0});
      groups.get(key).count++;
    }
    const planned=rules.spellStudy?.studiesOf(c).filter(s=>s.manual&&rules.spellStudy.isPlanned(s))||[];
    const {entries,nav}=slice([...planned.map(study=>({book:study.manual,study})),...groups.values()],4);
    const rows=entries.map(({book,count,study})=>{
      const spell=manualRules().spellOf(book),name=spell?.nom||book.name,skill=spell?.ecole||"";
      const key=skill&&Object.keys(doors).find(k=>rules.campBuildingRow(codeOf(k)).ecole===skill);
      const built=key&&rules.buildingLevel(c,codeOf(key));
      const pupil=study&&c.company.roster.find(m=>m.id===study.studentId);
      const icon=spell?.icone?"assets/"+spell.icone:"assets/hud/pictos-bas/journal.webp";
      const status=study?`<div class="reading">${pupil?renderAvatar(pupil,{variant:"compact"}):""}<span>${esc(pupil?.name||"")}<em>Inscription prévue</em></span></div>
        <button type="button" class="cap-btn" data-study-stop="${esc(study.id)}">Annuler</button>`:
        built?`<span>${fmt(count)} exemplaire${count===1?"":"s"}</span><button type="button" class="cap-btn" data-school-book="${esc(book.id)}">Apprendre à…</button>`:
        '<em>Salle non construite</em>'+button("build","Voir les plans");
      return `<article class="book"><img class="tome" src="${esc(icon)}" alt=""><div><strong>${esc(name)}</strong>
        <em>${key?schoolIcon(rules.campBuildingRow(codeOf(key)),"sigil"):""}${esc(skill)}</em></div>${status}</article>`;
    }).join("");
    return parchment("Bibliothèque","Manuels de sorts",rows||"<p>Aucun manuel dans la bibliothèque.</p>",nav);
  }
  function generalRoom(c,rules){
    const rooms=rules.trainingRooms(c),captain=rules.captainTraining(c);
    const label=r=>r.label||r.name||r.trains;
    const active=rooms.find(r=>r.code===captain);
    if(picker){
      const {entries,nav}=slice([...rooms,{code:"",label:"Taverne"}],12);
      const choices=entries.map(r=>`<button type="button" class="cap-btn" data-school-train="${esc(r.code)}"
        aria-pressed="${r.code===captain}">${esc(label(r))}</button>`).join("");
      return parchment("Salle généraliste","Où le capitaine s’entraînera-t-il demain ?",
        '<div class="train-options">'+choices+'</div>'+nav,button(school,"Retour à la salle"));
    }
    const level=rules.buildingLevel(c,school),students=campTraineesLine(c,school,level);
    return parchment("Salle généraliste","Puissance magique · Niveau "+fmt(level),`<div class="general">
      <section><img src="assets/dormitory/icones/mercenaires.webp" alt=""><strong>Aujourd’hui</strong>
        <em>${schoolStudents(c,school).length} / ${rules.buildingPlaces(c,school)} places occupées</em>
        ${students||"<p>Aucun élève dans cette salle.</p>"}</section>
      <section><img src="assets/hud/pictos-bas/combat.webp" alt=""><strong>Le capitaine</strong>
        <em>Demain · ${esc(active?label(active):"Taverne")}</em>
        <button type="button" class="cap-btn" ${captain===school?"data-school-picker":'data-school-train="magic_school"'}>${captain===school?"Changer d’entraînement":"S’entraîner ici"}</button>
      </section></div>`);
  }
  function register(c,rules){
    if(selected==="director") return people(c);
    if(selected==="books") return library(c,rules);
    if(selected==="build") return projects(c);
    if(selected===school) return generalRoom(c,rules);
    return `<section class="building-card magic-register" aria-label="Apprentissages">
      <header><strong>Apprentissages</strong>${button(studyRoom,"Retour à la salle")}</header>
      ${studyListHtml(c,studyRoom)||"<p>Aucun apprentissage en cours.</p>"}<nav hidden></nav></section>`;
  }
  function paginate(panel){
    if(!panel) return;
    const cards=Array.from(panel.querySelectorAll(".merc-tiles > *"));
    const per=4,total=Math.ceil(cards.length/per);
    page=Math.min(page,Math.max(0,total-1));
    cards.forEach((card,i)=>card.hidden=Math.floor(i/per)!==page);

    const nav=panel.querySelector("nav");
    if(total<2) return;
    nav.hidden=false;
    nav.innerHTML=`<button type="button" data-school-step="-1" aria-label="Page précédente"${page?"":" disabled"}>‹</button>
      ${page+1} / ${total}<button type="button" data-school-step="1" aria-label="Page suivante"${page+1<total?"":" disabled"}>›</button>`;
  }
  // Peindre les neuf parties sur une seule surface évite les coutures à zoom fractionnaire.
  let paper;
  function paintPaper(box){
    if(typeof Image==="undefined") return;
    if(!paper){
      paper=new Image();
      paper.onload=()=>{ if(box.classList.contains("magic-school")) paintPaper(box); };
      paper.src="assets/creation/parchemin.webp";
    }
    if(!paper.naturalWidth) return;
    for(const panel of box.querySelectorAll(".dorm-sheet")){
      const canvas=document.createElement("canvas");
      const w=panel.offsetWidth*2,h=panel.offsetHeight*2;
      if(!w||!h) continue;
      canvas.width=w;canvas.height=h;
      canvas.className="vellum";
      canvas.setAttribute("aria-hidden","true");
      const ctx=canvas.getContext("2d"),b=panel.classList.contains("magic-sheet")?136:160;
      if(!ctx) continue;
      const sx=[0,180,paper.width-180,paper.width],sy=[0,180,paper.height-180,paper.height];
      const dx=[0,b,w-b,w],dy=[0,b,h-b,h];
      for(let i=0;i<3;i++) for(let j=0;j<3;j++)
        ctx.drawImage(paper,sx[i],sy[j],sx[i+1]-sx[i],sy[j+1]-sy[j],dx[i],dy[j],dx[i+1]-dx[i],dy[j+1]-dy[j]);
      panel.prepend(canvas);
    }
  }
  function render(box,c){
    cancelPassage();
    if(selected==="director"&&directorOfSchool()) selected="";
    const rules=campaignRules(),level=rules.buildingLevel(c,school);
    if(selected==="build"&&!vacancies(c,rules).length) selected="";
    box.innerHTML=hall(c,rules,level)+sheet(c,rules,level)+(labels[selected]?register(c,rules):"");
    const aside=box.querySelector(".magic-sheet");
    if(aside) aside.inert=Boolean(labels[selected]&&selected!=="studies");
    if(selected==="studies") paginate(box.querySelector(".magic-register"));
    paintPaper(box);
  }
  function show(key){
    const previous=selected;
    lesson=null;picker=false;
    if(key==="studies"){
      if(previous!==school&&!previous.startsWith("magic_room_")) return;
      studyRoom=previous;
    }
    selected=key;page=0;renderBuildingPage();
    const focus=labels[key]&&key!=="studies"?".register-close,.plain-close":labels[key]?".magic-register [data-school]":key?".magic-sheet h2":'[data-school="'+previous+'"]';
    $("building-view").querySelector(focus)?.focus({preventScroll:true});
  }
  function navigate(key){
    if(passage) return;
    const box=$("building-view"),scene=box.querySelector(".magic-camera");
    if(selected==="studies"||!key.startsWith("magic_room_")||!campaignRules().buildingLevel(game.campaign,key)||
       !scene?.animate||window.matchMedia("(prefers-reduced-motion: reduce)").matches){
      show(key);return;
    }
    box.classList.add("magic-entering");
    const animation=scene.animate([
      {transform:"translate(0%,0%) scale(1)",opacity:1,offset:0},
      {opacity:1,offset:.55},
      {transform:approach(key),opacity:0,offset:1}
    ],{duration:620,easing:"cubic-bezier(.44,0,.7,1)",fill:"forwards"});
    passage={animation,box};
    animation.onfinish=()=>{
      if(passage?.animation!==animation) return;
      passage=null;
      box.classList.remove("magic-entering");
      if(box.querySelector(".magic-camera")===scene) show(key);
    };
  }
  function back(){
    if(passage){ cancelPassage();return true; }
    if(lesson!==null||picker){ show(selected);return true; }
    if(!selected) return false;
    show(selected==="studies"?studyRoom:"");return true;
  }
  function bind(box){
    if(!box) return;
    const turn=step=>{
      if(!box.querySelector('[data-school-step="'+step+'"]:not(:disabled)')) return;
      page+=step;
      renderBuildingPage();
    };
    box.addEventListener("click",event=>{
      const hit=event.target.closest("[data-school]"),step=event.target.closest("[data-school-step]");
      const train=event.target.closest("[data-school-train]"),book=event.target.closest("[data-school-book]");
      if(train){
        event.stopPropagation();
        picker=false;page=0;
        chooseCaptainTraining(train.dataset.schoolTrain);
        return;
      }
      if(book||event.target.closest("[data-school-picker]")){
        event.stopPropagation();
        if(book) lesson=book.dataset.schoolBook;
        else picker=true;
        page=0;
        renderBuildingPage();
        box.querySelector(".register-close,.plain-close")?.focus({preventScroll:true});
        return;
      }
      if(hit||step) event.stopPropagation();
      if(step) turn(Number(step.dataset.schoolStep));
      if(hit) navigate(hit.dataset.school);
    });
    const wheel=pageWheel(turn);
    box.addEventListener("wheel",event=>{
      if(box.querySelector("[data-school-step]")&&!event.target.closest(".steward-picks")) wheel(event);
    },{passive:false});
  }
  return {render,reset,bind,back};
})();
