"use strict";

const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const web=path.join(__dirname,"../prototype-web");
const referenceData={
  memorial:require("../data/reference/memorial.json"),
  cultureMedia:require("../data/reference/culture-media.json")
};
const {createMemorialRules}=require("../game-core/memorial.js");
const rules=createMemorialRules({reference:referenceData});
const captain={id:50,culture:"Elfes noirs"};
const company={captainId:50,roster:[captain],memorial:[]};
const game={referenceData,campaign:{company}};
const box={style:{setProperty(key,value){this[key]=value;}},querySelector:()=>null};
const ctx=vm.createContext({
  game,$:()=>box,esc:String,fmt:String,historyDate:n=>"Jour "+n,
  historyPlural:n=>n+" jours",renderAvatar:()=>"<figure></figure>",
  MercenairesHistory:require("../game-core/history.js"),
  MercenairesRecruitDialogue:require("../game-core/recruit-dialogue.js"),
  campaignRules:()=>({memorialRules:rules,trainingRooms:()=>company.memorial.length
    ?[{code:"memorial",trains:"Nécromancie",places:1,level:1.2}]:[]})
});
const run=code=>vm.runInContext(code,ctx);
const src=file=>fs.readFileSync(path.join(web,file),"utf8");
run(src("picto-ui.js"));
run(src("memorial-ui.js"));
ctx.document={body:{dataset:{campScene:"memorial"}}};

const cultures=new Set(referenceData.cultureMedia.rows.map(r=>r.cle));
assert.equal(cultures.size,32);
const files=fs.readdirSync(path.join(web,"assets/memorial"));
assert.deepEqual(files.sort(),["chapelle",...cultures].map(key=>key+".webp").sort());
for(const file of files){
  const buf=fs.readFileSync(path.join(web,"assets/memorial",file));
  assert.equal(buf.toString("ascii",8,12),"WEBP");
  assert.equal(buf.toString("ascii",12,16),"VP8 ");
  assert.equal(buf.readUInt16LE(26)&16383,1920);
  assert.equal(buf.readUInt16LE(28)&16383,1080);
}
assert.match(src("memorial.css"),/var\(--veilleuse,none\).*chapelle\.webp/);
for(const {nom,cle} of referenceData.cultureMedia.rows){
  assert.equal(ctx.memorialBackdrop(nom),`url("assets/memorial/${cle}.webp")`,nom);
}
assert.equal(ctx.memorialBackdrop(undefined),"none");
assert.equal(ctx.memorialBackdrop("Inconnue"),"none");
ctx.enterMemorial();
assert.match(box.innerHTML,/Aucun nom/);
assert.doesNotMatch(box.innerHTML,/Nécromancie/);
for(let id=0;id<12;id++){
  company.memorial.push({name:"Nom "+id,id,day:10+id,profile:{name:"Nom "+id,culture:"Orcs noirs",history:{since:1}}});
}
ctx.renderMemorial();
assert.match(box.style["--veilleuse"],/elfes-noirs/);
assert.match(box.innerHTML,/Nécromancie/);
assert.equal(box.innerHTML.match(/data-memorial-open/g).length,10);
assert.match(box.innerHTML,/data-memorial-open="11"[\s\S]*data-memorial-open="2"/);
ctx.memorialStep(1);
assert.equal(box.innerHTML.match(/data-memorial-open/g).length,2);
ctx.memorialSelect("1");
ctx.memorialStep(-1);
assert.equal(game.memorialOpen,2);
assert.match(box.innerHTML,/Jour 12/);
ctx.memorialStep(1);
ctx.memorialStep(1);
assert.equal(game.memorialOpen,0);
ctx.memorialBack();
assert.match(box.innerHTML,/data-memorial-open="0"/);
captain.culture="Caravanes de ferrailleurs";
ctx.enterMemorial();
assert.match(box.style["--veilleuse"],/caravanes-de-ferrailleurs/);
captain.culture="Cités libres";
ctx.enterMemorial();
assert.equal(box.style["--veilleuse"],'url("assets/memorial/cites-libres.webp")');
captain.culture="Inconnue";
ctx.enterMemorial();
assert.equal(box.style["--veilleuse"],"none");
assert.match(box.innerHTML,/data-memorial-open="11"/);

// La date et les pages de la fiche en jeu restent indépendantes de la lecture des archives.
const sheet=src("full-sheet-ui.js");
const calls=[];
const bio=new Function("game","FICHE","FICHE_JOURNAL_PAGE","isFemale","historyCounters","historyHighlightPages",
  "historyEntryText","characterBiography",sheet.slice(sheet.indexOf("function ficheBio("),sheet.indexOf("function ficheMagie("))+"\nreturn ficheBio;")(
    game,{choix:{faits:1,journal:1},volet:"journal"},10,()=>false,
    (_,options)=>{calls.push(options.day);return [];},()=>[[{text:"Dernier fait",day:7}],[{text:"Premier fait",day:2}]],
    (_,e)=>e.text,()=>assert.fail("aucune biographie à attribuer au défunt"));
const profile={history:{since:1,log:Array.from({length:11},(_,day)=>({day,text:"Jour "+day}))}};
const archive=bio(profile,{day:10,choix:{},volet:null});
assert.deepEqual(calls,[10]);
assert.equal(archive.histoire.faits[0].texte,"Dernier fait");
assert.equal(archive.histoire.ouvert,false);
assert.equal(archive.journal_complet.page,1);
assert.equal(archive.journal_complet.pages,2);
console.log("Mémorial — fonds, états, pagination, retour et archives OK");
