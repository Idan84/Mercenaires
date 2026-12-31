"use strict";
// node tests/guard-ui.test.js
// Les contrats de garde du corps à l'écran (Idan, 2026-12-30 ; prototype-web/guard-ui.js) : la brique du Cercle, l'offre
// du jour en double carré (image, titre, texte, montant et prérequis), le registre avec le filtre
// « Disponibles », « Mes contrats » et un contrat avec l'encart du garde, le journal du matin, l'avertissement avant un
// changement d'équipement.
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

// 2. L'offre du jour, les libellés courts, la croix du parchemin et le bouton du capitaine.
run('campPresence.open="guard"');
brick=run('guardBrick({c:state,code:"blade_circle",level:2})');
const visible=html=>html.replace(/<[^>]*>/g," ").replace(/\s+/g," ");
assert.match(brick.panneau,/class="sheet-close croix" data-presence-close/);
assert.match(brick.panneau,/presence-sheet--intro/);
// La recette de l'atelier a aussi une introduction, sans le titre orné de l'annonce.
assert.doesNotMatch(run('presenceSheet("guard",{title:"Atelier",intro:"<ul></ul>"})'),/presence-sheet--intro/);
assert.match(visible(brick.panneau),/Poste à pourvoir Un client attend/);
assert.match(brick.panneau,/class="talk-mini guard-offer-art">\s*<span class="image-attente guard-offer-image" aria-hidden="true"><\/span>/);
assert.match(brick.panneau,/<h3 class="guard-offer-titre">Un client attend<\/h3>/);
assert.match(brick.panneau,/<p class="guard-offer-text">Descriptif en cours de rédaction<\/p>/);
assert.match(visible(brick.panneau),/90 PO par jour/);
assert.match(visible(brick.panneau),/Exigences de la maison Grande force physique/);
assert.match(brick.panneau,/data-bulle="[^"]*Force ≥ 200/);
assert.doesNotMatch(visible(brick.panneau),/Prérequis|Fort|≥/);
assert.match(brick.panneau,/class="cap-btn cap-btn--plein guard-assign" data-guard-pick>Affecter<\/button>/);
assert.equal((brick.panneau.match(/data-guard-pick/g)||[]).length,1);
const annonce=(level,tags)=>run(`guardOfferHtml({level:${level},tags:${JSON.stringify(tags)},amount:135})`);
assert.doesNotMatch(annonce(1,[]),/guard-reqs|guard-tag|prérequis|Exigences de la maison/i);
const duc=annonce(3,["Nanophobie"]);
assert.match(duc,/class="tag-list"/);
assert.match(visible(duc),/Petits peuples s’abstenir/);
assert.doesNotMatch(visible(duc),/Nanophobie|Gobelin/i);
assert.match(duc,/data-bulle="[^"]*Gobelin/i);

// Chaque étiquette est lisible au clavier et donne le détail uniquement dans la bulle.
const rows=reference.requirementTags.rows,{labels,combined}=copy.requirements;
assert.deepEqual(Object.keys(labels).sort(),rows.map(r=>r.tag).sort());
function uniqueTag(html,label){
  assert.ok(label&&visible(html).includes(label),label);
  assert.doesNotMatch(html,/undefined|NaN|Supremaciste_/,label);
  const hints=[...html.matchAll(/<[^>]*\bdata-bulle="([^"]+)"[^>]*>/g)];
  assert.equal(hints.length,1,label);
  assert.match(hints[0][0],/tabindex="0"/,label);
  return hints[0][1];
}
for(const {tag,valeurs} of rows){
  uniqueTag(annonce(8,[tag]),labels[tag]);
  if(!tag.startsWith("Supremaciste_")) continue;
  for(const genre of rows.filter(r=>r.famille==="Genre")){
    const duo=annonce(4,[genre.tag,tag]);
    const detail=uniqueTag(duo,combined[genre.tag][tag]).toLowerCase();
    assert.ok(detail.includes(genre.valeurs[0])&&detail.includes(valeurs[0].toLowerCase()),detail);
    assert.ok(!visible(duo).includes(labels[genre.tag])&&!visible(duo).includes(labels[tag]));
  }
}
const cinq=annonce(9,["Libidineux","Supremaciste_Gobelin","Fort","Endurant","Pyromancien"]);
assert.match(visible(cinq),/Gobeline recherchée Grande force physique Endurance éprouvée Maîtrise du feu/);
assert.equal((cinq.match(/data-bulle=/g)||[]).length,4);
assert.doesNotMatch(visible(cinq),/Libidineux|≥|sort/i);
assert.match(cinq,/data-bulle="[^"]*Force ≥ 225/);
assert.match(cinq,/data-bulle="[^"]*4 sorts?[^"]*Feu/i);
const distincts=annonce(10,["Sexiste","Bourgeois","Fort","Séduisant","Professeur"]);
assert.equal((distincts.match(/data-bulle=/g)||[]).length,5);
assert.match(distincts,/data-bulle="Ni esclave ni hors-la-loi\."/);
assert.match(distincts,/data-bulle="[^"]*Transmission du savoir ≥ 250/);
assert.match(annonce(5,["Sexiste","Guérisseur"]),/data-bulle="Au moins un sort de soin ou Médecine ≥ 125\."/);
assert.match(annonce(6,["Libidineux","Dévot","Magicien"]),/data-bulle="Au moins 6 sorts connus/);
// Le texte et l'image d'une ligne écrite (guard-contract-texts.json).
offer.text={code:"g8-test",titre:"Cherche gros bras",texte:"Il faut porter mes malles.",image:"assets/test.webp"};
brick=run('guardBrick({c:state,code:"blade_circle",level:2})');
assert.match(brick.panneau,/<img class="guard-offer-image" src="assets\/test\.webp" alt="">/);
assert.match(brick.panneau,/<h3 class="guard-offer-titre">Cherche gros bras<\/h3>/);
assert.match(brick.panneau,/<p class="guard-offer-text">Il faut porter mes malles\.<\/p>/);
offer.text=null;

// Les trois vues (Idan, 2026-12-31) : avec une offre, « Mes contrats » et leur nombre ; la liste en carrés (dix par
// page) ; sans offre, on arrive sur la liste ; au clic, le contrat dans la vue réduite avec l'encart du garde.
const roster=Array.from({length:12},(_,i)=>({id:i+1,name:"Garde "+(i+1)}));
context.cercle={day:20,company:{roster,guardOffer:{...offer,day:20},guardContracts:roster.map(m=>({memberId:m.id,amount:45,startDay:11,earned:405,
  text:{titre:"Contrat "+m.id,texte:"Un récit.",image:m.id===1?"media/gardes/test.webp":null}}))}};
const vue=()=>run('guardBrick({c:cercle,code:"blade_circle",level:8}).panneau');
assert.match(vue(),/Poste à pourvoir/);
assert.match(vue(),/<button type="button" class="guard-mes-contrats" data-guard-list>Mes contrats<b>12<\/b><\/button>/);
assert.doesNotMatch(vue(),/data-guard-contract|data-guard-withdraw/,"l'offre seule, sans rangée de gardes");
assert.doesNotMatch(run('guardBrick({c:state,code:"blade_circle",level:2}).panneau'),/guard-mes-contrats/,"sans contrat, pas de bouton");
run("guardView.list=true");
let liste=vue();
assert.match(liste,/<h2 class="presence-titre">Mes contrats<\/h2>/);
assert.match(liste,/presence-sheet presence-sheet--intro guard-liste/);
assert.match(liste,/class="sheet-close croix" data-guard-back/,"la croix revient à l'offre");
assert.equal((liste.match(/data-guard-contract=/g)||[]).length,10,"dix par page");
assert.match(liste,/data-guard-contract="1" data-bulle="Contrat 1"[^>]*>\s*<span class="talk-mini guard-contrat-art"><img class="guard-offer-image" src="media\/gardes\/test\.webp" alt=""><\/span>/);
assert.match(liste,/data-guard-contract="2"[^>]*>\s*<span class="talk-mini guard-contrat-art"><span class="image-attente guard-offer-image"/);
assert.match(visible(liste),/Garde 1 45 PO par jour/);
run("campPresence.page=1");
assert.equal((vue().match(/data-guard-contract=/g)||[]).length,2);
run("campPresence.page=0;guardView.list=false");
delete context.cercle.company.guardOffer;
liste=vue();
assert.match(liste,/<h2 class="presence-titre">Mes contrats<\/h2>/,"sans offre : la liste");
assert.match(liste,/class="sheet-close croix" data-presence-close/);
assert.doesNotMatch(liste,/Poste à pourvoir|data-guard-pick|guard-mes-contrats/);
run('guardView.contract="3"');
const contrat=vue();
assert.match(visible(contrat),/Contrat en cours Contrat 3 Un récit\./);
assert.match(contrat,/guard-offer guard-offer--compact/);
assert.match(contrat,/class="sheet-close croix" data-guard-back/,"la croix revient à la liste");
assert.match(visible(contrat),/Garde 3 En poste depuis 10 jours Chiffre d’affaires généré : 405 PO/);
assert.match(contrat,/<b>10<\/b> jours/);
assert.match(contrat,/data-character-id="3"/,"son avatar ouvre sa fiche");
assert.match(contrat,/class="cap-btn cap-btn--plein guard-assign guard-fin" data-guard-withdraw="3">Terminer le contrat<\/button>/);
assert.doesNotMatch(contrat,/data-guard-pick/);
context.cercle.company.guardContracts[2].startDay=21;
assert.match(visible(vue()),/En poste dès demain/);
run('guardView.contract="99"');
assert.match(vue(),/guard-liste/,"un contrat disparu : retour à la liste");
assert.equal(run("guardView.contract"),null);
run("guardViewReset()");

// 3. Le registre : seulement ceux qui remplissent les prérequis (Idan, 2026-12-30 : « on peut directement filtrer les
// mercenaires qui répondent aux critères ? ») ; la case « Disponibles » cochée (sans rôle seulement), le capitaine jamais.
run("guardView.pick=true");
brick=run('guardBrick({c:state,code:"blade_circle",level:2})');
assert.doesNotMatch(brick.panneau,/Poste à pourvoir|guard-reqs/);
assert.match(brick.panneau,/class="sheet-close croix" data-guard-pick-close/);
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
assert.match(brick.panneau,new RegExp(`data-guard-contract="${strong.id}"`),"l'offre prise : la liste");
assert.match(visible(brick.panneau),/90 PO par jour/);
run(`guardView.contract="${strong.id}"`);
brick=run('guardBrick({c:state,code:"blade_circle",level:2})');
assert.match(visible(brick.panneau),/En poste dès demain/);
assert.match(brick.panneau,new RegExp(`data-guard-withdraw="${strong.id}">Terminer le contrat</button>`));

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
assert.equal(run("guardView.contract"),null,"« Terminer le contrat » revient à la liste");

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

console.log("Garde du corps à l'écran : la brique du Cercle, l'offre et ses prérequis, Mes contrats, un contrat, le registre « Disponibles », affecter, terminer, l'avertissement, le journal — OK");
