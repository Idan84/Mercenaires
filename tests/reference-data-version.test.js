"use strict";
// node tests/reference-data-version.test.js
// Les données du jeu portent la version de la mise en ligne (scripts/build-site.sh, « reference-data.js?v=<commit> ») :
// sans elle, le cache des navigateurs (7 jours) gardait l'ancien parchemins.json (Idan, 2026-12-29 : la ligne
// « Apprivoiser » de la Grange n'apparaissait pas). En local, sans version, les adresses ne changent pas.
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const source=fs.readFileSync(path.join(__dirname,"../prototype-web/reference-data.js"),"utf8");
async function urls(src){
  const asked=[];
  const ctx=vm.createContext({URL,console,fetch:async url=>{asked.push(url);return {ok:true,json:async()=>({rows:[]})};},
    ...(src===undefined?{}:{document:{currentScript:{src}}})});
  vm.runInContext(source,ctx);
  try{ await vm.runInContext("loadReferenceData()",ctx); }catch{ /* la suite du chargement n'a pas ses vraies données */ }
  // avatars.json se relit à chaque fois (fetch « no-cache », l'index des avatars) : hors des tables.
  return asked.filter(u=>u.startsWith("/data/")&&!u.startsWith("/data/avatars.json"));
}
(async()=>{
  const online=await urls("https://bloodandwages.idanwizen.com/reference-data.js?v=6c84624");
  assert.ok(online.length>50,"toutes les tables");
  assert.ok(online.every(u=>/\.json\?v=6c84624$/.test(u)),"chaque table porte la version");
  assert.ok(online.includes("/data/parchemins.json?v=6c84624"));
  const local=await urls("http://localhost:8000/reference-data.js");
  assert.ok(local.includes("/data/parchemins.json")&&local.every(u=>!u.includes("?v=")),"en local : sans version");
  const node=await urls(undefined);
  assert.ok(node.includes("/data/parchemins.json"),"sans document : sans version");
  console.log("Données du jeu : la version de la mise en ligne sur chaque table OK");
})().catch(e=>{ console.error(e); process.exit(1); });
