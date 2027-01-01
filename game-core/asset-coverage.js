"use strict";

// Images attendues par le jeu, hors avatars (Idan, 2026-10-29 : « une liste des images manquantes autre que les
// avatars : les sorts, les cadres, les ennemis types, les invocations… »). Design Lab, onglet Images.
// Pour chaque famille : ce qui existe, ce qui manque, et où déposer le master (assets-src/, voir son README).
// Trois façons de savoir si une image existe :
// - present : true / false, déjà connu (champ icone / cadre de spells.json, liste equipment-art.js) ;
// - present : null avec url : fichier servi par le site, à vérifier par le Design Lab (requête HEAD) ;
// - planned : false : le jeu n'affiche encore aucune image à cet endroit (ennemis, invocations, certains décors).
(function(root,factory){
  const api=factory();
  if(typeof module==="object"&&module.exports) module.exports=api;
  else root.MercenairesAssetCoverage=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  // Même calcul que pictoSlug (prototype-web/picto-ui.js) et scripts/build-equipment.js.
  function slug(name){
    return String(name??"").normalize("NFD").replace(/[̀-ͯ]/g,"")
      .toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");
  }
  const rows=table=>Array.isArray(table?.rows)?table.rows:[];

  // Tables d'équipement → dossier du jeu (prototype-web/ui.js, EQUIPMENT_ART_DIRS) et dossier des masters.
  const EQUIPMENT=[
    ["weapons","armes","Armes"],["baseArmors","armures","Armures"],["helmets","casques","Casques"],
    ["boots","bottes","Bottes"],["belts","ceintures","Ceintures"],["amulets","amulettes","Amulettes"],
    ["capes","capes","Capes"],["gloves","gants","Gants"],["pants","culottes","Culottes"],["rings","bagues","Bagues"]
  ];
  const TIERS=[1,2,3,4];
  // Décors : les fonds connus du jeu (styles.css, camp-buildings-ui.js) et les écrans qui n'en ont pas encore.
  const SCENES=[
    {name:"Château (menu principal, accueil du camp)",url:"assets/camp-home-background.jpg",master:"assets-src/fonds/"},
    {name:"Taverne",url:"/media/background/tavern.jpg",master:"Hostinger, media/background/"},
    {name:"Intendance",url:"/media/background/Quatermaster.jpg",master:"Hostinger, media/background/"},
    ...Array.from({length:11},(_,level)=>({name:"Dortoir, niveau "+level,url:"assets/dormitory/dortoir-"+level+".jpg",master:"assets-src/fonds/Dortoirs/"})),
    {name:"Intro : le capitaine mourant",url:"assets/intro/capitaine-mourant.jpg",master:"assets-src/fonds/"},
    {name:"Ma Compagnie",planned:false,note:"fond du château pour l'instant",master:"assets-src/fonds/"},
    {name:"Mes mercenaires",planned:false,note:"fond du château pour l'instant",master:"assets-src/fonds/"},
    {name:"Champ de bataille (écran de combat)",planned:false,note:"plateau en dégradés CSS pour l'instant",master:"assets-src/fonds/"}
  ];

  function spellSections(reference){
    const spells=rows(reference.spells);
    const schools=[...new Set(spells.map(s=>s.ecole).filter(Boolean))];
    // Le dossier du jeu d'une école (celui de ses icônes ou de son cadre), pour déposer une icône manquante.
    const schoolDir=school=>{const known=spells.find(s=>s.ecole===school&&(s.icone||s.cadre));
      return known?String(known.icone||known.cadre).replace(/\/[^/]*$/,""):"spells/"+slug(school);};
    const icons={key:"spells",title:"Icônes de sorts",master:"assets-src/Sorts/<École>/<code>.jpg (un parchemin par sort)",
      groups:schools.map(school=>({name:school,items:spells.filter(s=>s.ecole===school).map(s=>({
        name:s.nom,file:s.code+".jpg",present:Boolean(s.icone),url:"assets/"+(s.icone||schoolDir(school)+"/"+s.code+".webp")}))}))};
    const frames={key:"frames",title:"Cadres",master:"assets-src/Sorts/<École>/cadre.jpg ; assets-src/Equipements/Frames/frame_<tier>.jpg",
      groups:[
        {name:"Cadres d'école (sorts)",items:schools.map(school=>({name:school,file:"cadre.jpg",
          present:spells.some(s=>s.ecole===school&&s.cadre)}))},
        {name:"Cadres de tier (objets)",items:TIERS.map(tier=>({name:"Tier "+tier,file:"frame_"+tier+".jpg",key:"frames/frame-"+tier}))}
      ]};
    return [icons,frames];
  }

  // Avatars des ennemis (Idan, 2026-12-25) : sur Hostinger, media/Avatars_Ennemis (api/ennemis.php), un 9:16 et un carré
  // par faction, ligne et tier (game-core/avatar-catalog.js, buildEnemyAvatarCatalog) ; présents d'après le catalogue
  // chargé (reference.enemyAvatars). Le nom proposé : le peuple, la ligne et le tier, sans accent ; la faction quand le
  // peuple ne suffit pas (« Humain_Chef » : trois factions). Sous chaque avatar, l'équipement de la fiche (Idan,
  // 2026-12-25 : « j'ai besoin qu'on remette leur equipement que je fasse un truc cohérent ») ; les chefs, leur titre à
  // chaque niveau, et une ligne par nom qu'ils peuvent porter (one-shot-missions.json, noms.chefs du camp de leur faction).
  function enemyGear(a){
    const arme=(a.armes||[]).join(" + ")||a.attaque?.nom||"";
    const objets=(a.armes||[]).length||a.armure;
    return [arme,a.armure||"",objets?a.qualite||"":"",a.monture?"sur "+a.monture:"",
      a.ecoles&&Object.keys(a.ecoles).length?"magie : "+Object.keys(a.ecoles).join(", "):""].filter(Boolean).join(" · ");
  }
  function chiefNames(reference){
    const data=reference.oneShotMissions||{},noms=data.noms||{},byFaction=new Map();
    for(const m of data.missions||[]) for(const c of m.camps||[]){
      const list=noms[c.noms?.chefs]||[];
      if(c.faction&&list.length) byFaction.set(c.faction,[...new Set([...(byFaction.get(c.faction)||[]),...list])]);
    }
    return byFaction;
  }
  function enemySection(reference){
    const enemies=rows(reference.enemyArchetypes),names=chiefNames(reference);
    const plain=value=>String(value).replace(/œ/g,"oe").replace(/Œ/g,"Oe").replace(/æ/g,"ae").normalize("NFD")
      .replace(/[\u0300-\u036f]/g,"").replace(/['’]/g,"_").replace(/\s+/g,"_");
    const lignes=new Map();
    for(const e of enemies){
      const key=e.faction+"|"+e.ligne,l=lignes.get(key)||{faction:e.faction,peuple:e.peuple,ligne:e.ligne,tiers:new Set()};
      l.tiers.add(Number(e.tier));
      lignes.set(key,l);
    }
    const peuples=new Map();
    for(const l of lignes.values()) peuples.set(l.peuple+"|"+l.ligne,(peuples.get(l.peuple+"|"+l.ligne)||0)+1);
    const avatars=new Map(rows(reference.enemyAvatars).map(r=>[r.faction+"|"+r.ligne,r.avatars||[]]));
    const factions=[...new Set([...lignes.values()].map(l=>l.faction))];
    return {key:"enemies",title:"Ennemis types",master:"Hostinger media/Avatars_Ennemis/<Peuple>_<Ligne>_T<tier>.jpg et _square.jpg",
      note:"un 9:16 et un carré par ligne et par tier ; plusieurs versions : _2, _3… après le tier (Gobelin_Lancier_T1_2). "
        +"La ligne peut aussi se nommer par ses armes (Gobelin_dagues_T1 : l'Assassin ; Orc_epee_bouclier_T1 : le Guerrier). "
        +"Les chefs : un avatar par nom, le nom après le tier (Gobelin_Chef_T3_Garm_le_Balafre, ou Gobelin_Chef_T3_Garm) ; "
        +"le chef qui porte ce nom dans la lettre prend cet avatar, un chef sans le sien en prend un sans nom. "
        +"Un ennemi sans avatar à son tier garde ses initiales. Vérifier un dépôt : /api/ennemis.php",
      groups:factions.map(faction=>({name:faction,items:[...lignes.values()].filter(l=>l.faction===faction).flatMap(l=>
        [...l.tiers].sort().map(tier=>{
          const prefix=peuples.get(l.peuple+"|"+l.ligne)>1?String(l.faction).split(/\s+/)[0]:l.peuple;
          const fiches=enemies.filter(e=>e.faction===l.faction&&e.ligne===l.ligne&&Number(e.tier)===tier);
          const chef=l.ligne==="Chef",gear=[...new Set(fiches.map(e=>chef?e.nom+" : "+enemyGear(e):enemyGear(e)))].join(" ; ");
          const file=plain(prefix)+"_"+plain(l.ligne)+"_T"+tier,deLigne=(avatars.get(l.faction+"|"+l.ligne)||[]).filter(a=>a.tier===tier);
          // Un chef par nom (Idan, 2026-12-25 : « Nom dans le fichier ») : le chef qui porte ce nom prend cet avatar.
          const noms=chef?names.get(l.faction)||[]:[];
          if(noms.length) return noms.map(nom=>({name:l.ligne+" T"+tier+" — "+nom,file:file+"_"+plain(nom),note:gear,
            present:deLigne.some(a=>a.nom===nom)}));
          return [{name:l.ligne+" T"+tier,file,note:gear,present:deLigne.length>0}];
        }).flat())}))};
  }

  function summonSection(reference){
    const creatures=rows(reference.summonArchetypes);
    const schools=[...new Set(creatures.map(c=>c.ecole||"Autres"))];
    return {key:"summons",title:"Invocations",master:"assets-src/Invocations/<code>.jpg",
      note:"Le zombie garde le portrait du mort relevé.",
      groups:schools.map(school=>({name:school,items:creatures.filter(c=>(c.ecole||"Autres")===school)
        .map(c=>({name:c.nom,file:c.code+".jpg",present:Boolean(c.portrait),url:c.portrait?"assets/"+c.portrait:null}))}))};
  }

  // Une image par tier pour une potion (Idan, 2027-01-01 : Petite, normale, Grande, Énorme) ; une seule pour la Fiole de
  // poison, sans tier. Les tiers et leurs noms : potions.js.
  function potionSection(reference){
    const potions=(globalThis.MercenairesPotions||require("./potions.js")).createPotionRules({reference});
    return {key:"potions",title:"Potions et fioles",master:"assets-src/Potions/<code>-<tier>.png",
      note:"Un PNG transparent par potion et par tier ; un seul, <code>.png, pour la Fiole de poison.",
      groups:[{name:"Ceinture",items:potions.rows.flatMap(p=>potions.tiered(p)
        ?potions.TIERS.map(t=>({name:potions.nameOf(p,t),file:`${p.code}-${t}.png`,key:`potions/${p.code}-${t}`}))
        :[{name:p.nom,file:p.code+".png",key:"potions/"+p.code}])}]};
  }

  function equipmentSection(reference){
    return {key:"equipment",title:"Équipement (objets par tier)",master:"assets-src/Equipements/<Type>/<Nom>_T<tier>.jpg",
      groups:EQUIPMENT.map(([table,dir,label])=>({name:label,items:rows(reference[table]).flatMap(item=>TIERS.map(tier=>({
        name:item.nom+" T"+tier,file:item.nom.replace(/\s+/g,"_")+"_T"+tier+".jpg",key:dir+"/"+slug(item.nom)+"-"+tier})))}))};
  }

  function pictoSection(reference){
    const kinds=[["peoples","peuple","Peuples","Peuple"],["cultures","culture","Cultures","Culture"],["ancestries","ascendance","Ascendances","Ascendance"]];
    return {key:"pictos",title:"Pictos",master:"assets-src/Picto/<Peuple|Culture|Ascendance>/",
      groups:kinds.map(([table,prefix,label,folder])=>({name:label,items:rows(reference[table]).map(r=>r.nom||r.name).filter(Boolean)
        .map(name=>({name,file:folder+"/"+name,url:"assets/pictos/"+prefix+"-"+slug(name)+".webp"}))}))};
  }

  // Pictos de la barre du haut du camp (doc 16) : bois et pierre attendus (Idan, 2026-11-18 : icônes à demander à Jean-Mi ;
  // en attendant, le jeu écrit « Bois » et « Pierre »).
  const HUD=[["Or","picto-or"],["Bois","picto-bois"],["Pierre","picto-pierre"],["Salaires","picto-salaires"],["Mercenaires","picto-mercenaires"]];
  function hudSection(){
    return {key:"hud",title:"Pictos de la barre du haut",master:"PNG transparent, 192 px de haut (affiché à 25 px) ; Hostinger media/hud-pack/",
      groups:[{name:"Barre du haut",items:HUD.map(([name,file])=>({name,file:file+".webp",url:"assets/hud/"+file+".webp"}))}]};
  }

  function sceneSection(){
    return {key:"scenes",title:"Décors",master:"assets-src/fonds/",groups:[{name:"Écrans",items:SCENES.map(s=>({...s}))}]};
  }

  // equipmentArt : ensemble des clés présentes (prototype-web/equipment-art.js, EQUIPMENT_ART).
  function listExpected(reference,{equipmentArt=new Set()}={}){
    const sections=[...spellSections(reference),enemySection(reference),summonSection(reference),
      equipmentSection(reference),potionSection(reference),pictoSection(reference),hudSection(),sceneSection()];
    for(const item of sections.flatMap(s=>s.groups.flatMap(g=>g.items))){
      if(item.planned===false) item.present=false;
      else if(item.key) item.present=equipmentArt.has(item.key);
      else if(item.present===undefined) item.present=null;
    }
    return sections;
  }

  // Images à vérifier par une requête (present encore inconnu).
  function pendingChecks(sections){
    return sections.flatMap(s=>s.groups.flatMap(g=>g.items)).filter(item=>item.present===null&&item.url);
  }

  // Bilan par section : nombre attendu, manquant, dont « pas encore prévu dans le jeu ».
  function summarize(sections){
    return sections.map(s=>{
      const items=s.groups.flatMap(g=>g.items);
      const missing=items.filter(i=>i.present===false);
      return {key:s.key,title:s.title,total:items.length,missing:missing.length,unplanned:missing.filter(i=>i.planned===false).length};
    });
  }

  return {listExpected,pendingChecks,summarize,slug,EQUIPMENT,SCENES};
});
