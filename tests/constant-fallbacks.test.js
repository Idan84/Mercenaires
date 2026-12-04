"use strict";

// Les valeurs de repli des constantes : quand le code lit une constante (formula-constants.json) avec une valeur de
// repli, celle-ci est la même que dans le référentiel. Le jeu charge toujours le référentiel ; mais une valeur de repli
// périmée trompe celui qui lit le code (et le futur portage Unreal), et ressort si une constante disparaît.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");

const ROOT=path.resolve(__dirname,"..");
const rows=JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference","formula-constants.json"),"utf8")).rows;
const reference=new Map(rows.map(r=>[r.code,r.valeur]));
// Un code entre guillemets suivi d'une valeur numérique de repli : k("code",12), constant("code",0.5)…
const pattern=/"([a-z_0-9]+(?:\.[a-z_0-9]+)+)"\s*,\s*(-?[0-9][0-9.e]*)\s*\)/g;

const stale=[],unknown=[];
let checked=0;
for(const dir of ["game-core","prototype-web"]){
  for(const name of fs.readdirSync(path.join(ROOT,dir)).filter(f=>f.endsWith(".js")).sort()){
    const lines=fs.readFileSync(path.join(ROOT,dir,name),"utf8").split("\n");
    lines.forEach((line,i)=>{
      for(const [,code,raw] of line.matchAll(pattern)){
        checked+=1;
        if(!reference.has(code)){ unknown.push(`${dir}/${name}:${i+1} ${code}`); continue; }
        const expected=Number(reference.get(code));
        if(!Number.isFinite(expected)) continue;
        if(Math.abs(Number(raw)-expected)>1e-9) stale.push(`${dir}/${name}:${i+1} ${code} : ${raw} au lieu de ${expected}`);
      }
    });
  }
}

assert.ok(checked>400,`assez de constantes lues (${checked})`);
assert.deepEqual(unknown,[],"chaque constante lue existe dans formula-constants.json");
assert.deepEqual(stale,[],"chaque valeur de repli est celle du référentiel");

console.log(`Constantes : ${checked} valeurs de repli, toutes égales au référentiel — OK`);
