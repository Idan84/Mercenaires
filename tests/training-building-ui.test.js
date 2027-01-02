"use strict";
// node tests/training-building-ui.test.js
// Le gabarit des bâtiments d'entraînement (Idan, 2026-12-26 : « Gabarit sur le Ludus ») : le parchemin du bâtiment, sa
// fenêtre Construction des salles, ses salles par le menu du lieu en bas à droite, Échap ; le Ludus, puis le Cercle des
// Fines Lames, la Tour de guet et la Caverne de la terreur ; ceux qui ont une fonction en plus gardent leur page.
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const web=path.join(__dirname,"../prototype-web");
const rows=require("../data/reference/camp-buildings.json").rows;
const levels={ludus:3,ludus_force:2},work={},classes={},events={};
let effects={};
const box={innerHTML:"",classList:{toggle(key,on){classes[key]=on;},contains:key=>Boolean(classes[key])},
  style:{setProperty(key,value){this[key]=value;}},
  addEventListener(type,fn){events[type]=fn;},querySelector(){return null;}};
const rules={
  expeditionOf:()=>null,campBuildingRow:code=>rows.find(r=>r.code===code),campBuildingCodes:()=>rows.map(r=>r.code),
  buildingLevel:(c,key)=>levels[key]||0,buildingWork:(c,key)=>work[key],campBuildingEffects:()=>effects,
  buildingPlaces:(c,key)=>levels[key]?1+Math.floor(levels[key]/2):0,
  // Les places à un niveau donné (campaign.js) : la brique « Améliorer » dit celles que le niveau suivant ajoute.
  buildingPlacesAt:(key,level)=>level>0?1+Math.floor(level/2):0,
  trainingRooms:()=>Object.keys(levels).filter(k=>levels[k]).map(code=>({code,building:"ludus",label:code})),captainTraining:()=>null,
  // L'affectation (Idan, 2026-12-30) : personne d'affecté.
  roomAssignees:()=>[],roomPlacesUsed:()=>0,schoolEntryOf:()=>null,trainingRoomOf:()=>null,canAssignTraining:()=>({ok:true}),
  // Une salle à la fois (campaign.js) : la salle du Ludus en chantier, et busy pour les autres.
  roomInWork(c,parent,except=null){
    const code=rows.filter(r=>r.requiert===parent).map(r=>r.code).find(key=>key!==except&&work[key]);
    return code?{code,name:rows.find(r=>r.code===code).nom,construction:work[code]}:null;
  },
  nextBuildingLevel(c,key){
    const level=(levels[key]||0)+1;
    if(level>10) return null;
    const busy=key!=="ludus"?rules.roomInWork(c,"ludus",key):null;
    return {level,gold:100,days:2,locked:key!=="ludus"&&level>levels.ludus,requires:{name:"Ludus"},...(busy?{busy:{code:busy.code,name:busy.name}}:{})};
  }
};
const game={campaign:{day:1,company:{gold:500,wood:500,stone:500,roster:[],stock:[]}},
  referenceData:{characterSheetCopy:{discussion:{postes:{doctore:"Doctore",bladeMaster:"Maître des lames"}}},
    parchemins:require("../data/reference/parchemins.json"),buildingMaps:require("../data/reference/building-maps.json")}};
const ctx=vm.createContext({game,campaignRules:()=>rules,esc:String,fmt:String,openCampScene(){},pageWheel:fn=>fn,
  MercenairesCampPosts:{postOf:()=>null,postName:require("../game-core/camp-posts.js").postName},MercenairesSchoolDirector:{POSTS:[{key:"doctore",building:"ludus"},{key:"bladeMaster",building:"blade_circle"}]},
  $:id=>id==="building-view"?box:null,stockGroups:()=>[],renderStockTile:String});
const run=source=>vm.runInContext(source,ctx);
for(const file of ["camp-buildings-ui","parchemin-ui","dispensary-ui","building-map-ui","training-building-ui"]) run(fs.readFileSync(path.join(web,file+".js"),"utf8"));
ctx.currentSchoolDirector=()=>null;
run('trainingBuildingUi.bind($("building-view"))');
const click=selector=>events.click({stopPropagation(){},target:{closest:s=>s===selector?{dataset:{}}:null}});
const room=code=>run(`trainingBuildingUi.go(${JSON.stringify(code)})`);

// Le parchemin du Ludus : le titre, le sous-titre de niveau, la carte du Doctore, « Construire une salle »,
// « À l'entraînement », l'amélioration ; pas ses salles (« On marque pas les salles sur ce parchemin ») ; plus de
// « Retour au camp » ; un fond noir uni (training-building.css).
run('openBuildingPage("ludus")');
assert.equal(classes["training-building"],true);
let html=box.innerHTML;
assert.match(html,/<aside class="dorm-sheet parchemin batiment-sheet">\s*<header><p class="titre-carte" tabindex="-1">Ludus<\/p><div class="sous-titre-niveau">[\s\S]*?<span class="stn-niveau">Niveau 3<\/span>/);
assert.match(html,/<span class="cd-titre">Doctore<\/span><span class="cd-nom">Proposer le poste<\/span>/,"la carte du maître");
assert.match(html,/data-post-picker="doctore"/,"le registre des candidats");
assert.match(html,/data-training-plans aria-pressed="false"[^>]*>[\s\S]*?<b>Construire une salle<\/b><small>Plans et chantiers<\/small>[\s\S]*?data-presence-open="ludus"[^>]*>[\s\S]*?<b>À l’entraînement<\/b>/,
  "Construire une salle, puis la salle principale");
assert.equal((html.match(/data-carte-salle=/g)||[]).length,1);
assert.match(html,/force-02.webp/);
assert.doesNotMatch(html.slice(html.indexOf("<aside")),/data-training-room|La Meule|La Quintaine/,"pas les salles");
assert.match(html,/<b>Améliorer le Ludus<\/b><small>\+1 place · Progrès plus rapides<\/small>/,"niveau 4 : une place de plus");
assert.doesNotMatch(html,/Retour|building-card|plans-grid/,"plus l'ancienne page ; la fenêtre fermée");
const css=fs.readFileSync(path.join(web,"training-building.css"),"utf8");
assert.match(css,/\.building-scene:has\(>\.training-building\) \.camp-scene-nav\{display:none\}/);
assert.match(css,/:has\(#building-view\.training-building\)::before\{background:#000;opacity:1\}/,"le fond noir uni");

// La fenêtre Construction des salles, celle de l'École : les salles à bâtir, en vignette (sans image encore : la case
// d'attente), ce qu'elles entraînent, leur prix ; la croix, le voile et Échap la ferment.
click("[data-training-plans]");
html=box.innerHTML;
assert.match(html,/data-training-plans aria-pressed="true"/);
assert.match(html,/<div class="plans-veil" data-training-plans-close aria-hidden="true"><\/div><section class="dorm-sheet plans"/);
assert.match(html,/<h2 id="plans-title">Construction des salles<\/h2>/);
assert.deepEqual([...html.matchAll(/<strong>([^<]+)<\/strong>/g)].map(m=>m[1]),
  ["La Longue Piste","La Course au Cochon","La Quintaine","Le Réfectoire du Doctore"],"les salles à bâtir, pas La Meule");
// Sa vignette : la salle à son dernier niveau (Idan, 2027-01-01 : « Les miniatures des salles derniers niveaux partout
// ou on peut construire ou ameillorer » ; camp-buildings.json, image_construction).
assert.match(html,/<article class="plan"><img class="plan-vignette" src="assets\/ludus\/salles\/dodge-10\.webp" alt="" loading="lazy"><div><strong>La Quintaine<\/strong><small>Esquive<\/small><div class="price">/,
  "la vignette du dernier niveau");
assert.match(html,/data-camp-build="ludus_dodge" aria-label="Construire · La Quintaine">Construire<\/button>/);
assert.match(html,/class="build-slaves[\s\S]*?Coût en or \+50 % · Durée divisée par deux/,"les esclaves en pied");
click("[data-training-plans-close]");
assert.doesNotMatch(box.innerHTML,/plans-grid/,"la croix ou le voile");
click("[data-training-plans]");
assert.equal(run("trainingBuildingUi.back()"),true,"Échap");
assert.doesNotMatch(box.innerHTML,/plans-grid/);
assert.equal(run("trainingBuildingUi.back()"),false);
// Une salle à la fois (Idan, 2026-12-26) : La Course au Cochon en chantier, les autres attendent ; la carte le dit.
work.ludus_speed={level:1,endDay:4};
run("renderBuildingPage()");
assert.match(box.innerHTML,/<b>Chantier en cours<\/b><small>La Course au Cochon<\/small>/);
click("[data-training-plans]");
html=box.innerHTML;
assert.match(html,/<article class="plan working"><img class="plan-vignette" src="assets\/ludus\/salles\/speed-10\.webp" alt="" loading="lazy"><div><strong>La Course au Cochon<\/strong><small>Vitesse<\/small>[\s\S]*?Fin des travaux au jour 4[\s\S]*?<em>En chantier<\/em>/);
assert.match(html,/data-camp-build="ludus_dodge" aria-label="Construire · La Quintaine" disabled>Construire<\/button>/,"elle attend");
assert.match(html,/<footer><em>La Course au Cochon en chantier · fin des travaux au jour 4<\/em><\/footer>/);
assert.doesNotMatch(html.slice(html.indexOf('<section class="dorm-sheet plans"')),/build-slaves/,"rien à lancer : pas d'esclaves");
click("[data-training-plans-close]");
// Une salle bâtie qui monte bloque aussi les autres.
delete work.ludus_speed;work.ludus_force={level:3,endDay:6};
click("[data-training-plans]");
assert.match(box.innerHTML,/data-camp-build="ludus_dodge" aria-label="Construire · La Quintaine" disabled>/);
assert.match(box.innerHTML,/<footer><em>La Meule en chantier · fin des travaux au jour 6<\/em><\/footer>/);
click("[data-training-plans-close]");
delete work.ludus_force;
// Tout est bâti : plus de carte.
for(const key of ["ludus_endurance","ludus_speed","ludus_dodge","ludus_constitution"]) levels[key]=1;
run("renderBuildingPage()");
assert.doesNotMatch(box.innerHTML,/data-training-plans/);
assert.equal((box.innerHTML.match(/data-carte-salle=/g)||[]).length,5);
for(const key of ["ludus_endurance","ludus_speed","ludus_dodge","ludus_constitution"]) delete levels[key];

// Une salle construite, dans le même parchemin : son titre, son niveau, rien dessous (Idan, 2026-12-27 : « Sous le titre,
// on retire toutes les descriptions »), « À l'entraînement », l'amélioration.
room("ludus_force");
html=box.innerHTML;
assert.match(html,/<p class="titre-carte" tabindex="-1">La Meule<\/p>/);
assert.match(html,/<span class="stn-niveau">Niveau 2<\/span>/);
assert.doesNotMatch(html,/batiment-phrase|On pousse la meule/);
assert.match(html,/data-presence-open="ludus_force"/);
assert.match(html,/<b>Améliorer la salle<\/b><small>Progrès plus rapides<\/small>/,
  "ce qu'apporte le niveau 3, à la place de « Niveau 3 » (comme au Dortoir) ; pas de place de plus");
work.ludus_speed={level:1,endDay:4};
room("ludus_force");
assert.match(box.innerHTML,/data-camp-build="ludus_force" disabled[^>]*>[\s\S]*?<b>Améliorer la salle<\/b><small>La Course au Cochon en chantier<\/small>/,
  "une salle à la fois");
delete work.ludus_speed;
room("ludus_force");
// Échap ramène au bâtiment, puis ne fait plus rien ici.
assert.equal(box.style["--fond-salle"],'url("assets/ludus/salles/force-02.webp")',"Meule 2 dans un Ludus 3");
assert.equal(run("trainingBuildingUi.back()"),true);
assert.equal(box.style["--fond-salle"],"none");
assert.match(box.innerHTML,/<p class="titre-carte" tabindex="-1">Ludus<\/p>/);
assert.equal(run("trainingBuildingUi.back()"),false);

// Chaque fond référencé doit exister. Une salle absente ne charge aucune illustration.
for(const [building,folder,prefix,names] of [
  ["ludus","ludus","ludus",["force","endurance","speed","dodge","constitution"]],
  ["blade_circle","cercle","blade",["long","dual","short","single"]],
  ["survival_academy","academie","survival",["fire","cold","lightning","stealth","poison"]]
]){
  levels[building]=10;
  run(`openBuildingPage("${building}")`);
  for(const name of names){
    const key=prefix+"_"+name;
    for(let n=0;n<=10;n++){
      levels[key]=n;
      room(key);
      const asset=`assets/${folder}/salles/${name}-${String(n).padStart(2,"0")}.webp`;
      assert.equal(box.style["--fond-salle"],n?`url("${asset}")`:"none");
      if(n) assert.ok(fs.existsSync(path.join(web,asset)),asset);
    }
    delete levels[key];
  }
  room("hall");
  assert.equal(box.style["--fond-salle"],"none");
}
// La carte de l'Académie (building-map-ui.js, data/reference/building-maps.json), comme la cour du Ludus : le décor de
// son niveau, ses salles construites à leur niveau, rien pour une salle à 0 ; l'Académie 10 avec le Placard 1 et
// l'Assommoir 8 (recette de Chatty) ; les ombres et la coupe à y = 970 ; pas de blason (Idan, 2026-12-28 : « Si tu
// vois que le blason marche pas, on ne le met pas »).
html=box.innerHTML;
assert.match(html,/<img alt="" class="carte-fond" src="assets\/academie\/fonds\/10.webp">/);
assert.doesNotMatch(html,/data-carte-salle=|carte-blason|carte-contact/,"aucune salle construite");
levels.survival_stealth=1;levels.survival_poison=8;game.campaign.company.blason=12;
run("renderBuildingPage()");
html=box.innerHTML;
assert.deepEqual([...html.matchAll(/data-carte-salle="([^"]+)"/g)].map(m=>m[1]),["survival_stealth","survival_poison"]);
assert.match(html,/<i class="carte-contact" style="[^"]+"><\/i><button type="button" data-carte-salle="survival_stealth"/,
  "l'ombre de contact sous le Placard");
assert.match(html,/src="assets\/academie\/placard\/01.webp" style="[^"]+;--ombre-x:-4;--ombre-y:3;--ombre-flou:6"/);
assert.match(html,/src="assets\/academie\/assommoir\/08.webp" style="[^"]+;--ombre-x:-8;--ombre-y:5;--ombre-flou:13;clip-path:inset\(0 0 2.3095% 0\)"/,
  "l'Assommoir 8 (y + h = 980) coupé à y = 970");
levels.survival_academy=6;
run("renderBuildingPage()");
assert.doesNotMatch(box.innerHTML,/carte-blason/,"le bouclier peint tel quel, même avec un blason");
levels.survival_academy=2;
run("renderBuildingPage()");
assert.deepEqual([...box.innerHTML.matchAll(/data-carte-salle="([^"]+)"/g)].map(m=>m[1]),["survival_stealth"],
  "une salle plus haute que le bâtiment n'a pas de place sur la carte");
delete levels.survival_stealth;delete levels.survival_poison;delete game.campaign.company.blason;
delete levels.survival_academy;
run('openBuildingPage("ludus")');

// La condition d'une salle plus haute que le Ludus : grisée.
levels.ludus=0;levels.ludus_force=0;
run("renderBuildingPage()");
assert.equal(classes["training-building"],false,"pas encore construit : l'ancienne page");
levels.ludus=1;levels.ludus_dodge=1;
room("ludus_dodge");
assert.match(box.innerHTML,/data-camp-build="ludus_dodge" disabled[^>]*>[\s\S]*?<b>Améliorer la salle<\/b><small>Ludus : niveau 2 requis<\/small>/);
levels.ludus=3;levels.ludus_force=2;levels.ludus_dodge=0;
run('trainingBuildingUi.go("hall")');

// Le menu du lieu, en bas à droite : le Ludus, puis ses salles construites ; il ouvre la salle choisie.
assert.deepEqual(JSON.parse(run('JSON.stringify(trainingBuildingUi.places(game.campaign,"ludus"))')),
  [{key:"hall",label:"Ludus"},{key:"ludus_force",label:"La Meule"}]);
run('trainingBuildingUi.go("ludus_force")');
assert.match(box.innerHTML,/<p class="titre-carte" tabindex="-1">La Meule<\/p>/);
run('trainingBuildingUi.go("hall")');
assert.match(box.innerHTML,/<p class="titre-carte" tabindex="-1">Ludus<\/p>/);
// La carte du bâtiment (building-map-ui.js) : le clic attend le zoom, Échap l'annule, la réduction des animations ouvre directement.
ctx.matchMedia=()=>({matches:false});
ctx.currentScreen=()=>"camp";
ctx.document={body:{dataset:{campScene:"building"}}};
let zoom;
const scene={style:{},dataset:{carte:"ludus"},isConnected:true,getBoundingClientRect:()=>({left:0,top:0,right:1920,bottom:1040,width:1920,height:1040}),
  animate(){return zoom={cancel(){this.canceled=true;}};}};
const meule={dataset:{carteSalle:"ludus_force"},closest:()=>scene,getBoundingClientRect:()=>({left:800,top:600,right:1100,bottom:800})};
const enterMill=()=>events.click({stopPropagation(){},target:{closest:s=>s==="[data-carte-salle]"?meule:null}});
enterMill();
assert.match(box.innerHTML,/class="carte-batiment"/);
assert.equal(run("trainingBuildingUi.back()"),true);
assert.ok(zoom.canceled&&!zoom.onfinish);
enterMill();
zoom.onfinish();
assert.match(box.innerHTML,/tabindex="-1">La Meule</);
assert.doesNotMatch(box.innerHTML,/class="carte-batiment"/);
room("hall");
ctx.matchMedia=()=>({matches:true});
enterMill();
assert.match(box.innerHTML,/tabindex="-1">La Meule</);
room("hall");

room("ludus_force");
run('openBuildingPage("ludus")');
assert.match(box.innerHTML,/<p class="titre-carte" tabindex="-1">Ludus<\/p>/);

// Les autres bâtiments qui n'ont que des salles (Idan, 2026-12-26 : « On étend le gabarit du Ludus aux autres
// bâtiments ») ; ceux qui ont une fonction en plus gardent leur page pour l'instant.
// Puis l'Académie, le Labo, la Grange, le Palais et le Cachot (Idan, 2026-12-26) ; puis la Cabane et la Guilde, au Village
// (Idan, 2026-12-30), et ses sept ateliers de métier (page atelier_metier), l'Enchanteur compris (Idan, 2027-01-01).
for(const code of ["ludus","blade_circle","watchtower","terror_cave","survival_academy","alchemy_lab","trainer_barn","pleasure_palace","dungeon",
  "lumber_camp","miners_guild","cabinetmaker","blacksmith","pyrotechnist","tailor","enchanter","jeweler","tanner"])
  assert.equal(run(`trainingBuildingUi.handles("${code}")`),true,code);
// Le Cercle : la carte du Maître des lames ; rien sous le niveau ; sa phrase « Améliorer » (Idan, 2026-12-30 : « Permet
// d'avoir plus de contrat »).
levels.blade_circle=2;effects={bodyguardPay:.1};
levels.blade_long=1;levels.blade_single=2;
run('openBuildingPage("blade_circle")');
html=box.innerHTML;
assert.equal(classes["training-building"],true);
assert.match(html,/<p class="titre-carte" tabindex="-1">Cercle des Fines Lames<\/p><div class="sous-titre-niveau">[\s\S]*?<span class="stn-niveau">Niveau 2<\/span><\/div>/);
assert.match(html,/<span class="cd-titre">Maître des lames<\/span>/);
assert.match(html,/data-presence-open="blade_circle"/);
assert.match(html,/assets\/cercle\/palais-02\.webp/);
assert.match(html,/assets\/cercle\/miroirs-01\.webp/);
assert.match(html,/assets\/cercle\/the-02\.webp/);
assert.deepEqual([...html.matchAll(/data-carte-salle="([^"]+)"/g)].map(m=>m[1]),["blade_long","blade_single"]);
delete levels.blade_long;delete levels.blade_single;
run('openBuildingPage("blade_circle")');
html=box.innerHTML;
assert.match(html,/<b>Améliorer le Cercle<\/b><small>Permet d’avoir plus de contrats<\/small>/);
// Sa carte (Chatty, Idan84/Mercenaires#1151) remplace le tableau du centre, comme au Ludus et à l'Académie.
assert.doesNotMatch(html,/class="tableau-lieux"/);
click("[data-training-plans]");
const plansAt=box.innerHTML.indexOf('<section class="dorm-sheet plans"');
const plansWindow=box.innerHTML.slice(plansAt,box.innerHTML.indexOf("</section>",plansAt));
assert.deepEqual([...plansWindow.matchAll(/<strong>([^<]+)<\/strong>/g)].map(m=>m[1]),
  ["La Salle des Miroirs","Le Boudoir","Le Bal masqué","Le Salon de thé"]);
click("[data-training-plans-close]");
// La Tour de guet : pas de maître ; rien sous le niveau ; une seule salle, Le Créneau.
levels.watchtower=1;effects={watchtowerSpot:40};
run('openBuildingPage("watchtower")');
html=box.innerHTML;
assert.doesNotMatch(html,/stn-detail|Repère 40 %/);
assert.doesNotMatch(html,/cd-titre|data-post-picker/,"pas d'instructeur");
assert.match(html,/<b>Améliorer la Tour de guet<\/b><small>\+1 place · Repère mieux les déserteurs<\/small>/);
// Le tableau du centre (Idan, 2026-12-30), sans carte : le bâtiment et ses salles ; une salle pas encore bâtie, grisée.
const board=html.slice(html.indexOf('<nav class="tableau-lieux"'));
assert.deepEqual([...board.matchAll(/data-tableau="([a-z_]+)"/g)].map(m=>m[1]),["watchtower","watchtower_ranged"]);
assert.match(board,/class="tableau-carte is-actuelle" data-tableau="watchtower" aria-current="true">[\s\S]*?<strong>Tour de guet<\/strong><small>Niveau 1<\/small>/);
assert.match(board,/data-tableau="watchtower_ranged" disabled>[\s\S]*?<small>À construire<\/small>/);
click("[data-training-plans]");
// Les noms de la fenêtre seule (le tableau du centre a les siens).
const towerAt=box.innerHTML.indexOf('<section class="dorm-sheet plans"');
assert.deepEqual([...box.innerHTML.slice(towerAt,box.innerHTML.indexOf("</section>",towerAt)).matchAll(/<strong>([^<]+)<\/strong>/g)].map(m=>m[1]),["Le Créneau"]);
click("[data-training-plans-close]");
levels.watchtower_ranged=1;
assert.deepEqual(JSON.parse(run('JSON.stringify(trainingBuildingUi.places(game.campaign,"watchtower"))')),
  [{key:"hall",label:"Tour de guet"},{key:"watchtower_ranged",label:"Le Créneau"}]);
// La Caverne de la terreur : pas de chef, rien sous le niveau.
levels.terror_cave=1;effects={};
run('openBuildingPage("terror_cave")');
html=box.innerHTML;
assert.doesNotMatch(html,/stn-detail|cd-titre/);
assert.match(html,/<b>Améliorer la Caverne<\/b>/);
// La Cabane et la Guilde (Chatty, Idan84/Mercenaires#1153 et #1154), puis les six ateliers (#1157 à #1161, #1163) : de
// simples lieux de travail, sans salle (Idan, 2026-12-31) ; leur fond suit le niveau du bâtiment, de 01 à 10, et leur
// vignette est au tableau du Village ; rien au niveau 0. Ni tableau de salles, ni « Construire une salle », ni « À
// l'entraînement » : leurs ouvriers.
const campRows=JSON.parse(fs.readFileSync(path.join(web,"..","data","reference","camp-buildings.json"),"utf8")).rows;
// Le Labo d'alchimie V2 et la boutique de l'Enchanteur (Chatty, Idan84/Mercenaires#1173 et #1174), de même.
for(const code of ["lumber_camp","miners_guild","cabinetmaker","blacksmith","tailor","tanner","jeweler","pyrotechnist","alchemy_lab",
  "enchanter"]){
  assert.equal(run(`parcheminUi.levelArt("${code}",0,"fonds")`),null);
  for(let n=1;n<=10;n++){
    levels[code]=n;
    run(`openBuildingPage("${code}")`);
    const nn=String(n).padStart(2,"0"),fond=`assets/village/fonds/${code}-${nn}.webp`,carte=`assets/village/cartes/${code}-${nn}.webp`;
    assert.equal(box.style["--fond-salle"],`url("${fond}")`,code+" "+n);
    assert.ok(fs.existsSync(path.join(web,fond))&&fs.existsSync(path.join(web,carte)),code+" "+n);
    assert.equal(run(`parcheminUi.levelArt("${code}",${n},"cartes")`),carte);
  }
  html=box.innerHTML;
  assert.doesNotMatch(html,new RegExp(`class="tableau-lieux"|data-training-plans|data-presence-open="${code}"`),code);
  // Sa carte de la liste Construction : la vignette du niveau 10.
  assert.equal(campRows.find(r=>r.code===code).image_construction,`assets/village/cartes/${code}-10.webp`,code);
  // Le bâtiment seul : pas de menu du lieu dans la barre du bas (screen-ui.js : il en faut deux).
  assert.equal(JSON.parse(run(`JSON.stringify(trainingBuildingUi.places(game.campaign,"${code}"))`)).length,1,code);
}
console.log("Gabarit des bâtiments d'entraînement : Ludus, Cercle, Tour de guet, Caverne, Cabane, Guilde, ateliers, Construction des salles, salles, menu du lieu, Échap OK");
