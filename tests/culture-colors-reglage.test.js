"use strict";
// node tests/culture-colors-reglage.test.js
// Les couleurs des cultures réglées dans la Design Lab (Idan, 2026-12-26 : « On garde uniquement la partie réglage des
// couleurs dans le design lab ») : le jeu les prend par-dessus celles du dépôt (reference-data.js), la Charte les montre
// et les enregistre (design/charte-lab.js → design/api/couleurs.php). Avec le cuir de chaque culture (Idan, 2026-12-26 :
// « Taille du cuir. Voile sur le cuir. et couleur qui va teinter les cuirs de la culture », culture-cuirs.js).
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
  // Le style du HUD réglé dans la Design Lab : sombre, doré ou personnalisé ; un réglage illisible est ignoré.
  const avecHud=merge(table,{version:4,hud:{"empire-de-la-nuit-blanche":{style:"perso",texte:"#16334C",fond:"#446880",chiffres:"#FFFFFF"},
    "elfes-noirs":{style:"dore",texte:"#000000"},"cites-libres":{style:"perso",texte:"#000000"},"nains-esclaves":{style:"clair"}}});
  const hudDe=cle=>avecHud.rows.find(r=>r.cle===cle).hud;
  assert.deepEqual({...hudDe("empire-de-la-nuit-blanche")},{style:"perso",texte:"#16334c",fond:"#446880",chiffres:"#ffffff"});
  assert.deepEqual({...hudDe("elfes-noirs")},{style:"dore"},"doré : sans couleurs");
  assert.equal(hudDe("cites-libres"),undefined,"personnalisé sans ses trois couleurs : ignoré");
  assert.equal(hudDe("nains-esclaves"),undefined,"un style inconnu : ignoré");
  assert.equal(avecHud.rows.find(r=>r.cle==="empire-de-la-nuit-blanche").couleur,table.rows.find(r=>r.cle==="empire-de-la-nuit-blanche").couleur,
    "le HUD seul ne touche pas aux couleurs");

  // Le jeu : la barre du haut prend le style réglé (screen-ui.js, hudReglage et hudPerso).
  const screen=fs.readFileSync(path.join(web,"screen-ui.js"),"utf8");
  const fn=name=>screen.slice(screen.indexOf("function "+name+"("),screen.indexOf("\n}\n",screen.indexOf("function "+name+"("))+2);
  const props={},classes={};
  const bar={classList:{toggle:(k,on)=>{classes[k]=on;}},style:{setProperty:(k,v)=>{props[k]=v;},removeProperty:k=>{delete props[k];}}};
  const hud=new Function("game",fn("hudReglage")+"\n"+fn("hudPerso")+"\nreturn {hudReglage,hudPerso};")({referenceData:{cultureColors:avecHud}});
  assert.deepEqual({...hud.hudReglage("empire-de-la-nuit-blanche")},{style:"perso",texte:"#16334c",fond:"#446880",chiffres:"#ffffff"});
  assert.deepEqual({...hud.hudReglage("Elfes noirs")},{style:"dore"},"par son nom aussi");
  assert.equal(hud.hudReglage("tribus-nordiques"),null);
  hud.hudPerso(bar,hud.hudReglage("empire-de-la-nuit-blanche"));
  assert.equal(classes["is-perso"],true);
  assert.deepEqual(props,{"--hud-texte":"#16334c","--hud-fond":"#446880","--hud-chiffres":"#ffffff",
    "--hud-texte-ombre":"0 1px 0 rgba(255,255,255,.75)","--hud-chiffres-ombre":"0 1px 3px rgba(0,0,0,.85)"},"l'encre sombre a son ombre claire");
  hud.hudPerso(bar,null);
  assert.equal(classes["is-perso"],false);
  assert.deepEqual(props,{});
  assert.match(screen,/const hud=hudReglage\(culture\);\s*if\(hud\) dore=\{dore:hud\.style==="dore"/,"le style réglé prime sur le doré du kit");
  const css=fs.readFileSync(path.join(web,"styles.css"),"utf8");
  assert.match(css,/\.game-top-bar\.is-perso #hud-company,\.game-top-bar\.is-perso #hud-date,\.game-top-bar\.is-perso #hud-day\{color:var\(--hud-texte\);text-shadow:var\(--hud-texte-ombre\)\}/);
  assert.match(css,/\.game-top-bar\.is-perso \.hud-stat dd\{color:var\(--hud-chiffres\)/);

  const load=vm.runInContext("loadCultureColors",ctx);
  assert.equal(await load(table),table,"sans fichier en ligne : le dépôt");
  live={version:1,couleurs:{"elfes-noirs":"#112233"}};
  assert.equal(noirs(await load(table)).couleur,"#112233","le fichier en ligne");
  assert.match(fs.readFileSync(path.join(web,"reference-data.js"),"utf8"),/loadCultureColors\(data\.cultureColors\)/,"branché au chargement");

  // Le cuir (culture-cuirs.js) : la texture, le réglage par défaut, un réglage enregistré vérifié, les fonds.
  const {CultureCuirs:C}=require("../prototype-web/culture-cuirs.js");
  const {HUD_BARS}=require("../prototype-web/hud-bars.js");
  const kits=require("../data/reference/culture-kits.json").rows,kitDe=cle=>kits.find(k=>k.cle===cle)||null;
  assert.equal(C.NEUTRES.length,9,"les neuf cuirs neutres de Chatty");
  for(const cle of C.NEUTRES) assert.ok(fs.existsSync(path.join(web,"assets/fiche/cuirs",cle+".webp")),cle+" : son cuir neutre");
  for(const f of ["cuir.webp","grain.webp"]) assert.ok(fs.existsSync(path.join(web,"assets/fiche/cuirs",f)),f);
  assert.deepEqual({...C.source("elfes-noirs",{kit:kitDe("elfes-noirs")})},{type:"neutre",url:"assets/fiche/cuirs/elfes-noirs.webp",panneau:"assets/fiche/cuirs/cuir.webp"},
    "un cuir neutre prime sur le kit");
  assert.deepEqual({...C.source("terres-des-deux-fleuves",{kit:kitDe("terres-des-deux-fleuves"),base:"/"})},
    {type:"kit",url:"/assets/fiche/kits/terres-des-deux-fleuves/texture.webp",panneau:"/assets/fiche/competences/cuir.webp"},"sinon la texture du kit");
  const nordiques=C.source("tribus-nordiques",{barre:HUD_BARS["tribus-nordiques"]});
  assert.equal(nordiques.type,"barre");
  assert.equal(nordiques.url,"assets/hud/barres/tribus-nordiques/center.webp","sinon celle de sa barre du camp");
  assert.deepEqual([nordiques.w,nordiques.h,nordiques.y],[8.9087,2.9563,1.0377],"la géométrie de la fiche au survol (hoverCultureFrame)");
  assert.deepEqual({...C.defaut(kitDe("elfes-noirs"))},{taille:100,voile:"#0c0210",opacite:30},"par défaut : le voile du kit");
  assert.deepEqual({...C.defaut(null)},{taille:100,voile:"#000000",opacite:0},"sans kit : pas de voile");
  assert.deepEqual({...C.propre({taille:120.4,voile:"#ABCDEF",opacite:30})},{taille:120,voile:"#abcdef",opacite:30});
  for(const v of [{taille:401,voile:"#000000",opacite:0},{taille:100,voile:"noir",opacite:0},{taille:100,voile:"#000000",opacite:-1},{taille:"100",voile:"#000000",opacite:0},null])
    assert.equal(C.propre(v),null,"illisible : "+JSON.stringify(v));
  assert.equal(C.cartouche(nordiques,C.defaut(null),"#6b727a","56px"),
    'background:linear-gradient(rgba(0,0,0,0),rgba(0,0,0,0)),url("assets/hud/barres/tribus-nordiques/center.webp") 50% calc(56px * -1.0377)/max(100%,calc(56px * 8.9087)) calc(56px * 2.9563) no-repeat,#6b727a;background-blend-mode:normal,soft-light,normal',
    "à 100 % : la texture placée comme sur la fiche au survol, teinte en lumière douce");
  assert.match(C.cartouche(C.source("elfes-noirs"),{taille:200,voile:"#0c0210",opacite:30},"#5b2463","81px"),
    /^background:linear-gradient\(rgba\(12,2,16,0\.3\),rgba\(12,2,16,0\.3\)\),url\("assets\/fiche\/cuirs\/elfes-noirs\.webp"\) 50% 50%\/calc\(81px \* 12\.6295\) auto repeat,#5b2463;/,
    "le cuir neutre en tuile de 512 px × taille, sous son voile");
  assert.equal(C.panneau(C.source("cites-libres"),{taille:100,voile:"#1e0408",opacite:10},"#746e7f"),
    'background:linear-gradient(rgba(30,4,8,0.1),rgba(30,4,8,0.1)),url("assets/fiche/cuirs/cuir.webp") 50% 20%/130% 330%,#746e7f;background-blend-mode:normal,soft-light,normal');

  // La Charte : une ligne par culture, la couleur enregistrée, le nuancier et le code, « Dépôt » quand elle diffère.
  const posts=[];
  let saved={version:2,date:"2026-12-26T10:00:00+00:00",couleurs:{"elfes-noirs":"#334455"},
    cuirs:{"nains-esclaves":{taille:150,voile:"#102030",opacite:40},"cites-libres":{taille:9999,voile:"#000000",opacite:0}}};
  const listeners={};
  const lab=vm.createContext({console,Date,Number,Object,JSON,
    document:{getElementById:()=>null,querySelector:()=>null,addEventListener:(type,fn)=>{listeners[type]=fn;},head:{append(){}},createElement:()=>({})},
    fetch:async(url,opts)=>{
      if(url==="/charte/tokens.json") return json({color:{tokens:[{name:"encre",value:"#2c1b10",usage:"texte"}]},type:{groups:[],families:{}},shadow:{tokens:[]}});
      if(url==="/charte/README.md") return {ok:true,status:200,text:async()=>"# Charte"};
      if(url==="/data/culture-colors.json") return json(table);
      if(url==="/data/culture-kits.json") return json(require("../data/reference/culture-kits.json"));
      if(url==="/data/culture-media.json") return json(require("../data/reference/culture-media.json"));
      if(url==="/api/cultures.php") return json({base:"media/cultures",files:[{path:"humains/empire_de_la_nuit_blanche/Barre_haut.png",v:7}]});
      if(url.startsWith("/media/couleurs-cultures/actuel.json")) return json(saved);
      if(url==="/hover-card-ui.js") return {ok:true,status:200,text:async()=>fs.readFileSync(path.join(web,"hover-card-ui.js"),"utf8")};
      if(url==="api/couleurs.php"){ posts.push({opts,body:JSON.parse(opts.body)});return json({ok:true,fiche:{version:3,date:"2026-12-26T11:00:00+00:00",cultures:1}}); }
      return missing;
    }});
  for(const f of ["hud-bars.js","culture-cuirs.js"]) vm.runInContext(fs.readFileSync(path.join(web,f),"utf8"),lab);
  vm.runInContext(fs.readFileSync(path.join(web,"design/charte-lab.js"),"utf8")+";globalThis.CharteLab=CharteLab;",lab);
  assert.match(fs.readFileSync(path.join(web,"design/index.html"),"utf8"),/<script src="\/hud-bars\.js"><\/script>\s*<script src="\/culture-cuirs\.js"><\/script>\s*[\s\S]*<script src="\.\/charte-lab\.js">/,
    "la Design Lab charge les barres et le cuir avant la Charte");
  const CharteLab=vm.runInContext("CharteLab",lab);
  const html=CharteLab.render(await CharteLab.compute());
  assert.equal((html.match(/data-couleur-ligne="/g)||[]).length,32,"les 32 cultures");
  assert.match(html,/data-couleur-ligne="elfes-noirs"[^>]*>[\s\S]*?soft-light[\s\S]*?type="color" value="#334455"[\s\S]*?type="text" value="#334455"[\s\S]*?data-couleur-depot="elfes-noirs">Dépôt #5b2463<\/button>/,
    "la couleur enregistrée, et le retour au dépôt");
  assert.match(html,/data-couleur-ligne="cites-libres"[^>]*>[\s\S]*?data-couleur-depot="cites-libres" hidden>/,"au dépôt : pas de bouton");
  // Le cuir dans la ligne : le cartouche du nom (ornement, « Titre ») et un panneau, teints de la couleur de la culture.
  const ligneDe=cle=>html.slice(html.indexOf(`data-couleur-ligne="${cle}"`),html.indexOf("data-couleur-ligne=",html.indexOf(`data-couleur-ligne="${cle}"`)+20));
  assert.match(ligneDe("elfes-noirs"),/data-cuir-cartouche="elfes-noirs" data-cuir-h="40px" style="background:linear-gradient\(rgba\(12,2,16,0\.3\),rgba\(12,2,16,0\.3\)\),url\(&quot;\/assets\/fiche\/cuirs\/elfes-noirs\.webp&quot;\)[^"]*,#334455;background-blend-mode:normal,soft-light,normal"><i class="cc-orn"><\/i><em>Titre<\/em>/,
    "le cuir neutre, le voile du kit, la couleur enregistrée");
  assert.match(ligneDe("elfes-noirs"),/data-cuir-panneau="elfes-noirs" style="[^"]*\/assets\/fiche\/cuirs\/cuir\.webp[^"]*#334455/);
  assert.match(ligneDe("tribus-nordiques"),/--cc-orn:url\('\/assets\/fiche\/ornements\/corbeau\.svg'\)[\s\S]*\/assets\/hud\/barres\/tribus-nordiques\/center\.webp/,
    "son ornement et la texture de sa barre");
  assert.match(ligneDe("elfes-sylvains"),/--cc-orn:url\('\/assets\/fiche\/kits\/elfes-sylvains\/titre\.webp'\)/,"l'ornement de son kit");
  assert.match(ligneDe("terres-des-deux-fleuves"),/\/assets\/fiche\/kits\/terres-des-deux-fleuves\/texture\.webp/,"la texture de son kit");
  // Le HUD : le style du jeu par défaut (doré pour les Grandes cités), et la Nuit blanche préremplie avec son aperçu
  // validé, ouverte sur sa vraie barre du haut : un changement à enregistrer.
  assert.match(html,/data-couleur-ligne="elfes-des-grandes-cites"[^>]*>[\s\S]*?<option value="dore" selected>HUD doré \(jeu\)<\/option>/);
  assert.match(html,/data-couleur-ligne="tribus-nordiques"[^>]*>[\s\S]*?<option value="sombre" selected>HUD sombre \(jeu\)<\/option>/);
  assert.match(html,/data-couleur-ligne="empire-de-la-nuit-blanche"[^>]*>[\s\S]*?<option value="perso" selected>HUD personnalisé<\/option>[\s\S]*?aria-expanded="true"/);
  assert.match(html,/data-hud-couleur="empire-de-la-nuit-blanche" data-hud-champ="texte">\s*<code data-hud-code="empire-de-la-nuit-blanche:texte">#16334c<\/code>/);
  assert.match(html,/data-hud-apercu="empire-de-la-nuit-blanche" style="background:#120d0a url\('\/media\/cultures\/humains\/empire_de_la_nuit_blanche\/Barre_haut\.png\?v=7'\)[^"]*--ha-texte:#16334c;--ha-fond:#446880;--ha-chiffres:#ffffff/,
    "l'aperçu sur la vraie barre du haut");
  assert.match(html,/<span class="couleurs-etat" data-couleurs-etat>Version 2 du [^<]*· 1 changement à enregistrer/);
  assert.match(html,/data-couleurs-enregistrer>/,"la Nuit blanche à enregistrer");
  // Un changement puis l'enregistrement : seules les couleurs qui diffèrent du dépôt partent, avec le numéro de départ.
  listeners.input({target:{matches:s=>s==="[data-couleur-choix]",dataset:{couleurChoix:"cites-libres"},value:"#ABCDEF"}});
  listeners.input({target:{matches:s=>s==="[data-couleur-hex]",dataset:{couleurHex:"nains-esclaves"},value:"pas un code"}});
  const r=CharteLab.reglage;
  assert.deepEqual({...r.edits},{"cites-libres":"#abcdef"},"un code illisible n'est pas pris");
  // Le cuir enregistré : lu et vérifié (un réglage illisible est ignoré).
  assert.deepEqual({...r.cuirSaved["nains-esclaves"]},{taille:150,voile:"#102030",opacite:40});
  assert.equal(r.cuirSaved["cites-libres"],undefined,"une taille hors bornes : ignorée");
  assert.deepEqual({...r.cuirDepot["tribus-nordiques"]},{taille:100,voile:"#000000",opacite:0});
  // Les curseurs du cuir : la taille, le voile, son opacité ; une valeur hors bornes n'est pas prise.
  const cuir=(cle,champ,value)=>listeners.input({target:{matches:s=>s==="[data-cuir-champ]",dataset:{cuir:cle,cuirChamp:champ},value}});
  cuir("tribus-nordiques","taille","150");
  cuir("tribus-nordiques","opacite","25");
  cuir("tribus-nordiques","voile","#AA2200");
  cuir("tribus-nordiques","taille","999");
  assert.deepEqual({...r.cuirEdits["tribus-nordiques"]},{taille:150,voile:"#aa2200",opacite:25});
  // Le style du HUD et ses couleurs.
  listeners.change({target:{matches:s=>s==="[data-hud-style]",dataset:{hudStyle:"elfes-noirs"},value:"dore"}});
  listeners.input({target:{matches:s=>s==="[data-hud-couleur]",dataset:{hudCouleur:"empire-de-la-nuit-blanche",hudChamp:"fond"},value:"#557799"}});
  assert.deepEqual({...r.hudEdits["elfes-noirs"]},{style:"dore"});
  assert.equal(r.hudEdits["empire-de-la-nuit-blanche"].fond,"#557799");
  listeners.click({target:{closest:()=>({disabled:false,dataset:{},matches:s=>s==="[data-couleurs-enregistrer]"})}});
  await new Promise(done=>setTimeout(done,0));
  assert.equal(posts.length,1);
  assert.equal(posts[0].opts.headers["X-Depot"],"1","la garde de la Design Lab");
  assert.deepEqual(posts[0].body,{version:2,couleurs:{"cites-libres":"#abcdef","elfes-noirs":"#334455"},
    hud:{"empire-de-la-nuit-blanche":{style:"perso",texte:"#16334c",fond:"#557799",chiffres:"#ffffff"},"elfes-noirs":{style:"dore"}},
    cuirs:{"tribus-nordiques":{taille:150,voile:"#aa2200",opacite:25},"nains-esclaves":{taille:150,voile:"#102030",opacite:40}},note:""},
    "seuls les styles et les cuirs qui diffèrent du jeu partent");
  assert.equal(r.version,3);
  assert.deepEqual({...r.edits},{});
  // Remettre au dépôt puis enregistrer : la culture n'est plus envoyée, elle suit le dépôt.
  listeners.click({target:{closest:()=>({disabled:false,dataset:{couleurDepot:"elfes-noirs"},matches:()=>false})}});
  listeners.click({target:{closest:()=>({disabled:false,dataset:{},matches:s=>s==="[data-couleurs-enregistrer]"})}});
  await new Promise(done=>setTimeout(done,0));
  assert.deepEqual(posts[1].body.couleurs,{"cites-libres":"#abcdef"});
  // Revenir au style du jeu et au cuir par défaut : ils ne sont plus envoyés.
  listeners.change({target:{matches:s=>s==="[data-hud-style]",dataset:{hudStyle:"elfes-noirs"},value:"sombre"}});
  for(const cle of ["tribus-nordiques","nains-esclaves"]) listeners.click({target:{closest:()=>({disabled:false,dataset:{cuirDefaut:cle},matches:()=>false})}});
  listeners.click({target:{closest:()=>({disabled:false,dataset:{},matches:s=>s==="[data-couleurs-enregistrer]"})}});
  await new Promise(done=>setTimeout(done,0));
  assert.deepEqual(Object.keys(posts[2].body.hud),["empire-de-la-nuit-blanche"]);
  assert.deepEqual(posts[2].body.cuirs,{});
  console.log("Couleurs des cultures, HUD et cuir : le jeu les prend par-dessus le dépôt, la Charte les montre et les enregistre OK");
})().catch(error=>{ console.error(error);process.exit(1); });
