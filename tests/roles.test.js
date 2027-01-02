"use strict";

// Les rôles (Idan, 2026-12-30 : « A l'exception du Capitaine. Tous les mercenaires ont un rôle ») : Officier, Travail ou
// Entraînement, un seul à la fois ; sans rôle, Pilier de comptoir. Lui en donner un lui retire l'autre ; le capitaine ne
// prend que l'entraînement ; en mission, il perd son rôle (sauf officier) et le reprend au retour si la place est libre ;
// blessé, il le garde sans en tirer les gains. Règles : game-core/roles.js ; noms : role-names.json.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const Roles=require("../game-core/roles.js");
const {createGenerator}=require("../game-core/mercenary-generator.js");
const {createTavernRules}=require("../game-core/tavern.js");
const {createCampaignRules}=require("../game-core/campaign.js");
const {createStewardRules}=require("../game-core/steward.js");

const ROOT=path.resolve(__dirname,"..");
const source=fs.readFileSync(path.join(ROOT,"prototype-web","reference-data.js"),"utf8");
const block=source.slice(source.indexOf("REFERENCE_FILES"),source.indexOf("};",source.indexOf("REFERENCE_FILES")));
const files=Object.fromEntries([...block.matchAll(/^\s*(\w+):\s*"([\w.-]+\.json)"/gm)].map(m=>[m[1],m[2]]));
assert.equal(files.roleNames,"role-names.json","le jeu charge les noms des rôles");
const reference=Object.fromEntries(Object.entries(files).map(([k,f])=>[k,JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference",f),"utf8"))]));

// 1. Les noms : les trois familles, Pilier de comptoir, les travaux ; accordés.
const names=reference.roleNames;
assert.equal(names.row_count,names.rows.length);
assert.deepEqual(names.rows.map(r=>r.cle),["officer","work","training","none","lumber","mine","palace","alchemy","blacksmith","tanner","jeweler","tailor","pyrotechnist","cabinetmaker","enchanter","guard"]);
const named=Roles.createRoles({reference});
const him={sex:"homme"},her={sex:"femme"};
// Les sept métiers des ateliers (Idan, 2026-12-30 ; l'Enchanteur, 2027-01-01), accordés.
const CRAFTS=["blacksmith","tanner","jeweler","tailor","pyrotechnist","cabinetmaker","enchanter"];
assert.deepEqual(CRAFTS.map(k=>named.nameOf(k,him)),["Forgeron","Tanneur","Bijoutier","Couturier","Pyrotechnicien","Ébéniste","Enchanteur"]);
assert.deepEqual(CRAFTS.map(k=>named.nameOf(k,her)),
  ["Forgeronne","Tanneuse","Bijoutière","Couturière","Pyrotechnicienne","Ébéniste","Enchanteresse"]);
assert.deepEqual(["officer","work","training","none"].map(k=>named.nameOf(k,him)),
  ["Officier","Travail","Entraînement","Pilier de comptoir"]);
assert.deepEqual(["lumber","mine","palace","alchemy","guard"].map(k=>named.nameOf(k,him)),
  ["Bûcheron","Mineur","Homme de joie","Alchimiste","Garde du corps"]);
assert.deepEqual(["lumber","mine","palace","alchemy","guard"].map(k=>named.nameOf(k,her)),
  ["Bûcheronne","Mineuse","Fille de joie","Alchimiste","Garde du corps"]);
assert.doesNotMatch(JSON.stringify(names.rows.map(r=>r.nom)),/[Cc]orvée/,"Travail, plus corvée");
assert.match(fs.readFileSync(path.join(ROOT,"data","reference","CATALOG.md"),"utf8"),/role-names\.json/);

// 2. Le module seul : le rôle enregistré (l'officier d'abord) et vacate (garde ce qu'on lui donne, rend ce qu'il quitte).
{
  const m={id:7,trainingRoom:"ludus"};
  const state={day:10,company:{captainId:1,lieutenantIds:[],guardContracts:[],camp:{lumberjacks:[],miners:[],palaceWorkers:[]}}};
  assert.deepEqual(Roles.storedRoleOf(state,m),{family:"training",key:"ludus"});
  state.company.camp.miners.push({id:7,startDay:9});
  assert.deepEqual(Roles.storedRoleOf(state,m),{family:"work",key:"mine"},"le travail avant la salle");
  state.company.guardContracts.push({memberId:7});
  assert.deepEqual(Roles.storedRoleOf(state,m),{family:"work",key:"guard"});
  Object.assign(state.company,{intendantId:7,intendantSince:6});
  assert.deepEqual(Roles.storedRoleOf(state,m),{family:"officer",key:"steward"},"l'officier d'abord");
  // Tout lui retirer sauf l'intendance : ce qu'il a quitté, dans l'ordre (officier, travail, garde, salle).
  assert.deepEqual(Roles.vacate(state,m,{keep:"officer:steward"}),["mine","guard","training"]);
  assert.deepEqual([state.company.intendantId,state.company.camp.miners,state.company.guardContracts,m.trainingRoom],
    [7,[],[],undefined]);
  // Retiré, l'officier garde ses jours en poste au journal.
  assert.deepEqual(Roles.vacate(state,m),["steward"]);
  assert.deepEqual([state.company.intendantId,state.company.intendantSince,m.history.stewardDays],[null,undefined,4]);
  assert.equal(Roles.storedRoleOf(state,m),null,"Pilier de comptoir");
  state.company.lieutenantIds=[7];
  assert.deepEqual([Roles.officerKeyOf(state,m),Roles.vacate(state,m),state.company.lieutenantIds],["lieutenant",["lieutenant"],[]]);
  assert.ok(Roles.isCaptain(state,{id:1})&&!Roles.isCaptain(state,m));
}

// 3. Dans la campagne.
let seed=29,dice=[];
const genRandom=()=>((seed=(seed*16807)%2147483647)/2147483647);
const generator=createGenerator(reference,{random:genRandom,nameGenerator:(people,id)=>people+" "+id});
const rules=createCampaignRules({generator,tavern:createTavernRules({random:()=>0.999,reference}),reference,
  random:()=>dice.length?dice.shift():0.999});
const captain=generator.createCaptain({id:1});
const state=rules.createCampaign({captain,squad:[2,3,4,5].map(id=>generator.createMercenary({id,captain}))});
const [, a, b, c, d]=state.company.roster;
state.company.intendantId=null;
state.company.camp.buildings={...state.company.camp.buildings,ludus:{level:5,construction:null},
  lumber_camp:{level:3,construction:null},miners_guild:{level:3,construction:null}};
const role=m=>{ const r=rules.roleOf(state,m); return r?[r.family,r.key]:null; };

// Sans rôle : Pilier de comptoir.
for(const m of [a,b,c,d]) assert.equal(rules.roleName(state,m),"Pilier de comptoir");
assert.equal(rules.hasRole(state,a),false);

// Le capitaine : l'entraînement seulement (Idan, 2026-12-30 : « Le captitaine peut avoir uniquement les roles
// d'entraînement »).
assert.equal(rules.lumberjacks.canSend(state,captain).reason,"Le capitaine ne prend que l’entraînement.");
assert.equal(rules.canAssignGuard(state,captain).ok,false);
assert.match(createStewardRules({reference,random:()=>0}).offer(state,captain.id).reason,/^Le capitaine ne peut pas/);
assert.equal(rules.assignTraining(state,captain.id,"ludus").ok,true);
assert.deepEqual(role(captain),["training","ludus"]);

// Entraînement → Travail → Officier → Entraînement : chaque rôle remplace l'autre.
assert.equal(rules.assignTraining(state,a.id,"ludus").ok,true);
assert.deepEqual([role(a),rules.roleOf(state,a).familyName],[["training","ludus"],"Entraînement"]);
assert.equal(rules.roleName(state,a),reference.campBuildings.rows.find(r=>r.code==="ludus").nom,"le nom de sa salle");
const sent=rules.lumberjacks.send(state,a.id);
assert.equal(sent.ok,true,"le Travail n'est jamais refusé");
assert.deepEqual([role(a),a.trainingRoom],[["work","lumber"],undefined],"il quitte la salle");
assert.equal(rules.roleName(state,a),a.sex==="femme"?"Bûcheronne":"Bûcheron");
assert.equal(rules.miners.send(state,a.id).ok,true);
assert.deepEqual([role(a),rules.lumberjacks.entryOf(state,a.id)],[["work","mine"],null],"un travail remplace l'autre");
assert.equal(createStewardRules({reference,random:()=>0}).offer(state,a.id).accepted,true);
assert.deepEqual([role(a),rules.miners.entryOf(state,a.id)],[["officer","steward"],null],"nommé, il quitte la Guilde");
assert.equal(rules.roleOf(state,a).familyName,"Officier");
const moved=rules.assignTraining(state,a.id,"ludus");
assert.deepEqual([moved.ok,moved.left,role(a),state.company.intendantId],[true,["steward"],["training","ludus"],null],
  "l'entraînement lui retire son poste");

// En mission : il perd son rôle (sauf officier), le reprend au retour si la place est libre.
assert.equal(rules.lumberjacks.send(state,b.id).ok,true);
state.company.medicId=c.id; state.company.medicSince=state.day;
state.missionBoard={offer:{id:"contrat-roles",code:"cleanup",distance:1}};
const leaving=rules.departExpedition(state,[a.id,b.id,c.id]);
assert.equal(leaving.ok,true,leaving.reason);
assert.deepEqual([role(a),role(b),role(c)],[["training","ludus"],["work","lumber"],["officer","medic"]],"inscrit : rien ne change encore");
rules.advanceTime(state,1);
assert.deepEqual([role(a),role(b),role(c)],[null,null,["officer","medic"]],"parti : l'officier garde son poste");
assert.deepEqual([a.missionRole,b.missionRole,c.missionRole],[{family:"training",key:"ludus"},{family:"work",key:"lumber"},undefined]);
// Sa place au Billot est prise entre-temps : il ne la reprend pas (le Ludus garde ses places).
const ludusPlaces=rules.trainingRooms(state).find(r=>r.code==="ludus").places;
for(const m of state.company.roster.filter(m=>![a.id,b.id,c.id].includes(m.id)))
  if(rules.roomPlacesUsed(state,"ludus")<ludusPlaces) rules.assignTraining(state,m.id,"ludus");
const filled=rules.roomPlacesUsed(state,"ludus")>=ludusPlaces;
const trip=state.expeditions.find(e=>e.id===leaving.expedition.id);
Object.assign(trip,{status:"returning",returnDay:state.day,pending:{}});
const [home]=rules.advanceTime(state,1);
const back=Object.fromEntries(home.expeditions.returned[0].roles.map(r=>[r.id,r.resumed]));
assert.equal(back[b.id],true,"le bûcheron reprend sa place");
assert.deepEqual(role(b),["work","lumber"]);
assert.equal(back[a.id],!filled,"la salle pleine : il reste Pilier de comptoir");
assert.equal(back[c.id],undefined,"l'officier n'avait rien à reprendre");

// Garde du corps : le contrat se termine au départ, il ne le reprend pas (Idan, 2026-12-30 : « En garde du corps, il ne
// peut pas retrouver son rôle, car à la perte le contrat se termine »).
state.company.guardContracts=[{memberId:d.id,startDay:state.day,amount:30,level:1,requirements:[]}];
assert.deepEqual(role(d),["work","guard"]);
assert.equal(rules.roleName(state,d),"Garde du corps");
delete state.tavernBoard;
state.missionBoard={offer:{id:"contrat-garde",code:"cleanup",distance:1}};
{ const go=rules.departExpedition(state,[d.id,state.company.captainId]); assert.equal(go.ok,true,go.reason); }
rules.advanceTime(state,1);
assert.deepEqual([role(d),d.missionRole,rules.guardContracts(state).length],[null,undefined,0]);

// Blessé : il garde son rôle (Idan, 2026-12-30 : « S'il est blessé ou fatigué, il ne perd pas automatiquement son rôle »).
b.recovery={kind:"wounded",daysLeft:3};
assert.deepEqual(role(b),["work","lumber"]);
delete b.recovery;
// Un officier blessé n'apporte plus l'effet de son poste (Idan, 2026-12-30 : « Oui ! ») : l'intendant, ni appui ni
// estimation ; le médecin et les maîtres : tests medic, palace, camp-masters.
{
  const {createOldSteward}=require("../game-core/old-steward.js");
  const stewardRules=createStewardRules({reference,random:()=>0.5});
  state.company.intendantId=d.id; state.company.intendantSince=state.day;
  d.skills.camp={...(d.skills.camp||{}),Intendance:60};
  const help=()=>createOldSteward({reference}).help(state,b,null).bonus;
  assert.ok(help()>0&&stewardRules.estimate(state,{},"Force",50).ok);
  d.recovery={kind:"wounded",daysLeft:2};
  assert.equal(help(),0,"blessé : pas d'appui");
  assert.match(stewardRules.estimate(state,{},"Force",50).reason,/^L’intendante? est blessée?\.$/);
  assert.deepEqual(role(d),["officer","steward"],"il garde son poste");
  delete d.recovery; state.company.intendantId=null;
}

// 4. Les écrans. Le filtre « Disponibles » (Idan, 2026-12-30 : « Partout ou on peut selectionner des rôles, il faut qu'on
// puisse filtrer tres simplement par disponible uniquement ») : coché d'office, seuls ceux qui n'ont pas de rôle ; la case
// du kit (celle des esclaves) ; un clic le bascule et redessine la liste qui l'a posé.
{
  const vm=require("node:vm");
  let listener=null;
  const ctx=vm.createContext({campaignRules:()=>rules,esc:v=>String(v),
    document:{addEventListener:(type,fn,capture)=>{ if(type==="click"&&capture) listener=fn; }}});
  const cards=fs.readFileSync(path.join(ROOT,"prototype-web","merc-card-ui.js"),"utf8");
  vm.runInContext(cards.slice(cards.indexOf("const rolePick="),cards.indexOf("// La fiche au survol")),ctx);
  const pick=code=>vm.runInContext(code,ctx);
  ctx.state=state; ctx.roster=state.company.roster;
  const free=state.company.roster.filter(m=>!rules.hasRole(state,m)).map(m=>m.id);
  assert.ok(free.length>0&&free.length<state.company.roster.length);
  assert.deepEqual(pick("rolePickList(state,roster).map(m=>m.id)"),free,"coché : sans rôle");
  let painted=0;
  ctx.paint=()=>painted++;
  const html=pick('rolePickToggle("liste",paint)');
  assert.equal(html,'<label class="build-slaves pick-free"><input type="checkbox" data-pick-free="liste" checked><i class="build-slaves-box" aria-hidden="true"></i><span>Disponibles</span></label>');
  let stopped=false;
  listener({target:{closest:sel=>sel==="[data-pick-free]"?{dataset:{pickFree:"liste"}}:null},stopPropagation:()=>{ stopped=true; }});
  assert.deepEqual([pick("rolePick.free"),painted,stopped],[false,1,true]);
  assert.equal(pick("rolePickList(state,roster).length"),state.company.roster.length,"décoché : tout le monde");
  assert.equal(pick("rolePickName(state,roster.find(m=>m.id===b.id))".replace("b.id",String(b.id))),rules.roleName(state,b));
  // Chaque liste où l'on choisit quelqu'un pour un rôle le pose : salle, nominations (intendant, directeur, maîtres),
  // médecin, lieutenants, Travail.
  for(const [file,key] of [["camp-buildings-ui.js","picker"],["dispensary-ui.js","medic"],["magic-school-ui.js","director"],
    ["lieutenant-ui.js","lieutenants"],["lumber-ui.js","work:"]]){
    const code=fs.readFileSync(path.join(ROOT,"prototype-web",file),"utf8");
    assert.match(code,/rolePickList\(c,/,file);
    assert.ok(code.includes(`"${key}`),file+" : sa clé");
  }
  assert.match(fs.readFileSync(path.join(ROOT,"prototype-web","camp-buildings-ui.js"),"utf8"),/empty:"Personne à affecter\.",close:'data-training-pick=""',filter:true\}/);
  // L'état sous le portrait : son rôle, sinon Pilier de comptoir (ui.js, rosterStatus) ; la galerie, son affectation.
  const ui=fs.readFileSync(path.join(ROOT,"prototype-web","ui.js"),"utf8");
  assert.match(ui,/if\(role\) return \{kind:"steward",label:role\.name,role\};\n  return \{kind:"available",label:rules\?\.roleName\?rules\.roleName\(game\.campaign,c\):"Pilier de comptoir",free:true\};/);
  assert.doesNotMatch(ui,/label:"Disponible"/);
  assert.match(fs.readFileSync(path.join(ROOT,"prototype-web","roster-gallery-ui.js"),"utf8"),/\["Effectif","etat","affectation","role","tags","aptitudes"\]/);
}

// Le code : la nomination à chaque poste passe par vacate ; plus de refus de poste pour un autre rôle.
for(const file of ["steward.js","medic.js","school-director.js","lieutenants.js"])
  assert.match(fs.readFileSync(path.join(ROOT,"game-core",file),"utf8"),/\.vacate\(state,m,\{keep:"officer:/,file);
assert.doesNotMatch(fs.readFileSync(path.join(ROOT,"game-core","camp-posts.js"),"utf8"),/ne peut pas \$\{as\}\.`\};\s*\n\s*if\(except/);
const index=fs.readFileSync(path.join(ROOT,"prototype-web","index.html"),"utf8");
assert.ok(index.indexOf('<script src="/core/roles.js">')>index.indexOf('<script src="/core/camp-posts.js">')
  &&index.indexOf('<script src="/core/roles.js">')<index.indexOf('<script src="/core/campaign.js">'));

console.log("Rôles : un seul (Officier, Travail, Entraînement), remplacé à l'affectation, capitaine à l'entraînement, perdu en mission et repris, garde du corps terminé, Pilier de comptoir — OK");
