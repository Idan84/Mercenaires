"use strict";

// La fabrication dans les ateliers de métier (Idan, 2026-12-31 : « le craft par destruction d'objets » ; « Oui,
// l'écran » ; pré-maquette). Règles : game-core/lumber.js (craftChoices, planCraft, cancelCraft) ; textes :
// craft-dialogue.json, fabrication (le {chez} de l'atelier rempli par lumber-ui.js, campWorkCopy).
// - Sur le parchemin de l'atelier (parchemins.json, atelier_metier), la brique « fabriquer » : le bouton « Fabriquer »
//   (ce qui est prévu pour demain) et son panneau à droite, le module des mercenaires présents (camp-buildings-ui.js).
// - Le panneau : les artisans de l'atelier (on choisit qui fabrique : « si on a plusieurs forgerons ») ; un clic sur
//   l'un d'eux ouvre sa file (Idan, 2026-12-31 : « il faut qu'on puisse lui donner du travail d'avance sur plusieurs
//   jours ») : ses fabrications dans l'ordre (« Demain », « Après-demain », « Dans 3 jours »…), chacune avec ses cinq
//   objets et « Annuler » (« Rien de prévu » sans file) ; « Ajouter » en compose une nouvelle : les cinq cases de
//   la recette, puis les objets du stock qu'il accepte (la matière reste cachée : rien d'autre n'y paraît), rangés
//   comme à l'Intendance ; dès le premier objet choisi, ceux d'un autre tier se grisent (le mot n'est jamais écrit).
//   Le bouton rouge « Fabriquer » la met au bout de sa file.
// - « Ajouter un emplacement » (Idan, 2026-12-31 : « On veut pouvoir lui ajouter un emplacement de gemmes ») : un objet
//   de sa matière à choisir, sa chance et son coût ; le bouton rouge le met au bout de sa file (lumber.js, planSocket).
// - Chez l'Enchanteur (Idan, 2027-01-01 : « On peut leur demander de dupliquer un manuel de sort »), sans matière :
//   « Copier » à la place de « Fabriquer » (textes : craft-dialogue.json, copie) ; sa file dit les jours de chaque copie ;
//   « Copier un manuel » : un manuel du stock à choisir (grisés : ceux dont il ne connaît pas l'école), sa durée pour
//   lui, le bouton rouge « Copier » (lumber.js, planCopy). Son bouton n'a pas encore d'image : la case d'attente.
// - La croix ramène d'un cran : de la recette ou de l'emplacement à sa file, de la file aux artisans ; celle des
//   artisans ferme le panneau.
const CRAFT_PAGE=21,CRAFT_QUEUE_PAGE=4;
const craftView={artisan:null,compose:false,socket:false,socketItem:null,items:[],page:0,queuePage:0};
function craftReset(){ Object.assign(craftView,{artisan:null,compose:false,socket:false,socketItem:null,items:[],page:0,queuePage:0}); }
const craftKey=code=>"craft:"+code;
const craftRulesOf=code=>campaignRules().craftWorkers?.[code]||null;
// Les textes de l'atelier, avec son {chez} (lumber-ui.js) ; chez l'Enchanteur, ceux de la copie par-dessus.
function craftCopy(code){
  const all=campWorkCopy(code);
  return craftRulesOf(code)?.copies?{...all.fabrication,...all.copie}:all.fabrication||{};
}
// « 1 jour », « 4 jours ».
const craftDays=(copy,n)=>fmt(n)+" "+(n>1?copy.days:copy.day);
const craftFill=(text,vars)=>String(text||"").replace(/\{(\w+)\}/g,(all,k)=>vars[k]??all);
const craftMember=(c,id)=>c.company.roster.find(m=>String(m.id)===String(id))||null;
const craftStockItem=(c,id)=>(c.company.stock||[]).find(i=>String(i.id)===String(id))||null;

// Une case de la recette : l'objet choisi (un clic le retire), ou vide.
function craftSlot(item,attr){
  if(!item) return `<li class="stock-tile craft-slot craft-slot--vide" aria-hidden="true"><span class="gear-tile is-empty"></span></li>`;
  return stockTileMarkup({item,count:1},attr||"data-craft-none").replace('class="stock-tile"','class="stock-tile craft-slot"');
}
function craftRecipe(items,n,attr){
  return `<ul class="stock-grid craft-recette">${Array.from({length:n},(_,i)=>craftSlot(items[i],attr)).join("")}</ul>`;
}
// Des objets du stock, rangés comme à l'Intendance (quartermaster-ui.js, stockGroups), 21 par page. group : deux
// identiques font une case « × 2 » (sinon une case chacun) ; picked : ceux déjà pris ; off(objet) : grisé ; why(objet) :
// pourquoi, au survol.
function craftTilesHtml(list,{attr,picked=new Set(),off=()=>false,why=()=>"",group=true}){
  const keyOf=item=>group?stockGroupKey(item):item.id,byKey=new Map();
  for(const item of list){
    const key=keyOf(item);
    if(!byKey.has(key)) byKey.set(key,[]);
    byKey.get(key).push(item);
  }
  const rows=stockGroups([...byKey.values()].map(items=>items[0])).flatMap(g=>g.rows);
  const tiles=rows.map(({item})=>{
    const free=byKey.get(keyOf(item)).filter(i=>!picked.has(String(i.id)));
    const grey=!free.length||off(item);
    const tile=stockTileMarkup({item,count:free.length},grey?"data-craft-off":attr,(free[0]||item).id);
    const reason=grey?why(item):"";
    return grey?tile.replace('class="stock-tile"',`class="stock-tile craft-off" aria-disabled="true"${reason?` data-bulle="${esc(reason)}"`:""}`):tile;
  });
  const pages=Math.max(1,Math.ceil(tiles.length/CRAFT_PAGE));
  craftView.page=Math.max(0,Math.min(craftView.page,pages-1));
  const shown=tiles.slice(craftView.page*CRAFT_PAGE,(craftView.page+1)*CRAFT_PAGE);
  return `<ul class="stock-grid craft-choix">${shown.join("")}</ul>${campPages(craftView.page,pages,'data-craft-step="-1"','data-craft-step="1"')}`;
}
// Les objets qu'il accepte pour une recette ; deux identiques font une case « × 2 ». Grisés : ceux d'un autre tier que le
// premier choisi, et tous quand les cinq cases sont pleines.
function craftChoicesHtml(c,rules){
  const picked=new Set(craftView.items.map(String)),n=rules.constants.recipeCount;
  const first=craftView.items.length?craftStockItem(c,craftView.items[0]):null;
  return craftTilesHtml(rules.craftChoices(c),{attr:"data-craft-pick",picked,
    off:item=>picked.size>=n||Boolean(first)&&Number(item.tier)!==Number(first.tier)});
}
// Sa carte, celle des mercenaires présents (camp-buildings-ui.js) : « Fabrique demain », « 3 jours de fabrication » ;
// chez l'Enchanteur, les jours de ses copies.
function craftArtisanCard(c,m,copy,rules){
  const n=rules.queueDays(c,m.id);
  return presenceCard(m,{detail:n>1?craftFill(copy.planned_many,{n:fmt(n)}):n?copy.planned||"":"",action:"data-craft-artisan"});
}
// Quand : « Demain », « Après-demain », « Dans 3 jours » (s'il est là chaque matin) ; i : les jours de ce qui la précède.
const craftWhen=(copy,i)=>i===0?copy.when_first:i===1?copy.when_second:craftFill(copy.when_n,{n:fmt(i+1)});
// Sa file : quatre fabrications par page, chacune avec ses cinq objets et « Annuler ».
// Un emplacement de gemme prévu : l'objet et « Un emplacement de gemme ». Une copie : le manuel et ses jours restants.
function craftQueueHtml(queue,copy,n,daysLeft){
  if(!queue.length) return `<p class="presence-vide">${esc(copy.none||"")}</p>`;
  const pages=Math.max(1,Math.ceil(queue.length/CRAFT_QUEUE_PAGE));
  craftView.queuePage=Math.max(0,Math.min(craftView.queuePage,pages-1));
  const start=craftView.queuePage*CRAFT_QUEUE_PAGE;
  let at=0;
  const starts=queue.map(craft=>{ const from=at; at+=daysLeft(craft); return from; });
  const left=craft=>{ const d=daysLeft(craft); return d>1?craftFill(copy.days_left,{n:fmt(d)}):copy.day_left||""; };
  const work=craft=>craft.kind==="socket"||craft.kind==="copy"
    ?`<span class="craft-sertir">${craftRecipe([craft.item],1)}<em>${esc(craft.kind==="copy"?left(craft):copy.socket_work||"")}</em></span>`
    :craftRecipe(craft.items,n);
  const rows=queue.slice(start,start+CRAFT_QUEUE_PAGE).map((craft,k)=>`<li class="craft-file-ligne">
      <span class="craft-quand">${esc(craftWhen(copy,starts[start+k])||"")}</span>${work(craft)}
      <button type="button" class="cap-btn" data-craft-cancel="${start+k}">${esc(copy.cancel||"")}</button></li>`);
  return `<ol class="craft-file">${rows.join("")}</ol>${campPages(craftView.queuePage,pages,'data-craft-qstep="-1"','data-craft-qstep="1"')}`;
}
// Ajouter un emplacement de gemme : l'objet choisi, sa chance et son coût, puis les objets qu'il peut améliorer (une case
// chacun : leurs emplacements diffèrent).
function craftSocketHtml(c,rules,m,copy){
  const item=craftView.socketItem?craftStockItem(c,craftView.socketItem):null;
  if(!rules.socketChoices(c).some(i=>i===item)) craftView.socketItem=null;
  const chosen=craftView.socketItem?item:null;
  const odds=chosen?`<p class="craft-chance"><b>${esc(craftFill(copy.socket_odds,{p:fmt(Math.round(rules.socketChance(m,chosen)))}))}</b>
    <span>${esc(craftFill(copy.socket_cost,{or:fmt(rules.socketCost(chosen))}))}</span></p>`:"";
  const list=rules.socketChoices(c);
  return craftRecipe(chosen?[chosen]:[],1,"data-craft-socket-pick")+odds
    +(list.length?craftTilesHtml(list,{attr:"data-craft-socket-pick",group:false,picked:new Set(chosen?[String(chosen.id)]:[])})
      :`<p class="presence-vide">${esc(copy.socket_empty||"")}</p>`);
}
// Copier un manuel : le manuel choisi et ses jours pour lui, puis les manuels du stock (grisés : ceux dont il ne connaît
// pas l'école, la raison au survol).
function craftCopyHtml(c,rules,m,copy){
  const list=rules.copyChoices(c),item=craftView.items[0]?craftStockItem(c,craftView.items[0]):null;
  const chosen=item&&list.includes(item)&&rules.canCopy(c,m,item.id).ok?item:null;
  craftView.items=chosen?[chosen.id]:[];
  const days=chosen?`<p class="craft-chance"><b>${esc(craftFill(copy.duration,{jours:craftDays(copy,rules.copyDays(c,m,chosen))}))}</b></p>`:"";
  return craftRecipe(chosen?[chosen]:[],1,"data-craft-copy-pick")+days
    +(list.length?craftTilesHtml(list,{attr:"data-craft-copy-pick",picked:new Set(chosen?[String(chosen.id)]:[]),
      off:i=>!rules.canCopy(c,m,i.id).ok,why:i=>rules.canCopy(c,m,i.id).reason||""})
      :`<p class="presence-vide">${esc(copy.empty||"")}</p>`);
}
// La brique « fabriquer » : le bouton et son panneau.
function craftBrick({c,code,level}){
  const rules=c&&level?craftRulesOf(code):null;
  if(!rules?.metier||!(rules.slots(c)>0)) return "";
  const copy=craftCopy(code),key=craftKey(code),entries=rules.entriesOf(c);
  const planned=entries.reduce((sum,e)=>sum+(e.crafts?.length||0),0);
  const sub=planned?craftFill(copy.planned_count,{n:fmt(planned)}):copy.none||"";
  if(campPresence.open!==key) craftReset();
  const button=dormitoryRow({attr:`data-presence-open="${esc(key)}" aria-pressed="${campPresence.open===key}"`,icon:rules.copies?null:"fabriquer",
    title:copy.title||"",sub,chevron:true});
  const m=craftView.artisan?craftMember(c,craftView.artisan):null,entry=m?rules.entryOf(c,m.id):null;
  if(!m||!entry){
    craftView.artisan=null;
    const cards=entries.map(e=>craftMember(c,e.id)).filter(Boolean).map(x=>craftArtisanCard(c,x,copy,rules));
    return {html:button,panneau:presenceSheet(key,{title:copy.title||"",cards,empty:copy.nobody||""})};
  }
  const n=rules.constants.recipeCount,queue=rules.craftQueue(c,m.id);
  // Ajouter un emplacement de gemme : le bouton rouge, grisé sans objet choisi ou sans assez d'or (sa raison au survol).
  if(craftView.socket){
    const check=craftView.socketItem?rules.canSocket(c,m,craftView.socketItem):{ok:false,reason:""};
    const why=!check.ok&&check.reason?` data-bulle="${esc(check.reason)}"`:"";
    return {html:button,panneau:presenceSheet(key,{title:copy.socket||"",text:m.name,close:"data-craft-back",
      intro:craftSocketHtml(c,rules,m,copy),
      foot:`<button type="button" class="cap-btn" data-craft-socket-confirm${check.ok?"":" disabled"}${why}>${esc(copy.socket_confirm||"")}</button>`})};
  }
  // Sa file (« Rien de prévu » si elle est vide), « Ajouter » une fabrication et « Ajouter un emplacement » ; chez
  // l'Enchanteur, « Copier un manuel ».
  if(!craftView.compose){
    const socket=rules.copies?"":`<button type="button" class="cap-btn" data-craft-socket>${esc(copy.socket||"")}</button>`;
    return {html:button,panneau:presenceSheet(key,{title:copy.title||"",text:m.name,close:"data-craft-back",
      intro:craftQueueHtml(queue,copy,n,rules.daysLeft),foot:`<button type="button" class="cap-btn" data-craft-add>${esc(copy.add||"")}</button>
        ${socket}`})};
  }
  // Copier un manuel : le bouton rouge, grisé sans manuel choisi.
  if(rules.copies){
    const intro=craftCopyHtml(c,rules,m,copy),ready=craftView.items.length===1;
    return {html:button,panneau:presenceSheet(key,{title:copy.add||"",text:m.name,close:"data-craft-back",intro,
      foot:`<button type="button" class="cap-btn" data-craft-copy-confirm${ready?"":" disabled"}>${esc(copy.confirm||"")}</button>`})};
  }
  const chosen=craftView.items.map(id=>craftStockItem(c,id)).filter(Boolean);
  craftView.items=chosen.map(i=>i.id);
  const ready=chosen.length===n&&rules.canCraft(c,m,craftView.items).ok;
  return {html:button,panneau:presenceSheet(key,{title:copy.title||"",text:m.name,close:"data-craft-back",
    intro:craftRecipe(chosen,n,"data-craft-unpick")+craftChoicesHtml(c,rules),
    foot:`<button type="button" class="cap-btn" data-craft-confirm${ready?"":" disabled"}>${esc(copy.confirm||"")}</button>`})};
}
if(typeof parcheminUi!=="undefined") parcheminUi.brique("fabriquer",craftBrick);

// Les ordres : la mettre au bout de sa file (on revient à sa file), en annuler une (par sa place).
// Un ordre de plus dans la file (une recette ou un emplacement) : le journal dit dans combien de jours, puis on revient à la file.
function craftPlan(plan,reset){
  const c=game.campaign,code=buildingPageCode,rules=craftRulesOf(code),m=c?craftMember(c,craftView.artisan):null;
  if(!rules||!m) return;
  const result=plan(rules,c,m);
  if(!result.ok){ tavernLog(result.reason,"warn"); return; }
  const copy=craftCopy(code),n=rules.queueDays(c,m.id);
  tavernLog(studyFill(craftFill(copy.logged,{jours:fmt(n)+" "+(n>1?copy.days:copy.day)}),m),"info");
  Object.assign(craftView,reset,{page:0});
  saveGame();
  renderGame();
}
const craftConfirm=()=>craftPlan((rules,c,m)=>rules.planCraft(c,m.id,craftView.items),{compose:false,items:[]});
const craftCopyConfirm=()=>craftPlan((rules,c,m)=>rules.planCopy(c,m.id,craftView.items[0]),{compose:false,items:[]});
const craftSocketConfirm=()=>craftPlan((rules,c,m)=>rules.planSocket(c,m.id,craftView.socketItem),{socket:false,socketItem:null});
function craftCancel(index){
  const c=game.campaign,code=buildingPageCode,rules=craftRulesOf(code),m=c?craftMember(c,craftView.artisan):null;
  if(!rules||!m) return;
  const result=rules.cancelCraft(c,m.id,index);
  if(!result.ok){ tavernLog(result.reason,"warn"); return; }
  tavernLog(studyFill(craftCopy(code).cancelled,m),"info");
  saveGame();
  renderGame();
}

// Le journal du matin (lumber-ui.js, logCampWork) : l'objet fabriqué, le chef-d'œuvre, l'emplacement ajouté ou manqué, le
// manuel copié.
function logCrafted(report,course){
  const log=campWorkCopy(course).log||{};
  for(const done of report?.made||[]){
    const text="copy" in done?log.copied:done.socket?(done.success?log.socket_done:log.socket_failed)
      :done.masterpiece?log.masterpiece:log.made;
    tavernLog(studyFill(craftFill(text,{objet:itemPublicName(done.item)}),done.mercenary),"gear");
  }
}

function initializeCraft(){
  document.addEventListener("click",event=>{
    const target=event.target.closest?.("[data-craft-artisan],[data-craft-pick],[data-craft-unpick],[data-craft-back],[data-craft-add],[data-craft-confirm],[data-craft-cancel],[data-craft-step],[data-craft-qstep],[data-craft-socket],[data-craft-socket-pick],[data-craft-socket-confirm],[data-craft-copy-pick],[data-craft-copy-confirm]");
    if(!target) return;
    const d=target.dataset;
    if(d.craftArtisan) Object.assign(craftView,{artisan:d.craftArtisan,compose:false,socket:false,socketItem:null,items:[],page:0,queuePage:0});
    else if("craftSocket" in d) Object.assign(craftView,{socket:true,socketItem:null,page:0});
    // Un clic sur l'objet choisi le retire ; sur un autre, il le remplace.
    else if(d.craftSocketPick!=null) craftView.socketItem=String(d.craftSocketPick)===String(craftView.socketItem)?null:d.craftSocketPick;
    else if("craftSocketConfirm" in d){ craftSocketConfirm();return; }
    // Le manuel à copier : un clic sur le manuel choisi le retire ; sur un autre, il le remplace.
    else if(d.craftCopyPick!=null) craftView.items=String(d.craftCopyPick)===String(craftView.items[0])?[]:[d.craftCopyPick];
    else if("craftCopyConfirm" in d){ craftCopyConfirm();return; }
    else if(d.craftPick){ if(!craftView.items.includes(d.craftPick)) craftView.items.push(d.craftPick); }
    else if(d.craftUnpick){ craftView.items=craftView.items.filter(id=>String(id)!==String(d.craftUnpick)); }
    else if("craftAdd" in d) Object.assign(craftView,{compose:true,items:[],page:0});
    // La croix : de la recette ou de l'emplacement à sa file, de sa file aux artisans.
    else if("craftBack" in d){
      if(craftView.compose||craftView.socket) Object.assign(craftView,{compose:false,socket:false,socketItem:null,items:[],page:0});
      else craftReset();
    }
    else if("craftConfirm" in d){ craftConfirm();return; }
    else if(d.craftCancel!=null){ craftCancel(Number(d.craftCancel));return; }
    else if(d.craftStep) craftView.page+=Number(d.craftStep);
    else if(d.craftQstep) craftView.queuePage+=Number(d.craftQstep);
    renderBuildingPage();
  });
}

if(typeof document!=="undefined") initializeCraft();
