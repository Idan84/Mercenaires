#!/usr/bin/env node
"use strict";
// Les décors de la vue ISO du combat (doc 22), tirés des masters de Chatty (assets-src/Decors/) :
// - étape 1, les sols (Sols/sol-*.png, 1024 × 1024, raccordables) et les matières des bords entre deux sols
//   (Raccords/Matieres/ : rive, gravier, falaise, poutre).
// Chaque image garde sa taille et sort en WebP (qualité 92, comme les pions) dans prototype-web/assets/decors/.
// Usage : node scripts/build-decors.js (demande cwebp).
const fs=require("fs");
const path=require("path");
const {execFileSync}=require("child_process");

const ROOT=path.resolve(__dirname,"..");
const SRC=path.join(ROOT,"assets-src/Decors");
const OUT=path.join(ROOT,"prototype-web/assets/decors");
const LOTS=[
  {de:path.join(SRC,"Sols"),vers:path.join(OUT,"sols")},
  {de:path.join(SRC,"Raccords/Matieres"),vers:path.join(OUT,"matieres")},
];

for(const {de,vers} of LOTS){
  fs.mkdirSync(vers,{recursive:true});
  for(const f of fs.readdirSync(de).filter(f=>f.endsWith(".png")).sort()){
    const sortie=path.join(vers,f.replace(/\.png$/,".webp"));
    execFileSync("cwebp",["-quiet","-q","92","-m","6",path.join(de,f),"-o",sortie]);
    console.log(path.relative(ROOT,sortie),fs.statSync(sortie).size);
  }
}
