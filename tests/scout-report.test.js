"use strict";

// Le récit de l'éclaireur (Idan, 2026-12-04 ; game-core/scout-report.js, data/reference/scout-dialogue.json) : ce qu'il a
// vu, regroupé par sorte d'ennemi, sans leur niveau ; le nombre en lettres ; leur chef à la fin ; une fin vague.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createScoutReportRules}=require("../game-core/scout-report.js");

const ROOT=path.resolve(__dirname,"..");
const read=file=>JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference",file),"utf8"));
const reference={scoutDialogue:read("scout-dialogue.json"),enemyArchetypes:read("enemy-archetypes.json")};
let dice=[];
const rules=createScoutReportRules({reference,random:()=>dice.length?dice.shift():0});
const code=nom=>reference.enemyArchetypes.rows.find(a=>a.nom===nom).code;
const foe=(nom,extra={})=>({name:nom,archetype:code(nom),...extra});

// Les pluriels : chaque mot avant « de », les deux moitiés d'un mot composé, les exceptions des données.
assert.equal(rules.plural("Lancier gobelin"),"lanciers gobelins");
assert.equal(rules.plural("Brute homme-bête"),"brutes hommes-bêtes");
assert.equal(rules.plural("Troll mort-vivant"),"trolls morts-vivants");
assert.equal(rules.plural("Garde de sang"),"gardes de sang");
assert.equal(rules.plural("Chauve-souris"),"chauves-souris");
assert.equal(rules.plural("Coupe-jarret"),"coupe-jarrets");
assert.equal(rules.plural("Arbalétrier asservi"),"arbalétriers asservis");
// Toutes les lignes d'ennemis ont un pluriel qui finit par s, x ou z (ou une exception des données).
const lines=new Set(reference.enemyArchetypes.rows.filter(a=>a.niveau==="normal"&&a.ligne!=="Chef").map(a=>a.nom));
for(const label of lines) assert.match(rules.plural(label).split(" ")[0],/[sxz]$/,label);

// Regroupés par ligne, sans le niveau ; les plus nombreux d'abord ; le chef à la fin.
const camp=[foe("Lancier gobelin vétéran"),foe("Lancier gobelin novice"),foe("Lancier gobelin"),foe("Frondeur gobelin"),
  foe("Frondeur gobelin d’élite"),foe("Assassin gobelin"),foe("Caïd gobelin",{chief:true})];
assert.equal(rules.countLine(camp),"Ils sont sept : trois lanciers gobelins, deux frondeurs gobelins, un assassin gobelin et leur chef.");
assert.equal(rules.countLine([foe("Troll vétéran")]),"Il n’y en a qu’un : un troll.");
assert.equal(rules.countLine([foe("Goule")]),"Il n’y en a qu’une : une goule.");
assert.equal(rules.countLine([foe("Goule"),foe("Goule novice")]),"Ils sont deux : deux goules.");
assert.equal(rules.countLine([]),"Je n’ai vu personne. Ça ne me plaît pas.");
assert.equal(rules.countLine(Array.from({length:14},()=>foe("Bandit"))),"Ils sont 14 : 14 bandits.","au-delà de douze, en chiffres");
// Une chasse : le nom et le pluriel de la bête.
const beast={name:"Chien sauvage",plural:"chiens sauvages"};
assert.equal(rules.countLine([{name:"Chien sauvage 1"},{name:"Chien sauvage 2"},{name:"Chien sauvage 3"}],beast),"Ils sont trois : trois chiens sauvages.");

// La séquence : l'attente, puis le récit ; capturé, son absence. Les accords suivent l'éclaireur.
const marcel={name:"Marcel",sex:"Homme"},jeanne={name:"Jeanne",sex:"Femme"};
dice=[0.5,0.9];
const back=rules.sequence(marcel,{seen:camp});
assert.deepEqual(back.wait,["Vous mangez au coin du feu en attendant Marcel…","Un craquement dans les fourrés. C’est Marcel."]);
assert.equal(back.report[0],"Je suis passé tout près. Ils ne m’ont pas vu.");
assert.match(back.report[1],/^Ils sont sept/);
assert.equal(back.report[2],"Je n’ai pas pu faire le tour.");
dice=[0.5,0];
assert.equal(rules.sequence(jeanne,{seen:camp}).report[0],"Je suis passée tout près. Ils ne m’ont pas vue.");
const lost=rules.sequence(jeanne,{captured:true});
assert.deepEqual(lost.wait,["Vous mangez au coin du feu en attendant Jeanne…","Le feu baisse. Toujours rien."]);
assert.deepEqual(lost.lost,["Jeanne ne reviendra pas ce soir. Ils l’ont sûrement prise.","Si vous gagnez, vous la retrouverez."]);
// La fin reste vague : aucune ne dit s'il a tout vu.
for(const line of reference.scoutDialogue.fin) assert.doesNotMatch(line,/tous|tout le monde|c’est tout\b(?! ce)/i);

// Le chef du camp est marqué (missions.js, buildEnemies).
const missions=fs.readFileSync(path.join(ROOT,"game-core","missions.js"),"utf8");
assert.match(missions,/if\(c&&chief\) c\.chief=true;/);
// Le jeu charge les textes et le module.
assert.match(fs.readFileSync(path.join(ROOT,"prototype-web","reference-data.js"),"utf8"),/scoutDialogue: "scout-dialogue\.json"/);
const index=fs.readFileSync(path.join(ROOT,"prototype-web","index.html"),"utf8");
assert.ok(index.indexOf('<script src="/core/scout-report.js">')>index.indexOf('<script src="/core/recruit-dialogue.js">'));
assert.match(fs.readFileSync(path.join(ROOT,"data","reference","CATALOG.md"),"utf8"),/\| scout-dialogue\.json \|/);

console.log("Récit de l'éclaireur : regroupé par sorte d'ennemi, pluriels, nombres en lettres, leur chef, accords — OK");
