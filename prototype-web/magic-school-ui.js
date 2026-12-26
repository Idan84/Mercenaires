"use strict";

// Le hall et les dix séries de portes partagent le repère du comparateur.
// Les 550 calques ont déjà reçu leur correction de perspective. Ne pas les déformer.
const magicSchoolUi=(()=>{
  const school="magic_school",dir="assets/magic-school/",tag=n=>String(n).padStart(2,"0");
  const interiors=new Map([["magic_room_life","Vie"],["magic_room_illusion","Illusion"],["magic_room_water","Eau"],["magic_room_fire","Feu"],["magic_room_lightning","Foudre"],["magic_room_summoning","Invocation"],["magic_room_necromancy","Necromancie"],["magic_room_transmutation","Transmutation"],["magic_room_telekinesis","Telekinesie"],["magic_room_staff","Baton"]]);
  function interiorUrl(code,n){
    const name=interiors.get(code);
    return name&&n?`${dir}interiors/${name}-${tag(n)}.webp`:"";
  }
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
  const labels={director:"Nommer un directeur",build:"Construction des salles",books:"Bibliothèque",studies:"Apprentissages"};
  // Le zoom n'existe que pendant le passage. Le battant visé finit au centre
  // et le fondu masque la fin du mouvement avant de changer de décor.
  function approach(code){
    const [x,y,w,h]=doors[code.slice("magic_room_".length)];
    const scale=Math.min(8,Math.max(3,1200/h,832/(x+w/2),832/(1664-x-w/2)));
    const tx=(.5-(x+w/2)/1664)*100*scale;
    const ty=(.5-(y+h/2)/936)*100*scale;
    return "translate("+tx+"%,"+ty+"%) scale("+scale+")";
  }
  let lesson=null,studyRoom="",shelf="",selected="",page=0,passage=null;
  function cancelPassage(){
    if(!passage) return;
    const {animation,box}=passage;
    passage=null;
    animation.cancel();
    box.classList.remove("magic-entering");
  }
  function reset(){ cancelPassage();lesson=null;studyRoom=shelf=selected="";page=0; }

  function hall(c,rules,level){
    const room=selected==="studies"?studyRoom:selected==="books"&&shelf?shelf:selected;
    if(room.startsWith("magic_room_")&&rules.buildingLevel(c,room)){
      const n=rules.buildingLevel(c,room),src=interiorUrl(room,n);
      return `<div class="magic-interior" data-room="${room}" data-level="${n}">${src?`<img alt="" draggable="false" src="${src}">`:""}</div>`;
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
  function menu(c,rules,generalist){
    const director=directorOfSchool();
    const manualCount=manuals(c).length;
    const vacant=vacancies(c,rules);
    // Les cartes claires des menus de parchemin (Idan, 2026-12-25 : « Cartes claires »).
    const link=(key,title,sub,icon)=>`<button type="button" class="dorm-row" data-school="${key}" aria-pressed="${selected===key}">
      <span class="dorm-row-icon"><img class="dorm-icon" alt="" src="assets/${icon}.webp"></span><span class="dorm-row-text"><b>${title}</b><small>${esc(sub)}</small></span><span class="dorm-chevron" aria-hidden="true">›</span></button>`;
    // La carte du directeur (merc-card-ui.js), sous le sous-titre de niveau.
    const post=renderDirectorCard({holder:director,title:postNoun("director","Directeur de l’École"),offer:'data-school="director"'});
    return `<nav class="magic-menu" aria-label="Gestion de l’école">
      ${post}
      ${vacant.length?link("build",vacant.some(code=>!rules.buildingWork(c,code))?"Construire une salle":"Chantiers en cours",
        "Plans et chantiers","dormitory/icones/quartier"):""}
      ${link("books","Bibliothèque",manualCount?fmt(manualCount)+(manualCount===1?" manuel de sorts":" manuels de sorts"):"Aucun manuel","hud/pictos-bas/journal")}
      ${generalist?generalist.button:""}
    </nav>`;
  }
  // Les raccourcis d'une salle d'école (Idan, 2026-12-26 : « On fait les raccourcis ») : ses apprentissages, grisés quand
  // personne n'y apprend ; « Apprendre un sort », la Bibliothèque réduite aux manuels de son école, grisé sans manuel.
  function shortcuts(c,rules,code,row){
    if(!row.ecole) return "";
    const studies=rules.spellStudy?.studiesOf(c).filter(s=>s.room===code).length||0;
    const books=manuals(c).filter(book=>manualRules().spellOf(book)?.ecole===row.ecole).length;
    return dormitoryRow({attr:'data-school="studies"',icon:null,title:"Apprentissages",chevron:true,disabled:!studies,
      sub:studies?fmt(studies)+(studies>1?" élèves":" élève"):"Personne aujourd’hui"})+
      dormitoryRow({attr:'data-school="books"',icon:"hud/pictos-bas/journal",title:"Apprendre un sort",chevron:true,disabled:!books,
      sub:books?fmt(books)+(books>1?" manuels":" manuel"):"Aucun manuel"});
  }
  function schoolIcon(row,cls){
    const icon=row.ecole?"ecole-"+row.ecole.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase():"batons";
    return `<img class="${cls}" alt="" src="assets/pictos/${icon}.webp">`;
  }
  function projects(c){
    const rules=campaignRules(),codes=vacancies(c,rules);
    const lines=codes.map(code=>{
      const row=rules.campBuildingRow(code),work=rules.buildingWork(c,code);
      const head=schoolIcon(row,"school-mark")+'<div><strong>'+esc(row.nom)+'</strong>';
      if(work)return '<article class="plan working">'+head+'<div class="price">'+DORMITORY_HOURGLASS+' Fin des travaux au jour '+work.endDay+'</div></div><em>En chantier</em></article>';
      const cost=campCost(rules.nextBuildingLevel(c,code)),lack=campLack(c,cost);
      const chip=(key,name,label)=>{
        return '<span class="dorm-cost'+(lack[key]?' is-short':'')+'"><img src="assets/hud/picto-'+name+'.webp" alt="'+label+'">'+fmt(cost[key])+'</span>';
      };
      return '<article class="plan">'+head+'<div class="price">'+chip("gold","or","Or")+chip("wood","bois","Bois")+chip("stone","pierre","Pierre")+
        '<span class="dorm-days">'+DORMITORY_HOURGLASS+cost.days+' j</span></div></div><button type="button" class="cap-btn" data-camp-build="'+code+'" aria-label="Construire · '+esc(row.nom)+'"'+(lack.any||cost.locked?' disabled':'')+'>Construire</button></article>';
    });
    return '<div class="plans-veil" data-school="" aria-hidden="true"></div><section class="dorm-sheet plans" role="dialog" aria-modal="true" aria-labelledby="plans-title">'+
      '<button class="plain-close" type="button" data-school="" aria-label="Fermer">×</button><header><h2 id="plans-title">Construction des salles</h2></header>'+
      '<div class="plans-grid">'+lines.join("")+'</div><footer>'+ (codes.some(code=>!rules.buildingWork(c,code))?slavesToggle()+'<em>Coût en or +50 % · Durée divisée par deux</em>':'Tous les chantiers sont en cours.')+
      '</footer></section>';
  }
  function offer(c,rules,code,n){
    const next=rules.nextBuildingLevel(c,code);
    // Le coût ne se coupe ni entre « 16 » et « jours », ni devant un « · » (parchemin étroit en 1366 × 768).
    const action=campBuildingAction(c,code,n,"cap-btn",interiors.has(code)).replace(/(\d) (jours?\b)/g,"$1\u00a0$2").replace(/ · /g,"\u00a0· ");
    return `<div class="magic-offer">${next&&!rules.buildingWork(c,code)?slavesToggle():""}${action}</div>`;
  }
  function sheet(c,rules,level){
    const inRoom=selected==="studies"||Boolean(selected==="books"&&shelf);
    const code=selected==="studies"?studyRoom:inRoom?shelf:selected.startsWith("magic_room_")?selected:school;
    const n=rules.buildingLevel(c,code),row=rules.campBuildingRow(code),home=!selected||Boolean(labels[selected]&&!inRoom);
    const main=code===school,title=home?"École de magie":main?"Salle généraliste":row.nom;
    const count=Object.keys(doors).filter(key=>rules.buildingLevel(c,codeOf(key))>0).length;
    // Les élèves du jour : le module des mercenaires présents (camp-buildings-ui.js), le bouton puis le parchemin à droite ;
    // la Salle généraliste est un bouton du parchemin de l'École (Idan, 2026-12-26 : « c'est juste un bouton sur l'index
    // de l'école de magie »).
    const presence=home?(level>0?presenceTraining(c,school,{button:"Salle généraliste",title:"Salle généraliste"}):null)
      :n?presenceTraining(c,code):null;
    const interior=n&&interiors.has(code);
    return `<aside class="dorm-sheet parchemin magic-sheet${interior?" magic-room-sheet":""}">
      <header>
        <p class="titre-carte" tabindex="-1">${esc(title)}</p>
        ${home?levelSubtitle(campLevelTitle(school,level),level,fmt(count)+" / "+fmt(Object.keys(doors).length)+" salles")
          :n?levelSubtitle(campLevelTitle(code,n),n):`<div class="magic-state">${campBuildingState(c,code,n)}</div>`}
      </header>
      ${home?menu(c,rules,presence):main||row.ecole?"":`<p>${esc(row.description||"")}</p>`}
      ${!home&&presence?`<nav class="magic-menu" aria-label="La salle">${presence.button}${shortcuts(c,rules,code,row)}</nav>`:""}
      ${home?campUpgradeRow(c,school,{title:"Améliorer l’école",icon:null,locked:next=>`Niveau ${fmt(next.level)}`}):
        interior&&!main?campUpgradeRow(c,code,{title:"Améliorer la salle",icon:null,
        locked:next=>`${next.requires.name} de niveau ${fmt(next.level)} requise`}):!main?offer(c,rules,code,n):""}
      ${home?"":`<button type="button" class="sheet-close" data-school="" aria-label="Retour au hall">×</button>`}
    </aside>${presence?presence.sheet:""}`;
  }

  function parchment(title,caption,content,footer="",close=""){
    return `<div class="plans-veil" data-school="${close}" aria-hidden="true"></div>
      <section class="dorm-sheet plans ledger" role="dialog" aria-modal="true" aria-labelledby="plans-title">
        <button type="button" class="plain-close" data-school="${close}" aria-label="Fermer">×</button>
        <header><h2 id="plans-title">${esc(title)}</h2><p>${esc(caption)}</p></header>
        ${content}${footer}
      </section>`;
  }
  function slice(list,size){
    const count=Math.max(1,Math.ceil(list.length/size));
    page=Math.min(page,count-1);
    const nav=campPages(page,count,'data-school-step="-1"','data-school-step="1"');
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
    // Depuis une salle : les seuls manuels de son école.
    const ecole=shelf?rules.campBuildingRow(shelf)?.ecole:"";
    const stock=manuals(c).filter(book=>!ecole||manualRules().spellOf(book)?.ecole===ecole);
    const item=stock.find(m=>String(m.id)===lesson);
    if(item) return people(c,item);
    lesson=null;
    const groups=new Map();
    for(const book of stock){
      const key=book.spellCode||book.id;
      if(!groups.has(key)) groups.set(key,{book,count:0});
      groups.get(key).count++;
    }
    const planned=rules.spellStudy?.studiesOf(c).filter(s=>s.manual&&rules.spellStudy.isPlanned(s)&&(!shelf||s.room===shelf))||[];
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
    return parchment("Bibliothèque",ecole?"Manuels de sorts : "+ecole:"Manuels de sorts",rows||"<p>Aucun manuel dans la bibliothèque.</p>",nav,shelf);
  }
  function register(c,rules){
    if(selected==="director") return people(c);
    if(selected==="books") return library(c,rules);
    if(selected==="build") return projects(c);
    return `<section class="building-card magic-register" aria-label="Apprentissages">
      <header><strong>Apprentissages</strong>${button(studyRoom,"Retour à la salle")}</header>
      ${studyListHtml(c,studyRoom)||"<p>Aucun apprentissage en cours.</p>"}<div class="study-pages"></div></section>`;
  }
  function paginate(panel){
    if(!panel) return;
    const cards=Array.from(panel.querySelectorAll(".merc-tiles > *"));
    const per=4,total=Math.ceil(cards.length/per);
    page=Math.min(page,Math.max(0,total-1));
    cards.forEach((card,i)=>card.hidden=Math.floor(i/per)!==page);

    panel.querySelector(".study-pages").innerHTML=campPages(page,total,'data-school-step="-1"','data-school-step="1"');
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
    lesson=null;
    if(key==="studies"){
      if(previous!==school&&!previous.startsWith("magic_room_")) return;
      studyRoom=previous;
    }
    if(key!=="books") shelf="";
    else if(previous!=="books") shelf=previous.startsWith("magic_room_")?previous:"";
    selected=key;page=0;presenceReset();renderBuildingPage();
    const focus=labels[key]&&key!=="studies"?".register-close,.plain-close":labels[key]?".magic-register [data-school]":key?".magic-sheet .titre-carte":'[data-school="'+previous+'"]';
    $("building-view").querySelector(focus)?.focus({preventScroll:true});
  }
  function navigate(key){
    if(passage) return;
    const box=$("building-view"),scene=box.querySelector(".magic-camera");
    if(selected==="studies"||!key.startsWith("magic_room_")||!campaignRules().buildingLevel(game.campaign,key)||
       !scene?.animate||window.matchMedia("(prefers-reduced-motion: reduce)").matches){
      show(key);return;
    }
    // Lancer le chargement du seul fond choisi pendant le zoom sur la porte.
    const src=interiorUrl(key,campaignRules().buildingLevel(game.campaign,key));
    if(src&&typeof Image!=="undefined") new Image().src=src;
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
    if(lesson!==null){ show(selected);return true; }
    if(!selected) return false;
    show(selected==="studies"?studyRoom:selected==="books"?shelf:"");return true;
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
      const train=event.target.closest("[data-captain-train]"),book=event.target.closest("[data-school-book]");
      if(train){
        event.stopPropagation();
        page=0;
        chooseCaptainTraining(train.dataset.captainTrain);
        return;
      }
      if(book){
        event.stopPropagation();
        lesson=book.dataset.schoolBook;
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
