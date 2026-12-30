"use strict";

const assert=require("node:assert/strict");
// Le féminin et les phrases d’un mercenaire (MercenairesRecruitDialogue), chargés avant l’interface comme dans index.html.
require("../game-core/recruit-dialogue.js");
const fs=require("node:fs"),path=require("node:path");
const campaign=require("../game-core/campaign.js");
const read=file=>fs.readFileSync(path.join(__dirname,"..","prototype-web",file),"utf8");
const ref=name=>JSON.parse(fs.readFileSync(path.join(__dirname,"..","data","reference",name+".json"),"utf8"));
const game={referenceData:{dayNews:ref("day-news"),campCalendar:ref("camp-calendar"),debtsCopy:ref("debts-copy")},
  campaign:{day:17,company:{name:"Frères dragons",gold:4188,roster:[]},tavern:{candidates:[]},expeditions:[]}};
const person={id:1,name:"Éléna <Varenne>",people:"Humaine",stats:{Force:72}};
game.campaign.company.roster.push(person);
let pending=[{key:"usurer",label:"L’usurier est arrivé"}],total=788;
const api=new Function("game","fmt","pendingTalks","talkPutOff","campaignRules","usurerNews","esc","$","renderAvatar","campaignCalendarDate","currentSteward","saveGame","putOffTalk","openTalk","openCampScene","openStewardTalk","stewardTalk",
  ["debts-ui","day-news-ui","journal-model","journal-ui"].map(f=>read(f+".js")).join("\n")+
  "\nreturn {book:CampJournal,dayNewsOf,showTodayNews,active:key=>CampJournal.required(key,CampJournal.context())};");
const calls=[],nodes={};
const node=id=>nodes[id]??={innerHTML:"",value:"",showModal(){this.open=true;},close(){this.open=false;},
  querySelector(sel){return node(sel);},querySelectorAll(){return [];},setAttribute(){},addEventListener(key,fn){this[key]=fn;}};
const dialog=node("company-journal"),click=logAct=>dialog.click({target:{closest:()=>({dataset:{logAct}})},stopPropagation(){}});
let loaded;
const documentMock={addEventListener(key,fn){loaded=fn;}};
const search=value=>dialog.input({target:{type:"search",value}});
global.document=documentMock;
const {book,dayNewsOf,showTodayNews,active}=api(game,String,()=>pending,()=>false,()=>({debtRules:{total:()=>total}}),
  ()=>pending.map(p=>({icon:"merchant",phase:"visit",talk:p.key,text:p.label})),
  s=>String(s??"").replace(/</g,"&lt;"),node,m=>m.name.replace(/</g,"&lt;"),
  require("../prototype-web/camp-calendar.js").campaignCalendarDate,()=>true,
  ()=>calls.push("save"),()=>calls.push("later"),k=>calls.push(k),k=>calls.push(k),()=>calls.push("steward"),k=>calls.push(k));
global.pageWheel=f=>f;
loaded();
delete global.document;
delete global.pageWheel;

// Une recrue ne dévoile pas son titre ni ses points forts avant l’embauche (Idan, 2026-12-23 : « dans la notif, ça
// spoil le titre de la future recrue »).
const recruits=Array.from({length:7},(_,i)=>({mercenary:{id:i+2,name:"Recrue "+i,people:"Naine",
  title:{name:"Titre caché"},tags:[{nom:"Point fort caché"}]}}));
game.campaign.tavern.candidates=recruits.slice();
const report={salaries:{paid:0,owed:500},stable:{owed:18},tavern:{arrivals:recruits},recovered:[]};
game.dayNews=dayNewsOf(17,report);
showTodayNews();
assert.match(dialog.innerHTML,/Druiden 17 Brumecendre/);
assert.match(dialog.innerHTML,/518 PO d’impayés/);
assert.match(dialog.innerHTML,/4188 PO/);
assert.ok(active(book.all()[0]));
click("act:0");
assert.deepEqual(calls,["usurer"]);
book.answer("usurer","Offre déclinée");
pending=[];total=140;
showTodayNews();
assert.match(dialog.innerHTML,/Offre déclinée/);
assert.doesNotMatch(dialog.innerHTML,/Le recevoir/);
click("row:1");
const story=()=>node(".story").innerHTML;
assert.match(story(),/270 PO[\s\S]*518 PO[\s\S]*788 PO[\s\S]*140 PO/);
click("pin");
click("debts");
assert.deepEqual(calls.slice(-4),["save","quartermaster","steward","debts"]);
book.open();
click("pick:2");
click("detail:1");
assert.match(story(),/Recrue 3/);
assert.doesNotMatch(dialog.innerHTML+story()+JSON.stringify(game.dayNews),/caché/,"ni titre ni point fort d’une recrue");
game.campaign.tavern.candidates=[];
click("detail:-1");
assert.match(story(),/A quitté la taverne/);
click("close");
book.record({icon:"tavern",text:"Contrat signé",faces:[person]});
book.combat({expeditionId:4,contract:{fields:{lieu:"Pont"}},players:[{character:person}],aftermath:{results:[{id:1,wounded:true}]}},true);
assert.equal(book.all()[0].e.results[0],"Blessure");
assert.equal(book.all()[0].e.faces[0].stats,undefined);
// Une morte au combat : « Morte au combat », et « Morte » à la place de « Absente » (Idan, 2026-12-27).
globalThis.memorialRules=()=>({entryOf:(c,id)=>id===77?{id}:null});
book.combat({expeditionId:5,contract:{},players:[{character:person}],
  aftermath:{results:[{id:1},{id:77,name:"Runa Dahl",sex:"Femme",dead:true}]}},false);
assert.deepEqual(book.all()[0].e.results,["Retour du combat","Morte au combat"]);
book.open();
click("pick:0");
assert.match(story(),/Runa Dahl<small>Morte au combat<\/small><\/strong><b>Morte<\/b>/);
delete globalThis.memorialRules;
// Plus d'onglet × : un clic hors du livre (sur le fond du dialogue) le ferme (Idan, 2026-12-27).
assert.doesNotMatch(dialog.innerHTML,/booktab|Fermer le journal/);
dialog.click({target:dialog,stopPropagation(){}});
assert.equal(dialog.open,false);
game.campaign.day++;
book.archive();
game.dayNews=dayNewsOf(18,{recovered:[{kind:"wounded",mercenary:person}]});
const saved=campaign.restoreCampaign(campaign.serializeCampaign(game.campaign,{journal:game.journal,dayNews:game.dayNews}));
assert.ok(saved.ok);
game.journal=saved.extra.journal;
game.dayNews=saved.extra.dayNews;
assert.equal(book.all().filter(r=>r.e.pinned).length,1);
assert.equal(book.all().filter(r=>r.e.pinned)[0].e.debt.total,788);
book.open();
search("elena");
assert.match(story(),/Contrat signé/);
assert.match(story(),/Blessure/);
assert.doesNotMatch(story(),/<Varenne>/);
search("nom qui n’existe pas");
assert.match(node(".list").innerHTML,/Aucune entrée/);
click("reset");
click("tab:pin");
assert.match(story(),/788 PO/);
click("pin");
assert.match(node(".list").innerHTML,/Aucune affaire suivie/);
click("close");
// Un identifiant de discussion peut resservir le lendemain.
pending=[{key:"usurer",label:"Nouvelle visite"}];
book.open();
assert.deepEqual(book.all().filter(active).map(r=>r.day),[18]);
click("tab:todo");
assert.match(story(),/Nouvelle visite/);
click("close");
const old=book.all().find(r=>r.day===17&&r.e.talk);
assert.equal(book.status(old,book.context()),"Offre déclinée");
game.campaign.expeditions=[{id:88,status:"arrived",offer:{fields:{lieu:"Pont"}},memberIds:[1]}];
book.open();
assert.equal(book.all().filter(active).length,2);
game.campaign.expeditions[0].status="returning";
assert.equal(book.all().filter(active).length,1);
for(const name of ["pigeon","bourse","usurier","chope"]) assert.equal(fs.readFileSync(path.join(__dirname,"../prototype-web/assets/journal",name+".webp")).toString("ascii",8,12),"WEBP");
const html=read("index.html");
assert.ok(html.includes('id="company-journal"')&&html.includes('href="journal.css"'));
assert.match(html,/day-news-ui\.js[\s\S]*journal-model\.js[\s\S]*journal-ui\.js/);
assert.match(read("screen-ui.js"),/CampJournal\.open\(\)/);
console.log("Journal — bulletin, actions, archives, recherche, parcours, pages et marque-pages OK");


// L'ancienne sauvegarde ne contient aucune archive. Quand la place se réduit,
// seules les plus anciennes entrées non suivies disparaissent en premier.
const oldSave=campaign.restoreCampaign(campaign.serializeCampaign(game.campaign,{dayNews:game.dayNews}));
assert.ok(oldSave.ok);
assert.equal(oldSave.extra.journal,undefined);
let stored="",retries=0;
const storage={setItem(key,value){
  if(retries++===0) throw Object.assign(new Error("quota"),{name:"QuotaExceededError"});
  stored=value;
}};
const saveSource=read("save-ui.js");
const save=new Function("game","localStorage","MercenairesCampaign","renderSaveStatus",
  saveSource.slice(0,saveSource.indexOf("function deleteSavedGame"))+"\nreturn saveGame;")(game,storage,campaign,()=>{});
game.journal=[{day:12,text:"A"},{day:11,text:"B"},{day:10,text:"C",pinned:true}];
save();
assert.equal(retries,2);
assert.deepEqual(campaign.restoreCampaign(stored).extra.journal.map(e=>e.text),["A","C"]);
assert.equal(game.saveError,null);
assert.equal(campaign.restoreCampaign(stored).extra.dayNews.day,18);
console.log("Journal — compatibilité et réduction des archives OK");
