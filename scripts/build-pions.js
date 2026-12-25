#!/usr/bin/env node
"use strict";
// Les pions de la vue ISO du combat (doc 21), tirés des masters de Chatty :
// - nos mercenaires (assets-src/Pions/mercenaires/) : le cadre V2 et les ornements des niveaux II à V, dans les trois
//   finitions (bronze, argent, or : la palette de chaque finition remplace le gris du métal, comme dans rendu.js), et le
//   disque des médaillons ;
// - les ennemis (assets-src/Pions/ennemis/defaut/) : l'écu V4 et ses ornements des rangs II à V, et le récepteur
//   hexagonal ;
// - les socles du cavalier et de sa monture (assets-src/Pions/montures/) : une case, deux cases (montant, descendant) et
//   2 × 2 cases, dans les trois finitions déjà peintes par Chatty, marges transparentes gardées.
// Chaque calque garde la toile de son pion (1040 × 1760 pour le V2, 650 × 1100 pour l'écu) et sort en WebP à moitié de
// taille dans prototype-web/assets/pions/. L'avatar, la vie, les pictos et l'ombre sont posés par le jeu.
// Usage : node scripts/build-pions.js
const fs=require("fs");
const path=require("path");
const {chromium}=require("playwright");

const ROOT=path.resolve(__dirname,"..");
const MERC=path.join(ROOT,"assets-src/Pions/mercenaires");
const ECU=path.join(ROOT,"assets-src/Pions/ennemis/defaut");
const MONTURES=path.join(ROOT,"assets-src/Pions/montures");
const OUT=path.join(ROOT,"prototype-web/assets/pions");
const uri=f=>"data:image/png;base64,"+fs.readFileSync(f).toString("base64");

(async()=>{
  fs.mkdirSync(OUT,{recursive:true});
  const src={
    cadre:uri(path.join(MERC,"cadre.png")),disque:uri(path.join(MERC,"disque.png")),
    bronze:uri(path.join(MERC,"bronze.png")),argent:uri(path.join(MERC,"argent.png")),or:uri(path.join(MERC,"or.png")),
    ecu:uri(path.join(ECU,"ecu-acier.png")),hex:uri(path.join(ECU,"acier-noir-hex.png"))
  };
  for(let n=2;n<=5;n++){ src["niveau-"+n]=uri(path.join(MERC,`niveau-${n}.png`)); src["rang-"+n]=uri(path.join(ECU,`rang-${n}.png`)); }
  for(const f of ["bronze","argent","or"]){
    src["socle-1-"+f]=uri(path.join(MONTURES,"une-case",`socle-${f}.png`));
    src["socle-4-"+f]=uri(path.join(MONTURES,"2x2",`socle-${f}.png`));
    for(const sens of ["montant","descendant"]) src[`socle-2-${sens}-${f}`]=uri(path.join(MONTURES,"doubles",`socle-${sens}-${f}.png`));
  }
  const browser=await chromium.launch();
  const page=await browser.newPage();
  const files=await page.evaluate(async src=>{
    const load=s=>new Promise((ok,ko)=>{const im=new Image();im.onload=()=>ok(im);im.onerror=ko;im.src=s;});
    const img={};for(const [k,v] of Object.entries(src)) img[k]=await load(v);
    // La palette d'une finition : la ligne 128 de son PNG, le gris du métal pris comme abscisse (rendu.js de Chatty).
    const lut={};
    for(const f of ["bronze","argent","or"]){ const c=document.createElement("canvas");c.width=256;c.height=256;
      const x=c.getContext("2d");x.drawImage(img[f],0,0);lut[f]=x.getImageData(0,128,256,1).data; }
    const layer=(w,h,draw,finish)=>{const c=document.createElement("canvas");c.width=w;c.height=h;const x=c.getContext("2d");draw(x);
      if(finish){ const d=x.getImageData(0,0,w,h),p=d.data,l=lut[finish];
        for(let i=0;i<p.length;i+=4){ if(!p[i+3]) continue; const j=p[i]*4; p[i]=l[j];p[i+1]=l[j+1];p[i+2]=l[j+2]; }
        x.putImageData(d,0,0); }
      const o=document.createElement("canvas");o.width=w/2;o.height=h/2;const ox=o.getContext("2d");ox.imageSmoothingQuality="high";
      ox.drawImage(c,0,0,w/2,h/2);return o.toDataURL("image/webp",0.92);};
    const out={};
    for(const f of ["bronze","argent","or"]){
      out[`cadre-${f}.webp`]=layer(1040,1760,x=>x.drawImage(img.cadre,0,160),f);
      for(let n=2;n<=5;n++) out[`niveau-${n}-${f}.webp`]=layer(1040,1760,x=>x.drawImage(img["niveau-"+n],0,160),f);
      out[`disque-${f}.webp`]=layer(384,412,x=>x.drawImage(img.disque,0,0,384,412),f);
    }
    out["ecu.webp"]=layer(650,1100,x=>x.drawImage(img.ecu,49,76),null);
    for(let n=2;n<=5;n++) out[`ecu-rang-${n}.webp`]=layer(650,1100,x=>x.drawImage(img["rang-"+n],0,0),null);
    out["hex.webp"]=layer(220,252,x=>x.drawImage(img.hex,0,0,220,252),null);
    for(const f of ["bronze","argent","or"]){
      out[`socle-1-${f}.webp`]=layer(960,480,x=>x.drawImage(img["socle-1-"+f],0,0),null);
      out[`socle-4-${f}.webp`]=layer(1320,660,x=>x.drawImage(img["socle-4-"+f],0,0),null);
      for(const sens of ["montant","descendant"]) out[`socle-2-${sens}-${f}.webp`]=layer(1320,660,x=>x.drawImage(img[`socle-2-${sens}-${f}`],0,0),null);
    }
    return out;
  },src);
  await browser.close();
  for(const [name,data] of Object.entries(files)){
    fs.writeFileSync(path.join(OUT,name),Buffer.from(data.split(",")[1],"base64"));
  }
  console.log(Object.keys(files).length+" images dans "+path.relative(ROOT,OUT));
})().catch(e=>{ console.error(e); process.exit(1); });
