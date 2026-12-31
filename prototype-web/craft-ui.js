"use strict";

// La fabrication dans les ateliers de métier (Idan, 2026-12-31 : « le craft par destruction d'objets » ; « Oui,
// l'écran » ; pré-maquette). Règles : game-core/lumber.js (craftChoices, planCraft, cancelCraft) ; textes :
// craft-dialogue.json, fabrication (le {chez} de l'atelier rempli par lumber-ui.js, campWorkCopy).
// - Sur le parchemin de l'atelier (parchemins.json, atelier_metier), la brique « fabriquer » : le bouton « Fabriquer »
//   (ce qui est prévu pour demain) et son panneau à droite, le module des mercenaires présents (camp-buildings-ui.js).
// - Le panneau : les artisans de l'atelier ; un clic sur l'un d'eux ouvre sa fabrication : les cinq cases de la
//   recette, puis les objets du stock qu'il accepte (la matière reste cachée : rien d'autre n'y paraît), rangés comme à
//   l'Intendance ; dès le premier objet choisi, ceux d'un autre tier se grisent (le mot n'est jamais écrit). Le bouton
//   rouge l'organise pour demain ; une fabrication prévue montre ses cinq objets et « Annuler ».
// - La croix d'une fabrication ramène aux artisans ; celle des artisans ferme le panneau.
const CRAFT_PAGE=21;
const craftView={artisan:null,items:[],page:0};
function craftReset(){ craftView.artisan=null;craftView.items=[];craftView.page=0; }
const craftKey=code=>"craft:"+code;
const craftRulesOf=code=>campaignRules().craftWorkers?.[code]||null;
// Les textes de l'atelier, avec son {chez} (lumber-ui.js).
const craftCopy=code=>campWorkCopy(code).fabrication||{};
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
// Les objets qu'il accepte, rangés comme à l'Intendance (quartermaster-ui.js, stockGroups) ; deux identiques font une case
// « × 2 ». Grisés : ceux d'un autre tier que le premier choisi, et tous quand les cinq cases sont pleines.
function craftChoicesHtml(c,rules){
  const picked=new Set(craftView.items.map(String)),n=rules.constants.recipeCount;
  const first=craftView.items.length?craftStockItem(c,craftView.items[0]):null;
  const byKey=new Map();
  for(const item of rules.craftChoices(c)){
    const key=stockGroupKey(item);
    if(!byKey.has(key)) byKey.set(key,[]);
    byKey.get(key).push(item);
  }
  const rows=stockGroups([...byKey.values()].map(list=>list[0])).flatMap(group=>group.rows);
  const tiles=rows.map(({item})=>{
    const free=byKey.get(stockGroupKey(item)).filter(i=>!picked.has(String(i.id)));
    const off=!free.length||picked.size>=n||(first&&Number(item.tier)!==Number(first.tier));
    const tile=stockTileMarkup({item,count:free.length},off?"data-craft-off":"data-craft-pick",(free[0]||item).id);
    return off?tile.replace('class="stock-tile"','class="stock-tile craft-off" aria-disabled="true"'):tile;
  });
  const pages=Math.max(1,Math.ceil(tiles.length/CRAFT_PAGE));
  craftView.page=Math.max(0,Math.min(craftView.page,pages-1));
  const shown=tiles.slice(craftView.page*CRAFT_PAGE,(craftView.page+1)*CRAFT_PAGE);
  return `<ul class="stock-grid craft-choix">${shown.join("")}</ul>${campPages(craftView.page,pages,'data-craft-step="-1"','data-craft-step="1"')}`;
}
// Sa carte, celle des mercenaires présents (camp-buildings-ui.js) : « Fabrique demain » s'il a de quoi faire.
function craftArtisanCard(c,m,copy,entry){
  return presenceCard(m,{detail:entry?.craft?copy.planned||"":"",action:"data-craft-artisan"});
}
// La brique « fabriquer » : le bouton et son panneau.
function craftBrick({c,code,level}){
  const rules=c&&level?craftRulesOf(code):null;
  if(!rules?.metier||!(rules.slots(c)>0)) return "";
  const copy=craftCopy(code),key=craftKey(code),entries=rules.entriesOf(c);
  const planned=entries.filter(e=>e.craft).length;
  const sub=planned?craftFill(copy.planned_count,{n:fmt(planned)}):copy.none||"";
  if(campPresence.open!==key) craftReset();
  const button=dormitoryRow({attr:`data-presence-open="${esc(key)}" aria-pressed="${campPresence.open===key}"`,icon:null,
    title:copy.title||"",sub,chevron:true});
  const m=craftView.artisan?craftMember(c,craftView.artisan):null,entry=m?rules.entryOf(c,m.id):null;
  if(!m||!entry){
    craftView.artisan=null;
    const cards=entries.map(e=>craftMember(c,e.id)).filter(Boolean).map(x=>craftArtisanCard(c,x,copy,rules.entryOf(c,x.id)));
    return {html:button,panneau:presenceSheet(key,{title:copy.title||"",cards,empty:copy.nobody||""})};
  }
  const n=rules.constants.recipeCount;
  // Une fabrication prévue : ses cinq objets, et l'annuler.
  if(entry.craft){
    return {html:button,panneau:presenceSheet(key,{title:copy.title||"",text:m.name,close:"data-craft-back",
      intro:craftRecipe(entry.craft.items,n),foot:`<button type="button" class="cap-btn" data-craft-cancel>${esc(copy.cancel||"")}</button>`})};
  }
  const chosen=craftView.items.map(id=>craftStockItem(c,id)).filter(Boolean);
  craftView.items=chosen.map(i=>i.id);
  const ready=chosen.length===n&&rules.canCraft(c,m,craftView.items).ok;
  return {html:button,panneau:presenceSheet(key,{title:copy.title||"",text:m.name,close:"data-craft-back",
    intro:craftRecipe(chosen,n,"data-craft-unpick")+craftChoicesHtml(c,rules),
    foot:`<button type="button" class="cap-btn" data-craft-confirm${ready?"":" disabled"}>${esc(copy.confirm||"")}</button>`})};
}
if(typeof parcheminUi!=="undefined") parcheminUi.brique("fabriquer",craftBrick);

// Les ordres : l'organiser pour demain, l'annuler.
function craftConfirm(){
  const c=game.campaign,code=buildingPageCode,rules=craftRulesOf(code),m=c?craftMember(c,craftView.artisan):null;
  if(!rules||!m) return;
  const result=rules.planCraft(c,m.id,craftView.items);
  if(!result.ok){ tavernLog(result.reason,"warn"); return; }
  tavernLog(studyFill(craftCopy(code).logged,m),"info");
  craftView.artisan=null;craftView.items=[];
  saveGame();
  renderGame();
}
function craftCancel(){
  const c=game.campaign,code=buildingPageCode,rules=craftRulesOf(code),m=c?craftMember(c,craftView.artisan):null;
  if(!rules||!m) return;
  const result=rules.cancelCraft(c,m.id);
  if(!result.ok){ tavernLog(result.reason,"warn"); return; }
  tavernLog(studyFill(craftCopy(code).cancelled,m),"info");
  craftView.artisan=null;
  saveGame();
  renderGame();
}

// Le journal du matin (lumber-ui.js, logCampWork) : l'objet fabriqué, et le chef-d'œuvre.
function logCrafted(report,course){
  const log=campWorkCopy(course).log||{};
  for(const done of report?.made||[])
    tavernLog(studyFill(craftFill(done.masterpiece?log.masterpiece:log.made,{objet:itemPublicName(done.item)}),done.mercenary),"gear");
}

function initializeCraft(){
  document.addEventListener("click",event=>{
    const target=event.target.closest?.("[data-craft-artisan],[data-craft-pick],[data-craft-unpick],[data-craft-back],[data-craft-confirm],[data-craft-cancel],[data-craft-step]");
    if(!target) return;
    event.stopPropagation();
    const d=target.dataset;
    if(d.craftArtisan){ craftView.artisan=d.craftArtisan;craftView.items=[];craftView.page=0; }
    else if(d.craftPick){ if(!craftView.items.includes(d.craftPick)) craftView.items.push(d.craftPick); }
    else if(d.craftUnpick){ craftView.items=craftView.items.filter(id=>String(id)!==String(d.craftUnpick)); }
    else if("craftBack" in d){ craftView.artisan=null;craftView.items=[]; }
    else if("craftConfirm" in d){ craftConfirm();return; }
    else if("craftCancel" in d){ craftCancel();return; }
    else if(d.craftStep) craftView.page+=Number(d.craftStep);
    renderBuildingPage();
  });
}

if(typeof document!=="undefined") initializeCraft();
