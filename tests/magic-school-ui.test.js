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
  campBuildingRow:code=>rows.find(r=>r.code===code),buildingLevel:(c,key)=>levels[key]||0,
  buildingWork:(c,key)=>work[key],campBuildingEffects:()=>({}),buildingPlaces:()=>0,
  trainingRooms:()=>[{building:school,code:school,label:"Salle généraliste"}],captainTraining:()=>school,
  nextBuildingLevel(c,key){
    const level=(levels[key]||0)+1;
    return level>10?null:{level,gold:100,days:2,locked:key!==school&&level>levels[school],requires:{name:"École"}};
  }
};
const game={campaign:{day:1,company:{gold:500,roster:[],stock:[]}}};
const ctx=vm.createContext({game,campaignRules:()=>rules,esc:String,fmt:String,openCampScene(){},
  $:id=>id==="building-view"?box:null,stockGroups:()=>[],renderStockTile:String});
const run=source=>vm.runInContext(source,ctx);
for(const file of ["camp-buildings-ui","spell-study-ui","magic-school-ui"])
  run(fs.readFileSync(path.join(web,file+".js"),"utf8"));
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
    assert.equal(box.innerHTML.match(/class="magic-hit"/g).length,10);
    const images=Array.from(box.innerHTML.matchAll(/src="assets\/magic-school\/([^"]+)"/g),m=>m[1]);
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
assert.match(box.innerHTML,/data-captain-training/);
work[school]={level:6,endDay:4};
click("");
assert.match(box.innerHTML,/prêt dans 3 jours/);
assert.match(box.innerHTML,/Feu-05-E05.*Vie-03-E05/s);
levels[school]=6;
delete work[school];
work[fire]={level:6,endDay:3};
click(fire);
assert.match(box.innerHTML,/prêt dans 2 jours/);
assert.equal(run("magicSchoolUi.back()"),true);
assert.match(box.innerHTML,/Feu-05-E06.*Vie-03-E06/s);
assert.equal(run("magicSchoolUi.back()"),false);
click(school);
assert.match(box.innerHTML,/Puissance magique/);
click("books");
assert.match(box.innerHTML,/Aucun manuel/);
click("");
assert.match(box.innerHTML,/Nommer un directeur/);
assert.match(box.innerHTML,/Bibliothèque/);
assert.doesNotMatch(box.innerHTML,/data-captain-training|Apprentissages/);
click("build");
assert.match(box.innerHTML,/data-school="magic_room_water"/);
assert.doesNotMatch(box.innerHTML,/data-school="magic_room_fire"/);
click("magic_room_water");
assert.match(box.innerHTML,/data-camp-build="magic_room_water"/);
ctx.currentSchoolDirector=()=>({id:"mage",name:"Orion"});
ctx.renderAvatar=()=>"<img>";
click("");
assert.match(box.innerHTML,/Orion/);
assert.match(box.innerHTML,/data-character-id="mage"/);
assert.match(box.innerHTML,/data-director-recall/);
assert.doesNotMatch(box.innerHTML,/Nommer un directeur/);
ctx.currentSchoolDirector=()=>null;
game.campaign.company.roster=[{id:1,name:"Flamme"},{id:2,name:"Onde"}];
rules.spellStudy={studiesOf:()=>[fire,"magic_room_water"].map((room,i)=>({kind:"perfect",id:i,room,studentId:i+1})),isPlanned:()=>true};
click(fire);
assert.match(box.innerHTML,/Apprentissages/);
click("studies");
assert.match(box.innerHTML,/Flamme/);
assert.doesNotMatch(box.innerHTML,/Onde/);
assert.ok(run("magicSchoolUi.back()"));
assert.match(box.innerHTML,/data-room="magic_room_fire"/);
delete rules.spellStudy;
click("");
click("director");
assert.match(box.innerHTML,/building-post-panel/);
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
run('openBuildingPage("magic_school")');
assert.match(box.innerHTML,/École de magie/);
for(const key of Object.keys(art)){
  const code="magic_room_"+key;
  const [x,y,w,h]=box.innerHTML.split('data-school="'+code+'" style="')[1].split('"')[0].match(/[\d.]+/g).map(Number);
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
  assert.equal(focus,".magic-sheet h2");
  events.click({stopPropagation(){},target:{closest:s=>s==="[data-school-train]"?{dataset:{schoolTrain:code}}:null}});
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
