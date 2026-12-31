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
  const labels={director:"Nommer un directeur",build:"Construction des salles",books:"Bibliothèque"};
  // Le zoom n'existe que pendant le passage. Le battant visé finit au centre
  // et le fondu masque la fin du mouvement avant de changer de décor.
  function approach(code){
    const [x,y,w,h]=doors[code.slice("magic_room_".length)];
    const scale=Math.min(8,Math.max(3,1200/h,832/(x+w/2),832/(1664-x-w/2)));
    const tx=(.5-(x+w/2)/1664)*100*scale;
    const ty=(.5-(y+h/2)/936)*100*scale;
    return "translate("+tx+"%,"+ty+"%) scale("+scale+")";
  }
  let lesson=null,shelf="",pupil="",selected="",page=0,passage=null;
  // Le hall replié (Idan, 2026-12-26 : « un bouton rétractable : à l'ouverture, on a à un bandeau à gauche avec marqué sur
  // le côté Ecole de Magie. Au clic, il s'ouvre et met le bandeau actuel ») : replié à l'arrivée dans l'École, on voit tout
  // le hall et ses dix portes ; ouvert, il le reste pendant la visite (les salles, puis le retour au hall) ; sa languette
  // « ‹ » ou Échap le replient.
  let folded=true,unfolding=false;
  function cancelPassage(){
    if(!passage) return;
    const {animation,box}=passage;
    passage=null;
    animation.cancel();
    box.classList.remove("magic-entering");
  }
  function reset(){ cancelPassage();lesson=null;shelf=pupil=selected="";page=0;folded=true; }
  function band(){
    return `<button type="button" class="magic-band" data-school-unfold aria-expanded="false" aria-label="Ouvrir le parchemin de l’École de magie">
      <span class="titre-carte">École de magie</span></button>`;
  }
  function foldSheet(box){
    presenceReset();
    const done=()=>{ folded=true;renderBuildingPage();box?.querySelector?.(".magic-band")?.focus?.({preventScroll:true}); };
    const aside=box?.querySelector?.(".magic-sheet"),calme=typeof window!=="undefined"&&window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if(!aside?.classList||calme){ done();return; }
    aside.classList.add("is-folding");
    setTimeout(done,200);
  }

  function hall(c,rules,level){
    const room=selected==="books"&&shelf?shelf:selected;
    if(room.startsWith("magic_room_")&&rules.buildingLevel(c,room)){
      const n=rules.buildingLevel(c,room),src=interiorUrl(room,n);
      return `<div class="magic-interior" data-room="${room}" data-level="${n}">${src?`<img alt="" draggable="false" src="${src}">`:""}</div>`;
    }
    const layers=art.map(([key,name,...bounds])=>{
      const n=rules.buildingLevel(c,codeOf(key));
      if(!n||n>level) return "";
      return `<img alt="" draggable="false" style="${rect(bounds)}" src="${dir}${name}-${tag(n)}-E${tag(level)}.webp">`;
    }).join("");
    // Une salle pas encore construite ne se clique pas : on la bâtit par « Construire une salle » (Idan, 2026-12-27 : « On
    // vire le clic possible sur les salles non construites. On a le bouton construction »).
    const hits=labels[selected]?"":Object.entries(doors).map(([key,bounds])=>{
      const code=codeOf(key),row=rules.campBuildingRow(code),n=rules.buildingLevel(c,code);
      if(!n) return "";
      const text=row.nom+" · Niveau "+fmt(n);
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
  // Professeur (doc 12) : seulement pour apprendre un sort, pas pour le perfectionner. Les élèves de la salle, et pour
  // chacun ceux qui connaissent son sort (l'élève excepté).
  function learners(c,code){
    return (campaignRules().spellStudy?.studiesOf(c)||[]).filter(s=>s.room===code&&s.kind!=="perfect");
  }
  function knowers(c,study){
    return c.company.roster.filter(t=>t.id!==study.studentId&&(t.spells||[]).some(s=>s.code===study.spellCode));
  }
  function memberName(c,id){ return c.company.roster.find(m=>m.id===id)?.name||""; }
  function teachButton(c,code){
    const list=learners(c,code),open=list.filter(s=>s.teacherId==null&&knowers(c,s).length),taught=list.filter(s=>s.teacherId!=null);
    const sub=!list.length?"Aucun élève":open.length?fmt(open.length)+(open.length>1?" élèves sans professeur":" élève sans professeur")
      :taught.length===1?"Professeur : "+memberName(c,taught[0].teacherId):taught.length?fmt(taught.length)+" professeurs"
      :list.length>1?"Personne ne connaît ces sorts":"Personne ne connaît ce sort";
    const key="teach:"+code;
    // L'icône du professeur (Idan84/Mercenaires#1103), sans flèche.
    return dormitoryRow({attr:`data-presence-open="${key}" aria-pressed="${campPresence.open===key}"`,icon:"professeur",title:"Assigner un professeur",chevron:true,
      disabled:!open.length&&!taught.length,sub});
  }
  // Le parchemin de droite, celui des mercenaires présents (camp-buildings-ui.js, presenceSheet ; Idan, 2026-12-26 : « je te
  // laisse faire un design propre et cohérent avec ce qu'on a déjà ») : ses cartes, sa croix, ses pages. L'élève, s'il y en
  // a plusieurs, puis ceux qui connaissent son sort, le capitaine d'abord, puis du meilleur en Transmission du savoir au
  // moins bon ; son professeur, s'il en a un, à libérer. Les deux lignes : la règle du doc 12.
  function teachSheet(c,code){
    const key="teach:"+code;
    if(campPresence.open!==key){ pupil="";return ""; }
    const list=learners(c,code),study=list.find(s=>s.id===pupil)||(list.length===1?list[0]:null);
    const member=id=>c.company.roster.find(m=>m.id===id),captain=c.company.captainId;
    const transmission=m=>Math.round(Number(m.skills?.camp?.["Transmission du savoir"])||0);
    const rule="Le professeur doit connaître le sort ; il enseigne dès le lendemain, jusqu’à la fin.";
    const title="Assigner un professeur";
    if(!study){
      const cards=list.map(s=>{
        const m=member(s.studentId);
        return m?registerEntry(m,"data-pupil-id","",s.spellName,s.teacherId!=null?"Professeur : "+memberName(c,s.teacherId):"Sans professeur",
          false,false,`data-teach-study="${esc(s.id)}"`):"";
      }).filter(Boolean);
      return presenceSheet(key,{title,text:rule,cards,empty:"Aucun élève dans cette salle."});
    }
    const student=member(study.studentId),text=(student?student.name+" apprend "+study.spellName+". ":"")+rule;
    const close=list.length>1?'data-teach-study=""':"data-presence-close";
    if(study.teacherId!=null){
      const t=member(study.teacherId);
      const cards=t?[registerEntry(t,"data-teacher-id","Libérer","Professeur"+(study.teacherStarted===false?" dès demain":""),
        "Transmission "+fmt(transmission(t)),false,false,`data-study-release="${esc(study.id)}"`)]:[];
      return presenceSheet(key,{title,text,cards,close});
    }
    const st=campaignRules().spellStudy;
    const cards=knowers(c,study).sort((a,b)=>(b.id===captain)-(a.id===captain)||transmission(b)-transmission(a)).map(t=>{
      const check=st.canTeach(c,study,t);
      return registerEntry(t,"data-teacher-id",t.id===captain?"Enseigner":"Proposer",check.ok?"":check.reason,
        "Transmission "+fmt(transmission(t)),!check.ok,false,`data-study-teacher="${esc(study.id)}"`);
    });
    return presenceSheet(key,{title,text,cards,empty:"Personne ne connaît ce sort.",close});
  }
  function schoolIcon(row,cls){
    const icon=row.ecole?"ecole-"+row.ecole.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase():"batons";
    return `<img class="${cls}" alt="" src="assets/pictos/${icon}.webp">`;
  }
  // La fenêtre « Construction des salles » (camp-buildings-ui.js), chaque salle en vignette à son dernier niveau.
  function projects(c){
    return campPlansWindow(c,vacancies(c,campaignRules()),{close:'data-school=""',parent:school,
      vignette:row=>interiorUrl(row.code,Number(row.niveaux)||10)});
  }
  function offer(c,rules,code,n){
    const next=rules.nextBuildingLevel(c,code);
    // Le coût ne se coupe ni entre « 16 » et « jours », ni devant un « · » (parchemin étroit en 1366 × 768).
    const action=campBuildingAction(c,code,n,"cap-btn",interiors.has(code)).replace(/(\d) (jours?\b)/g,"$1\u00a0$2").replace(/ · /g,"\u00a0· ");
    return `<div class="magic-offer">${next&&!rules.buildingWork(c,code)?slavesToggle():""}${action}</div>`;
  }
  // Le parchemin du hall et des salles : le template (parchemin-ui.js, pages « ecole » et « salle_ecole » de
  // parchemins.json). L'écran donne la salle montrée, le hall (home) et son repli (fold) ; les classes d'état : la salle
  // qui a son décor (magic-room-sheet), le hall replié ou en train de se déplier.
  function sheet(c,rules){
    const inRoom=Boolean(selected==="books"&&shelf);
    const code=inRoom?shelf:selected.startsWith("magic_room_")?selected:school;
    const n=rules.buildingLevel(c,code),home=!selected||Boolean(labels[selected]&&!inRoom);
    // Replié : le parchemin est là, caché, et le bandeau prend sa hauteur exacte ; il se déplie depuis lui.
    const fold=home&&folded&&!labels[selected];
    const classes=[n&&interiors.has(code)?"magic-room-sheet":"",fold?"is-folded":home&&unfolding?"is-unfolding":""].filter(Boolean).join(" ");
    return parcheminUi.render(parcheminUi.pageOf(code),{c,code,home,fold,classes});
  }
  // Les briques de l'École (parchemin-ui.js, doc 23).
  // Le bandeau replié du hall, ou la flèche qui le replie (Idan, 2026-12-26 : « un bouton retractable »).
  parcheminUi.brique("repli",({home,fold})=>fold?band():home?'<button type="button" class="magic-fold" data-school-fold aria-label="Replier le parchemin">‹</button>':"");
  // Le sous-titre d'une salle : son niveau ; pas encore bâtie, ce qu'elle travaille et son état.
  parcheminUi.brique("sous_titre_salle_ecole",({c,code,level})=>level?levelSubtitle(campLevelTitle(code,level),level)
    :`<div class="magic-state">${campBuildingState(c,code,level)}</div>`);
  // La carte du directeur (merc-card-ui.js) ; vacant, « Nommer un directeur » ouvre le registre.
  parcheminUi.brique("directeur",()=>renderDirectorCard({holder:directorOfSchool(),title:postNoun("director",directorOfSchool()),offer:'data-school="director"'}));
  // Les cartes claires des menus de parchemin (Idan, 2026-12-25 : « Cartes claires »).
  const link=(key,title,sub,icon)=>`<button type="button" class="dorm-row" data-school="${key}" aria-pressed="${selected===key}">
      <span class="dorm-row-icon"><img class="dorm-icon" alt="" src="assets/${icon}.webp"></span><span class="dorm-row-text"><b>${title}</b><small>${esc(sub)}</small></span><span class="dorm-chevron" aria-hidden="true">›</span></button>`;
  // « Construire une salle », tant qu'il en reste à bâtir ; la fenêtre Construction des salles s'ouvre en registre.
  parcheminUi.brique("construire_salle_ecole",({c})=>{
    if(!vacancies(c,campaignRules()).length) return "";
    const {title,sub}=campPlansLabel(c,school);
    return link("build",title,sub,"dormitory/icones/quartier");
  });
  // La Bibliothèque : ses manuels de sorts.
  parcheminUi.brique("bibliotheque",({c})=>{
    const count=manuals(c).length;
    return link("books","Bibliothèque",count?fmt(count)+(count===1?" manuel de sorts":" manuels de sorts"):"Aucun manuel","hud/pictos-bas/journal");
  });
  // Les raccourcis d'une salle d'école bâtie (Idan, 2026-12-26 : « On fait les raccourcis ») : « Apprendre un sort »,
  // la Bibliothèque réduite aux manuels de son école, grisé sans manuel ; « Assigner un professeur » (« Le bouton
  // apprentissage n'est pas clair ») et son parchemin à droite, grisé quand personne ne peut enseigner.
  parcheminUi.brique("apprendre_sort",({c,row,level})=>{
    if(!level||!row.ecole) return "";
    const books=manuals(c).filter(book=>manualRules().spellOf(book)?.ecole===row.ecole).length;
    return dormitoryRow({attr:'data-school="books"',icon:"hud/pictos-bas/journal",title:"Apprendre un sort",chevron:true,disabled:!books,
      sub:books?fmt(books)+(books>1?" manuels":" manuel"):"Aucun manuel"});
  });
  parcheminUi.brique("assigner_professeur",({c,code,row,level})=>!level||!row.ecole?"":{html:teachButton(c,code),panneau:teachSheet(c,code)});
  // L'amélioration d'une salle qui a son décor (la brique « Améliorer ») ; sinon le bouton du prochain niveau.
  parcheminUi.brique("offre_salle_ecole",({c,code,level})=>level&&interiors.has(code)?campUpgradeRow(c,code):offer(c,campaignRules(),code,level));

  function parchment(title,caption,content,footer="",close=""){
    return `<div class="plans-veil" data-school="${close}" aria-hidden="true"></div>
      <section class="dorm-sheet plans ledger" role="dialog" aria-modal="true" aria-labelledby="plans-title">
        <button type="button" class="plain-close croix" data-school="${close}" aria-label="Fermer">×</button>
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
    // Nommer un directeur : le filtre « Disponibles » (merc-card-ui.js) ; apprendre un sort n'est pas un rôle.
    if(!item) rolePick.repaints.set("director",()=>{ page=0;renderBuildingPage(); });
    const list=item?[...c.company.roster].sort((a,b)=>score(b)-score(a)):rolePickList(c,schoolPostCandidates(c));
    const {entries,count,current}=dispensaryUi.pageOf(list,page);
    page=current;
    const title=item?"Apprendre « "+(spell?.nom||item.name)+" »":"Nommer un directeur";
    const caption=item?"Par niveau décroissant en "+skill:"Par niveau décroissant dans la meilleure école de magie";
    const content=entries.map(m=>{
      if(!item){
        const arriving=!schoolDirectorRules().canOffer(c,m).ok;
        return dispensaryUi.registerEntry(m,"data-director-offer",arriving?MercenairesRecruitDialogue.availableTomorrow:"Nommer",rolePickName(c,m),directorSchoolText(m),arriving);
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
      close:item?'data-school="books"':'data-school=""',prev:'data-school-step="-1"',next:'data-school-step="1"',filter:item?false:"director"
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
    return "";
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
      // Le bord du parchemin commun (commun.css, --parchemin-bord), deux fois plus grand sur la toile (dessinée en ×2).
      const ctx=canvas.getContext("2d"),b=2*(parseFloat(getComputedStyle(panel).getPropertyValue("--parchemin-bord"))||80);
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
    box.innerHTML=hall(c,rules,level)+sheet(c,rules)+(labels[selected]?register(c,rules):"");
    const aside=box.querySelector(".magic-sheet");
    if(aside) aside.inert=Boolean(labels[selected]);
    paintPaper(box);
  }
  function show(key){
    const previous=selected;
    lesson=null;
    if(key!=="books") shelf="";
    else if(previous!=="books") shelf=previous.startsWith("magic_room_")?previous:"";
    pupil="";
    selected=key;page=0;presenceReset();renderBuildingPage();
    const focus=labels[key]?".croix":key?".magic-sheet .titre-carte":'[data-school="'+previous+'"]';
    $("building-view").querySelector(focus)?.focus({preventScroll:true});
  }
  function navigate(key){
    if(passage) return;
    const box=$("building-view"),scene=box.querySelector(".magic-camera");
    if(!key.startsWith("magic_room_")||!campaignRules().buildingLevel(game.campaign,key)||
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
    if(!selected){
      if(folded) return false;
      foldSheet($("building-view"));return true;
    }
    show(selected==="books"?shelf:"");return true;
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
      const choice=event.target.closest("[data-teach-study]");
      if(event.target.closest("[data-school-unfold]")){
        event.stopPropagation();
        folded=false;unfolding=true;
        renderBuildingPage();
        unfolding=false;
        box.querySelector(".magic-sheet .titre-carte")?.focus({preventScroll:true});
        return;
      }
      if(event.target.closest("[data-school-fold]")){
        event.stopPropagation();
        foldSheet(box);
        return;
      }
      if(choice){
        event.stopPropagation();
        pupil=choice.dataset.teachStudy;campPresence.page=0;
        renderBuildingPage();
        return;
      }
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
        box.querySelector(".croix")?.focus({preventScroll:true});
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
  // Le menu du lieu, en bas à droite (screen-ui.js, hudPlaceOf ; Idan, 2026-12-26) : le hall, puis les salles construites,
  // dans l'ordre des données ; il remplace la croix en haut des salles.
  function places(c){
    if(!c) return [];
    const rules=campaignRules(),codes=(rules.campBuildingCodes?.()||Object.keys(doors).map(codeOf)).filter(code=>interiors.has(code));
    return [{key:"hall",label:"Le hall"},...codes.filter(code=>rules.buildingLevel(c,code)>0).map(code=>({key:code,label:rules.campBuildingRow(code).nom}))];
  }
  function go(key){ presenceReset();navigate(key==="hall"?"":key); }
  return {render,reset,bind,back,places,go};
})();
