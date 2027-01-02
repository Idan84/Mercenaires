"use strict";
// node tests/magic-school-ui.test.js
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const web=path.join(__dirname,"../prototype-web");
const rows=require("../data/reference/camp-buildings.json").rows;
const school="magic_school",fire="magic_room_fire",levels={},work={},events={},classes={};
const box={
  classList:{toggle(key,on){classes[key]=on;}},
  addEventListener(type,fn){events[type]=fn;},querySelector(){return null;}
};
const rules={
  expeditionOf:()=>null,campBuildingRow:code=>rows.find(r=>r.code===code),campBuildingCodes:()=>rows.map(r=>r.code),buildingLevel:(c,key)=>levels[key]||0,
  buildingWork:(c,key)=>work[key],campBuildingEffects:()=>({}),buildingPlaces:()=>0,
  trainingRooms:()=>[{building:school,code:school,label:"Salle généraliste"},{building:school,code:fire,label:"Salle du Feu"}],captainTraining:()=>school,
  // L'affectation (Idan, 2026-12-30) : personne d'affecté.
  roomAssignees:()=>[],roomPlacesUsed:()=>0,schoolEntryOf:()=>null,trainingRoomOf:()=>null,canAssignTraining:()=>({ok:true}),
  nextBuildingLevel(c,key){
    const level=(levels[key]||0)+1;
    return level>10?null:{level,gold:100,days:2,locked:key!==school&&level>levels[school],requires:{name:"École"}};
  }
};
const game={campaign:{day:1,company:{gold:500,roster:[],stock:[]}},referenceData:{parchemins:require("../data/reference/parchemins.json")}};
// La liste « Nommer un directeur » lit la règle du poste (school-director.js, canOffer ; audit, Idan, 2026-12-27).
const ctx=vm.createContext({game,campaignRules:()=>rules,esc:String,fmt:String,openCampScene(){},pageWheel:fn=>fn,MercenairesCampPosts:{postOf:()=>null,postName:require("../game-core/camp-posts.js").postName},
  MercenairesSchoolDirector:require("../game-core/school-director.js"),MercenairesAgenda:require("../game-core/agenda.js"),MercenairesRecruitDialogue:require("../game-core/recruit-dialogue.js"),
  $:id=>id==="building-view"?box:null,stockGroups:()=>[],renderStockTile:String});
const run=source=>vm.runInContext(source,ctx);
// merc-card-ui.js d'abord, comme dans le jeu (le filtre « Disponibles » des nominations).
for(const file of ["merc-card-ui","camp-buildings-ui","parchemin-ui","dispensary-ui","school-director-ui","spell-study-ui","magic-school-ui"])
  run(fs.readFileSync(path.join(web,file+".js"),"utf8"));
ctx.currentSchoolDirector=()=>null;
run('magicSchoolUi.bind($("building-view"))');
const click=school=>events.click({stopPropagation(){},target:{closest:s=>s==="[data-school]"?{dataset:{school}}:null}});
const tag=n=>String(n).padStart(2,"0");
const art={transmutation:"Transmutation",summoning:"Invocation",telekinesis:"Telekinesie",lightning:"Foudre",fire:"Feu",illusion:"Illusion",water:"Eau",staff:"Baton",necromancy:"Necromancie",life:"Vie"};
const files=new Set();
for(let h=1;h<=10;h++){
  levels[school]=h;
  for(let n=0;n<=h;n++){
    for(const key in art) levels["magic_room_"+key]=n;
    run('openBuildingPage("magic_school")');
    assert.equal(classes["magic-school"],true);
    assert.equal((box.innerHTML.match(/class="magic-hit"/g)||[]).length,n?10:0,"les salles construites seules se cliquent");
    // La brique « Améliorer » montre la vignette du dernier niveau (Idan, 2027-01-01 : « Vignette 10 ») ; les autres
    // images suivent les niveaux.
    assert.match(box.innerHTML,/<img class="dorm-vignette" src="assets\/magic-school\/Ecole-10\.webp"/);
    const images=Array.from(box.innerHTML.replace(/<img class="dorm-vignette"[^>]*>/g,"").matchAll(/src="assets\/magic-school\/([^"]+)"/g),m=>m[1]);
    assert.deepEqual(images,["Ecole-"+tag(h)+".webp",...n?Object.values(art).map(name=>name+"-"+tag(n)+"-E"+tag(h)+".webp"):[]]);
    images.forEach(file=>files.add(file));
  }
}
assert.equal(files.size,560);
for(const file of files) assert.ok(fs.existsSync(path.join(web,"assets/magic-school",file)),file);
levels[school]=5;
for(const row of rows.filter(r=>r.code.startsWith("magic_room_"))){
  levels[row.code]=0;
  click(row.code);
  assert.ok(box.innerHTML.includes('data-camp-build="'+row.code+'"'));
  assert.match(box.innerHTML,/Construire/);
}
levels[fire]=5;
levels.magic_room_life=3;
click(fire);
assert.match(box.innerHTML,/data-camp-build="magic_room_fire" disabled/);
assert.doesNotMatch(box.innerHTML,/data-captain-train=/,"le capitaine s'entraîne depuis le module");
run(`campPresence.open="${fire}";renderBuildingPage()`);
assert.match(box.innerHTML,/<div class="presence-pied"><button type="button" class="cap-btn cap-btn--plein presence-affecter" data-training-pick="magic_room_fire">Affecter<\/button><\/div>/);
run("presenceReset();renderBuildingPage()");
// Le hall replié (Idan, 2026-12-26 : « un bouton rétractable ») : à l'arrivée, le bandeau « École de magie » et tout le
// hall ; au clic, le parchemin se déplie, et le reste pendant la visite ; sa languette ou Échap le replient.
click("");
assert.match(box.innerHTML,/<aside class="dorm-sheet parchemin magic-sheet is-folded">\s*<button type="button" class="magic-band" data-school-unfold aria-expanded="false"[^>]*>\s*<span class="titre-carte">École de magie<\/span><\/button>/,
  "replié : le parchemin caché, le bandeau à sa hauteur");
assert.doesNotMatch(box.innerHTML,/magic-fold/);
assert.deepEqual(Array.from(box.innerHTML.matchAll(/class="magic-hit" data-school="([^"]+)"/g),m=>m[1]).sort(),["magic_room_fire","magic_room_life"]);
const unfold=()=>events.click({stopPropagation(){},target:{closest:s=>s==="[data-school-unfold]"?{}:null}});
unfold();
assert.match(box.innerHTML,/class="dorm-sheet parchemin magic-sheet is-unfolding">\s*<button type="button" class="magic-fold" data-school-fold aria-label="Replier le parchemin">‹<\/button>/);
click(fire);
assert.doesNotMatch(box.innerHTML,/magic-fold|magic-band/,"une salle n'a ni bandeau ni languette");
work[school]={level:6,endDay:4};
click("");
assert.match(box.innerHTML,/class="dorm-sheet parchemin magic-sheet">/,"toujours ouvert au retour, sans rejouer l'animation");
assert.match(box.innerHTML,/prêt dans 3\sjours/);
assert.match(box.innerHTML,/Feu-05-E05.*Vie-03-E05/s);
levels[school]=6;
delete work[school];
work[fire]={level:6,endDay:3};
click(fire);
assert.match(box.innerHTML,/prêt dans 2\sjours/);
assert.equal(run("magicSchoolUi.back()"),true);
assert.match(box.innerHTML,/Feu-05-E06.*Vie-03-E06/s);
assert.equal(run("magicSchoolUi.back()"),true,"Échap replie d'abord le parchemin du hall");
assert.match(box.innerHTML,/magic-band/);
assert.equal(run("magicSchoolUi.back()"),false);
unfold();
assert.doesNotMatch(box.innerHTML,/magic-band/);
events.click({stopPropagation(){},target:{closest:s=>s==="[data-school-fold]"?{}:null}});
assert.match(box.innerHTML,/magic-band/,"la languette aussi");
unfold();
// La Salle généraliste : un bouton du parchemin de l'École (Idan, 2026-12-26 : « c'est juste un bouton sur l'index de
// l'école de magie »), qui ouvre les mercenaires présents.
assert.match(box.innerHTML,/<p class="titre-carte" tabindex="-1">École de magie<\/p>/);
assert.match(box.innerHTML,/data-presence-open="magic_school"[^>]*>[\s\S]*?<b>À l’entraînement<\/b><small>Personne<\/small>/,"« À l'entraînement », comme les autres salles");
const captainBefore=rules.captainTraining;
rules.captainTraining=()=>null;
run('campPresence.open="magic_school";renderBuildingPage()');
assert.match(box.innerHTML,/<h2 class="presence-titre">À l’entraînement<\/h2>/);
assert.match(box.innerHTML,/L’entraînement permet de progresser en puissance magique\./);
// « Affecter » à la place de « S'entraîner personnellement » (Idan, 2026-12-30).
assert.match(box.innerHTML,/data-training-pick="magic_school">Affecter/);
assert.doesNotMatch(box.innerHTML,/class="general"|plans-veil/,"plus de fenêtre au centre du hall");
rules.captainTraining=captainBefore;
run("presenceReset();renderBuildingPage()");
click("books");
assert.match(box.innerHTML,/Aucun manuel/);
click("");
// La carte du directeur (Idan, 2026-12-26) : poste vacant, le carré + et « Proposer le poste » ouvrent le choix.
assert.match(box.innerHTML,/class="cd-avatar cd-plus" data-school="director"/);
assert.match(box.innerHTML,/<span class="cd-titre">Directeur de l’École<\/span><span class="cd-nom">Proposer le poste<\/span>/);
assert.match(box.innerHTML,/Bibliothèque/);
assert.doesNotMatch(box.innerHTML,/data-captain-train|Apprentissages/);
game.campaign.company.gold=0;
click("build");
assert.match(box.innerHTML,/dorm-cost is-short/);
assert.doesNotMatch(box.innerHTML,/Ressources insuffisantes/);
game.campaign.company.gold=500;
assert.match(box.innerHTML,/data-camp-build="magic_room_water"/);
assert.doesNotMatch(box.innerHTML,/data-camp-build="magic_room_fire"/);
click("magic_room_water");
assert.match(box.innerHTML,/data-camp-build="magic_room_water"/);
ctx.currentSchoolDirector=()=>({id:"mage",name:"Orion"});
ctx.renderAvatar=()=>"<img>";
click("");
assert.match(box.innerHTML,/Orion/);
assert.match(box.innerHTML,/data-character-id="mage"/);
assert.match(box.innerHTML,/class="cd-parler" data-character-talk="mage"/);
assert.doesNotMatch(box.innerHTML,/Proposer le poste/);
ctx.currentSchoolDirector=()=>null;
// « Assigner un professeur » (Idan, 2026-12-26 : « Le bouton apprentissage n'est pas clair ») : le parchemin de droite des
// mercenaires présents ; l'élève de la salle qui apprend un sort (pas celui qui le perfectionne), puis qui le connaît, du
// meilleur en Transmission du savoir au moins bon ; grisé quand personne ne le connaît.
const knowsFire=[{code:"fire_bolt"}];
const team=[{id:1,name:"Flamme",spells:[]},{id:2,name:"Onde",spells:[]},
  {id:3,name:"Braise",spells:knowsFire,skills:{camp:{"Transmission du savoir":48}}},{id:4,name:"Tison",spells:knowsFire,skills:{camp:{"Transmission du savoir":20}}}];
game.campaign.company.roster=team.slice();
const studies=[{id:"s1",room:fire,studentId:1,spellCode:"fire_bolt",spellName:"Trait de feu",teacherId:null},
  {kind:"perfect",id:"s2",room:fire,studentId:2,spellCode:"fire_bolt",spellName:"Trait de feu"}];
rules.spellStudy={studiesOf:()=>studies,isPlanned:()=>false,canTeach:(c,s,t)=>t.id===4?{ok:false,reason:"Il est en mission."}:{ok:true}};
const teach=()=>{ run('campPresence.open="teach:magic_room_fire";renderBuildingPage()'); return box.innerHTML.split('class="dorm-sheet presence-sheet"')[1]||""; };
click(fire);
assert.match(box.innerHTML,/data-presence-open="teach:magic_room_fire" aria-pressed="false">[\s\S]*?<b>Assigner un professeur<\/b><small>1 élève sans professeur<\/small>/);
assert.ok(box.innerHTML.indexOf('data-school="books"')<box.innerHTML.indexOf('data-presence-open="teach:'),"« Apprendre un sort » d'abord");
assert.doesNotMatch(box.innerHTML,/sheet-close/,"plus de croix en haut de la salle : le bouton du lieu en bas à droite");
let sheet=teach();
assert.match(sheet,/<h2 class="presence-titre">Assigner un professeur<\/h2>/);
assert.match(sheet,/<p class="presence-texte">Flamme apprend Trait de feu\. Le professeur doit connaître le sort ; il enseigne dès le lendemain, jusqu’à la fin\.<\/p>/);
assert.ok(sheet.indexOf("Braise")<sheet.indexOf("Tison"),"la meilleure Transmission d'abord");
assert.match(sheet,/data-study-teacher="s1" data-teacher-id="3" data-bulle="Proposer Braise · Transmission 48"/);
assert.match(sheet,/data-study-teacher="s1" data-teacher-id="4" disabled[^>]*>[\s\S]*?<em>Il est en mission\.<\/em>/);
assert.doesNotMatch(sheet,/Onde/,"pas de professeur pour perfectionner (doc 12)");
assert.match(sheet,/class="sheet-close croix" data-presence-close/);
assert.ok(box.innerHTML.includes("interiors/Feu-"),"la salle reste derrière");
// Son professeur : sa carte, à libérer ; le bouton le nomme.
Object.assign(studies[0],{teacherId:3,teacherStarted:false});
sheet=teach();
assert.match(sheet,/data-study-release="s1" data-teacher-id="3"[^>]*>[\s\S]*?<em>Professeur dès demain<\/em>/);
assert.match(box.innerHTML,/<small>Professeur : Braise<\/small>/);
// Deux élèves sans professeur : d'abord l'élève, puis ses professeurs ; la croix ramène aux élèves.
Object.assign(studies[0],{teacherId:null});
studies.push({id:"s3",room:fire,studentId:2,spellCode:"fire_bolt",spellName:"Trait de feu",teacherId:null});
sheet=teach();
assert.match(box.innerHTML,/<small>2 élèves sans professeur<\/small>/);
assert.match(sheet,/data-teach-study="s1"[\s\S]*data-teach-study="s3"/);
events.click({stopPropagation(){},target:{closest:s=>s==="[data-teach-study]"?{dataset:{teachStudy:"s3"}}:null}});
sheet=box.innerHTML.split('class="dorm-sheet presence-sheet"')[1]||"";
assert.match(sheet,/Onde apprend Trait de feu\./);
assert.match(sheet,/class="sheet-close croix" data-teach-study=""/);
events.click({stopPropagation(){},target:{closest:s=>s==="[data-teach-study]"?{dataset:{teachStudy:""}}:null}});
assert.match(box.innerHTML,/data-teach-study="s3"/);
// Changer de salle referme le parchemin.
click(fire);
assert.doesNotMatch(box.innerHTML,/presence-sheet/);
// Personne ne connaît le sort : grisé.
studies.pop();
game.campaign.company.roster=team.slice(0,2);
click(fire);
assert.match(box.innerHTML,/data-presence-open="teach:magic_room_fire" aria-pressed="false" disabled>[\s\S]*?<small>Personne ne connaît ce sort<\/small>/);
delete rules.spellStudy;
click("");
click("director");
assert.match(box.innerHTML,/disp-register/);
assert.match(box.innerHTML,/data-director-offer/);
assert.doesNotMatch(box.innerHTML,/steward-pick/);
game.campaign=null;
run("renderBuildingPage()");
assert.equal(classes["magic-school"],false);
console.log("École de magie — 10 accès, 560 images, niveaux mixtes, chantiers et navigation OK");

// Le zoom se termine avant la fiche et ne reste jamais affiché.
game.campaign={day:1,company:{gold:500,roster:[],stock:[]}};
levels[school]=10;
delete work[fire];
let reduced=false,animation,focus,chosen;
const camera={animate(frames,options){return animation={frames,options,cancel(){this.cancelled=true;}};}};
box.classList.add=k=>classes[k]=true;
box.classList.remove=k=>classes[k]=false;
box.querySelector=selector=>selector===".magic-camera"?(box.innerHTML.includes("magic-camera")?camera:null):{focus(){focus=selector;}};
ctx.window={matchMedia:()=>({matches:reduced})};
ctx.chooseCaptainTraining=code=>{chosen=code;};
rules.trainingRooms=()=>Object.keys(art).map(key=>({code:"magic_room_"+key,building:school,label:key}));
for(const key of Object.keys(art)) levels["magic_room_"+key]=10;
run('openBuildingPage("magic_school")');
assert.match(box.innerHTML,/École de magie/);
// Les portes des salles construites (les autres ne se cliquent pas).
const doorBox=Object.fromEntries(Object.keys(art).map(key=>["magic_room_"+key,
  box.innerHTML.split('data-school="magic_room_'+key+'" style="')[1].split('"')[0].match(/[\d.]+/g).map(Number)]));
for(const key of Object.keys(art)){
  const code="magic_room_"+key;
  const [x,y,w,h]=doorBox[code];
  levels[code]=0;
  animation=null;
  click(code);
  assert.equal(animation,null);
  assert.match(box.innerHTML,/magic-camera/);
  assert.match(box.innerHTML,/Construire/);
  click("");
  levels[code]=10;
  click(code);
  assert.ok(classes["magic-entering"]);
  const {frames,options}=animation;
  assert.ok(options.duration>0);
  const end=frames.at(-1);
  assert.equal(end.opacity,0);
  const [tx,ty,scale]=end.transform.match(/-?[\d.]+/g).map(Number);
  assert.ok(scale>1);
  for(const [delta,start,width] of [[tx,x,w],[ty,y,h]]){
    assert.ok(Math.abs(delta)<=50*(scale-1)+1e-6);
    assert.ok(Math.abs(delta+(start+width/2-50)*scale)<.01,key);
  }
  animation.onfinish();
  assert.ok(!classes["magic-entering"]);
  assert.ok(box.innerHTML.includes('data-room="'+code+'"'));
  assert.doesNotMatch(box.innerHTML,/magic-camera|magic-hit/);
  assert.equal(focus,".magic-sheet .titre-carte");
  events.click({stopPropagation(){},target:{closest:s=>s==="[data-captain-train]"?{dataset:{captainTrain:code}}:null}});
  assert.equal(chosen,code);
  click("");
  assert.equal(focus,'[data-school="'+code+'"]');
}
click(fire);
const first=animation;
click("magic_room_water");
assert.equal(animation,first);
assert.equal(run("magicSchoolUi.back()"),true);
assert.ok(first.cancelled);
first.onfinish();
assert.match(box.innerHTML,/École de magie/);
reduced=true;animation=null;
click(fire);
assert.equal(animation,null);
assert.match(box.innerHTML,/data-room="magic_room_fire"/);
console.log("Dix passages centrés, portes condamnées, interruption, retour et mouvement réduit OK");

// Le directeur et les élèves passent par le même registre que les soins.
const company=game.campaign.company;
company.roster=Array.from({length:25},(_,i)=>({id:i,name:"Mage "+i,skills:{magic:{Feu:i+1}}}));
company.captainId=0;
company.medicId=1;
company.intendantId=2;
company.lieutenantIds=[3];
company.roster[24].contract={joinDay:2};
const action=(selector,dataset)=>events.click({stopPropagation(){},target:{closest:s=>s===selector?{dataset}:null}});
const turn=step=>action("[data-school-step]",{schoolStep:String(step)});
click("director");
assert.equal(box.innerHTML.match(/data-director-offer=/g).length,20);
assert.match(box.innerHTML,/data-director-offer="24" disabled/);
assert.ok(box.innerHTML.indexOf("Feu 25")<box.innerHTML.indexOf("Feu 24"));
turn(1);
// Le médecin, l'intendant et le lieutenant aussi : nommés, ils quitteraient leur poste (un seul rôle, Idan, 2026-12-30).
assert.equal(box.innerHTML.match(/data-director-offer=/g).length,4);
for(const id of [4,3,2,1]) assert.match(box.innerHTML,new RegExp(`data-director-offer="${id}"`));
ctx.manualRules=()=>({spellOf:()=>({nom:"Boule de feu",ecole:"Feu",code:"fireball",icone:"spells/feu/fireball.webp"})});
company.stock=[{itemType:"manual",id:12,spellCode:"fireball"},{itemType:"manual",id:13,spellCode:"fireball"},{itemType:"manual",id:14,forSale:true}];
company.roster[24].spells=[{code:"fireball"}];
rules.spellStudy={studiesOf:()=>[],canStudy:(c,m)=>({ok:m.id!==21,reason:"En mission"}),canPerfect:()=>({ok:true,room:{code:fire}}),perfectXp:()=>5};
click("books");
assert.match(box.innerHTML,/2 exemplaires/);
action("[data-school-book]",{schoolBook:"12"});
assert.match(box.innerHTML,/data-study-item="12" data-study-perfect="24"/);
assert.match(box.innerHTML,/data-study-offer="21" disabled/);
assert.ok(run("magicSchoolUi.back()"));
assert.match(box.innerHTML,/2 exemplaires/);
company.stock=[];
rules.spellStudy.studiesOf=()=>[{id:"abc",manual:{id:12},room:fire,studentId:4}];
rules.spellStudy.isPlanned=()=>true;
click("books");
assert.match(box.innerHTML,/data-study-stop="abc"/);
levels.magic_room_staff=0;
click("build");
// Construction des salles : chaque salle en vignette à son dernier niveau (Idan, 2026-12-26 : « l'effet Big Mac »).
assert.match(box.innerHTML,/<article class="plan"><img class="plan-vignette" src="assets\/magic-school\/interiors\/Baton-10\.webp" alt="" loading="lazy"><div><strong>Salle du Bâton<\/strong>/);
assert.doesNotMatch(box.innerHTML,/school-mark|pictos\/ecole-/,"plus les pictos des écoles");
assert.match(box.innerHTML,/aria-label="Fermer">×/);
assert.ok(fs.existsSync(path.join(web,"assets/magic-school/interiors/Baton-10.webp")));
const roomsBefore=rules.trainingRooms;
rules.trainingRooms=c=>[...roomsBefore(c),{code:school,building:school,label:"Salle généraliste"}];
const chosenBefore=rules.captainTraining;
rules.captainTraining=()=>null;
run('campPresence.open="magic_school";renderBuildingPage()');
assert.match(box.innerHTML,/class="cap-btn cap-btn--plein presence-affecter" data-training-pick=/);
rules.captainTraining=chosenBefore;
run("presenceReset();renderBuildingPage()");
assert.doesNotMatch(box.innerHTML,/<select/,"plus de liste déroulante pour le capitaine");
rules.trainingRooms=roomsBefore;
assert.doesNotMatch(box.innerHTML,/data-school-picker/);
console.log("Registre partagé, pagination, manuels, perfectionnement et annulation OK");

// Les postes du camp réutilisent les portraits et la navigation des soins.
ctx.MercenairesSchoolDirector={POSTS:[{key:"trainer",building:"trainer_barn",skill:"Dressage"}],
  createSchoolDirectorRules:()=>({canOffer:(c,m)=>Number(m.contract?.joinDay)>c.day?{ok:false,reason:"Il rejoint la compagnie demain matin.",arrival:true}:{ok:true}})};
run("for(const k in schoolDirectorRulesCache) delete schoolDirectorRulesCache[k];");
company.roster.forEach(m=>m.skills.animal={Dressage:100-m.id});
const candidates=run('postPickerPage("trainer","Nommer un Dresseur",0)');
assert.match(candidates,/data-post="trainer" data-director-offer="4"/);
assert.match(candidates,/Dressage 96/);
assert.match(candidates,/class="camp-pages"/);
assert.match(candidates,/data-picker-step="-1"[^>]*disabled/);
const last=run('postPickerPage("trainer","Nommer un Dresseur",1)');
assert.match(last,/data-director-offer="24" disabled/);
assert.match(last,/data-picker-step="1"[^>]*disabled/);
assert.doesNotMatch(last,/data-director-offer="4"/);
rules.trainingRooms=()=>Array.from({length:12},(_,i)=>({building:school,code:"room"+i,label:"Salle "+i}));
rules.captainTraining=()=>"room2";
// Le même bouton partout (Idan, 2026-12-25) : « ici » dans une autre salle, rouge dans la sienne (un clic la libère),
// rien hors des salles d'entraînement.
assert.match(run('captainTrainingButton(game.campaign,"room5")'),/data-captain-train="room5">Entraîner le capitaine ici</);
assert.match(run('captainTrainingButton(game.campaign,"room2")'),/is-chosen" data-captain-train="" aria-pressed="true">Entraînement du capitaine</);
assert.equal(run('captainTrainingButton(game.campaign,"cantine")'),"");
console.log("Maîtres du camp, limites du registre et affectations du capitaine OK");

// La salle dépend de son propre niveau, même si l’école est déjà plus avancée.
box.querySelector=()=>null;
for(const [room,name,spellName] of [
  ["magic_room_life","Vie","Soin rapide"],
  ["magic_room_illusion","Illusion","Sommeil"],
  ["magic_room_water","Eau","Tsunami"],
  ["magic_room_fire","Feu","Trait de feu"],
  ["magic_room_lightning","Foudre","Éclair"],
  ["magic_room_summoning","Invocation","Corbeau"],
  ["magic_room_necromancy","Necromancie","Squelette"],
  ["magic_room_transmutation","Transmutation","Pétrification"],
  ["magic_room_telekinesis","Telekinesie","Lévitation"],
  ["magic_room_staff","Baton",null]
]){
  const icon=room==="magic_room_staff"?"batons":"ecole-"+name.toLowerCase();
  game.campaign.company.gold=500;
  rules.trainingRooms=()=>[{code:room,building:school,label:rules.campBuildingRow(room).nom}];
  rules.captainTraining=()=>null;
  rules.buildingPlaces=(_,code)=>code===room?1+Math.floor(levels[room]/2):0;
  rules.spellStudy.studiesOf=()=>[];
  rules.schoolDayOf=()=>({entries:[]});
  run('openBuildingPage("magic_school")');
  for(let h=1;h<=10;h++){
    levels[school]=h;
    for(let n=1;n<=h;n++){
      levels[room]=n;
      click(room);
      const file="assets/magic-school/interiors/"+name+"-"+tag(n)+".webp";
      assert.ok(fs.existsSync(path.join(web,file)),file);
      assert.ok(box.innerHTML.includes('src="'+file+'"'));
      // Le décor de la salle à son niveau ; la brique « Améliorer », la vignette du dernier (Idan, 2027-01-01).
      assert.equal(box.innerHTML.replace(/<img class="dorm-vignette"[^>]*>/g,"").match(/magic-school\/interiors\//g).length,1);
      // Pas de picto de l'école dans la salle pour l'instant (Idan, 2026-12-26 : « On vire le picto de l'école »).
      assert.ok(!box.innerHTML.includes('src="assets/pictos/'+icon+'.webp"'));
      // Les mercenaires présents (Idan, 2026-12-26) : le bouton dans la salle, le parchemin à droite au clic.
      assert.match(box.innerHTML,new RegExp('data-presence-open="'+room+'"[\\s\\S]*<b>À l’entraînement</b><small>Personne</small>'));
      if(n===1){
        run(`campPresence.open="${room}";renderBuildingPage()`);
        const opened=box.innerHTML.split('class="dorm-sheet presence-sheet"')[1]||"";
        assert.match(opened,/Aucun élève dans cette salle/);
        assert.match(opened,/<strong>0 \/ 1 places<\/strong>/);
        const skill=room==="magic_room_staff"?"bâtons":"magie "+rules.campBuildingRow(room).nom.replace(/^Salle\s+/,"").toLocaleLowerCase("fr");
        assert.ok(opened.includes(`L’entraînement permet de progresser en ${skill}.`),room);
        assert.ok(opened.includes('data-training-pick="'+room+'">Affecter'),room);
        run("presenceReset();renderBuildingPage()");
      }
      // Les raccourcis (Idan, 2026-12-26) : grisés sans élève ni manuel ; rien pour la Salle du Bâton.
      if(room==="magic_room_staff") assert.doesNotMatch(box.innerHTML,/data-school="books"|data-presence-open="teach:/);
      else {
        assert.match(box.innerHTML,/data-presence-open="teach:[a-z_]+" aria-pressed="false" disabled>[\s\S]*?<b>Assigner un professeur<\/b><small>Aucun élève<\/small>/);
        assert.match(box.innerHTML,/data-school="books" disabled>[\s\S]*?<b>Apprendre un sort<\/b><small>Aucun manuel<\/small>/);
      }
      if(n===10) assert.match(box.innerHTML,/Niveau maximal/);
      else {
        assert.match(box.innerHTML,/picto-or.webp/);
        assert.equal(box.innerHTML.includes('data-camp-build="'+room+'" disabled'),n===h);
      }
      click("");
      assert.doesNotMatch(box.innerHTML,/magic-interior/);
    }
  }
  levels[room]=levels[school]=7;
  game.campaign.company.gold=0;
  click(room);
  assert.match(box.innerHTML,/dorm-cost is-short/);
  assert.match(box.innerHTML,/École : niveau 8 requis/,"la condition, la même partout (la brique « Améliorer »)");
  work[room]={level:8,endDay:4};
  click(room);
  assert.match(box.innerHTML,/prêt dans 3\sjours/);
  assert.doesNotMatch(box.innerHTML,/data-build-slaves/);
  delete work[room];
  levels[room]=levels[school]=10;
  rules.captainTraining=()=>room;
  rules.schoolDayOf=()=>({entries:(spellName?[1,2,3,4,5]:[1,2,3,4,5,6]).map(id=>({id,code:room,xp:120}))});
  rules.spellStudy.studiesOf=()=>spellName?[{kind:"perfect",id:9,room,studentId:6,spellName}]:[];
  click(room);
  assert.match(box.innerHTML,/<span class="stn-nom">Titre de niveau non-rédigé<\/span><span class="stn-niveau">Niveau 10<\/span><\/div>/,
    "ni les places (la jauge du module), ni ce qu'entraîne la salle (sa phrase) sous le titre de niveau");
  assert.doesNotMatch(box.innerHTML,/room-sigil|pictos\/ecole-/,"pas de picto de l'école dans la salle, pour l'instant");
  assert.doesNotMatch(box.innerHTML,/captain-train/,"le capitaine dans le module, pas sous la salle");
  if(room==="magic_room_staff"){
    assert.doesNotMatch(box.innerHTML,/data-presence-open="teach:/);
    // Pas de description sous le nom (Idan, 2026-12-27) : elle reste à la Construction.
    assert.ok(!box.innerHTML.includes(rules.campBuildingRow(room).description));
    console.log("Bâton : 55 couples école et salle, six places, capitaine et entraînement sans sorts OK");
    continue;
  }
  // Celui qui perfectionne n'a pas de professeur (doc 12) : grisé.
  assert.match(box.innerHTML,/data-presence-open="teach:[a-z_]+" aria-pressed="false" disabled>[\s\S]*?<small>Aucun élève<\/small>/);
  assert.ok(box.innerHTML.includes("interiors/"+name+"-10.webp"));
  console.log(name+" : 55 couples école et salle, six places, capitaine et apprentissages OK");
}

// « Apprendre un sort » depuis une salle (Idan, 2026-12-26 : « On fait les raccourcis ») : la Bibliothèque réduite aux
// manuels de l'école de la salle ; la croix et le retour ramènent à la salle, son décor reste derrière.
{
  const spells={fireball:{nom:"Boule de feu",ecole:"Feu",code:"fireball"},wave:{nom:"Tsunami",ecole:"Eau",code:"wave"}};
  ctx.manualRules=()=>({spellOf:item=>spells[item.spellCode]});
  company.stock=[{itemType:"manual",id:31,spellCode:"fireball"},{itemType:"manual",id:32,spellCode:"wave"},{itemType:"manual",id:33,spellCode:"wave"}];
  rules.spellStudy.studiesOf=()=>[];
  levels[school]=levels[fire]=3;levels.magic_room_water=3;
  run("magicSchoolUi.reset()");
  click(fire);
  assert.match(box.innerHTML,/data-school="books">[\s\S]*?<b>Apprendre un sort<\/b><small>1 manuel<\/small>/);
  click("books");
  assert.match(box.innerHTML,/<p>Manuels de sorts : Feu<\/p>/);
  assert.ok(box.innerHTML.includes("Boule de feu")&&!box.innerHTML.includes("Tsunami"),"les seuls manuels du Feu");
  assert.ok(box.innerHTML.includes("interiors/Feu-03.webp"),"la salle reste derrière");
  assert.match(box.innerHTML,/class="plain-close croix" data-school="magic_room_fire"/);
  assert.ok(run("magicSchoolUi.back()"));
  assert.match(box.innerHTML,/<p class="titre-carte" tabindex="-1">Salle du Feu<\/p>/);
  click("magic_room_water");
  assert.match(box.innerHTML,/<small>2 manuels<\/small>/);
  run("magicSchoolUi.reset()");
  click("books");
  assert.match(box.innerHTML,/<p>Manuels de sorts<\/p>/);
  assert.ok(box.innerHTML.includes("Boule de feu")&&box.innerHTML.includes("Tsunami"),"depuis le hall : toute la bibliothèque");
  console.log("Raccourci « Apprendre un sort » : manuels de l'école, retour à la salle OK");
}
