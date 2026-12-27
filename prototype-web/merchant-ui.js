"use strict";

// Accueil et transactions. Règles dans game-core/merchants.js et village-market.js.
function merchantRules(){
  return game.merchantRules||(game.merchantRules=MercenairesMerchants.createMerchantRules({reference:game.referenceData,
    generator:game.generator,affinity:affinityRules(),
    // Une monture demande une place aux Écuries (Idan, 2026-11-07).
    canStore:(state,item)=>typeof campaignRules==="function"&&campaignRules().stableRules?campaignRules().stableRules.canStore(state,item):{ok:true},
    // Elle reçoit son nom à l'achat (Idan, 2026-11-07).
    onAcquire:(state,item)=>{ if(typeof campaignRules==="function") campaignRules().stableRules?.welcome(state,item); }}));
}

const merchantIsWoman=m=>String(m?.sex||"").toLowerCase().startsWith("f");
// who : le marchand choisi dans la colonne (village, ou itinerant quand il en passe un).
const merchantView={tab:"buy",kind:"weapon",who:null};
const merchantRenown=()=>typeof campaignRules==="function"&&game.campaign?Number(campaignRules().companyRenown(game.campaign)?.total)||0:0;
const merchantVisit=()=>game.campaign?merchantRules().visitOf(game.campaign,{renown:merchantRenown()}):null;
// Le marchand du village (Idan, 2026-12-23 ; doc 18 §13 ; game-core/village-market.js) : Serge Quivantou, toujours là.
const villageMarketRules=()=>typeof campaignRules==="function"?campaignRules().villageMarket||null:null;
const villageVisit=()=>game.campaign&&villageMarketRules()?villageMarketRules().visitOf(game.campaign,{renown:merchantRenown()}):null;
const VILLAGE_GOODS=[["wood","Bois","bois"],["stone","Pierre","pierre"]];

// Le journal du matin : le marchand arrivé (rien quand il n'en vient pas : Idan, 2026-10-31).
function logMerchantMorning(morning){
  const m=morning?.arrived;
  if(!m) return;
  const she=merchantIsWoman(m),origin=m.culture||m.people;
  tavernLog(`${she?"Une marchande":"Un marchand"} s’installe au camp : ${m.name}${origin?" ("+origin+")":""}. ${she?"Elle":"Il"} repart demain matin.`,"gear");
}

// Son portrait (fait pour lui seul, merchants.json) ; ses initiales en attendant l'image.
function renderMerchantPortrait(m){
  const initials=String(m.name||"").split(/\s+/).map(w=>w[0]||"").join("").slice(0,2).toUpperCase();
  return `<span class="merchant-portrait">${m.portrait?`<img src="${esc(m.portrait)}" alt="">`:`<span class="merchant-initials">${esc(initials)}</span>`}</span>`;
}

function merchantSteward(steward){
  if(!steward)return "";
  return `<span class="merchant-steward" data-bulle="${esc(steward.name)} négocie pour vous">${steward.npc?oldStewardPortrait(steward,"compact"):renderAvatar(steward,{variant:"compact",kind:"portrait"})}</span>`;
}

function merchantAmount(price,short){
  return short?'<span class="merchant-price is-short">'+fmt(price)+'</span>':fmt(price);
}
const merchantPage={page:0,total:1,rows:[],picked:0};
function resetMerchantPage(){merchantPage.page=merchantPage.picked=0;}
function turnMerchantPage(step){
  const next=merchantPage.page+step;
  if(next<0||next>=merchantPage.total)return;
  merchantPage.page=next;
  merchantPage.picked=0;
  renderMerchant();
}
function merchantRows(visit,buy,items){
  const groups=new Map();
  for(const entry of buy?visit.offers:items){
    const item=buy?entry.item:entry;
    if(!buy&&stockKind(item)!==merchantView.kind)continue;
    const offer=buy?entry:visit.buyback(item);
    const key=JSON.stringify([stockGroupKey(item),offer.price,item.qualityCode,item.gemSlots]);
    if(!groups.has(key))groups.set(key,{item,id:entry.id,count:0,price:offer.price,specialty:!!offer.specialty});
    groups.get(key).count++;
  }
  return [...groups.values()].sort((a,b)=>Number(b.specialty)-Number(a.specialty)||(b.price||0)-(a.price||0));
}
function pickMerchantItem(index){
  const row=merchantPage.rows[index];
  if(!row)return;
  merchantPage.picked=index;
  const content=$("merchant-content"),tiles=content.querySelectorAll("[data-merchant-pick]");
  tiles.forEach((tile,i)=>tile.setAttribute("aria-pressed",String(i===index)));
  const buy=merchantView.tab==="buy",short=buy&&row.price>game.campaign.company.gold;
  const label=row.price==null?"Refusé":(buy?"Acheter":"Vendre")+" · "+fmt(row.price)+" PO";
  // Le mot commun (« Pas assez d’or. »), sans son point dans la ligne « qualité · état ».
  const info=[row.item.qualityName,short?MercenairesRecruitDialogue.notEnoughGold.replace(/\.$/,""):row.specialty?"Spécialité du marchand":""];
  const action=`<button type="button" class="qm-button cap-btn qm-red" data-merchant-${buy?"buy":"sell"}="${esc(row.id)}"${short||row.price==null?" disabled":""}>${esc(label)}</button>`;
  fillStockDetail(content.querySelector(".qm-detail"),tiles[index].querySelector("template")?.innerHTML||renderItemCard(row.item),info,action);
}
function renderMerchantStock(content,visit){
  const buy=merchantView.tab==="buy",items=game.campaign.company.stock||[];
  const before=merchantView.kind;
  const tabs=buy?"":`<nav class="stock-tabs" role="tablist" aria-label="Réserves">${stockTabs(items,merchantView,"kind","data-merchant-kind")}</nav>`;
  if(merchantView.kind!==before)resetMerchantPage();
  const rows=merchantRows(visit,buy,items),columns=5;
  const pages=stockPages([{rows}],columns,2);
  merchantPage.total=pages.length;
  merchantPage.page=Math.min(merchantPage.page,pages.length-1);
  merchantPage.rows=pages[merchantPage.page].flatMap(line=>line.flatMap(g=>g.rows));
  const grid=merchantPage.rows.map((r,i)=>{
    const short=buy&&r.price>game.campaign.company.gold;
    const price=`<span class="merchant-price${short?" is-short":""}">${r.price==null?"—":fmt(r.price)+" PO"}</span>`;
    return stockTileMarkup(r,"data-merchant-pick",i,price);
  }).join("");
  const pager=campPages(merchantPage.page,pages.length,'data-merchant-step="-1"','data-merchant-step="1"');
  content.innerHTML=`${tabs}<div class="qm-columns">
    <section class="qm-left"><h3 class="qm-category">${buy?"Étal du jour":"Réserves de la compagnie"}</h3>
    ${grid?`<ul class="qm-line stock-grid" style="--stock-cols:${columns}">${grid}</ul>`:`<p class="stock-empty">${buy?"Étal vide":"Rien à vendre"}</p>`}
    <div>${pager}</div></section><section class="qm-detail"></section></div>`;
  if(grid)pickMerchantItem(Math.min(merchantPage.picked,merchantPage.rows.length-1));
}

// Bois et pierre chez Serge : le cours du jour à l'unité et sa variation, la réserve de la compagnie, le nombre de lots
// de 100, « Acheter » et « Vendre » au prix du lot ; dessous, son avis sur demain (sa réplique du jour).
const villageUnit=price=>(Number(price)||0).toLocaleString("fr-FR",{minimumFractionDigits:2,maximumFractionDigits:2});
const villagePercent=change=>(Math.abs(Number(change)||0)*100).toLocaleString("fr-FR",{maximumFractionDigits:1});
function villageTotals(q,lots,company){
  const buy=q.buy*lots,sell=q.sell*lots,units=q.lot*lots;
  const valid=Number.isSafeInteger(lots)&&lots>=1&&[buy,sell,units].every(Number.isSafeInteger);
  return {
    buy:{label:valid?"Acheter · "+fmt(buy)+" PO":"Acheter",disabled:!valid||company.gold<buy},
    sell:{label:valid?"Vendre · "+fmt(sell)+" PO":"Vendre",disabled:!valid||(Number(company[q.resource])||0)<units},
    units,valid
  };
}
function villageLotCount(input){
  return Number(input?.value??1);
}
function refreshVillageLots(input){
  const section=input.closest(".village-good"),res=input.dataset.villageLots;
  const q={resource:res,buy:Number(section.dataset.buy),sell:Number(section.dataset.sell),lot:Number(section.dataset.lot)};
  const lots=villageLotCount(input),amounts=villageTotals(q,lots,game.campaign.company);
  for(const action of ["buy","sell"]){
    const button=section.querySelector("[data-village-"+action+"]");
    button.textContent=amounts[action].label;
    button.disabled=amounts[action].disabled;
    button.dataset.bulle=!amounts.valid?"Saisir un nombre entier de lots":!button.disabled?"":action==="buy"?MercenairesRecruitDialogue.notEnoughGold:"Il faut "+fmt(amounts.units)+" unités";
  }
  section.querySelector(".offer-field span").textContent=lots===1?"lot":"lots";
  section.querySelector('[data-quantity-step="-1"]').disabled=lots<=1;
}
function renderVillageGoods(visit){
  const company=game.campaign.company;
  return `<div class="qm-columns village-goods">${VILLAGE_GOODS.map(([res,label,picto])=>{
    const q=visit.resources[res],have=Number(company[res])||0;
    const amounts=villageTotals({...q,resource:res},1,company);
    const delta=q.change>0?"+":q.change<0?"−":"";
    return `<section class="village-good" data-buy="${q.buy}" data-sell="${q.sell}" data-lot="${q.lot}" aria-label="${esc(label)}">
      <header><img src="assets/hud/picto-${picto}.webp" alt=""><div><h3>${esc(label)}</h3>
        <p class="village-stock">${fmt(have)} en réserve</p></div></header>
      <p class="village-course">Cours du jour <b>${villageUnit(q.price)} PO l’unité</b>
        <strong class="village-change${q.change?" village-change--"+(q.change>0?"up":"down"):""}">${delta}${villagePercent(q.change)} %</strong></p>
      ${campQuantity("Lots de "+fmt(q.lot),{id:"village-lots-"+res,min:1,value:1,resource:res})}
      <div class="village-trade" aria-live="polite">
        <button type="button" class="qm-button cap-btn" data-village-buy="${res}"${amounts.buy.disabled?` disabled data-bulle="${MercenairesRecruitDialogue.notEnoughGold}"`:""}>${amounts.buy.label}</button>
        <button type="button" class="qm-button cap-btn" data-village-sell="${res}"${amounts.sell.disabled?` disabled data-bulle="Il faut ${fmt(q.lot)} unités"`:""}>${amounts.sell.label}</button>
      </div>
      ${q.opinion.text?`<blockquote class="village-opinion">« ${esc(q.opinion.text)} »</blockquote>`:""}
    </section>`;
  }).join("")}</div>`;
}

function renderMerchant(){
  const c=game.campaign;
  // Le Marchand de la barre du bas (Idan, 2026-11-14) : grisé sans marchand ; Serge est toujours là (Idan, 2026-12-23).
  const hudButton=$("hud-merchant-btn");
  if(!c||!hudButton) return;
  const itinerant=merchantVisit(),village=villageVisit();
  hudButton.disabled=!itinerant&&!village;
  const here=[village,itinerant].filter(Boolean).map(v=>v.merchant.name);
  hudButton.dataset.bulle=here.length?(here.length>1?"Marchands : ":"Marchand : ")+here.join(", "):"Pas de marchand aujourd’hui";
  const who=merchantView.who==="itinerant"&&itinerant?"itinerant":merchantView.who==="village"&&village?"village":itinerant?"itinerant":village?"village":null;
  const visit=who==="village"?village:itinerant;
  if(typeof merchantHome!=="undefined") merchantHome.render(visit,who,village,itinerant);
  const content=$("merchant-content");
  if(!visit||typeof merchantHome==="undefined"||!merchantHome.trading){content.innerHTML="";return;}
  if(merchantView.tab==="goods"&&who==="village"){
    content.innerHTML=renderVillageGoods(visit);
    content.querySelectorAll("[data-village-lots]").forEach(refreshVillageLots);
    return;
  }
  renderMerchantStock(content,visit);
}

function openMerchantTalk(){
  const visit=merchantVisit(),special=visit?.special;
  if(!special) return;
  const m=visit.merchant,lines=m.lines?.rien_que_pour_toi||[];
  const line=typeof variantPhrase==="function"?variantPhrase(lines,m.id+"|"+game.campaign.day):lines[0]||"";
  const vars={objet:itemPublicName(special.item),prix:fmt(special.price)};
  const short=game.campaign.company.gold<special.price;
  $("merchant-talk-portrait").innerHTML=renderMerchantPortrait(m);
  $("merchant-talk-name").textContent=m.name;
  $("merchant-talk-line").textContent="« "+String(line).replace(/\{(\w+)\}/g,(all,key)=>key in vars?vars[key]:all)+" »";
  $("merchant-talk-item").innerHTML=`<span class="merchant-tile">${gearTile({id:"merchant",label:special.item.name},special.item)}</span>
    <span class="merchant-talk-what"><b>${esc(itemPublicName(special.item))}</b><small>${esc(typeof itemBaseName==="function"?itemBaseName(special.item):special.item.name)}</small></span>`;
  // Le premier choix prend le focus (sinon la case de l'objet le prendrait et sa carte couvrirait la réplique).
  $("merchant-talk-options").innerHTML=`<li><button type="button" data-merchant-special${short?" disabled":" autofocus"}>Je prends (${merchantAmount(special.price,short)} PO)</button></li>
    <li><button type="button" data-merchant-talk-close${short?" autofocus":""}>Pas aujourd’hui</button></li>`;
  const dialog=$("merchant-talk-dialog");
  if(!dialog.open) dialog.showModal();
}

function merchantTrade(kind,id){
  const village=merchantView.who==="village"||!merchantVisit();
  const rules=village?villageMarketRules():merchantRules(),options={renown:merchantRenown()};
  if(!rules) return;
  const result=kind==="buy"?rules.buy(game.campaign,id,options):kind==="special"?rules.buySpecial(game.campaign,options):rules.sell(game.campaign,id,options);
  if(!result.ok){ tavernLog(result.reason,"warn"); renderMerchant(); return; }
  const name=itemPublicName(result.item);
  if(typeof CampJournal!=="undefined") CampJournal.record({
    icon:"merchant",text:(kind==="sell"?"Vente · ":"Achat · ")+name,
    detail:result.merchant.name+" · "+(kind==="sell"?"+":"−")+fmt(result.price)+" PO"
  });
  tavernLog(kind==="sell"?`Vendu à ${result.merchant.name} : ${name} pour ${fmt(result.price)} PO.`:`Acheté à ${result.merchant.name} : ${name} pour ${fmt(result.price)} PO.`,"gear");
  saveGame();
  renderGame();
}

// Bois et pierre (Idan, 2026-12-23) : des lots de 100, au cours du jour.
function villageGoodsTrade(kind,res){
  const rules=villageMarketRules();
  if(!rules) return;
  const lots=villageLotCount(document.querySelector?.(`[data-village-lots="${res}"]`));
  if(!Number.isSafeInteger(lots)||lots<1)return;
  const result=kind==="buy"?rules.buyLots(game.campaign,res,lots):rules.sellLots(game.campaign,res,lots);
  if(!result.ok){ tavernLog(result.reason,"warn"); renderMerchant(); return; }
  const label=VILLAGE_GOODS.find(([key])=>key===res)?.[1]||res,name=rules.merchant.name;
  if(typeof CampJournal!=="undefined") CampJournal.record({
    icon:"merchant",text:(kind==="sell"?"Vente · ":"Achat · ")+fmt(result.units)+" "+label.toLocaleLowerCase("fr"),
    detail:name+" · "+(kind==="sell"?"+":"−")+fmt(result.price)+" PO"
  });
  tavernLog(`${kind==="sell"?"Vendu à":"Acheté à"} ${name} : ${fmt(result.units)} ${label.toLocaleLowerCase("fr")} pour ${fmt(result.price)} PO.`,"gear");
  saveGame();
  renderGame();
}

function initializeMerchantUi(){
  document.addEventListener("input",event=>{
    if(event.target.matches?.("[data-village-lots]"))refreshVillageLots(event.target);
  });
  let turn;
  document.addEventListener("wheel",e=>{
    if(merchantView.tab!=="goods"&&merchantPage.total>1&&e.target.closest?.("#merchant-content .qm-columns"))(turn??=pageWheel(turnMerchantPage))(e);
  },{passive:false});
  document.addEventListener("keydown",e=>{
    const tile=e.target.closest?.("[data-merchant-pick]");
    if(tile&&["Enter"," "].includes(e.key)){e.preventDefault();tile.click();}
  });

  document.addEventListener("click",event=>{
    const who=event.target.closest?.("[data-merchant-who]");
    if(who){ merchantView.who=who.dataset.merchantWho; renderMerchant(); return; }
    const goods=event.target.closest?.("[data-village-buy],[data-village-sell]");
    if(goods&&!goods.disabled){ villageGoodsTrade(goods.dataset.villageBuy?"buy":"sell",goods.dataset.villageBuy||goods.dataset.villageSell); return; }
    const step=event.target.closest?.("[data-merchant-step]");
    if(step){turnMerchantPage(Number(step.dataset.merchantStep));return;}
    const pick=event.target.closest?.("[data-merchant-pick]");
    if(pick){pickMerchantItem(Number(pick.dataset.merchantPick));return;}
    if(event.target.closest?.("[data-merchant-talk]")){ openMerchantTalk(); return; }
    if(event.target.closest?.("[data-merchant-talk-close]")){ $("merchant-talk-dialog").close(); return; }
    const special=event.target.closest?.("[data-merchant-special]");
    if(special&&!special.disabled){ $("merchant-talk-dialog").close(); merchantTrade("special"); return; }
    const kind=event.target.closest?.("[data-merchant-kind]");
    if(kind){ resetMerchantPage(); merchantView.kind=kind.dataset.merchantKind; renderMerchant(); return; }
    const buy=event.target.closest?.("[data-merchant-buy]");
    if(buy&&!buy.disabled){ merchantTrade("buy",buy.dataset.merchantBuy); return; }
    const sell=event.target.closest?.("[data-merchant-sell]");
    if(sell&&!sell.disabled) merchantTrade("sell",sell.dataset.merchantSell);
  });
}

if(typeof document!=="undefined") initializeMerchantUi();
