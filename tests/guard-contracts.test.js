"use strict";
// node tests/guard-contracts.test.js
// Les contrats de garde du corps (Idan, 2026-12-30 ; game-core/guard-contracts.js) : la chance du matin, le niveau, le
// montant, les prérequis (valeur, identité, oui/non), les tags, le texte.
const assert=require("node:assert/strict");
const Guard=require("../game-core/guard-contracts.js");
const formulaConstants=require("../data/reference/formula-constants.json");

const seq=values=>{ let i=0; return ()=>values[Math.min(i++,values.length-1)]; };
const rules=(extra={},random=Math.random,camp={})=>Guard.createGuardContractRules({reference:{formulaConstants,...extra},random,camp});

// La chance : 0 sans Cercle ; 0,1 + Cercle ÷ 100 + Village ÷ 100 + (Dextérité + étoiles du Maître) ÷ 1000.
const R=rules();
assert.equal(R.offerChance({circle:0,village:5,master:{dexterity:90,stars:10}}),0,"pas de Cercle, pas de client");
assert.ok(Math.abs(R.offerChance({circle:1,village:1})-0.12)<1e-9,"Cercle 1, Village 1, sans Maître : 12 %");
assert.ok(Math.abs(R.offerChance({circle:10,village:1,master:{dexterity:80,stars:10}})-0.30)<1e-9,"Cercle 10, Maître 80 / 10 étoiles : 30 %");

// Le niveau : ⌈étoiles ÷ 2⌉ ± 3, chaque valeur avec la même chance, entre 1 et le niveau du Cercle (10 au plus).
const levels=(stars,circle)=>{ const seen=new Set(); for(let i=0;i<7;i++) seen.add(rules({},()=>(i+0.5)/7).rollLevel({circle,masterStars:stars})); return [...seen].sort((a,b)=>a-b); };
assert.equal(R.rollLevel({circle:0,masterStars:15}),0,"sans Cercle, pas de niveau");
assert.deepEqual(levels(5,10),[1,2,3,4,5,6],"5 étoiles : ⌈2,5⌉ = 3, de 0 à 6, ramené à 1");
assert.deepEqual(levels(15,10),[5,6,7,8,9,10],"15 étoiles : ⌈7,5⌉ = 8, de 5 à 11, ramené à 10");
assert.deepEqual(levels(0,10),[1,2,3],"sans Maître : surtout le niveau 1");
assert.deepEqual(levels(10,3),[2,3],"le Cercle plafonne le niveau");

// Le montant : 20 × 1,5^niveau × 1D3, arrondi.
assert.deepEqual([1,2,3].map(d=>R.amount(1,d)),[30,60,90]);
assert.deepEqual([1,2,3].map(d=>R.amount(10,d)),[1153,2307,3460]);

// Les prérequis : la valeur de la fiche avec l'équipement (statOf), l'identité, les oui/non.
const elfe={id:1,sex:"femme",people:"Elfe",culture:"Elfes sylvains",origin:"Noble",stats:{Force:40}};
const brute={id:2,sex:"homme",people:"Orc",culture:"Orcs noirs",origin:"Esclave",stats:{Force:260}};
const camp={statOf:(m,name)=>name==="Magie de la vie"?(m.id===1?310:0):m.stats[name]||0,
  armorClassOf:m=>m.id===2?"Lourde":"Légère",knowsSpellTag:(m,tag)=>m.id===1&&tag==="role/soin"};
const C=rules({},Math.random,camp);
const contract={requirements:[{type:"valeur",cle:"Force",min:250},{type:"valeur",cle:"Magie de la vie",min:300}]};
assert.deepEqual(C.meets(contract,brute).missing,[{type:"valeur",cle:"Magie de la vie",min:300}],"250 en Force, mais pas 300 en magie de la vie");
assert.equal(C.meets(contract,elfe).ok,false);
assert.equal(C.meets({requirements:[{type:"identite",cle:"sexe",valeur:"femme"},{type:"identite",cle:"peuple",valeur:"Elfe"}]},elfe).ok,true,"une femme elfe");
assert.equal(C.meets({requirements:[{type:"identite",cle:"peuple",valeur:"Elfe"}]},brute).ok,false);
assert.equal(C.meets({requirements:[{type:"oui_non",cle:"armure_lourde"}]},brute).ok,true,"il porte une armure lourde");
assert.equal(C.meets({requirements:[{type:"oui_non",cle:"sort_soin"}]},elfe).ok,true,"elle connaît un sort de soin");
assert.equal(C.meets({requirements:[{type:"oui_non",cle:"inconnu"}]},elfe).ok,false,"un oui/non inconnu n'est jamais rempli");
assert.equal(C.meets(contract,null).ok,false);

// Les tags : la clé d'une valeur ou d'un oui/non, la valeur d'une identité ; le texte dont tous les tags y sont, le
// plus précis ; aucun texte qui convienne : null.
const reqs=[{type:"identite",cle:"sexe",valeur:"Femme"},{type:"identite",cle:"peuple",valeur:"Elfe"},{type:"oui_non",cle:"sort_soin"}];
assert.deepEqual(C.tagsOf(reqs),["femme","elfe","sort-soin"]);
const texts={rows:[{tags:["femme"],texte:"Une dame.",image:"a"},{tags:["femme","elfe"],texte:"Une dame elfe.",image:"b"},
  {tags:["orc"],texte:"Un orc.",image:"c"}]};
const T=rules({guardContractTexts:texts});
assert.equal(T.pickText(C.tagsOf(reqs)).texte,"Une dame elfe.","le plus précis");
assert.equal(T.pickText(["homme"]),null,"rien qui convienne");
assert.equal(R.pickText(["femme"]),null,"pas encore de textes");

// L'offre : le client se présente (tirage sous la chance), le niveau, les prérequis du niveau, le dé du montant.
const requirementsTable={rows:[{niveau:1,prerequis:[{type:"valeur",cle:"Force",min:50}],poids:1},
  {niveau:2,prerequis:[{type:"identite",cle:"sexe",valeur:"femme"}],poids:1}]};
const draws=[0.05,0.5,0.2,0.99,0.4];  // client ; niveau (centre 1 + 0) ; la ligne de prérequis ; dé 3 ; identifiant
const offer=rules({guardContractRequirements:requirementsTable},seq(draws)).createOffer({day:4,circle:3,village:1,master:{dexterity:50,stars:2}});
assert.deepEqual([offer.day,offer.level,offer.die,offer.amount],[4,1,3,90]);
assert.deepEqual(offer.requirements,[{type:"valeur",cle:"Force",min:50}]);
assert.deepEqual(offer.tags,["force"]);
assert.equal(offer.text,null);
assert.equal(rules({guardContractRequirements:requirementsTable},seq([0.9])).createOffer({circle:3,village:1}),null,"pas de client ce matin");
// Sans table de prérequis (à venir), le contrat n'en a pas : n'importe qui peut le prendre.
const open=rules({},seq([0.01,0.5,0.99,0.4])).createOffer({circle:3,village:1});
assert.deepEqual([open.level,open.requirements,open.amount],[1,[],90]);
assert.equal(C.meets(open,brute).ok,true);
assert.equal(rules({guardContractRequirements:requirementsTable},seq([0]),camp).createOffer({circle:0}),null,"sans Cercle, jamais");

console.log("Contrats de garde du corps : chance, niveau, montant, prérequis, tags, texte, offre — OK");
