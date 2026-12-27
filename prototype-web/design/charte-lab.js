"use strict";

// Design Lab — onglet Charte (Idan, 2026-11-15 : « est-ce qu'il faut pas intégrer cette partie charte avec le design
// lab ? »). La charte graphique du jeu (dossier charte/ du dépôt, mis en ligne dans /charte/ par scripts/build-site.sh) :
// ses règles, ses couleurs (dont les trois tons des 32 cultures), ses styles de texte, ses ombres et ses composants.
// Sur le même site que le jeu : les images des aperçus sont celles du jeu. Lecture seule : un changement passe par le
// dépôt (charte/, scripts/build-charte.js) ; sauf les couleurs des cultures, qui se règlent ici (Idan, 2026-12-26 : « On
// garde uniquement la partie réglage des couleurs dans le design lab ») : une couleur par culture, enregistrée sur
// Hostinger (design/api/couleurs.php → media/couleurs-cultures/), qui prime sur celle du dépôt dans le jeu
// (reference-data.js, loadCultureColors). Et le cuir de chaque culture (Idan, 2026-12-26 : « Taille du cuir. Voile sur le
// cuir. et couleur qui va teinter les cuirs de la culture ») : sa taille et son voile, la couleur de la culture le teinte
// (culture-cuirs.js).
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
  // Le style du HUD (Idan, 2026-12-26 : « on peut mettre en place à coté des couleurs de cultures une option HUD ? ») :
  // sombre (le HUD clair sur barre foncée), doré (celui des Grandes cités) ou personnalisé, avec trois couleurs.
  const HUD_STYLES=[["sombre","Sombre"],["dore","Doré"],["perso","Personnalisé"]];
  const HUD_CHAMPS=[["texte","Nom et date"],["fond","Fond des compteurs"],["chiffres","Chiffres"]];
  // Les couleurs proposées quand on passe en personnalisé : celles de l'aperçu validé pour la Nuit blanche (PR de Chatty
  // #1086 : bleu ardoise, compteurs bleus, chiffres blancs), sinon celles du HUD sombre.
  const HUD_PROPOSE={"empire-de-la-nuit-blanche":{texte:"#16334c",fond:"#446880",chiffres:"#ffffff"}};
  const HUD_SOMBRE={texte:"#ffe1ac",fond:"#3a2a1e",chiffres:"#f4e5c7"};
  const reglage={rows:[],depot:{},saved:{},edits:{},hudDepot:{},hudSaved:{},hudEdits:{},barres:{},ouverts:new Set(),
    cuirDepot:{},cuirSaved:{},cuirEdits:{},sources:{},ornements:{},version:0,date:null,etat:"",erreur:false,occupe:false};
  const CUIR=typeof CultureCuirs!=="undefined"?CultureCuirs:null;
  // L'ornement du titre de chaque culture : celui de son kit, sinon celui de la fiche au survol (hover-card-ui.js,
  // HOVER_TITLE_ORNAMENTS, lu comme scripts/build-charte.js le lit).
  const texte=url=>fetch(url,{cache:"no-store"}).then(r=>r.ok?r.text():"").catch(()=>"");
  const json=url=>fetch(url,{cache:"no-store"}).then(r=>r.ok&&/json/i.test(r.headers.get("content-type")||"")?r.json():null).catch(()=>null);
  const objet=v=>v&&typeof v==="object"&&!Array.isArray(v)?v:{};
  function hudPropre(v){
    if(!v||!HUD_STYLES.some(([k])=>k===v.style)) return null;
    if(v.style!=="perso") return {style:v.style};
    return HUD_CHAMPS.every(([k])=>HEX.test(v[k]||""))?{style:"perso",...Object.fromEntries(HUD_CHAMPS.map(([k])=>[k,v[k].toLowerCase()]))}:null;
  }
  async function loadCouleurs(){
    const [table,kits,media,index,live,survol]=await Promise.all([json("/data/culture-colors.json"),json("/data/culture-kits.json"),
      json("/data/culture-media.json"),json("/api/cultures.php"),json("/media/couleurs-cultures/actuel.json?t="+Date.now()),
      texte("/hover-card-ui.js")]);
    reglage.rows=(table?.rows||[]).filter(r=>r.cle&&HEX.test(r.couleur||""));
    reglage.depot=Object.fromEntries(reglage.rows.map(r=>[r.cle,r.couleur.toLowerCase()]));
    // Le style du jeu sans réglage : doré pour un kit au cuir clair (barres.contenu « dore »), sombre sinon.
    const dore=new Set((kits?.rows||[]).filter(k=>k.barres?.contenu==="dore").map(k=>k.cle));
    reglage.hudDepot=Object.fromEntries(reglage.rows.map(r=>[r.cle,dore.has(r.cle)?"dore":"sombre"]));
    // La vraie barre du haut de la culture, quand Idan l'a déposée (media/cultures/…/Barre_haut.png, api/cultures.php).
    const fichier=media?.fichiers?.barreHaut,files=Array.isArray(index?.files)?index.files:[];
    reglage.barres={};
    for(const row of media?.rows||[]){
      const hit=fichier&&files.find(f=>String(f.path).toLowerCase()===`${row.dossier}/${fichier}`.toLowerCase());
      if(hit) reglage.barres[row.cle]="/"+String(index.base||media.base||"media/cultures").replace(/^\/+|\/+$/g,"")+"/"+hit.path+(hit.v!=null?"?v="+encodeURIComponent(hit.v):"");
    }
    reglage.saved=Object.fromEntries(Object.entries(objet(live?.couleurs)).filter(([cle,hex])=>reglage.depot[cle]&&HEX.test(hex)).map(([cle,hex])=>[cle,hex.toLowerCase()]));
    reglage.hudSaved=Object.fromEntries(Object.entries(objet(live?.hud)).map(([cle,v])=>[cle,hudPropre(v)]).filter(([cle,v])=>reglage.depot[cle]&&v));
    // Le cuir : sa texture (kit ou barre du camp), son réglage par défaut et celui enregistré.
    const ornements=Object.fromEntries([...(survol.match(/const HOVER_TITLE_ORNAMENTS=\{([\s\S]*?)\};/)?.[1]||"").matchAll(/"([a-z-]+)":"([a-z-]+)"/g)].map(m=>[m[1],m[2]]));
    const barres=typeof HUD_BARS!=="undefined"?HUD_BARS:{};
    reglage.sources={};reglage.ornements={};reglage.cuirDepot={};
    for(const r of reglage.rows){
      const kit=(kits?.rows||[]).find(k=>k.cle===r.cle)||null;
      reglage.sources[r.cle]=CUIR?CUIR.source(r.cle,{kit,barre:barres[r.cle]||null,base:"/"}):null;
      reglage.cuirDepot[r.cle]=CUIR?CUIR.defaut(kit):null;
      reglage.ornements[r.cle]=kit?.geometrie?.ornementTitre?.f?`/${kit.dossier}/${kit.geometrie.ornementTitre.f}`:`/assets/fiche/ornements/${ornements[r.cle]||"lys"}.svg`;
    }
    reglage.cuirSaved=CUIR?Object.fromEntries(Object.entries(objet(live?.cuirs)).map(([cle,v])=>[cle,CUIR.propre(v)]).filter(([cle,v])=>reglage.depot[cle]&&v)):{};
    reglage.version=Number.isInteger(live?.version)?live.version:0;
    reglage.date=live?.date||null;
    reglage.edits={};reglage.hudEdits={};reglage.cuirEdits={};reglage.ouverts=new Set();reglage.etat="";reglage.erreur=false;
    // La Nuit blanche, préremplie avec son aperçu validé tant que rien n'est enregistré : il reste à vérifier et
    // enregistrer.
    for(const cle of Object.keys(HUD_PROPOSE)) if(reglage.depot[cle]&&!reglage.hudSaved[cle]){
      reglage.hudEdits[cle]={style:"perso",...HUD_PROPOSE[cle]};reglage.ouverts.add(cle);
    }
  }
  const enregistree=cle=>reglage.saved[cle]||reglage.depot[cle];
  const couleur=cle=>reglage.edits[cle]||enregistree(cle);
  const hudEnregistre=cle=>reglage.hudSaved[cle]||{style:reglage.hudDepot[cle]||"sombre"};
  const hudDe=cle=>reglage.hudEdits[cle]||hudEnregistre(cle);
  const memeHud=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const cuirEnregistre=cle=>reglage.cuirSaved[cle]||reglage.cuirDepot[cle];
  const cuirDe=cle=>reglage.cuirEdits[cle]||cuirEnregistre(cle);
  const memeCuir=(a,b)=>!CUIR||CUIR.meme(a,b);
  const ligneChangee=cle=>couleur(cle)!==enregistree(cle)||!memeHud(hudDe(cle),hudEnregistre(cle))||!memeCuir(cuirDe(cle),cuirEnregistre(cle));
  // L'ombre du texte, comme dans le jeu (screen-ui.js, hudPerso) : fine et claire sous une encre sombre.
  const ombreDe=hex=>{ const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));return .2126*r+.7152*g+.0722*b<140?"0 1px 0 rgba(255,255,255,.75)":"0 1px 3px rgba(0,0,0,.85)"; };
  const changees=()=>reglage.rows.filter(r=>ligneChangee(r.cle)).length;
  // Le cartouche du nom (haut de h), comme dans le jeu : la texture du kit, sans la couleur de la culture (Idan,
  // 2026-12-27 : « Les cartouches suivent la texture du kit »). Un panneau de cuir : la recette des cuirs de la culture
  // (culture-cuirs.js : le cuir rouge, sa couleur en mode « color », son réglage).
  const cartoucheCss=(cle,h)=>CUIR&&reglage.sources[cle]?CUIR.cartouche(reglage.sources[cle],h):"";
  const panneauCss=cle=>CUIR?`${CUIR.style(cuirDe(cle),couleur(cle),"/")};${CUIR.FOND}`:"";
  const SOURCES={kit:"Cartouche : texture du kit",barre:"Cartouche : texture de la barre du camp",aucune:"Cartouche : sans texture"};

  async function compute(){
    loadFonts();
    const get=async(file,as)=>{const r=await fetch(BASE+file,{cache:"no-store"});if(!r.ok) throw new Error("Charte : "+file+" introuvable ("+r.status+")");return r[as]();};
    const [tokens,readme]=await Promise.all([get("tokens.json","json"),get("README.md","text"),loadCouleurs()]);
    return {tokens,readme};
  }

  // Une ligne par culture : son cartouche du nom (la texture de son kit, son ornement et « Titre »), son nom, un panneau
  // de cuir, le nuancier et le code ; « Dépôt » remet la couleur du dépôt. Puis le style de son HUD. Le volet (▸) règle
  // le cuir (taille, voile) et montre le HUD sur la vraie barre du haut (avec les trois couleurs en personnalisé).
  function ligne(row){
    const cle=row.cle,hex=couleur(cle),depot=reglage.depot[cle],hud=hudDe(cle);
    const change=ligneChangee(cle),ouvert=reglage.ouverts.has(cle);
    const options=HUD_STYLES.map(([k,label])=>`<option value="${k}"${hud.style===k?" selected":""}>HUD ${label.toLowerCase()}${reglage.hudDepot[cle]===k?" (jeu)":""}</option>`).join("");
    return `<div class="couleurs-ligne${change?" is-change":""}" data-couleur-ligne="${html(cle)}" style="--cc-orn:url('${html(reglage.ornements[cle]||"")}')">
      <span class="couleurs-cartouche" data-cuir-cartouche="${html(cle)}" data-cuir-h="40px" style="${html(cartoucheCss(cle,"40px"))}"><i class="cc-orn"></i><em>Titre</em><i class="cc-orn cc-orn--r"></i></span>
      <strong>${html(row.nom)}</strong>
      <span class="couleurs-cuir" data-cuir-panneau="${html(cle)}" style="${html(panneauCss(cle))}"></span>
      <input type="color" value="${html(hex)}" data-couleur-choix="${html(cle)}" aria-label="Couleur · ${html(row.nom)}">
      <input type="text" value="${html(hex)}" maxlength="7" spellcheck="false" data-couleur-hex="${html(cle)}" aria-label="Code · ${html(row.nom)}">
      <button type="button" class="couleurs-depot" data-couleur-depot="${html(cle)}"${hex===depot?" hidden":""}>Dépôt ${html(depot)}</button>
      <select class="couleurs-hud-style" data-hud-style="${html(cle)}" aria-label="HUD · ${html(row.nom)}">${options}</select>
      <button type="button" class="couleurs-hud-ouvrir" data-hud-ouvrir="${html(cle)}" aria-expanded="${ouvert}" aria-label="Cuir et HUD · ${html(row.nom)}">${ouvert?"▾":"▸"}</button>
      ${ouvert?cuirPanneau(cle)+hudPanneau(cle,row,hud):""}
    </div>`;
  }
  // Le cuir : la taille et le voile (couleur, opacité) ; « Par défaut » remet le réglage sans enregistrement. L'aperçu : le
  // cartouche du nom à la taille de la fiche au survol (81 px de haut, la texture du kit) et un panneau de cuir.
  function cuirPanneau(cle){
    const c=cuirDe(cle),src=reglage.sources[cle];
    if(!CUIR||!c||!src) return "";
    const curseur=(champ,label,{min,max},pas)=>`<label>${label}
        <input type="range" min="${min}" max="${max}" step="${pas}" value="${c[champ]}" data-cuir="${html(cle)}" data-cuir-champ="${champ}">
        <output data-cuir-sortie="${html(cle)}:${champ}">${c[champ]} %</output></label>`;
    return `<div class="couleurs-cuir-reglage" data-cuir-reglage="${html(cle)}">
        <strong>Cuir</strong>
        ${curseur("taille","Taille",CUIR.TAILLE,5)}
        <label>Voile <input type="color" value="${html(c.voile)}" data-cuir="${html(cle)}" data-cuir-champ="voile"></label>
        ${curseur("opacite","Opacité du voile",CUIR.OPACITE,1)}
        <button type="button" class="couleurs-depot" data-cuir-defaut="${html(cle)}"${memeCuir(c,reglage.cuirDepot[cle])?" hidden":""}>Par défaut</button>
        <small>${html(SOURCES[src.type]||"")}</small>
      </div>
      <div class="couleurs-cuir-apercu">
        <div class="cca-cartouche" data-cuir-cartouche="${html(cle)}" data-cuir-h="81px" style="${html(cartoucheCss(cle,"81px"))}">
          <b>Nom du mercenaire</b><p><i class="cc-orn"></i><em>Titre</em><i class="cc-orn cc-orn--r"></i></p></div>
        <div class="cca-panneau" data-cuir-panneau="${html(cle)}" style="${html(panneauCss(cle))}"><span>Salaire journalier</span><b>12 PO</b></div>
      </div>`;
  }
  function hudPanneau(cle,row,hud){
    const champs=hud.style==="perso"?`<div class="couleurs-hud-champs">${HUD_CHAMPS.map(([k,label])=>`<label>${html(label)}
        <input type="color" value="${html(hud[k])}" data-hud-couleur="${html(cle)}" data-hud-champ="${k}">
        <code data-hud-code="${html(cle)}:${k}">${html(hud[k])}</code></label>`).join("")}</div>`:"";
    return `<div class="couleurs-hud" data-hud-panneau="${html(cle)}">${champs}${hudApercu(cle,hud)}</div>`;
  }
  // L'aperçu : la moitié gauche de la vraie barre du haut (Barre_haut.png, à mi-taille), ou la texture de sa barre ; le
  // nom de la compagnie, deux compteurs et la date, dans le style choisi.
  function hudApercu(cle,hud){
    const barre=reglage.barres[cle];
    const fond=barre?`background:#120d0a url('${html(barre)}') 0 0/1920px auto no-repeat`
      :`background:#120d0a url('/assets/hud/barres/${html(cle)}/center.webp') 0 50%/auto 48px repeat-x`;
    const vars=hud.style==="perso"?`;--ha-texte:${hud.texte};--ha-fond:${hud.fond};--ha-chiffres:${hud.chiffres};--ha-texte-ombre:${ombreDe(hud.texte)};--ha-chiffres-ombre:${ombreDe(hud.chiffres)}`:"";
    return `<div class="hud-apercu hud-apercu--${hud.style}" data-hud-apercu="${html(cle)}" style="${fond}${vars}">
      <span class="ha-nom">Compagnie d’Aldric</span><span class="ha-stat"><b>10 000</b></span><span class="ha-stat"><b>500</b></span>
      <span class="ha-stat ha-dette"><b>−120</b></span><span class="ha-date">1 Brumecendre · Jour 1</span>
      ${barre?"":`<small class="ha-sans">Barre_haut.png pas encore déposée : la texture de sa barre</small>`}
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
      const choix=row.querySelector("[data-couleur-choix]"),code=row.querySelector("[data-couleur-hex]"),depot=row.querySelector("[data-couleur-depot]");
      if(choix&&source!=="choix") choix.value=hex;
      if(code&&source!=="hex") code.value=hex;
      if(depot) depot.hidden=hex===reglage.depot[cle];
    }
    peindreCuir(cle);outils(cle);
  }
  // La ligne marquée si elle change, l'état et les boutons de la barre d'outils.
  function outils(cle){
    document.querySelector(`[data-couleur-ligne="${cle}"]`)?.classList.toggle("is-change",ligneChangee(cle));
    const box=document.getElementById("couleurs-reglage"),n=changees();
    if(box){
      const e=box.querySelector("[data-couleurs-etat]");
      if(e){ e.textContent=etat();e.classList.remove("is-erreur"); }
      for(const b of box.querySelectorAll("[data-couleurs-annuler],[data-couleurs-enregistrer]")) b.disabled=!n||reglage.occupe;
    }
  }
  // Les aperçus du cuir de la culture (cartouches et panneaux), sans redessiner le curseur qu'on tient.
  function peindreCuir(cle){
    for(const el of document.querySelectorAll?.(`[data-cuir-cartouche="${cle}"]`)||[]) el.setAttribute("style",cartoucheCss(cle,el.dataset.cuirH||"40px"));
    for(const el of document.querySelectorAll?.(`[data-cuir-panneau="${cle}"]`)||[]) el.setAttribute("style",panneauCss(cle));
  }
  // Un réglage du cuir : la taille, la couleur ou l'opacité du voile.
  function cuirChamp(cle,champ,valeur){
    const avant=cuirDe(cle);
    if(!CUIR||!avant||!["taille","voile","opacite"].includes(champ)) return;
    const c=CUIR.propre({...avant,[champ]:champ==="voile"?String(valeur):Number(valeur)});
    if(!c) return;
    if(memeCuir(c,cuirEnregistre(cle))) delete reglage.cuirEdits[cle]; else reglage.cuirEdits[cle]=c;
    reglage.etat="";reglage.erreur=false;
    const sortie=document.querySelector(`[data-cuir-sortie="${cle}:${champ}"]`);
    if(sortie) sortie.textContent=c[champ]+" %";
    const defaut=document.querySelector(`[data-cuir-defaut="${cle}"]`);
    if(defaut) defaut.hidden=memeCuir(c,reglage.cuirDepot[cle]);
    peindreCuir(cle);outils(cle);
  }
  // Le style du HUD : en personnalisé, les couleurs proposées (ou celles déjà choisies) ; l'aperçu s'ouvre.
  function hudStyle(cle,style){
    if(!reglage.depot[cle]||!HUD_STYLES.some(([k])=>k===style)) return;
    const avant=hudDe(cle);
    const h=style==="perso"?{style,...(avant.style==="perso"?avant:hudEnregistre(cle).style==="perso"?hudEnregistre(cle):HUD_PROPOSE[cle]||HUD_SOMBRE)}:{style};
    if(h.style==="perso") for(const [k] of HUD_CHAMPS) h[k]=h[k]||HUD_SOMBRE[k];
    if(memeHud(h,hudEnregistre(cle))) delete reglage.hudEdits[cle]; else reglage.hudEdits[cle]=h;
    reglage.ouverts.add(cle);reglage.etat="";reglage.erreur=false;peindre();
  }
  // Une des trois couleurs : l'aperçu suit sans redessiner le nuancier qu'on tient.
  function hudCouleur(cle,champ,hex){
    const h={...hudDe(cle)};
    if(h.style!=="perso"||!HUD_CHAMPS.some(([k])=>k===champ)||!HEX.test(hex)) return;
    h[champ]=hex.toLowerCase();
    if(memeHud(h,hudEnregistre(cle))) delete reglage.hudEdits[cle]; else reglage.hudEdits[cle]=h;
    reglage.etat="";reglage.erreur=false;
    const apercu=document.querySelector(`[data-hud-apercu="${cle}"]`);
    apercu?.style.setProperty("--ha-"+champ,h[champ]);
    if(champ!=="fond") apercu?.style.setProperty("--ha-"+champ+"-ombre",ombreDe(h[champ]));
    const code=document.querySelector(`[data-hud-code="${cle}:${champ}"]`);
    if(code) code.textContent=h[champ];
    outils(cle);
  }
  async function enregistrer(){
    const note=document.querySelector("[data-couleurs-note]")?.value||"";
    // Seules les couleurs qui diffèrent du dépôt sont gardées : une culture remise au dépôt suit ensuite le dépôt.
    const couleurs=Object.fromEntries(reglage.rows.map(r=>[r.cle,couleur(r.cle)]).filter(([cle,hex])=>hex!==reglage.depot[cle]));
    // De même pour le HUD : seuls les styles qui diffèrent de celui du jeu.
    const hud=Object.fromEntries(reglage.rows.map(r=>[r.cle,hudDe(r.cle)]).filter(([cle,h])=>h.style==="perso"||h.style!==reglage.hudDepot[cle]));
    // Et pour le cuir : seuls les réglages qui diffèrent du réglage par défaut.
    const cuirs=Object.fromEntries(reglage.rows.map(r=>[r.cle,cuirDe(r.cle)]).filter(([cle,c])=>c&&!memeCuir(c,reglage.cuirDepot[cle])));
    reglage.occupe=true;reglage.etat="Enregistrement…";reglage.erreur=false;peindre();
    try{
      const r=await fetch(COULEURS_URL,{method:"POST",headers:{"Content-Type":"application/json","X-Depot":"1"},credentials:"same-origin",
        body:JSON.stringify({version:reglage.version,couleurs,hud,cuirs,note})});
      const res=await r.json().catch(()=>({ok:false,erreur:"Réponse illisible ("+r.status+")."}));
      if(res.ok){
        reglage.saved=couleurs;reglage.edits={};reglage.hudSaved=hud;reglage.hudEdits={};reglage.cuirSaved=cuirs;reglage.cuirEdits={};
        reglage.version=res.fiche.version;reglage.date=res.fiche.date;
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
      else if(t.matches?.("[data-hud-couleur]")) hudCouleur(t.dataset.hudCouleur,t.dataset.hudChamp,t.value);
      else if(t.matches?.("[data-cuir-champ]")) cuirChamp(t.dataset.cuir,t.dataset.cuirChamp,t.value);
    });
    document.addEventListener("change",event=>{
      const t=event.target;
      if(t.matches?.("[data-hud-style]")) hudStyle(t.dataset.hudStyle,t.value);
    });
    document.addEventListener("click",event=>{
      const t=event.target.closest?.("[data-couleur-depot],[data-cuir-defaut],[data-couleurs-annuler],[data-couleurs-enregistrer],[data-hud-ouvrir]");
      if(!t||t.disabled) return;
      if(t.dataset.couleurDepot){ choisir(t.dataset.couleurDepot,reglage.depot[t.dataset.couleurDepot],"");peindre(); }
      else if(t.dataset.cuirDefaut){
        const cle=t.dataset.cuirDefaut;
        if(memeCuir(reglage.cuirDepot[cle],cuirEnregistre(cle))) delete reglage.cuirEdits[cle]; else reglage.cuirEdits[cle]=reglage.cuirDepot[cle];
        reglage.etat="";reglage.erreur=false;peindre();
      }
      else if(t.dataset.hudOuvrir){ const cle=t.dataset.hudOuvrir;reglage.ouverts.has(cle)?reglage.ouverts.delete(cle):reglage.ouverts.add(cle);peindre(); }
      else if(t.matches("[data-couleurs-annuler]")){ reglage.edits={};reglage.hudEdits={};reglage.cuirEdits={};reglage.etat="";reglage.erreur=false;peindre(); }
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
        +"Elle teint tous les cuirs de la culture : le cuir rouge du kit, en mode couleur ; le cartouche du nom garde la "
        +"texture de son kit. Le volet (▸) règle la taille du cuir et son voile, et montre le style du HUD de la culture (sombre, doré ou personnalisé) sur la vraie barre du "
        +"haut. Plus bas, les trois tons de la charte, tirés de la texture de sa barre.")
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
