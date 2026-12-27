"use strict";

// La fiche complète du mercenaire : ses sources sont dans le jeu (Idan, 2026-12-27 : « Bible : 1 », la bible redevient
// notre outil de travail ; le dernier export depuis la bible était identique à ce que le jeu affichait). Elles vivent
// dans prototype-web/fiche-complete/ :
// - fiche.json : le gabarit (toile 3840 × 2160), les onglets dans leur ordre (« barre: false » : sans bouton), l'onglet
//   ouvert d'abord, les blocs posés (zone, x, y, w, h en px de la toile ; onglet « * » : visible partout) ;
// - images.json : les petites images de la page (étoiles, cœurs), en data: URI ;
// - commun.css : le CSS commun à tous les blocs ;
// - familles/<famille>.css : le CSS commun à une famille de blocs (fiche.json, familles : son nom, ses blocs, « fin » s'il
//   va après le CSS du bloc), placé devant (ou derrière) celui de chaque bloc de la famille, dans l'ordre de la liste :
//   les règles recopiées de bloc en bloc n'existent qu'une fois, et chaque bloc garde ses règles dans le même ordre ;
// - rendus/<bloc>.css, rendus/<bloc>.html (Mustache) et rendus/<bloc>.textes.json (ses mots, s'il en a) : le rendu de
//   chaque bloc posé, un par bloc.
// Ce script les rassemble dans data/reference/fiche-complete.json, que lit le jeu (prototype-web/full-sheet-ui.js).
// Usage : node scripts/build-fiche-complete.js   (tests/full-sheet.test.js vérifie que le fichier est à jour)
const fs=require("node:fs");
const path=require("node:path");

const ROOT=path.resolve(__dirname,"..");
const SOURCES=path.join(ROOT,"prototype-web","fiche-complete");
const SORTIE=path.join(ROOT,"data","reference","fiche-complete.json");

// Un fichier texte, sans le retour à la ligne final qu'y met un éditeur.
const texte=fichier=>fs.readFileSync(fichier,"utf8").replace(/\n$/,"");
const json=fichier=>JSON.parse(fs.readFileSync(fichier,"utf8"));

function assembler(dossier=SOURCES){
  const fiche=json(path.join(dossier,"fiche.json"));
  const ids=fiche.blocs.map(b=>b.id);
  const familles=(fiche.familles||[]).map(f=>{
    for(const id of f.blocs) if(!ids.includes(id)) throw new Error("Famille "+f.nom+" : bloc inconnu "+id);
    return {...f,css:texte(path.join(dossier,"familles",f.nom+".css"))};
  });
  const deFamille=(id,fin)=>familles.filter(f=>f.blocs.includes(id)&&(f.place==="fin")===fin).map(f=>f.css);
  const rendu=id=>{
    const base=path.join(dossier,"rendus",id);
    if(!fs.existsSync(base+".css")||!fs.existsSync(base+".html")) throw new Error("Bloc sans rendu : "+id);
    const css=[...deFamille(id,false),texte(base+".css"),...deFamille(id,true)].join("\n");
    return {css,html:texte(base+".html"),textes:fs.existsSync(base+".textes.json")?json(base+".textes.json"):{}};
  };
  for(const f of fs.readdirSync(path.join(dossier,"rendus"))){
    const id=f.replace(/\.(css|html|textes\.json)$/,"");
    if(!ids.includes(id)) throw new Error("Rendu sans bloc posé : "+f);
  }
  const sortie={
    schema_version:1,
    name:"fiche-complete",
    description:"La fiche complète du mercenaire, rassemblée par scripts/build-fiche-complete.js depuis ses sources, "+
      "prototype-web/fiche-complete/ (à modifier là, puis relancer le script ; ne pas modifier ce fichier à la main). Le "+
      "gabarit (toile 3840 × 2160), les onglets dans leur ordre, les blocs posés (zone, x, y, w, h en px de la toile ; "+
      "onglet « * » : visible partout), le rendu de chaque bloc (CSS, HTML Mustache, textes), le CSS commun et les petites "+
      "images de la page (étoiles, cœurs). Affichée par prototype-web/full-sheet-ui.js.",
    gabarit:fiche.gabarit,
    onglets:fiche.onglets,
    ouvert:fiche.ouvert,
    blocs:fiche.blocs,
    rendus:Object.fromEntries(ids.map(id=>[id,rendu(id)])),
    css_commun:texte(path.join(dossier,"commun.css")),
    images:json(path.join(dossier,"images.json"))
  };
  return JSON.stringify(sortie,null,1)+"\n";
}

if(require.main===module){
  const sortie=assembler();
  fs.writeFileSync(SORTIE,sortie);
  const d=JSON.parse(sortie);
  console.log(`fiche-complete.json : ${d.onglets.length} onglets (ouvert : ${d.ouvert}), ${d.blocs.length} blocs, `+
    `${Object.keys(d.rendus).length} rendus, ${Object.keys(d.images).length} images.`);
}

module.exports={assembler,SOURCES,SORTIE};
