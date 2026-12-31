"use strict";
// node tests/building-maps.test.js
// Les cartes des bâtiments (data/reference/building-maps.json, prototype-web/building-map-ui.js ; Idan, 2026-12-28 :
// « un module commun au Ludus et à l'Académie ») : un seul format pour tous ; chaque image existe, à la taille dite
// quand le calque n'est pas mis à l'échelle ; un placement pour chaque salle à chaque niveau possible du bâtiment.
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const web=path.join(__dirname,"../prototype-web");
const maps=require("../data/reference/building-maps.json");
const rows=require("../data/reference/camp-buildings.json").rows;

// Largeur et hauteur d'un webp (en-têtes VP8, VP8L, VP8X).
function webpSize(file){
  const b=fs.readFileSync(file);
  assert.equal(b.toString("ascii",0,4)+b.toString("ascii",8,12),"RIFFWEBP",file);
  const chunk=b.toString("ascii",12,16);
  if(chunk==="VP8X") return [1+b.readUIntLE(24,3),1+b.readUIntLE(27,3)];
  if(chunk==="VP8L"){ const v=b.readUInt32LE(21);return [1+(v&0x3fff),1+((v>>14)&0x3fff)]; }
  if(chunk==="VP8 ") return [b.readUInt16LE(26)&0x3fff,b.readUInt16LE(28)&0x3fff];
  throw new Error("webp inconnu : "+file);
}
const box=v=>Array.isArray(v)&&v.length===4&&v.every(Number.isFinite);

assert.deepEqual(Object.keys(maps),["ludus","survival_academy","blade_circle"]);
for(const [code,map] of Object.entries(maps)){
  assert.ok(rows.some(r=>r.code===code),code);
  assert.match(map.folder,/^assets\/[a-z]+\/$/);
  assert.equal(map.width,1920);
  assert.equal(map.levels.length,10,code+" : un décor par niveau");
  const rooms=Object.keys(map.rooms);
  assert.deepEqual(rooms.sort(),rows.filter(r=>r.requiert===code&&map.rooms[r.code]).map(r=>r.code).sort());
  for(const [key,room] of Object.entries(map.rooms)){
    assert.ok(rows.some(r=>r.code===key&&r.requiert===code),key);
    assert.equal(room.layers.length,10,key+" : un calque par niveau de la salle");
    for(const layer of room.layers){
      const file=path.join(web,map.folder,layer.file),[w,h]=webpSize(file);
      // Le Ludus est étiré dans son cadre (cour-NN.webp : 1672 × 941 sur 1920 × 1040), ses calques avec lui.
      assert.ok(w>0&&h>0,layer.file);
      if(code==="survival_academy"||code==="blade_circle") assert.deepEqual([w,h],[layer.w,layer.h],layer.file+" : à sa taille");
      assert.ok(box(layer.hit),layer.file);
      const [hx,hy,hw,hh]=layer.hit;
      assert.ok(hx>=0&&hy>=0&&hw>0&&hh>0&&hx+hw<=layer.w&&hy+hh<=layer.h,layer.file+" : la zone de clic dans le calque");
      assert.match(layer.shape,/^-?[\d.]+% -?[\d.]+%(,-?[\d.]+% -?[\d.]+%){2,}$/,layer.file+" : le contour");
      if(layer.contact) assert.ok(box(layer.contact),layer.file);
    }
    if(room.shadow) assert.ok(room.shadow.length===3&&room.shadow.every(Number.isFinite),key);
    if(room.places) assert.equal(room.places.length,10,key);
  }
  map.levels.forEach((level,i)=>{
    const a=i+1;
    assert.ok(fs.existsSync(path.join(web,map.folder,level.background)),level.background);
    for(const key of rooms){
      // Une salle ne dépasse jamais son bâtiment : les niveaux 1 à a ont chacun leur place.
      for(let n=1;n<=a;n++){
        const place=level.places?.[key]?.[n-1]||map.rooms[key].places?.[n-1];
        assert.ok(Array.isArray(place)&&place.length===2&&place.every(Number.isFinite),`${code} ${a} · ${key} ${n}`);
      }
      if(level.places?.[key]) assert.ok(level.places[key].length<=10,key);
    }
    if(level.crest) assert.ok(box(level.crest.rect),code+" "+a);
  });
}
// L'Académie (Chatty, Idan84/Mercenaires#1117) : pas de blason (Idan, 2026-12-28 : « Si tu vois que le blason marche
// pas, on ne le met pas ») ; l'Assommoir coupé à y = 970. Le Ludus : le blason sur sa bannière à chaque niveau.
const circle=maps.blade_circle;
assert.deepEqual(Object.keys(circle.rooms),["blade_long","blade_dual","blade_short","blade_single"],"Salon de thé au premier plan");
for(const level of circle.levels) assert.deepEqual(webpSize(path.join(web,circle.folder,level.background)),[1920,1080]);
const academy=maps.survival_academy;
assert.ok(academy.levels.every(l=>!("crest" in l)));
assert.ok(maps.ludus.levels.every(l=>box(l.crest.rect)));
assert.equal(academy.rooms.survival_poison.cut,970);
assert.deepEqual(Object.keys(academy.rooms),["survival_fire","survival_lightning","survival_cold","survival_stealth","survival_poison"],
  "du fond vers l'avant");
// Le Ludus : la table du Réfectoire du Doctore se décale de 10 px par niveau de la cour.
assert.deepEqual(maps.ludus.levels.map(l=>l.places?.ludus_constitution?.[0][0]??maps.ludus.rooms.ludus_constitution.places[0][0]),
  [0,1,2,3,4,5,6,7,8,9].map(i=>maps.ludus.rooms.ludus_constitution.places[0][0]+10*i));
console.log("Cartes des bâtiments : format commun, images, placements, blason, coupe OK");
