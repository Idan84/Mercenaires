"use strict";

// Intendance (doc 11 §16) : le stock de la compagnie, sans propriétaire, rangé par catégorie : les armes d'abord, puis les
// armures, de la plus légère à la plus lourde, puis les casques, bottes, ceintures, amulettes, capes, gants, culottes,
// bagues, potions, manuels de sorts (rangés par école) et montures (Idan, 2026-11-07 : « On ajoute un onglet dans
// intendance pour le voir », rangées par famille) ; deux objets identiques de même tier forment une case « × 2 ».
const STOCK_KINDS=["weapon","armor","helmet","boots","belt","amulet","cape","gloves","pants","ring","potion","manual","mount"];
const STOCK_ARMOR_GROUPS=[["Vêtement","Vêtements"],["Légère","Armures légères"],["Intermédiaire","Armures intermédiaires"],["Lourde","Armures lourdes"]];
function stockGroups(items){
  const groups=new Map();
  for(const item of items){
    const kind=STOCK_KINDS.includes(item.itemType)?item.itemType:"weapon",armor=kind==="armor";
    const key=kind+":"+(item.category||"Autres");
    if(!groups.has(key)) groups.set(key,{kind,armor,category:item.category||"Autres",rows:new Map()});
    const rows=groups.get(key).rows,row=kind==="mount"?item.id:item.name+"|"+item.tier+"|"+(item.spellCode||"");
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

const STOCK_TABS=[["weapon","Armes","melee"],["armor","Armures","armor"],["helmet","Casques","head"],["boots","Bottes","boots"],["belt","Ceintures","belt"],
  ["amulet","Amulettes","amulet"],["cape","Capes","cape"],["gloves","Gants","gloves"],["pants","Culottes","pants"],["ring","Bagues","ring"],["potion","Potions","flask"],
  ["manual","Manuels","book"],["mount","Montures","mount"]];

// L'étiquette appartient à un exemplaire du stock. Le marchand reste seul responsable de la vente.
const stockView={tab:"weapon",page:0,picked:null,window:null,total:1};
const stockKind=i=>i.forSale?"sale":STOCK_KINDS.includes(i.itemType)?i.itemType:"weapon";
const stockKinds=[...STOCK_TABS,["sale","À vendre"]];
// À l’école et à la grange, le clic propose directement l’objet. Dans les réserves, il fixe la fiche.
function renderStockTile(row){ return stockTileMarkup(row,"data-stock-deal"); }
function stockTileMarkup({item,count},attribute){
  return `<li class="stock-tile" ${attribute}="${esc(item.id)}" role="button" tabindex="0" aria-label="${esc(itemPublicName(item))}${count>1?" × "+count:""}">
    ${gearTile({id:"stock",label:item.name},item).replace('tabindex="0"','tabindex="-1"')}${count>1?`<span class="stock-count">${count}</span>`:""}
  </li>`;
}

// Trois rangées par page, sept objets par rangée. Le titre reste avec les objets de son groupe.
function stockPages(groups){
  const pages=[[]];
  let used=0;
  for(const g of groups){
    for(let i=0;i<g.rows.length;i+=7){
      const rows=g.rows.slice(i,i+7);
      if(used+rows.length>7) used=0;
      let page=pages[pages.length-1];
      if(!used&&page.length===3){ page=[]; pages.push(page); }
      if(!used) page.push([]);
      page[page.length-1].push({...g,rows});
      used=(used+rows.length)%7;
    }
  }
  return pages;
}
function qmPager(page,total){
  if(total<2) return "";
  return `<button data-qm-step="-1" aria-label="Page précédente">‹</button> ${page+1} / ${total} <button data-qm-step="1" aria-label="Page suivante">›</button>`;
}

function stockDetail(id){
  const panel=$("qm-detail");
  if(!panel) return;
  const item=game.campaign.company.stock.find(i=>String(i.id)===String(id));
  if(!item){panel.innerHTML="";return;}
  const values=game.qmValues||(game.qmValues=MercenairesItemValue.createItemValues({reference:game.referenceData}));
  const price=values.basePrice(item);
  const sell=item.forSale,info=[item.qualityName,price!=null?"Prix de base "+fmt(price)+" PO":""].filter(Boolean);
  const tile=[...$("quartermaster-stock").querySelectorAll("[data-stock-id]")].find(el=>el.dataset.stockId===String(id));
  // La même carte que sur l'équipement, y compris les manuels et les montures.
  const card=tile?.querySelector("template")?.innerHTML||"";
  panel.innerHTML=`<div class="qm-data">${card}<p class="qm-value">${info.map(esc).join(" · ")}</p></div>
    <div class="qm-actions">
      ${sell?"":`<button class="qm-button" data-stock-deal="${esc(item.id)}">${item.itemType==="manual"?"Enseigner…":"Donner à…"}</button>`}
      <button class="qm-button qm-red" data-qm-sale="${esc(item.id)}">${sell?"Remettre en réserve":"À vendre"}</button>
    </div>`;
  const content=panel.querySelector(".qm-data");
  // La qualité et le prix sous le sous-titre ; les emplacements de gemme en dernier.
  const names=content.querySelector(".item-card-names");
  names?.insertBefore(content.querySelector(".qm-value"),names.querySelector(".item-card-gems"));
  if(content.clientHeight&&content.scrollHeight>content.clientHeight){
    const scale=content.clientHeight/content.scrollHeight;
    content.style.transform="scale("+scale+")";
  }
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
  const count=kind=>items.filter(i=>stockKind(i)===kind).length;
  if(!count(stockView.tab)) stockView.tab=stockKinds.find(([kind])=>count(kind))?.[0]||"weapon";
  tabs.innerHTML=stockKinds.map(([kind,label])=>{
    const active=kind===stockView.tab,n=count(kind);
    const src=kind==="sale"?"hud/picto-or":"intendance/"+kind;
    return `<button type="button" role="tab" class="stock-tab${active?" active":""}" aria-selected="${active}" data-stock-tab="${kind}" title="${label}" aria-label="${label} : ${n}"${n?"":" disabled"}><img src="assets/${src}.webp" alt=""><b>${label}</b><small>${n}</small></button>`;
  }).join("");
  const pages=stockPages(stockGroups(items.filter(i=>stockKind(i)===stockView.tab)));
  stockView.total=pages.length;
  stockView.page=Math.min(stockView.page,pages.length-1);
  const page=pages[stockView.page];
  list.innerHTML=page.map(line=>`<div class="qm-line">${line.map(g=>`<section class="stock-group" style="--span:${g.rows.length}" data-stock-group="${esc(g.key)}">
    <h3>${esc(g.category)}</h3><ul class="stock-grid" style="--span:${g.rows.length}">${g.rows.map(row=>stockTileMarkup(row,"data-stock-id")).join("")}</ul>
    </section>`).join("")}</div>`).join("")||'<p class="stock-empty">Stock vide</p>';
  for(const name of list.querySelectorAll?.(".stock-group h3")||[]) name.title=name.textContent;
  const header=$("qm-category");
  if(!header) return;
  header.textContent=stockKinds.find(([k])=>k===stockView.tab)[1]+"  ·  "+count(stockView.tab);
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
  if(stockView.window==="appoint") renderQmPicks();
}
function renderQmPicks(){
  const candidates=[...$("steward-panel").querySelectorAll("[data-steward-offer]")];
  const page=stockView.page,first=page*9;
  stockView.total=Math.max(1,Math.ceil(candidates.length/9));
  $("qm-picks").innerHTML='<div class="qm-candidates">'+(candidates.slice(first,first+9).map(b=>b.outerHTML).join("")||"<p>Aucun mercenaire disponible.</p>")+"</div>"+qmPager(page,stockView.total);
}
function openQuartermaster(key){
  stockView.window=key;
  stockView.page=0;
  const panel=$("qm-window");
  panel.dataset.view=key;
  $("qm-title").textContent=({stock:"Réserves",pay:"Salaires et corvées",appoint:"Nommer un intendant"})[key];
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
  if(!["stock","appoint"].includes(stockView.window)||stockView.total<2)return;
  stockView.page=(stockView.page+step+stockView.total)%stockView.total;
  if(stockView.window==="stock") renderStock(game.campaign.company.stock);
  else renderQmPicks();
}
function initializeQuartermaster(){
  document.addEventListener("click",event=>{
    const el=event.target.closest("[data-qm-open],[data-qm-close],[data-qm-step],[data-stock-tab],[data-stock-id],[data-qm-sale],#steward-panel summary,#qm-window");
    if(!el)return;
    const d=el.dataset;
    if(el.matches("#steward-panel summary")){event.preventDefault();openQuartermaster("appoint");}
    else if(d.qmOpen)openQuartermaster(d.qmOpen);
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
  let wheelAt=0;
  document.addEventListener("wheel",e=>{
    if(!stockView.window||!e.target.closest?.("#qm-window")||!e.deltaY||Date.now()-wheelAt<180)return;
    wheelAt=Date.now();qmTurn(Math.sign(e.deltaY));
  });
  document.addEventListener("keydown",e=>{
    if(!stockView.window||e.defaultPrevented||document.querySelector("dialog[open],#deal-menu.is-open"))return;
    if(e.key==="Escape"){e.preventDefault();closeQuartermaster();}
    if(tile(e)&&["Enter"," "].includes(e.key)){e.preventDefault();tile(e).click();}
  });
}
if(typeof document!=="undefined") initializeQuartermaster();
