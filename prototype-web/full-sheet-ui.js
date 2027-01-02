"use strict";

// La fiche complète d'un mercenaire (Idan, 2026-11-29 : « faire le portage pour toute la fiche avec tous ses onglets »),
// dessinée d'après ses sources, prototype-web/fiche-complete/ (nées de la bible, l'artefact « Contenu de la fiche
// mercenaire » ; dans le jeu depuis le 2026-12-27), rassemblées dans data/reference/fiche-complete.json
// (scripts/build-fiche-complete.js). Sur son gabarit (toile 3840 × 2160, la moitié d'un écran 1080p), mis à
// l'échelle de l'écran comme les autres fenêtres : le papier à gauche et au centre, le cuir de la culture dans la première
// ligne, le portrait carré et l'avatar en pied, les blocs de la bible (chacun dans sa bulle, son CSS ne touche rien d'autre),
// puis le cadre de la culture par-dessus.
// Le cadre : celui qu'Idan exporte de l'Atelier des cultures (Fiche_complete.png, 3220 × 1420, la carte et son débord), lu
// dans media/cultures/ (culture-media.js) ; sa silhouette cache ce qui dépasse (coin rond, biseauté ou orné). Sans cadre
// déposé, un cadre provisoire tout simple (Idan, 2026-11-29 : « Fait une cadre temporaire. hyper simple. Juste une barre
// dorée en attendant ») : une barre dorée autour de la carte et entre ses zones.
// Étape 1 du portage (Idan, 2026-11-29) : la coquille (tout ce qui se voit sur tous les onglets) et « En bref ». Les autres
// onglets suivront avec le contenu de la fiche classique (étape 2), puis leur design, un par un.
// La fiche garde la fenêtre de la fiche classique (#character-dialog) : ses boutons et sa zone de contenu (#dialog-content)
// restent branchés pour les onglets à venir. La mise en forme des faits : full-sheet-view.js.

const FICHE={onglet:null,ouverte:null,volet:null,choix:{},cases:{},masques:new Map(),largeurs:new Map()};
// Le volet de droite (Idan, 2026-12-06) : il glisse sur l'avatar en pied, à la place du bouton Discuter, l'un ou l'autre ;
// l'onglet reste sous les yeux. FICHE.volet : null ou le nom du volet (son bloc de la bible : « volet-<nom> »).
const FICHE_JOURNAL_PAGE=10;
// Les onglets « pont » (étape 2 du portage ; Idan, 2026-11-29 : « oui, le seul joueur, c'est moi ! ») : en attendant leur
// design, le contenu de la fiche classique (renderSheetTab, ui.js), jouable, dans le contenu principal sous les onglets.
// Onglet de la bible → onglet de la fiche classique. D'abord l'Équipement (Idan, 2026-11-29 : « on garde la silhouette
// actuelle, mais avec une opacité de 20 % ? On grossit cependant les cases »).
// L'Équipement a ses blocs depuis le 2026-12-21 (« Intègre cet onglet au jeu ») : plus d'onglet pont pour l'instant.
const FICHE_PONTS={};
// Sa place dans le contenu principal (px de la toile) : sous la barre des onglets, comme les blocs d'« En bref ».
const FICHE_PONT_PLACE={x:60,y:136,w:1464,h:920};
const ficheData=()=>game.referenceData?.ficheComplete||null;
// Les onglets que le capitaine n'a pas (Idan, 2026-12-10 : « L'onglet n'existe pas pour le capitaine, c'est le mieux » :
// il ne touche pas de salaire, son contrat n'a rien à montrer).
const FICHE_SANS_CAPITAINE=new Set(["contrat"]);
const ficheEstCapitaine=c=>Boolean(c)&&c.id===game.campaign?.company?.captainId;
const ficheOngletsBarre=(c=null)=>(ficheData()?.onglets||[]).filter(o=>o.barre!==false&&!(ficheEstCapitaine(c)&&FICHE_SANS_CAPITAINE.has(o.id)));

// ---- Les faits du mercenaire, tels que le jeu les connaît (dans la forme des exemples de la bible) ----

// Son grade ou son poste (Idan, 2026-11-28 : Capitaine ou Lieutenant s'ajoutent à l'état, deux pastilles ; un autre poste le
// remplace). Le nom du poste vient de la table des postes (camp-posts.js) : accordé pour les postes (Idan, 2026-12-27 : « on
// garde l'accord pour les postes ») ; le titre du mercenaire, lui, reste au masculin ou neutre (Idan, 2026-11-29).
function ficheRole(c){
  const co=game.campaign?.company;
  if(!co) return null;
  if(c.id===co.captainId) return {label:"Capitaine",rang:true};
  if((co.lieutenantIds||[]).includes(c.id)) return {label:MercenairesCampPosts.postName("lieutenant",c,"court"),rang:true};
  if(c.id===co.intendantId) return {label:MercenairesCampPosts.postName("steward",c,"court"),rang:false};
  if(co.medicId!=null&&c.id===co.medicId) return {label:MercenairesCampPosts.postName("medic",c,"court"),rang:false};
  const post=typeof MercenairesCampPosts!=="undefined"?MercenairesCampPosts.postOf(game.campaign,c):null;
  return post&&typeof campPostLabel==="function"?{label:campPostLabel(post.key,c),rang:false}:null;
}

// « En bref » : l'équipement porté (les deux sets, une arme à deux mains répétée, estompée, en main secondaire ; l'armure
// puis les 4 autres objets de plus haute valeur cachée), la monture, les écoles de ses sorts et ses progrès (les trois plus
// grands gains de chaque période, progress-history.js).
function ficheEnBref(c){
  const ref=game.referenceData||{};
  const slots=c.equipment?.slots||{},items=c.items||[];
  const itemIn=slot=>slots[slot]==null?null:items.find(i=>String(i.id)===String(slots[slot]))||null;
  const carre=it=>it?{...ficheEquipTuile(it),nom:it.name,tier:it.tier}:null;
  const prise=it=>(ref.weapons?.rows||[]).find(w=>w.nom===it?.name)?.prise||"";
  const sets=[1,2].map(n=>{
    const a=itemIn(`weapon_set_${n}_main`),b=itemIn(`weapon_set_${n}_off`);
    const deux=a&&(b===a||prise(a)==="2 mains");
    return {n,arme:a?a.name:MercenairesRecruitDialogue.noWeapon,principale:carre(a),secondaire:b&&b!==a?carre(b):deux?{...carre(a),deux_mains:true}:null};
  });
  const values=typeof MercenairesItemValue!=="undefined"?MercenairesItemValue.createItemValues({reference:ref}):null;
  const autres=Object.keys(slots).filter(k=>!/^weapon_|^armor$|^belt_item|^mount$/.test(k)).map(itemIn).filter(Boolean)
    .map(it=>({it,v:values?.value(it)??-1})).sort((x,y)=>y.v-x.v);
  const objets=[itemIn("armor"),...autres.slice(0,4).map(x=>x.it)].filter(Boolean).map(carre);
  const mount=itemIn("mount");
  const ecurie=FICHE.onglet==="profil"&&mount&&typeof stableRules==="function"?stableRules():null;
  if(ecurie&&game.campaign) ecurie.giveAvatar(game.campaign,mount);

  const mountKind=mount?.mountCode?(ref.mounts?.rows||[]).find(r=>r.code===mount.mountCode)?.nom||"":"";
  const spells=ref.spells?.rows||[];
  const ecoles=[...new Set((c.spells||[]).map(s=>spells.find(r=>r.code===s.code||r.nom===(s.name||s.nom))?.ecole||s.school).filter(Boolean))]
    .map(nom=>({nom,src:`assets/pictos/ecole-${ficheSlug(nom)}.webp`,niveau:Math.round(Number(c.skills?.magic?.[nom])||0)}));
  const P=typeof campaignRules==="function"?campaignRules().progressRules:null,day=game.campaign?.day;
  const progres=P&&day!=null?Object.fromEntries([["7j",7],["30j",30],["3m",91],["12m",365]]
    .map(([k,d])=>[k,P.highlights(c,day,d,3).map(x=>({nom:x.name,de:x.from,a:x.to,delta:x.delta}))])):null;
  return {equipement:{sets,objets,objets_caches:Math.max(0,autres.length-4)},
    monture:mount?{nom:mount.petName||mount.name||mountKind,type:mountKind,
      src:ecurie?.avatarOf(mount)?.carre||"",icone:gearIcon("mount")}:null,
    ecoles,pm:Math.round(Number(c.stats?.["Puissance magique"])||0),progres};
}

function ficheFaits(c){
  const ref=game.referenceData||{},company=game.campaign?.company;
  const captain=company?company.captainId===c.id:c.role==="Capitaine";
  const stars=starRules().personal(c.reputation);
  // Le capitaine (Idan, 2026-11-29 : « On note Salaire Moyen / Pour affinité : Affinité moyenne. Pas plus compliqué que
  // ça. ») : l'affinité moyenne de ses membres envers lui (les cœurs, sans phrase) et le salaire moyen de leurs contrats.
  const moyenne=captain&&company?affinityRules().averageAffinity(c,company.roster):null;
  const aff=captain?null:captainAffinity(c),ap=aff?affinityPresentation(aff.total,c):null;
  const apMoyen=moyenne==null?null:affinityPresentation(moyenne,c);
  // Les tags que l'intendant voit (comme la fiche au survol : mercenaryHoverData), dans la couleur de leur type.
  // Au survol d'un tag, sa note de l'atelier des tags (Idan, 2026-11-24 : « La partie note de chaque tag, on va s'en servir
  // comme infobulle pour le joueur »).
  const notes=new Map((typeof mercenaryTagList==="function"?mercenaryTagList(c):[]).map(t=>[t.id,String(t.note||"").trim()]));
  const tags=typeof mercenaryHoverData==="function"?mercenaryHoverData(c).tags.map(t=>({nom:t.name,type:t.type,note:notes.get(t.id)||""})):[];
  return {
    nom:c.name,prenom:c.firstName||c.name,sexe:isFemale(c)?"femme":"homme",
    peuple:c.people||"",culture:c.culture||"",
    couleur_culture:(ref.cultureColors?.rows||[]).find(r=>r.nom===c.culture)?.couleur||"",
    // Un cuir clair (le kit des Grandes cités, nom « or » : data/reference/culture-kits.json) : les textes posés sur le cuir
    // passent à l'encre et à l'or, comme sur la fiche au survol (Idan, 2026-12-08 : « les tons inversés »).
    cuir_clair:(ref.cultureKits?.rows||[]).find(r=>r.culture===c.culture)?.fiche?.nom==="or",
    ascendance:c.ascendance||"",ascendance_niveau:c.ascendance?(c.ascendanceLevelName||""):"",
    titre:typeof characterTitle==="function"?characterTitle(c)?.name||"":"",
    phrase_origine:profileOriginLine(c,captain),phrase_ascendance:profileAncestryLine(c),
    alignement:c.alignment||"",
    reputation:{points:Math.round(c.reputation||0),etoiles:stars.stars,vides:5-stars.stars,metal:stars.metalKey,niveau:stars.label,
      phrase:variantPhrase([stars.phrase,...(stars.variants||[])],phraseSeed(c,"reputation",stars.level))},
    capitaine:captain,
    affinite:ap?{coeurs:ap.filled,vides:10-ap.filled,phrase:ap.phrase}:apMoyen?{coeurs:apMoyen.filled,vides:10-apMoyen.filled,phrase:""}:null,
    salaire:captain&&game.campaign?campaignRules().averageSalary(game.campaign)??0:Math.round(MercenairesTavern.dailySalaryOf(c)),
    // Sa part du butin (Idan, 2027-01-01 : elle remplace la prime de mission), déjà écrite : « 1,5 % ».
    prime:MercenairesRecruitDialogue.shareText(c.contract?.missionShare??(typeof tavernRules==="function"?tavernRules().missionShareDemand(c):0)),
    etat:ficheEtat(c),role:ficheRole(c),tags,enbref:ficheEnBref(c),
    ...ficheBio(c),
    magie:ficheMagie(c),
    evolution:ficheEvolution(c),
    contrat:ficheContrat(c),
    camp:ficheCamp(c),
    equipement:FICHE.onglet==="equipement"?ficheEquipement(c):null,
    monture:FICHE.onglet==="monture"?ficheMonture(c):null,
    ...(k=>({competences:k,liste_competences:ficheListeCompetences(c,k?.armes),aptitudes_competences:ficheAptitudes(c),
      conseils_competences:ficheConseilsCompetences(c,k)}))(ficheCompetences(c))
  };
}

// L'onglet Compétences, son style de combat (Idan, 2026-12-20 ; doc 03, « Fiche : onglet Compétences, le style de
// combat ») : sa nature, pas son équipement, recalculée à chaque fiche (game-core/combat-style.js). Ce qu'on lit : un mage,
// le nom de son école ; un tireur, le nom de son arme (mercenary-titles.json, armes) ; un mage ou un tireur en armure, la
// suite « en armure lourde » ; un guerrier, « Guerrier léger » (sans armure aussi), « Guerrier » ou « Guerrier lourd » et son
// style. Son arme préférée : une arme, deux armes pareilles (« Deux bâtons courts », tavern-dialogue.json), ou deux
// différentes (« Pic de guerre et Sai »). Textes : character-sheet-copy.json, competences.
function ficheStyleRules(){
  if(game.combatStyleRules) return game.combatStyleRules;
  if(typeof MercenairesCombatStyle==="undefined"||typeof MercenairesArmorPorts==="undefined"||!game.generator?.chooseDomain) return null;
  const magic=typeof magicRules==="function"?magicRules():null,profile=typeof profileRules==="function"?profileRules():null;
  const missions=typeof missionRules==="function"?missionRules():null;
  if(!magic||!profile||!missions) return null;
  return game.combatStyleRules=MercenairesCombatStyle.createCombatStyleRules({reference:game.referenceData,engine:combatEngine(),
    magic,profile,missions,ports:MercenairesArmorPorts.createArmorPorts(game.referenceData),chooseDomain:game.generator.chooseDomain});
}
function ficheCompetences(c){
  const ref=game.referenceData||{},copy=ref.characterSheetCopy?.competences,rules=ficheStyleRules();
  if(!copy||!rules) return null;
  const s=rules.styleOf(c);
  if(!s) return null;
  const suite=copy.armures?.[s.armure?.type]||"";
  const titleOf=weapon=>ref.mercenaryTitles?.armes?.[weapon]?.titre?.m||weapon||"";
  const style=s.branche==="magie"?[copy.ecoles?.[s.ecole]||s.ecole||"",suite]
    :s.branche==="tir"?[titleOf(s.arme[0]),suite]
    :[copy.guerrier?.[s.armure?.type]||"",copy.styles?.[s.style]||""];
  const deux=nom=>(ref.tavernDialogue?.weapons||[]).find(w=>w.nom===nom)?.deux||"";
  const majuscule=t=>t?t.charAt(0).toLocaleUpperCase("fr")+t.slice(1):"";
  const arme=s.arme.length===2&&s.arme[0]===s.arme[1]?majuscule(deux(s.arme[0]))||s.arme[0]
    :s.arme.length===2?String(copy.paire||"{a} et {b}").replace("{a}",s.arme[0]).replace("{b}",s.arme[1]):s.arme[0]||"";
  const famille=s.branche==="tir"&&typeof martialWeaponFamily==="function"?martialWeaponFamily(s.arme[0]):null;
  return {embleme:FICHE_VIEW.ficheEmbleme(s,famille),branche:s.branche,style:style.filter(Boolean).join(" "),arme,armure:s.armure?.nom||"",armes:s.arme,
    style_competence:s.branche==="guerrier"?(rules.STYLES||[]).find(([k])=>k===s.style)?.[1]||null:null,ideale:s.armure?.ideale||null};
}

// La liste et la roue de l'onglet Compétences (Idan, 2026-12-20 ; doc 03, « La liste et la roue ») : les lignes de
// character-sheet-copy.json (competences.liste ; full-sheet-view.js, ficheListeLignes) ; chacune sa roue, comme l'onglet
// Camp : sa valeur, et des autres membres (au-dessus de 1) la moyenne, le min et le max. Les valeurs : celles de la fiche,
// équipement compris (sheetEquippedValue) ; une arme : arme + catégorie (shownSkillValue) ; la protection de l'armure
// portée ; le Mouvement : ses cases par tour (le moteur de combat, movementBase). Le bord de la roue : 100 (une arme :
// 200), ou la plus haute valeur de la compagnie si elle va au-delà ; PV et Mouvement : la plus haute de la compagnie
// (echelles). Ouverte sur la ligne de son arme préférée (armes : celles du style de combat), sinon sur la première.
// Les valeurs de l'onglet Compétences, mises en cache pour une fiche : valeur(m, type, nom) ; eff(m), ses effets
// d'équipement (equipment-effects.js).
function ficheMesures(){
  const effets=new Map(),eff=m=>{ if(!effets.has(m)) effets.set(m,m?.stats?equipmentEffectRules().effects(m):{});return effets.get(m); };
  const moteur=typeof combatEngine==="function"?combatEngine():null;
  const valeur=(m,type,nom)=>{
    if(type==="arme") return shownSkillValue(m,"martial",nom);
    if(nom==="Mouvement") return moteur?.movementBase?moteur.movementBase({character:m,activeSet:1}):NaN;
    const e=eff(m)[nom];
    if(e) return Math.round(e.value);
    const v=sheetStatValue(m,nom);
    return Number.isFinite(v)?v:skillValue(m,"martial",nom);
  };
  return {valeur,eff,moteur};
}
// Le détail de l'équipement sur une valeur (Idan, 2026-12-20 : « au survol sur la roue ») : sa base, ce que chaque objet
// ajoute ou retire, le total ; rien si l'équipement n'y change rien.
function ficheDetailEquipement(effet){
  const lignes=(effet?.lines||[]).map(l=>({nom:l.label,d:Math.round(Number(l.delta)||0)})).filter(l=>l.d)
    .map(l=>({nom:l.nom,delta:(l.d>0?"+":"−")+Math.abs(l.d),malus:l.d<0}));
  return lignes.length?{base:Math.round(Number(effet.base)||0),lignes,total:Math.round(Number(effet.value)||0)}:null;
}
function ficheListeCompetences(c,armes=[]){
  const copy=game.referenceData?.characterSheetCopy,liste=copy?.competences?.liste;
  const lignes=FICHE_VIEW.ficheListeLignes(liste,copy?.stats_layout,copy?.skills_layout,typeof skillChildren==="function"?skillChildren:()=>[]);
  if(!lignes.length) return null;
  const roster=game.campaign?.company?.roster||[],autres=roster.filter(m=>m!==c);
  const {valeur,eff}=ficheMesures();
  const ech=liste.echelles||{},parCompagnie=new Set(ech.compagnie||[]);
  const roue=L=>FICHE_VIEW.ficheRoue(L.noms.map(nom=>{
    const v=Math.round(Number(valeur(c,L.type,nom))||0),vals=autres.map(m=>Number(valeur(m,L.type,nom))||0);
    const haut=Math.max(1,v,...vals),comp=FICHE_VIEW.ficheComparer(v,vals);
    const echelle=parCompagnie.has(nom)?haut:Math.max(L.type==="arme"?Number(ech.arme)||200:Number(ech.defaut)||100,haut);
    const equipement=L.type==="arme"?null:ficheDetailEquipement(eff(c)[nom]);
    // Son rang dans la compagnie (Idan, 2026-12-22 : « Il manque au survol le rang dans la compagnie ») : comme l'onglet
    // Magie, les ex aequo partagent leur rang, les membres à 1 ne sont pas classés ; classes : lui compris.
    const rang=comp?.rang??null;
    return {cle:FICHE_VIEW.ficheSlug(nom),nom:FICHE_VIEW.ficheAxeNom(nom),valeur:v,echelle,
      moy:comp?.moy??null,min:comp?.min??null,max:comp?.max??null,sur:comp?.sur||0,
      rang,premier:rang===1,classes:rang?comp.sur+1:0,autres:Boolean(comp),equipement,bulle:Boolean(comp||equipement)};
  }),FICHE_VIEW.ROUE_COMPETENCES);
  const preferee=(armes||[]).map(a=>lignes.find(L=>L.type==="arme"&&L.noms.includes(a))).find(Boolean)||lignes[0];
  return {lignes:lignes.map(L=>({cle:L.cle,titre:L.titre,section:L.section,choisie:L===preferee,roue:roue(L)}))};
}
// Les aptitudes (Idan, 2026-12-20 : « C'est indispensable », ports d'armure compris ; les séquelles y viendront) : ses
// ports d'armure, oui ou non ; ses aptitudes (character-sheet-copy.json, skills_layout.aptitudes) et ses capacités de
// terrain (combat-engine.js, terrainSkillsOf), au survol ce qu'elles donnent ; l'aura du capitaine ou d'un lieutenant
// (« c'est une case dans la partie 1 - 2 ») : ce que ses alliés à portée gagnent en Courage.
function ficheAptitudes(c){
  const layout=game.referenceData?.characterSheetCopy?.skills_layout;
  if(!layout||!c?.skills) return null;
  const oui=nom=>c.skills?.martial?.[nom]===true||c.skills?.physiology?.[nom]===true;
  const moteur=typeof combatEngine==="function"?combatEngine():null,unit={character:c,activeSet:1};
  const usage=nom=>typeof skillUsage==="function"?skillUsage(nom):"";
  const vues=new Set(),aptitudes=[];
  for(const a of [...(layout.aptitudes||[]).filter(oui).map(nom=>({nom,texte:usage(nom)})),
    ...(moteur?.terrainSkillsOf?.(unit)||[]).map(s=>({nom:s.nom,texte:s.description||""}))])
    // Listée deux fois (Vol : l'aptitude et la capacité de terrain), elle garde le texte qu'elle a (terrain-skills.json).
    if(!vues.has(a.nom)){ vues.add(a.nom);aptitudes.push(a); }
    else if(a.texte&&!aptitudes.find(x=>x.nom===a.nom).texte) aptitudes.find(x=>x.nom===a.nom).texte=a.texte;
  const constante=(code,defaut)=>MercenairesTables.constant(game.referenceData,code,defaut);
  const capitaine=c.id===game.campaign?.company?.captainId,lieutenant=!capitaine&&typeof isCompanyLieutenant==="function"&&isCompanyLieutenant(c);
  const bonus=capitaine?moteur?.captainAuraBonus?.(unit):lieutenant?moteur?.lieutenantAuraBonus?.(unit):null;
  return {ports:(layout.armures||[]).map(a=>({nom:a.label||a.nom,oui:oui(a.nom)})),aptitudes,aucune:!aptitudes.length,
    aura:Number.isFinite(bonus)?{capitaine,lieutenant,bonus:Math.round(bonus),portee:constante("captain.aura.range_hex",10)}:null};
}
// Les conseils de l'intendant, comme l'onglet Magie (Idan, 2026-12-20 : « très bien, un peu comme Magie » ; pas d'intendant,
// pas de conseils) : l'armure qui lui irait mieux s'il l'apprenait (combat-style.js, armure.ideale ; l'Académie de la survie
// si elle est construite) ; son arme préférée, s'il ne l'a pas en main et qu'on peut l'avoir (Intendance : le stock ;
// Marchand : celui du jour) ; son point faible, son moins bon rang sous le milieu de la compagnie parmi ce qui compte pour
// son style (son style, la catégorie de son arme préférée, l'Attaque et la Défense) : les objets qui le servent, qu'on peut
// avoir, et la salle construite qui l'entraîne.
// Les salles construites qui entraînent une valeur et où il a le droit d'aller (une aile d'animal : campaign.js,
// roomAllows) : leurs noms.
function ficheSallesPour(state,c,nom){
  const rules=typeof campaignRules==="function"?campaignRules():null;
  return rules?.trainingRooms?rules.trainingRooms(state).filter(r=>r.trains===nom&&rules.roomAllows(r,c)).map(r=>r.label||r.name):[];
}
function ficheConseilsCompetences(c,k){
  const state=game.campaign,company=state?.company,ref=game.referenceData||{};
  const intendant=company?.roster?.find(m=>m.id===company.intendantId);
  if(!intendant||!k||!c?.stats) return null;
  const prenom=typeof MercenairesRecruitDialogue!=="undefined"?MercenairesRecruitDialogue.firstName(intendant):intendant.name;
  const minuscule=t=>String(t||"").charAt(0).toLocaleLowerCase("fr")+String(t||"").slice(1);
  const visite=state.market?.visit&&state.market.visit.day===state.day?state.market.visit:null;
  const stock=(company.stock||[]).filter(i=>!i.forSale),marche=(visite?.stock||[]).map(a=>a.item).filter(Boolean);
  const construit=code=>(Number(company.camp?.buildings?.[code]?.level)||0)>0;
  // L'armure.
  const academie=(ref.campBuildings?.rows||[]).find(r=>r.code==="survival_academy");
  const armure=k.ideale?{en:ref.characterSheetCopy?.competences?.armures?.[k.ideale.type]||"",lieu:academie&&construit("survival_academy")?academie.nom:""}:null;
  // L'arme préférée, s'il ne l'a pas en main.
  const {valeur,moteur}=ficheMesures(),unit={character:c,activeSet:1};
  const tenues=["weapon_set_1_main","weapon_set_1_off"].map(sl=>moteur?.itemBySlot?.(unit,sl)?.name).filter(Boolean);
  const compte=l=>l.reduce((m,n)=>m.set(n,(m.get(n)||0)+1),new Map());
  const voulu=compte(k.armes||[]),tenu=compte(tenues);
  const manque=[...voulu].filter(([n,q])=>(tenu.get(n)||0)<q).map(([n])=>n);
  const ou=liste=>manque.filter(n=>liste.some(i=>i?.name===n));
  const arme=manque.length&&(ou(stock).length||ou(marche).length)?{nom:k.arme,intendance:ou(stock).join(", "),marchand:ou(marche).join(", ")}:null;
  // Le point faible.
  const groupes=(ref.characterSheetCopy?.stats_layout?.colonnes||[]).flat(),stats=code=>(groupes.find(g=>g.code===code)?.stats||[]).filter(n=>n!=="Régénération");
  const famille=(k.armes||[])[0]&&typeof martialWeaponFamily==="function"?martialWeaponFamily(k.armes[0]):null;
  const candidats=[...(k.style_competence?[k.style_competence]:[]),...(famille?[famille]:[]),...stats("attaque"),...stats("defense")];
  const autres=company.roster.filter(m=>m!==c);
  const faible=candidats.map(nom=>{
    const v=Math.round(Number(valeur(c,"carac",nom))||0),comp=FICHE_VIEW.ficheComparer(v,autres.map(m=>Number(valeur(m,"carac",nom))||0));
    const rang=v>1?comp?.rang??null:null,sur=comp?.sur??0;
    return {nom,faible:rang&&sur>1?(rang-1)/(sur-1):null};
  }).filter(a=>a.faible!=null&&a.faible>.5).sort((a,b)=>b.faible-a.faible)[0];
  let point=null;
  if(faible){
    const noms=items=>[...new Set(items.filter(i=>ficheObjetServira(i,faible.nom)).map(i=>i.name))].slice(0,2).join(", ");
    const salles=ficheSallesPour(state,c,faible.nom);
    const liste={intendance:noms(stock),marchand:noms(marche),entrainement:[...new Set(salles)].slice(0,2).join(", ")};
    if(Object.values(liste).some(Boolean)) point={nom:minuscule(faible.nom),...liste};
  }
  if(!armure&&!arme&&!point) return null;
  return {nombre:[armure,arme,point].filter(Boolean).length,intendant:prenom,de_intendant:FICHE_VIEW.ficheDe(prenom),armure,arme,point};
}

// L'onglet Évolution (Idan, 2026-12-09 : « On divise l'écran en deux. D'un côté un encart avec la stat qui a évolué sur la
// période choisie. De l'autre côté un graph avec l'évolution sur la période. Dans le graph, on peut mettre l'évolution de la
// compagnie ») : les périodes d'« En bref » ; ce qui a monté puis ce qui a baissé (progress-history.js), une arme par
// catégorie et par sens, regroupé en accordéon (« on va regrouper les caracs en accordion par type » ; « Parfait pour les
// 12 accordions » : un type ouvert à la fois, celui de la valeur choisie au départ) ; la courbe de l'XP gagnée sur la
// période par la valeur choisie (la plus forte hausse par défaut ; « Oui pour la courbe en XP ») et celle de la moyenne
// des autres membres qui l'ont (au-dessus de 1, comme partout sur la fiche) ; la cause principale et sa part
// (« Entraînement 56 % »), s'il y en a une de notée. Le choix : FICHE.choix.evolution (oublié en changeant de mercenaire).
const EVOLUTION_JOURS={"7j":7,"30j":30,"3m":91,"12m":365};
const EVOLUTION_ORDRE=["stats","resistances","armes","styles","armures","discretion","aptitudes","animal","ecoles","sorts","camp","metiers"];
// La catégorie d'une valeur, comme l'onglet Compétences la range (character-sheet-copy.json, skills_layout).
function evolutionType(x,layout={}){
  const nom=x.name,armures=(layout.armures||[]).map(a=>a?.nom||a);
  switch(x.group){
    case "stats": return "stats";
    case "resistances": return "resistances";
    case "magic": return "ecoles";
    case "spell": return "sorts";
    case "animal": return "animal";
    case "craft": case "technique": return "metiers";
    case "physiology": return "aptitudes";
    case "martial":
      if((layout.styles_de_combat||[]).includes(nom)) return "styles";
      if(armures.includes(nom)||nom===layout.magie_en_armure) return "armures";
      if((layout.discretion_et_pieges||[]).includes(nom)) return "discretion";
      if((layout.aptitudes||[]).includes(nom)) return "aptitudes";
      return "armes";
    default: return "camp";
  }
}
function ficheEvolution(c){
  const P=typeof campaignRules==="function"?campaignRules().progressRules:null,day=game.campaign?.day;
  if(!P||day==null) return null;
  const choix=FICHE.choix.evolution||(FICHE.choix.evolution={});
  const cle=EVOLUTION_JOURS[choix.periode]?choix.periode:"30j",jours=EVOLUTION_JOURS[cle];
  const periodes=FICHE_VIEW.PERIODES.map(([k,,long])=>({cle:k,court:long.replace(" derniers",""),long,actif:k===cle}));
  const ref=game.referenceData||{},copy=ref.characterSheetCopy?.evolution||{},layout=ref.characterSheetCopy?.skills_layout||{};
  const sort=x=>ref.spells?.rows?.find(r=>r.code===x.name);
  const nomDe=x=>x.group==="spell"?sort(x)?.nom||x.name:x.name;
  const picto=x=>x.group==="magic"?"assets/pictos/ecole-"+FICHE_VIEW.ficheSlug(x.name)+".webp":"";
  const icone=x=>{
    if(x.group==="magic") return picto(x);
    if(x.group==="spell"&&sort(x)?.icone) return "assets/"+sort(x).icone;
    const nom=({"Intelligence":"intelligence","Volonté":"volonte","Charisme":"charisme",
      "Puissance magique":"puissance","Réserve de mana":"mana","Magie en armure":"armure"})[x.name];
    return nom?"assets/fiche/magie/"+nom+".webp":"";
  };
  const typeDe=x=>evolutionType(x,layout);
  const vus=new Set();
  const changes=(c.progress?P.changes(c,day,jours):[]).filter(x=>{
    // Une arme, un métier, une famille d'animaux par catégorie et par sens (progress-history.js, familyOf).
    const famille=P.familyOf(x.name,x.group);
    if(!famille) return true;
    const k=x.group+":"+famille+(x.delta>0?"+":"-");
    if(vus.has(k)) return false;
    vus.add(k); return true;
  });
  const choisie=changes.find(x=>x.key===choix.cle)||changes[0]||null;
  const signe=d=>(d>0?"+":d<0?"−":"")+Math.abs(d).toLocaleString("fr-FR");
  const presents=EVOLUTION_ORDRE.filter(t=>changes.some(x=>typeDe(x)===t));
  const ouvert=choix.groupe==="aucun"?null:presents.includes(choix.groupe)?choix.groupe:choisie?typeDe(choisie):null;
  const groupes=presents.map(t=>{
    const siens=changes.filter(x=>typeDe(x)===t);
    return {cle:t,nom:copy.types?.[t]||t,ouvert:t===ouvert,hausses:siens.filter(x=>x.delta>0).length,baisses:siens.filter(x=>x.delta<0).length,
      lignes:siens.map(x=>({cle:x.key,nom:nomDe(x),picto:picto(x),de:x.from,a:x.to,delta_txt:signe(x.delta),baisse:x.delta<0,actif:x===choisie}))};
  });
  let graphe=null;
  const s=choisie?P.series(c,day,choisie.key,jours,{xp:true}):null;
  if(s){
    // L'XP gagnée depuis le début de la période (depuis son arrivée pour celui qui est arrivé pendant).
    const lui=s.points.map(p=>({day:p.day,value:p.value-s.points[0].value}));
    const autres=(typeof teamCharacters==="function"?teamCharacters():[]).filter(m=>m!==c&&m.progress?.xlast);
    const departs=new Map(autres.map(m=>[m,Math.max(s.from,Number(m.progress.since)||1)]));
    const moyenne=s.points.map(p=>{
      const v=autres.filter(m=>p.day>=departs.get(m)&&(P.valueAt(m,day,choisie.key,p.day)||0)>1)
        .map(m=>P.valueAt(m,day,choisie.key,p.day,{xp:true})-P.valueAt(m,day,choisie.key,departs.get(m),{xp:true}));
      return {day:p.day,value:v.length?v.reduce((a,b)=>a+b,0)/v.length:null};
    });
    const principale=P.causesOf(c,day,choisie.key,jours)[0];
    const courbe=FICHE_VIEW.ficheCourbe(lui,moyenne,{w:676,h:principale?.cause?261:313});
    const date=d=>{ try{ const x=campaignCalendarDate(d,ref); return x.short; }catch{ return `Jour ${d}`; } };
    const connus=moyenne.filter(p=>p.value!=null);
    const dates=s.from===s.to?[s.to]:s.to-s.from<4?[s.from,s.to]:[s.from,Math.round((s.from+s.to)/2),s.to];
    const salle=code=>(ref.campBuildings?.rows||[]).find(r=>r.code===code)?.nom||"";
    const nomCause=k=>k.startsWith("entrainement:")&&salle(k.slice(13))?String(copy.entrainement_salle||"{salle}").replace("{salle}",salle(k.slice(13)))
      :copy.causes?.[k.split(":")[0]]||k;
    graphe={...courbe,icone:icone(choisie),graduations:courbe.graduations.map(g=>({...g,zero:g.valeur===0,valeur:g.valeur.toLocaleString("fr-FR")})),
      releves:courbe.releves.map(p=>({...p,date:date(p.day),xp:signe(Math.round(p.value)),
        autres:p.moyenne==null?null:signe(Math.round(p.moyenne))})),
      nom:nomDe(choisie),genre:copy.types?.[typeDe(choisie)]||"",de:choisie.from,a:choisie.to,
      delta_txt:signe(choisie.delta),baisse:choisie.delta<0,
      xp_txt:signe(Math.round(lui.at(-1).value)),xp_baisse:lui.at(-1).value<0,
      dates:dates.map((d,i)=>({x:Math.round((d-s.from)/Math.max(1,s.to-s.from)*courbe.w),
        texte:d===s.to?"Aujourd’hui":date(d),premier:i===0,dernier:i>0&&d===s.to})),
      compagnie:connus.length?{xp_txt:signe(Math.round(connus.at(-1).value)),baisse:connus.at(-1).value<0}:null,
      cause:principale?.cause?{nom:nomCause(principale.cause),part:Math.round(principale.part*100)}:null};
  }
  return {periodes,periode:periodes.find(p=>p.actif).long,extensible:cle!=="12m",groupes,graphe,selection:choisie&&nomDe(choisie),
    aucune:!changes.length,suivi:Boolean(c.progress)};
}

// L'onglet Contrat, sa partie du haut (Idan, 2026-12-10 : « une partie salaire et analytique de son coût » ; « Je ferais
// 3 colonnes : Dépenses | Recette | Rentabilité ») : ses dépenses (son salaire, sa part du butin, l'entretien de sa
// monture ; son « Rapport qualité-prix », salaire ÷ étoiles ; son rang parmi les salaires de la compagnie ; sa dernière
// augmentation, « il y a X jours » ; ce qui lui a été versé depuis son arrivée et ce que la caisse lui doit encore, « oui,
// important ») ; ses recettes (le camembert : missions, garde du corps, Maison des plaisirs, bois et pierre à leur prix du
// jour) ; sa rentabilité en PO par jour et la balance recettes / dépenses (ledger.js).
const FICHE_CAMEMBERT_R=150;
const CONTRAT_SOURCES=["missions","bodyguard","palace","wood","stone"];
function ficheContrat(c){
  const st=game.campaign,co=st?.company;
  if(!co) return null;
  const R=typeof campaignRules==="function"?campaignRules():null;
  const ref=game.referenceData||{},copy=ref.characterSheetCopy?.contrat||{},day=st.day;
  const n=x=>Math.round(Number(x)||0).toLocaleString("fr-FR");
  const signe=x=>(x>0?"+":x<0?"−":"")+Math.abs(Math.round(x)).toLocaleString("fr-FR");
  const captain=c.id===co.captainId;
  const salaire=captain?0:Math.round(MercenairesTavern.dailySalaryOf(c));
  const part=captain?0:Number(c.contract?.missionShare)||0;
  const etoiles=starRules().personal(c.reputation).stars;
  const salaries=co.roster.filter(m=>m.id!==co.captainId).map(m=>MercenairesTavern.dailySalaryOf(m)).filter(v=>v>0);
  const rang=salaire>0?salaries.filter(v=>v>salaire).length+1:null;
  const S=R?.stableRules,entretien=S?S.mountsOf(st).filter(item=>S.ownerOf(st,item)===c).reduce((a,item)=>a+(Number(S.upkeepOf(item))||0),0):0;
  const date=d=>{ try{ const x=campaignCalendarDate(d,ref); return x.short; }catch{ return `Jour ${d}`; } };
  const ilya=d=>{ const k=Math.max(0,day-d); return k===0?"aujourd’hui":k===1?"hier":`il y a ${k.toLocaleString("fr-FR")} jours`; };
  const hausse=(c.history?.log||[]).filter(e=>e.kind==="salary_raise").at(-1)||null;
  const arrivee=Number(c.contract?.signedDay??c.history?.since??1);
  const L=R?.ledgerRules?.summary(c,day)||null;
  const dette=R?.debtRules?Number(R.debtRules.owedTo(st,c.id))||0:0;
  const camembert=L?FICHE_VIEW.ficheCamembert(CONTRAT_SOURCES.map(k=>({cle:k,nom:copy.sources?.[k]||k,valeur:L.sources[k]})),{r:FICHE_CAMEMBERT_R}):null;
  const recettes=L?.earned||0,depenses=L?.cost||0,haut=Math.max(recettes,depenses)||1;
  const pct=x=>Math.round(x/haut*1000)/10;
  return {
    capitaine:captain,salaire:n(salaire),prime:MercenairesRecruitDialogue.shareText(part),entretien:entretien>0?n(entretien):null,
    qualite_prix:salaire>0&&etoiles>0?(Math.round(salaire/etoiles*10)/10).toLocaleString("fr-FR"):null,etoiles,
    rang:rang?{rang,premier:rang===1,sur:salaries.length}:null,
    verse:L?n(L.paid):"0",dette:dette>0?n(dette):null,
    augmentation:hausse?{date:date(hausse.day),il_y_a:ilya(hausse.day),de:n(hausse.from),a:n(hausse.to)}:null,
    arrivee:{date:date(arrivee),il_y_a:ilya(arrivee)},
    // Le camembert : chaque part (de, a : ses bornes en % du tour) découpe le disque de cuir de sa source (le rendu) ; sa
    // part écrite si elle fait au moins 5 %.
    recettes:{total:n(recettes),camembert:camembert?{r:FICHE_CAMEMBERT_R,parts:camembert.parts.map(p=>({...p,valeur:n(p.valeur),grande:p.pct>=5}))}:null},
    depenses:n(depenses),
    rentabilite:L?.perDay!=null?{txt:signe(L.perDay),baisse:L.perDay<0}:null,
    balance:{recettes_pct:pct(recettes),depenses_pct:pct(depenses),solde:signe(recettes-depenses),perte:recettes<depenses},
    jours:L?L.days.toLocaleString("fr-FR"):"0"
  };
}

// L'onglet Bio (Idan, 2026-12-05), un registre de compagnie à double page : à gauche « Avant la compagnie » (son ancien
// métier en titre, sa culture et son ascendance, sa biographie, son alignement) ; à droite « États de service » (quatre
// chiffres, ou sa ligne d'arrivée tant qu'il n'a fait aucune mission ; ses faits marquants, game-core/history-highlights.js,
// par pages de cinq : les plus lourds d'abord, chaque page du plus récent au plus ancien ; le journal complet).
// La page de faits ouverte : FICHE.choix.faits (oubliée en changeant de mercenaire).
function ficheBio(c,{day=null,choix=FICHE.choix,volet=FICHE.volet}={}){
  const ref=game.referenceData||{},copy=ref.characterSheetCopy?.history||{},reg=copy.register||{};
  const female=isFemale(c);
  const fill=(text,vars={})=>typeof MercenairesRecruitDialogue!=="undefined"?MercenairesRecruitDialogue.fill(String(text||""),vars,female):String(text||"");
  const maj=t=>t?t.charAt(0).toLocaleUpperCase("fr")+t.slice(1):"";
  // Son ancien métier (character-sheet-copy.json, origins) et sa gravure, quand Idan l'a déposée.
  const origin=(ref.characterSheetCopy?.origins||[]).find(r=>r.nom===c.origin)||null;
  const metier=maj(origin?(female?origin.femme:origin.homme):String(c.origin||""));
  // Son ascendance en trois mots, d'après les textes de la phrase d'ascendance : « Sang de troll », « Famille de trolls »,
  // « Enfant d'un troll ».
  const asc=c.ascendance?(ref.characterSheetCopy?.ancestries||[]).find(r=>r.nom===c.ascendance)||null:null;
  const niveau=Number(c.ascendanceLevel)||1;
  const ascendance=!c.ascendance?"":asc&&niveau>=3?"Enfant "+asc.parent:asc&&niveau===2?"Famille "+asc.famille:String(c.ascendance);
  // Une archive sans biographie doit rester telle quelle. Aucune attribution après le décès.
  const b=(day==null||c.biography?.id)&&typeof characterBiography==="function"?characterBiography(c):null;
  // Le calendrier du jeu : « 12 Soldehaut », « 1er Brumecendre ».
  const date=day=>{
    try{ const d=campaignCalendarDate(day,ref); return d.short; }catch{ return ""; }
  };
  const valeurs=new Map((typeof historyCounters==="function"?historyCounters(c,{day}):[]).map(x=>[x.key,x.value]));
  const missions=Number(c.history?.missions)||0;
  const captain=game.campaign?.company?game.campaign.company.captainId===c.id:false;
  const since=Number(c.history?.since??c.contract?.signedDay??1);
  const pages=(typeof historyHighlightPages==="function"?historyHighlightPages(c):[]);
  const n=pages.length,page=Math.max(0,Math.min(n-1,Number(choix.faits)||0));
  const marquant=pages[0]?.[0]||null;
  const journal=ficheJournal(c,date,choix);
  // La date se compose sur sa propre ligne sous le libellé de la recrue.
  const arrivee=captain?reg.founded:reg.joined;
  return {
    bio:{
      metier,ascendance,
      courte:b?.short||"",rumeur:b?.rumor||"",devise:b?.motto||"",
      gravure:origin?.gravure||""
    },
    roue_alignement:typeof renderAlignmentWheel==="function"&&typeof alignmentNames==="function"&&alignmentNames().length
      ?renderAlignmentWheel(alignmentNames(),c.alignment,{interactive:false}):"",
    histoire:{
      recrue:missions===0,
      arrivee:fill(arrivee,{date:""}).replace(/\s*\.$/,""),date:date(since),
      chiffres:(reg.counters||[]).map(k=>{ const v=Number(valeurs.get(k.key))||0;
        return {n:v.toLocaleString("fr-FR"),label:fill(v>1?k.plusieurs:k.un)}; }),
      // Deux faits du même jour partagent leur date : elle n'est écrite qu'au premier.
      faits:(pages[page]||[]).slice().sort((x,y)=>y.day-x.day).map((f,i,l)=>{ const meme=i>0&&l[i-1].day===f.day;
        return {jour:meme?"":`Jour ${Number(f.day).toLocaleString("fr-FR")}`,date:meme?"":date(f.day),texte:ficheInsecable(f.text),
          marquant:f===marquant}; }),
      aucun_fait:!n,vide:copy.empty||"",
      pages:n>1,page:page+1,total:n,prec:page>0,suiv:page<n-1,
      livre:!n?(ref.characterSheetCopy?.origins||[]).find(o=>o.nom==="Érudit")?.gravure||"":"",
      journal:journal.n,ouvert:volet==="journal"
    },
    journal_complet:journal
  };
}

// Le journal complet, pour le volet de droite : toutes les entrées, du plus récent au plus ancien, par pages de
// FICHE_JOURNAL_PAGE (pas de barre de défilement : deux flèches) ; deux entrées du même jour partagent leur date.
// L'espace avant « : ; ! ? » ne coupe pas la ligne (« Sa mission la plus sanglante : 5 adversaires abattus » passait le
// deux-points à la ligne, 2026-12-22).
const ficheInsecable=t=>String(t||"").replace(/ ([?!:;»])/g,"\u00a0$1").replace(/« /g,"«\u00a0");
function ficheJournal(c,date,choix=FICHE.choix){
  const toutes=(c.history?.log||[]).map((e,i)=>({e,i})).sort((a,b)=>b.e.day-a.e.day||b.i-a.i)
    .map(({e})=>({day:e.day,texte:ficheInsecable(typeof historyEntryText==="function"?historyEntryText(c,e):"")})).filter(x=>x.texte);
  const n=toutes.length,pages=Math.max(1,Math.ceil(n/FICHE_JOURNAL_PAGE));
  const page=Math.max(0,Math.min(pages-1,Number(choix.journal)||0));
  const entrees=toutes.slice(page*FICHE_JOURNAL_PAGE,(page+1)*FICHE_JOURNAL_PAGE).map((x,i,l)=>{const meme=i>0&&l[i-1].day===x.day;
    return {jour:meme?"":`Jour ${Number(x.day).toLocaleString("fr-FR")}`,date:meme?"":date(x.day),texte:x.texte};});
  return {entrees,n,pluriel:n>1,page:page+1,pages,plusieurs:pages>1,prec:page>0,suiv:page<pages-1,vide:!n};
}

// L'onglet Magie, sa première partie (Idan, 2026-12-06 : « ses capacités brutes ») : Puissance magique, mana (réserve, mana
// actuel, recharge), Intelligence, Volonté, Charisme, Magie en armure et les entraves de son équipement ; chacun avec sa
// place dans la compagnie (min, médiane, moyenne, max, rang), sans les membres à 1 (« ça fausse la lecture sinon »).
// Les chiffres viennent des règles (game-core/magic.js, doc 12) : rien n'est recalculé ici.
function ficheMagie(c){
  const M=typeof magicRules==="function"?magicRules():null;
  if(!M||typeof sheetEquippedValue!=="function"||typeof FICHE_VIEW==="undefined") return null;
  const unit=m=>({character:m,activeSet:1}),u=unit(c);
  const equipe=typeof teamCharacters==="function"?teamCharacters():[];
  const ARMURE=game.referenceData?.characterSheetCopy?.skills_layout?.magie_en_armure||"Magie en armure";
  const nombre=v=>Math.round(Number(v)||0);
  const place=(v,acces)=>FICHE_VIEW.ficheComparer(v,equipe.map(acces));
  const carac=(cle,nom)=>{const v=nombre(sheetEquippedValue(c,nom));return {cle,nom,valeur:v,compagnie:place(v,m=>sheetEquippedValue(m,nom))};};
  const pm=carac("pm","Puissance magique"),intel=carac("intelligence","Intelligence"),vol=carac("volonte","Volonté"),cha=carac("charisme","Charisme");
  const bonus=Number(game.campaign&&campaignRules().campBuildingEffects?.(game.campaign)?.manaBonus)||0;
  const reserve=nombre(M.manaMax(u)),actuel=Math.min(reserve,nombre(M.currentMana(u))),recharge=M.dailyRecharge(u,bonus);
  const jours=recharge>0&&actuel<reserve?Math.ceil((reserve-actuel)/recharge):0;
  const competence=nombre(M.armorSkill(u));
  const fr=v=>(Math.round(Number(v)*10)/10).toLocaleString("fr-FR",{maximumFractionDigits:1});
  // Les accès à chaque valeur, pour la compagnie (son rang, les trois premiers).
  const acces={pm:m=>sheetEquippedValue(m,"Puissance magique"),intelligence:m=>sheetEquippedValue(m,"Intelligence"),mana:m=>M.manaMax(unit(m)),
    volonte:m=>sheetEquippedValue(m,"Volonté"),charisme:m=>sheetEquippedValue(m,"Charisme"),armure:m=>skillValue(m,"martial",ARMURE)};
  const vue={
    // L'effet de ses sorts : × 2 × Puissance magique / 100 (doc 12), avant la maîtrise du sort.
    pm:{...pm,facteur:(2*pm.valeur/100).toLocaleString("fr-FR",{maximumFractionDigits:2})},
    mana:{nom:"Réserve de mana",valeur:reserve,actuel,plein:actuel>=reserve,pct:reserve?Math.round(actuel/reserve*1000)/10:0,recharge,
      jours,un_jour:jours===1,compagnie:place(reserve,acces.mana)},
    intelligence:intel,
    volonte:{...vol,recharge_pct:nombre(M.rechargePercent(u,bonus))},
    charisme:cha,
    armure:{nom:ARMURE,valeur:competence,compagnie:place(competence,acces.armure),...FICHE_VIEW.ficheEntrave(M.gearPenalty(u),M.armorPenalty(u))}
  };
  vue.tiroir=ficheTiroirMagie(c,vue,{M,u,equipe,fr,acces});
  vue.ecoles=ficheEcolesMagie(c);
  vue.grimoires=ficheGrimoires(c,{M,u,equipe});
  return vue;
}
// Le grimoire (Idan, 2026-12-08 : « un grimoire par école… qui s'affiche au clic. Par défaut l'école avec le plus de
// sorts ») : pour chaque école dont il connaît un sort, dans l'ordre de la roue, « École de… », sa maîtrise, son rang et la
// moyenne de la compagnie (comme la bande : sans les membres à 1), puis ses sorts dans l'ordre du catalogue : l'icône (le
// parchemin, sans le cadre de l'école : « on retire le cadre »), le nom, son type, le coût en mana pour lui (équipement
// compris, comme en combat) et le niveau du sort. Le disque de la roue : les sorts multi-écoles (aucun pour l'instant). La roue choisit lequel se voit
// (ficheReflete).
// La carte d'un sort (Idan, 2026-12-08 : « Grande image de l'icône du sort ; Barre d'xp du sort ; On affiche la
// description du sort avec sa portée et ses dégâts calculés pour le mercenaire ; Ils maîtrisent également ce sort : les
// portraits des autres de la compagnie qui le maîtrisent ») : la grande image (spells.json, illustration ; la petite à
// défaut ; sans icône encore, l'icône de l'école : « Tous les sorts vont avoir une icône. Tu peux mettre un placeholder ») ; son niveau et
// l'XP vers le suivant (la courbe des sorts, game-core/progression.js) ; ses chiffres pour lui, comme l'infobulle du
// grimoire (spellFigures) ; les autres membres qui le connaissent, du plus haut niveau au plus bas.
function ficheGrimoires(c,{M,u,equipe}){
  const rows=game.referenceData?.spells?.rows||[];
  const P=typeof MercenairesProgression!=="undefined"?MercenairesProgression.createProgressionRules({reference:game.referenceData}):null;
  const niveauDe=sp=>Math.max(1,Number(sp?.mastery)||1);
  const xpDe=(m,sp)=>{
    if(!P) return null;
    const v=niveauDe(sp),lvl=Math.floor(v),gardee=Number(m.xp?.spells?.[sp.code]);
    const xp=Number.isFinite(gardee)&&Math.abs(P.continuousLevel(gardee)-v)<1e-6?gardee:P.xpForContinuous(v);
    const bas=P.xpForLevel(lvl),haut=P.xpForLevel(lvl+1),dans=Math.max(0,xp-bas),sur=Math.max(1,haut-bas);
    return {niveau:lvl,suivant:lvl+1,dans:Math.round(dans),sur:Math.round(sur),pct:Math.round(Math.min(1,dans/sur)*1000)/10};
  };
  const prenom=m=>typeof MercenairesRecruitDialogue!=="undefined"?MercenairesRecruitDialogue.firstName(m):m.name;
  // Sa description avec ses valeurs pour lui (spellText : en rouge sur la carte) ; ses autres chiffres dessous (ceux que la
  // description ne cite pas : le mana, la réussite…).
  const texteDe=row=>{
    // Si la fiche fournit une version courte, elle emploie les mêmes valeurs que le catalogue.
    const copie=ficheData()?.rendus?.["m-grimoire"]?.textes;
    const titre=copie?.["effet_"+row.code],description=copie?.["court_"+row.code];
    let resultat="";
    if(titre&&description&&typeof spellText==="function"){
      const effet=spellText(c,{...row,description:titre});
      if(effet.used.has("effet")){
        resultat=effet.parts.map(p=>p.t||p.v).join("");
        row={...row,description};
      }
    }
    const {parts,used}=typeof spellText==="function"?spellText(c,row):{parts:[{t:row.description||""}],used:new Set()};
    if(resultat) used.add("effet");
    const chiffres=typeof spellFigures==="function"?spellFigures(c,row).filter(l=>!used.has(l.cle)):[];
    // Pour le rendu : chaque morceau a t et v (vides s'il n'en a pas), sinon Mustache les chercherait plus haut (t : les textes).
    return {resultat,texte:parts.map(p=>({t:p.t||"",v:p.v||""})),chiffres};
  };
  const autresDe=code=>equipe.filter(m=>m!==c&&m.id!==c.id).map(m=>({m,sp:(Array.isArray(m.spells)?m.spells:[]).find(x=>x.code===code)}))
    .filter(x=>x.sp).sort((a,b)=>niveauDe(b.sp)-niveauDe(a.sp))
    .map(({m,sp})=>({nom:prenom(m),portrait:typeof mercenaryAvatarUrl==="function"?mercenaryAvatarUrl(m,"portrait")||"":"",niveau:Math.floor(niveauDe(sp))}));
  const siens=(Array.isArray(c.spells)?c.spells:[]).map(sp=>({sp,row:rows.find(r=>r.code===sp.code||r.nom===(sp.name||sp.nom))})).filter(x=>x.row);
  const ordre=typeof magicWheelOrder==="function"&&typeof magicSchools==="function"?magicWheelOrder(magicSchools()):[];
  const ecoles=ordre.filter(nom=>siens.some(x=>x.row.ecole===nom)).map(nom=>{
    const valeur=Math.round(Number(sheetEquippedValue(c,nom))||0);
    const sorts=siens.filter(x=>x.row.ecole===nom).sort((a,b)=>rows.indexOf(a.row)-rows.indexOf(b.row)).map(({sp,row})=>({
      code:row.code,nom:row.nom,icone:row.icone?"assets/"+row.icone:"",types:FICHE_VIEW.ficheTypesSort(row),
      mana:Math.round(Number(M.manaCost(u,row.code))||0),niveau:Math.floor(niveauDe(sp)),
      grande:row.illustration?"assets/"+row.illustration:"",xp:xpDe(c,{...sp,code:row.code}),
      action:row.action==="rapide"?"Action rapide":row.action==="principale"?"Action principale":"",
      ...texteDe(row),autres:autresDe(row.code)}));
    return {cle:FICHE_VIEW.ficheSlug(nom),nom,titre:FICHE_VIEW.ficheEcoleDe(nom),valeur,picto:`assets/pictos/ecole-${FICHE_VIEW.ficheSlug(nom)}.webp`,
      compagnie:FICHE_VIEW.ficheComparer(valeur,equipe.map(m=>sheetEquippedValue(m,nom))),sorts};
  });
  return {ecoles,multi:{cle:"multi",sorts:[]}};
}
// La roue des écoles (Idan, 2026-12-08 : « On met les icônes des écoles de magie. On grise celles dont il ne connaît aucun
// sort », « C'est important qu'on puisse voir que Marcel a 80 en feu mais ne connaît aucun sort ») : les neuf écoles dans
// l'ordre de la roue de la fiche classique (chacune en face de ses deux opposées : magicWheelOrder), sa maîtrise avec
// l'équipement (les bagues), connue ou non (knownSchools), et la moyenne des autres membres (sans ceux à 1, comme la bande).
function ficheEcolesMagie(c){
  if(typeof magicSchools!=="function"||typeof magicWheelOrder!=="function") return null;
  const rows=magicSchools(),connues=typeof knownSchools==="function"?knownSchools(c):new Set();
  const autres=(typeof teamCharacters==="function"?teamCharacters():[]).filter(m=>m!==c&&m.id!==c.id);
  const moyenne=nom=>{
    const v=autres.map(m=>Number(sheetEquippedValue(m,nom))||0).filter(x=>x>1);
    return v.length?Math.round(v.reduce((s,x)=>s+x,0)/v.length):null;
  };
  // Ses sorts par école ; choisie par défaut (Idan, 2026-12-08 : « l'école où le mercenaire a le plus de sorts connus »),
  // la meilleure maîtrise à égalité ; aucun sort : aucune école, le disque des sorts multi-écoles.
  const sorts=game.referenceData?.spells?.rows||[],compte=new Map();
  for(const sp of Array.isArray(c.spells)?c.spells:[]){
    const ecole=sorts.find(r=>r.code===sp.code||r.nom===(sp.name||sp.nom))?.ecole||sp.school;
    if(ecole) compte.set(ecole,(compte.get(ecole)||0)+1);
  }
  const ecoles=magicWheelOrder(rows).map(nom=>({nom,cle:FICHE_VIEW.ficheSlug(nom),src:`assets/pictos/ecole-${FICHE_VIEW.ficheSlug(nom)}.webp`,
    valeur:Math.round(Number(sheetEquippedValue(c,nom))||0),connue:connues.has(nom),moyenne:moyenne(nom),sorts:compte.get(nom)||0,
    opposees:schoolOpposites(rows.find(r=>r.nom===nom))}));
  const premiere=[...ecoles].filter(e=>e.connue&&e.sorts).sort((a,b)=>b.sorts-a.sorts||b.valeur-a.valeur)[0];
  for(const e of ecoles) e.choisie=e===premiere;
  return FICHE_VIEW.ficheEcoles(ecoles,FICHE_VIEW.ROUE_ECOLES);
}
// Le tiroir de l'onglet Magie (Idan, 2026-12-07 et 08 : la maquette v6, mise en page par Chatty ; doc 12). À gauche, sa place
// dans la compagnie : la roue des rangs (du centre au bord, du dernier au 1er ; seuls les membres au-dessus de 1 sont
// classés), le milieu de la compagnie, et au survol d'un rang les trois premiers. À droite, le rôle de chaque carac : sa
// progression sur 30 jours, les objets qui jouent (icône, apport ; au survol, leurs stats). Dessous, les conseils de
// l'intendant : pas d'intendant ou aucun sort connu, pas de conseils ; recalculés à partir des données (objets, salles,
// armures, tiers) : un nouvel objet ou une nouvelle salle y entre tout seul.
const FICHE_TIROIR_AXES=[["intelligence","Intelligence"],["pm","Puissance magique"],["mana","Réserve de mana"],["volonte","Volonté"],
  ["charisme","Charisme"],["armure","Magie en armure"]];
const FICHE_ICONES={pm:"puissance",mana:"mana",armure:"armure",intelligence:"intelligence",volonte:"volonte",charisme:"charisme"};
// Les objets qui servent une carac : bottes, ceinture, amulette, cape, gants, culotte, bague, casque (leur caractéristique),
// et les armes qui la servent (bonus_caracteristique ; combat-engine.js, gearBonuses).
function ficheObjetServira(item,stat){
  const ref=game.referenceData||{},nom=item?.name;
  if(!nom) return false;
  for(const key of ["boots","belts","amulets","capes","gloves","pants","rings","helmets"])
    if((ref[key]?.rows||[]).some(r=>r.nom===nom&&r.caracteristique===stat)) return true;
  return (ref.weapons?.rows||[]).some(r=>r.nom===nom&&r.bonus_caracteristique===stat);
}
function ficheTiroirMagie(c,vue,{M,u,equipe,fr,acces}){
  const state=game.campaign,day=state?.day;
  const prenom=m=>typeof MercenairesRecruitDialogue!=="undefined"?MercenairesRecruitDialogue.firstName(m):m.name;
  const signe=v=>(v>0?"+":"−")+fr(Math.abs(v));
  // La roue des rangs : 0 au centre (le dernier, ou à 1 : pas classé), 100 au bord (le 1er) ; le milieu à 50.
  const axes=FICHE_TIROIR_AXES.map(([cle,nom])=>{
    const comp=vue[cle].compagnie,rang=vue[cle].valeur>1?comp?.rang??null:null,sur=comp?.sur??0;
    // Les trois premiers (au survol de son rang ; « premiers » : left et top sont la place de l'étiquette).
    const premiers=equipe.map(m=>({m,v:Math.round(Number(acces[cle](m))||0)})).filter(x=>x.v>1).sort((a,b)=>b.v-a.v).slice(0,3)
      .map((x,i)=>({rang:i+1,premier:i===0,nom:prenom(x.m),valeur:x.v}));
    return {cle,nom,valeur:rang?(sur>1?(sur-rang)/(sur-1)*100:100):0,moy:50,med:null,rang,sur,premier:rang===1,premiers,
      faible:rang&&sur>1?(rang-1)/(sur-1):null};
  });
  // Les six axes classés, Magie en armure comprise (Idan, 2026-12-22 : « Remettre l'armure ») ; Puissance et Mana en court.
  const classement=axes.map(a=>({...a,nom:({pm:"Puissance",mana:"Mana"})[a.cle]||a.nom}));
  const roue=FICHE_VIEW.ficheRoue(classement,FICHE_VIEW.ROUE_RANGS);
  // Le rôle des caracs : la progression sur 30 jours, les objets qui jouent.
  const P=typeof campaignRules==="function"?campaignRules().progressRules:null;
  const changes=P&&day!=null?P.changes(c,day,30):[];
  const delta=nom=>Math.round(changes.find(x=>x.name===nom)?.delta||0);
  const engine=typeof combatEngine==="function"?combatEngine():null;
  // Chaque objet dans sa case, avec le cadre de son tier, comme dans « En bref » ; brut : ce qu'il apporte (négatif : ce
  // qu'il retire, en rouge).
  const objet=(item,brut,effet)=>({nom:item.name,src:(typeof equipmentArt==="function"&&equipmentArt(item))||"",
    cadre:FICHE_VIEW.cadreTier(item.tier),qualite:itemTier(item).nom||"",tier:item.tier?`T${item.tier}`:"",brut,effet,malus:brut<0});
  // Les objets pareils (six bagues de mana ; Idan, 2026-12-08 : « pour voir comment on gère ») : une case, leur nombre et
  // ce qu'ils apportent ensemble.
  const regroupe=liste=>{
    const groupes=new Map();
    for(const o of liste){
      const k=[o.nom,o.tier,o.qualite,o.malus].join("|"),g=groupes.get(k);
      if(g){ g.nombre++; g.brut+=o.brut; }
      else groupes.set(k,{...o,nombre:1});
    }
    return [...groupes.values()].map(o=>({...o,valeur:signe(o.brut),plusieurs:o.nombre>1,
      effet:o.nombre>1?`${o.nombre} × ${o.effet}`:o.effet}));
  };
  // Beaucoup d'objets différents sur une ligne (Idan, 2026-12-08 : « 6 objets différents ! C'est là mon problème ») : à
  // partir de 3, des cases plus petites sur deux rangs, le total au bout ; ce que chacun apporte, au survol.
  const ligneObjets=liste=>{
    const somme=liste.reduce((s,o)=>s+o.brut,0);
    return {objets:liste,nombreux:liste.length>2,total:somme?signe(somme):"0",total_malus:somme<0};
  };
  const objets=nom=>regroupe((engine?.gearBonuses?.(u,nom)||[]).filter(x=>Math.round(x.bonus)).map(x=>objet(x.item,Math.round(x.bonus),
    x.points!=null?`${x.points>0?"+":"−"}${Math.abs(x.points)} points de ${nom}`:`${x.percent>0?"+":"−"}${Math.abs(x.percent)} % de ${nom}`)));
  const pieces=M.gearPenaltyLines?.(u)||[];
  const lignes=FICHE_TIROIR_AXES.map(([cle,nom])=>({cle,nom,progres:delta(nom)?signe(delta(nom)):"—",zero:!delta(nom),baisse:delta(nom)<0,
    ...ligneObjets(cle==="armure"?regroupe(pieces.map(p=>objet(p.item,-p.value,`Gêne ses sorts : −${fr(p.value)} en réussite`))):objets(nom))}));
  return {roue,lignes,l:Object.fromEntries(lignes.map(x=>[x.cle,x])),
    conseils:ficheConseilsMagie(c,vue,{M,u,fr,axes,pieces})};
}
// Les conseils de l'intendant (doc 12 : pas d'intendant, ou aucun sort connu : rien) : l'armure qui gêne encore (sans la
// pièce qui gêne le plus, sa compétence recalculée ; le tier au-dessus ; la Magie en
// armure qui effacerait tout) ; son point faible, s'il est sous le milieu de la compagnie (les objets qui le servent, à
// l'Intendance ou chez le marchand du jour ; la salle construite qui l'entraîne).
function ficheConseilsMagie(c,vue,{M,u,fr,axes,pieces}){
  const state=game.campaign,company=state?.company;
  const intendant=company?.roster?.find(m=>m.id===company.intendantId);
  if(!intendant||!(Array.isArray(c.spells)&&c.spells.length)) return null;
  const prenom=typeof MercenairesRecruitDialogue!=="undefined"?MercenairesRecruitDialogue.firstName(intendant):intendant.name;
  const factor=Number(M.constants?.armorSkill?.factor)||0,skill=Number(M.armorSkill(u))||0;
  const entrave=pieces.reduce((s,p)=>s+p.value,0),reste=v=>Math.max(0,v-factor*skill),avant=Math.round(reste(entrave));
  const minuscule=t=>String(t||"").charAt(0).toLocaleLowerCase("fr")+String(t||"").slice(1);
  const armure={};
  if(avant>0){
    const gains=pieces.map(p=>({p,gain:avant-Math.round(reste(entrave-p.value))})).sort((a,b)=>b.gain-a.gain);
    if(gains[0]?.gain>0) armure.retirer={piece:minuscule(gains[0].p.item.name),gain:gains[0].gain};
    // Le tier au-dessus (son malus plus bas), par son nom.
    for(const {p} of gains){
      let mieux=null;
      const t=Number(p.item.tier)||1,suivant=t<4?itemTier({...p.item,tier:t+1}):null;
      if(suivant?.nom) mieux={label:suivant.nom,mult:Number(suivant.multiplicateur_malus)};
      if(!mieux||!Number.isFinite(mieux.mult)) continue;
      const apres=Math.round(reste(entrave-p.value+p.base*mieux.mult));
      if(apres<avant){ armure.qualite={qualite:mieux.label,apres,avant};break; }
    }
    const n=factor?Math.ceil(entrave/factor-1e-9):0;
    if(n>skill) armure.competence={niveau:n};
  }
  // Son point faible : son moins bon rang, s'il est sous le milieu de la compagnie.
  const faible=axes.filter(a=>a.faible!=null&&a.faible>.5).sort((a,b)=>b.faible-a.faible)[0];
  let point=null;
  if(faible){
    const noms=items=>[...new Set(items.filter(i=>ficheObjetServira(i,faible.nom)).map(i=>i.name))].slice(0,2).join(", ");
    const visite=state.market?.visit&&state.market.visit.day===state.day?state.market.visit:null;
    const salles=ficheSallesPour(state,c,faible.nom);
    const liste={intendance:noms((company.stock||[]).filter(i=>!i.forSale)),marchand:noms((visite?.stock||[]).map(a=>a.item)),
      entrainement:[...new Set(salles)].slice(0,2).join(", ")};
    if(Object.values(liste).some(Boolean)) point={nom:minuscule(faible.nom),cle:faible.cle,...liste};
  }
  const conseilArmure=Object.keys(armure).length?armure:null;
  if(!conseilArmure&&!point) return null;
  return {intendant:prenom,de_intendant:FICHE_VIEW.ficheDe(prenom),armure:conseilArmure,point,deux:Boolean(conseilArmure&&point)};
}

// ---- La pastille d'état ----
// Celle du jeu (rosterStatus) ; libre aujourd’hui et affecté à une salle, la salle où il est (Idan, 2026-12-20 :
// « court. Pas de montant d'xp. Juste "A la meule du ludus" »). Seulement sur la fiche complète. La salle avec son article
// (« La Meule » : « à la Meule »), puis son bâtiment (character-sheet-copy.json, camp.entrainement) ; la salle principale :
// le bâtiment seul (« Au Ludus ») ; une salle d'une école de magie : la salle seule (« À la Salle du Feu »).
function ficheLieuEntrainement(room){
  const batiment=game.referenceData?.characterSheetCopy?.camp?.entrainement?.batiments?.[room?.building];
  if(!batiment) return "";
  const a=t=>t.replace(/^du /,"au ").replace(/^des /,"aux ").replace(/^de la /,"à la ").replace(/^de l’/,"à l’");
  const n=String(room.name||"");
  const salle=/^La /.test(n)?"à la "+n.slice(3):/^Le /.test(n)?"au "+n.slice(3):/^Les /.test(n)?"aux "+n.slice(4)
    :/^L[’']/.test(n)?"à l’"+n.slice(2):"à la "+n;
  const texte=room.code===room.building?a(batiment):room.school?salle:salle+" "+batiment;
  return texte.charAt(0).toLocaleUpperCase("fr")+texte.slice(1);
}
function ficheEtat(c){
  const etat=rosterStatus(c),state=game.campaign;
  if(etat.role?.family!=="training"||etat.label!==etat.role.name||!state) return etat;
  const rules=typeof campaignRules==="function"?campaignRules():null;
  // Sa salle d'entraînement, celle où on l'a affecté (Idan, 2026-12-30) : où il est, en phrase.
  const code=rules?.trainingRoomOf&&state.company.roster.includes(c)?rules.trainingRoomOf(state,c):null;
  const room=code?(rules.trainingRooms?.(state)||[]).find(r=>r.code===code):null;
  const lieu=room?ficheLieuEntrainement(room):"";
  return lieu?{kind:"steward",label:lieu}:etat;
}
// Peut-on lui parler ? La règle du bouton Discuter de sa fiche, la même (FICHE_VIEW.ficheAuCamp sur ficheEtat), et le
// texte de son bouton grisé (rendu v-discuter de la bible, textes.absent) : {ok, raison}. Pour l'icône de discussion des
// cartes de directeur (Idan, 2026-12-27 : « Fait la même regle que le bouton discuter »).
function ficheParlable(c){
  if(!c) return {ok:false,raison:""};
  if(FICHE_VIEW.ficheAuCamp(ficheEtat(c))) return {ok:true,raison:""};
  const textes=ficheData()?.rendus?.["v-discuter"]?.textes||{};
  const t=FICHE_VIEW.ficheTextes({absent:textes.absent||""},{prenom:c.firstName||c.name},
    (modele,donnees)=>Mustache.render(modele,donnees,{},{escape:s=>String(s)}));
  return {ok:false,raison:t.absent};
}

// ---- L'onglet Camp ----
// Les mêmes valeurs que la fiche courte (shownSkillValue, ui.js) : un métier, métier + Artisanat ; Artisanat n'a plus de
// chiffre (Idan, 2026-12-31 : « On fait comme pour les armes, on cache le chiffre »). On exclut aussi le double éventuel
// du mercenaire affiché (fiche ouverte à partir d'une copie de la liste de la compagnie). Le bord de la roue des métiers :
// 200, comme une arme (competences.liste.echelles.metier), ou la plus haute valeur de la compagnie si elle va au-delà.
function ficheCamp(c){
  const autres=(game.campaign?.company?.roster||[]).filter(m=>m!==c&&(c.id==null||m.id!==c.id));
  const val=(m,group,nom)=>{ const v=shownSkillValue(m,group,nom);return Number.isFinite(v)?v:0; };
  const serie=(groupe,noms,bord=100)=>noms.map(nom=>{
    const valeur=val(c,groupe,nom),vals=autres.map(m=>val(m,groupe,nom));
    return {nom,valeur,autres:vals,echelle:Math.max(bord,valeur,...vals)};
  });
  const camp=typeof CAMP_SKILLS!=="undefined"?CAMP_SKILLS:["Transmission du savoir","Intendance","Médecine"];
  const metiers=typeof skillChildren==="function"?skillChildren("Artisanat"):[];
  const bord=Number(game.referenceData?.characterSheetCopy?.competences?.liste?.echelles?.metier)||200;
  const prenom=c.firstName||c.name||"";
  return {
    ...FICHE_VIEW.ficheAtelier(serie("camp",camp),serie("craft",metiers,bord)),
    legende:prenom.length>16?prenom.slice(0,15)+"…":prenom,
    conseil:ficheConseilCamp(c)
  };
}
// Le conseil de l'intendant (Idan, 2026-12-20 : « Marcel, son meilleur fit, c'est ça » ; « Il ferait un bon Doctore
// suffit ») : parmi ce qu'on peut lui proposer aujourd'hui, les choix du menu Discuter (postes libres, corvées où il reste
// une place, apprentissages, enseigner un sort), celui où il vaut le plus (game-core/steward-advice.js : rang dans la
// compagnie × valeur). Chaque choix : toutes les valeurs qui jouent dans ses formules (« toutes les stats qui influent sur
// une fonction / corvée ») ; un maître : les salles construites de son bâtiment (une valeur, leur moyenne), sa Transmission
// du savoir et son Charisme. Comme les conseils de l'onglet Magie : seulement avec un intendant nommé ; ni pour l'intendant
// lui-même, ni pour le capitaine. Textes : character-sheet-copy.json, camp.conseil.
const ficheValeur=(m,nom)=>{
  for(const g of [m?.stats,m?.resistances,m?.skills?.martial,m?.skills?.magic,m?.skills?.animal,m?.skills?.camp,m?.skills?.social,m?.skills?.craft])
    if(g&&nom in g) return Number(g[nom])||0;
  return 0;
};
function ficheConseilCamp(c){
  const state=game.campaign,company=state?.company,copy=game.referenceData?.characterSheetCopy?.camp?.conseil;
  const intendant=company?.roster?.find(m=>m.id===company.intendantId);
  if(!copy||!intendant||intendant===c||c.id===company.captainId||typeof MercenairesStewardAdvice==="undefined") return null;
  const rules=typeof campaignRules==="function"?campaignRules():null;
  const camarades=company.roster.filter(m=>m!==c),v=nom=>m=>ficheValeur(m,nom);
  const choix=[];
  const ajoute=(cle,valeurs,texte,vars={})=>choix.push({key:cle,own:valeurs(c),others:camarades.map(valeurs),texte,vars});
  // Les postes : les salles construites du bâtiment (ce qu'elles travaillent : une école, une stat, une compétence).
  const salles=b=>{const rooms=(rules?.trainingRooms?.(state)||[]).filter(r=>r.building===b&&(r.school||r.trains));
    return m=>rooms.map(r=>r.school?Number(m?.skills?.magic?.[r.school])||0:ficheValeur(m,r.trains));};
  const valeursPoste={steward:m=>[v("Intendance")(m),v("Intelligence")(m)],medic:m=>[v("Médecine")(m)],
    lieutenant:m=>[v("Charisme")(m),v("Intelligence")(m),v("Courage")(m)]};
  for(const P of typeof MercenairesCampPosts!=="undefined"?MercenairesCampPosts.POSTS:[]){
    const s=salles(P.building),t=v("Transmission du savoir");
    valeursPoste[P.key]=P.key==="pleasureMaster"?m=>[v("Charisme")(m),s(m),t(m)]
      :P.key==="trainer"?m=>[v("Compagnon animal")(m),v("Intelligence")(m),v("Charisme")(m),v("Intimidation")(m),s(m),t(m)]
      :m=>[s(m),t(m),v("Charisme")(m)];
  }
  for(const p of fichePostesLibres(c)) if(valeursPoste[p.cle]) ajoute("poste:"+p.cle,valeursPoste[p.cle],copy.poste,{poste:MercenairesCampPosts.postName(p.cle,c,"ligne")});
  // Les corvées : la Force ; au Palais, le Charisme et la réputation (son niveau sur 100 ; Idan : « faut le prendre en compte »).
  const niveaux=(game.referenceData?.reputationStars?.rows||[]).map(r=>Number(r.niveau)||0),max=Math.max(1,...niveaux);
  for(const x of ficheCorvees(c)){
    const course=x.cle.startsWith("corvee:")?x.cle.slice(7):null;
    if(course==="palace"){ const r=campWorkRules("palace");
      ajoute(x.cle,m=>[v("Charisme")(m),100*(Number(r?.reputationLevel?.(m))||1)/max],copy.palace); }
    // Un atelier (Idan, 2026-12-30) : les deux valeurs de son métier, le métier et Artisanat (lumber.js, craftSkill ;
    // Idan, 2026-12-31 : « On fait comme pour les armes ») ; le Labo (Idan, 2027-01-01) : Alchimie et Artisanat.
    else if(course&&campWorkRules(course)?.metier) ajoute(x.cle,m=>[v(campWorkRules(course).metier.competence)(m),v("Artisanat")(m)],copy[course]);
    else if(course) ajoute(x.cle,m=>[v("Force")(m)],copy[course]);
  }
  // Les apprentissages : les valeurs de leur test du matin (spell-study.js, armor-study.js, taming.js).
  const stock=(company.stock||[]).filter(i=>!i.forSale);
  for(const x of ficheApprendre(c)){
    if(x.cle==="apprendre-sort") for(const s of ficheSorts(c)){
      const [sorte,id]=s.cle.split(":"),item=stock.find(i=>String(i.id)===id),spell=item&&typeof manualRules==="function"?manualRules().spellOf(item):null;
      if(!spell) continue;
      if(sorte==="perfectionner") ajoute(s.cle,m=>[v("Intelligence")(m)],copy.perfectionner,{sort:spell.nom});
      else ajoute(s.cle,m=>[v("Intelligence")(m),Number(m?.skills?.magic?.[spell.ecole])||0],copy.sort,{sort:spell.nom});
    }
    else if(x.cle==="aptitude:armor"){ const type=rules?.armorStudy?.nextClass?.(c);
      ajoute(x.cle,m=>[v("Force")(m),v("Endurance")(m)],copy.aptitude,{apprendre:APTITUDE_STUDIES.armor.learn(type)}); }
    // L'empoisonnement (Idan, 2027-01-01) : l'Intelligence et l'Alchimie montrée (Alchimie + Artisanat).
    else if(x.cle==="aptitude:poison")
      ajoute(x.cle,m=>[v("Intelligence")(m),shownSkillValue(m,"craft","Alchimie")||0],copy.aptitude,{apprendre:APTITUDE_STUDIES.poison.learn()});
    else if(x.cle.startsWith("apprivoiser:")){
      const taming=rules?.tamingRules,item=taming?.untamed(c).find(i=>String(i.id)===x.cle.slice(12));
      if(item) ajoute(x.cle,m=>[Number(taming.oddsFor(state,m,item)?.own)||0],copy.monture,{monture:typeof mountName==="function"?mountName(item):item.name});
    }
  }
  // Enseigner un sort : sa Transmission du savoir.
  const etudes=rules?.spellStudy?.studiesOf?.(state)||[];
  for(const x of ficheProfesseurs(c)){
    const study=etudes.find(s=>"professeur:"+s.id===x.cle),eleve=study&&company.roster.find(m=>m.id===study.studentId);
    if(study) ajoute(x.cle,m=>[v("Transmission du savoir")(m)],copy.professeur,{sort:study.spellName,eleve:eleve?MercenairesRecruitDialogue.firstName(eleve):""});
  }
  const best=MercenairesStewardAdvice.bestAdvice(choix);
  if(!best) return null;
  const prenom=MercenairesRecruitDialogue.firstName(c);
  return {titre:ficheFill(c,copy.titre,{de_intendant:FICHE_VIEW.ficheDe(MercenairesRecruitDialogue.firstName(intendant))}),
    texte:ficheFill(c,best.texte,{prenom,...best.vars}),cle:best.key};
}

// ---- Mesures, cuir, cadre ----

// La largeur d'un nom de tag dans la police des plaques (un canvas, mis en cache, refait quand la police est chargée).
function ficheLargeur(texte){
  if(!FICHE.largeurs.has(texte)){
    const ctx=ficheLargeur.ctx||(ficheLargeur.ctx=document.createElement("canvas").getContext("2d"));
    if(!ctx) return null;
    ctx.font=FICHE_VIEW.TAG_POLICE;
    FICHE.largeurs.set(texte,ctx.measureText(texte).width);
  }
  return FICHE.largeurs.get(texte);
}
document.fonts?.load?.(FICHE_VIEW.TAG_POLICE).then(()=>{
  FICHE.largeurs.clear();
  if($("character-dialog")?.open&&game.sheetCharacter) renderFicheComplete(game.sheetCharacter);
}).catch(()=>{});

// Le cuir de la première ligne : le cartouche du nom, le même que sur la fiche au survol et le pop-up (Idan, 2026-12-27,
// réponse D4 : identique) ; la recette de culture-cuirs.js (cartouche) à la hauteur de la barre : la texture du kit de sa
// culture sous son voile, avec les réglages du kit (Design Lab), sinon la texture de sa barre du camp.
function ficheCuir(culture,h){
  const kit=(game.referenceData?.cultureKits?.rows||[]).find(r=>r.culture===culture)||null;
  const f=!kit&&typeof hoverCultureFrame==="function"?hoverCultureFrame(culture):null;
  const barre=f&&typeof HUD_BARS!=="undefined"?HUD_BARS[f.key]:null;
  return CultureCuirs.cartouche(CultureCuirs.source(f?.key,{kit,barre}),h+"px");
}

// Les cuirs teints de la culture (Idan, 2026-12-27 : « On passe tout en mode couleur ») : la recette commune
// (culture-cuirs.js) en variables CSS sur chaque bloc, avec le réglage de la culture fait dans la Design Lab.
function ficheCuirVars(vue){
  if(typeof CultureCuirs==="undefined") return "";
  const reglage=CultureCuirs.deCulture(game.referenceData?.cultureColors?.rows,vue.culture);
  return CultureCuirs.style(reglage,vue.couleur_culture);
}

// La silhouette du cadre exporté (Idan : « en cas de coin rond, on affiche rien en dessous ») : le vide relié au bord de
// l'image (les ombres douces comptent comme du vide) est hors de la fiche, tout le reste dedans. Calculée une fois par image,
// au quart de sa taille ; un masque CSS cache ce qui dépasse. null tant qu'elle n'est pas prête (ou si l'image ne se lit pas).
function ficheMasque(url,pret){
  if(FICHE.masques.has(url)) return FICHE.masques.get(url);
  FICHE.masques.set(url,null);
  const img=new Image();
  img.onload=()=>{
    try{
      const W=Math.max(1,Math.round(img.naturalWidth/4)),H=Math.max(1,Math.round(img.naturalHeight/4));
      const cv=document.createElement("canvas");cv.width=W;cv.height=H;
      const g=cv.getContext("2d",{willReadFrequently:true});g.drawImage(img,0,0,W,H);
      const d=g.getImageData(0,0,W,H),px=d.data,dehors=new Uint8Array(W*H),pile=[];
      const vide=i=>px[i*4+3]<128;
      const pousse=i=>{ if(!dehors[i]&&vide(i)){ dehors[i]=1; pile.push(i); } };
      for(let x=0;x<W;x++){ pousse(x); pousse((H-1)*W+x); }
      for(let y=0;y<H;y++){ pousse(y*W); pousse(y*W+W-1); }
      while(pile.length){
        const i=pile.pop(),x=i%W;
        if(x>0) pousse(i-1); if(x<W-1) pousse(i+1);
        if(i>=W) pousse(i-W); if(i<W*(H-1)) pousse(i+W);
      }
      for(let i=0;i<W*H;i++){ px[i*4]=px[i*4+1]=px[i*4+2]=255; px[i*4+3]=dehors[i]?0:255; }
      g.putImageData(d,0,0);
      FICHE.masques.set(url,cv.toDataURL("image/png"));
      pret();
    }catch(error){ console.warn("Masque du cadre :",error); }
  };
  img.src=url;
  return null;
}

// Le cadre provisoire : une barre dorée autour de la carte et entre ses zones (la bordure et les écarts du gabarit).
function ficheCadreProvisoire(G,V){
  const c=G.carte,b=ficheData().gabarit.carte.bordure;
  const barres=[
    {x:c.x,y:c.y,w:c.w,h:b,sens:"h"},{x:c.x,y:c.y+c.h-b,w:c.w,h:b,sens:"h"},
    {x:c.x,y:c.y,w:b,h:c.h,sens:"v"},{x:c.x+c.w-b,y:c.y,w:b,h:c.h,sens:"v"},
    ...G.separations.map(s=>({...s,sens:s.w<s.h?"v":"h"}))
  ];
  return `<div class="fc-cadre fc-cadre--provisoire" aria-hidden="true">${barres.map(r=>
    `<i class="fc-barre fc-barre--${r.sens}" style="${fichePlace(r,V)}"></i>`).join("")}</div>`;
}

// ---- Le dessin ----

const fichePlace=(r,V)=>`left:${r.x-V.x}px;top:${r.y-V.y}px;width:${r.w}px;height:${r.h}px`;

// Le CSS de base de chaque bloc (comme la bible) : les couleurs et polices de la charte, les petites images (étoiles,
// cœurs) et le parchemin. Dans le jeu, les blocs réagissent à la souris (onglets, flèches, Discuter, bascules). Sur un cuir
// clair (data-cuir, les Grandes cités), le nom en or et le titre à l'encre dans la première ligne, comme la fiche au survol.
// Un titre .raccourci : sa forme courte quand la longue ne tient pas sur sa ligne (ficheRaccourcit).
function ficheBaseCss(){
  const img=Object.entries(ficheData()?.images||{}).map(([k,u])=>`--img-${k.replace(/_/g,"-")}:url("${u}")`).join(";");
  return `:host{all:initial;display:block;position:absolute;inset:0;overflow:hidden}
.carte{position:absolute;left:0;top:0;box-sizing:border-box;overflow:hidden;
--encre:#2c1b10;--encre-2:#64492e;--trait:rgba(93,68,41,.4);--or:#c9a461;--or-clair:#f0d395;--parchemin:#eadcbc;
--police-titre:"Cinzel",Georgia,serif;--police-texte:"EB Garamond",Georgia,serif;${img};--img-parchemin:url("assets/creation/parchemin.webp");
font:400 34px/1.3 var(--police-texte);color:var(--encre);text-align:left}
.carte *,.carte *::before,.carte *::after{box-sizing:border-box}
.onglet,.bouton:not(.bouton--off){cursor:pointer}
.rename-input{width:100%;font:700 80px/1.05 var(--police-texte);color:#2c1b10;background:#eadcbc;border:3px solid #a9814f;border-radius:10px;padding:2px 20px;text-align:center}
.raccourci{white-space:nowrap;overflow:hidden}.raccourci>.court,.raccourci.court>.long{display:none}.raccourci.court>.court{display:inline}
.carte[data-cuir=clair][data-zone=barre] .nom{background:linear-gradient(180deg,#b98a2e 0%,#94681a 55%,#6f4b10 100%);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:#94681a;filter:drop-shadow(0 1px 0 rgba(255,250,235,.7))}
.carte[data-cuir=clair][data-zone=barre] .titre{background:none;-webkit-background-clip:border-box;background-clip:border-box;-webkit-text-fill-color:#2c1d0c;color:#2c1d0c;filter:drop-shadow(0 1px 0 rgba(255,250,235,.55))}`;
}
// Le HTML d'un bloc n'exécute rien : ni script, ni gestionnaire d'événement, ni lien javascript:.
// ---- L'onglet Monture (Idan, 2026-12-21 : « Donc faut ses compétences. Ses montures et quand on clique sur une des
// montures, on a le détail de la monture » ; « Affichons les neufs, ça va vite de faire des montures ») ----
// En haut, Compagnon animal et ses neuf familles (skills.json), comparées à la compagnie au survol : une famille montre
// famille + Compagnon animal, Compagnon animal n'a plus de chiffre (Idan, 2026-12-31 : « Idem pour compagnon animal ») ;
// à gauche, ses montures (l'avatar carré, son nom, son statut) ; à droite, le détail de celle qu'on a choisie (l'avatar
// 9:16, sa fiche, sa chance d'être apprivoisée). Sans avatar pour son type (en attendant ceux d'Idan) : un cadre
// provisoire. Règles : stables.js (avatars, fiche, logement, entretien), taming.js (la Grange) ; mots :
// character-sheet-copy.json, monture.
const ficheRemplir=(modele,vars)=>String(modele||"").replace(/\{(\w+)\}/g,(m,k)=>vars[k]??"");
const MONTURES_PAR_PAGE=4;
function ficheMonture(c){
  const ref=game.referenceData||{},copie=ref.characterSheetCopy?.monture||{},state=game.campaign,company=state?.company;
  const familles=(ref.skills?.rows||[]).filter(r=>r.parent==="Compagnon animal").map(r=>r.nom);
  const val=(m,nom)=>Math.round(Number(shownSkillValue(m,"animal",nom))||0);
  const autres=(company?.roster||[]).filter(m=>m!==c);
  const competences=[{nom:"Compagnon animal",categorie:true},...familles.map(nom=>({nom,valeur:val(c,nom),
    comp:FICHE_VIEW.ficheComparer(val(c,nom),autres.map(m=>val(m,nom)))}))];
  const rules=typeof stableRules==="function"?stableRules():null;
  if(!rules) return {competences,montures:[],detail:null};
  const siennes=(c.items||[]).filter(i=>rules.isMount(i));
  // Une monture d'avant les avatars en reçoit un dès qu'il en existe pour son type (stables.js, giveAvatar).
  if(state) for(const i of siennes) rules.giveAvatar(state,i);
  const icone=typeof gearIcon==="function"?gearIcon("mount"):"";
  const st=copie.statuts||{};
  const statut=i=>i.recovery?st.repos:state&&typeof tamingOf==="function"&&tamingOf(state,i)?st.grange
    :String(c.equipment?.slots?.mount)===String(i.id)?st.equipee:i.tamedBy===c.id?st.apprivoisee:st.a_apprivoiser;
  // La liste se filtre par famille réelle, jamais par un catalogue d'espèces figé.
  const famille=i=>rules.sheetOf(i)?.espece||i.category||"";
  const effectifs=new Map();
  for(const i of siennes) effectifs.set(famille(i),(effectifs.get(famille(i))||0)+1);
  const filtrable=siennes.length>MONTURES_PAR_PAGE&&effectifs.size>1;
  const filtre=filtrable&&effectifs.has(FICHE.choix.familleMonture)?FICHE.choix.familleMonture:"";
  const visibles=filtre?siennes.filter(i=>famille(i)===filtre):siennes;
  const choisie=visibles.find(i=>String(i.id)===String(FICHE.choix.monture))||visibles[0]||null;
  const filtres=[...effectifs].filter(([nom])=>nom).sort(([a],[b])=>a.localeCompare(b,"fr"))
    .map(([nom,n])=>({nom,n,active:nom===filtre}));
  for(const k of competences) k.active=!!choisie&&k.nom===famille(choisie);
  const montures=visibles.map(i=>({id:String(i.id),nom:mountName(i),espece:i.name,statut:statut(i),
    repos:!!i.recovery,liee:!!i.tamedBy,src:rules.avatarOf(i)?.carre||"",icone,choisie:i===choisie}));
  if(!choisie) return {competences,montures,detail:null};
  const row=rules.sheetOf(choisie)||{},feuille=rules.ownSheet(choisie)||{},av=rules.avatarOf(choisie);
  const n=v=>Math.round(Number(v)||0),liste=o=>Object.entries(o||{}).map(([nom,v])=>({nom,valeur:n(v)}));
  // Ses caractéristiques dans l'ordre de la fiche d'un mercenaire (ui.js, STAT_ICONS), quel que soit l'ordre des données.
  const ordre=typeof STAT_ICONS==="object"?Object.keys(STAT_ICONS):[],rang=k=>ordre.includes(k)?ordre.indexOf(k):ordre.length;
  const at=row.attaque,P=copie.particularites||{};
  // Le type de dégâts de son attaque (Idan, 2026-12-24 : plus de pénétration d'armure, l'arme garde ses types), nommé
  // comme sur la carte d'une arme (item-card.js) : Tranchant, Perforant, Contondant.
  const TYPES={tranchante:"Tranchant",perforante:"Perforant",contondante:"Contondant"};
  const penetration=at?Object.entries(at).filter(([k,v])=>TYPES[k.slice(10)]&&n(v)>0).map(([k])=>TYPES[k.slice(10)]).join(" ou "):"";
  const phy=feuille.skills?.physiology||row.physiologie||{};
  const particularites=[phy.Vol===true&&P.vol,row.charge_aerienne==="toujours"&&P.charge,row.charge_aerienne==="montée"&&P.charge_montee,
    phy["Vision nocturne"]===true&&P.vision,n(phy["Régénération"])>0&&ficheRemplir(P.regeneration,{n:n(phy["Régénération"])}),
    row.compagnon===true&&P.compagnon,at?.empoisonne===true&&P.empoisonne,Number(at?.attaques)>1&&ficheRemplir(P.attaques,{n:at.attaques})]
    .filter(Boolean).map(nom=>({nom}));
  const t=typeof tamingRules==="function"?tamingRules():null;
  const apprivoiser=choisie.tamedBy!==c.id&&t&&state&&!t.tooBig(c,choisie)?ficheRemplir(copie.apprivoiser,{p:pct(t.oddsFor(state,c,choisie).chance)}):"";
  const maison=rules.houseWords(rules.houseOf(choisie)).the||"";
  const sk=feuille.skills||{};
  const picto=nom=>typeof statIcon==="function"?statIcon(nom):"";
  const sorts=(feuille.spells||[]).map(s=>{
    const ecole=(ref.spells?.rows||[]).find(x=>(s.code&&x.code===s.code)||x.nom===s.name)?.ecole;
    return {nom:s.name,picto:ecole?"assets/pictos/ecole-"+FICHE_VIEW.ficheSlug(ecole)+".webp":""};
  });
  const seule=siennes.length===1;
  return {competences,montures,seule,filtre,filtrable,filtres,total:siennes.length,plusieurs:!seule,
    pages:montures.length>MONTURES_PAR_PAGE,detail:{id:String(choisie.id),nom:mountName(choisie),espece:row.nom||choisie.name,famille:row.espece||"",
    statut:statut(choisie),etat:choisie.recovery?ficheRemplir(copie.repos?.[choisie.recovery.kind],{n:choisie.recovery.daysLeft}):"",
    alignement:row.alignement||"",entretien:ficheRemplir(copie.entretien,{n:rules.upkeepOf(choisie)}),
    logement:maison.replace(/^(les|le|la|l’)\s*/i,"").replace(/^./,x=>x.toUpperCase()),apprivoiser,
    trop_grand:row.compagnon!==true&&!rules.rides(c,choisie)?copie.trop_grand:"",
    portrait:av?.portrait||"",icone,
    legendeBasse:av?.legende==="bas"||(!av?.legende&&["Dragons","Grands monstres"].includes(famille(choisie))),
    attaque:at?{nom:at.nom,degats:at.sans_degats?"":typeof damageRange==="function"?damageRange(at.degats_pv_base):"",penetration}:null,
    caracs:liste(feuille.stats||row.caracteristiques).map(r=>({...r,icone:picto(r.nom)})).sort((a,b)=>rang(a.nom)-rang(b.nom)),
    resistances:liste(feuille.resistances||row.resistances).map(r=>({...r,icone:picto(r.nom),nom:r.nom.replace(/^Résistance\s+(au|aux|à la|à l’)?\s*/i,"").replace(/^./,x=>x.toUpperCase())})),
    competences:[...liste(sk.martial),...liste(sk.social),...liste(sk.magic)].filter(x=>x.valeur>0),
    sorts,particularites,unSort:sorts.length===1,unTrait:particularites.length===1,
    renommable:typeof renamable==="function"&&renamable(c)}};
}
// Conserver la liste et les deux pages de la fiche indépendantes. La sélection seule
// change le portrait. Les flèches et la molette ne changent jamais l'animal équipé.
function ficheAvatarMonture(root){
  for(const image of root.querySelectorAll("img[data-avatar]")){
    const repli=()=>image.remove();
    image.addEventListener("error",repli,{once:true});
    if(image.complete&&!image.naturalWidth) repli();
  }
}
function ficheBrancherMonture(root){
  ficheAvatarMonture(root);
  for(const nom of root.querySelectorAll(".txt b,.mo-nom")) nom.classList.toggle("long",nom.textContent.length>10);
  const liste=root.querySelector(".mm");
  if(liste){
    const filtre=liste.querySelector("details");
    if(filtre){
      filtre.addEventListener("click",event=>{
        const option=event.target.closest("[data-famille]");
        if(!option) return;
        FICHE.choix.familleMonture=option.dataset.famille;
        renderFicheComplete(game.sheetCharacter);
      });
      filtre.addEventListener("keydown",event=>{
        if(event.key==="Escape"&&filtre.open){
          event.preventDefault();
          event.stopPropagation();
          filtre.open=false;
          filtre.querySelector("summary").focus();
        }
      });
      filtre.addEventListener("focusout",event=>{ if(!filtre.contains(event.relatedTarget)) filtre.open=false; });
    }
    document.fonts?.ready.then(()=>ficheAjusteLibelles(liste));
    const items=[...liste.querySelectorAll(".m")],taille=MONTURES_PAR_PAGE;
    const ouvrir=ficheNavigation(liste,liste.querySelector(".pages"),page=>{
      items.forEach((item,i)=>{ item.hidden=Math.floor(i/taille)!==page; });
      ficheAjusteLibelles(liste);
    });
    ouvrir(Math.floor(items.findIndex(el=>el.classList.contains("m--choisie"))/taille),Math.ceil(items.length/taille));
  }
  const fiche=root.querySelector(".md");
  if(!fiche) return;
  const apercu=fiche.querySelector(".apercu"),stats=fiche.querySelector(".stats");
  function choisir(details){
    if(fiche.classList.contains("solo")) return;
    apercu.hidden=details;
    stats.hidden=!details;
    for(const bouton of fiche.querySelectorAll("[data-vue]"))
      bouton.setAttribute("aria-pressed",String((bouton.dataset.vue==="stats")===details));
  }
  for(const bouton of fiche.querySelectorAll("[data-vue]")) bouton.addEventListener("click",()=>{
    FICHE.choix.statsMonture=bouton.dataset.vue==="stats";
    choisir(FICHE.choix.statsMonture);
    ficheAjusteLibelles(fiche);
  });
  // Mesurer le contenu avant de restaurer la page des caractéristiques.
  stats.hidden=!fiche.classList.contains("solo");
  fichePagesAnimal(apercu);
  choisir(!!FICHE.choix.statsMonture);
  const ajuster=()=>ficheAjusteLibelles(fiche);
  ajuster();
  document.fonts?.ready.then(ajuster);
}

// Les rubriques sont composées de lignes à hauteur fixe. Les garder ensemble si possible.
// Un animal particulièrement fourni garde le titre en tête de chaque page de sa rubrique.
function fichePagesAnimal(zone){
  const nav=zone.querySelector(".pages"),corps=zone.querySelector(".contenu");
  const savoir=corps.querySelector(".savoir"),pas=zone.closest(".solo")?1:2;
  if(savoir){
    const valeurs=[...savoir.querySelectorAll(".val")];
    for(let i=0;i<valeurs.length;i+=pas){
      const ligne=document.createElement("div");
      ligne.className="rangee";
      ligne.append(...valeurs.slice(i,i+pas));
      savoir.append(ligne);
    }
  }
  const blocs=[...corps.children],tient=()=>blocs.reduce((h,b)=>h+b.offsetHeight,0)<=corps.clientHeight;
  if(tient()) return;
  zone.classList.add("dense");
  if(tient()) return;
  nav.hidden=false;
  const limite=corps.clientHeight,pages=[[]];
  let reste=limite;
  function ajouter(el,h){
    if(h>reste&&pages.at(-1).length){ pages.push([]); reste=limite; }
    pages.at(-1).push(el);
    reste-=h;
  }
  for(const bloc of blocs){
    const lignes=[...bloc.querySelectorAll(".rangee")];
    if(bloc.offsetHeight<=limite||lignes.length<2){ ajouter(bloc,bloc.offsetHeight); continue; }
    const hauteur=lignes[0].offsetHeight;
    const titre=bloc.offsetHeight-hauteur*lignes.length,taille=Math.max(1,Math.floor((limite-titre)/hauteur));
    for(let i=0;i<lignes.length;i+=taille){
      const section=bloc.cloneNode(false);
      section.append(bloc.firstElementChild.cloneNode(true),...lignes.slice(i,i+taille));
      ajouter(section,titre+hauteur*Math.min(taille,lignes.length-i));
    }
  }
  const ouvrir=ficheNavigation(zone,nav,page=>{
    corps.textContent="";
    corps.append(...pages[page]);
    ficheAjusteLibelles(corps);
  });
  ouvrir(0,pages.length);
}

// Les gestes de l'onglet (ficheClic) : choisir une de ses montures ; la renommer (le crayon ; stables.js, rename).
function ficheMontureClic(el){
  const c=game.sheetCharacter;
  if(!c) return;
  if(el.dataset.moChoisir){ FICHE.choix.monture=el.dataset.moChoisir; return renderFicheComplete(c); }
  const item=(c.items||[]).find(i=>String(i.id)===el.dataset.moRenommer),ligne=el.closest(".ligne");
  if(!item||!ligne||!renamable(c)) return;
  renameField(ligne,mountName(item),texte=>{
    if(texte!=null&&stableRules()?.rename(game.campaign,item.id,texte)?.ok) saveGame();
    renderFicheComplete(c);
  });
}

// ---- L'onglet Équipement (Idan, 2026-12-21 : « Intègre cet onglet au jeu » ; doc 05, « L'onglet Équipement ») ----
// L'armurerie : tenue sur cuir, bilan sur parchemin et deux vues du tiroir (inventaire et comparaison).
// Les calculs : game-core/equipment-compare.js ; les échanges : deal-ui.js.
const FICHE_EQUIP_ETAT={source:"intendance",type:"",carac:"",tri:"tier",page:0,choisi:null,epingles:[]};
const FICHE_EQUIP_EPINGLES=3,FICHE_EQUIP_PAGE=16;
// Les trois colonnes d'essai restent alignées. Un type de dégâts sous une valeur compte pour une deuxième ligne.
function ficheEquipPages(comparaison){
  const pages=[];
  const taille=l=>l.porte.petit||l.valeurs.some(v=>v.petit)?2:1;
  const total=comparaison.groupes.reduce((n,g)=>n+1+g.lignes.reduce((s,l)=>s+taille(l),0),0);
  // Deux lignes réservées aux flèches uniquement quand on dépasse la page.
  const limite=total>17?15:17;
  let page,reste=0;
  for(const groupe of comparaison.groupes){
    let bloc=null;
    for(const ligne of groupe.lignes){
      const cout=taille(ligne);
      if(reste<cout+(bloc?0:1)){
        page={active:!pages.length,groupes:[]};
        pages.push(page);
        reste=limite;
        bloc=null;
      }
      if(!bloc){
        bloc={nom:groupe.nom,lignes:[]};
        page.groupes.push(bloc);
        reste--;
      }
      bloc.lignes.push(ligne);
      reste-=cout;
    }
  }
  return {...comparaison,pages,serre:total>14,suite:pages.length>1};
}
function ficheEquipRules(){
  return game.equipCompare||(game.equipCompare=MercenairesEquipmentCompare.createEquipmentCompare({engine:combatEngine(),
    effects:equipmentEffectRules(),magic:magicRules(),cards:itemCardRules()}));
}
// Une case : l'image dans le cadre de son tier ; sans image, le picto de l'objet ou de l'emplacement.
function ficheEquipTuile(item,slot=""){
  const src=item&&typeof equipmentArt==="function"?equipmentArt(item)||"":"";
  return {id:item?String(item.id):"",plein:Boolean(item),src,cadre:item?FICHE_VIEW.cadreTier(item.tier):"",
    icone:src?"":gearIcon(gearKind({id:slot||({helmet:"head",ring:"ring_1"})[item?.itemType]||item?.itemType||""},item))};
}
// Ce qu'une carte d'objet dit qu'il améliore (le filtre Carac) : sa caractéristique ; une armure, sa protection.
function ficheEquipCaracs(item,copie){
  const k=itemCardRules()?.card(item);
  if(!k) return [];
  if(k.kind==="armor") return k.resistances.filter(r=>r.value>0).map(r=>copie.caracs_armure?.[r.type]||r.type);
  if(k.kind==="weapon") return k.stat?[k.stat.name]:[];
  return k.stat?[k.stat]:[];
}
function ficheEquipement(c){
  const copie=game.referenceData?.characterSheetCopy?.equipement||{};
  const slots=game.referenceData?.equipmentSlots?.rows||[];
  if(!slots.length||typeof MercenairesEquipmentCompare==="undefined"||!c?.equipment) return null;
  const R=ficheEquipRules(),company=game.campaign?.company,membre=Boolean(company?.roster?.includes(c));
  // Les objets de ce dessin, pour leur carte au survol et pour Équiper.
  const objets=FICHE.equipObjets=new Map();
  const garde=item=>{ if(item) objets.set(String(item.id),item); return item; };
  const nom=i=>typeof itemPublicName==="function"?itemPublicName(i):i.name;
  // La tenue : les 23 emplacements (equipment-slots.json). Leur place est dans le CSS du rendu e-silhouette de la bible
  // ([data-place]) ; le nom sous la case, dans character-sheet-copy.json (courts).
  const cases=slots.map(({id:slot})=>{
    let item=garde(R.porteDans(c,slot)),fantome=false,cible=slot;
    if(!item&&/_off$/.test(slot)){
      const main=R.porteDans(c,slot.replace(/_off$/,"_main"));
      if(main&&(itemCardRules()?.card(main)?.grip||main.grip)==="2 mains"){
        item=main;fantome=true;cible=slot.replace(/_off$/,"_main");
      }
    }
    const label=typeof dealSlotLabel==="function"?dealSlotLabel(slot):slot;
    return {place:slot,slot:cible,court:copie.courts?.[slot]||"",label,nom:item?nom(item):"",fantome,bague:slot.startsWith("ring_"),
      ...ficheEquipTuile(item,slot)};
  });
  const grille={membre,cases};
  const bilan=FICHE_VIEW.ficheBilan(R.bilan(c),copie,R.NOMS);
  if(!membre) return {grille,bilan,tiroir:null};
  // L'inventaire : les siens (ce qu'il possède sans le porter) ou l'Intendance ; ni monture (onglet Monture) ni manuel.
  const etat=FICHE.equip||(FICHE.equip={...FICHE_EQUIP_ETAT,epingles:[]});
  const types=copie.types||[],connus=new Set(types.map(([k])=>k)),rang=new Map(types.map(([k],i)=>[k,i]));
  const portes=new Set(Object.values(c.equipment.slots||{}).filter(x=>x!=null).map(String));
  const siens=(c.items||[]).filter(i=>!portes.has(String(i.id))&&connus.has(i.itemType));
  const stock=(company.stock||[]).filter(i=>!i.forSale&&connus.has(i.itemType));
  const liste=etat.source==="siens"?siens:stock;
  const presents=new Set(liste.map(i=>i.itemType));
  if(etat.type&&!presents.has(etat.type)) etat.type="";
  const parType=liste.filter(i=>!etat.type||i.itemType===etat.type);
  const caracs=[...new Set(parType.flatMap(i=>ficheEquipCaracs(i,copie)))].sort((a,b)=>a.localeCompare(b,"fr"));
  if(etat.carac&&!caracs.includes(etat.carac)) etat.carac="";
  const parNom=(a,b)=>nom(a).localeCompare(nom(b),"fr");
  const tri={tier:(a,b)=>(Number(b.tier)||0)-(Number(a.tier)||0)||parNom(a,b),nom:parNom,
    type:(a,b)=>(rang.get(a.itemType)??99)-(rang.get(b.itemType)??99)||(Number(b.tier)||0)-(Number(a.tier)||0)||parNom(a,b)}[etat.tri]||parNom;
  const filtres=parType.filter(i=>!etat.carac||ficheEquipCaracs(i,copie).includes(etat.carac)).sort(tri);
  // Les épinglés (les siens et l'Intendance) : ceux qui existent encore.
  const tous=new Map([...siens,...stock].map(i=>[String(i.id),i]));
  const epingles=etat.epingles.map(id=>tous.get(id)).filter(Boolean);
  etat.epingles=epingles.map(i=>String(i.id));
  const epingle=new Set(etat.epingles);
  etat.page=Math.max(0,Math.min(etat.page,Math.ceil(filtres.length/FICHE_EQUIP_PAGE)-1));
  const debut=etat.page*FICHE_EQUIP_PAGE,fin=Math.min(filtres.length,debut+FICHE_EQUIP_PAGE);
  const visibles=filtres.slice(debut,fin);
  const choisi=visibles.find(i=>String(i.id)===etat.choisi)||null;
  const carte=item=>({...ficheEquipTuile(garde(item)),nom:item?nom(item):"",
    categorie:item?(itemCardRules()?.card(item)?.category||item.category||""):""});
  const essai=(items)=>{
    const slot=R.emplacement(c,items[0]);
    let range="";
    if(items.length===1&&items[0].itemType==="weapon"){
      const apres=R.essayer(c,slot,items[0]);
      const autre=Object.keys(c.equipment.slots||{}).find(k=>k!==slot&&R.porteDans(c,k)&&!R.porteDans(apres,k));
      if(autre) range=nom(R.porteDans(c,autre));
    }
    return {range,porte:carte(R.porteDans(c,slot)),...ficheEquipPages(FICHE_VIEW.ficheComparaison(R.comparer(c,items),copie))};
  };
  return {grille,bilan,tiroir:{
    court:filtres.length>0&&filtres.length<=8,seul:filtres.length===1,multiple:filtres.length>FICHE_EQUIP_PAGE,
    debut:debut+1,fin,avant:debut>0,apres:fin<filtres.length,
    siens:etat.source==="siens",compte:filtres.length,epingles:epingles.length,
    types:[{cle:"",nom:copie.tout||"",on:!etat.type},...types.filter(([k])=>presents.has(k)).map(([k,n])=>({cle:k,nom:n,on:etat.type===k}))],
    caracs:[{cle:"",nom:copie.carac||"",on:!etat.carac},...caracs.map(n=>({cle:n,nom:n,on:etat.carac===n}))],
    tris:(copie.tris||[]).map(([k,n])=>({cle:k,nom:n,on:etat.tri===k})),
    objets:visibles.map(i=>({...ficheEquipTuile(garde(i)),nom:nom(i),epingle:epingle.has(String(i.id)),choisi:i===choisi})),
    impact:choisi?{...essai([choisi]),choisi:carte(choisi),epingle:epingle.has(String(choisi.id))}:null,
    comp:epingles.length?{...essai(epingles),tete:epingles.map(carte),vides:Array.from({length:FICHE_EQUIP_EPINGLES-epingles.length},()=>({}))}
      :{tete:[],vides:Array.from({length:FICHE_EQUIP_EPINGLES},()=>({})),groupes:[]}
  }};
}
// Épingler : trois au plus ; un objet d'un autre emplacement commence une nouvelle comparaison.
function ficheEquipEpingler(c,id){
  const etat=FICHE.equip||(FICHE.equip={...FICHE_EQUIP_ETAT,epingles:[]}),R=ficheEquipRules();
  if(etat.epingles.includes(id)){ etat.epingles=etat.epingles.filter(x=>x!==id); return; }
  const item=FICHE.equipObjets?.get(id),premier=FICHE.equipObjets?.get(etat.epingles[0]);
  if(!item) return;
  if(premier&&R.emplacement(c,premier)!==R.emplacement(c,item)) etat.epingles=[];
  etat.epingles=[...etat.epingles,id].slice(-FICHE_EQUIP_EPINGLES);
}
// Les gestes de l'onglet, dans les bulles de ses blocs : une case porte un menu d'échange (deal-ui.js) ; les poignées
// ouvrent le tiroir sur Inventaire ou Comparer ; les filtres, le tri, le choix et l'épingle redessinent la fiche ; Équiper
// ouvre le menu de l'objet. Au survol d'un objet, sa carte (item-card-ui.js).
function ficheEquipBrancher(root){
  const c=()=>game.sheetCharacter,redessine=()=>{
    if(typeof hideItemCard==="function") hideItemCard();
    if(c()) renderFicheComplete(c());
  };
  const ouvert=root.getElementById("eq-ouvert");
  const ajuste=()=>{
    if(!root.host.isConnected) return;
    // Le tiroir superposé masque aussi les cases portées pour la navigation au clavier.
    const tenue=ouvert&&root.host.closest(".fc-scene")?.querySelector('[data-bloc="e-silhouette"]');
    if(tenue) tenue.inert=ouvert.checked;
    for(const el of root.querySelectorAll("[data-ajuste]")){
      if(!el.clientWidth) continue;
      el.style.fontSize="";
      if(el.scrollWidth>el.clientWidth)
        el.style.fontSize=Math.floor(parseFloat(getComputedStyle(el).fontSize)*el.clientWidth/el.scrollWidth)+"px";
    }
  };
  requestAnimationFrame(ajuste);
  document.fonts?.ready.then(ajuste);
  const tourne=(table,sens)=>{
    const feuilles=[...table.querySelectorAll(".feuille")],index=feuilles.findIndex(el=>!el.hidden);
    if(!feuilles[index+sens]) return;
    feuilles[index].hidden=true;
    feuilles[index+sens].hidden=false;
    const nav=table.querySelector("nav");
    nav.firstElementChild.hidden=index+sens===0;
    nav.lastElementChild.hidden=index+sens===feuilles.length-1;
    nav.querySelector("span").textContent=(index+sens+1)+" / "+feuilles.length;
    ajuste();
  };
  const sac=root.querySelector(".sac");
  if(sac) root.addEventListener("wheel",event=>{
    const table=event.target.closest(".impact,.comp")?.querySelector(".tableau");
    if(!event.deltaY||!(table||sac.contains(event.target))||event.target.closest("select")) return;
    event.preventDefault();
    event.stopPropagation();
    if(event.timeStamp-(FICHE.equip?.dernierCran??-Infinity)<140) return;
    if(FICHE.equip) FICHE.equip.dernierCran=event.timeStamp;
    const sens=Math.sign(event.deltaY);
    if(table) tourne(table,sens);
    else sac.querySelector('[data-eq="page:'+sens+'"]:not([hidden])')?.click();
  },{passive:false});
  root.addEventListener("click",event=>{
    const tour=event.target.closest("[data-tour]");
    if(tour){ tourne(tour.closest(".tableau"),Number(tour.dataset.tour)); return; }
    const m=c(),cible=event.target?.closest?.("[data-eq-case],[data-eq-echange],[data-eq-poignee],[data-eq]");
    if(!cible||!m) return;
    if(cible.dataset.eqCase){
      if(!game.campaign?.company?.roster?.includes(m)||typeof sheetDealMenu!=="function") return;
      event.stopPropagation();
      openDealMenu(cible,sheetDealMenu(m,cible.dataset.eqCase));
      return;
    }
    if(cible.hasAttribute("data-eq-echange")){ event.stopPropagation(); runOwnMove({member:m.id,swap:true}); return; }
    if(cible.dataset.eqPoignee){
      const onglet=root.getElementById("eq-"+cible.dataset.eqPoignee);
      if(ouvert?.checked&&onglet?.checked){ ouvert.click(); ajuste(); return; }
      if(onglet&&!onglet.checked) onglet.click();
      if(ouvert&&!ouvert.checked) ouvert.click();
      ajuste();
      return;
    }
    const [action,valeur=""]=String(cible.dataset.eq).split(/:(.*)/s);
    const etat=FICHE.equip||(FICHE.equip={...FICHE_EQUIP_ETAT,epingles:[]});
    if(action==="equiper"){
      event.stopPropagation();
      const siens=etat.source==="siens";
      openDealMenu(cible,siens?inventoryDealMenu(m,valeur):memberStockMenu(m,valeur));
      return;
    }
    if(action==="fermer"){ ouvert.click(); ajuste(); return; }
    if(action==="source"){ etat.source=valeur;etat.type="";etat.carac="";etat.choisi=null;etat.page=0; }
    else if(action==="page"){ etat.page+=Number(valeur);etat.choisi=null; }
    else if(action==="choisir") etat.choisi=etat.choisi===valeur?null:valeur;
    else if(action==="epingle") ficheEquipEpingler(m,valeur);
    else return;
    redessine();
  });
  root.addEventListener("change",event=>{
    const select=event.target?.closest?.("[data-eq-select]");
    if(!select) return;
    const etat=FICHE.equip||(FICHE.equip={...FICHE_EQUIP_ETAT,epingles:[]});
    etat[select.dataset.eqSelect]=select.value;
    if(select.dataset.eqSelect==="type") etat.carac="";
    etat.page=0;
    etat.choisi=null;
    redessine();
  });
  const tuile=event=>event.target?.closest?.("[data-item]");
  const montre=el=>{
    const item=FICHE.equipObjets?.get(el.dataset.item);
    if(!item||typeof showItemCard!=="function") return;
    if(!el.querySelector("template.item-card-template")) el.insertAdjacentHTML("beforeend",gearTooltip(item));
    showItemCard(el);
  };
  root.addEventListener("mouseover",event=>{ const el=tuile(event); if(el) montre(el); });
  root.addEventListener("mouseout",event=>{ const el=tuile(event); if(el&&!el.contains(event.relatedTarget)) hideItemCard(); });
  root.addEventListener("focusin",event=>{ const el=tuile(event); if(el) montre(el); });
  root.addEventListener("focusout",event=>{ if(tuile(event)) hideItemCard(); });
}

function ficheNettoie(html){
  const t=document.createElement("template");t.innerHTML=html;
  for(const el of t.content.querySelectorAll("script,iframe,object,embed,link,meta,base,form")) el.remove();
  for(const el of t.content.querySelectorAll("*")) for(const a of [...el.attributes]) if(/^on/i.test(a.name)||/^\s*javascript:/i.test(a.value)) el.removeAttribute(a.name);
  // La bulle du jeu, pas celle du navigateur (Idan : pas de title natif) : le title d'un bloc de la bible devient data-bulle
  // (picto-ui.js la trouve dans la bulle du bloc) ; une icône seule garde son nom pour les lecteurs d'écran (aria-label).
  // Une bulle qui répète le texte de l'élément (« Discuter » sur Discuter) ne dit rien : pas de bulle.
  for(const el of t.content.querySelectorAll("[title]")){
    const texte=el.getAttribute("title");el.removeAttribute("title");
    if(!texte||texte.trim()===el.textContent.trim()) continue;
    if(!el.hasAttribute("data-bulle")) el.setAttribute("data-bulle",texte);
    if(!el.hasAttribute("aria-label")&&!el.textContent.trim()) el.setAttribute("aria-label",texte);
  }
  return t.innerHTML;
}

function ficheNavigation(zone,nav,afficher){
  const precedent=nav.querySelector('[data-tour="-1"]'),suivant=nav.querySelector('[data-tour="1"]');
  let page=0,total=1,derniereMolette=-Infinity;
  const ouvrir=(n,nb=total)=>{
    total=Math.max(1,nb);
    page=Math.max(0,Math.min(total-1,n));
    nav.hidden=total===1;
    precedent.hidden=page===0;
    suivant.hidden=page===total-1;
    nav.querySelector("span").textContent=afficher(page)||`${page+1} / ${total}`;
  };
  nav.addEventListener("click",event=>{
    const bouton=event.target.closest("[data-tour]");
    if(bouton) ouvrir(page+Number(bouton.dataset.tour));
  });
  zone.addEventListener("wheel",event=>{
    if(!event.deltaY||total<=1) return;
    event.preventDefault();
    event.stopPropagation();
    if(event.timeStamp-derniereMolette<150) return;
    derniereMolette=event.timeStamp;
    ouvrir(page+Math.sign(event.deltaY));
  },{passive:false});
  return ouvrir;
}

// Le registre garde ses lignes entières, même pour les familles très fournies.
// L'ouverture d'une famille en bas de page doit aussi révéler ses premières valeurs.
function fichePagesEvolution(root){
  const zone=root.querySelector(".zone");
  if(!zone) return;
  const lignes=[...zone.querySelectorAll(".liste button")];
  const taille=lignes.length<=10?10:9;
  const pages=[];
  for(let i=0;i<lignes.length;){
    let fin=Math.min(lignes.length,i+taille);
    if(fin<lignes.length&&lignes[fin-1].hasAttribute("data-ouvert")) fin--;
    pages.push(lignes.slice(i,fin));
    i=fin;
  }
  const cible=zone.querySelector("[data-actif]")||zone.querySelector("[data-ouvert]");
  const ouvrir=ficheNavigation(zone,zone.querySelector("nav"),page=>{
    for(const ligne of lignes) ligne.hidden=!pages[page].includes(ligne);
    ficheAjusteLibelles(zone);
  });
  ouvrir(pages.findIndex(page=>page.includes(cible)),pages.length);
}

// Les relevés anciens sont hebdomadaires. Même avec une fiche mise à l'échelle,
// la sonde choisit la date la plus proche et ne crée pas de points intermédiaires.
function ficheSondeEvolution(root,graphe){
  const trace=root.querySelector(".trace"),points=graphe?.releves;
  if(!trace||!points?.length) return;
  const bulle=trace.querySelector(".bulle"),repere=trace.querySelector(".repere");
  const [perso,moyenne]=bulle.querySelectorAll("div");
  let index=-1;
  const cacher=()=>{ index=-1; bulle.hidden=repere.hidden=true; };
  const montrer=i=>{
    if(index===i) return;
    index=i;
    const p=points[i];
    bulle.hidden=repere.hidden=false;
    repere.style.left=p.x+"px";
    repere.firstElementChild.style.top=p.y+"px";
    moyenne.hidden=repere.lastElementChild.hidden=p.autres==null;
    bulle.querySelector("h4").textContent=p.date;
    perso.querySelector("b").textContent=p.xp+" XP";
    if(p.autres!=null){
      repere.lastElementChild.style.top=p.yAutres+"px";
      moyenne.querySelector("b").textContent=p.autres+" XP";
    }
    bulle.style.left=(p.x>graphe.w/2?p.x-bulle.offsetWidth-24:p.x+24)+"px";
    ficheAjusteLibelles(bulle);
  };
  const sonder=e=>{
    const rect=trace.getBoundingClientRect();
    const x=(e.clientX-rect.left)*graphe.w/rect.width;
    montrer(points.reduce((best,p,i)=>Math.abs(p.x-x)<Math.abs(points[best].x-x)?i:best,0));
  };
  trace.addEventListener("pointermove",sonder);
  trace.addEventListener("pointerdown",sonder);
  trace.addEventListener("pointerleave",cacher);
  trace.addEventListener("blur",cacher);
  trace.addEventListener("keydown",event=>{
    if(event.key==="Escape") return cacher();
    if(!["ArrowLeft","ArrowRight","Home","End"].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    const dernier=points.length-1;
    if(event.key==="Home"||event.key==="End") montrer(event.key==="Home"?0:dernier);
    else if(event.key==="ArrowLeft") montrer(index<0?dernier:Math.max(0,index-1));
    else montrer(Math.min(dernier,index+1));
  });
}


// Le nombre de sorts visibles reste indépendant de la longueur des noms. Les portraits
// ont leur propre pagination, sans perdre la page du grimoire quand on revient aux écoles.
function fichePagesMagie(root){
  for(const zone of root.querySelectorAll(".gr-zone,.c-bas")){
    const sorts=zone.classList.contains("gr-zone"),taille=sorts?5:2;
    const lignes=[...zone.querySelectorAll(sorts?".sort":".c-perso")];
    zone.classList.toggle("dense",lignes.length>2);
    let initial=true;
    const ouvrir=ficheNavigation(zone,zone.querySelector(".pages"),page=>{
      const debut=page*taille,fin=Math.min(debut+taille,lignes.length);
      lignes.forEach((ligne,i)=>{ ligne.hidden=i<debut||i>=fin; });
      if(!initial) ficheAjusteLibelles(zone);
      return sorts?`${debut+1} à ${fin} sur ${lignes.length}`:"";
    });
    const selection=sorts?lignes.findIndex(l=>root.getElementById(l.dataset.suit)?.checked):0;
    ouvrir(Math.floor(Math.max(selection,0)/taille),Math.ceil(lignes.length/taille));
    initial=false;
  }
  // Texte long : colonnes de lignes entières. On ne mesure que le sort ouvert.
  for(const lecture of root.querySelectorAll(".lecture")){
    const texte=lecture.querySelector(".colonnes"),nav=lecture.querySelector(".pages");
    const ouvrir=ficheNavigation(lecture,nav,page=>{ texte.scrollLeft=page*texte.clientWidth; });
    const mesurer=()=>{
      if(!texte.clientWidth) return;
      nav.hidden=true;
      if(texte.scrollWidth>texte.clientWidth+1) nav.hidden=false;
      ouvrir(0,Math.round(texte.scrollWidth/texte.clientWidth));
    };
    const radio=lecture.closest(".c-carte").previousElementSibling;
    radio.addEventListener("change",mesurer);
    if(radio.checked) requestAnimationFrame(mesurer);
    if(document.fonts?.status==="loading") document.fonts.ready.then(()=>{ if(radio.checked) mesurer(); });
  }
}
function ficheAjusteLibelles(zone){
  const lignes=[...zone.querySelectorAll("[data-mesure],.s-nom,.s-type,.gr-titre,.gr-place,.l-role,.l-nom,.so-choix:checked+.c-carte .c-perso figcaption,.bloc .nom,.bloc .mots,.legende b")];
  const visibles=lignes.filter(el=>el.clientWidth);
  for(const el of visibles){ el.style.fontSize=""; el.style.transform=""; }
  // Mesurer ensemble avant de modifier les tailles (un grimoire peut compter 90 sorts).
  const longs=visibles.filter(el=>el.scrollWidth>el.clientWidth+1);
  const tailles=longs.map(el=>Math.floor(parseFloat(getComputedStyle(el).fontSize)*el.clientWidth/el.scrollWidth));
  longs.forEach((el,i)=>{ el.style.fontSize=Math.max(24,tailles[i])+"px"; });
  for(const el of longs) if(el.matches("[data-mesure],.s-nom,.s-type,.l-role")&&el.scrollWidth>el.clientWidth+1){
    el.style.transformOrigin="left";
    el.style.transform="scaleX("+(el.clientWidth/el.scrollWidth)+")";
  }
}

// Le Mémorial utilise aussi les pages du livre, sans les contrôles de la fiche en cours.
// Les blocs de la fiche ont chacun leur Shadow DOM et une toile au double
// de la résolution du jeu. Garder les ancrages, les grilles et le portail.
// .autres désigne aussi des courbes SVG, sans rapport avec les infobulles.
const FICHE_TIP_CSS=`
.carte :is(.t-bulle,.autres,.e-autres,.ec-bulle,.top3,.o-survol):not(svg *){
  background:#2c1f14;border:2px solid #b38c48;border-radius:10px;box-shadow:0 10px 24px #0008;
  color:#efe1c2;font:500 34px/1.18 var(--police-texte);text-align:left;overflow-wrap:anywhere}
.carte .t-bulle b,.carte .ec-bulle b{font:700 42px/1.15 var(--police-texte);color:#f0d395}
.carte .e-autres strong,.carte .autres .rang,.carte .t-bulle small{text-align:left}`;
function fichePeindreBloc(host,b,vue){
  const data=ficheData(),r=data.rendus[b.id];
  if(!r||!String(r.html||"").trim()) return;
  const v={...vue,t:FICHE_VIEW.ficheTextes(r.textes,vue,(modele,donnees)=>Mustache.render(modele,donnees,{},{escape:s=>String(s)}))};
  let html="";
  try{ html=ficheNettoie(Mustache.render(String(r.html),v)); }catch(error){ console.warn("Fiche complète, bloc "+b.id+" :",error); return; }
  const css=s=>String(s||"").replace(/<\/style/gi,"<\\/style");
  const root=host.attachShadow({mode:"open"});
  if(typeof listenTips==="function") listenTips(root);
  root.innerHTML=`<style>${ficheBaseCss()}\n${css(data.css_commun)}\n${css(r.css)}\n${FICHE_TIP_CSS}</style><div class="carte" data-zone="${esc(b.zone)}"${vue.cuir_clair?' data-cuir="clair"':""} style="width:${b.w}px;height:${b.h}px;--culture:${vue.couleur_culture||"#2c1b10"};${esc(ficheCuirVars(vue))}">${html}</div>`;
  return root;
}

function fichePeindre(host,b,vue){
  const root=fichePeindreBloc(host,b,vue);
  if(!root) return;
  // Les bascules (set 1 / set 2, 7j / 30j / 3m / 12m) gardent leur choix quand la fiche se redessine ; une case (le tiroir de
  // l'onglet Magie) le garde aussi d'un mercenaire à l'autre (FICHE.cases).
  const choix=FICHE.choix[b.id]||(FICHE.choix[b.id]={});
  for(const radio of root.querySelectorAll("input[type=radio]")) if(choix[radio.name]===radio.id&&!radio.disabled) radio.checked=true;
  for(const c of root.querySelectorAll("input[type=checkbox]")) c.checked=Boolean(FICHE.cases[b.id+"/"+c.id]);
  // Un dessin qui se clique comme une étiquette (la jauge d'une école, dans la roue de l'onglet Magie) : data-coche, l'id
  // de la case ou du bouton radio qu'il coche.
  root.addEventListener("click",event=>{
    const cible=event.target?.closest?.("[data-coche]"),input=cible?root.getElementById(cible.dataset.coche):null;
    if(input&&!input.disabled&&!input.checked) input.click();
    // Une flèche de liste (data-defile-vers : -1 vers le haut, 1 vers le bas) : sa liste défile d'un élément.
    const fleche=event.target?.closest?.("[data-defile-vers]"),liste=(fleche?.closest("[data-defile-zone]")||fleche?.parentElement)?.querySelector("[data-defile]");
    if(liste) liste.scrollBy({top:Math.sign(Number(fleche.dataset.defileVers)||0)*(liste.firstElementChild?.offsetHeight||100),behavior:"smooth"});
  });
  if(b.id==="h-journal"||b.id==="volet-journal") ficheFeuilleter(root,b.id);
  if(b.id==="b-equipement") ficheAvatarMonture(root);
  if(b.id==="mo-montures"||b.id==="mo-detail") ficheBrancherMonture(root);
  if(b.id==="ev-liste") fichePagesEvolution(root);
  if(b.id==="ev-graphe") ficheSondeEvolution(root,vue.evolution?.graphe);
  if(b.id.startsWith("ev-")){
    const mesurer=()=>{ if(host.isConnected) ficheAjusteLibelles(root); };
    requestAnimationFrame(mesurer);
    document.fonts?.ready.then(mesurer);
  }
  if(b.id==="m-grimoire") fichePagesMagie(root);
  if(b.id==="m-stats"){
    const details=root.getElementById("details"),avis=root.getElementById("avis");
    const actualiser=()=>{
      if(!details?.checked&&avis){ avis.checked=false; FICHE.cases["m-stats/avis"]=false; }
      ficheSerre(root);
      ficheRaccourcit(root);
    };
    details?.addEventListener("change",actualiser);
    avis?.addEventListener("change",actualiser);
    // Pendant sa descente, le tiroir passe sous le cadre : Chrome repeint ces bords du cadre en basse qualité, pour la
    // fluidité, et ne les repeint pas ensuite (Idan, 2026-12-22 : « Quand je déploie, le cadre devient flou... » ; « Reste
    // flou » une fois refermé). La descente ou la remontée finie, le cadre est repeint.
    root.querySelector(".coulisse")?.addEventListener("transitionend",event=>{
      if(event.propertyName==="height") ficheRepeintCadre(host);
    });
  }
  // Le volet de l'intendant se mesure une fois déplié, quand son contenu a une hauteur.
  root.querySelector(".kc")?.addEventListener("toggle",event=>{
    if(event.target.open) ficheSerre(root);
    ficheRaccourcit(root);
  });
  for(const liste of root.querySelectorAll("[data-defile]")) ficheDefile(liste);
  if(/^e-(silhouette|bilan|tiroir)$/.test(b.id)) ficheEquipBrancher(root);
  root.addEventListener("change",event=>{
    const input=event.target;
    if(input?.type==="radio"&&input.checked){ if(b.id==="b-progres") ficheAjusteLibelles(root); choix[input.name]=input.id; ficheReflete(host.closest(".fc-scene")); }
    if(input?.type==="checkbox") FICHE.cases[b.id+"/"+input.id]=input.checked;
  });
  return root;
}

// La fiche complète de c dans la fenêtre de la fiche ; false (et la fiche classique reste visible) si elle ne peut pas
// s'afficher : données ou moteur absents, ou une erreur (signalée dans la console).
function renderFicheComplete(c){
  const data=ficheData(),box=$("fiche-complete"),dialog=$("character-dialog");
  if(!data||!box||typeof Mustache==="undefined"||typeof FICHE_VIEW==="undefined"){ dialog?.classList.remove("fc-on"); return false; }
  try{ return ficheDessiner(c,data,box,dialog); }
  catch(error){ console.warn("Fiche complète :",error); dialog.classList.remove("fc-on"); return false; }
}
function ficheDessiner(c,data,box,dialog){
  // Une fiche qui s'ouvre commence sur l'onglet par défaut (« En bref ») ; changer de mercenaire garde l'onglet.
  if(!dialog.open){ FICHE.onglet=null; FICHE.volet=null; }
  // Un autre mercenaire (les flèches) : la bulle de l'ancien remonte.
  if(FICHE.ouverte!==c){
    FICHE.equip=null;
    FICHE.cases["e-tiroir/eq-ouvert"]=false;
    FICHE.choix={};
    FICHE.ouverte=c;
    if(ficheBulleOuverte()) ficheBulleQuitter();
  }
  // Un onglet que ce mercenaire n'a pas (le Contrat du capitaine, atteint par les flèches) : la fiche revient à l'onglet par défaut.
  if(!data.onglets.some(o=>o.id===FICHE.onglet)||(ficheEstCapitaine(c)&&FICHE_SANS_CAPITAINE.has(FICHE.onglet))) FICHE.onglet=data.ouvert;
  const G=FICHE_VIEW.ficheGeometrie(data.gabarit),V=G.vue;
  const vue=FICHE_VIEW.ficheVue(ficheFaits(c),{onglets:ficheOngletsBarre(c),actif:FICHE.onglet,mesure:ficheLargeur,
    optiques:typeof PICTO_OPTIQUE!=="undefined"?PICTO_OPTIQUE.culture:{}});
  const image=kind=>typeof mercenaryAvatarUrl==="function"?mercenaryAvatarUrl(c,kind):null;
  const cadre=typeof cultureMediaUrl==="function"?cultureMediaUrl(c.culture,"ficheComplete"):null;
  const masque=cadre?ficheMasque(cadre,()=>{ if(dialog.open&&game.sheetCharacter===c) renderFicheComplete(c); }):null;
  // Un volet ouvert remplace l'avatar en pied et le bouton Discuter ; les autres volets restent fermés. Sur la fiche du
  // capitaine, pas de bouton Discuter (Idan, 2026-12-06 : « Le capitaine ne se parle pas à lui-même »).
  const capitaine=c.id===game.campaign?.company?.captainId;
  const blocs=FICHE_VIEW.ficheBlocsVisibles(data.blocs,FICHE.onglet).filter(b=>G.zones[b.zone])
    .filter(b=>b.id.startsWith("volet-")?b.id==="volet-"+FICHE.volet:!((FICHE.volet||capitaine)&&b.id==="v-discuter"));
  // Le style d'un fond (le cuir : url("…") entre guillemets) est échappé, sinon ses guillemets coupent l'attribut.
  const fond=(cls,r,style="")=>`<div class="fc-fond ${cls}" style="${fichePlace(r,V)}${style?";"+esc(style):""}"></div>`;
  const portrait=(cls,r,src)=>`<div class="fc-avatar ${cls}" style="${fichePlace(r,V)}${src?`;background-image:url('${src}')`:""}"></div>`;
  // Le contenu classique (#dialog-content, branché par ui.js et deal-ui.js) ne se recrée pas : on le sort avant de redessiner.
  const classique=$("dialog-content"),pont=FICHE_PONTS[FICHE.onglet]&&game.sheetTab===FICHE_PONTS[FICHE.onglet];
  if(classique&&box.contains(classique)) dialog.insertBefore(classique,box);
  const zp=G.zones.contenu,placePont={x:zp.x+FICHE_PONT_PLACE.x,y:zp.y+FICHE_PONT_PLACE.y,w:FICHE_PONT_PLACE.w,h:FICHE_PONT_PLACE.h};
  // Sans le masque du cadre de la culture (cadre provisoire, ou masque pas encore prêt) : le contenu est coupé au bord de la
  // carte, et les barres du cadre passent par-dessus (Idan, 2026-12-20 : le tiroir Magie ouvert dépassait sous le cadre).
  const C=G.carte,coupe=`clip-path:inset(${C.y-V.y}px ${V.x+V.w-C.x-C.w}px ${V.y+V.h-C.y-C.h}px ${C.x-V.x}px)`;
  box.innerHTML=`<div class="fc-scene"><div class="fc-vue" style="left:${V.x}px;top:${V.y}px;width:${V.w}px;height:${V.h}px">
    <div class="fc-sous-cadre" style="${masque?`-webkit-mask-image:url('${masque}');mask-image:url('${masque}')`:coupe}">
      ${fond("fc-carte",G.carte)}${fond("fc-papier fc-folio",G.fonds.gauche)}${fond(FICHE.onglet==="profil"?"fc-papier fc-folio":"fc-papier",G.fonds.contenu)}
      ${fond("fc-cuir",G.fonds.barre,ficheCuir(c.culture,G.fonds.barre.h))}
      ${portrait("fc-carre",G.carre.dessin,image("portrait"))}${FICHE.volet?fond("fc-papier fc-volet",G.pied.dessin):portrait("fc-pied",G.pied.dessin,image("full"))}
      ${blocs.map(b=>{const z=G.zones[b.zone];return `<div class="fc-bloc" data-bloc="${esc(b.id)}" style="${fichePlace({x:z.x+b.x,y:z.y+b.y,w:b.w,h:b.h},V)}"></div>`;}).join("")}
      ${pont?`<div class="fc-pont fc-pont--${esc(game.sheetTab)}" style="${fichePlace(placePont,V)}"><div class="fc-pont-echelle"></div></div>`:""}
    </div>
    ${cadre?`<div class="fc-cadre" style="background-image:url('${cadre}')"></div>`:ficheCadreProvisoire(G,V)}
  </div></div>`;
  box.setAttribute("aria-label","Fiche de "+c.name);
  for(const host of box.querySelectorAll(".fc-bloc")){
    const root=fichePeindre(host,blocs.find(b=>b.id===host.dataset.bloc),vue);
    if(!root) continue;
    // Les flèches : seulement s'il y a une autre fiche où aller ; le crayon : seulement pour un membre de la compagnie.
    if(host.dataset.bloc==="nav"&&!ficheVoisins()) for(const f of root.querySelectorAll(".fleche")) f.remove();
    if(!(typeof renamable==="function"&&renamable(c))) for(const p of root.querySelectorAll(".crayon")) p.remove();
    ficheSerre(root);
    ficheSerreImages(root);
    ficheRaccourcit(root);
    ficheTagsPlace(root);
    document.fonts?.ready?.then(()=>{ ficheSerre(root); ficheRaccourcit(root); ficheTagsPlace(root); }).catch(()=>{});
    for(const type of ["mouseover","mouseout","focusin","focusout"]) root.addEventListener(type,()=>fichePorteBullesBientot(box));
  }
  ficheReflete(box);
  dialog.classList.add("fc-on");
  if(pont&&classique){
    box.querySelector(".fc-pont-echelle").appendChild(classique);
    ficheAjuster(box.querySelector(".fc-pont-echelle"),placePont.w,placePont.h);
  }
  // Le clavier (flèches : fiche précédente ou suivante, Échap) : la fiche le garde quand elle se redessine.
  if(dialog.open&&!dialog.contains(document.activeElement)) box.focus({preventScroll:true});
  return true;
}
// Les bulles passent devant le cadre (Idan, 2026-12-20 : « L'infobulle devrait passer devant le cadre »). Les blocs sont
// sous le cadre et dans son masque (le tiroir Magie doit passer sous la barre du bas) : une bulle ouverte est recopiée, avec
// ses styles calculés, au même endroit dans un calque au-dessus du cadre (.fc-portail), et l'originale s'efface le temps
// qu'elle est ouverte. Les bulles des rendus : FICHE_BULLES (une bulle dans une autre part avec elle).
const FICHE_BULLES=".t-bulle,.autres,.e-autres,.ec-bulle,.top3,.o-survol";
const FICHE_PORTAIL={effacees:[],prevu:false};
function fichePorteBullesBientot(box){
  if(FICHE_PORTAIL.prevu) return;
  FICHE_PORTAIL.prevu=true;
  requestAnimationFrame(()=>{ FICHE_PORTAIL.prevu=false; fichePorteBulles(box); });
}
function fichePorteBulles(box){
  const vue=box?.querySelector?.(".fc-vue");
  for(const b of FICHE_PORTAIL.effacees.splice(0)) b.style.removeProperty("visibility");
  if(!vue) return;
  let portail=vue.querySelector(":scope>.fc-portail");
  const ouvertes=[];
  for(const host of vue.querySelectorAll(".fc-bloc")) for(const b of host.shadowRoot?.querySelectorAll(FICHE_BULLES)||[])
    if(getComputedStyle(b).display!=="none"&&b.getBoundingClientRect().width) ouvertes.push(b);
  const bulles=ouvertes.filter(b=>!ouvertes.some(a=>a!==b&&a.contains(b)));
  if(!bulles.length){ portail?.remove(); return; }
  if(!portail){
    portail=document.createElement("div");
    portail.className="fc-portail";
    portail.setAttribute("aria-hidden","true");
    vue.appendChild(portail);
  }
  // La toile est mise à l'échelle : les positions de l'écran se ramènent à ses pixels.
  const R=vue.getBoundingClientRect(),k=R.width/(vue.offsetWidth||R.width)||1;
  portail.replaceChildren(...bulles.map(b=>{
    const r=b.getBoundingClientRect(),copie=ficheCopieStyles(b);
    copie.style.cssText+=`;position:absolute;inset:auto;margin:0;transform:none;translate:none;box-sizing:border-box;`+
      `left:${(r.left-R.left)/k}px;top:${(r.top-R.top)/k}px;width:${r.width/k}px;height:${r.height/k}px`;
    return copie;
  }));
  for(const b of bulles){ b.style.visibility="hidden"; FICHE_PORTAIL.effacees.push(b); }
}
// Un élément et ses enfants, avec leurs styles calculés en style en ligne (la copie ne dépend plus des règles de son bloc) ;
// la souris passe à travers.
function ficheCopieStyles(el){
  const copie=el.cloneNode(true),src=[el,...el.querySelectorAll("*")],dst=[copie,...copie.querySelectorAll("*")];
  src.forEach((s,i)=>{
    const cs=getComputedStyle(s);
    let t="";
    for(const p of cs) t+=`${p}:${cs.getPropertyValue(p)};`;
    dst[i].style.cssText=t+"pointer-events:none;";
  });
  return copie;
}
// Une liste qui défile sans barre (Idan, 2026-12-09 : « on met pas de barres de défilement comme ça » ; les flèches du kit
// au-dessus et au-dessous de la liste, « une flèche n'apparaît que s'il reste des sorts cachés de ce côté », un clic fait
// défiler d'un sort ; « mets-les à gauche alignées avec les images des sorts ») : la liste [data-defile] ; sa zone
// ([data-defile-zone], sinon son parent : elle contient aussi ses flèches) porte data-plus-haut et data-plus-bas quand il en
// reste à voir de ce côté, mis à jour quand elle défile ou change de taille (une liste cachée qui s'affiche : l'école choisie
// dans la roue).
function ficheDefile(liste){
  const zone=liste.closest("[data-defile-zone]")||liste.parentElement;
  const voir=()=>{
    zone.toggleAttribute("data-plus-haut",liste.scrollTop>1);
    zone.toggleAttribute("data-plus-bas",liste.scrollTop+liste.clientHeight<liste.scrollHeight-1);
  };
  // La ligne choisie dès le dessin (data-actif : l'onglet Évolution) reste en vue quand la fiche se redessine.
  const actif=liste.querySelector(":scope>[data-actif]");
  if(actif&&actif.offsetParent===liste&&actif.offsetTop+actif.offsetHeight>liste.scrollTop+liste.clientHeight)
    liste.scrollTop=actif.offsetTop+actif.offsetHeight-liste.clientHeight;
  liste.addEventListener("scroll",voir,{passive:true});
  if(typeof ResizeObserver!=="undefined") new ResizeObserver(voir).observe(liste);
  voir();
}
// Un choix qu'un autre bloc suit (Idan, 2026-12-08 : l'école cochée dans la roue ouvre son grimoire) : chaque bouton radio
// coché se lit sur l'hôte de tous les blocs (data-<son nom>="<son id>" ; dans un rendu : :host([data-ecole=ec-feu])).
function ficheReflete(scene){
  const hotes=[...(scene?.querySelectorAll(".fc-bloc")||[])];
  for(const hote of hotes) for(const radio of hote.shadowRoot?.querySelectorAll("input[type=radio]:checked")||[])
    if(/^[a-z][a-z0-9-]*$/.test(radio.name)) for(const autre of hotes) autre.setAttribute("data-"+radio.name,radio.id);
  const grimoire=hotes.find(h=>h.dataset.bloc==="m-grimoire")?.shadowRoot;
  if(grimoire) ficheAjusteLibelles(grimoire);
  // Un élément qui suit un bouton radio de son bloc (data-suit="<son id>") est marqué data-actif quand il est coché (Idan,
  // 2026-12-08 : la ligne du sort ouvert dans le grimoire, « surligne la ligne »).
  for(const hote of hotes){
    const root=hote.shadowRoot;
    for(const el of root?.querySelectorAll("[data-suit]")||[]) el.toggleAttribute("data-actif",Boolean(root.getElementById(el.dataset.suit)?.checked));
  }
}
// Une page trop pleine (une longue biographie, Idan, 2026-12-05 : pas de barre de défilement) : ce que le rendu marque
// « cede » (la gravure du métier) s'efface d'abord (classe « serre » sur la carte), puis la page rapetisse un peu, jusqu'à
// tenir. Refait quand les polices sont chargées.
// Repeindre le cadre et ce qu'il recouvre, sans rien changer à l'écran : un contour transparent, le temps de deux images.
function ficheRepeintCadre(host){
  const scene=host?.closest?.(".fc-scene");
  if(!scene) return;
  scene.classList.add("fc-repeint");
  requestAnimationFrame(()=>requestAnimationFrame(()=>scene.classList.remove("fc-repeint")));
}
function ficheSerre(root){
  const carte=root.querySelector(".carte"),pages=carte?[...carte.querySelectorAll(".page")]:[];
  if(!pages.length) return;
  carte.classList.remove("serre");
  for(const p of pages) p.style.zoom="";
  const pleine=p=>p.scrollHeight>p.clientHeight+1;
  if(!pages.some(pleine)) return;
  carte.classList.add("serre");
  for(const p of pages) for(let z=.96;pleine(p)&&z>.7;z*=.96) p.style.zoom=String(Math.round(z*1000)/1000);
}
// Un titre trop long pour sa ligne prend sa forme courte (Idan, 2026-12-08 : « Conseils de » et le prénom de l'intendant
// sur une ligne ; trop long, « Conseils ») : le rendu met ses deux formes (.long, .court) dans un élément .raccourci.
function ficheRaccourcit(root){
  if(root.querySelector(".magie,.grimoires,.feuillet,.entete[data-mesure],.bande,.mg,.pg")) ficheAjusteLibelles(root);
  for(const texte of root.querySelectorAll(".bande .phrase,.eq [data-mesure]")){
    texte.style.fontSize="";
    const debut=parseFloat(getComputedStyle(texte).fontSize);
    for(let taille=debut-1;taille>=23&&texte.scrollHeight>texte.clientHeight+3;taille--)
      texte.style.fontSize=taille+"px";
  }
  // L'arme double et le style (armure comprise) restent sous le filet du cuir.
  for(const titre of root.querySelectorAll(".kp strong")){
    titre.style.fontSize="";
    const largeur=titre.firstElementChild?.offsetWidth;
    if(titre.clientWidth&&largeur>titre.clientWidth)
      titre.style.fontSize=Math.floor(parseFloat(getComputedStyle(titre).fontSize)*titre.clientWidth/largeur)+"px";
  }
  // Un nom trop long pour le cartouche (Idan, 2026-12-21 : « Grishka Croc-d'Obsidienn », coupé) : sa police rétrécit
  // jusqu'à tenir, la place du crayon gardée de chaque côté (le nom reste centré).
  for(const nom of root.querySelectorAll("h1.nom")){
    nom.style.fontSize="";
    const carte=nom.closest(".carte"),crayon=nom.parentElement?.querySelector(".crayon");
    const place=(carte?.clientWidth||0)-2*((crayon?.offsetWidth||0)+22);
    if(place>0&&nom.scrollWidth>place) nom.style.fontSize=Math.floor(parseFloat(getComputedStyle(nom).fontSize)*place/nom.scrollWidth)+"px";
  }
  for(const el of root.querySelectorAll(".raccourci")){
    el.classList.remove("court");
    if(el.scrollWidth>el.clientWidth+1) el.classList.add("court");
  }
}
// Une plaque de tag dont le nom déborde (« Engrais de champ de bataille » ; Idan, 2026-12-08 : « si on a la place
// globalement, on agrandit le cadre ») : elle s'élargit à la mesure de son nom, tant que les tags gardent le même nombre de
// rangées ; sinon, son nom se resserre (jusqu'à 80 % de sa taille) pour tenir dans la plaque. Mesures de mise en page
// (offsetWidth, offsetTop) : la scène réduite de moitié ne les change pas.
function ficheTagsPlace(root){
  const liste=root.querySelector(".tags");
  if(!liste) return;
  const plaques=[...liste.children].filter(t=>t.classList.contains("tag"));
  for(const t of plaques){ t.style.flex=t.style.maxWidth=t.style.fontSize=""; }
  const rangees=()=>new Set(plaques.map(t=>t.offsetTop)).size;
  const deborde=t=>{ const nom=t.querySelector(".nom");return nom?nom.scrollWidth-nom.clientWidth:0; };
  const avant=rangees();
  for(const t of plaques){
    const d=deborde(t);
    if(d<=1) continue;
    const large=Math.ceil(t.offsetWidth+d+2);
    t.style.flex=`0 0 ${large}px`;
    t.style.maxWidth=large+"px";
    if(rangees()<=avant) continue;
    t.style.flex=t.style.maxWidth="";
    const taille=parseFloat(getComputedStyle(t).fontSize)||30;
    for(let k=.96;deborde(t)>1&&k>=.8;k-=.04) t.style.fontSize=(taille*k).toFixed(1)+"px";
  }
}
// La molette suit les mêmes bornes que les flèches. Conserver la temporisation
// quand le clic redessine le bloc, indépendamment pour le livre et le volet.
const ficheDerniereMolette=new Map();
function ficheFeuilleter(root,id){
  if(!root.querySelector(".suite")) return;
  root.addEventListener("wheel",event=>{
    if(!event.deltaY||event.ctrlKey) return;
    event.preventDefault();
    event.stopPropagation();
    if(event.timeStamp-(ficheDerniereMolette.get(id)??-Infinity)<150) return;
    const bouton=root.querySelector(event.deltaY<0?".suite--prec":".suite--suiv");
    if(!bouton||bouton.classList.contains("suite--off")) return;
    ficheDerniereMolette.set(id,event.timeStamp);
    bouton.click();
  },{passive:false});
}

// Une image qui arrive après coup (la gravure) change la hauteur : on refait la mesure à son chargement.
function ficheSerreImages(root){
  // Les gravures vivent sur le serveur média et peuvent manquer en local.
  for(const img of root.querySelectorAll(".feuillet .gravure,.feuillet .vierge img")){
    const retirer=()=>{img.remove(); ficheSerre(root); ficheAjusteLibelles(root);};
    if(img.complete){ if(!img.naturalWidth) retirer(); }
    else img.addEventListener("error",retirer,{once:true});
  }
  for(const img of root.querySelectorAll(".page img")) if(!img.complete) img.addEventListener("load",()=>ficheSerre(root),{once:true});
}
// Le contenu classique à sa taille d'écran de référence (1920 × 1080 : 2 px de la toile par px), rapetissé s'il ne tient
// pas dans sa place (jamais de défilement) : une largeur plus grande, puis plus petite à l'écran, jusqu'à ce qu'il tienne.
function ficheAjuster(echelle,w,h){
  let s=2;
  for(let i=0;i<16;i++){
    echelle.style.width=w/s+"px";
    echelle.style.transform=`scale(${s})`;
    if(echelle.scrollHeight*s<=h+1) break;
    s*=.94;
  }
  return s;
}
const ficheVoisins=()=>typeof sheetOrder==="function"&&sheetOrder().length>1&&sheetOrder().includes(game.sheetCharacter);

// Renommer depuis le crayon du nom (Idan, 2026-11-07) : le champ prend la place du nom ; Entrée ou un clic ailleurs valide,
// Échap annule (renameField, ui.js).
function ficheRenommer(crayon){
  const c=game.sheetCharacter,ligne=crayon.closest(".ligne");
  if(!c||!ligne||!renamable(c)) return;
  renameField(ligne,c.name,name=>{
    if(name!=null&&campaignRules().renameMember(game.campaign,c.id,name).ok){ saveGame(); renderGame(); }
    showCharacter(c);
  });
}

// Les clics dans la fiche : les blocs sont dans leur bulle (shadow DOM), on retrouve ce qui est cliqué par son chemin.
function ficheClic(event){
  const chemin=event.composedPath(),a=cls=>chemin.find(n=>n.classList?.contains(cls));
  const bloc=chemin.find(n=>n.dataset?.bloc)?.dataset.bloc;
  // La bulle dépliée en grand : un clic sur ce qui dépasse de la fiche la replie.
  if(ficheBulleOuverte()&&FICHE_BULLE.grand&&chemin.some(n=>n.classList?.contains("fc-vue"))) return ficheBulleGrand(false);
  // Le volet ouvert (journal complet) : un clic hors du volet le ferme, sans croix (Idan, 2026-12-27 : « on le vire, juste
  // un clic hors du livre » ; « Dans le mémorial aussi »).
  if(FICHE.volet&&!String(bloc||"").startsWith("volet-")){ FICHE.volet=null; return renderFicheComplete(game.sheetCharacter); }
  // Les raccourcis du résumé passent par les mêmes onglets que la barre, y compris pour le capitaine.
  const cible=chemin.find(n=>n.dataset?.fiche)?.dataset.fiche;
  if(cible){
    const o=ficheOngletsBarre(game.sheetCharacter).find(o=>o.id===cible);
    if(o&&o.id!==FICHE.onglet){
      FICHE.onglet=o.id;
      // Un onglet pont : la fiche classique dessine son contenu (renderSheet), puis la fiche complète se redessine.
      if(FICHE_PONTS[o.id]){ game.sheetTab=FICHE_PONTS[o.id]; renderSheet(); }
      else renderFicheComplete(game.sheetCharacter);
    }
    return;
  }
  // Le journal complet (Idan, 2026-12-06) : le bouton de l'onglet Bio ouvre le volet de droite ; un clic hors du volet le
  // ferme (plus haut) ; deux flèches le feuillettent.
  if(bloc==="h-journal"&&a("journal")){ FICHE.volet="journal"; FICHE.choix.journal=0; return renderFicheComplete(game.sheetCharacter); }
  const page=bloc==="volet-journal"&&a("suite");
  if(page){
    if(!page.classList.contains("suite--off")){ FICHE.choix.journal=(Number(FICHE.choix.journal)||0)+(page.classList.contains("suite--prec")?-1:1); renderFicheComplete(game.sheetCharacter); }
    return;
  }
  // Les faits marquants précédents ou suivants (Idan, 2026-12-05 : « deux flèches qui montrent les faits marquants suivants »).
  const suite=bloc==="h-journal"&&a("suite");
  if(suite){
    if(!suite.classList.contains("suite--off")){
      FICHE.choix.faits=(Number(FICHE.choix.faits)||0)+(suite.classList.contains("suite--prec")?-1:1);
      renderFicheComplete(game.sheetCharacter);
    }
    return;
  }
  // L'onglet Évolution : une période, une valeur de la liste ; la fiche se redessine.
  // Un type de l'accordéon : il s'ouvre (les autres se ferment), ou se ferme s'il était ouvert.
  const evo=bloc==="ev-liste"&&chemin.find(n=>n.dataset?.periode||n.dataset?.stat||n.dataset?.groupe);
  if(evo){
    const choix=FICHE.choix.evolution||(FICHE.choix.evolution={});
    if(evo.dataset.periode){ choix.periode=evo.dataset.periode; delete choix.groupe; }
    else if(evo.dataset.stat) choix.cle=evo.dataset.stat;
    else choix.groupe=evo.hasAttribute("data-ouvert")?"aucun":evo.dataset.groupe;
    return renderFicheComplete(game.sheetCharacter);
  }
  // L'onglet Monture : une de ses montures, ou le crayon de son nom.
  const monture=/^mo-(montures|detail)$/.test(bloc||"")&&chemin.find(n=>n.dataset?.moChoisir||n.dataset?.moRenommer);
  if(monture) return ficheMontureClic(monture);
  if(bloc==="nav"&&a("fleche--g")) return stepSheet(-1);
  if(bloc==="nav"&&a("fleche--d")) return stepSheet(1);
  const crayon=bloc==="nom"&&a("crayon");
  if(crayon) return ficheRenommer(crayon);
  // Discuter : la bulle descend (ficheDiscuter) ; grisé hors du camp.
  const bouton=bloc==="v-discuter"&&a("bouton");
  if(bouton){
    if(!bouton.classList.contains("bouton--off")) ficheDiscuter(game.sheetCharacter);
    return;
  }
  // Un clic hors de la carte ferme la bulle si elle est ouverte, sinon la fiche (comme Échap).
  if(!chemin.some(n=>n.classList?.contains("fc-vue"))){
    if(ficheBulleOuverte()) ficheBulleQuitter(); else $("character-dialog").close();
  }
}

// ---- Discuter : la bulle sur la fiche ----
// Idan, 2026-12-06 : « Quand on clique sur discuter, la bulle (la même que celle du recrutement) descend. La fiche complète se
// décale sur la gauche pour qu'on puisse voir la colonne du centre. Le menu discuter, c'est la partie basse de la bulle avec
// les questions. Cette bulle va tomber souvent : quand on donne une arme à un mercenaire qu'il ne veut pas par exemple ».
// ficheBulle(m,{lignes,choix,choisir}) : ses répliques, comme au recrutement ({who:"merc"|"you"|"note",text}), et les
// questions ({cle,libelle}) ; choisir(cle) reçoit la question cliquée. ficheBulleFermer() remonte la bulle, la fiche revient.
// Le dessin : styles.css (.sheet-talk, #character-dialog.fc-discute).
// grand : la bulle dépliée par-dessus la fiche (la languette, comme au recrutement) ; le choix tient le temps de la partie.
// scene : la scène qui l'attend jouée dans la bulle (FICHE_SCENES), sinon null.
const FICHE_BULLE={m:null,choisir:null,grand:false,scene:null};
function ficheBulleOuverte(){ return Boolean(FICHE_BULLE.m); }
function ficheBulle(m,{lignes=[],choix=[],choisir=null,offre=null,choixHtml=null}={}){
  const dialog=$("character-dialog");
  if(!m||!dialog?.classList.contains("fc-on")) return false;
  FICHE_BULLE.m=m; FICHE_BULLE.choisir=choisir;
  const prenom=typeof MercenairesRecruitDialogue!=="undefined"?MercenairesRecruitDialogue.firstName(m):m.name;
  $("sheet-talk-name").textContent=m.name;
  $("sheet-talk-origin").textContent=[m.people,m.culture].filter(Boolean).join(" · ");
  // Qui parle : le capitaine (« Vous »), lui, ou un autre (face : Cruxor, l'ancien intendant, l'intendant qui appuie… ses
  // initiales).
  const autre=ligne=>ligne.face==="cruxor"&&game.referenceData.oldSteward?.portrait
    ?{miniHtml:`<span class="talk-mini"><img src="${esc(game.referenceData.oldSteward.portrait)}" alt=""></span>`}
    :({miniHtml:`<span class="talk-mini" aria-hidden="true"><i>${esc(String(ligne.name||"").split(/\s+/).map(w=>w[0]||"").join("").slice(0,2).toUpperCase())}</i></span>`});
  $("sheet-talk-log").innerHTML=typeof renderTalkLines==="function"
    ?renderTalkLines(lignes,ligne=>ligne.face?autre(ligne):ligne.who==="you"&&typeof talkCaptain==="function"?talkCaptain():m,prenom):"";
  // La ponctuation double reste collée au mot qui la précède, comme au recrutement.
  const libelle=t=>esc(t).replace(/ ([?!:;»])/g,"\u00a0$1");
  $("sheet-talk-choices").innerHTML=offre?ficheOffreHtml(offre):choixHtml!=null?choixHtml
    :`<ol class="talk-options">${choix.map((q,i)=>`<li><button type="button" data-sheet-talk="${esc(q.cle)}"><span class="talk-num" aria-hidden="true">${i+1}</span><span class="talk-choice">${libelle(q.libelle)}</span></button></li>`).join("")}</ol>`;
  FICHE_BULLE.offre=offre;
  ficheOffreSync();
  const log=$("sheet-talk-log");
  log.scrollTop=log.scrollHeight;
  requestAnimationFrame(()=>{ log.scrollTop=log.scrollHeight; });
  ficheBulleGrand(FICHE_BULLE.grand);
  // La fiche vient d'être redessinée : sa position de départ est posée avant qu'elle glisse.
  void $("fiche-complete").offsetWidth;
  dialog.classList.add("fc-discute");
  return true;
}
// Déplier la bulle en grand (la fiche passe dessous et dépasse un peu) ou la replier : la languette et son libellé
// (setTalkFolded, tavern-ui.js).
function ficheBulleGrand(grand){
  FICHE_BULLE.grand=Boolean(grand);
  const bulle=$("sheet-talk");
  if(typeof setTalkFolded==="function") setTalkFolded(bulle,FICHE_BULLE.grand); else bulle?.classList.toggle("is-folded",FICHE_BULLE.grand);
}
// L'offre d'un montant (Idan, 2026-11-26 : comme à la Taverne) : le champ au cadre doré entre les flèches du kit (1 PO), la
// flèche du bas éteinte au plancher ; Proposer et Retour. offre : {libelle,valeur,plancher,proposer,retour,cle,cleRetour}.
function ficheOffreHtml(o){
  const step=(dir,label)=>`<button type="button" class="offer-step offer-step--${dir}" data-offer-step="${dir==="down"?-1:1}" aria-label="1 PO ${label}"></button>`;
  return `<form id="sheet-offer" class="offer-contract offer-contract--une">
    <div class="offer-amount" data-floor="${Number(o.plancher)||0}"><span class="offer-label">${esc(o.libelle||"")}</span>
      <div class="offer-stepper">${step("down","de moins")}<label class="offer-field"><img src="assets/hud/picto-or.webp" alt=""><input id="sheet-offer-montant" type="number" inputmode="numeric" min="${Number(o.plancher)||0}" step="1" value="${Number(o.valeur)||0}" aria-label="${esc(o.libelle||"")}"><span>PO</span></label>${step("up","de plus")}</div></div>
    <ol class="talk-options offer-actions">
      <li><button type="submit"><span class="talk-choice">${esc(o.proposer||"")}</span></button></li>
      <li><button type="button" data-sheet-talk="${esc(o.cleRetour||"back")}"><span class="talk-choice">${esc(o.retour||"")}</span></button></li>
    </ol>
  </form>`;
}
function ficheOffreSync(){
  for(const box of document.querySelectorAll("#sheet-offer .offer-amount")){
    const value=Math.max(0,Math.round(Number(box.querySelector("input").value)||0));
    box.querySelector(".offer-step--down").disabled=value<=(Number(box.dataset.floor)||0);
  }
}
// Quitter la bulle (✕, Partir, Échap, un clic à côté, un autre mercenaire, la fiche fermée) : une scène qui l'attend est
// remise à plus tard (discussions-ui.js, laterTalk) ; sinon la bulle remonte.
function ficheBulleQuitter(){
  const scene=FICHE_BULLE.scene;
  FICHE_BULLE.retour=false;
  if(scene){
    const quitter=FICHE_SCENES[scene]?.quitter;
    if(quitter) quitter(); else if(typeof laterTalk==="function") laterTalk(scene);
    if(FICHE_BULLE.scene===scene) ficheSceneFin(scene);
    return;
  }
  ficheBulleFermer();
}
function ficheBulleFermer(){
  FICHE_BULLE.m=null; FICHE_BULLE.choisir=null; FICHE_BULLE.scene=null; FICHE_BULLE.offre=null; FICHE_BULLE.retour=false;
  FICHE_BULLE.ouvertePar=false; FICHE_BULLE.echangeM=null;
  $("character-dialog")?.classList.remove("fc-discute");
}
// Discuter (Idan, 2026-12-06) : la bulle garde l'historique des discussions (talkLog, sur le mercenaire) ; il dit bonjour une
// fois par jour (« Bonjour Capitaine, vous souhaitiez me parler ? » ; ses variantes : doc 93, optimisation V2). Une
// discussion qui l'attend passe d'abord : sa scène s'ouvre directement (« Si on doit donner une réponse sur une
// augmentation, seul le menu lié à l'augmentation apparaît ») ; sinon le menu, seulement les options possibles (« Pas de
// bouton grisé ici ») ; Partir (ou ✕) remonte la bulle. Le volet de droite se ferme : c'est l'un ou l'autre.
// temporaires : des lignes du moment, non gardées (une confirmation) ; choix : un autre menu que celui des questions.
function ficheDiscussionCopie(){ return game.referenceData?.characterSheetCopy?.discussion||{}; }
function ficheDiscussionFill(c,text,vars={}){
  return typeof MercenairesRecruitDialogue!=="undefined"?MercenairesRecruitDialogue.fillFor(c,text,vars):String(text||"");
}
function ficheDiscussionDate(jour){
  try{ const d=campaignCalendarDate(jour,game.referenceData||{}); return d.short; }catch{ return ""; }
}
function ficheAttentes(c){
  return (typeof pendingTalks==="function"?pendingTalks():[]).filter(t=>t.key.endsWith(":"+c.id));
}
function ficheDiscuter(c,{temporaires=[],choix=null}={}){
  if(!c) return;
  const copy=ficheDiscussionCopie(),day=Number(game.campaign?.day)||0;
  if(FICHE.volet){ FICHE.volet=null; renderFicheComplete(c); }
  const attente=!choix&&ficheAttentes(c)[0];
  if(attente&&typeof openTalk==="function"){
    FICHE_BULLE.depuisMenu=true;
    const ouverte=openTalk(attente.key);
    FICHE_BULLE.depuisMenu=false;
    if(ouverte) return;
  }
  if(FICHE_VIEW.ficheDiscussionBonjour(c.talkLog,day)){
    c.talkLog=FICHE_VIEW.ficheDiscussionAjoute(c.talkLog,[{who:"merc",text:ficheDiscussionFill(c,copy.bonjour),kind:"bonjour"}],day);
    if(typeof saveGame==="function") saveGame();
  }
  ficheBulle(c,{lignes:[...FICHE_VIEW.ficheDiscussionLignes(c.talkLog,ficheDiscussionDate),...temporaires],choix:choix||ficheDiscussionMenu(c),
    choisir:cle=>ficheDiscussionChoix(c,cle)});
}
// Les actions possibles aujourd'hui. Défier : seulement s'il peut l'être (campaign.js, canChallenge).
function ficheDiscussionMenu(c){
  const copy=ficheDiscussionCopie(),state=game.campaign,actions=[];
  const rules=state&&typeof campaignRules==="function"?campaignRules():null;
  if(state&&c.id!==state.company.captainId){
    const fill=t=>ficheDiscussionFill(c,t);
    if(fichePostesLibres(c).length||ficheProfesseurs(c).length) actions.push({cle:"postes",libelle:copy.proposer_poste||"Proposer un poste"});
    if(fichePosteTenu(c)) actions.push({cle:"renvoyer",libelle:fill(copy.renvoyer||"Le renvoyer sur le terrain")});
    if(ficheSallesOrdre(c).length||ficheSalleTenue(c)) actions.push({cle:"ordre",libelle:copy.affecter});
    // Un lieutenant : lui confier quelqu'un à rendre plus courageux ou plus respectueux (Idan, 2026-12-20 : « ajoute les
    // deux » ; « en faire la cible d'un lieutenant » se demande au lieutenant).
    actions.push(...ficheLieutenantDemandes(c));
    if(ficheCorvees(c).length) actions.push({cle:"corvees",libelle:copy.corvees||"Travail"});
    if(ficheMontures(c).length) actions.push({cle:"montures",libelle:copy.proposer_monture||"Lui proposer un compagnon"});
    if(ficheApprendre(c).length) actions.push({cle:"apprendre",libelle:copy.apprendre||"Apprendre"});
    const dette=ficheDette(c);
    if(dette) actions.push({cle:"dette",libelle:ficheDiscussionFill(c,copy.dette,{montant:fmt(dette.amount)})});
    const cachot=ficheCachot(c);
    if(cachot) actions.push({cle:cachot,libelle:fill(cachot==="liberer"?copy.liberer:copy.cachot)});
  }
  if(rules?.canChallenge&&c.id!==state.company.captainId){
    const check=rules.canChallenge(state,c.id);
    actions.push({cle:"defier",libelle:(typeof duelCopy==="function"&&duelCopy().button)||"Défier",ok:check.ok});
  }
  return FICHE_VIEW.ficheMenuDiscussion({actions,partir:copy.partir});
}
function ficheDiscussionChoix(c,cle){
  const copy=ficheDiscussionCopie();
  if(cle==="retour") return ficheDiscuter(c);
  // Proposer un poste : les postes libres qu'il peut prendre, puis Retour.
  if(cle==="postes") return ficheDiscuter(c,{choix:[...fichePostesLibres(c).map(p=>({cle:"poste:"+p.cle,libelle:p.libelle})),
    ...ficheProfesseurs(c),{cle:"retour",libelle:copy.retour||"Retour"}]});
  if(cle.startsWith("poste:")) return ficheProposerPoste(c,cle.slice(6));
  if(cle==="renvoyer") return ficheRenvoyer(c);
  const retour=(vers="retour")=>({cle:vers,libelle:copy.retour||"Retour"});
  const sous=(liste,vers)=>ficheDiscuter(c,{choix:[...liste.map(x=>({cle:x.cle,libelle:x.libelle})),retour(vers)]});
  // Professeur d'un sort (dans « Proposer un poste ») : il enseigne à un élève de l'École le sort qu'il connaît.
  if(cle.startsWith("professeur:")) return ficheAction(c,()=>offerStudyTeacher(cle.slice(11),c.id));
  // L'affecter à une salle : l'en retirer s'il en a une, puis les bâtiments et leurs salles.
  if(cle==="ordre") return sous([...(ficheSalleTenue(c)?[{cle:"salle-retirer",libelle:copy.ordre_retirer}]:[]),
    ...ficheSallesOrdre(c).map(g=>({cle:"ordre:"+g.cle,libelle:g.libelle}))]);
  if(cle.startsWith("ordre:")) return sous((ficheSallesOrdre(c).find(g=>g.cle===cle.slice(6))?.salles||[]),"ordre");
  if(cle.startsWith("salle:")) return ficheOrdonner(c,cle.slice(6));
  if(cle==="salle-retirer") return ficheRetirerSalle(c);
  // Corvées : la Cabane, la mine, le Palais, ou l'en retirer (lumber-ui.js : sa réponse tombe dans la bulle).
  if(cle==="corvees") return sous(ficheCorvees(c));
  if(cle.startsWith("corvee:")) return ficheAction(c,()=>sendCampWorker(c.id,cle.slice(7)));
  if(cle.startsWith("corvee-retirer:")) return ficheAction(c,()=>withdrawCampWorker(c.id,cle.slice(15)));
  // Lui proposer un compagnon : ceux de l'Intendance ; il accepte ou refuse dans la bulle (deal-ui.js, runDeal).
  if(cle==="montures") return sous(ficheMontures(c));
  if(cle.startsWith("monture:")) return ficheAction(c,()=>runDeal({member:c.id,slot:dealRules().INVENTORY,stock:cle.slice(8)}));
  // Le lieutenant : qui rendre plus courageux ou plus respectueux, puis sa réponse (lieutenant-ui.js, la même règle).
  if(cle.startsWith("lt:")){
    const type=cle.slice(3),talk=lieutenantCopy().talk||{};
    return ficheDiscuter(c,{temporaires:[{who:"merc",text:lieutenantFill(type==="courage"?talk.who_courage:talk.who_respect,c)}],
      choix:[...ficheLieutenantCibles(c,type),retour()]});
  }
  if(cle.startsWith("lt-cible:")) return ficheLieutenantDemande(c,cle.slice(9));
  // Apprendre : un sort (le manuel de l'Intendance), un port d'armure, l'empoisonnement, sa monture ; ou arrêter.
  if(cle==="apprendre") return sous(ficheApprendre(c));
  if(cle==="apprendre-sort") return sous(ficheSorts(c),"apprendre");
  if(cle.startsWith("sort:")) return ficheAction(c,()=>offerSpellStudy(c.id,cle.slice(5)));
  if(cle.startsWith("perfectionner:")) return ficheAction(c,()=>perfectSpell(c.id,cle.slice(14)));
  if(cle.startsWith("aptitude:")) return ficheAction(c,()=>offerArmorStudy(c.id,cle.slice(9)));
  if(cle.startsWith("apprivoiser:")) return ficheAction(c,()=>startTaming(cle.slice(12)));
  if(cle==="arreter"){
    const e=ficheEtude(c);
    if(!e) return ficheDiscuter(c);
    if(!e.question) return ficheAction(c,e.arreter);
    return ficheDiscuter(c,{temporaires:[{who:"note",text:e.question}],
      choix:[{cle:"arreter-oui",libelle:ficheDiscussionFill(c,copy.faire_sortir)},retour("apprendre")]});
  }
  if(cle==="arreter-oui"){ const e=ficheEtude(c); return e?ficheAction(c,e.arreter):ficheDiscuter(c); }
  // Sa dette, le cachot (debts-ui.js, dungeon-ui.js) : ce qu'ils écrivent au journal s'écrit dans la bulle.
  if(cle==="dette") return ficheAction(c,()=>repayDebt(c.id));
  if(cle==="cachot") return ficheAction(c,()=>jailMember(c.id));
  if(cle==="liberer") return ficheAction(c,()=>releaseMember(c.id));
  // Défier : la confirmation dans la bulle (duel-dialogue.json, confirm), puis l'arène.
  if(cle==="defier"){
    const duel=typeof duelCopy==="function"?duelCopy():{};
    return ficheDiscuter(c,{temporaires:[{who:"note",text:ficheDiscussionFill(c,duel.confirm,{nom:c.name})}],
      choix:[{cle:"defier-oui",libelle:duel.button||"Défier"},{cle:"retour",libelle:copy.retour||"Retour"}]});
  }
  if(cle==="defier-oui"&&typeof startCaptainDuel==="function"){
    ficheBulleFermer();
    if(startCaptainDuel(c.id)) $("character-dialog")?.close?.();
  }
}

// ---- Les scènes qui l'attendent, dans la bulle ----
// Idan, 2026-12-06 : « C'est important que ça s'affiche avec la fiche complète, ça permet au joueur de voir qui est qui ».
// L'augmentation (salary-review-ui.js) et la désertion (desertion-ui.js) se jouent sur sa fiche, d'où qu'elles s'ouvrent :
// le matin, le picto Discussions, ou Discuter. Chaque scène donne sa vue ({m,lignes,choix,offre}) et reçoit le choix ; ✕,
// Échap, un clic à côté la remettent à plus tard (laterTalk). Réglée, ses répliques rejoignent l'historique de la bulle.
const FICHE_SCENES={
  salary:{vue:()=>typeof salaryBubble==="function"?salaryBubble():null,choisir:(cle,montant)=>salaryTalkChoice(cle,montant)},
  desertion:{vue:()=>typeof desertionBubble==="function"?desertionBubble():null,choisir:cle=>desertionChoice(cle,game.desertionScene?.id)},
  // La promotion au poste de lieutenant (lieutenant-ui.js), lancée depuis « Proposer un poste » : il accepte et renégocie
  // son salaire ; quitter, c'est partir (lieutenantTalkChoice("leave")).
  lieutenant:{vue:()=>typeof lieutenantBubble==="function"?lieutenantBubble():null,
    choisir:(cle,montant)=>cle==="offer"?lieutenantOffer(montant):lieutenantTalkChoice(cle),quitter:()=>lieutenantTalkChoice("leave")},
  // Les échanges (ficheEchange) : la fenêtre des échanges recopiée ; ses boutons gardent leurs actions.
  echange:{vue:()=>ficheEchangeVue(),choisir:()=>{},quitter:()=>ficheEchangeFin()}
};
function ficheSceneActive(kind){ return Boolean(FICHE_BULLE.scene&&(!kind||FICHE_BULLE.scene===kind)); }
// Ouvrir la scène kind sur la fiche complète de m ; false sans la fiche complète (la scène garde alors sa fenêtre).
function ficheScene(m,kind){
  const dialog=$("character-dialog");
  if(!m||!FICHE_SCENES[kind]||!dialog||!ficheData()||typeof showCharacter!=="function") return false;
  // La fiche ouverte pour la scène se referme avec elle (on revient là où l'on était).
  const ouvertePar=!dialog.open||Boolean(FICHE_BULLE.ouvertePar&&FICHE_BULLE.scene);
  if(!dialog.open||game.sheetCharacter!==m) showCharacter(m);
  if(!dialog.classList.contains("fc-on")) return false;
  FICHE_BULLE.scene=kind;
  // Lancée depuis le menu Discuter : réglée, la bulle y revient (FICHE_BULLE.retour, lu par ficheSceneFin).
  const retour=Boolean(FICHE_BULLE.depuisMenu);
  if(FICHE.volet){ FICHE.volet=null; renderFicheComplete(m); }
  ficheSceneRendre();
  FICHE_BULLE.retour=retour;
  FICHE_BULLE.ouvertePar=ouvertePar;
  return true;
}
function ficheSceneRendre(){
  const kind=FICHE_BULLE.scene,v=kind?FICHE_SCENES[kind].vue():null;
  if(!v?.m) return;
  ficheBulle(v.m,{lignes:[...FICHE_VIEW.ficheDiscussionLignes(v.m.talkLog,ficheDiscussionDate),...v.lignes],choix:v.choix||[],offre:v.offre,
    choixHtml:v.choixHtml??null,choisir:(cle,montant)=>FICHE_SCENES[kind].choisir(cle,montant)});
  FICHE_BULLE.scene=kind;
}
// La scène se ferme : réglée (regle), ses répliques rejoignent l'historique ; la bulle remonte.
function ficheSceneFin(kind,m=null,lignes=[],regle=false){
  if(FICHE_BULLE.scene!==kind) return;
  const retour=FICHE_BULLE.retour,ouvertePar=FICHE_BULLE.ouvertePar;
  if(m&&regle&&lignes.length) ficheHistoriqueAjoute(m,lignes);
  ficheBulleFermer();
  if(retour&&m&&game.campaign?.company.roster.includes(m)) ficheDiscuter(m);
  else if(ouvertePar) $("character-dialog")?.close?.();
}

// ---- Les échanges, dans la bulle ----
// Idan, 2026-12-06 : « Cette bulle va tomber souvent : quand on donne une arme à un mercenaire qu'il ne veut pas par
// exemple » ; « C'est important que ça s'affiche avec la fiche complète ». Ses réponses (un objet donné, retiré ou refusé, un
// poste, un apprentissage, une corvée, le cachot, la relance : Intimider, Convaincre, Défier) s'écrivent dans la fenêtre des
// échanges (#deal-talk-dialog, deal-ui.js et les autres écrans) ; ficheEchange(m) la montre dans la bulle de sa fiche : ses
// répliques et ses boutons y sont recopiés, et suivent la fenêtre tant que l'échange dure (ficheEchangeSuivre). Partir, ✕
// ou Échap le terminent (ficheEchangeFin) : il rejoint l'historique. false sans la fiche complète : la fenêtre s'ouvre.
function ficheEchange(m){
  if(!m||!game.campaign?.company.roster.includes(m)) return false;
  const avant=FICHE_BULLE.echangeM;
  FICHE_BULLE.echangeM=m;
  if(ficheScene(m,"echange")) return true;
  FICHE_BULLE.echangeM=avant;
  return false;
}
function ficheEchangeVue(){
  const m=FICHE_BULLE.echangeM;
  return m?{m,lignes:ficheLignesRecopiees($("deal-talk-log"),m),choixHtml:ficheChoixRecopies($("deal-talk-choices"))}:null;
}
function ficheEchangeFin(){
  if(!ficheSceneActive("echange")) return;
  const m=FICHE_BULLE.echangeM;
  ficheSceneFin("echange",m,ficheLignesRecopiees($("deal-talk-log"),m),true);
}
// Les répliques de la fenêtre : « Vous », lui, un autre (l'intendant qui appuie : ses initiales), le récit.
function ficheLignesRecopiees(log,m){
  const prenom=typeof MercenairesRecruitDialogue!=="undefined"?MercenairesRecruitDialogue.firstName(m):"";
  return [...(log?.children||[])].map(el=>{
    const text=(el.querySelector?.("span")?.textContent??el.textContent??"").trim().replace(/^«\s*/,"").replace(/\s*»$/,"");
    if(el.classList?.contains("talk-note")) return {who:"note",text:(el.textContent||"").trim()};
    if(!el.classList?.contains("talk-say")) return null;
    const who=el.classList.contains("talk-say--you")?"you":"merc",nom=(el.querySelector("b")?.textContent||"").trim();
    return who==="merc"&&nom&&nom!==prenom?{who,text,name:nom,face:"autre"}:{who,text};
  }).filter(l=>l&&l.text);
}
// Ses boutons, tels quels (leurs data-* gardent leur action) ; pas de bouton grisé dans la bulle (« Simplement les options »).
function ficheChoixRecopies(box){
  const boutons=[...(box?.querySelectorAll?.("button")||[])].filter(b=>!b.disabled&&b.type!=="submit");
  return `<ol class="talk-options">${boutons.map((b,i)=>{
    const attrs=[...b.attributes].filter(a=>a.name.startsWith("data-")).map(a=>` ${a.name}="${esc(a.value)}"`).join("");
    return `<li><button type="button"${attrs}><span class="talk-num" aria-hidden="true">${i+1}</span><span class="talk-choice">${esc(b.textContent.trim())}</span></button></li>`;
  }).join("")}</ol>`;
}
// La fenêtre change (une relance, le cachot…) : la bulle suit, une fois par tour.
let ficheEchangeAttente=false;
function ficheEchangeSuivre(){
  if(ficheEchangeAttente||!ficheSceneActive("echange")) return;
  ficheEchangeAttente=true;
  queueMicrotask(()=>{ ficheEchangeAttente=false; if(ficheSceneActive("echange")) ficheSceneRendre(); });
}
// Ses répliques gardées dans l'historique de la bulle (qui parle, ce qu'il dit, et un autre que lui : name, face).
function ficheHistoriqueAjoute(m,lignes){
  m.talkLog=FICHE_VIEW.ficheDiscussionAjoute(m.talkLog,lignes.map(l=>({who:l.who,text:l.text,...(l.name?{name:l.name}:{}),...(l.face?{face:l.face}:{})})),
    Number(game.campaign?.day)||0);
  if(typeof saveGame==="function") saveGame();
}

// ---- Discuter : une action du jeu, lancée depuis la bulle ----
// Elle passe par la fonction de l'écran du jeu (la même règle, les mêmes textes). Si elle répond dans la fenêtre des échanges
// (il accepte, il refuse, la relance), l'échange tombe dans la bulle (ficheEchange) et revient au menu une fois réglé ; ce
// qu'elle écrit au journal s'écrit aussi dans la bulle, et dans l'historique de ses discussions.
function ficheAction(c,agir){
  const avant=game.tavernLog?.[0];
  FICHE_BULLE.depuisMenu=true;
  try{ agir(); }finally{ FICHE_BULLE.depuisMenu=false; }
  if(ficheSceneActive()) return;
  const notes=[];
  for(const e of game.tavernLog||[]){ if(e===avant) break; notes.push(e.message); }
  if(notes.length) ficheHistoriqueAjoute(c,notes.reverse().map(text=>({who:"note",text})));
  if(game.campaign?.company.roster.includes(c)&&$("character-dialog")?.open) ficheDiscuter(c);
}
const ficheFill=(c,text,vars={})=>ficheDiscussionFill(c,text,vars);
// L'affecter à une salle (Idan, 2026-12-30 : « dans les bulles de discussion, on change le conseil en ordre ») : par
// bâtiment, les salles où il reste une place (campaign.js, canAssignTraining ; « Pas de bouton grisé ici », 2026-12-06).
function ficheSallesOrdre(c){
  const state=game.campaign,rules=state&&typeof campaignRules==="function"?campaignRules():null;
  if(!rules?.assignTraining||c.id===state.company.captainId) return [];
  const groupes=new Map();
  for(const room of rules.trainingRooms(state)){
    // Une salle qui n'entraîne rien, pleine, ou réservée à d'autres (les ailes des animaux) : pas d'ordre.
    if(!room.trains&&!room.school||!rules.canAssignTraining(state,c,room.code).ok) continue;
    const b=room.building||room.code;
    if(!groupes.has(b)) groupes.set(b,{cle:b,libelle:rules.campBuildingRow?.(b)?.nom||room.name,salles:[]});
    groupes.get(b).salles.push({cle:"salle:"+room.code,libelle:ficheSalleLibelle(room)});
  }
  return [...groupes.values()];
}
// Affecté à une salle : on peut l'en retirer (il se repose dès demain).
function ficheSalleTenue(c){
  const state=game.campaign,rules=state&&typeof campaignRules==="function"?campaignRules():null;
  return rules?.trainingRoomOf&&c.id!==state.company.captainId?rules.trainingRoomOf(state,c):null;
}
// Le seul nom de la salle (Idan, 2026-12-27 : « petit bug ici » : « Salle de la Vie · Vie », « Salle de la
// Transmutation · Transmutation » sur trois lignes ; « En fait, mets juste le nom de la salle »).
const ficheSalleLibelle=room=>room.label||room.name;
function ficheOrdonner(c,code){
  const copy=ficheDiscussionCopie(),state=game.campaign,result=campaignRules().assignTraining(state,c.id,code);
  if(!result.ok){ if(typeof tavernLog==="function") tavernLog(result.reason,"warn"); return ficheDiscuter(c); }
  const salle=result.room.label||result.room.name;
  ficheHistoriqueAjoute(c,[{who:"you",text:ficheFill(c,copy.ordre_dit,{salle})},{who:"note",text:ficheFill(c,copy.ordre_suivi)}]);
  if(typeof saveGame==="function") saveGame();
  ficheDiscuter(c);
}
function ficheRetirerSalle(c){
  const copy=ficheDiscussionCopie(),result=campaignRules().removeTraining(game.campaign,c.id);
  if(!result.ok){ if(typeof tavernLog==="function") tavernLog(result.reason,"warn"); return ficheDiscuter(c); }
  ficheHistoriqueAjoute(c,[{who:"you",text:ficheFill(c,copy.ordre_repos_dit)},{who:"note",text:ficheFill(c,copy.ordre_repos)}]);
  if(typeof saveGame==="function") saveGame();
  ficheDiscuter(c);
}
// Lui proposer un compagnon (Idan, 2026-12-20 : « ajoute les deux ») : les montures de l'Intendance, comme son onglet
// Montures (deal-ui.js, mountDealMenu), avec sa chance de l'apprivoiser en un jour (stable-ui.js, mountOfferOdds) ; rien
// s'il ne peut rien recevoir aujourd'hui (en mission, au repos…).
function ficheMontures(c){
  const state=game.campaign,rules=typeof stableRules==="function"?stableRules():null;
  if(!state||!rules?.isMount||typeof dealRules!=="function") return [];
  if(!dealRules().canDeal(state,c,dealRules().INVENTORY).ok) return [];
  return (state.company.stock||[]).filter(i=>!i.forSale&&rules.isMount(i)).map(item=>{
    const odds=typeof mountOfferOdds==="function"?mountOfferOdds(state,c,item):null;
    return {cle:"monture:"+item.id,libelle:[typeof mountName==="function"?mountName(item):item.name,odds?.label].filter(Boolean).join(" — ")};
  });
}
// Un lieutenant (lieutenant-ui.js, openLieutenantSpeak) : une demande par jour, seulement s'il a quelqu'un à qui l'appliquer.
function ficheLieutenantRegles(c){
  const state=game.campaign,rules=typeof lieutenantRules==="function"?lieutenantRules():null;
  return state&&rules?.isLieutenant?.(state,c)&&rules.canRequest(state,c).ok?rules:null;
}
function ficheLieutenantCibles(c,type){
  const state=game.campaign,rules=ficheLieutenantRegles(c);
  if(!rules) return [];
  return state.company.roster.filter(x=>x!==c&&x.id!==state.company.captainId&&rules.canRequest(state,c,type,x).ok)
    .map(x=>({cle:`lt-cible:${type}:${x.id}`,libelle:x.name}));
}
function ficheLieutenantDemandes(c){
  if(!ficheLieutenantRegles(c)) return [];
  const talk=typeof lieutenantCopy==="function"?lieutenantCopy().talk||{}:{};
  return [["courage",talk.ask_courage],["respect",talk.ask_respect]]
    .filter(([type,libelle])=>libelle&&ficheLieutenantCibles(c,type).length).map(([type,libelle])=>({cle:"lt:"+type,libelle}));
}
// Sa réponse s'écrit dans la bulle et l'historique, comme dans sa fenêtre : l'ordre, il accepte, « Réponse demain matin. ».
function ficheLieutenantDemande(c,arg){
  const state=game.campaign,i=arg.indexOf(":"),type=arg.slice(0,i),id=arg.slice(i+1);
  const target=state?.company.roster.find(x=>String(x.id)===id);
  const result=target&&ficheLieutenantRegles(c)?lieutenantRules().request(state,c.id,type,target.id):null;
  if(!result?.ok) return ficheDiscuter(c);
  const talk=lieutenantCopy().talk||{},vars={cible:MercenairesRecruitDialogue.firstName(target)};
  ficheHistoriqueAjoute(c,[{who:"you",text:MercenairesRecruitDialogue.fill(type==="courage"?talk.order_courage:talk.order_respect,vars,isFemale(target))},
    {who:"merc",text:lieutenantFill(variantPhrase(talk.accepted,`${c.id}|${state.day}|${target.id}`),c,vars)},
    {who:"note",text:talk.note||""}].filter(l=>l.text));
  if(typeof renderGame==="function") renderGame();
  ficheDiscuter(c);
}
// Corvées (lumber-ui.js, CAMP_WORKS) : là où on peut l'envoyer ; ou l'en retirer.
function ficheCorvees(c){
  const state=game.campaign,copy=ficheDiscussionCopie();
  if(!state||typeof CAMP_WORKS==="undefined"||typeof campWorkRules!=="function") return [];
  const out=[];
  for(const course of Object.keys(CAMP_WORKS)){
    const rules=campWorkRules(course);
    if(!rules) continue;
    if(rules.entriesOf(state).some(e=>e.id===c.id)) out.unshift({cle:"corvee-retirer:"+course,libelle:copy.corvee_retirer||"L’en retirer"});
    else if(rules.canSend(state,c).ok) out.push({cle:"corvee:"+course,libelle:copy["corvee_"+course]||course});
  }
  return out;
}
// Apprendre : un sort (un manuel de l'Intendance qu'il peut apprendre ou perfectionner), un port d'armure,
// l'empoisonnement, apprivoiser sa monture ; s'il apprend déjà : arrêter son apprentissage.
function ficheSorts(c){
  const state=game.campaign,copy=ficheDiscussionCopie(),rules=campaignRules().spellStudy;
  if(!rules||typeof manualRules!=="function") return [];
  const vus=new Set(),out=[];
  for(const item of (state.company.stock||[]).filter(i=>!i.forSale)){
    const spell=manualRules().spellOf(item);
    if(!spell||vus.has(spell.code)) continue;
    const connu=(c.spells||[]).some(x=>x.code===spell.code);
    if(connu?rules.canPerfect(state,c,item).ok:rules.canStudy(state,c,item).ok){
      vus.add(spell.code);
      out.push(connu?{cle:"perfectionner:"+item.id,libelle:ficheFill(c,copy.perfectionner,{sort:spell.nom})}:{cle:"sort:"+item.id,libelle:spell.nom});
    }
  }
  return out;
}
function ficheEtude(c){
  const state=game.campaign,rules=campaignRules();
  const spell=rules.spellStudy?.studyOf(state,c.id);
  if(spell&&spell.kind!=="perfect") return {question:rules.spellStudy.isPlanned(spell)?null:spellStudyStopQuestion(spell,c),arreter:()=>stopSpellStudy(spell.id,{confirme:true})};
  for(const course of ["armor","poison"]){
    const r=typeof APTITUDE_STUDIES!=="undefined"?APTITUDE_STUDIES[course].rules():null,study=r?.studyOf(state,c.id);
    if(study) return {question:r.isPlanned(study)?null:aptitudeStopQuestion(study,c,course),arreter:()=>stopArmorStudy(study.id,course,{confirme:true})};
  }
  const taming=rules.tamingRules?.tamingOf(state,c.id);
  if(taming) return {question:null,arreter:()=>stopTaming(taming.id)};
  return null;
}
function ficheApprendre(c){
  const state=game.campaign,copy=ficheDiscussionCopie(),rules=state&&typeof campaignRules==="function"?campaignRules():null;
  if(!rules) return [];
  const out=[];
  if(ficheEtude(c)) out.push({cle:"arreter",libelle:copy.arreter||"Arrêter son apprentissage"});
  if(ficheSorts(c).length) out.push({cle:"apprendre-sort",libelle:copy.apprendre_sort||"Un sort"});
  for(const course of ["armor","poison"]){
    const r=typeof APTITUDE_STUDIES!=="undefined"?APTITUDE_STUDIES[course].rules():null;
    if(r&&r.canStudy(state,c).ok) out.push({cle:"aptitude:"+course,libelle:copy["apprendre_"+course]||course});
  }
  const taming=rules.tamingRules;
  if(taming&&typeof startTaming==="function") for(const item of taming.untamed(c)) if(taming.canTame(state,c,item.id).ok)
    out.push({cle:"apprivoiser:"+item.id,libelle:ficheFill(c,copy.apprendre_monture,{monture:typeof mountName==="function"?mountName(item):item.name})});
  return out;
}
// Professeur d'un sort (spell-study-ui.js) : les élèves de l'École qui apprennent un sort qu'il connaît.
function ficheProfesseurs(c){
  const state=game.campaign,copy=ficheDiscussionCopie(),rules=state&&typeof campaignRules==="function"?campaignRules().spellStudy:null;
  if(!rules||typeof offerStudyTeacher!=="function") return [];
  return rules.studiesOf(state).filter(study=>study.kind!=="perfect"&&study.studentId!==c.id&&rules.canTeach(state,study,c).ok).map(study=>{
    const eleve=state.company.roster.find(x=>x.id===study.studentId);
    return {cle:"professeur:"+study.id,libelle:ficheFill(c,copy.professeur,{sort:study.spellName,eleve:eleve?MercenairesRecruitDialogue.firstName(eleve):""})};
  });
}
// Sa dette (debts-ui.js) : si la compagnie lui doit de l'argent et peut le rembourser.
function ficheDette(c){
  const state=game.campaign,rules=typeof debtRules==="function"?debtRules():null;
  if(!rules||typeof repayDebt!=="function") return null;
  const entry=rules.list(state).find(e=>String(e.id)===String(c.id));
  return entry&&rules.canRepay(state,entry.id).ok?entry:null;
}
// Le cachot (dungeon-ui.js) : l'y envoyer, ou le libérer.
function ficheCachot(c){
  const state=game.campaign,rules=typeof dungeonRules==="function"?dungeonRules():null;
  if(!rules||typeof jailMember!=="function") return null;
  if(c.dungeon) return "liberer";
  return rules.canJail(state,c).ok?"cachot":null;
}

// ---- Discuter : les postes ----
// Idan, 2026-12-06 : « On fait un menu proposer un poste, puis ça doit lister tous les postes disponibles et un bouton
// retour ». Chaque poste : sa règle (canOffer, offer, recall : steward.js, medic.js, school-director.js pour le directeur et
// les maîtres de camp-posts.js ; lieutenants.js pour le lieutenant), ses textes (la proposition, sa réponse, l'issue), qui le
// tient. Un poste est libre quand personne ne le tient (Cruxor, l'ancien intendant, laisse sa place).
function fichePostes(){
  const nom=key=>MercenairesCampPosts.postName(key),list=[];
  if(typeof lieutenantRules==="function") list.push({cle:"lieutenant",libelle:nom("lieutenant"),lieutenant:true});
  if(typeof stewardRules==="function") list.push({cle:"steward",libelle:nom("steward"),regles:()=>stewardRules(),
    copie:()=>stewardCopy(),titulaire:s=>stewardRules().stewardOf(s),fill:stewardFill,graine:"offer"});
  if(typeof medicRules==="function") list.push({cle:"medic",libelle:nom("medic"),regles:()=>medicRules(),
    copie:()=>medicCopy(),titulaire:s=>medicRules().medicOf(s),fill:medicFill,graine:"medic-offer"});
  if(typeof schoolDirectorRules==="function"&&typeof MercenairesCampPosts!=="undefined")
    for(const P of MercenairesCampPosts.POSTS) list.push({cle:P.key,libelle:nom(P.key),regles:()=>schoolDirectorRules(P.key),
      copie:()=>campPostCopy(P.key),titulaire:s=>MercenairesCampPosts.holderOf(s,P),fill:directorFill,graine:P.key+"-offer"});
  return list;
}
function fichePostesLibres(c){
  const state=game.campaign;
  if(!state) return [];
  return fichePostes().filter(p=>{
    if(p.lieutenant){ const r=lieutenantRules(); return !r.blocker(state)&&r.candidates(state).some(x=>x.id===c.id); }
    return !p.titulaire(state)&&p.regles().canOffer(state,c).ok;
  });
}
// Le poste du camp qu'il tient (pas le lieutenant), ou null.
function fichePosteTenu(c){
  const state=game.campaign;
  return state?fichePostes().find(p=>!p.lieutenant&&p.titulaire(state)?.id===c.id)||null:null;
}
// Il accepte toujours (Idan, 2026-12-01), mais renégocie son salaire (Idan, 2027-01-01) : la scène de la promotion, pour
// tous les postes (FICHE_SCENES.lieutenant) ; un salaire fixe : notre proposition, sa réponse, l'issue.
function ficheProposerPoste(c,cle){
  const state=game.campaign,p=fichePostesLibres(c).find(x=>x.cle===cle);
  if(!p) return ficheDiscuter(c);
  if(p.lieutenant){
    FICHE_BULLE.depuisMenu=true;
    openLieutenantTalk(c.id);
    FICHE_BULLE.depuisMenu=false;
    return;
  }
  // Tous les officiers renégocient leur salaire (lieutenant-ui.js, openPostTalk : la scène de la promotion) ; un salaire
  // fixe (Cruxor) : nommé tout de suite, sa réponse ci-dessous.
  FICHE_BULLE.depuisMenu=true;
  const talk=openPostTalk(c.id,cle);
  FICHE_BULLE.depuisMenu=false;
  if(!talk.fixed) return talk.ok?undefined:ficheDiscuter(c);
  const result=talk.result||{};
  if(!result.ok){ if(typeof tavernLog==="function") tavernLog(result.reason,"warn"); return ficheDiscuter(c); }
  const copy=p.copie().offer||{},day=state.day;
  const lignes=[{who:"you",text:copy.proposal||""},
    {who:"merc",text:p.fill(variantPhrase(copy.accepted||[],`${c.id}|${day}|${p.graine}`),c)},
    {who:"note",text:p.fill(copy.outcome_accepted,c,{affinite:postAffinityText(result.affinityDelta)})}];
  if(result.oldRetired&&typeof oldStewardCopy==="function"){
    const old=oldStewardCopy(),nom=old.nom||"Cruxor Limortel";
    if(typeof tavernLog==="function") tavernLog(`${nom} part à la retraite.`,"info");
    lignes.push({who:"merc",name:nom,face:"cruxor",text:stewardFill(variantPhrase(old.talk?.farewell||[],`${day}|farewell`),c,
      {intendant:MercenairesRecruitDialogue.firstName(c)})});
  }
  ficheHistoriqueAjoute(c,lignes);
  if(typeof renderGame==="function") renderGame();
  ficheDiscuter(c);
}
// Le renvoyer sur le terrain : il quitte son poste (toujours ; son affinité baisse) ; l'issue, aussi au journal.
function ficheRenvoyer(c){
  const state=game.campaign,p=fichePosteTenu(c);
  if(!p) return ficheDiscuter(c);
  const result=p.regles().recall(state);
  if(!result.ok){ if(typeof tavernLog==="function") tavernLog(result.reason,"info"); return ficheDiscuter(c); }
  const issue=p.fill(p.copie().recall?.outcome||"",c,{affinite:postAffinityText(result.affinityDelta)});
  if(typeof tavernLog==="function") tavernLog(issue,"info");
  ficheHistoriqueAjoute(c,[{who:"note",text:issue}]);
  if(typeof renderGame==="function") renderGame();
  ficheDiscuter(c);
}
function ficheBulleClic(event){
  if(event.target.closest?.(".conv-fold")) return ficheBulleGrand(!FICHE_BULLE.grand);
  const step=event.target.closest?.("#sheet-offer [data-offer-step]");
  if(step){
    if(!step.disabled){
      const box=step.closest(".offer-amount"),input=box.querySelector("input"),floor=Number(box.dataset.floor)||0;
      input.value=Math.max(floor,Math.round(Number(input.value)||0)+Number(step.dataset.offerStep));
      ficheOffreSync();
    }
    return;
  }
  const q=event.target.closest?.("[data-sheet-talk]");
  if(!q) return;
  if(q.dataset.sheetTalk==="partir") return ficheBulleQuitter();
  FICHE_BULLE.choisir?.(q.dataset.sheetTalk);
}
function ficheOffreProposer(event){
  if(event.target?.id!=="sheet-offer") return;
  event.preventDefault();
  FICHE_BULLE.choisir?.(FICHE_BULLE.offre?.cle||"offer",Math.max(0,Math.round(Number($("sheet-offer-montant")?.value)||0)));
}
if(typeof document!=="undefined"){
  const brancher=()=>{
    document.getElementById("fiche-complete")?.addEventListener("click",ficheClic);
    document.getElementById("sheet-talk")?.addEventListener("click",ficheBulleClic);
    document.getElementById("sheet-talk")?.addEventListener("submit",ficheOffreProposer);
    document.getElementById("sheet-talk")?.addEventListener("input",ficheOffreSync);
    // Échap remonte d'abord la bulle, puis ferme le volet ouvert, puis la fiche.
    const dialog=document.getElementById("character-dialog");
    dialog?.addEventListener("cancel",event=>{
      if(!event.currentTarget.classList.contains("fc-on")) return;
      if(ficheBulleOuverte()){ event.preventDefault(); return ficheBulleQuitter(); }
      if(!FICHE.volet) return;
      event.preventDefault(); FICHE.volet=null; renderFicheComplete(game.sheetCharacter);
    });
    // La fiche fermée : la bulle aussi (une scène est remise à plus tard). L'événement arrive après coup : si la fiche s'est
    // rouverte entre-temps (une scène qui l'attend, sur une autre fiche), on n'y touche pas.
    dialog?.addEventListener("close",()=>{ if(!dialog.open&&ficheBulleOuverte()) ficheBulleQuitter(); });
    // La fenêtre des échanges, suivie par la bulle (ficheEchange).
    if(typeof MutationObserver!=="undefined") for(const id of ["deal-talk-log","deal-talk-choices"]){
      const box=document.getElementById(id);
      if(box) new MutationObserver(ficheEchangeSuivre).observe(box,{childList:true,subtree:true,characterData:true});
    }
  };
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",brancher); else brancher();
}
