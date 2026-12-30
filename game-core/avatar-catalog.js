"use strict";

// Catalogue des avatars à partir des images d'Idan et de leurs mots-clés Bridge.
// Utilisé par le jeu (index lu sur Hostinger : api/avatars.php) et par scripts/build-avatars.js.
//
// - Un avatar = un plein pied (image haute) + un portrait (image carrée) portant le même peuple et le
//   même numéro dans le nom : « Ogre_12_….jpg » et « Ogre_12_Square_….jpg », ou sans tiret bas,
//   « Halfling001.jpg » et « Halfling001_square.jpg ». Le portrait est reconnu à sa forme carrée, pas à son nom.
// - Les mots-clés des deux images s'additionnent : taguer le plein pied suffit.
// - Chaque mot-clé est rangé dans sa famille (peuple, sexe, culture, origine, alignement, ascendance,
//   profil, magie, arme) d'après les référentiels ; un mot-clé inconnu est signalé.
// - « Ascendance only » (Idan, 2026-10-25) : l'avatar ne va qu'aux mercenaires de son ascendance (un humain aux écailles
//   de dragon). Sans ce tag, une ascendance taguée est généraliste : l'avatar va aussi aux mercenaires sans ascendance
//   (un gobelin à sang d'orc ou un gobelin très baraqué, « c'est compliqué à différencier »).
// - L'identifiant (« ogre-012 ») ne dépend que du peuple et du numéro : retaguer ou renommer une image
//   ne change pas l'avatar des parties sauvegardées.
(function(root,factory){
  // Les armes : le bouclier (martial.js).
  const martial=typeof module!=="undefined"&&module.exports?require("./martial.js"):root.MercenairesMartial;
  const api=factory(martial);
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.MercenairesAvatarCatalog=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(Martial){
  // Les tirages au hasard (random.js).
  const Random=globalThis.MercenairesRandom||require("./random.js");
  const PROFILES={"Corps à corps":"melee","Distance":"ranged","Magie":"magic"};
  const SEXES={femme:["F","Femme","Femelle"],homme:["M","H","Homme","Masculin","Mâle"]};
  const TAG_FAMILIES=["culture","origin","alignment","ascendance","profile","magic","weapon"];
  const ASCENDANCE_ONLY=["Ascendance only","Ascendance seule","Ascendance exclusive","Ascendance uniquement","Uniquement ascendance"];

  function norm(value){
    return String(value??"").normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[’‘`´]/g,"'")
      .toLowerCase().replace(/\s+/g," ").trim();
  }
  const slug=value=>norm(value).replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");
  const rowsOf=table=>Array.isArray(table?.rows)?table.rows:[];

  // Vocabulaire : famille → valeurs de référence (référentiels de data/reference/).
  function vocabulary(reference){
    const weapons=rowsOf(reference.weapons);
    const weaponCategories=[...new Set(weapons.map(w=>String(w.domaine||"").split(",")[0].trim()).filter(Boolean))].sort();
    return {
      people:rowsOf(reference.peoples).map(r=>r.nom),
      culture:rowsOf(reference.cultures).map(r=>r.nom),
      origin:rowsOf(reference.socialOrigins).map(r=>r.nom),
      alignment:rowsOf(reference.alignments).map(r=>r.nom),
      ascendance:rowsOf(reference.ancestries).map(r=>r.nom),
      profile:Object.keys(PROFILES),
      magic:rowsOf(reference.skills).filter(r=>r.domaine==="Magie").map(r=>r.nom),
      weaponCategories,
      weapon:[...weaponCategories,...weapons.map(w=>w.nom)],
      weaponsByCategory:Object.fromEntries(weaponCategories.map(c=>[c,weapons.filter(w=>String(w.domaine).startsWith(c+",")).map(w=>w.nom)])),
      // Noms changés (renamed-names.json) : un avatar tagué sous l'ancien nom reste reconnu sous le nouveau.
      renamed:rowsOf(reference.renamedNames)
    };
  }

  // Mot-clé → {family, value}. Accepte « Famille|Valeur » (mots-clés hiérarchiques) et les pluriels simples.
  function classifier(vocab){
    const index=new Map();
    const add=(family,label,value=label)=>index.set(norm(label),{family,value});
    for(const family of ["people","culture","origin","alignment","ascendance","magic","weapon"]) for(const v of vocab[family]) add(family,v);
    for(const row of vocab.renamed||[]){
      const family={culture:"culture",arme:"weapon"}[row.famille];
      if(family) add(family,row.ancien,row.nouveau);
    }
    for(const [label,code] of Object.entries(PROFILES)) add("profile",label,code);
    for(const [sex,labels] of Object.entries(SEXES)) for(const l of labels) add("sex",l,sex);
    for(const l of ASCENDANCE_ONLY) add("ascendanceOnly",l,true);
    const singular=k=>k.split(/([ -])/).map(w=>w.length>3?w.replace(/[sx]$/,""):w).join("");
    return keyword=>{
      const k=norm(String(keyword).split("|").pop());
      return index.get(k)||index.get(singular(k))||null;
    };
  }

  // files : [{path:"Ogres/Ogre_12_….jpg", w, h, keywords:[…]}], chemins relatifs au dossier des avatars.
  // Renvoie les avatars complets (plein pied + portrait), avec leurs fichiers sources, et les remarques.
  function groupAvatarFiles(files,reference){
    const classify=classifier(vocabulary(reference));
    const groups=new Map(), warnings=[];
    const sorted=[...(files||[])].filter(f=>f&&f.path).sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
    for(const file of sorted){
      const parts=file.path.split("/");
      const name=parts[parts.length-1];
      // « Peuple_12… » ou « Peuple012… » (dépôt Hostinger du 2026-10-21 : Halflings et Reptiliens).
      const match=name.match(/^(.+?)_?(\d+)(?:_|\.|$)/);
      if(!match){ warnings.push(`${file.path} : nom sans « Peuple_Numéro », ignoré`); continue; }
      const folder=parts.length>1?parts[0]:"";
      const fromName=classify(match[1]), fromFolder=folder?classify(folder):null;
      const people=fromName?.family==="people"?fromName.value:fromFolder?.family==="people"?fromFolder.value:null;
      if(!people){ warnings.push(`${file.path} : peuple inconnu (« ${match[1]} »), ignoré`); continue; }
      const id=`${slug(people)}-${String(Number(match[2])).padStart(3,"0")}`;
      const w=Number(file.w)||0, h=Number(file.h)||0;
      const kind=w>0&&Math.abs(w-h)<=w*0.05?"portrait":"full";
      const g=groups.get(id)||{id,people,files:{},keywords:new Set()};
      if(g.files[kind]) warnings.push(`${id} : deux images « ${kind} » (${g.files[kind].path}, ${file.path})`);
      g.files[kind]=file;
      for(const k of file.keywords||[]) if(String(k).trim()) g.keywords.add(String(k).trim());
      groups.set(id,g);
    }

    const avatars=[];
    for(const g of [...groups.values()].sort((a,b)=>a.id.localeCompare(b.id))){
      if(!g.files.full||!g.files.portrait){ warnings.push(`${g.id} : il manque le ${g.files.full?"portrait":"plein pied"}, ignoré`); continue; }
      const tags=Object.fromEntries(TAG_FAMILIES.map(f=>[f,[]]));
      let sex=null,ascendanceOnly=false,sexConflict=false;
      for(const k of g.keywords){
        const c=classify(k);
        if(!c){ warnings.push(`${g.id} : mot-clé inconnu « ${k} »`); continue; }
        if(c.family==="people"){ if(c.value!==g.people) warnings.push(`${g.id} : tag peuple « ${k} » ≠ ${g.people}`); continue; }
        if(c.family==="sex"){ if(sex&&sex!==c.value) sexConflict=true; sex=c.value; continue; }
        if(c.family==="ascendanceOnly"){ ascendanceOnly=true; continue; }
        if(!tags[c.family].includes(c.value)) tags[c.family].push(c.value);
      }
      // Deux sexes : une seule remarque, qui dit dans quelle image chercher (Idan, 2026-11-03).
      if(sexConflict){
        const short={femme:"F",homme:"M"};
        const of=kind=>[...new Set((g.files[kind]?.keywords||[]).map(classify).filter(c=>c?.family==="sex").map(c=>short[c.value]))].join(", ")||"aucun";
        warnings.push(`${g.id} : deux sexes tagués (plein pied : ${of("full")} ; portrait : ${of("portrait")})`);
      }
      if(tags.magic.length&&!tags.profile.length) tags.profile.push("magic");
      if(ascendanceOnly&&!tags.ascendance.length){ warnings.push(`${g.id} : « Ascendance only » sans ascendance tagguée, ignoré`); ascendanceOnly=false; }
      for(const k of Object.keys(tags)) if(!tags[k].length) delete tags[k];
      avatars.push({id:g.id,people:g.people,sex,tags,...(ascendanceOnly?{ascendanceOnly:true}:{}),files:{full:g.files.full,portrait:g.files.portrait}});
    }
    return {avatars,warnings};
  }

  // Adresse web d'un fichier, chaque segment encodé (espaces, accents, #…).
  function fileUrl(baseUrl,path){
    return String(baseUrl).replace(/\/?$/,"/")+String(path).split("/").filter(Boolean).map(encodeURIComponent).join("/");
  }

  // Catalogue du jeu, au format de data/reference/avatars.json, depuis l'index de api/avatars.php.
  function buildAvatarCatalog(files,reference,{baseUrl="/media/avatars/"}={}){
    const {avatars,warnings}=groupAvatarFiles(files,reference);
    const rows=avatars.map(a=>({
      id:a.id,people:a.people,sex:a.sex,tags:a.tags,...(a.ascendanceOnly?{ascendanceOnly:true}:{}),
      full:fileUrl(baseUrl,a.files.full.path),
      portrait:fileUrl(baseUrl,a.files.portrait.path),
      source:a.files.full.path
    }));
    return {rows,warnings};
  }

  // Silhouettes d'équipement (Idan, 2026-10-21) : une image par peuple et par sexe, déposée sur Hostinger
  // dans media/Avatars_Equipements (index : api/silhouettes.php). Le peuple et le sexe se lisent dans le
  // nom du fichier, ses dossiers ou ses mots-clés Bridge (« Orc_Femme.jpg », « Homme-bete_H.jpg »…), ou
  // dans data/reference/equipment-silhouettes.json quand le nom ne les donne pas (images générées).
  // Renvoie une ligne par couple peuple + sexe, et les remarques (image ambiguë, doublon).
  function buildSilhouetteCatalog(files,reference,{baseUrl="/media/Avatars_Equipements/"}={}){
    const classify=classifier(vocabulary(reference));
    const known=new Map(rowsOf(reference.equipmentSilhouetteFiles).map(r=>[r.fichier,r]));
    const rows=[],warnings=[],seen=new Map();
    const sorted=[...(files||[])].filter(f=>f&&f.path).sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
    for(const file of sorted){
      const words=file.path.replace(/\.[a-z0-9]+$/i,"").split(/[\/_\s.-]+/).filter(Boolean);
      let people=null,sex=null;
      const found=c=>{
        if(c?.family==="people"&&!people) people=c.value;
        else if(c?.family==="sex"&&!sex) sex=c.value;
      };
      // Un peuple en deux mots (« Homme-bête ») passe avant le sexe « Homme ».
      for(let i=0;i<words.length;i++){
        const pair=i+1<words.length?classify(words[i]+"-"+words[i+1]):null;
        if(pair?.family==="people"){ found(pair); i++; continue; }
        found(classify(words[i]));
      }
      for(const k of file.keywords||[]) found(classify(k));
      const entry=known.get(file.path);
      if(entry){ people=classify(entry.peuple)?.family==="people"?entry.peuple:people; sex=classify(entry.sexe)?.family==="sex"?classify(entry.sexe).value:sex; }
      if(!people||!sex){ warnings.push(`${file.path} : ${people?"sexe":"peuple"} introuvable, ignorée`); continue; }
      const key=people+"|"+sex;
      if(seen.has(key)){ warnings.push(`${file.path} : ${people} ${sex} déjà fourni par ${seen.get(key)}, ignorée`); continue; }
      seen.set(key,file.path);
      rows.push({people,sex,url:fileUrl(baseUrl,file.path),source:file.path});
    }
    return {rows,warnings};
  }

  // Avatars des montures (Idan, 2026-12-22 : « comme les avatars de mercenaires, un dossier sur le FTP dans lequel le jeu
  // va piocher un truc dispo ») : déposés sur Hostinger dans media/Avatars_Montures (index : api/montures.php). Un avatar =
  // deux images du même type et du même numéro, nommées comme les mercenaires par Flow : « Destrier_12.jpg » (le 9:16) et
  // « Destrier_12_square.jpg » (le carré, reconnu à sa forme). Le type se lit dans le nom, ou dans un sous-dossier
  // (« Destriers/12.jpg ») : son nom ou son code dans mounts.json, accents, majuscules, tirets et pluriel indifférents
  // (« Papillon-telepathe_3 », « Pegases_1 »). L'identifiant (« destrier-012 ») ne dépend que du type et du numéro.
  // Renvoie une ligne par type de monture, au format de data/reference/mount-avatars.json, et les remarques.
  function buildMountAvatarCatalog(files,reference,{baseUrl="/media/Avatars_Montures/"}={}){
    const cle=value=>norm(value).split(/[^a-z0-9]+/).filter(Boolean).map(w=>w.length>3?w.replace(/[sx]$/,""):w).join("");
    const types=rowsOf(reference.mounts);
    const parCle=new Map();
    for(const t of types) for(const v of [t.nom,t.code,t.pluriel]) if(v) parCle.set(cle(v),t.code);
    const groups=new Map(),warnings=[];
    const sorted=[...(files||[])].filter(f=>f&&f.path).sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
    for(const file of sorted){
      const parts=file.path.split("/"),name=parts[parts.length-1];
      const match=name.match(/^(.*?)_?(\d+)(?:[_ .-]|$)/);
      if(!match){ warnings.push(`${file.path} : nom sans « Monture_Numéro », ignoré`); continue; }
      const code=parCle.get(cle(match[1]))||(parts.length>1?parCle.get(cle(parts[parts.length-2])):null);
      if(!code){ warnings.push(`${file.path} : type de monture inconnu (« ${match[1]||parts[parts.length-2]||""} »), ignoré`); continue; }
      const id=`${code}-${String(Number(match[2])).padStart(3,"0")}`;
      const w=Number(file.w)||0,h=Number(file.h)||0;
      const kind=w>0?(Math.abs(w-h)<=w*0.05?"carre":"portrait"):(/square/i.test(name)?"carre":"portrait");
      const g=groups.get(id)||{id,code,files:{}};
      if(g.files[kind]) warnings.push(`${id} : deux images « ${kind} » (${g.files[kind].path}, ${file.path})`);
      g.files[kind]=file;
      groups.set(id,g);
    }
    const avatars=new Map(types.map(t=>[t.code,[]]));
    for(const g of [...groups.values()].sort((a,b)=>a.id.localeCompare(b.id))){
      if(!g.files.carre||!g.files.portrait){ warnings.push(`${g.id} : il manque ${g.files.carre?"le 9:16":"le carré"}, ignoré`); continue; }
      avatars.get(g.code).push({id:g.id,carre:fileUrl(baseUrl,g.files.carre.path),portrait:fileUrl(baseUrl,g.files.portrait.path),
        source:g.files.portrait.path});
    }
    return {rows:types.map(t=>({code:t.code,avatars:avatars.get(t.code)})),warnings};
  }

  // Avatars des ennemis (Idan, 2026-12-25 : « J'ai fait des 9:16 et des carrés… On peut les intégrer comme les PNG
  // equipement ? » ; « On peut faire Gobelin_Lancier_T1 ») : déposés sur Hostinger dans media/Avatars_Ennemis (index :
  // api/ennemis.php). Un avatar = deux images de la même ligne et du même tier, le 9:16 et le carré (reconnu à sa forme) :
  // « Gobelin_Lancier_T1.jpg » et « Gobelin_Lancier_T1_square.jpg » ; un numéro après le tier en fait une variante
  // (« Gobelin_Lancier_T1_2.jpg »). La ligne se lit avec son peuple ou sa faction (enemy-archetypes.json), dans un ordre
  // ou l'autre, ou seule quand une seule faction l'a (« Troll_T4 ») ; accents, majuscules, tirets et pluriel indifférents ;
  // elle peut aussi se nommer par ses armes (« Gobelin_dagues_T1 » : l'Assassin).
  // Un nom qui vaut pour plusieurs factions (« Humain_Chef » : Voleurs, Culte des morts, Cour de sang) est ignoré et
  // signalé : la faction les départage (« Voleurs_Chef_T3 », « Culte_Chef_T3 », « Cour_Chef_T3 »).
  // Les chefs (Idan, 2026-12-25 : « Nom dans le fichier ») : le nom du chef après le tier, « Gobelin_Chef_T3_Garm.jpg »
  // ou « Gobelin_Chef_T3_Garm_le_Balafre.jpg » ; il se lit dans la liste des noms de chefs de sa faction
  // (one-shot-missions.json, noms.chefs de ses camps), le nom entier ou son premier mot, accents indifférents. Un nom
  // absent de la liste est gardé tel quel et signalé (à ajouter à la liste).
  // Renvoie une ligne par faction et ligne d'ennemi, {faction, ligne, avatars:[{id, tier, full, portrait, source, nom}]}
  // (full : le 9:16, portrait : le carré, comme l'avatar d'un mercenaire ; nom : celui du chef), et les remarques.
  function buildEnemyAvatarCatalog(files,reference,{baseUrl="/media/Avatars_Ennemis/"}={}){
    const cle=value=>norm(String(value??"").replace(/œ/gi,"oe").replace(/æ/gi,"ae")).split(/[^a-z0-9]+/).filter(Boolean)
      .map(w=>w.length>3?w.replace(/[sx]$/,""):w).join("");
    const lignes=new Map(),noms=enemyChiefNames(reference);
    for(const a of rowsOf(reference.enemyArchetypes)) if(a.faction&&a.ligne) lignes.set(a.faction+"|"+a.ligne,a);
    // Le nom d'un chef : celui de la liste de sa faction dont le nom entier, ou à défaut le premier mot, correspond.
    const nomDuChef=(faction,texte)=>{
      const liste=noms.get(faction)||[],k=cle(texte);
      return liste.find(n=>cle(n)===k)||(()=>{ const p=liste.filter(n=>cle(n.split(/\s+/)[0])===k); return p.length===1?p[0]:null; })();
    };
    const parCle=new Map();
    const ajoute=(k,line)=>{ if(k) parCle.set(k,(parCle.get(k)||new Set()).add(line)); };
    // La ligne se lit aussi par ses armes (Idan, 2026-12-25 : « Gobelin_dagues_T1 », « Orc_epee_bouclier_T1 ») : le premier
    // mot de chaque arme, « bouclier » pour un bouclier, l'attaque naturelle à défaut, sans doublon.
    const armes=new Map((rowsOf(reference.weapons)).map(w=>[w.nom,w]));
    const parArmes=a=>{
      const mots=(a.armes||[]).map(n=>Martial.isShield(armes.get(n))?"bouclier":String(n).split(/\s+/)[0]);
      if(!mots.length&&a.attaque?.nom) mots.push(String(a.attaque.nom).split(/\s+/)[0]);
      return cle([...new Set(mots)].join(" "));
    };
    const parLigne=new Map();
    for(const a of rowsOf(reference.enemyArchetypes)) if(a.faction&&a.ligne){
      const line=a.faction+"|"+a.ligne,set=parLigne.get(line)||new Set([cle(a.ligne)]);
      const arme=parArmes(a);
      if(arme) set.add(arme);
      parLigne.set(line,set);
    }
    for(const [line,a] of lignes) for(const l of parLigne.get(line)){
      for(const g of [a.peuple,a.faction,String(a.faction).split(/\s+/)[0]].filter(Boolean).map(cle)){ ajoute(g+l,line); ajoute(l+g,line); }
      ajoute(l,line);
    }
    const groups=new Map(),warnings=[];
    const sorted=[...(files||[])].filter(f=>f&&f.path).sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
    for(const file of sorted){
      const parts=file.path.split("/"),name=parts[parts.length-1].replace(/\.[a-z0-9]+$/i,"");
      const match=name.match(/^(.+?)[_ .-]+T([1-5])(?=$|[_ .-])(?:[_ .-]+(\d{1,3})(?=$|[_ .-]))?/i);
      if(!match){ warnings.push(`${file.path} : nom sans « Peuple_Ligne_T1 », ignoré`); continue; }
      // Le nom seul, ou précédé du sous-dossier (« Orcs/Archer_T2.jpg ») ; celui qui ne vaut que pour une ligne d'abord.
      const sets=[match[1],parts.length>1?parts[parts.length-2]+" "+match[1]:null].filter(Boolean).map(t=>parCle.get(cle(t)));
      const found=sets.find(x=>x?.size===1)||sets.find(Boolean);
      if(!found){ warnings.push(`${file.path} : ligne d'ennemi inconnue (« ${match[1]} »), ignoré`); continue; }
      if(found.size>1){ warnings.push(`${file.path} : « ${match[1]} » vaut pour ${[...found].map(l=>l.split("|")[0]).join(", ")} ; mettre la faction, ignoré`); continue; }
      const line=[...found][0],[faction,ligne]=line.split("|"),tier=Number(match[2]),variante=Number(match[3])||1;
      // Après le tier (et la variante) : le nom du chef, sans « square » ni « carre », ni le suffixe ajouté au dépôt
      // (« Gobelin_archer_T1_9fac6cec.jpg » : des chiffres et des lettres de a à f).
      const hachage=w=>/^[0-9a-f]{6,12}$/i.test(w)&&/\d/.test(w);
      const reste=name.slice(match.index+match[0].length).split(/[_ .]+/).filter(w=>w&&!/^(square|carre|carré)$/i.test(w)&&!hachage(w)).join(" ");
      let nom=null;
      if(reste&&ligne!=="Chef") warnings.push(`${file.path} : « ${reste} » ignoré, seuls les chefs ont un nom`);
      else if(reste){
        nom=nomDuChef(faction,reste);
        if(!nom){ nom=reste; warnings.push(`${file.path} : « ${reste} » n'est pas dans les noms des chefs (${faction}), à ajouter`); }
      }
      const id=`${slug(faction)}-${slug(ligne)}-t${tier}-${String(variante).padStart(2,"0")}${nom?"-"+slug(nom):""}`;
      const w=Number(file.w)||0,h=Number(file.h)||0;
      const kind=w>0&&h>0?(Math.abs(w-h)<=w*0.05?"portrait":"full"):(/square|carre/i.test(name)?"portrait":"full");
      const g=groups.get(id)||{id,line,tier,nom,files:{}};
      if(g.files[kind]) warnings.push(`${id} : deux images « ${kind==="full"?"9:16":"carré"} » (${g.files[kind].path}, ${file.path})`);
      g.files[kind]=file;
      groups.set(id,g);
    }
    const avatars=new Map([...lignes.keys()].map(line=>[line,[]]));
    for(const g of [...groups.values()].sort((a,b)=>a.id.localeCompare(b.id))){
      if(!g.files.full||!g.files.portrait){ warnings.push(`${g.id} : il manque ${g.files.full?"le carré":"le 9:16"}, ignoré`); continue; }
      avatars.get(g.line).push({id:g.id,tier:g.tier,full:fileUrl(baseUrl,g.files.full.path),portrait:fileUrl(baseUrl,g.files.portrait.path),
        source:g.files.full.path,...(g.nom?{nom:g.nom}:{})});
    }
    return {rows:[...lignes.keys()].map(line=>({faction:line.split("|")[0],ligne:line.split("|")[1],avatars:avatars.get(line)})),warnings};
  }

  // Les noms que peut porter le chef de chaque faction (one-shot-missions.json : noms.chefs des camps de la faction).
  function enemyChiefNames(reference){
    const data=reference?.oneShotMissions||{},noms=data.noms||{},byFaction=new Map();
    for(const m of data.missions||[]) for(const c of m.camps||[]){
      const list=noms[c.noms?.chefs]||[];
      if(c.faction&&list.length) byFaction.set(c.faction,[...new Set([...(byFaction.get(c.faction)||[]),...list])]);
    }
    return byFaction;
  }

  // L'avatar d'un ennemi (sa fiche d'enemy-archetypes.json) : un de sa faction, de sa ligne et de son tier, un autre que
  // ceux de inUse tant qu'il en reste. Un chef qui a un nom (name, celui de la lettre) prend l'avatar à son nom ; sans
  // avatar à son nom, un avatar sans nom (jamais celui d'un autre chef). Sans avatar : null (le pion garde ses initiales).
  function enemyAvatarFor(catalog,arch,{random=Math.random,inUse=new Set(),name=null}={}){
    const row=rowsOf(catalog).find(r=>r.faction===arch?.faction&&r.ligne===arch?.ligne);
    const atTier=(row?.avatars||[]).filter(a=>a.tier===Number(arch.tier));
    const named=name?atTier.filter(a=>a.nom===name):[];
    const list=!name?atTier:named.length?named:atTier.filter(a=>!a.nom);
    if(!list.length) return null;
    const free=list.filter(a=>!inUse.has(a.id)),pool=free.length?free:list;
    const a=Random.pick(pool,random);
    return {id:a.id,full:a.full,portrait:a.portrait};
  }

  // Deux catalogues réunis ; à identifiant égal, le second (Hostinger) remplace le premier (Git).
  function mergeCatalogs(base,override){
    const byId=new Map((base||[]).map(a=>[a.id,a]));
    for(const a of override||[]) byId.set(a.id,a);
    return [...byId.values()].sort((a,b)=>a.id.localeCompare(b.id));
  }

  return {PROFILES,SEXES,ASCENDANCE_ONLY,norm,slug,vocabulary,classifier,groupAvatarFiles,buildAvatarCatalog,buildSilhouetteCatalog,
    buildMountAvatarCatalog,buildEnemyAvatarCatalog,enemyAvatarFor,enemyChiefNames,mergeCatalogs,fileUrl};
});
