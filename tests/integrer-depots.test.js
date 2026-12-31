"use strict";

// L'intégration automatique des dépôts de la Design Lab (Idan, 2026-12-21 : « Ça peut pas se retraiter de manière
// auto ? Y'a besoin que tu regardes à chaque fois ? ») : scripts/integrer-depots.js (les dépôts en attente, où ranger
// leur master, les vérifications), scripts/build-tavern.js (les images intégrées passent devant celles de Hostinger),
// scripts/build-equipment.js (transparence des objets, --only).
const assert=require("node:assert/strict");
const fs=require("node:fs");
const os=require("node:os");
const path=require("node:path");
const {enAttente,depotsPng,destination,verifier,SEUILS,PNG_API}=require("../scripts/integrer-depots.js");
const Tavern=require("../scripts/build-tavern.js");
const Equipment=require("../scripts/build-equipment.js");

const ROOT=path.resolve(__dirname,"..");
const read=f=>fs.readFileSync(path.join(ROOT,f),"utf8");

// 1. Les dépôts en attente : pas au registre ; d'un « remplacer » sur la même image, le plus récent (l'index est trié du
// plus récent au plus ancien).
{
  const depots=[{id:"c",type:"remplacer",cible:"x"},{id:"b",type:"remplacer",cible:"x"},{id:"a",type:"variante",cible:"x"},
    {id:"z",type:"variante",cible:"y"}];
  const {aTraiter,remplaces}=enAttente(depots,{rows:[{id:"z"}]});
  assert.deepEqual(aTraiter.map(d=>d.id),["c","a"]);
  assert.deepEqual(remplaces.map(d=>d.id),["b"]);
}

// Un nom accentué écrit en Latin-1 chez Hostinger (2026-12-23).
{
  const {urlLatin1}=require("../scripts/integrer-depots.js");
  assert.equal(urlLatin1("media/Equipements_PNG/Amulettes/Amulette_de_volonté_T1_a055fdc2.png"),
    "media/Equipements_PNG/Amulettes/Amulette_de_volont%E9_T1_a055fdc2.png");
  assert.equal(urlLatin1("Culottes/Slip_d'Affinité_T1.png"),"Culottes/Slip_d'Affinit%E9_T1.png");
}
// 2. Où ranger le master.
{
  const objet=destination({id:"20261221-214219-520f3c",famille:"objets",type:"remplacer",fichier:"media/depots/x/casque.png",
    cible:"assets/equipment-large/casques/casque-de-constitution-1.webp"});
  assert.equal(objet.master,path.join("assets-src","Equipements","Casques","Casque_de_constitution_T1.png"));
  assert.equal(objet.only,"Casques/Casque_de_constitution_T1.png");
  const fam=Equipment.families.find(f=>f.dir==="Casques");
  assert.equal(Equipment.masterOut(fam,"Casque_de_constitution_T1.png"),"casques/casque-de-constitution-1");
  // Le code que le dépôt sur Hostinger ajoute au nom (2026-12-23).
  const amulettes=Equipment.families.find(f=>f.dir==="Amulettes");
  assert.equal(Equipment.masterOut(amulettes,"Amulette_de_chance_T1_2ca29a1f.png"),"amulettes/amulette-de-chance-1");
  assert.equal(Equipment.masterOut(fam,"Casque_de_constitution_T1_20261024132611.jpg"),"casques/casque-de-constitution-1");
  // La taverne : un calque remplacé, une variante d'un calque, une variante remplacée.
  const t=(cible,type,fichier="media/depots/x/f.png")=>destination({id:"20261221-213324-a9697c",famille:"taverne",type,cible,fichier});
  assert.equal(t("assets/taverne/table1.webp","remplacer").master,path.join("assets-src","Taverne","Table_1.png"));
  assert.equal(t("assets/taverne/table1.webp","variante").master,path.join("assets-src","Taverne","Alternate table 1","depot-a9697c.png"));
  assert.equal(t("assets/taverne/taverniers/smiling-conf.webp","remplacer").master,path.join("assets-src","Taverne","Alternate tavernier","smiling-conf.png"));
  assert.equal(t("assets/taverne/table1/orcs-table.webp","variante").cle,"depot-a9697c");
  assert.match(t("assets/taverne/trappe.webp","variante").erreur,/n'a pas de variantes/);
  // Les noms rangés suivent les motifs de build-tavern.js.
  for(const L of Tavern.LAYERS) assert.ok(L.match.test(path.basename(t(`assets/taverne/${L.key}.webp`,"remplacer").master)),L.key);
  assert.equal(Tavern.variantKey("depot-a9697c.png"),"depot-a9697c");
  // Pas encore automatique : une autre famille, un rôle.
  assert.match(destination({id:"x",famille:"pictos",type:"remplacer",cible:"assets/pictos/a.webp",fichier:"f.png"}).erreur,/pas encore automatique/);
  assert.match(destination({id:"x",famille:"objets",type:"reutiliser",cible:"assets/x.webp"}).erreur,/pas encore automatique/);
}

// 3. Les vérifications.
{
  const objet={famille:"objets",type:"remplacer"},dest={famille:"objets"};
  const bon={w:1600,h:1600,transparent:true,fondUni:true,cadre:[0.2,0.1,0.6,0.8],poussieres:3};
  const jeu={w:512,h:512,cadre:[0.2,0.1,0.61,0.8]};
  let v=verifier(objet,dest,bon,jeu,null);
  assert.equal(v.bloque,false);
  assert.ok(v.notes.some(n=>/Même cadrage/.test(n.texte)));
  assert.ok(!v.notes.some(n=>/poussière/.test(n.texte)),"sur un objet, les étincelles sont gardées : rien à signaler");
  assert.equal(verifier(objet,dest,{...bon,h:1200},jeu,null).bloque,true,"pas carrée");
  assert.equal(verifier(objet,dest,{...bon,w:400,h:400},jeu,null).bloque,true,"trop petite");
  // Plus de recherche de liseré vert (Idan, 2026-12-25 : « je passe pas par un fond vert ») : un objet vert passe.
  assert.equal(verifier(objet,dest,{...bon,vert:0.5},jeu,null).bloque,false,"un objet vert passe");
  assert.ok(!v.notes.some(n=>/liseré/i.test(n.texte)),"aucune note de liseré");
  assert.equal(SEUILS.vert,undefined);
  assert.equal(verifier(objet,dest,{...bon,cadre:[0.05,0.05,0.9,0.9]},jeu,null).bloque,true,"cadrage différent");
  assert.equal(verifier(objet,dest,{...bon,transparent:false,fondUni:false},jeu,null).bloque,true,"ni transparente ni fond uni");
  assert.equal(verifier(objet,dest,null,jeu,null).bloque,true,"illisible");
  // La taverne se compare à la scène (images.json, repere), pas au calque recadré du jeu.
  const tav={famille:"taverne",type:"variante"},tdest={famille:"taverne",calque:"table1",cle:"depot-a"};
  const scene={w:1600,h:900,transparent:true,fondUni:true,cadre:[0.03,0.27,0.5,0.6],poussieres:2};
  v=verifier(tav,tdest,scene,{w:495,h:333,cadre:[0,0,1,1]},[1376,768]);
  assert.equal(v.bloque,false);
  assert.ok(v.notes.some(n=>/largeur et aux pieds de la table/.test(n.texte)));
  assert.ok(v.notes.some(n=>/2 poussières presque invisibles : sans effet/.test(n.texte)));
  assert.equal(verifier(tav,tdest,{...scene,w:1600,h:1600},null,[1376,768]).bloque,true,"pas au format de la scène");
}

// 4. La taverne : les images intégrées passent devant celles de Hostinger ; une variante du même nom est remplacée.
{
  const from=fs.mkdtempSync(path.join(os.tmpdir(),"from-")),overlay=fs.mkdtempSync(path.join(os.tmpdir(),"overlay-"));
  fs.mkdirSync(path.join(from,"Alternate tavernier"));
  fs.writeFileSync(path.join(from,"Alternate tavernier","Dwarf_tavern_keeper_smiling_conf_9a3b22fa.jpg"),"ancien");
  fs.writeFileSync(path.join(from,"Alternate tavernier","Dwarf_tavern_keeper_laughing_12345678.jpg"),"autre");
  fs.mkdirSync(path.join(overlay,"Alternate tavernier"));fs.mkdirSync(path.join(overlay,"Alternate table 1"));
  fs.writeFileSync(path.join(overlay,"Alternate tavernier","smiling-conf.png"),"nouveau");
  fs.writeFileSync(path.join(overlay,"Alternate table 1","depot-a9697c.png"),"table");
  fs.writeFileSync(path.join(overlay,"Table_1.png"),"calque");
  const copies=Tavern.applyOverlay(from,overlay);
  assert.deepEqual(fs.readdirSync(path.join(from,"Alternate tavernier")).sort(),["Dwarf_tavern_keeper_laughing_12345678.jpg","smiling-conf.png"]);
  assert.ok(fs.existsSync(path.join(from,"Alternate table 1","depot-a9697c.png")));
  assert.equal(copies.size,3);
  assert.equal(Tavern.sameBox([0,255,495,333],[2,250,500,340]),true);
  assert.equal(Tavern.sameBox([47,209,773,501],[0,255,495,333]),false,"1,6 fois trop grande : ramenée");
  const src=read("scripts/build-tavern.js");
  assert.match(src,/const screen=clear>border\*0\.9\?null:keyPixels\(d,w,h,key\);/,"déjà détourée : rien à retirer");
  assert.match(src,/gardée telle quelle \(sa source n'est plus là\)/);
}

// 5. Les deux tailles conservent la transparence. --only ne convertit que les masters intégrés.
{
  const src=read("scripts/build-equipment.js");
  const appels=[];
  Equipment.convertirObjet("Arc_T2.png","petit.webp","grand.webp",args=>appels.push(args));
  assert.deepEqual(appels,[
    ["Arc_T2.png","-resize","256x256","-quality","82","petit.webp"],
    ["Arc_T2.png","-resize","512x512","-quality","80","grand.webp"]
  ]);
  // Sur les postes avec ImageMagick, vérifier aussi les pixels des WebP produits.
  const {spawnSync,execFileSync}=require("node:child_process");
  if(spawnSync("convert",["-version"],{encoding:"utf8"}).stdout?.includes("ImageMagick")){
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),"equipement-"));
    try{
      const png=path.join(dir,"Arc_T2.png"),sorties=[256,512].map(n=>path.join(dir,n+".webp"));
      execFileSync("convert",["-size","64x64","xc:none","-fill","red","-draw","rectangle 16,16 48,48",png]);
      Equipment.convertirObjet(png,...sorties);
      for(const [i,image] of sorties.entries()){
        const format="%wx%h %[fx:p{0,0}.a] %[fx:p{w/2,h/2}.a]";
        assert.equal(execFileSync("convert",[image,"-format",format,"info:"],{encoding:"utf8"}),["256x256 0 1","512x512 0 1"][i]);
      }
    } finally { fs.rmSync(dir,{recursive:true,force:true}); }
  }
  assert.match(src,/const wanted=rel=>!ONLY\|\|ONLY\.has\(rel\);/);
  assert.match(src,/if\(require\.main===module\) main\(\);/);
}

// 6. Le registre, la doc, le dépôt de plusieurs variantes.
{
  const reg=JSON.parse(read("assets-src/depots-integres.json"));
  assert.equal(reg.row_count,reg.rows.length);
  for(const r of reg.rows) assert.ok(r.id&&["integre","ecarte","remplace"].includes(r.statut),r.id);
  for(const r of reg.rows.filter(r=>r.statut==="integre"&&r.master)) assert.ok(fs.existsSync(path.join(ROOT,r.master)),r.master);
  assert.match(read("docs/DEPLOYMENT.md"),/## Dépôts de la Design Lab : intégration automatique \(Idan, 2026-12-21\)/);
  assert.match(read("assets-src/README.md"),/\| `Taverne\/` \|/);
  // Après une intégration, le catalogue des images compte les fichiers de la famille et les variantes de la taverne.
  const taverne=JSON.parse(read("data/reference/images.json")).rows.find(r=>r.cle==="taverne");
  const V=require("../prototype-web/tavern-layers.js").TAVERN_VARIANTS;
  assert.ok(taverne.alternates.includes(`tavernier (${V.tavernier.length} versions), table 1 (${V.table1.length}), table 2 (${V.table2.length})`));
  assert.match(read("scripts/integrer-depots.js"),/fiche\.avant=fs\.existsSync\(jeuFichier\)\?\(fs\.copyFileSync\(jeuFichier,avant\),avant\):null;/);
}

// 7. Les PNG d'équipement déposés par FTP (media/Equipements_PNG/, Idan, 2026-12-22 : « Comment je fais pour remplacer
// rapidement tous les JPEG d'équipement par des PNG ? ») : chacun remplace l'objet que son nom désigne.
{
  const liste={base:"media/Equipements_PNG",files:[
    {path:"Armes/Hache_guerre_2.png",octets:10,date:"2026-12-22T18:00:00Z"},
    {path:"Cape d esquive T3.png",octets:11,date:"2026-12-22T18:01:00Z"},
    {path:"Truc_9.png",octets:12,date:"2026-12-22T18:02:00Z"},
    {path:"Weapons & Shields_part_1/Grande_epee_3_2a2019c0.png",octets:13,date:"2026-12-30T21:07:57Z"}]};
  const [hache,cape,truc,grande]=depotsPng(liste);
  assert.deepEqual([hache.type,hache.famille,hache.cible,hache.fichier],
    ["remplacer","objets","assets/equipment-large/armes/hache-de-guerre-2.webp","media/Equipements_PNG/Armes/Hache_guerre_2.png"]);
  assert.equal(cape.cible,"assets/equipment-large/capes/cape-d-esquive-3.webp","en vrac, sans sous-dossier");
  assert.match(truc.erreur,/Nom ou tier non reconnu/);
  assert.match(destination(truc).erreur,/Nom ou tier non reconnu/);
  // Un autre nom d'Idan (2026-12-30 : « Grande_epee », les dessins de l'Épée à deux mains ; build-equipment.js, ALIASES).
  assert.equal(grande.cible,"assets/equipment-large/armes/epee-a-deux-mains-3.webp");
  // Le master garde le nom de l'ancien, en PNG ; l'ancien master part (un JPEG, ou le PNG d'un lot précédent).
  const dest=destination(hache);
  assert.match(dest.master,/^assets-src\/Equipements\/Armes\/Hache_guerre_2(_\d+)?\.png$/);
  assert.ok(dest.supprimer.length&&dest.supprimer.every(f=>/\/Hache_guerre_2[^/]*\.(jpe?g|png)$/.test(f)));
  // Un PNG qui change (taille ou date) est repris ; deux noms inconnus ne se remplacent pas l'un l'autre.
  const change=depotsPng({files:[{...liste.files[0],octets:99}]})[0];
  assert.notEqual(change.id,hache.id);
  assert.equal(depotsPng(liste)[0].id,hache.id);
  const {aTraiter}=enAttente([truc,{...truc,id:"png-autre",png:"Machin_1.png"}],{rows:[]});
  assert.equal(aTraiter.length,2);
  // Le dossier sur Hostinger : la liste (api/equipements-png.php), le LISEZ-MOI que la mise en ligne y pose.
  assert.equal(PNG_API,"https://bloodandwages.idanwizen.com/api/equipements-png.php");
  assert.match(read("prototype-web/api/equipements-png.php"),/avatar_find_dir\(\$site, \['media', 'equipements_png'\]\)/);
  assert.match(read("scripts/build-site.sh"),/node scripts\/build-equipment-png-folder\.js "\$OUT"/);
  const lisez=require("../scripts/build-equipment-png-folder.js").lisezMoi();
  assert.match(lisez,/regarde les PNG/);
  assert.match(lisez,/- Casques\/Casque_de_constitution_T1\.png/);
  for(const l of lisez.split("\n").filter(l=>/^- \w+\//.test(l)))
    assert.doesNotMatch(l,/_\d{8,}\.png|[éèàù']/,"exemples sans horodatage, accent ni apostrophe : "+l);
  // Le rapport : ceux à voir d'abord, en pages de 30.
  assert.match(read("scripts/integrer-depots.js"),/const PAGE=30,pages=/);
}

console.log("Dépôts de la Design Lab et PNG d'équipement : en attente, rangement, vérifications, taverne et objets — OK");

// Idan accepte un dépôt malgré une alerte (2026-12-23) : --accepter <id>…, noté au registre.
{
  const src=require("node:fs").readFileSync(require("node:path").join(__dirname,"..","scripts","integrer-depots.js"),"utf8");
  assert.match(src,/--accepter <id>/);
  assert.match(src,/accepte\.has\(d\.id\)&&m/);
  assert.match(src,/\.\.\.\(f\.accepte\?\{accepte:true\}:\{\}\)/);
  const reg=JSON.parse(require("node:fs").readFileSync(require("node:path").join(__dirname,"..","assets-src","depots-integres.json"),"utf8"));
  // Les trois PNG verts du 2026-12-23, puis sept bagues vertes du 2026-12-25 (leur lueur, pas un liseré).
  const acceptes=reg.rows.filter(r=>r.accepte);
  assert.equal(acceptes.filter(r=>!/\/bagues\//.test(r.cible)).length,3,"les trois PNG verts du 2026-12-23");
  assert.deepEqual(acceptes.filter(r=>/\/bagues\//.test(r.cible)).map(r=>r.cible.match(/bagues\/(.*)\.webp/)[1]).sort(),
    ["bague-de-la-chance-2","bague-de-la-chance-3","bague-de-la-chance-4","bague-de-la-transmutation-3","bague-de-la-transmutation-4",
      "bague-du-soigneur-3","bague-du-soigneur-4"],"les sept bagues vertes du 2026-12-25");
}
