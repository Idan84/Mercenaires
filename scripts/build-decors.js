#!/usr/bin/env node
"use strict";
// Les décors de la vue ISO du combat (doc 22), tirés des masters de Chatty (assets-src/Decors/) :
// - étape 1, les sols (Sols/sol-*.png, 1024 × 1024, raccordables) et les matières des bords entre deux sols
//   (Raccords/Matieres/ : rive, gravier, falaise, poutre), à leur taille ;
// - étape 2, les décors debout sur une case (Cases/*.png : forêt, buissons, blé, rochers, murs, et leurs premiers
//   plans), à moitié de taille comme les pions (600 px par largeur de losange au lieu de 1200) ;
// - étape 3, les décors d'arête (Aretes/*.png : muret, palissade et ses deux faces, tombes, caisses, poteau et
//   pilier), à moitié de taille aussi ;
// - étape 4, les toits de la maison et le soubassement de la vue en coupe (Toitures/), déjà dessinés à 600 px par case,
//   à leur taille.
// Chaque image sort en WebP (qualité 92, comme les pions) dans prototype-web/assets/decors/.
// Usage : node scripts/build-decors.js (demande cwebp).
const fs=require("fs");
const path=require("path");
const {execFileSync}=require("child_process");

const ROOT=path.resolve(__dirname,"..");
const SRC=path.join(ROOT,"assets-src/Decors");
const OUT=path.join(ROOT,"prototype-web/assets/decors");
const LOTS=[
  {de:path.join(SRC,"Sols"),vers:path.join(OUT,"sols"),echelle:1},
  {de:path.join(SRC,"Raccords/Matieres"),vers:path.join(OUT,"matieres"),echelle:1},
  {de:path.join(SRC,"Cases"),vers:path.join(OUT,"cases"),echelle:0.5},
  {de:path.join(SRC,"Aretes"),vers:path.join(OUT,"aretes"),echelle:0.5},
  {de:path.join(SRC,"Toitures"),vers:path.join(OUT,"toitures"),echelle:1},
];
// La largeur d'un PNG, lue dans son en-tête.
const largeur=f=>fs.readFileSync(f).readUInt32BE(16);

for(const {de,vers,echelle} of LOTS){
  fs.mkdirSync(vers,{recursive:true});
  for(const f of fs.readdirSync(de).filter(f=>f.endsWith(".png")).sort()){
    const sortie=path.join(vers,f.replace(/\.png$/,".webp")),source=path.join(de,f);
    const taille=echelle===1?[]:["-resize",String(Math.round(largeur(source)*echelle)),"0"];
    execFileSync("cwebp",["-quiet","-q","92","-m","6",...taille,source,"-o",sortie]);
    console.log(path.relative(ROOT,sortie),fs.statSync(sortie).size);
  }
}
