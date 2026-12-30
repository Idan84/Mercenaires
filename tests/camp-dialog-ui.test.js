"use strict";
// node tests/camp-dialog-ui.test.js
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const read=file=>fs.readFileSync(path.join(__dirname,"../prototype-web",file),"utf8");
const ctx=vm.createContext({window:{},MercenairesRecruitDialogue:require("../game-core/recruit-dialogue.js")});
for(const file of ["camp-dialog-ui","spell-study-ui","armor-study-ui","mission","save-ui","intro-ui","ui"])
  vm.runInContext(read(file+".js").replace(/^init\(\);$/m,""),ctx,{filename:file+".js"});
const note={},choice={},inputs={};
let onClose,planned=false,stops=0,duels=0,starts=0,hasSave=true;
const dialog={
  querySelector:s=>s===".talk-note"?note:choice,
  addEventListener(type,cb){assert.equal(type,"close");onClose=cb;},
  showModal(){assert.ok(!this.open);this.open=true;},
  close(value){assert.ok(this.open);this.open=false;if(value)this.returnValue=value;onClose();}
};
const m={id:1,name:"Borin"},study={studentId:1,spellName:"Feu",type:"Lourde"};
const rules={studyById:()=>study,isPlanned:()=>planned,stop(){stops++;return {ok:true};}};
const noop=()=>{};
Object.assign(ctx,{
  document:{getElementById:id=>id==="game-confirm"?dialog:null},
  game:{referenceData:{duelDialogue:{confirm:"Défier {nom} ?",request_confirm:"Duel ?"},avatars:{rows:[{id:"A",portrait:"test.jpg"}]}},campaign:{company:{roster:[m]}}},
  $:id=>inputs[id]??={classList:{add:noop},close:noop},
  campaignRules:()=>({armorStudy:rules,poisonStudy:rules,spellStudy:rules,canChallenge:()=>({ok:true})}),
  saveGame:noop,renderGame:noop,tavernLog:noop,startCaptainDuel(){duels++;return true;},
  savedGame:()=>hasSave?{ok:true,state:{company:{name:"<Camp>"},day:8}}:null,
  updateCultureSelect:noop,updateOriginSelect:noop,closeCreation:noop,createInitialSquad:()=>[],
  createCaptainFromForm:()=>({}),startCampaign(){starts++;ctx.game.campaign={company:{}};}
});
for(const stop of [()=>ctx.stopSpellStudy("s"),()=>ctx.stopArmorStudy("a"),()=>ctx.stopArmorStudy("p","poison")]){
  const n=stops;
  planned=false;stop();assert.match(note.textContent,/Borin/);dialog.close("cancel");assert.equal(stops,n);
  stop();dialog.close("accept");assert.equal(stops,n+1);
  stop();dialog.close();assert.equal(stops,n+1);
  planned=true;stop();assert.equal(stops,n+2);assert.ok(!dialog.open);
}
ctx.challengeFromSheet(1);ctx.challengeFromSheet(1);dialog.close("cancel");assert.equal(duels,0);
ctx.challengeFromSheet(1);dialog.close("accept");assert.equal(duels,1);
ctx.challengeFromRequest("armor",{persuadeMember:1});dialog.close("accept");assert.equal(duels,2);
const result={prenom:"Ada",nom:"Nord",company:"Soleil",avatar:"A",blason:"lion"};
ctx.finishCaptainCreation(result);assert.match(note.textContent,/<Camp>/);dialog.close();assert.equal(starts,0);
ctx.finishCaptainCreation(result);dialog.close("accept");assert.equal(starts,1);
assert.equal(ctx.game.captain.avatar.portrait,"test.jpg");assert.equal(ctx.game.campaign.company.name,"Soleil");
assert.equal(ctx.game.campaign.company.blason,"lion");
hasSave=false;assert.equal(ctx.finishCaptainCreation(result),true);assert.equal(starts,2);
const html=read("index.html");
for(const [,file] of html.matchAll(/<script src="([\w-]+\.js)"/g)){
  if(!["core-data.js","reference-data.js"].includes(file)) assert.doesNotMatch(read(file),/\bconfirm\s*\(/,file);
}
for(const id of ["game-confirm","mutiny","desertion","salary","usurer","lieutenant-report","lieutenant-talk","deal-talk","merchant-talk"]){
  const block=html.split('id="'+id+(id==="game-confirm"?"":"-dialog")+'"')[1].split("</dialog>")[0];
  for(const name of ["conv","conv-page","talk-log","conv-actions"])assert.ok(block.includes('class="'+name+'"'),id);
}
console.log("Conversations, apprentissages, duels et sauvegardes OK");
