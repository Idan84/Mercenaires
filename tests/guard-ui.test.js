"use strict";
// node tests/guard-ui.test.js
// Les contrats de garde du corps à l'écran (Idan, 2026-12-30 ; prototype-web/guard-ui.js) : la brique du Cercle, l'offre
// du jour en double carré (image, titre, texte, montant et prérequis), le registre avec le filtre
// « Disponibles », les gardes sous contrat et leur croix, le journal du matin, l'avertissement avant un changement
// d'équipement.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const {createGenerator}=require("../game-core/mercenary-generator.js");
const {createTavernRules}=require("../game-core/tavern.js");
const {createCampaignRules}=require("../game-core/campaign.js");

const ROOT=path.resolve(__dirname,".."),web=path.join(ROOT,"prototype-web");
const source=fs.readFileSync(path.join(web,"reference-data.js"),"utf8");
const block=source.slice(source.indexOf("REFERENCE_FILES"),source.indexOf("};",source.indexOf("REFERENCE_FILES")));
const files=Object.fromEntries([...block.matchAll(/^\s*(\w+):\s*"([\w.-]+\.json)"/gm)].map(m=>[m[1],m[2]]));
assert.equal(files.guardContractCopy,"guard-contract-copy.json","le jeu charge les textes");
const reference=Object.fromEntries(Object.entries(files).map(([k,f])=>[k,JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference",f),"utf8"))]));
const copy=reference.guardContractCopy;
assert.equal(copy.panel.text_waiting,"Descriptif en cours de rédaction");
assert.match(fs.readFileSync(path.join(ROOT,"data","reference","CATALOG.md"),"utf8"),/guard-contract-copy\.json/);

let seed=17;
const genRandom=()=>((seed=(seed*16807)%2147483647)/2147483647);
const generator=createGenerator(reference,{random:genRandom,nameGenerator:(people,id)=>people+" "+id});
const rules=createCampaignRules({generator,tavern:createTavernRules({random:()=>0.999,reference}),reference,random:()=>0.999});
const captain=generator.createCaptain({id:1});
const state=rules.createCampaign({captain,squad:[2,3,4,5].map(id=>generator.createMercenary({id,captain}))});
const [, strong, weak, trainee]=state.company.roster;
state.company.intendantId=null;
state.company.camp.buildings={...state.company.camp.buildings,blade_circle:{level:2,construction:null}};
strong.stats.Force=300; weak.stats.Force=10; trainee.stats.Force=250; strong.sex="femme";
// Le tag [Fort] au niveau 8 : Force ≥ 200 (25 × 8).
const offer={id:"guard-ui",day:state.day,level:8,die:2,amount:90,tags:["Fort"],text:null};
state.company.guardOffer=offer;
assert.equal(rules.assignTraining(state,trainee.id,"blade_circle").ok,true,"un élève du Cercle : il a un rôle");

const logs=[],confirms=[];
let rendered=0;
const context=vm.createContext({
  game:{campaign:state,referenceData:reference},campaignRules:()=>rules,esc:v=>String(v??""),fmt:v=>String(v),
  document:{addEventListener(){},getElementById:()=>null},renderAvatar:()=>"",
  MercenairesAgenda:require("../game-core/agenda.js"),MercenairesRecruitDialogue:require("../game-core/recruit-dialogue.js"),
  MercenairesCampPosts:require("../game-core/camp-posts.js"),
  tavernLog:(text,kind)=>logs.push([text,kind]),saveGame(){},renderGame:()=>rendered++,
  confirmGameAction:(question,label,accept)=>confirms.push({question,label,accept}),structuredClone
});
for(const f of ["merc-card-ui.js","camp-buildings-ui.js","parchemin-ui.js","guard-ui.js"])
  vm.runInContext(fs.readFileSync(path.join(web,f),"utf8"),context);
const run=code=>vm.runInContext(code,context);
context.state=state;

// 1. La brique du Cercle : le bouton ; rien ailleurs ni avant la construction.
let brick=run('guardBrick({c:state,code:"blade_circle",level:2})');
assert.match(brick.html,/data-presence-open="guard"/);
assert.match(brick.html,/Garde du corps/);
assert.match(brick.html,/Un client attend/);
assert.equal(brick.panneau,"","fermé");
assert.equal(run('guardBrick({c:state,code:"ludus",level:2})'),"","seulement au Cercle");
assert.equal(run('guardBrick({c:state,code:"blade_circle",level:0})'),"");
const page=reference.parchemins.rows.find(r=>r.cle==="batiment_entrainement");
assert.ok(page.pour.includes("blade_circle")&&page.briques[1].includes("garde_du_corps"),"la brique dans la page");

// 2. L'offre du jour avec ou sans illustration, le montant, les prérequis et le bouton du capitaine.
run('campPresence.open="guard"');
brick=run('guardBrick({c:state,code:"blade_circle",level:2})');
const visible=html=>html.replace(/<[^>]*>/g," ").replace(/\s+/g," ");
assert.match(brick.panneau,/class="talk-mini guard-offer-art">\s*<span class="image-attente guard-offer-image" aria-hidden="true"><\/span>/);
assert.match(brick.panneau,/<h3 class="guard-offer-titre">Un client attend<\/h3>/);
assert.match(brick.panneau,/<p class="guard-offer-text">Descriptif en cours de rédaction<\/p>/);
assert.match(visible(brick.panneau),/90 PO par jour/);
assert.match(visible(brick.panneau),/Prérequis.*Fort.*Force ≥ 200/);
assert.match(brick.panneau,/class="cap-btn cap-btn--plein guard-assign" data-guard-pick>Affecter<\/button>/);
assert.equal((brick.panneau.match(/data-guard-pick/g)||[]).length,1);
const annonce=(level,tags)=>run(`guardOfferHtml({level:${level},tags:${JSON.stringify(tags)},amount:135})`);
assert.match(visible(annonce(1,[])),/Aucun prérequis/);
assert.match(visible(annonce(3,["Nanophobie"])),/Nanophobie.*Sauf Nain, Halfling, Gnome et Gobelin/);
for(const {tag} of reference.requirementTags.rows){
  const html=annonce(8,[tag]);
  assert.match(html,/data-bulle="[^"]+"/,tag);
  assert.doesNotMatch(html,/undefined|NaN|Supremaciste_/,tag);
}
const cinq=annonce(9,["Libidineux","Supremaciste_Homme-bête","Fort","Endurant","Pyromancien"]);
for(const tag of ["Libidineux","Suprémaciste · Homme-bête","Fort","Endurant","Pyromancien"]) assert.ok(visible(cinq).includes(tag),tag);
assert.match(cinq,/data-bulle="[^"]*Force ≥ 225/);
assert.match(cinq,/data-bulle="[^"]*4 sorts?[^"]*Feu/);
// Le texte et l'image d'une ligne écrite (guard-contract-texts.json).
offer.text={code:"g8-test",titre:"Cherche gros bras",texte:"Il faut porter mes malles.",image:"assets/test.webp"};
brick=run('guardBrick({c:state,code:"blade_circle",level:2})');
assert.match(brick.panneau,/<img class="guard-offer-image" src="assets\/test\.webp" alt="">/);
assert.match(brick.panneau,/<h3 class="guard-offer-titre">Cherche gros bras<\/h3>/);
assert.match(brick.panneau,/<p class="guard-offer-text">Il faut porter mes malles\.<\/p>/);
offer.text=null;

// Six contrats en cours occupent deux pages avec une offre, une seule une fois l'offre close.
const roster=Array.from({length:6},(_,i)=>({id:i+1,name:"Garde "+(i+1)}));
context.cercle={day:state.day,company:{roster,guardOffer:offer,guardContracts:roster.map(m=>({memberId:m.id,amount:45}))}};
const registre=()=>run('guardBrick({c:cercle,code:"blade_circle",level:8}).panneau');
assert.equal((registre().match(/data-guard-withdraw/g)||[]).length,5);
run("campPresence.page=1");
assert.match(registre(),/data-guard-withdraw="6"/);
assert.doesNotMatch(registre(),/data-guard-withdraw="5"/);
delete context.cercle.company.guardOffer;
assert.equal((registre().match(/data-guard-withdraw/g)||[]).length,6);
assert.equal(run("campPresence.page"),0);

// 3. Le registre : seulement ceux qui remplissent les prérequis (Idan, 2026-12-30 : « on peut directement filtrer les
// mercenaires qui répondent aux critères ? ») ; la case « Disponibles » cochée (sans rôle seulement), le capitaine jamais.
run("guardView.pick=true");
brick=run('guardBrick({c:state,code:"blade_circle",level:2})');
assert.match(brick.panneau,/<input type="checkbox" data-pick-free="guard" checked>/);
const ids=html=>[...html.matchAll(/data-guard-assign="(\d+)"/g)].map(m=>Number(m[1]));
assert.ok(!ids(brick.panneau).includes(captain.id),"pas le capitaine");
assert.ok(!ids(brick.panneau).includes(trainee.id),"Disponibles : pas l'élève du Cercle");
assert.match(brick.panneau,new RegExp(`data-guard-assign="${strong.id}"[^>]*>`));
assert.ok(!ids(brick.panneau).includes(weak.id),"il ne remplit pas les prérequis : pas dans le registre");
assert.doesNotMatch(brick.panneau,/ne remplit pas les prérequis/);
run("rolePick.free=false");
brick=run('guardBrick({c:state,code:"blade_circle",level:2})');
assert.ok(ids(brick.panneau).includes(trainee.id),"décoché : aussi ceux qui ont un rôle");
assert.ok(!ids(brick.panneau).includes(weak.id));
run("rolePick.free=true");
// Personne ne les remplit (niveau 20 : Force ≥ 500).
offer.level=20;
assert.match(run('guardBrick({c:state,code:"blade_circle",level:2})').panneau,/Personne à affecter\./);
offer.level=8;

// 4. Affecter, puis retirer : le journal le dit ; sa carte et sa croix.
run(`assignGuardOrder(${strong.id})`);
assert.deepEqual(logs.pop(),[`${strong.name} sera garde du corps dès demain matin.`,"info"]);
assert.equal(rules.guardContractOf(state,strong).memberId,strong.id);
assert.equal(run("guardView.pick"),false);
brick=run('guardBrick({c:state,code:"blade_circle",level:2})');
assert.match(brick.html,/1 contrat/);
assert.match(brick.panneau,new RegExp(`data-guard-withdraw="${strong.id}" aria-label="Retirer ${strong.name} du contrat">×</button>`));
assert.match(brick.panneau,/90 PO par jour/);

// 5. L'avertissement avant un changement d'équipement qui lui ferait perdre son contrat ; sinon, tout de suite.
let applied=0;
run("weaken=twin=>{ twin.company.roster.find(m=>m.id===strongId).stats.Force=50; }");
context.strongId=strong.id; context.member=strong; context.apply=()=>applied++;
run("guardEquipCheck(member,twin=>{},apply)");
assert.deepEqual([applied,confirms.length],[1,0],"rien ne change : tout de suite");
run("guardEquipCheck(member,weaken,apply)");
assert.deepEqual([applied,confirms.length],[1,1],"le contrat serait perdu : on demande");
assert.equal(confirms[0].question,`${strong.name} ne remplirait plus les prérequis de son contrat de garde du corps : le contrat serait perdu.`);
assert.equal(confirms[0].label,"Changer quand même");
assert.equal(strong.stats.Force,300,"la vraie partie ne bouge pas avant l'accord");
confirms[0].accept();
assert.equal(applied,2);
run(`withdrawGuardOrder(${strong.id})`);
assert.deepEqual(logs.pop(),[`${strong.name} n’est plus garde du corps : le contrat est perdu.`,"info"]);
assert.equal(rules.guardContractOf(state,strong),null);

// 6. Le journal du matin : les contrats payés, ceux qui sont perdus, le client du jour.
run(`logGuardMorning({paid:[{amount:90},{amount:30}],lost:[{mercenary:{name:"Brune"}}],offer:{amount:45}})`);
assert.deepEqual(logs.splice(-3),[["Les contrats de garde du corps rapportent 120 PO.","turn"],
  ["Brune ne remplit plus les prérequis : le contrat de garde du corps est perdu.","bad"],
  ["Un client attend au Cercle des Fines Lames : 45 PO par jour, aujourd’hui seulement.","turn"]]);

// 7. Le branchement : le script, le journal du matin, les deux changements d'équipement.
const index=fs.readFileSync(path.join(web,"index.html"),"utf8");
assert.ok(index.indexOf('<script src="guard-ui.js">')>index.indexOf('<script src="parchemin-ui.js">'));
assert.match(fs.readFileSync(path.join(web,"tavern-ui.js"),"utf8"),/logGuardMorning\(report\.guard\)/);
const deal=fs.readFileSync(path.join(web,"deal-ui.js"),"utf8");
assert.equal((deal.match(/guardEquipCheck\(m,/g)||[]).length,2,"réaménager et échanger");

console.log("Garde du corps à l'écran : la brique du Cercle, l'offre et ses prérequis, la pagination, le registre « Disponibles », affecter, retirer, l'avertissement, le journal — OK");
