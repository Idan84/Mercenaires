#!/usr/bin/env node
"use strict";

// Images d'équipement (Idan, 2026-10-23) : masters dans assets-src/Equipements/ (1024 px, fond noir ou PNG transparent)
// → versions du jeu dans prototype-web/assets/equipment/ (WebP 256 px) et, pour la grande image de la carte d'objet
// (Idan, 2026-10-25), prototype-web/assets/equipment-large/ (WebP 512 px, mêmes chemins).
// - Armures/, Armes/, Bottes/, Ceintures/, Amulettes/, Capes/, Gants/, Culottes/, Bagues/ et Casques/<Nom>_[T]<tier>[_horodatage].jpg : le nom est reconnu sans accents,
//   majuscules ni petits mots (« Armure_cuir » = « Armure de cuir »), dans n'importe quel ordre
//   (« Double_arme_hast » = « Arme d'hast double »), et abrégé s'il reste sans ambiguïté
//   (« Fleau » = « Fléau d'armes ») ;
//   sortie <dossier>/<slug du nom de référence>-<tier>.webp, le slug étant celui de picto-ui.js ;
// - Frames/frame_<tier>.jpg : cadre de tier, recadré sur le cadre lui-même → frames/frame-<tier>.webp.
// Écrit aussi prototype-web/equipment-art.js, la liste des images disponibles (pas de requête vers une image
// absente). Nécessite ImageMagick (convert).
const fs=require("fs");
const path=require("path");
const {execFileSync}=require("child_process");

const ROOT=path.resolve(__dirname,"..");
const SRC=path.join(ROOT,"assets-src","Equipements");
const OUT=path.join(ROOT,"prototype-web","assets","equipment");
const OUT_LARGE=path.join(ROOT,"prototype-web","assets","equipment-large");
const STOPWORDS=new Set(["de","d","des","du","la","le","l","a","et"]);

function plain(name){
  return String(name).normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase();
}
// Même calcul que pictoSlug (prototype-web/picto-ui.js).
function slug(name){
  return plain(name).replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");
}
function words(name){
  return plain(name).split(/[^a-z0-9]+/).filter(word=>word&&!STOPWORDS.has(word));
}
// Les autres noms qu'Idan donne à un objet dans ses fichiers (2026-12-30 : « Grande_epee » dans le lot des armes, les
// mêmes dessins que l'Épée à deux mains).
const ALIASES={"epee-grande":"Épée à deux mains"};
// Nom de référence désigné par un nom de fichier : un autre nom connu, mêmes mots, sinon le seul nom qui contient tous
// ses mots.
function findReference(raw,names){
  const wanted=words(raw),key=list=>[...list].sort().join("-");
  if(!wanted.length) return null;
  const alias=ALIASES[key(wanted)];
  if(alias&&names.includes(alias)) return alias;
  const exact=names.filter(name=>key(words(name))===key(wanted));
  if(exact.length===1) return exact[0];
  const loose=names.filter(name=>{ const have=new Set(words(name)); return wanted.every(word=>have.has(word)); });
  return loose.length===1?loose[0]:null;
}
function rows(file){
  return JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference",file),"utf8")).rows;
}
function masters(dir){
  const full=path.join(SRC,dir);
  return fs.existsSync(full)?fs.readdirSync(full).filter(f=>/\.(jpe?g|png|webp)$/i.test(f)).sort():[];
}
function convert(args){
  execFileSync("convert",args,{stdio:["ignore","ignore","inherit"]});
}

const families=[
  {dir:"Armures",out:"armures",names:rows("base-armors.json").map(r=>r.nom)},
  {dir:"Armes",out:"armes",names:rows("weapons.json").map(r=>r.nom)},
  {dir:"Bottes",out:"bottes",names:rows("boots.json").map(r=>r.nom)},
  {dir:"Ceintures",out:"ceintures",names:rows("belts.json").map(r=>r.nom)},
  {dir:"Amulettes",out:"amulettes",names:rows("amulets.json").map(r=>r.nom)},
  {dir:"Capes",out:"capes",names:rows("capes.json").map(r=>r.nom)},
  {dir:"Gants",out:"gants",names:rows("gloves.json").map(r=>r.nom)},
  {dir:"Culottes",out:"culottes",names:rows("pants.json").map(r=>r.nom)},
  {dir:"Bagues",out:"bagues",names:rows("rings.json").map(r=>r.nom)},
  {dir:"Casques",out:"casques",names:rows("helmets.json").map(r=>r.nom)}
];
// La sortie d'un master (« Casque_de_constitution_T1.png » dans Casques/) : « casques/casque-de-constitution-1 », ou null.
function masterOut(family,file){
  // Tier en fin de nom, avec ou sans « T » (« Bottes_vitesse_2 », « Ceinture_de_mana_T2 »), puis éventuellement une date
  // ou le code que le dépôt sur Hostinger ajoute (« Amulette_de_chance_T1_2ca29a1f.png », 2026-12-23).
  const match=path.parse(file).name.match(/^(.*?)[ _-]+T?(\d)(?:[ _-]+(?:\d{6,}|[0-9a-f]{8}))?$/i);
  const name=match&&findReference(match[1],family.names);
  return name?`${family.out}/${slug(name)}-${match[2]}`:null;
}

// Préserver le canal alpha du master dans les deux tailles. Les anciens JPG restent opaques.
function convertirObjet(source,petit,grand,convertir=convert){
  convertir([source,"-resize","256x256","-quality","82",petit]);
  convertir([source,"-resize","512x512","-quality","80",grand]);
}

function main(){
  const available=[];
  const problems=[];
  // --only Casques/Casque_de_constitution_T1.png … : ne convertit que ces masters (une intégration de dépôts,
  // scripts/integrer-depots.js) ; equipment-art.js liste toujours tout.
  const ONLY=process.argv.includes("--only")?new Set(process.argv.slice(process.argv.indexOf("--only")+1)):null;
  const wanted=rel=>!ONLY||ONLY.has(rel);

  for(const family of families){
    fs.mkdirSync(path.join(OUT,family.out),{recursive:true});
    fs.mkdirSync(path.join(OUT_LARGE,family.out),{recursive:true});
    for(const file of masters(family.dir)){
      const out=masterOut(family,file);
      if(!out){ problems.push(`${family.dir}/${file} : nom ou tier non reconnu`); continue; }
      if(wanted(`${family.dir}/${file}`)){
        const source=path.join(SRC,family.dir,file);
        convertirObjet(source,path.join(OUT,out+".webp"),path.join(OUT_LARGE,out+".webp"));
        console.log(`${family.dir}/${file} → ${out}.webp`);
      }
      available.push(out);
    }
  }

  fs.mkdirSync(path.join(OUT,"frames"),{recursive:true});
  for(const file of masters("Frames")){
    const match=file.match(/frame[ _-]*(\d)/i);
    if(!match){ problems.push(`Frames/${file} : tier non reconnu`); continue; }
    const out=`frames/frame-${match[1]}`;
    available.push(out);
    if(!wanted(`Frames/${file}`)) continue;
    // Recadré sur le cadre (le noir autour disparaît à l'écran, mode « screen »), puis carré de 256 px.
    convert([path.join(SRC,"Frames",file),"-fuzz","12%","-trim","+repage","-resize","256x256!","-quality","85",path.join(OUT,out+".webp")]);
    console.log(`Frames/${file} → ${out}.webp`);
  }

  // Les potions : une image par tier, <code>-<tier>.png (Idan, 2027-01-01), ou une seule, <code>.png, pour toutes (la
  // Fiole de poison, sans tier, et les images d'avant les tiers). Le nom du PNG sert aux deux WebP.
  for(const {code} of rows("potions.json")){
    for(const name of [code,...[1,2,3,4].map(t=>code+"-"+t)]){
      const file=name+".png",source=path.join(ROOT,"assets-src","Potions",file);
      if(!fs.existsSync(source)) continue;
      const out="potions/"+name;
      available.push(out);
      if(!wanted("Potions/"+file)) continue;
      for(const dir of [OUT,OUT_LARGE]) fs.mkdirSync(path.join(dir,"potions"),{recursive:true});
      convertirObjet(source,path.join(OUT,out+".webp"),path.join(OUT_LARGE,out+".webp"));
    }
  }

  available.sort();
  fs.writeFileSync(path.join(ROOT,"prototype-web","equipment-art.js"),
    `"use strict";\n\n// Généré par scripts/build-equipment.js : images d'équipement présentes dans assets/equipment/.\n`+
    `const EQUIPMENT_ART=new Set(${JSON.stringify(available,null,2)});\n`);
  for(const problem of problems) console.warn("⚠ "+problem);
  console.log(`${available.length} images d'équipement.`);
  if(problems.length) process.exitCode=1;
}
if(require.main===module) main();
module.exports={SRC,OUT,OUT_LARGE,families,masters,masterOut,slug,findReference,convertirObjet};
