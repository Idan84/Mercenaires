"use strict";

// Registre plein écran. Les pages, filtres et épingles appartiennent à cette vue,
// jamais à la sauvegarde. Les profils sont reconstruits au retour de la fiche.
const ROSTER_GROUPS=[
  ["Effectif","etat","affectation","role","tags","aptitudes"],
  ["Combat","en_main","predilection","armure_portee","sait_porter","ecoles","monture"],
  ["Origines","peuple","culture","ascendance"],
  ["Contrat","reputation","affinite","salaire"]
];
const ROSTER_PAGE=9;
const rosterGallery={page:0,subpage:0,choosing:false,pins:[],compare:true,spells:new Map(),campaign:null};
function rosterResetPage(){
  rosterGallery.page=0;
  rosterGallery.spells.clear();
}
function rosterPage(list,index,size=ROSTER_PAGE){
  const count=Math.max(1,Math.ceil(list.length/size));
  const page=Math.min(count-1,Math.max(0,index));
  return {page,count,items:list.slice(page*size,(page+1)*size)};
}
function rosterButton(action,label,cls="",value="",disabled=false,tip=""){
  return `<button type="button" class="${cls}" data-rg="${action}" data-rg-value="${esc(String(value))}"${disabled?" disabled":""}${tip?` data-bulle="${esc(tip)}" aria-label="${esc(tip)}"`:""}>${label}</button>`;
}
// Les flèches dorées du kit : celles de tous les parchemins (camp-buildings-ui.js, kitArrow).
function rosterArrow(right){
  return kitArrow(right);
}
function rosterSchoolIcon(name){
  return `<img src="assets/pictos/ecole-${pictoSlug(name)}.webp" alt="">`;
}

// Identifiants de tag-workshop.json. Les descendants (dont les tireurs d'élite)
// héritent du même dessin, même si les deux jeux d'armes ont changé.
const ROSTER_EMBLEMS=new Map([
  ["674uapot","competences/arbalete"],     // Arbalétrier
  ["degats-a-distance","competences/tir"], // Archer
  ["hi6gkpzw","competences/poudre"],       // Arquebusier
  ["4f29dawl","competences/poudre"],       // Canonnier
  ["usfefo5q","competences/poudre"],       // Tromblonnier
  ["8xuypvlj","competences/poudre"],       // Maître de la poudre noire
  ["ojkh06zu","competences/bouclier"],     // Roc

  ["vol","emblemes/vol"],
  ["regeneration","emblemes/regeneration"],
  ["amphibie","emblemes/amphibie"],
  ["3eo3yjmy","emblemes/brute"],         // Grosse Brute
  ["1b1t7f8y","emblemes/esquive"],       // Insaisissable
  ["6zp3q2r1","emblemes/cerveau"],       // Cerveau sur pattes
  ["r5i3na08","emblemes/doigts-agiles"],
  ["8a91th6k","emblemes/sixieme-sens"],
  ["a6g49n26","emblemes/chance"],        // Veinard
  ["mzc3vqjp","emblemes/bolide"],
  ["ko8qpwk8","emblemes/courage"],       // Sans peur
  ["02p1prii","emblemes/volonte"],       // Volonté de Fer
  ["i2f9v5k9","emblemes/effroi"],        // Effrayant
  ["481drl5g","emblemes/seduction"],     // Séducteur
  ["q78i7tqj","emblemes/feu"],           // Ignifugé
  ["swux6jo4","emblemes/foudre"],        // Paratonnerre
  ["ellzzuqw","emblemes/froid"],         // Frigorifugé
  ["9rvmbh6e","emblemes/poison"],        // Mithridatisé

  ["eclaireur","emblemes/eclaireur"],
  ["ypsqnotc","emblemes/piege"],         // Contrôleur du terrain
  ["yt48k9y9","emblemes/piege"],         // Poseur de pièges
  ["ivtpihp7","emblemes/demineur"]
]);
// Le premier tag retenu par le composeur donne le motif. On ne déduit rien
// du libellé, de son genre, ni de l'arme recommandée dans Compétences.
function rosterEmblem(p){
  const image=path=>`<img src="assets/fiche/${path}.webp" alt="">`;
  const skill=key=>image("competences/"+key);
  if(p.lineage[0]?.startsWith("consolation-")) return image("emblemes/tombe");
  const specific=p.lineage.find(id=>ROSTER_EMBLEMS.has(id));
  const motif=ROSTER_EMBLEMS.get(specific);
  // Les titres mixtes (Broyeur, Mastodonte…) gardent leur illustration de combat
  // même quand une autre branche leur transmet un trait comme Grosse Brute.
  if(motif?.startsWith("competences/")) return image(motif);
  const school=p.lineage.find(id=>/^ecole-[a-z]+$/.test(id));
  if(school) return rosterSchoolIcon(school.slice(6));
  if(p.role==="Soigneur") return rosterSchoolIcon("Vie");
  if(p.role==="Magie"||p.lineage.includes("magie")){
    const best=[...p.valeurs.ecoles].sort((a,b)=>p.scores.magie[b]-p.scores.magie[a])[0];
    return best?rosterSchoolIcon(best):skill("grimoire");
  }
  if(p.role==="Tank") return skill("bouclier");
  if(p.role==="Tireur"){
    const held=p.sets.flat();
    if(held.some(i=>martialWeaponFamily(i.name)==="Armes à feu")) return skill("poudre");
    return skill(held.some(i=>i.name==="Arbalète")?"arbalete":"tir");
  }
  if(p.role==="CAC"){
    const held=p.sets[0];
    if(held.some(i=>martialWeaponFamily(i.name)==="Boucliers")) return skill("bouclier");
    const weapon=game.referenceData.weapons?.rows?.find(w=>w.nom===held[0]?.name);
    return skill(held.length>1?"deux-armes":weapon?.prise==="2 mains"?"deux-mains":"une-main");
  }
  if(motif) return image(motif);
  return p.lineage.includes("commandement")?'<i class="crest" aria-hidden="true"></i>':"";
}
function rosterHeld(held,publicName=false){
  return held.map(i=>(publicName&&itemPublicName(i))||i.name||i.category).join(" et ")||ROSTER_MAINS_NUES;
}
function rosterRoleHtml(p,detail=false){
  const title=p.title;
  const tip=(title?.lines||[]).join("\n");
  const hands=p.sets.map((set,i)=>`Jeu ${i+1} · ${rosterHeld(set,true)}`).join("\n");
  return `<span class="role">${title?rosterEmblem(p):""}<span>
    ${title?`<span class="title-copy" data-bulle="${esc(tip)}">${esc(title.name)}</span>`:""}
    ${detail?"":`<small data-bulle="${esc(hands)}">${esc(rosterHeld(p.sets[0]))}</small>`}</span></span>`;
}
function rosterMetrics(p){
  const pay=p.capitaine?"":`<span class="coins" data-bulle="${MercenairesRecruitDialogue.dailySalary}"><img src="assets/hud/picto-or.webp" alt="">${fmt(p.tri.salary)} PO</span>`;
  const bond=p.lien?`<span class="bond" data-bulle="Affinité avec le capitaine · ${esc(p.lien.phrase||"")}"><img src="assets/ui/coeurs/plein.svg" alt="Affinité">${p.lien.filled}<small>/10</small></span>`:"";
  return `<span class="metrics">${renderReputationStars(p.character)}${p.capitaine?"<em>Capitaine</em>":pay+bond}</span>`;
}
function rosterPortrait(p){
  const c=p.character,s=rosterStatus(c);
  const color={fatigued:"gold",wounded:"red",steward:"blue",scheduled:"mission",away:"mission"}[s.kind]||"";
  const lieutenant=isCompanyLieutenant(c);
  const grade=p.capitaine?"Capitaine":lieutenant?`Lieutenant · aura +${fmt(lieutenantAura(c))} Courage`:"";
  return `<span class="face">${renderAvatar(c,{variant:"card",kind:"portrait"})}</span>
    <span class="ribbon ${color}" data-bulle="${esc(s.label)}">${esc(s.label)}</span>
    ${grade?`<span class="pin" data-bulle="${esc(grade)}">${p.capitaine?"♛":"✦"}</span>`:""}`;
}
function rosterCulture(p){
  const c=p.character;
  return esc([isCompanyLieutenant(c)?"Lieutenant":"",c.culture||c.people,c.ascendance].filter(Boolean).join(" · "));
}
function rosterCard(p,ranking){
  const {choosing,pins}=rosterGallery,marked=choosing&&pins.includes(p.id);
  const attr=choosing?`data-rg="pin" data-rg-value="${p.id}" aria-pressed="${marked}"`:`data-character-id="${p.id}"`;
  return `<button type="button" class="person${p.capitaine?" capt":""}${marked?" marked":""}" ${attr}>
    ${choosing?`<span class="pick">${marked?"✓":""}</span>`:""}${rosterPortrait(p)}
    <span class="content">
      <span><span class="name">${esc(p.nom)}</span><span class="culture">${rosterCulture(p)}</span></span>
      ${rosterRoleHtml(p)}${rosterRankLine(p,ranking)||rosterMetrics(p)}
    </span></button>`;
}

function rosterLine(key,value){
  return `<div class="row"><span>${key}</span><b>${esc(value||"—")}</b></div>`;
}
function rosterGrimoire(p,ranking){
  const c=p.character,M=magicRules(),unit={character:c,activeSet:1};
  const mana=Math.round(M.manaMax(unit));
  const known=[];
  for(const s of c.spells||[]){
    const row=game.referenceData.spells.rows.find(r=>r.code===s.code||r.nom===(s.name||s.nom));
    if((row?.ecole||s.school)!==ranking.nom) continue;
    const icon=row?.icone?`<img src="assets/${esc(row.icone)}" alt="">`:rosterSchoolIcon(ranking.nom);
    known.push(rosterLine(icon+esc(row?.nom||s.name||s.nom||s.code),`Niv. ${Math.max(1,Math.floor(Number(s.mastery)||1))}`));
  }
  const {items,page,count}=rosterPage(known,rosterGallery.spells.get(p.id)||0,3);
  const turn=n=>rosterButton("spell",rosterArrow(n>0),"",page+n,page+n<0||page+n>=count,n>0?"Sorts suivants":"Sorts précédents");
  return `<div class="study">${rosterSchoolIcon(ranking.nom)}${rosterRankLine(p,ranking)}</div>
    ${rosterLine("Mana",`${Math.min(mana,Math.round(M.currentMana(unit)))} / ${mana}`)}
    ${rosterLine("Puissance magique",fmt(Math.round(sheetEquippedValue(c,"Puissance magique"))))}
    <h3>Sorts connus ${count>1?`<span>${turn(-1)} ${page+1} / ${count} ${turn(1)}</span>`:""}</h3>
    ${items.join("")||"Aucun sort de cette école."}`;
}
function rosterDetail(p,ranking){
  const v=p.valeurs;
  const body=ranking?.groupe==="magie"?rosterGrimoire(p,ranking):
    rosterLine("En main",rosterHeld(p.sets[0]))+
    rosterLine("Arme de prédilection",rosterPredilection(p.character).join(" et "))+
    rosterLine("Armure portée",v.armure_portee.join(", "))+rosterLine("Écoles",v.ecoles.join(", ")||"Aucune")+
    rosterLine("Rôle",v.role.join(" · "))+rosterLine("Compagnon",v.monture.filter(m=>m!==ROSTER_APPRIVOISEE).join(", "))+rosterRankLine(p,ranking);
  return `<article class="bio" data-rg-member="${p.id}">
    <div class="bioface">${rosterPortrait(p)}<div class="biotext">
      <h2>${esc(p.nom)}</h2><i>${rosterCulture(p)}</i>${rosterRoleHtml(p,true)}${rosterMetrics(p)}
    </div></div><div class="sheet">${body}</div>
    <button type="button" data-character-id="${p.id}" class="action cap-btn">Voir la fiche</button></article>`;
}

function rosterActiveFilters(){
  return ROSTER_FACETS.flatMap(f=>(rosterFacetSelection[f.cle]||[]).map(value=>({f,value})));
}
function rosterToolbar(view,total,manual){
  if(manual) return rosterButton("cancel","‹  Retour à la liste","sel cap-btn rouge")+"<strong>Comparaison</strong>";
  const filters=rosterActiveFilters();
  if(filters.length||rosterFacetSearch){
    const chips=filters.slice(0,2).map(({f,value},i)=>rosterButton("remove",esc(value)+"  ×","chip",i,false,`Retirer · ${f.titre} · ${value}`));
    return `<strong>${view.liste.length} sur ${total}</strong>`+chips.join("")+
      (filters.length>2?rosterButton("all","+"+(filters.length-2),"chip"):"")+rosterButton("reset","Tout effacer","reset");
  }
  const quick=[["Disponible","Disponibles"],["Fatigué","Fatigués"],["Blessé","Blessés"],["En mission","En mission"]];
  return rosterButton("reset",`Tous <b>${total}</b>`,"sel cap-btn rouge")+quick.map(([k,label])=>{
    const n=view.nombres.etat.get(k)||0;
    return rosterButton("state",`${label}<b>${n}</b>`,"",k,!n);
  }).join("");
}
function rosterFilters(view,info){
  const key=rosterFacetOpen;
  if(!key) return ROSTER_GROUPS.map(([name,...keys])=>`<h3 class="group">${name}</h3>`+keys.map(k=>{
    const n=rosterFacetSelection[k]?.length;
    return rosterButton("facet",ROSTER_FACETS.find(f=>f.cle===k).titre+(n?`<span>${n}</span>`:"")+"<i>›</i>","facet",k);
  }).join("")).join("");
  const facet=ROSTER_FACETS.find(f=>f.cle===key),counts=view.nombres[key];
  const options=rosterFacetValues(facet,counts,info);
  const {items,page,count}=rosterPage(options,rosterGallery.subpage);
  rosterGallery.subpage=page;
  const rows=items.map(v=>{
    const on=rosterFacetSelection[key]?.includes(v);
    const icon=key==="ecoles"?rosterSchoolIcon(v):"";
    return rosterButton("choose",`<i>${on?"✓":""}</i>${icon}<span>${esc(v)}</span><b>${counts.get(v)}</b>`,
      "choice"+(on?" on":""),v,!on&&!counts.get(v));
  });
  const note={ecoles:"Connaît au moins un sort de l’école.",en_main:"Armes des deux jeux d’équipement."}[key];
  return rosterButton("facet","‹   Tous les filtres","tofilters")+
    `<h3 class="f-title">${facet.titre}</h3>${note?`<p class="note">${note}</p>`:""}${rows.join("")||"Aucune option."}
    ${count>1?rosterPager("more",page,count):""}
    <div class="apply">${rosterButton("reset","Tout effacer","action cap-btn","",!rosterFacetSearch&&!rosterActiveFilters().length)}</div>`;
}
function rosterPager(action,page,count){
  return `<div class="summary">${rosterButton(action,"‹","",page-1,!page,"Page précédente")}
    ${page+1} / ${count}${rosterButton(action,"›","",page+1,page===count-1,"Page suivante")}</div>`;
}
function rosterFooter(nb,page,count,manual,duo){
  const {choosing,pins,info}=rosterGallery;
  const first=choosing&&info.profiles.find(p=>p.id===pins[0]);
  const text=choosing?(first?esc(first.nom)+" · Choisir le second":"Choisir deux portraits"):
    nb?`${page*ROSTER_PAGE+1} – ${Math.min(nb,(page+1)*ROSTER_PAGE)} sur ${nb}`:"";
  let buttons="";
  if(count>1){
    const start=Math.max(0,Math.min(page-2,count-5));
    buttons=rosterButton("page",rosterArrow(false),"",page-1,!page,"Page précédente");
    for(let i=start;i<Math.min(count,start+5);i++) buttons+=rosterButton("page",i+1,i===page?"sel":"",i);
    buttons+=rosterButton("page",rosterArrow(true),"",page+1,page===count-1,"Page suivante");
  }else if(nb===2&&!manual&&!choosing) buttons=rosterButton("duo",duo?"Vue en cartes":"Comparer","action cap-btn");
  const action=choosing?rosterButton("cancel","Annuler","cancel"):
    !manual&&nb>2?rosterButton("compare","Comparer deux membres","action cap-btn"):"";
  return `<span class="count">${text}</span>${buttons}<span class="hint">${action}</span>`;
}

// Classer par : les familles et métiers proviennent des mêmes options que la fiche.
// Le groupe choisi reste à gauche, ses valeurs restent accessibles par pages.
function rosterMenu(mode,group=0,index=0){
  const dialog=$("roster-menu"),all=mode==="all";
  const select=$("roster-sort"),groups=[...select.querySelectorAll("optgroup")];
  const names=["Contrat",...groups.map(g=>g.label)];
  const opts=group?groups[group-1].children:[...select.children].filter(c=>c.tagName==="OPTION");
  const choices=all?rosterActiveFilters().map(({f,value},i)=>rosterButton("remove",esc(f.titre+" · "+value)+" ×","chip",i)):
    [...opts].map(o=>rosterButton("order",(o.value.startsWith("magie:")?rosterSchoolIcon(o.text):"")+esc(o.text),o.selected?"on":"",o.value));
  const {items,page,count}=rosterPage(choices,index,12);
  const nav=names.map((name,i)=>rosterButton("group",esc(name),i===group?"on":"",i)).join("");
  dialog.dataset.group=group;
  dialog.innerHTML=`<h2 class="fleur" id="roster-menu-title">${all?"Filtres actifs":"Classer par"}</h2>
    ${rosterButton("close","×","x croix","",false,"Fermer")}
    ${all?`<div class="taglist">${items.join("")}</div>`:`<div class="cols"><div>${nav}</div><div>${items.join("")}</div></div>`}
    ${count>1?rosterPager(all?"tagsPage":"orderPage",page,count):""}`;
  if(!dialog.open) dialog.showModal();
  dialog.querySelector(".x").focus();
}

// Aussi pour la fenêtre des lieutenants, aux mêmes cartes (lieutenant-ui.js).
function rosterFit(panel=$("roster-panel")){
  if(!panel?.offsetWidth) return;
  const labels=panel.querySelectorAll("#roster-company-link,.name,.title-copy,.culture,.role small,.ribbon,.choice span,.rank>span,.row b,.biotext h2,.key span,.f-title,.count");
  for(const node of labels) node.style.fontSize="";
  // Une passe de mesure commune pour les noms longs, y compris après chargement des polices.
  const metrics=[...labels].map(n=>[n,n.clientWidth,n.scrollWidth,parseFloat(getComputedStyle(n).fontSize)]);
  for(const [n,w,full,size] of metrics){
    if(w&&full>w+1){
      n.style.fontSize=Math.max(16,Math.floor(size*w/full))+"px";
      if(!n.dataset.bulle) n.dataset.bulle=n.textContent;
    }
  }
}

function rosterPaint(){
  const g=rosterGallery,{info,view}=g;
  const manual=g.pins.length===2,all=manual?info.profiles.filter(p=>g.pins.includes(p.id)):view.liste;
  const list=manual?MercenairesRosterFacets.sort(all,{cle:rosterSortKey,descendant:rosterSortDescending}):all;
  const duo=manual||(!g.choosing&&list.length===2&&g.compare);
  const {page,count,items}=rosterPage(list,g.page);
  if(!manual) g.page=page;
  const order=$("roster-sort");
  $("roster-order").innerHTML=`<span>${esc(order.options[order.selectedIndex].text)}</span><img src="assets/kit/fleches/bas.webp" alt="">`;
  $("roster-sort-direction").classList.toggle("asc",!rosterSortDescending);
  $("roster-active").innerHTML=rosterToolbar(view,info.profiles.length,manual);
  $("roster-facets").innerHTML=rosterFilters(view,info);
  let html;
  if(!list.length){
    html=`<div class="noresult">Aucun membre ne correspond à la recherche.${rosterButton("reset","Effacer les filtres","action cap-btn")}</div>`;
  }else if(duo||(!g.choosing&&list.length===1)){
    const schools=rosterFacetSelection.ecoles||[];
    const school=schools.length===1&&schools[0];
    const ranking=school&&!view.classement?{groupe:"magie",nom:school,rangs:MercenairesRosterFacets.ranks(info.profiles,"magie",school)}:view.classement;
    html=`<div class="${duo?"duo":"solo"}">${items.map(p=>rosterDetail(p,ranking)).join("")}</div>`;
  }else html=`<div class="cards">${items.map(p=>rosterCard(p,view.classement)).join("")}</div>`;
  $("initial-squad").innerHTML=html;
  $("roster-pages").innerHTML=rosterFooter(list.length,page,count,manual,duo);
  rosterFit();
}
function rosterRefresh(){
  const g=rosterGallery;
  g.view=MercenairesRosterFacets.view(g.info.profiles,ROSTER_FACETS,rosterFacetSelection,
    {recherche:rosterFacetSearch,cle:rosterSortKey,descendant:rosterSortDescending});
  rosterPaint();
}
function renderRosterWithFacets(members){
  if(typeof MercenairesRosterFacets==="undefined") return false;
  if(document.body.dataset.campScene!=="mercenaries") return true;
  const g=rosterGallery;
  if(g.campaign!==game.campaign){
    g.campaign=game.campaign;
    rosterStyleCache.parMembre.clear();
    rosterFacetSelection={};
    rosterFacetOpen=rosterFacetSearch=$("roster-search").value="";
    rosterResetPage();
    g.pins=[];g.choosing=false;g.compare=true;
  }
  if(g.pins.some(id=>!members.some(c=>c.id===id))) g.pins=[];
  g.info=rosterFacetProfiles(members);
  renderRosterClassement(g.info);
  rosterRefresh();
  return true;
}


function rosterBack(){
  const g=rosterGallery;
  if(g.choosing||g.pins.length){ g.choosing=false;g.pins=[]; }
  else if(rosterFacetOpen) rosterFacetOpen="";
  else return false;
  rosterPaint();
  return true;
}
function rosterFilterChanged(){
  rosterResetPage();
  rosterGallery.compare=true;
  if(!rosterGallery.choosing) rosterGallery.pins=[];
  rosterRefresh();
}
function rosterToggle(key,value){
  const values=new Set(rosterFacetSelection[key]||[]);
  if(values.has(value)) values.delete(value);else values.add(value);
  if(values.size) rosterFacetSelection[key]=[...values];
  else delete rosterFacetSelection[key];
  rosterFilterChanged();
}
function rosterClick(event){
  const menu=$("roster-menu"),g=rosterGallery;
  const button=event.target.closest("[data-rg]");
  if(!button||button.disabled) return;
  const {rg,rgValue:v}=button.dataset;
  switch(rg){
    case "sort":{
      const select=$("roster-sort"),option=select.options[select.selectedIndex];
      return rosterMenu("sort",[...select.querySelectorAll("optgroup")].indexOf(option.parentElement)+1);
    }
    case "group":return rosterMenu("sort",Number(v));
    case "all":return rosterMenu("all");
    case "tagsPage":return rosterMenu("all",0,Number(v));
    case "orderPage":return rosterMenu("sort",Number(menu.dataset.group),Number(v));
    case "close":return menu.close();
    case "order":
      menu.close();
      rosterSortDescending=true;
      $("roster-sort").value=v;
      $("roster-sort").dispatchEvent(new Event("change"));
      return;
    case "reset":
      rosterFacetOpen=rosterFacetSearch=$("roster-search").value="";
      rosterFacetSelection={};
      return rosterFilterChanged();
    case "remove":{
      if(menu.open) menu.close();
      const {f,value}=rosterActiveFilters()[Number(v)];
      return rosterToggle(f.cle,value);
    }
    case "state":return rosterToggle("etat",v);
    case "choose":return rosterToggle(rosterFacetOpen,v);
    case "facet":
      rosterFacetOpen=v;
      g.subpage=0;
      // Éviter de calculer le style de toute la compagnie tant que le joueur n'en a pas besoin.
      if(v==="predilection") return renderMercenaryRoster();
      break;
    case "more":g.subpage=Number(v);break;
    case "page":g.page=Number(v);break;
    case "spell":g.spells.set(Number(button.closest("[data-rg-member]").dataset.rgMember),Number(v));break;
    case "compare":g.pins=[];g.choosing=true;break;
    case "cancel":return rosterBack();
    case "pin":
      if(g.pins.includes(Number(v))) g.pins=[];
      else g.pins.push(Number(v));
      if(g.pins.length===2) g.choosing=false;
      break;
    case "duo":g.compare=!g.compare;break;
    default:return;
  }
  rosterPaint();
}
function bindRosterFacets(){
  const panel=$("roster-panel"),menu=$("roster-menu");
  const visible=()=>document.body.dataset.screen==="camp"&&document.body.dataset.campScene==="mercenaries";
  panel.addEventListener("click",rosterClick);
  $("roster-search").addEventListener("input",event=>{
    rosterFacetSearch=event.target.value;
    rosterFilterChanged();
  });
  $("character-dialog").addEventListener("close",()=>{ if(visible()) renderMercenaryRoster(); });
  const turn=(action,n)=>{
    const buttons=panel.querySelectorAll(`[data-rg="${action}"]`);
    const target=buttons[n>0?buttons.length-1:0];
    if(target&&!target.disabled) target.click();
  };
  document.addEventListener("keydown",event=>{
    if(!visible()||document.querySelector("dialog[open]")||event.target.closest("input,textarea,select")||event.altKey||event.ctrlKey||event.metaKey) return;
    if(event.key==="ArrowLeft"||event.key==="ArrowRight"){
      event.preventDefault();
      turn("page",event.key==="ArrowLeft"?-1:1);
    }
  });
  let last=0;
  panel.addEventListener("wheel",event=>{
    if(!event.deltaY||!visible()) return;
    event.preventDefault();
    if(Date.now()-last<180) return;
    last=Date.now();
    if(menu.open) turn(menu.querySelector('[data-rg="tagsPage"]')?"tagsPage":"orderPage",event.deltaY);
    else if(event.target.closest("aside")) turn("more",event.deltaY);
    else{
      const bio=event.target.closest(".bio");
      if(bio){
        const buttons=bio.querySelectorAll('[data-rg="spell"]');
        buttons[event.deltaY>0?1:0]?.click();
      }else turn("page",event.deltaY);
    }
  },{passive:false});
  document.fonts?.ready.then(()=>{ if(visible()) rosterFit(); });
}

