"use strict";
// Les textes des contrats de garde du corps (Idan, 2026-12-30 : « Faisons déjà les 1268. Tu lui fais le tableau et tout
// pour qu'il puisse les remplir ») : une ligne par combinaison de tags des niveaux 2 à 6, d'après requirement-tags.json
// et la structure d'Idan :
//   niveau 2 : Genre ; niveau 3 : Préjugé ; niveau 4 : Genre + Préjugé ; niveau 5 : Genre + (Physique, Mental ou
//   Spécial) ; niveau 6 : Genre + Préjugé + (Physique, Mental ou Spécial).
// Les niveaux 7 à 10 reprendront un texte du niveau 6 et y ajouteront une phrase par tag de plus (à venir).
//
// node scripts/guard-contract-texts.js : (re)crée data/reference/guard-contract-texts.json en gardant les titres et les
// textes déjà écrits (par code) ; à relancer si la liste des tags change.
const fs=require("fs");
const path=require("path");

const ROOT=path.join(__dirname,"..");
const FILE=path.join(ROOT,"data","reference","guard-contract-texts.json");
const IDENTITY=["Peuple","Origine","Sang","Alignement"];
const EXTRA=["Physique","Mental","Spécial"];

// Le code d'une ligne : g<niveau>-<tags>, en minuscules sans accents (« g6-sexiste-snob-fort »).
const slug=s=>String(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-")
  .replace(/^-|-$/g,"");

function combos(tags){
  const of=families=>tags.filter(t=>families.includes(t.famille)).map(t=>t.tag);
  const genres=of(["Genre"]),prejuges=of(IDENTITY),extras=of(EXTRA);
  const rows=[];
  const add=(niveau,genre="",prejuge="",tag="")=>rows.push({code:"g"+niveau+"-"+[genre,prejuge,tag].filter(Boolean).map(slug)
    .join("-"),niveau,genre,prejuge,tag,titre:"",texte:""});
  for(const g of genres) add(2,g);
  for(const p of prejuges) add(3,"",p);
  for(const g of genres) for(const p of prejuges) add(4,g,p);
  for(const g of genres) for(const t of extras) add(5,g,"",t);
  for(const g of genres) for(const p of prejuges) for(const t of extras) add(6,g,p,t);
  return rows;
}

const COLUMNS=[
  {key:"code",source:"g<niveau>-<tags> : la clé de la ligne (ne pas la changer)"},
  {key:"niveau",source:"Le niveau du contrat (2 à 6)"},
  {key:"genre",source:"Le tag de genre (requirement-tags.json, famille Genre), ou vide"},
  {key:"prejuge",source:"Le tag de préjugé (familles Peuple, Origine, Sang, Alignement), ou vide"},
  {key:"tag",source:"Le tag physique, mental ou spécial (familles Physique, Mental, Spécial), ou vide"},
  {key:"titre",source:"Le titre de l'offre : 30 caractères au plus (Chatty)"},
  {key:"texte",source:"Le texte de l'offre, court et drôle, qui justifie les tags sans les nommer : 300 caractères au plus (Chatty)"}
];
const DESCRIPTION="Les textes des offres de garde du corps (Idan, 2026-12-30 : « L'image d'illustration en carré le texte à côté. "
  +"Je pense quelque chose de court et un petit texte drôle qui \"justifie\" les tags (qu'on ne verra pas) » ; « 30 / 300 / 1:1 "
  +"ça me semble parfait » ; « Faisons déjà les 1268 ») : une ligne par combinaison de tags des niveaux 2 à 6 (requirement-"
  +"tags.json) ; niveau 2 : Genre ; 3 : Préjugé ; 4 : Genre + Préjugé ; 5 : Genre + (Physique, Mental ou Spécial) ; 6 : Genre + "
  +"Préjugé + (Physique, Mental ou Spécial). Titre : 30 caractères au plus ; texte : 300 caractères au plus ; l'image (carrée) "
  +"est reprise parmi celles du jeu. Les niveaux 7 à 10 reprendront un texte du niveau 6 avec une phrase par tag de plus (à "
  +"venir). Lignes créées par scripts/guard-contract-texts.js ; textes : Chatty. Doc 11 (Cercle des Fines Lames).";

function build(tags,previous=[]){
  const kept=new Map(previous.map(r=>[r.code,r]));
  const rows=combos(tags).map(r=>({...r,titre:kept.get(r.code)?.titre||"",texte:kept.get(r.code)?.texte||""}));
  return {schema_version:1,name:"guard-contract-texts",description:DESCRIPTION,columns:COLUMNS,row_count:rows.length,rows};
}

if(require.main===module){
  const tags=JSON.parse(fs.readFileSync(path.join(ROOT,"data","reference","requirement-tags.json"),"utf8")).rows;
  const previous=fs.existsSync(FILE)?JSON.parse(fs.readFileSync(FILE,"utf8")).rows:[];
  const data=build(tags,previous);
  const lost=previous.filter(r=>(r.titre||r.texte)&&!data.rows.some(x=>x.code===r.code));
  if(lost.length) throw new Error("Des textes écrits n'ont plus de ligne : "+lost.map(r=>r.code).join(", "));
  fs.writeFileSync(FILE,JSON.stringify(data,null,2)+"\n");
  console.log(data.row_count+" lignes ("+data.rows.filter(r=>r.texte).length+" textes écrits) : "+path.relative(ROOT,FILE));
}

module.exports={combos,build,slug,COLUMNS};
