"use strict";

// Les tags des mercenaires dans le jeu (game-core/company-tags.js ; doc 20 §12) : ce qui reçoit le biais, l'erreur de
// l'intendant (le tableau du doc), le tirage gardé par couple intendant / mercenaire, la vantardise du candidat, la
// compagnie vue par l'intendant.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");

const ROOT=path.resolve(__dirname,"..");
const read=file=>fs.readFileSync(path.join(ROOT,file),"utf8");
const source=read("prototype-web/reference-data.js");
const block=source.slice(source.indexOf("REFERENCE_FILES"),source.indexOf("};",source.indexOf("REFERENCE_FILES")));
const files=Object.fromEntries([...block.matchAll(/^\s*(\w+):\s*"([\w.-]+\.json)"/gm)].map(m=>[m[1],m[2]]));
assert.equal(files.tagWorkshop,"tag-workshop.json","l'atelier est chargé avec les autres données");
const reference=Object.fromEntries(Object.entries(files).map(([key,file])=>[key,JSON.parse(read("data/reference/"+file))]));
const R=file=>require(path.join(ROOT,"game-core",file));
const E=R("tag-engine.js");
const {createCompanyTags,isBiased}=R("company-tags.js");

let seed=7;
const random=()=>((seed=(seed*16807)%2147483647)/2147483647);
const generator=R("mercenary-generator.js").createGenerator(reference,{random,nameGenerator:(people,id)=>people+" "+id});
const engine=R("combat-engine.js").createCombatEngine(reference,{});
const magic=R("magic.js").createMagicRules({reference,combat:engine});
const stars=R("stars.js").createStarRules({reference});
const variables=E.createTagVariables({reference,engine,gear:R("equipment-effects.js").createEquipmentEffects({engine}),magic,stars,
  profile:R("mercenary-profile.js").createProfileRules({reference,engine,magic})});
const affinity=R("affinity.js").createAffinityRules({reference});
const tags=createCompanyTags({reference,workshop:reference.tagWorkshop,variables,stars,affinity,random});

// ---- Ce qui reçoit le biais ----
for(const k of ["carac.force","carac.reserve_de_mana","mana","res.feu","comp.armes_de_tir","comp.discretion_effective","ecole.feu",
  "chance.soin","moy.chance.soin","tir.precision","tir.degats","tir.dex_vit","pm"]) assert.ok(isBiased(k,10),k);
for(const [k,v] of [["port.legere",true],["nb_sorts",2],["sorts.soin",1],["cout.soin",5],["moy.cout.soin",5],["duree.soin",3],
  ["compagnie.etoiles",3],["etoiles",2],["tir.degats_tour",12],["pv_max",50],["nom","A"],["comp.x","texte"]]) assert.ok(!isBiased(k,v),k);
const vu=tags.seen({"carac.force":50,"carac.reserve_de_mana":40,"moy.cout.soin":10,"lancers.soin":4,"nb_sorts":3,"cout.soin":10,"port.legere":true},1.5);
assert.deepEqual(vu,{"carac.force":75,"carac.reserve_de_mana":60,"moy.cout.soin":10,"lancers.soin":6,"nb_sorts":3,"cout.soin":10,"port.legere":true});
const exact={"carac.force":50};
assert.equal(tags.seen(exact,1),exact,"sans biais : les mêmes valeurs");

// ---- L'erreur de l'intendant : le tableau du doc 20 §12 ----
const intendant=(intendance,intelligence)=>({id:"i",skills:{camp:{Intendance:intendance}},stats:intelligence==null?{}:{Intelligence:intelligence}});
for(const [nom,s,max] of [["Excellent",intendant(90,70),3],["Correct",intendant(80,70),5],["Cruxor",intendant(30,null),26],
  ["Mauvais",intendant(25,40),30],["Nul",intendant(0,30),45]])
  assert.ok(Math.abs(tags.maxError(s)*100-max)<0.6,nom+" : "+tags.maxError(s)*100);
assert.equal(tags.stewardCompetence(intendant(30,null)),35,"Cruxor : 0,75 × 30 + 0,25 × 50");
assert.equal(tags.stewardCompetence(intendant(200,200)),100,"bornée à 100");

// Le sens : P(surestimer) = 50 % + 25 % × Affinité / 100 + 25 % × R.
const tirage=(rand,opts)=>{ const t=createCompanyTags({reference,workshop:reference.tagWorkshop,variables,stars,random:(()=>{ let i=0; return ()=>rand[i++]; })()});
  return t.drawStewardBias({steward:intendant(0,30),...opts}); };
assert.deepEqual(tirage([0.5,0.49],{}),{size:0.5*tags.maxError(intendant(0,30)),sign:1});
assert.equal(tirage([0.5,0.51],{}).sign,-1);
assert.equal(tirage([0,0.74],{affinityPoints:100}).sign,1,"il aime le mercenaire : 75 %");
assert.equal(tirage([0,0.76],{affinityPoints:100}).sign,-1);
assert.equal(tirage([0,0.99],{affinityPoints:100,mercStars:6,companyStars:1}).sign,1,"aimé et plus étoilé que la compagnie : 100 %");
assert.equal(tirage([0,0],{affinityPoints:-100,mercStars:1,companyStars:9}).sign,-1,"détesté et moins étoilé : jamais surestimé");
assert.equal(tirage([0,0.6],{mercStars:1,companyStars:3.5}).sign,-1,"R = −0,5 : 37,5 %");

// ---- Le tirage gardé par couple intendant / mercenaire ----
const captain=generator.createCaptain({id:1});
const roster=Array.from({length:12},(_,i)=>generator.createMercenary({id:i+2,captain}));
const members=[captain,...roster];
const cruxor={id:"old-steward",npc:true,name:"Cruxor Limortel",skills:{camp:{Intendance:30}},stats:{}};
const m=roster[0];
const b1=tags.stewardBias(m,{steward:cruxor,companyStars:1});
assert.ok(b1.size>=0&&b1.size<=tags.maxError(cruxor)&&(b1.sign===1||b1.sign===-1));
assert.deepEqual(m.tagBias,b1,"gardé sur le mercenaire (la sauvegarde)");
assert.equal(tags.stewardBias(m,{steward:cruxor,companyStars:5}),b1,"gardé tant que rien ne change");
const nouvel=roster[5];
nouvel.skills.camp={...(nouvel.skills.camp||{}),Intendance:80};
const b2=tags.stewardBias(m,{steward:nouvel,companyStars:1});
assert.equal(b2.steward,String(nouvel.id),"un nouvel intendant : un nouveau tirage");
assert.ok(b2.size<=tags.maxError(nouvel));
m.reputation=(Number(m.reputation)||0)+100000;
const b3=tags.stewardBias(m,{steward:nouvel,companyStars:1});
assert.notEqual(b3.stars,b2.stars,"il change d'étoile : un nouveau tirage");
assert.equal(tags.stewardBias(m,{steward:null}),null,"sans intendant : pas de biais");
// Cruxor : affinité neutre, sans consulter les règles d'affinité.
const sansAffinite=createCompanyTags({reference,workshop:reference.tagWorkshop,variables,stars,random,
  affinity:{affinity:()=>{ throw new Error("Cruxor n'a pas d'affinité"); }}});
delete roster[1].tagBias;
assert.ok(sansAffinite.stewardBias(roster[1],{steward:cruxor}));

// ---- Les valeurs, recalculées seulement quand il change ----
const v1=tags.valuesOf(roster[2]);
assert.equal(tags.valuesOf(roster[2]),v1,"le même mercenaire, inchangé : les mêmes valeurs");
roster[2].stats.Force=(Number(roster[2].stats.Force)||0)+10;
assert.notEqual(tags.valuesOf(roster[2]),v1,"il change : recalculées");
assert.equal(tags.valuesOf(roster[2])["carac.force"],v1["carac.force"]+10);

// ---- Les tags de la compagnie ----
// Un intendant parfait (Intendance et Intelligence 100 : aucune erreur) : les valeurs exactes, comme l'atelier.
const tree=E.createTagTree(E.clean(reference.tagWorkshop));
const parfait={id:"parfait",skills:{camp:{Intendance:100}},stats:{Intelligence:100}};
assert.equal(tags.maxError(parfait),0);
for(const x of members) delete x.tagBias;
for(const x of members.slice(0,6)){
  const direct=tree.tags(E.withCompany(tags.valuesOf(x),members.filter(o=>o!==x).map(o=>tags.valuesOf(o)),3));
  const jeu=tags.tagsOf(x,{members,steward:parfait,companyStars:3}).affiches;
  // Sans aucun tag, un tag de consolation (Idan, 2026-11-24).
  if(direct.affiches.length) assert.deepEqual(jeu.map(t=>t.id),direct.affiches.map(t=>t.id),x.name);
  else assert.ok(jeu.length===1&&jeu[0].consolation,x.name);
}
// Sans intendant, aucun tag (Idan, 2026-11-22 : « Sans intendant […] aucun tag s'affiche »).
for(const x of members.slice(0,6)) assert.deepEqual(tags.tagsOf(x,{members,steward:null,companyStars:3}).affiches,[],x.name);
// Avec Cruxor : chacun vu à travers son biais (au plus 26 %), le meilleur de la compagnie comparé sur ce qu'il voit.
for(const x of members) delete x.tagBias;
const view=tags.company({members,steward:cruxor,companyStars:3});
for(const x of members){
  const f=tags.factorOf(x.tagBias);
  assert.ok(f>=1-tags.maxError(cruxor)-1e-9&&f<=1+tags.maxError(cruxor)+1e-9,x.name+" : "+f);
  assert.equal(view.get(x)["carac.force"],tags.valuesOf(x)["carac.force"]*f);
  assert.equal(view.get(x)["nb_sorts"],tags.valuesOf(x)["nb_sorts"]);
  const out=tags.tagsOf(x,{members,steward:cruxor,companyStars:3,view});
  for(const t of out.affiches) assert.equal(out.motif.has(t.id),false);
  assert.ok(out.motif.has(reference.tagWorkshop.tags.find(t=>t.inactif).id),"un tag inactif ne s'affiche jamais");
}
const seul=tags.tagsOf(roster[3],{members,steward:cruxor,companyStars:3});
assert.deepEqual(seul.affiches.map(t=>t.id),tags.tagsOf(roster[3],{members,steward:cruxor,companyStars:3,view}).affiches.map(t=>t.id),
  "le même résultat, la vue de la compagnie donnée ou non");


// ---- L'aptitude Immortel et son tag (Idan, 2026-12-24 : « On crée un tag lié à une compétence Immortel […] pour des
// personnages spéciaux de campagne ») : le tag sort chez qui a l'aptitude, chez personne d'autre.
{
  assert.ok(members.every(x=>tags.valuesOf(x)["capacite.immortel"]===false),"jamais tirée à la génération");
  assert.ok(members.every(x=>!tags.tagsOf(x,{members,steward:parfait,companyStars:3}).affiches.some(t=>t.id==="immortel")));
  const lui=generator.createMercenary({id:90,captain});
  lui.skills.physiology.Immortel=true;
  const avec=[...members,lui];
  assert.equal(tags.valuesOf(lui)["capacite.immortel"],true);
  assert.ok(tags.tagsOf(lui,{members:avec,steward:parfait,companyStars:3}).affiches.some(t=>t.id==="immortel"),"Immortel");
}
// ---- Les tags de consolation (Idan, 2026-11-24 : « Ceux qui ont aucun tag en gagnent un au hasard parmi ces 8 ! ») ----
{
  const noms=reference.tagConsolation.rows.map(r=>r.nom);
  assert.deepEqual(noms,["Mercenaire intérimaire","Stagiaire de 1re ligne","Éponges à flèches","Porte-torches",
    "Piétaille à usage unique","Engrais de champ de bataille","Chair à canon","Prime de retour très incertaine"]);
  // Un atelier où personne n'a de tag : chacun reçoit un tag de consolation, tiré une fois et gardé sur lui.
  const vide=createCompanyTags({reference,workshop:{tags:[{id:"x",nom:"Inaccessible",parents:[]}],tests:[{id:"t",nom:"Jamais",calcul:"faux",non:["x"]}]},
    variables,stars,affinity,random});
  const vus=new Set();
  for(const x of members){
    delete x.tagConsolation;
    const a=vide.tagsOf(x,{members,steward:parfait,companyStars:3});
    assert.equal(a.affiches.length,1,x.name);
    assert.ok(a.affiches[0].consolation&&noms.includes(a.affiches[0].nom),a.affiches[0].nom);
    assert.ok(Number.isInteger(x.tagConsolation),"le tirage est gardé sur lui");
    assert.equal(vide.tagsOf(x,{members,steward:parfait,companyStars:3}).affiches[0].nom,a.affiches[0].nom,"toujours le même");
    vus.add(a.affiches[0].nom);
  }
  assert.ok(vus.size>=3,"au hasard parmi les 8 : "+[...vus].join(", "));
  // Sans intendant : toujours aucun tag ; avec un vrai tag : pas de consolation.
  assert.deepEqual(vide.tagsOf(members[0],{members,steward:null,companyStars:3}).affiches,[]);
  const plein=createCompanyTags({reference,workshop:{tags:[{id:"y",nom:"Toujours",parents:[]}],tests:[]},variables,stars,affinity,random});
  assert.deepEqual(plein.tagsOf(members[0],{members,steward:parfait,companyStars:3}).affiches.map(t=>t.nom),["Toujours"]);
  // Le candidat aussi.
  const c2={mercenary:generator.createMercenary({id:98,captain})};
  const annonce2=vide.candidateTags(c2,{members,steward:parfait,companyStars:3});
  assert.ok(annonce2.affiches.length===1&&annonce2.affiches[0].consolation&&Number.isInteger(c2.tagConsolation));
}

// ---- Les auras (Commandement) : la place dans la compagnie, et le biais de l'intendant ----
for(const k of ["aura.officier","aura.fouet","aura.courage","bonus.commandement"]) assert.ok(isBiased(k,10),k);
assert.ok(!isBiased("role","capitaine"));
{
  const roleOf=x=>x===captain?"capitaine":x===roster[4]?"lieutenant":"";
  const vue=tags.company({members,steward:parfait,companyStars:3,roleOf});
  assert.ok(vue.get(captain)["aura.officier"]>0&&vue.get(roster[4])["aura.officier"]>0&&vue.get(roster[5])["aura.officier"]===0);
  assert.equal(vue.get(captain).role,"capitaine");
  assert.equal(tags.company({members,steward:parfait,companyStars:3}).get(captain)["aura.officier"],0,"sans place donnée : pas d'aura d'officier");
  // Le capitaine se voit tel qu'il est (Idan, 2026-11-29 : « sur les tags du capitaine (et le titre) pas de biais de
  // l'intendant. On est juste sur nous même ! ») : ses vraies valeurs, pas de tirage gardé sur lui ; et des tags même sans
  // intendant. Les autres gardent le regard de l'intendant.
  delete captain.tagBias;
  const vueCruxor=tags.company({members,steward:cruxor,companyStars:3,roleOf});
  assert.deepEqual(vueCruxor.get(captain),tags.valuesOf(captain,"capitaine"),"le capitaine : ses vraies valeurs");
  assert.equal(captain.tagBias,undefined,"pas de biais tiré pour le capitaine");
  assert.ok(roster[0].tagBias,"les mercenaires : le biais de l'intendant");
  const seul=tags.tagsOf(captain,{members,steward:null,companyStars:3,roleOf});
  assert.ok(seul.affiches.length>0,"le capitaine a ses tags, même sans intendant");
  assert.deepEqual(seul.affiches.map(t=>t.id),tags.tagsOf(captain,{members,steward:null,companyStars:3,roleOf,view:tags.company({members,steward:null,companyStars:3,roleOf})}).affiches.map(t=>t.id));
  assert.deepEqual(tags.tagsOf(roster[5],{members,steward:null,companyStars:3,roleOf}).affiches,[],"un mercenaire sans intendant : aucun tag");
}

// ---- Le candidat se vante ----
const candidat={mercenary:generator.createMercenary({id:99,captain})};
const f=tags.candidateFactor(candidat);
assert.ok(f>=1.1&&f<=3,"entre 1,10 et 3,00 : "+f);
assert.equal(candidat.tagSelfBias,f);
assert.equal(tags.candidateFactor(candidat),f,"un seul tirage par candidat");
const annonce=tags.candidateTags(candidat,{members,steward:cruxor,companyStars:3,view});
for(const t of annonce.affiches) assert.equal(annonce.motif.has(t.id),false);
// Ce qu'il annonce : ses capacités × son tirage.
candidat.tagSelfBias=3;
const fort=tags.candidateTags(candidat,{members,steward:cruxor,companyStars:3,view});
const attendu=tree.tags(E.withCompany(tags.seen(tags.valuesOf(candidat.mercenary),3),members.map(x=>view.get(x)),3));
assert.deepEqual(fort.affiches.map(t=>t.id),attendu.affiches.map(t=>t.id),"ses valeurs × 3, contre la compagnie vue par l'intendant");

// ---- Le candidat vu par notre intendant (Idan, 2026-11-24 : « branche-le comme une option de dialogue ») ----
{
  const c={mercenary:generator.createMercenary({id:98,captain})};
  assert.deepEqual(tags.stewardCandidateTags(c,{members,steward:null,companyStars:3}).affiches,[],"sans intendant : rien");
  const vu=tags.stewardCandidateTags(c,{members,steward:cruxor,companyStars:3,view});
  const b=c.mercenary.tagBias;
  assert.ok(b&&b.steward===String(cruxor.id??cruxor.name),"son biais, tiré pour le couple intendant / candidat et gardé sur lui");
  const attendu=tree.tags(E.withCompany(tags.seen(tags.valuesOf(c.mercenary),tags.factorOf(b)),members.map(x=>view.get(x)),3));
  if(attendu.affiches.length) assert.deepEqual(vu.affiches.map(t=>t.id),attendu.affiches.map(t=>t.id),"ses valeurs vues par l'intendant");
  else assert.equal(vu.affiches[0].consolation,true,"sinon sa consolation");
  assert.deepEqual(tags.stewardCandidateTags(c,{members,steward:cruxor,companyStars:3,view}).affiches.map(t=>t.id),vu.affiches.map(t=>t.id),"le même avis la seconde fois");
}

// ---- Le titre (Idan, 2026-11-24 : « S'il a un seul tag, son titre devient le tag ») ----
{
  const {titleTag}=R("company-tags.js");
  assert.equal(titleTag({affiches:[]}),null,"aucun tag : le titre calculé");
  assert.equal(titleTag({affiches:[{nom:"Veinard"},{nom:"Roc"}]}),null,"plusieurs tags : le titre calculé");
  assert.equal(titleTag({affiches:[{nom:"Veinard"}]}).nom,"Veinard","un seul tag : son titre");
  assert.equal(tags.titleTag,titleTag);
  // Plusieurs tags : le titre composé (tag-engine.js, composeTitle), sur les données de l'atelier.
  const id=nom=>tags.doc.tags.find(t=>t.nom.trim()===nom).id;
  assert.equal(tags.tagTitle([id("Arbalétrier"),id("Éclaireur"),id("Veinard")]).name,"Éclaireur à l'arbalète chanceuse","l'exemple d'Idan (2026-11-24)");
  assert.equal(tags.tagTitle({affiches:[id("Veinard"),id("Roc")].map(x=>tags.doc.tags.find(t=>t.id===x))}).name,"Trompe-la-mort","un titre spécial");
  assert.equal(tags.tagTitle([]),null);
  assert.equal(tags.tagTitle([{id:"consolation-x",nom:"Stagiaire de la mort"}]).name,"Stagiaire de la mort","un tag de consolation");
  // Un seul tag, tag de consolation compris (« oui, titre = consolation »).
  const seul=members.map(x=>tags.tagsOf(x,{members,steward:cruxor,companyStars:1,view})).find(r=>r.affiches.length===1&&r.affiches[0].consolation);
  if(seul) assert.equal(titleTag(seul).consolation,true);
  // Le tavernier décrit un candidat (ses valeurs estimées) : ses tags sur ces valeurs ; le candidat garde sa consolation.
  const decrit=tags.describedTags(candidat.mercenary,candidat,{members,steward:cruxor,companyStars:1,view});
  const exactes=tree.tags(E.withCompany(tags.valuesOf(candidat.mercenary),members.map(x=>view.get(x)),1));
  if(exactes.affiches.length) assert.deepEqual(decrit.affiches.map(t=>t.id),exactes.affiches.map(t=>t.id),"sans estimation : ses vraies valeurs");
  else assert.equal(decrit.affiches[0].id,"consolation-"+reference.tagConsolation.rows[candidat.tagConsolation].code,"sa consolation, gardée sur le candidat");
  const sheet=read("prototype-web/ui.js"), hover=read("prototype-web/hover-card-ui.js"), tavern=read("prototype-web/tavern-ui.js");
  assert.match(sheet,/if\(tags\.length===1\) return \{name:tags\[0\]\.name,lines:tags\[0\]\.note\?\[tags\[0\]\.note\]:\[\],tag:tags\[0\]\};/,"fiche : le tag et sa note en infobulle");
  assert.match(sheet,/companyTagRules\(\)\?\.tagTitle\?\.\(tags\.map\(t=>t\.id\)\)/,"fiche : plusieurs tags, le titre composé");
  assert.match(tavern,/const composed=tagRules\.tagTitle\?\.\(res\);/,"la taverne : le titre composé");
  assert.match(hover,/characterTitle\(c\)\?\.name/,"fiche au survol : le même titre");
  assert.match(tavern,/tagRules\.candidateTags\(candidate,ctx\)/,"le candidat : ses tags annoncés");
  assert.match(tavern,/describedTitle\(m,value=>value\*draw\(\),candidate\)/,"le tavernier : les tags sur ses estimations");
}

// ---- Branché dans le jeu (Idan, 2026-11-22) : plus d'onglet ni de demande de tags ----
const ui=read("prototype-web/ui.js"), stewardUi=read("prototype-web/steward-ui.js"), html=read("prototype-web/index.html");
assert.match(html,/<script src="\/core\/tag-engine\.js"><\/script>\s*<script src="\/core\/company-tags\.js"><\/script>/);
assert.doesNotMatch(html,/mercenary-tags\.js|steward-tags\.js/,"l'ancien moteur n'est plus chargé");
assert.doesNotMatch(ui,/"Rôle et occupations"|renderTagsTab|data-tag-toggle|data-tag-steward|stewardRetag/,"plus d'onglet Rôle et occupations ni de demande à l'intendant");
assert.doesNotMatch(stewardUi,/data-steward-retag|>Retaguer la compagnie</,"plus de « Retaguer la compagnie »");
assert.match(ui,/MercenairesCompanyTags\.createCompanyTags\(\{reference, workshop: reference\.tagWorkshop,/);
assert.match(ui,/const steward = c && typeof stewardRules === "function" \? stewardRules\(\)\.personOf\(c\) : null;/,"l'intendant nommé, sinon Cruxor");

// ---- Le jeu lit l'atelier du Design Lab (media/atelier/actuel.json), sinon la copie du dépôt ----
(async()=>{
  const src=read("prototype-web/reference-data.js");
  assert.match(src,/data\.tagWorkshop(, data\.\w+)*\] = await Promise\.all\(\[[^\]]*loadTagWorkshop\(data\.tagWorkshop\)/);
  const load=fetch=>new Function("fetch",src.slice(src.indexOf("async function loadTagWorkshop("),src.indexOf("// Silhouettes d'équipement"))+"\nreturn loadTagWorkshop;")(fetch);
  const copie={tags:[{id:"a"}],tests:[],constantes:[]};
  const reponse=(ok,body,type="application/json")=>async url=>{ reponse.url=url; return {ok,headers:{get:()=>type},json:async()=>body}; };
  const live={version:7,date:"2026-11-22T10:00:00+00:00",doc:{tags:[{id:"b"}],tests:[],constantes:[{nom:"x",valeur:1}]}};
  const lu=await load(reponse(true,live))(copie);
  assert.deepEqual(lu,{...live.doc,version:7,date:live.date},"la dernière version du Design Lab");
  assert.match(reponse.url,/^\/media\/atelier\/actuel\.json\?t=\d+$/);
  assert.equal(await load(reponse(false,null))(copie),copie,"pas de version : la copie du dépôt");
  assert.equal(await load(reponse(true,"<html>","text/html"))(copie),copie,"pas du JSON : la copie du dépôt");
  assert.equal(await load(reponse(true,{version:1,doc:{}}))(copie),copie,"une version mal formée : la copie du dépôt");
  assert.equal(await load(async()=>{ throw new Error("réseau"); })(copie),copie,"pas de réseau : la copie du dépôt");
  console.log("company-tags tests ok");
})().catch(e=>{ console.error(e); process.exit(1); });
