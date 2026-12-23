#!/usr/bin/env node
"use strict";

// L'intégration des dépôts de la Design Lab (Idan, 2026-12-21 : « Ça peut pas se retraiter de manière auto ? Y'a besoin
// que tu regardes à chaque fois ? »). Les dépôts sont sur Hostinger (media/depots/index.json, prototype-web/api/lib/
// depots.php) ; ce script :
// 1. prend ceux qui ne sont pas encore traités (registre : assets-src/depots-integres.json) ; d'un même dépôt
//    « remplacer » sur une même image, seul le plus récent compte ;
// 2. les vérifie tout seul, à la place d'un coup d'œil : image lisible, taille et proportions (celles de l'image du jeu,
//    ou de la scène de sa famille : images.json, repere), fond (transparent ou uni), liseré vert au bord, poussières
//    (pixels presque transparents loin du sujet : ignorés), et pour un remplacement, le cadrage face à l'image du jeu ;
// 3. intègre ceux qui passent, dans les familles prises en charge :
//    - objets : le master dans assets-src/Equipements/<Type>/ (même nom, en PNG), puis scripts/build-equipment.js
//      (transparence conservée dans les deux tailles) ;
//    - taverne : le master dans assets-src/Taverne/ (un calque, ou une variante dans « Alternate … »), puis
//      scripts/build-tavern.js (un calque trop grand ou ailleurs est ramené à la place de l'original) ;
//    les autres familles, et un dépôt qui ne passe pas, restent « à voir » ;
// 4. écrit le registre et un rapport (avant / après, vérifications) en PNG, en pages de 30 au-delà.
// Les PNG d'équipement qu'Idan dépose par FTP dans media/Equipements_PNG/ (2026-12-22, api/equipements-png.php) passent
// par le même chemin : chacun est un dépôt « remplacer » de l'objet que son nom désigne.
// Usage : node scripts/integrer-depots.js <rapport.png> [--essai]   (--essai : vérifie et fait le rapport, n'intègre rien)
//         node scripts/integrer-depots.js --ecarter <id> [raison]   (un dépôt qu'on ne veut pas : il ne revient plus)
//         … --accepter <id> [<id>…]   (Idan les accepte malgré une alerte : un objet vert n'a pas de liseré)
// Nécessite Playwright (mesures, rapport), ImageMagick (build-equipment.js) et l'accès au site.
const fs=require("fs");
const crypto=require("crypto");
const os=require("os");
const path=require("path");
const {execFileSync}=require("child_process");
const Equipment=require("./build-equipment.js");
const Tavern=require("./build-tavern.js");

const ROOT=path.resolve(__dirname,"..");
const SITE="https://bloodandwages.idanwizen.com";
const PNG_API=SITE+"/api/equipements-png.php";
const REGISTRE=path.join(ROOT,"assets-src","depots-integres.json");
const WEB=path.join(ROOT,"prototype-web");
// Les seuils des vérifications.
const SEUILS={proportions:0.03,vert:0.02,cadrageCentre:0.06,cadrageTaille:0.12};

function lireRegistre(){
  if(!fs.existsSync(REGISTRE)) return {schema_version:1,description:"",rows:[]};
  return JSON.parse(fs.readFileSync(REGISTRE,"utf8"));
}
function ecrireRegistre(reg){
  reg.description="Les dépôts de la Design Lab déjà traités par scripts/integrer-depots.js : intégrés au jeu, ou écartés. "
    +"Un dépôt absent d'ici est en attente.";
  reg.row_count=reg.rows.length;
  fs.writeFileSync(REGISTRE,JSON.stringify(reg,null,2)+"\n");
}

// Les dépôts à traiter : pas encore au registre, avec un fichier ; d'un « remplacer » sur la même image, le plus récent
// (les plus anciens sont « remplacés »).
function enAttente(depots,reg){
  const faits=new Set(reg.rows.map(r=>r.id)),vus=new Set(),out=[],remplaces=[];
  for(const d of depots){ // les plus récents d'abord (depots.php, depot_reindexer)
    if(faits.has(d.id)) continue;
    if(d.type==="remplacer"&&d.cible){
      if(vus.has(d.cible)){ remplaces.push(d); continue; }
      vus.add(d.cible);
    }
    out.push(d);
  }
  return {aTraiter:out,remplaces};
}

// Les PNG d'équipement déposés par FTP (Idan, 2026-12-22 : « Comment je fais pour remplacer rapidement tous les JPEG
// d'équipement par des PNG ? ») : chacun devient un dépôt « remplacer » de l'objet que son nom désigne (build-equipment.js,
// masterOut ; un sous-dossier de famille lève un doute). Son id suit le chemin, la taille et la date du fichier : un PNG
// déjà intégré n'est repris que s'il change.
function depotsPng(liste){
  const base=liste?.base||"media/Equipements_PNG",cle=s=>Equipment.slug(s).replace(/s$/,"");
  return (liste?.files||[]).map(f=>{
    const parties=String(f.path).split("/"),nom=parties.at(-1),sous=parties.length>1?cle(parties[0]):null;
    const familles=Equipment.families.filter(fa=>sous&&cle(fa.dir)===sous);
    const sorties=[...new Set((familles.length?familles:Equipment.families).map(fa=>Equipment.masterOut(fa,nom)).filter(Boolean))];
    const id="png-"+crypto.createHash("sha1").update(`${f.path}|${f.octets}|${f.date}`).digest("hex").slice(0,12);
    const d={id,type:"remplacer",famille:"objets",fichier:`${base}/${f.path}`,date:f.date,png:f.path};
    if(sorties.length===1) d.cible=`assets/equipment-large/${sorties[0]}.webp`;
    else d.erreur=sorties.length?`Nom ambigu (${sorties.join(", ")}) : le ranger dans le sous-dossier de sa famille.`
      :"Nom ou tier non reconnu : l'objet et son tier, comme « Hache_guerre_2.png ».";
    return d;
  });
}

// Où ranger le master d'un dépôt, selon sa famille et son image cible. {famille, master (chemin relatif à la racine),
// supprimer (anciens masters), build} ou {erreur}.
const COUCHES={fond:"BG_EMPTY",annonce:"Annonce",menu:"Menu",table1:"Table_1",table2:"Table_2",trappe:"Trappe",
  tavernier:"Tavernier","premier-plan":"Premier_plan"};
const DOSSIERS_VARIANTES={tavernier:"Alternate tavernier",table1:"Alternate table 1",table2:"Alternate table 2"};
function destination(d){
  if(d.erreur) return {erreur:d.erreur};
  const ext=path.extname(d.fichier||"").toLowerCase()||".png",court=String(d.id).slice(-6);
  if(d.type==="reutiliser") return {erreur:"Donner un rôle à une image : pas encore automatique."};
  if(d.famille==="objets"){
    const m=String(d.cible).match(/^assets\/equipment(?:-large)?\/([a-z]+)\/([a-z0-9-]+)-(\d)\.webp$/);
    const fam=m&&Equipment.families.find(f=>f.out===m[1]);
    if(!fam) return {erreur:"Image d'objet inconnue : "+d.cible};
    const sortie=`${m[1]}/${m[2]}-${m[3]}`;
    const anciens=Equipment.masters(fam.dir).filter(f=>Equipment.masterOut(fam,f)===sortie);
    let base=anciens[0]?path.parse(anciens[0]).name:null;
    if(!base){
      const nom=fam.names.find(n=>Equipment.slug(n)===m[2]);
      if(!nom) return {erreur:"Objet introuvable dans les données : "+m[2]};
      base=nom.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^A-Za-z0-9]+/g,"_").replace(/^_|_$/g,"")+"_T"+m[3];
    }
    return {famille:"objets",master:path.join("assets-src","Equipements",fam.dir,base+ext),
      supprimer:anciens.map(f=>path.join("assets-src","Equipements",fam.dir,f)),only:`${fam.dir}/${base}${ext}`,jeu:d.cible};
  }
  if(d.famille==="taverne"){
    const c=String(d.cible).replace(/^assets\/taverne\//,"");
    const calque=c.match(/^([a-z0-9-]+)\.webp$/),variante=c.match(/^([a-z0-9]+)\/([a-z0-9-]+)\.webp$/);
    const tav="assets-src/Taverne";
    if(calque&&COUCHES[calque[1]]){
      if(d.type==="variante"){
        const dossier=DOSSIERS_VARIANTES[calque[1]];
        if(!dossier) return {erreur:`Le calque ${calque[1]} n'a pas de variantes.`};
        return {famille:"taverne",master:path.join(tav,dossier,`depot-${court}${ext}`),calque:calque[1],cle:`depot-${court}`};
      }
      return {famille:"taverne",master:path.join(tav,COUCHES[calque[1]]+ext),calque:calque[1],
        supprimer:[".png",".jpg",".jpeg",".webp"].filter(e=>e!==ext).map(e=>path.join(tav,COUCHES[calque[1]]+e))};
    }
    const set=variante&&Tavern.VARIANT_SETS.find(s=>s.out===variante[1]);
    if(set){
      const dossier=DOSSIERS_VARIANTES[set.layer];
      const cle=d.type==="variante"?`depot-${court}`:variante[2];
      return {famille:"taverne",master:path.join(tav,dossier,cle+ext),calque:set.layer,cle};
    }
    return {erreur:"Image de la taverne inconnue : "+d.cible};
  }
  return {erreur:`Famille « ${d.famille} » : pas encore automatique.`};
}

// Les mesures d'une image (dans le navigateur) : taille, pourtour transparent, couleur du fond s'il est uni, cadre du
// sujet (en part de l'image), part du bord qui tire sur le vert, poussières (morceaux presque transparents).
async function mesurer(page,file){
  const type=/\.png$/i.test(file)?"png":/\.webp$/i.test(file)?"webp":"jpeg";
  const src=`data:image/${type};base64,`+fs.readFileSync(file).toString("base64");
  return page.evaluate(async src=>{
    const im=new Image();im.src=src;
    try{ await im.decode(); }catch{ return null; }
    const W=im.naturalWidth,H=im.naturalHeight,c=document.createElement("canvas");
    // Mesuré sur 800 px au plus de large : assez fin, et rapide.
    const k=Math.min(1,800/W),w=Math.max(1,Math.round(W*k)),h=Math.max(1,Math.round(H*k));
    c.width=w;c.height=h;const g=c.getContext("2d",{willReadFrequently:true});g.drawImage(im,0,0,w,h);
    const d=g.getImageData(0,0,w,h).data,n=w*h,A=p=>d[p*4+3];
    let bord=0,clair=0;const coul=[];
    for(let x=0;x<w;x++) for(const y of [0,h-1]){ const p=y*w+x;bord++; if(A(p)<250) clair++; else coul.push([d[p*4],d[p*4+1],d[p*4+2]]); }
    for(let y=0;y<h;y++) for(const x of [0,w-1]){ const p=y*w+x;bord++; if(A(p)<250) clair++; else coul.push([d[p*4],d[p*4+1],d[p*4+2]]); }
    const transparent=clair>bord*0.9;
    const med=i=>coul.map(c=>c[i]).sort((a,b)=>a-b)[coul.length>>1]??0;
    const fond=transparent?null:[med(0),med(1),med(2)];
    const ecart=fond?coul.filter(c=>Math.abs(c[0]-fond[0])+Math.abs(c[1]-fond[1])+Math.abs(c[2]-fond[2])>60).length/Math.max(1,coul.length):0;
    // Le sujet : opaque (alpha > 40) et, sur un fond uni, loin de sa couleur.
    const sujet=p=>A(p)>40&&(!fond||Math.abs(d[p*4]-fond[0])+Math.abs(d[p*4+1]-fond[1])+Math.abs(d[p*4+2]-fond[2])>60);
    let x0=w,y0=h,x1=-1,y1=-1;
    for(let p=0;p<n;p++) if(sujet(p)){ const x=p%w,y=(p-x)/w; if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; }
    // Le bord du sujet (un pixel du sujet voisin d'un pixel qui ne l'est pas) : part qui tire sur le vert.
    let nb=0,nv=0;
    if(transparent) for(let y=1;y<h-1;y++) for(let x=1;x<w-1;x++){
      const p=y*w+x;
      if(!(A(p)>10)) continue;
      if(A(p-1)>10&&A(p+1)>10&&A(p-w)>10&&A(p+w)>10) continue;
      nb++; if(d[p*4+1]-Math.max(d[p*4],d[p*4+2])>20) nv++;
    }
    // Les poussières : des morceaux (8 voisins, alpha > 0) dont le plus opaque reste sous 40.
    let poussieres=0;
    if(transparent){
      const vu=new Uint8Array(n),pile=new Int32Array(n);
      for(let p0=0;p0<n;p0++){
        if(vu[p0]||!A(p0)) continue;
        let sp=0,max=0;pile[sp++]=p0;vu[p0]=1;
        while(sp){ const p=pile[--sp],x=p%w,y=(p-x)/w; max=Math.max(max,A(p));
          for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++){ const xx=x+dx,yy=y+dy; if(xx<0||yy<0||xx>=w||yy>=h) continue;
            const q=yy*w+xx; if(!vu[q]&&A(q)){ vu[q]=1;pile[sp++]=q; } } }
        if(max<40) poussieres++;
      }
    }
    return {w:W,h:H,transparent,fond,fondUni:!fond||ecart<0.05,
      cadre:x1<0?null:[x0/w,y0/h,(x1-x0+1)/w,(y1-y0+1)/h],vert:nb?nv/nb:0,poussieres};
  },src);
}

// Les vérifications d'un dépôt : [{ok|alerte, texte}] ; bloque : il ne s'intègre pas.
function verifier(d,dest,m,jeu,repere){
  const notes=[],pc=v=>Math.round(v*100);
  if(!m) return {bloque:true,notes:[{alerte:true,texte:"Image illisible."}]};
  const ref=repere?{w:repere[0],h:repere[1],ou:"la scène"}:jeu?{w:jeu.w,h:jeu.h,ou:"l'image du jeu"}:null;
  if(d.famille==="objets"&&Math.abs(m.w/m.h-1)>SEUILS.proportions) notes.push({alerte:true,texte:`Pas carrée : ${m.w} × ${m.h}.`});
  else if(ref&&Math.abs((m.w/m.h)/(ref.w/ref.h)-1)>SEUILS.proportions) notes.push({alerte:true,texte:`Proportions différentes de ${ref.ou} (${ref.w} × ${ref.h}) : ${m.w} × ${m.h}.`});
  else notes.push({texte:`Proportions bonnes (${m.w} × ${m.h}).`});
  if(ref&&(m.w<ref.w||m.h<ref.h)&&d.famille!=="objets") notes.push({alerte:true,texte:`Plus petite que ${ref.ou} : elle serait floue.`});
  if(d.famille==="objets"&&m.w<512) notes.push({alerte:true,texte:"Moins de 512 px : la carte d'objet serait floue."});
  if(!m.transparent&&!m.fondUni) notes.push({alerte:true,texte:"Ni transparente ni sur un fond uni : rien à détourer proprement."});
  else notes.push({texte:m.transparent?"Détourée (fond transparent).":"Sur un fond uni."});
  if(m.transparent){
    if(m.vert>SEUILS.vert) notes.push({alerte:true,texte:`Liseré vert : ${pc(m.vert)} % du bord tire sur le vert.`});
    else notes.push({texte:`Pas de liseré vert (${Math.round(m.vert*1000)/10} % du bord).`});
  }
  // Les poussières : dans la taverne, rien de plus pâle que 40 ne compte pour le cadre du calque (build-tavern.js) ; sur
  // un objet, ce sont ses étincelles et ses lueurs, gardées.
  if(m.poussieres&&d.famille==="taverne") notes.push({texte:`${m.poussieres} poussière${m.poussieres>1?"s":""} presque invisible${m.poussieres>1?"s":""} : sans effet.`});
  if(!m.cadre) notes.push({alerte:true,texte:"Image vide."});
  // Le cadrage d'un objet remplacé : le sujet au même endroit, à la même taille que dans le jeu.
  if(d.famille==="objets"&&d.type==="remplacer"&&jeu?.cadre&&m.cadre){
    const centre=(c,i)=>c[i]+c[i+2]/2,dc=Math.max(Math.abs(centre(m.cadre,0)-centre(jeu.cadre,0)),Math.abs(centre(m.cadre,1)-centre(jeu.cadre,1)));
    const dt=Math.max(Math.abs(m.cadre[2]/jeu.cadre[2]-1),Math.abs(m.cadre[3]/jeu.cadre[3]-1));
    if(dc>SEUILS.cadrageCentre||dt>SEUILS.cadrageTaille) notes.push({alerte:true,texte:`Cadrage différent de l'image du jeu (décalé de ${pc(dc)} %, taille à ${pc(dt)} % près).`});
    else notes.push({texte:"Même cadrage que l'image du jeu."});
  }
  if(d.famille==="taverne"&&!dest.cle&&d.type==="remplacer")
    notes.push({texte:"Plus grande ou ailleurs que le calque d'origine : ramenée à sa place."});
  if(d.famille==="taverne"&&dest.cle&&Tavern.VARIANT_SETS.find(s=>s.layer===dest.calque)?.fit)
    notes.push({texte:"Ramenée à la largeur et aux pieds de la table d'origine."});
  return {bloque:notes.some(n=>n.alerte),notes};
}

const telecharger=(url,dest)=>execFileSync("curl",["-sfL","--max-time","180","-o",dest,url]);
// Un nom accentué déposé par FTP peut être écrit en Latin-1 chez Hostinger (2026-12-23 : « Amulette_de_volonté_T1.png »
// introuvable en UTF-8) ; la liste des PNG le donne en UTF-8 (api/lib/avatar-index.php, avatar_utf8) : on essaie les deux.
const urlLatin1=chemin=>chemin.split("/").map(part=>[...part].map(ch=>{
  const c=ch.codePointAt(0);
  return c>=128&&c<256?"%"+c.toString(16).toUpperCase().padStart(2,"0"):encodeURIComponent(ch);
}).join("")).join("/");
function telechargerDepot(fichier,dest){
  try{ telecharger(SITE+"/"+fichier.split("/").map(encodeURIComponent).join("/"),dest); }
  catch(e){ if(/^[\x00-\x7f]*$/.test(fichier)) throw e; telecharger(SITE+"/"+urlLatin1(fichier),dest); }
}

async function main(){
  const args=process.argv.slice(2);
  if(args[0]==="--ecarter"){
    const reg=lireRegistre(),id=args[1];
    if(!id) throw new Error("Usage : --ecarter <id> [raison]");
    reg.rows=reg.rows.filter(r=>r.id!==id).concat({id,statut:"ecarte",raison:args.slice(2).join(" ")||"écarté",le:new Date().toISOString().slice(0,10)});
    ecrireRegistre(reg);
    return console.log("Écarté : "+id);
  }
  // Les dépôts qu'Idan accepte malgré une alerte (2026-12-23 : « Intégrer les 3 », le vert de l'objet pris pour un liseré).
  const accepte=new Set(args.includes("--accepter")?args.slice(args.indexOf("--accepter")+1).filter(a=>!a.startsWith("--")):[]);
  const rapport=args.find(a=>!a.startsWith("--")&&!accepte.has(a)),essai=args.includes("--essai");
  if(!rapport) throw new Error("Usage : node scripts/integrer-depots.js <rapport.png> [--essai]");
  const index=JSON.parse(execFileSync("curl",["-sf","--max-time","60",SITE+"/media/depots/index.json?t="+Date.now()],{encoding:"utf8"}));
  let png={files:[]};
  try{ png=JSON.parse(execFileSync("curl",["-sf","--max-time","60",PNG_API+"?t="+Date.now()],{encoding:"utf8"})); }
  catch{ console.warn("PNG d'équipement : liste indisponible ("+PNG_API+")."); }
  // Les dépôts et les PNG, du plus récent au plus ancien : d'un « remplacer » sur la même image, le plus récent compte.
  const tous=[...(index.depots||[]),...depotsPng(png)].sort((a,b)=>(Date.parse(b.date)||0)-(Date.parse(a.date)||0));
  const reg=lireRegistre(),{aTraiter,remplaces}=enAttente(tous,reg);
  const catalogue=JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference","images.json"),"utf8"));
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"depots-"));
  const {chromium}=require("playwright");
  const browser=await chromium.launch(),page=await browser.newPage();
  const fiches=[];
  for(const d of aTraiter){
    const dest=destination(d),fiche={d,dest,avant:null,apres:null};
    fiches.push(fiche);
    if(dest.erreur){ fiche.verif={bloque:true,notes:[{alerte:true,texte:dest.erreur}]}; continue; }
    const local=path.join(tmp,d.id+path.extname(d.fichier).toLowerCase());
    try{ telechargerDepot(d.fichier,local); }
    catch{ fiche.verif={bloque:true,notes:[{alerte:true,texte:"Fichier introuvable sur le site."}]}; continue; }
    fiche.local=local;
    // L'image du jeu avant l'intégration, copiée : le rapport la montre telle qu'elle était.
    const jeuFichier=path.join(WEB,d.cible),avant=path.join(tmp,"avant-"+d.id+path.extname(d.cible));
    fiche.avant=fs.existsSync(jeuFichier)?(fs.copyFileSync(jeuFichier,avant),avant):null;
    const row=catalogue.rows.find(r=>r.cle===d.famille);
    const m=await mesurer(page,local),jeu=fiche.avant?await mesurer(page,fiche.avant):null;
    fiche.verif=verifier(d,dest,m,jeu,row?.repere||null);
    if(fiche.verif.bloque&&accepte.has(d.id)&&m){
      fiche.verif={bloque:false,notes:[...fiche.verif.notes,{texte:"Accepté par Idan malgré l'alerte."}]};
      fiche.accepte=true;
    }
  }
  // L'intégration : les masters, puis les versions du jeu.
  const bons=fiches.filter(f=>!f.verif.bloque);
  if(!essai&&bons.length){
    for(const f of bons){
      for(const old of f.dest.supprimer||[]) fs.rmSync(path.join(ROOT,old),{force:true});
      fs.mkdirSync(path.dirname(path.join(ROOT,f.dest.master)),{recursive:true});
      fs.copyFileSync(f.local,path.join(ROOT,f.dest.master));
    }
    const objets=bons.filter(f=>f.dest.famille==="objets");
    if(objets.length) execFileSync("node",[path.join(__dirname,"build-equipment.js"),"--only",...objets.map(f=>f.dest.only)],{stdio:"inherit"});
    if(bons.some(f=>f.dest.famille==="taverne")) execFileSync("node",[path.join(__dirname,"build-tavern.js")],{stdio:"inherit"});
    for(const f of bons){
      f.apres=resultat(f);
      reg.rows.push({id:f.d.id,statut:"integre",famille:f.d.famille,cible:f.d.cible,type:f.d.type,master:f.dest.master,
        ...(f.accepte?{accepte:true}:{}),le:new Date().toISOString().slice(0,10)});
    }
    majCatalogue([...new Set(bons.map(f=>f.d.famille))]);
    for(const d of remplaces) reg.rows.push({id:d.id,statut:"remplace",cible:d.cible,raison:"un dépôt plus récent remplace la même image",
      le:new Date().toISOString().slice(0,10)});
    ecrireRegistre(reg);
  }
  // Le rapport, ceux à voir d'abord, en pages de 30 (des centaines de PNG d'un coup) : rapport.png, ou rapport-1.png…
  fiches.sort((a,b)=>b.verif.bloque-a.verif.bloque);
  const PAGE=30,pages=Math.max(1,Math.ceil(fiches.length/PAGE)),rapports=[];
  for(let i=0;i<pages;i++){
    const out=pages===1?rapport:rapport.replace(/(\.png)?$/i,`-${i+1}.png`);
    await faireRapport(page,fiches.slice(i*PAGE,(i+1)*PAGE),i===pages-1?remplaces:[],out,essai,pages>1?` — ${i+1} / ${pages}`:"",tmp);
    rapports.push(out);
  }
  await browser.close();
  const n=s=>fiches.filter(f=>s(f)).length;
  console.log(`${aTraiter.length} dépôt(s) en attente : ${essai?n(f=>!f.verif.bloque)+" bon(s) (essai : rien d'intégré)":n(f=>f.apres)+" intégré(s)"}, `
    +`${n(f=>f.verif.bloque)} à voir ; ${remplaces.length} remplacé(s) par un plus récent. Rapport : ${rapports.join(", ")}`);
}

// Le catalogue des images (data/reference/images.json) après intégration : le nombre de fichiers des familles touchées
// (scripts/build-images-index.js) ; pour la taverne, le nombre de ses variantes (tavern-layers.js).
function majCatalogue(familles){
  const p=path.join(ROOT,"data","reference","images.json"),cat=JSON.parse(fs.readFileSync(p,"utf8"));
  const index=require("./build-images-index.js").buildIndex(cat);
  for(const row of cat.rows.filter(r=>familles.includes(r.cle))){
    row.nombre=(index.familles[row.cle]||[]).length;
    if(row.cle==="taverne"){
      delete require.cache[require.resolve(path.join(WEB,"tavern-layers.js"))];
      const V=require(path.join(WEB,"tavern-layers.js")).TAVERN_VARIANTS,n=k=>(V[k]||[]).length;
      row.alternates=row.alternates.replace(/tavernier \(\d+ versions\), table 1 \(\d+\), table 2 \(\d+\)/,
        `tavernier (${n("tavernier")} versions), table 1 (${n("table1")}), table 2 (${n("table2")})`);
    }
  }
  fs.writeFileSync(p,JSON.stringify(cat,null,2)+"\n");
}

// L'image du jeu après intégration : le fichier, et pour la taverne, où il se pose dans la scène (tavern-layers.js).
function resultat(f){
  if(f.dest.famille==="objets") return {fichier:path.join(WEB,f.d.cible)};
  delete require.cache[require.resolve(path.join(WEB,"tavern-layers.js"))];
  const T=require(path.join(WEB,"tavern-layers.js"));
  const c=f.d.cible.replace(/^assets\/taverne\//,"");
  if(f.dest.cle){
    const set=Tavern.VARIANT_SETS.find(s=>s.layer===f.dest.calque);
    const v=(T.TAVERN_VARIANTS[f.dest.calque]||[]).find(x=>x.key===f.dest.cle);
    return v?{fichier:path.join(WEB,"assets","taverne",set.out,f.dest.cle+".webp"),box:v.box}:null;
  }
  return {fichier:path.join(WEB,"assets","taverne",c),box:T.TAVERN_LAYER_BOXES[f.dest.calque]||null};
}

// Le rapport : une ligne par dépôt (avant, le dépôt, après dans le jeu, les vérifications), en PNG.
async function faireRapport(page,fiches,remplaces,out,essai,suite="",tmp=os.tmpdir()){
  const html=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const uri=f=>f&&fs.existsSync(f)?`data:image/${/\.png$/i.test(f)?"png":/\.webp$/i.test(f)?"webp":"jpeg"};base64,`+fs.readFileSync(f).toString("base64"):"";
  const fond=uri(path.join(WEB,"assets","taverne","fond.webp"));
  const vue=(f,quoi)=>{
    if(!f) return `<div class="vide">—</div>`;
    if(quoi?.box&&fond) return `<div class="scene"><img src="${fond}" class="fond"><img src="${uri(f)}" style="left:${quoi.box[0]/13.76}%;top:${quoi.box[1]/7.68}%;width:${quoi.box[2]/13.76}%;height:${quoi.box[3]/7.68}%"></div>`;
    return `<div class="img"><img src="${uri(f)}"></div>`;
  };
  // Le dépôt en vignette de 600 px (transparence gardée) : une page de 30 PNG de 1600 px resterait légère.
  const vignette=f=>{
    if(!f||!fs.existsSync(f)) return f;
    const v=path.join(tmp,"vignette-"+path.basename(f).replace(/\.[^.]+$/,"")+".png");
    try{ execFileSync("convert",[f,"-resize","600x600>",v]);return v; }catch{ return f; }
  };
  const lignes=fiches.map(f=>`<section class="${f.verif.bloque?"voir":"bon"}"><h2>${html((f.d.cible||f.d.png||"").split("/").pop())} · ${html(f.d.type)}`
    +` <small>${html(f.d.famille)} · ${html(f.d.date?.slice(0,16).replace("T"," "))}${f.d.png?` · PNG ${html(f.d.png)}`:""}</small>`
    +`<b>${f.verif.bloque?"À voir":f.apres?"Intégré":essai?"Bon":"—"}</b></h2>`
    +`<div class="l"><figure>${vue(f.avant)}<figcaption>Dans le jeu</figcaption></figure><figure>${vue(vignette(f.local))}<figcaption>Ton dépôt</figcaption></figure>`
    +`<figure>${vue(f.apres?.fichier,f.apres)}<figcaption>Après</figcaption></figure>`
    +`<ul>${f.verif.notes.map(n=>`<li class="${n.alerte?"alerte":""}">${html(n.texte)}</li>`).join("")}</ul></div></section>`).join("");
  const plus=remplaces.length?`<p class="note">${remplaces.length} dépôt(s) plus ancien(s) remplacé(s) par un plus récent sur la même image.</p>`:"";
  await page.setViewportSize({width:1500,height:800});
  await page.setContent(`<style>body{margin:0;padding:16px;background:#efe8dc;font:15px/1.35 system-ui,sans-serif;color:#26221d}
    h1{margin:0 0 12px;font-size:22px}section{background:#fff;border-radius:10px;padding:12px;margin-bottom:12px;border-left:6px solid #3d8a4f}
    section.voir{border-left-color:#c0622b}h2{margin:0 0 8px;font-size:17px;display:flex;gap:10px;align-items:baseline}h2 small{color:#7a6e60;font-weight:400}
    h2 b{margin-left:auto;font-size:14px}.l{display:grid;grid-template-columns:300px 300px 300px 1fr;gap:12px;align-items:start}
    figure{margin:0}figcaption{text-align:center;font-size:13px;color:#5a5249}.img,.vide,.scene{height:200px;border-radius:6px;overflow:hidden;background:#1d1915 repeating-conic-gradient(#2a241e 0 25%,#1d1915 0 50%) 0 0/16px 16px}
    .img img{width:100%;height:100%;object-fit:contain}.vide{display:grid;place-items:center;color:#aaa}.scene{position:relative;height:168px}.scene img{position:absolute}.scene .fond{inset:0;width:100%;height:100%}
    ul{margin:0;padding-left:18px}li.alerte{color:#b4471a;font-weight:600}.note{color:#5a5249}</style>
    <h1>Dépôts de la Design Lab${essai?" (essai : rien d'intégré)":""}${html(suite)}</h1>${lignes||"<p>Aucun dépôt en attente.</p>"}${plus}`);
  await page.waitForTimeout(400);
  await page.screenshot({path:out,fullPage:true});
}

if(require.main===module) main().catch(e=>{ console.error(e.message||e); process.exit(1); });
module.exports={enAttente,depotsPng,destination,verifier,majCatalogue,urlLatin1,SEUILS,PNG_API};
