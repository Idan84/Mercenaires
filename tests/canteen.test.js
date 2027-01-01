"use strict";

// La Cantine (Idan, 2026-11-08) : une salle de la Taverne où le tavernier cuisine ; 10 niveaux, 300 × 1,6^(n−1) PO plus
// du bois et de la pierre (Idan, 2026-12-24 : le nécessaire) ; chaque jour, 40 × niveau XP dans la caractéristique du plat du jour, pour tous les mercenaires au camp
// (blessés et fatigués compris), pas pour ceux qui sont partis ; dix plats, un par peuple ; le plat du peuple du capitaine
// à l'ouverture, puis un nouveau plat par niveau du Labo d'alchimie à partir du niveau 2, gratuit, effet inconnu avant de
// le goûter. Règles : game-core/canteen.js ; écran : prototype-web/canteen-ui.js.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createGenerator}=require("../game-core/mercenary-generator.js");
const {createTavernRules}=require("../game-core/tavern.js");
const {createCampaignRules}=require("../game-core/campaign.js");
const {createProgressionRules}=require("../game-core/progression.js");

const ROOT=path.resolve(__dirname,"..");
const source=fs.readFileSync(path.join(ROOT,"prototype-web","reference-data.js"),"utf8");
const block=source.slice(source.indexOf("REFERENCE_FILES"),source.indexOf("};",source.indexOf("REFERENCE_FILES")));
const files=Object.fromEntries([...block.matchAll(/^\s*(\w+):\s*"([\w.-]+\.json)"/gm)].map(m=>[m[1],m[2]]));
assert.equal(files.canteenDishes,"canteen-dishes.json","le jeu charge les plats");
const reference=Object.fromEntries(Object.entries(files).map(([k,f])=>[k,JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference",f),"utf8"))]));
let seed=17;
const random=()=>((seed=(seed*16807)%2147483647)/2147483647);
const generator=createGenerator(reference,{random,nameGenerator:(people,id)=>people+" "+id});
const progression=createProgressionRules({reference});
const rules=createCampaignRules({generator,tavern:createTavernRules({random:()=>0.999,reference}),reference,progression,random});
const canteen=rules.canteenRules;
assert.ok(canteen,"la campagne a sa Cantine");

// Données : dix plats, un par peuple (noms d'Idan), chacun sur une caractéristique qui existe.
const dishes=reference.canteenDishes.rows;
assert.equal(reference.canteenDishes.row_count,dishes.length);
assert.deepEqual(dishes.map(d=>[d.caracteristique,d.nom,d.peuple]),[
  ["Force","Ragoût de Mamie Ogresse","Ogre"],["Endurance","Fromage au lait de poule","Nain"],
  ["Vitesse","Hérisson rôti à la sauce des bois","Reptilien"],["Perception","Poêlée de champignons","Gnome"],
  ["Esquive","Lapin rôti et ses carottes confites","Gobelin"],["Chance","Tourte aux trèfles","Halfling"],
  ["Constitution","Soupe de Géant Vert","Orc"],["Intelligence","Têtes de harengs","Elfe"],
  ["Courage","Chili aux piments doux","Homme-bête"],["Dextérité","Tataki d'hirondelle","Humain"]]);
const peoples=reference.peoples.rows.map(r=>r.nom).sort();
assert.deepEqual(dishes.map(d=>d.peuple).sort(),peoples,"un plat par peuple");
const stats=new Set(reference.characteristics.rows.map(r=>r.nom));
for(const d of dishes) assert.ok(stats.has(d.caracteristique),d.caracteristique);
const k=code=>reference.formulaConstants.rows.find(r=>r.code===code)?.valeur;
assert.deepEqual([k("canteen.xp_per_level"),k("canteen.unlock_from_lab_level")],[40,2]);

// La salle : une ligne de camp-buildings.json à la Taverne (lieu taverne), 10 niveaux, 300 × 1,6^(n−1) PO.
const row=rules.campBuildingRow("canteen");
assert.deepEqual([row.nom,row.niveaux,row.prix_base,row.lieu,row.requiert],["La Cantine",10,300,"taverne",null]);
// La Cave (Idan, 2026-11-10) : l'autre salle de la Taverne.
assert.ok(reference.campBuildings.rows.filter(r=>!["canteen","cellar"].includes(r.code)).every(r=>r.lieu===null),"les autres sont au camp");
assert.equal(rules.campBuildingRow("cellar")?.lieu,"taverne");

const captain=generator.createCaptain({id:1});
captain.people="Nain";
// Sans Cruxor, mercenaire et intendant dès le jour 1 (Idan, 2027-01-01) : ce test compte la compagnie de départ.
const withoutCruxor=s=>{ s.company.roster=s.company.roster.filter(m=>m.unique!=="cruxor"); s.company.intendantId=null; delete s.company.intendantSince; return s; };
const state=withoutCruxor(rules.createCampaign({captain,squad:[2,3,4].map(id=>generator.createMercenary({id,captain}))}));
state.company.gold=1e6;
assert.deepEqual(rules.nextBuildingLevel(state,"canteen"),{code:"canteen",name:"La Cantine",level:1,gold:300,wood:100,stone:20,days:2});
assert.equal(canteen.canteenOf(state),null,"pas de Cantine avant sa construction");
assert.equal(canteen.offer(state),null);
assert.equal(canteen.morning(state),null);
assert.equal(rules.startBuilding(state,"canteen").ok,true);
rules.advanceTime(state,2);
assert.equal(rules.buildingLevel(state,"canteen"),1);
assert.deepEqual(state.company.canteen,{dishes:["fromage_lait_de_poule"],current:"fromage_lait_de_poule",offer:null},"le plat du peuple du capitaine, offert");
for(let n=2;n<=10;n++){ state.company.camp.buildings.canteen={level:n-1,construction:null}; assert.equal(rules.nextBuildingLevel(state,"canteen").gold,Math.round(300*1.6**(n-1)/10)*10); }
state.company.camp.buildings.canteen={level:1,construction:null};

// Le matin : 40 × niveau XP d'Endurance à tous ceux qui sont au camp, blessés et fatigués compris ; pas aux partis.
const [, wounded, tired, away]=state.company.roster;
wounded.recovery={kind:"wounded",daysLeft:20,sinceDay:state.day};
tired.recovery={kind:"fatigued",daysLeft:5,sinceDay:state.day};
state.expeditions=[{id:"x",memberIds:[away.id],status:"outbound"}];
const xpOf=m=>m.xp?.stats?.Endurance??progression.startingXp(m.stats.Endurance);
const before=new Map(state.company.roster.map(m=>[m.id,xpOf(m)]));
const report=canteen.morning(state);
assert.deepEqual([report.dish.code,report.xp],["fromage_lait_de_poule",40]);
assert.deepEqual(report.eaters.map(e=>e.id).sort(),[1,wounded.id,tired.id].sort(),"le capitaine, le blessé, le fatigué ; pas celui qui est parti");
for(const m of [captain,wounded,tired]) assert.equal(xpOf(m)-before.get(m.id),40,m.name);
assert.equal(xpOf(away),before.get(away.id));
state.company.camp.buildings.canteen={level:7,construction:null};
assert.equal(canteen.morning(state).xp,280,"40 × 7");
// Le prisonnier du Cachot ne mange pas (Idan, 2026-12-27 : « Il ne compte nulle part, ne mange pas à la cantine »).
tired.dungeon={since:state.day};
assert.deepEqual(canteen.morning(state).eaters.map(e=>e.id).sort(),[1,wounded.id].sort(),"pas le prisonnier");
delete tired.dungeon;
// La journée l'appelle (rapport du matin).
state.company.camp.buildings.canteen={level:1,construction:null};
assert.equal(rules.advanceTime(state,1)[0].canteen.eaters.length,3);

// Nouveaux plats : un par niveau du Labo d'alchimie à partir du niveau 2 ; le tavernier en propose un, gardé jusqu'à ce
// qu'on le goûte ; gratuit ; le plat du jour ne change pas tout seul.
assert.equal(canteen.offer(state),null,"sans Labo, pas de proposition");
state.company.camp.buildings.alchemy_lab={level:1,construction:null};
assert.equal(canteen.offer(state),null,"Labo niveau 1 : pas encore");
state.company.camp.buildings.alchemy_lab={level:2,construction:null};
const proposed=canteen.offer(state);
assert.ok(proposed&&proposed.code!=="fromage_lait_de_poule");
assert.equal(canteen.offer(state).code,proposed.code,"la même proposition tant qu'on ne l'a pas goûtée");
const gold=state.company.gold;
assert.deepEqual(canteen.unlock(state),{ok:true,dish:proposed});
assert.equal(state.company.gold,gold,"gratuit");
assert.deepEqual(state.company.canteen.dishes,["fromage_lait_de_poule",proposed.code]);
assert.equal(state.company.canteen.current,"fromage_lait_de_poule");
assert.equal(canteen.offer(state),null,"un seul plat au niveau 2");
assert.equal(canteen.unlock(state).ok,false);
assert.deepEqual(canteen.setDish(state,proposed.code),{ok:true,dish:proposed});
assert.equal(canteen.setDish(state,"tataki_hirondelle"===proposed.code?"ragout_mamie_ogresse":"tataki_hirondelle").ok,false,"pas un plat inconnu");
assert.equal(canteen.morning(state).dish.code,proposed.code);
// Labo niveau 10 : les neuf autres plats.
state.company.camp.buildings.alchemy_lab={level:10,construction:null};
while(canteen.offer(state)) canteen.unlock(state);
assert.equal(state.company.canteen.dishes.length,10);
assert.equal(canteen.lockedDishes(state).length,0);

// Écran : la Cantine dans la Taverne (zone de l'accueil de la taverne, vue, une fois construite).
const html=fs.readFileSync(path.join(ROOT,"prototype-web","index.html"),"utf8");
assert.match(fs.readFileSync(path.join(ROOT,"prototype-web","tavern-scene-ui.js"),"utf8"),/\{key:"canteen",label:"La Cantine"\}/,"une zone de l'accueil de la taverne");
assert.match(html,/<section id="tavern-canteen-view"[\s\S]*<div id="tavern-canteen"/);
assert.match(html,/<script src="\/core\/canteen\.js"><\/script>/);
assert.match(html,/<script src="canteen-ui\.js"><\/script>/);
const elements={};
const $=id=>elements[id]||(elements[id]={innerHTML:""});
const fmt=v=>String(Math.round(Number(v)||0)).replace(/\B(?=(\d{3})+(?!\d))/g," ");
const esc=v=>String(v??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const log=[];
const game={campaign:null,referenceData:{parchemins:require("../data/reference/parchemins.json")}};
// Le prix d'un chantier et la case des esclaves : ceux de camp-buildings-ui.js.
const costUi=new Function("fmt","campaignRules","esc",fs.readFileSync(path.join(ROOT,"prototype-web","camp-buildings-ui.js"),"utf8")+
  "\nreturn {campCost,campCostHtml,campLack,slavesToggle,campUpgradeRow,campLevelTitle,levelSubtitle,dormitoryRow};")(fmt,()=>rules,esc);
// Le template des parchemins (parchemin-ui.js) : la Cantine en est une page.
const parcheminUi=new Function("game","campaignRules","esc","fmt","levelSubtitle","campLevelTitle","campUpgradeRow","dormitoryRow",
  fs.readFileSync(path.join(ROOT,"prototype-web","parchemin-ui.js"),"utf8")+"\nreturn parcheminUi;")(
  game,()=>rules,esc,fmt,costUi.levelSubtitle,costUi.campLevelTitle,costUi.campUpgradeRow,costUi.dormitoryRow);
const ui=new Function("game","$","fmt","esc","campaignRules","tavernLog","saveGame","renderGame","campBuildingAction","campCost","campCostHtml","campLack","slavesToggle","campUpgradeRow","campLevelTitle","levelSubtitle","dormitoryRow","parcheminUi",
  fs.readFileSync(path.join(ROOT,"prototype-web","canteen-ui.js"),"utf8")+"\nreturn {renderCanteen,chooseCanteenDish,tasteCanteenDish,logCanteen,canteenEffect,canteenBackground,openCanteenChoice,turnCanteenDish,confirmCanteenDish};")(
  game,$,fmt,esc,()=>rules,(message,kind)=>log.push({message,kind}),()=>{},()=>{},(c,code,level)=>`<button data-camp-build="${code}">${level?"Améliorer":"Construire"}</button>`,
  costUi.campCost,costUi.campCostHtml,costUi.campLack,costUi.slavesToggle,costUi.campUpgradeRow,costUi.campLevelTitle,costUi.levelSubtitle,costUi.dormitoryRow,parcheminUi);
assert.deepEqual(["Force","Endurance","Courage","Intelligence","Dextérité"].map(ui.canteenEffect),
  ["augmente la Force","augmente l’Endurance","augmente le Courage","augmente l’Intelligence","augmente la Dextérité"]);
// Le fond de l'écran (Idan, 2026-11-26 : « 10 backgrounds à mettre en plein écran (sous la barre de jeu). L'image à mettre
// dépend du niveau de la cantine ») : celle de son niveau, de 1 à 10, en plein écran sous les barres.
assert.deepEqual([0,1,5,10,12].map(n=>ui.canteenBackground(n)),
  ["assets/cantine/cantine-1.webp","assets/cantine/cantine-1.webp","assets/cantine/cantine-5.webp","assets/cantine/cantine-10.webp","assets/cantine/cantine-10.webp"]);
for(let n=1;n<=10;n++) assert.ok(fs.existsSync(path.join(ROOT,"prototype-web",ui.canteenBackground(n))),"le fond du niveau "+n);
const css=fs.readFileSync(path.join(ROOT,"prototype-web","styles.css"),"utf8");
// Plus de « Au menu » (Idan, 2026-12-26 : « On vire Au menu ») ; deux lignes réservées pour le nom et la phrase.
assert.doesNotMatch(css,/canteen-menu-kicker/);
assert.match(css,/#tavern-canteen-view \.canteen-dish-name\{[^}]*min-height:2\.2em/);
assert.match(css,/\.canteen-dish-phrase\{[^}]*min-height:2\.7em/);
assert.match(css,/#tavern-canteen-view::before\{content:"";position:fixed;inset:0;z-index:0;pointer-events:none;background:#201916 var\(--canteen-bg,url\("assets\/cantine\/cantine-1\.webp"\)\) center\/cover no-repeat\}/,"plein écran, sous les barres");
const props={};
elements["tavern-canteen-view"]={innerHTML:"",style:{setProperty:(k,v)=>{props[k]=v;}}};
const fresh=rules.createCampaign({captain,squad:[]});
game.campaign=fresh;
ui.renderCanteen();
assert.equal(elements["tavern-canteen"].innerHTML,"","pas de menu avant la construction (elle se fait dans la fenêtre Construction)");
// Le parchemin (Idan, 2026-11-26 : « Retire tout le blabla actuel. On met un petit parchemin […] Au menu ; titre du plat ;
// image du plat dans un cadre doré ; phrase explicative du plat (pas une phrase qui dit ce plat vous donne +40 xp par
// jour) ; en dessous, un bouton capitaine : changer le menu, uniquement si un autre plat est dispo »).
fresh.company.camp.buildings={canteen:{level:2,construction:null}};
ui.renderCanteen();
let screen=elements["tavern-canteen"].innerHTML;
assert.equal(props["--canteen-bg"],'url("assets/cantine/cantine-2.webp")',"le fond du niveau 2");
const fromage=canteen.dish("fromage_lait_de_poule");
assert.doesNotMatch(screen,/Au menu/);
assert.match(screen,/<\/div>\s*<h2 class="canteen-dish-name">Fromage au lait de poule<\/h2>\s*<div class="canteen-dish-row"><figure class="canteen-dish-img"><img src="assets\/cantine\/plats\/fromage_lait_de_poule\.webp" alt="Fromage au lait de poule"><\/figure>/);
assert.ok(screen.includes(`<p class="canteen-dish-phrase">${esc(fromage.phrase)}</p>`),"sa phrase");
const [menuPart,levelPart]=screen.split('<section class="canteen-level"');
// Le titre de la carte et le sous-titre de niveau en haut (Idan, 2026-12-26), pas d'autre blabla.
assert.match(menuPart,/<p class="titre-carte" tabindex="-1">Cantine<\/p>\s*<div class="sous-titre-niveau"><span class="stn-nom">Titre de niveau non-rédigé<\/span><span class="stn-niveau">Niveau \d+<\/span><\/div>/);
assert.ok(!/XP|Niveau|Améliorer|data-camp-build|<select/.test(menuPart.replace(/<div class="sous-titre-niveau">[\s\S]*?<\/div>/,"")),"plus de blabla dans le menu : ni chiffres, ni niveau, ni amélioration, ni liste");
// Son niveau et son amélioration, au bas du parchemin (Idan, 2026-12-23 : « Ensuite, son niveau et son amélioration
// passent sur son écran ») : le niveau suivant, son prix et sa durée.
// La carte claire du Dortoir, à l'identique (Idan, 2026-12-25 : « strictement identique à celui du dortoir ») : la place
// de l'image vide en attendant celle de Chatty, le titre, le niveau suivant, le prix.
// Les boissons, grisées (Idan, 2026-12-26 : « pour plus tard »), puis Améliorer.
assert.match(levelPart,/^ aria-label="Amélioration de la Cantine"><button type="button" class="dorm-row" data-canteen-drinks disabled>\s*<span class="dorm-row-icon"><img class="dorm-icon dorm-icon--chope" src="assets\/journal\/chope\.webp"[^>]*><\/span>\s*<span class="dorm-row-text"><b>Les boissons<\/b><small>À venir<\/small><\/span>[\s\S]*?<\/button><div class="build-offer">/);
assert.match(menuPart,/<span class="stn-niveau">Niveau 2<\/span>/,"le niveau dans le sous-titre, en haut");
// Son image : la vignette du dernier niveau (Idan, 2027-01-01 : « Vignette 10 »).
assert.match(levelPart,/class="dorm-row dorm-row--action dorm-row--vignette" data-camp-build="canteen">\s*<span class="dorm-row-icon"><img class="dorm-vignette" src="assets\/cantine\/cantine-10\.webp"/,
  "la vignette du dernier niveau, à la place de la case d'attente");
assert.match(levelPart,/<b>Améliorer la cantine<\/b><small>Bien manger est une vraie expérience<\/small>/);
assert.match(levelPart,/770<span class="sr-only"> PO<\/span>/);
assert.ok(!screen.includes("data-canteen-change"),"un seul plat, rien d'autre au menu : pas de bouton");
// Le Labo de niveau 2 : le tavernier propose un plat ; le bouton capitaine « Changer le menu » apparaît.
fresh.company.camp.buildings.alchemy_lab={level:2,construction:null};
ui.renderCanteen();
screen=elements["tavern-canteen"].innerHTML;
assert.match(screen,/<button type="button" class="mission-btn canteen-change" data-canteen-change>Changer le menu<\/button>/,"le bouton capitaine");
assert.ok(!screen.includes("data-canteen-turn"),"pas de flèches avant le clic");
const offered=canteen.offer(fresh);
// « Le clic transforme le bouton en Certain de manger ça ? et des flèches apparaissent à gauche et à droite de l'icône du
// plat. On fait tourner et on peut valider » : le choix commence sur le plat du jour.
ui.openCanteenChoice(true);
screen=elements["tavern-canteen"].innerHTML;
assert.match(screen,/data-canteen-turn="-1" aria-label="Plat précédent"><\/button><figure class="canteen-dish-img"><img src="assets\/cantine\/plats\/fromage_lait_de_poule\.webp"[^>]*><\/figure><button type="button" class="canteen-arrow canteen-arrow--next" data-canteen-turn="1"/,"les flèches de part et d'autre du plat");
assert.match(screen,/data-canteen-confirm>Certain de manger ça \?<\/button>/);
assert.ok(!screen.includes("data-canteen-change"),"le bouton s'est transformé");
// Le plat suivant : celui du tavernier, avec sa vraie phrase (Idan : « Non, mets la vraie phrase »).
ui.turnCanteenDish(1);
screen=elements["tavern-canteen"].innerHTML;
assert.ok(screen.includes(`<h2 class="canteen-dish-name">${esc(offered.nom)}</h2>`)&&screen.includes(offered.image),"le plat du tavernier");
assert.ok(screen.includes(`<p class="canteen-dish-phrase">${esc(offered.phrase)}</p>`),"sa vraie phrase");
// On fait tourner : on revient au fromage, dans un sens comme dans l'autre.
ui.turnCanteenDish(1);
assert.match(elements["tavern-canteen"].innerHTML,/fromage_lait_de_poule\.webp/,"en tournant");
ui.turnCanteenDish(-1);
assert.ok(elements["tavern-canteen"].innerHTML.includes(offered.image));
ui.turnCanteenDish(-1);
// Valider le plat du jour : on referme, rien ne change.
ui.confirmCanteenDish();
assert.match(elements["tavern-canteen"].innerHTML,/data-canteen-change>Changer le menu/,"on referme");
assert.equal(fresh.company.canteen.current,"fromage_lait_de_poule");
// Valider le plat du tavernier : il est goûté (son effet est connu) et passe au menu.
ui.openCanteenChoice(true);
ui.turnCanteenDish(1);
ui.confirmCanteenDish();
assert.match(log.at(-1).message,new RegExp(`^Le tavernier fait goûter un nouveau plat : ${offered.nom}\\. Il augmente`));
assert.equal(fresh.company.canteen.current,offered.code,"au menu");
assert.deepEqual(fresh.company.canteen.dishes,["fromage_lait_de_poule",offered.code]);
// Puis un autre plat goûté : il passe au menu.
ui.openCanteenChoice(true);
ui.turnCanteenDish(-1);
ui.confirmCanteenDish();
assert.equal(fresh.company.canteen.current,"fromage_lait_de_poule","on revient au fromage");
assert.match(log.at(-1).message,/^La Cantine : dès demain, Fromage au lait de poule au menu/);
ui.chooseCanteenDish(offered.code);
assert.equal(fresh.company.canteen.current,offered.code);
// Les phrases du menu : une par plat, sans chiffres ; les images, une par plat.
for(const d of canteen.dishes()){
  assert.ok(d.phrase&&!/\d|XP/.test(d.phrase),d.code+" : une phrase sans chiffres");
  assert.equal(d.image,`assets/cantine/plats/${d.code}.webp`);
  assert.ok(fs.existsSync(path.join(ROOT,"prototype-web",d.image)),d.image);
}
assert.equal(canteen.dish("ragout_mamie_ogresse").phrase,"Au bon goût de Mamie, il rendra toute la compagnie plus forte !","la phrase d'Idan, sans le nom du plat");
for(const d of canteen.dishes()) assert.ok(!d.phrase.includes(d.nom),d.code+" : la phrase ne répète pas le nom (il est au-dessus)");
// Les phrases d'Idan (2026-11-26), sous le nom du plat.
assert.deepEqual(["fromage_lait_de_poule","herisson_roti","lapin_roti","tataki_hirondelle"].map(code=>canteen.dish(code).phrase),
  ["Après en avoir mangé, vous pouvez tout endurer !","Un peu piquant, mais il vous fera aller plus vite… aux toilettes !","Attrapez-le si vous pouvez !","Sauvage, attrapée à la main !"]);
assert.equal(canteen.dish("tataki_hirondelle").nom,"Tataki d'hirondelle","on ne renomme pas le plat");
ui.logCanteen({dish:offered,xp:80,eaters:[{id:1,changes:[{before:40,after:41}]},{id:2,changes:[]}]});
assert.equal(log.at(-1).message,`La Cantine sert ${offered.nom} : +80 XP de ${offered.caracteristique} pour 2 mercenaires (1 gagne un point).`);
const buildings=fs.readFileSync(path.join(ROOT,"prototype-web","camp-buildings-ui.js"),"utf8");
// Elle se construit dans Construction (Idan, 2026-11-26 : « On ajoute la possibilité de construire dans la fenêtre
// construction »), la Cave aussi (2026-12-23) : avec les salles, sous le nom de la Taverne (Idan, 2026-12-31 : les
// quatre listes de Construction) ; elles s'ouvrent ensuite à la Taverne.
assert.match(buildings,/const CAMP_BUILT_HERE=new Set\(\["canteen","cellar"\]\);/,"la Cantine et la Cave dans Construction");
assert.match(buildings,/\.filter\(\(\{row\}\)=>row&&row\.prix_base!=null\)/,"pas les lieux sans prix (les ateliers du Village)");
assert.match(buildings,/if\(tavern\) return \{\.\.\.e,room:true,group:"Taverne"\};/,"avec les salles, sous la Taverne");

console.log("La Cantine : salle de la Taverne, 10 plats, 40 × niveau XP par jour, nouveaux plats avec le Labo, écran — OK");
