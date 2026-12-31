"use strict";
// Les textes des contrats de garde du corps (Idan, 2026-12-30 : « Faisons déjà les 1268. Tu lui fais le tableau et tout
// pour qu'il puisse les remplir ») : une ligne par combinaison de tags des niveaux qui ont leur propre texte (1 à 6),
// plus les variantes écrites (« un systeme de description alternatives »), et une phrase par tag physique, mental ou
// spécial pour les niveaux 7 à 10 (« ajouts de phrases pour les niveau 7+ »).
// Les combinaisons viennent des règles du jeu (game-core/guard-contracts.js, combosOf), d'après requirement-tags.json et
// guard-contract-levels.json.
//
// node scripts/guard-contract-texts.js : (re)crée data/reference/guard-contract-texts.json et guard-contract-phrases.json
// en gardant les titres, textes, images, variantes et phrases déjà écrits (les variantes renumérotées 1, 2, 3…) ; à
// relancer si les tags ou les niveaux changent.
const fs=require("fs");
const path=require("path");
const {createGuardContractRules}=require("../game-core/guard-contracts.js");

const ROOT=path.join(__dirname,"..");
const REF=path.join(ROOT,"data","reference");
const FILE=path.join(REF,"guard-contract-texts.json");
const PHRASES_FILE=path.join(REF,"guard-contract-phrases.json");
const read=f=>JSON.parse(fs.readFileSync(path.join(REF,f),"utf8"));

const COLUMNS=[
  {key:"code",source:"g<niveau>-<tags> : la combinaison (ne pas la changer) ; g1 au niveau 1, sans tag"},
  {key:"variante",source:"1, puis 2, 3… : une ligne de plus, juste après la précédente, pour un autre texte de la même combinaison"},
  {key:"niveau",source:"Le niveau du contrat (1 à 6)"},
  {key:"genre",source:"Le tag de genre (requirement-tags.json, famille Genre), ou vide"},
  {key:"prejuge",source:"Le tag de préjugé (familles Peuple, Origine, Sang, Alignement), ou vide"},
  {key:"tag",source:"Le tag physique, mental ou spécial (familles Physique, Mental, Spécial), ou vide"},
  {key:"titre",source:"Le titre de l'offre : 30 caractères au plus (Chatty)"},
  {key:"texte",source:"Le texte de l'offre, court et drôle, qui justifie les tags sans les nommer : 300 caractères au plus (Chatty)"},
  {key:"image",source:"Chemin de l’illustration carrée de la variante (media/gardes/gdc-NNNN.webp sur Hostinger ou assets/…/nom.webp dans le jeu). Vide en attendant."}
];
const PHRASE_COLUMNS=[
  {key:"tag",source:"Le tag physique, mental ou spécial (requirement-tags.json)"},
  {key:"variante",source:"1, puis 2, 3… : une ligne de plus, juste après la précédente, pour une autre phrase du même tag"},
  {key:"phrase",source:"La phrase ajoutée au texte du niveau 6 quand le contrat a ce tag en plus : 60 caractères au plus (Chatty)"}
];
const DESCRIPTION="Les textes des offres de garde du corps (Idan, 2026-12-30 : « L'image d'illustration en carré le texte à côté. "
  +"Je pense quelque chose de court et un petit texte drôle qui \"justifie\" les tags (qu'on ne verra pas) » ; « 30 / 300 / 1:1 "
  +"ça me semble parfait » ; « Faisons déjà les 1268 ») : une ligne par combinaison de tags des niveaux 1 à 6 (requirement-"
  +"tags.json, guard-contract-levels.json) ; niveau 1 : aucun tag ; 2 : Genre ; 3 : Préjugé ; 4 : Genre + Préjugé ; 5 : Genre "
  +"+ (Physique, Mental ou Spécial) ; 6 : Genre + Préjugé + (Physique, Mental ou Spécial). Des variantes (« un systeme de "
  +"description alternatives ») : d'autres lignes de la même combinaison, variante 2, 3…, juste après ; le jeu en tire une "
  +"au hasard parmi celles qui sont écrites. Titre : 30 caractères au plus ; texte : 300 "
  +"caractères au plus. Plusieurs offres peuvent partager une illustration carrée. Les niveaux 7 à 10 reprennent le texte et l’image du niveau 6 "
  +"avec une phrase par tag de plus (guard-contract-phrases.json). Lignes créées par scripts/guard-contract-texts.js ; "
  +"textes : Chatty. Doc 11 (Cercle des Fines Lames).";
const PHRASE_DESCRIPTION="Les phrases des offres de garde du corps des niveaux 7 à 10 (Idan, 2026-12-30 : « Les 1 268 "
  +"combinaisons + ajouts de phrases pour les niveau 7+ ? » ; « Ok ») : le texte du niveau 6 (genre, préjugé et premier "
  +"autre tag), puis la phrase de chaque autre tag du contrat, dans l'ordre ; 60 caractères au plus chacune. Des variantes "
  +"(« on peut faire des variantes ? ») : d'autres lignes du même tag, variante 2, 3…, juste après ; le jeu en tire une au "
  +"hasard parmi celles qui sont écrites. Lignes créées "
  +"par scripts/guard-contract-texts.js ; phrases : Chatty. Doc 11 (Cercle des Fines Lames).";

function rulesFor(reference){ return createGuardContractRules({reference}); }

// Les lignes des textes : chaque combinaison des niveaux « propre », ses tags rangés par groupe, puis ses variantes déjà
// là (une ligne sans variante est la première).
function build(reference,previous=[]){
  const rules=rulesFor(reference),kept=new Map();
  for(const r of previous) kept.set(r.code,[...(kept.get(r.code)||[]),r]);
  const tags=new Map((reference.requirementTags?.rows||[]).map(r=>[r.tag,r]));
  const levels=(reference.guardContractLevels?.rows||[]).filter(r=>r.texte==="propre").map(r=>Number(r.niveau));
  const rows=levels.flatMap(niveau=>rules.combosOf(niveau).flatMap(combo=>{
    const of=group=>combo.find(t=>rules.groupOf(tags.get(t))===group)||"";
    const genre=of("Genre"),prejuge=of("Préjugé"),tag=combo.find(t=>["Physique","Mental","Spécial"].includes(rules.groupOf(tags.get(t))))||"";
    const code=rules.textCode(niveau,[genre,prejuge,tag]);
    const olds=(kept.get(code)||[]).slice().sort((a,b)=>(Number(a.variante)||1)-(Number(b.variante)||1));
    return (olds.length?olds:[{}]).map((old,i)=>({code,variante:i+1,niveau,genre,prejuge,tag,
      titre:old.titre||"",texte:old.texte||"",image:old.image||""}));
  }));
  return {schema_version:1,name:"guard-contract-texts",description:DESCRIPTION,columns:COLUMNS,row_count:rows.length,rows};
}
// Les phrases : une par tag physique, mental ou spécial, puis ses variantes déjà là (une ligne sans variante est la première).
function buildPhrases(reference,previous=[]){
  const rules=rulesFor(reference),kept=new Map();
  for(const r of previous) kept.set(r.tag,[...(kept.get(r.tag)||[]),r]);
  const rows=(reference.requirementTags?.rows||[]).filter(r=>["Physique","Mental","Spécial"].includes(rules.groupOf(r)))
    .flatMap(r=>{
      const olds=(kept.get(r.tag)||[]).slice().sort((a,b)=>(Number(a.variante)||1)-(Number(b.variante)||1));
      return (olds.length?olds:[{}]).map((old,i)=>({tag:r.tag,variante:i+1,phrase:old.phrase||""}));
    });
  return {schema_version:1,name:"guard-contract-phrases",description:PHRASE_DESCRIPTION,columns:PHRASE_COLUMNS,row_count:rows.length,rows};
}

if(require.main===module){
  const reference={requirementTags:read("requirement-tags.json"),guardContractLevels:read("guard-contract-levels.json"),
    formulaConstants:read("formula-constants.json")};
  const previous=fs.existsSync(FILE)?JSON.parse(fs.readFileSync(FILE,"utf8")).rows:[];
  const previousPhrases=fs.existsSync(PHRASES_FILE)?JSON.parse(fs.readFileSync(PHRASES_FILE,"utf8")).rows:[];
  const data=build(reference,previous),phrases=buildPhrases(reference,previousPhrases);
  const lost=previous.filter(r=>(r.titre||r.texte)&&!data.rows.some(x=>x.code===r.code));
  const lostPhrases=previousPhrases.filter(r=>r.phrase&&!phrases.rows.some(x=>x.tag===r.tag));
  if(lost.length||lostPhrases.length) throw new Error("Des textes écrits n'ont plus de ligne : "+[...lost.map(r=>r.code),...lostPhrases.map(r=>r.tag)].join(", "));
  fs.writeFileSync(FILE,JSON.stringify(data,null,2)+"\n");
  fs.writeFileSync(PHRASES_FILE,JSON.stringify(phrases,null,2)+"\n");
  console.log(data.row_count+" textes ("+data.rows.filter(r=>r.texte).length+" écrits), "+phrases.row_count+" phrases ("
    +phrases.rows.filter(r=>r.phrase).length+" écrites)");
}

module.exports={build,buildPhrases,COLUMNS,PHRASE_COLUMNS};
