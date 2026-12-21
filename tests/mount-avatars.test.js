"use strict";

// Les avatars des montures (Idan, 2026-12-21 : « j'en ferai plusieurs par type de monture. Tu peux mettre en placeholder
// en attendant. A la création de la monture, on lui attribuera un avatar et si on est à court d'avatar, on réutilise, de
// préférence, les montures mortes ! ») : un avatar de son type jamais donné ; à court, celui d'une monture morte ; puis un
// qu'aucune des nôtres ne porte plus ; puis un au hasard. Sans avatar pour son type : aucun (le cadre provisoire).
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createStableRules}=require("../game-core/stables.js");

const ROOT=path.resolve(__dirname,"..");
const read=f=>JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference",f),"utf8"));
const catalogue=read("mount-avatars.json");
const mounts=read("mounts.json");
// Le catalogue : une ligne par type de monture, vide en attendant les images d'Idan.
assert.deepEqual(catalogue.rows.map(r=>r.code),mounts.rows.map(r=>r.code));
assert.equal(catalogue.row_count,catalogue.rows.length);
for(const r of catalogue.rows) for(const a of r.avatars){
  assert.ok(a.id&&a.carre&&a.portrait,r.code);
  for(const f of [a.carre,a.portrait]){
    assert.match(f,new RegExp(`^assets/montures/${r.code}/[a-z0-9-]+\\.webp$`),"sans accent : "+f);
    assert.ok(fs.existsSync(path.join(ROOT,"prototype-web",f)),f);
  }
}
const source=fs.readFileSync(path.join(ROOT,"prototype-web","reference-data.js"),"utf8");
assert.match(source,/  mountAvatars: "mount-avatars\.json",/);

// La règle, sur un catalogue d'essai : trois avatars de destrier.
const avatars=[1,2,3].map(n=>({id:"destrier-"+n,carre:`assets/montures/destrier/destrier-${n}-carre.webp`,portrait:`assets/montures/destrier/destrier-${n}-portrait.webp`}));
let seed=5;const random=()=>((seed=(seed*16807)%2147483647)/2147483647);
const reference={mounts,animalNames:read("animal-names.json"),mountAvatars:{rows:[{code:"destrier",avatars},{code:"loup",avatars:[]}]}};
let n=0;
const makeItem=(type,nom)=>{const row=mounts.rows.find(r=>r.nom===nom);return {id:"m"+(++n),itemType:"mount",name:nom,mountCode:row.code,owner:null};};
const rules=createStableRules({reference,random,makeItem,camp:{buildingLevel:()=>10}});
const state={day:1,company:{roster:[],stock:[]}};
const arrive=code=>{const item=makeItem("mount",mounts.rows.find(r=>r.code===code).nom);rules.welcome(state,item);state.company.stock.push(item);return item;};
const a=arrive("destrier"),b=arrive("destrier"),c=arrive("destrier");
assert.equal(new Set([a.avatar,b.avatar,c.avatar]).size,3,"trois destriers, trois avatars différents");
assert.ok(a.petName,"son nom aussi, à l'arrivée");
assert.deepEqual(rules.avatarOf(a),avatars.find(x=>x.id===a.avatar));
assert.equal(arrive("loup").avatar,undefined,"pas d'avatar pour son type : aucun (le cadre provisoire)");
// À court : l'avatar d'une monture morte d'abord, même si une autre (relâchée) en a laissé un.
rules.applyAftermath(state,[{id:b.id,dead:true}]);
assert.ok(!state.company.stock.includes(b));
assert.deepEqual(state.company.mountAvatars.morts,[b.avatar]);
rules.release(state,c.id);
const d=arrive("destrier");
assert.equal(d.avatar,b.avatar,"l'avatar de la monture morte, avant celui de la relâchée");
assert.deepEqual(state.company.mountAvatars.morts,[]);
const e=arrive("destrier");
assert.equal(e.avatar,c.avatar,"puis celui qu'aucune des nôtres ne porte plus");
const f=arrive("destrier");
assert.ok(avatars.some(x=>x.id===f.avatar),"tous portés : un au hasard");
// Déjà doté : on ne le change pas ; un avatar retiré du catalogue est remplacé.
assert.equal(rules.giveAvatar(state,a),a.avatar);
a.avatar="disparu";
assert.ok(avatars.some(x=>x.id===rules.giveAvatar(state,a)));
// L'achat (merchant-ui.js) passe par la même arrivée.
assert.match(fs.readFileSync(path.join(ROOT,"prototype-web","merchant-ui.js"),"utf8"),/onAcquire:\(state,item\)=>\{ if\(typeof campaignRules==="function"\) campaignRules\(\)\.stableRules\?\.welcome\(state,item\); \}/);

console.log("Avatars des montures : catalogue, attribution, montures mortes d'abord — OK");
