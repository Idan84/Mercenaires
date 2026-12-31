"use strict";
// node tests/guard-contracts.test.js
// Les contrats de garde du corps (Idan, 2026-12-30 ; game-core/guard-contracts.js) : la chance du matin, le niveau, le
// montant, les tags du niveau (tirés à chances égales), leur vérification, le texte, les gains du garde.
const assert=require("node:assert/strict");
const Guard=require("../game-core/guard-contracts.js");
const read=f=>require("../data/reference/"+f);
const formulaConstants=read("formula-constants.json");
const base={formulaConstants,requirementTags:read("requirement-tags.json"),guardContractLevels:read("guard-contract-levels.json")};

const seq=values=>{ let i=0; return ()=>values[Math.min(i++,values.length-1)]; };
const rules=(extra={},random=Math.random,camp={})=>Guard.createGuardContractRules({reference:{...base,...extra},random,camp});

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

// Les tags d'un niveau (Idan, 2026-12-30) : toutes les combinaisons, 46 196 des niveaux 2 à 10.
assert.equal(R.constants.perLevel,25,"25 x Niveau du contrat");
const counts=[1,2,3,4,5,6,7,8,9,10].map(n=>R.combosOf(n).length);
assert.deepEqual(counts,[1,2,26,52,44,1144,2496,4992,22464,14976]);
assert.equal(counts.slice(1).reduce((a,b)=>a+b,0),46196);
assert.deepEqual(R.combosOf(1),[[]],"niveau 1 : pas de prérequis");
// À chances égales (« Oui ») : chaque emplacement tire un de ses choix ; 72 paires au niveau 9 (66 physiques, 6 mentales).
assert.equal(R.slotOptions({familles:["Physique","Mental"],nombre:2}).length,72);
assert.deepEqual(rules({},()=>0).drawTags(6),["Sexiste","Nanophobie","Fort"]);
assert.deepEqual(rules({},()=>0.999).drawTags(6),["Libidineux","Procédurier","Professeur"]);
assert.deepEqual(rules({},()=>0.999).drawTags(9),["Libidineux","Procédurier","Séduisant","Effrayant","Professeur"],"deux mentaux");
assert.deepEqual(rules({},()=>0).drawTags(9),["Sexiste","Nanophobie","Fort","Endurant","Armure lourde"],"deux physiques");
assert.deepEqual(R.drawTags(1),[]);

// La vérification de chaque tag : l'identité, 25 × N sur la fiche avec l'équipement (statOf), l'armure qu'il sait porter,
// ses sorts, le soin.
const elfe={id:1,sex:"F",people:"Elfe",origin:"Noble",alignment:"Loyal bon",ascendance:"Sang de démon",
  stats:{Force:40,Discrétion:160,Médecine:10,"Transmission du savoir":0},
  spells:[{school:"Feu"},{school:"Feu"},{school:"Vie"}]};
const brute={id:2,sex:"M",people:"Orc",origin:"Esclave",alignment:"Chaotique mauvais",ascendance:null,
  stats:{Force:260,Discrétion:0,Médecine:160,"Transmission du savoir":250},spells:[]};
const nain={id:3,sex:"M",people:"Nain",origin:"Hors-la-loi",alignment:"Neutre",stats:{},spells:[]};
const camp={statOf:(m,name)=>m.stats[name]||0,canWear:(m,type)=>m.id===2&&type==="Lourde",
  knowsSpellTag:(m,tag)=>m.id===1&&tag==="role/soin"};
const C=rules({},Math.random,camp),ok=(tag,m,level=6)=>C.meetsTag(tag,m,level);
assert.deepEqual([ok("Sexiste",brute),ok("Sexiste",elfe),ok("Libidineux",elfe)],[true,false,true],"le genre");
assert.deepEqual([ok("Nanophobie",elfe),ok("Nanophobie",nain),ok("Supremaciste_Elfe",elfe),ok("Chlorophilie",brute)],[true,false,true,true],"le peuple");
assert.deepEqual([ok("Snob",elfe),ok("Esclavagiste",brute),ok("Bourgeois",nain),ok("Bourgeois",elfe)],[true,true,false,true],"l'origine");
assert.deepEqual([ok("Sang-mêlé",elfe),ok("Pur-sang",brute),ok("Pur-sang",elfe),ok("Démonophile",elfe)],[true,true,false,true],"le sang");
assert.deepEqual([ok("Dévot",elfe),ok("Crapule",brute),ok("Procédurier",elfe)],[true,true,true],"l'alignement");
assert.deepEqual([ok("Fort",brute,10),ok("Fort",brute,11),ok("Fort",elfe,1),ok("Fort",elfe,2)],[true,false,true,false],"Force ≥ 25 × N");
assert.deepEqual([ok("Discret",elfe,6),ok("Discret",elfe,7)],[true,false],"une compétence, la même règle");
assert.deepEqual([ok("Armure lourde",brute),ok("Armure lourde",elfe)],[true,false],"il sait porter l'armure lourde");
assert.deepEqual([ok("Magicien",elfe,3),ok("Magicien",elfe,4)],[true,false],"au moins N sorts");
assert.deepEqual([ok("Pyromancien",elfe,5),ok("Pyromancien",elfe,6),ok("Télékinésiste",elfe,1)],[true,false,true],"⌊N ÷ 2⌋ sorts de l'école");
assert.deepEqual([ok("Guérisseur",elfe,10),ok("Guérisseur",brute,6),ok("Guérisseur",brute,7),ok("Guérisseur",nain,1)],[true,true,false,false],"un sort de soin, ou Médecine ≥ 25 × N");
assert.deepEqual([ok("Professeur",brute,10),ok("Professeur",elfe,1)],[true,false],"Transmission du savoir");
assert.equal(ok("Inconnu",brute),false,"un tag inconnu n'est jamais rempli");
const contract={level:6,tags:["Sexiste","Chlorophilie","Fort"]};
assert.deepEqual(C.meets(contract,brute),{ok:true,missing:[]});
assert.deepEqual(C.meets(contract,elfe).missing,["Sexiste","Chlorophilie","Fort"]);
assert.equal(C.meets(contract,null).ok,false);
assert.equal(C.meets({level:1,tags:[]},nain).ok,true,"niveau 1 : n'importe qui");

// Le texte : sa ligne (niveaux 1 à 6) ; le niveau 6 et une phrase par tag de plus (7 à 10) ; vide, il reste vide.
const texts={rows:[{code:"g6-libidineux-supremaciste-elfe-fort",variante:1,titre:"La dame",texte:"Elle veut un bras.",image:"media/gardes/gdc-0001.webp"},
  {code:"g2-sexiste",variante:1,titre:"Le baron",texte:""}]};
const phrases={rows:[{tag:"Courageux",phrase:"Et pas peureux."},{tag:"Armure lourde",phrase:"En fer."}]};
const T=rules({guardContractTexts:texts,guardContractPhrases:phrases});
assert.equal(T.BASE_LEVEL,6);
assert.deepEqual(T.textOf(6,["Libidineux","Supremaciste_Elfe","Fort"]),{code:"g6-libidineux-supremaciste-elfe-fort",variante:1,titre:"La dame",
  texte:"Elle veut un bras.",image:texts.rows[0].image});
assert.equal(T.textOf(7,["Libidineux","Supremaciste_Elfe","Fort","Courageux"]).image,texts.rows[0].image,"image de la variante de base");
assert.equal(T.textOf(7,["Libidineux","Supremaciste_Elfe","Fort","Courageux"]).texte,"Elle veut un bras. Et pas peureux.");
assert.equal(T.textOf(9,["Libidineux","Supremaciste_Elfe","Fort","Rapide","Armure lourde"]).texte,"Elle veut un bras. En fer.","une phrase vide est sautée");
assert.deepEqual(T.textOf(2,["Sexiste"]),{code:"g2-sexiste",variante:1,titre:"Le baron",texte:"",image:null},"pas encore écrit");
assert.equal(T.textOf(1,[]),null,"niveau 1 : sa ligne g1 manque");
assert.equal(R.textOf(6,["Sexiste","Nanophobie","Fort"]),null,"sans tableau");
assert.equal(C.textCode(1,[]),"g1","niveau 1 : sans tag");
// Les variantes (Idan, 2026-12-30 : « un systeme de description alternatives ») : une au hasard parmi celles qui sont
// écrites, à chances égales ; une variante vide n'est jamais tirée.
const alt={rows:[{code:"g1",variante:1,titre:"Un",texte:"Premier."},{code:"g1",variante:2,titre:"Deux",texte:""},
  {code:"g1",variante:3,titre:"Trois",texte:"Troisième.",image:"media/gardes/gdc-0003.webp"},{code:"g1",variante:4,titre:"Quatre",texte:"Quatrième."}]};
const V=r=>rules({guardContractTexts:alt},()=>r).textOf(1,[]);
assert.deepEqual([V(0).variante,V(0.4).variante,V(0.99).variante],[1,3,4],"trois écrites : un tiers chacune");
assert.equal(V(0.5).titre,"Trois");
assert.equal(V(0.5).image,alt.rows[2].image,"image de la variante tirée");
assert.equal(V(0).image,null,"la variante sans image garde sa case d’attente");
const lone={rows:[{code:"g1",variante:1,titre:"Un",texte:""},{code:"g1",variante:2,titre:"Deux",texte:"Seule."}]};
let calls=0;
assert.equal(rules({guardContractTexts:lone},()=>{ calls++; return 0; }).textOf(1,[]).texte,"Seule.","une seule écrite : elle");
assert.equal(calls,0,"sans tirage");
// Les phrases aussi (« on peut faire des variantes ? ») : le texte d'abord, puis une phrase par tag de plus.
const phraseAlt={rows:[{tag:"Courageux",variante:1,phrase:"Et pas peureux."},{tag:"Courageux",variante:2,phrase:"Ni froussard."}]};
const P=r=>rules({guardContractTexts:texts,guardContractPhrases:phraseAlt},()=>r).textOf(7,["Libidineux","Supremaciste_Elfe","Fort","Courageux"]).texte;
assert.deepEqual([P(0),P(0.99)],["Elle veut un bras. Et pas peureux.","Elle veut un bras. Ni froussard."]);

// Les deux aptitudes de même famille peuvent chacune servir de base sans réordonner les prérequis.
{
  const tags=Object.freeze(["Libidineux","Supremaciste_Elfe","Fort","Rapide","Armure lourde"]);
  const pair={guardContractTexts:{rows:[...texts.rows,{code:"g6-libidineux-supremaciste-elfe-rapide",texte:"Au galop."}]},
    guardContractPhrases:{rows:[...phrases.rows,{tag:"Fort",phrase:"Il faut soulever la herse."},{tag:"Rapide",phrase:"Sans traîner."}]}};
  assert.equal(rules(pair,()=>0).textOf(9,tags).texte,"Elle veut un bras. Sans traîner. En fer.");
  assert.equal(rules(pair,()=>0.99).textOf(9,tags).texte,"Au galop. Il faut soulever la herse. En fer.");
  pair.guardContractPhrases.rows.at(-1).phrase="";
  assert.equal(rules(pair,()=>assert.fail("un seul ordre possible")).textOf(9,tags).texte,
    "Au galop. Il faut soulever la herse. En fer.");
}

// Les gains du garde (Idan, 2026-12-30) : +1 de réputation et 10 XP par matin payé ; l'XP va dans ce que demandent les
// tags du contrat, sinon Courage, Intimidation, Volonté ou Charisme (« pour les niveaux 1 à 4 »).
assert.deepEqual([R.constants.reputation,R.constants.xp],[1,10]);
const STANDBY=["Courage","Intimidation","Volonté","Charisme"];
assert.deepEqual(R.xpDomains({level:1,tags:[]}),STANDBY,"niveau 1 : pas de tag");
assert.deepEqual(R.xpDomains({level:4,tags:["Libidineux","Snob"]}),STANDBY,"niveaux 2 à 4 : le genre et le préjugé ne donnent rien");
assert.deepEqual(R.xpDomains({level:6,tags:["Sexiste","Nanophobie","Fort"]}),["Force"]);
assert.deepEqual(R.xpDomains({level:5,tags:["Sexiste","Guérisseur"]}),["Médecine"]);
assert.deepEqual(R.xpDomains({level:5,tags:["Sexiste","Pyromancien"]}),["Feu"],"l'école du tag");
assert.deepEqual(R.xpDomains({level:5,tags:["Sexiste","Armure lourde"]}),STANDBY,"Armure lourde : rien à faire progresser");
assert.deepEqual(R.xpDomains({level:10,tags:["Sexiste","Dague","Snob","Effrayant","Magicien"]}),["Dague","Intimidation"]);
const D=r=>rules({},()=>r).dailyXp({level:10,tags:["Sexiste","Dague","Snob","Effrayant","Magicien"]});
assert.deepEqual([D(0),D(0.99)],[{domain:"Dague",xp:10},{domain:"Intimidation",xp:10}],"un domaine par jour, à chances égales");
let drawn=0;
assert.deepEqual(rules({},()=>{ drawn++; return 0; }).dailyXp({level:6,tags:["Sexiste","Nanophobie","Fort"]}),{domain:"Force",xp:10});
assert.equal(drawn,0,"un seul domaine : sans tirage");
// Au format de progression.js : une caractéristique, ou la compétence de son groupe.
const guardian={stats:{Force:40,Courage:30},skills:{social:{Intimidation:20},martial:{Dague:12}}};
assert.deepEqual(R.xpFor(guardian,{domain:"Force",xp:10}),{stats:{Force:10}});
assert.deepEqual(R.xpFor(guardian,{domain:"Intimidation",xp:10}),{skills:{social:{Intimidation:10}}});
assert.equal(R.xpFor(guardian,{domain:"Feu",xp:10}),null,"sans cette valeur, rien");

// L'offre : le client se présente (tirage sous la chance), le niveau, ses tags, le dé du montant, son texte.
const draws=[0.05,0.5,0.99,0.4];  // client ; niveau (centre 1 + 0) ; dé 3 ; identifiant
const offer=rules({},seq(draws)).createOffer({day:4,circle:3,village:1,master:{dexterity:50,stars:2}});
assert.deepEqual([offer.day,offer.level,offer.die,offer.amount,offer.tags,offer.text],[4,1,3,90,[],null]);
const second=rules({guardContractTexts:texts},seq([0.05,0.5,0.1,0.99,0.4])).createOffer({day:5,circle:3,village:1,master:{dexterity:50,stars:4}});
assert.deepEqual([second.level,second.tags,second.text?.titre],[2,["Sexiste"],"Le baron"],"niveau 2 : le genre");
assert.equal(rules({},seq([0.9])).createOffer({circle:3,village:1}),null,"pas de client ce matin");
assert.equal(rules({},seq([0])).createOffer({circle:0}),null,"sans Cercle, jamais");

console.log("Contrats de garde du corps : chance, niveau, montant, tags du niveau, vérification, texte, offre — OK");
