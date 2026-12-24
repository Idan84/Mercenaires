"use strict";

// Marchand du jour (doc 18 ; Idan, 2026-10-30 et 2026-10-31) : son portrait et son nom ; deux onglets, « Acheter » (son
// étal de 10 articles) et « Vendre » (le stock de l'Intendance, ses armes d'abord). Une case par objet, la carte d'objet
// au survol, le prix dessous. L'affinité et les chiffres de l'intendant ne sont pas affichés : seul son visage dit qu'il
// négocie. « Rien que pour toi, capitaine » : à +100 d'affinité, le bouton « Parler » s'allume ; sa réplique, l'objet,
// « Je prends » ou « Pas aujourd'hui ». Règles : game-core/merchants.js.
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

function renderMerchantHead(visit,subtitle=null){
  const m=visit.merchant,gold=Math.round(game.campaign.company.gold),steward=visit.steward;
  return `${renderMerchantPortrait(m)}
    <div class="merchant-name"><h2>${esc(m.name)}</h2><small>${esc(subtitle??(m.culture||m.people||""))}</small></div>
    ${visit.special?`<button type="button" class="talk-offer-btn merchant-talk-btn" data-merchant-talk title="${esc(m.name)} a quelque chose pour vous">Parler</button>`:""}
    ${steward?`<span class="merchant-steward" title="${esc(steward.name)} négocie pour vous">${steward.npc?oldStewardPortrait(steward,"compact"):renderAvatar(steward,{variant:"compact",kind:"portrait"})}</span>`:""}
    <span class="merchant-gold" title="Caisse de la compagnie"><b${gold<0?' class="is-negative"':""}>${fmt(gold)}</b> PO</span>`;
}

// Une case : l'objet (carte au survol), le nombre en pastille, le prix et le bouton.
function merchantAmount(price,short){
  return short?'<span class="merchant-price is-short">'+fmt(price)+'</span>':fmt(price);
}
function renderMerchantCard({item,count=1,price,action,attr,wanted=false,short=false,disabled=false,tip=""}){
  return `<li class="merchant-card${wanted?" merchant-card--wanted":""}"${wanted?` title="Ses armes : il en donne un bon prix"`:""}>
    <span class="merchant-tile">${gearTile({id:"merchant",label:item.name},item)}${count>1?`<span class="stock-count">${count}</span>`:""}</span>
    <b class="merchant-price${short?" is-short":""}">${price===null?"—":fmt(price)+" PO"}</b>
    <button type="button" class="merchant-action primary" ${attr}${disabled?" disabled":""}${tip?` title="${esc(tip)}"`:""}>${action}</button>
  </li>`;
}

// Deux objets identiques (même objet, même tier) forment une case « × 2 », comme à l'Intendance.
function merchantGroups(entries,itemOf){
  const groups=new Map();
  for(const entry of entries){
    const item=itemOf(entry),key=item.itemType+"|"+item.name+"|"+item.tier;
    if(!groups.has(key)) groups.set(key,{item,entry,count:0});
    groups.get(key).count+=1;
  }
  return [...groups.values()];
}

// Acheter : l'étal, du plus cher au moins cher ; « Acheter » prend un exemplaire.
function renderMerchantBuy(visit){
  const gold=game.campaign.company.gold;
  const rows=merchantGroups(visit.offers,o=>o.item).sort((a,b)=>(b.entry.price||0)-(a.entry.price||0));
  if(!rows.length) return `<p class="stock-empty">Étal vide</p>`;
  return `<ul class="merchant-grid">${rows.map(({item,entry,count})=>{
    const short=entry.price!==null&&gold<entry.price;
    return renderMerchantCard({item,count,price:entry.price,action:"Acheter",attr:`data-merchant-buy="${esc(entry.id)}"`,
      short,disabled:entry.price===null||short});
  }).join("")}</ul>`;
}

// Vendre : le stock de l'Intendance, par catégorie (onglets en icônes, comme à l'Intendance) ; ses armes d'abord, puis
// le prix. On vend un exemplaire à la fois : le prix affiché est celui du prochain.
const merchantKindOf=item=>item.forSale?"sale":typeof STOCK_KINDS!=="undefined"&&STOCK_KINDS.includes(item.itemType)?item.itemType:"weapon";
function renderMerchantKinds(items){
  if(typeof STOCK_TABS==="undefined") return "";
  const categories=items.some(i=>i.forSale)?[["sale","À vendre","coin"],...STOCK_TABS]:STOCK_TABS;
  const count=kind=>items.filter(item=>merchantKindOf(item)===kind).length;
  if(!count(merchantView.kind)) merchantView.kind=categories.find(([kind])=>count(kind))?.[0]||merchantView.kind;
  return `<div class="stock-tabs merchant-kinds" role="tablist">${categories.map(([kind,label,icon])=>{
    const active=kind===merchantView.kind,n=count(kind);
    return `<button type="button" role="tab" class="stock-tab${active?" active":""}" aria-selected="${active}" data-merchant-kind="${kind}" title="${label}" aria-label="${label} : ${n}"${n?"":" disabled"}>${kind==="sale"?"À vendre":gearIcon(icon)}<small>${n}</small></button>`;
  }).join("")}</div>`;
}
function renderMerchantSell(visit){
  const items=game.campaign.company.stock||[];
  if(!items.length) return `<p class="stock-empty">Rien à vendre</p>`;
  const kinds=renderMerchantKinds(items);
  const shown=typeof STOCK_TABS==="undefined"?items:items.filter(item=>merchantKindOf(item)===merchantView.kind);
  const rows=merchantGroups(shown,item=>item).map(g=>({...g,...visit.buyback(g.item)}))
    .sort((a,b)=>(b.specialty-a.specialty)||((b.price||0)-(a.price||0)));
  return `${kinds}<ul class="merchant-grid">${rows.map(r=>renderMerchantCard({item:r.item,count:r.count,price:r.price,action:"Vendre",
    attr:`data-merchant-sell="${esc(r.item.id)}"`,wanted:r.specialty,disabled:r.price===null,tip:r.price===null?"Il n’en veut pas":""})).join("")}</ul>`;
}

// Bois et pierre chez Serge : le cours du jour à l'unité et sa variation, la réserve de la compagnie, le nombre de lots
// de 100, « Acheter » et « Vendre » au prix du lot ; dessous, son avis sur demain (sa réplique du jour).
const villageUnit=price=>(Number(price)||0).toLocaleString("fr-FR",{minimumFractionDigits:2,maximumFractionDigits:2});
const villagePercent=change=>(Math.abs(Number(change)||0)*100).toLocaleString("fr-FR",{maximumFractionDigits:1});
function renderVillageGoods(visit){
  const c=game.campaign,gold=c.company.gold;
  return `<div class="village-goods">${VILLAGE_GOODS.map(([res,label,picto])=>{
    const q=visit.resources[res],have=Number(c.company[res])||0;
    const change=q.change?`<span class="village-change village-change--${q.change>0?"up":"down"}">${q.change>0?"+":"−"}${villagePercent(q.change)} %</span>`:"";
    return `<section class="village-good" aria-label="${esc(label)}">
        <header><img src="assets/hud/picto-${picto}.webp" alt=""><h3>${esc(label)}</h3>
          <span class="village-course"><b>${villageUnit(q.price)}</b> PO l’unité</span>${change}</header>
        <p class="village-stock">En réserve <b>${fmt(have)}</b></p>
        <div class="village-trade">
          <label>Lots de ${fmt(q.lot)} <input type="number" min="1" step="1" value="1" data-village-lots="${res}"></label>
          <button type="button" class="primary" data-village-buy="${res}"${gold<q.buy?" disabled":""}>Acheter · ${merchantAmount(q.buy,gold<q.buy)} PO</button>
          <button type="button" class="primary" data-village-sell="${res}"${have<q.lot?` disabled title="Il faut ${fmt(q.lot)} unités"`:""}>Vendre · ${fmt(q.sell)} PO</button>
        </div>
        ${q.opinion.text?`<blockquote class="village-opinion">« ${esc(q.opinion.text)} »</blockquote>`:""}
      </section>`;
  }).join("")}</div>`;
}
// La colonne des marchands : Serge, toujours là, et l'itinérant du jour quand il en passe un.
function renderMerchantList(itinerant,village,who){
  const pick=(key,m,sub)=>`<button type="button" class="merchant-pick${key===who?" active":""}" data-merchant-who="${key}" aria-pressed="${key===who}">
      ${renderMerchantPortrait(m)}<span><b>${esc(m.name)}</b><small>${esc(sub)}</small></span></button>`;
  return (village?pick("village",village.merchant,"Marchand du village"):"")
    +(itinerant?pick("itinerant",itinerant.merchant,itinerant.merchant.culture||itinerant.merchant.people||"De passage"):"");
}
function renderMerchant(){
  const c=game.campaign;
  // Le Marchand de la barre du bas (Idan, 2026-11-14) : grisé sans marchand ; Serge est toujours là (Idan, 2026-12-23).
  const hudButton=$("hud-merchant-btn");
  if(!c||!hudButton) return;
  const itinerant=merchantVisit(),village=villageVisit();
  hudButton.disabled=!itinerant&&!village;
  const here=[village,itinerant].filter(Boolean).map(v=>v.merchant.name);
  hudButton.title=here.length?(here.length>1?"Marchands : ":"Marchand : ")+here.join(", "):"Pas de marchand aujourd’hui";
  const who=merchantView.who==="itinerant"&&itinerant?"itinerant":merchantView.who==="village"&&village?"village":itinerant?"itinerant":village?"village":null;
  const visit=who==="village"?village:itinerant;
  const list=$("merchant-list");
  if(list) list.innerHTML=renderMerchantList(itinerant,village,who);
  const head=$("merchant-head"),tabs=$("merchant-tabs"),content=$("merchant-content");
  if(!visit){
    head.innerHTML=`<div class="merchant-name"><h2>Pas de marchand aujourd’hui</h2></div>`;
    tabs.innerHTML=content.innerHTML="";
    return;
  }
  head.innerHTML=renderMerchantHead(visit,who==="village"?"Marchand du village":null);
  const sections=[["buy","Acheter",visit.offers.length],["sell","Vendre",(c.company.stock||[]).length],
    ...(who==="village"?[["goods","Bois et pierre",null]]:[])];
  if(!sections.some(([tab])=>tab===merchantView.tab)) merchantView.tab="buy";
  tabs.innerHTML=sections.map(([tab,label,n])=>{
    const active=tab===merchantView.tab;
    return `<button type="button" role="tab" class="merchant-tab${active?" active":""}" aria-selected="${active}" data-merchant-tab="${tab}">${label}${n==null?"":`<small>${n}</small>`}</button>`;
  }).join("");
  content.innerHTML=merchantView.tab==="goods"?renderVillageGoods(visit):merchantView.tab==="sell"?renderMerchantSell(visit):renderMerchantBuy(visit);
}

// « Rien que pour toi, capitaine » : sa réplique (merchants.json, repliques.rien_que_pour_toi), l'objet et son prix.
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
  const lots=Math.max(1,Math.floor(Number(document.querySelector?.(`[data-village-lots="${res}"]`)?.value)||1));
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
  document.addEventListener("click",event=>{
    const who=event.target.closest?.("[data-merchant-who]");
    if(who){ merchantView.who=who.dataset.merchantWho; renderMerchant(); return; }
    const goods=event.target.closest?.("[data-village-buy],[data-village-sell]");
    if(goods&&!goods.disabled){ villageGoodsTrade(goods.dataset.villageBuy?"buy":"sell",goods.dataset.villageBuy||goods.dataset.villageSell); return; }
    const tab=event.target.closest?.("[data-merchant-tab]");
    if(tab){
      merchantView.tab=tab.dataset.merchantTab;
      if(merchantView.tab==="sell"&&game.campaign.company.stock?.some(i=>i.forSale)) merchantView.kind="sale";
      renderMerchant(); return;
    }
    if(event.target.closest?.("[data-merchant-talk]")){ openMerchantTalk(); return; }
    if(event.target.closest?.("[data-merchant-talk-close]")){ $("merchant-talk-dialog").close(); return; }
    const special=event.target.closest?.("[data-merchant-special]");
    if(special&&!special.disabled){ $("merchant-talk-dialog").close(); merchantTrade("special"); return; }
    const kind=event.target.closest?.("[data-merchant-kind]");
    if(kind){ merchantView.kind=kind.dataset.merchantKind; renderMerchant(); return; }
    const buy=event.target.closest?.("[data-merchant-buy]");
    if(buy&&!buy.disabled){ merchantTrade("buy",buy.dataset.merchantBuy); return; }
    const sell=event.target.closest?.("[data-merchant-sell]");
    if(sell&&!sell.disabled) merchantTrade("sell",sell.dataset.merchantSell);
  });
}

if(typeof document!=="undefined") initializeMerchantUi();
