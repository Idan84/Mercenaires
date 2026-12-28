#!/usr/bin/env node
"use strict";
// Zones de clic des cartes de bâtiment (data/reference/building-maps.json, prototype-web/building-map-ui.js).
// Pour un calque, garde les pixels opaques (alpha ≥ 200 : les halos et les ombres peintes dans le PNG ne comptent pas)
// dans le rectangle `hit` donné, resserre ce rectangle sur eux, puis décrit leur contour par bandes horizontales :
// le bord gauche de haut en bas, le bord droit de bas en haut, en % du rectangle (le clip-path du bouton).
// Usage : node scripts/contours-cartes.js <code du bâtiment>   (recalcule hit et shape de tous ses calques)
// Lecture des images : ImageMagick (identify, convert).
const {execFileSync}=require("node:child_process");
const fs=require("node:fs"),path=require("node:path");
const OPAQUE=200,BANDS=20;

function alphaOf(file){
  const [w,h]=execFileSync("identify",["-format","%w %h",file]).toString().split(" ").map(Number);
  const a=execFileSync("convert",[file,"-alpha","extract","-depth","8","gray:-"],{maxBuffer:1<<28});
  if(a.length!==w*h) throw new Error("alpha illisible : "+file);
  return {w,h,a};
}
const pct=v=>`${+v.toFixed(1)}%`;

// size : [w, h] du calque dans le cadre de la carte (l'image peut être plus grande : le Ludus) ; bound : [x, y, w, h] dans
// le calque (peut déborder) ; limit : hauteur dans le calque au-delà de laquelle il est coupé. Le résultat est dans le calque.
function contour(file,size=null,bound=null,limit=Infinity){
  const {w,h,a}=alphaOf(file),kx=size?w/size[0]:1,ky=size?h/size[1]:1;
  const [bx,by,bw,bh]=bound?[bound[0]*kx,bound[1]*ky,bound[2]*kx,bound[3]*ky]:[0,0,w,h];
  limit*=ky;
  const x0=Math.max(0,bx),y0=Math.max(0,by),x1=Math.min(w,bx+bw),y1=Math.min(h,by+bh,limit);
  let top=Infinity,bottom=-1,left=Infinity,right=-1;
  for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++) if(a[y*w+x]>=OPAQUE){
    if(y<top) top=y; if(y>bottom) bottom=y; if(x<left) left=x; if(x>right) right=x;
  }
  if(bottom<0) throw new Error("aucun pixel opaque : "+file);
  const hw=right-left+1,hh=bottom-top+1,bands=Math.min(BANDS,Math.ceil(hh/4)),rows=[];
  for(let i=0;i<bands;i++){
    const ya=top+Math.floor(i*hh/bands),yb=top+Math.floor((i+1)*hh/bands);
    let l=Infinity,r=-1;
    for(let y=ya;y<yb;y++) for(let x=left;x<=right;x++) if(a[y*w+x]>=OPAQUE){ if(x<l) l=x; if(x>r) r=x; }
    if(r<0) continue;
    const y=i===0?0:i===bands-1?hh:(ya+yb)/2-top;
    rows.push([l-left,r+1-left,y]);
  }
  const points=[...rows.map(([l,,y])=>[l,y]),...rows.reverse().map(([,r,y])=>[r,y])];
  const hit=[left/kx,top/ky,hw/kx,hh/ky].map(Math.round);
  return {hit,shape:points.map(([x,y])=>`${pct(100*x/hw)} ${pct(100*y/hh)}`).join(",")};
}

module.exports=contour;

if(require.main===module){
  const code=process.argv[2];
  const root=path.join(__dirname,".."),file=path.join(root,"data/reference/building-maps.json");
  const text=fs.readFileSync(file,"utf8"),maps=JSON.parse(text),map=maps[code];
  if(!map){ console.error("Bâtiment inconnu : "+code);process.exit(1); }
  let out=text;
  for(const [key,room] of Object.entries(map.rooms)) room.layers.forEach((layer,i)=>{
    let limit=Infinity;
    if(room.cut) for(const level of map.levels){
      const place=level.places?.[key]?.[i]||room.places?.[i];
      if(place) limit=Math.min(limit,room.cut-place[1]);
    }
    const next={...layer,...contour(path.join(root,"prototype-web",map.folder,layer.file),[layer.w,layer.h],layer.hit,limit)};
    out=out.replace(JSON.stringify(layer),JSON.stringify(next));
  });
  JSON.parse(out);
  fs.writeFileSync(file,out);
  console.log("Zones recalculées : "+code);
}
