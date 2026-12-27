"use strict";

// Le sol de la vue ISO du combat (doc 22, § 3 et § 8 ; Idan, 2026-12-27 : « Je valide de manière temporaire ! Faut que
// je vois dans une partie pour trancher.. L'idée, c'est que ça soit beau ») : les six sols de Chatty et leurs bords
// dessinés (rive, gravier, poutres, falaise), peints une seule fois par carte, à plat ; la vue ISO met l'image en
// perspective avec le reste du plateau. Le calcul des bords est celui de Chatty (assets-src/Decors/Raccords/raccords.js),
// repris tel quel dans terrain(). Module pur, sans écran : mission.js l'appelle en vue ISO ; la vue tactique n'en a pas.
const MISSION_SOL=(()=>{
  // L'ordre de Chatty : il décide quel sol passe par-dessus l'autre et quelle matière borde la jonction.
  const SOLS=["herbe-rase","marais","eboulis","eau-peu-profonde","plancher","gouffre"];
  const MATIERES=["rive","gravier","falaise","poutre"];
  const FICHIERS=SOLS.map(s=>"assets/decors/sols/sol-"+s+".webp").concat(MATIERES.map(m=>"assets/decors/matieres/"+m+".webp"));
  // Le sol de chaque type de case (combat-cells.json) ; les autres (terrain, végétation, forêt, mur) restent en herbe,
  // leurs décors debout viendront par-dessus (étape 2). L'eau profonde prend l'eau en attendant sa texture.
  const PAR_CASE={boue:1,eboulis:2,eau_peu_profonde:3,eau_profonde:3,plancher:4,gouffre:5};
  // Les bords de la carte : le sol déborde d'une case en haut et à gauche, de deux en bas et à droite (la marge de la
  // carte est plus large de ce côté), en reprenant la case la plus proche.
  const MARGE={avant:1,apres:2};

  function solDeCase(code){ return PAR_CASE[code]||0; }

  // La grille de Chatty (son origine au sommet du losange, x vers le bas à droite, y vers le bas à gauche) : à l'écran,
  // le sud de la carte part en bas à droite et l'ouest en bas à gauche (mission-iso.js). x suit donc r, y suit le
  // retour des colonnes. caseAt(q, r) donne le type de case (combat-cells.json) de chaque case de la carte.
  function grille(cols,rows,caseAt){
    const {avant,apres}=MARGE,clamp=(v,n)=>Math.max(0,Math.min(n-1,v)),g=[];
    for(let y=0;y<cols+avant+apres;y++){
      const q=clamp(cols-1-(y-apres),cols),ligne=[];
      for(let x=0;x<rows+avant+apres;x++) ligne.push(solDeCase(caseAt(q,clamp(x-avant,rows))));
      g.push(ligne);
    }
    return g;
  }
  // Où poser l'image sur la carte à plat, en cases : son coin haut gauche et sa taille.
  function cadre(cols,rows){
    const {avant,apres}=MARGE;
    return {left:-avant,top:-avant,cols:cols+avant+apres,rows:rows+avant+apres};
  }
  // Une empreinte de la grille, pour ne repeindre que si elle change.
  function cle(g,S){ return S+":"+g.map(l=>l.join("")).join("/"); }

  // --- Le calcul de Chatty (raccords.js, V1), sans changement ---
  const clamp=x=>Math.max(0,Math.min(1,x));
  function smooth(x){x=clamp(x);return x*x*(3-2*x)}
  function sample(img,u,v){
   let x=Math.floor((u-Math.floor(u))*img.width),y=Math.floor((v-Math.floor(v))*img.height)
   return (y*img.width+x)*4
  }
  function terrain(grid,S,maps){
   const H=grid.length*S,W=grid[0].length*S,pix=new Uint8ClampedArray(W*H*4)
   const {sin}=Math
   const cell=(x,y)=>grid[Math.max(0,Math.min(grid.length-1,y))][Math.max(0,Math.min(grid[0].length-1,x))]
   const abyss=new Uint8Array(W*H), water=new Uint8Array(W*H)
   for(let Y=0;Y<H;Y++)for(let X=0;X<W;X++){
   const u=(X+.5)/S,v=(Y+.5)/S,x=u|0,y=v|0
   const n=.048*sin(u*8+3*sin(v*6))+.052*sin(v*13+2*sin(u*5))+.023*sin(32*u+4*sin(14*v))+.014*sin(70*v+35*u)+.009*sin(115*u-97*v)
   const m=.052*sin(9*v+2*sin(7*u))+.028*sin(17*u+12*v)+.016*sin(53*u-31*v)+.01*sin(120*u+101*v)
   const wood=cell(x,y)===4
   let U=wood?u:u+n,V=wood?v:v+m
   if(cell(Math.floor(U),Math.floor(V))===4){U=u;V=v}
   let i=Math.floor(U),j=Math.floor(V),a=cell(i,j),b=a,d=.28,along=0
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   let r=cell(i+dx,j+dy)
   if(r===a)continue
   let du=(a===4||r===4)?u:U,dv=(a===4||r===4)?v:V
   let h=Math.max(0,Math.abs(du-i-dx-.5)-.5),l=Math.max(0,Math.abs(dv-j-dy-.5)-.5)
   let D=Math.sqrt(h*h+l*l)
   if(D<d){b=r;d=D;along=h>l?v:u}
   }
   let idx=Y*W+X,o=idx*4,ia=sample(maps[a],u/3,v/3),A=maps[a].data
   pix[o+3]=255;abyss[idx]=+(a===5);water[idx]=+(a===3)
   for(let z=0;z<3;z++)pix[o+z]=A[ia+z]
   if(a===b)continue
   let hi=Math.max(a,b),lo=Math.min(a,b),t=a===hi?d:-d
   let src=maps[hi],dst=maps[lo],si=sample(src,u/3,v/3),di=sample(dst,u/3,v/3)
   let edge=maps[hi===4?9:hi===2||lo===2||hi===5?7:6]
   let ei=sample(edge,u*.45,v*1.65),mix=+(t>=0),alpha=0,light=1
   if(hi===1)mix=smooth(.5+t/.44)
   if(hi===2){mix=smooth(.5+t/.32);alpha=.86*smooth(1-d/.19)}
   if(hi===3){
   let marsh=lo===1
   mix=smooth(.5+t/(marsh?.24:.10))
   alpha=(marsh?.6:1)*smooth(1-Math.abs(t+.052)/.147)
   light=1-.32*Math.exp(-((t-.036)**2)/.0017)+.21*Math.exp(-((t-.072)**2)/.00012)
   }
   if(hi===4){
   if(t>=0&&t<.089){ei=sample(edge,along/1.25,t/.089);alpha=1}
   light=t<0?1-.6*smooth(1-d/.087):1
   }
   if(hi===5){
   if(t<0&&lo!==4){alpha=smooth(1-d/.115);light=.66+.62*smooth(1-d/.041)}
   if(t<0&&lo===4&&d<.09){edge=maps[9];ei=sample(edge,along/1.25,d/.09);alpha=1}
   }
   for(let z=0;z<3;z++){
   let val=src.data[si+z]*mix+dst.data[di+z]*(1-mix)
   pix[o+z]=((1-alpha)*val+alpha*edge.data[ei+z])*light
   }
   }
   // Parcours vertical à l'écran : parois visibles seulement sur le bord arrière.
   const depth=.70*S,rock=maps[8]
   for(let k=1-H;k<W;k++){
   let origin=-1,fall=false
   for(let x=Math.max(0,k),y=x-k;x<W&&y<H;x++,y++){
   let i=y*W+x
   if(!abyss[i]){origin=x;fall=!!water[i];continue}
   if(origin<0||x-origin>=depth)continue
   let t=(x-origin)/depth,off=sample(rock,k/(1.85*S),t*.98),w=smooth(1-t),s=fall?.68:.92
   for(let z=0;z<3;z++)pix[4*i+z]=pix[4*i+z]*(1-w)+rock.data[off+z]*w*s
   }}
   return {data:pix,width:W,height:H}
  }

  return {SOLS,MATIERES,FICHIERS,PAR_CASE,MARGE,solDeCase,grille,cadre,cle,terrain};
})();

if(typeof module!=="undefined") module.exports={MISSION_SOL};
