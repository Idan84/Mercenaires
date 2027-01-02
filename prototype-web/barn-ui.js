"use strict";

// La Grange du dresseur (Idan, 2026-12-26 : « Pour la grange : On fait l'équivalent de la bibliothèque de l'école de
// Magie avec les avatars des montures, puis on choisit un mercenaire. Pour les salles de la grange, on fait comme les
// salles des écoles »).
// - Le hall : la ligne « Compagnons animaux » (Idan, 2026-12-27 : « On remplace Monture par compagnon animal..
//   Personne ne monte certains papillons ») : ceux de l'Intendance, sans maître ; elle ouvre leur registre, comme la
//   Bibliothèque de l'École : l'avatar de chacun (la case d'attente sans avatar), son nom, sa famille, son entretien, et
//   « Proposer à… ».
// - « Proposer à… » : les mercenaires par niveau décroissant dans la famille de la monture (Compagnon animal), avec leur
//   chance de l'apprivoiser en un jour (stable-ui.js, mountOfferOdds) ; un choix lui propose la monture, comme à
//   l'Intendance (deal-ui.js, runDeal : il accepte ou refuse).
// - Une salle (Les Écuries, le Chenil…) : son raccourci vers les compagnons de sa famille (camp-buildings.json,
//   entraine), grisé quand il n'y en a aucun.
// - « Apprivoiser » (Idan, 2026-12-29 : « Tu peux le mettre dans la grange et dans les salles de la grange, comme les
//   sorts ? ») : au hall et dans chaque salle, les compagnons qu'un mercenaire a reçus sans les avoir apprivoisés (ceux de
//   la famille de la salle), avec sa chance d'un jour ; « Apprivoiser » l'inscrit pour le lendemain matin, comme le menu
//   Discuter de sa fiche (stable-ui.js, startTaming ; règles : game-core/taming.js). Grisé quand il n'y en a aucun.
// Les briques « montures » et « montures_salle » (parchemin-ui.js ; pages « grange » et « salle_grange » de
// data/reference/parchemins.json) ; le registre s'ouvre par-dessus le parchemin, comme la Bibliothèque.
const barnUi=(()=>{
  const PAGE=4;
  // Le registre ouvert : la famille de la salle d'où l'on vient ("" : toutes), la monture à proposer, la page ; tame :
  // le registre « Apprivoiser ».
  let open=false,family="",offer=null,page=0,tame=false;
  function reset(){ open=false;family="";offer=null;page=0;tame=false; }
  const rules=()=>typeof stableRules==="function"?stableRules():null;
  // Les compagnons animaux sans maître : ceux de l'Intendance (comme son onglet Montures), d'une famille ou de tous.
  function mounts(c,only=""){
    const r=rules();
    if(!r?.isMount) return [];
    return (c.company.stock||[]).filter(i=>!i.forSale&&r.isMount(i)&&(!only||r.sheetOf(i)?.espece===only));
  }
  const familyOf=item=>rules()?.sheetOf(item)?.espece||item?.category||"";
  // Les compagnons reçus par un mercenaire, pas encore apprivoisés par lui : d'une famille ou de tous.
  function untamed(c,only=""){
    const r=rules();
    if(!r?.mountsOf) return [];
    return r.mountsOf(c).filter(i=>{ const owner=r.ownerOf(c,i); return owner&&i.tamedBy!==owner.id&&(!only||familyOf(i)===only); });
  }
  const TAME="Apprivoiser";
  const tameCount=n=>n?fmt(n)+" à apprivoiser":"Aucun à apprivoiser";
  const TITRE="Compagnons animaux";
  const count=n=>n?fmt(n)+" à l’Intendance":"Aucun à l’Intendance";
  // Son avatar (stables.js, avatarOf), sinon la case d'attente (Idan, 2026-12-26 : « si on attend des images ou des
  // pictos, on met un placeholder. Toujours »).
  function avatar(item){
    const src=rules()?.avatarOf?.(item)?.carre;
    return src?`<img class="barn-avatar" src="${esc(src)}" alt="">`:imageWaiting("barn-avatar");
  }

  function ledger(c){
    if(tame) return tameLedger(c);
    const list=mounts(c,family);
    const item=list.find(i=>String(i.id)===String(offer));
    if(item) return people(c,item);
    offer=null;
    const pages=Math.max(1,Math.ceil(list.length/PAGE));
    page=Math.min(page,pages-1);
    const nav=campPages(page,pages,'data-barn-step="-1"','data-barn-step="1"');
    const r=rules();
    const rows=list.slice(page*PAGE,(page+1)*PAGE).map(i=>{
      const sheet=r.sheetOf(i)||{},name=mountName(i);
      return `<article class="book barn-mount">${avatar(i)}<div><strong>${esc(name)}</strong>
        <em>${esc([i.petName?i.name:"",sheet.espece].filter(Boolean).join(" · "))}</em></div>
        <span>${fmt(r.upkeepOf(i))} PO par jour</span>
        <button type="button" class="cap-btn" data-barn-offer="${esc(i.id)}">Proposer à…</button></article>`;
    }).join("");
    return `<div class="plans-veil" data-barn-close aria-hidden="true"></div>
      <section class="dorm-sheet plans ledger" role="dialog" aria-modal="true" aria-labelledby="plans-title">
        <button type="button" class="plain-close croix" data-barn-close aria-label="Fermer">×</button>
        <header><h2 id="plans-title">${TITRE}</h2>${family?`<p>${esc(family)}</p>`:""}</header>
        ${rows||"<p>Aucun compagnon animal à l’Intendance.</p>"}${nav}
      </section>`;
  }
  // Les mercenaires, par niveau décroissant dans sa famille ; ceux qui ne peuvent rien recevoir aujourd'hui, grisés.
  function people(c,item){
    // Sa valeur dans la famille, comme la fiche la montre : famille + Compagnon animal (ui.js, shownSkillValue).
    const skill=familyOf(item),score=m=>Number(shownSkillValue(m,"animal",skill))||0;
    const deals=typeof dealRules==="function"?dealRules():null,INV=deals?.INVENTORY;
    const list=[...c.company.roster].sort((a,b)=>score(b)-score(a));
    const {entries,count:pages,current}=dispensaryUi.pageOf(list,page);
    page=current;
    const content=entries.map(m=>{
      const allowed=deals?deals.canDeal(c,m,INV):{ok:false,reason:""};
      const odds=typeof mountOfferOdds==="function"?mountOfferOdds(c,m,item):{label:""};
      return dispensaryUi.registerEntry(m,"data-barn-give","Proposer",allowed.ok?odds.label:allowed.reason,skill+" "+fmt(score(m)),!allowed.ok);
    }).join("");
    return dispensaryUi.registerHtml("Proposer « "+mountName(item)+" »","Par niveau décroissant en "+skill,
      content||"<p>Aucun mercenaire.</p>",page,pages,{close:"data-barn-back",prev:'data-barn-step="-1"',next:'data-barn-step="1"'});
  }

  // Le registre « Apprivoiser » : chaque compagnon, son mercenaire et sa chance d'un jour (ou ce qui l'en empêche, ou
  // son apprivoisement en cours) ; le bouton l'inscrit, l'annule ou le fait sortir (stable-ui.js).
  function tameLedger(c){
    const list=untamed(c,family),t=typeof tamingRules==="function"?tamingRules():null;
    const pages=Math.max(1,Math.ceil(list.length/PAGE));
    page=Math.min(page,pages-1);
    const nav=campPages(page,pages,'data-barn-step="-1"','data-barn-step="1"');
    const rows=list.slice(page*PAGE,(page+1)*PAGE).map(i=>{
      const owner=rules().ownerOf(c,i),current=tamingOf(c,i),check=t?t.canTame(c,owner,i.id):{ok:false,reason:""};
      const odds=check.ok?tamingOddsText(c,i):"";
      const state=current?(t.isPlanned(current)?"Entre demain matin":"Jour "+fmt(current.days+1))
        :check.ok?pct(t.dailyChance(c,{studentId:owner.id,mountId:i.id}).chance)+" % par jour":check.reason;
      const button=current
        ?`<button type="button" class="cap-btn" data-taming-stop="${esc(current.id)}">${t.isPlanned(current)?"Annuler":"Le faire sortir"}</button>`
        :`<button type="button" class="cap-btn" data-taming-start="${esc(i.id)}"${check.ok?"":" disabled"}${odds?` data-bulle="${esc(odds)}"`:""}>${TAME}</button>`;
      return `<article class="book barn-mount">${avatar(i)}<div><strong>${esc(mountName(i))}</strong>
        <em>${esc([owner.name,familyOf(i)].filter(Boolean).join(" · "))}</em></div>
        <span>${esc(state)}</span>${button}</article>`;
    }).join("");
    return `<div class="plans-veil" data-barn-close aria-hidden="true"></div>
      <section class="dorm-sheet plans ledger" role="dialog" aria-modal="true" aria-labelledby="plans-title">
        <button type="button" class="plain-close croix" data-barn-close aria-label="Fermer">×</button>
        <header><h2 id="plans-title">${TAME}</h2>${family?`<p>${esc(family)}</p>`:""}</header>
        ${rows||"<p>Aucun compagnon à apprivoiser.</p>"}${nav}
      </section>`;
  }

  // La ligne du hall : tous les compagnons animaux de l'Intendance.
  parcheminUi.brique("montures",({c})=>({
    html:dormitoryRow({attr:`data-barn-mounts="" aria-pressed="${open&&!tame&&!family}"`,icon:"compagnons",title:TITRE,sub:count(mounts(c).length),chevron:true}),
    fenetre:open&&!tame?ledger(c):""
  }));
  // « Apprivoiser » au hall : tous les compagnons à apprivoiser ; grisé sans compagnon.
  parcheminUi.brique("apprivoiser",({c})=>{
    const n=untamed(c).length;
    return {html:dormitoryRow({attr:`data-barn-tame="" aria-pressed="${open&&tame&&!family}"`,icon:"apprivoiser",title:TAME,sub:tameCount(n),
      chevron:true,disabled:!n}),fenetre:open&&tame?ledger(c):""};
  });
  // Le raccourci d'une salle bâtie : les compagnons de sa famille, grisé sans compagnon.
  parcheminUi.brique("montures_salle",({c,row,level})=>{
    if(!level||!row.entraine) return "";
    const n=mounts(c,row.entraine).length;
    return {html:dormitoryRow({attr:`data-barn-mounts="${esc(row.entraine)}" aria-pressed="${open&&!tame&&family===row.entraine}"`,icon:"compagnons",
      title:TITRE,sub:count(n),chevron:true,disabled:!n}),fenetre:open&&!tame?ledger(c):""};
  });
  // « Apprivoiser » dans une salle bâtie : les compagnons de sa famille ; grisé sans compagnon.
  parcheminUi.brique("apprivoiser_salle",({c,row,level})=>{
    if(!level||!row.entraine) return "";
    const n=untamed(c,row.entraine).length;
    return {html:dormitoryRow({attr:`data-barn-tame="${esc(row.entraine)}" aria-pressed="${open&&tame&&family===row.entraine}"`,icon:"apprivoiser",
      title:TAME,sub:tameCount(n),chevron:true,disabled:!n}),fenetre:open&&tame?ledger(c):""};
  });

  function show(key,taming=false){
    open=key!==null;family=open?key:"";offer=null;page=0;tame=open&&taming;
    if(open) presenceReset();
    renderBuildingPage();
  }
  // Échap : de la liste des mercenaires au registre, du registre au parchemin.
  function back(){
    if(!open) return false;
    if(offer){ offer=null;page=0;renderBuildingPage();return true; }
    show(null);return true;
  }
  function give(memberId){
    const c=game.campaign,item=mounts(c,family).find(i=>String(i.id)===String(offer));
    if(!item||typeof runDeal!=="function"||typeof dealRules!=="function") return;
    reset();
    runDeal({member:memberId,slot:dealRules().INVENTORY,stock:item.id});
  }
  function bind(box){
    if(!box) return;
    box.addEventListener("click",event=>{
      if(!box.classList.contains("training-building")) return;
      const t=event.target.closest?.("[data-barn-mounts],[data-barn-tame],[data-barn-close],[data-barn-back],[data-barn-offer],[data-barn-step],[data-barn-give]");
      if(!t||t.disabled) return;
      event.stopPropagation();
      if(t.dataset.barnMounts!==undefined) show(open&&!tame&&family===t.dataset.barnMounts&&!offer?null:t.dataset.barnMounts);
      else if(t.dataset.barnTame!==undefined) show(open&&tame&&family===t.dataset.barnTame?null:t.dataset.barnTame,true);
      else if(t.dataset.barnClose!==undefined) show(null);
      else if(t.dataset.barnBack!==undefined) back();
      else if(t.dataset.barnOffer){ offer=t.dataset.barnOffer;page=0;renderBuildingPage(); }
      else if(t.dataset.barnStep){ page=Math.max(0,page+Number(t.dataset.barnStep));renderBuildingPage(); }
      else if(t.dataset.barnGive) give(t.dataset.barnGive);
    });
  }
  return {reset,back,bind,mounts,untamed};
})();
