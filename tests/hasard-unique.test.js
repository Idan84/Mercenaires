"use strict";

// Les tirages au hasard, écrits une seule fois (inventaire d'uniformisation, A20) : game-core/random.js. Personne ne
// recopie le D100, la boucle du tirage pondéré, le hachage FNV-1a ni mulberry32 ; chaque page charge random.js avant
// le cœur.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const Random=require("../game-core/random.js");

const ROOT=path.join(__dirname,"..");
const SOURCE=path.join("game-core","random.js");
function files(dir,ext){
  return fs.readdirSync(path.join(ROOT,dir),{withFileTypes:true}).flatMap(e=>{
    const rel=path.join(dir,e.name);
    if(e.isDirectory()) return e.name==="vendor"||e.name==="node_modules"?[]:files(rel,ext);
    return ext.test(e.name)?[rel]:[];
  });
}
const COPIES=[
  ["le D100",/Math\.floor\(\s*random\(\)\s*\*\s*100\s*\)\s*\+\s*1|1\s*\+\s*Math\.floor\(\s*random\(\)\s*\*\s*100\s*\)/],
  ["la boucle du tirage pondéré",/\(\s*\w+\s*-=[^;]*\)\s*<=?\s*0\s*\)\s*return|\w+\s*-=\s*[^;]+;\s*if\s*\(\s*\w+\s*<=?\s*0\s*\)\s*return/],
  ["le hachage FNV-1a",/2166136261|0x811c9dc5/i],
  ["mulberry32",/0x6D2B79F5/i]
];
const found=[];
for(const file of [...files("game-core",/\.js$/),...files("prototype-web",/\.(js|html)$/)]){
  if(file===SOURCE) continue;
  fs.readFileSync(path.join(ROOT,file),"utf8").split("\n").forEach((line,i)=>{
    for(const [name,re] of COPIES) if(re.test(line)) found.push(`${name} : ${file}:${i+1} ${line.trim().slice(0,100)}`);
  });
}
assert.deepEqual(found,[],"les tirages se font dans MercenairesRandom (game-core/random.js)");
// Le détecteur lui-même.
assert.ok(COPIES[0][1].test("const roll=()=>Math.floor(random()*100)+1;"));
assert.ok(COPIES[1][1].test("for(const x of list){ if((r-=x.poids)<0) return x; }"));
assert.ok(COPIES[1][1].test("for(const r of list){ roll-=Number(r.poids)||1; if(roll<0) return r; }"));

// Une source fixée : la suite des tirages est connue.
const seq=values=>{ let i=0; return ()=>values[i++%values.length]; };
assert.equal(Random.die(6,()=>0),1);
assert.equal(Random.die(6,()=>0.9999),6);
assert.equal(Random.d100(()=>0.5),51);
assert.equal(Random.index(3,()=>0.99),2);
assert.equal(Random.index(3,()=>1),2,"jamais hors de la liste");
assert.equal(Random.index(0,()=>0.5),-1);
assert.equal(Random.pick(["a","b","c"],()=>0.5),"b");
assert.equal(Random.pick([],()=>0.5),undefined);

// Le tirage pondéré : la part de chacun selon son poids ; un poids négatif, absent ou non numérique pèse 0.
const rows=[{k:"a",p:1},{k:"b",p:3},{k:"c",p:"x"},{k:"d",p:-2}];
const w=r=>Random.weighted(rows,x=>x.p,()=>r).k;
assert.equal(w(0),"a");
assert.equal(w(0.24),"a");
assert.equal(w(0.25),"b");
assert.equal(w(0.99),"b");
assert.equal(Random.weighted([{k:"x"},{k:"y"}],x=>x.p,()=>0.3).k,"y","tous à 0 : le dernier");
assert.equal(Random.weighted([],x=>1,()=>0.3),undefined);
const counts={a:0,b:0};
const fixed=Random.seeded(7);
for(let i=0;i<4000;i++) counts[Random.weighted(rows.slice(0,2),x=>x.p,fixed).k]++;
assert.ok(counts.b/counts.a>2.6&&counts.b/counts.a<3.4,`a ${counts.a}, b ${counts.b}`);

// Le hachage (FNV-1a 32 bits) et les hasards fixés : les mêmes nombres d'une fois sur l'autre.
assert.equal(Random.hash(""),2166136261);
assert.equal(Random.hash("a"),0xe40c292c);
assert.equal(Random.hash("Brak"),Random.hash("Brak"));
const a=Random.seeded(1),b=Random.seeded(1);
assert.deepEqual([a(),a(),a()],[b(),b(),b()]);
assert.ok([a(),a()].every(x=>x>=0&&x<1));
const t1=Random.fromText("recrue-12"),t2=Random.fromText("recrue-12");
assert.deepEqual([t1(),t1()],[t2(),t2()]);
assert.notEqual(Random.fromText("recrue-13")(),Random.fromText("recrue-12")());
assert.ok(seq([0.1])()===0.1);

// Les pages chargent random.js juste après reference-tables.js, avant le reste du cœur.
for(const page of ["prototype-web/index.html","prototype-web/design/index.html","prototype-web/design/graph/index.html"]){
  const html=fs.readFileSync(path.join(ROOT,page),"utf8");
  const scripts=[...html.matchAll(/<script src="\/core\/([^"?]+)"/g)].map(m=>m[1]);
  assert.deepEqual(scripts.slice(0,2),["reference-tables.js","random.js"],page);
}

console.log("Les tirages au hasard : une seule source (random.js) — OK");
