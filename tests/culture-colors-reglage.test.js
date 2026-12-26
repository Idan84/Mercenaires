"use strict";
// node tests/culture-colors-reglage.test.js
// Les couleurs des cultures réglées dans la Design Lab (Idan, 2026-12-26 : « On garde uniquement la partie réglage des
// couleurs dans le design lab ») : le jeu les prend par-dessus celles du dépôt (reference-data.js), la Charte les montre
// et les enregistre (design/charte-lab.js → design/api/couleurs.php).
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const web=path.join(__dirname,"../prototype-web");
const table=require("../data/reference/culture-colors.json");
const json=body=>({ok:true,status:200,headers:{get:()=>"application/json"},json:async()=>body,text:async()=>JSON.stringify(body)});
const missing={ok:false,status:404,headers:{get:()=>"text/html"},json:async()=>({}),text:async()=>""};

(async()=>{
  // Le jeu : les couleurs enregistrées priment, culture par culture ; le reste garde le dépôt.
  let live=null;
  const ctx=vm.createContext({console,fetch:async url=>url.startsWith("/media/couleurs-cultures/actuel.json")&&live?json(live):missing,globalThis:{}});
  vm.runInContext(fs.readFileSync(path.join(web,"reference-data.js"),"utf8"),ctx);
  const merge=(t,l)=>vm.runInContext("mergeCultureColors",ctx)(t,l);
  const noirs=t=>t.rows.find(r=>r.cle==="elfes-noirs");
  assert.equal(merge(table,null),table,"rien d'enregistré : le dépôt");
  const merged=merge(table,{version:3,date:"2026-12-26T12:00:00+00:00",couleurs:{"elfes-noirs":"#AA0000","cites-libres":"rouge","inconnue":"#00ff00"}});
  assert.equal(noirs(merged).couleur,"#aa0000");
  assert.equal(noirs(merged).couleur_depot,noirs(table).couleur,"la couleur du dépôt reste lisible");
  assert.equal(merged.rows.find(r=>r.cle==="cites-libres").couleur,table.rows.find(r=>r.cle==="cites-libres").couleur,"un code illisible est ignoré");
  assert.equal(merged.rows.length,32);
  assert.deepEqual({...merged.reglage},{version:3,date:"2026-12-26T12:00:00+00:00"});
  assert.equal(noirs(table).couleur,"#5b2463","la table du dépôt n'est pas touchée");
  const load=vm.runInContext("loadCultureColors",ctx);
  assert.equal(await load(table),table,"sans fichier en ligne : le dépôt");
  live={version:1,couleurs:{"elfes-noirs":"#112233"}};
  assert.equal(noirs(await load(table)).couleur,"#112233","le fichier en ligne");
  assert.match(fs.readFileSync(path.join(web,"reference-data.js"),"utf8"),/loadCultureColors\(data\.cultureColors\)/,"branché au chargement");

  // La Charte : une ligne par culture, la couleur enregistrée, le nuancier et le code, « Dépôt » quand elle diffère.
  const posts=[];
  let saved={version:2,date:"2026-12-26T10:00:00+00:00",couleurs:{"elfes-noirs":"#334455"}};
  const listeners={};
  const lab=vm.createContext({console,Date,Number,Object,JSON,
    document:{getElementById:()=>null,querySelector:()=>null,addEventListener:(type,fn)=>{listeners[type]=fn;},head:{append(){}},createElement:()=>({})},
    fetch:async(url,opts)=>{
      if(url==="/charte/tokens.json") return json({color:{tokens:[{name:"encre",value:"#2c1b10",usage:"texte"}]},type:{groups:[],families:{}},shadow:{tokens:[]}});
      if(url==="/charte/README.md") return {ok:true,status:200,text:async()=>"# Charte"};
      if(url==="/data/culture-colors.json") return json(table);
      if(url.startsWith("/media/couleurs-cultures/actuel.json")) return json(saved);
      if(url==="api/couleurs.php"){ posts.push({opts,body:JSON.parse(opts.body)});return json({ok:true,fiche:{version:3,date:"2026-12-26T11:00:00+00:00",cultures:1}}); }
      return missing;
    }});
  vm.runInContext(fs.readFileSync(path.join(web,"design/charte-lab.js"),"utf8")+";globalThis.CharteLab=CharteLab;",lab);
  const CharteLab=vm.runInContext("CharteLab",lab);
  const html=CharteLab.render(await CharteLab.compute());
  assert.equal((html.match(/data-couleur-ligne="/g)||[]).length,32,"les 32 cultures");
  assert.match(html,/data-couleur-ligne="elfes-noirs">[\s\S]*?--c:#334455[\s\S]*?type="color" value="#334455"[\s\S]*?type="text" value="#334455"[\s\S]*?data-couleur-depot="elfes-noirs">Dépôt #5b2463<\/button>/,
    "la couleur enregistrée, et le retour au dépôt");
  assert.match(html,/data-couleur-ligne="cites-libres">[\s\S]*?data-couleur-depot="cites-libres" hidden>/,"au dépôt : pas de bouton");
  assert.match(html,/assets\/hud\/barres\/elfes-noirs\/center\.webp/,"la texture de sa barre");
  assert.match(html,/<span class="couleurs-etat" data-couleurs-etat>Version 2 du /);
  assert.match(html,/data-couleurs-enregistrer disabled>/,"rien à enregistrer");
  // Un changement puis l'enregistrement : seules les couleurs qui diffèrent du dépôt partent, avec le numéro de départ.
  listeners.input({target:{matches:s=>s==="[data-couleur-choix]",dataset:{couleurChoix:"cites-libres"},value:"#ABCDEF"}});
  listeners.input({target:{matches:s=>s==="[data-couleur-hex]",dataset:{couleurHex:"nains-esclaves"},value:"pas un code"}});
  const r=CharteLab.reglage;
  assert.deepEqual({...r.edits},{"cites-libres":"#abcdef"},"un code illisible n'est pas pris");
  listeners.click({target:{closest:()=>({disabled:false,dataset:{},matches:s=>s==="[data-couleurs-enregistrer]"})}});
  await new Promise(done=>setTimeout(done,0));
  assert.equal(posts.length,1);
  assert.equal(posts[0].opts.headers["X-Depot"],"1","la garde de la Design Lab");
  assert.deepEqual(posts[0].body,{version:2,couleurs:{"cites-libres":"#abcdef","elfes-noirs":"#334455"},note:""});
  assert.equal(r.version,3);
  assert.deepEqual({...r.edits},{});
  // Remettre au dépôt puis enregistrer : la culture n'est plus envoyée, elle suit le dépôt.
  listeners.click({target:{closest:()=>({disabled:false,dataset:{couleurDepot:"elfes-noirs"},matches:()=>false})}});
  listeners.click({target:{closest:()=>({disabled:false,dataset:{},matches:s=>s==="[data-couleurs-enregistrer]"})}});
  await new Promise(done=>setTimeout(done,0));
  assert.deepEqual(posts[1].body.couleurs,{"cites-libres":"#abcdef"});
  console.log("Couleurs des cultures : le jeu les prend par-dessus le dépôt, la Charte les montre et les enregistre OK");
})().catch(error=>{ console.error(error);process.exit(1); });
