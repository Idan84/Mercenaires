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
assert.match(box.innerHTML,/Feu-05-E06.*Vie-03-E06/s);
assert.equal(run("magicSchoolUi.back()"),true);
assert.equal(run("magicSchoolUi.back()"),false);
click(school);
assert.match(box.innerHTML,/Puissance magique/);
click("books");
assert.match(box.innerHTML,/Aucun manuel/);
click("studies");
assert.match(box.innerHTML,/Aucun apprentissage/);
click("director");
assert.match(box.innerHTML,/building-post-panel/);
game.campaign=null;
run("renderBuildingPage()");
assert.equal(classes["magic-school"],false);
console.log("École de magie — 10 accès, 560 images, niveaux mixtes, chantiers et navigation OK");

// Les dix cadrages gardent la scène dans le cadre et le battant visible.
// Simulation de l'animation et d'un retour interrompant le zoom.
game.campaign={day:1,company:{gold:500,roster:[],stock:[]}};
levels[school]=10;
let reduced=false,animation,focus,chosen;
const camera={animate(frames,options){animation={frames,options};}};
box.querySelector=selector=>selector===".magic-camera"?camera:{focus(){focus=selector;}};
ctx.window={matchMedia:()=>({matches:reduced})};
ctx.getComputedStyle=()=>({transform:box.innerHTML.match(/magic-camera" style="transform:([^"]+)/)[1]});
ctx.chooseCaptainTraining=code=>{chosen=code;};
rules.trainingRooms=()=>Object.keys(art).map(key=>({code:"magic_room_"+key,building:school,label:key}));
run('openBuildingPage("magic_school")');
assert.match(box.innerHTML,/Grand hall/);
const normal=ctx.getComputedStyle().transform;
for(const key of Object.keys(art)){
  const code="magic_room_"+key;
  const bounds=box.innerHTML.split('data-school="'+code+'" style="')[1].split('"')[0].match(/[\d.]+/g).map(Number);
  for(const n of [0,10]){
    levels[code]=n;
    click(code);
    assert.ok(box.innerHTML.includes('class="magic-unzoom"'));
    assert.equal(focus,".magic-sheet h2");
    const {frames,options}=animation;
    assert.equal(frames[0].transform,normal);
    assert.ok(options.duration>0);
    const [tx,ty,scale]=frames[1].transform.match(/-?[\d.]+/g).map(Number);
    assert.ok(scale>1);
    for(const [delta,start,width] of [[tx,bounds[0],bounds[2]],[ty,bounds[1],bounds[3]]]){
      assert.ok(Math.abs(delta)<=50*(scale-1)+1e-6);
      assert.ok(50+delta+(start-50)*scale>=-0.01,key);
      assert.ok(50+delta+(start+width-50)*scale<=100.01,key);
    }
    assert.equal(box.innerHTML.includes("data-school-train="),n>0);
    if(n){
      events.click({stopPropagation(){},target:{closest:s=>s==="[data-school-train]"?{dataset:{schoolTrain:code}}:null}});
      assert.equal(chosen,code);
    }
    if(n) click("");else assert.equal(run("magicSchoolUi.back()"),true);
    assert.equal(animation.frames[1].transform,normal);
    assert.equal(focus,'[data-school="'+code+'"]');
  }
}
reduced=true;animation=null;
click(fire);
assert.equal(animation,null);
assert.notEqual(ctx.getComputedStyle().transform,normal);
console.log("Dix zooms, retour, clavier, mouvement réduit et entraînement OK");
