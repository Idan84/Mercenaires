"use strict";

// La barre du haut du camp (Idan, 2026-11-13, d'après sa maquette ; réglée par culture dans l'Atelier des barres,
// 2026-11-14) : la barre illustrée de la culture du capitaine (packs d'Idan, scripts/build-hud-bars.js → hud-bars.js),
// sans embout à gauche ni blason ; le nom et les étoiles de la compagnie sur une ligne, ses chiffres (or, salaires,
// mercenaires) avec les pictos d'Idan, la date et le bouton menu (Échap) ; plus de logo au camp. La barre du bas :
// tests/camp-bottom-bar.test.js.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const WEB=path.resolve(__dirname,"..","prototype-web");
const html=fs.readFileSync(path.join(WEB,"index.html"),"utf8");
const css=fs.readFileSync(path.join(WEB,"styles.css"),"utf8");
const js=fs.readFileSync(path.join(WEB,"screen-ui.js"),"utf8");

// --- La barre ------------------------------------------------------------------------------------------------------------
const top=html.slice(html.indexOf('<div class="game-top-bar">'),html.indexOf('<div class="game-bottom-bar">'));
const ids=part=>[...part.matchAll(/\bid="([\w-]+)"/g)].map(m=>m[1]);
assert.deepEqual(ids(top),["hud-company","hud-renown","hud-gold-stat","hud-gold","hud-wood-stat","hud-wood","hud-stone-stat","hud-stone",
  "hud-upkeep","hud-roster","hud-music-mute","hud-music-next","hud-calendar","hud-date","hud-day","hud-pause-btn"],
  "à gauche : nom, étoiles, puis or, bois et pierre (Idan, 2026-11-18 : « deux petits carrés comme l'or »), salaires, mercenaires ; à droite : le mini lecteur (Idan, 2026-11-29), la date et le bouton menu");
assert.doesNotMatch(top+js+css,/hud-blason|--bl-|BLASON_BODIES/,"plus de blason dans la barre (Idan, 2026-11-14 : l'essai sans blason)");
assert.ok(!html.includes('<script src="blason-bodies.js"></script>'));
assert.match(top,/<div class="hud-bar-art" aria-hidden="true"><span class="hud-bar-piece hud-bar-center"><\/span><span class="hud-bar-piece hud-bar-right"><\/span><\/div>/,
  "pas d'embout à gauche : le milieu sort de l'écran (« laisse la ligne centre aller tout au bout »)");
// Les pictos (or, bois, pierre, salaires, mercenaires) ; ceux du bois et de la pierre remplacent les mots provisoires
// (Chatty, Idan84/Mercenaires#1002, 2026-12-23).
const pictos=[...top.matchAll(/<img class="hud-picto" src="([^"]+)"/g)].map(m=>m[1]);
assert.deepEqual(pictos,["assets/hud/picto-or.webp","assets/hud/picto-bois.webp","assets/hud/picto-pierre.webp",
  "assets/hud/picto-salaires.webp","assets/hud/picto-mercenaires.webp"]);
assert.doesNotMatch(top+css,/hud-resource-label/,"plus de mot à la place du picto");
for(const p of pictos) assert.ok(fs.existsSync(path.join(WEB,p)),p);
assert.match(top,/<button id="hud-pause-btn" type="button" aria-label="Ouvrir le menu de pause \(Échap\)" data-bulle="Menu \(Échap\)"><span class="hud-icon" data-hud-icon="menu"><\/span><\/button>/);
assert.match(js,/  menu:'<path d="M4\.5 7h15M4\.5 12h15M4\.5 17h15"\/>',/);
// Le menu de l'accueil du camp est retiré : les mercenaires de la barre ouvrent « Mes mercenaires » (souris et clavier).
assert.match(top,/<div class="hud-stat hud-stat--link" data-bulle="Mes mercenaires : [^"]+" data-hud-scene="mercenaries" data-destination="Mes mercenaires" role="button" tabindex="0">/);
assert.match(js,/\$\("game-hud"\)\.addEventListener\("keydown",event=>\{\n    const button=event\.target\.closest\?\.\('\[role="button"\]\[data-hud-scene\]'\);/);

// --- Mise en page --------------------------------------------------------------------------------------------------------
// Une seule mesure règle les barres : la hauteur de la bande sombre (85 px pour un écran de 2000 px, comme la maquette) ;
// la barre du haut a la sienne, --ht-B, à --ht-barre de B (Idan, 2026-11-14 : « une barre plus fine ») ; les réglages
// d'Idan pour la culture sont posés sur la page (--ht-*), en bandes de cette barre.
// Tout proportionnel, calé sur 1080 (Idan, 2026-11-19 : « retire le plafond des barres. En phase A, on calibre tout sur
// 1080 ») : 81,6 px en 1920 × 1080, puis l'échelle de l'interface (--ui-scale, posée par screen-ui.js), sans plancher ni plafond.
assert.match(css,/--hb-B:calc\(81\.6px \* var\(--ui-scale,1\)\);/);
assert.doesNotMatch(css,/--hb-B:clamp\(/,"plus de plafond");
const screenUi=fs.readFileSync(path.join(__dirname,"..","prototype-web","screen-ui.js"),"utf8");
// La toile 16:9 (Idan, 2026-11-27 : « On rétrécit et on met des bords noirs pour les autres écrans. On centre toujours
// notre fenêtre. ») : --ui-scale est le plus petit des rapports largeur / 1920 et hauteur / 1080, la toile est centrée.
{
  const src=screenUi.slice(screenUi.indexOf("function gameFrame(){"),screenUi.indexOf("updateUiScale();"));
  const toile=(innerWidth,innerHeight)=>{
    const props={};
    const document={documentElement:{style:{setProperty:(k,v)=>{ props[k]=v; }}}};
    new Function("innerWidth","innerHeight","document",src+"updateUiScale();")(innerWidth,innerHeight,document);
    return props;
  };
  assert.deepEqual(toile(1920,1080),{"--ui-scale":"1","--frame-x":"0px","--frame-y":"0px","--frame-w":"1920px","--frame-h":"1080px"});
  assert.deepEqual(toile(2560,1080),{"--ui-scale":"1","--frame-x":"320px","--frame-y":"0px","--frame-w":"1920px","--frame-h":"1080px"},
    "plus large que le 16:9 : bandes noires à gauche et à droite");
  assert.deepEqual(toile(1280,1024),{"--ui-scale":String(1280/1920),"--frame-x":"0px","--frame-y":"152px","--frame-w":"1280px","--frame-h":"720px"},
    "plus haut que le 16:9 : bandes noires en haut et en bas");
}
assert.match(css,/body \{ position: fixed; left: var\(--frame-x,0px\); top: var\(--frame-y,0px\); width: var\(--frame-w,100vw\); height: var\(--frame-h,100vh\);/,
  "le <body> est la toile");
assert.match(css,/dialog:modal\{inset:calc\(var\(--frame-y,0px\) \/ var\(--ui-scale,1\)\) calc\(var\(--frame-x,0px\) \/ var\(--ui-scale,1\)\)\}/,
  "une fenêtre modale se cale sur la toile");
assert.match(screenUi,/addEventListener\("resize",\(\)=>\{ updateUiScale\(\);/,"à jour au redimensionnement");
assert.match(css,/--ht-B:calc\(var\(--hb-B\) \* var\(--ht-barre\)\);/,"la taille de la barre du haut");
assert.match(css,/--hb-top:calc\(var\(--ht-B\) \* var\(--ht-top\)\);/,"la bande sombre à --ht-top bandes du haut de l'écran");
assert.match(css,/--hud-top-h:calc\(var\(--hb-top\) \+ var\(--ht-B\) \* 1\.3\);/,"les lieux commencent sous la barre");
assert.match(css,/\.game-top-bar\{--hb-k:calc\(var\(--ht-B\) \/ var\(--hb-band,90\)\);position:fixed;top:0;/);
assert.match(css,/\.hud-bar-art\{position:absolute;left:0;right:calc\(var\(--ht-B\) \* \.12\);top:calc\(var\(--ht-B\) \* var\(--ht-haut\)\);/,"la barre part du bord gauche");
assert.match(css,/\.hud-bar-right\{right:0;width:calc\(var\(--hb-k\) \* var\(--hb-rw,0\) \* var\(--ht-embout\)\)\}/,"l'embout droit resserré en largeur (--ht-embout)");
assert.match(css,/\.hud-bar-center\{left:0;right:calc\(var\(--hb-k\) \* var\(--hb-rw,0\) \* var\(--ht-embout\) - 1px\);background-repeat:repeat-x;/,"le milieu se répète jusqu'à l'embout droit");
assert.match(css,/\.hud-top-content\{[^}]*left:calc\(var\(--ht-B\) \* var\(--ht-gauche,\.5\)\);right:calc\(var\(--ht-B\) \* var\(--ht-marge\) \+ var\(--hb-k\) \* var\(--hb-ri,0\) \* var\(--ht-embout\)\);/,"de l'air à droite du bouton menu (--ht-marge)");
assert.match(css,/--ht-u:calc\(var\(--ht-B\) \* var\(--ht-s\)\);/,"la taille du contenu (--ht-s)");
assert.match(css,/\.game-top-bar \.hud-company\{flex:0 1 auto;flex-direction:row;/,"les étoiles sur la ligne du nom");
assert.match(css,/\.game-top-bar \.hud-stat\{box-sizing:border-box;height:calc\(var\(--ht-B\) \* var\(--ht-fonds\)\);[^}]*border:0;/,"des fonds sombres sans contour, de la hauteur réglée");
assert.match(css,/\.game-top-bar:not\(\.has-art\) \.hud-bar-art\{/,"un cadre provisoire sans pack");
assert.match(css,/#hud-company\.is-two-lines\{[^}]*-webkit-line-clamp:2;/,"un nom trop long passe sur deux lignes");
assert.match(css,/\.game-top-bar #hud-day::before\{content:"\\00a0·\\00a0";/,"la date sur une ligne : « 1 Brumecendre · Jour 1 »");
assert.match(css,/body\[data-screen="camp"\] \.topbar\{display:none\}/,"plus de logo au camp, même sur l'accueil");
// Le contenu (.app-shell) est mis à l'échelle (zoom) : la hauteur de la barre s'y prend en valeur de 1080 (--hud-top-z).
assert.match(css,/body\[data-screen="camp"\]:not\(\[data-camp-scene="home"\]\) \.app-shell\{padding-top:calc\(var\(--hud-top-z\) \+ 24px\)\}/,"chaque lieu commence sous la barre");
assert.match(css,/--hud-top-z:calc\(var\(--hud-top-h\) \/ var\(--ui-scale,1\)\);/,"la barre en valeur de 1080");
assert.match(css,/body\[data-screen="camp"\]\[data-camp-scene="home"\] \.app-shell\{padding-top:calc\(var\(--hud-top-z\) \+ 18px\)\}/);
assert.match(css,/body\[data-screen="mission"\] \.game-hud\{display:none\}/,"en combat, aucune des deux barres");
assert.ok(html.indexOf('<script src="hud-bars.js"></script>')>0&&html.indexOf('<script src="hud-bars.js"></script>')<html.indexOf('<script src="screen-ui.js"></script>'));

// --- Les barres par culture (hud-bars.js) ---------------------------------------------------------------------------------
const {HUD_BARS}=require("../prototype-web/hud-bars.js");
const cultures=JSON.parse(fs.readFileSync(path.join(WEB,"..","data","reference","cultures.json"),"utf8")).rows;
const slugOf=s=>String(s).normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");
assert.deepEqual(Object.keys(HUD_BARS).sort(),cultures.map(c=>slugOf(c.nom)).sort(),"les 32 cultures ont leur barre (Idan, 2026-11-13)");
// Les réglages d'Idan (Atelier des barres), une ligne par culture.
const settings=JSON.parse(fs.readFileSync(path.join(__dirname,"..","scripts","hud-bars-reglages.json"),"utf8")).cultures;
assert.deepEqual(Object.keys(settings).sort(),Object.keys(HUD_BARS).sort(),"les 32 cultures ont leurs réglages");
const {topLayout}=require("../scripts/build-hud-bars.js");
for(const [key,bar] of Object.entries(HUD_BARS)){
  assert.ok(cultures.some(c=>c.nom===bar.culture),bar.culture);
  assert.equal(key,slugOf(bar.culture));
  for(const piece of ["center","right"]) assert.ok(fs.existsSync(path.join(WEB,"assets","hud","barres",key,piece+".webp")),key+"/"+piece);
  assert.ok(bar.frameTop<=bar.bandTop&&bar.bandTop<bar.bandBottom&&bar.bandBottom<=bar.frameBottom&&bar.frameBottom<bar.h,key+" : cadre et bande");
  assert.ok(bar.bandBottom-bar.bandTop>=40,key+" : bande assez haute pour écrire");
  assert.ok(bar.bandRight<bar.right,key+" : la bande entre dans l'embout droit");
  // La barre du haut de la culture, d'après les réglages d'Idan.
  assert.deepEqual(bar.haut,topLayout(bar,settings[key].haut),key+" : réglages de la barre du haut");
  assert.ok(bar.haut.top>=bar.haut.haut&&bar.haut.contenu>.5&&bar.haut.contenu<=1.2&&bar.haut.fonds>0&&bar.haut.fonds<1&&bar.haut.marge>=0,key);
  assert.ok(bar.haut.barre>=.5&&bar.haut.barre<=1.2&&bar.haut.embout>=.6&&bar.haut.embout<=1,key+" : taille de la barre et largeur de l'embout");
  assert.equal(bar.version||"v1",settings[key].version,key+" : la version choisie dans l'atelier");
}
assert.deepEqual(topLayout({bandTop:50,bandBottom:150},{barre:80,embout:90,contenu:85,fonds:.54,margeMenu:1.5,haut:.1}),
  {barre:.8,embout:.9,top:.6,haut:.1,contenu:.85,fonds:.54,marge:1.5},"la bande sombre commence à haut + bandTop / bande bandes du haut de l'écran");
// Une autre version d'un pack (Idan, 2026-11-14 : « un v2 pour toute la barre ») : son sous-dossier v2, avec l'anneau du
// pack s'il n'a pas le sien ; un seul pack par culture.
const {findPacks}=require("../scripts/build-hud-bars.js");
const tmp=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"hud-pack-test-"));
for(const f of ["Humains/grandes-steppes/left.png","Humains/grandes-steppes/center.png","Humains/grandes-steppes/right.png","Humains/grandes-steppes/ornement_central.png",
  "Humains/grandes-steppes/v2/left.png","Humains/grandes-steppes/v2/center.png","Humains/grandes-steppes/v2/right.png"]){
  fs.mkdirSync(path.dirname(path.join(tmp,f)),{recursive:true});
  fs.writeFileSync(path.join(tmp,f),"");
}
const found=findPacks(tmp);
assert.deepEqual(found.map(p=>p.pack),["Humains/grandes-steppes"]);
assert.deepEqual(Object.keys(found[0].versions),["v1","v2"]);
assert.equal(path.relative(tmp,found[0].versions.v2.center),path.join("Humains","grandes-steppes","v2","center.png"));
assert.equal(path.relative(tmp,found[0].versions.v2.ornement_central),path.join("Humains","grandes-steppes","ornement_central.png"),"l'anneau du pack");
fs.rmSync(tmp,{recursive:true,force:true});
// Le script reconnaît la culture d'un pack par son dossier (peuple, puis mots).
const {cultureOfPack}=require("../scripts/build-hud-bars.js");
const packCulture=pack=>cultureOfPack(pack,cultures)?.nom;
assert.equal(packCulture("Humains/nordique"),"Empire de la nuit blanche","un humain nordique : pas les Tribus nordiques (hommes-bêtes)");
assert.equal(packCulture("Orcs/orques-noirs"),"Orcs noirs");
assert.equal(packCulture("Gnomes/gnomes-forets"),"Gnomes des forêts");
assert.equal(packCulture("Gobelins/gobelins-cavernes-ferrailleurs"),"Caravanes de ferrailleurs");
assert.equal(packCulture("Elfes/elfes-solaires"),"Elfes des grandes cités");
assert.equal(packCulture("Nains/nains-fer-entrave"),"Nains esclaves");
assert.equal(packCulture("Hommes Betes/hommes-betes-runiques"),"Tribus nordiques");
assert.equal(packCulture("Humains/grandes-steppes"),"Terres des Deux Fleuves","les Clans des grandes steppes sont des hommes-bêtes ; le pack des Steppes désertiques, renommées Terres des Deux Fleuves");
assert.equal(packCulture("Hommes Betes/hommes-betes-steppes"),"Clans des grandes steppes");
assert.equal(packCulture("Elfes/inconnus"),undefined);

// --- La culture du capitaine, les chiffres ---------------------------------------------------------------------------------
const start=js.indexOf("const HUD_BAR_PIECES=");
// hudNumber lit fmt (ui.js) : la même règle pour tous les nombres (audit, Idan, 2026-12-27).
const fmt=n=>Number.isFinite(n)?Math.round(n).toLocaleString("fr-FR"):"—";
const hud=new Function("game","$","document","pictoSlug","HUD_BARS","fmt",
  js.slice(start,js.indexOf("// Le nom de la compagnie tient dans sa place",start))
  +js.slice(js.indexOf("function hudNumber("),js.indexOf("\n",js.indexOf("function hudNumber(")))
  +js.slice(js.indexOf("function renderHudIdentity(){"),js.indexOf("function renderGameHud(){"))
  +"return {hudNumber,renderHudIdentity};");
// Un seul format de nombre (audit, Idan, 2026-12-27) : fmt (ui.js) groupe les milliers ; le HUD et l'or des contrats le lisent.
{
  const read=f=>fs.readFileSync(path.join(WEB,f),"utf8");
  assert.match(read("ui.js"),/function fmt\(n\) \{\n  if \(!Number\.isFinite\(n\)\) return "—";\n  return Math\.round\(n\)\.toLocaleString\("fr-FR"\);/);
  assert.match(read("screen-ui.js"),/function hudNumber\(n\)\{ return fmt\(Number\(n\)\|\|0\); \}/);
  assert.match(read("contract-ui.js"),/const goldAmount=n=>fmt\(Number\(n\)\|\|0\);/);
}
const fakeBar=()=>{
  const bar={props:{},classes:new Set(),pieces:{center:{style:{}},right:{style:{}}}};
  bar.style={setProperty:(k,v)=>{bar.props[k]=v;},removeProperty:k=>{delete bar.props[k];}};
  bar.classList={toggle:(c,on)=>on?bar.classes.add(c):bar.classes.delete(c)};
  bar.querySelector=sel=>bar.pieces[sel.replace(".hud-bar-","")]||null;
  return bar;
};
const bar=fakeBar(),body={dataset:{}},rootProps={};
const root={style:{setProperty:(k,v)=>{rootProps[k]=v;},removeProperty:k=>{delete rootProps[k];}}};
const game={campaign:{company:{}},captain:{people:"Nain",culture:"Nains des montagnes"}};
const ui=hud(game,()=>null,{body,documentElement:root,querySelector:sel=>sel===".game-top-bar"?bar:null},slugOf,HUD_BARS,fmt);
ui.renderHudIdentity();
const nains=HUD_BARS["nains-des-montagnes"];
assert.equal(body.dataset.captainCulture,"nains-des-montagnes");
assert.ok(bar.classes.has("has-art"),"la barre illustrée des Nains des montagnes");
assert.deepEqual(bar.props,{"--hb-h":String(nains.h),"--hb-rw":String(nains.right),"--hb-bt":String(nains.bandTop),
  "--hb-band":String(nains.bandBottom-nains.bandTop),"--hb-ri":String(nains.bandRight)});
assert.equal(bar.pieces.center.style.backgroundImage,'url("assets/hud/barres/nains-des-montagnes/center.webp")');
assert.equal(bar.pieces.right.style.backgroundImage,'url("assets/hud/barres/nains-des-montagnes/right.webp")');
assert.deepEqual(Object.fromEntries(Object.entries(rootProps).filter(([k])=>k.startsWith("--ht-"))),
  {"--ht-barre":String(nains.haut.barre),"--ht-embout":String(nains.haut.embout),"--ht-top":String(nains.haut.top),"--ht-haut":String(nains.haut.haut),
    "--ht-s":String(nains.haut.contenu),"--ht-fonds":String(nains.haut.fonds),"--ht-marge":String(nains.haut.marge)},
  "les réglages d'Idan pour les Nains des montagnes");
// Une culture sans pack (une culture ajoutée plus tard) : le cadre provisoire et les valeurs de départ de styles.css.
game.captain.culture="Culture à venir";
ui.renderHudIdentity();
assert.ok(!bar.classes.has("has-art"));
assert.deepEqual([Object.keys(bar.props).length,bar.pieces.center.style.backgroundImage,Object.keys(rootProps).length],[0,"",0]);
game.captain.culture="Nains des montagnes";
assert.equal("captainPeople" in body.dataset,false,"la barre suit la culture, pas le peuple (Idan)");
// L'espace des milliers, comme sur la maquette : « 10 000 ».
assert.match(ui.hudNumber(10000),/^10\s000$/u);
assert.equal(ui.hudNumber(313.4),"313");
// Retour au menu : plus de partie, plus de culture sur la page.
game.campaign=null;
ui.renderHudIdentity();
assert.equal("captainCulture" in body.dataset,false);
assert.match(js,/renderGameHud\(\)\{\n  const hud=\$\("game-hud"\);\n  const active=[^\n]+\n  hud\.classList\.toggle\("hidden",!active\);\n  renderHudIdentity\(\);/);

console.log("camp top bar ok");
