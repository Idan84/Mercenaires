"use strict";

// L'entraînement dans les salles (Idan, 2026-12-30 : « L'entrainement : Ils n'y vont plus seul. Il faut les affecter.
// Par contre, quand ils y sont, ils restent jusqu'à nouvel ordre »). Module pur : campaign.js lui donne, chaque matin,
// les salles construites (places, niveau), ceux qui s'entraînent aujourd'hui dans la salle où on les a affectés et les
// maîtres de chaque bâtiment.
// - Pas de test : un mercenaire affecté s'entraîne tous les jours dans sa salle ; blessé, fatigué, en mission ou en
//   train d'apprendre, il ne gagne rien ce jour-là et garde sa place (campaign.js, runSchoolDay).
// - Gain par jour : 80 × carac / 50 × (1 + 0,1 × niveau de la salle) × (1 + niveau du maître / 100)
//   × (1 + Transmission du savoir du maître / 100), la carac du bâtiment (apprend_avec : Intelligence à l'École,
//   Endurance, Volonté, Dextérité ailleurs) ; niveau du maître : sa valeur dans ce que travaille la salle (son école dans
//   la salle d'une école, sa Puissance magique dans la salle généraliste) ; sans maître, ces deux facteurs valent 1.
//   Salle d'une école : l'XP va à l'école, ses deux opposées perdent la moitié du gain à elles deux (progression.js) ;
//   salle généraliste : l'XP va à la Puissance magique ; caractéristiques et résistances montent ; une arme, une
//   catégorie ou un style fait reculer les autres comme en combat (progression.martialSpread).
// - Les maîtres (Idan, 2026-11-03) : le directeur à l'École, le Doctore au Ludus, le Vétéran à l'Académie de la survie,
//   le Maître des lames au Cercle des Fines Lames ; chacun gagne 20 XP de Transmission du savoir par élève de son
//   bâtiment et par jour.
// Avec son compagnon (Idan, 2026-11-07 : « Charisme + Intelligence + Intimidation. Un mix des trois ») : les Écuries
// (Équidés) et le Chenil (Canidés), ailes de la Grange du dresseur ; seulement pour celui qui y a son animal apprivoisé
// (room.only) ; gain avec la moyenne de ses Charisme, Intelligence et Intimidation (apprend_avec : une liste) ; la
// famille et Compagnon animal montent du gain chacune (sans recul des autres familles, comme en combat).
// Constantes : formula-constants.json (school.training.*). Doc 11 §7.
(function(root,factory){
  // La progression (progression.js) : le recul des écoles et des armes ; lue au moment de créer les règles (le script se
  // charge après celui-ci dans la page).
  const progressionModule=()=>typeof module!=="undefined"&&module.exports?require("./progression.js"):root.MercenairesProgression;
  const api=factory(progressionModule);
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.MercenairesSchoolTraining=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(progressionModule){
  // Les constantes de formula-constants.json (reference-tables.js).
  const Tables=globalThis.MercenairesTables||require("./reference-tables.js");
  const HALL="magic_school";
  // Une salle réservée (les ailes des animaux, room.only : ceux qui y ont leur animal apprivoisé, pas au repos ; Idan,
  // 2026-11-07) : l'entraînement du matin, l'affectation et la fiche lisent cette règle.
  const allows=(room,m)=>!room?.only||room.only.has(m?.id);
  const TRANSMISSION="Transmission du savoir";
  const MAGIC_POWER="Puissance magique";
  const ANIMAL_COMPANION="Compagnon animal";

  // progression (facultatif) : createProgressionRules(...).
  function createSchoolTrainingRules({reference,progression=null}={}){
    const k=(code,fallback)=>Tables.constant(reference,code,fallback);
    const C={
      baseXp:k("school.training.base_xp",80),intelligenceDivisor:k("school.training.intelligence_divisor",50),
      roomBonus:k("school.training.room_level_bonus",0.1),directorDivisor:k("school.training.director_level_divisor",100),
      transmissionDivisor:k("school.training.transmission_divisor",100),directorXp:k("school.training.director_transmission_xp",20)
    };
    // Le recul des écoles opposées et des autres armes : progression.js (magicSpread, martialSpread), comme en combat ;
    // sans progression fournie, celle du module.
    const spreads=progression||progressionModule()?.createProgressionRules({reference})||null;
    const stat=(m,name)=>Number(m?.stats?.[name])||0;
    const schoolOf=(m,school)=>Number(m?.skills?.magic?.[school])||0;
    // Niveau du directeur ou du maître dans la salle : sa valeur dans ce qu'elle travaille (son école dans la salle d'une
    // école, sa Puissance magique dans la salle généraliste, sa Force à la Meule…).
    function directorLevel(director,room){
      return director?valueOf(director,room):0;
    }
    // Ce que travaille une salle : son école, ou room.trains (Puissance magique pour la salle généraliste de l'École).
    const trainsOf=room=>room?.school||room?.trains||MAGIC_POWER;
    // La valeur du mercenaire pour ce que travaille la salle (caractéristique, résistance, compétence martiale ou école).
    // « Résistance physique » (Idan, 2026-12-24) : le groupe des trois résistances physiques, leur moyenne.
    const PHYSICAL_GROUP="Résistance physique";
    const PHYSICAL_RESISTANCES=["Résistance au tranchant","Résistance au perforant","Résistance au contondant"];
    const physicalOf=m=>PHYSICAL_RESISTANCES.filter(n=>n in (m?.resistances||{}));
    function valueOf(m,room){
      if(room?.school) return schoolOf(m,room.school);
      const name=trainsOf(room);
      const physical=name===PHYSICAL_GROUP?physicalOf(m):[];
      if(physical.length) return physical.reduce((sum,n)=>sum+(Number(m.resistances[n])||0),0)/physical.length;
      for(const group of [m?.stats,m?.resistances,m?.skills?.martial,m?.skills?.magic,m?.skills?.animal]){
        if(group&&name in group) return Number(group[name])||0;
      }
      return 0;
    }
    // La caractéristique qui fait le gain : une caractéristique, ou la moyenne d'une liste (« Charisme, Intelligence,
    // Intimidation » : une caractéristique ou une compétence sociale chacune).
    function learnValue(m,learnWith){
      const names=String(learnWith||"Intelligence").split(",").map(x=>x.trim()).filter(Boolean);
      const one=name=>name in (m?.stats||{})?stat(m,name):Number(m?.skills?.social?.[name]??m?.skills?.martial?.[name])||0;
      return names.reduce((sum,name)=>sum+one(name),0)/names.length;
    }
    // XP d'une journée dans la salle room ({ code, school, level, learnWith }).
    function dailyXp(m,room,director=null){
      const intelligence=learnValue(m,room?.learnWith)/C.intelligenceDivisor;
      const roomFactor=1+C.roomBonus*(Number(room?.level)||0);
      const directorFactor=director?1+directorLevel(director,room)/C.directorDivisor:1;
      const transmission=director?1+(Number(director.skills?.camp?.[TRANSMISSION])||0)/C.transmissionDivisor:1;
      return Math.max(0,Math.round(C.baseXp*intelligence*roomFactor*directorFactor*transmission));
    }
    // L'XP d'une journée, à appliquer avec progression.apply : l'école et ses opposées, une caractéristique, une résistance
    // ou une compétence martiale (avec le recul des autres) ; m : le mercenaire (où ranger l'XP).
    function xpOf(room,xp,m=null){
      if(!room.school){
        const name=trainsOf(room);
        if(name===MAGIC_POWER||(m?.stats&&name in m.stats)) return {stats:{[name]:xp}};
        if(m?.resistances&&name in m.resistances) return {resistances:{[name]:xp}};
        // La salle de la Résistance physique : les trois résistances physiques à la fois.
        if(name===PHYSICAL_GROUP&&physicalOf(m).length) return {resistances:Object.fromEntries(physicalOf(m).map(n=>[n,xp]))};
        // Une famille d'animaux (Équidés, Canidés) : elle et Compagnon animal.
        if(room.animal) return {skills:{animal:{[name]:xp,[ANIMAL_COMPANION]:xp}}};
        const raw={[name]:xp};
        return {skills:{martial:spreads?spreads.martialSpread(m,raw):raw}};
      }
      const raw={[room.school]:xp};
      return {skills:{magic:spreads?spreads.magicSpread(raw):raw}};
    }

    // Une journée (Idan, 2026-12-30 : « Ils n'y vont plus seul. Il faut les affecter. Par contre, quand ils y sont, ils
    // restent jusqu'à nouvel ordre ») : rooms : [{ code, building, school, trains, learnWith, level, places }] (salles et
    // ailes construites) ; trainees : [{ mercenary, code }], ceux qui s'entraînent aujourd'hui dans la salle où on les a
    // affectés (campaign.js écarte les blessés, les fatigués, ceux qui sont en mission ou qui apprennent) ; sans test.
    // masters : les maîtres par bâtiment ({ magic_school: directeur, ludus: Doctore, … }) ; director : l'ancien
    // paramètre, le directeur de l'École seul.
    // Renvoie { entries, directorXp, masterXp } (masterXp : l'XP de Transmission par bâtiment) ; chaque entrée : { id,
    // name, code, school, xp }. L'XP est appliquée si progression est fourni.
    function runDay({rooms=[],trainees=[],director=null,masters=null}={}){
      const byCode=new Map(rooms.map(room=>[room.code,room]));
      const teachers=masters||{[HALL]:director};
      const buildingOf=room=>room.building||HALL;
      const masterOf=room=>teachers[buildingOf(room)]||null;
      const entries=[];
      for(const {mercenary:m,code} of trainees){
        const room=byCode.get(code);
        if(!m||!room||!allows(room,m)) continue;
        const xp=dailyXp(m,room,masterOf(room));
        if(progression&&xp>0) progression.apply(m,xpOf(room,xp,m));
        entries.push({id:m.id,name:m.name,code:room.code,school:room.school||null,xp});
      }
      // Chaque maître compte les élèves de son bâtiment.
      const masterXp={};
      for(const [building,master] of Object.entries(teachers)){
        if(!master) continue;
        const students=entries.filter(e=>e.code&&buildingOf(byCode.get(e.code))===building&&e.id!==master.id).length;
        const xp=students?C.directorXp*students:0;
        if(!xp) continue;
        masterXp[building]=xp;
        if(progression) progression.apply(master,{skills:{camp:{[TRANSMISSION]:xp}}});
      }
      return {entries,directorXp:masterXp[HALL]||0,masterXp};
    }

    return {constants:C,HALL,allows,valueOf,directorLevel,learnValue,dailyXp,xpOf,runDay};
  }

  return {createSchoolTrainingRules,allows};
});
