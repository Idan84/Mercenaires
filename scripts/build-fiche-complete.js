"use strict";

// La fiche complète du jeu vient de la bible (Idan, 2026-11-29 : « faire le portage pour toute la fiche avec tous ses
// onglets ») : l'artefact « Contenu de la fiche mercenaire », où Idan range les cartes, les place sur le gabarit et règle
// leur rendu. Ce script recopie ce que le jeu en affiche dans data/reference/fiche-complete.json : les onglets (leur ordre,
// leur nom court), les blocs posés (zone, place, taille, l'onglet où ils se voient), le rendu de chaque bloc (CSS, HTML
// Mustache, textes) et le CSS commun, avec les chemins d'images de l'artefact traduits en chemins du jeu.
//
// Usage : node scripts/build-fiche-complete.js <dossier de la base> [images.json]
//   <dossier de la base> : la base de l'artefact recopiée telle quelle (un dossier par collection, un JSON par document :
//   tabs/, cards/, blocs/, rendus/) ; images.json : les petites images de la page (étoiles, cœurs), en data: URI.
// Le gabarit (BIBLE) et les cuirs par culture sont ceux de la page de l'artefact, repris ici à la main : à mettre à jour
// avec elle.
const fs=require("node:fs");
const path=require("node:path");

const ROOT=path.resolve(__dirname,"..");
const [base,imagesFile]=process.argv.slice(2);
if(!base){ console.error("Usage : node scripts/build-fiche-complete.js <dossier de la base> [images.json]"); process.exit(1); }

const lire=collection=>{
  const dir=path.join(base,collection);
  if(!fs.existsSync(dir)) return {};
  return Object.fromEntries(fs.readdirSync(dir).filter(f=>f.endsWith(".json")).sort()
    .map(f=>[path.basename(f,".json"),(j=>j.data||j)(JSON.parse(fs.readFileSync(path.join(dir,f),"utf8")))]));
};
const tabs=lire("tabs"),cards=lire("cards"),blocs=lire("blocs"),rendus=lire("rendus");
// La grille de l'onglet Équipement (Idan, 2026-11-30, validée dans la bible) : les cases de la silhouette (une par
// silhouette ; « elfe-homme » pour toutes en attendant les autres) et les cases des cadres (Set de rechange, Bagues,
// Ceinture, Monture), à la place de leur bloc réservé (e-set2, e-bagues, e-ceinture, e-monture).
const silhouettes=lire("silhouettes"),casesEquipement=lire("cases");
if(blocs["e-silhouette"]&&!Object.keys(casesEquipement).length) throw new Error("La base recopiée n'a pas les cases de l'Équipement (cases/).");

// Le gabarit de la fiche complète (bible, toile 3840 × 2160 ; artefact : BIBLE).
const GABARIT={carte:{haut:370,largeur:3100,hauteur:1300,bordure:24,ecart:12},barre:170,gauche:747,carre:{taille:747,marge:0},
  contenu:60,pied:0,bouton:{largeur:360,hauteur:96,marge:48},debord:60};
// Les zones « communes » (visibles sur tous les onglets) et celles du contenu (artefact : geoFiche).
const ZONES_COMMUNES=new Set(["barre","portrait","pied","pictos"]);
// Les onglets qui ne sont pas des onglets de la fiche : à ranger, hors fiche, et ce qui est « visible partout ».
const HORS_FICHE=new Set(["pool","hors"]);
const COMMUNS=new Set(["bandeau","sy3evmp4tqm5npiuam7n"]);
const estCommun=(id,t)=>COMMUNS.has(id)||/^visible/i.test(t?.name||"");
// Ce que la fiche affiche sans être une carte du tableau (artefact : V_ITEMS) : la barre des onglets, le bouton Discuter.
const VIRTUELS=new Set(["v-onglets","v-discuter"]);
// Le cuir de la première ligne, par culture (artefact : CADRES ; réglages d'Idan au 28/11 pour les Elfes noirs) : la texture
// du kit en tuile de 512 px × grain %, sous un voile de sa teinte assombri de sombre %.
const CUIRS={
  "elfes-noirs":{voile:"12,2,16",sombre:15,grain:260,fond:"#1d1220"},
  "elfes-sylvains":{voile:"4,18,6",sombre:20,grain:100,fond:"#1d1220"}
};
// Les images de l'artefact (publiées avec sa page) et leur place dans le jeu : les mêmes fichiers (vérifié octet par octet).
const CHEMINS={
  "kit/anneau.webp":"assets/kit/cadres/anneau.webp",
  "kit/cadre-bande.webp":"assets/kit/cadres/cadre-bande.webp",
  "kit/cadre-fin.webp":"assets/kit/cadres/cadre-fin.webp",
  "kit/fleche-titre.webp":"assets/kit/fleches/droite.webp",
  "kit/fleche-gauche.webp":"assets/kit/fleches/gauche.webp",
  "kit/fleche-droite.webp":"assets/kit/fleches/droite.webp",
  "kit/separateur-fin.webp":"assets/kit/bordures/separateur-fin.webp",
  "kit/bouton-brun.webp":"assets/creation/bouton-brun.webp",
  "kit/bouton-rouge.webp":"assets/creation/bouton-rouge.webp",
  "kit/barre.webp":"assets/kit/bordures/barre.webp",
  // Le cadre capitaine (les encarts du tiroir Magie) : la baguette du bouton capitaine.
  "kit/bouton-cadre.webp":"assets/kit/boutons/bouton-cadre.webp",
  // Le métal brossé (celui du menu du lieu), sous la couleur des jauges de la roue des écoles.
  "kit/metal-brosse.webp":"assets/hud/metal-brosse.webp",
  "pictos/goutte-rubis.webp":"assets/pictos/goutte-rubis.webp",
  "pictos/goutte-halo.webp":"assets/pictos/goutte-halo.webp",
  "pictos/picto-or.webp":"assets/hud/picto-or.webp",
  "pictos/aucune-monture.webp":"assets/fiche/aucune-monture.webp",
  // L'onglet Magie (Idan, 2026-12-06 : sa maquette ; les icônes détourées de la maquette ; 2026-12-08 : au centre de la roue
  // des écoles, le disque des sorts multi-écoles ; l'aura et la matière de la branche de chaque école,
  // media/magie/auras-magiques.zip et branches-matieres.zip ; le métal clair du cœur, autour du disque).
  ...Object.fromEntries(["puissance","mana","armure","intelligence","volonte","charisme","multi-ecoles-orbe","coeur-metal",
    ...["eau","feu","foudre","illusion","invocation","necromancie","telekinesie","transmutation","vie"].flatMap(e=>[`aura-${e}`,`branche-${e}`])]
    .map(k=>[`pictos/magie-${k}.webp`,`assets/fiche/magie/${k}.webp`]))
};
// Les préfixes d'images que le rendu complète lui-même (une par école), et leur place dans le jeu.
const PREFIXES={"pictos/magie-":"assets/fiche/magie/"};
const traduit=texte=>String(texte||"").replace(/(url\(\s*["']?|src="|href=")([^"')]+)/g,(m,avant,chemin)=>{
  // Une adresse dans le dessin lui-même (url(#…) : un dégradé SVG ; url(%23…) dans un SVG en data: URI) n'est pas une image.
  if(/^(?:\{\{|data:|https?:|\/|assets\/|#|%23)/.test(chemin)) return m;
  // Une adresse faite par le rendu (pictos/magie-branche-{{cle}}.webp : une image par école) : son préfixe se traduit.
  const prefixe=chemin.includes("{{")?Object.keys(PREFIXES).find(p=>chemin.startsWith(p)):null;
  if(prefixe) return avant+PREFIXES[prefixe]+chemin.slice(prefixe.length);
  const jeu=CHEMINS[chemin];
  if(!jeu) throw new Error("Image de la bible sans place dans le jeu : "+chemin);
  return avant+jeu;
});
for(const jeu of new Set(Object.values(CHEMINS))){
  if(!fs.existsSync(path.join(ROOT,"prototype-web",jeu))) throw new Error("Image absente du jeu : "+jeu);
}

// Les onglets de la fiche, dans l'ordre de la bible ; « barre: false » : un onglet qui n'a pas de bouton (Discussions).
const onglets=Object.entries(tabs).filter(([id,t])=>!HORS_FICHE.has(id)&&!estCommun(id,t))
  .sort(([,a],[,b])=>(a.order??0)-(b.order??0))
  .map(([id,t])=>({id,nom:String(t.name||""),court:String(t.court||"").trim()||String(t.name||"").split(" - ")[0].trim(),
    ...(t.barre===false?{barre:false}:{})}));
// L'onglet ouvert d'abord : « En bref - Onglet par défaut ».
const parDefaut=(onglets.find(o=>/par d[ée]faut/i.test(o.nom))||onglets.find(o=>o.barre!==false))?.id||null;

// Les blocs posés : visibles partout (« * ») s'ils sont dans une zone commune, virtuels ou d'une carte commune ; sinon sur
// l'onglet de leur carte.
const ongletDe=(id,b)=>{
  if(VIRTUELS.has(id)||ZONES_COMMUNES.has(b.zone)) return "*";
  const carte=cards[id];
  if(!carte) throw new Error("Bloc sans carte : "+id);
  return estCommun(carte.tab,tabs[carte.tab])?"*":carte.tab;
};
const sortie={
  schema_version:1,
  name:"fiche-complete",
  description:"La fiche complète du mercenaire, recopiée de la bible (l’artefact « Contenu de la fiche mercenaire » d’Idan) par "+
    "scripts/build-fiche-complete.js : ne pas modifier à la main, refaire l’export. Le gabarit (toile 3840 × 2160), les onglets "+
    "dans leur ordre, les blocs posés (zone, x, y, w, h en px de la toile ; onglet « * » : visible partout), le rendu de chaque "+
    "bloc (CSS, HTML Mustache, textes), le CSS commun, les petites images de la page (étoiles, cœurs) et le cuir par culture. "+
    "Affichée par prototype-web/full-sheet-ui.js.",
  gabarit:GABARIT,
  onglets,
  ouvert:parDefaut,
  // Un bloc sans rendu ne dessine rien : il reste dans la bible (une place réservée) et n'entre pas dans le jeu, où sa case
  // vide couvrirait ce qui est dessous (le contenu d'un onglet pont).
  blocs:Object.entries(blocs).filter(([id])=>rendus[id]).sort(([a],[b])=>a.localeCompare(b))
    .map(([id,b])=>({id,zone:b.zone,x:b.x,y:b.y,w:b.w,h:b.h,onglet:ongletDe(id,b)})),
  rendus:Object.fromEntries(Object.entries(rendus).filter(([id])=>id!=="css-commun"&&blocs[id])
    .map(([id,r])=>[id,{css:traduit(r.css),html:traduit(r.html),textes:r.textes||{}}])),
  css_commun:traduit(rendus["css-commun"]?.css||""),
  equipement:{
    silhouettes:Object.fromEntries(Object.entries(silhouettes).map(([id,s])=>[id,{sil:s.sil,cases:s.cases}])),
    cadres:Object.entries(casesEquipement).map(([id,g])=>({id,bloc:g.carte,place:(b=>b?{x:b.x,y:b.y,w:b.w,h:b.h}:null)(blocs[g.carte]),cases:g.cases}))
      .filter(g=>g.place).sort((a,b)=>a.place.y-b.place.y||a.place.x-b.place.x)
  },
  images:imagesFile?JSON.parse(fs.readFileSync(imagesFile,"utf8")):{},
  cuirs:CUIRS
};
require("./fiche-evolution.js")(sortie);
for(const id of Object.keys(blocs)) if(!rendus[id]) console.warn("Bloc sans rendu (laissé dans la bible) :",id);
const out=path.join(ROOT,"data/reference/fiche-complete.json");
fs.writeFileSync(out,JSON.stringify(sortie,null,1)+"\n");
console.log(`fiche-complete.json : ${onglets.length} onglets (ouvert : ${parDefaut}), ${sortie.blocs.length} blocs, `+
  `${Object.keys(sortie.rendus).length} rendus, ${Object.keys(sortie.images).length} images.`);
