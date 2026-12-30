"use strict";

// Le détecteur de doublons (Idan, 2026-12-27 : « On peut faire un test ou quelque chose pour que quand tu codes un bout de
// truc, on vérifie si ça existe deja ? que ce soit en CSS ou en fonction ? »). Quatre familles :
// - fonctions : une fonction globale du jeu définie dans deux scripts (la seconde écrase la première, sans erreur) ;
// - js : un bloc de code recopié (au moins FENETRE éléments identiques, commentaires et blancs ignorés) ;
// - css : une règle recopiée sous un autre sélecteur (au moins 3 déclarations identiques), fichiers CSS et bible ;
// - textes : un texte du joueur écrit en dur dans deux fichiers, ou en dur alors qu'il est dans data/reference.
// Les doublons d'aujourd'hui sont listés dans tests/doublons-connus.json (un cliquet) : tests/doublons.test.js n'échoue
// que sur un nouveau. Après avoir factorisé (ou accepté un doublon voulu) : node scripts/doublons.js --maj.
//   node scripts/doublons.js            tout le rapport
//   node scripts/doublons.js --nouveaux seulement ce qui n'est pas dans la liste (sortie 1 s'il y en a)
//   node scripts/doublons.js --fichier prototype-web/barn-ui.js   ce qui touche ce fichier
//   node scripts/doublons.js --maj      réécrit la liste des doublons connus
const fs=require("node:fs");
const path=require("node:path");
const crypto=require("node:crypto");

const ROOT=path.resolve(__dirname,"..");
const CONNUS=path.join(ROOT,"tests","doublons-connus.json");
const FENETRE=60;
const rel=f=>path.relative(ROOT,f).split(path.sep).join("/");
const hash=s=>crypto.createHash("sha1").update(s).digest("hex").slice(0,12);
const list=(dir,ext)=>fs.existsSync(path.join(ROOT,dir))?fs.readdirSync(path.join(ROOT,dir)).filter(f=>f.endsWith(ext))
  .map(f=>path.join(ROOT,dir,f)):[];

// Le code du jeu : l'interface, le cœur, la Design Lab (pas les bibliothèques, ni les tests).
function sourcesJs(){
  return [...list("prototype-web",".js"),...list("prototype-web/design",".js"),...list("game-core",".js")];
}
function sourcesCss(){ return [...list("prototype-web",".css"),...list("prototype-web/design",".css")]; }

// ---- Découpe du JS en éléments (identifiants, nombres, textes, signes), sans commentaires ni blancs ----
// Une ligne par élément, pour situer les doublons. Les textes gardent leur contenu (un doublon est une vraie copie).
function tokens(code){
  const out=[];let i=0,line=1;
  const push=(t,l)=>out.push({t,line:l});
  while(i<code.length){
    const c=code[i];
    if(c==="\n"){line++;i++;continue;}
    if(/\s/.test(c)){i++;continue;}
    if(c==="/"&&code[i+1]==="/"){ while(i<code.length&&code[i]!=="\n") i++; continue; }
    if(c==="/"&&code[i+1]==="*"){ const e=code.indexOf("*/",i+2); const end=e<0?code.length:e+2;
      line+=(code.slice(i,end).match(/\n/g)||[]).length; i=end; continue; }
    if(c==='"'||c==="'"){ const l=line;let j=i+1; while(j<code.length&&code[j]!==c){ if(code[j]==="\\") j++; if(code[j]==="\n") line++; j++; }
      push(code.slice(i,j+1),l); i=j+1; continue; }
    if(c==="`"){ // gabarit : on garde le texte et le code des ${…}
      const l=line;let j=i+1,depth=0;
      while(j<code.length){ const d=code[j];
        if(d==="\\"){j+=2;continue;} if(d==="\n") line++;
        if(depth===0&&d==="`") break;
        if(d==="$"&&code[j+1]==="{"){depth++;j+=2;continue;}
        if(depth>0&&d==="{") depth++; else if(depth>0&&d==="}") depth--;
        j++; }
      push(code.slice(i,j+1),l); i=j+1; continue; }
    const id=/^[A-Za-z_$\u00C0-\u024F][\w$\u00C0-\u024F]*/.exec(code.slice(i,i+80));
    if(id){ push(id[0],line); i+=id[0].length; continue; }
    const num=/^\d[\d._]*(e[+-]?\d+)?/i.exec(code.slice(i,i+40));
    if(num){ push(num[0],line); i+=num[0].length; continue; }
    push(c,line); i++;
  }
  return out;
}

// ---- Famille « fonctions » : une fonction globale déclarée dans deux scripts du jeu ----
function fonctions(){
  const index=fs.readFileSync(path.join(ROOT,"prototype-web","index.html"),"utf8");
  const scripts=[...index.matchAll(/<script src="([^"?]+\.js)/g)].map(m=>m[1]).filter(s=>!/^https?:|vendor\//.test(s))
    .map(s=>s.startsWith("/core/")?path.join(ROOT,"game-core",s.slice(6)):path.join(ROOT,"prototype-web",s.replace(/^\.?\//,"")))
    .filter(f=>fs.existsSync(f)&&!f.includes(path.sep+"game-core"+path.sep));
  const seen=new Map();
  for(const f of scripts){
    const lines=fs.readFileSync(f,"utf8").split("\n");
    lines.forEach((l,n)=>{ const m=/^(?:async\s+)?function\s+([\w$]+)\s*\(/.exec(l); if(!m) return;
      if(!seen.has(m[1])) seen.set(m[1],[]); seen.get(m[1]).push(rel(f)+":"+(n+1)); });
  }
  return [...seen].filter(([,where])=>where.length>1).map(([name,where])=>({famille:"fonctions",cle:name,
    titre:`function ${name}() déclarée ${where.length} fois`,ou:where}));
}

// ---- Famille « js » : un bloc recopié (fenêtres de FENETRE éléments identiques, regroupées) ----
// Une ligne qui ne fait que charger un module commun (« const Random=globalThis.MercenairesRandom||require(…) ») n'est
// pas du code recopié : elle est vidée avant la découpe (les numéros de ligne restent justes).
const IMPORT=/^[ \t]*const \w+[ \t]*=[ \t]*globalThis\.Mercenaires\w+[ \t]*\|\|[ \t]*require\("[^"]+"\);[ \t]*$/gm;
function blocsJs(){
  const files=sourcesJs().map(f=>({f:rel(f),tk:tokens(fs.readFileSync(f,"utf8").replace(IMPORT,""))}));
  const windows=new Map();
  for(const [fi,file] of files.entries()){
    const t=file.tk;
    // Les tableaux de nombres (géométries, tables) ne sont pas du code : au moins 12 noms par fenêtre.
    const names=[0];for(const x of t) names.push(names[names.length-1]+(/^[A-Za-z_$\u00C0-\u024F]/.test(x.t)?1:0));
    for(let p=0;p+FENETRE<=t.length;p++){
      if(names[p+FENETRE]-names[p]<12) continue;
      let s="";for(let k=p;k<p+FENETRE;k++) s+=t[k].t+"\u0001";
      const h=hash(s);
      if(!windows.has(h)) windows.set(h,[]);
      windows.get(h).push([fi,p]);
    }
  }
  const dup=new Map([...windows].filter(([,locs])=>{
    if(locs.length<2) return false;
    // Pas deux fenêtres qui se chevauchent dans le même fichier (une répétition locale, pas une copie).
    return locs.some(([fa,pa],i)=>locs.some(([fb,pb],j)=>j>i&&(fa!==fb||Math.abs(pa-pb)>=FENETRE)));
  }));
  const at=new Map();
  for(const [h,locs] of dup) for(const [fi,p] of locs) at.set(fi+":"+p,h);
  const covered=new Set(),found=[];
  for(const [fi,file] of files.entries()){
    for(let p=0;p+FENETRE<=file.tk.length;p++){
      const h=at.get(fi+":"+p);
      if(!h||covered.has(fi+":"+p)) continue;
      const partner=dup.get(h).find(([fb,pb])=>!(fb===fi&&Math.abs(pb-p)<FENETRE));
      if(!partner) continue;
      let len=0;const hashes=[];
      while(at.get(fi+":"+(p+len))&&at.get(fi+":"+(p+len))===at.get(partner[0]+":"+(partner[1]+len))){
        hashes.push(at.get(fi+":"+(p+len)));covered.add(fi+":"+(p+len));covered.add(partner[0]+":"+(partner[1]+len));len++; }
      if(!len) continue;
      const a=file.tk,b=files[partner[0]].tk,end=len+FENETRE-1;
      found.push({famille:"js",cle:hashes[0],fenetres:hashes,titre:`${end+1} éléments de code identiques`,
        ou:[`${file.f}:${a[p].line}-${a[p+end].line}`,`${files[partner[0]].f}:${b[partner[1]].line}-${b[partner[1]+end].line}`]});
    }
  }
  return found;
}

// ---- Famille « css » : mêmes déclarations sous deux sélecteurs (fichiers CSS et rendus de la bible) ----
function regles(source,label){
  const css=source.replace(/\/\*[\s\S]*?\*\//g,c=>c.replace(/[^\n]/g,""));
  const out=[];const re=/([^{}]+)\{([^{}]*)\}/g;let m;
  while((m=re.exec(css))){
    const selector=m[1].trim().replace(/\s+/g," ");
    if(!selector||selector.startsWith("@")||/^(from|to|\d+%)/.test(selector)) continue;
    const decls=m[2].split(";").map(d=>d.trim()).filter(Boolean).map(d=>d.replace(/\s*:\s*/,":").replace(/\s+/g," ").toLowerCase());
    if(decls.length<3) continue;
    const start=m.index+m[1].length-m[1].trimStart().length;
    const line=(css.slice(0,start).match(/\n/g)||[]).length+1;
    out.push({selector,decls:[...new Set(decls)].sort(),ou:label+":"+line});
  }
  return out;
}
function reglesCss(){
  const all=[];
  for(const f of sourcesCss()) all.push(...regles(fs.readFileSync(f,"utf8"),rel(f)));
  // La fiche complète : ses sources (prototype-web/fiche-complete/ : commun, familles, rendus), pas le fichier assemblé,
  // où chaque bloc recopie le CSS de sa famille (scripts/build-fiche-complete.js).
  for(const dir of ["prototype-web/fiche-complete","prototype-web/fiche-complete/familles","prototype-web/fiche-complete/rendus"])
    for(const f of list(dir,".css")) all.push(...regles(fs.readFileSync(f,"utf8"),rel(f)));
  const groups=new Map();
  for(const r of all){ const k=hash(r.decls.join(";")); if(!groups.has(k)) groups.set(k,[]); groups.get(k).push(r); }
  return [...groups].filter(([,rs])=>new Set(rs.map(r=>r.selector)).size>1).map(([k,rs])=>({famille:"css",cle:k,nombre:rs.length,
    titre:`${rs[0].decls.length} déclarations identiques sous ${new Set(rs.map(r=>r.selector)).size} sélecteurs`,
    ou:rs.map(r=>`${r.ou} (${r.selector.slice(0,60)})`)}));
}

// ---- Famille « textes » : un texte du joueur en dur dans deux fichiers, ou en dur alors qu'il est dans les données ----
const norme=s=>s.replace(/[’‘]/g,"'").replace(/\s+/g," ").trim();
const phrase=s=>s.length>=20&&/[a-zà-ÿ]{3,}\s+[a-zà-ÿ]{2,}/i.test(s)&&!/[{}<>=;]|\$\{|https?:|\.(webp|png|js|json|css)\b|^[\w.-]+\/|\b(var|rgba?|url)\(/.test(s);
function textes(){
  const byText=new Map();
  const add=(text,where)=>{ const k=norme(text); if(!phrase(k)) return; if(!byText.has(k)) byText.set(k,new Map()); 
    const files=byText.get(k); if(!files.has(where.file)) files.set(where.file,{...where,brut:text}); };
  for(const f of sourcesJs()){
    for(const tk of tokens(fs.readFileSync(f,"utf8"))){
      if(!/^["']/.test(tk.t)) continue;
      add(tk.t.slice(1,-1).replace(/\\(.)/g,"$1"),{file:rel(f),line:tk.line});
    }
  }
  const data=new Set();
  const walk=v=>{ if(typeof v==="string") data.add(norme(v)); else if(Array.isArray(v)) v.forEach(walk); else if(v&&typeof v==="object") Object.values(v).forEach(walk); };
  for(const f of list("data/reference",".json")) walk(JSON.parse(fs.readFileSync(f,"utf8")));
  const out=[];
  for(const [k,files] of byText){
    const inData=data.has(k);
    if(files.size<2&&!inData) continue;
    const variants=new Set([...files.values()].map(w=>w.brut));
    out.push({famille:"textes",cle:hash(k),nombre:files.size+(inData?1:0),
      titre:`« ${k.slice(0,70)}${k.length>70?"…":""} » ${inData?"en dur alors qu'il est dans les données":"dans "+files.size+" fichiers"}${variants.size>1?" (variantes)":""}`,
      ou:[...files.values()].map(w=>`${w.file}:${w.line}`).concat(inData?["data/reference"]:[])});
  }
  return out;
}

function analyse(){ return [...fonctions(),...blocsJs(),...reglesCss(),...textes()]; }

// ---- Le cliquet : ce qui est connu, ce qui est nouveau ----
function lireConnus(){ return fs.existsSync(CONNUS)?JSON.parse(fs.readFileSync(CONNUS,"utf8")):{fonctions:{},js:[],css:{},textes:{}}; }
function connus(findings){
  const k={fonctions:{},js:[],css:{},textes:{}};
  const js=new Set();
  for(const d of findings){
    if(d.famille==="js") d.fenetres.forEach(h=>js.add(h));
    else if(d.famille==="fonctions") k.fonctions[d.cle]=d.ou.length;
    else k[d.famille][d.cle]=d.nombre;
  }
  k.js=[...js].sort();
  return k;
}
// Nouveau : une fonction déclarée une fois de plus ; un bloc dont la moitié n'était pas connue ; une règle ou un texte
// recopié une fois de plus.
function nouveaux(findings,known=lireConnus()){
  const js=new Set(known.js||[]);
  return findings.filter(d=>{
    if(d.famille==="js") return d.fenetres.filter(h=>js.has(h)).length<d.fenetres.length/2;
    if(d.famille==="fonctions") return d.ou.length>(known.fonctions?.[d.cle]||1);
    return d.nombre>(known[d.famille]?.[d.cle]||1);
  });
}
function texte(findings){
  const familles={fonctions:"Fonctions déclarées deux fois",js:"Code recopié",css:"Règles CSS recopiées",textes:"Textes recopiés"};
  return Object.entries(familles).map(([f,t])=>{
    const l=findings.filter(d=>d.famille===f);
    return l.length?`## ${t} (${l.length})\n`+l.map(d=>`- ${d.titre}\n`+d.ou.slice(0,6).map(w=>"    "+w).join("\n")+(d.ou.length>6?`\n    … et ${d.ou.length-6} autres`:"")).join("\n"):"";
  }).filter(Boolean).join("\n\n");
}

module.exports={tokens,analyse,connus,nouveaux,lireConnus,texte,CONNUS};

if(require.main===module){
  const args=process.argv.slice(2),findings=analyse();
  if(args.includes("--maj")){
    fs.writeFileSync(CONNUS,JSON.stringify(connus(findings),null,1)+"\n");
    console.log(`Doublons connus mis à jour : ${findings.length} (${CONNUS.replace(ROOT+"/","")}).`);
  }else if(args.includes("--nouveaux")){
    const n=nouveaux(findings);
    console.log(n.length?texte(n):"Aucun nouveau doublon.");
    process.exitCode=n.length?1:0;
  }else if(args.includes("--fichier")){
    const target=args[args.indexOf("--fichier")+1]||"";
    console.log(texte(findings.filter(d=>d.ou.some(w=>w.startsWith(target))))||"Rien pour "+target+".");
  }else console.log(texte(findings));
}
