// Grille de terrain, origine au sommet du losange. x va à droite, y à gauche.
const sols=['herbe-rase','marais','eboulis','eau-peu-profonde','plancher','gouffre']
const noms=['Herbe','Marais','Éboulis','Eau','Plancher','Gouffre']
const fichiers=sols.map(s=>'../Sols/sol-'+s+'.png').concat(['rive','gravier','falaise','poutre'].map(s=>'Matieres/'+s+'.png'))
const clamp=x=>Math.max(0,Math.min(1,x))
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
if(typeof module!=='undefined')module.exports={terrain,fichiers,sols,noms}
