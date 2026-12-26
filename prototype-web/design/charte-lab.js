"use strict";

// Design Lab — onglet Charte (Idan, 2026-11-15 : « est-ce qu'il faut pas intégrer cette partie charte avec le design
// lab ? »). La charte graphique du jeu (dossier charte/ du dépôt, mis en ligne dans /charte/ par scripts/build-site.sh) :
// ses règles, ses couleurs (dont les trois tons des 32 cultures), ses styles de texte, ses ombres et ses composants.
// Sur le même site que le jeu : les images des aperçus sont celles du jeu. Lecture seule : un changement passe par le
// dépôt (charte/, scripts/build-charte.js) ; sauf les couleurs des cultures, qui se règlent ici (Idan, 2026-12-26 : « On
// garde uniquement la partie réglage des couleurs dans le design lab ») : une couleur par culture, enregistrée sur
// Hostinger (design/api/couleurs.php → media/couleurs-cultures/), qui prime sur celle du dépôt dans le jeu
// (reference-data.js, loadCultureColors).
const CharteLab=(()=>{
  const html=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const anchor=key=>"charte-"+key;
  const BASE="/charte/";
  // Les aperçus (charte/components/<Comp>/preview.html, rendus autonomes dans /charte/site/) et leur hauteur.
  const COMPONENTS=[
    {key:"Bouton",title:"Bouton",height:390},
    {key:"Parchemin",title:"Parchemin",height:780},
    {key:"Filets",title:"Filets",height:470},
    {key:"FicheAuSurvol",title:"Fiche au survol",height:820}
  ];
  const SECTIONS=[
    {key:"regles",title:"Règles d'usage"},
    {key:"couleurs",title:"Couleurs"},
    {key:"cultures",title:"Couleurs des cultures"},
    {key:"typo",title:"Styles de texte"},
    {key:"ombres",title:"Ombres"},
    {key:"composants",title:"Composants"}
  ];

  function loadFonts(){
    if(document.getElementById("charte-fonts")) return;
    const link=document.createElement("link");
    link.id="charte-fonts";link.rel="stylesheet";
    link.href="https://fonts.googleapis.com/css2?family=Cinzel:wght@700&family=EB+Garamond:ital,wght@0,500;0,600;0,700;1,500&display=swap";
    document.head.append(link);
  }

  // Le réglage des couleurs : celles du dépôt (data/culture-colors.json), la dernière version enregistrée et les
  // changements pas encore enregistrés.
  const COULEURS_URL="api/couleurs.php",HEX=/^#[0-9a-f]{6}$/i;
  const reglage={rows:[],depot:{},saved:{},edits:{},version:0,date:null,etat:"",erreur:false,occupe:false};
  async function loadCouleurs(){
    const table=await fetch("/data/culture-colors.json",{cache:"no-store"}).then(r=>r.ok?r.json():null).catch(()=>null);
    reglage.rows=(table?.rows||[]).filter(r=>r.cle&&HEX.test(r.couleur||""));
    reglage.depot=Object.fromEntries(reglage.rows.map(r=>[r.cle,r.couleur.toLowerCase()]));
    const live=await fetch("/media/couleurs-cultures/actuel.json?t="+Date.now(),{cache:"no-store"})
      .then(r=>r.ok&&/json/i.test(r.headers.get("content-type")||"")?r.json():null).catch(()=>null);
    const couleurs=live&&live.couleurs&&typeof live.couleurs==="object"&&!Array.isArray(live.couleurs)?live.couleurs:{};
    reglage.saved=Object.fromEntries(Object.entries(couleurs).filter(([cle,hex])=>reglage.depot[cle]&&HEX.test(hex)).map(([cle,hex])=>[cle,hex.toLowerCase()]));
    reglage.version=Number.isInteger(live?.version)?live.version:0;
    reglage.date=live?.date||null;
    reglage.edits={};reglage.etat="";reglage.erreur=false;
  }
  const enregistree=cle=>reglage.saved[cle]||reglage.depot[cle];
  const couleur=cle=>reglage.edits[cle]||enregistree(cle);
  const changees=()=>reglage.rows.filter(r=>couleur(r.cle)!==enregistree(r.cle)).length;

  async function compute(){
    loadFonts();
    const get=async(file,as)=>{const r=await fetch(BASE+file,{cache:"no-store"});if(!r.ok) throw new Error("Charte : "+file+" introuvable ("+r.status+")");return r[as]();};
    const [tokens,readme]=await Promise.all([get("tokens.json","json"),get("README.md","text"),loadCouleurs()]);
    return {tokens,readme};
  }

  // Une ligne par culture : la texture de sa barre du camp, son nom, le cuir de la fiche au survol à sa couleur (le même
  // mélange que .hc-leather), le nuancier et le code ; « Dépôt » remet la couleur du dépôt.
  function ligne(row){
    const cle=row.cle,hex=couleur(cle),depot=reglage.depot[cle],change=hex!==enregistree(cle);
    return `<div class="couleurs-ligne${change?" is-change":""}" data-couleur-ligne="${html(cle)}">
      <span class="couleurs-barre" style="background-image:url('/assets/hud/barres/${html(cle)}/center.webp')"></span>
      <strong>${html(row.nom)}</strong>
      <span class="couleurs-cuir" style="--c:${html(hex)}"></span>
      <input type="color" value="${html(hex)}" data-couleur-choix="${html(cle)}" aria-label="Couleur · ${html(row.nom)}">
      <input type="text" value="${html(hex)}" maxlength="7" spellcheck="false" data-couleur-hex="${html(cle)}" aria-label="Code · ${html(row.nom)}">
      <button type="button" class="couleurs-depot" data-couleur-depot="${html(cle)}"${hex===depot?" hidden":""}>Dépôt ${html(depot)}</button>
    </div>`;
  }
  function etat(){
    const n=changees();
    if(reglage.etat) return reglage.etat;
    const base=reglage.version?`Version ${reglage.version}${reglage.date?" du "+new Date(reglage.date).toLocaleString("fr-FR",{dateStyle:"short",timeStyle:"short"}):""}`:"Couleurs du dépôt (rien d'enregistré)";
    return n?`${base} · ${n} changement${n>1?"s":""} à enregistrer`:base;
  }
  function couleursHtml(){
    if(!reglage.rows.length) return `<p class="cov-intro">Table des couleurs des cultures introuvable.</p>`;
    const n=changees();
    return `<div class="couleurs-reglage" id="couleurs-reglage">
      <div class="couleurs-outils">
        <span class="couleurs-etat${reglage.erreur?" is-erreur":""}" data-couleurs-etat>${html(etat())}</span>
        <input type="text" class="couleurs-note" data-couleurs-note maxlength="500" placeholder="Note (facultative)">
        <button type="button" data-couleurs-annuler${n&&!reglage.occupe?"":" disabled"}>Annuler</button>
        <button type="button" class="couleurs-enregistrer" data-couleurs-enregistrer${n&&!reglage.occupe?"":" disabled"}>Enregistrer</button>
      </div>
      <div class="couleurs-liste">${reglage.rows.map(ligne).join("")}</div>
    </div>`;
  }
  function peindre(){
    const box=document.getElementById("couleurs-reglage");
    if(!box) return;
    const note=box.querySelector("[data-couleurs-note]")?.value||"";
    box.outerHTML=couleursHtml();
    const fresh=document.getElementById("couleurs-reglage")?.querySelector("[data-couleurs-note]");
    if(fresh) fresh.value=note;
  }
  // Une couleur changée : la ligne et la barre d'outils, sans redessiner le nuancier qu'on tient.
  function choisir(cle,hex,source){
    if(!reglage.depot[cle]||!HEX.test(hex)) return;
    hex=hex.toLowerCase();
    if(hex===enregistree(cle)) delete reglage.edits[cle]; else reglage.edits[cle]=hex;
    reglage.etat="";reglage.erreur=false;
    const row=document.querySelector(`[data-couleur-ligne="${cle}"]`);
    if(row){
      row.classList.toggle("is-change",hex!==enregistree(cle));
      row.querySelector(".couleurs-cuir")?.style.setProperty("--c",hex);
      const choix=row.querySelector("[data-couleur-choix]"),code=row.querySelector("[data-couleur-hex]"),depot=row.querySelector("[data-couleur-depot]");
      if(choix&&source!=="choix") choix.value=hex;
      if(code&&source!=="hex") code.value=hex;
      if(depot) depot.hidden=hex===reglage.depot[cle];
    }
    const box=document.getElementById("couleurs-reglage"),n=changees();
    if(box){
      const e=box.querySelector("[data-couleurs-etat]");
      if(e){ e.textContent=etat();e.classList.remove("is-erreur"); }
      for(const b of box.querySelectorAll("[data-couleurs-annuler],[data-couleurs-enregistrer]")) b.disabled=!n||reglage.occupe;
    }
  }
  async function enregistrer(){
    const note=document.querySelector("[data-couleurs-note]")?.value||"";
    // Seules les couleurs qui diffèrent du dépôt sont gardées : une culture remise au dépôt suit ensuite le dépôt.
    const couleurs=Object.fromEntries(reglage.rows.map(r=>[r.cle,couleur(r.cle)]).filter(([cle,hex])=>hex!==reglage.depot[cle]));
    reglage.occupe=true;reglage.etat="Enregistrement…";reglage.erreur=false;peindre();
    try{
      const r=await fetch(COULEURS_URL,{method:"POST",headers:{"Content-Type":"application/json","X-Depot":"1"},credentials:"same-origin",
        body:JSON.stringify({version:reglage.version,couleurs,note})});
      const res=await r.json().catch(()=>({ok:false,erreur:"Réponse illisible ("+r.status+")."}));
      if(res.ok){
        reglage.saved=couleurs;reglage.edits={};reglage.version=res.fiche.version;reglage.date=res.fiche.date;
        reglage.etat=`Version ${res.fiche.version} enregistrée : le jeu la prend au prochain chargement.`;
      }else{
        reglage.etat=res.conflit?"Les couleurs ont été enregistrées ailleurs entre-temps : recharge la page (tes changements seront perdus).":res.erreur||"Échec de l'enregistrement.";
        reglage.erreur=true;
      }
    }catch(error){
      reglage.etat="Enregistrement impossible : "+error.message;reglage.erreur=true;
    }
    reglage.occupe=false;peindre();
  }
  if(typeof document!=="undefined"){
    document.addEventListener("input",event=>{
      const t=event.target;
      if(t.matches?.("[data-couleur-choix]")) choisir(t.dataset.couleurChoix,t.value,"choix");
      else if(t.matches?.("[data-couleur-hex]")){ const v=t.value.trim();if(HEX.test(v)) choisir(t.dataset.couleurHex,v,"hex"); }
    });
    document.addEventListener("click",event=>{
      const t=event.target.closest?.("[data-couleur-depot],[data-couleurs-annuler],[data-couleurs-enregistrer]");
      if(!t||t.disabled) return;
      if(t.dataset.couleurDepot){ choisir(t.dataset.couleurDepot,reglage.depot[t.dataset.couleurDepot],"");peindre(); }
      else if(t.matches("[data-couleurs-annuler]")){ reglage.edits={};reglage.etat="";reglage.erreur=false;peindre(); }
      else enregistrer();
    });
  }

  function section(key,title,body,intro){
    return `<section class="cov-people charte-section" id="${anchor(key)}"><h3>${html(title)}</h3>${intro?`<p class="cov-intro">${intro}</p>`:""}${body}</section>`;
  }

  function colors(tokens){
    return `<div class="charte-swatches">${tokens.map(t=>`<div class="charte-swatch"><span style="background:${html(t.value)}"></span>
      <div><strong>${html(t.name)}</strong><code>${html(t.value)}</code><small>${html(t.usage)}</small></div></div>`).join("")}</div>`;
  }

  function typo(type){
    const rows=type.groups.flatMap(g=>g.styles.map(s=>{
      const family=type.families[s.family||g.family]||"";
      const css=[`font-family:${family}`,`font-size:${s.fontSize}`,`font-weight:${s.fontWeight}`,
        s.lineHeight!=null?`line-height:${s.lineHeight}`:"",s.letterSpacing?`letter-spacing:${s.letterSpacing}`:"",s.fontStyle?`font-style:${s.fontStyle}`:""].filter(Boolean).join(";");
      const spec=[s.fontSize,s.fontWeight,s.lineHeight!=null?"interligne "+s.lineHeight:"",s.letterSpacing?"espacement "+s.letterSpacing:"",s.fontStyle==="italic"?"italique":""].filter(Boolean).join(" · ");
      return `<div class="charte-type"><div class="charte-type-sample" style="${html(css)}">${html(s.sample)}</div>
        <div class="charte-type-meta"><strong>${html(s.name)}</strong><code>${html(spec)}</code><small>${html(s.usage)}</small></div></div>`;
    }));
    return `<div class="charte-types">${rows.join("")}</div>`;
  }

  function shadows(list){
    return `<div class="charte-swatches">${list.map(t=>`<div class="charte-swatch"><span class="charte-shadow" style="box-shadow:${html(t.value)}"></span>
      <div><strong>${html(t.name)}</strong><code>${html(t.value)}</code><small>${html(t.usage)}</small></div></div>`).join("")}</div>`;
  }

  function frame(key,title,height){
    return `<figure class="charte-frame"><figcaption>${html(title)}</figcaption>
      <iframe src="${BASE}site/${key}.html" title="${html(title)}" loading="lazy" style="height:${height}px"></iframe></figure>`;
  }

  function render(data){
    const t=data.tokens,all=t.color.tokens;
    const palette=all.filter(x=>!x.name.startsWith("culture-"));
    const rules=typeof markdown==="function"?markdown(data.readme):`<pre>${html(data.readme)}</pre>`;
    return `<p class="cov-intro">La charte graphique du jeu, rassemblée en un seul endroit : ce qui est validé. Avant de dessiner ou de
        coder un écran, on part d'ici. Pour changer une valeur : la demander à JC3 (elle vient du dépôt, <code>charte/</code>).</p>`
      +section("regles","Règles d'usage",`<div class="doc charte-rules">${rules}</div>`)
      +section("couleurs","Couleurs",colors(palette))
      +section("cultures","Couleurs des cultures",couleursHtml()+frame("Cultures","Les 32 cultures : picto, texture et ornement du titre, trois tons, phrase d'origine",2100),
        "Une couleur par culture, réglable ici : elle prime sur celle du dépôt dans le jeu et la Design Lab dès l'enregistrement. "
        +"Le carré de cuir la montre comme sur la fiche au survol. Plus bas, les trois tons de la charte, tirés de la texture de sa barre.")
      +section("typo","Styles de texte",typo(t.type))
      +section("ombres","Ombres",shadows(t.shadow.tokens),"Certaines s'emploient en ombre de texte ou en filtre (voir chaque usage) ; ici, toutes sous un carré.")
      +section("composants","Composants",COMPONENTS.map(c=>frame(c.key,c.title,c.height)).join(""));
  }

  function meta(data){
    const t=data.tokens;
    const cultures=t.color.tokens.filter(x=>x.name.startsWith("culture-")).length/3;
    const styles=t.type.groups.reduce((n,g)=>n+g.styles.length,0);
    return `${t.color.tokens.length-cultures*3} couleurs · ${cultures} cultures × 3 tons · ${styles} styles de texte · ${t.shadow.tokens.length} ombres`;
  }
  function nav(){ return SECTIONS.map(s=>({id:anchor(s.key),label:s.title,sub:"Charte"})); }

  return {compute,render,meta,nav,anchor,reglage};
})();
