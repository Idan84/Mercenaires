"use strict";
// node tests/mission-end-view.test.js
// La vue de fin de combat attend que le dernier ennemi ait fini de mourir à l'écran (Idan, 2026-12-29 : « il faut
// laisser mourir le dernier ennemi avant de mettre la vue de fin de combat ») : prototype-web/mission.js,
// revealMissionResult, appelée par playMissionFx à la fin des chiffres et de la mise hors combat.
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const src=fs.readFileSync(path.join(__dirname,"../prototype-web/mission.js"),"utf8");
const pick=name=>{ const i=src.indexOf("function "+name+"("); assert.ok(i>=0,name); let d=0,j=src.indexOf("{",i); for(;;j++){ if(src[j]==="{") d++; else if(src[j]==="}"&&--d===0) break; } return src.slice(i,j+1); };
const timers=[],cls=new Set(["hidden"]);
const ctx=vm.createContext({missionView:{},game:{},setTimeout:(fn,ms)=>{ timers.push({fn,ms}); return timers.length; },
  $:id=>id==="mission-result"?{classList:{remove:c=>cls.delete(c)}}:null});
vm.runInContext(pick("revealMissionResult"),ctx);
const m={over:true};ctx.game.mission=m;
// Avec des effets : rien tout de suite, la vue une fois le délai passé.
ctx.revealMissionResult(m,1800);
assert.deepEqual([timers.length,timers[0].ms,cls.has("hidden"),Boolean(m.resultShown)],[1,1800,true,false],"elle attend");
ctx.revealMissionResult(m,1800);
assert.equal(timers.length,1,"une seule attente");
timers[0].fn();
assert.deepEqual([cls.has("hidden"),m.resultShown,ctx.missionView.resultTimer],[false,true,null],"puis elle s'affiche");
// Sans effet à rejouer : tout de suite ; un combat pas fini : jamais.
const m2={over:true};ctx.game.mission=m2;cls.add("hidden");
ctx.revealMissionResult(m2,0);
assert.equal(m2.resultShown,true);
const m3={over:false};ctx.game.mission=m3;
ctx.revealMissionResult(m3,0);
assert.equal(m3.resultShown,undefined);
// Une autre mission entre-temps : la vue de l'ancienne ne s'affiche pas.
const m4={over:true};ctx.game.mission=m4;timers.length=0;
ctx.revealMissionResult(m4,500);ctx.game.mission={over:false};timers[0].fn();
assert.equal(m4.resultShown,undefined);
// Le branchement : la vue suit resultShown ; playMissionFx calcule la fin des effets ; sans écran (tests), tout de suite.
assert.match(src,/\$\("mission-result"\)\.classList\.toggle\("hidden",!m\.over\|\|!m\.resultShown\);/);
assert.match(src,/const fxEnd=Math\.max\(0,\.\.\.pops\.map\(p=>p\.at\*k\+1300\),\.\.\.\[\.\.\.tracks\.values\(\)\]\.filter\(tr=>tr\.down\)\.map\(tr=>\(tr\.lastHit\?\?t\)\*k\+450\)\);\n  revealMissionResult\(m,fxEnd\?fxEnd\+MISSION_FX\.end:0\);/);
assert.match(src,/if\(fx\.length>MISSION_FX\.cap\)\{ revealMissionResult\(m\); return; \}/,"combat automatique : tout de suite");
assert.match(src,/if\(m\)\{ m\.fx=\[\]; revealMissionResult\(m\); \} return; \}/);
console.log("Fin de combat : la vue attend la mort du dernier ennemi à l'écran — OK");
