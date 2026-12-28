"use strict";

// Le Mémorial (Idan, 2026-11-09), interface. Dans Ma Compagnie, sous le Dortoir : la carte du Mémorial, là dès le début
// (« Le batiment ne se monte pas »), et « Aller au Mémorial ». L'écran : les portraits de tous ceux qui sont morts dans la
// compagnie, du plus récent au plus ancien ; un clic : l'avatar complet, la date de sa mort, la cause (un peu drôle), son
// épitaphe et son historique. Règles : game-core/memorial.js ; textes : data/reference/memorial.json.
function memorialRules(){ return game.campaign&&typeof campaignRules==="function"?campaignRules().memorialRules||null:null; }
function memorialCopy(){ return game.referenceData?.memorial?.panel||{}; }
const memorialFemale=p=>String(p?.sex||"").trim().toLowerCase().startsWith("f");
const memorialFill=(text,vars={},female=false)=>MercenairesRecruitDialogue.fill(String(text||""),vars,female);

function memorialCountText(n){
  const copy=memorialCopy();
  return n>1?memorialFill(copy.count_many,{n:fmt(n)}):n===1?copy.count_one||"":copy.count_zero||"";
}

// Une Veilleuse par culture du capitaine. La chapelle reste derrière en cas d'erreur réseau.
const MEMORIAL_CULTURES=new Set([
  "elfes-des-grandes-cites","elfes-noirs","elfes-sylvains",
  "gnomes-des-cavernes","gnomes-des-forets","gnomes-des-villes",
  "caravanes-de-ferrailleurs","gobelins-des-cavernes","gobelins-des-villes",
  "explorateurs","halflings-des-cites-humaines","halflings-des-villages-isoles",
  "clans-des-grandes-steppes","tribus-des-forets-anciennes","tribus-nordiques",
  "cites-libres","empire-de-la-nuit-blanche","royaumes-du-soleil-levant","terres-des-deux-fleuves",
  "tribus-de-la-jungle","nains-des-montagnes","nains-du-chaos",
  "nains-esclaves","ogres-des-cites-humaines","ogres-des-montagnes",
  "ogres-des-steppes","orcs-des-steppes","orcs-des-villes",
  "orcs-noirs","reptiliens-des-cites-temples","reptiliens-des-marecages",
  "reptiliens-des-villes"
]);
function memorialBackdrop(culture){
  const key=pictoSlug(culture);
  return MEMORIAL_CULTURES.has(key)?`url("assets/memorial/${key}.webp")`:"none";
}

const MEMORIAL_SIZE=10;
const memorialState={page:0,history:false,volet:null,choix:{}};
function memorialSelect(id){
  game.memorialOpen=id;
  Object.assign(memorialState,{history:false,volet:null,choix:{}});
}
// Entrée depuis le Château ou un bouton [data-open-camp-scene="memorial"].
function enterMemorial(){
  memorialState.page=0;
  memorialSelect(null);
  renderMemorial();
}
function memorialBack(){
  if(memorialState.volet) memorialState.volet=null;
  else if(memorialState.history) memorialState.history=false;
  else if(game.memorialOpen!=null) memorialSelect(null);
  else return openCampScene("home");
  renderMemorial();
}

function memorialTrainingText(c){
  const room=(campaignRules().trainingRooms?.(c)||[]).find(r=>r.code==="memorial");
  if(!room) return "";
  const students=typeof schoolStudents==="function"?schoolStudents(c,room.code):[];
  const title=typeof schoolStudentsTitle==="function"?schoolStudentsTitle(c,students):"";
  // Sans le niveau de la salle (Idan, 2026-12-27 : « On vire niveau et le chiffre »).
  return `<div class="mm-course" data-bulle="${esc(title)}">
    <img alt="" src="assets/pictos/ecole-necromancie.webp"><strong>${esc(room.trains)}</strong>
    <b>${fmt(students.length)} / ${fmt(room.places)}</b>
    ${room.places>1?"places occupées":"place occupée"}</div>`;
}

const memorialCross='<img alt="" class="mm-cross" src="assets/kit/ornements/ornement-croix.webp">';
function memorialTurn(step,label,disabled){
  const side=step<0?"gauche":"droite";
  return `<button type="button" class="mm-turn" data-memorial-step="${step}" aria-label="${label}" ${disabled?"disabled":""}>
    <img class="mm-arrow" alt="" src="assets/kit/fleches/${side}.webp"></button>`;
}

function memorialDate(day){
  try{
    const d=campaignCalendarDate(day,game.referenceData);
    return d.short;
  }catch{ return historyDate(day); }
}

function memorialPortraitHtml(entry){
  const profile=entry.profile||{name:entry.name};
  return `<button type="button" class="memorial-portrait" data-memorial-open="${esc(entry.id)}" data-bulle="${esc(entry.name)} · ${esc(historyDate(entry.day))}">
    <span class="mm-pic">${renderAvatar(profile,{variant:"card",kind:"portrait"})}</span>
    <span class="mm-name">${esc(entry.name)}</span><span class="mm-date">${esc(memorialDate(entry.day))}</span>
  </button>`;
}

function memorialGallery(list,c){
  const copy=memorialCopy(),pages=Math.ceil(list.length/MEMORIAL_SIZE),page=memorialState.page;
  const training=memorialTrainingText(c);
  const start=page*MEMORIAL_SIZE;
  const portraits=list.slice(start,start+MEMORIAL_SIZE).map(memorialPortraitHtml).join("");
  return `<div class="mm-center ${list.length?"":"mm-vacant"}">
    <div class="mm-head"><div class="mm-cap">${esc(copy.eyebrow)}</div><h2>${esc(copy.title)}</h2></div>
    ${list.length?`<div class="mm-num" data-bulle="${esc(copy.intro)}">${esc(memorialCountText(list.length))}</div>
    <div class="mm-grid">${portraits}</div>
    <div class="mm-page"><span class="mm-rule"></span>
      ${pages>1?memorialTurn(-1,"Page précédente",!page)+(page+1)+" / "+pages+memorialTurn(1,"Page suivante",page===pages-1):""}
      <span class="mm-rule"></span></div>${training}`:`${memorialCross}<p>${esc(copy.empty)}</p>`}
  </div>`;
}

function memorialDetailHtml(entry){
  const copy=memorialCopy(),profile=entry.profile||{name:entry.name};
  const female=memorialFemale(profile),text=memorialRules().describe(entry);
  const days=MercenairesHistory.daysInCompany(profile,entry.day);
  const people=[profile.people,profile.culture].filter(Boolean).join(" · ");
  return `<div class="mm-painting">${renderAvatar(profile,{variant:"detail",kind:"full"})}</div>
    <div class="mm-right">
      <h2>${esc(entry.name)}</h2>
      ${people?`<p class="mm-people">${esc(people)}</p>`:""}${memorialCross}
      <p class="mm-died" data-bulle="${esc(historyDate(entry.day))}">${esc(memorialFill(copy.died,{date:memorialDate(entry.day)},female))}</p>
      <p class="mm-days">${esc(memorialFill(copy.days,{jours:historyPlural(days,"jour","jours")},female))}</p>
      <h3 class="mm-label">${esc(copy.cause)}</h3>
      <p class="mm-cause">${esc(text.cause)}</p>
      ${text.detail?`<p class="mm-weapon">${esc(text.detail)}</p>`:""}
      ${text.epitaph?`<h3 class="mm-label">${esc(copy.epitaph)}</h3><blockquote>${esc(text.epitaph)}</blockquote>`:""}
      <button type="button" class="mm-link cap-btn" data-memorial-history>${esc(copy.history)}</button>
    </div>`;
}

function memorialBook(entry,index,total){
  const history=memorialState.history;
  const title=history?entry.name:memorialCopy().name;
  const subtitle=history?`Au jour de sa mort · ${historyDate(entry.day)}`:`Portrait ${index+1} sur ${total}`;
  return `<div class="mm-bookhead"><div class="mm-cap">${esc(title)}</div></div>
    <article class="mm-book">${history?"":memorialDetailHtml(entry)}</article>
    <div class="mm-bfoot">${memorialTurn(-1,"Portrait précédent",index===0)}${esc(subtitle)}${memorialTurn(1,"Portrait suivant",index===total-1)}</div>`;
}

// Les mêmes rendus que sur la fiche, avec une pagination indépendante des vivants.
function memorialHistory(book,entry){
  const c=entry.profile||{name:entry.name},ref=game.referenceData;
  const {choix,volet}=memorialState;
  const vue={
    ...ficheBio(c,{day:entry.day,choix,volet}),
    culture:c.culture,alignement:c.alignment,de_prenom:FICHE_VIEW.ficheDe(c.firstName||entry.name),
    couleur_culture:ref.cultureColors?.rows?.find(r=>r.nom===c.culture)?.couleur,
    cuir_clair:ref.cultureKits?.rows?.find(r=>r.culture===c.culture)?.fiche?.nom==="or"
  };
  const ids=volet?["bio","volet-journal"]:["bio","h-journal"];
  const pages=ids.map(id=>ficheData().blocs.find(b=>b.id===id));
  for(const block of pages){
    const host=document.createElement("div"),journal=block.id==="volet-journal";
    host.className="mm-sheet";
    const scale=book.clientHeight/block.h;
    const left=block.id==="bio"?0:pages[0].w*book.clientHeight/pages[0].h;
    const width=journal?(book.clientWidth-left)/scale:block.w;
    host.style.cssText=`left:${left}px;width:${width}px;height:${block.h}px;transform:scale(${scale})`;
    book.append(host);
    const root=fichePeindreBloc(host,{...block,w:width},vue);
    if(!root) continue;
    // Les anciens portraits ne contiennent pas de biographie. Conserver les compteurs
    // du Mémorial absents du bandeau, notamment les jours aux postes du camp.
    if(block.id==="bio"){
      const register=ref.characterSheetCopy?.history?.register?.counters||[];
      const stats=historyCounters(c,{day:entry.day}).filter(k=>vue.histoire.recrue||!register.some(r=>r.key===k.key));
      const origin=root.querySelector(".origine");
      if(origin&&stats.length){
        const table=document.createElement("div");
        table.style.cssText="font:500 30px/1.26 var(--police-texte);margin:14px 0;color:var(--brun)";
        table.innerHTML=stats.map(k=>`<p style="border-bottom:1px solid #73421c55"><strong style="float:right">${fmt(k.value)}</strong>${esc(k.label)}</p>`).join("");
        origin.after(table);
      }
    }
    ficheSerreImages(root);
    ficheSerre(root);
    ficheRaccourcit(root);
    document.fonts?.ready.then(()=>{if(host.isConnected){ficheSerre(root);ficheRaccourcit(root);}});
    ficheFeuilleter(root,block.id);
    root.addEventListener("click",event=>{
      // Le volet ouvert : un clic sur l'autre page le ferme, sans croix (Idan, 2026-12-27 : « Dans le mémorial aussi »).
      if(memorialState.volet&&!journal){ memorialState.volet=null; renderMemorial(); return; }
      const button=event.target.closest(".journal,.suite");
      if(!button||button.classList.contains("suite--off")) return;
      if(button.classList.contains("journal")){memorialState.volet="journal"; choix.journal=0;}
      else{
        const key=journal?"journal":"faits";
        choix[key]=(choix[key]||0)+(button.classList.contains("suite--prec")?-1:1);
      }
      renderMemorial();
    });
  }
}

function renderMemorial(){
  const box=$("memorial-view");
  if(!box||document.body.dataset.campScene!=="memorial") return;
  const c=game.campaign,rules=memorialRules();
  if(!c||!rules){box.innerHTML="";return;}
  const list=[...rules.entries(c)].reverse();
  const index=game.memorialOpen==null?-1:list.findIndex(e=>String(e.id)===String(game.memorialOpen));
  const open=list[index];
  if(!open) memorialSelect(null);
  const last=Math.max(0,Math.ceil(list.length/MEMORIAL_SIZE)-1);
  memorialState.page=open?Math.floor(index/MEMORIAL_SIZE):Math.max(0,Math.min(last,memorialState.page));
  const back=memorialState.volet?"Historique":memorialState.history?"Hommage":open?"Portraits":"Château";
  const captain=c.company.roster?.find(m=>m.id===c.company.captainId)||game.captain;
  box.style.setProperty("--veilleuse",memorialBackdrop(captain?.culture));
  box.innerHTML=`<div class="mm-canvas">
    <button type="button" class="mm-back cap-btn" data-memorial-close><img alt="" src="assets/kit/fleches/gauche.webp">${back}</button>
    ${open?memorialBook(open,index,list.length):memorialGallery(list,c)}
  </div>`;
  if(open&&memorialState.history) memorialHistory(box.querySelector(".mm-book"),open);
  const right=box.querySelector(".mm-right");
  if(right){
    const adjust=()=>{
      if(!right.isConnected) return;
      right.style.transform="";
      const scale=Math.min(1,694/right.offsetHeight);
      right.style.transform=`scale(${scale})`;
    };
    adjust();
    document.fonts?.ready.then(adjust);
  }
}

function memorialStep(step){
  if(game.memorialOpen==null) memorialState.page+=step;
  else{
    const list=memorialRules().entries(game.campaign);
    const index=list.findIndex(e=>String(e.id)===String(game.memorialOpen));
    if(index<0) return;
    const next=list[index-step];
    if(!next) return;
    const history=memorialState.history;
    memorialSelect(next.id);
    memorialState.history=history;
  }
  renderMemorial();
}

function initializeMemorial(){
  const box=$("memorial-view");
  if(!box) return;
  box.addEventListener("click",event=>{
    // Le volet du journal ouvert : un clic hors du livre le ferme aussi (dans le livre, chaque page s'en charge).
    if(memorialState.volet&&!event.composedPath().some(n=>n.classList?.contains("mm-sheet"))){
      memorialState.volet=null; renderMemorial(); return;
    }
    const button=event.target.closest("button");
    if(!button||button.disabled) return;
    const data=button.dataset;
    if(data.memorialClose!=null) return memorialBack();
    if(data.memorialStep) return memorialStep(Number(data.memorialStep));
    if(data.memorialOpen!=null) memorialSelect(data.memorialOpen);
    else if(data.memorialHistory!=null) memorialState.history=true;
    else return;
    renderMemorial();
  });
  let lastWheel=-Infinity;
  box.addEventListener("wheel",event=>{
    if(event.ctrlKey||!event.deltaY||memorialState.history) return;
    event.preventDefault();
    if(event.timeStamp-lastWheel<180) return;
    lastWheel=event.timeStamp;
    box.querySelector(`[data-memorial-step="${Math.sign(event.deltaY)}"]:not(:disabled)`)?.click();
  },{passive:false});
  document.addEventListener("keydown",event=>{
    if(!["ArrowLeft","ArrowRight"].includes(event.key)||event.defaultPrevented||event.altKey||event.metaKey||event.ctrlKey) return;
    if(document.body.dataset.screen!=="camp"||document.body.dataset.campScene!=="memorial"||document.querySelector("dialog[open],#game-pause:not(.hidden)")) return;
    event.preventDefault();
    box.querySelector(`[data-memorial-step="${event.key==="ArrowLeft"?-1:1}"]:not(:disabled)`)?.click();
  });
}

if(typeof document!=="undefined") initializeMemorial();
