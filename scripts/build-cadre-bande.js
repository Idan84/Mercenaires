"use strict";

// Le cadre de la bande d'« En bref » de la fiche complète (assets/kit/cadres/cadre-bande.webp, rendu b-bande de la bible).
// Usage : node scripts/build-cadre-bande.js [source] [sortie.png] [allongement]
//   par défaut : prototype-web/assets/kit/cadres/cadre-large.webp → cadre-bande.png (à convertir en WebP), allongement 32 px.
// Un cadre pour la bande d'« En bref » (Idan, 2026-11-29 : « étire de 50 % les barres obliques ») : kit/cadre-large.webp dont
// chaque pan oblique est allongé de moitié, sans changer l'épaisseur du filet ni sa lumière. Pour chaque coin (ramené en haut
// à gauche par symétrie, puis remis en place) : on coupe le pan en son milieu M, perpendiculairement ; la moitié qui porte la
// barre du haut glisse de d vers la droite, celle qui porte la barre de gauche glisse de d vers le bas ; le vide (d√2 le long
// du pan) se comble avec un morceau de 16 px pris au milieu du pan, répété bout à bout (le grain du métal est gardé). Les
// barres droites sont reprises telles quelles (échelle 1), juste à côté des coins : aucun raccord. Sortie : une image en 9
// tranches pour border-image (tranche T = T0 + d).
const {chromium}=require("playwright");const fs=require("fs");
const path=require("path");
const [src,out,D]=[process.argv[2]||path.join(__dirname,"../prototype-web/assets/kit/cadres/cadre-large.webp"),process.argv[3]||"cadre-bande.png",+(process.argv[4]||32)];
(async()=>{const b=await chromium.launch(),p=await b.newPage();
await p.setContent('<img id=i src="data:image/webp;base64,'+fs.readFileSync(src).toString("base64")+'">');await p.waitForTimeout(200);
const data=await p.evaluate(async d=>{
  const I=document.getElementById("i"),W=I.naturalWidth,H=I.naturalHeight,T0=90,T=T0+d;
  const mk=(w,h)=>{const c=document.createElement("canvas");c.width=w;c.height=h;return c;};
  const S2=Math.SQRT1_2,u={x:S2,y:-S2},n={x:S2,y:S2},M={x:47,y:48},BIG=2000;
  // Un demi-plan / une bande perpendiculaire au pan : e = (p − C)·u entre e0 et e1.
  const bande=(g,C,e0,e1)=>{const P=(k,e)=>({x:C.x+u.x*e+n.x*k,y:C.y+u.y*e+n.y*k});const q=[P(BIG,e0),P(-BIG,e0),P(-BIG,e1),P(BIG,e1)];
    g.beginPath();g.moveTo(q[0].x,q[0].y);q.slice(1).forEach(v=>g.lineTo(v.x,v.y));g.closePath();};
  const coinSource=(fx,fy)=>{const c=mk(T0,T0),g=c.getContext("2d");g.translate(fx?T0:0,fy?T0:0);g.scale(fx?-1:1,fy?-1:1);
    g.drawImage(I,fx?-(W-T0):0,fy?-(H-T0):0);return c;};
  const coinAllonge=s=>{const c=mk(T,T),g=c.getContext("2d"),L=d*Math.SQRT2,w=16;
    // le morceau du milieu du pan
    const m=mk(T0,T0),mg=m.getContext("2d");bande(mg,M,-w/2-2,w/2+2);mg.clip();mg.drawImage(s,0,0);
    // le vide, comblé bout à bout : chaque morceau déborde de 2 px sur ses voisins (pas de liseré clair aux jonctions), et
    // la suite déborde un peu sur les deux moitiés, dessinées par-dessus
    const C0={x:M.x,y:M.y+d};g.save();bande(g,C0,-3,L+3);g.clip();
    for(let k=0;k*w<L+w;k++) g.drawImage(m,u.x*(k*w+w/2),d+u.y*(k*w+w/2));
    g.restore();
    // les deux moitiés
    g.save();bande(g,{x:M.x+d,y:M.y},0,BIG);g.clip();g.drawImage(s,d,0);g.restore();
    g.save();bande(g,{x:M.x,y:M.y+d},-BIG,0);g.clip();g.drawImage(s,0,d);g.restore();
    return c;};
  const EW=W-2*T0,EH=H-2*T0,R=mk(2*T+EW,2*T+EH),rg=R.getContext("2d");
  for(const [fx,fy] of [[0,0],[1,0],[0,1],[1,1]]){const k=coinAllonge(coinSource(fx,fy));
    rg.save();rg.translate(fx?R.width:0,fy?R.height:0);rg.scale(fx?-1:1,fy?-1:1);rg.drawImage(k,0,0);rg.restore();}
  rg.drawImage(I,T0,0,EW,T0,T,0,EW,T0);                       // haut, à l'échelle 1
  rg.drawImage(I,T0,H-T0,EW,T0,T,R.height-T0,EW,T0);          // bas
  rg.drawImage(I,0,T0,T0,EH,0,T,T0,EH);                       // gauche
  rg.drawImage(I,W-T0,T0,T0,EH,R.width-T0,T,T0,EH);           // droite
  return {url:R.toDataURL("image/png"),T,w:R.width,h:R.height};
},D);
fs.writeFileSync(out,Buffer.from(data.url.split(",")[1],"base64"));console.log("cadre écrit",out,"tranche",data.T,"taille",data.w+"×"+data.h);
await b.close();})();
