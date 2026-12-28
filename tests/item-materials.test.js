"use strict";

// La matière cachée des objets (Idan, 2026-12-28 : « une propriété unique (non-visible) sur chaque item du jeu parmi
// ces 5 là ? Métal / Tissu / Bois / Cuir / Bijoux » ; « C'est la même propriété du T1 au T4 » ; « Arme à feu, c'est le 6
// que j'avais oublié ! Poudre ! ») : une colonne matiere, une valeur par objet, par grande famille (doc 05).
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");

const ROOT=path.resolve(__dirname,"..");
const data=file=>JSON.parse(fs.readFileSync(path.join(ROOT,"data/reference",file+".json"),"utf8"));
const MATIERES=["Métal","Tissu","Bois","Cuir","Bijoux","Poudre"];
const FICHIERS=["weapons","base-armors","helmets","boots","belts","amulets","capes","gloves","pants","rings"];

const de={};
for(const f of FICHIERS){
  const d=data(f);
  assert.ok(d.columns.some(c=>c.key==="matiere"),f+" : la colonne matiere");
  // Une ligne = un objet pour ses quatre tiers : la matière ne dépend donc jamais du tier.
  for(const r of d.rows){
    assert.ok(MATIERES.includes(r.matiere),f+" : "+r.nom+" a une matière ("+r.matiere+")");
    assert.ok(!Object.keys(r).some(k=>/^matiere_t\d/.test(k)),r.nom+" : une seule matière, la même du T1 au T4");
    de[r.nom]=r.matiere;
  }
}
const toutes=(file,matiere)=>data(file).rows.every(r=>r.matiere===matiere);

// Les familles d'Idan.
const armes=data("weapons").rows;
assert.ok(armes.filter(r=>/Armes à feu/.test(r.domaine)).every(r=>r.matiere==="Poudre"),"armes à feu : Poudre");
assert.ok(armes.filter(r=>/Armes d’hast/.test(r.domaine)).every(r=>r.matiere==="Métal"),"armes d'hast : Métal");
assert.ok(armes.filter(r=>/Lames|Haches/.test(r.domaine)).every(r=>r.matiere==="Métal"),"lames et haches : Métal");
assert.ok(armes.filter(r=>/Bâtons|Armes de tir/.test(r.domaine)&&r.nom!=="Fronde").every(r=>r.matiere==="Bois"),"tir et bâtons : Bois");
assert.deepEqual(["Rondache","Écu","Pavois"].map(n=>de[n]),["Bois","Métal","Métal"],"boucliers");
assert.deepEqual(["Massue","Nunchaku","Fouet","Fronde","Fléau d’armes"].map(n=>de[n]),["Bois","Bois","Cuir","Cuir","Métal"]);
assert.deepEqual(["Brigandine","Gambison","Vêtements","Armure de cuir","Cotte de mailles"].map(n=>de[n]),
  ["Cuir","Tissu","Tissu","Cuir","Métal"]);
assert.deepEqual(["Casque de constitution","Chapeau d’intelligence","Chapeau du dresseur"].map(n=>de[n]),["Métal","Tissu","Tissu"]);
for(const [f,m] of [["boots","Cuir"],["belts","Cuir"],["gloves","Cuir"],["capes","Tissu"],["pants","Tissu"],["amulets","Bijoux"],
  ["rings","Bijoux"]]) assert.ok(toutes(f,m),f+" : "+m);
// Les potions n'en ont pas (à confirmer).
assert.ok(data("potions").rows.every(r=>!("matiere" in r)));
// Non visible : aucun écran ne l'affiche.
for(const f of fs.readdirSync(path.join(ROOT,"prototype-web")).filter(f=>f.endsWith(".js")))
  assert.doesNotMatch(fs.readFileSync(path.join(ROOT,"prototype-web",f),"utf8"),/\bmatiere\b/,f+" : la matière reste cachée");

console.log("Matière des objets : "+Object.keys(de).length+" objets, une matière chacun, la même du T1 au T4 — OK");
