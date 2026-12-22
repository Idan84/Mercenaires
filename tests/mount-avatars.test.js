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

// Le dossier sur Hostinger (Idan, 2026-12-22 : « comme les avatars de mercenaires, un dossier sur le FTP dans lequel le
// jeu va piocher un truc dispo ») : media/Avatars_Montures, indexé par api/montures.php ; les noms de Flow, comme les
// mercenaires (« Destrier_12.jpg » et « Destrier_12_square.jpg ») ; le type dans le nom ou un sous-dossier.
{
  const {buildMountAvatarCatalog}=require("../game-core/avatar-catalog.js");
  const HAUT={w:768,h:1376},CARRE={w:1024,h:1024};
  const fichiers=[
    {path:"Destrier_12.jpg",...HAUT},{path:"Destrier_12_square.jpg",...CARRE},
    {path:"Papillon-télépathe_3.png",...HAUT},{path:"Papillon-télépathe_3_Square.png",...CARRE},
    {path:"Pegases/1.jpg",...HAUT},{path:"Pegases/1_square.jpg",...CARRE},
    {path:"Sanglier de combat_2.webp",...HAUT},{path:"Sanglier de combat_2_square.webp",...CARRE},
    {path:"Loup_5.jpg",...HAUT},
    {path:"Dragon_1.jpg",...HAUT}
  ];
  const {rows,warnings}=buildMountAvatarCatalog(fichiers,{mounts},{baseUrl:"/media/Avatars_Montures/"});
  assert.deepEqual(rows.map(r=>r.code),mounts.rows.map(r=>r.code),"une ligne par type de monture");
  const de=code=>rows.find(r=>r.code===code).avatars;
  assert.deepEqual(de("destrier"),[{id:"destrier-012",carre:"/media/Avatars_Montures/Destrier_12_square.jpg",
    portrait:"/media/Avatars_Montures/Destrier_12.jpg",source:"Destrier_12.jpg"}]);
  assert.deepEqual(de("papillon_telepathe").map(a=>a.id),["papillon_telepathe-003"],"accents et tirets indifférents");
  assert.equal(de("papillon_telepathe")[0].carre,"/media/Avatars_Montures/Papillon-t%C3%A9l%C3%A9pathe_3_Square.png");
  assert.deepEqual(de("pegase").map(a=>a.id),["pegase-001"],"le type dans le sous-dossier, au pluriel");
  assert.deepEqual(de("sanglier").map(a=>a.id),["sanglier-002"],"son nom ou son code");
  assert.deepEqual(de("loup"),[],"il manque le carré");
  assert.ok(warnings.some(w=>/loup-005 : il manque le carré/.test(w)));
  assert.ok(warnings.some(w=>/Dragon_1\.jpg : type de monture inconnu/.test(w)));
  // Le jeu pioche dedans : un avatar libre de son type.
  const regles=createStableRules({reference:{...reference,mountAvatars:{rows}},random,makeItem,camp:{buildingLevel:()=>10}});
  const etat={day:1,company:{roster:[],stock:[]}};
  const sanglier=makeItem("mount",mounts.rows.find(r=>r.code==="sanglier").nom);
  regles.welcome(etat,sanglier);
  assert.equal(sanglier.avatar,"sanglier-002");
  assert.equal(regles.avatarOf(sanglier).portrait,"/media/Avatars_Montures/Sanglier%20de%20combat_2.webp");
  // Le chargement du jeu (Git et Hostinger réunis), l'index PHP, le dossier créé à la mise en ligne avec son LISEZ-MOI.
  assert.match(source,/fetch\("\/api\/montures\.php"/);
  assert.match(source,/buildMountAvatarCatalog\(/);
  assert.match(source,/const montures = loadMountAvatarCatalog\(data\);[^]*data\.mountAvatars = await montures;/);
  const php=fs.readFileSync(path.join(ROOT,"prototype-web","api","montures.php"),"utf8");
  assert.match(php,/avatar_find_dir\(\$site, \['media', 'avatars_montures'\]\)/);
  assert.match(fs.readFileSync(path.join(ROOT,"scripts","build-site.sh"),"utf8"),/node scripts\/build-mount-avatar-folder\.js "\$OUT"/);
  const lisezMoi=require("../scripts/build-mount-avatar-folder.js").lisezMoi();
  for(const m of mounts.rows) assert.ok(lisezMoi.includes(`: ${m.nom}\n`),m.nom);
  assert.match(lisezMoi,/Papillon-telepathe_1\.jpg et Papillon-telepathe_1_square\.jpg/);
  // Les noms d'exemple du LISEZ-MOI sont bien reconnus.
  const exemples=[...lisezMoi.matchAll(/^- (\S+_1)\.jpg et \S+_1_square\.jpg : (.+)$/gm)];
  assert.equal(exemples.length,mounts.rows.length);
  const essai=buildMountAvatarCatalog(exemples.flatMap(([,nom])=>[{path:nom+".jpg",...HAUT},{path:nom+"_square.jpg",...CARRE}]),{mounts});
  assert.deepEqual(essai.warnings,[]);
  assert.ok(essai.rows.every(r=>r.avatars.length===1));
}
console.log("Avatars des montures : dossier Hostinger, noms de Flow — OK");
