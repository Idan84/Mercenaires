"use strict";

// Intendance (doc 11 §16) : le stock de la compagnie, sans propriétaire, rangé par catégorie : les armes d'abord, puis les
// armures, de la plus légère à la plus lourde, puis les casques, bottes, ceintures, amulettes, capes, gants, culottes,
// bagues, potions, manuels de sorts (rangés par école) et montures (Idan, 2026-11-07 : « On ajoute un onglet dans
// intendance pour le voir », rangées par famille) ; deux objets identiques de même tier forment une case « × 2 ».
const STOCK_KINDS=["weapon","armor","helmet","boots","belt","amulet","cape","gloves","pants","ring","potion","manual","mount"];
const STOCK_ARMOR_GROUPS=[["Vêtement","Vêtements"],["Légère","Armures légères"],["Intermédiaire","Armures intermédiaires"],["Lourde","Armures lourdes"]];
function stockGroupKey(item){
  return item.itemType==="mount"?item.id:[item.itemType,item.name,item.tier,item.spellCode].join("|");
}
function stockGroups(items){
  const groups=new Map();
  for(const item of items){
    const kind=STOCK_KINDS.includes(item.itemType)?item.itemType:"weapon",armor=kind==="armor";
    const key=kind+":"+(item.category||"Autres");
    if(!groups.has(key)) groups.set(key,{kind,armor,category:item.category||"Autres",rows:new Map()});
    const rows=groups.get(key).rows,row=stockGroupKey(item);
    if(!rows.has(row)) rows.set(row,{item,count:0});
    rows.get(row).count+=1;
  }
  const byName=(a,b)=>a.localeCompare(b,"fr");
  const armorRank=category=>{ const i=STOCK_ARMOR_GROUPS.findIndex(([code])=>code===category); return i<0?STOCK_ARMOR_GROUPS.length:i; };
  const order=(a,b)=>(STOCK_KINDS.indexOf(a.kind)-STOCK_KINDS.indexOf(b.kind))||(a.armor?armorRank(a.category)-armorRank(b.category):0)||byName(a.category,b.category);
  return [...groups.values()].sort(order).map(({kind,armor,category,rows})=>({
    kind,
    key:kind+":"+category,
    category:armor?(STOCK_ARMOR_GROUPS.find(([code])=>code===category)?.[1]||category):category,
    count:[...rows.values()].reduce((sum,row)=>sum+row.count,0),
    rows:[...rows.values()].sort((a,b)=>byName(a.item.name,b.item.name)||a.item.tier-b.item.tier)
  }));
}

// Les onglets de l'Intendance : la famille et son icône. Les noms des familles d'équipement sont ceux de la fiche
// (character-sheet-copy.json, equipement.types ; Idan, 2026-12-27 : « Ceinturons, Fioles ») ; les manuels, les compagnons
// et l'étal n'y sont pas : leur nom est ici.
const STOCK_TABS=[["weapon","melee"],["armor","armor"],["helmet","head"],["boots","boots"],["belt","belt"],["amulet","amulet"],
  ["cape","cape"],["gloves","gloves"],["pants","pants"],["ring","ring"],["potion","flask"],["manual","book"],["mount","mount"]];
const STOCK_OWN_LABELS={manual:"Manuels",mount:"Compagnons",sale:"À vendre"};
function stockLabel(kind){
  return new Map(game.referenceData?.characterSheetCopy?.equipement?.types||[]).get(kind)||STOCK_OWN_LABELS[kind]||kind;
}

// L'étiquette appartient à un exemplaire du stock. Le marchand reste seul responsable de la vente.
const stockView={tab:"weapon",page:0,picked:null,window:null,total:1};
const stockKind=i=>i.forSale?"sale":STOCK_KINDS.includes(i.itemType)?i.itemType:"weapon";
const stockKinds=()=>[...STOCK_TABS.map(([kind])=>kind),"sale"].map(kind=>[kind,stockLabel(kind)]);
// À l’école et à la grange, le clic propose directement l’objet. Dans les réserves, il fixe la fiche.
function renderStockTile(row){ return stockTileMarkup(row,"data-stock-deal"); }
function stockTileMarkup({item,count},attribute,id=item.id,caption=''){
  return `<li class="stock-tile" ${attribute}="${esc(id)}" role="button" tabindex="0" aria-label="${esc(itemPublicName(item))}${count>1?" × "+count:""}">
    ${gearTile({id:"stock",label:item.name},item).replace('tabindex="0"','tabindex="-1"')}${count>1?`<span class="stock-count">${count}</span>`:""}
  ${caption}</li>`;
}

// Trois rangées par page, sept objets par rangée. Le titre reste avec les objets de son groupe.
function stockPages(groups,columns=7,lines=3){
  const pages=[[]];
  let used=0;
  for(const g of groups){
    for(let i=0;i<g.rows.length;i+=columns){
      const rows=g.rows.slice(i,i+columns);
      if(used+rows.length>columns) used=0;
      let page=pages[pages.length-1];
      if(!used&&page.length===lines){ page=[]; pages.push(page); }
      if(!used) page.push([]);
      page[page.length-1].push({...g,rows});
      used=(used+rows.length)%columns;
    }
  }
  return pages;
}
function qmPager(page,total){
  return campPages(page,total,'data-qm-step="-1"','data-qm-step="1"');
}


// Les onglets des réserves (Intendance et Vendre du marchand) : l'icône et le nombre, le nom seulement au survol (Idan,
// 2026-12-27 : « On est serré et en plus je risque d'ajouter des choses. Tu peux retirer les labels »).
function stockTabs(items,view,key="tab",attr="data-stock-tab"){
  const count=kind=>items.filter(i=>stockKind(i)===kind).length;
  if(!count(view[key])) view[key]=stockKinds().find(([kind])=>count(kind))?.[0]||"weapon";
  return stockKinds().map(([kind,label])=>{
    const active=kind===view[key],n=count(kind);
    const src=kind==="sale"?"hud/picto-or":"intendance/"+kind;
    return `<button type="button" role="tab" class="stock-tab${active?" active":""}" aria-selected="${active}" ${attr}="${kind}" data-bulle="${label}" aria-label="${label} : ${n}"${n?"":" disabled"}><img src="assets/${src}.webp" alt=""><small>${n}</small></button>`;
  }).join("");
}
function fillStockDetail(panel,card,info,actions){
  panel.innerHTML=`<div class="qm-data">${card}<p class="qm-value">${info.filter(Boolean).map(esc).join(" · ")}</p></div>
    <div class="qm-actions">${actions}</div>`;
  const content=panel.querySelector(".qm-data");
  // Le nom du tier et le prix sous le sous-titre ; les emplacements de gemme en dernier.
  const names=content.querySelector(".item-card-names");
  names?.insertBefore(content.querySelector(".qm-value"),names.querySelector(".item-card-gems"));
  if(content.clientHeight&&content.scrollHeight>content.clientHeight){
    const scale=content.clientHeight/content.scrollHeight;
    content.style.transform="scale("+scale+")";
  }
}

function stockDetail(id){
  const panel=$("qm-detail");
  if(!panel) return;
  const item=game.campaign.company.stock.find(i=>String(i.id)===String(id));
  if(!item){panel.innerHTML="";return;}
  const values=game.qmValues||(game.qmValues=MercenairesItemValue.createItemValues({reference:game.referenceData}));
  const price=values.basePrice(item);
  const sell=item.forSale,info=[itemTier(item).nom,price!=null?"Prix de base "+fmt(price)+" PO":""].filter(Boolean);
  const tile=[...$("quartermaster-stock").querySelectorAll("[data-stock-id]")].find(el=>el.dataset.stockId===String(id));
  // La même carte que sur l'équipement, y compris les manuels et les montures.
  const card=tile?.querySelector("template")?.innerHTML||"";
  fillStockDetail(panel,card,info,`
      ${sell?"":`<button class="qm-button cap-btn" data-stock-deal="${esc(item.id)}">${item.itemType==="manual"?"Enseigner…":"Donner à…"}</button>`}
      <button class="qm-button cap-btn qm-red" data-qm-sale="${esc(item.id)}">${sell?"Remettre en réserve":"À vendre"}</button>
  `);
}
function selectStockTile(id){
  stockView.picked=id;
  for(const tile of $("quartermaster-stock").querySelectorAll("[data-stock-id]")){
    tile.setAttribute("aria-pressed",String(tile.dataset.stockId===String(id)));
  }
  stockDetail(id);
}

function renderStock(items){
  const list=$("quartermaster-stock"),tabs=$("quartermaster-tabs");
  tabs.innerHTML=stockTabs(items,stockView);
  const pages=stockPages(stockGroups(items.filter(i=>stockKind(i)===stockView.tab)));
  stockView.total=pages.length;
  stockView.page=Math.min(stockView.page,pages.length-1);
  const page=pages[stockView.page];
  list.innerHTML=page.map(line=>`<div class="qm-line">${line.map(g=>`<section class="stock-group" style="--span:${g.rows.length}" data-stock-group="${esc(g.key)}">
    <h3>${esc(g.category)}</h3><ul class="stock-grid" style="--span:${g.rows.length}">${g.rows.map(row=>stockTileMarkup(row,"data-stock-id")).join("")}</ul>
    </section>`).join("")}</div>`).join("")||'<p class="stock-empty">Stock vide</p>';
  for(const name of list.querySelectorAll?.(".stock-group h3")||[]) name.dataset.bulle=name.textContent;
  const header=$("qm-category");
  if(!header) return;
  header.textContent=stockLabel(stockView.tab)+"  ·  "+items.filter(i=>stockKind(i)===stockView.tab).length;
  $("qm-pager").innerHTML=qmPager(stockView.page,pages.length);
  const rows=page.flatMap(row=>row.flatMap(g=>g.rows));
  const selected=rows.find(r=>String(r.item.id)===String(stockView.picked))||rows[0];
  selectStockTile(selected?.item.id??null);
}
function markStockForSale(id){
  const item=game.campaign.company.stock.find(i=>String(i.id)===String(id));
  if(!item) return;
  if(item.forSale) delete item.forSale;
  else item.forSale=true;
  saveGame();
  renderQuartermaster();
  if(typeof renderMerchant==="function") renderMerchant();
  if(typeof renderBuildingPage==="function"&&["manual","mount"].includes(item.itemType)) renderBuildingPage();
}
function renderQuartermaster(){
  if(!$("quartermaster-stock")||!game.campaign) return;
  const items=game.campaign.company.stock||[],menu=$("qm-count");
  if(!menu){renderStock(items);return;}
  const sale=items.filter(i=>i.forSale).length;
  menu.textContent=items.length?fmt(items.length)+(items.length>1?" objets":" objet")+(sale?" · "+fmt(sale)+" à vendre":" en réserve"):"Aucun objet en réserve";
  const level=campaignRules().companyRenownLevel(game.campaign);
  document.body.style.setProperty("--qm-bg",'url("assets/intendance/salle-'+level+'.webp")');
  renderStewardPanel();
  if(stockView.window==="pay") renderSocialPolicyPanel();
  if(stockView.window==="stock") renderStock(items);
}
function openQuartermaster(key){
  if(key==="appoint") return openPostPicker("steward");
  stockView.window=key;
  stockView.page=0;
  const panel=$("qm-window");
  panel.dataset.view=key;
  $("qm-title").textContent=({stock:"Réserves",pay:"Salaires et travail"})[key];
  panel.classList.remove("hidden");
  panel.previousElementSibling.classList.add("hidden");
  renderQuartermaster();
  panel.querySelector("[data-qm-close]").focus({preventScroll:true});
}
function closeQuartermaster(){
  if(!stockView.window) return;
  const panel=$("qm-window");
  panel.classList.add("hidden");
  panel.previousElementSibling.classList.remove("hidden");
  stockView.window=null;
  if(typeof closeDealMenu==="function") closeDealMenu();
}
function qmTurn(step){
  if(stockView.window!=="stock"||stockView.total<2)return;
  const page=stockView.page+step;
  if(page<0||page>=stockView.total)return;
  stockView.page=page;
  renderStock(game.campaign.company.stock);
}
function initializeQuartermaster(){
  document.addEventListener("click",event=>{
    const el=event.target.closest("[data-qm-open],[data-qm-close],[data-qm-step],[data-stock-tab],[data-stock-id],[data-qm-sale],#qm-window");
    if(!el)return;
    const d=el.dataset;
    if(d.qmOpen)openQuartermaster(d.qmOpen);
    else if(d.qmClose!=null||el===event.target&&el.id==="qm-window")closeQuartermaster();
    else if(d.qmStep)qmTurn(Number(d.qmStep));
    else if(d.stockTab){stockView.tab=d.stockTab;stockView.page=0;renderStock(game.campaign.company.stock);}
    else if(d.stockId)selectStockTile(d.stockId);
    else if(d.qmSale)markStockForSale(d.qmSale);
  });
  const tile=e=>e.target.closest?.("[data-stock-id]");
  for(const type of ["mouseover","focusin"])document.addEventListener(type,e=>{
    const el=tile(e);
    if(el&&!el.contains(e.relatedTarget))stockDetail(el.dataset.stockId);
  });
  document.addEventListener("mouseout",e=>{
    const el=tile(e);
    if(el&&!el.contains(e.relatedTarget)&&stockView.window==="stock")stockDetail(stockView.picked);
  });
  const turn=pageWheel(qmTurn);
  document.addEventListener("wheel",e=>{
    if(stockView.window==="stock"&&stockView.total>1&&e.target.closest?.("#qm-window"))turn(e);
  },{passive:false});
  document.addEventListener("keydown",e=>{
    if(!stockView.window||e.defaultPrevented||document.querySelector("dialog[open],#deal-menu.is-open"))return;
    if(e.key==="Escape"){e.preventDefault();closeQuartermaster();}
    if(tile(e)&&["Enter"," "].includes(e.key)){e.preventDefault();tile(e).click();}
  });
}
if(typeof document!=="undefined") initializeQuartermaster();
