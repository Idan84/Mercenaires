"use strict";

// La fiche complète d'après la bible (Idan, 2026-11-29 : « faire le portage pour toute la fiche avec tous ses onglets ») :
// data/reference/fiche-complete.json (recopiée de l'artefact « Contenu de la fiche mercenaire » par
// scripts/build-fiche-complete.js), mise en forme par prototype-web/full-sheet-view.js, dessinée par
// prototype-web/full-sheet-ui.js. Étape 1 : la coquille et « En bref ».
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");

const ROOT=path.resolve(__dirname,"..");
const read=file=>fs.readFileSync(path.join(ROOT,file),"utf8");
const V=require(path.join(ROOT,"prototype-web/full-sheet-view.js"));
const data=JSON.parse(read("data/reference/fiche-complete.json"));
const plain=x=>JSON.parse(JSON.stringify(x));
// La valeur montrée d'une compétence (ui.js, shownSkillValue) : une arme, un métier, une famille d'animaux avec leur
// catégorie (game-core/martial.js, game-core/skill-categories.js).
function valeurMontree(referenceData){
  const classique=fs.readFileSync(path.join(__dirname,"../prototype-web/ui.js"),"utf8");
  const de=classique.indexOf("function skillValue(m,group,name){"),a=classique.indexOf("// Une arme ou une catégorie d'armes : sa valeur");
  return new Function("game","MercenairesMartial","MercenairesSkillCategories",classique.slice(de,a)+"\nreturn shownSkillValue;")(
    {referenceData},require("../game-core/martial.js"),require("../game-core/skill-categories.js"));
}

// 1. Les données de la bible : les neuf onglets de la barre dans l'ordre d'Idan (2026-11-29 ; le Camp après le Contrat,
// 2026-12-20), « En bref » ouvert d'abord,
// le menu de discussion sans bouton ; chaque bloc posé a son rendu ; ses images sont celles du jeu.
assert.deepEqual(data.onglets.filter(o=>o.barre!==false).map(o=>o.court),
  ["En bref","Équipement","Magie","Compétences","Compagnon","Évolution","Contrat","Camp","Historique"]);
assert.equal(data.ouvert,"profil");
assert.deepEqual(data.onglets.filter(o=>o.barre===false).map(o=>o.court),["Discussions"]);
assert.deepEqual(data.blocs.map(b=>b.id).sort(),["a-camp","b-bande","b-equipement","b-magie","b-progres","bio","co-registre","e-bilan","e-silhouette","e-tiroir","etat","ev-graphe","ev-liste","h-journal","k-animal","k-aptitudes","k-conseils","k-liste","k-predilection",
  "m-grimoire","m-roue","m-stats","mo-detail","mo-montures","nav","nom","t-tags","titre","v-discuter","v-onglets","volet-journal"]);
for(const b of data.blocs){
  assert.ok(data.rendus[b.id]?.html,b.id+" : un rendu");
  assert.ok(["barre","portrait","pied","pictos","contenu"].includes(b.zone),b.id+" : une zone du gabarit");
  assert.ok(b.onglet==="*"||data.onglets.some(o=>o.id===b.onglet),b.id+" : un onglet");
}
assert.deepEqual(data.blocs.filter(b=>b.onglet==="profil").map(b=>b.id).sort(),["b-bande","b-equipement","b-magie","b-progres"]);
// L'onglet Bio (Historique, Idan, 2026-12-05) : un registre à double page, un bloc par page (le contenu de chacune se suit) ;
// « Avant la compagnie » à gauche, « États de service » à droite, côte à côte sur toute la hauteur du contenu.
const bioPages=["bio","h-journal"].map(id=>data.blocs.find(b=>b.id===id));
assert.deepEqual(data.blocs.filter(b=>b.onglet==="historique").map(b=>b.id).sort(),["bio","h-journal"]);
assert.ok(bioPages[0].x+bioPages[0].w<=bioPages[1].x&&bioPages[0].y===bioPages[1].y&&bioPages[0].h===bioPages[1].h);
// Les sources de la fiche sont dans le jeu (Idan, 2026-12-27 : « Bible : 1 ») : prototype-web/fiche-complete/, rassemblées
// par scripts/build-fiche-complete.js ; le fichier lu par le jeu est à jour, et chaque bloc posé a son rendu.
assert.equal(read("data/reference/fiche-complete.json"),require("../scripts/build-fiche-complete.js").assembler(),
  "fiche-complete.json pas à jour : node scripts/build-fiche-complete.js");
for(const b of data.blocs) assert.ok(data.rendus[b.id],b.id);
// Le CSS des familles de blocs (fiche.json, familles) : écrit une fois, plus recopié dans les blocs de la famille.
{
  const src=path.join(ROOT,"prototype-web/fiche-complete"),fiche=JSON.parse(read("prototype-web/fiche-complete/fiche.json"));
  const regles=css=>{const out=[];let i=0,depth=0;const t=css.replace(/\/\*[\s\S]*?\*\//g,"");
    for(let j=0;j<t.length;j++){if(t[j]==="{")depth++;else if(t[j]==="}"&&--depth===0){out.push(t.slice(i,j+1).replace(/\s+/g," ").trim());i=j+1;}}
    return out;};
  assert.ok(fiche.familles.length>=7,"les familles de blocs");
  for(const f of fiche.familles){
    const commun=new Set(regles(fs.readFileSync(path.join(src,"familles",f.nom+".css"),"utf8")));
    assert.ok(commun.size>0&&f.blocs.length>1,f.nom);
    for(const id of f.blocs) for(const r of regles(fs.readFileSync(path.join(src,"rendus",id+".css"),"utf8")))
      assert.ok(!commun.has(r),f.nom+" : règle recopiée dans "+id+" : "+r.slice(0,60));
  }
}
const images=new Set();
for(const r of [...Object.values(data.rendus),{css:data.css_commun,html:""}]){
  // Une adresse dans le dessin lui-même (url(#…) : un dégradé, un masque SVG) n'est pas une image.
  for(const m of (r.css+r.html).matchAll(/(?:url\(\s*["']?|src=")([^"')]+)/g)) if(!/^(?:\{\{|data:|#)/.test(m[1])) images.add(m[1]);
}
for(const id of ["ev-liste","ev-graphe"]) assert.ok(data.rendus[id].css.includes("assets/fiche/evolution/registre.webp"));
assert.ok(images.has("assets/fiche/evolution/registre.webp"));
for(const nom of ["cuir","dorure","registre","aptitudes","conseils"])
  assert.ok(images.has("assets/fiche/competences/"+nom+".webp"),nom);
assert.ok(images.has("assets/fiche/camp/etabli.webp"));
// Les flèches du kit du grimoire (Idan, 2026-12-09) : ouvrir un sort, revenir, faire défiler.
for(const k of ["gauche","droite","haut","bas"]) assert.ok(images.has(`assets/kit/fleches/${k}.webp`));
// Au centre de la roue des écoles, le disque des sorts multi-écoles (Idan, 2026-12-08).
assert.ok(images.has("assets/fiche/magie/multi-ecoles-orbe.webp"));
// Le tiroir de l'onglet Magie a le parchemin de la page (Idan, 2026-12-07 : il « recouvrira le contenu en dessous »).
assert.ok(data.rendus["m-stats"].css.includes("assets/fiche/magie/folio.webp"));
// Sa barre dorée : celle du kit (Idan, 2026-12-07 : « On reprend de la barre dorée en PNG de notre kit »).
assert.ok(images.has("assets/kit/bordures/barre.webp"));
// Les icônes de l'onglet Magie (Idan, 2026-12-06 : sa maquette ; détourées de la maquette).
for(const k of ["puissance","mana","armure","intelligence","volonte","charisme"]) assert.ok(images.has(`assets/fiche/magie/${k}.webp`));
// Le cadre doré fin du kit autour des chiffres de l'onglet Bio (Idan, 2026-12-06 : « un cadre doré type png »).
assert.ok(images.has("assets/kit/cadres/cadre-fin.webp"));
// Le grimoire et le tiroir partagent les deux pages. La Vie a sa propre gravure.
for(const fond of ["ciel","folio","herbier"]) assert.ok(images.has("assets/fiche/magie/"+fond+".webp"));
assert.ok(!images.has("assets/creation/velours-brun.webp"));
assert.match(data.rendus["h-journal"].css,/\.bande::after\{[^}]*border-image:url\("assets\/kit\/cadres\/cadre-fin\.webp"\) 50 \/ 16px/);
for(const f of images) assert.ok(f.startsWith("assets/")&&fs.existsSync(path.join(ROOT,"prototype-web",f)),"image du jeu : "+f);
assert.deepEqual(Object.keys(data.images).sort(),["coeur_plein","coeur_vide","etoile_argent","etoile_bronze","etoile_or","etoile_vide"]);

// 2. Le gabarit (toile 3840 × 2160), le même que la bible (geoFiche) : la carte de 3100 × 1300 à 370 du haut, son débord
// de 60 (la place du cadre exporté, 3220 × 1420) ; le portrait carré de 747 dans la colonne de gauche ; l'avatar en pied
// (768 × 1376 à la hauteur de la carte) à droite.
const G=V.ficheGeometrie(data.gabarit);
assert.deepEqual(plain(G.vue),{x:310,y:310,w:3220,h:1420});
assert.deepEqual(plain(G.carte),{x:370,y:370,w:3100,h:1300});
assert.deepEqual([G.carre.x,G.carre.y,G.carre.w,G.carre.h],[394,394,747,747]);
assert.deepEqual([G.pied.x,G.pied.y,G.pied.w,G.pied.h],[2747,394,699,1252]);
assert.deepEqual(plain(G.zones.contenu),{x:1153,y:576,w:1582,h:1070});
assert.deepEqual(plain(G.zones.barre),{x:1153,y:394,w:1582,h:170,commun:true});
// Les bandes du cadre provisoire : colonne | contenu, contenu | avatar, première ligne | contenu.
assert.deepEqual(plain(G.separations),[{x:1141,y:394,w:12,h:1252},{x:2735,y:394,w:12,h:1252},{x:1153,y:564,w:1582,h:12}]);
// Les fonds passent sous la moitié des bandes qui les entourent.
assert.deepEqual(plain(G.fonds.contenu),{x:1147,y:570,w:1594,h:1088});
assert.deepEqual(V.ficheEchelle(1920,1080),{k:.5,x:0,y:0});
assert.deepEqual(V.ficheEchelle(2560,1080),{k:.5,x:320,y:0});
assert.deepEqual(V.ficheBlocsVisibles(data.blocs,"magie").map(b=>b.id).sort(),["etat","m-grimoire","m-roue","m-stats","nav","nom","t-tags","titre","v-discuter","v-onglets","volet-journal"]);

// 3. La magie d'« En bref » (Idan, 2026-11-29) : seulement les écoles connues, la plus forte au centre et plus grosse.
assert.deepEqual(plain(V.magieDe([],50)),{aucune:true,mode:"vide",cols:0,boite:0,rangees:[]});
const une=V.magieDe([{nom:"Télékinésie",niveau:105}],103);
assert.equal(une.mode,"une");
assert.equal(une.rangees[0].ecoles[0].score,208);
// Au score 300 (ou plus), la seule école prend toute la place ; au score 40 (ou moins), la taille de base.
assert.equal(V.magieDe([{nom:"Feu",niveau:200}],100).rangees[0].ecoles[0].taille,192);
assert.equal(V.magieDe([{nom:"Feu",niveau:10}],10).rangees[0].ecoles[0].taille,50);
const trois=V.magieDe([{nom:"Eau",niveau:30},{nom:"Vie",niveau:90},{nom:"Feu",niveau:50}],40);
assert.deepEqual(trois.rangees[0].ecoles.map(e=>e.nom),["Feu","Vie","Eau"],"la plus forte au centre");
assert.ok(trois.rangees[0].ecoles[1].taille>trois.rangees[0].ecoles[0].taille);
assert.equal(V.magieDe([1,2,3,4].map(i=>({nom:"E"+i,niveau:i*10})),50).mode,"liste");
const cinq=V.magieDe([1,2,3,4,5].map(i=>({nom:"E"+i,niveau:i*20})),60);
assert.equal(cinq.mode,"quinconce");
assert.deepEqual(cinq.rangees[0].ecoles.map(e=>e.pos),["c","hg","hd","bg","bd"]);
assert.equal(cinq.rangees[0].ecoles[0].nom,"E5");
assert.equal(V.magieDe([1,2,3,4,5,6,7].map(i=>({nom:"E"+i,niveau:i})),50).mode,"trois");

// 4. Les plaques des tags : deux lignes au plus, coupées au plus égal ; douze au plus, sinon « +N autres points forts ».
const mesure=t=>t.length*14;
assert.deepEqual(V.lignesTag("Roc",mesure),["Roc"]);
assert.deepEqual(V.lignesTag("Stagiaire de première ligne",mesure),["Stagiaire de","première ligne"]);
assert.deepEqual(V.lignesTag("Stagiaire de première ligne",null),["Stagiaire de première ligne"],"sans mesure, entier");
const tags=Array.from({length:14},(_,i)=>({nom:"Tag "+i,type:i%2?"cac":"magie"}));
const plaques=V.plaquesDe(tags,{mesure});
assert.equal(plaques.length,12);
assert.equal(plaques[11].nom,"+3 autres points forts");
assert.deepEqual(plaques[11].cache.map(t=>t.nom),["Tag 11","Tag 12","Tag 13"]);
assert.ok(plaques[11].dernier&&!plaques[10].dernier);
assert.equal(V.plaquesDe(tags.slice(0,12)).length,12);

// 5. « En bref » : les cas vides (Idan, 2026-11-29) — un set sans arme grisé, le premier set armé ouvert ; aucun objet ;
// aucun progrès sur une période.
const eb=V.enBrefDe({equipement:{sets:[{n:1,arme:"Mains nues",principale:null,secondaire:null},
  {n:2,arme:"Arc",principale:{nom:"Arc",tier:2,src:"assets/equipment/armes/arc-2.webp"},secondaire:null}],objets:[]},
  ecoles:[],pm:0,progres:{"7j":[],"30j":[{nom:"Force",de:10,a:12,delta:2}],"3m":[],"12m":[]}});
assert.deepEqual(eb.sets.map(s=>[s.vide,s.actif]),[[true,false],[false,true]]);
assert.equal(eb.sets[1].principale.cadre,"assets/equipment/frames/frame-2.webp");
assert.equal(eb.objets_aucun,true);
assert.deepEqual(eb.periodes.map(p=>[p.cle,p.actif,p.vide]),[["7j",false,true],["30j",true,false],["3m",false,true],["12m",false,true]]);
assert.equal(eb.periodes[1].lignes[0].delta_txt,"+2");
assert.equal(eb.magie.aucune,true);

// 6. La vue que reçoivent les rendus : étoiles et cœurs, onglet ouvert, Discuter grisé hors du camp, pictos du jeu.
const m={nom:"Lytha Voile-noir",prenom:"Lytha",peuple:"Elfe",culture:"Elfes noirs",ascendance:"Sang de fée",
  reputation:{etoiles:3,metal:"silver",niveau:"3 étoiles d'argent",phrase:"…"},affinite:{coeurs:7,phrase:"…"},salaire:1250,prime:40,
  etat:{label:"En mission",kind:"away"},tags:[{nom:"Roc",type:"autre"}],enbref:{}};
const onglets=data.onglets.filter(o=>o.barre!==false);
const vue=V.ficheVue(m,{onglets,actif:"magie",optiques:{"elfes-noirs":{s:.9,dy:2}}});
assert.deepEqual(vue.reputation.liste.map(e=>e.plein),[true,true,true,false,false]);
assert.equal(vue.reputation.metal_fr,"argent");
assert.equal(vue.affinite.liste.filter(c=>c.plein).length,7);
assert.equal(vue.au_camp,false);
assert.equal(V.ficheVue({...m,etat:{label:"Disponible",kind:"available"}}).au_camp,true);
// « de » élidé devant une voyelle (« Journal d’Aelindra », « Journal de Velkyn ») : de_prenom, pour les rendus.
assert.equal(V.ficheVue({...m,prenom:"Aelindra"}).de_prenom,"d’Aelindra");
// Une seule élision, celle du cœur (recruit-dialogue.js, de ; audit, Idan, 2026-12-27 : huit copies, cinq règles) : la
// fiche, les échanges, la compagnie, les missions la lisent.
{
  const RD=require("../game-core/recruit-dialogue.js");
  assert.deepEqual(["Krogar","Elrion","Halvard","Yaroslav","Œrn"].map(RD.de),["de Krogar","d’Elrion","d’Halvard","d’Yaroslav","d’Œrn"]);
  assert.equal(V.ficheVue({...m,prenom:"Halvard"}).de_prenom,"d’Halvard","la fiche lit la même règle");
  for(const f of [...fs.readdirSync(path.join(ROOT,"prototype-web")).filter(f=>f.endsWith(".js")).map(f=>"prototype-web/"+f),
    ...fs.readdirSync(path.join(ROOT,"game-core")).filter(f=>f.endsWith(".js")&&f!=="recruit-dialogue.js").map(f=>"game-core/"+f)])
    assert.doesNotMatch(read(f),/\?"d’":"de "/,f+" : pas de copie de l'élision");
}
assert.equal(V.ficheVue({...m,prenom:"Velkyn"}).de_prenom,"de Velkyn");
assert.deepEqual(vue.onglets.filter(o=>o.actif).map(o=>o.court),["Magie"]);
assert.deepEqual(vue.pictos.map(p=>p.src),["assets/pictos/peuple-elfe.webp","assets/pictos/culture-elfes-noirs.webp","assets/pictos/ascendance-sang-de-fee.webp"]);
assert.equal(vue.pictos[1].optique,"--picto-s:0.9;--picto-sy:1;--picto-dy:2%");
assert.equal(vue.salaire_txt,(1250).toLocaleString("fr-FR"));
const t=V.ficheTextes({absent:"{{prenom}} n'est pas au camp."},vue,(modele,v)=>modele.replace("{{prenom}}",v.prenom));
assert.equal(t.absent,"Lytha n'est pas au camp.");

// 7. Le jeu : Mustache (MIT, avec sa licence), la mise en forme puis la fiche, après la fiche au survol ; la fiche dans la
// fenêtre de la fiche classique ; ses données chargées avec les autres ; le cadre de la culture (Fiche_complete.png).
const index=read("prototype-web/index.html");
assert.match(index,/<script src="hover-card-ui\.js"><\/script>\s*<script src="vendor\/mustache\.min\.js"><\/script>\s*<script src="full-sheet-view\.js"><\/script>\s*<script src="full-sheet-ui\.js"><\/script>/);
assert.match(index,/<dialog id="character-dialog">[\s\S]*<div id="dialog-content" role="tabpanel"><\/div>[\s\S]*<div id="fiche-complete" class="fiche-complete"[^>]*autofocus><\/div>\s*<!--[\s\S]*?-->\s*<div id="sheet-talk"[\s\S]*?<\/dialog>/);
assert.match(read("prototype-web/vendor/mustache.LICENSE.txt"),/The MIT License/);
assert.match(read("prototype-web/reference-data.js"),/ficheComplete: "fiche-complete\.json"/);
assert.equal(JSON.parse(read("data/reference/culture-media.json")).fichiers.ficheComplete,"Fiche_complete.png");
const ui=read("prototype-web/full-sheet-ui.js");
// Sans le masque du cadre de la culture (cadre provisoire) : le contenu coupé au bord de la carte (Idan, 2026-12-20 : le
// tiroir Magie ouvert dépassait sous le cadre).
assert.match(ui,/const C=G\.carte,coupe=`clip-path:inset\(\$\{C\.y-V\.y\}px /);
assert.match(ui,/<div class="fc-sous-cadre" style="\$\{masque\?`-webkit-mask-image:url\('\$\{masque\}'\);mask-image:url\('\$\{masque\}'\)`:coupe\}">/);
assert.match(ui,/cultureMediaUrl\(c\.culture,"ficheComplete"\)/);
// Un cuir clair (les Grandes cités) : le nom en or et le titre à l'encre dans la première ligne, comme la fiche au survol.
assert.match(ui,/cuir_clair:\(ref\.cultureKits\?\.rows\|\|\[\]\)\.find\(r=>r\.culture===c\.culture\)\?\.fiche\?\.nom==="or"/);
assert.match(ui,/<div class="carte" data-zone="\$\{esc\(b\.zone\)\}"\$\{vue\.cuir_clair\?' data-cuir="clair"':""\}/);
assert.match(ui,/\.carte\[data-cuir=clair\]\[data-zone=barre\] \.nom\{background:linear-gradient\(180deg,#b98a2e 0%,#94681a 55%,#6f4b10 100%\)/);
assert.match(ui,/\.carte\[data-cuir=clair\]\[data-zone=barre\] \.titre\{background:none;[^}]*color:#2c1d0c;/);
// Le cuir de la première ligne : son style (url("…")) échappé dans l'attribut, sinon la texture disparaît.
assert.match(ui,/style="\$\{fichePlace\(r,V\)\}\$\{style\?";"\+esc\(style\):""\}"/);
assert.match(read("prototype-web/ui.js"),/if \(typeof renderFicheComplete === "function"\) renderFicheComplete\(c\);/);
assert.doesNotMatch(index,/apercu-ui\.js/);
const css=read("prototype-web/styles.css");
assert.doesNotMatch(css,/\.fc-pont--equipment/,"plus d'onglet pont : l'Équipement a ses blocs");
assert.doesNotMatch(data.rendus["e-silhouette"].html,/class="sil"/);
assert.match(data.rendus["e-silhouette"].css,/background:var\(--cuir-voile\),var\(--cuir-teinte\),#201409 url\("assets\/kit\/cuirs\/panneau-cuir-rouge\.webp"\)/);
assert.doesNotMatch(read("prototype-web/design/index.html"),/data-mode="cultures"|cultures-lab\.js/);
assert.ok(!fs.existsSync(path.join(ROOT,"prototype-web/design/api/reglages.php")),"plus d'enregistrement des réglages");

// 8. L'onglet Bio : les faits du jeu (full-sheet-ui.js, ficheBio) dans les rendus de la bible.
assert.match(ui,/roue_alignement:typeof renderAlignmentWheel==="function"/);
assert.match(ui,/\.\.\.ficheBio\(c\)/);
assert.match(ui,/historyHighlightPages\(c\)/);
assert.match(read("prototype-web/ui.js"),/function historyCounters\(c,\{day=null\}=\{\}\)/);
// Les flèches des faits marquants (pas de barre de défilement) ; une page trop pleine efface d'abord la gravure, puis
// rapetisse.
assert.match(ui,/const suite=bloc==="h-journal"&&a\("suite"\);/);
assert.match(ui,/FICHE\.choix\.faits=\(Number\(FICHE\.choix\.faits\)\|\|0\)\+\(suite\.classList\.contains\("suite--prec"\)\?-1:1\)/);
assert.match(ui,/function ficheSerre\(root\)/);
const Mustache=require(path.join(ROOT,"prototype-web/vendor/mustache.min.js"));
const peindre=(id,v)=>{
  const r=data.rendus[id],t={};
  for(const [k,val] of Object.entries(r.textes||{})) t[k]=Mustache.render(String(val),v,{},{escape:x=>String(x)});
  return Mustache.render(r.html,{...v,t});
};
// La V1 utilise les identifiants des onglets. Un capitaine ne peut pas ouvrir son propre contrat.
for(const capitaine of [true,false]){
  const liste=onglets.filter(o=>!capitaine||o.id!=="contrat");
  const v=V.ficheVue({...m,capitaine},{onglets:liste,actif:"profil"});
  const nav=peindre("v-onglets",v);
  assert.deepEqual([...nav.matchAll(/data-fiche="([^"]+)"/g)].map(x=>x[1]),liste.map(o=>o.id));
  assert.equal((nav.match(/aria-current="page"/g)||[]).length,1);
  assert.equal(peindre("b-bande",v).includes('data-fiche="contrat"'),!capitaine);
  const resume=["b-equipement","b-magie","b-progres"].map(id=>peindre(id,v)).join("");
  for(const id of ["equipement","monture","magie","evolution"]) assert.ok(resume.includes('data-fiche="'+id+'"'));
}
for(const [n,colonnes] of [[0,1],[1,1],[3,1],[4,2],[6,2],[7,3],[12,3],[14,3]]){
  const v=V.ficheVue({...m,tags:tags.slice(0,n)},{mesure}),h=peindre("t-tags",v);
  assert.equal(v.colonnes_tags,colonnes);
  assert.equal(v.tags.length,Math.min(12,n));
  if(n) assert.ok(h.includes("tags--"+colonnes));
  else assert.equal(h.trim(),"");
}
for(let n=0;n<=9;n++){
  const ecoles=Array.from({length:n},(_,i)=>({nom:"École "+i,niveau:i+1}));
  const liste=V.enBrefDe({ecoles,pm:50}).magie.rangees.flatMap(r=>r.ecoles);
  assert.equal(liste.length,n);
  assert.deepEqual(liste.filter(e=>e.dominante).map(e=>e.niveau),[1,2,3,5].includes(n)?[n]:[]);
}
{
  const enbref=V.enBrefDe({equipement:{sets:[{n:1},{n:2}]},progres:{"30j":[{nom:"Force",de:58,a:55,delta:-3}]}});
  assert.equal(eb.sans_armes,false);
  assert.equal(enbref.sans_armes,true);
  assert.match(peindre("b-equipement",{enbref}),/sets--vides/);
  assert.match(peindre("b-progres",{enbref}),/gain--baisse">-3</);
}
// Au survol d'un tag, sa note de l'atelier des tags dans une bulle (Idan, 2026-12-20 : « ni la mise en page, ni le texte ») ;
// sans note, pas de bulle.
{
  const p=V.plaquesDe([{nom:"Fer de lance",type:"cac",note:"Il est doué pour charger l'ennemi."},{nom:"Roc",type:"autre"}]);
  assert.deepEqual(p.map(x=>x.note),["Il est doué pour charger l'ennemi.",""]);
  const h=peindre("t-tags",{tags:p.map(x=>({...x,lignes:[x.nom]}))});
  assert.match(h,/<li class="tag tag--cac avec-note"><i class="barre"><\/i><span class="nom"><span>Fer de lance<\/span><\/span><span class="t-bulle"><b>Fer de lance<\/b>Il est doué pour charger l(?:'|&#39;)ennemi\.<\/span>/);
  assert.match(h,/<li class="tag tag--autre"><i class="barre"><\/i><span class="nom"><span>Roc<\/span><\/span><\/li>/);
  assert.doesNotMatch(h,/title="/,"plus de title du navigateur");
  assert.match(data.rendus["t-tags"].css,/\.tag\.avec-note:hover>\.t-bulle\{display:block\}/);
  assert.match(ui,/note:notes\.get\(t\.id\)\|\|""/);
}
const bioVue={...vue,culture:"Orcs noirs",prenom:"Dorg",de_prenom:V.ficheDe("Dorg"),alignement:"Neutre mauvais",roue_alignement:"<svg class=\"alignment-wheel\"></svg>",
  bio:{metier:"Commerçant",ascendance:"Enfant d’un troll",courte:"A appris la magie du feu.",rumeur:"",devise:"C’était presque maîtrisé.",gravure:""},
  histoire:{recrue:false,arrivee:"A rejoint la compagnie le",date:"1er Brumecendre",
    chiffres:[{n:"213",label:"Jours de service"},{n:"4",label:"Missions"},{n:"15",label:"Adversaires abattus"},{n:"2",label:"Missions terminées blessé"}],
    faits:[{jour:"Jour 163",date:"12 Soldehaut",texte:"Abat Grisk, le chef du camp.",marquant:true},{jour:"",date:"",texte:"Survit à une grave blessure.",marquant:false}],
    aucun_fait:false,pages:true,page:1,total:2,prec:false,suiv:true,journal:11,ouvert:false}};
const gauche=peindre("bio",bioVue);
assert.match(gauche,/<h2 class="metier" data-mesure>Commerçant<\/h2>/);
assert.match(gauche,/<p class="culture">Orcs noirs<\/p>\s*<p class="ascendance">Enfant d’un troll<\/p>/);
assert.match(gauche,/« C’était presque maîtrisé\. »/);
assert.doesNotMatch(gauche,/class="rumeur"|class="gravure/,"ni rumeur ni gravure : pas de ligne");
assert.match(peindre("bio",{...bioVue,bio:{...bioVue.bio,rumeur:"On raconte.",gravure:"assets/x.webp"}}),
  /<img class="gravure cede" src="assets(?:\/|&#x2F;)x\.webp" alt="">[\s\S]*Commerçant[\s\S]*<p class="rumeur">On raconte\.<\/p>/);
assert.match(gauche,/<svg class="alignment-wheel"><\/svg>[\s\S]*Neutre mauvais/);
assert.match(data.rendus.bio.css,/\.serre \.cede\{display:none\}/);
const droite=peindre("h-journal",bioVue);
assert.equal((droite.match(/<li><strong data-mesure>/g)||[]).length,4,"quatre chiffres");
assert.doesNotMatch(droite,/class="arrivee"/);
assert.match(droite,/<li class="fait fait--marquant"><span class="puce"><\/span><span class="quand"><b>Jour 163<\/b><i>12 Soldehaut<\/i><\/span><span class="quoi">Abat Grisk, le chef du camp\.<\/span><\/li>/);
assert.match(droite,/<li class="fait"><span class="puce"><\/span><span class="quand"><b><\/b><\/span>/,"même jour : la date n'est écrite qu'une fois");
assert.match(droite,/suite suite--prec suite--off/);
assert.match(droite,/suite suite--suiv"/);
assert.match(droite,/<button type="button" class="journal" aria-expanded="false">Journal complet \(11\)<\/button>/);
assert.match(data.rendus["h-journal"].css,/\.journal,\.fermer\{[^}]*cursor:pointer;pointer-events:auto/,"le bouton du journal est actif");
// Une recrue : sa ligne d'arrivée au lieu des chiffres ; sans fait marquant, ni titre ni chronique ; une seule page, pas de
// flèches.
const recrue=peindre("h-journal",{...bioVue,histoire:{...bioVue.histoire,recrue:true,faits:[],aucun_fait:true,vide:"Rien à raconter pour l’instant.",pages:false,journal:1}});
assert.match(recrue,/<p class="arrivee">A rejoint la compagnie le<strong>1er Brumecendre<\/strong><\/p>/);
assert.match(recrue,/Rien à raconter pour l’instant/);
assert.match(droite,/<span class="pages">1 \/ 2<\/span>/);
assert.doesNotMatch(recrue,/class="chiffres"|class="faits"|Faits marquants|class="suite/);
// Les gravures des sept métiers (Idan, 2026-12-05), déposées sur le site dans media/pictos/origines, sans accent.
const sheetCopy=JSON.parse(read("data/reference/character-sheet-copy.json"));
assert.equal(sheetCopy.origins.length,7);
for(const o of sheetCopy.origins) assert.match(o.gravure,/^media\/pictos\/origines\/[a-z-]+\.png$/,o.nom);
assert.equal(sheetCopy.origins.find(o=>o.nom==="Ouvrier").gravure,"media/pictos/origines/ouvrier.png");
assert.equal(sheetCopy.history.events.grave_wound,"Longue convalescence : {jours}.");
// Les flèches des faits marquants à droite de leur titre ; la roue garde ses quatre repères.
assert.match(data.rendus["h-journal"].html,/<div class="faits-tete"><h3 class="entete[^"]*">[\s\S]*?<\/h3>\{\{#histoire\.pages\}\}<span class="suites">/);
// Le livre illustré reste continu à la reliure et suit l'emprise du registre d’Évolution.
assert.deepEqual(bioPages.map(b=>[b.x,b.y,b.w,b.h]),[[8,124,678,940],[686,124,888,940]]);
for(const id of ["bio","h-journal"]){
  const css=data.rendus[id].css;
  assert.ok(css.includes("assets/fiche/historique/memoires.webp"));
  assert.match(css,/\.entete\{[^}]*font:700 36px\/1\.2 var\(--police-titre\)/);
}
assert.match(data.rendus["h-journal"].css,/background-position:-678px 0/);
assert.ok(data.rendus["h-journal"].css.includes("background:var(--cuir-voile),var(--cuir-teinte),var(--cuir-texture);background-blend-mode:var(--cuir-modes)"),"le cuir de la culture (culture-cuirs.js)");
assert.match(data.rendus.bio.css,/\.courte::first-letter/);
assert.match(data.rendus.bio.css,/\.gravure\{[^}]*object-fit:contain/);
assert.match(data.rendus.bio.css,/\.align-titre\{[^}]*var\(--police-titre\)/);
// Le nom de l'alignement un peu resserré (Idan, 2026-12-06) : « Chaotique » ne touche plus le filet de la reliure.
assert.match(data.rendus.bio.css,/\.align-nom\{[^}]*letter-spacing:-\.03em/);
assert.doesNotMatch(data.rendus.bio.css,/alignment-axis\{display:none/);
// Les libellés du registre : au singulier ou au pluriel, accordés (character-sheet-copy.json, history.register).
const register=JSON.parse(read("data/reference/character-sheet-copy.json")).history.register;
assert.deepEqual(register.counters.map(k=>k.key),["days","missions","knockouts","timesWounded"]);
assert.equal(register.counters[3].plusieurs,"Missions terminées {blessé|blessée}");
assert.match(register.joined,/\{date\}/);
assert.match(register.founded,/\{date\}/);

// 9. Le volet de droite (Idan, 2026-12-06 : « Je valide tout ») : il glisse sur l'avatar en pied, à la place du bouton
// Discuter (« l'un ou l'autre ») ; le journal complet s'y ouvre depuis l'onglet Bio, par pages, avec deux flèches ; un clic
// hors du volet ou Échap le ferment.
const volet=data.blocs.find(b=>b.id==="volet-journal");
assert.deepEqual([volet.zone,volet.x,volet.y,volet.w,volet.h],["pied",0,0,G.pied.w,G.pied.h]);
assert.match(ui,/\.filter\(b=>b\.id\.startsWith\("volet-"\)\?b\.id==="volet-"\+FICHE\.volet:!\(\(FICHE\.volet\|\|capitaine\)&&b\.id==="v-discuter"\)\)/);
// Sur la fiche du capitaine, pas de bouton Discuter (Idan, 2026-12-06 : « Le capitaine ne se parle pas à lui-même »).
assert.match(ui,/const capitaine=c\.id===game\.campaign\?\.company\?\.captainId;/);
assert.match(ui,/if\(bloc==="h-journal"&&a\("journal"\)\)\{ FICHE\.volet="journal";/);
assert.match(ui,/if\(FICHE\.volet&&!String\(bloc\|\|""\)\.startsWith\("volet-"\)\)\{ FICHE\.volet=null;/,"un clic hors du volet le ferme");
assert.match(ui,/addEventListener\("cancel"/);
const journalVue={...bioVue,journal_complet:{entrees:[{jour:"Jour 201",date:"3 Fanecendre",texte:"Obtient une augmentation."},
  {jour:"",date:"",texte:"Gagne une bagarre."}],n:16,pluriel:true,page:1,pages:2,plusieurs:true,prec:false,suiv:true,vide:false}};
const voletHtml=peindre("volet-journal",journalVue);
assert.match(voletHtml,/Journal de Dorg/);
assert.match(peindre("volet-journal",{...journalVue,de_prenom:V.ficheDe("Aelindra")}),/Journal d’Aelindra/);
assert.match(voletHtml,/16 entrées, du plus récent au plus ancien/);
assert.equal((voletHtml.match(/<li class="entree">/g)||[]).length,2);
assert.match(voletHtml,/<span class="quand sans-date"><b><\/b><\/span>/,"même jour : la date une seule fois");
assert.match(voletHtml,/suite suite--prec suite--off[\s\S]*<span class="pages">1 \/ 2<\/span>[\s\S]*suite suite--suiv"/);
assert.doesNotMatch(voletHtml,/class="fermer"/,"plus de croix : un clic hors du volet le ferme (Idan, 2026-12-27)");
const voletVide=peindre("volet-journal",{...bioVue,journal_complet:{entrees:[],n:0,pluriel:false,page:1,pages:1,plusieurs:false,vide:true}});
assert.match(voletVide,/<p class="vide">/);
assert.doesNotMatch(voletVide,/class="entrees"|class="pied"/);

// Vraies données d’affichage, avec une date commune à deux faits et une seconde page indépendante du volet.
{
  const FICHE={choix:{},volet:null};
  const game={referenceData:{characterSheetCopy:sheetCopy},campaign:{company:{captainId:2}}};
  const extrait=ui.slice(ui.indexOf("function ficheBio("),ui.indexOf("function ficheMagie("));
  const bio=new Function("game","FICHE","FICHE_JOURNAL_PAGE","isFemale","MercenairesRecruitDialogue",
    "campaignCalendarDate","historyHighlightPages","historyEntryText",extrait+"\nreturn ficheBio;")(
    game,FICHE,10,()=>true,require("../game-core/recruit-dialogue.js"),
    day=>({dayOfMonth:day,month:"Brumecendre",short:(day===1?"1er":day)+" Brumecendre"}),c=>c.pages,(_,e)=>e.text);
  const c={id:2,origin:"Commerçant",pages:[],history:{since:1,missions:0,log:[]}};
  const debut=bio(c);
  assert.equal(debut.bio.metier,"Commerçante");
  assert.equal(debut.bio.ascendance,"");
  assert.equal(debut.histoire.arrivee,"A pris la tête de la compagnie le");
  assert.equal(debut.histoire.date,"1er Brumecendre");
  assert.doesNotMatch(peindre("h-journal",debut),/Journal complet|Faits marquants/);
  assert.match(peindre("h-journal",debut),/erudit\.png/);
  c.id=3;
  c.history.missions=1;
  c.history.log=Array.from({length:12},(_,i)=>({day:i+1,text:i?"Fait "+i:""}));
  c.history.log[10].day=12;
  c.pages=[[{day:4,text:"Premier"},{day:8,text:"Second"},{day:8,text:"Troisième"}],[{day:1,text:"Autre"}]];
  const a=bio(c);
  assert.equal(a.histoire.journal,11);
  assert.equal(a.histoire.total,2);
  assert.deepEqual(a.histoire.faits.map(x=>[x.jour,x.marquant]),[["Jour 8",false],["",false],["Jour 4",true]]);
  assert.equal(a.journal_complet.entrees.length,10);
  assert.equal(a.journal_complet.entrees[0].texte,"Fait 11");
  assert.equal(a.journal_complet.entrees[1].jour,"");
  FICHE.choix.faits=1;
  FICHE.volet="journal";
  const b=bio(c);
  assert.equal(b.histoire.page,2);
  assert.equal(b.histoire.faits[0].marquant,false);
  assert.equal(b.journal_complet.page,1);
  assert.match(peindre("h-journal",b),/journal--ouvert" aria-expanded="true"/);
  FICHE.choix.journal=1;
  assert.deepEqual(bio(c).journal_complet.entrees.map(x=>x.texte),["Fait 1"]);
}

// 10. L'onglet Magie, la bande du haut (Idan, 2026-12-06 : ses capacités brutes ; « une bande en haut et ensuite deux
// colonnes pour la partie école et la partie sort »). Chaque valeur face à la compagnie, moyenne et médiane « en excluant
// ceux qui ont 1 du calcul » ; la jauge part de 0.
assert.deepEqual(data.blocs.filter(b=>b.onglet==="magie").map(b=>b.id).sort(),["m-grimoire","m-roue","m-stats"]);
const bande=data.blocs.find(b=>b.id==="m-stats");
// Le bloc couvre le contenu jusqu'en bas (« Le tiroir descend jusqu'en bas du parchemin ») ; fermé, la bande n'en prend
// que le haut (--haut-bande) et rien n'y capte la souris en dessous.
assert.deepEqual([bande.x,bande.w,bande.y+bande.h],[0,G.zones.contenu.w,G.zones.contenu.h]);
const hautBande=Number(data.rendus["m-stats"].css.match(/--haut-bande:(\d+)px/)[1]);
assert.ok(bande.y+hautBande<=G.zones.contenu.h/2,"fermée, la bande laisse la place aux deux colonnes");
assert.match(data.rendus["m-stats"].css,/:host\{z-index:3;pointer-events:none\}/);
assert.equal(V.ficheComparer(40,[1,1,1]),null,"sans membre au-dessus de 1, rien");
const cmp=V.ficheComparer(60,[1,1,30,40,60,90]);
assert.deepEqual([cmp.sur,cmp.min,cmp.max,cmp.moy,cmp.med,cmp.rang,cmp.premier],[4,30,90,55,50,2,false]);
assert.equal(cmp.pos_lui,Math.round(60/(90*1.05)*1000)/10,"de 0 à un peu plus que le plus fort");
assert.equal(V.ficheComparer(1,[1,30,40]).rang,null,"à 1, pas de rang");
assert.equal(V.ficheComparer(95,[95,30]).premier,true);
assert.equal(V.ficheMediane([3,1,2]),2);
assert.deepEqual(plain(V.ficheEntrave(0,0)),{entrave:0,reste:0,efface:0,libre:true,pct_efface:0,pct_reste:0});
assert.deepEqual(plain(V.ficheEntrave(70,40)),{entrave:70,reste:40,efface:30,libre:false,pct_efface:42.9,pct_reste:57.1});
const lourd=V.ficheEntrave(84,84);
assert.equal(lourd.pct_efface+lourd.pct_reste,100,"au-delà de 70 points, la barre ne déborde pas");
assert.match(ui,/volonte:\{\.\.\.vol,recharge_pct:nombre\(M\.rechargePercent\(u,bonus\)\)\}/);
assert.match(read("game-core/magic.js"),/function dailyRecharge\(unit,bonusPercent=0\)\{\s*return Math\.ceil\(manaMax\(unit\)\*rechargePercent\(unit,bonusPercent\)\/100-1e-9\);/);
const comp=cmp;
const magieVue={...vue,magie:{pm:{valeur:70,facteur:"1,4",compagnie:{...comp,rang:1,premier:true}},
  mana:{valeur:58,actuel:32,pct:55.2,recharge:17,jours:2,plein:false,un_jour:false,compagnie:comp},
  intelligence:{valeur:52,compagnie:comp},volonte:{valeur:36,recharge_pct:28,compagnie:comp},charisme:{valeur:48,compagnie:null},
  armure:{valeur:1,compagnie:null,...V.ficheEntrave(54,54)}}};
const magieHtml=peindre("m-stats",magieVue);
// La maquette d'Idan (2026-12-06) : en haut, Puissance magique, mana, armure ; un filet ; Intelligence, Volonté, Charisme.
assert.equal((magieHtml.match(/<div class="bloc bloc--/g)||[]).length,3,"trois blocs en haut");
assert.equal((magieHtml.match(/<div class="carac carac--/g)||[]).length,3,"trois caractéristiques mentales");
assert.match(magieHtml,/<strong class="val">32<small> \/ 58<\/small><\/strong>/);
assert.match(magieHtml,/Effets × 1,4\./);
assert.ok(magieHtml.includes("Mana · plein en 2 j.")&&magieHtml.includes("+17 &#x2F; jour au camp"));
assert.ok(magieHtml.includes('<p class="mots mots--rouge">−54 en réussite</p>'));
// Rien entre la valeur et son nom (Idan, 2026-12-07 : « Les filets à gauche de puissance magique ou magie en armure, c'est
// pas possible »).
assert.doesNotMatch(magieHtml,/class="trait"/);
// « Le bouton est au-dessus de la barre, aligné avec Intelligence - Volonté - Charisme » : au bout de leur rangée ; la barre
// dorée du kit dessous ;
// « Fais descendre le tiroir par une petite animation qui recouvrira le contenu en dessous » : la coulisse grandit
// jusqu'en bas du bloc, la barre en bas d'elle.
const magieCss=data.rendus["m-stats"].css;
assert.match(magieHtml,/<input type="checkbox" id="details" class="bascule">/);
assert.match(magieHtml,/<div class="mentales">(?:<div class="carac carac--\w+">[\s\S]*?<\/div>){3}<label class="poignee" for="details"><span class="p-ouvrir">Détails<\/span><span class="p-fermer">Fermer<\/span><\/label><\/div>/);
assert.match(magieHtml,/<div class="barre-or"><\/div>/);
assert.match(magieCss,/\.barre-or\{[^}]*height:15px;[^}]*border-image:url\("assets\/kit\/bordures\/barre\.webp"\) 0 31 fill \/ 0 8px round/);
assert.match(magieCss,/\.coulisse\{[^}]*height:0;[^}]*transition:height/);
// Le tiroir prolonge exactement les deux pages du grimoire.
for(const fond of ["ciel","folio"]) assert.ok(magieCss.includes("assets/fiche/magie/"+fond+".webp"));
assert.match(read("prototype-web/styles.css"),/\.fc-papier\{[^}]*papier-froisse\.webp"\) center\/320px,#eadcbc;\s*background-blend-mode:normal,multiply,normal\}/);
// Ouvert, la barre descend sous le cadre de la fiche (Idan, 2026-12-08) ; elle remonte à la fermeture.
assert.match(magieCss,/\.bascule:checked~\.coulisse\{visibility:visible;transition-delay:0s;height:calc\(100% - var\(--haut-bande\) \+ var\(--sous-cadre\)\)\}/);
assert.ok(Number(magieCss.match(/--sous-cadre:(\d+)px/)[1])>=data.gabarit.carte.bordure+15,"la barre (15 px) passe sous la bordure du cadre");
assert.equal(Number(magieCss.match(/--tiroir:(\d+)px/)[1]),G.zones.contenu.h-bande.y-hautBande,"le tiroir va jusqu'en bas du parchemin");
// « À gauche on situe » : la roue, lui, la moyenne et la médiane des autres, son rang à chaque sommet.
const roue=V.ficheRoue([{cle:"a",valeur:50,moy:40,med:45},{cle:"b",valeur:120,moy:1,med:1},{cle:"c",valeur:0,moy:null,med:3}]);
assert.equal(roue.anneaux.length,4);
assert.equal(roue.lui.split(" ").length,3);
assert.equal(roue.moy,"","sans la moyenne d'un axe, pas de polygone");
assert.deepEqual(roue.points[1],{x:Math.round((V.ROUE.cx+V.ROUE.r*Math.cos(Math.PI/6))*10)/10,y:Math.round((V.ROUE.cy+V.ROUE.r*Math.sin(Math.PI/6))*10)/10,cle:"b"},
  "au-delà de 100, au bord");
assert.deepEqual(roue.etiquettes.map(e=>e.cote),["haut","droite","gauche"]);
// Six axes classés à gauche, Magie en armure comprise (Idan, 2026-12-22 : « Remettre l'armure ») ; six caractéristiques et
// les conseils sur la page de droite.
assert.ok(ui.includes('const classement=axes.map(a=>({...a,nom:({pm:"Puissance",mana:"Mana"})[a.cle]||a.nom}));'));
assert.ok(magieCss.includes(".roue{position:absolute;inset:20px 30px 100px;"),"la roue remonte : Volonté au-dessus de la légende");
// Les faits et le journal gardent « : ; ! ? » sur la ligne de leur mot (« Sa mission la plus sanglante : 5 … », 2026-12-22).
assert.match(ui,/const ficheInsecable=t=>String\(t\|\|""\)\.replace\(\/ \(\[\?!:;»\]\)\/g,"\\u00a0\$1"\)/);
assert.ok(ui.includes("texte:ficheInsecable(f.text)")&&ui.includes("texte:ficheInsecable(typeof historyEntryText"));
// Le cadre repeint une fois le tiroir de Magie descendu ou remonté (Idan, 2026-12-22 : « le cadre devient flou », « Reste
// flou ») : Chrome le laissait en basse qualité.
assert.match(ui,/root\.querySelector\("\.coulisse"\)\?\.addEventListener\("transitionend",event=>\{\n\s*if\(event\.propertyName==="height"\) ficheRepeintCadre\(host\);/);
assert.match(read("prototype-web/styles.css"),/\.fc-repeint :is\(\.fc-cadre,\.fc-sous-cadre\)\{outline:1px solid transparent\}/);
assert.doesNotMatch(magieHtml,/id="avis"|class="k-encart"/,"aucun conseil, aucun bouton");
assert.ok(magieCss.includes(".coulisse{visibility:hidden;"));
assert.deepEqual([V.ROUE_RANGS.panneau,V.ROUE_RANGS.w],[664,600]);
const rangs=V.ficheRoue([{cle:"intelligence",nom:"Intelligence",valeur:75,moy:50,med:null,rang:2,sur:5,premier:false,
  premiers:[{rang:1,premier:true,nom:"Zorg",valeur:74},{rang:2,premier:false,nom:"Mira",valeur:61}]},
  {cle:"mana",nom:"Mana",valeur:0,moy:50,med:null,rang:null,sur:0,premiers:[]}],V.ROUE_RANGS);
const tiroir={roue:rangs,l:{
  pm:{cle:"pm",nom:"Puissance magique",progres:"+3",zero:false,baisse:false,objets:[{nom:"Amulette de puissance magique",
    src:"assets/equipment/amulettes/amulette-de-puissance-magique-3.webp",cadre:V.cadreTier(3),qualite:"De bonne facture",tier:"T3",valeur:"+8",
    effet:"+15 % de Puissance magique",malus:false}]},
  armure:{cle:"armure",nom:"Magie en armure",progres:"—",zero:true,baisse:false,objets:[{nom:"Cotte de mailles",src:"",cadre:V.cadreTier(1),qualite:"Usée",
    tier:"",valeur:"−30",effet:"Gêne ses sorts : −30 en réussite",malus:true}]}},
  conseils:{intendant:"Cruxor",de_intendant:V.ficheDe("Cruxor"),deux:true,armure:{retirer:{piece:"cotte de mailles",gain:30},qualite:{qualite:"Correcte",apres:25,avant:30},
    competence:{niveau:60}},point:{nom:"réserve de mana",cle:"mana",intendance:"Bague de mana",marchand:"Bâton court",entrainement:""}}};
const tiroirHtml=peindre("m-stats",{...magieVue,prenom:"Hargra",magie:{...magieVue.magie,tiroir}});
assert.ok(tiroirHtml.includes('<div class="situer"><div class="roue">'));
assert.match(tiroirHtml,/<polygon class="milieu" points="[\d., ]+"\/><polygon class="lui" points="[\d., ]+"\/>/);
assert.match(tiroirHtml,/<span class="e-nom">Intelligence<\/span><span class="e-rang">2<sup>e<\/sup><small>sur 5<\/small><\/span><span class="top3"><b>Intelligence<\/b><span>1<sup>er<\/sup> Zorg · 74<\/span><span>2<sup>e<\/sup> Mira · 61<\/span><\/span>/);
assert.match(tiroirHtml,/<span class="e-nom">Mana<\/span><\/div>/,"à 1 : pas classé, rien d'écrit, pas de survol");
// Les étiquettes du haut et du bas un peu plus loin de la roue (ecartV).
{
  const G=V.ROUE_RANGS,haut=rangs.etiquettes.find(e=>e.cote==="haut");
  assert.ok(G.ecartV>0);
  assert.equal(haut.top,Math.round((G.cy-G.r-G.ecart-G.ecartV)/G.h*1000)/10);
}
assert.ok(tiroirHtml.includes('<div class="legende"><b>Hargra</b><span>Milieu de la compagnie</span></div>'));
assert.ok(tiroirHtml.includes('<h4 class="titre">Caractéristiques</h4><div class="tableau"><div class="tete"><span>Effet</span><span class="col">30 jours</span><span class="col">Objets</span></div>'));
assert.match(tiroirHtml,/<span class="l-nom">Puissance magique<\/span><span class="l-role">Renforce ses sorts\.<\/span><\/div><\/div><span class="l-prog">\+3<\/span>/);
assert.match(tiroirHtml,/<span class="case"><img class="ic" src="assets(?:\/|&#x2F;)equipment(?:\/|&#x2F;)amulettes(?:\/|&#x2F;)amulette-de-puissance-magique-3\.webp" alt=""><img class="cadre" src="assets(?:\/|&#x2F;)equipment(?:\/|&#x2F;)frames(?:\/|&#x2F;)frame-3\.webp" alt=""><\/span><b class="o-val">\+8<\/b><span class="o-survol"><b>Amulette de puissance magique<\/b><span>De bonne facture<\/span><span class="o-effet">\+15 % de Puissance magique<\/span><\/span>/);
assert.match(tiroirHtml,/<span class="l-prog l-prog--zero">—<\/span>/);
assert.match(tiroirHtml,/<b class="o-val o-val--malus">−30<\/b>/);
assert.doesNotMatch(tiroirHtml,/l-nom">Intelligence/,"sans données, pas de ligne");
// « Conseils de » sur une ligne ; trop long, « Conseils » (ficheRaccourcit).
assert.match(tiroirHtml,/<div class="k-encart"><label for="avis" class="k-retour">.*?<section class="conseils page"><h4 class="k-titre raccourci"><span class="long">Conseils de Cruxor<\/span><span class="court">Conseils<\/span><\/h4>/);
assert.match(peindre("m-stats",{...magieVue,prenom:"Hargra",magie:{...magieVue.magie,tiroir:{...tiroir,conseils:{...tiroir.conseils,intendant:"Elrion",de_intendant:V.ficheDe("Elrion")}}}}),
  /<span class="long">Conseils d’Elrion<\/span>/);
// Une plaque de tag dont le nom déborde (Idan, 2026-12-08 : « si on a la place globalement, on agrandit le cadre ») :
// elle s'élargit tant que les rangées restent aussi nombreuses ; sinon son nom se resserre (80 % au plus) ; à chaque dessin.
assert.match(ui,/const large=Math\.ceil\(t\.offsetWidth\+d\+2\);\s*t\.style\.flex=`0 0 \$\{large\}px`;\s*t\.style\.maxWidth=large\+"px";\s*if\(rangees\(\)<=avant\) continue;/);
assert.match(ui,/for\(let k=\.96;deborde\(t\)>1&&k>=\.8;k-=\.04\) t\.style\.fontSize=/);
assert.match(ui,/ficheRaccourcit\(root\); ficheTagsPlace\(root\); \}\)/);
assert.match(ui,/function ficheRaccourcit\(root\)\{[\s\S]*?if\(el\.scrollWidth>el\.clientWidth\+1\) el\.classList\.add\("court"\);/);
assert.match(ui,/\.raccourci\{white-space:nowrap;overflow:hidden\}\.raccourci>\.court,\.raccourci\.court>\.long\{display:none\}/);
// Le bandeau suit la culture. Une ligne sur deux est teintée à 10 %.
assert.ok(tiroirHtml.includes('<label for="avis" class="appel raccourci">'));
assert.match(magieCss,/\.tete,\.ligne\{display:grid;grid-template-columns:\d+px \d+px minmax\(0,1fr\)/);
assert.match(magieCss,/\.ligne:nth-child\(2n\+3\)\{background:rgba\(93,68,41,\.1\)\}/);
assert.ok(magieCss.includes("background:var(--cuir-voile),var(--cuir-teinte),var(--cuir-texture);background-blend-mode:var(--cuir-modes)"),"le bandeau : la recette des cuirs de la culture");
assert.doesNotMatch(magieCss,/velours/);
assert.ok(magieCss.includes("assets/fiche/competences/dorure.webp"));
// Un objet qui retire (le malus d'un casque) : en rouge ; les objets pareils (six bagues) : une case, leur nombre, leur somme.
assert.match(ui,/cadre:FICHE_VIEW\.cadreTier\(item\.tier\),qualite:itemTier\(item\)\.nom\|\|"",tier:[^,]+,brut,effet,malus:brut<0\}\)/);
assert.match(ui,/const k=\[o\.nom,o\.tier,o\.qualite,o\.malus\]\.join\("\|"\)/);
assert.match(ui,/valeur:signe\(o\.brut\),plusieurs:o\.nombre>1,/);
// Beaucoup d'objets différents (Idan, 2026-12-08 : « 6 objets différents ! ») : à partir de 3, de petites cases, le total
// au bout ; ce que chacun apporte, au survol.
assert.match(ui,/return \{objets:liste,nombreux:liste\.length>2,total:somme\?signe\(somme\):"0",total_malus:somme<0\};/);
{
  const bague=t=>({nom:"Bague de mana",src:"",cadre:V.cadreTier(t),qualite:"",tier:"T"+t,valeur:"+"+(5*t),effet:"+"+(5*t)+" % de Réserve de mana",malus:false});
  const html=peindre("m-stats",{...magieVue,magie:{...magieVue.magie,tiroir:{...tiroir,l:{mana:{cle:"mana",nom:"Réserve de mana",progres:"—",zero:true,
    objets:[1,2,3,4].map(bague),nombreux:true,total:"+50",total_malus:false}}}}});
  assert.match(html,/<div class="l-objets l-objets--nombreux"><div class="o-cases">(?:<span class="objet"[\s\S]*?<\/span><\/span><\/span>){4}<\/div><b class="o-total">\+50<\/b><\/div>/);
  assert.match(html,/<span class="o-effet">\+15 · \+15 % de Réserve de mana<\/span>/,"au survol, ce qu'il apporte");
}
assert.match(magieCss,/\.ligne \.l-objets--nombreux \.o-cases \.case\{width:32px;height:32px\}/);
assert.match(magieCss,/\.l-objets--nombreux \.o-val\{display:none\}/);
// Les conseils trop pleins rapetissent pour tenir (.page : ficheSerre).
assert.ok(magieCss.includes("#avis:checked~.k-encart{display:flex")&&magieCss.includes("#avis:checked~.tableau"));
assert.match(magieCss,/\.conseils\{[^}]*flex:0 1 auto;min-height:0;overflow:hidden;/);
assert.match(peindre("m-stats",{...magieVue,magie:{...magieVue.magie,tiroir:{...tiroir,l:{mana:{cle:"mana",nom:"Réserve de mana",progres:"—",zero:true,
  objets:[{nom:"Bague de mana",src:"",cadre:V.cadreTier(2),qualite:"Correcte",tier:"T2",valeur:"+30",effet:"6 × +10 % de Réserve de mana",
  malus:false,nombre:6,plusieurs:true}]}}}}}),/<img class="cadre" src="[^"]+" alt=""><span class="o-nombre">×6<\/span><\/span><b class="o-val">\+30<\/b>/);
assert.match(tiroirHtml,/<p>Sans cotte de mailles : <b class="gain">\+30 en réussite<\/b>, protection réduite\.<\/p><p>Correcte : −25 au lieu de −30\.<\/p><p>À 60 en Magie en armure, la gêne disparaît\.<\/p>/);
assert.match(tiroirHtml,/Point faible : réserve de mana<\/h5><dl class="k-liste"><dt>Intendance<\/dt><dd>Bague de mana<\/dd><dt>Marchand<\/dt><dd>Bâton court<\/dd><\/dl>/);
assert.doesNotMatch(peindre("m-stats",{...magieVue,magie:{...magieVue.magie,tiroir:{...tiroir,conseils:null}}}),/class="conseils/);
// Les règles des conseils (full-sheet-ui.js) : pas d'intendant ou aucun sort connu, rien ; le point faible sous le milieu de la
// compagnie ; les objets lus dans les tables (un nouvel objet y entre tout seul), au stock ou chez le marchand du jour ; la
// salle construite (trainingRooms) ; le tier du moteur.
assert.match(ui,/if\(!intendant\|\|!\(Array\.isArray\(c\.spells\)&&c\.spells\.length\)\) return null;/);
assert.match(ui,/const faible=axes\.filter\(a=>a\.faible!=null&&a\.faible>\.5\)/);
assert.match(ui,/for\(const key of \["boots","belts","amulets","capes","gloves","pants","rings","helmets"\]\)/);
assert.match(ui,/rules\.trainingRooms\(state\)\.filter\(r=>r\.trains===nom&&rules\.roomAllows\(r,c\)\)/,"la salle construite où il peut aller (ficheSallesPour)");
assert.match(ui,/itemTier\(\{\.\.\.p\.item,tier:t\+1\}\)/,"le tier au-dessus, par son nom");
// Les entraves pièce par pièce (magic.js) : leur somme est l'entrave.
assert.match(read("game-core/magic.js"),/function gearPenalty\(unit\)\{\s*return gearPenaltyLines\(unit\)\.reduce\(\(total,line\)=>total\+line\.value,0\);/);
// La case garde son choix quand la fiche se redessine, et d'un mercenaire à l'autre (FICHE.cases).
assert.match(ui,/for\(const c of root\.querySelectorAll\("input\[type=checkbox\]"\)\) c\.checked=Boolean\(FICHE\.cases\[b\.id\+"\/"\+c\.id\]\);/);
assert.doesNotMatch(magieHtml,/\{\{|\}\}/);

// La roue des écoles (premier jet, Idan, 2026-12-08 : « On met les icônes des écoles de magie. On grise celles dont il
// ne connaît aucun sort ») : chaque école à sa place sur le cercle, l'étoile des oppositions (une fois par paire).
{
  const rows=JSON.parse(read("data/reference/skills.json")).rows.filter(r=>r.domaine==="Magie"&&r.niveau==="Catégorie");
  // Puis (« se servir des triangles qui partent de l'icône vers le centre pour faire une jauge », « les lignes d'opposition
  // étaient mieux », « Fais partir le début de la jauge d'un peu plus loin : ça formera une sorte de losange ») : l'étoile
  // des oppositions ; chaque losange, du sommet aux deux premiers croisements et au suivant sur son axe, rempli depuis le bas
  // jusqu'à la maîtrise ; la moyenne des autres (dans la bulle) ; sans autres au-dessus de 1, « — » ; au centre, le disque.
  const names=rows.map(r=>r.nom),opp=new Map(rows.map(r=>[r.nom,String(r.ecoles_opposees).split(",").map(x=>x.trim())]));
  const cycle=[names[0]];
  while(cycle.length<9) cycle.push(opp.get(cycle[cycle.length-1]).find(x=>!cycle.includes(x)));
  const ordre=new Array(9);cycle.forEach((nom,k)=>{ordre[(k*4)%9]=nom;});
  const ecoles=ordre.map(nom=>({nom,cle:V.ficheSlug(nom),src:"",valeur:nom==="Feu"?80:10,connue:nom!=="Feu",moyenne:nom==="Eau"?null:40,
    choisie:nom==="Vie",opposees:opp.get(nom)}));
  const roueEc=V.ficheEcoles(ecoles,V.ROUE_ECOLES);
  const G=V.ROUE_ECOLES,pts=s=>s.split(" ").map(p=>p.split(",").map(Number)),dist=([x,y])=>Math.hypot(x-G.cx,y-G.cy);
  assert.equal(roueEc.ecoles.length,9);
  assert.equal(roueEc.liens.length,9,"neuf paires d'opposées");
  assert.equal(roueEc.ecoles[0].left,50,"la première en haut");
  assert.deepEqual([roueEc.centre,roueEc.multi_choisi],[{left:50,top:Math.round(G.cy/G.h*1000)/10},false]);
  const feu=roueEc.ecoles.find(e=>e.nom==="Feu"),eau=roueEc.ecoles.find(e=>e.nom==="Eau");
  const [bas,cote1,sommet,cote2]=pts(feu.losange);
  assert.ok(Math.abs(dist(sommet)-G.r)<.2,"le losange part de l'école");
  assert.ok(Math.abs(dist(cote1)-dist(cote2))<.2&&dist(bas)<dist(cote1),"ses côtés aux premiers croisements, son bas plus près du centre");
  const L=Math.hypot(sommet[0]-bas[0],sommet[1]-bas[1]),u=[(sommet[0]-bas[0])/L,(sommet[1]-bas[1])/L];
  const niveau=p=>((p[0]-bas[0])*u[0]+(p[1]-bas[1])*u[1])/L;
  assert.ok(Math.abs(Math.max(...pts(feu.jauge).map(niveau))-.8)<.002,"80 : rempli aux 4/5 depuis le bas");
  // La moyenne coupe chaque branche à la bonne hauteur. Aucun repère sans autre mage.
  assert.equal(eau.repere,null);
  for(const [x,y] of [[feu.repere.x1,feu.repere.y1],[feu.repere.x2,feu.repere.y2]]) assert.ok(Math.abs(niveau([x,y])-.4)<.002);
  assert.deepEqual([feu.connue,feu.moyenne_txt,eau.moyenne_txt,"moy" in feu,"degrade" in feu],[false,"40","—",false,false]);
  assert.equal(V.ficheEcoles(ecoles.map(e=>({...e,choisie:false}))).multi_choisi,true,"aucune école choisie : le disque");
  assert.match(ui,/connue:connues\.has\(nom\),moyenne:moyenne\(nom\)/);
  assert.match(ui,/const v=autres\.map\(m=>Number\(sheetEquippedValue\(m,nom\)\)\|\|0\)\.filter\(x=>x>1\);/);
  // Par défaut, l'école où il connaît le plus de sorts (la meilleure maîtrise à égalité) ; une jauge se clique (data-coche).
  assert.match(ui,/filter\(e=>e\.connue&&e\.sorts\)\.sort\(\(a,b\)=>b\.sorts-a\.sorts\|\|b\.valeur-a\.valeur\)\[0\]/);
  assert.match(ui,/const cible=event\.target\?\.closest\?\.\("\[data-coche\]"\),input=cible\?root\.getElementById\(cible\.dataset\.coche\):null;/);
  // Le disque des sorts multi-écoles (l'image d'Idan) ; un dégradé SVG (url(#…)) n'est pas une image pour l'export.
  // Au centre, le disque (le nœud, essayé avant, retiré) ; l'aura de chaque école (Idan, 2026-12-08 : auras-magiques.zip).
  const auras=["eau","feu","foudre","illusion","invocation","necromancie","telekinesie","transmutation","vie"];
  assert.ok(!fs.existsSync(path.join(ROOT,"prototype-web/assets/fiche/magie/multi-ecoles.webp")));
  for(const f of ["multi-ecoles-orbe",...auras.flatMap(e=>["aura-"+e,"branche-"+e])]) assert.ok(fs.existsSync(path.join(ROOT,`prototype-web/assets/fiche/magie/${f}.webp`)));
  // Une adresse faite par le rendu (une image par école) : les images de la roue, dans le jeu.
  assert.match(data.rendus["m-roue"].html,/assets\/fiche\/magie\/(?:aura|branche)-\{\{/);
  // La branche posée sur le losange (sa pointe au sommet, son bas au bas), effacée en dégradé autour de la maîtrise.
  {
    const m=feu.branche.match(/[-\d.]+/g).map(Number),ap=(x,y)=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];
    const proche=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<.5;
    assert.ok(proche(ap(V.BRANCHE.w/2,0),sommet)&&proche(ap(V.BRANCHE.w/2,V.BRANCHE.h),bas),"la pointe au sommet, le bas au bas");
    assert.deepEqual([feu.fondu.plein,feu.fondu.vide],[.8-V.BRANCHE.fondu,.8+V.BRANCHE.fondu].map(v=>Math.round(v*1e4)/1e4));
  }
  assert.deepEqual(roueEc.ecoles.map(e=>e.cle).sort(),auras,"une aura par école");
  assert.equal(roueEc.ecoles[0].axe,-90,"la première, vers le haut");
  // Sa bulle s'ouvre vers l'intérieur de la roue (Idan, 2026-12-20 : celle de Vie était coupée à gauche) : le côté de chaque
  // icône (cote), et une classe par côté dans le rendu.
  assert.deepEqual(roueEc.ecoles.map(e=>e.cote),["milieu","droite","droite","droite","droite","gauche","gauche","gauche","gauche"]);
  // Une icône du haut ouvre sa bulle vers le bas (Idan, 2026-12-20 : la bulle de l'Eau passait sous la bande).
  assert.deepEqual(roueEc.ecoles.map(e=>e.moitie),["haut","haut","haut","bas","bas","bas","bas","haut","haut"]);
  assert.match(data.rendus["m-roue"].css,/\.moitie--haut \.ec-bulle\{bottom:auto;top:48px\}/);
  assert.match(data.rendus["m-roue"].html,/class="ec ec--\{\{cle\}\} ec--\{\{cote\}\} moitie--\{\{moitie\}\}/);
  // La roue du tiroir Magie (le top 3 au survol) : devant les étiquettes voisines, vers le centre (Idan, 2026-12-20 : celui
  // de la Puissance magique passait sous la Réserve de mana et sortait du cadre noir).
  assert.match(data.rendus["m-stats"].html,/class="repere repere--\{\{cote\}\} moitie--\{\{moitie\}\}"/);
  assert.match(data.rendus["m-stats"].css,/\.repere:hover,\.repere:focus\{z-index:5\}/);
  assert.match(data.rendus["m-stats"].css,/\.repere--droite \.top3\{left:auto;right:0;transform:none\}/);
  assert.match(data.rendus["m-stats"].css,/\.moitie--bas \.top3\{top:auto;bottom:100%;margin:0 0 6px\}/);
  // Les bulles passent devant le cadre (Idan, 2026-12-20 : « L'infobulle devrait passer devant le cadre ») : une bulle
  // ouverte est recopiée avec ses styles calculés dans un calque au-dessus du cadre ; chaque bulle des rendus y est listée.
  assert.match(ui,/const FICHE_BULLES="\.t-bulle,\.autres,\.e-autres,\.ec-bulle,\.top3,\.o-survol";/);
  for(const [id,sel] of [["t-tags","t-bulle"],["t-tags","autres"],["k-liste","e-autres"],["m-roue","ec-bulle"],["m-stats","top3"],["m-stats","o-survol"]])
    assert.ok(data.rendus[id].html.includes(`class="${sel}`),`${id} : ${sel}`);
  assert.match(ui,/for\(const type of \["mouseover","mouseout","focusin","focusout"\]\) root\.addEventListener\(type,\(\)=>fichePorteBullesBientot\(box\)\);/);
  assert.match(ui,/portail\.className="fc-portail";/);
  assert.match(ui,/dst\[i\]\.style\.cssText=t\+"pointer-events:none;";/,"la souris passe à travers la copie");
  assert.match(read("prototype-web/styles.css"),/\.fc-portail\{position:absolute;inset:0;pointer-events:none\}/);
  // L'aura de l'école choisie : du centre de l'étoile un peu au-delà des icônes. L'icône du haut, grossie, reste dans le bloc.
  assert.ok(G.aura>0);
  {
    const R=G.r+G.icone+G.aura;
    assert.deepEqual(roueEc.aura,{cx:G.cx,cy:G.cy,r:R,x:G.cx-R,y:G.cy-R,d:2*R},"son cercle, et le carré d'une image d'aura");
  }
  assert.ok(G.cy-(G.r+G.icone)-40*1.3>=0&&G.cy+Math.sin(Math.PI*7/18)*(G.r+G.icone)+40*1.3<=G.h);
  // Le cœur (Idan, 2026-12-08 : un métal clair dans les parties vides autour du disque) : entre les losanges, leurs bas et
  // les coins qu'ils partagent, en alternance autour du centre ; le carré de son image autour du centre.
  {
    const c=pts(roueEc.coeur.points),rayons=c.map(dist);
    assert.equal(c.length,18);
    assert.ok(rayons.every((v,i)=>Math.abs(v-(i%2?Math.max(...rayons):Math.min(...rayons)))<.2)||rayons.every((v,i)=>Math.abs(v-(i%2?Math.min(...rayons):Math.max(...rayons)))<.2),"bas et coins en alternance");
    assert.ok(Math.abs(Math.min(...rayons)-dist(bas))<.2&&Math.abs(Math.max(...rayons)-dist(cote1))<.2,"les bas des losanges et leurs coins");
    const R=Math.max(...rayons);
    assert.ok(Math.abs(roueEc.coeur.x-(G.cx-R))<.11&&Math.abs(roueEc.coeur.y-(G.cy-R))<.11&&Math.abs(roueEc.coeur.d-2*R)<.11);
  }
  assert.ok(fs.existsSync(path.join(ROOT,"prototype-web/assets/fiche/magie/coeur-metal.webp")));
  assert.match(data.rendus["m-roue"].html+data.rendus["m-roue"].css,/assets\/fiche\/magie\/coeur-metal\.webp/);
  assert.equal(V.ficheEcoles([]),null);
  // Le rendu de la bible (validé par Idan le 2026-12-08) : à gauche sous la bande, sous le tiroir ; une radio par école
  // connue et le disque ; l'école choisie cochée ; les jauges, le métal du cœur, les auras et le disque avec les images du
  // jeu ; la moyenne dans la bulle et sur la branche ; une école sans sort, pâle et sans radio.
  const roueBloc=data.blocs.find(b=>b.id==="m-roue");
  assert.deepEqual([roueBloc.onglet,roueBloc.zone,roueBloc.w,roueBloc.h],["magie","contenu",G.w,G.h]);
  assert.ok(roueBloc.y>=bande.y+hautBande,"sous la bande");
  assert.match(data.rendus["m-roue"].css,/:host\{z-index:1\}/);
  const roueHtml=peindre("m-roue",{...magieVue,magie:{...magieVue.magie,ecoles:roueEc}});
  assert.equal((roueHtml.match(/<line class="moy"/g)||[]).length,8);
  assert.equal((roueHtml.match(/class="ec-choix"/g)||[]).length,9,"huit écoles connues et le disque");
  assert.doesNotMatch(roueHtml,/id="ec-feu"/,"le Feu, sans sort : pas de radio");
  assert.match(roueHtml,/id="ec-vie" class="ec-choix" checked>/);
  assert.match(roueHtml,/class="part part--feu part--inconnue"/);
  assert.match(roueHtml,/href="assets\/fiche\/magie\/coeur-metal\.webp"[^>]*clip-path="url\(#coeur-clip\)"/);
  assert.match(roueHtml,/href="assets\/fiche\/magie\/branche-feu\.webp"/);
  assert.match(roueHtml,/href="assets\/fiche\/magie\/aura-vie\.webp"/);
  assert.match(roueHtml,/src="assets\/fiche\/magie\/multi-ecoles-orbe\.webp" alt="Sorts multi-écoles"/);
  assert.match(roueHtml,/Moyenne des autres : 40/);
  assert.match(roueHtml,/class="ec ec--vie ec--gauche moitie--haut"/);
  assert.match(data.rendus["m-roue"].css,/\.ec--gauche \.ec-bulle\{left:-40px;transform:none\}/);
  assert.match(data.rendus["m-roue"].css,/\.ec--droite \.ec-bulle\{left:auto;right:-40px;transform:none\}/);
}
// Le grimoire (Idan, 2026-12-08 : « un grimoire par école… qui s'affiche au clic. Par défaut l'école avec le plus de
// sorts » ; « Une première ligne avec École de… ») : le titre de chaque école (doc 12) ; ses sorts dans l'ordre du
// catalogue, leur coût en mana pour lui, leur niveau ; sa place dans la compagnie comme la bande. L'école cochée dans la
// roue se lit sur tous les blocs (data-ecole), le grimoire la suit.
assert.deepEqual(["Feu","Eau","Vie","Illusion","Invocation","Nécromancie"].map(V.ficheEcoleDe),
  ["École du Feu","École de l’Eau","École de la Vie","École de l’Illusion","École de l’Invocation","École de la Nécromancie"]);
assert.match(ui,/vue\.grimoires=ficheGrimoires\(c,\{M,u,equipe\}\);/);
// Le type d'un sort (Idan, 2026-12-08 : « type de sort : Dégâts, Soin, Invocation… » ; « je veux qu'on ait qu'une seule
// source de vérité ») : ses rôles au combat, ceux que lit l'intendant (doc 20), tous ; chaque sort en a un. « Renforcement
// -> C'est soutien » ; « Passe bond en contrôle du terrain. Il faut limiter le nombre de catégories » ; « Doubles :
// Protection » ; « Invocation, c'est forcément deux catégories en fonction de ce que fait l'invocation ». Sans le cadre
// de l'école (« on retire le cadre »).
{
  const sorts=JSON.parse(read("data/reference/spells.json")).rows,de=nom=>V.ficheTypesSort(sorts.find(r=>r.nom===nom));
  assert.deepEqual([de("Boule de feu"),de("Soin rapide"),de("Écrasement"),de("Invocation de loups"),de("Corbeau")],
    [["Dégâts"],["Soin"],["Dégâts","Entrave"],["Invocation","Dégâts"],["Invocation","Éclaireur"]]);
  assert.deepEqual(["Célérité","Drain de vie","Pacte de sang","Bond","Création de double"].map(de),
    [["Soutien"],["Soutien"],["Soutien"],["Contrôle du terrain"],["Protection"]]);
  assert.deepEqual(Object.values(V.TYPES_SORT).length,9,"neuf catégories");
  assert.ok(sorts.every(r=>V.ficheTypesSort(r).length),"chaque sort a un type");
  assert.ok(sorts.filter(r=>r.effet==="invocation").every(r=>de(r.nom)[0]==="Invocation"&&de(r.nom).length>=2),"une invocation : Invocation et ce qu'elle fait");
  assert.ok(sorts.every(r=>r.tags.filter(t=>t.split("/").length===2).every(t=>V.TYPES_SORT[t.slice(5)])),"chaque rôle a son nom");
}
assert.match(ui,/icone:row\.icone\?"assets\/"\+row\.icone:"",types:FICHE_VIEW\.ficheTypesSort\(row\),/);
assert.match(ui,/sort\(\(a,b\)=>rows\.indexOf\(a\.row\)-rows\.indexOf\(b\.row\)\)/);
assert.match(ui,/mana:Math\.round\(Number\(M\.manaCost\(u,row\.code\)\)\|\|0\),niveau:Math\.floor\(niveauDe\(sp\)\),/);
// La carte d'un sort (Idan, 2026-12-08 : « Grande image de l'icône du sort ; Barre d'xp du sort ; … sa portée et ses dégâts
// calculés pour le mercenaire ; Ils maîtrisent également ce sort ») : la grande image ; le niveau et l'XP vers le suivant
// (la courbe des sorts) ; ses chiffres comme l'infobulle du grimoire ; les autres qui le connaissent, du plus haut niveau.
assert.match(ui,/grande:row\.illustration\?"assets\/"\+row\.illustration:""/);
assert.match(ui,/const bas=P\.xpForLevel\(lvl\),haut=P\.xpForLevel\(lvl\+1\)/);
// La description avec ses valeurs pour lui (Idan, 2026-12-08 : « Invoque 1D6 loups en rouge… une variable qu'on fixe à
// l'instant où on regarde la fiche ») ; dessous, les chiffres qu'elle ne cite pas.
assert.match(ui,/const chiffres=typeof spellFigures==="function"\?spellFigures\(c,row\)\.filter\(l=>!used\.has\(l\.cle\)\):\[\];/);
{
  const code=read("prototype-web/ui.js"),bout=code.slice(code.indexOf("const SPELL_EFFECT_LABELS"),code.indexOf("// Grimoire : mercenary.spells"));
  const figures=[{cle:"mana",label:"Mana",value:"21",texte:"21"},{cle:"portee",label:"Portée",value:"1 case",texte:"1 case"}];
  const magie={range:()=>1,duration:()=>0,zoneRadius:()=>0,zoneLength:()=>0,dice:()=>({count:0}),manaCost:()=>21,castChance:()=>({p:59}),
    bonus:()=>0,mastery:()=>61,effectRange:()=>({min:0,max:0})};
  const {spellText}=new Function("esc","magicRules",bout+"\nreturn {spellText};")(x=>String(x),()=>magie);
  const loups={code:"summon_wolves",effet:"invocation",invocation_nb_des:1,invocation_de:6,invocation_pas_maitrise:50,
    description:"Invoque {nombre} loups à {portee} {inconnu}."};
  const t=spellText({},loups);
  assert.deepEqual(t.parts,[{t:"Invoque "},{v:"1D6+1",cle:"nombre"},{t:" loups à "},{v:"1 case",cle:"portee"},{t:" {inconnu}."}]);
  assert.deepEqual([...t.used].sort(),["nombre","portee"]);
  assert.equal(figures.length,2);
}
// Un manuel (chez un marchand, à l'Intendance) : la description de son sort avec ses valeurs de départ, à maîtrise 0
// (Idan, 2026-12-21 : « {portee}, {duree} » s'affichaient tels quels sur la carte du manuel).
{
  const code=read("prototype-web/ui.js"),bout=code.slice(code.indexOf("const SPELL_EFFECT_LABELS"),code.indexOf("// Grimoire : mercenary.spells"));
  const source=read("prototype-web/reference-data.js");
  const liste=source.slice(source.indexOf("REFERENCE_FILES"),source.indexOf("};",source.indexOf("REFERENCE_FILES")));
  const ref=Object.fromEntries([...liste.matchAll(/^\s*(\w+):\s*"([\w.-]+\.json)"/gm)].map(x=>[x[1],JSON.parse(read("data/reference/"+x[2]))]));
  const {createCombatEngine}=require("../game-core/combat-engine.js"),{createMagicRules}=require("../game-core/magic.js");
  const magie=createMagicRules({reference:ref,combat:createCombatEngine(ref)});
  const {spellTextBase}=new Function("esc","magicRules",bout+"\nreturn {spellTextBase};")(x=>String(x),()=>magie);
  for(const row of ref.spells.rows) assert.doesNotMatch(spellTextBase(row),/[{}]|NaN|undefined/,row.code);
  assert.match(code,/\$\{item\.description\?`<p class="item-card-flavor">\$\{esc\(manualDescription\(item\)\)\}<\/p>`:""\}/);
}
assert.match(ui,/\.filter\(x=>x\.sp\)\.sort\(\(a,b\)=>niveauDe\(b\.sp\)-niveauDe\(a\.sp\)\)/);
// Plus de six qui le connaissent : leurs portraits se resserrent (Idan, 2026-12-08 : pas de barre de défilement).
{
  // Les 90 sorts du catalogue passent par les mêmes valeurs que la fiche de combat.
  const spells=JSON.parse(read("data/reference/spells.json")),reference={spells,ficheComplete:data,formulaConstants:JSON.parse(read("data/reference/formula-constants.json"))};
  const ecoles=[...new Set(spells.rows.map(s=>s.ecole))];
  const combat={statWithGear:()=>84,armorTemplate:()=>null,weaponTemplate:()=>null,armorItem:()=>null,itemBySlot:()=>null,heldShieldItem:()=>null};
  const M=require("../game-core/magic.js").createMagicRules({reference,combat});
  const jeu={game:{referenceData:reference},FICHE_VIEW:V,document:{readyState:"loading",addEventListener(){}},
    magicRules:()=>M,magicSchools:()=>ecoles,magicWheelOrder:x=>x,sheetEquippedValue:()=>84};
  const moteur=read("prototype-web/ui.js");
  require("node:vm").runInNewContext(moteur.slice(moteur.indexOf("const SPELL_EFFECT_LABELS"),moteur.indexOf("function spellTip("))+"\n"+ui,jeu);
  const c={id:1,spells:spells.rows.map(s=>({code:s.code,mastery:1}))},u={character:c};
  const grim=jeu.ficheGrimoires(c,{M,u,equipe:[c]});
  const sorts=grim.ecoles.flatMap(e=>e.sorts);
  assert.equal(sorts.length,spells.rows.length);
  for(const s of sorts){
    assert.equal(s.mana,M.manaCost(u,s.code));
    assert.doesNotMatch(s.resultat+s.texte.map(p=>p.t||p.v).join(""),/\{[a-z_]+\}/,s.nom);
  }
  for(const code of ["fireball","deep_heal"]){
    const s=sorts.find(x=>x.code===code),effet=M.effectRange(u,code);
    assert.ok(s.resultat.startsWith(effet.min+" à "+effet.max+" "));
    assert.ok(!s.chiffres.some(l=>l.cle==="effet")&&s.chiffres.some(l=>l.cle==="portee"));
  }
  assert.equal(jeu.ficheGrimoires({id:1,spells:[]},{M,u,equipe:[]}).ecoles.length,0);
}

// Les autres mages sont tous disponibles, triés par niveau et paginés côté rendu.
assert.ok(ui.includes("autres:autresDe(row.code)"));
assert.match(ui,/compagnie:FICHE_VIEW\.ficheComparer\(valeur,equipe\.map\(m=>sheetEquippedValue\(m,nom\)\)\)/);
assert.match(ui,/for\(const autre of hotes\) autre\.setAttribute\("data-"\+radio\.name,radio\.id\);/);
assert.match(ui,/choix\[input\.name\]=input\.id; ficheReflete\(host\.closest\("\.fc-scene"\)\);/);
assert.match(ui,/  ficheReflete\(box\);\n  dialog\.classList\.add\("fc-on"\);/);
// Une liste qui défile sans barre (Idan, 2026-12-09 : les flèches du kit au-dessus et au-dessous ; une flèche seulement s'il
// en reste à voir de ce côté ; un clic fait défiler d'un élément).
assert.match(ui,/zone\.toggleAttribute\("data-plus-haut",liste\.scrollTop>1\);/);
assert.match(ui,/zone\.toggleAttribute\("data-plus-bas",liste\.scrollTop\+liste\.clientHeight<liste\.scrollHeight-1\);/);
assert.match(ui,/new ResizeObserver\(voir\)\.observe\(liste\);/);
assert.match(ui,/const zone=liste\.closest\("\[data-defile-zone\]"\)\|\|liste\.parentElement;/);
assert.match(ui,/liste\.scrollBy\(\{top:Math\.sign\(Number\(fleche\.dataset\.defileVers\)\|\|0\)\*\(liste\.firstElementChild\?\.offsetHeight\|\|100\),behavior:"smooth"\}\)/);
// La ligne du sort ouvert (« surligne la ligne ») : un élément data-suit est marqué quand son bouton radio est coché.
assert.match(ui,/el\.toggleAttribute\("data-actif",Boolean\(root\.getElementById\(el\.dataset\.suit\)\?\.checked\)\)/);
// Le rendu de la bible (Idan, 2026-12-09 : « Onglet terminé ! ») : à droite de la roue, sous la bande, au-dessus de la
// roue ; le grimoire de l'école cochée dans la roue (data-ecole) ; une radio par sort, suivie de sa carte ; la liste glisse
// sur la roue quand une carte est ouverte. Les sorts, les textes longs et les autres mages ont des pages distinctes.
{
  const gBloc=data.blocs.find(b=>b.id==="m-grimoire"),roue=data.blocs.find(b=>b.id==="m-roue");
  assert.deepEqual([gBloc.onglet,gBloc.zone],["magie","contenu"]);
  assert.ok(gBloc.y>=bande.y+hautBande,"sous la bande");
  assert.ok(gBloc.x<=roue.x&&gBloc.x+gBloc.w>roue.x+roue.w,"sur la roue et à sa droite");
  const css=data.rendus["m-grimoire"].css;
  assert.match(css,/:host\{z-index:2;pointer-events:none\}/,"entre la roue (1) et la bande (3)");
  for(const k of ["eau","feu","foudre","illusion","invocation","necromancie","telekinesie","transmutation","vie","multi"])
    assert.ok(css.includes(`:host([data-ecole=ec-${k}]) .gr--${k}`),"le grimoire suit la roue : "+k);
  assert.match(css,/\.so-choix:checked\+\.c-carte\{visibility:visible;opacity:1;transform:none;/);
  assert.match(css,/\.so-choix:not\(#so-aucun\):checked~\.volet\{transform:translateX\(calc\(-1 \* var\(--decale\)\)\)/);
  assert.equal(gBloc.w,2*roue.w);
  assert.ok(css.includes("--decale:"+roue.w+"px"));
  // La carte au-dessus de la liste (sa flèche de retour n'est plus coupée), sans ombre portée entre les deux (Idan, 2026-12-20).
  assert.match(css,/\.c-carte\{[^}]*pointer-events:auto;z-index:1;/);
  assert.doesNotMatch(css,/~\.volet\{[^}]*box-shadow/);
  assert.ok(css.includes(".gr-zone.dense"));
  assert.ok(css.includes(".colonnes{column-count:1;column-fill:auto;column-gap:0;overflow:hidden"));
  assert.ok(css.includes(".pages button[hidden]"));
  assert.match(css,/\.sort\[data-actif\]\{background:/);
  assert.ok(css.includes(".c-val{font-style:normal;font-weight:700;color:var(--accent)}"));
  const sort={code:"heal",nom:"Soin rapide",icone:"",grande:"",types:["Soin"],mana:21,niveau:3,action:"Action rapide",
    xp:{niveau:3,suivant:4,dans:120,sur:400,pct:30},texte:[{t:"Soigne de ",v:""},{t:"",v:"12 PV"},{t:".",v:""}],
    chiffres:[{label:"Mana",value:"21"}],autres:[{nom:"Brak",portrait:"assets/p.webp",niveau:2}],autres_nombreux:false};
  const loups={...sort,code:"summon_wolves",nom:"Invocation de loups",icone:"assets/l.webp",grande:"assets/L.webp",types:["Invocation","Dégâts"],autres:[]};
  const gVue={...magieVue,magie:{...magieVue.magie,grimoires:{ecoles:[{cle:"vie",nom:"Vie",titre:"École de la Vie",valeur:61,
    picto:"assets/pictos/ecole-vie.webp",compagnie:{rang:1,premier:true,moy:40},sorts:[sort,loups]}],multi:{cle:"multi",sorts:[]}}}};
  const h=peindre("m-grimoire",gVue);
  assert.doesNotMatch(h,/\{\{|\}\}|\[object Object\]/);
  assert.match(h,/<input type="radio" name="sort" id="so-aucun" class="so-choix" checked>/);
  assert.match(h,/id="so-heal" class="so-choix"><article class="c-carte">/,"la carte suit sa radio");
  assert.match(h,/<div class="gr gr--vie"><h3 class="gr-titre">École de la Vie<\/h3>/);
  assert.match(h,/Maîtrise <b>61<\/b><span class="sep">·<\/span><b>1<sup>er<\/sup><\/b> de la compagnie<span class="sep">·<\/span>Moyenne <b>40<\/b>/);
  assert.equal((h.match(/class="sort" data-suit="so-/g)||[]).length,2);
  assert.match(h,/<label class="s-ouvrir" for="so-heal"/);
  assert.ok(h.includes('<div class="gr-zone">')&&h.includes('<div class="gr-liste">'));
  for(const nav of ["feuillets","suite","mages"]) assert.ok(h.includes('class="pages '+nav+'" hidden'));
  assert.match(h,/data-tour="-1"[^>]*><img src="assets\/kit\/fleches\/gauche\.webp"/);
  assert.match(h,/data-tour="1"[^>]*><img src="assets\/kit\/fleches\/droite\.webp"/);
  // Un sort sans icône encore : l'icône de son école en attendant (« Tu peux mettre un placeholder »).
  const sl="(?:\\/|&#x2F;)";
  assert.match(h,new RegExp(`<span class="s-attente"><img src="assets${sl}pictos${sl}ecole-vie\\.webp" alt=""><\\/span>`));
  assert.match(h,new RegExp(`<div class="c-image c-attente"><img src="assets${sl}pictos${sl}ecole-vie\\.webp" alt=""><\\/div>`));
  assert.match(h,new RegExp(`<div class="c-image" style="background-image:url\\('assets${sl}L\\.webp'\\),url\\('assets${sl}l\\.webp'\\)"><\\/div>`));
  assert.match(h,/<p class="c-desc">Soigne de <em class="c-val">12 PV<\/em>\.<\/p>/);
  assert.match(h,/<b>Niveau 3<\/b><span>120 \/ 400 XP<\/span>/);
  assert.match(h,/<i style="width:30%"><\/i>/);
  assert.match(h,/<span>Soin<\/span><span class="c-action">Action rapide<\/span>/);
  assert.match(h,/Autres mages/);
  assert.match(h,/<figcaption>Brak<small>Niv\. 2<\/small><\/figcaption>/);
  assert.equal((h.match(/class="c-bas"/g)||[]).length,1,"personne d'autre : rien en bas");
  assert.match(h,/<label class="c-retour" for="so-aucun"/);
  assert.match(h,/<div class="gr gr--multi"><h3 class="gr-titre">Sorts multi-écoles<\/h3><p class="gr-vide">Aucun sort multi-écoles\.<\/p><\/div>/);
}

// L'onglet Évolution (Idan, 2026-12-09 : « D'un côté un encart avec la stat qui a évolué sur la période choisie. De l'autre
// côté un graph avec l'évolution sur la période. Dans le graph, on peut mettre l'évolution de la compagnie ») : la courbe
// dans son cadre, une échelle ronde ; la moyenne des autres saute les jours où personne ne compte.
{
  const k=V.ficheCourbe([{day:1,value:40},{day:5,value:42},{day:10,value:47}],[{day:1,value:38},{day:5,value:null},{day:10,value:39}],{w:100,h:50});
  assert.equal(k.lui,"M0 40 L44.4 30 L100 5");
  assert.equal(k.aire,"M0 40 L44.4 30 L100 5 L100 50 L0 50 Z");
  assert.equal(k.autres,"M0 50 M100 45","la courbe ne traverse pas un jour sans comparaison");
  assert.equal(k.releves[1].yAutres,null);
  const perte=V.ficheCourbe([{day:1,value:0},{day:2,value:-10}],[],{w:100,h:50});
  assert.equal(perte.aire,"M0 0 L100 50 L100 0 L0 0 Z");
  assert.deepEqual(k.point,{x:100,y:5});
  assert.deepEqual(k.graduations.map(g=>g.valeur),[38,40,42,44,46,48]);
  const plat=V.ficheCourbe([{day:1,value:20},{day:2,value:20}],[],{w:100,h:40});
  assert.deepEqual(plat.graduations.map(g=>g.valeur),[18,19,20,21,22],"au moins 4 points de haut");
  assert.equal(plat.autres,"");
  assert.equal(V.ficheCourbe([],[]),null);
}
assert.match(ui,/evolution:ficheEvolution\(c\)/);
assert.match(ui,/const EVOLUTION_JOURS=\{"7j":7,"30j":30,"3m":91,"12m":365\};/);
// La courbe de l'XP gagnée sur la période (Idan, 2026-12-10 : « Oui pour la courbe en XP »), la sienne et celle de la
// moyenne des autres qui ont la valeur (au-dessus de 1), chacun depuis le début de la période ou son arrivée.
assert.match(ui,/const s=choisie\?P\.series\(c,day,choisie\.key,jours,\{xp:true\}\):null;/);
assert.match(ui,/const lui=s\.points\.map\(p=>\(\{day:p\.day,value:p\.value-s\.points\[0\]\.value\}\)\);/);
assert.match(ui,/const v=autres\.filter\(m=>p\.day>=departs\.get\(m\)&&\(P\.valueAt\(m,day,choisie\.key,p\.day\)\|\|0\)>1\)/,"la moyenne des autres, au-dessus de 1");
assert.match(ui,/\.map\(m=>P\.valueAt\(m,day,choisie\.key,p\.day,\{xp:true\}\)-P\.valueAt\(m,day,choisie\.key,departs\.get\(m\),\{xp:true\}\)\);/);
assert.match(ui,/const evo=bloc==="ev-liste"&&chemin\.find\(n=>n\.dataset\?\.periode\|\|n\.dataset\?\.stat\|\|n\.dataset\?\.groupe\);/);
// Regroupé en accordéon (Idan, 2026-12-09 : « on va regrouper les caracs en accordion par type » ; 2026-12-10 : « Parfait
// pour les 12 accordions ») : un type ouvert à la fois, celui de la valeur choisie au départ ; un clic sur un type ouvert le
// ferme. Les catégories de l'onglet Compétences (skills_layout).
assert.match(ui,/const EVOLUTION_ORDRE=\["stats","resistances","armes","styles","armures","discretion","aptitudes","animal","ecoles","sorts","camp","metiers"\];/);
assert.match(ui,/const ouvert=choix\.groupe==="aucun"\?null:presents\.includes\(choix\.groupe\)\?choix\.groupe:choisie\?typeDe\(choisie\):null;/);
assert.match(ui,/else choix\.groupe=evo\.hasAttribute\("data-ouvert"\)\?"aucun":evo\.dataset\.groupe;/);
{
  const copy=JSON.parse(read("data/reference/character-sheet-copy.json"));
  const bout=ui.slice(ui.indexOf("function evolutionType("),ui.indexOf("function ficheEvolution("));
  const evolutionType=new Function(bout+"\nreturn evolutionType;")();
  const L=copy.skills_layout,t=(group,name)=>evolutionType({group,name},L);
  assert.deepEqual([t("stats","Force"),t("resistances","Résistance au feu"),t("martial","Estoc"),t("martial","Écu"),t("martial","Combat à une main"),
    t("martial","Boucliers"),t("martial","Port d’armure lourde"),t("martial","Magie en armure"),t("martial","Discrétion"),t("martial","Pièges"),
    t("martial","Empoisonnement des armes"),t("physiology","Vol"),t("animal","Canidés"),t("magic","Feu"),t("spell","fireball"),
    t("camp","Médecine"),t("social","Intimidation"),t("craft","Forge")],
    ["stats","resistances","armes","armes","styles","styles","armures","armures","discretion","discretion","aptitudes","aptitudes","animal",
     "ecoles","sorts","camp","camp","metiers"]);
  const evo=copy.evolution;
  assert.deepEqual(Object.keys(evo.types),["stats","resistances","armes","styles","armures","discretion","aptitudes","animal","ecoles","sorts","camp","metiers"]);
  assert.equal(evo.types.armes,"Maniement des armes","« La catégorie combat ne va pas. C'est maniement des armes »");
  // Les causes affinées par Idan (2026-12-10).
  assert.deepEqual(evo.causes,{combat_mission:"Combat en mission",magie_combat:"Magie au combat",lachete_mission:"Lâcheté en mission",
    ennemis_vaincus:"Ennemis vaincus",tirs_mission:"Tirs en mission",combat_camp:"Combat au camp",entrainement:"Entraînement",
    apprentissage_sort:"Apprentissage d’un sort",apprentissage_armure:"Apprentissage d’un port d’armure",
    apprentissage_poison:"Apprentissage de l’empoisonnement",apprivoisement:"Apprivoisement",enseignement:"Enseignement",
    soins:"Soigner les blessés",alimentation:"Bonne alimentation",garde_du_corps:"Garde du corps",travail:"Travail",magie_opposee:"Magie opposée",detriment:"Au détriment des autres"});
  assert.equal(evo.entrainement_salle,"Entraînement : {salle}");
}
// La cause principale et sa part (« On garde quelque chose de simple : Entraînement 56 % ») ; rien si aucune n'est notée.
// L'entraînement dit sa salle (« Entraînement : Ludus »).
assert.match(ui,/const principale=P\.causesOf\(c,day,choisie\.key,jours\)\[0\];/);
assert.match(ui,/cause:principale\?\.cause\?\{nom:nomCause\(principale\.cause\),part:Math\.round\(principale\.part\*100\)\}:null/);
assert.match(ui,/k\.startsWith\("entrainement:"\)&&salle\(k\.slice\(13\)\)\?String\(copy\.entrainement_salle\|\|"\{salle\}"\)\.replace\("\{salle\}",salle\(k\.slice\(13\)\)\)/);
assert.match(ui,/if\(actif&&actif\.offsetParent===liste&&actif\.offsetTop\+actif\.offsetHeight>liste\.scrollTop\+liste\.clientHeight\)/);
// Le registre, sur deux pages jointives.
{
  assert.deepEqual(V.ficheBlocsVisibles(data.blocs,"evolution").map(b=>b.id).filter(id=>id.startsWith("ev-")).sort(),["ev-graphe","ev-liste"]);
  const [gl,gg]=["ev-liste","ev-graphe"].map(id=>data.blocs.find(b=>b.id===id));
  assert.deepEqual([gl.onglet,gl.zone,gg.onglet,gg.zone],["evolution","contenu","evolution","contenu"]);
  assert.ok(gl.x+gl.w<=gg.x,"côte à côte");
  assert.equal(gl.y+gl.h,gg.y+gg.h,"les deux cadres finissent au même niveau");
  assert.equal(gl.x+gl.w,gg.x);
  assert.ok(data.rendus["ev-liste"].css.includes("var(--cuir-voile),var(--cuir-teinte) #717171"));
  const evVue={...vue,prenom:"Goruk",evolution:{periodes:[{cle:"7j",court:"7j",long:"7 derniers jours"},{cle:"30j",court:"30j",long:"30 derniers jours",actif:true}],
    groupes:[{cle:"stats",nom:"Caractéristiques",ouvert:true,hausses:2,baisses:1,lignes:[{cle:"stats:Force",nom:"Force",de:73,a:82,delta_txt:"+9",actif:true},
      {cle:"stats:Courage",nom:"Courage",de:34,a:38,delta_txt:"+4"},{cle:"stats:Charisme",nom:"Charisme",de:30,a:28,delta_txt:"−2",baisse:true}]},
      {cle:"armes",nom:"Maniement des armes",ouvert:false,hausses:1,baisses:0,lignes:[{cle:"martial:Estoc",nom:"Estoc",de:20,a:24,delta_txt:"+4"}]}],
    graphe:{w:600,h:430,lui:"M0 400 L600 20",aire:"M0 400 L600 20 L600 430 L0 430 Z",autres:"M0 420 L600 300",point:{x:600,y:20},
      graduations:[{y:430,valeur:"0"},{y:0,valeur:"1 500"}],nom:"Force",genre:"Caractéristiques",de:73,a:82,delta_txt:"+9",xp_txt:"+1 369",
      dates:[{x:0,texte:"5 Brumecendre",premier:true},{x:600,texte:"Aujourd’hui",dernier:true}],compagnie:{xp_txt:"+610"},
      cause:{nom:"Entraînement : La Meule",part:67}},aucune:false,suivi:true}};
  const l=peindre("ev-liste",evVue),g=peindre("ev-graphe",evVue);
  assert.doesNotMatch(l+g,/\{\{|\}\}|\[object Object\]/);
  assert.match(l,/class="per per--actif" data-periode="30j" title="30 derniers jours" aria-pressed="true"/);
  assert.match(l,/data-ouvert data-groupe="stats" aria-expanded="true"/);
  assert.match(l,/Caractéristiques<\/span>.*▲ 2.*▼ 1/);
  assert.match(l,/data-actif aria-current="true" data-stat="stats:Force"/);
  assert.match(l,/Force<\/span>.*73.*→.*82.*\+9/);
  assert.match(l,/class="ligne ligne--baisse" data-stat="stats:Charisme"/);
  assert.doesNotMatch(l,/data-stat="martial:Estoc"/,"un type fermé ne montre pas ses lignes");
  assert.match(l,/data-tour="-1"/);
  assert.match(l,/data-tour="1"/);
  assert.match(g,/Caractéristiques<\/p><h3 class="nom" data-mesure>Force/);
  assert.match(g,/tabindex="0" role="group" aria-label="Évolution en XP"/);
  assert.match(g,/<path class="lui" d="M0 400 L600 20"\/>/);
  assert.match(g,/<path class="autres" d="M0 420 L600 300"\/>/);
  assert.match(g,/Goruk<\/b><span>\+1 369 XP/);
  assert.match(g,/Moyenne des autres<\/b><span>\+610 XP/);
  assert.match(g,/Cause principale.*Entraînement : La Meule.*67 %/);
  assert.doesNotMatch(peindre("ev-graphe",{...evVue,evolution:{...evVue.evolution,graphe:{...evVue.evolution.graphe,cause:null,compagnie:null,autres:""}}}),/class="cause|class="l-autres"|class="autres"/);
  for(const [suivi,titre] of [[true,"Aucun changement"],[false,"Aucun relevé"]]){
    const vide=peindre("ev-graphe",{evolution:{aucune:true,suivi}});
    assert.ok(vide.includes(titre));
    assert.doesNotMatch(vide,/<svg/);
  }
  // Le registre vient de la bible, sans source à côté ; sans titre (Idan, 2026-12-10 : « titre inutile », redit le 2026-12-22).
  assert.ok(!fs.existsSync(path.join(ROOT,"scripts/fiche-evolution.js")),"pas de source hors de la bible");
  assert.doesNotMatch(read("scripts/build-fiche-complete.js"),/fiche-evolution/);
  assert.doesNotMatch(data.rendus["ev-liste"].html,/t\.titre|<h3/,"sans titre");
  assert.equal(data.rendus["ev-liste"].textes.titre,undefined);
}

// Les chiffres de la sonde viennent des relevés du moteur, y compris les baisses et les arrivées en cours de période.
{
  const reference={characterSheetCopy:JSON.parse(read("data/reference/character-sheet-copy.json")),
    formulaConstants:JSON.parse(read("data/reference/formula-constants.json"))};
  const progression=require("../game-core/progression.js").createProgressionRules({reference});
  const P=require("../game-core/progress-history.js").createProgressHistoryRules({reference,progression});
  const c={skills:{magic:{Vie:76,Illusion:58}}},autre={skills:{magic:{Vie:10,Illusion:1}}};
  const jeu={referenceData:reference,campaign:{day:40}},choix={};
  const code=ui.slice(ui.indexOf("const EVOLUTION_JOURS"),ui.indexOf("function ficheContrat("));
  const lire=new Function("game","FICHE","FICHE_VIEW","teamCharacters","campaignRules",code+"\nreturn ficheEvolution;")(
    jeu,{choix},V,()=>[c,autre],()=>({progressRules:P}));
  assert.equal(lire(c).suivi,false);
  P.start(c,1);
  assert.equal(lire(c).aucune,true);
  P.trackAll([c],"magie_combat",()=>{ c.skills.magic.Vie=84; c.skills.magic.Illusion=54; });
  P.record(c,20);
  P.start(autre,31);
  autre.skills.magic.Vie=12;
  P.record(autre,39);
  const e=lire(c),g=e.graphe;
  assert.deepEqual(e.periodes.map(p=>p.court),["7 jours","30 jours","3 mois","12 mois"]);
  assert.equal(g.icone,"assets/pictos/ecole-vie.webp");
  assert.equal(g.releves.length,31);
  assert.equal(g.releves[0].autres,null);
  assert.equal(g.releves.find(r=>r.day===31).autres,"0");
  assert.equal(g.releves.at(-1).xp,g.xp_txt);
  assert.equal(g.releves.at(-1).value,progression.xpForLevel(84)-progression.xpForLevel(76));
  assert.equal(g.releves.at(-1).autres,g.compagnie.xp_txt);
  choix.evolution.cle="magic:Illusion";
  const baisse=lire(c).graphe;
  assert.equal(baisse.compagnie,null);
  assert.ok(baisse.baisse&&baisse.xp_baisse);
  assert.equal(baisse.cause.nom,"Magie opposée");
  assert.equal(baisse.cause.part,100);
  choix.evolution.periode="7j";
  assert.ok(lire(c).aucune);
  choix.evolution.periode="12m";
  assert.equal(lire(c).graphe.releves[1].day,8);
}


// L'onglet Contrat, en haut (Idan, 2026-12-10 : « une partie salaire et analytique de son coût ») : le camembert de ce qu'il
// rapporte, depuis midi dans le sens des aiguilles ; une part seule : le cercle entier.
{
  const k=V.ficheCamembert([{cle:"missions",valeur:300},{cle:"bodyguard",valeur:100},{cle:"palace",valeur:0}],{r:100});
  assert.equal(k.total,400);
  assert.deepEqual(k.parts.map(p=>[p.cle,p.pct,p.d]),[["missions",75,"M100 100 L100 0 A100 100 0 1 1 0 100 Z"],["bodyguard",25,"M100 100 L0 100 A100 100 0 0 1 100 0 Z"]]);
  assert.equal(V.ficheCamembert([{cle:"missions",valeur:5}]).parts[0].plein,true);
  // Ses bornes en % du tour (le dégradé conique de la maquette de Chatty) ; sa part écrite au milieu de son arc.
  assert.deepEqual(k.parts.map(p=>[p.de,p.a,p.etiquette]),[[0,75,{x:71.2,y:71.2}],[75,100,{x:28.8,y:28.8}]]);
  assert.equal(V.ficheCamembert([{cle:"missions",valeur:0}]),null);
}
assert.match(ui,/contrat:ficheContrat\(c\)/);
// « Rapport qualité-prix » : son salaire ÷ ses étoiles ; son rang parmi les salaires (le plus haut : 1er) ; ce que la caisse
// lui doit ; sa dernière augmentation, « il y a X jours » ; le livre de comptes (ledger.js).
assert.match(ui,/qualite_prix:salaire>0&&etoiles>0\?\(Math\.round\(salaire\/etoiles\*10\)\/10\)\.toLocaleString\("fr-FR"\):null/);
assert.match(ui,/const rang=salaire>0\?salaries\.filter\(v=>v>salaire\)\.length\+1:null;/);
assert.match(ui,/const dette=R\?\.debtRules\?Number\(R\.debtRules\.owedTo\(st,c\.id\)\)\|\|0:0;/);
assert.match(ui,/const hausse=\(c\.history\?\.log\|\|\[\]\)\.filter\(e=>e\.kind==="salary_raise"\)\.at\(-1\)\|\|null;/);
assert.match(ui,/return k===0\?"aujourd’hui":k===1\?"hier":`il y a \$\{k\.toLocaleString\("fr-FR"\)\} jours`;/);
assert.match(ui,/const L=R\?\.ledgerRules\?\.summary\(c,day\)\|\|null;/);
// Trois colonnes (Idan, 2026-12-10 : « Dépenses | Recette | Rentabilité ») : l'entretien de sa monture dans ses dépenses ;
// le bois et la pierre dans ses recettes ; la balance recettes / dépenses à l'échelle de la plus grande.
assert.match(ui,/const CONTRAT_SOURCES=\["missions","bodyguard","palace","wood","stone"\];/);
assert.doesNotMatch(ui,/conique:/,"le camembert n\u2019est plus un dégradé conique : des disques de cuir");
assert.match(ui,/entretien=S\?S\.mountsOf\(st\)\.filter\(item=>S\.ownerOf\(st,item\)===c\)\.reduce\(\(a,item\)=>a\+\(Number\(S\.upkeepOf\(item\)\)\|\|0\),0\):0;/);
assert.match(ui,/const recettes=L\?\.earned\|\|0,depenses=L\?\.cost\|\|0,haut=Math\.max\(recettes,depenses\)\|\|1;/);
{
  const contrat=JSON.parse(read("data/reference/character-sheet-copy.json")).contrat;
  assert.deepEqual(contrat.sources,{missions:"Missions",bodyguard:"Garde du corps",palace:"Maison des plaisirs",craft:"Artisanat",wood:"Bois",stone:"Pierre"});
  assert.deepEqual(contrat.goods,{wood:"bois",stone:"pierre"});
}

// 11. Discuter (Idan, 2026-12-06 : « Quand on clique sur discuter, la bulle (la même que celle du recrutement) descend. La
// fiche complète se décale sur la gauche pour qu'on puisse voir la colonne du centre. Le menu discuter, c'est la partie basse
// de la bulle avec les questions ») : la boîte des candidats (.conv), dans la fenêtre de la fiche ; la fiche glisse de 414 px.
const indexHtml=read("prototype-web/index.html");
assert.match(indexHtml,/<div id="fiche-complete"[^>]*><\/div>\s*<!--[\s\S]*?-->\s*<div id="sheet-talk" class="talk-dialog--fiche sheet-talk">\s*<div class="recruit-talk-box conv">[\s\S]*?<div id="sheet-talk-log" class="talk-log"[\s\S]*?<div id="sheet-talk-choices"><\/div>\s*<\/div>\s*<\/div>\s*<\/dialog>/);
const styles=read("prototype-web/styles.css");
assert.match(styles,/#character-dialog\.fc-discute \.fc-scene\{transform:translate\(calc\(-50% - 414px\),-50%\) scale\(\.5\)\}/);
assert.match(styles,/\.sheet-talk>\.recruit-talk-box\{pointer-events:auto;transform:translateY\(-1100px\)/,"elle descend d'en haut");
assert.match(styles,/#character-dialog:not\(\.fc-on\) \.sheet-talk/);
assert.match(styles,/\.conv #recruit-talk-choices,\.conv #tavern-talk-choices,\.conv #sheet-talk-choices,\.conv \.conv-actions\{position:relative/,"les questions comme au recrutement");
// La colonne du centre (1153 à 2735 sur la toile, à moitié à l'écran) finit sous la bulle (à 930 px), qui la mord de 24 px.
assert.equal(Math.round((G.zones.contenu.x+G.zones.contenu.w)/2-930-24),414);
assert.match(ui,/if\(!bouton\.classList\.contains\("bouton--off"\)\) ficheDiscuter\(game\.sheetCharacter\);/);
assert.match(ui,/if\(ficheBulleOuverte\(\)\)\{ event\.preventDefault\(\); return ficheBulleQuitter\(\); \}/,"Échap remonte d'abord la bulle");
assert.match(ui,/if\(ficheBulleOuverte\(\)\) ficheBulleQuitter\(\); else \$\("character-dialog"\)\.close\(\);/);
// Quitter la bulle remet à plus tard la scène qui l'attend.
assert.match(ui,/if\(quitter\) quitter\(\); else if\(typeof laterTalk==="function"\) laterTalk\(scene\);/);
assert.match(ui,/function ficheBulle\(m,\{lignes=\[\],choix=\[\],choisir=null,offre=null,choixHtml=null\}=\{\}\)/);
assert.equal(JSON.parse(read("data/reference/character-sheet-copy.json")).discussion.partir,"Partir");
// La languette (Idan : « Il manque la flèche pour déplier en grand la partie discussion ») : comme au recrutement, la bulle
// glisse par-dessus la fiche (.is-folded), qui dépasse ; un clic sur ce qui dépasse la replie.
assert.match(indexHtml,/<div id="sheet-talk"[\s\S]*?<button type="button" class="conv-fold" aria-expanded="true"[^>]*><\/button>/);
assert.match(styles,/\.talk-dialog--fiche\.is-folded>\.recruit-talk-box\{left:calc\(var\(--talk-marge\) \+ var\(--talk-depasse\) - 10px\)\}/);
assert.match(styles,/\.sheet-talk>\.recruit-talk-box\{[^}]*transition:transform \.4s ease-in,left \.35s ease\}/);
assert.match(ui,/if\(event\.target\.closest\?\.\("\.conv-fold"\)\) return ficheBulleGrand\(!FICHE_BULLE\.grand\);/);
assert.match(ui,/if\(ficheBulleOuverte\(\)&&FICHE_BULLE\.grand&&chemin\.some\(n=>n\.classList\?\.contains\("fc-vue"\)\)\) return ficheBulleGrand\(false\);/);

// 12. Le menu et l'historique de Discuter (Idan, 2026-12-06 : « Les discussions qui l'attendent passent en premier et bloquent
// les autres conversations. Sinon, toutes les actions » ; « l'onglet discuter doit garder l'historique des discussions » ;
// « Bonjour Capitaine, vous souhaitiez me parler ? »).
// « Pas de bouton grisé ici. Simplement les options » : ce qui n'est pas possible aujourd'hui disparaît.
assert.deepEqual(plain(V.ficheMenuDiscussion({actions:[{cle:"defier",libelle:"Défier",ok:false},{cle:"poste",libelle:"Proposer un poste",ok:true}],partir:"Partir"})),
  [{cle:"poste",libelle:"Proposer un poste"},{cle:"partir",libelle:"Partir"}]);
assert.equal(V.ficheDiscussionBonjour([],4),true);
const histo=V.ficheDiscussionAjoute([],[{who:"merc",text:"Bonjour",kind:"bonjour"}],4);
assert.equal(V.ficheDiscussionBonjour(histo,4),false,"un bonjour par jour");
assert.equal(V.ficheDiscussionBonjour(histo,5),true);
const histo2=V.ficheDiscussionAjoute(histo,[{who:"you",text:"A"},{who:"merc",text:"B"}],5);
assert.deepEqual(plain(V.ficheDiscussionLignes(histo2,d=>d+" Brumecendre")),[{who:"note",text:"Jour 4 · 4 Brumecendre"},{who:"merc",text:"Bonjour"},
  {who:"note",text:"Jour 5 · 5 Brumecendre"},{who:"you",text:"A"},{who:"merc",text:"B"}],"un repère à chaque nouveau jour");
assert.equal(V.ficheDiscussionAjoute(Array.from({length:V.DISCUSSION_MAX},(_,i)=>({day:1,who:"merc",text:String(i)})),[{who:"you",text:"x"}],2).length,V.DISCUSSION_MAX);
const discussion=JSON.parse(read("data/reference/character-sheet-copy.json")).discussion;
assert.equal(discussion.bonjour,"Bonjour Capitaine, vous souhaitiez me parler ?");
assert.match(ui,/c\.talkLog=FICHE_VIEW\.ficheDiscussionAjoute\(c\.talkLog,\[\{who:"merc",text:ficheDiscussionFill\(c,copy\.bonjour\),kind:"bonjour"\}\],day\)/);
// Une discussion qui l'attend passe d'abord : sa scène s'ouvre directement (« seul le menu lié à l'augmentation apparaît »).
assert.match(ui,/pendingTalks\(\):\[\]\)\.filter\(t=>t\.key\.endsWith\(":"\+c\.id\)\)/,"ses discussions en attente");
assert.match(ui,/const attente=!choix&&ficheAttentes\(c\)\[0\];\n  if\(attente&&typeof openTalk==="function"\)\{\n    FICHE_BULLE\.depuisMenu=true;\n    const ouverte=openTalk\(attente\.key\);/);
// Les scènes qui l'attendent se jouent dans la bulle, sur sa fiche (Idan, 2026-12-06 : « ça permet au joueur de voir qui est
// qui ») : l'augmentation, la désertion ; une seule à la fois (talkOpen) ; l'offre du contrat, la même qu'à la Taverne
// (contract-offer-ui.js : le salaire et la part du butin, Idan, 2027-01-02).
assert.deepEqual([...ui.matchAll(/^  (\w+):\{vue:\(\)=>typeof (\w+)==="function"/gm)].map(m=>[m[1],m[2]]),[["salary","salaryBubble"],["desertion","desertionBubble"],["lieutenant","lieutenantBubble"]]);
assert.match(ui,/if\(!dialog\.open\|\|game\.sheetCharacter!==m\) showCharacter\(m\);/);
assert.match(read("prototype-web/discussions-ui.js"),/function talkOpen\(\)\{ return TALK_DIALOGS\.some\(id=>\$\(id\)\?\.open\)\|\|\(typeof ficheSceneActive==="function"&&ficheSceneActive\(\)\); \}/);
assert.match(ui,/return contractOfferHtml\(\{id:"sheet-offer",terms:o\.contrat,floor:o\.plancher,/);
assert.match(ui,/FICHE_BULLE\.choisir\?\.\(FICHE_BULLE\.offre\?\.cle\|\|"offer",contractOfferValue\(event\.target\)\);/);
assert.doesNotMatch(styles,/offer-contract--une/,"plus d'offre d'un seul montant");
assert.match(ui,/const check=rules\.canChallenge\(state,c\.id\);/);
assert.match(ui,/if\(startCaptainDuel\(c\.id\)\) \$\("character-dialog"\)\?\.close\?\.\(\);/);
assert.match(read("docs/design/93-pending-and-parked.md"),/## 2 bis — Optimisation V2 : la qualité des textes[\s\S]*Whaaa/);

// 13. Proposer un poste (Idan, 2026-12-06 : « On fait un menu proposer un poste, puis ça doit lister tous les postes
// disponibles et un bouton retour ») et le renvoyer sur le terrain : les postes libres qu'il peut prendre (les règles du jeu,
// canOffer), le lieutenant avec sa négociation dans la bulle.
assert.match(ui,/if\(fichePostesLibres\(c\)\.length\|\|ficheProfesseurs\(c\)\.length\) actions\.push\(\{cle:"postes",libelle:copy\.proposer_poste/);
assert.match(ui,/if\(fichePosteTenu\(c\)\) actions\.push\(\{cle:"renvoyer",libelle:fill\(copy\.renvoyer/);
assert.match(ui,/if\(cle==="postes"\) return ficheDiscuter\(c,\{choix:\[\.\.\.fichePostesLibres\(c\)\.map\(p=>\(\{cle:"poste:"\+p\.cle,libelle:p\.libelle\}\)\),\n    \.\.\.ficheProfesseurs\(c\),\{cle:"retour"/);
assert.match(ui,/return !p\.titulaire\(state\)&&p\.regles\(\)\.canOffer\(state,c\)\.ok;/,"un poste libre, qu'il peut prendre");
assert.match(ui,/for\(const P of MercenairesCampPosts\.POSTS\) list\.push/,"le directeur et les maîtres");
assert.match(ui,/lieutenant:\{vue:\(\)=>typeof lieutenantBubble==="function"/);
// Les noms des postes : la table des postes (camp-posts.js), plus de copie dans les textes de la fiche.
assert.equal(discussion.postes,undefined);
assert.match(ui,/const nom=key=>MercenairesCampPosts\.postName\(key\),list=\[\];/);
assert.equal(discussion.proposer_poste,"Proposer un poste");
assert.equal(discussion.renvoyer,"{Le|La} renvoyer sur le terrain");
const ltUi=read("prototype-web/lieutenant-ui.js");
assert.match(ltUi,/if\(typeof ficheScene==="function"&&ficheScene\(m,"lieutenant"\)\) return;/);
assert.match(ltUi,/if\(typeof ficheSceneFin==="function"\) ficheSceneFin\("lieutenant",m,t\.lines,t\.mode==="ended"\);/);
// Une scène lancée depuis le menu y revient, réglée ; quitter (✕) ne l'y ramène pas.
assert.match(ui,/if\(retour&&m&&game\.campaign\?\.company\.roster\.includes\(m\)\) ficheDiscuter\(m\);/);
assert.match(ui,/function ficheBulleQuitter\(\)\{\n  const scene=FICHE_BULLE\.scene;\n  FICHE_BULLE\.retour=false;/);
// Cruxor, l'ancien intendant, fait ses adieux dans la bulle : un autre que lui qui parle (name, face), gardé dans l'historique.
assert.deepEqual(plain(V.ficheDiscussionLignes([{day:2,who:"merc",text:"Adieu.",name:"Cruxor Limortel",face:"cruxor"}])).slice(1),
  [{who:"merc",text:"Adieu.",name:"Cruxor Limortel",face:"cruxor"}]);

// 14. Tout l'arbre (Idan, 2026-12-06 : « Vas y tu peux tout faire ! ») : chaque entrée appelle l'action de l'écran du jeu
// (la même règle, les mêmes textes) ; sa réponse tombe dans la bulle (les échanges : ficheEchange), ce qu'elle écrit au
// journal s'écrit dans la bulle et son historique (ficheAction).
for(const [cle,appel] of [["corvee:","sendCampWorker(c.id,cle.slice(7))"],["corvee-retirer:","withdrawCampWorker(c.id,cle.slice(15))"],
  ["sort:","offerSpellStudy(c.id,cle.slice(5))"],["perfectionner:","perfectSpell(c.id,cle.slice(14))"],["aptitude:","offerArmorStudy(c.id,cle.slice(9))"],
  ["apprivoiser:","startTaming(cle.slice(12))"],["professeur:","offerStudyTeacher(cle.slice(11),c.id)"]])
  assert.ok(ui.includes(`if(cle.startsWith("${cle}")) return ficheAction(c,()=>${appel});`),cle);
for(const [cle,appel] of [["dette","repayDebt(c.id)"],["cachot","jailMember(c.id)"],["liberer","releaseMember(c.id)"]])
  assert.ok(ui.includes(`if(cle==="${cle}") return ficheAction(c,()=>${appel});`),cle);
assert.match(ui,/for\(const e of game\.tavernLog\|\|\[\]\)\{ if\(e===avant\) break; notes\.push\(e\.message\); \}/,"le journal de l'action, dans la bulle");
// Arrêter un apprentissage : la question dans la bulle (plus de fenêtre du navigateur), puis {Le|La} faire sortir.
// Hors de la fiche, la confirmation du jeu (camp-dialog-ui.js, confirmGameAction ; Idan et Chatty, 2026-12-24).
assert.match(read("prototype-web/spell-study-ui.js"),/if\(!planned&&!confirme\)\{\s*confirmGameAction\(spellStudyStopQuestion\(study,m\),"Faire sortir",\(\)=>stopSpellStudy\(studyId,\{confirme:true\}\)\);\s*return;/);
assert.match(read("prototype-web/armor-study-ui.js"),/if\(!planned&&!confirme\)\{\s*confirmGameAction\(aptitudeStopQuestion\(study,m,course\),"Faire sortir",\(\)=>stopArmorStudy\(studyId,course,\{confirme:true\}\)\);\s*return;/);
// Les échanges : toutes les réponses de la fenêtre des échanges tombent dans la bulle de sa fiche (sinon, la fenêtre).
for(const f of ["armor-study-ui","deal-ui","lumber-ui","medic-ui","school-director-ui","spell-study-ui","steward-ui"])
  assert.match(read(`prototype-web/${f}.js`),/if\(!\(typeof ficheEchange==="function"&&ficheEchange\(m\)\)\) \$\("deal-talk-dialog"\)\.showModal\(\);/,f);
assert.match(read("prototype-web/deal-ui.js"),/\[data-deal-leave\]"\)\)\{ \$\("deal-talk-dialog"\)\.close\(\); if\(typeof ficheEchangeFin==="function"\) ficheEchangeFin\(\); return; \}/);
assert.match(ui,/new MutationObserver\(ficheEchangeSuivre\)\.observe\(box,\{childList:true,subtree:true,characterData:true\}\)/,"la bulle suit la relance");
assert.match(ui,/const boutons=\[\.\.\.\(box\?\.querySelectorAll\?\.\("button"\)\|\|\[\]\)\]\.filter\(b=>!b\.disabled&&b\.type!=="submit"\);/,"pas de bouton grisé");
// La fiche ouverte pour une scène se referme avec elle.
assert.match(ui,/else if\(ouvertePar\) \$\("character-dialog"\)\?\.close\?\.\(\);/);
// L'affecter à une salle (Idan, 2026-12-30 : « on change le conseil en ordre ») : par bâtiment, puis la salle ; la règle
// dans le jeu (campaign.js, assignTraining) ; affecté, « L'en retirer ».
assert.match(ui,/result=campaignRules\(\)\.assignTraining\(state,c\.id,code\);/);
assert.match(ui,/result=campaignRules\(\)\.removeTraining\(game\.campaign,c\.id\);/);
assert.equal(discussion.affecter,"L’affecter à une salle");
assert.equal(discussion.ordre_suivi,"{Il|Elle} s’y entraîne dès demain matin.");
for(const k of ["corvees","corvee_lumber","corvee_mine","corvee_palace","corvee_retirer","apprendre","apprendre_sort","apprendre_armor","apprendre_poison",
  "apprendre_monture","perfectionner","arreter","faire_sortir","dette","cachot","liberer","professeur","affecter","ordre_dit","ordre_retirer","ordre_repos_dit","ordre_repos"]) assert.ok(discussion[k],k);

// 15. La monture et le lieutenant (Idan, 2026-12-20 : « Oui, ajoute les deux ») : lui proposer une monture de l'Intendance
// (l'échange habituel, dans la bulle) ; à un lieutenant, lui confier quelqu'un à rendre plus courageux ou plus respectueux
// (une demande par jour, sa réponse le lendemain). Rien s'il n'y a rien à proposer : pas de bouton grisé.
assert.equal(discussion.proposer_monture,"Lui proposer un compagnon");
assert.match(ui,/if\(ficheMontures\(c\)\.length\) actions\.push\(\{cle:"montures",libelle:copy\.proposer_monture/);
assert.match(ui,/actions\.push\(\.\.\.ficheLieutenantDemandes\(c\)\);/);
assert.ok(ui.includes('if(cle.startsWith("monture:")) return ficheAction(c,()=>runDeal({member:c.id,slot:dealRules().INVENTORY,stock:cle.slice(8)}));'));
{
  const V=require("../prototype-web/full-sheet-view.js");
  const cap={id:0,name:"Aldric"},lt={id:1,name:"Argosh Sangnoir"},vark={id:2,name:"Vark Croc"},moa={id:3,name:"Moa Fer",sex:"F"};
  const company={captainId:0,roster:[cap,lt,vark,moa],stock:[{id:"m1",itemType:"mount",name:"Destrier"},{id:"x",itemType:"weapon",name:"Épée"}]};
  const demandes=[],vu=[];
  const jeu={game:{campaign:{company,day:3}},FICHE_VIEW:V,document:{readyState:"loading",addEventListener(){}}};
  require("node:vm").runInNewContext(ui,jeu);
  Object.assign(jeu,{
    stableRules:()=>({isMount:i=>i.itemType==="mount"}),
    dealRules:()=>({INVENTORY:"inventory",canDeal:(s,m)=>({ok:m!==moa})}),
    mountOfferOdds:()=>({label:"à apprivoiser : 6,4 % par jour"}),mountName:i=>i.name,
    lieutenantRules:()=>({isLieutenant:(s,m)=>m===lt,canRequest:(s,l,type,t)=>({ok:!t||(t===vark&&type==="courage")}),
      request:(s,id,type,cible)=>{ demandes.push([id,type,cible]); return {ok:true}; }}),
    lieutenantCopy:()=>({talk:{ask_courage:"Rends quelqu’un un peu plus courageux.",ask_respect:"Rends quelqu’un un peu plus respectueux.",
      order_courage:"Rends {cible} un peu plus {courageux|courageuse}.",accepted:["Compris. {cible}, je m’en occupe."],note:"Réponse demain matin."}}),
    lieutenantFill:(t,m,vars={})=>t.replace("{cible}",vars.cible||""),variantPhrase:l=>l[0],
    MercenairesRecruitDialogue:{firstName:m=>m.name.split(" ")[0],
      fill:(t,vars,f)=>t.replace("{cible}",vars.cible).replace("{courageux|courageuse}",f?"courageuse":"courageux")},
    isFemale:m=>m.sex==="F",saveGame(){},renderGame(){},ficheDiscuter:(c,o)=>vu.push([c.id,o])
  });
  assert.deepEqual(plain(jeu.ficheMontures(vark)),[{cle:"monture:m1",libelle:"Destrier — à apprivoiser : 6,4 % par jour"}]);
  assert.deepEqual(plain(jeu.ficheMontures(moa)),[],"il ne peut rien recevoir aujourd'hui");
  assert.deepEqual(plain(jeu.ficheLieutenantDemandes(vark)),[],"pas lieutenant");
  assert.deepEqual(plain(jeu.ficheLieutenantDemandes(lt)),[{cle:"lt:courage",libelle:"Rends quelqu’un un peu plus courageux."}],
    "personne à rendre plus respectueux : pas de question");
  assert.deepEqual(plain(jeu.ficheLieutenantCibles(lt,"courage")),[{cle:"lt-cible:courage:2",libelle:"Vark Croc"}],"ni lui, ni le capitaine");
  jeu.ficheLieutenantDemande(lt,"courage:2");
  assert.deepEqual(demandes,[[1,"courage",2]]);
  assert.deepEqual(lt.talkLog.map(l=>l.text).slice(-3),["Rends Vark un peu plus courageux.","Compris. Vark, je m’en occupe.","Réponse demain matin."]);
  assert.deepEqual(vu.at(-1),[1,undefined],"puis le menu");
}

// L'onglet Contrat validé (Idan, 2026-12-19 : « Valider le Contrat ») : un registre de comptes d'après la maquette de Chatty,
// sur tout le contenu : les dépenses sur le cuir rouge, les recettes et leur camembert de cuirs sur le parchemin, le bilan
// sur le velours vert.
{
  const b=data.blocs.find(x=>x.id==="co-registre"),r=data.rendus["co-registre"];
  assert.deepEqual([b.onglet,b.zone,b.x,b.y,b.w,b.h],["contrat","contenu",8,124,1566,940]);
  // Les images de l'onglet (assets/fiche/contrat/) ; le reste vient de la librairie (le cuir rouge, les ornements, la barre,
  // le petit rond doré, la plaque du cartouche).
  for(const f of ["parchemin-recettes","pied-bilan","anneau-kit-fin",...["rouge","ocre","violet","brun","pierre"].map(c=>"disque-cuir-"+c)])
    assert.ok(images.has(`assets/fiche/contrat/${f}.webp`),f);
  for(const f of ["cuirs/panneau-cuir-rouge","ornements/ornement-croix","ornements/laurier-gauche","ornements/laurier-droit","bordures/barre",
    "icones/rond-coche","cadre-dialogue/planche2-08"]) assert.ok(images.has(`assets/kit/${f}.webp`),f);
  // Ses pages s'appellent « feuille » : la fiche rapetisse toute « .page » qui déborde (ficheSerre), et les coins posés sur
  // le cadre en débordent.
  assert.doesNotMatch(r.html,/class="[^"]*\bpage\b/);
  assert.doesNotMatch(r.css,/\.page\b/);
  // Une part par source, chacune son disque de cuir ; une barre dorée entre deux parts ; le petit rond doré au centre, et
  // seulement s'il y a des barres.
  const parts=V.ficheCamembert([{cle:"missions",valeur:720},{cle:"bodyguard",valeur:160},{cle:"wood",valeur:120}],{r:150}).parts
    .map(p=>({...p,valeur:String(p.valeur),grande:p.pct>=5}));
  const contrat={capitaine:false,salaire:"24",prime:"150",entretien:null,qualite_prix:"12",rang:{rang:2,premier:false,sur:9},verse:"4 800",
    dette:null,augmentation:{de:"18",a:"24",il_y_a:"il y a 12 jours"},recettes:{total:"1 000",camembert:{r:150,parts}},depenses:"800",
    rentabilite:{txt:"+1",baisse:false},balance:{recettes_pct:100,depenses_pct:80,solde:"+200",perte:false},jours:"200"};
  const h=peindre("co-registre",{contrat});
  assert.deepEqual([...h.matchAll(/class="part part--(\w+)" style="--de:([\d.]+)%;--a:([\d.]+)%"/g)].map(m=>[m[1],Number(m[2]),Number(m[3])]),
    [["missions",0,72],["bodyguard",72,88],["wood",88,100]]);
  assert.equal((h.match(/class="barre"/g)||[]).length,3);
  assert.match(h,/<i class="moyeu"><\/i><i class="anneau"><\/i>/);
  for(const [cle,disque] of [["missions","rouge"],["bodyguard","ocre"],["palace","violet"],["wood","brun"],["stone","pierre"]])
    assert.match(r.css,new RegExp(`\\.part--${cle}\\{background-image:url\\("assets/fiche/contrat/disque-cuir-${disque}\\.webp"\\)\\}`),cle);
  assert.match(r.css,/\.pie:not\(:has\(\.barre\)\) \.moyeu\{display:none\}/);
  // « Dépenses » pour titre ; la dernière augmentation dans son cartouche ; sans dette, la place de « Reste à payer » est
  // gardée (« Versé » ne bouge pas).
  assert.match(h,/<h2 class="titre">Dépenses<\/h2>/);
  assert.match(h,/<b>18 → 24 PO (?:\/|&#x2F;) jour<\/b><small>il y a 12 jours<\/small>/);
  assert.match(h,/<div class="ligne ligne--vide" aria-hidden="true"><\/div>/);
  assert.doesNotMatch(peindre("co-registre",{contrat:{...contrat,dette:"320"}}),/ligne--vide/);
  // Une seule source : le cercle entier, sans barre.
  const seul=V.ficheCamembert([{cle:"missions",valeur:5}],{r:150}).parts.map(p=>({...p,valeur:"5",grande:true}));
  assert.equal((peindre("co-registre",{contrat:{...contrat,recettes:{total:"5",camembert:{r:150,parts:seul}}}}).match(/class="barre"/g)||[]).length,0);
  // Le parchemin à la hauteur du cuir visible (l'image du cuir a une marge transparente : 0,46 % en haut, 1,48 % en bas).
  assert.match(r.css,/\.recettes::before\{[^}]*inset:\.46% 0 1\.48%/);
  // Le bilan sur le fond d'Idan : ses colonnes suivent les deux filets dorés de l'image.
  assert.match(r.css,/\.bilan\{grid-column:1 \/ -1;display:grid;grid-template-columns:784px 361px minmax\(0,1fr\)/);
}

// Pas d'onglet Contrat pour le capitaine (Idan, 2026-12-10 : « L'onglet n'existe pas pour le capitaine, c'est le mieux ») :
// ni dans la barre, ni au clic ; arrivé par les flèches sur le Contrat, la fiche du capitaine revient à l'onglet par défaut.
{
  const debut=ui.indexOf("const FICHE_SANS_CAPITAINE="),fin=ui.indexOf("\n",ui.indexOf("const ficheOngletsBarre="));
  const fabrique=new Function("game","ficheData",ui.slice(debut,fin)+"\nreturn ficheOngletsBarre;");
  const tabs=[{id:"profil"},{id:"contrat"},{id:"historique"},{id:"discussions",barre:false}];
  const barre=fabrique({campaign:{company:{captainId:"cap"}}},()=>({onglets:tabs}));
  assert.deepEqual(barre({id:"m1"}).map(o=>o.id),["profil","contrat","historique"]);
  assert.deepEqual(barre({id:"cap"}).map(o=>o.id),["profil","historique"]);
  assert.deepEqual(barre().map(o=>o.id),["profil","contrat","historique"]);
  assert.match(ui,/onglets:ficheOngletsBarre\(c\),/);
  assert.match(ui,/const o=ficheOngletsBarre\(game\.sheetCharacter\)\.find\(o=>o\.id===cible\)/);
  assert.match(ui,/\|\|\(ficheEstCapitaine\(c\)&&FICHE_SANS_CAPITAINE\.has\(FICHE\.onglet\)\)\) FICHE\.onglet=data\.ouvert;/);
}

// La pastille d'état (Idan, 2026-12-20 : « court. Pas de montant d'xp. Juste "A la meule du ludus" ») : libre aujourd'hui
// mais à l'entraînement libre, la salle où il est, avec son bâtiment ; chaque bâtiment d'entraînement a son nom.
{
  assert.match(ui,/etat:ficheEtat\(c\),role:ficheRole\(c\)/);
  const src=ui.slice(ui.indexOf("function ficheLieuEntrainement"),ui.indexOf("function ficheEtat"));
  const copie=JSON.parse(read("data/reference/character-sheet-copy.json"));
  const lieu=new Function("game",src+"return ficheLieuEntrainement;")({referenceData:{characterSheetCopy:copie}});
  assert.equal(lieu({code:"ludus_force",building:"ludus",name:"La Meule"}),"À la Meule du Ludus");
  assert.equal(lieu({code:"ludus",building:"ludus",name:"Ludus"}),"Au Ludus");
  assert.equal(lieu({code:"magic_school",building:"magic_school",name:"École de magie"}),"À l’École");
  assert.equal(lieu({code:"magic_room_fire",building:"magic_school",name:"Salle du Feu",school:"Feu"}),"À la Salle du Feu");
  assert.equal(lieu({code:"survival_poison",building:"survival_academy",name:"L’Assommoir"}),"À l’Assommoir de l’Académie");
  assert.equal(lieu({code:"trainer_stables",building:"trainer_barn",name:"Les Écuries"}),"Aux Écuries de la Grange");
  assert.equal(lieu({code:"blade_short",building:"blade_circle",name:"Le Boudoir"}),"Au Boudoir du Cercle");
  assert.equal(lieu({code:"x",building:"inconnu",name:"X"}),"","un bâtiment sans nom : la pastille du jeu");
  const batiments=(j=>j.rows||j)(JSON.parse(read("data/reference/camp-buildings.json")));
  const aPlaces=r=>Boolean(r.places)||Number(r.places_par_niveau)>0;
  for(const r of batiments) if(!r.requiert&&(aPlaces(r)||batiments.some(x=>x.requiert===r.code&&aPlaces(x))))
    assert.ok(copie.camp.entrainement.batiments[r.code],"le nom du bâtiment d'entraînement "+r.code);
}

// La liste et la roue de l'onglet Compétences (Idan, 2026-12-20 ; doc 03, « La liste et la roue ») : les groupes de
// caractéristiques en tête (Vitesse avec le Mouvement, Défense sans la Régénération), les styles, une ligne par catégorie
// d'armes (les bâtons avec les armes contondantes : « Le B me semble bien »), Discrétion et Pièges avec la Perception ;
// chaque axe sur l'échelle de sa ligne ; la roue ouverte sur la catégorie de son arme préférée.
{
  const V=require("../prototype-web/full-sheet-view.js");
  const copie=JSON.parse(read("data/reference/character-sheet-copy.json")),skills=JSON.parse(read("data/reference/skills.json"));
  const enfants=p=>skills.rows.filter(r=>r.parent===p).map(r=>r.nom);
  const lignes=V.ficheListeLignes(copie.competences.liste,copie.stats_layout,copie.skills_layout,enfants);
  assert.deepEqual(lignes.map(l=>l.cle),["attaque","defense","vitesse","moral","magie","resistance","styles","lames-longues",
    "lames-courtes","armes-d-hast","armes-articulees","haches","armes-contondantes","boucliers","armes-de-tir","armes-a-feu","discretion"]);
  const L=cle=>lignes.find(l=>l.cle===cle);
  assert.deepEqual(L("vitesse").noms,["Vitesse","Initiative","Mouvement"]);
  assert.ok(!L("defense").noms.includes("Régénération"),"pas la Régénération");
  assert.deepEqual(L("discretion").noms,["Discrétion","Pièges","Perception"]);
  assert.equal(L("armes-contondantes").titre,"Armes contondantes et bâtons");
  assert.ok(["Bâton court","Bâton long","Massue"].every(n=>L("armes-contondantes").noms.includes(n)));
  assert.ok(!lignes.some(l=>l.cle==="batons"),"pas de ligne Bâtons");
  assert.ok(lignes.every(l=>l.noms.length>=3),"au moins trois axes par roue");
  assert.deepEqual(lignes.filter(l=>l.section).map(l=>l.cle),["styles","discretion"]);
  assert.deepEqual(["Résistance au feu","Résistance à la foudre","Protection contre le tranchant","Combat à deux armes","Boucliers","Épée longue"]
    .map(V.ficheAxeNom),["Feu","Foudre","Tranchant","Deux armes","Boucliers","Épée longue"]);
  // L'échelle d'un axe (echelle : le bord) ; les étiquettes gardent la vraie valeur.
  const equipement={base:57,lignes:[{nom:"Armure d’écailles",delta:"−14",malus:true}],total:43};
  const axes=[{cle:"a",nom:"A",valeur:100,echelle:200,moy:50,min:20,max:200,autres:true,bulle:true},
    {cle:"b",nom:"B",valeur:4,echelle:8,moy:2,min:1,max:8,autres:true,bulle:true},
    {cle:"c",nom:"C",valeur:50,moy:40,min:10,max:90,autres:true,equipement,bulle:true}];
  const r=V.ficheRoue(axes,V.ROUE_COMPETENCES),G=V.ROUE_COMPETENCES;
  assert.equal(r.vb,`0 0 ${G.w} ${G.h}`);
  const pts=r.lui.split(" ").map(p=>p.split(",").map(Number)),dist=([x,y])=>Math.round(Math.hypot(x-G.cx,y-G.cy));
  assert.deepEqual(pts.map(dist),[G.r/2,G.r/2,G.r/2].map(Math.round),"100 sur 200, 4 sur 8, 50 sur 100 : à mi-chemin");
  assert.deepEqual(r.etiquettes.map(e=>e.valeur),[100,4,50]);
  assert.deepEqual(r.etiquettes.map(e=>e.moitie),["haut","bas","bas"],"la bulle s'ouvre vers le centre");
  assert.equal(V.ficheRoue([{cle:"a",nom:"A",valeur:50}],V.ROUE_CAMP).lui,V.ficheRoue([{cle:"a",nom:"A",valeur:50,echelle:100}],V.ROUE_CAMP).lui,"sans échelle : 100");
  assert.match(ui,/\.\.\.\(k=>\(\{competences:k,liste_competences:ficheListeCompetences\(c,k\?\.armes\),/);
  assert.match(ui,/const preferee=\(armes\|\|\[\]\)\.map\(a=>lignes\.find\(L=>L\.type==="arme"&&L\.noms\.includes\(a\)\)\)\.find\(Boolean\)\|\|lignes\[0\];/);
  assert.match(ui,/if\(type==="arme"\) return shownSkillValue\(m,"martial",nom\);/);
  assert.match(ui,/if\(nom==="Mouvement"\) return moteur\?\.movementBase\?moteur\.movementBase\(\{character:m,activeSet:1\}\):NaN;/);
  assert.match(ui,/const echelle=parCompagnie\.has\(nom\)\?haut:Math\.max\(L\.type==="arme"\?Number\(ech\.arme\)\|\|200:Number\(ech\.defaut\)\|\|100,haut\);/);
  // Un métier de l'onglet Camp, métier + Artisanat, comme une arme (Idan, 2026-12-31) : 200.
  assert.deepEqual(copie.competences.liste.echelles,{defaut:100,arme:200,metier:200,compagnie:["Points de vie","Mouvement"]});
  // Le registre de compétences (2026-12-21) : sous le style et l'arme préférée ; une radio par ligne, la
  // roue de la ligne cochée à droite ; au survol d'un sommet, la moyenne, le min et le max des autres.
  const bloc=data.blocs.find(b=>b.id==="k-liste");
  assert.deepEqual([bloc.onglet,bloc.zone,bloc.x,bloc.y,bloc.w,bloc.h],["caracs","contenu",8,283,1114,781]);
  const haut=data.blocs.find(b=>b.id==="k-predilection");
  assert.ok(bloc.y>=haut.y+haut.h,"sous le style et l'arme préférée");
  assert.deepEqual([haut.x,haut.y,haut.w,haut.h],[8,124,1566,159]);
  // Les seules sources de teintes sont la culture courante et les neuf couleurs de Magie.
  for(const id of ["k-predilection","k-liste"])
    assert.ok(data.rendus[id].css.includes("background:var(--cuir-voile),var(--cuir-teinte),var(--cuir-texture);background-blend-mode:var(--cuir-modes)"));
  assert.ok(ui.includes("ref.cultureColors?.rows")&&ui.includes("--culture:${vue.couleur_culture"));
  const imageJeu=src=>assert.ok(fs.existsSync(path.join(ROOT,"prototype-web",src)),src);
  for(const style of Object.keys(copie.competences.styles)){
    const e=V.ficheEmbleme({branche:"guerrier",style});
    imageJeu(e.src);assert.ok(e.src.endsWith("/"+V.ficheSlug(style)+".webp"));assert.equal(e.ecole,null);
  }
  for(const famille of copie.skills_layout.tir) for(const arme of enfants(famille)){
    const e=V.ficheEmbleme({branche:"tir",arme:[arme]},famille);
    imageJeu(e.src);
    assert.ok(e.src.endsWith("/"+(famille==="Armes à feu"?"poudre":arme==="Arbalète"?"arbalete":"tir")+".webp"));
  }
  for(const ecole of Object.keys(copie.competences.ecoles)){
    const embleme=V.ficheEmbleme({branche:"magie",ecole}),cle=V.ficheSlug(ecole);
    assert.equal(embleme.ecole.src,"assets/pictos/ecole-"+cle+".webp");
    imageJeu(embleme.src);imageJeu(embleme.ecole.src);
    const bande=peindre("k-predilection",{competences:{embleme,style:"Mage",arme:"Deux bâtons courts"}});
    assert.ok(bande.includes('class="part part--'+cle+'"')&&bande.includes('grimoire.webp'));
    assert.ok(data.css_commun.includes(".part--"+cle+"{--ec:"),ecole);
  }
  assert.equal(V.ficheEmbleme({branche:"magie"}).ecole,null);
  // Les emblèmes en webp, comme les autres images de la fiche (Idan : « images webp ») ; plus de PNG dans le dossier.
  assert.deepEqual(fs.readdirSync(path.join(ROOT,"prototype-web/assets/fiche/competences")).filter(f=>!f.endsWith(".webp")),[]);
  const css=data.rendus["k-liste"].css;
  assert.match(css,/\.kl-choix:checked\+\.kl-ligne\+\.kr\{display:flex\}/);
  const roue=V.ficheRoue(axes,V.ROUE_COMPETENCES);
  const h=peindre("k-liste",{liste_competences:{lignes:[{cle:"attaque",titre:"Attaque",section:false,choisie:false,roue},
    {cle:"haches",titre:"Haches",section:true,choisie:true,roue}]}});
  assert.doesNotMatch(h,/\{\{|\}\}/);
  assert.match(h,/<input type="radio" name="kligne" id="kl-haches" class="kl-choix" checked><label class="kl-ligne kl-ligne--section" for="kl-haches">Haches<\/label><div class="kr">/);
  assert.match(h,/id="kl-attaque" class="kl-choix">/);
  assert.match(h,/<span class="e-autres"><strong>A<\/strong><span class="e-comp">Moyenne des autres : <b>50<\/b><br>De <b>20<\/b> à <b>200<\/b><\/span><\/span>/);
  // Son rang dans la compagnie au survol (Idan, 2026-12-22 : « Il manque au survol le rang dans la compagnie ») : comme
  // l'onglet Magie, « 1er », « 3e », sur les membres classés (au-dessus de 1), lui compris.
  const classe=(rang,classes)=>V.ficheRoue(axes.map(a=>({...a,rang,premier:rang===1,classes})),V.ROUE_COMPETENCES);
  const avecRang=r=>peindre("k-liste",{liste_competences:{lignes:[{cle:"attaque",titre:"Attaque",section:false,choisie:true,roue:r}]}});
  assert.match(avecRang(classe(1,8)),/à <b>200<\/b><br>Rang : <b>1<sup>er<\/sup><\/b> sur <b>8<\/b><\/span>/);
  assert.match(avecRang(classe(3,14)),/Rang : <b>3<sup>e<\/sup><\/b> sur <b>14<\/b>/);
  assert.doesNotMatch(h,/Rang :/,"pas classé (à 1), pas de rang");
  assert.match(ui,/rang,premier:rang===1,classes:rang\?comp\.sur\+1:0,/);
  // Au survol, le détail de l'équipement (Idan, 2026-12-20 : « au survol sur la roue ») : la base, chaque objet, le total.
  assert.match(h,/<span class="e-equip"><span class="eq-ligne"><span>Base<\/span><b>57<\/b><\/span><span class="eq-ligne eq-ligne--malus"><span>Armure d’écailles<\/span><b>−14<\/b><\/span><span class="eq-ligne eq-ligne--total"><span>Total<\/span><b>43<\/b><\/span><\/span>/);
  assert.match(h,/class="repere repere--gauche moitie--bas"/);
  assert.match(css,/\.moitie--bas \.e-autres\{top:auto;bottom:100%;margin:0 0 8px\}/);
  assert.match(ui,/const equipement=L\.type==="arme"\?null:ficheDetailEquipement\(eff\(c\)\[nom\]\);/);
  assert.match(ui,/return lignes\.length\?\{base:Math\.round\(Number\(effet\.base\)\|\|0\),lignes,total:Math\.round\(Number\(effet\.value\)\|\|0\)\}:null;/);
  // Les aptitudes (« C'est indispensable », ports d'armure compris) et l'aura du capitaine ou d'un lieutenant ; les conseils
  // de l'intendant (« un peu comme Magie ») : dans un volet posé sur les aptitudes.
  const geo=id=>(b=>[b.x,b.y,b.w,b.h])(data.blocs.find(b=>b.id===id));
  assert.deepEqual([geo("k-aptitudes"),geo("k-conseils")],[[1122,283,452,781],[1122,944,452,120]]);
  const apt=peindre("k-aptitudes",{aptitudes_competences:{ports:[{nom:"Légère",oui:true},{nom:"Lourde",oui:false}],
    aptitudes:[{nom:"Vision nocturne",texte:"Voit dans le noir."}],aucune:false,aura:{capitaine:true,lieutenant:false,bonus:25,portee:10}}});
  assert.ok(apt.includes('class="puce"')&&apt.includes('Légère<span class="statut">Maîtrisée'));
  assert.ok(apt.includes('class="puce puce--non"')&&apt.includes('Lourde<span class="statut">Non maîtrisée'));
  assert.ok(apt.includes('class="talent" tabindex="0"')&&apt.includes('<span class="e-autres"><b>Vision nocturne</b>Voit dans le noir.</span>'));
  assert.ok(apt.includes("<h3>Aura du capitaine</h3><strong>+25 en Courage</strong><i>Alliés à 10 cases ou moins</i>"));
  assert.ok(!apt.includes("avec-conseils"));
  assert.equal(peindre("k-conseils",{conseils_competences:null}),"");
  assert.match(peindre("k-aptitudes",{aptitudes_competences:{ports:[],aptitudes:[],aucune:true,aura:null}}),/<span class="ka-vide">Aucune aptitude\.<\/span>/);
  const cons=peindre("k-conseils",{conseils_competences:{nombre:3,intendant:"Elrion",de_intendant:"d’Elrion",armure:{en:"en armure lourde",lieu:"Académie de la survie"},
    arme:{nom:"Hache double",intendance:"Hache double",marchand:""},point:{nom:"esquive",intendance:"Bottes d’esquive",marchand:"",entrainement:"La Quintaine"}}});
  assert.ok(cons.includes('<details class="kc"><summary>')&&cons.includes("<b>3</b>")&&cons.includes("Retour aux aptitudes"));
  assert.match(cons,/Conseils d’Elrion/);
  assert.match(cons,/<b>Armure<\/b><p>Il serait meilleur en armure lourde s’il l’apprenait\.<\/p><p><span>Apprendre<\/span> Académie de la survie<\/p>/);
  assert.match(cons,/<b>Arme : Hache double<\/b><p><span>Intendance<\/span> Hache double<\/p><\/div>/);
  assert.match(cons,/<b>Point faible : esquive<\/b><p><span>Intendance<\/span> Bottes d’esquive<\/p><p><span>Entraînement<\/span> La Quintaine<\/p>/);
  assert.match(ui,/aptitudes_competences:ficheAptitudes\(c\),\s*conseils_competences:ficheConseilsCompetences\(c,k\)/);
  assert.match(ui,/if\(!intendant\|\|!k\|\|!c\?\.stats\) return null;/,"pas d'intendant, pas de conseils");
  assert.match(ui,/const candidats=\[\.\.\.\(k\.style_competence\?\[k\.style_competence\]:\[\]\),\.\.\.\(famille\?\[famille\]:\[\]\),\.\.\.stats\("attaque"\),\.\.\.stats\("defense"\)\];/);
  assert.match(ui,/const arme=manque\.length&&\(ou\(stock\)\.length\|\|ou\(marche\)\.length\)\?/,"seulement une arme qu'on peut avoir");
  assert.match(h,/<path class="bande" d="M/);
}

// Camp : l'établi compare chaque valeur à la compagnie. L'étendue et la moyenne
// ne forment un polygone que si tous les axes ont au moins un autre membre classé.
{
  const V=require("../prototype-web/full-sheet-view.js");
  const axes=[{cle:"a",nom:"A",valeur:50,moy:40,min:10,max:80},{cle:"b",nom:"B",valeur:70,moy:30,min:5,max:60},{cle:"c",nom:"C",valeur:20,moy:20,min:3,max:90}];
  const r=V.ficheRoue(axes,V.ROUE_CAMP);
  assert.equal(r.vb,"0 0 640 600");
  assert.match(r.bande,/^M[\d.,]+ L[\d.,]+ L[\d.,]+ Z M[\d.,]+ L[\d.,]+ L[\d.,]+ Z$/);
  assert.ok(r.min&&r.max);
  assert.equal(V.ficheRoue(axes.map((a,i)=>i?a:{...a,min:null}),V.ROUE_CAMP).bande,"","sans les autres sur un axe : pas de bande");
  assert.equal(V.ficheRoue([{cle:"a",nom:"A",valeur:50,moy:40,med:45}]).bande,"","l'onglet Magie : rien ne change");
  assert.match(ui,/camp:ficheCamp\(c\)/);
  assert.deepEqual(data.blocs.filter(b=>b.onglet==="camp").map(b=>[b.id,b.zone,b.x,b.y,b.w,b.h]),
    [["a-camp","contenu",8,124,1566,940]]);
  // L'établi vient de la bible comme les autres onglets (rendu a-camp) : plus de rendu à part dans l'export, et ses
  // anciennes cases (a-artisanat, a-conseil) n'y sont plus. Son fond : un webp léger, à la place du PNG de 2 Mo.
  assert.ok(!data.rendus["a-artisanat"]&&!data.rendus["a-conseil"]);
  assert.ok(!fs.existsSync(path.join(__dirname,"../scripts/fiche-camp.js")));
  assert.doesNotMatch(read("scripts/build-fiche-complete.js"),/fiche-camp/);
  assert.match(data.rendus["a-camp"].css,/url\("assets\/fiche\/camp\/etabli\.webp"\)/);
  assert.ok(fs.existsSync(path.join(__dirname,"../prototype-web/assets/fiche/camp/etabli.webp")));
  // Ses infobulles (Idan, 2026-12-20 : « corrige ses infobulles ») : la moyenne et l'étendue remplacent le rang sur
  // place, sans la petite bulle grise du navigateur (plus de <title>) ; le même texte reste lisible (aria-label).
  assert.doesNotMatch(data.rendus["a-camp"].html,/<title>/);
  assert.match(data.rendus["a-camp"].html,/aria-label="\{\{nom\}\} · \{\{t\.moyenne\}\} \{\{moy\}\}/);

  const skills=JSON.parse(read("data/reference/skills.json")).rows;
  const skillChildren=parent=>skills.filter(r=>r.parent===parent).map(r=>r.nom);
  // Un métier montre métier + Artisanat ; Artisanat n'a plus de chiffre (Idan, 2026-12-31 : « On fait comme pour les
  // armes, on cache le chiffre »). Le débutant n'a ni métier ni Artisanat : 1.
  const personnage=(id,v,artisanat=57)=>({id,skills:{camp:{"Transmission du savoir":63,Intendance:v,Médecine:38,Artisanat:artisanat},
    craft:Object.fromEntries(skillChildren("Artisanat").map(n=>[n,v]))}});
  const elle=personnage(1,56),autre=personnage(2,70),exAequo=personnage(3,56),debutant=personnage(4,1,0);
  const company={roster:[elle,autre,exAequo,debutant]};
  const referenceData={skills:{rows:skills},characterSheetCopy:JSON.parse(read("data/reference/character-sheet-copy.json"))};
  const jeu={game:{campaign:{company},referenceData},FICHE_VIEW:V,skillChildren,shownSkillValue:valeurMontree(referenceData),
    document:{readyState:"loading",addEventListener(){}}};
  require("node:vm").runInNewContext(ui,jeu);
  const camp=jeu.ficheCamp(plain(elle));
  assert.ok(!("artisanat" in camp),"plus de chiffre pour Artisanat");
  assert.equal(camp.competences.length,3);
  assert.equal(camp.metiers.length,8);
  assert.equal(camp.conseil,null);
  assert.equal(camp.competences[0].rang,1,"à égalité en tête");
  assert.deepEqual([camp.competences[1]].map(a=>[a.valeur,a.rang,a.sur,a.moy,a.min,a.max]),[[56,2,3,63,56,70]],
    "ni le double de la fiche ni les débutants");
  for(const a of camp.metiers) assert.deepEqual([a.valeur,a.rang,a.sur,a.moy,a.min,a.max],[113,2,3,120,113,127],"56 + 57");
  // Le bord de sa roue : 200, comme une arme (competences.liste.echelles.metier).
  assert.ok(camp.metiers.every(a=>a.echelle===200));
  assert.equal(jeu.ficheCamp(debutant).metiers[0].rang,null);
  assert.equal(new Set(camp.metiers.map(a=>[a.x,a.y].join(","))).size,8);
  const rendu=peindre("a-camp",{prenom:"Hildegard",camp});
  for(const cls of ["bande","moy","lui","anneau","rayon","point","repere"]) assert.ok(rendu.includes('class="'+cls),cls);
  assert.match(rendu,/<text x="812" y="285">Artisanat<\/text>\s*<\/g>/,"le titre seul, centré, sans chiffre");
  assert.equal((rendu.match(/class="rang"/g)||[]).length,11);
  assert.equal((rendu.match(/class="point"/g)||[]).length,9,"huit métiers et la légende");
  assert.match(rendu,/Moyenne des autres 63 · De 56 à 70/);
  assert.match(rendu,/&amp; Explosifs/);
  assert.doesNotMatch(rendu,/class="avis"|NaN|undefined/);
  // La légende reste en haut, de part et d'autre du titre, qu'il y ait un conseil ou non.
  assert.match(rendu,/class="legende">\s*<g transform="translate\(80 268\)">/);
  const conseil={titre:"Conseil de Cruxor",texte:"Hildegard ferait un bon médecin."};
  const avec=peindre("a-camp",{prenom:"Hildegard",camp:{...camp,conseil}});
  assert.match(avec,/class="avis".*Conseil de Cruxor.*un bon médecin/);
  assert.match(avec,/class="legende"/);
  company.roster=[elle,debutant];
  const partiel=jeu.ficheCamp(elle);
  assert.equal(partiel.competences[0].sur,2);
  assert.equal(partiel.metiers[0].rang,null);
  company.roster=[elle];
  const seul=peindre("a-camp",{camp:jeu.ficheCamp(elle)});
  assert.doesNotMatch(seul,/class="(?:rang|moy|bande|legende|avis)"|tabindex|NaN|undefined/);
  assert.ok(seul.includes('class="lui"'));
}

// 17. L'onglet Équipement (Idan, 2026-12-21 : « Intègre cet onglet au jeu » ; doc 05, « L'onglet Équipement ») : la tenue
// de Chatty sur cuir (2026-12-22, Idan : « Remplacer la silhouette »), le bilan, le tiroir (Inventaire, Comparer) ; la vue
// des valeurs ; les gestes ; une vraie fiche, avec le moteur du jeu.
{
  const copie=JSON.parse(read("data/reference/character-sheet-copy.json"));
  const slots=JSON.parse(read("data/reference/equipment-slots.json")).rows;
  // Tout vient de la bible : plus de silhouette ni de cases exportées ; la place des 23 cases est dans le CSS du rendu.
  assert.equal(data.equipement,undefined);
  assert.ok(!fs.existsSync(path.join(ROOT,"scripts/fiche-equipement.js")),"pas de source hors de la bible");
  assert.doesNotMatch(read("scripts/build-fiche-complete.js"),/silhouettes|fiche-equipement/);
  const cssTenue=data.rendus["e-silhouette"].css,place={},cote={};
  for(const [,s,x,y] of cssTenue.matchAll(/\[data-place=(\w+)\]\{left:(\d+)px;top:(\d+)px\}/g)) place[s]={x:+x,y:+y};
  for(const [,sel,t] of cssTenue.matchAll(/((?:\[data-place=\w+\],?)+)\{width:(\d+)px;height:\2px\}/g))
    for(const [,s] of sel.matchAll(/data-place=(\w+)/g)) cote[s]=+t;
  assert.deepEqual(Object.keys(place).sort(),slots.map(s=>s.id).sort());
  assert.deepEqual(Object.keys(cote).sort(),slots.map(s=>s.id).sort());
  const cases=Object.values(place).map((p,i)=>({...p,t:cote[Object.keys(place)[i]]}));
  for(const a of cases){
    assert.ok(a.x>=0&&a.y>=0&&a.x+a.t<=832&&a.y+a.t<=924);
    for(const b of cases) if(a!==b)
      assert.ok(a.x+a.t<=b.x||b.x+b.t<=a.x||a.y+a.t<=b.y||b.y+b.t<=a.y,"cases distinctes");
  }
  assert.match(data.rendus["e-silhouette"].html,/ data-place="\{\{place\}\}">/);
  assert.deepEqual(Object.keys(copie.equipement.courts),["head","armor","cape","amulet","gloves","belt","pants","boots"]);
  const geo=id=>(b=>[b.zone,b.x,b.y,b.w,b.h,b.onglet])(data.blocs.find(b=>b.id===id));
  assert.deepEqual([geo("e-silhouette"),geo("e-bilan"),geo("e-tiroir")],[["contenu",8,140,832,924,"equipement"],
    ["contenu",840,140,734,924,"equipement"],["contenu",8,140,1566,924,"equipement"]]);
  for(const id of ["e-silhouette","e-bilan","e-tiroir"]) assert.doesNotMatch(data.rendus[id].html,/ title=/,id+" : pas de bulle du navigateur");
  // Fermé, le tiroir laisse passer les clics vers la grille ; seules les poignées les prennent.
  assert.match(data.rendus["e-tiroir"].css,/:host,\.carte\{pointer-events:none\}/);
  assert.match(data.rendus["e-tiroir"].css,/#eq-ouvert:checked~#eq-inv:checked~\.inv/);
  // Les objets tels quels, sans « screen » qui les voilait ; une page de comparaison à la fois (Idan, 2026-12-22).
  for(const id of ["e-silhouette","e-bilan","e-tiroir"]) assert.doesNotMatch(data.rendus[id].css,/\.ic\{mix-blend-mode:screen\}/,id);
  assert.match(data.rendus["e-tiroir"].css,/\.tableau \.feuille\{display:flow-root\}\n[^\n]*\n\.tableau \.feuille\[hidden\]\{display:none\}/);
  assert.doesNotMatch(read("prototype-web/styles.css"),/\.item-card-art img\{mix-blend-mode:screen/);
  // La vue des valeurs : plus haut, mieux ; les mots de character-sheet-copy.json.
  const mots=copie.equipement;
  assert.deepEqual([[1,1],[4,4],[1,6]].map(v=>V.ficheEquipValeur({forme:"portee"},v,mots)),["Contact","4 cases","1 à 6 cases"]);
  assert.equal(V.ficheEquipValeur({forme:"plage"},[8,44],mots),"8 à 44");
  assert.equal(V.ficheEquipValeur({forme:"pourcent",signe:"−"},20,mots),"−20 %");
  assert.equal(V.ficheEquipValeur({forme:"prise"},"2 mains",mots),"Deux mains");
  assert.deepEqual([V.ficheEquipValeur({forme:"oui"},true,mots),V.ficheEquipValeur({forme:"oui"},null,mots)],["Oui","–"]);
  const cmp=V.ficheComparaison({groupes:[{groupe:"handicap",lignes:[{cle:"Magie",nom:"Magie",forme:"nombre",porte:-14,valeurs:[-54,0],types:null,
    types_essais:[null,null]}]},{groupe:"maniement",lignes:[{cle:"aura",nom:"Courage",forme:"pourcent",signe:"+",porte:null,valeurs:[10],types:null,types_essais:[null]}]}]},mots);
  assert.deepEqual(cmp.groupes.map(g=>g.nom),["Handicap","Maniement"]);
  assert.deepEqual(cmp.groupes[0].lignes[0].valeurs.map(v=>[v.texte,v.ecart?.texte,v.ecart?.moins]),[["−54","−40",true],["0","+14",false]]);
  assert.deepEqual([cmp.groupes[1].lignes[0].nom,cmp.groupes[1].lignes[0].porte.texte,cmp.groupes[1].lignes[0].valeurs[0].texte],["Courage des alliés","–","+10 %"]);
  // Le tiroir, peint : les poignées (le nombre d'épinglés), l'objet choisi (Équiper, l'épingle), Comparer.
  const tuile={id:"a",plein:true,src:"assets/x.webp",cadre:"assets/f.webp",icone:""};
  const peint=peindre("e-tiroir",{equipement:{tiroir:{haut:924,siens:false,compte:1,epingles:2,types:[{cle:"",nom:"Tout",on:true}],
    caracs:[{cle:"",nom:"Carac",on:true}],tris:[{cle:"tier",nom:"Tri : tier",on:true}],objets:[{...tuile,epingle:true,choisi:true}],
    impact:{porte:{plein:false,icone:"<svg></svg>"},choisi:{...tuile,nom:"Plates",categorie:"Lourde"},groupes:cmp.groupes,epingle:true,serre:true},
    comp:{porte:{plein:false,icone:""},tete:[{...tuile,nom:"Plates",categorie:"Lourde"}],vides:[{},{}],groupes:cmp.groupes}}}});
  assert.doesNotMatch(peint,/\{\{|\}\}|undefined/);
  for(const cle of ["inv","comp"]) assert.ok(peint.includes('data-eq-poignee="'+cle+'"'));
  assert.ok(peint.includes('data-eq="choisir:a" data-item="a"'));
  assert.ok(peint.includes('data-eq="equiper:a"'));
  assert.ok(peint.includes('data-eq="epingle:a"'));
  assert.ok(peint.includes('data-eq-select="type"'));
  assert.equal((peint.match(/class="mini libre"/g)||[]).length,2);
  // Les gestes et le branchement.
  assert.match(ui,/const FICHE_PONTS=\{\};/);
  assert.match(ui,/equipement:FICHE\.onglet==="equipement"\?ficheEquipement\(c\):null,/);
  assert.match(ui,/if\(\/\^e-\(silhouette\|bilan\|tiroir\)\$\/\.test\(b\.id\)\) ficheEquipBrancher\(root\);/);
  assert.match(ui,/event\.stopPropagation\(\);\n\s*openDealMenu\(cible,sheetDealMenu\(m,cible\.dataset\.eqCase\)\);/);
  assert.match(ui,/openDealMenu\(cible,siens\?inventoryDealMenu\(m,valeur\):memberStockMenu\(m,valeur\)\);/);
  assert.match(read("prototype-web/index.html"),/<script src="\/core\/equipment-effects\.js"><\/script>\n\s*<script src="\/core\/equipment-compare\.js"><\/script>/);
  const deal=read("prototype-web/deal-ui.js");
  assert.match(deal,/function memberStockMenu\(m,itemId\)\{/);
  assert.match(deal,/const choices=stockMemberChoices\(m,item\);/);

  // Une vraie fiche : le moteur, les règles et un mercenaire du générateur.
  const source=read("prototype-web/reference-data.js");
  const bloc=source.slice(source.indexOf("REFERENCE_FILES"),source.indexOf("};",source.indexOf("REFERENCE_FILES")));
  const ref=Object.fromEntries([...bloc.matchAll(/^\s*(\w+):\s*"([\w.-]+\.json)"/gm)].map(x=>[x[1],JSON.parse(read("data/reference/"+x[2]))]));
  const {createCombatEngine}=require("../game-core/combat-engine.js"),{createEquipmentEffects}=require("../game-core/equipment-effects.js");
  const {createMagicRules}=require("../game-core/magic.js"),{createItemCards}=require("../game-core/item-card.js");
  const MercenairesEquipmentCompare=require("../game-core/equipment-compare.js"),{createGenerator}=require("../game-core/mercenary-generator.js");
  const engine=createCombatEngine(ref),cartes=createItemCards({reference:ref});
  let seed=11;const generator=createGenerator(ref,{random:()=>((seed=(seed*16807)%2147483647)/2147483647),nameGenerator:(p,id)=>p+" "+id});
  const cap=generator.createCaptain({id:1}),m=generator.createMercenary({id:2,captain:cap});
  let n=0;const objet=(itemType,name,extra={})=>({id:"o"+(++n),itemType,name,tier:2,...extra});
  m.items=[objet("armor","Armure de cuir",{templateId:"armor:leather_armor",id:"cuir"}),objet("weapon","Massue",{id:"massue"}),objet("ring","Bague de la chance",{id:"bague"})];
  m.equipment={slots:{...Object.fromEntries(Object.keys(m.equipment?.slots||{}).map(s=>[s,null])),armor:"cuir",weapon_set_1_main:"massue"}};
  const stock=[objet("armor","Armure de plates",{templateId:"armor:plate_armor"}),objet("armor","Vêtements",{templateId:"armor:clothes"}),
    objet("armor","Brigandine",{templateId:"armor:brigandine"}),objet("armor","Gambison",{templateId:"armor:gambeson"}),objet("weapon","Hallebarde"),
    objet("potion","Potion de soins"),objet("mount","Destrier"),objet("manual","Manuel")];
  const company={captainId:1,roster:[cap,m],stock};
  const ctx=require("node:vm").createContext({game:{campaign:{company,day:3},referenceData:{...ref,ficheComplete:data,characterSheetCopy:copie}},
    FICHE_VIEW:V,document:{readyState:"loading",addEventListener(){}},MercenairesEquipmentCompare,
    combatEngine:()=>engine,equipmentEffectRules:()=>createEquipmentEffects({engine}),magicRules:()=>createMagicRules({reference:ref,combat:engine}),
    itemCardRules:()=>cartes,equipmentArt:i=>i.itemType==="armor"?"assets/a.webp":null,gearIcon:k=>`<svg data-k="${k}"></svg>`,
    gearKind:(slot,item)=>item?.itemType||slot.id||"pouch",itemPublicName:i=>i.name,isFemale:()=>false});
  require("node:vm").runInContext(ui,ctx);
  const vue=plain(ctx.ficheEquipement(m)),g=vue.grille;
  assert.equal(g.membre,true);
  const vide=V.ficheBilan({sets:[]},mots);
  assert.match(peindre("e-bilan",{equipement:{bilan:vide}}),/Sans arme/);
  assert.equal(g.cases.length,23);
  const kase=slot=>g.cases.find(k=>k.slot===slot);
  assert.deepEqual([kase("head").place,kase("head").court,kase("ring_1").court,kase("mount").place],["head","Tête","","mount"]);
  assert.deepEqual([kase("armor").plein,kase("armor").src,kase("head").plein,kase("head").icone],[true,"assets/a.webp",false,'<svg data-k="head"></svg>']);
  const tenue=peindre("e-silhouette",{equipement:vue});
  assert.equal((tenue.match(/data-eq-case=/g)||[]).length,23);
  assert.match(tenue,/data-eq-echange/);
  assert.match(peindre("e-bilan",{equipement:vue}),/Massue/);
  // Plus de Puissance ni de Pénétration d'armure (Idan, 2026-12-24 : on touche, puis on fait des dégâts) ; une ligne
  // Critique ; la protection de l'armure rejoint les résistances (« On fusionne »).
  assert.deepEqual(vue.bilan.lignes_sets.map(l=>l.nom),["Précision","Critique","Dégâts","Portée"]);
  assert.equal(vue.bilan.protection,undefined);
  assert.deepEqual(vue.bilan.resistances.slice(0,3).map(l=>l.nom),["Tranchant","Perforant","Contondant"]);
  assert.doesNotMatch(peindre("e-bilan",{equipement:vue}),/class="protection"/);
  // Le critique qui change selon le type : le meilleur type devant, en italique, et chaque type au survol.
  const crit=V.ficheBilan({sets:[{set:1,nom:"Épée",precision:80,critique:9.5,critiques:[{type:"tranchant",chance:5.4},{type:"perforant",chance:9.5}],
    degats:[2,8],types:["tranchant","perforant"],portee:[1,1]}]},mots,{precision:"Précision",critique:"Critique",degats:"Dégâts",portee:"Portée"});
  assert.deepEqual(crit.lignes_sets[1].valeurs[0],{texte:"9,5 %",petit:"",type:"perforant",survol:"Tranchant : 5,4 %\nPerforant : 9,5 %"});
  assert.match(peindre("e-bilan",{equipement:{bilan:crit}}),/class="pen" tabindex="0"><i class="pen-type">perforant<\/i> 9,5 %<span class="e-autres">/);
  assert.ok(!vue.bilan.resistances.some(l=>l.nom==="Acide"));
  assert.deepEqual(vue.bilan.handicap.map(l=>l.nom),["Vitesse","Esquive","Discrétion","Initiative","Magie"]);
  // L'Intendance : ni monture ni manuel ; les filtres présents ; tri par tier.
  const T=()=>plain(ctx.ficheEquipement(m).tiroir);
  assert.equal(T().compte,6);
  const added=Array.from({length:29},()=>objet("potion","Potion de soins"));
  stock.push(...added);
  assert.deepEqual([T().objets.length,T().apres,T().avant],[16,true,false]);
  require("node:vm").runInContext("FICHE.equip.page=2",ctx);
  assert.deepEqual([T().objets.length,T().debut,T().fin],[3,33,35]);
  stock.splice(-added.length);
  assert.equal(T().debut,1);
  const longues=Array.from({length:30},(_,i)=>({nom:String(i),porte:{petit:"Feu"},valeurs:[]}));
  const pages=plain(ctx.ficheEquipPages({groupes:[{nom:"Essai",lignes:longues}]}));
  assert.ok(pages.suite&&pages.pages.every(p=>p.groupes[0].lignes.length<=7));
  assert.deepEqual(pages.pages.flatMap(p=>p.groupes[0].lignes),longues);
  assert.deepEqual(T().types.map(t=>t.nom),["Tout","Armes","Armures","Fioles"]);
  require("node:vm").runInContext("FICHE.equip.type='armor'",ctx);
  assert.equal(T().compte,4);
  assert.ok(T().caracs.some(c=>c.nom==="Tranchant"));
  assert.ok(!T().caracs.some(c=>c.nom==="Acide"));
  require("node:vm").runInContext("FICHE.equip.carac='Feu'",ctx);
  assert.ok(T().objets.length>0&&T().objets.length<=4);
  require("node:vm").runInContext("FICHE.equip.carac=''",ctx);
  // Choisir : l'objet face à ce qu'il porte ; épingler trois armures ; une arme recommence la comparaison.
  const ids=T().objets.map(o=>o.id);
  require("node:vm").runInContext(`FICHE.equip.choisi=${JSON.stringify(ids[0])}`,ctx);
  const imp=T().impact;
  assert.equal(imp.porte.id,"cuir");
  // La protection de l'armure est dans les Résistances (Idan, 2026-12-24 : « On fusionne »).
  assert.ok(imp.groupes.some(x=>x.nom==="Résistances")&&imp.groupes.some(x=>x.nom==="Handicap"));
  for(const id of ids.slice(0,4)) ctx.ficheEquipEpingler(m,id);
  let t=T();
  assert.equal(t.epingles,3,"trois au plus");
  assert.deepEqual(t.comp.pages.flatMap(p=>p.groupes.flatMap(g=>g.lignes)),t.comp.groupes.flatMap(g=>g.lignes));
  const comparatif=peindre("e-tiroir",{equipement:{tiroir:t}});
  assert.match(comparatif,/Armure de plates|Gambison/);
  assert.match(comparatif,/Résistances/);
  assert.doesNotMatch(comparatif,/>Protection</,"la protection de l'armure est dans les Résistances");
  assert.doesNotMatch(comparatif,/undefined|NaN|Tri : tier/);
  assert.deepEqual([t.comp.tete.length,t.comp.vides.length,t.comp.porte.id],[3,0,"cuir"]);
  assert.ok(t.comp.groupes.flatMap(x=>x.lignes).every(l=>l.valeurs.length===3));
  ctx.ficheEquipEpingler(m,t.comp.tete[0].id);
  assert.equal(T().epingles,2,"désépingler");
  require("node:vm").runInContext("FICHE.equip.type=''",ctx);
  ctx.ficheEquipement(m);
  ctx.ficheEquipEpingler(m,stock.find(i=>i.name==="Hallebarde").id);
  t=T();
  assert.deepEqual([t.epingles,t.comp.porte.id],[1,"massue"],"une arme : une nouvelle comparaison, face à son arme");
  assert.ok(t.comp.groupes.some(x=>x.nom==="Maniement"));
  // L'essai d'une hallebarde retire l'écu sur la copie uniquement.
  const ecu=objet("weapon","Écu",{category:"Boucliers"});
  m.items.push(ecu);
  m.equipment.slots.weapon_set_1_off=ecu.id;
  ctx.hallebarde=stock.find(i=>i.name==="Hallebarde");
  require("node:vm").runInContext("FICHE.equip.choisi=hallebarde.id",ctx);
  const essai=T();
  assert.equal(essai.impact.range,"Écu");
  assert.equal(m.equipment.slots.weapon_set_1_off,ecu.id);
  assert.match(peindre("e-tiroir",{equipement:{tiroir:essai}}),/À ranger · Écu/);
  m.equipment.slots.weapon_set_2_main=ctx.hallebarde.id;
  m.items.push(ctx.hallebarde);
  const deux=plain(ctx.ficheEquipement(m));
  assert.equal(deux.grille.cases.find(k=>k.fantome).slot,"weapon_set_2_main");
  assert.match(peindre("e-silhouette",{equipement:deux}),/>2 mains</);
  m.items.pop();
  m.equipment.slots.weapon_set_2_main=null;
  // Les siens : ce qu'il possède sans le porter.
  require("node:vm").runInContext("FICHE.equip.source='siens'",ctx);
  assert.deepEqual(T().objets.map(o=>o.id),["bague"]);
  // Hors de la compagnie : la grille et le bilan, pas de tiroir.
  company.roster=[cap];
  assert.equal(ctx.ficheEquipement(m).tiroir,null);
  assert.doesNotMatch(peindre("e-silhouette",{equipement:plain(ctx.ficheEquipement(m))}),/data-eq-echange/);
  company.roster=[cap,m];
}

// 18. Les textes au survol des aptitudes (Idan, 2026-12-21 : « Tu veux bien me les écrire ? » ; « Vol a un texte, mais je
// pense qu'on peut le réécrire ») ; le nom trop long rétrécit dans le cartouche (« Grishka Croc-d'Obsidienn »).
{
  const copie=JSON.parse(read("data/reference/character-sheet-copy.json")).skills_usage;
  for(const nom of ["Empoisonnement des armes","Vision nocturne"]) assert.ok(copie[nom],nom+" : un texte au survol");
  assert.match(copie["Empoisonnement des armes"],/fiole de poison.*action rapide.*pas les armes à feu/);
  const vol=JSON.parse(read("data/reference/terrain-skills.json")).rows.find(r=>r.code==="vol");
  assert.equal(vol.description,"Vole au-dessus du décor : chaque case lui coûte 1 point de mouvement. Charge par les airs. Monté, c’est sa monture qui compte.");
  assert.ok(ui.includes("else if(a.texte&&!aptitudes.find(x=>x.nom===a.nom).texte) aptitudes.find(x=>x.nom===a.nom).texte=a.texte;"));
  assert.match(ui,/for\(const nom of root\.querySelectorAll\("h1\.nom"\)\)\{/);
  assert.match(ui,/const place=\(carte\?\.clientWidth\|\|0\)-2\*\(\(crayon\?\.offsetWidth\|\|0\)\+22\);/);
}

// 19. L'onglet Monture (Idan, 2026-12-21 : « Donc faut ses compétences. Ses montures et quand on clique sur une des
// montures, on a le détail de la monture » ; « Affichons les neufs ») : les blocs de la bible ; la vue sur une vraie
// compagnie (stables.js, taming.js, stable-ui.js) ; le rendu ; les gestes.
{
  const geo=id=>(b=>[b.zone,b.x,b.y,b.w,b.h,b.onglet])(data.blocs.find(b=>b.id===id));
  assert.deepEqual([geo("k-animal"),geo("mo-montures"),geo("mo-detail")],[["contenu",8,124,1566,200,"monture"],
    ["contenu",8,324,400,740,"monture"],["contenu",8,324,1566,740,"monture"]]);
  for(const id of ["k-animal","mo-montures","mo-detail"]) assert.doesNotMatch(data.rendus[id].html,/ title="[^{]/,id+" : pas de bulle du navigateur");
  for(const id of ["mo-montures","mo-detail"]){
    for(const sens of [-1,1]) assert.ok(data.rendus[id].html.includes('data-tour="'+sens+'"'));
    assert.doesNotMatch(data.rendus[id].css,/overflow(-y)?:\s*(auto|scroll)/);
  }
  assert.ok(data.rendus["k-animal"].css.includes("background:var(--cuir-voile),var(--cuir-teinte),var(--cuir-texture);background-blend-mode:var(--cuir-modes)"));
  const copie=JSON.parse(read("data/reference/character-sheet-copy.json"));
  assert.deepEqual(Object.keys(copie.monture.statuts),["equipee","apprivoisee","a_apprivoiser","grange","repos"]);

  const source=read("prototype-web/reference-data.js");
  const bloc=source.slice(source.indexOf("REFERENCE_FILES"),source.indexOf("};",source.indexOf("REFERENCE_FILES")));
  const ref=Object.fromEntries([...bloc.matchAll(/^\s*(\w+):\s*"([\w.-]+\.json)"/gm)].map(x=>[x[1],JSON.parse(read("data/reference/"+x[2]))]));
  // Un catalogue d'essai : un avatar de destrier ; les autres types attendent les images d'Idan.
  ref.mountAvatars={rows:[{code:"destrier",avatars:[{id:"destrier-1",carre:"assets/montures/destrier/destrier-1-carre.webp",
    portrait:"assets/montures/destrier/destrier-1-portrait.webp"}]}]};
  const {createGenerator}=require("../game-core/mercenary-generator.js");
  const {createStableRules}=require("../game-core/stables.js"),{createTamingRules}=require("../game-core/taming.js");
  let seed=23;const random=()=>((seed=(seed*16807)%2147483647)/2147483647);
  const generator=createGenerator(ref,{random,nameGenerator:(p,id)=>p+" "+id});
  const cap=generator.createCaptain({id:1}),m=generator.createMercenary({id:2,captain:cap}),autre=generator.createMercenary({id:3,captain:cap});
  m.people="Humain";
  m.skills.animal={...m.skills.animal,"Compagnon animal":34,"Équidés":41};
  autre.skills.animal={...autre.skills.animal,"Compagnon animal":20,"Équidés":12};
  const state={day:5,company:{captainId:1,roster:[cap,m,autre],stock:[],camp:{buildings:{trainer_barn:{level:1}}}}};
  const stables=createStableRules({reference:ref,random,camp:{buildingLevel:()=>1}});
  const taming=createTamingRules({reference:ref,random,camp:{buildingLevel:()=>1}});
  const rows=ref.mounts.rows;
  const donne=(code,extra={})=>{const r=rows.find(x=>x.code===code);
    const it={id:"mo-"+code,templateId:"mount:"+code,name:r.nom,itemType:"mount",slot:"mount",category:r.espece,mountCode:code,owner:m.id,...extra};
    stables.welcome(state,it);m.items.push(it);return it;};
  m.items=(m.items||[]).filter(i=>i.itemType!=="mount");
  const destrier=donne("destrier",{tamedBy:m.id}),licorne=donne("licorne");
  donne("loup",{tamedBy:m.id,recovery:{kind:"wounded",daysLeft:3}});donne("pegase",{tamedBy:m.id});donne("triceratops");
  m.equipment={slots:{...(m.equipment?.slots||{}),mount:destrier.id}};
  assert.equal(taming.start(state,m.id,"mo-triceratops").ok,true);
  const icones=read("prototype-web/ui.js"),debut=icones.indexOf("const STAT_ICONS={");
  const STAT_ICONS=Object.fromEntries([...icones.slice(debut,icones.indexOf("};",debut)).matchAll(/^  "([^"]+)":/gm)].map(x=>[x[1],""]));
  const carte=read("prototype-web/item-card-ui.js"),dr=carte.slice(carte.indexOf("function damageRange("),carte.indexOf("const RANGED_CATEGORIES"));
  const ctx=require("node:vm").createContext({game:{campaign:state,referenceData:{...ref,ficheComplete:data,characterSheetCopy:copie}},
    shownSkillValue:valeurMontree(ref),FICHE_VIEW:V,document:{readyState:"loading",addEventListener(){}},campaignRules:()=>({stableRules:stables,tamingRules:taming}),
    fmt:n=>Number.isFinite(n)?String(Math.round(n)):"—",gearIcon:k=>`<svg data-k="${k}"></svg>`,STAT_ICONS,
    renamable:c=>Boolean(state.company.roster.some(x=>x===c))});
  require("node:vm").runInContext(dr,ctx);
  require("node:vm").runInContext(read("prototype-web/stable-ui.js"),ctx);
  require("node:vm").runInContext(ui,ctx);
  const vue=()=>plain(ctx.ficheMonture(m));
  let v=vue();
  // Ses compétences : Compagnon animal, puis les neuf familles de skills.json ; la compagnie au survol (les autres). Une
  // famille montre famille + Compagnon animal ; Compagnon animal, en tête, n'a plus de chiffre (Idan, 2026-12-31).
  assert.deepEqual(v.competences.map(c=>c.nom),["Compagnon animal","Rapaces","Canidés","Bêtes à cornes","Équidés","Papillons",
    "Dragons","Grands monstres","Araignées géantes","Félins"]);
  assert.deepEqual(v.competences[0],{nom:"Compagnon animal",categorie:true,active:false});
  assert.equal(v.competences[4].valeur,75,"41 + 34");
  // Les autres : le capitaine et l'autre mercenaire, 12 + 20 (ficheComparer ignore les valeurs à 1 ou moins).
  assert.ok(v.competences[4].comp.max>=32);
  // Ses montures, et leur statut ; la première choisie par défaut.
  assert.deepEqual(v.montures.map(x=>[x.espece,x.statut,x.choisie]),[["Destrier","Équipé",true],["Licorne","À apprivoiser",false],
    ["Loup","Au repos",false],["Pégase","Apprivoisé",false],["Tricératops","À la Grange",false]]);
  assert.ok(v.montures.every(x=>x.nom&&x.nom!==x.espece),"un nom donné à l'arrivée");
  assert.deepEqual([v.montures[0].src,v.montures[0].icone,v.montures[1].src],["assets/montures/destrier/destrier-1-carre.webp",'<svg data-k="mount"></svg>',""]);
  assert.equal(v.montures[1].icone,'<svg data-k="mount"></svg>',"sans avatar : le cadre provisoire");
  // Le détail du destrier : sa fiche, son attaque, l'ordre des caractéristiques de la fiche d'un mercenaire.
  let d=v.detail;
  assert.deepEqual([d.espece,d.famille,d.statut,d.alignement,d.entretien,d.logement,d.apprivoiser,d.trop_grand,d.renommable],
    ["Destrier","Équidés","Équipé","Neutre","10 PO par jour","Écuries","","",true]);
  assert.equal(d.portrait,"assets/montures/destrier/destrier-1-portrait.webp");
  assert.deepEqual(d.attaque,{nom:"Sabots",degats:"10 à 80 PV",penetration:"Contondant"},"le type de son coup, sans pénétration");
  assert.deepEqual(d.caracs.map(c=>c.nom).slice(0,6),["Force","Constitution","Dextérité","Vitesse","Endurance","Esquive"]);
  // Les trois résistances physiques détaillées, comme un mercenaire (Idan, 2026-12-24 : « On les détaille comme les
  // mercenaires »).
  assert.deepEqual(d.resistances.map(r=>r.nom),["Tranchant","Perforant","Contondant","Feu","Froid","Foudre","Poison"]);
  assert.deepEqual(d.competences.map(c=>c.nom),["Armes naturelles","Sabots","Discrétion","Intimidation"]);
  // La licorne : sa chance d'un jour, son sort ; le loup au repos ; le pégase vole ; le tricératops : trop grand ? non, compagnon.
  require("node:vm").runInContext("FICHE.choix.monture='mo-licorne'",ctx);
  d=vue().detail;
  assert.match(d.apprivoiser,/^\d+(,\d)? % par jour$/);
  assert.equal(d.apprivoiser,require("node:vm").runInContext("pct",ctx)(taming.oddsFor(state,m,licorne).chance)+" % par jour");
  assert.deepEqual(d.sorts.length,1);
  require("node:vm").runInContext("FICHE.choix.monture='mo-loup'",ctx);
  d=vue().detail;
  assert.deepEqual([d.statut,d.etat,d.logement],["Au repos","Blessé, 3 j","Chenil"]);
  assert.deepEqual(d.particularites.map(x=>x.nom),["Non montable"],"le loup : non montable (Idan, 2026-12-27)");
  require("node:vm").runInContext("FICHE.choix.monture='mo-pegase'",ctx);
  assert.deepEqual(vue().detail.particularites.map(x=>x.nom),["Vol","Charge aérienne"]);
  // Trop grand pour la monter : un peuple plus grand que la bête (combat-engine.js, canRide).
  m.people=ref.peoples.rows.reduce((a,b)=>(Number(b.places_dortoir)||1)>(Number(a.places_dortoir)||1)?b:a).nom;
  assert.equal(vue().detail.trop_grand,copie.monture.trop_grand);
  m.people="Humain";
  // Le rendu : sans balise oubliée ; le choix et le crayon ; l'avatar ou le cadre provisoire.
  require("node:vm").runInContext("FICHE.choix.monture=null",ctx);
  v=vue();
  const k=peindre("k-animal",{monture:v}),liste=peindre("mo-montures",{monture:v}),detail=peindre("mo-detail",{monture:v});
  for(const html of [k,liste,detail]) assert.doesNotMatch(html,/\{\{|\}\}|undefined/);
  assert.equal((k.match(/tabindex="0"/g)||[]).length,9,"les neuf familles ; pas Compagnon animal");
  assert.match(k,/<div class="c c--tete">\s*<span class="n">Compagnon animal<\/span>\s*<\/div>/,"ni chiffre ni survol");
  assert.match(k,/Moyenne des autres : <b>\d+<\/b><br>De <b>\d+<\/b> à <b>\d+<\/b>/);
  assert.deepEqual(v.competences.filter(c=>c.active).map(c=>c.nom),["Équidés"]);
  assert.match(liste,/aria-pressed="true" data-mo-choisir="mo-destrier"/);
  assert.match(liste,/data-avatar src="assets(&#x2F;|\/)montures(&#x2F;|\/)destrier(&#x2F;|\/)destrier-1-carre\.webp"/);
  assert.match(liste,/data-mo-choisir="mo-licorne">\s*<span class="av"><svg data-k="mount"><\/svg><\/span>/);
  assert.match(detail,/data-mo-renommer="mo-destrier" aria-label="Renommer"/);
  assert.match(detail,/aria-label="[^"]+" data-mesure>Contondant</,"le type de son coup");
  assert.match(detail,/data-vue="stats"/);
  assert.equal(v.filtrable&&v.pages,true);
  assert.deepEqual(v.filtres.map(x=>[x.nom,x.n]),[["Bêtes à cornes",1],["Canidés",1],["Équidés",3]]);
  const filtrer=nom=>require("node:vm").runInContext("FICHE.choix.familleMonture="+JSON.stringify(nom),ctx);
  filtrer("Canidés");
  const chiens=vue();
  assert.equal(chiens.detail.id,"mo-loup");
  assert.deepEqual([chiens.seule,chiens.filtrable,chiens.pages,chiens.montures.length],[false,true,false,1]);
  assert.match(peindre("mo-montures",{monture:chiens}),/data-famille="Canidés" aria-pressed="true"/);
  filtrer("Famille disparue");
  assert.equal(vue().filtre,"");
  filtrer("");
  const items=m.items;
  m.items=[licorne];
  const unique=vue(),solo=peindre("mo-detail",{monture:unique});
  assert.equal(peindre("mo-montures",{monture:unique}),"");
  assert.equal(unique.seule,true);
  assert.match(solo,/class="md solo"/);
  assert.match(solo,/Création de double/);
  assert.equal(unique.detail.sorts[0].picto,"assets/pictos/ecole-illusion.webp");
  assert.doesNotMatch(solo,/data-vue=/);
  assert.equal((solo.match(/class="val"/g)||[]).length,14+unique.detail.competences.length);
  m.items=[];
  const sans=vue();
  assert.equal(sans.detail,null);
  assert.match(peindre("mo-detail",{monture:sans}),/Aucun compagnon/);
  assert.equal(peindre("mo-montures",{monture:sans}),"");
  assert.equal(sans.competences.length,10);
  donne("papillon_telepathe",{petName:"<Songe>"});
  const papillon=peindre("mo-detail",{monture:vue()});
  assert.match(papillon,/&lt;Songe&gt;/);
  assert.doesNotMatch(papillon,/class="combat"|class="sorts"/);
  m.items=items;
  // Les gestes (ficheClic) ; le branchement de la vue.
  assert.match(ui,/monture:FICHE\.onglet==="monture"\?ficheMonture\(c\):null,/);
  assert.match(ui,/const monture=\/\^mo-\(montures\|detail\)\$\/\.test\(bloc\|\|""\)&&chemin\.find\(n=>n\.dataset\?\.moChoisir\|\|n\.dataset\?\.moRenommer\);/);
  assert.match(ui,/if\(el\.dataset\.moChoisir\)\{ FICHE\.choix\.monture=el\.dataset\.moChoisir; return renderFicheComplete\(c\); \}/);
  assert.match(ui,/if\(texte!=null&&stableRules\(\)\?\.rename\(game\.campaign,item\.id,texte\)\?\.ok\) saveGame\(\);/);
  // Hors de la compagnie : pas de crayon.
  state.company.roster=[cap,autre];
  assert.equal(vue().detail.renommable,false);
  state.company.roster=[cap,m,autre];
}

// Lui conseiller une salle : le seul nom de la salle (Idan, 2026-12-27 : « En fait, mets juste le nom de la salle »).
assert.match(ui,/const ficheSalleLibelle=room=>room\.label\|\|room\.name;/);
assert.match(ui,/salles\.push\(\{cle:"salle:"\+room\.code,libelle:ficheSalleLibelle\(room\)\}\)/);
assert.doesNotMatch(ui,/\$\{room\.label\} · \$\{room\.trains\}/,"plus de « · ce qu'elle entraîne »");

// Peut-on lui parler ? Une seule règle, celle du bouton Discuter (Idan, 2026-12-27 : « Fait la même regle que le bouton
// discuter ») : ficheAuCamp sur ficheEtat, le texte du bouton grisé de la bible (v-discuter, absent). L'icône de discussion
// des cartes de directeur la lit (ficheParlable).
{
  assert.equal(V.ficheAuCamp({kind:"away"}),false);
  assert.equal(V.ficheAuCamp({kind:"available"}),true);
  assert.match(read("prototype-web/full-sheet-view.js"),/au_camp:ficheAuCamp\(etat\)/,"le bouton lit la même règle");
  const bout=ui.slice(ui.indexOf("function ficheParlable"),ui.indexOf("// ---- L'onglet Camp ----"));
  const etats=new Map([[1,{kind:"away",label:"En mission"}],[2,{kind:"available",label:"Disponible"}]]);
  const ficheParlable=new Function("FICHE_VIEW","ficheEtat","ficheData","Mustache",bout+"\nreturn ficheParlable;")(
    V,c=>etats.get(c.id),()=>data,Mustache);
  const absent=data.rendus["v-discuter"].textes.absent.replace("{{prenom}}","Ragash");
  assert.deepEqual(ficheParlable({id:1,name:"Ragash Dent-noire",firstName:"Ragash"}),{ok:false,raison:absent});
  assert.deepEqual(ficheParlable({id:2,name:"Goruk"}),{ok:true,raison:""});
}

console.log("Fiche complète d'après la bible — OK");

// Le cartouche du nom, le même sur la fiche complète, la fiche au survol et le pop-up (Idan, réponse D4) : la fiche
// complète passe par la recette de culture-cuirs.js, avec les réglages du kit (plus de réglage à part dans la bible).
{
  const js=fs.readFileSync(path.join(__dirname,"..","prototype-web","full-sheet-ui.js"),"utf8");
  const fn=js.slice(js.indexOf("function ficheCuir("),js.indexOf("function ficheCuirVars("));
  assert.match(fn,/CultureCuirs\.cartouche\(CultureCuirs\.source\(f\?\.key,\{kit,barre\}\),h\+"px"\)/);
  assert.doesNotMatch(fn,/ficheData\(\)\?\.cuirs/,"le réglage du kit, pas celui de la bible");
}

// Les title des blocs de la bible deviennent la bulle du jeu (Idan : pas de title natif), sauf s'ils répètent le texte
// de l'élément ; picto-ui.js trouve la bulle dans le shadow DOM des blocs.
{
  const js=fs.readFileSync(path.join(__dirname,"..","prototype-web","full-sheet-ui.js"),"utf8");
  const fn=js.slice(js.indexOf("function ficheNettoie("),js.indexOf("function ficheNavigation("));
  assert.match(fn,/querySelectorAll\("\[title\]"\)/);
  assert.match(fn,/el\.removeAttribute\("title"\)/);
  assert.match(fn,/texte\.trim\(\)===el\.textContent\.trim\(\)\) continue;/);
  assert.match(fn,/el\.setAttribute\("data-bulle",texte\)/);
}

// La bible sur les règles communes du jeu (audit, étape 3) : « Discuter » grisé lit le grisé commun (commun.css, ses
// valeurs en repli pour la page de la bible) ; le bouton du tiroir Équipement est découpé en neuf morceaux.
{
  const fc=require("../data/reference/fiche-complete.json");
  const vd=fc.rendus["v-discuter"].css,et=fc.rendus["e-tiroir"].css;
  assert.match(vd,/\.bouton--off\{color:var\(--grise-texte,rgba\(240,211,149,\.45\)\);text-shadow:none;cursor:var\(--grise-curseur,default\)\}/);
  assert.match(vd,/\.bouton--off::before\{filter:var\(--grise-filtre,saturate\(\.6\) brightness\(\.82\)\) drop-shadow/);
  assert.doesNotMatch(et,/bouton-(brun|rouge)\.webp"\) center\/100% 125%/,"plus d'image étirée");
  // Rouge partout (Idan, 2026-12-27 : « Rouge partout »), plus lumineux au survol.
  assert.match(et,/\.bouton-eq::after\{[^}]*border-image:url\("assets\/creation\/bouton-rouge\.webp"\) 64 128 fill/);
  assert.match(et,/\.bouton-eq:not\(:disabled\):hover::after\{filter:brightness\(1\.13\)/);
  for(const [id,r] of Object.entries(fc.rendus)) assert.doesNotMatch(r.css,/bouton-brun/,id+" : plus de bouton brun");
}
