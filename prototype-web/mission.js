"use strict";

// Cases carrées (doc 04, « Passage aux cases carrées », Idan, 2026-11-17) : q = la colonne, r = la ligne ; on se déplace
// en ligne droite, vers les 4 cases voisines (est, nord, ouest, sud). Les noms « hex » viennent des hexagones d'avant.
const HEX_DIRS=[{q:1,r:0},{q:0,r:-1},{q:-1,r:0},{q:0,r:1}];
// Carte rectangulaire ; size : la demi-largeur d'une case, en pixels.
const MISSION_MAP={cols:13,rows:9,size:30,spawnRows:[3,4,5],spawnInset:2};
// Taille de la carte : 13 × 9 pour la Mission Test, plus grande pour un contrat ou une chasse (doc 17 : 36 × 25, le camp au
// centre ; Idan, 2026-11-09).
function setMissionMapSize({cols=13,rows=9}={}){ MISSION_MAP.cols=cols; MISSION_MAP.rows=rows; }
function missionColumn(q){ return q; }
function missionAxial(col,r){ return {q:col,r}; }
// Le journal compte en cases (grille carrée) : « 1 case », « 3 cases ».
function missionCases(n){ return n+" case"+(Math.abs(n)>1?"s":""); }
function missionCells(){
  const cells=[];
  for(let r=0;r<MISSION_MAP.rows;r++) for(let col=0;col<MISSION_MAP.cols;col++) cells.push(missionAxial(col,r));
  return cells;
}

function missionKey(q,r){ return q+","+r; }
function validMissionHex(q,r){ const col=missionColumn(q,r); return r>=0&&r<MISSION_MAP.rows&&col>=0&&col<MISSION_MAP.cols; }
function missionNeighbors(c){ return HEX_DIRS.map(d=>({q:c.q+d.q,r:c.r+d.r})).filter(n=>validMissionHex(n.q,n.r)); }
function missionUnits(){ return game.mission?[...game.mission.players,...game.mission.enemies]:[]; }
function livingMissionUnits(team){ return (team==="player"?game.mission.players:game.mission.enemies).filter(u=>u.alive); }
function missionActiveUnit(){ return game.mission?.activeUnit||null; }
function missionOpponents(unit){ return livingMissionUnits(unit.team==="player"?"enemy":"player"); }
function missionEncircled(unit){ return game.mission.engine.isEncircled(unit,missionOpponents(unit)); }

// Grandes créatures (doc 04 ; Idan, 2026-11-06 : tailles 1, 3 et 7 cases, « Un cheval, deux cases ») : les cases d'un
// personnage (combat-engine.js, footprint) ; une seule pour la plupart.
function missionEngine(){ return game.mission?.engine||(typeof combatEngine==="function"?combatEngine():null); }
function missionFootprint(u){ const e=missionEngine(); return e?.footprint?e.footprint(u):[{q:u.q,r:u.r}]; }
function missionLarge(u){ return Boolean(u?.character&&missionEngine()?.isLarge?.(u)); }
// Placement : une grande créature prend la case d'ancrage la plus proche de la sienne où toute son empreinte tient (dans la
// carte, sans autre personnage) ; les autres gardent leur place.
function fitMissionLarge(units,others=[]){
  const e=missionEngine();
  if(!e?.isLarge) return units;
  const taken=new Set(),mark=u=>e.footprint(u).forEach(c=>taken.add(missionKey(c.q,c.r)));
  others.forEach(mark);
  units.filter(u=>!e.isLarge(u)).forEach(mark);
  for(const u of units.filter(x=>e.isLarge(x))){
    const fits=c=>e.footprintAt(c.q,c.r,e.sizeOf(u),u.facing).every(x=>validMissionHex(x.q,x.r)&&!taken.has(missionKey(x.q,x.r)));
    const seen=new Set([missionKey(u.q,u.r)]),queue=[{q:u.q,r:u.r}];
    while(queue.length){
      const c=queue.shift();
      if(fits(c)){ u.q=c.q;u.r=c.r;break; }
      for(const n of missionNeighbors(c)){ const k=missionKey(n.q,n.r); if(!seen.has(k)){ seen.add(k);queue.push(n); } }
    }
    mark(u);
  }
  return units;
}
function missionOccupies(u,q,r){ return missionFootprint(u).some(c=>c.q===q&&c.r===r); }
function missionUnitAtCell(q,r,filter=x=>x.alive&&!x.offMap){ return missionUnits().find(x=>filter(x)&&missionOccupies(x,q,r))||null; }
// Le personnage posé sur une autre case (un pas, une case visée) : pour une grande créature, avec son empreinte et son sens.
function missionAt(unit,cell){
  return missionLarge(unit)?{q:cell.q,r:cell.r,facing:cell.facing??unit.facing,character:unit.character}:{q:cell.q,r:cell.r};
}
// Un ennemi caché n'arrête pas celui qui ne le voit pas (brouillard de guerre, Idan, 2026-11-09) : on tombe sur lui en
// entrant dans sa case (moveMissionUnitAlongPath).
function occupiedMissionKeys(except=null){
  const keys=new Set(missionUnits().filter(u=>u.alive&&u!==except&&!(except&&missionHiddenFrom(u,except))).flatMap(missionFootprint).map(c=>missionKey(c.q,c.r)));
  for(const t of game.mission?.terrain||[]) keys.add(missionKey(t.q,t.r));
  // Un volant passe au-dessus du décor infranchissable (missionPaths l'empêche de s'y arrêter).
  if(!missionFlies(except)) for(const d of game.mission?.decor||[]) if(missionDecorBlocksMove(d.q,d.r,except)) keys.add(missionKey(d.q,d.r));
  return keys;
}
// Décor (doc 04 ; Idan, 2026-11-06 ; terrain-decors.json) : m.decor = [{q, r, code}]. Trois réglages par décor : le
// passage (coût de mouvement de la case : 1, 2, 3 ou 4 ; null : infranchissable), la vue, la couverture.
function missionDecorRow(code){ return (game.referenceData?.terrainDecors?.rows||[]).find(d=>d.code===code)||null; }
// Grille carrée (doc 04, « Le modèle de la case » ; game-core/combat-grid.js, porté par le moteur : engine.grid) : m.decor
// mêle les cases ({q, r, code}) et les arêtes ({q, r, side, code} : entre la case et sa voisine du côté side, 0 est,
// 1 nord, 2 ouest, 3 sud ; (q, r) est le côté défendu). Le code est un décor (son dessin) ou directement une case.
const missionIsEdge=d=>d?.side!=null;
function missionDecorAt(q,r){
  const cell=(game.mission?.decor||[]).find(d=>d.q===q&&d.r===r&&!missionIsEdge(d));
  return cell?missionDecorRow(cell.code)||missionGrid()?.cellRow(cell.code)||null:null;
}
const MISSION_GRID_MAPS=new WeakMap();
function missionGrid(){ return game.mission?.engine?.grid||null; }
function missionGridMap(){
  const m=game.mission,grid=missionGrid();
  if(!m||!grid) return null;
  const decor=m.decor||[],known=MISSION_GRID_MAPS.get(m);
  if(known&&known.decor===decor&&known.size===decor.length) return known.map;
  const map=grid.createMap({decor:decor.filter(d=>!missionIsEdge(d)),edges:decor.filter(missionIsEdge)});
  MISSION_GRID_MAPS.set(m,{decor,size:decor.length,map});
  return map;
}
// Ses capacités de terrain (terrain-skills.json) ; monté, celles de sa monture.
function missionTerrainSkills(unit){
  const e=missionEngine();
  return unit?.character&&e?.terrainSkillsOf?e.terrainSkillsOf(e.mountOf?.(unit)||unit):[];
}
// La case de la grille (sa règle, combat-cells.json) : le Terrain par défaut sans décor.
function missionGridCell(q,r){ return missionGrid()?.cell(missionGridMap(),{q,r})||null; }
// Une case trop chère pour y entrer à pied (100 PM : le mur, la montagne, le gouffre, l'eau profonde sans Respiration
// aquatique ; Idan : « Juste une valeur de déplacement de 100 PM »).
function missionDecorBlocksMove(q,r,unit=null){
  const grid=missionGrid();
  return grid?grid.blocksMove(missionGridMap(),{q,r},{skills:missionTerrainSkills(unit)}):false;
}
// Points de mouvement pour entrer dans la case, au quart de point (combat-cells.json ; ses capacités de terrain), sans
// l'arête franchie (missionStepCost).
function missionDecorCost(c,unit=null){
  const grid=missionGrid();
  if(!grid) return 1;
  const pm=grid.stepCost(missionGridMap(),null,c,{skills:missionTerrainSkills(unit)});
  return pm>=grid.IMPASSABLE?Infinity:pm;
}
// Le malus de l'arête entre deux cases voisines (0 sans arête).
function missionEdgePm(a,b){ return a&&b?Number(missionGrid()?.edge(missionGridMap(),a,b)?.row.pm)||0:0; }
// Discrétion gagnée sur sa case (Déplacement aquatique, Déplacement sylvain : +30 tant qu'il y est).
function missionTerrainStealth(unit){
  const grid=missionGrid(),cell=unit?missionGridCell(unit.q,unit.r):null;
  return grid&&cell?grid.skillEffect(missionTerrainSkills(unit),cell.code).discretion:0;
}
// Pas d'altitude en phase 1 (doc 04, « Le modèle de la case » ; Idan, 2026-11-17 : « On retire l'altitude pour l'instant.
// Trop complexe à gérer en phase 1 ») : plus de relief, de falaises ni de camp en hauteur.
// Vol (les chauves-souris de la Cour de sang ; Idan, 2026-11-06 : « Elles volent donc ignorent les pénalités de
// mouvement », « Elles survolent tout ») : 1 point par case au plus, sans malus de décor ; elles passent au-dessus d'un
// décor infranchissable, mais ne peuvent pas s'y arrêter. Monté sur un volant (le pégase ; Idan, 2026-11-09), le couple vole.
function missionFlies(unit){
  return Boolean(unit?.character?.flies)||Boolean(missionEngine()?.mountOf?.(unit)?.character?.flies)||Boolean(missionEngine()?.skillFlies?.(unit));
}
// Un pas de from à c : le PM de la case, plus l'arête franchie (grille carrée). Un volant (unit) : au plus 1.
function missionStepCost(c,from=null,unit=null){
  const grid=missionGrid();
  if(missionFlies(unit)) return grid?grid.stepCost(missionGridMap(),from,c,{flies:true}):1;
  const cell=missionDecorCost(c,unit);
  return Number.isFinite(cell)?cell+missionEdgePm(from,c):cell;
}
// Un pas d'une grande créature (non volante : chaque case de son empreinte libre et franchissable ; le pas coûte la case la
// plus lente qu'elle couvre, plus l'arête que franchit sa tête) : {cost, facing}, ou null. Une
// créature longue (une monture) suit son pas : le corps prend la place de la tête ; un triangle prend le premier sens qui
// passe ; une créature énorme n'a pas de sens.
function missionLargeStep(mover,cur,next,blocked){
  const e=game.mission.engine,size=e.sizeOf(mover),flyer=missionFlies(mover);
  const dir=HEX_DIRS.findIndex(d=>cur.q+d.q===next.q&&cur.r+d.r===next.r);
  const facings=size==="longue"?[dir]:size==="grande"?[cur.facing??mover.facing??0,0,1,2,3]:[0];
  for(const facing of new Set(facings)){
    const cells=e.footprintAt(next.q,next.r,size,facing);
    if(!cells.every(c=>validMissionHex(c.q,c.r)&&!blocked.has(missionKey(c.q,c.r)))) continue;
    if(flyer) return {cost:missionStepCost(next,cur,mover),facing};
    // Sa tête franchit l'arête (« elle va dans la direction choisie depuis la case de sa tête »), le corps suit.
    const decor=Math.max(...cells.map(c=>missionDecorCost(c,mover)))+missionEdgePm(cur,next);
    if(!Number.isFinite(decor)) continue;
    return {cost:decor,facing};
  }
  return null;
}
// Une grande créature volante peut survoler un décor infranchissable, mais pas s'y arrêter (aucune de ses cases).
function missionCanStop(mover,cell){
  if(!missionFlies(mover)) return true;
  return game.mission.engine.footprint(missionAt(mover,cell)).every(c=>!missionDecorBlocksMove(c.q,c.r,mover));
}
function missionPathCost(path,start=null){
  let prev=start,total=0;
  const unit=start?.character?start:null;
  if(missionLarge(unit)){
    const blocked=occupiedMissionKeys(unit);
    prev={q:unit.q,r:unit.r,facing:unit.facing};
    for(const c of path||[]){ total+=missionLargeStep(unit,prev,c,blocked)?.cost??Infinity; prev={...c,facing:c.facing??prev.facing}; }
    return total;
  }
  for(const c of path||[]){ total+=missionStepCost(c,prev,unit); prev=c; }
  return total;
}
// Au survol d'une case (grille carrée) : « Buissons (Végétation souple) : 1,5 PM · Muret à l'est : +0,5 PM ».
const missionPm=n=>String(Math.round(Number(n)*100)/100).replace(".",",");
const MISSION_SIDE_NAMES=["à l’est","au nord","à l’ouest","au sud"];
function missionCellLabel(q,r){
  const grid=missionGrid(),map=missionGridMap();
  if(!grid) return "";
  const parts=[],cell=grid.cell(map,{q,r}),decor=missionDecorAt(q,r);
  if(cell.code!=="terrain"){
    const name=decor&&decor.nom!==cell.nom?decor.nom+" ("+cell.nom+")":cell.nom;
    parts.push(name+" : "+(cell.pm>=grid.IMPASSABLE?"infranchissable à pied ("+missionPm(cell.pm)+" PM)":missionPm(cell.pm)+" PM")+(cell.bloque_vue?", bloque la vue":""));
  }
  grid.SIDES.forEach((d,i)=>{
    const edge=grid.edge(map,{q,r},{q:q+d.q,r:r+d.r});
    if(!edge) return;
    const shown=missionDecorRow(edge.decor),name=shown&&shown.nom!==edge.row.nom?shown.nom+" ("+edge.row.nom+")":edge.row.nom;
    const view=edge.row.vue==="bloque"?", bloque la vue":edge.row.vue==="sens"?(edge.defended.q===q&&edge.defended.r===r?", on voit dehors":", on ne voit pas dedans"):"";
    parts.push(name+" "+MISSION_SIDE_NAMES[i]+" : +"+missionPm(edge.row.pm)+" PM"+view+(edge.row.corps_a_corps===false?", pas de corps à corps à travers":""));
  });
  return parts.join(" · ");
}
// L'Esquive du terrain (grille carrée, doc 04 ; Idan, 2026-11-17 : « On vire tout le système de couverture ») : celle de
// la case de la cible et de l'arête qui fait face à from (combat-grid.js, dodge), avec ses capacités de terrain
// (Respiration aquatique). Elle compte contre les tirs, les sorts qui volent et la charge (charge : double, sauf aérienne).
// Une grande créature se couvre mal : l'Esquive de sa case la plus exposée.
function missionTerrainDodge(from,target,{charge=false,aerial=false}={}){
  const grid=missionGrid();
  if(!grid||!from||!target) return 0;
  const map=missionGridMap(),skills=target.character?missionTerrainSkills(target):[];
  const origin={q:from.q,r:from.r};
  const cells=target.character&&missionLarge(target)?missionFootprint(target):[{q:target.q,r:target.r}];
  return Math.min(...cells.map(c=>grid.dodge(map,c,origin,{skills,charge,aerial})));
}
// Se cacher (Idan, 2026-11-17 : « Se cacher, c'est une action rapide. On choisit de se cacher au lieu de boire une potion.
// Ça amène +10 en discrétion + bonus de la case. On peut le faire que si on n'est pas encore repéré ») : au repérage,
// + combat.stealth.hide_bonus, plus le « Se cacher » de la case où il est (végétation souple, éboulis +30 ; eau peu
// profonde +10), tant qu'on ne l'a pas repéré.
function missionCanHide(u){ return Boolean(u?.alive&&!u.offMap&&u.camouflaged&&!u.hiding&&u.quickAvailable!==false); }
function missionHideBonus(unit){
  if(!unit?.hiding||!unit.camouflaged) return 0;
  const cell=missionGridCell(unit.q,unit.r);
  return (Number(missionEngine()?.HIDE_BONUS)||10)+(Number(cell?.se_cacher)||0);
}
function missionHide(u){
  if(!missionCanHide(u)) return false;
  u.hiding=true;u.quickAvailable=false;
  missionFx(u,"Caché");
  // Un ennemi caché ne se trahit pas dans le journal (brouillard de guerre).
  if(missionShownToPlayer(u)) missionLog(u.character.name+" se cache (Discrétion +"+missionHideBonus(u)+" au repérage).","info");
  return true;
}
function hideMissionUnit(){
  const u=missionActiveUnit(),m=game.mission;
  if(!u||m.phase!=="player"||m.over||!missionHide(u)) return;
  renderMission();
}
// Vue (Idan, 2026-11-06 : « Derrière une forêt, on voit pas » ; dedans, « oui » : on n'y est vu qu'au contact).
// Altitude : une case entre les deux dont le sommet (sa hauteur, + 1 si son décor bloque la vue) dépasse les deux personnages
// coupe la vue ; plus haut, on voit par-dessus.
// Grille carrée (doc 04, « Le modèle de la case ») : une case qui bloque la vue (la forêt, le mur) ; dedans, on n'est
// ciblable qu'au contact, mais de sa case on voit dehors si rien d'autre ne coupe la ligne (« s'il est à l'orée de la
// forêt »). Une arête qui bloque la vue, ou « un seul sens » vue de l'extérieur (la palissade, la meurtrière : on voit du côté
// défendu vers l'extérieur). Par un coin, la ligne n'est coupée que si les deux détours le sont.
function missionDecorBlocksSight(a,b,blockers=null){
  if(!game.mission?.decor?.length&&!blockers?.size) return false;
  const e=game.mission.engine,grid=missionGrid(),map=missionGridMap();
  const decorBlocks=c=>Boolean(missionGridCell(c.q,c.r)?.bloque_vue);
  const blocks=c=>decorBlocks(c)||Boolean(blockers?.has(missionKey(c.q,c.r)));
  // Dans une case qui bloque la vue, on n'est ciblable qu'au contact ; le personnage qui se tient sur la case visée ne la
  // cache pas, lui (seules les cases entre les deux comptent pour les personnages).
  if(e.axialDistance(a,b)>1&&decorBlocks(b)) return true;
  const edge=(x,y)=>Boolean(grid?.edgeBlocksSight(map,x,y));
  const step=(x,y)=>{
    if(x.q===y.q||x.r===y.r) return edge(x,y);
    const m1={q:y.q,r:x.r},m2={q:x.q,r:y.r};
    return (edge(x,m1)||edge(m1,y))&&(edge(x,m2)||edge(m2,y));
  };
  // La ligne qui frôle le coin d'un décor (Idan, 2026-11-14 : « Frôler ne bloque pas ») : coupée seulement des deux côtés.
  return e.hexLineSides(a,b).every(line=>line.slice(1,-1).some(blocks)
    ||line.some((c,i)=>i>0&&step(line[i-1],c)));
}
// Mission Test (étape 1 du décor) : quelques groupes de décor au hasard, entre les deux lignes de déploiement. Garde-fou
// (Idan, 2026-11-18 : « on ne peut pas mettre d'enceinte totale de mur ») : on retire tant qu'une case où l'on peut se tenir
// est enfermée (murs, palissade, muraille : combat-grid.js, closedPockets) ; au bout de 30 tirages, pas de décor.
const MISSION_DECOR_TRIES=30;
function generateMissionDecor(){
  for(let i=0;i<MISSION_DECOR_TRIES;i++){
    const decor=drawMissionDecor();
    if(!missionDecorEnclosed(decor).length) return decor;
  }
  return [];
}
// Les cases enfermées par ce décor : celles qu'on n'atteint pas à pied depuis le bord ouest (où se déploie l'escouade, sans
// décor) sans passer par un mur ni franchir une palissade ou une muraille.
function missionDecorEnclosed(decor){
  const grid=missionGrid();
  if(!grid?.closedPockets) return [];
  const map=grid.createMap({decor:decor.filter(d=>!missionIsEdge(d)),edges:decor.filter(missionIsEdge)});
  const from=missionCells().filter(c=>missionColumn(c.q,c.r)===0);
  return grid.closedPockets(map,{cols:MISSION_MAP.cols,rows:MISSION_MAP.rows,from});
}
function drawMissionDecor(){
  // La palissade sert à l'enceinte des camps de contrat (mission-landscapes.json), pas au hasard.
  const wall=game.referenceData?.missionLandscapes?.enceinte?.decor;
  // Les tonneaux restent à la cave (La Cave, generateCellarDecor).
  const rows=(game.referenceData?.terrainDecors?.rows||[]).filter(row=>row.code!==wall&&row.code!==CELLAR_DECOR);
  // Grille carrée : les cases qu'aucun décor ne dessine encore (le plancher) s'y ajoutent, avec leur couleur.
  const drawn=new Set(rows.map(row=>row.case).filter(Boolean));
  for(const c of game.referenceData?.combatCells?.rows||[]) if(c.code!=="terrain"&&!drawn.has(c.code)) rows.push({code:c.code,case:c.code});
  if(!rows.length) return [];
  const inner=missionCells().filter(c=>{ const col=missionColumn(c.q,c.r); return col>MISSION_MAP.spawnInset&&col<MISSION_MAP.cols-1-MISSION_MAP.spawnInset; });
  const isInner=c=>inner.some(x=>x.q===c.q&&x.r===c.r);
  const decor=[],taken=new Set(),edges=new Set(),groups=4+Math.floor(Math.random()*3);
  for(let i=0;i<groups;i++){
    const row=rows[Math.floor(Math.random()*rows.length)],size=1+Math.floor(Math.random()*4);
    let cell=inner[Math.floor(Math.random()*inner.length)];
    // Une maison (doc 04, étape 4) : un plan de 3 à 4 cases de côté, des murs autour, du plancher dedans, une porte.
    if(row.plan&&missionGrid()){
      const w=3+Math.floor(Math.random()*2),h=3+Math.floor(Math.random()*2);
      const plan=missionGrid().housePlan(cell,w,h,{wall:row.code,floor:"plancher",door:Math.floor(Math.random()*2*(w+h))});
      if(plan.every(c=>isInner(c)&&!taken.has(missionKey(c.q,c.r)))) for(const c of plan){ taken.add(missionKey(c.q,c.r)); decor.push(c); }
      continue;
    }
    // Une arête (le muret, les caisses, la tombe : doc 04, étape 4) : une ligne de size arêtes le long d'un bord.
    if(row.arete){
      const side=Math.floor(Math.random()*4),along=side%2===0?{q:0,r:1}:{q:1,r:0};
      for(let n=0;n<size&&cell&&isInner(cell);n++){
        const d=HEX_DIRS[side],k=[missionKey(cell.q,cell.r),missionKey(cell.q+d.q,cell.r+d.r)].sort().join("|");
        if(!edges.has(k)&&validMissionHex(cell.q+d.q,cell.r+d.r)){ edges.add(k); decor.push({q:cell.q,r:cell.r,side,code:row.code}); }
        cell={q:cell.q+along.q,r:cell.r+along.r};
      }
      continue;
    }
    for(let n=0;n<size&&cell;n++){
      const key=missionKey(cell.q,cell.r);
      if(!taken.has(key)){ taken.add(key); decor.push({q:cell.q,r:cell.r,code:row.code}); }
      const next=missionNeighbors(cell).filter(c=>isInner(c)&&!taken.has(missionKey(c.q,c.r)));
      cell=next[Math.floor(Math.random()*next.length)];
    }
  }
  return decor;
}
// Flaque de magma (doc 12) : une case infranchissable jusqu'au tour untilTurn (exclu).
function missionTerrainAt(q,r){ return (game.mission?.terrain||[]).find(t=>t.q===q&&t.r===r)||null; }
// Brouillard (doc 12) : des cases qui coupent la ligne de vue jusqu'au tour untilTurn (exclu) ; on y passe librement.
function missionFogAt(q,r){ return (game.mission?.fog||[]).find(f=>f.q===q&&f.r===r)||null; }
// Bourbier (Invocation ; Idan, 2026-10-28) : qui s'y trouve ou y entre ne peut plus se déplacer, jusqu'au tour untilTurn
// (exclu) ; on peut y entrer (c'est la fin du chemin), pas le traverser ni en sortir.
function missionMireAt(q,r){ return (game.mission?.mire||[]).find(f=>f.q===q&&f.r===r)||null; }
// Mur de flammes (Feu ; Idan, 2026-10-31) : qui y entre, ou y commence son activation, brûle ; jusqu'au tour untilTurn (exclu).
function missionFlameAt(q,r){ return (game.mission?.flameWalls||[]).find(w=>w.cells.some(c=>c.q===q&&c.r===r))||null; }
// Tempête (Foudre ; Idan, 2026-10-31) : la zone au-dessus de laquelle la foudre tombe, tant qu'il lui reste des vagues.
function missionStormAt(q,r){
  const e=game.mission?.engine;
  return (game.mission?.storms||[]).find(s=>e&&e.axialDistance(s.center,{q,r})<=s.radius)||null;
}
// Ligne de vue (doc 04 et 12) : le décor (cases et arêtes), le Brouillard et le Blizzard la coupent ; les personnages aussi,
// pour les tirs et les sorts (doc 04, « Étape 3 : les personnages »). options.viewer : celui qui regarde, quand a est une
// case (l'IA qui cherche d'où tirer) ; options.units:false : sans les personnages (le repérage : « Les personnages bloquent
// la vue, pas la discrétion »).
function missionLineOfSight(a,b,{viewer=null,units=true}={}){
  if(!a||!b) return true;
  const blockers=units?missionSightBlockers(viewer||(a.character?a:null),b.character?b:null):null;
  // Une grande créature : on la voit si on voit une de ses cases (et elle voit depuis n'importe laquelle).
  if(missionLarge(a)||missionLarge(b)){
    const from=missionLarge(a)?missionFootprint(a):[a],to=missionLarge(b)?missionFootprint(b):[b];
    return from.some(x=>to.some(y=>missionCellLineOfSight(x,y,blockers)));
  }
  return missionCellLineOfSight(a,b,blockers);
}
// Les cases des personnages qui coupent la ligne de vue de viewer vers target (Idan, 2026-11-17 : « En gros, un ennemi bloque
// ses alliés. Un allié ne bloque pas sa ligne de vue. Un plus petit ne bloque pas la ligne de vue par-dessus lui. » ; « un
// allié devant permet de tirer mais un allié à 10 cases au cac d'un ennemi, bah on peut pas tirer ») :
// - un ennemi de celui qui regarde cache ceux qui sont derrière lui ; un personnage caché aussi (sans qu'on sache pourquoi) ;
// - un allié collé à celui qui regarde (les 8 cases autour) ne gêne pas ; plus loin sur la ligne, il empêche de tirer ;
// - un plus petit ne cache pas un plus grand (le gabarit, comme pour les montures), allié comme ennemi ;
// - au sol ou en vol, il ne cache rien ; une grosse créature cache sur toutes ses cases.
function missionSightBlockers(viewer,target){
  const m=game.mission,e=m?.engine;
  const keys=new Set();
  if(!e) return keys;
  const near=viewer?missionFootprint(viewer):[];
  const targetSize=target?.character?Number(e.bodySize?.(target))||1:1;
  for(const u of missionUnits()){
    if(!u.alive||u.offMap||u===viewer||u===target||u.raised||(viewer?.id&&u.id===viewer.id)) continue;
    if(viewer&&(u===viewer.mount||u.rider===viewer)) continue;
    if(target&&(u===target.mount||u.rider===target)) continue;
    if(u.prone||missionFlies(u)) continue;
    if((Number(e.bodySize?.(u))||1)<targetSize) continue;
    const cells=missionFootprint(u);
    const ally=viewer&&u.team===viewer.team;
    if(ally&&cells.some(c=>near.some(n=>Math.max(Math.abs(c.q-n.q),Math.abs(c.r-n.r))<=1))) continue;
    for(const c of cells) keys.add(missionKey(c.q,c.r));
  }
  return keys;
}
function missionCellLineOfSight(a,b,blockers=null){
  if(missionDecorBlocksSight(a,b,blockers)) return false;
  if(!game.mission?.fog?.length&&!game.mission?.blizzards?.length) return true;
  return game.mission.engine.hexLineSides(a,b).some(line=>!line.some(c=>missionFogAt(c.q,c.r)||missionBlizzardAt(c.q,c.r)));
}
// Blizzard (Eau ; Idan, 2026-10-31) : la zone où il neige, jusqu'au tour untilTurn (exclu) ; on n'y voit pas à travers.
function missionBlizzardAt(q,r){
  const e=game.mission?.engine;
  return (game.mission?.blizzards||[]).find(b=>e&&e.axialDistance(b.center,{q,r})<=b.radius)||null;
}
// Nuée d'insectes (Invocation ; Idan, 2026-10-31) : la zone, jusqu'au tour untilTurn (exclu) ; elle ne pique que les ennemis
// de son invocateur (team).
function missionSwarmAt(q,r,team=null){
  const e=game.mission?.engine;
  return (game.mission?.swarms||[]).find(s=>e&&e.axialDistance(s.center,{q,r})<=s.radius&&(team==null||s.team!==team))||null;
}
// Piqué : le malus vaut pour cette activation (ou, au lancer, jusqu'à la prochaine) ; il est revu à chaque activation.
function missionSwarmSting(unit,swarm){
  unit.statBuffs={...(unit.statBuffs||{}),[swarm.code]:{stats:swarm.stats,value:swarm.value,unit:swarm.unit,turns:0,silent:true}};
  missionLog(unit.character.name+" est harcelé"+(missionFeminine(unit)?"e":"")+" par la nuée d’insectes : −"+Math.abs(swarm.value)+" % de "+swarm.stats.join(" et de ")+".","bad");
}
function pruneMissionTerrain(){
  const m=game.mission;
  if(m?.swarms?.length){
    const before=m.swarms.length;
    m.swarms=m.swarms.filter(s=>m.turn<s.untilTurn);
    if(m.swarms.length<before) missionLog("La nuée d’insectes se disperse.","magic");
  }
  if(m?.terrain?.length){
    const ended=m.terrain.filter(t=>m.turn>=t.untilTurn);
    m.terrain=m.terrain.filter(t=>m.turn<t.untilTurn);
    for(const t of ended) missionLog("La flaque de magma refroidit : la case est de nouveau praticable.","magic");
  }
  if(m?.mire?.length){
    const before=m.mire.length;
    m.mire=m.mire.filter(f=>m.turn<f.untilTurn);
    if(m.mire.length<before) missionLog("Le bourbier sèche : la case est de nouveau praticable.","magic");
  }
  if(m?.blizzards?.length){
    const before=m.blizzards.length;
    m.blizzards=m.blizzards.filter(b=>m.turn<b.untilTurn);
    if(m.blizzards.length<before) missionLog("Le blizzard retombe.","magic");
  }
  if(m?.flameWalls?.length){
    const before=m.flameWalls.length;
    m.flameWalls=m.flameWalls.filter(w=>m.turn<w.untilTurn);
    if(m.flameWalls.length<before) missionLog("Le mur de flammes s’éteint.","magic");
  }
  if(m?.fog?.length){
    const before=m.fog.length;
    m.fog=m.fog.filter(f=>m.turn<f.untilTurn);
    if(m.fog.length<before) missionLog("Le brouillard se dissipe.","magic");
  }
  // Champ de protection (Télékinésie) : 4 tours, jusqu'au début du tour indiqué.
  for(const u of m?missionUnits():[]){
    if(!u.projectileShield||m.turn<u.projectileShield.untilTurn) continue;
    u.projectileShield=null;
    if(u.alive) missionLog("Le champ de protection de "+u.character.name+" se dissipe.","magic");
  }
}

// Discrétion (doc 04 ; Idan, 2026-10-28) : au début du combat, personne n'a vu personne, tout le monde est camouflé.
function startMissionCamouflage(){
  raiseMissionStartSummons();
  for(const u of missionUnits()) u.camouflaged=true;
  startMissionWatch();
  missionLog("Personne ne s’est encore vu : tout le monde est camouflé. Au début de chaque tour, chacun cherche les ennemis qu’il a en vue.","info");
  resolveMissionDetection();
}
// Au début de chaque tour, chaque personnage teste chaque ennemi encore camouflé dans sa ligne de vue ; un seul succès le
// révèle à toute l'armée ennemie, pour toute la partie. Un camouflé n'est pas ciblable, mais il attaque, tire et lance
// ses sorts sans se découvrir.
function resolveMissionDetection(){
  const m=game.mission,e=m.engine;
  for(const observer of missionUnits()){
    if(!observer.alive||observer.offMap) continue;
    for(const target of missionOpponents(observer)){
      if(!target.camouflaged||target.offMap||!missionLineOfSight(observer,target,{units:false})) continue;
      const r=e.rollDetection(observer,target,e.axialDistance(observer,target),missionHideBonus(target)+missionTerrainStealth(target));
      if(!r.spotted) continue;
      target.camouflaged=false;
      missionAlert(observer.team,target);
      missionFx(target,"Repéré","spot");
      const who=missionShownToPlayer(observer)?observer.character.name:"Un ennemi invisible";
      missionLog(who+" repère "+target.character.name+" ("+missionPercent(r.p)+", jet "+String(r.roll).replace(".",",")+").","info");
    }
  }
  // Brouillard de guerre : nos camouflés seulement ; les ennemis cachés ne sont pas nommés.
  const ours=livingMissionUnits("player").filter(u=>u.camouflaged).map(u=>u.character.name);
  if(ours.length) missionLog("Toujours camouflés — vos hommes : "+ours.join(", ")+".","info");
}
// Un ennemi camouflé est invisible pour son adversaire.
function missionHiddenFrom(target,observer){ return Boolean(target?.camouflaged)&&target.team!==observer?.team; }
// Brouillard de guerre (Idan, 2026-11-09 : « on les voit sur la carte en grisé. Je voudrais qu'ils disparaissent
// totalement ») : un ennemi camouflé n'est pas montré au joueur (carte, listes, frise, survol, journal) ; un ennemi tombé,
// si.
function missionShownToPlayer(u){ return !u||u.team!=="enemy"||!u.camouflaged||u.alive===false; }

// L'IA aveugle (Idan, 2026-11-09 : « l'IA ne doit pas connaître nos mecs cachés ! » ; « Si elle ne voit personne, elle ne
// sait pas qu'elle est attaquée, donc elle bouge pas ou fait des rondes... » ; « oui pour tout » : l'alerte quand elle repère
// l'un des nôtres ou qu'un des siens est touché ; elle fouille alors vers l'endroit d'où vient le coup). Chaque camp sait ou
// non qu'on l'attaque (alert) et où il a vu l'ennemi pour la dernière fois (lastKnown). Nos hommes attaquent : ils le savent
// dès le départ et marchent sur le camp (objective : le milieu des ennemis au départ).
function missionAwareness(team){
  const m=game.mission;
  if(!m.awareness) m.awareness={};
  return m.awareness[team]||(m.awareness[team]={alert:team==="player",lastKnown:null,objective:null});
}
function missionAlert(team,where=null){
  if(!game.mission||!team) return;
  const a=missionAwareness(team);
  if(!a.alert){ a.alert=true; if(team==="enemy"&&!game.mission.over) missionLog("L’ennemi donne l’alerte.","bad"); }
  if(where&&Number.isFinite(where.q)) a.lastKnown={q:where.q,r:where.r};
}
// Au début du combat : une part des ennemis (combat.ai.patrol_share, la moitié) font des rondes autour de leur poste, les
// autres montent la garde.
function startMissionWatch(){
  const m=game.mission,share=missionAiConstant("combat.ai.patrol_share",0.5);
  m.awareness={player:{alert:true,lastKnown:null,objective:null},enemy:{alert:false,lastKnown:null,objective:null}};
  const foes=m.enemies.filter(u=>u.alive&&!u.offMap);
  foes.forEach((u,i)=>{ u.watch=Math.floor((i+1)*share)>Math.floor(i*share)?"ronde":"garde"; u.post={q:u.q,r:u.r}; });
  if(foes.length) m.awareness.player.objective={q:Math.round(foes.reduce((s,u)=>s+u.q,0)/foes.length),r:Math.round(foes.reduce((s,u)=>s+u.r,0)/foes.length)};
}
// Où aller sans personne en vue : l'endroit où l'ennemi a été vu (atteint, la piste se perd), sinon le camp (nos hommes) ;
// sans alerte, nulle part.
function missionAiGoal(unit){
  const a=missionAwareness(unit.team),e=game.mission.engine;
  if(!a.alert) return null;
  if(a.lastKnown&&e.axialDistance(unit,a.lastKnown)<=1) a.lastKnown=null;
  if(!a.lastKnown&&a.objective&&e.axialDistance(unit,a.objective)<=1) a.objective=null;
  return a.lastKnown||a.objective||null;
}
// Sans alerte : la garde reste à son poste ; la ronde fait quelques pas vers une case au hasard, à patrol_radius cases au
// plus de son poste.
function missionAiWatch(unit){
  if(unit.watch!=="ronde"||!unit.post) return false;
  const e=game.mission.engine,radius=missionAiConstant("combat.ai.patrol_radius",3),budget=Math.min(Number(unit.movementRemaining)||0,2);
  const options=[...missionReachablePaths(unit,budget).values()].filter(p=>p.length&&e.axialDistance(p[p.length-1],unit.post)<=radius);
  if(!options.length) return false;
  const moved=moveMissionUnitAlongPath(unit,options[Math.floor(Math.random()*options.length)]);
  if(moved) missionLog(unit.character.name+" fait sa ronde.","move");
  return moved>0;
}

// Plus courts chemins en points de mouvement (décor lent : 2, 3 ou 4 par case), depuis start ; blocked : cases interdites.
// Dans un bourbier, on entre mais on n'en sort plus : on ne le traverse pas. Renvoie la Map clé → {path, cost}, dans
// l'ordre des coûts croissants (à coût égal, le moins de cases) ; stopKey : on s'arrête dès qu'elle est atteinte.
function missionPaths(start,blocked,budget=Infinity,stopKey=null,mover=null){
  const flyer=missionFlies(mover)?mover:null,large=missionLarge(mover);
  const startKey=missionKey(start.q,start.r),done=new Map(),seen=new Set();
  const open=new Map([[startKey,{cell:{q:start.q,r:start.r,...(large?{facing:mover.facing}:{})},path:[],cost:0}]]);
  while(open.size){
    let key=null,cur=null;
    for(const [k,v] of open) if(!cur||v.cost<cur.cost||(v.cost===cur.cost&&v.path.length<cur.path.length)){ key=k; cur=v; }
    open.delete(key);
    seen.add(key);
    // Un volant survole un décor infranchissable, sans pouvoir s'y arrêter.
    if(large?missionCanStop(mover,cur.cell):(!flyer||!missionDecorBlocksMove(cur.cell.q,cur.cell.r,mover))) done.set(key,{path:cur.path,cost:cur.cost});
    if(key===stopKey) break;
    if(missionMireAt(cur.cell.q,cur.cell.r)) continue;
    for(const next of missionNeighbors(cur.cell)){
      const k=missionKey(next.q,next.r);
      if(seen.has(k)||blocked.has(k)) continue;
      let cell=next,stepCost;
      if(large){
        const step=missionLargeStep(mover,cur.cell,next,blocked);
        if(!step) continue;
        stepCost=step.cost;cell={...next,facing:step.facing};
      }else stepCost=missionStepCost(next,cur.cell,mover);
      const cost=cur.cost+stepCost;
      if(!Number.isFinite(cost)||cost>budget) continue;
      const known=open.get(k);
      if(!known||cost<known.cost||(cost===known.cost&&cur.path.length+1<known.path.length)) open.set(k,{cell,path:[...cur.path,cell],cost});
    }
  }
  return done;
}

function shortestMissionPath(start,end,except=null){
  const blocked=occupiedMissionKeys(except);
  const startKey=missionKey(start.q,start.r),endKey=missionKey(end.q,end.r);
  if(blocked.has(endKey)) return null;
  if(startKey!==endKey&&missionMireAt(start.q,start.r)) return null;
  return missionPaths(start,blocked,Infinity,endKey,except?.character?except:null).get(endKey)?.path||null;
}

function missionHexPixel(q,r){
  const s=MISSION_MAP.size;
  return {x:44+2*s*q,y:44+2*s*r};
}

// noMount : sans sa monture (le Défi du capitaine : « sans monture »).
function makeMissionUnit(character,team,index,{noMount=false}={}){
  const col=team==="player"?MISSION_MAP.spawnInset:MISSION_MAP.cols-1-MISSION_MAP.spawnInset;
  const spawn=missionAxial(col,MISSION_MAP.spawnRows[index]);
  // Aura du capitaine (Idan, 2026-10-24) : le capitaine de la compagnie, s'il part en mission ; et celle des lieutenants
  // (Idan, 2026-10-25).
  const captainId=game.campaign?game.campaign.company.captainId:game.captain?.id;
  const lieutenantIds=game.campaign?.company.lieutenantIds||[];
  // PV max au départ de la mission, avec l'équipement et la Constitution gagnée (Idan, 2026-10-25).
  const pvMax=combatEngine().maxHp({character,activeSet:1});
  const unit={
    id:team+"-"+character.id+"-"+index,
    character,team,q:spawn.q,r:spawn.r,isCaptain:team==="player"&&captainId!=null&&character.id===captainId,
    isLieutenant:team==="player"&&lieutenantIds.includes(character.id),
    hp:pvMax,pvMax,alive:true,activeSet:1,prone:false,
    acted:false,movementRemaining:0,attackAvailable:true,quickAvailable:true,
    fleeing:false,fleeTurn:0,offMap:false,damageTaken:0,
    // Encore fatigué au début du combat (Idan, 2026-11-10) : 80 % de ses valeurs pour tout le combat (combat-engine.js,
    // fatigueFactor) ; ses PV max restent entiers.
    fatigued:character?.recovery?.kind==="fatigued"
  };
  if(!noMount) attachMissionMount(unit);
  return unit;
}

// Combat à cheval (Idan, 2026-11-07 ; doc 04) : un personnage dont la fiche a une monture (le Cavalier des voleurs) part à
// cheval, s'il est plus petit qu'elle (gabarit, comme les places du dortoir). Le cheval est une unité à part entière (PV,
// effets), posée sous lui : ses cases sont celles du cavalier, et il reste hors des listes du combat tant qu'il est monté.
// Le couple a la taille du cheval (un destrier : 2 cases), regarde vers l'adversaire, et se déplace avec le cheval.
function missionMountName(sheet,riderName){
  const name=String(riderName||"");
  return (sheet?.nom||"Monture")+" "+MercenairesRecruitDialogue.de(name);
}
// Sa monture : celle de sa fiche (le Cavalier des voleurs), ou, pour nos mercenaires (Idan, 2026-11-07), celle qu'il a
// apprivoisée et équipée (emplacement Monture ; taming.js).
function missionMountOf(character){
  if(character?.mountCode) return {code:character.mountCode,item:null};
  const id=character?.equipment?.slots?.mount;
  const item=id==null?null:(character.items||[]).find(i=>String(i.id)===String(id)&&i.itemType==="mount");
  // Apprivoisée par lui et pas au repos (stables.js, readyFor) ; au repos, il part à pied.
  return item?.mountCode&&MercenairesStables.readyFor(character.id,item)?{code:item.mountCode,item}:null;
}
function attachMissionMount(unit){
  const own=missionMountOf(unit.character),code=own?.code,rules=typeof missionRules==="function"?missionRules():null,e=combatEngine();
  if(!code||!rules?.createMount||!e?.canRide) return null;
  // La nôtre : sa fiche à elle (ses progrès, son mana ; stables.js).
  const sheet=own.item?missionStableRules()?.ownSheet(own.item)||null:null;
  // Son nom, la nôtre (stables.js, giveName) ; « Destrier de … » pour celles d'en face.
  const name=own.item?.petName||missionMountName(rules.mountSheet(code),unit.character.name);
  const horse=rules.createMount(code,{id:"mount-"+unit.character.id,name,own:sheet});
  if(!horse) return null;
  // Un compagnon (le loup ; Idan, 2026-11-07 : « Loup de combat », « montable par les petits peuples ») : celui qui ne
  // peut pas le monter l'emmène à pied ; il se bat à ses côtés et joue juste après lui (deployMissionCompanions).
  const rides=e.canRide({character:unit.character},{character:horse});
  if(!rides&&!rules.mountSheet(code)?.compagnon) return null;
  if(own.item) horse.mount.itemId=own.item.id;
  // Son avatar d'écurie (stables.js, avatarOf : le carré et le 9:16), pour son pion de la vue ISO.
  const art=own.item?missionStableRules()?.avatarOf?.(own.item):null;
  if(art) horse.avatar={id:art.id,full:art.portrait,portrait:art.carre};
  const pvMax=e.maxHp({character:horse,activeSet:1});
  const mount={id:unit.id+"-mount",character:horse,team:unit.team,isCaptain:false,isLieutenant:false,hp:pvMax,pvMax,alive:true,
    activeSet:1,prone:false,acted:true,movementRemaining:0,attackAvailable:false,quickAvailable:false,fleeing:false,fleeTurn:0,
    offMap:false,damageTaken:0};
  unit.facing=unit.facing??(unit.team==="player"?0:2);
  if(!rides){
    Object.assign(mount,{rider:null,follows:unit.id,master:unit,acted:false,attackAvailable:true,quickAvailable:true,facing:unit.facing});
    unit.companion=mount;
    return mount;
  }
  linkMissionMount(unit,mount);
  return mount;
}
// Les compagnons à pied, une fois la carte prête (décor, terrain) : sur la case libre la plus proche de leur maître, dans
// son camp, juste après lui dans l'ordre.
function deployMissionCompanions(){
  const m=game.mission,e=m.engine;
  for(const u of [...m.players,...m.enemies]){
    const pet=u.companion;
    if(!pet) continue;
    delete u.companion;
    const cell=missionCells().filter(c=>missionCellFree(c)).sort((a,b)=>e.axialDistance(u,a)-e.axialDistance(u,b))[0];
    if(!cell) continue;
    Object.assign(pet,{q:cell.q,r:cell.r});
    const army=u.team==="player"?"players":"enemies",order=u.team==="player"?"playerOrder":"enemyOrder";
    m[army].push(pet);
    m[order]=sortMissionInitiative([...m[order],pet],e);
  }
}
// Le cheval sous son cavalier : ses cases sont celles du cavalier (le déplacer, c'est déplacer le couple). follows : il n'a
// pas sa propre initiative, il joue juste après son cavalier (Idan, 2026-11-07), et seul ce cavalier peut le monter.
function linkMissionMount(unit,mount){
  for(const k of ["q","r","facing"]){
    delete mount[k];
    Object.defineProperty(mount,k,{enumerable:true,configurable:true,
      get(){ return this.rider?this.rider[k]:undefined; },set(v){ if(this.rider) this.rider[k]=v; }});
  }
  // master : son cavalier, monté ou non (ses exploits comptent pour lui : progression.js).
  mount.rider=unit;mount.follows=unit.id;mount.master=unit;unit.mount=mount;
}
// Le cheval descend de scène avec son propre emplacement, et entre dans les listes du combat.
function detachMissionMount(rider){
  const horse=rider.mount;
  if(!horse) return null;
  const at={q:horse.q,r:horse.r,facing:horse.facing};
  for(const k of ["q","r","facing"]) delete horse[k];
  Object.assign(horse,at);
  horse.rider=null;rider.mount=null;
  return horse;
}
// Les chevaux montés : pour les zones (une zone qui touche le couple touche les deux).
function missionRiddenMounts(){ return missionUnits().filter(u=>u.alive&&u.mount?.alive&&!u.mount.offMap).map(u=>u.mount); }
function missionUnitsWithMounts(){ return [...missionUnits(),...missionRiddenMounts()]; }
// Après chaque coup : un cheval tombé jette son cavalier au sol ; un cavalier tombé laisse son cheval seul, qui se bat (et
// fuit, comme tout combattant) à partir du tour suivant ; un cavalier sorti de la carte est parti avec lui.
function settleMissionMounts(){
  const m=game.mission;
  if(!m?.engine) return;
  for(const rider of missionUnits()){
    const horse=rider.mount;
    if(!horse||(horse.alive&&rider.alive)) continue;
    detachMissionMount(rider);
    const army=rider.team==="player"?m.players:m.enemies;
    if(!army.includes(horse)) army.push(horse);
    if(!horse.alive){
      if(rider.alive){ rider.prone=true; missionLog(horse.character.name+" s’effondre : "+rider.character.name+" tombe au sol.","bad"); }
      continue;
    }
    if(rider.offMap){ horse.alive=false;horse.offMap=true; continue; }
    const order=rider.team==="player"?"playerOrder":"enemyOrder";
    horse.acted=true;
    m[order]=sortMissionInitiative([...m[order],horse],m.engine);
    missionLog(horse.character.name+" se retrouve sans cavalier.","info");
  }
}
// Descendre / Monter (Idan, 2026-11-07 : « un bouton descendre de la monture / monter. Elle permet tout simplement de scinder
// en deux groupes. La monture joue alors seule dans l'ordre, juste après le mercenaire. Monter : il faut être adjacent. Cela
// prend une action rapide. » ; « le mercenaire a utilisé deux déplacements et son action rapide pour arriver près de la
// monture - la monture aura son déplacement normal. La monture a utilisé un déplacement. Le cavalier descend : il aura son
// deuxième déplacement et la monture son deuxième à son tour. » ; « Qui peut monter : seulement son cavalier. »).
// Les déplacements du couple dans cette activation : 0 (il n'a pas bougé), 1, 2 (second mouvement).
function missionMovesUsed(u){ return u.secondMove?2:(u.movementRemaining<game.mission.engine.movementBase(u)?1:0); }
// Où il pose le pied : une case libre au contact du couple.
function missionDismountCells(u){
  const e=game.mission.engine;
  if(!e.mountOf?.(u)) return [];
  return missionCells().filter(c=>e.axialDistance(u,c)===1&&missionCellFree(c));
}
function dismountMission(u,cell){
  const m=game.mission,e=m.engine,horse=e.mountOf?.(u);
  if(!horse||u.quickAvailable===false||!missionDismountCells(u).some(c=>c.q===cell.q&&c.r===cell.r)) return false;
  const used=missionMovesUsed(u);
  detachMissionMount(u);
  u.q=cell.q;u.r=cell.r;
  u.quickAvailable=false;
  // Lui : son premier déplacement si le couple n'a pas bougé ; sinon il lui reste le second (au prix de son attaque).
  u.movementRemaining=used===0?e.movementBase(u):0;
  // Elle : juste après lui, ce qui lui reste (son déplacement, ses actions).
  horse.carryOver={movementRemaining:used===0?e.movementBase(horse):0,attackAvailable:horse.attackAvailable!==false,
    quickAvailable:horse.quickAvailable!==false,secondMove:used===2};
  horse.acted=false;
  const army=u.team==="player"?"players":"enemies",order=u.team==="player"?"playerOrder":"enemyOrder";
  if(!m[army].includes(horse)) m[army].push(horse);
  m[order]=sortMissionInitiative([...m[order].filter(x=>x!==horse),horse],e);
  missionLog(u.character.name+" descend de "+horse.character.name+".","move");
  return true;
}
// Sa monture, à terre : seul son cavalier la remonte.
function missionLooseMount(u){
  return missionUnits().find(x=>x!==u&&x.follows===u.id&&x.character?.mount&&x.alive&&!x.offMap&&!x.rider)||null;
}
function missionRemountable(u){
  const e=game.mission.engine,horse=missionLooseMount(u);
  if(!horse||e.mountOf?.(u)||u.quickAvailable===false||horse.fleeing||e.axialDistance(u,horse)!==1||!e.canRide(u,horse)) return null;
  return horse;
}
function remountMission(u){
  const m=game.mission,e=m.engine,horse=missionRemountable(u);
  if(!horse) return false;
  // Elle n'a pas encore joué ce tour (elle joue après lui) : le couple part avec son déplacement normal et ses actions.
  const fresh=!horse.acted;
  const army=u.team==="player"?"players":"enemies",order=u.team==="player"?"playerOrder":"enemyOrder";
  m[army]=m[army].filter(x=>x!==horse);
  m[order]=m[order].filter(x=>x!==horse);
  const at={q:horse.q,r:horse.r,facing:horse.facing};
  linkMissionMount(u,horse);
  u.q=at.q;u.r=at.r;u.facing=at.facing;
  u.quickAvailable=false;
  u.movementRemaining=fresh?e.movementBase(u):0;
  if(fresh) Object.assign(horse,{attackAvailable:true,quickAvailable:true,movementRemaining:0,secondMove:false});
  horse.acted=true;delete horse.carryOver;
  missionLog(u.character.name+" monte sur "+horse.character.name+".","move");
  return true;
}

// Au corps à corps et en charge, on vise le cavalier ou, avec « Viser le cheval », sa monture (Idan, 2026-11-07).
function missionAimed(target){
  const m=game.mission;
  return m?.aimMount&&target&&m.engine.mountOf?.(target)?target.mount:target;
}

function missionLog(message,kind="info"){
  if(!game.mission) return;
  // Brouillard de guerre (Idan, 2026-11-09) : pendant l'activation d'un ennemi caché, ses déplacements ne s'écrivent pas,
  // et son nom devient « Un ennemi invisible ».
  const hidden=game.mission.actingUnit;
  if(hidden&&!missionShownToPlayer(hidden)){
    if(kind==="move") return;
    const name=hidden.character?.name;
    if(name&&message.includes(name)) message=message.split(name).join("Un ennemi invisible").replace(/^Un ennemi invisible/,"Un ennemi invisible").replace(/ Un ennemi invisible/g," un ennemi invisible");
  }
  // Tout le combat, du premier au dernier mot (Idan, 2026-11-07, après le bêta-test : « Journal de combat limité à 180
  // lignes : impossible de relire un combat long ») ; la console le montre en entier, du plus récent au plus ancien.
  game.mission.log.push({message,kind});
}

// Retours visuels (écran de combat, étape 2) : chaque événement visible est mis en file avec les PV et la case du
// combattant à cet instant ; l'écran les rejoue dans l'ordre après le rendu (chiffres, mentions, glissements).
// Purement visuel : la file ne change rien aux règles. Un pas de déplacement : step:{q,r}.
function missionFx(unit,text="",cls="",step=null){
  const m=game.mission;
  if(!m||!unit||m.autoRunning||!missionShownToPlayer(unit)) return;
  (m.fx||(m.fx=[])).push({id:unit.id,text,cls,hp:unit.hp,q:unit.q,r:unit.r,step});
}
function missionAttackFx(a,d,result){
  if(result.chargeFall){ missionFx(a,"Chute !","miss"); return; }
  const [text,cls]=result.deflected?["Dévié","block"]:!result.hit?["Raté","miss"]:result.immune?["Immunisé","immune"]
    :result.parried?["Paré","block"]:result.blocked?["Bloqué","block"]:!result.wound?["Indemne","miss"]
    :result.targetDown?["Hors combat","down"]:result.criticalHit||result.criticalWound?["Critique !","crit"]:["",""];
  missionFx(d,text,cls);
  // Contrecoup d'un échec critique ou Drain de vie : les PV de l'attaquant ont pu bouger.
  missionFx(a);
}

function sortMissionInitiative(units,engine){
  const byInitiative=(a,b)=>{
    const ai=engine.initiative(a),bi=engine.initiative(b);
    if(bi!==ai) return bi-ai;
    const ac=Number(a.character.stats.Courage)||0,bc=Number(b.character.stats.Courage)||0;
    return bc-ac||String(a.id).localeCompare(String(b.id));
  };
  // Une monture n'a pas sa propre initiative (Idan, 2026-11-07) : elle joue juste après son cavalier.
  const leaderOf=u=>u.follows!=null?units.find(x=>x!==u&&x.id===u.follows)||null:null;
  const followers=units.filter(leaderOf);
  const sorted=units.filter(u=>!followers.includes(u)).sort(byInitiative);
  for(const f of followers.sort(byInitiative)){ const i=sorted.indexOf(leaderOf(f)); sorted.splice(i<0?sorted.length:i+1,0,f); }
  return sorted;
}

function resetMissionActivation(unit){
  settleMissionMounts();
  // Juste descendue de son cavalier : la monture joue ce qui lui reste de ce tour (ses effets se sont comptés avec lui).
  if(unit.carryOver){ Object.assign(unit,unit.carryOver,{sentinel:null}); delete unit.carryOver; return; }
  tickMissionPoison(unit);
  tickMissionBurning(unit);
  tickMissionCurse(unit);
  tickMissionFlameStart(unit);
  tickMissionTorch(unit);
  tickMissionChill(unit);
  tickMissionBuffs(unit);
  // Le cheval monté subit ses propres effets (poison, brûlure…) au début de l'activation de son cavalier.
  const horse=unit.mount;
  if(horse?.alive&&unit.alive){
    tickMissionPoison(horse);tickMissionBurning(horse);tickMissionCurse(horse);tickMissionChill(horse);tickMissionBuffs(horse);
    settleMissionMounts();
    prepareMissionMount(unit);
  }
  // Nuée d'insectes : qui commence son activation dans la nuée d'un ennemi est piqué.
  const swarm=unit.alive?missionSwarmAt(unit.q,unit.r,unit.team):null;
  if(swarm) missionSwarmSting(unit,swarm);
  unit.movementRemaining=game.mission.engine.movementBase(unit);
  // Blizzard : qui y commence son activation n'a que la moitié de son déplacement.
  const snow=unit.alive?missionBlizzardAt(unit.q,unit.r):null;
  if(snow&&unit.movementRemaining>0){
    unit.movementRemaining=Math.max(1,Math.floor(unit.movementRemaining*snow.movement));
    missionLog(unit.character.name+" avance dans le blizzard : "+unit.movementRemaining+" case"+(unit.movementRemaining>1?"s":"")+" de déplacement.","bad");
  }
  // Écrasement (Télékinésie) : pas de déplacement cette activation.
  if(unit.pinned&&unit.alive){
    unit.movementRemaining=0;
    unit.pinned.turns-=1;
    if(unit.pinned.turns<=0) unit.pinned=null;
    missionLog(unit.character.name+" est encore écrasé"+(missionFeminine(unit)?"e":"")+" : pas de déplacement.","bad");
  }
  if(missionMireAt(unit.q,unit.r)&&unit.alive){
    unit.movementRemaining=0;
    missionLog(unit.character.name+" est pris dans le bourbier : pas de déplacement.","bad");
  }
  unit.attackAvailable=true;
  unit.quickAvailable=true;
  unit.sentinel=null;
  unit.prone=false;
  unit.secondMove=false;
  // Prise d'arme (Idan, 2026-11-02) : à chaque tour, une arme « Au choix » repart à une main, la main libre.
  unit.twoHandGrip=false;
  tickMissionRegeneration(unit);
  tickMissionNaturalRegeneration(unit);
  tickMissionEnchantments(unit);
}

// Régénération naturelle (sang de troll ; Idan, 2026-11-01 ; game-core/regeneration.js) : au début de chacune de ses
// activations, s'il est debout ; brûlé depuis sa dernière activation, il ne régénère pas cette fois.
function missionRegeneration(){
  const m=game.mission;
  if(!m||typeof MercenairesRegeneration==="undefined") return null;
  return m.regeneration||(m.regeneration=MercenairesRegeneration.createRegenerationRules({reference:game.referenceData}));
}
function tickMissionNaturalRegeneration(unit){
  const rules=missionRegeneration();
  if(!rules||unit.alive===false||!rules.points(unit.character)) return;
  const name=unit.character.name;
  if(unit.burned){
    unit.burned=false;
    missionLog(name+" a été brûlé"+(missionFeminine(unit)?"e":"")+" : pas de régénération ce tour-ci.","bad");
    return;
  }
  if(unit.hp>=unit.pvMax) return;
  const tick=rules.roll(unit.character);
  const healed=healMissionUnit(unit,tick.amount);
  if(healed) missionLog(name+" se régénère : +"+healed+" PV"+missionWitherNote(unit)+".","magic");
}

// Un blessé de la compagnie ne peut pas partir en mission (10-mission-time §4 à §6) ; un fatigué, si (Idan, 2026-11-10).
function recoveryLabel(c){
  if(!c.recovery) return "";
  // Sans lit (campaign.js, settleBeds) : fatigué tant qu'il n'a pas de lit, pas en jours.
  if(c.recovery.noBed) return "Fatigué · sans lit";
  return (c.recovery.kind==="wounded"?"Blessé":"Fatigué")+" · "+c.recovery.daysLeft+" j";
}
// Fatigué : encore fatigué au combat (−20 %), ou reposé en route (contrat : départ demain, puis les jours de marche).
function missionFatigueNote(c,contract=null){
  if(c?.recovery?.kind!=="fatigued") return "";
  const left=game.campaign&&typeof campaignRules==="function"&&campaignRules().fatigueOnArrival
    ?campaignRules().fatigueOnArrival(c,contract):c.recovery.daysLeft;
  return left>0?"−"+missionFatiguePercent()+" % au combat":missionFem(c,"reposé")+" à l’arrivée";
}
function missionFatiguePercent(){
  return Math.round(MercenairesTables.constant(game.referenceData,"combat.fatigue.malus",0.2)*100);
}

// Le choix de l'escouade (Idan, 2026-11-15 : « ni la mise en page, ni le contenu n'allait » ; puis « Oui, vas-y avec la
// maquette de Chatty ») : la mission en grand ; à gauche, les mercenaires au camp (une recherche, les tags — « Tous »,
// puis « comme premier tag, celui de la mission ! », les rôles, « Autres rôles » ; depuis le 2026-11-22 : les tags les
// plus portés, doc 20 —, la galerie et ses flèches : « la
// scroll bar : je ferais bien un bouton js pour descendre ») ; à droite, l'escouade (le compte, la croix pour retirer, les
// fatigués, les primes, « Partir demain »). Seuls ceux qui peuvent partir sont dans la galerie : « tous ceux qui peuvent
// pas partir en mission sont déjà filtrés (blessés, autres missions…). Les fatigués sont là bien entendu » ; pas de picto
// de combat (« on va le virer / refaire »). Un clic sur le portrait l'ajoute, sur le nom ouvre la fiche complète.
// Mission Test : exactement 3 personnages. Contrat de la Taverne (doc 17) : de 1 à 20 mercenaires, au choix du joueur,
// avec le coût des primes s'ils reviennent tous.
function openMissionSelection(contract=null){
  // Garde du corps (Idan, 2026-10-25) : exactement le nombre demandé, du niveau de réputation demandé.
  if(contract&&contract.kind==="bodyguard") return openBodyguardSelection(contract);
  const offer=contract&&typeof contract==="object"&&contract.camp?contract:null;
  // Qui peut partir (campaign.js, canJoinExpedition) : ni déjà en expédition (doc 17), ni blessé (doc 10 §4 à §6 ; un
  // fatigué, si), ni au Cachot ; avec un rôle au camp (salle, apprentissage, travail), il part quand même (Idan, 2026-12-01 :
  // « sans les retirer pour lancer la mission » ; son cartouche le dit, missionCampActivity). L'intendant, le médecin et
  // les maîtres partent aussi (« le maître peut s'absenter pour aller se battre mais pas s'entraîner » ; « oui le médecin,
  // en première ligne ! »).
  const available=game.campaign?allCharacters().filter(c=>campaignRules().canJoinExpedition(game.campaign,c)):allCharacters();
  // Mission Test : les reposés d'abord.
  const preselected=offer?[]:[...available.filter(c=>!c.recovery),...available.filter(c=>c.recovery)].slice(0,3);
  game.missionSelect=offer?{contract:offer,min:1,max:20,detailId:"contract:"+offer.id}:{contract:null,min:3,max:3};
  Object.assign(game.missionSelect,{order:preselected.map(c=>c.id),tag:null,search:"",
    // Encore fatigué au combat, ou reposé en route (missionFatigueNote).
    state:c=>missionChoiceState(c,offer)});
  missionChoiceHeading(offer?offer.place.nom:"Mission Test",offer?.difficulty,
    offer?"Départ demain matin · "+missionChoiceDays(offer.distance)+" de marche":"","L’escouade");
  renderMissionChoice(available,{error:available.length<game.missionSelect.min?"Personne n’est en état de partir.":""});
}

function openBodyguardSelection(offer){
  const c=game.campaign,rules=campaignRules();
  game.missionSelect={bodyguard:offer,contract:null,min:offer.count,max:offer.count,order:[],tag:null,search:"",detailId:"bodyguard:"+offer.id,
    // Pas de combat : prêt ou fatigué, sans plus ; occupé au camp, son activité (missionCampActivity).
    state:m=>missionCampActivity(m)||(m.recovery?.kind==="fatigued"?{kind:"tired",label:missionFem(m,"Fatigué")}:{kind:"ready",label:missionFem(m,"Prêt")})};
  missionChoiceHeading(offer.client,offer.level,"Départ demain matin · absents "+missionChoiceDays(offer.days),offer.count>1?"Les gardes":"Le garde");
  // Ceux qui n'ont pas la réputation demandée, ou qui ne peuvent pas partir, ne sont pas dans la galerie.
  const members=c.company.roster.filter(m=>m.id!==c.company.captainId
    &&!rules.expeditionOf(c,m.id)&&rules.canGuard(c,m,offer).ok);
  renderMissionChoice(members,{error:members.length<offer.count?"Pas assez de mercenaires de cette réputation pour cette garde.":""});
}

const missionFem=(c,word)=>word+(MercenairesRecruitDialogue.isFemale(c)?"e":"");
// Son rôle au camp (Idan, 2026-12-01 : « On a le petit cartouche qui permet justement de choisir ») : son nom ; au survol,
// ce qu'il devient s'il part (Idan, 2026-12-30 : « Il perd alors son rôle pendant la mission sauf les roles Officiers. Il
// récupère automatiquement son rôle en revenant si une place est libre » ; garde du corps : le contrat se termine). Un
// officier garde son poste : pas de cartouche.
function missionCampActivity(c){
  const rules=game.campaign?campaignRules():null,role=rules?.roleOf?rules.roleOf(game.campaign,c):null;
  if(!role||role.family==="officer") return null;
  const activity=rules.campActivityOf?rules.campActivityOf(game.campaign,c):null;
  const tip=role.key==="guard"?"{S’il|Si elle} part, son contrat de garde du corps se termine."
    :role.family==="work"?"{S’il|Si elle} part, {il|elle} quitte son travail et le reprend à son retour si la place est libre."
    :"{S’il|Si elle} part, {il|elle} quitte sa salle et la reprend à son retour si elle est libre"+(activity?" ; son apprentissage l’attend.":".");
  const say=MercenairesRecruitDialogue.fill(tip,{},MercenairesRecruitDialogue.isFemale(c));
  return {kind:"busy",label:role.name,title:[activity?.reason,say].filter(Boolean).join(" ")};
}
// L'état sous le portrait : occupé au camp ; prêt ; fatigué, encore au combat (−20 %) ; ou reposé en route.
function missionChoiceState(c,offer){
  const busy=missionCampActivity(c);
  // Occupé et fatigué : l'activité au cartouche, la fatigue au survol.
  if(busy) return c.recovery?.kind==="fatigued"?{...busy,title:`${busy.title} ${missionFem(c,"Fatigué")} : ${missionFatigueNote(c,offer)}.`}:busy;
  if(c.recovery?.kind!=="fatigued") return {kind:"ready",label:missionFem(c,"Prêt")};
  const note=missionFatigueNote(c,offer);
  if(note&&!note.startsWith("−")) return {kind:"rested",label:missionFem(c,"Reposé")+" à l’arrivée"};
  return {kind:"tired",label:missionFem(c,"Fatigué")+" −"+missionFatiguePercent()+" %"};
}

// La mission en grand : son nom et ses étoiles, la route dessous ; au-dessus, « L'escouade » (ou les gardes).
function missionChoiceHeading(name,level,route,eyebrow){
  const stars=level&&typeof levelStars==="function"?levelStars(level,"Difficulté"):"";
  $("mission-select-eyebrow").textContent=eyebrow;
  $("mission-select-title").innerHTML=`<span>${esc(name)}</span>${stars}`;
  $("mission-select-route").textContent=route;
  $("mission-squad-title").textContent=game.missionSelect.bodyguard?(game.missionSelect.max>1?"Gardes":"Garde"):"Escouade";
  $("mission-squad-subtitle").textContent=game.missionSelect.bodyguard?"Gardes du corps choisis":"Mercenaires sélectionnés";
}
const missionChoiceDays=n=>typeof missionDays==="function"?missionDays(n):n+" jour"+(n>1?"s":"");

// Les tags en onglets (la maquette de Chatty) : ceux de l'atelier (Idan, 2026-11-22 ; doc 20 §12) que portent les
// mercenaires de la galerie, les plus portés d'abord ; au-delà de quatre, dans « Autres compétences » (Idan, 2026-11-22).
const MISSION_CHOICE_TABS=4;
const missionSearchKey=s=>String(s||"").normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase();

// Le chef de mission (Idan, 2027-01-01 : « Dans l'onglet de selection d'escouade, on fait un filtre Officiers. On précise
// qu'il faut un officier pour partir en mission sinon le bouton lancer la mission est grisé ») : la règle est celle de
// campaign.js (canLead, needsLeader) ; l'onglet « Officiers » montre le capitaine et les officiers. Ni les chasses ni les
// gardes du corps.
const MISSION_LEADER_FILTER="@officiers";
function missionNeedsLeader(sel){
  const rules=game.campaign?campaignRules():null;
  return Boolean(sel?.contract&&!sel.bodyguard&&rules?.needsLeader?.(sel.contract));
}
function missionCanLead(c){
  const rules=game.campaign?campaignRules():null;
  return Boolean(rules?.canLead?.(game.campaign,c));
}

// La galerie, les tags et l'escouade.
function renderMissionChoice(list,{error=""}={}){
  const sel=game.missionSelect;
  const lists=typeof mercenaryTagLists==="function"?mercenaryTagLists(list):new Map();
  const tagsOf=c=>(lists.get(c)||[]).map(t=>t.id);
  const leads=missionNeedsLeader(sel);
  $("mission-select-list").innerHTML=list.map(c=>{
    const state=sel.state(c);
    return `<label class="mission-pick" data-hover-card="${c.id}" data-tags="${esc(tagsOf(c).join(" "))}" data-name="${esc(missionSearchKey(c.name))}"${leads&&missionCanLead(c)?" data-leader":""}>
      <input type="checkbox" value="${c.id}" ${sel.order.includes(c.id)?"checked":""}>
      <span class="mission-pick-portrait">${renderAvatar(c,{variant:"compact",kind:"portrait"})}<i class="mission-pick-add" aria-hidden="true"></i></span>
      <button type="button" class="mission-pick-name" data-sheet-open="${c.id}" data-bulle="Voir la fiche">${esc(c.name)}</button>
      ${renderReputationStars(c)}
      <span class="mission-pick-state mission-pick-state--${state.kind}"${state.title?` data-bulle="${esc(state.title)}"`:""}>${esc(state.label)}</span>
    </label>`;
  }).join("")+`<p class="mission-roster-empty" hidden>Personne ne correspond.</p>`;
  // Les tags : « Tous » (le filtre éteint, à l'ouverture), puis ceux que porte au moins l'un d'eux.
  const count=new Map(),names=new Map();
  for(const tags of lists.values()) for(const t of tags){ count.set(t.id,(count.get(t.id)||0)+1); names.set(t.id,t.name); }
  const order=[...count.keys()].sort((a,b)=>count.get(b)-count.get(a));
  const main=order.slice(0,MISSION_CHOICE_TABS),others=order.slice(MISSION_CHOICE_TABS);
  const tab=(id,label,extra="")=>`<button type="button" class="mission-tab${extra}" data-tag-filter="${esc(id)}" aria-pressed="${id===""}">${esc(label)}</button>`;
  $("mission-select-tags").innerHTML=!order.length&&!leads?"":tab("","Tous")
    +(leads?tab(MISSION_LEADER_FILTER,"Officiers"):"")
    +main.map(id=>tab(id,names.get(id))).join("")
    +(others.length?`<span class="mission-tabs-more"><button type="button" class="mission-tab mission-tab--more" aria-expanded="false" aria-haspopup="true">Autres compétences</button>
      <span class="mission-tabs-menu" hidden>${others.map(id=>tab(id,names.get(id))).join("")}</span></span>`:"");
  $("mission-select-search").value="";
  $("mission-select-error").textContent=error;
  $("cancel-mission-select-btn").textContent=sel.detailId?"‹ Retour à l’annonce":"‹ Retour";
  $("start-mission-btn").textContent=sel.contract||sel.bodyguard?"Partir demain":"Lancer la mission";
  updateMissionSelectionCount();
  $("mission-select-dialog").showModal();
  game.missionSelect.page=0;
  layoutMissionRoster();
  layoutMissionSquad();
}

// La fiche complète (Idan : « les persos sont cliquables et ça ouvre la fiche complète ? » → « clic sur le nom ») : par-
// dessus ; le portrait, lui, ajoute à l'escouade. Fermée, on retrouve l'escouade.
function openMissionChoiceSheet(event){
  const name=event.target.closest("[data-sheet-open]");
  if(!name) return;
  event.preventDefault();
  const c=allCharacters().find(m=>String(m.id)===name.dataset.sheetOpen);
  if(c&&typeof showCharacter==="function") showCharacter(c);
}

// Un tag à la fois (« Tous » l'éteint) et la recherche par nom, ensemble.
function filterMissionChoice(event){
  const more=event.target.closest(".mission-tab--more");
  const menu=document.querySelector("#mission-select-tags .mission-tabs-menu");
  if(more){ menu.hidden=!menu.hidden; more.setAttribute("aria-expanded",String(!menu.hidden)); return; }
  const button=event.target.closest("[data-tag-filter]");
  if(!button||!game.missionSelect) return;
  game.missionSelect.tag=button.dataset.tagFilter||null;
  if(menu){ menu.hidden=true; document.querySelector("#mission-select-tags .mission-tab--more")?.setAttribute("aria-expanded","false"); }
  applyMissionChoiceFilter();
}
function searchMissionChoice(){
  if(!game.missionSelect) return;
  game.missionSelect.search=missionSearchKey($("mission-select-search").value.trim());
  applyMissionChoiceFilter();
}
function applyMissionChoiceFilter(){
  const {tag=null}=game.missionSelect||{};
  document.querySelectorAll("#mission-select-tags [data-tag-filter]").forEach(b=>b.setAttribute("aria-pressed",String((b.dataset.tagFilter||null)===tag)));
  // « Autres compétences » : le tag choisi dans le menu prend sa place.
  const more=document.querySelector("#mission-select-tags .mission-tab--more");
  const picked=tag&&document.querySelector(`#mission-select-tags .mission-tabs-menu [data-tag-filter="${CSS.escape(tag)}"]`);
  if(more){ more.textContent=picked?picked.textContent:"Autres compétences"; more.classList.toggle("is-active",Boolean(picked)); }
  if(game.missionSelect) game.missionSelect.page=0;
  refreshMissionRoster();
}
// Qui est dans la galerie : ceux du tag et de la recherche, sauf ceux déjà dans l'escouade (Idan, 2026-11-15 : « au lieu
// de les avoir sélectionnés à gauche, on les retire à gauche. Ça permet de mieux voir ») ; retiré de l'escouade, il
// revient à sa place. La page reste la même (la carte suivante prend la place de celle qui part).
function refreshMissionRoster(){
  const sel=game.missionSelect;
  if(!sel) return;
  const {tag=null,search=""}=sel,order=sel.order||[];
  let shown=0;
  document.querySelectorAll("#mission-select-list .mission-pick").forEach(card=>{
    const input=card.querySelector("input");
    const outOfTab=tag===MISSION_LEADER_FILTER?!("leader" in card.dataset):Boolean(tag)&&!card.dataset.tags.split(" ").includes(tag);
    card.hidden=order.includes(Number(input?.value))||outOfTab||Boolean(search)&&!card.dataset.name.includes(search);
    if(!card.hidden) shown++;
  });
  const empty=document.querySelector("#mission-select-list .mission-roster-empty");
  if(empty){ empty.hidden=shown>0; empty.textContent=tag||search?"Personne ne correspond.":"Tout le monde est dans l’escouade."; }
  showMissionRosterPage(sel.page||0);
}

// Des pages, pas de défilement (Idan, 2026-11-15 : « je veux pas des flèches de défilement. Ce sont des flèches de
// clic » ; « on a 12 mercenaires visibles. On clique, on en voit 12 autres. Je trouve que le défilement ne fait pas très
// jeux » ; « avec des clics, on ne devrait jamais avoir des portraits coupés »). Une page, c'est autant de cartes entières
// que la place en tient : on essaie chaque grille (rangées × colonnes) et on garde celle qui en montre le plus, sans que
// le portrait descende sous un côté confortable (120 px ; 80 px si rien ne tient, sur un petit écran) ni dépasse maxSide ;
// à nombre égal, le plus grand portrait. extra : la hauteur sous le portrait (nom, étoiles, état). Logique pure, sans
// page web (tests, portage).
function missionChoiceGrid({width,height,extra,gapX=14,gapY=18,minSides=[120,80],maxSide=200}){
  for(const minSide of minSides){
    let best=null;
    for(let rows=1;rows<=8;rows++) for(let cols=1;cols<=12;cols++){
      const side=Math.floor(Math.min(maxSide,(height-(rows-1)*gapY)/rows-extra,(width-(cols-1)*gapX)/cols));
      if(side<minSide) continue;
      if(!best||rows*cols>best.size||rows*cols===best.size&&side>best.side) best={cols,rows,side,size:rows*cols};
    }
    if(best) return best;
  }
  return {cols:1,rows:1,side:Math.max(1,Math.floor(Math.min(maxSide,width,height-extra))),size:1};
}
// La page qui contient l'index donné, et le nombre de pages.
function missionChoicePage(count,size,page){
  const pages=Math.max(1,Math.ceil(count/Math.max(1,size)));
  return {page:Math.max(0,Math.min(Number.isFinite(page)?page:pages-1,pages-1)),pages};
}
// Les flèches, comme celles du panneau : cachées s'il n'y a qu'une page, effacées (disabled) au début et à la fin.
function missionPageArrows(scope,page,pages){
  for(const [dir,off] of [["up",page<=0],["down",page>=pages-1]]){
    const arrow=document.querySelector(`${scope} > .mission-scroll--${dir}`);
    if(!arrow) continue;
    arrow.hidden=pages<2;
    arrow.disabled=off;
  }
}

// La galerie : la grille d'abord, puis la page. La grille ne dépend ni du filtre ni de l'escouade (elle ne bouge pas quand
// on choisit) : on la mesure sur toutes les cartes, avec ce qu'il y a sous les portraits.
function layoutMissionRoster({keep=false}={}){
  const list=$("mission-select-list"),sel=game.missionSelect;
  if(!list||!sel||!list.clientHeight) return;
  const first=keep?(sel.page||0)*(sel.pageSize||1):0;
  const cards=[...list.querySelectorAll(".mission-pick")];
  cards.forEach(c=>{ c.hidden=false; c.classList.remove("is-off-page"); });
  const cs=getComputedStyle(list);
  const width=list.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight);
  const height=list.clientHeight-parseFloat(cs.paddingTop)-parseFloat(cs.paddingBottom);
  const gapX=parseFloat(cs.columnGap)||0,gapY=parseFloat(cs.rowGap)||0;
  const below=()=>Math.max(0,...cards.map(c=>c.offsetHeight-(c.querySelector(".mission-pick-portrait")?.offsetHeight||0)));
  let extra=90,grid=null;
  for(let i=0;i<4;i++){
    grid=missionChoiceGrid({width,height,extra,gapX,gapY});
    list.style.setProperty("--card",grid.side+"px");
    list.style.setProperty("--cols",String(grid.cols));
    const measured=cards.length?below():extra;
    if(Math.abs(measured-extra)<1) break;
    extra=measured;
  }
  // Jamais de carte coupée : les rangées qui tiennent vraiment, avec les noms tels qu'ils s'affichent.
  const rows=Math.max(1,Math.min(grid.rows,Math.floor((height+gapY)/(grid.side+below()+gapY))));
  sel.pageSize=rows*grid.cols;
  sel.page=Math.floor(first/sel.pageSize);
  refreshMissionRoster();
}
function showMissionRosterPage(page,dir=0){
  const list=$("mission-select-list"),sel=game.missionSelect;
  if(!list||!sel) return;
  const cards=[...list.querySelectorAll(".mission-pick")].filter(c=>!c.hidden);
  const size=sel.pageSize||cards.length||1,before=sel.page;
  const at=missionChoicePage(cards.length,size,page);
  sel.page=at.page;
  if(at.page!==before) hideMissionChoiceHover();
  cards.forEach((c,i)=>c.classList.toggle("is-off-page",Math.floor(i/size)!==at.page));
  missionPageArrows(".mission-roster-frame",at.page,at.pages);
  // La nouvelle page arrive du côté de la flèche, comme les annonces du panneau.
  if(dir&&at.page!==before&&list.animate&&!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
    list.animate([{transform:`translateY(${dir*28}px)`,opacity:0},{transform:"none",opacity:1}],{duration:280,easing:"cubic-bezier(.45,0,.25,1)"});
}
function turnMissionRosterPage(event){
  const arrow=event.target.closest("[data-roster-page]");
  if(!arrow||arrow.disabled||!game.missionSelect) return;
  const dir=Number(arrow.dataset.rosterPage);
  showMissionRosterPage((game.missionSelect.page||0)+dir,dir);
}
// La molette tourne les pages aussi (Idan, 2026-11-15 : « Oui, la molette tourne les pages aussi », un choix pour tout
// le jeu, comme les flèches de clic) : un cran, une page ; un même geste (pavé tactile compris) n'en tourne qu'une.
function pageWheel(turn){
  let sum=0,until=0;
  return event=>{
    event.preventDefault();
    const now=Date.now();
    if(now<until){ until=now+220; sum=0; return; } // le même geste continue
    const delta=Math.abs(event.deltaX)>Math.abs(event.deltaY)?event.deltaX:event.deltaY;
    sum+=event.deltaMode===1?delta*40:delta;
    if(Math.abs(sum)<40) return;
    const dir=sum>0?1:-1;
    sum=0; until=now+350;
    turn(dir);
  };
}

// La fiche au survol (hover-card-ui.js ; Idan, 2026-11-15 : « Au survol, on doit voir rapidement s'il convient ou non
// pour la mission » ; 2026-11-16 : « On devait le brancher dans les missions ») : un mercenaire de la galerie ou de
// l'escouade survolé à la souris, sa fiche s'ouvre à côté, au cadre de sa culture, le tag de la mission en premier. Un
// court délai, pour qu'elles ne clignotent pas quand la souris traverse la galerie ; elle se ferme quand la souris s'en
// va, au clic, quand la page tourne et quand la fenêtre se ferme.
const MISSION_HOVER_DELAY=200;
const missionChoiceHover={id:null,timer:0};
function onMissionChoiceHover(event){
  if(event.pointerType&&event.pointerType!=="mouse") return;
  const anchor=event.target.closest("[data-hover-card]");
  if(!anchor||anchor.dataset.hoverCard===missionChoiceHover.id) return;
  hideMissionChoiceHover();
  missionChoiceHover.id=anchor.dataset.hoverCard;
  missionChoiceHover.timer=setTimeout(()=>showMissionChoiceHover(anchor),MISSION_HOVER_DELAY);
}
function onMissionChoiceHoverOut(event){
  const anchor=event.target.closest("[data-hover-card]");
  if(anchor&&!anchor.contains(event.relatedTarget)) hideMissionChoiceHover();
}
function showMissionChoiceHover(anchor){
  const box=$("mission-choice-hover"),sel=game.missionSelect;
  const c=allCharacters().find(m=>String(m.id)===anchor.dataset.hoverCard);
  if(!box||!sel||!c||!anchor.isConnected||typeof renderMercenaryHoverCard!=="function") return;
  box.innerHTML=renderMercenaryHoverCard(c);
  box.hidden=false;
  const card=box.querySelector(".hover-card");
  if(typeof fitHoverCard==="function") fitHoverCard(card);
  // Tout proportionnel : la position se calcule en pixels d'écran, l'élément est mis à l'échelle (zoom) : on divise.
  // Dans la toile 16:9 (screen-ui.js, floatFrame) : la place se calcule dans la toile, puis depuis le coin de l'hôte.
  const r=anchor.getBoundingClientRect(),z=box.currentCSSZoom||1,F=typeof floatFrame==="function"?floatFrame(box):{x:0,y:0,w:innerWidth,h:innerHeight,ox:0,oy:0};
  const at=hoverCardPlacement({anchor:{left:r.left-F.x,top:r.top-F.y,right:r.right-F.x,bottom:r.bottom-F.y},view:{w:F.w,h:F.h},card:{w:card.offsetWidth*z,h:card.offsetHeight*z}});
  box.style.left=(at.x+F.x-F.ox)/z+"px";
  box.style.top=(at.y+F.y-F.oy)/z+"px";
  box.style.setProperty("--hc-scale",String(at.scale));
}
function hideMissionChoiceHover(){
  clearTimeout(missionChoiceHover.timer);
  missionChoiceHover.id=null;
  const box=$("mission-choice-hover");
  if(box&&!box.hidden){ box.hidden=true; box.innerHTML=""; }
}

// L'escouade : les portraits choisis, dans l'ordre du choix, avec leur croix ; la garde du corps montre toutes ses
// places. En 4:3, quand la galerie est en carré (Idan : « Gardons le carré pour la sélection, c'est natif. Le 4:3 plus
// petit à droite »). Elle tient toujours en entier (Idan, 2026-11-15 : « faisons de la taille de portrait relative au
// nombre de mercenaires de l'escouade… chaque fois qu'on en rajoute, les portraits rétrécissent pour laisser la place
// de tout afficher. Comme ça pas de flèche »).
function renderMissionSquad(){
  const sel=game.missionSelect,pool=allCharacters();
  const chosen=sel.order.map(id=>pool.find(c=>c.id===id)).filter(Boolean);
  const empty=sel.bodyguard?sel.max-chosen.length:0;
  const box=$("mission-squad-slots");
  hideMissionChoiceHover();
  box.innerHTML=chosen.map(c=>`<div class="mission-slot" data-hover-card="${c.id}">
      <span class="mission-slot-portrait" data-bulle="${esc(c.name)}">${renderAvatar(c,{variant:"compact",kind:"portrait"})}<button type="button" class="mission-slot-remove" data-squad-remove="${c.id}" aria-label="Retirer ${esc(c.name)}" data-bulle="Retirer"></button></span>
      <button type="button" class="mission-pick-name" data-sheet-open="${c.id}" data-bulle="Voir la fiche">${esc(c.name)}</button>
      ${renderReputationStars(c)}
    </div>`).join("")
    +Array.from({length:Math.max(0,empty)},()=>`<div class="mission-slot mission-slot--empty" aria-hidden="true"><span class="mission-slot-portrait"></span></div>`).join("")
    +(chosen.length||empty?"":`<p class="mission-squad-hint">Cliquez sur un portrait pour l’ajouter.</p>`);
  layoutMissionSquad();
}
// Les plus grands portraits possibles, tous visibles (Idan, 2026-11-15 : « Ils sont trop petits, c'est dommage… ils
// devraient être à 4 col - 5 lignes. Ça rentre » ; « on veut pas forcément qu'ils soient plus petits que ceux de gauche.
// Ceux de gauche sont fixes. À droite, ça s'adapte » ; « je préfère que ça soit dynamique. On remplit le panneau en
// fonction du nombre de mercenaires » : seul, il prend tout le panneau) : on essaie chaque nombre de colonnes et on garde
// le plus grand portrait (à taille égale, les rangées les plus longues : on remplit de gauche à droite) ; avec le nom
// quand les portraits sont grands (namedAlways) ou que le nom ne les rend pas beaucoup plus petits (namedRatio), sinon
// sans (il reste au survol). labelWithName / labelWithoutName : la hauteur sous le portrait (nom, étoiles). Logique
// pure, sans page web (tests, portage).
function missionSquadGrid({count,width,height,gapX=10,gapY=10,labelWithName=46,labelWithoutName=16,nameMinWidth=84,maxSide=Infinity,namedRatio=.9,namedAlways=120}){
  if(count<1) return {cols:1,side:Math.floor(Math.min(maxSide,width)),named:true};
  const best={true:null,false:null};
  for(let cols=1;cols<=count;cols++){
    const rows=Math.ceil(count/cols);
    for(const named of [true,false]){
      const side=Math.floor(Math.min(maxSide,(width-(cols-1)*gapX)/cols,((height-(rows-1)*gapY)/rows-(named?labelWithName:labelWithoutName))*4/3));
      if(side<1||named&&side<nameMinWidth) continue;
      const b=best[named];
      if(!b||side>b.side||side===b.side&&cols>b.cols) best[named]={cols,side,named};
    }
  }
  const pick=best.true&&(!best.false||best.true.side>=namedAlways||best.true.side>=namedRatio*best.false.side)?best.true:best.false;
  return pick?{cols:pick.cols,side:pick.side,named:pick.named}:{cols:count,side:1,named:false};
}
function layoutMissionSquad(){
  const box=$("mission-squad-slots"),frame=box?.parentElement;
  if(!box||!frame?.clientHeight) return;
  const slots=[...box.querySelectorAll(".mission-slot")],count=slots.length;
  const cs=getComputedStyle(box),fs=getComputedStyle(frame);
  const width=frame.clientWidth-parseFloat(fs.paddingLeft)-parseFloat(fs.paddingRight);
  const height=frame.clientHeight-parseFloat(fs.paddingTop)-parseFloat(fs.paddingBottom);
  const gapX=parseFloat(cs.columnGap)||0,gapY=parseFloat(cs.rowGap)||0;
  const apply=({cols,side,named})=>{
    box.style.setProperty("--squad-cols",String(cols));
    box.style.setProperty("--slot",side+"px");
    box.dataset.named=String(named);
  };
  const below=()=>Math.max(0,...slots.map(slot=>slot.offsetHeight-(slot.querySelector(".mission-slot-portrait")?.offsetHeight||0)));
  // Avec ce qu'il y a vraiment sous les portraits (un nom sur deux lignes, parfois).
  const labels={labelWithName:46,labelWithoutName:16};
  let grid=null;
  for(let i=0;i<4;i++){
    apply(grid=missionSquadGrid({count,width,height,gapX,gapY,...labels}));
    if(!count) return;
    const key=grid.named?"labelWithName":"labelWithoutName",measured=below();
    if(measured<=labels[key]+0.5) break;
    labels[key]=measured;
  }
  // Jamais rien de coupé : un peu plus petit, s'il le faut encore.
  while(box.scrollHeight>height+1&&grid.side>12) apply(grid={...grid,side:grid.side-2});
}

function onMissionSquadClick(event){
  if(event.target.closest("[data-sheet-open]")) return openMissionChoiceSheet(event);
  const slot=event.target.closest("[data-squad-remove]");
  if(!slot||!game.missionSelect) return;
  const input=[...document.querySelectorAll("#mission-select-list input")].find(x=>x.value===slot.dataset.squadRemove);
  if(input) input.checked=false;
  game.missionSelect.order=game.missionSelect.order.filter(id=>String(id)!==slot.dataset.squadRemove);
  updateMissionSelectionCount();
}

function updateMissionSelectionCount(event){
  const sel=game.missionSelect||(game.missionSelect={min:3,max:3,contract:null,state:()=>({kind:"ready",label:"Prêt"})});
  sel.order=sel.order||[];
  const input=event?.target?.closest?.("input[type=checkbox]");
  if(input){
    const id=Number(input.value);
    if(!input.checked) sel.order=sel.order.filter(x=>x!==id);
    else if(sel.order.length>=sel.max) input.checked=false; // l'escouade est complète
    else if(!sel.order.includes(id)) sel.order.push(id);
  }
  const {min,max,contract,bodyguard,order:ids}=sel;
  $("mission-select-count").textContent=ids.length+" / "+max;
  const start=$("start-mission-btn");
  start.disabled=ids.length<min||ids.length>max;
  renderMissionSquad();
  refreshMissionRoster();
  const chosen=ids.map(id=>allCharacters().find(c=>c.id===id)).filter(Boolean);
  // Sans le capitaine ni un officier, le bouton est grisé, la règle dessous et au survol. Sinon, au jour J, on organise
  // J+1 (doc 16) : jusqu'au matin, « Annuler le départ » sur l'annonce.
  const reason=missionNeedsLeader(sel)&&!chosen.some(missionCanLead)?campaignRules().LEADER_REASON:"";
  if(reason){ start.setAttribute("aria-disabled","true"); start.dataset.bulle=reason; }
  else{ start.removeAttribute("aria-disabled"); delete start.dataset.bulle; }
  $("mission-squad-note").textContent=reason||(contract||bodyguard?"D’ici demain matin, le départ peut encore être annulé.":"");
  // Les fatigués de l'escouade : ceux qui le seront encore au combat, ceux qui se reposent en route.
  const tired=chosen.filter(c=>c.recovery?.kind==="fatigued"),fatigue=$("mission-squad-fatigue");
  if(tired.length&&!bodyguard){
    // Encore fatigué au combat : missionFatigueNote (le cartouche d'un mercenaire occupé au camp montre son activité).
    const still=tired.filter(c=>missionFatigueNote(c,sel.contract).startsWith("−")).length,rested=tired.length-still;
    fatigue.innerHTML=`${typeof missionIcon==="function"?missionIcon("hourglass"):""}<span><b>${tired.length} mercenaire${tired.length>1?"s":""} fatigué${tired.length>1?"s":""}</b>`
      +`<small>${[still?still+" encore fatigué"+(still>1?"s":"")+" au combat (−"+missionFatiguePercent()+" %)":"",rested?rested+" reposé"+(rested>1?"s":"")+" à l’arrivée":""].filter(Boolean).join(", ")}</small></span>`;
    fatigue.hidden=false;
  }else fatigue.hidden=true;
  // Primes de mission versées au retour (doc 09 §6) : le joueur pèse ce que coûte une grosse escouade.
  const bonus=chosen.reduce((sum,c)=>sum+(Number(c?.contract?.missionBonus)||0),0);
  const amount=typeof goldAmount==="function"?goldAmount(bonus):fmt(bonus);
  $("mission-select-cost").innerHTML=(contract||bodyguard)&&ids.length
    ?`<img src="assets/hud/picto-or.webp" alt=""><span><b>${bonus?amount+" PO":"Aucune prime"}</b><small>${bonus?"Primes au retour":"au retour"}</small></span>`
    :"";
}

function startMissionFromSelection(){
  if($("start-mission-btn").getAttribute("aria-disabled")==="true") return;
  const {min,max,contract}=game.missionSelect||{min:3,max:3,contract:null};
  const ids=[...document.querySelectorAll("#mission-select-list input:checked")].map(x=>Number(x.value));
  if(ids.length<min||ids.length>max) return;
  const chosen=ids.map(id=>allCharacters().find(c=>c.id===id)).filter(Boolean);
  if(chosen.length!==ids.length) return;
  if(game.missionSelect?.bodyguard) return departBodyguards(chosen);
  if(contract) return departContractSquad(chosen);
  setMissionMapSize();

  const enemyChars=Array.from({length:3},()=>createCharacter({role:"Ennemi test"}));
  // Combat à cheval (Idan, 2026-11-07) : le deuxième ennemi de test est un Cavalier des voleurs, sur son destrier.
  const riderArch=typeof missionRules==="function"?missionRules().archetype("thief_rider"):null;
  if(riderArch){
    enemyChars[1]=missionEnemyBase(riderArch);
    missionRules().applyArchetype(enemyChars[1],riderArch,{idPrefix:"test-rider",name:riderArch.nom});
  }
  // Grandes créatures (Idan, 2026-11-06) : le troisième ennemi de test est un troll géant, grand (3 cases) ou énorme
  // (7 cases), au hasard.
  const rules=typeof missionRules==="function"?missionRules():null,troll=rules?.archetype("troll");
  if(troll){
    rules.applyArchetype(missionEnemyAvatar(enemyChars[2],troll),troll,{idPrefix:"test-troll",name:"Troll géant"});
    enemyChars[2].taille=Math.random()<0.5?"grande":"enorme";
  }
  const engine=MercenairesCombat.createCombatEngine(game.referenceData,{onAttack:onMissionAttack,gridMap:missionGridMap,combatTurn:missionCombatTurn});
  const endRules=MercenairesMissionEnd.createMissionEndRules({reference:game.referenceData});
  const progression=MercenairesProgression.createProgressionRules({reference:game.referenceData});
  const players=chosen.map((c,i)=>makeMissionUnit(c,"player",i));
  const enemies=fitMissionLarge(enemyChars.map((c,i)=>makeMissionUnit(c,"enemy",i)),players);

  game.mission={
    engine,endRules,progression,players,enemies,
    playerOrder:sortMissionInitiative(players,engine),
    enemyOrder:sortMissionInitiative(enemies,engine),
    activeUnit:null,phase:"player",turn:1,mode:null,log:[],over:false,winner:null,aftermath:null
  };
  game.mission.decor=generateMissionDecor();
  deployMissionCompanions();

  $("mission-select-dialog").close();
  $("game-panel").classList.add("hidden");
  $("mission-panel").classList.remove("hidden");
  missionLog("Mission Test : votre équipe joue en premier.","turn");
  missionLog("Ennemis générés : "+enemies.map(u=>u.character.name).join(", ")+".");
  logMissionFatigue(players);
  startMissionCamouflage();
  selectNextMissionPlayer();
}

// Partir fatigué (Idan, 2026-11-10) : ceux qui commencent le combat encore fatigués, dans le journal.
function missionFatigueTag(u){ return "Fatigué"+(missionFeminine(u)?"e":"")+" −"+missionFatiguePercent()+" %"; }
// Le tour du combat, pour l'essoufflement (Idan, 2026-12-24 : la Vitesse tient Endurance / 10 tours, puis perd 5 % par
// tour).
function missionCombatTurn(){ return Number(game.mission?.turn)||1; }
// Son essoufflement : « Essoufflé −10 % de Vitesse », ou rien.
function missionWindedTag(u){
  const loss=Math.round(Number(game.mission?.engine?.speedFatigue?.(u))||0);
  return loss>0?"Essoufflé"+(missionFeminine(u)?"e":"")+" −"+loss+" % de Vitesse":"";
}
// Les états d'une unité, les mêmes sur la page de son tour et au survol (audit, Idan, 2026-12-27 : deux listes, la
// seconde plus longue), accordés comme la fatigue : ceux des pictos (game-core/combat-states.js), tous et dans leur
// ordre (le pion n'en montre que quatre), avec le détail des malus et des bonus (Chatty : « le total exact et le détail
// au survol »).
function missionStateTags(u){
  const e=missionFeminine(u)?"e":"",magic=missionMagic();
  // Une potion (« potion:<code> ») : le nom de celle qu'il a bue (Petite potion de force…).
  const potion=code=>u.statBuffs?.[code]?.label||Object.values(u.resistanceFloor||{}).find(f=>"potion:"+f.code===code)?.label;
  const named=codes=>codes.map(code=>magic?.spell?.(code)?.nom||potion(code)||code).join(", ");
  const label={
    endormi:"Endormi"+e,incapable:[u.paralyzed&&"Paralysé"+e,u.frozen&&"Figé"+e],
    immobilise:"Immobilisé"+e,en_feu:"En feu",sentinelle:"En sentinelle",encercle:"Encerclé"+e,a_terre:"Au sol",
    en_fuite:"En fuite",fatigue:[u.fatigued&&missionFatigueTag(u),missionWindedTag(u)],regeneration:"Régénération",
    arme_enchantee:[u.weaponEnchant&&"Arme enchantée",u.weaponPoison&&"Arme empoisonnée"],volant:"Volant"+e,
    mort_vivant:"Mort-vivant",cache:"Camouflé"+e,invocation:"Invocation"
  };
  // Un état par poison (Idan, 2027-01-01) : son nom de la table (« Empoisonné (paralysant) »), accordé.
  const poison=s=>s.code.startsWith("empoisonne_")&&s.nom.replace(/^Empoisonné/,"Empoisonné"+e);
  return missionCombatStates(u).flatMap(s=>s.effets.length?[s.nom+"\u00a0: "+named(s.effets)]
    :[].concat(poison(s)||label[s.code]||s.nom))
    .filter(Boolean);
}
function logMissionFatigue(units){
  const tired=units.filter(u=>u.fatigued&&!u.summon);
  if(!tired.length) return;
  const names=tired.map(u=>u.character.name),list=names.length>1?names.slice(0,-1).join(", ")+" et "+names[names.length-1]:names[0];
  const all=tired.every(missionFeminine);
  missionLog(list+(tired.length>1?" sont encore fatigué"+(all?"e":"")+"s : −"+missionFatiguePercent()+" % à toutes leurs valeurs"
    :" est encore fatigué"+(all?"e":"")+" : −"+missionFatiguePercent()+" % à toutes ses valeurs")+" pour ce combat.","bad");
}

// Garde du corps : le paiement arrive tout de suite ; les gardes partent le lendemain matin et reviennent au bout de la
// durée.
function departBodyguards(chosen){
  const result=campaignRules().departBodyguard(game.campaign,chosen.map(c=>c.id),game.missionSelect?.bodyguard?.id);
  if(!result.ok){ $("mission-select-error").textContent=result.reason; return; }
  $("mission-select-dialog").close();
  const e=result.expedition;
  tavernLog(chosen.map(c=>c.name).join(", ")+" partir"+(chosen.length>1?"ont":"a")+" demain matin en garde du corps ("+e.offer.client.toLocaleLowerCase("fr")+") pour "+e.offer.days+" jours : "+fmt(e.offer.payment)+" PO d’acompte au départ.","gear");
  saveGame();
  renderGame();
  if(typeof renderContractBoard==="function") renderContractBoard();
}

// Contrat « Faire le ménage » (doc 17, Idan 2026-10-24) : l'escouade part le lendemain matin (mission programmée ; Idan,
// 2026-10-30 : d'ici là on lui parle et on l'équipe), le joueur continue de gérer son camp. À son arrivée (au bout des
// jours de marche), le combat attend : « Commencer le combat ».
function departContractSquad(chosen){
  const result=campaignRules().departExpedition(game.campaign,chosen.map(c=>c.id),game.missionSelect?.contract?.id);
  if(!result.ok){ $("mission-select-error").textContent=result.reason; return; }
  $("mission-select-dialog").close();
  const e=result.expedition,days=e.offer.distance;
  tavernLog("L’escouade de "+chosen.length+" mercenaire"+(chosen.length>1?"s":"")+" partira demain matin pour "+e.offer.place.le+", à "+days+" jour"+(days>1?"s":"")+" de marche. D’ici là, vous pouvez encore l’équiper.","turn");
  saveGame();
  renderGame();
  if(typeof renderContractBoard==="function") renderContractBoard();
}

// Le combat de l'expédition, à son arrivée : le camp ennemi (gobelin ou orc) sur une carte plus grande ; votre équipe a l'initiative (elle
// joue la première).
function startExpeditionCombat(expeditionId,{scoutId=null}={}){
  const e=(game.campaign?.expeditions||[]).find(x=>x.id===expeditionId);
  if(!e||e.status!=="arrived") return;
  const chosen=e.memberIds.map(id=>game.campaign.company.roster.find(m=>m.id===id)).filter(Boolean);
  if(!chosen.length) return;
  const offer=e.offer;
  setMissionMapSize(missionRules().mapSize(offer));
  const used=new Set(),enemyChars=missionRules().buildEnemies(offer,(arch,who)=>missionEnemyBase(arch,used,who));
  const engine=MercenairesCombat.createCombatEngine(game.referenceData,{onAttack:onMissionAttack,gridMap:missionGridMap,combatTurn:missionCombatTurn});
  const endRules=MercenairesMissionEnd.createMissionEndRules({reference:game.referenceData});
  const progression=MercenairesProgression.createProgressionRules({reference:game.referenceData});
  const players=placeMissionArmy(chosen.map((c,i)=>makeMissionUnit(c,"player",i%3)),"player");
  const enemies=placeMissionArmy(enemyChars.map((c,i)=>makeMissionUnit(c,"enemy",i%3)),"enemy");
  // Décor, étape 3 (Idan, 2026-11-06) : le paysage de la faction, le camp des carrières sur la hauteur
  // (game-core/mission-terrain.js, mission-landscapes.json).
  const terrain=missionTerrain()?.generate({cols:MISSION_MAP.cols,rows:MISSION_MAP.rows,faction:offer.faction,players,enemies});
  game.mission={
    engine,endRules,progression,players,enemies,contract:offer,expeditionId:e.id,
    playerOrder:sortMissionInitiative(players,engine),
    enemyOrder:sortMissionInitiative(enemies,engine),
    activeUnit:null,phase:"player",turn:1,mode:null,log:[],over:false,winner:null,aftermath:null,
    decor:terrain?.decor||[]
  };
  $("expedition-dialog")?.close?.();
  missionLog(offer.name+" : "+offer.place.le+". Votre équipe a l’initiative.","turn");
  // Le journal ne dit plus qui est dans le camp, ni combien de bêtes (Idan, 2026-12-05 : « Oui, retire la liste ») : on
  // l'apprend par l'éclaireur ou en les voyant.
  logMissionFatigue(players);
  deployMissionCompanions();
  // L'éclaireur (Idan, 2026-11-09) : avant le combat, sur le terrain déjà posé. Puis (Idan, 2026-12-04 : « On ne voit pas
  // encore la carte, on a un message qui dit que vous mangez au coin du feu... Et on fait patienter 10 secondes le joueur.
  // Marcel revient (ou pas) et raconte... La on décide d'y aller ou non ») : la séquence du coin du feu (scout-ui.js),
  // la carte seulement après la décision (goAfterScouting).
  const scout=scoutId!=null?players.find(u=>u.character.id===scoutId):null;
  const scouting=scout?resolveMissionScouting(scout):null;
  if(scouting&&typeof openScoutSequence==="function"){
    game.mission.phase="scout";
    prepareMissionIso(game.mission);
    openScoutSequence(scout.character,scouting,{beast:missionScoutBeast(offer)});
    return;
  }
  showMissionPanel();
  // Parti seul et capturé : plus personne pour se battre, la mission est perdue.
  if(scouting?.captured&&!livingMissionUnits("player").length&&checkMissionEnd()){ renderMission(); return; }
  // Revenu : son rapport, puis le déploiement libre ou la retraite.
  if(scouting&&!scouting.captured){ startMissionDeployment(scouting); return; }
  startMissionCamouflage();
  selectNextMissionPlayer();
}
function showMissionPanel(){
  $("game-panel").classList.add("hidden");
  $("mission-panel").classList.remove("hidden");
}
// La bête d'une chasse, pour le récit de l'éclaireur : son nom et son pluriel (one-shot-missions.json).
function missionScoutBeast(offer){
  const beast=offer?.camp?.beast;
  if(!beast) return null;
  const name=beast.name||(typeof missionRules==="function"?missionRules().mountSheet(beast.code)?.nom:"")||beast.code;
  return {name,plural:beast.plural||null};
}
// Après le récit (scout-ui.js), « Y aller » : revenu, la phase de placement ; capturé, le combat tout de suite, au bord
// gauche ; parti seul et capturé, la mission est perdue (« Continuer »).
function goAfterScouting(scouting){
  const m=game.mission;
  if(!m||m.phase!=="scout") return;
  m.phase="player";
  showMissionPanel();
  if(scouting?.captured&&!livingMissionUnits("player").length&&checkMissionEnd()){ renderMission(); return; }
  if(scouting&&!scouting.captured){ startMissionDeployment(scouting); return; }
  startMissionCamouflage();
  selectNextMissionPlayer();
}

// L'éclaireur (doc 04 ; Idan, 2026-11-09) : chaque ennemi tente de le repérer (moteur, resolveScouting). Capturé, il quitte
// le combat avec son animal : prisonnier, on le récupère indemne si on gagne, sinon il est perdu (resolveMissionAftermath).
// Revenu, il dit où sont les ennemis qu'il a vus.
function resolveMissionScouting(scout){
  const m=game.mission,e=m.engine,name=scout.character.name;
  const foes=m.enemies.filter(u=>u.alive&&!u.offMap);
  const out=e.resolveScouting(scout,foes);
  m.scouting={scoutId:scout.character.id,name,captured:out.captured,seen:out.spotted.length,total:foes.length};
  if(out.captured){
    const party=m.players.filter(u=>u===scout||u.master===scout);
    m.players=m.players.filter(u=>!party.includes(u));
    m.playerOrder=m.playerOrder.filter(u=>!party.includes(u));
    const animals=[...party.filter(u=>u!==scout),scout.mount].filter(Boolean);
    m.capturedScout={id:scout.character.id,name,animals:animals.map(u=>({itemId:u.character.mount?.itemId??null,name:u.character.name}))};
    const roll=out.capture[out.capture.length-1];
    missionLog(name+" part en éclaireur"+(animals.length?" avec "+animals.map(u=>u.character.name).join(" et "):"")+" et ne revient pas : l’ennemi l’a repéré ("
      +missionPercent(roll.p)+", jet "+String(roll.roll).replace(".",",")+"). Prisonnier : vous le récupérerez indemne si vous gagnez ; sinon, il est perdu.","bad");
  // Toujours « il y en a peut-être d'autres » (Idan, 2026-12-05 : « rends la phrase vague ») : on ne doit pas deviner s'il
  // a tout vu.
  }else missionLog(name+" revient de son repérage sans avoir été vu : il a repéré "+out.spotted.length+" ennemi"+(out.spotted.length>1?"s":"")
    +" (il y en a peut-être d’autres).","info");
  return out;
}
function revealMissionScouted(scouting){
  for(const foe of scouting.spotted) if(foe.alive) foe.camouflaged=false;
}
// Le déploiement (Idan, 2026-11-09 : « Il revient et nous donne des infos : La topologie de la carte / Les positions des
// ennemis qu'il a repéré ( il peut en avoir qu'il ne voit pas) / Et nous permet soit de rebrousser chemin ( mission perdue
// mais sans mort !). Soit de gérer le déploiement. On peut positionner nos mercenaires où on veut sur une bande de 4 cases
// autour de la carte. Bien entendu on a déjà repéré les ennemis repères par l'éclaireur ») : la carte, ses ennemis vus ;
// on clique un des nôtres, puis sa case dans la bande (combat.deploy.band cases du bord) ; puis « Lancer le combat » ou
// « Rebrousser chemin ».
function missionDeployBand(c){
  const band=missionAiConstant("combat.deploy.band",4),col=missionColumn(c.q,c.r);
  return col<band||col>=MISSION_MAP.cols-band||c.r<band||c.r>=MISSION_MAP.rows-band;
}
function missionDeployCells(unit){
  const set=new Set(),e=game.mission.engine;
  if(!unit) return set;
  for(const c of missionCells()){
    if(!missionDeployBand(c)) continue;
    const cells=missionLarge(unit)?e.footprintAt(c.q,c.r,e.sizeOf(unit),unit.facing):[c];
    const free=x=>validMissionHex(x.q,x.r)&&missionDeployBand(x)&&!missionDecorBlocksMove(x.q,x.r,unit)
      &&!missionUnitAtCell(x.q,x.r,o=>o!==unit&&o!==unit.mount&&o.alive&&!o.offMap);
    if(cells.every(free)) set.add(missionKey(c.q,c.r));
  }
  return set;
}
function startMissionDeployment(scouting){
  const m=game.mission;
  m.phase="deploy";m.mode=null;m.activeUnit=null;m.deploySelected=null;
  // Le brouillard de guerre : seuls les ennemis vus par l'éclaireur sont sur la carte.
  for(const u of m.enemies) u.camouflaged=!scouting.spotted.includes(u);
  missionLog("Déploiement : glissez vos hommes sur la bande de "+missionAiConstant("combat.deploy.band",4)
    +" cases autour de la carte, puis lancez l’assaut.","turn");
  renderMission();
  // Idan, 2026-12-04 : « la carte s'affiche avec un gros message au centre qui disparaît : phase de placement ».
  showMissionPhaseBanner(game.referenceData?.scoutDialogue?.placement||"Phase de placement");
}
// Le grand message au centre de la carte : il apparaît, reste, puis s'efface ; il ne bloque pas les clics.
const MISSION_PHASE_BANNER_MS=2600;
function showMissionPhaseBanner(text){
  const banner=typeof document!=="undefined"?$("mission-phase-banner"):null;
  if(!banner) return;
  if(missionLoadingOn()){ missionWhenLoaded(()=>showMissionPhaseBanner(text)); return; }
  clearTimeout(showMissionPhaseBanner.timer);
  banner.textContent=text;
  banner.classList.remove("is-on");
  void banner.offsetWidth;
  banner.classList.add("is-on");
  if(typeof setTimeout==="function") showMissionPhaseBanner.timer=setTimeout(()=>banner.classList.remove("is-on"),MISSION_PHASE_BANNER_MS);
}
function handleMissionDeployClick(q,r){
  const m=game.mission;
  const own=missionUnitAtCell(q,r,x=>x.alive&&!x.offMap&&x.team==="player");
  if(own){ m.deploySelected=own===m.deploySelected?null:own; renderMission(); return; }
  const unit=m.deploySelected;
  if(!unit||!missionDeployCells(unit).has(missionKey(q,r))) return;
  unit.q=q;unit.r=r;m.deploySelected=null;
  renderMission();
}
function startMissionAfterDeployment(){
  const m=game.mission;
  if(m?.phase!=="deploy") return;
  const seen=m.enemies.filter(u=>!u.camouflaged);
  m.phase="player";m.deploySelected=null;
  missionLog("L’escouade est en place : le combat commence. Votre équipe a l’initiative.","turn");
  startMissionCamouflage();
  revealMissionScouted({spotted:seen});
  selectNextMissionPlayer();
}
// Rebrousser chemin : la mission est perdue (la renommée de l'échec du contrat), sans combat ni mort, sans récompense ;
// l'escouade rentre au camp.
function retreatMissionExpedition(){
  const m=game.mission;
  if(!["deploy","scout"].includes(m?.phase)||!m.expeditionId||!game.campaign) return;
  const result={...missionRules().outcome(m.contract,{victory:false}),retreat:true,mounts:[]};
  const back=campaignRules().completeExpeditionCombat(game.campaign,m.expeditionId,{result,bonuses:[]});
  m.over=true;m.winner="retreat";m.phase="player";m.deploySelected=null;
  const days=m.contract.distance;
  const text="L’escouade rebrousse chemin : le contrat est perdu, sans combat ni mort, et la renommée de la compagnie baisse ("
    +result.renown+")."+(back?.expedition?" Retour au camp dans "+days+" jour"+(days>1?"s":"")+".":"");
  if(typeof CampJournal!=="undefined"){
    const arrival=game.dayNews?.entries.find(e=>e.battle===m.expeditionId);
    if(arrival) arrival.outcome="Retraite sans combat";
  }
  missionLog(text,"bad");
  if(typeof tavernLog==="function") tavernLog(text,"bad");
  if(typeof saveGame==="function") saveGame();
  leaveMission();
}

// Le Défi du capitaine (Idan, 2026-11-09 ; règles : game-core/duel.js, campaign.js canChallenge / applyDuel) : le capitaine
// défie un membre en combat singulier, dans une arène (duel.map.*), tous deux au centre, face à face (duel.start.distance),
// sans monture ni compagnon ; personne n'est caché. Le capitaine peut se rendre ; le défié ne le peut pas, mais il peut
// tenter de fuir : sortir de l'arène est une victoire du capitaine (« Il court, mais se fait rattraper par les autres »).
// Victoire : la fenêtre « Mise à mort » / « Épargner » (« On va la faire gladiateur ! »).
function duelCopy(){ return game.referenceData?.duelDialogue||{}; }
const duelFemale=c=>MercenairesRecruitDialogue.isFemale(c);
function duelFill(text,vars={},female=false){ return MercenairesRecruitDialogue.fill(String(text||""),vars,female); }
// Sur la fiche (onglet Profil) : « Défier », grisé avec la raison s'il ne peut pas l'être aujourd'hui.
function duelButtonHtml(c){
  if(!game.campaign||typeof campaignRules!=="function"||!campaignRules().canChallenge) return "";
  const company=game.campaign.company;
  if(!company.roster.includes(c)||c.id===company.captainId) return "";
  const check=campaignRules().canChallenge(game.campaign,c.id),copy=duelCopy();
  return `<button type="button" class="secondary sheet-duel-btn" data-duel-challenge="${esc(c.id)}"${check.ok?"":" disabled"} data-bulle="${esc(check.ok?copy.button_tip||"":check.reason)}">${esc(copy.button||"Défier")}</button>`;
}
function challengeFromSheet(mercenaryId){
  const m=game.campaign?.company.roster.find(x=>String(x.id)===String(mercenaryId));
  if(!m) return;
  const text=MercenairesRecruitDialogue.fillFor(m,duelCopy().confirm);
  confirmGameAction(text,duelCopy().button||"Défier",()=>{
    if(startCaptainDuel(m.id)) $("character-dialog")?.close?.();
  });
}
// Le Défi du capitaine, étape 2 (Idan, 2026-11-09 : « Après chaque refus (apprentissage, échange, poste, corvée), "Défier"
// s'ajoute à côté d'Intimider et Convaincre. Si on gagne, il cède. Si on perd, le refus tient ») : kind, data, la relance
// (persuasion-ui.js) qui reçoit l'issue du duel (challenge_won, challenge_lost).
function challengeFromRequest(kind,data={}){
  const m=game.campaign?.company.roster.find(x=>String(x.id)===String(data.persuadeMember));
  if(!m) return false;
  // La question d'abord, dans la fenêtre des échanges (challengeAsk) ; « Défier » y revient avec duelConfirme.
  const {duelConfirme,...demande}=data;
  if(!duelConfirme){
    if(challengeAsk(kind,demande,m)) return false;
    const text=MercenairesRecruitDialogue.fillFor(m,duelCopy().request_confirm);
    confirmGameAction(text,duelCopy().button||"Défier",()=>challengeFromRequest(kind,{...demande,duelConfirme:"1"}));
    return false;
  }
  if(!campaignRules().canChallenge(game.campaign,m.id).ok) return false;
  challengeAskSaved=null;
  $("deal-talk-dialog")?.close?.();
  // Depuis la bulle de sa fiche : la bulle et la fiche se ferment le temps du duel (l'échange reprend ensuite).
  if(typeof ficheSceneActive==="function"&&ficheSceneActive("echange")){ ficheBulleFermer(); $("character-dialog")?.close?.(); }
  return startCaptainDuel(m.id,{request:{kind,data:demande}});
}
// La question (Idan, 2026-12-06 : « Defier : dans la bulle ») : elle s'écrit dans la fenêtre des échanges, que la bulle de
// sa fiche recopie, avec Défier et Retour ; Retour l'efface et remet les choix d'avant (challengeAskBack). false si la
// fenêtre n'est pas là.
let challengeAskSaved=null;
function challengeAsk(kind,data,m){
  const log=$("deal-talk-log"),box=$("deal-talk-choices");
  if(!log?.insertAdjacentHTML||!box) return false;
  const copy=duelCopy();
  const attrs=Object.entries(data).filter(([key])=>/^persuade[A-Z]/.test(key)&&key!=="persuadeKind")
    .map(([key,value])=>` data-${key.replace(/[A-Z]/g,c=>"-"+c.toLowerCase())}="${esc(value)}"`).join("");
  challengeAskSaved={choices:box.innerHTML};
  log.insertAdjacentHTML("beforeend",`<p class="talk-note" data-duel-question>${esc(MercenairesRecruitDialogue.fillFor(m,copy.request_confirm))}</p>`);
  box.innerHTML=`<ol class="talk-options"><li><button type="button" data-persuade="challenge" data-persuade-kind="${esc(kind)}"${attrs} data-duel-confirme="1">${esc(copy.button||"Défier")}</button></li>
    <li><button type="button" data-duel-back>${esc(copy.request_back||"Retour")}</button></li></ol>`;
  return true;
}
function challengeAskBack(){
  $("deal-talk-log")?.querySelector?.("[data-duel-question]")?.remove();
  if(challengeAskSaved) $("deal-talk-choices").innerHTML=challengeAskSaved.choices;
  challengeAskSaved=null;
}
// Étape 3 (Idan, 2026-11-09 : « Le vrai duel remplace le duel automatique. Si on gagne, il reste, ou il est mis à mort. Si
// on perd, il part avec son sac ») : le duel contre un déserteur repéré, depuis sa scène (desertion-ui.js).
function challengeDeserter(mercenaryId){
  if(!campaignRules().canChallenge(game.campaign,mercenaryId).ok) return false;
  $("desertion-dialog")?.close?.();
  return startCaptainDuel(mercenaryId,{desertion:true});
}
function startCaptainDuel(mercenaryId,{request=null,desertion=false}={}){
  if(!game.campaign||typeof campaignRules!=="function") return false;
  const rules=campaignRules(),check=rules.canChallenge(game.campaign,mercenaryId);
  if(!check.ok){ if(typeof tavernLog==="function") tavernLog(check.reason,"warn"); return false; }
  const C=rules.duelRules.constants,copy=duelCopy();
  setMissionMapSize({cols:C.cols,rows:C.rows});
  const engine=MercenairesCombat.createCombatEngine(game.referenceData,{onAttack:onMissionAttack,gridMap:missionGridMap,combatTurn:missionCombatTurn});
  const endRules=MercenairesMissionEnd.createMissionEndRules({reference:game.referenceData});
  const progression=MercenairesProgression.createProgressionRules({reference:game.referenceData});
  const me=makeMissionUnit(check.captain,"player",0,{noMount:true});
  const foe=makeMissionUnit(check.mercenary,"enemy",0,{noMount:true});
  // Au centre de l'arène, sur la même rangée, à duel.start.distance cases l'un de l'autre.
  const row=Math.floor(MISSION_MAP.rows/2),left=Math.floor((MISSION_MAP.cols-C.distance)/2);
  Object.assign(me,missionAxial(left,row));
  Object.assign(foe,missionAxial(left+C.distance,row));
  game.mission={
    engine,endRules,progression,players:[me],enemies:[foe],playerOrder:[me],enemyOrder:[foe],
    activeUnit:null,phase:"player",turn:1,mode:null,log:[],over:false,winner:null,aftermath:null,
    duel:{mercenaryId:check.mercenary.id,captainId:check.captain.id,name:check.mercenary.name,request,desertion}
  };
  const m=game.mission;
  // Le décor de l'arène, sans rien autour des deux combattants.
  m.decor=generateMissionDecor().filter(d=>![me,foe].some(u=>engine.axialDistance(u,d)<=1));
  // Personne ne se cache : chacun sait où est l'autre.
  m.awareness={player:{alert:true,lastKnown:{q:foe.q,r:foe.r},objective:null},enemy:{alert:true,lastKnown:{q:me.q,r:me.r},objective:null}};
  $("game-panel")?.classList?.add("hidden");
  $("mission-panel")?.classList?.remove("hidden");
  missionLog(MercenairesRecruitDialogue.fillFor(foe.character,copy.start,{capitaine:me.character.name}),"turn");
  selectNextMissionPlayer();
  return true;
}
function surrenderMissionDuel(){
  const m=game.mission;
  if(!m?.duel||m.over) return;
  m.duel.surrendered=true;
  Object.assign(m,{over:true,winner:"enemy",activeUnit:null,mode:null});
  const me=m.players[0];
  missionLog(duelFill(duelCopy().surrendered,{capitaine:me.character.name},duelFemale(me.character)),"bad");
  finishMissionDuel();
}
// La fin du combat : nous gagnons (il est tombé, ou il a fui l'arène) : le verdict ; sinon, le bilan tout de suite.
// Une unité telle que la fin de combat la lit (mission-end.js, resolveMissionEnd) : la même pour la mission, nos montures,
// le duel, la mutinerie, l'usurier et la Cave (audit, Idan, 2026-12-27 : écrite six fois, l'usurier oubliait l'aptitude
// Immortel). Endurance avec la ceinture et Volonté avec l'amulette (Idan, 2026-10-24) ; fatigué pendant le combat, la fin
// lit ses valeurs reposées (« pour tout le combat »). L'aptitude Immortel (Idan, 2026-12-24) : ses blessures durent deux
// fois plus ; en mission (mission), ses jets de mort sont aussi réussis. extra : ce que chaque combat ajoute.
function missionEndUnit(m,u,extra={},{id=u.character.id,mission=false}={}){
  const rested=m.engine.rested(u);
  return {id,name:u.character.name,hp:u.hp,pvMax:u.pvMax,damageTaken:u.damageTaken,
    stats:{...u.character.stats,Endurance:m.engine.statWithGear(rested,"Endurance"),"Volonté":m.engine.statWithGear(rested,"Volonté")},
    offMap:Boolean(u.offMap),progress:u.progress||null,cause:u.downCause||null,
    ...m.endRules.immortalTraits(u.character,{mission}),...extra};
}
function finishMissionDuel(){
  const m=game.mission,copy=duelCopy(),foe=m.enemies[0],me=m.players[0];
  if(m.winner==="player"){
    if(foe.offMap) missionLog(MercenairesRecruitDialogue.fillFor(foe.character,copy.fled),"info");
    else missionLog(MercenairesRecruitDialogue.fillFor(foe.character,copy.won,{capitaine:me.character.name}),"turn");
    m.duel.pending=true;
    if(typeof renderMission==="function") renderMission();
    openDuelVerdict();
    return;
  }
  if(!m.duel.surrendered) missionLog(duelFill(copy.lost,{capitaine:me.character.name,nom:foe.character.name},duelFemale(me.character)),"bad");
  resolveMissionDuel(false);
}
// La fenêtre du verdict : « Mise à mort » ou « Épargner ».
function openDuelVerdict(){
  const m=game.mission,d=m?.duel,dialog=$("duel-verdict-dialog");
  if(!d?.pending||!dialog) return;
  const foe=m.enemies[0].character,copy=duelCopy(),female=duelFemale(foe);
  const face=$("duel-verdict-portrait");
  if(face) face.innerHTML=typeof renderAvatar==="function"?renderAvatar(foe,{variant:"detail",kind:"full"}):"";
  if($("duel-verdict-title")) $("duel-verdict-title").textContent=copy.verdict_title||"";
  if($("duel-verdict-line")) $("duel-verdict-line").textContent=duelFill(copy.verdict_line,{nom:foe.name},female);
  for(const button of dialog.querySelectorAll?.("[data-duel-verdict]")||[]) button.textContent=(button.dataset.duelVerdict==="kill"?copy.kill:copy.spare)||button.textContent;
  if(typeof dialog.showModal==="function"&&!dialog.open) dialog.showModal();
}
function chooseDuelVerdict(killed){
  const m=game.mission;
  // La mutinerie : un verdict par mutin.
  if(m?.mutiny?.pending) return chooseMutinyVerdict(killed);
  if(!m?.duel?.pending) return;
  $("duel-verdict-dialog")?.close?.();
  const foe=m.enemies[0].character,copy=duelCopy();
  missionLog(MercenairesRecruitDialogue.fillFor(foe,killed?copy.killed:copy.spared),killed?"death":"gear");
  resolveMissionDuel(killed);
}
// Le bilan : la fin de combat des deux (mise à mort, ou jet de blessure de l'épargné ; jet de mort du capitaine tombé),
// appliquée à la compagnie (campaign.js, applyDuel : affinité, XP, Mémorial, historique).
function resolveMissionDuel(killed=false){
  const m=game.mission,d=m?.duel;
  if(!d||d.resolved) return null;
  d.resolved=true;d.pending=false;
  const me=m.players[0],foe=m.enemies[0],won=m.winner==="player",copy=duelCopy();
  for(const u of [me,foe]) if(Number(u.damageTaken)>0) MercenairesProgression.recordDamageTaken(u,u.damageTaken);
  const part=(u,extra={})=>missionEndUnit(m,u,{offMap:false,...extra});
  const cause={kind:"challenged",by:{name:me.character.name,proper:true}};
  m.aftermath=m.endRules.resolveMissionEnd([part(me,{isCaptain:true}),part(foe,won?killed?{killed:true,cause}:{spared:true}:{})],{});
  for(const r of m.aftermath.results) missionLog(r.name+" — "+missionAftermathText(r),r.dead?"death":r.wounded?"bad":"info");
  if(!game.campaign||typeof campaignRules!=="function"){ if(typeof renderMission==="function") renderMission(); return null; }
  // Après un refus : il cède, ou le refus tient — avant le bilan du duel, qui le laisse fatigué ou blessé.
  if(d.request&&!(won&&killed)) settleDuelRequest(d,won,foe.character);
  const report=m.companyReport=campaignRules().applyDuel(game.campaign,{mercenaryId:d.mercenaryId,won,killed,aftermath:m.aftermath});
  if(d.desertion&&!report?.gameOver) settleDuelDesertion(d,won,foe.character);
  if(report?.duel?.effects&&!report.gameOver){
    const fx=report.duel.effects,C=campaignRules().duelRules.constants;
    missionLog(duelFill(copy.xp,{capitaine:me.character.name,intimidation:C.intimidationXp,charisme:C.charismaXp}),"gear");
    // L'affinité des témoins : le compte et l'écart (le détail sur la fiche de chacun).
    const gains=fx.effects.map(e=>e.delta);
    if(gains.length===1) missionLog(duelFill(copy.affinity_one,{liste:fx.effects[0].name+" +"+gains[0]}),"gear");
    else if(gains.length){
      const min=Math.min(...gains),max=Math.max(...gains);
      missionLog(duelFill(min===max?copy.affinity_same:copy.affinity,{n:gains.length+" mercenaires",min,max}),"gear");
    }
    if(fx.spared) missionLog(MercenairesRecruitDialogue.fillFor(foe.character,copy.affinity_spared,{n:fx.spared}),"gear");
  }
  for(const {mercenary,changes} of report?.progression||[])
    for(const c of visibleProgressionChanges(changes)) missionLog(mercenary.name+" : "+c.name+" "+c.shownBefore+" → "+c.shownAfter+".",c.shownAfter>c.shownBefore?"gear":"bad");
  if(report?.gameOver){
    missionLog("Le capitaine est mort : la partie est terminée.","death");
    if(typeof deleteSavedGame==="function") deleteSavedGame();
  }else if(typeof saveGame==="function") saveGame();
  if(typeof renderMission==="function") renderMission();
  return report;
}

// ---- La mutinerie, le combat (Idan, 2026-11-10 ; règles : game-core/mutiny.js, campaign.js applyMutinyFight) ----
// « la conversation s'échauffe, et le capitaine doit se battre face à l'ensemble des mutins » : l'arène du duel ; à gauche
// le capitaine et ceux qui le rejoignent (« au camp et pas blessé », test d'affinité : mutiny.js, rally), à droite les mutins ;
// sans monture ; personne ne se cache. Le capitaine à terre (ou hors de l'arène) : défaite, la partie est perdue (« S'il
// perd. Game Over ! »). Tous les mutins à terre ou enfuis (rattrapés, comme au duel) : victoire, puis le verdict de chacun
// (« épargner ou mise à mort et dettes toujours dues »).
function mutinyFightCopy(){ return game.referenceData?.mutinyDialogue?.fight||{}; }
function mutineersText(n){ return n+" "+(n>1?"mutins":"mutin"); }
// Une ligne de combattants sur une colonne, du milieu vers les bords ; pleine, la colonne suivante (step : vers le bord).
function placeMutinyLine(units,col,step){
  const {rows}=MISSION_MAP,mid=Math.floor(rows/2);
  const order=[...Array(rows).keys()].sort((a,b)=>Math.abs(a-mid)-Math.abs(b-mid)||a-b);
  units.forEach((u,i)=>Object.assign(u,missionAxial(col+step*Math.floor(i/rows),order[i%rows])));
  return fitMissionLarge(units);
}
function startMutinyFight(){
  const c=game.campaign;
  if(!c||typeof campaignRules!=="function") return false;
  const rules=campaignRules(),mutiny=rules.mutinyRules;
  if(!mutiny?.fighting(c)) return false;
  const captain=c.company.roster.find(m=>m.id===c.company.captainId),foes=mutiny.fighters(c);
  if(!captain||!foes.length){
    mutiny.fought(c);
    if(typeof saveGame==="function") saveGame();
    if(typeof renderGame==="function") renderGame();
    return false;
  }
  const allies=mutiny.rally(c).filter(a=>a.joins).map(a=>c.company.roster.find(m=>m.id===a.id)).filter(Boolean);
  const C=rules.duelRules.constants,copy=mutinyFightCopy();
  setMissionMapSize({cols:C.cols,rows:C.rows});
  const engine=MercenairesCombat.createCombatEngine(game.referenceData,{onAttack:onMissionAttack,gridMap:missionGridMap,combatTurn:missionCombatTurn});
  const endRules=MercenairesMissionEnd.createMissionEndRules({reference:game.referenceData});
  const progression=MercenairesProgression.createProgressionRules({reference:game.referenceData});
  const left=Math.floor((MISSION_MAP.cols-C.distance)/2);
  const players=placeMutinyLine([captain,...allies].map(m=>makeMissionUnit(m,"player",0,{noMount:true})),left,-1);
  const enemies=placeMutinyLine(foes.map(m=>makeMissionUnit(m,"enemy",0,{noMount:true})),left+C.distance,1);
  game.mission={
    engine,endRules,progression,players,enemies,playerOrder:sortMissionInitiative(players,engine),enemyOrder:sortMissionInitiative(enemies,engine),
    activeUnit:null,phase:"player",turn:1,mode:null,log:[],over:false,winner:null,aftermath:null,
    mutiny:{captainId:captain.id,members:foes.map(m=>m.id),allies:allies.map(m=>m.id),verdicts:{},queue:[]}
  };
  const m=game.mission;
  m.decor=generateMissionDecor().filter(d=>![...players,...enemies].some(u=>engine.axialDistance(u,d)<=1));
  m.awareness={player:{alert:true,lastKnown:{q:enemies[0].q,r:enemies[0].r},objective:null},enemy:{alert:true,lastKnown:{q:players[0].q,r:players[0].r},objective:null}};
  $("game-panel")?.classList?.add("hidden");
  $("mission-panel")?.classList?.remove("hidden");
  missionLog(duelFill(copy.start,{capitaine:captain.name,mutins:mutineersText(foes.length)}),"turn");
  missionLog(allies.length?duelFill(copy.allies,{noms:allies.map(a=>a.name).join(", ")}):duelFill(copy.alone),"info");
  selectNextMissionPlayer();
  return true;
}
// La fin du combat : nous gagnons, le verdict de chaque mutin ; sinon le bilan tout de suite (la partie est perdue).
function finishMissionMutiny(){
  const m=game.mission,copy=mutinyFightCopy(),captain=m.players.find(u=>u.character.id===m.mutiny.captainId);
  if(m.winner==="player"){
    for(const u of m.enemies.filter(x=>x.offMap)) missionLog(MercenairesRecruitDialogue.fillFor(u.character,copy.fled),"info");
    missionLog(duelFill(copy.won,{capitaine:captain.character.name},duelFemale(captain.character)),"turn");
    m.mutiny.queue=m.enemies.filter(u=>!u.summon).map(u=>u.character.id);
    m.mutiny.pending=true;
    if(typeof renderMission==="function") renderMission();
    openMutinyVerdict();
    return;
  }
  missionLog(duelFill(copy.lost,{capitaine:captain.character.name},duelFemale(captain.character)),"bad");
  resolveMissionMutiny();
}
// Le verdict, un mutin après l'autre (la fenêtre du duel).
function openMutinyVerdict(){
  const m=game.mission,id=m?.mutiny?.queue?.[0],dialog=$("duel-verdict-dialog");
  if(!m?.mutiny?.pending||id==null||!dialog) return;
  const foe=m.enemies.find(u=>u.character.id===id)?.character,copy=duelCopy(),female=duelFemale(foe);
  const face=$("duel-verdict-portrait");
  if(face) face.innerHTML=typeof renderAvatar==="function"?renderAvatar(foe,{variant:"detail",kind:"full"}):"";
  if($("duel-verdict-title")) $("duel-verdict-title").textContent=copy.verdict_title||"";
  if($("duel-verdict-line")) $("duel-verdict-line").textContent=duelFill(copy.verdict_line,{nom:foe?.name||""},female);
  for(const button of dialog.querySelectorAll?.("[data-duel-verdict]")||[]) button.textContent=(button.dataset.duelVerdict==="kill"?copy.kill:copy.spare)||button.textContent;
  if(typeof dialog.showModal==="function"&&!dialog.open) dialog.showModal();
}
function chooseMutinyVerdict(killed){
  const m=game.mission,d=m?.mutiny;
  if(!d?.pending||!d.queue.length) return;
  $("duel-verdict-dialog")?.close?.();
  const id=d.queue.shift(),foe=m.enemies.find(u=>u.character.id===id)?.character,copy=duelCopy();
  d.verdicts[id]=Boolean(killed);
  if(foe) missionLog(MercenairesRecruitDialogue.fillFor(foe,killed?copy.killed:copy.spared),killed?"death":"gear");
  if(d.queue.length){ openMutinyVerdict(); return; }
  d.pending=false;
  resolveMissionMutiny();
}
// Le bilan : la fin de combat de tous (mise à mort, ou jet de blessure de l'épargné ; la chaîne habituelle pour le capitaine
// et ses alliés), appliquée à la compagnie (campaign.js, applyMutinyFight : les bonus du défi par mutin, ou la partie perdue).
function resolveMissionMutiny(){
  const m=game.mission,d=m?.mutiny;
  if(!d||d.resolved) return null;
  d.resolved=true;d.pending=false;
  const won=m.winner==="player",copy=mutinyFightCopy(),captain=m.players.find(u=>u.character.id===d.captainId);
  const units=[...m.players,...m.enemies].filter(u=>!u.summon&&!u.character?.mount);
  for(const u of units) if(Number(u.damageTaken)>0) MercenairesProgression.recordDamageTaken(u,u.damageTaken);
  const part=(u,extra={})=>missionEndUnit(m,u,{offMap:false,...extra});
  const cause={kind:"mutiny",by:{name:captain.character.name,proper:true}};
  const parts=[
    ...m.players.filter(u=>!u.summon&&!u.character?.mount).map(u=>part(u,u.character.id===d.captainId?{isCaptain:true}:{offMap:Boolean(u.offMap)})),
    ...m.enemies.filter(u=>!u.summon&&!u.character?.mount).map(u=>part(u,won?d.verdicts[u.character.id]?{killed:true,cause}:{spared:true}:{}))
  ];
  m.aftermath=m.endRules.resolveMissionEnd(parts,{});
  for(const r of m.aftermath.results) missionLog(r.name+" — "+missionAftermathText(r),r.dead?"death":r.wounded?"bad":"info");
  if(!game.campaign||typeof campaignRules!=="function"){ if(typeof renderMission==="function") renderMission(); return null; }
  const report=m.companyReport=campaignRules().applyMutinyFight(game.campaign,{won,verdicts:d.verdicts,aftermath:m.aftermath,allies:d.allies});
  if(report?.mutiny?.won&&!report.gameOver){
    if(typeof CampJournal!=="undefined") CampJournal.answer("mutiny","Mutinerie réprimée");
    const fx=report.mutiny.effects,C=campaignRules().duelRules.constants,dcopy=duelCopy();
    if(fx.length) missionLog(duelFill(copy.xp,{capitaine:captain.character.name,intimidation:C.intimidationXp*fx.length,charisme:C.charismaXp*fx.length,mutins:mutineersText(fx.length)}),"gear");
    for(const e of fx) if(e.spared) missionLog(MercenairesRecruitDialogue.fillFor(e.mercenary,dcopy.affinity_spared,{n:e.spared}),"gear");
  }
  for(const {mercenary,changes} of report?.progression||[])
    for(const c of visibleProgressionChanges(changes)) missionLog(mercenary.name+" : "+c.name+" "+c.shownBefore+" → "+c.shownAfter+".",c.shownAfter>c.shownBefore?"gear":"bad");
  if(report?.gameOver){
    missionLog(duelFill(copy.game_over),"death");
    if(typeof deleteSavedGame==="function") deleteSavedGame();
  }else if(typeof saveGame==="function") saveGame();
  if(typeof renderMission==="function") renderMission();
  return report;
}

// ---- L'usurier : ses voleurs (Idan, 2026-11-11 ; règles : game-core/usurer.js, campaign.js applyUsurerFight ; écran :
// usurer-ui.js) ----
// « une armée du camp des voleurs (5xPC du capitaine) qui vient rendre une visite. Le capitaine joue en premier. Il est seul.
// A la fin de son tour, le combat s'arrête » : l'avertissement (kind « warning ») ne compte pas (ni XP, ni morts, ni
// blessures : « 6) Non ») ; leur retour (kind « final ») est un vrai combat, seul (« seul et dès son retour ») : gagné, l'XP
// du capitaine et l'équipement des voleurs tombés, plus de dette ; perdu, la partie est finie. Le camp des voleurs du
// contrat (one-shot-missions.json), son budget imposé ; la carte des contrats.
function usurerFightCopy(kind){ return game.referenceData?.usurerDialogue?.[kind]||{}; }
function usurerArmy(){
  const c=game.campaign,rules=campaignRules(),mr=missionRules();
  const def=mr.definition("cleanup"),camp=mr.campsOf(def).find(x=>x.faction==="Voleurs")||null;
  const rolled=mr.rollCamp(def,camp,{level:rules.companyRenownLevel(c),budget:rules.usurerRules.armyBudget(c)});
  return {id:"usurer-"+c.day,code:"cleanup",camp:rolled,faction:rolled.faction,fields:{}};
}
function startUsurerFight(kind){
  const c=game.campaign;
  if(!c||typeof campaignRules!=="function") return false;
  const rules=campaignRules();
  if(rules.usurerRules?.pending(c)?.kind!==kind||(kind!=="warning"&&kind!=="final")) return false;
  const captain=c.company.roster.find(m=>m.id===c.company.captainId);
  if(!captain) return false;
  setMissionMapSize(missionRules().mapSize({code:"cleanup"}));
  const offer=usurerArmy();
  const used=new Set(),enemyChars=missionRules().buildEnemies(offer,(arch,who)=>missionEnemyBase(arch,used,who));
  const engine=MercenairesCombat.createCombatEngine(game.referenceData,{onAttack:onMissionAttack,gridMap:missionGridMap,combatTurn:missionCombatTurn});
  const endRules=MercenairesMissionEnd.createMissionEndRules({reference:game.referenceData});
  const progression=MercenairesProgression.createProgressionRules({reference:game.referenceData});
  const me=makeMissionUnit(captain,"player",0,{noMount:true});
  const col=Math.floor(MISSION_MAP.cols/3);
  Object.assign(me,missionAxial(col,Math.floor(MISSION_MAP.rows/2)));
  const enemies=placeMutinyLine(enemyChars.map(ch=>makeMissionUnit(ch,"enemy",0)),col+6,1);
  game.mission={
    engine,endRules,progression,players:[me],enemies,playerOrder:[me],enemyOrder:sortMissionInitiative(enemies,engine),
    activeUnit:null,phase:"player",turn:1,mode:null,log:[],over:false,winner:null,aftermath:null,usurer:{kind}
  };
  const m=game.mission;
  m.decor=generateMissionDecor().filter(d=>![me,...enemies].some(u=>engine.axialDistance(u,d)<=1));
  m.awareness={player:{alert:true,lastKnown:{q:enemies[0]?.q??me.q,r:enemies[0]?.r??me.r},objective:null},enemy:{alert:true,lastKnown:{q:me.q,r:me.r},objective:null}};
  $("game-panel")?.classList?.add("hidden");
  $("mission-panel")?.classList?.remove("hidden");
  missionLog(duelFill(usurerFightCopy(kind).start,{nombre:enemies.length,capitaine:captain.name}),"turn");
  selectNextMissionPlayer();
  return true;
}
// L'avertissement : le tour du capitaine fini, ils s'arrêtent ; rien ne compte ; ils reviendront.
function endUsurerWarning(){
  const m=game.mission;
  if(!m?.usurer||m.usurer.resolved) return;
  Object.assign(m,{over:true,winner:null,activeUnit:null,mode:null});
  m.usurer.resolved=true;
  const text=usurerFightCopy("warning").end;
  missionLog(text,"bad");
  if(game.campaign&&typeof campaignRules==="function"){
    campaignRules().usurerRules.warned(game.campaign);
    if(typeof CampJournal!=="undefined") CampJournal.answer("usurer",game.referenceData?.usurerDialogue?.log?.warned);
    if(typeof tavernLog==="function") tavernLog(game.referenceData?.usurerDialogue?.log?.warned,"bad");
    if(typeof saveGame==="function") saveGame();
  }
  if(typeof renderMission==="function") renderMission();
  if(typeof showUsurerNote==="function") showUsurerNote(text);
}
// Le retour des voleurs : la fin de combat du capitaine, l'équipement des voleurs tombés, ou la partie perdue.
function finishUsurerFight(){
  const m=game.mission,copy=usurerFightCopy("final");
  if(!m?.usurer||m.usurer.resolved) return null;
  m.usurer.resolved=true;
  const me=m.players[0],won=m.winner==="player",name=me.character.name;
  if(Number(me.damageTaken)>0) MercenairesProgression.recordDamageTaken(me,me.damageTaken);
  m.aftermath=m.endRules.resolveMissionEnd([missionEndUnit(m,me,{isCaptain:true})],{});
  missionLog(duelFill(won?copy.won:copy.lost,{capitaine:name}),won?"turn":"bad");
  for(const r of m.aftermath.results) missionLog(r.name+" — "+missionAftermathText(r),r.dead?"death":r.wounded?"bad":"info");
  if(!game.campaign||typeof campaignRules!=="function"){ if(typeof renderMission==="function") renderMission(); return null; }
  const dead=m.enemies.filter(u=>!u.alive&&!u.offMap&&!u.summon&&!u.character?.mount).map(u=>u.character);
  const loot=won?missionRules().lootFrom(dead,(type,nm,tier)=>game.generator?.createItemByName(type,nm,tier)):[];
  const report=m.companyReport=campaignRules().applyUsurerFight(game.campaign,{won,aftermath:m.aftermath,loot});
  if(report?.usurer?.won){
    if(typeof CampJournal!=="undefined") CampJournal.answer("usurer",copy.usurer);
    if(loot.length) missionLog(loot.length+" objet"+(loot.length>1?"s":"")+" des voleurs à l’Intendance.","gear");
    missionLog(copy.usurer,"gear");
    if(typeof tavernLog==="function") tavernLog(copy.usurer,"gear");
  }
  for(const {mercenary,changes} of report?.progression||[])
    for(const c of visibleProgressionChanges(changes)) missionLog(mercenary.name+" : "+c.name+" "+c.shownBefore+" → "+c.shownAfter+".",c.shownAfter>c.shownBefore?"gear":"bad");
  if(report?.gameOver){
    missionLog(copy.game_over,"death");
    if(typeof deleteSavedGame==="function") deleteSavedGame();
  }else if(typeof saveGame==="function") saveGame();
  if(typeof renderMission==="function") renderMission();
  return report;
}

// ---- La Cave (Idan, 2026-11-10 ; règles : game-core/cellar.js ; écran : cellar-ui.js) ----
// Deux mercenaires règlent leur désaccord dans la cave de la taverne, armes à la main, jusqu'à ce que l'un tombe (fuir, c'est
// perdre). Personne ne commande : chacun se bat seul (l'IA des ennemis), au rythme de l'IA ; on regarde. Le premier tiré à
// gauche (camp « player »), son adversaire à droite (« enemy ») ; ni aura de capitaine ni de lieutenant. Une petite cave,
// quelques tonneaux. Les cotes : la même bagarre jouée en coulisses sur des copies des deux fiches.
const CELLAR_DECOR="tonneaux";
const CELLAR_MAX_TURNS=60;
function cellarRulesOf(){ return game.campaign&&typeof campaignRules==="function"?campaignRules().cellarRules||null:null; }
function cellarCopy(){ return game.referenceData?.cellarDialogue||{}; }
function cellarQuarrel(t){ const list=cellarCopy().quarrels||[]; return list[t?.quarrel]??list[0]??""; }
function cellarOddsText(x){ return (Math.round((Number(x)||0)*100)/100).toFixed(2).replace(".",","); }
// Les tonneaux : quelques tas contre les murs et dans les coins, loin des deux combattants.
function generateCellarDecor(engine,units){
  const far=c=>units.every(u=>engine.hexDistance(u,c)>2);
  const edge=c=>{ const col=missionColumn(c.q,c.r); return col<=1||col>=MISSION_MAP.cols-2||c.r<=1||c.r>=MISSION_MAP.rows-2; };
  const cells=missionCells().filter(c=>far(c)&&edge(c));
  const decor=[],taken=new Set(),groups=3+Math.floor(Math.random()*3);
  for(let i=0;i<groups&&cells.length;i++){
    let cell=cells[Math.floor(Math.random()*cells.length)];
    for(let n=0,size=1+Math.floor(Math.random()*3);n<size&&cell;n++){
      const key=missionKey(cell.q,cell.r);
      // Grille carrée : les tonneaux dessinent une arête (un muret, doc 04 étape 4), sur un côté de la case.
      if(!taken.has(key)){
        taken.add(key);
        const side=[0,1,2,3].find(i=>{ const d=HEX_DIRS[(i+n)%4]; return validMissionHex(cell.q+d.q,cell.r+d.r); });
        decor.push({q:cell.q,r:cell.r,side:side==null?0:(side+n)%4,code:CELLAR_DECOR});
      }
      const next=missionNeighbors(cell).filter(c=>far(c)&&edge(c)&&!taken.has(missionKey(c.q,c.r)));
      cell=next[Math.floor(Math.random()*next.length)];
    }
  }
  return decor;
}
// La bagarre : a à gauche, b à droite, au centre de la cave, à cellar.start.distance cases l'un de l'autre.
function buildCellarMission(a,b,{simulation=false}={}){
  const C=cellarRulesOf()?.constants||{cols:9,rows:9,distance:2};
  setMissionMapSize({cols:C.cols,rows:C.rows});
  const engine=MercenairesCombat.createCombatEngine(game.referenceData,{onAttack:onMissionAttack,gridMap:missionGridMap,combatTurn:missionCombatTurn});
  const left=makeMissionUnit(a,"player",0,{noMount:true}),right=makeMissionUnit(b,"enemy",0,{noMount:true});
  for(const u of [left,right]) Object.assign(u,{isCaptain:false,isLieutenant:false});
  const row=Math.floor(MISSION_MAP.rows/2),col=Math.floor((MISSION_MAP.cols-C.distance)/2);
  Object.assign(left,missionAxial(col,row));
  Object.assign(right,missionAxial(col+C.distance,row));
  return {engine,endRules:MercenairesMissionEnd.createMissionEndRules({reference:game.referenceData}),
    progression:MercenairesProgression.createProgressionRules({reference:game.referenceData}),
    players:[left],enemies:[right],playerOrder:[left],enemyOrder:[right],
    activeUnit:null,phase:"player",turn:1,mode:null,log:[],over:false,winner:null,aftermath:null,
    decor:generateCellarDecor(engine,[left,right]),
    // Chacun sait où est l'autre.
    awareness:{player:{alert:true,lastKnown:{q:right.q,r:right.r},objective:null},enemy:{alert:true,lastKnown:{q:left.q,r:left.r},objective:null}},
    cellar:{simulation,ids:[a.id,b.id]}};
}
// En coulisses : la bagarre jouée d'un trait, sans rien afficher, sur des copies (rien ne change pour de vrai). Rend la
// mission terminée ; game.mission et la carte reviennent comme avant.
function playCellarInBackstage(a,b){
  const saved={mission:game.mission,cols:MISSION_MAP.cols,rows:MISSION_MAP.rows};
  const copy=x=>JSON.parse(JSON.stringify(x));
  try{
    const m=buildCellarMission(copy(a),copy(b),{simulation:true});
    game.mission=m;
    m.autoRunning=true;
    selectNextMissionPlayer();
    return m;
  }finally{
    game.mission=saved.mission;
    setMissionMapSize({cols:saved.cols,rows:saved.rows});
  }
}
// Les cotes : n bagarres en coulisses ; wins, celles gagnées par a.
function simulateCellarOdds(a,b,n){
  let wins=0;
  for(let i=0;i<n;i++) if(playCellarInBackstage(a,b).winner==="player") wins+=1;
  return {wins,n};
}
// Trop long : le tavernier les sépare, le plus frais (PV restants) gagne.
function endCellarByTime(){
  const m=game.mission,left=m.players[0],right=m.enemies[0];
  const fresh=u=>u.alive&&!u.offMap?u.hp/Math.max(1,u.pvMax):-Infinity;
  Object.assign(m,{over:true,winner:fresh(left)>=fresh(right)?"player":"enemy",activeUnit:null,mode:null});
  m.cellar.timeout=true;
  finishMissionCellar();
}
// La bagarre sous nos yeux : la mise est déjà posée (cellar.js, placeBet), ou on regarde sans parier.
function startCellarFight(){
  const rules=cellarRulesOf(),c=game.campaign,go=rules?.ready(c);
  if(!go?.ok) return false;
  const [a,b]=go.fighters,t=rules.tonight(c),copy=cellarCopy();
  game.mission=buildCellarMission(a,b);
  $("game-panel")?.classList?.add("hidden");
  $("mission-panel")?.classList?.remove("hidden");
  missionLog(duelFill(copy.start,{a:a.name,b:b.name,raison:cellarQuarrel(t)}),"turn");
  const bet=t.bet,on=bet?[a,b].find(m=>m.id===bet.on):null;
  missionLog(bet?duelFill(copy.bet_placed,{mise:fmt(bet.stake),nom:on?.name||"",cote:cellarOddsText(bet.odds)}):String(copy.no_bet||""),"gear");
  logMissionFatigue(missionUnits());
  selectNextMissionPlayer();
  return true;
}
// La fin de la bagarre : qui a gagné, puis le bilan.
function finishMissionCellar(){
  const m=game.mission;
  if(m.cellar.simulation) return;
  const left=m.players[0],right=m.enemies[0],copy=cellarCopy();
  const [winner,loser]=m.winner==="player"?[left,right]:[right,left];
  const names={gagnant:winner.character.name,perdant:loser.character.name};
  if(m.cellar.timeout) missionLog(duelFill(copy.timeout,{...names,n:CELLAR_MAX_TURNS}),"turn");
  else if(loser.offMap) missionLog(duelFill(copy.fled,names),"turn");
  else missionLog(duelFill(copy.won,names),"turn");
  resolveMissionCellar(winner,loser);
}
// La fin de combat : le perdant fait un jet de blessure (sinon il est fatigué, sans jet de mort) ; le gagnant n'est ni
// blessé ni fatigué. Les deux gardent l'XP de leur combat.
function cellarAftermath(m,winner,loser){
  for(const u of [winner,loser]) if(Number(u.damageTaken)>0) MercenairesProgression.recordDamageTaken(u,u.damageTaken);
  const lost=m.endRules.resolveMissionEnd([missionEndUnit(m,loser,{spared:true})],{});
  const won={id:winner.character.id,name:winner.character.name,hp:winner.hp,pvMax:winner.pvMax,damageTaken:winner.damageTaken,
    dead:false,wounded:false,fatigueDays:0,outcome:"standing",progress:winner.progress||null};
  return {...lost,results:[won,...lost.results]};
}
// Le bilan appliqué à la compagnie (campaign.js, applyCellarFight) : le pari, l'XP, l'historique ; puis la sauvegarde.
function resolveMissionCellar(winner,loser){
  const m=game.mission;
  if(!m?.cellar||m.cellar.resolved) return null;
  m.cellar.resolved=true;
  const copy=cellarCopy();
  m.aftermath=cellarAftermath(m,winner,loser);
  const fallen=m.aftermath.results.find(r=>r.id===loser.character.id);
  if(fallen) missionLog(loser.character.name+" — "+missionAftermathText(fallen),fallen.wounded?"bad":"info");
  if(!game.campaign||typeof campaignRules!=="function"){ renderMission(); return null; }
  const report=m.companyReport=campaignRules().applyCellarFight(game.campaign,{winnerId:winner.character.id,aftermath:m.aftermath,
    fled:Boolean(loser.offMap)});
  const fight=report?.cellar;
  if(fight){
    missionLog(duelFill(copy.xp,{gagnant:winner.character.name,xp:fight.xp.intimidation}),"gear");
    const bet=fight.bet,on=bet?[winner,loser].find(u=>u.character.id===bet.on)?.character.name||"":"";
    if(bet) missionLog(duelFill(bet.won?copy.bet_won:copy.bet_lost,{mise:fmt(bet.stake),gain:fmt(bet.payout),nom:on}),bet.won?"gear":"bad");
  }
  for(const {mercenary,changes} of report?.progression||[])
    for(const c of visibleProgressionChanges(changes)) missionLog(mercenary.name+" : "+c.name+" "+c.shownBefore+" → "+c.shownAfter+".",c.shownAfter>c.shownBefore?"gear":"bad");
  if(typeof saveGame==="function") saveGame();
  renderMission();
  return report;
}
// La bagarre que personne n'a regardée (on a quitté la cave sans la lancer) : elle a lieu quand même, avant le lendemain
// (« En tant que Capitaine, on peut décider de les arrêter ? Non »), jouée en coulisses, sans pari.
function resolveUnwatchedCellarFight(){
  const rules=cellarRulesOf(),c=game.campaign,go=rules?.ready(c);
  if(!go?.ok) return null;
  const [a,b]=go.fighters,t=rules.tonight(c);
  const m=playCellarInBackstage(a,b);
  const left=m.players[0],right=m.enemies[0];
  const [winner,loser]=m.winner==="player"?[left,right]:[right,left];
  const report=campaignRules().applyCellarFight(c,{winnerId:winner.character.id,aftermath:cellarAftermath(m,winner,loser),fled:Boolean(loser.offMap)});
  if(report&&typeof tavernLog==="function")
    tavernLog(duelFill(cellarCopy().unwatched,{gagnant:winner.character.name,perdant:loser.character.name,raison:cellarQuarrel(t)}),"turn");
  return report;
}

// La relance (persuasion-ui.js) avec l'issue du duel : gagné, il cède ; perdu, le refus tient.
function settleDuelRequest(d,won,foe){
  const handler=typeof PERSUASION_HANDLERS!=="undefined"?PERSUASION_HANDLERS[d.request.kind]:null;
  if(!handler) return;
  handler(won?"challenge_won":"challenge_lost",d.request.data);
  const copy=duelCopy(),captain=game.campaign.company.roster.find(x=>x.id===d.captainId);
  missionLog(MercenairesRecruitDialogue.fillFor(foe,won?copy.request_won:copy.request_lost,{capitaine:captain?.name||""}),won?"gear":"bad");
  d.requestSettled=won?"won":"lost";
}
// Le déserteur (desertion.js, duelOutcome) : mis à mort, il n'est plus là ; épargné, il reste ; vainqueur, il part avec son
// sac.
function settleDuelDesertion(d,won,foe){
  const rules=campaignRules().desertionRules;
  const out=rules?.duelOutcome(game.campaign,d.mercenaryId,{won});
  if(!out?.ok) return;
  const log=game.referenceData?.desertionDialogue?.log||{};
  const line=out.outcome==="killed"?log.duel:out.outcome==="stayed"?log.stayed:log.duel_lost;
  const text=MercenairesRecruitDialogue.fillFor(foe,line);
  if(typeof CampJournal!=="undefined") CampJournal.answer("desertion:"+d.mercenaryId,text);
  missionLog(text,out.outcome==="stayed"?"gear":"bad");
  if(typeof tavernLog==="function") tavernLog(text,out.outcome==="stayed"?"info":"bad");
  if(typeof saveGame==="function") saveGame();
}

function missionTerrain(){
  if(typeof MercenairesMissionTerrain==="undefined") return null;
  return game.missionTerrain||(game.missionTerrain=MercenairesMissionTerrain.createMissionTerrain({reference:game.referenceData}));
}
// Déploiement : votre escouade en colonnes sur le bord gauche, du centre vers les bords ; le camp ennemi au centre de la
// carte, le chef au milieu.
function placeMissionArmy(units,team){
  const {cols,rows}=MISSION_MAP,mid=Math.floor(rows/2);
  const order=[...Array(rows).keys()].sort((a,b)=>Math.abs(a-mid)-Math.abs(b-mid)||a-b);
  const put=(u,col,row)=>{ const cell=missionAxial(col,row); u.q=cell.q; u.r=cell.r; };
  if(team==="player"){
    units.forEach((u,i)=>put(u,1+Math.floor(i/rows),order[i%rows]));
    return fitMissionLarge(units);
  }
  // Le camp au centre de la carte (Idan, 2026-11-09 : « on peut agrandir la carte et centrer le camp, comme les chasses ») :
  // le chef au milieu, les autres autour de lui, au plus près d'abord.
  const chief=units[units.length-1],others=units.slice(0,-1);
  put(chief,Math.floor(cols/2),mid);
  const away=c=>Math.abs(c.q-chief.q)+Math.abs(c.r-chief.r);
  const ring=missionCells().filter(c=>away(c)>0).map((c,i)=>({c,i,d:away(c)})).sort((a,b)=>a.d-b.d||a.i-b.i);
  others.forEach((u,i)=>{ u.q=ring[i].c.q; u.r=ring[i].c.r; });
  return fitMissionLarge(units);
}

function selectNextMissionPlayer(){
  const m=game.mission;
  if(!m||m.over) return;
  if(m.cellar&&m.turn>CELLAR_MAX_TURNS){ endCellarByTime(); return; }
  for(;;){
    const next=m.playerOrder.find(u=>u.alive&&!u.acted);
    if(!next){ runMissionEnemyTurn(); return; }
    // Création de double (Illusion) : le double n'agit pas.
    if(next.decoy){ next.acted=true; continue; }
    resetMissionActivation(next);
    // Mort du poison au début de son activation.
    if(!next.alive){ next.acted=true; if(m.over){ renderMission(); return; } continue; }
    // Paralysie (Foudre) : il perd cette activation.
    if(missionParalyzedSkip(next)){ next.acted=true; continue; }
    m.progression.recordActivation(next);
    if(missionInContact(next)) MercenairesProgression.recordContactTurn(next);
    // Frénésie (Illusion) : il joue seul cette activation.
    if(next.frenzy){
      m.actingUnit=next;
      try{ frenzyMissionActivation(next); }finally{ m.actingUnit=null; }
      next.acted=true;
      if(m.over){ renderMission(); return; }
      continue;
    }
    if(next.fleeing&&resolveMissionFleeingActivation(next)){
      next.acted=true;
      if(m.over){ renderMission(); return; }
      continue;
    }
    // La Cave : personne ne commande ; il se bat seul (l'IA), puis la pause de l'IA ennemie.
    if(m.cellar){
      Object.assign(m,{phase:"player",activeUnit:next,mode:null,pacedUnit:next});
      enemyMissionAct(next,{reset:false});
      next.acted=true;
      m.activeUnit=null;
      if(m.over){ m.pacedUnit=null; renderMission(); return; }
      if(!missionPaced()){ m.pacedUnit=null; continue; }
      const wait=missionFxEstimate(m.fx)+(game.missionFast?MISSION_PACE.fastPause:MISSION_PACE.pause);
      renderMission();
      m.enemyTimer=setTimeout(()=>{ if(game.mission!==m||m.over) return; m.pacedUnit=null; selectNextMissionPlayer(); },wait);
      return;
    }
    m.phase="player";
    m.activeUnit=next;
    // Déplacer, choisi d'office (Idan, 2026-11-14 : « Par défaut, le bouton est cliqué quand on commence un tour »).
    m.mode=missionCanMove(next)?"move":null;
    m.aimMount=false;
    missionLog("Activation de "+next.character.name+".","turn");
    renderMission();
    return;
  }
}

function endMissionActivation(){
  const u=missionActiveUnit();
  if(!u||game.mission.phase!=="player"||game.mission.over) return;
  u.acted=true;
  game.mission.activeUnit=null;
  game.mission.mode=null;
  selectNextMissionPlayer();
}
// Le cheval monté a son attaque (Idan, 2026-11-07 : « oui, il a une attaque. La seule chose, c'est le déplacement commun » ;
// « faut pas que l'animal joue après. Ils jouent en même temps, on rajoute des boutons.. l'attaque principale de l'animal qui
// compte pas pour le mercenaire ») : pendant l'activation de son cavalier, le cheval a sa propre action principale et sa
// propre action rapide (bouton « Attaque de la monture », ses sorts dans la barre de sorts) ; le déplacement est celui du
// couple. Ses effets (poison…) se comptent avec ceux de son cavalier.
function prepareMissionMount(rider){
  const horse=game.mission?.engine.mountOf?.(rider);
  if(horse) Object.assign(horse,{movementRemaining:0,attackAvailable:true,quickAvailable:true,sentinel:null,secondMove:false});
  return horse;
}
// L'IA (ennemis, combat automatique) : après son cavalier, sur place, un sort (character.aiSpells), sinon son attaque contre
// un ennemi à son contact.
function mountMissionActivation(horse){
  const m=game.mission;
  if(!horse?.alive||m.over) return;
  missionAiSpell(horse);
  if(!horse.alive||m.over||horse.attackAvailable===false) return;
  const near=nearestMissionTarget(horse);
  const foe=near&&missionUsableHands(horse,near).length?near
    :missionOpponents(horse).find(o=>o.alive&&!o.offMap&&missionUsableHands(horse,o).length);
  if(foe) performMissionAttack(horse,foe,"melee",m.engine.axialDistance(horse,foe));
}


// « Viser le cheval » (Idan, 2026-11-07) : au corps à corps et en charge, le prochain coup va au cheval du cavalier cliqué.
function toggleMissionAimMount(){
  const m=game.mission,u=missionActiveUnit();
  if(!u||m.phase!=="player"||m.over) return;
  m.aimMount=!m.aimMount;
  // Sans mode choisi, contre un cavalier ennemi : l'attaque.
  if(m.aimMount&&!m.mode&&missionOpponents(u).some(o=>!o.offMap&&m.engine.mountOf?.(o))){ setMissionMode(u.attackAvailable?"melee":"mountMelee"); return; }
  renderMission();
}
function setMissionMode(mode,{twoHands=false,caster=null}={}){
  const u=missionActiveUnit();
  if(!u||game.mission.phase!=="player"||game.mission.over) return;
  game.mission.mode=mode;
  game.mission.spellCaster=mode&&caster?caster:null;
  // « Attaquer à deux mains » (Idan, 2026-11-02) : l'attaque de mêlée, l'arme « Au choix » empoignée à deux mains.
  game.mission.twoHands=Boolean(twoHands&&mode==="melee");
  game.mission.spellTarget=null;
  renderMission();
}
// Un bouton de mode : un second clic sur le mode choisi l'annule (Idan, 2026-12-27 : « j'ai cliqué sur attaque à distance
// et je ne peux pas dé-cliquer »). Les sorts ont le même geste (leur lanceur compte aussi).
function toggleMissionMode(mode,opts={}){
  const m=game.mission;
  const same=m?.mode===mode&&Boolean(m.twoHands)===Boolean(opts.twoHands&&mode==="melee");
  setMissionMode(same?null:mode,opts);
}

function checkMissionEnd(){
  if(!game.mission||game.mission.over) return false;
  settleMissionMounts();
  releaseMissionSummons();
  // Un animal qui n'attaque pas ne tient pas le terrain (Idan, 2026-11-09 : « si seuls des papillons qui n'attaquent pas
  // restent debout, le combat est perdu : oui »).
  const fighting=u=>!u.character?.noAttack;
  const p=livingMissionUnits("player").filter(fighting),e=livingMissionUnits("enemy").filter(fighting);
  // La mutinerie : le capitaine à terre ou hors de l'arène, c'est perdu, même si ses alliés tiennent encore.
  const mutiny=game.mission.mutiny;
  const captainDown=Boolean(mutiny)&&!game.mission.players.some(u=>u.character.id===mutiny.captainId&&u.alive&&!u.offMap);
  if(p.length&&e.length&&!captainDown) return false;
  game.mission.over=true;
  game.mission.winner=e.length||captainDown?"enemy":"player";
  game.mission.activeUnit=null;
  game.mission.mode=null;
  // Le Défi du capitaine : sa propre fin (la fenêtre de verdict, puis applyDuel).
  if(game.mission.duel){ finishMissionDuel(); return true; }
  // La Cave : sa propre fin (le bilan de la bagarre, le pari).
  if(game.mission.cellar){ finishMissionCellar(); return true; }
  // La mutinerie : sa propre fin (le verdict de chaque mutin, puis applyMutinyFight ; perdue, la partie est finie).
  if(game.mission.mutiny){ finishMissionMutiny(); return true; }
  // Les voleurs de l'usurier : l'avertissement s'arrête là ; leur retour, sa propre fin.
  if(game.mission.usurer){ if(game.mission.usurer.kind==="warning"){ game.mission.over=false; endUsurerWarning(); } else finishUsurerFight(); return true; }
  missionLog(game.mission.winner==="player"
    ?"VICTOIRE — les ennemis sont hors combat ou en déroute."
    :"DÉFAITE — votre équipe est hors combat.","turn");
  resolveMissionAftermath();
  return true;
}

// Fin de mission V1 (10-mission-time-and-unavailability.md §7) : seule votre équipe passe la chaîne
// mort → blessure → fatigue. Le bilan est appliqué à la compagnie (morts définitives, indisponibilités,
// primes de mission, Game Over si le capitaine meurt), puis la partie est sauvegardée ou effacée.
function resolveMissionAftermath(){
  const m=game.mission;
  const captainId=game.campaign?game.campaign.company.captainId:game.captain?.id;
  // Constitution (Idan, 2026-11-08 : « +2 XP par PV de dégâts encaissés et survécus ») : le cumul de la mission.
  for(const u of m.players) if(Number(u.damageTaken)>0) MercenairesProgression.recordDamageTaken(u,u.damageTaken);
  // Nos montures passent la même chaîne, à part (settleOwnMissionMounts) : elles ne sont pas des membres de la compagnie.
  // En mission, l'aptitude Immortel au complet (missionEndUnit, mission:true).
  const participants=m.players.filter(u=>!u.summon&&!u.character?.mount).map(u=>missionEndUnit(m,u,
    {isCaptain:captainId!=null&&u.character.id===captainId,raised:Boolean(u.raised)},{mission:true}));
  const victory=m.winner==="player";
  // Défaite d'un contrat : l'ennemi tient le terrain, le jet de mort de nos mercenaires à terre est doublé (doc 17 §8).
  const endOptions={deathMultiplier:m.contract?missionRules().deathMultiplier(m.contract,victory):1};
  m.aftermath=m.endRules.resolveMissionEnd(participants,endOptions);
  // L'éclaireur prisonnier (Idan, 2026-11-09 : « S'il est repéré, on le récupère Indemne comme prisonnier si on gagne la
  // mission. Sinon, il est considéré comme mort ») : sur une victoire, il rentre avec l'escouade, sans bilan ; sinon, il est
  // perdu, avec l'animal qui l'accompagnait.
  const prisoner=m.capturedScout;
  if(prisoner&&!victory){
    const isCaptain=captainId!=null&&prisoner.id===captainId;
    m.aftermath.results.push({id:prisoner.id,name:prisoner.name,isCaptain,captured:true,dead:true,wounded:false,death:null,wound:null,
      severity:null,woundDays:null,fatigueDays:null,damageTaken:0});
    if(isCaptain) m.aftermath.captainDead=true;
  }
  missionLog("Fin de mission : bilan de votre équipe.","turn");
  if(prisoner&&victory) missionLog(prisoner.name+", prisonnier de l’ennemi, est libéré indemne : il rentre avec l’escouade.","gear");
  for(const r of m.aftermath.results) missionLog(r.name+" — "+missionAftermathText(r),r.dead?"death":r.wounded?"bad":"info");
  if(!game.campaign) return;
  settleOwnMissionMounts(m,endOptions);
  // L'animal de l'éclaireur perdu le suit (avant son maître : sinon il repartirait à l'enclos).
  const lostAnimals=prisoner&&!victory?prisoner.animals.filter(a=>a.itemId!=null):[];
  if(lostAnimals.length){
    campaignRules().applyMountAftermath(game.campaign,lostAnimals.map(a=>({id:a.itemId,name:a.name,dead:true})),{stars:m.contract?.level||1});
    for(const a of lostAnimals) missionLog(a.name+" — perdu avec son maître, prisonnier de l’ennemi.","death");
  }
  // Expédition : les primes sont versées au retour de l'escouade (doc 17).
  // Multiplicateur d'étoiles (Idan, 2026-11-08) : toute l'XP de la mission selon son niveau.
  const report=m.companyReport=campaignRules().applyMissionAftermath(game.campaign,m.aftermath,{deferBonuses:Boolean(m.expeditionId),stars:m.contract?.level||1});
  if(m.expeditionId!=null&&!report.gameOver&&typeof CampJournal!=="undefined")
    CampJournal.combat(m,victory);
  for(const h of report.heritage||[]) missionLog(h.name+" entre dans la mémoire de la compagnie.","death");
  // Réputation et renommée en étoiles : une ligne seulement quand le niveau change.
  const renownStars=report.renown&&starChange(starRules().company(report.renown.before),starRules().company(report.renown.after));
  if(renownStars) missionLog("Renommée de la compagnie : "+renownStars.text+".",renownStars.up?"gear":"bad");
  if(report.bonusPaid) missionLog("Primes de mission versées : "+report.bonusPaid+" PO ("+report.bonuses.map(b=>b.mercenary.name+" "+(b.bonus-(b.owed||0))).join(", ")+").","gear");
  // Les dettes (Idan, 2026-11-10 ; debts-ui.js) : la part des primes que la caisse n'a pas pu payer.
  if(report.bonusOwed&&typeof bonusDebtLine==="function")
    missionLog(bonusDebtLine(report.bonusOwed,report.bonuses.filter(b=>b.owed>0).map(b=>({name:b.mercenary.name,amount:b.owed}))),"bad");
  for(const {mercenary,changes,reputation} of report.progression||[]){
    for(const c of visibleProgressionChanges(changes)) missionLog(mercenary.name+" : "+c.name+" "+c.shownBefore+" → "+c.shownAfter+".",c.shownAfter>c.shownBefore?"gear":"bad");
    const repStars=reputation&&starChange(starRules().personal(reputation.before),starRules().personal(reputation.after));
    if(repStars) missionLog(mercenary.name+" : réputation "+repStars.text+".",repStars.up?"gear":"bad");
  }
  // Domaine évolutif (Idan, 2026-11-06) : le titre recalculé après l'expérience de la mission (ui.js).
  if(typeof refreshMercenaryDomains==="function")
    refreshMercenaryDomains((report.progression||[]).map(p=>p.mercenary),{log:text=>missionLog(text,"gear")});
  if(m.contract&&!report.gameOver){
    resolveContractOutcome(m,report,victory);
    // Un échec baisse la renommée (completeExpeditionCombat) après le bilan : la note du bilan la suit, et une étoile
    // perdue s'annonce.
    const after=campaignRules().companyRenown(game.campaign).total;
    if(report.renown&&after!==report.renown.after){
      const stars=starChange(starRules().company(report.renown.after),starRules().company(after));
      report.renown.after=after;
      if(stars) missionLog("Renommée de la compagnie : "+stars.text+".",stars.up?"gear":"bad");
    }
  }
  // Mission Test : les montures capturées entrent tout de suite aux Écuries (un contrat les ramène avec l'escouade).
  else if(victory&&!report.gameOver) admitMissionMounts(missionCapturedMounts(m));
  if(report.gameOver){
    missionLog("Le capitaine est mort : la partie est terminée.","death");
    deleteSavedGame();
  }else{
    saveGame();
  }
}

// Capture des montures (Idan, 2026-11-07 ; stables.js) : après une victoire, chaque monture capturable restée KO sur la carte
// passe le test de survie (le jet de mort de nos mercenaires) ; celle qui a fui ou qui est partie avec son cavalier est perdue.
function missionStableRules(){ return game.campaign&&typeof campaignRules==="function"?campaignRules().stableRules||null:null; }
function missionCapturedMounts(m){
  const stable=missionStableRules();
  if(!stable) return [];
  const origin=m.contract?m.contract.place.nom:"Mission Test";
  const captured=[];
  // Un loup de la Cour de sang (Idan, 2026-11-07 : « ceux de la cour de sang ») : son archétype dit l'animal qu'on prend
  // sur son corps KO (enemy-archetypes.json, capture).
  const captureOf=u=>u.character?.mount?.code||(u.character?.archetype&&missionRules()?.archetype(u.character.archetype)?.capture)||null;
  for(const u of m.enemies.filter(x=>captureOf(x)&&!x.alive&&!x.offMap&&!x.summon)){
    const code=captureOf(u);
    if(!stable.capturable(code)) continue;
    const roll=stable.rollSurvival({hp:u.hp,pvMax:u.pvMax,stats:u.character.stats});
    const detail=roll.roll==null?"":" (mort "+missionPercent(roll.pDeath)+", jet "+roll.roll+")";
    if(!roll.survives){ missionLog(u.character.name+" ne se relève pas"+detail+".","death"); continue; }
    captured.push({code,name:stable.sheet(code)?.nom||u.character.role||"Compagnon",origin,detail});
  }
  return captured;
}
// Nos montures (Idan, 2026-11-07 : « La monture peut mourir indépendamment du cavalier ou être blessée en fin de mission. […]
// Globalement, elle a la même fiche qu'un mercenaire. ») : la chaîne de fin de mission de nos mercenaires (mort → blessure →
// fatigue), avec les mêmes options (défaite d'un contrat) ; morte, elle est perdue ; sinon, elle se repose aux Écuries.
function missionOwnMounts(m){
  return [...m.players.filter(u=>u.character?.mount),...m.players.map(u=>u.mount).filter(Boolean)]
    .filter(u=>u.character?.mount?.itemId!=null&&!u.summon);
}
function settleOwnMissionMounts(m,options={}){
  const horses=missionOwnMounts(m);
  if(!horses.length||!game.campaign||typeof campaignRules!=="function") return null;
  const participants=horses.map(u=>missionEndUnit(m,u,{},{id:u.character.mount.itemId,mission:true}));
  const aftermath=m.endRules.resolveMissionEnd(participants,options);
  m.mountAftermath=aftermath;
  for(const r of aftermath.results) missionLog(r.name+" — "+missionAftermathText(r)+(r.dead?" : le compagnon est perdu.":""),r.dead?"death":r.wounded?"bad":"info");
  // Rentrer vivant avec elle (Idan, 2026-11-07 : « 50 XP oui ») : lui et l'animal avec lequel il est parti, tous deux
  // vivants après la chaîne de fin de mission : Compagnon animal et la famille de l'animal (Équidés, Canidés).
  const back=Number(m.progression?.constants?.mountReturn)||0;
  aftermath.results.forEach((r,i)=>{
    const master=horses[i].master?.character,mine=master&&(m.aftermath?.results||[]).find(x=>x.id===master.id);
    if(!back||r.dead||!mine||mine.dead||!m.progression?.apply) return;
    const family=horses[i].character.mountSkill||"Compagnon animal",xp={[family]:back,"Compagnon animal":back};
    const changes=m.progression.apply(master,{skills:{animal:xp}});
    m.mountReturns=[...(m.mountReturns||[]),{id:master.id,family,xp:back}];
    for(const c of (typeof visibleProgressionChanges==="function"?visibleProgressionChanges(changes):[]))
      missionLog(master.name+" : "+c.name+" "+c.shownBefore+" → "+c.shownAfter+".",c.shownAfter>c.shownBefore?"gear":"bad");
  });
  // Son mana à la fin du combat (gardé jusqu'au prochain), son XP (sa fiche progresse comme celle d'un mercenaire).
  const results=aftermath.results.map((r,i)=>({...r,mana:horses[i].character.mana}));
  const report=campaignRules().applyMountAftermath(game.campaign,results,{stars:m.contract?.level||1});
  for(const {mount,changes} of report?.progression||[]){
    const name=horses.find(u=>String(u.character.mount.itemId)===String(mount.id))?.character.name||mount.name;
    for(const c of (typeof visibleProgressionChanges==="function"?visibleProgressionChanges(changes):[]))
      missionLog(name+" : "+c.name+" "+c.shownBefore+" → "+c.shownAfter+".",c.shownAfter>c.shownBefore?"gear":"bad");
  }
  return report;
}
function admitMissionMounts(captured){
  const stable=missionStableRules();
  if(!stable||!captured.length) return;
  for(const c of captured){
    const {kept}=stable.admit(game.campaign,[c]);
    // Son logement : les Écuries, le Chenil pour un loup.
    const house=stable.houseOf(c.code),words=stable.houseWords(house);
    if(kept.length) missionLog(c.name+" capturé"+c.detail+" : il rejoint "+words.the+" ("+stable.mountsIn(game.campaign,house).length+" / "+stable.places(game.campaign,house)+").","gear");
    else missionLog(c.name+" capturé"+c.detail+", mais pas de place "+words.at+" : il est relâché.","bad");
  }
}

// Contrat (doc 17 §8) : victoire, la récompense, le coffre et l'équipement des morts des deux camps ; défaite, rien et la
// renommée baisse. Les survivants rentrent en autant de jours qu'à l'aller (le trajet compte comme du repos, doc 10 §9) ;
// l'or, les objets et les primes arrivent avec eux.
function resolveContractOutcome(m,report,victory){
  const offer=m.contract,rules=missionRules(),company=game.campaign.company;
  const captain=company.roster.find(x=>x.id===company.captainId);
  // Coffre (doc 17 §16) : objets par tier, famille tirée au hasard, et manuels de sorts.
  const plan=victory&&captain?rules.chestPlan(offer):{tiers:[],manuals:[]};
  const chestItems=[...plan.tiers.map(tier=>game.generator.createChestItem(captain,tier)),
    ...plan.manuals.map(code=>game.generator.createItemByName("manual",code))].filter(Boolean);
  const deadEnemies=m.enemies.filter(u=>!u.alive&&!u.offMap&&!u.summon&&!u.character?.mount).map(u=>u.character);
  const mounts=victory?missionCapturedMounts(m):[];
  const result=m.contractResult=rules.outcome(offer,{victory,deadEnemies,deadMercenaries:report.deaths,chestItems,
    makeItem:(type,name,tier)=>game.generator.createItemByName(type,name,tier)});
  result.mounts=mounts;
  const stable=missionStableRules();
  for(const c of mounts){
    const at=stable?stable.houseWords(stable.houseOf(c.code)).at:"aux Écuries";
    const text=c.name+" capturé"+c.detail+" : il rentre avec l’escouade, s’il reste une place "+at+".";
    missionLog(text,"gear"); tavernLog(text,"gear");
  }
  const back=campaignRules().completeExpeditionCombat(game.campaign,m.expeditionId,{result,bonuses:report.bonusesDue});
  m.contractReturn=back?.expedition?{days:offer.distance,bonuses:report.bonusesDue.reduce((sum,b)=>sum+b.bonus,0)}:null;
  for(const line of contractResultLines(result,m.contractReturn)){ missionLog(line.text,line.kind); tavernLog(line.text,line.kind); }
}
function contractResultLines(result,trip=null){
  const home=trip?{text:"Retour au camp dans "+trip.days+" jour"+(trip.days>1?"s":"")+(trip.bonuses?" ; primes dues à l’arrivée : "+fmt(trip.bonuses)+" PO.":"."),kind:"turn"}:null;
  if(!result.victory) return [{text:"Contrat échoué : rien n’est payé et la renommée de la compagnie baisse ("+result.renown+").",kind:"bad"},home].filter(Boolean);
  // Une chasse (Idan, 2026-11-07) : la récompense seule (ni coffre ni butin), et l'équipement de nos morts s'il y en a.
  if(result.hunt){
    const lines=[{text:"Contrat rempli : "+fmt(result.reward)+" PO de récompense.",kind:"gear"}];
    if(result.loot.length) lines.push({text:"Équipement de nos morts : "+result.loot.length+" objet"+(result.loot.length>1?"s":"")+", rapporté"+(result.loot.length>1?"s":"")+" à l’Intendance par l’escouade.",kind:"gear"});
    if(home) lines.push(home);
    return lines;
  }
  const lines=[{text:"Contrat rempli : "+fmt(result.reward)+" PO de récompense et "+fmt(result.chestGold)+" PO dans le coffre.",kind:"gear"}];
  if(result.chestItems.length) lines.push({text:"Dans le coffre : "+result.chestItems.map(i=>itemPublicName(i)).join(", ")+".",kind:"gear"});
  lines.push({text:"Butin des morts : "+result.loot.length+" objet"+(result.loot.length>1?"s":"")+", rapporté"+(result.loot.length>1?"s":"")+" à l’Intendance par l’escouade.",kind:"gear"});
  if(home) lines.push(home);
  return lines;
}
function missionAftermathDetail(r){
  const pct=x=>Math.round(x)+" %";
  const parts=[];
  if(r.captured) parts.push("éclaireur prisonnier de l’ennemi : la mission perdue, il ne revient pas");
  if(r.offMap) parts.push("a fui le combat");
  if(r.death?.raised) parts.push("relevé en zombie par un nécromancien");
  // La mise à mort (duel, mutinerie) : pas de jet.
  else if(r.death&&r.dead&&r.death.roll==null) parts.push("mise à mort");
  else if(r.death) parts.push((r.dead?"jet de mort ":"survit au jet de mort ")+pct(r.death.p)+" ("+r.death.roll+")");
  if(r.death&&!r.dead) parts.push("blessure automatique");
  if(r.wound&&!r.wound.automatic) parts.push((r.wounded?"jet de blessure ":"évite la blessure ")+pct(r.wound.p)+" ("+r.wound.roll+")");
  if(r.wounded) parts.push("gravité "+Math.round(r.severity));
  if(!r.dead) parts.push(r.damageTaken+" PV encaissés");
  return parts.join(", ");
}

// Ses jours d'indisponibilité au camp (campaign.js, recoveryDaysFor : Dispensaire, médecin, dortoir, Bains) ; hors
// compagnie (une monture, un personnage de test), les jours bruts de la fin de mission.
function missionRecoveryDays(r){
  const c=game.campaign?.company?.roster?.find(x=>x.id===r.id);
  const rules=c&&typeof campaignRules==="function"?campaignRules():null;
  return rules?.recoveryDaysFor?rules.recoveryDaysFor(game.campaign,c,r):r.wounded?r.woundDays:r.fatigueDays;
}

function missionAftermathText(r){
  const status=r.dead?"Mort":(r.wounded?"Blessé":"Fatigué")+", indisponible "+missionRecoveryDays(r)+" j";
  return status+" ("+missionAftermathDetail(r)+")";
}

function renderMissionAftermath(m){
  if(!m.aftermath) return "";
  const label={dead:"Mort",wounded:"Blessé",fatigued:"Fatigué",standing:"Vainqueur"};
  const rows=m.aftermath.results.map(r=>`
    <li class="aftermath-${r.outcome}">
      <strong>${esc(r.name)}${r.isCaptain?" (capitaine)":""}</strong>
      <span>${label[r.outcome]}${r.outcome==="standing"?" · ni blessé ni fatigué":r.dead?"":" · "+missionRecoveryDays(r)+" j"}</span>
      <small>${esc(missionAftermathDetail(r))}</small>
    </li>`).join("");
  const report=m.companyReport;
  const note=!report
    ?"Ces personnages ne font pas partie d’une compagnie : bilan non appliqué."
    :report.gameOver
      ?""
      :m.duel?"Bilan du duel appliqué à la compagnie (ni prime ni réputation)."
      :m.cellar?"Bilan de la bagarre appliqué à la compagnie (ni prime ni réputation)."
      :m.mutiny?"Bilan de la mutinerie appliqué à la compagnie (ni prime ni réputation ; les dettes restent dues)."
      :m.usurer?"Bilan du combat appliqué à la compagnie (ni prime ni réputation)."
      :"Bilan appliqué à la compagnie. "+(m.expeditionId?"Primes versées au retour de l’escouade.":"Primes de mission versées : "+report.bonusPaid+" PO."+(report.bonusOwed?" "+fmt(report.bonusOwed)+" PO restent dues.":""))+missionRenownNote(report);
  const contract=m.contractResult?`<ul class="mission-contract-result">${contractResultLines(m.contractResult,m.contractReturn).map(l=>`<li class="is-${l.kind}">${esc(l.text)}</li>`).join("")}</ul>`:"";
  return `${contract}<ul class="mission-aftermath">${rows}</ul>
    ${report?.gameOver?`<p class="aftermath-gameover">Le capitaine est mort : la partie est terminée et la sauvegarde est effacée.</p>`:""}
    ${note?`<p class="aftermath-note">${esc(note)}</p>`:""}
    ${report&&!report.gameOver?renderMissionProgression(report.progression||[]):""}`;
}

// Changement de niveau d'étoiles, ou null si le niveau ne bouge pas.
function starChange(before,after){
  if(!before||!after||before.level===after.level) return null;
  return {up:after.level>before.level,text:before.label+" → "+after.label};
}

// Renommée de la compagnie (09 §2) en étoiles, et les morts qui entrent dans sa mémoire.
function missionRenownNote(report){
  if(!report.renown) return "";
  const before=starRules().company(report.renown.before),after=starRules().company(report.renown.after);
  const change=starChange(before,after);
  const memory=(report.heritage||[]).map(h=>h.name).join(", ");
  return " Renommée de la compagnie : "+(change?change.text:after.label)+"."+(memory?" Mémoire de la compagnie : "+memory+".":"");
}

// Récapitulatif de progression (08-progression-and-experience.md §2) : XP naturelle gagnée par chaque
// survivant et caractéristiques qui ont changé.
const PROGRESSION_LABELS={"Résistance au tranchant":"Rés. tranchant","Résistance au perforant":"Rés. perforant","Résistance au contondant":"Rés. contondant","Résistance au feu":"Rés. feu","Résistance au froid":"Rés. froid","Résistance à la foudre":"Rés. foudre","Résistance au poison":"Rés. poison"};
function progressionLabel(name){ return PROGRESSION_LABELS[name]||name; }
// XP d'un sort (par code) : « Sort Soin rapide ».
function spellProgressionLabel(code){
  const spell=(game.referenceData?.spells?.rows||[]).find(x=>x.code===code);
  return "Sort "+(spell?.nom||code);
}
// Le signe d'un nombre : signed (item-card-ui.js), une seule fonction. Une seconde, ici, était écrasée par celle-là,
// chargée après (scripts/doublons.js, 2026-12-27).

// Les compétences ont un niveau continu (30,6) : le bilan montre les points entiers qui changent à l'arrondi.
function visibleProgressionChanges(changes){
  return changes.map(c=>{
    const shown=v=>c.family==="skills"||c.family==="spells"?Math.round(v):v;
    return {...c,shownBefore:shown(c.before),shownAfter:shown(c.after)};
  }).filter(c=>c.shownAfter!==c.shownBefore);
}

// Réputation de carrière (09 §1) : les sources de la mission (sans chiffres, valeur au survol), puis les
// étoiles avant → après quand le niveau change.
const REPUTATION_SOURCES={missionReturn:"Retour de mission",criticalSuccesses:"Critiques",criticalFailures:"Échecs critiques",enemyWounds:"Ennemis blessés",enemyKnockouts:"Ennemis hors combat"};
function renderMissionReputation(reputation){
  if(!reputation) return '<span class="muted">—</span>';
  const parts=Object.entries(REPUTATION_SOURCES)
    .filter(([key])=>Math.round(reputation.sources[key]))
    .map(([key,label])=>`<span class="${reputation.sources[key]<0?"xp-loss":"xp-gain"}" data-bulle="${esc(signed(reputation.sources[key]))}">${esc(label)} ${reputation.sources[key]<0?"▼":"▲"}</span>`);
  const before=starRules().personal(reputation.before),after=starRules().personal(reputation.after);
  const detail=v=>starDetail("Réputation",v,starRules().personal(v));
  if(starChange(before,after)) parts.push(`<strong class="${after.level>before.level?"stat-up":"stat-down"}">${renderStarLevel(before,detail(reputation.before))} → ${renderStarLevel(after,detail(reputation.after))}</strong>`);
  else parts.push(renderStarLevel(after,detail(reputation.after)));
  return parts.join(" ");
}

function renderMissionProgression(entries){
  if(!entries.length) return "";
  const rows=entries.map(({mercenary,xp,changes,reputation})=>{
    const groups=xp.skills||{};
    const skills=Object.values(groups).flatMap(group=>Object.entries(group));
    // Compétences : les gains de pratique un à un ; la régression des autres armes et styles en un total, celle des
    // écoles opposées en un autre (doc 12).
    const loss=entries=>entries.filter(([,n])=>n<0).reduce((sum,[,n])=>sum+n,0);
    const regression=loss(Object.entries(groups).filter(([group])=>group!=="magic").flatMap(([,group])=>Object.entries(group)));
    const schoolLoss=loss(Object.entries(groups.magic||{}));
    const spells=Object.entries(xp.spells||{}).map(([code,n])=>[spellProgressionLabel(code),n]);
    const gained=[...Object.entries(xp.stats||{}),...Object.entries(xp.resistances||{}),...skills.filter(([,n])=>n>0),...spells]
      .filter(([,n])=>Math.round(n))
      .map(([name,n])=>`<span class="${n<0?"xp-loss":"xp-gain"}">${esc(progressionLabel(name))} ${signed(n)}</span>`)
      .concat(Math.round(regression)?[`<span class="xp-loss" data-bulle="Les autres armes et styles reculent quand on en pratique un">Autres armes ${signed(regression)}</span>`]:[])
      .concat(Math.round(schoolLoss)?[`<span class="xp-loss" data-bulle="Les deux écoles opposées reculent quand on pratique une école">Écoles opposées ${signed(schoolLoss)}</span>`]:[])
      .join(" ");
    const moved=visibleProgressionChanges(changes)
      .map(c=>`<strong class="${c.shownAfter>c.shownBefore?"stat-up":"stat-down"}">${esc(c.family==="spells"?spellProgressionLabel(c.code):progressionLabel(c.name))} ${c.shownBefore} → ${c.shownAfter} ${c.shownAfter>c.shownBefore?"▲":"▼"}</strong>`).join(" ");
    return `<tr><td>${esc(mercenary.name)}</td><td>${gained||'<span class="muted">Aucune</span>'}</td><td>${moved||'<span class="muted">—</span>'}</td><td>${renderMissionReputation(reputation)}</td></tr>`;
  }).join("");
  return `<div class="mission-progression">
    <h4>Progression</h4>
    <table><thead><tr><th>Mercenaire</th><th>XP gagnée</th><th>Évolution</th><th>Réputation</th></tr></thead><tbody>${rows}</tbody></table>
  </div>`;
}

function logMissionAttack(a,d,result,kind="attack"){
  logMissionAttackLines(a,d,result,kind);
  if(result.ok) missionAfterStrike(d,result.hit);
}
// Après un coup ou un sort : un dormeur blessé se réveille (Sommeil) ; un double touché se dissipe (Création de double).
function missionAfterStrike(unit,touched){
  if(!unit) return;
  if(unit.decoy&&touched&&!unit.vanished){ dissipateMissionDecoy(unit); return; }
  if(unit.wokeUp){
    unit.wokeUp=false;
    if(unit.alive) missionLog(unit.character.name+" se réveille.","bad");
  }
}
function logMissionAttackLines(a,d,result,kind){
  if(!result.ok){ missionLog(result.reason||"Attaque impossible.","bad"); return; }
  missionAttackFx(a,d,result);
  const verb={charge:" charge ",opportunity:" profite de l’ouverture et frappe ",countercharge:" contre-charge ",stray:" touche par accident "}[kind]||" attaque ";
  const prefix=a.character.name+verb+d.character.name+" avec "+result.weapon
    +(result.opportunity?" (attaque d’opportunité, dans le dos)":result.encircled?" (cible encerclée, dans le dos)":result.backstab?" (dans le dos)":"")
    +(result.terrainDodge?" (Esquive du terrain "+(result.terrainDodge>0?"+":"")+result.terrainDodge+")":"")
    +(result.aerialCharge?" (charge aérienne : × 1,2)":result.againstAerialCharge?" (contre une charge aérienne : toucher ÷ 2)":"");

  if(result.chargeFall){
    missionLog(a.character.name+" chute pendant sa charge et perd son attaque !"+(result.pFall>game.mission.engine.CHARGE_FALL.base?" (terrain difficile : "+Math.round(result.pFall)+" %, jet "+result.fallRoll+")":""),"bad");
    return;
  }
  if(result.deflected){
    missionLog(prefix+" : le projectile est dévié par le champ de protection de "+d.character.name+" ("+Math.round(result.pDeflect)+" %, jet "+result.deflectRoll+").","miss");
    return;
  }
  if(!result.hit){
    missionLog(prefix+" : raté ("+Math.round(result.pHit||0)+" %, jet "+(result.hitRoll||"—")+").","miss");
    logMissionFumble(a,result.fumbleRoll,result.fumble,"perd l’équilibre et tombe au sol");
    return;
  }
  // Une résistance de 100 % ou plus au type du coup (le spectre : tranchant, perforant et contondant).
  if(result.immune){
    missionLog(prefix+" : le coup traverse "+d.character.name+" sans lui faire de mal (insensible"+missionTypeNote(result.matchup?.type)+").","miss");
    return;
  }
  if(result.parried){
    missionLog(prefix+" : touche, mais "+d.character.name+" pare le coup tranchant avec son "+result.parryWeapon.replace(/^Sai$/,"saï")
      +" (parade "+Math.round(result.pParry)+" %, jet "+result.parryRoll+").","miss");
    return;
  }
  if(result.blocked){
    missionLog(prefix+" : touche, mais "+d.character.name+" bloque avec son "+result.shield+" (blocage "+Math.round(result.pBlock)+" %, jet "+result.blockRoll+").","miss");
    return;
  }
  const critical=result.criticalHit?" Coup critique : le coup trouve le défaut de l’armure ("+result.criticalHitRoll+" ≤ "+missionPercent(result.pCritical)+").":"";
  // Échec critique du coup (combat-engine.js, resolveHit) : l'attaquant se blesse, la cible n'a rien.
  if(result.woundFumble){
    missionLog(prefix+" : touche, mais le coup lui échappe."+critical,"hit");
    logMissionFumble(a,result.woundFumbleRoll,true,"se blesse avec son propre coup : "+result.selfDamage+" PV, reste à "+Math.max(0,result.attackerHp)+" PV");
    if(result.attackerDown) missionLog(a.character.name+" est hors combat.","death");
    return;
  }
  logMissionFumble(a,result.woundFumbleRoll,false,"");
  // Le coup touche mais la résistance de la cible, armure comprise, encaisse tout.
  if(!result.wound){
    missionLog(prefix+" : touche, mais "+d.character.name+" encaisse tout"+missionResistanceNote(result)+"."+critical,"hit");
    return;
  }
  const criticalWound=result.criticalWound?" Coup critique : dégâts maximum ("+result.criticalWoundRoll+" ≤ "+missionPercent(result.pCriticalWound)+").":"";
  const psychic=result.psychic?" psychiques (Volonté × "+(Math.round(result.will*100)/100).toLocaleString("fr-FR")+")":"";
  // Un coup de feu, de froid ou de foudre (un choix ajouté à l'arme) : sa protection, ou ce qu'il absorbe.
  const element=result.element?" "+({feu:"de feu",froid:"de froid",foudre:"de foudre"}[result.element]||"de "+result.element):"";
  if(result.element&&result.heal){
    missionLog(prefix+" : 0 PV"+element+", absorbés : +"+(result.healed||0)+" PV"+missionProtectionNote({applied:result.protection})+". "
      +d.character.name+" est à "+Math.max(0,d.hp)+" PV."+critical+criticalWound,"magic");
    return;
  }
  missionLog(prefix+" : "+result.damage+" PV"+psychic+element+(result.psychic?"":missionResistanceNote(result))+". "+d.character.name+" reste à "+Math.max(0,result.targetHp)+" PV"+(result.targetHp<0?" ("+result.targetHp+" sous zéro)":"")+"."+critical+criticalWound,"damage");
  if(result.targetDown&&!d.decoy) missionLog(d.character.name+" est hors combat.","death");
  for(const code of result.poisonApplied||[]) missionLog(missionPoisonText(d,code),"bad");
  if(result.webbed&&d.alive) missionLog(d.character.name+" est pris"+(missionFeminine(d)?"e":"")+" dans la toile : pas de déplacement à sa prochaine activation.","bad");
  if(result.drain) missionLog("Drain de vie : "+a.character.name+" récupère "+result.drain.healed+" PV"
    +(result.drain.healed<result.drain.amount?" (sur "+result.drain.amount+")"+missionWitherNote(a):"")+".","magic");
}

// Crochet du moteur après chaque attaque : XP (progression.js), puis Drain de vie (Nécromancie ; Idan, 2026-10-28) : le
// lanceur récupère percent % des PV que son coup d'arme au corps à corps a retirés (pas sous zéro).
function onMissionAttack(attacker,defender,options,result){
  MercenairesProgression.recordAttack(attacker,defender,options,result);
  // Un coup d'arme élémentaire absorbé (un choix ajouté par une gemme ; combat-engine.js, elementalWeaponDamage) : au-delà
  // de 100 % de protection, la cible se soigne de ce qui dépasse.
  if(result?.heal&&defender){ result.healed=healMissionUnit(defender,result.heal); result.targetHp=defender.hp; }
  // Le Mémorial : ce qui a fait tomber l'un des nôtres (le coup, ou son propre échec critique).
  if(result?.targetDown) noteMissionDown(defender,attacker,missionAttackCause(attacker,defender,options,result));
  if(result?.attackerDown) noteMissionDown(attacker,null,{kind:"fumble",weapon:result.weapon||null});
  if(result?.ok&&attacker&&defender&&attacker.team!==defender.team) missionAlert(defender.team,attacker);
  poisonMissionTarget(attacker,defender,result);
  webMissionTarget(attacker,defender,result);
  const fx=attacker.lifeDrain;
  if(!fx||!result?.ok||!result.wound||result.mode!=="melee"||!(result.damage>0)||!attacker.alive) return;
  const removed=Math.min(result.damage,Math.max(0,(Number(result.targetHp)||0)+result.damage));
  const amount=Math.ceil(removed*fx.percent/100-1e-9);
  if(amount>0) result.drain={amount,healed:healMissionUnit(attacker,amount)};
}
// Le Mémorial (Idan, 2026-11-09 : « la cause de son décès (un peu drôle, c'est mieux !) ») : quand l'un des nôtres tombe, on
// note ce qui l'a fait tomber — la nature (corps à corps, tir, charge, fuite, dans le dos, sort, poison…), le tueur (le nom
// de sa fiche, ou celui d'un camarade) et l'arme ou le sort. S'il meurt au jet de fin de mission, c'est sa cause de décès.
function missionCauseActor(actor,victim){
  const c=actor?.character;
  if(!c) return null;
  const friendly=actor.team===victim.team,proper=friendly||actor.team==="player";
  const name=proper?String(c.name||""):String(c.role||c.name||"").replace(/\s+\d+$/,"");
  return name?{name,proper,friendly}:null;
}
function noteMissionDown(victim,actor,cause){
  if(!victim||victim.team!=="player"||!cause) return;
  const by=missionCauseActor(actor,victim);
  victim.downCause={...cause,...(by?{by}:{})};
}
function missionAttackCause(attacker,defender,options,result){
  const weapon=result?.weapon||null;
  if(attacker?.team===defender?.team) return {kind:"friendly",weapon};
  const kind=options?.counterCharge?"countercharge":result.opportunity?"opportunity":defender.fleeing||result.fleeingTarget?"fleeing"
    :result.backstab||result.hidden?"backstab":Number(result.chargePower)>0||Number(options?.chargeDistance)>0?"charge"
    :result.mode==="ranged"?"ranged":"melee";
  return {kind,weapon};
}
// Un sort, ou ses suites : le sort en cours (game.mission.castingSpell), l'élément, ou how (poison, curse) ; le lanceur qui
// se blesse lui-même (le sort se retourne) : spell_fumble.
function missionSpellCause(unit,source,element,how){
  const m=game.mission,spell=m?.castingSpell||null,named=spell?{spell}:{};
  if(how) return {kind:how};
  if(!source&&m?.castingBy===unit) return {kind:"spell_fumble",...named};
  if(source&&source.team===unit.team&&source!==unit) return {kind:"friendly",...named};
  return {kind:["feu","froid","foudre"].includes(element)?"spell_"+element:"spell",...named};
}
// Toile (araignée géante ; Idan, 2026-10-31) : un coup qui touche, ni paré ni bloqué, englue la cible : pas de déplacement à
// sa prochaine activation (comme l'Écrasement).
function webMissionTarget(attacker,defender,result){
  const e=game.mission?.engine,weapon=e?.weaponTemplate(e.activeWeaponItem(attacker));
  const turns=Number(weapon?.immobilise)||0;
  if(!turns||!result?.ok||!result.hit||result.parried||result.blocked||result.deflected||!defender.alive) return;
  defender.pinned={turns};
  result.webbed=true;
}
// Poisons (doc 12 ; Idan, 2027-01-01) : chaque poison du coup qui blesse (sarbacane, piqûre, morsure, arme enduite) se
// pose sur la cible ; une autre couleur s'ajoute, la même garde le plus fort et relance ses 3 tours.
function poisonMissionTarget(attacker,defender,result){
  if(!result?.poisons?.length||!defender.alive) return;
  const engine=game.mission.engine;
  result.poisonApplied=result.poisons.filter(p=>engine.applyPoison(defender,p,attacker.id)).map(p=>p.code);
}
// Un poison posé, dit au joueur : sa couleur, sa perte réelle (protection comprise) et sa durée ; jamais son tier.
function missionPoisonText(unit,code){
  const engine=game.mission.engine,row=engine.poisonRules.row(code),fx=unit.poisoned?.[code];
  const loss=Math.round(engine.poisonLoss(unit,row.caracteristique)*100);
  return unit.character.name+" est empoisonné"+(missionFeminine(unit)?"e":"")+" ("+row.nom.toLowerCase()+") : −"+loss+" % "
    +MercenairesRecruitDialogue.de(row.caracteristique)+", "+missionTurns(fx?.turns??engine.POISON.turns)+".";
}
function missionTurns(n){ return n+" tour"+(n>1?"s":""); }

function missionPercent(p){ return (Math.round((Number(p)||0)*10)/10).toLocaleString("fr-FR")+" %"; }

// Échec critique (Toucher ou jet du coup) : un naturel 96–100 impose un test de Chance (D100 > Chance = échec).
function logMissionFumble(unit,roll,confirmed,effect){
  if(!roll) return;
  const luck="Chance "+Math.round(game.mission.engine.statWithGear(unit,"Chance"))+", jet "+roll;
  if(confirmed) missionLog("Échec critique ! "+unit.character.name+" "+effect+" ("+luck+").","bad");
  else missionLog(unit.character.name+" frôle l’échec critique mais se rattrape ("+luck+").","info");
}

// Attaque d'opportunité CAC V1 : les réactions sont résolues avant la fin de l'action déclenchante,
// dans l'ordre d'initiative de l'équipe qui réagit.
// Les adversaires qui réagissent (attaques d'opportunité) : avec leurs chevaux montés, qui menacent aussi (Idan, 2026-11-07).
function missionReactors(unit){
  const e=game.mission.engine,opponents=missionOpponents(unit);
  return [...opponents,...opponents.map(o=>e.mountOf?.(o)).filter(Boolean)];
}
// Qui prend le coup quand un couple est frappé sans que l'attaquant choisisse (attaque d'opportunité, IA ; Idan,
// 2026-11-07 : « oui ») : le jet du tir, selon le gabarit.
function missionStrikeVictim(attacker,target,what="Coup"){
  const e=game.mission.engine;
  if(!e.mountOf?.(target)) return target;
  const hit=e.rollShotTarget(target);
  missionLog(what+" sur "+target.character.name+", à cheval : "+(hit.mount?"le cheval":"le cavalier")+" le prend ("+missionPercent(hit.p)+" pour le cheval, jet "+hit.roll+").","info");
  return hit.target;
}
function resolveOpportunityAttacks(reactors,target){
  const m=game.mission,e=m.engine,order=target.team==="player"?m.enemyOrder:m.playerOrder;
  // Un cheval monté réagit juste après son cavalier.
  const rank=x=>order.indexOf(e.pairOf?e.pairOf(x):x)+(x.rider?0.5:0);
  const sorted=[...reactors].sort((x,y)=>rank(x)-rank(y));
  const from={q:target.q,r:target.r};
  for(const reactor of sorted){
    if(m.over||!target.alive||target.q!==from.q||target.r!==from.r) break;
    if(!e.threatens(reactor,target)) continue;
    const victim=missionStrikeVictim(reactor,target,"Attaque d’opportunité");
    // Combat à deux armes : un coup avec chaque arme de mêlée, sans enchaînement (Attaque d'opportunité CAC V1).
    const hands=e.usableHands(reactor,e.axialDistance(reactor,victim)).filter(h=>h.mode==="melee");
    let struck=false,wounded=false;
    for(const h of hands){
      if(m.over||!victim.alive) break;
      const result=e.resolveAttack(reactor,victim,{mode:"melee",opportunity:true,hand:h.hand});
      logMissionAttack(reactor,victim,result,"opportunity");
      missionWeaponEnchantStrike(reactor,victim,result);
      checkMissionEnd();
      if(!result.ok) continue;
      struck=true;wounded=wounded||result.wound;
      if(result.fumble||result.woundFumble) break;
    }
    if(struck) resolveMissionCourage(reactor,victim,{ok:true,mode:"melee",wound:wounded});
  }
  return target.alive;
}

// Déplacement hex par hex : quitter une zone de menace provoque les réactions avant de quitter la case.
// aerial : la course d'une charge aérienne (doc 04 ; Idan, 2026-11-09) : au-dessus des personnages, du bourbier et de la
// flaque de magma, sans attaque d'opportunité (« pas d'attaque d'opportunités ») ; landing, sa case d'arrivée (un bourbier
// y retient).
function moveMissionUnitAlongPath(unit,path,{aerial=false,landing=null}={}){
  const e=game.mission.engine;
  let moved=0;
  for(const step of path){
    if(!unit.alive||game.mission.over) break;
    // Nez à nez avec un ennemi caché : il s'arrête, et l'ennemi est découvert.
    const lurker=missionUnitAtCell(step.q,step.r,x=>x.alive&&!x.offMap&&x!==unit&&x!==unit.mount&&missionHiddenFrom(x,unit));
    if(lurker&&(!aerial||(landing&&landing.q===step.q&&landing.r===step.r))){
      lurker.camouflaged=false;
      missionAlert(unit.team,lurker);missionAlert(lurker.team,unit);
      missionFx(lurker,"Repéré","spot");
      missionLog(unit.character.name+" tombe nez à nez avec "+lurker.character.name+", caché là !","info");
      break;
    }
    const from={q:unit.q,r:unit.r,facing:unit.facing},wasFleeing=unit.fleeing;
    const large=missionLarge(unit),largeStep=large?missionLargeStep(unit,from,step,aerial?new Set():occupiedMissionKeys(unit)):null,stepCost=largeStep?.cost;
    if(large&&stepCost==null) break;
    const facing=large?step.facing??largeStep.facing:undefined;
    const reactors=unit.camouflaged||aerial?[]:e.opportunityReactors(missionReactors(unit),unit,missionAt(unit,{...step,facing}));
    if(reactors.length){
      missionLog(unit.character.name+" quitte la zone de menace de "+reactors.map(x=>x.character.name).join(", ")+".","move");
      resolveOpportunityAttacks(reactors,unit);
      if(!unit.alive||unit.q!==from.q||unit.r!==from.r||unit.fleeing!==wasFleeing) break;
    }
    unit.q=step.q;unit.r=step.r;moved++;
    if(large&&facing!=null) unit.facing=facing;
    missionFx(unit,"","",step);
    if(wasFleeing) MercenairesProgression.recordFleeHex(unit);
    game.mission.progression.recordStep(unit);
    unit.movementRemaining=Math.max(0,(unit.movementRemaining||0)-(large?stepCost:missionStepCost(step,from,unit)));
    const flames=missionFlameAt(step.q,step.r);
    if(flames){
      missionFlameBurn(unit,flames,"traverse le mur de flammes");
      if(!unit.alive) break;
    }
    // Mode sentinelle : un pas à la portée d'une sentinelle ennemie, et il essuie son tir.
    missionSentinelReact(unit);
    if(!unit.alive||game.mission.over||unit.q!==step.q||unit.r!==step.r||unit.fleeing!==wasFleeing) break;
    if(missionMireAt(step.q,step.r)&&(!aerial||(landing&&landing.q===step.q&&landing.r===step.r))){
      unit.movementRemaining=0;
      missionLog(unit.character.name+" s’enlise dans le bourbier.","bad");
      break;
    }
  }
  return moved;
}

function missionPathOpportunityCount(unit,path){
  const e=game.mission.engine,opponents=missionReactors(unit);
  let from=missionAt(unit,{q:unit.q,r:unit.r,facing:unit.facing}),count=0;
  for(const step of path){
    const to=missionAt(unit,step);
    if(!unit.camouflaged) count+=e.opportunityReactors(opponents,from,to).length;
    from=to;
  }
  return count;
}

// La charge suit une ligne droite : chaque case du trajet doit être libre.
function missionChargeIfClear(unit,target){ return missionChargeCheck(unit,target).charge||null; }
// Pourquoi on ne peut pas charger (Idan, 2026-11-14 : « j'arrive pas à charger » ; la règle reste, l'écran l'explique) : la
// charge, ou la raison du refus, montrée au survol en mode charge.
function missionChargeCheck(unit,target){
  const no=reason=>({charge:null,reason});
  if(missionHiddenFrom(target,unit)) return no("on ne le voit pas");
  const e=game.mission.engine,charge=e.chargeData(unit,target);
  if(!charge.valid){
    if(charge.travel==null) return no(e.axialDistance(unit,target)<2?"déjà au contact":"il ne peut pas charger");
    return no(charge.travel<charge.min?`trop près : il faut au moins ${charge.min} cases de course (ici ${charge.travel})`
      :`trop loin : au plus ${charge.max} cases de course (ici ${charge.travel})`);
  }
  const occupied=occupiedMissionKeys(unit);
  // Charge aérienne (doc 04 ; Idan, 2026-11-09 : « ils peuvent charger en passant au dessus des ennemis » ; au-dessus du
  // bourbier et de la flaque de magma aussi) : seule l'arrivée doit être libre, corps compris (le pégase prend 2 cases).
  const aerial=Boolean(e.aerialCharger?.(unit));
  if(aerial){
    if(charge.path.some(h=>!validMissionHex(h.q,h.r))) return no("la ligne sort de la carte");
    const land=charge.path[charge.path.length-1],from=charge.path[charge.path.length-2]||{q:unit.q,r:unit.r,facing:unit.facing};
    const landing=missionLarge(unit)?missionLargeStep(unit,from,land,occupied):occupied.has(missionKey(land.q,land.r))?null:{cost:1};
    if(!landing||!missionCanStop(unit,{...land,facing:landing.facing})) return no("la case d’arrivée n’est pas libre");
  }
  // Aucun personnage, aucune flaque de magma, aucun bourbier sur la ligne (Idan, 2026-11-04) ; le brouillard ne gêne pas.
  else{
    const bar=charge.path.find(h=>occupied.has(missionKey(h.q,h.r))||missionMireAt(h.q,h.r)||!validMissionHex(h.q,h.r));
    if(bar) return no(missionChargeBarrier(unit,bar));
  }
  // Un volant survole le décor, mais ne finit pas sa charge dessus.
  const last=charge.path[charge.path.length-1];
  // Le coup de la charge passe l'arête entre la case d'arrivée et la cible : pas à travers une palissade ni une meurtrière.
  if(last&&e.meleeReach&&!e.meleeReach({q:last.q,r:last.r},target)) return no("pas de corps à corps à travers "+(missionGrid()?.edge(missionGridMap(),last,e.footprint(target).find(c=>e.hexDistance(c,last)===1)||target)?.row.article||"l’arête"));
  if(last&&missionDecorBlocksMove(last.q,last.r,unit)) return no("arrivée sur un décor infranchissable ("+String(missionDecorAt(last.q,last.r)?.nom||"décor").toLowerCase()+")");
  // Décor (Idan, 2026-11-06) : la charge traverse un décor lent, mais risque davantage la chute (« pieds dans le tapis ») ;
  // la cible derrière une couverture, vue du point de départ de la charge, est protégée.
  const flyer=missionFlies(unit);
  // Grille carrée : chaque pas compte sa case et l'arête franchie (un muret : +0,5).
  const slowSteps=flyer?0:charge.path.reduce((acc,h)=>({prev:h,total:acc.total+Math.max(0,missionDecorCost(h,unit)+missionEdgePm(acc.prev,h)-1)}),{prev:{q:unit.q,r:unit.r},total:0}).total;
  // L'Esquive du chargé (doc 04 : « Je charge face à la palissade, il a 120 d'esquive ») : sa case et l'arête qui fait face à
  // la case d'arrivée du chargeur, doublées ; la charge aérienne y échappe.
  const dodge=missionTerrainDodge(last||{q:unit.q,r:unit.r},target,{charge:true,aerial});
  return {charge:{...charge,slowSteps,dodge,...(aerial?{aerial:true}:{})},reason:null};
}
// Ce qui barre la ligne de la charge : un personnage, le bourbier, une flaque de magma, un décor, le bord de la carte.
function missionChargeBarrier(unit,h){
  if(!validMissionHex(h.q,h.r)) return "la ligne sort de la carte";
  const who=missionUnits().find(x=>x.alive&&x!==unit&&!missionHiddenFrom(x,unit)&&missionOccupies(x,h.q,h.r));
  if(who) return who.character.name+" est sur la ligne";
  if(missionMireAt(h.q,h.r)) return "un bourbier sur la ligne";
  if((game.mission?.terrain||[]).some(t=>t.q===h.q&&t.r===h.r)) return "une flaque de magma sur la ligne";
  const decor=missionDecorAt(h.q,h.r);
  return decor?"un décor infranchissable sur la ligne ("+String(decor.nom).toLowerCase()+")":"la ligne n’est pas libre";
}

function missionActiveUnitLost(){
  const m=game.mission,u=m?.activeUnit;
  if(!u||(u.alive&&!u.fleeing)) return false;
  u.acted=true;m.activeUnit=null;m.mode=null;
  if(m.over) renderMission(); else selectNextMissionPlayer();
  return true;
}

// charge (facultatif) : données de Charge CAC V1 ; la charge est une seule séquence, sans enchaînement, et
// chaque arme de mêlée y reçoit le bonus de charge (à deux armes, chaque arme frappe : décision Idan, 2026-10-08).
// sentinel : le tir d'une sentinelle (plus précis, il enchaîne comme au corps à corps).
// chosen : le joueur a choisi sa victime (le cavalier, ou son cheval avec « Viser le cheval ») ; sinon, contre un couple, un jet.
function performMissionAttack(attacker,target,mode,distance,charge=null,{sentinel=false,chosen=false}={}){
  const m=game.mission,e=m.engine;
  if(mode!=="ranged"&&!chosen&&e.mountOf?.(target)){
    target=missionStrikeVictim(attacker,target,charge?"Charge":"Coup");
    distance=e.axialDistance(attacker,target);
  }
  // Tir sur un cavalier (Idan, 2026-11-07 : « À distance, jet qui dépend de la taille de la monture par rapport au
  // cavalier ») : le cheval prend le tir à gabarit du cheval ÷ (gabarit du cheval + gabarit du cavalier).
  if(mode==="ranged"&&e.mountOf?.(target)){
    const shot=e.rollShotTarget(target);
    missionLog("Tir sur "+target.character.name+", à cheval : "+(shot.mount?"le cheval":"le cavalier")+" est dans la ligne ("+missionPercent(shot.p)+" pour le cheval, jet "+shot.roll+").","info");
    target=shot.target;
  }
  // Combat à deux armes CAC V1 : à chaque séquence, chaque arme utilisable frappe une fois (principale puis
  // secondaire), chacune avec son propre mode ; sinon, la seule arme principale.
  // Plusieurs coups (deux armes, ou les trois morsures du cerbère) : chacun frappe une fois par séquence.
  const dual=e.severalStrikes?e.severalStrikes(attacker):e.isDualWielding(attacker);
  const handsAt=d=>(dual?e.usableHands(attacker,d):(e.canAttackAtDistance(attacker,d,mode)?[{hand:"main",mode}]:[]))
    .filter(h=>h.mode!=="ranged"||missionLineOfSight(attacker,target));
  if(handsAt(distance).some(h=>h.mode==="ranged")){
    const reactors=attacker.camouflaged?[]:e.rangedOpportunityReactors(missionReactors(attacker),attacker,target);
    if(reactors.length){
      const from={q:attacker.q,r:attacker.r},wasFleeing=attacker.fleeing;
      missionLog(attacker.character.name+" tire alors qu’il est menacé par "+reactors.map(x=>x.character.name).join(", ")+".","move");
      resolveOpportunityAttacks(reactors,attacker);
      if(!attacker.alive||attacker.q!==from.q||attacker.r!==from.r||attacker.fleeing!==wasFleeing) return null;
    }
  }
  // Enchaînement d'attaques CAC V1 / de tirs distance V1 / séquences à deux armes : tant que la séquence touche
  // réellement, D100 ≤ P_N ouvre la suivante contre la même cible, si elle reste à portée.
  // Courage post-attaque CAC V1 / post-tir V1 : un seul test en fin de séquence ; une cible en sous-nombre
  // teste, elle, après chaque blessure reçue (Courage en sous-nombre V1).
  let first=null,wounded=false,testedPerWound=false,melee=false;
  const strayWounded=new Set();
  for(let n=1;;n++){
    const results=[];
    for(const h of handsAt(e.axialDistance(attacker,target))){
      if(m.over||!target.alive||!attacker.alive) break;
      const d=e.axialDistance(attacker,target);
      if(results.length&&!handsAt(d).some(x=>x.hand===h.hand)) continue;
      const charging=charge&&h.mode==="melee";
      const result=e.resolveAttack(attacker,target,{
        mode:h.mode,distance:d,hand:h.hand,encircled:h.mode==="melee"&&missionEncircled(target),bystanders:missionUnits(),
        chargeDistance:charging?charge.travel:0,chargeFollowUp:Boolean(charging&&first),sentinel,aerialCharge:Boolean(charging&&charge.aerial),
        chargeSlowSteps:charging?charge.slowSteps||0:0,terrainDodge:h.mode==="ranged"?missionTerrainDodge(attacker,target):charging?charge.dodge||0:0
      });
      first=first||result;
      logMissionAttack(attacker,target,result,charging?"charge":"attack");
      if(!result.ok) continue;
      if(result.chargeFall) break;
      missionWeaponEnchantStrike(attacker,target,result);
      results.push(result);
      if(h.mode==="melee") melee=true;
      const stray=logMissionStray(attacker,result);
      if(stray) strayWounded.add(stray);
      checkMissionEnd();
      if(result.wound){
        wounded=true;
        if(h.mode==="melee"&&!m.over&&e.localMelee(target,missionUnits()).surplus>0){
          resolveMissionCourage(attacker,target,result);
          testedPerWound=true;
        }
      }
      // Un échec critique interrompt toute la chaîne, y compris avant la seconde arme.
      if(result.fumble||result.woundFumble) break;
    }
    if(!results.length){ if(n===1) return first; break; }
    if(e.isDualWielding(attacker)) MercenairesProgression.recordDualSequence(attacker,results);
    if(charge||m.over||!handsAt(e.axialDistance(attacker,target)).length) break;
    const chain=dual?e.rollPairChain(attacker,target,results,n+1):e.rollChain(attacker,target,results[0],n+1,mode,{sentinel});
    if(!chain) break;
    const label=dual?"séquence":mode==="ranged"?"tir":"attaque";
    const detail=" ("+label+" n°"+chain.n+" : "+missionPercent(chain.p)+", jet "+chain.roll+")";
    if(!chain.continues){ missionLog(attacker.character.name+" ne parvient pas à enchaîner"+detail+".","info"); break; }
    missionLog(attacker.character.name+" enchaîne"+detail+" !","info");
    MercenairesProgression.recordChain(attacker);
  }
  const courageMode=dual?(melee?"melee":"ranged"):mode;
  if(!testedPerWound) resolveMissionCourage(attacker,target,{ok:true,mode:courageMode,wound:wounded},{defenderSurplus:0});
  // Courage post-tir V1 : le personnage blessé par accident teste lui aussi, face au tireur.
  for(const unit of strayWounded) resolveMissionCourage(attacker,unit,{ok:true,mode:"ranged",wound:true});
  return first;
}

// Approximation projectile V1 : un tir raté peut toucher un autre personnage du couloir de tir.
// Renvoie le personnage blessé par accident, s'il y en a un.
function logMissionStray(attacker,result){
  const stray=result?.stray;
  if(!stray?.unit) return null;
  missionLog("Le tir de "+attacker.character.name+" part dans le couloir et atteint "+stray.unit.character.name
    +" par accident ("+missionPercent(stray.result.pHit)+", jet "+stray.result.hitRoll+") !","bad");
  logMissionAttack(attacker,stray.unit,stray.result,"stray");
  return stray.result.wound&&stray.unit.alive?stray.unit:null;
}

// Courage post-attaque CAC V1 / post-tir V1 / en sous-nombre V1 : un échec applique En fuite.
// Journal : le bonus de l'aura du capitaine, quand il compte dans le test.
// Aura du capitaine ou d'un lieutenant (Idan, 2026-10-25 : la plus forte à portée, sans cumul).
// whip : la part du fouet (Idan, 2026-10-29), comprise dans aura.
function missionAuraNote(aura,from="captain",whip=0){
  const leader=(aura||0)-(whip||0);
  return (leader>0?", aura "+(from==="lieutenant"?"du lieutenant":"du capitaine")+" +"+Math.round(leader):"")+(whip>0?", fouet +"+Math.round(whip):"");
}

// Charisme (Idan, 2026-11-08 : « +40 quand un allié proche réussit son test de Courage et qu'il a utilisé son aura (donc
// pour capitaine et lieutenant uniquement) ») : le capitaine ou le lieutenant dont l'aura a compté dans le test tenu.
function missionAuraHold(c){
  if(c?.auraFrom&&c.auraSource) MercenairesProgression.recordAuraHold(c.auraSource);
}
// Endurance (Idan, 2026-11-08 : « +10 par tour passé au contact d'un ennemi ») : une activation commencée à une case
// d'un ennemi.
function missionInContact(unit){
  const e=game.mission.engine;
  return missionOpponents(unit).some(o=>!o.offMap&&!o.decoy&&e.axialDistance(unit,o)<=1);
}
function resolveMissionCourage(attacker,defender,result,override={}){
  const m=game.mission;
  if(!m||m.over||!result?.ok) return;
  const e=m.engine;
  const context={
    defenderSurplus:e.localMelee(defender,missionUnits()).surplus,
    attackerEncircles:e.axialDistance(attacker,defender)===1&&e.threatens(attacker,defender)&&missionEncircled(defender),
    units:missionUnits(),
    ...override
  };
  const c=e.resolveCourage(attacker,defender,result,context);
  if(!c) return;
  const detail=" (Courage "+Math.round(c.pHold)+" %"+(c.rule==="outnumbered"?", en sous-nombre":"")+missionAuraNote(c.aura,c.auraFrom,c.whip)+", jet "+c.roll+")";
  if(!c.flees){ missionLog(c.subject.character.name+" tient bon"+detail+".","info"); MercenairesProgression.recordCourageHeld(c.subject); missionAuraHold(c); return; }
  missionLog(c.subject.character.name+" panique et prend la fuite"+detail+" !","bad");
  MercenairesProgression.recordIntimidation(c.source,c.subject);
  applyMissionFlee(c.subject,c.source);
}

// Mouvement de fuite immédiat V1 : pendant sa propre activation, tout le mouvement restant ;
// en dehors de son activation, MouvementBase (décision Idan, PR #7). Il s'éloigne de l'adversaire qui a déclenché le test.
function applyMissionFlee(unit,source){
  const m=game.mission,acting=m.activeUnit===unit||m.actingUnit===unit;
  unit.fleeing=true;unit.fleeTurn=0;
  const budget=acting?Math.max(0,unit.movementRemaining||0):m.engine.movementBase(unit);
  if(!budget){ missionLog(unit.character.name+" n’a plus de mouvement et reste sur place, en fuite.","move"); return; }
  missionFollowFleePath(unit,missionBestPath(unit,budget,cell=>game.mission.engine.axialDistance(cell,source)),"s’enfuit");
}

function missionFollowFleePath(unit,path,verb){
  if(!path?.length){ missionLog(unit.character.name+" ne trouve aucune issue.","move"); return; }
  const moved=moveMissionUnitAlongPath(unit,path);
  if(moved) missionLog(unit.character.name+" "+verb+" de "+missionCases(moved)+".","move");
}

// Ennemi actif = vivant et pas En fuite (décision Idan, Issue #8).
function missionThreatSources(unit){
  const opponents=missionOpponents(unit),active=opponents.filter(o=>!o.fleeing);
  return active.length?active:opponents;
}

function nearestActiveMissionEnemy(unit){
  const e=game.mission.engine;
  return missionOpponents(unit).filter(o=>!o.fleeing).sort((a,b)=>e.axialDistance(unit,a)-e.axialDistance(unit,b))[0]||null;
}

function missionMinDistance(cell,units){
  return units.length?Math.min(...units.map(u=>game.mission.engine.axialDistance(cell,u))):0;
}

// Chemins les plus courts (en points de mouvement) vers chaque case libre atteignable avec budget, dans l'ordre des coûts.
// forbidden : cases interdites en plus des cases occupées (la case de départ reste permise).
function missionReachablePaths(unit,budget=Infinity,forbidden=null){
  const blocked=occupiedMissionKeys(unit),start={q:unit.q,r:unit.r};
  if(forbidden) for(const key of forbidden) blocked.add(key);
  const paths=new Map();
  for(const [key,{path}] of missionPaths(start,blocked,budget,null,unit)) paths.set(key,path);
  return paths;
}

// Meilleure destination selon le score ; à score égal, le chemin le plus court (ordre de parcours).
// Un animal qui n'attaque pas (le papillon télépathe, le papillon géant sans cavalier ; Idan, 2026-11-09 : « il n'attaque
// pas... C'est un peu le drone de repérage ! ») : il ne va pas au contact. Au contact d'un ennemi qu'il voit, il s'éloigne ;
// sinon, il reste à deux cases au plus de son maître ; seul, il reste où il est.
function missionAiStandBy(unit){
  const e=game.mission.engine,budget=Number(unit.movementRemaining)||0;
  if(!budget) return;
  const threats=missionOpponents(unit).filter(o=>!o.offMap&&!missionHiddenFrom(o,unit));
  const path=threats.some(o=>e.axialDistance(unit,o)<=1)?missionBestPath(unit,budget,cell=>missionMinDistance(cell,threats))
    :unit.master?.alive&&!unit.master.offMap&&e.axialDistance(unit,unit.master)>2?missionBestPath(unit,budget,cell=>-e.axialDistance(cell,unit.master)):[];
  const moved=path.length?moveMissionUnitAlongPath(unit,path):0;
  if(moved) missionLog(unit.character.name+" se tient à l’écart ("+missionCases(moved)+").","move");
}
function missionBestPath(unit,budget,score,forbidden=null){
  let best=[],bestScore=score({q:unit.q,r:unit.r});
  for(const path of missionReachablePaths(unit,budget,forbidden).values()){
    if(!path.length) continue;
    const value=score(path[path.length-1]);
    if(value>bestScore){ best=path;bestScore=value; }
  }
  return best;
}

function isMissionBorder(c){
  const col=missionColumn(c.q,c.r);
  return col===0||c.r===0||col===MISSION_MAP.cols-1||c.r===MISSION_MAP.rows-1;
}

// Sortie de carte : atteindre une case du bord, puis 1 hexagone de mouvement pour quitter la carte.
// Parmi les sorties possibles, la plus éloignée des ennemis.
function missionExitPath(unit,budget,threats,forbidden=null){
  let best=null,bestScore=-1;
  for(const path of missionReachablePaths(unit,budget,forbidden).values()){
    const cell=path.length?path[path.length-1]:unit;
    // Une grande créature est au bord dès qu'une de ses cases l'est.
    if(!missionFootprint(missionAt(unit,cell)).some(isMissionBorder)||missionPathCost(path,unit)+1>budget) continue;
    const value=missionMinDistance(cell,threats);
    if(value>bestScore){ best=path;bestScore=value; }
  }
  return best;
}

function missionTryExit(unit,budget,forbidden=null){
  const path=missionExitPath(unit,budget,missionThreatSources(unit),forbidden);
  if(!path) return false;
  const target=path.length?path[path.length-1]:{q:unit.q,r:unit.r};
  if(path.length) missionFollowFleePath(unit,path,"court vers le bord");
  if(unit.alive&&unit.q===target.q&&unit.r===target.r&&unit.movementRemaining>=1) missionExitMap(unit);
  return true;
}

// Mission Test : un fuyard qui sort de la carte compte comme hors combat (décision Idan, Issue #8).
// Sortir de la carte quitte les zones de menace : les attaques d'opportunité s'appliquent.
function missionExitMap(unit){
  const reactors=missionOpponents(unit).filter(o=>game.mission.engine.threatens(o,unit));
  if(reactors.length){
    missionLog(unit.character.name+" quitte la zone de menace de "+reactors.map(x=>x.character.name).join(", ")+".","move");
    if(!resolveOpportunityAttacks(reactors,unit)) return;
  }
  unit.alive=false;unit.offMap=true;unit.movementRemaining=0;
  missionLog(unit.character.name+" quitte le champ de bataille.","death");
  checkMissionEnd();
}

// Comportement automatique — En fuite V1, 1 : Course effrénée.
function missionRunAway(unit,budget){
  if(missionTryExit(unit,budget)) return;
  const threats=missionThreatSources(unit);
  missionFollowFleePath(unit,missionBestPath(unit,budget,cell=>missionMinDistance(cell,threats)),"court");
}

// Cases adjacentes à un ennemi, que le trajet de « Cachons-nous » ne doit jamais emprunter.
function missionCellsNextToEnemies(unit){
  const keys=new Set();
  for(const enemy of missionOpponents(unit)) for(const n of missionNeighbors(enemy)) keys.add(missionKey(n.q,n.r));
  return keys;
}

// 2 : Cachons-nous. La Mission Test n'a aucun abri total : le fuyard file vers la sortie de carte.
// Le trajet n'entre jamais dans une case adjacente à un ennemi, y compris vers la sortie (relecture Chatty, PR #7).
// Sans trajet sûr vers une sortie, il s'éloigne au mieux par les cases sûres, sinon il reste sur place.
function missionSeekCover(unit,budget){
  const forbidden=missionCellsNextToEnemies(unit);
  if(missionTryExit(unit,budget,forbidden)) return;
  const threats=missionThreatSources(unit);
  const path=missionExitPath(unit,Infinity,threats,forbidden);
  if(path?.length){ missionFollowFleePath(unit,path.slice(0,budget),"file vers la sortie"); return; }
  const away=missionBestPath(unit,budget,cell=>missionMinDistance(cell,threats),forbidden);
  if(away.length) missionFollowFleePath(unit,away,"se terre");
  else missionLog(unit.character.name+" ne trouve aucun chemin sûr et reste sur place.","move");
}

// 3 : Feu à volonté sur l'ennemi le plus proche, sinon il reste sur place.
function missionPanicFire(unit){
  const e=game.mission.engine,threats=missionThreatSources(unit);
  const target=[...threats].sort((a,b)=>e.axialDistance(unit,a)-e.axialDistance(unit,b))[0];
  const distance=target?e.axialDistance(unit,target):0;
  if(target&&e.isRangedWeapon(e.weaponTemplate(e.activeWeaponItem(unit)))&&e.canAttackAtDistance(unit,distance,"ranged")&&missionLineOfSight(unit,target)){
    performMissionAttack(unit,target,"ranged",distance);
    return;
  }
  missionLog(unit.character.name+" reste tétanisé sur place.","move");
}

// Reprise de contrôle — En fuite V1, au début de l'activation. Retourne true si l'activation est consommée.
function resolveMissionFleeingActivation(unit){
  const e=game.mission.engine;
  unit.fleeTurn=(unit.fleeTurn||0)+1;
  const recovery=e.rollRecovery(unit,nearestActiveMissionEnemy(unit),unit.fleeTurn,missionUnits());
  const detail=" (reprise "+Math.round(recovery.p)+" %"+missionAuraNote(recovery.aura,recovery.auraFrom,recovery.whip)+", jet "+recovery.roll+")";
  if(recovery.recovered){
    unit.fleeing=false;unit.fleeTurn=0;
    missionLog(unit.character.name+" reprend ses esprits"+detail+".","turn");
    MercenairesProgression.recordRecovery(unit);
    return false;
  }
  const budget=2*e.movementBase(unit),behavior=e.rollFleeBehavior();
  missionLog(unit.character.name+" reste en fuite"+detail+" : "+["Course effrénée","Cachons-nous","Feu à volonté"][behavior-1]+".","bad");
  unit.movementRemaining=budget;unit.attackAvailable=false;unit.quickAvailable=false;
  if(behavior===1) missionRunAway(unit,budget);
  else if(behavior===2) missionSeekCover(unit,budget);
  else missionPanicFire(unit);
  unit.movementRemaining=0;
  return true;
}

function resolvePlayerMissionAttack(a,d,mode,distance){
  const m=game.mission;
  if(!missionCanAttack(a,d,mode)){ missionLog("Cible hors portée ou arme incompatible.","bad"); return; }
  a.attackAvailable=false;
  // Attaquer à deux mains : il frappe fort, mais perd l'esquive de la main libre jusqu'à son prochain tour.
  if(m.twoHands&&mode==="melee"&&m.engine.canGripTwoHands(a)){
    a.twoHandGrip=true;
    missionLog(a.character.name+" empoigne "+(m.engine.activeWeaponItem(a)?.name||"son arme")+" à deux mains.","info");
  }
  m.mode=null;m.twoHands=false;
  performMissionAttack(a,d,mode,distance,null,{chosen:true});
  if(missionActiveUnitLost()) return;
  renderMission();
}

function handleMissionHexClick(q,r){
  const m=game.mission,u=missionActiveUnit();
  if(m?.phase==="deploy"&&!m.over){ handleMissionDeployClick(q,r); return; }
  if(!m||m.phase!=="player"||!u||m.over) return;

  // Un ennemi caché n'est pas là pour le joueur (brouillard de guerre) : on peut cliquer sa case.
  const clicked=missionUnitAtCell(q,r,x=>x.alive&&missionShownToPlayer(x));

  if(m.mode==="move"&&!clicked){
    const path=shortestMissionPath(u,{q,r},u),cost=path?missionPathCost(path,u):Infinity;
    const second=cost>u.movementRemaining&&missionCanSecondMove(u)&&cost<=u.movementRemaining+m.engine.movementBase(u);
    if(path&&(cost<=u.movementRemaining||second)){
      m.mode=null;
      if(second) missionTakeSecondMove(u);
      const moved=moveMissionUnitAlongPath(u,path);
      if(moved) missionLog(u.character.name+" se déplace de "+missionCases(moved)+".","move");
      if(missionActiveUnitLost()) return;
      renderMission();
    }
    return;
  }

  if(m.mode==="dismount"){
    if(!clicked&&dismountMission(u,{q,r})){ m.mode=null; renderMission(); }
    return;
  }

  const teleport=missionTeleportMode();
  if(teleport){
    if(useMissionPotion(u,teleport,{q,r})){
      m.mode=null;
      if(missionActiveUnitLost()) return;
      renderMission();
    }
    return;
  }

  if(m.mode==="venom"){
    if(clicked&&clicked.team!==u.team){
      m.mode=null;
      spitMissionVenom(u,clicked);
      if(missionActiveUnitLost()) return;
      renderMission();
    }
    return;
  }

  const spellCode=missionSpellMode();
  if(spellCode){
    const spell=missionMagic()?.spell(spellCode);
    if(spell?.effet==="deplacement_force"||spell?.effet==="degats_paire"){ handleMissionTwoStepSpell(spell,q,r,clicked); return; }
    const target=spell?.cible==="case"||spell?.cible==="case_vide"?{q,r}:spell?.cible==="soi"?missionSpellUnit()
      :spell?.cible==="mort"?missionUnits().find(x=>missionMagic().isCorpse(x)&&x.q===q&&x.r===r):clicked;
    if(target) castPlayerMissionSpell(target);
    return;
  }

  if(!clicked||clicked.team!=="enemy") return;
  const distance=m.engine.axialDistance(u,clicked);
  const victim=missionAimed(clicked);

  if(m.mode==="mountMelee"){
    const horse=m.engine.mountOf?.(u);
    if(!horse?.attackAvailable||!missionCanAttack(horse,victim,"melee")) return;
    horse.attackAvailable=false;
    m.mode=null;
    performMissionAttack(horse,victim,"melee",m.engine.axialDistance(horse,victim),null,{chosen:true});
    if(missionActiveUnitLost()) return;
    renderMission();
    return;
  }
  if(m.mode==="melee"){
    // Hors d'atteinte : il s'approche d'abord, par le plus court chemin, puis frappe s'il le peut encore.
    const approach=missionCanAttack(u,victim,"melee")?null:missionMeleeApproach(u,victim);
    if(approach){
      const moved=moveMissionUnitAlongPath(u,approach.path);
      if(moved) missionLog(u.character.name+" s’approche de "+victim.character.name+" ("+missionCases(moved)+").","move");
      if(missionActiveUnitLost()) return;
      if(!victim.alive||!missionCanAttack(u,victim,"melee")){ m.mode=null; renderMission(); return; }
      resolvePlayerMissionAttack(u,victim,"melee",m.engine.axialDistance(u,victim));
      return;
    }
    resolvePlayerMissionAttack(u,victim,"melee",distance);
  }else if(m.mode==="ranged"){
    resolvePlayerMissionAttack(u,clicked,"ranged",distance);
  }else if(m.mode==="charge"){
    const charge=missionChargeIfClear(u,victim);
    if(!charge) return;

    u.attackAvailable=false;u.movementRemaining=0;m.mode=null;
    performMissionCharge(u,victim,charge,{chosen:true});
    if(missionActiveUnitLost()) return;
    renderMission();
  }
}

// Activation hexagonale V1 : l'Attaque peut être sacrifiée pour une seconde action de Mouvement.
function missionCanSecondMove(u){ return Boolean(u?.attackAvailable&&!u.secondMove); }
function missionTakeSecondMove(u){
  u.attackAvailable=false;
  u.secondMove=true;
  u.movementRemaining+=game.mission.engine.movementBase(u);
  missionLog(u.character.name+" renonce à attaquer pour un second mouvement.","move");
}
function missionSecondMove(){
  const u=missionActiveUnit(),m=game.mission;
  if(!missionCanSecondMove(u)||m.phase!=="player"||m.over) return;
  missionTakeSecondMove(u);
  m.mode="move";
  renderMission();
}
// Un seul bouton Déplacer (Idan, 2026-11-14 : « On vire le bouton second mouvement (c'est juste le mouvement déplacer qui
// change une fois qu'on a fait le 1er déplacement) » ; « On peut également faire les deux mouvements d'un coup (on voit deux
// zones de couleurs différentes) ») : la zone du mouvement qui reste (near), puis celle du second mouvement, au prix de
// l'attaque (far).
function missionCanMove(u){ return Boolean(u)&&(u.movementRemaining>0||missionCanSecondMove(u)); }
function missionMoveZones(u){
  const near=missionReachablePaths(u,u.movementRemaining);
  const far=missionCanSecondMove(u)?missionReachablePaths(u,u.movementRemaining+game.mission.engine.movementBase(u)):new Map();
  return {near,far};
}

function switchMissionWeapon(){
  const u=missionActiveUnit(),m=game.mission;
  if(!u||!u.quickAvailable||m.phase!=="player"||m.over) return;
  if(m.engine.switchWeaponSet(u)){
    u.quickAvailable=false;
    const item=m.engine.activeWeaponItem(u);
    missionLog(u.character.name+" passe au set "+u.activeSet+" : "+(item?.name||"arme inconnue")+".","gear");
    renderMission();
  }
}

// Armes à feu — recharge V1 : une Action rapide recharge une arme tenue.
function reloadMissionWeapon(){
  const u=missionActiveUnit(),m=game.mission;
  if(!u||!u.quickAvailable||m.phase!=="player"||m.over) return;
  const item=m.engine.reload(u);
  if(!item) return;
  u.quickAvailable=false;
  missionLog(u.character.name+" recharge son "+item.name+".","gear");
  renderMission();
}

// Magie (doc 12 ; Idan, 2026-10-25) : les sorts connus se lancent depuis la barre de sorts, en action rapide ou
// principale ; règles et tirages dans game-core/magic.js. Le mana se dépense sur le personnage et se recharge au camp.
function missionMagic(){
  const m=game.mission;
  if(!m) return null;
  if(m.magic===undefined) m.magic=typeof MercenairesMagic!=="undefined"
    ?MercenairesMagic.createMagicRules({reference:game.referenceData,combat:m.engine}):null;
  return m.magic;
}
function missionSpellMode(){
  const mode=String(game.mission?.mode||"");
  return mode.startsWith("spell:")?mode.slice(6):null;
}
// Qui lance le sort choisi : l'actif, ou sa monture (un sort de la monture, dans la barre de sorts de son cavalier).
function missionSpellUnit(){
  const m=game.mission,u=missionActiveUnit();
  return m?.spellCaster==="mount"&&missionSpellMode()?(m.engine.mountOf?.(u)||u):u;
}
function missionSelf(unit){ return missionFeminine(unit)?"elle-même":"lui-même"; }

// Bouton de test (Idan, 2026-10-25 : « pour tester ») : toute l'escouade connaît tous les sorts écrits (Vie, Feu…), au
// niveau 1, pour ce combat seulement ; le grimoire des personnages ne change pas. Le mana, lui, est bien dépensé.
function teachMissionTestSpells(){
  const m=game.mission,magic=missionMagic();
  if(!m||m.over||!magic||m.testSpells) return;
  m.testSpells=true;
  for(const u of m.players) u.spells=magic.spells.map(s=>({code:s.code,name:s.nom,school:s.ecole,mastery:1}));
  const schools=[...new Set(magic.spells.map(s=>s.ecole))];
  missionLog("Test : votre escouade connaît tous les sorts ("+schools.join(", ")+", niveau 1) pour ce combat.","magic");
  renderMission();
}

// Constitution (doc 08) : chaque PV réellement rendu compte pour le mercenaire soigné.
// Flétrissement (Nécromancie) : plus aucun PV rendu tant qu'il dure.
function healMissionUnit(unit,amount){
  if(unit.withered) return 0;
  const before=unit.hp;
  unit.hp=Math.min(unit.pvMax,unit.hp+amount);
  const healed=Math.max(0,unit.hp-before);
  if(healed){ MercenairesProgression.recordHeal(unit,healed); missionFx(unit); }
  return healed;
}
function missionWitherNote(unit){ return unit?.withered?" — flétri"+(missionFeminine(unit)?"e":"")+", aucun soin":""; }
// source : le lanceur (ou le porteur de l'arme enflammée), pour la réputation et le Charisme ; element : la résistance
// qui progresse chez la cible (doc 08).
function damageMissionUnitBySpell(unit,amount,source=null,element=null,how=null){
  if(!amount) return;
  if(source&&source.team!==unit.team) missionAlert(unit.team,source);
  const wasUp=unit.alive!==false;
  unit.hp-=amount;
  if(unit.decoy){ dissipateMissionDecoy(unit); return; }
  unit.damageTaken=(Number(unit.damageTaken)||0)+amount;
  // Le feu bloque la régénération (sang de troll) à sa prochaine activation.
  if(element==="feu"&&amount>0) unit.burned=true;
  if(unit.hp<=0){ unit.alive=false; missionLog(unit.character.name+" est hors combat.","death"); }
  if(wasUp&&unit.alive===false) noteMissionDown(unit,source,missionSpellCause(unit,source,element,how));
  game.mission.engine.wake(unit,amount);
  missionAfterStrike(unit,true);
  missionFx(unit,wasUp&&!unit.alive?"Hors combat":"",wasUp&&!unit.alive?"down":"");
  MercenairesProgression.recordSpellDamage(source,unit,amount,{element,down:wasUp&&!unit.alive});
}

// Lance un sort et applique son résultat (joueur et IA) : action, mana, PV, effets, journal.
// extra : {destination} (Déplacement) ou {second} (Entrechoc).
// Le sort en cours de résolution (le Mémorial : la cause d'une mort par un sort, ou par son propre sort qui se retourne).
function resolveMissionSpell(caster,target,code,extra={}){
  const m=game.mission,before={spell:m?.castingSpell,by:m?.castingBy};
  if(m){ m.castingSpell=missionMagic()?.spell(code)?.nom||null; m.castingBy=caster; }
  try{ return resolveMissionSpellNow(caster,target,code,extra); }
  finally{ if(m){ m.castingSpell=before.spell; m.castingBy=before.by; } }
}
function resolveMissionSpellNow(caster,target,code,extra={}){
  const m=game.mission,magic=missionMagic(),spell=magic?.spell(code);
  if(!spell) return null;
  if(spell.cible==="soi") target=caster;
  // Un sort qui vise un cavalier ennemi (Idan, 2026-11-07) : le jet du tir décide qui, du cheval ou de l'homme, le prend.
  if(spell.toucher==="distance"&&target?.character&&target.team!==caster.team&&m.engine.mountOf?.(target)){
    const shot=m.engine.rollShotTarget(target);
    missionLog(spell.nom+" sur "+target.character.name+", à cheval : "+(shot.mount?"le cheval":"le cavalier")+" est dans la ligne ("+missionPercent(shot.p)+" pour le cheval, jet "+shot.roll+").","info");
    target=shot.target;
  }
  // Un sort qui vole comme une flèche : l'Esquive du terrain de la cible compte (doc 04).
  const out=magic.cast(caster,target,code,{units:missionUnitsWithMounts(),cellFree:missionCellFree(spell.cible==="mort"?{q:target.q,r:target.r}:target),lineOfSight:missionLineOfSight(caster,target),
    terrainDodge:spell.toucher==="distance"&&target?.character?missionTerrainDodge(caster,target):0,
    destination:extra.destination,destinationFree:extra.destination?missionCellFree(extra.destination):undefined,
    second:extra.second,secondLineOfSight:extra.second?missionLineOfSight(caster,extra.second):true});
  if(!out.ok){ missionLog(out.reason,"bad"); return out; }
  if(spell.action==="rapide") caster.quickAvailable=false; else caster.attackAvailable=false;
  caster.character.mana=Math.max(0,Math.round((magic.currentMana(caster)-out.cost)*100)/100);
  // XP du sort, de son école, de la Puissance magique, de la Réserve de mana et de la Chance (doc 12, étape 3).
  // Magie en armure (Idan, 2026-11-09) : un sort raté alors que l'équipement gêne encore (out.armor : le malus restant).
  const learn=effect=>MercenairesProgression.recordSpell(caster,{code,school:spell.ecole,success:out.success,effect,
    mana:out.cost,critical:out.critical,fumble:out.fumble,hindered:Number(out.armor)>0});
  const name=caster.character.name;
  const on=["case","case_vide","soi"].includes(spell.cible)?"":target===caster?" sur "+missionSelf(caster):" sur "+target.character.name;
  const detail=" ("+Math.round(out.p)+" %"+(out.armor?", équipement −"+Math.round(out.armor):"")+", jet "+out.roll+", "+out.cost+" mana)";
  if(!out.success){
    learn(false);
    missionLog(name+" rate "+spell.nom+on+detail+".","miss");
    missionFx(caster,"Sort raté","miss");
    if(out.fumble){
      if(out.selfDamage&&out.element){
        const hit=missionElementalHit(caster,out.element,out.selfDamage);
        missionLog("Échec critique ("+out.fumbleRoll+" > Chance) : le sort se retourne, "+name+" subit "
          +(hit.heal?"0 PV de "+out.element+", absorbés : +"+(hit.healed||0)+" PV":hit.damage+" PV de "+out.element)+missionProtectionNote(hit)+".","bad");
      }else{
        missionLog("Échec critique ("+out.fumbleRoll+" > Chance) : "+(out.selfDamage
          ?"le sort se retourne, "+name+" perd "+out.selfDamage+" PV."
          :"le sort se dissipe."),"bad");
        damageMissionUnitBySpell(caster,out.selfDamage);
      }
      checkMissionEnd();
    }
    return out;
  }
  const critical=out.critical?" Coup critique : dés au maximum ("+out.critRoll+" ≤ "+missionPercent(out.critChance)+").":"";
  // Vrai effet : PV soignés, dégâts qui passent la protection, effet posé ou poison purgé.
  let effect=true;
  if(spell.effet==="soin"){
    const healed=healMissionUnit(target,out.amount);
    effect=healed>0;
    missionLog(name+" lance "+spell.nom+on+detail+" : +"+healed+" PV"+(healed<out.amount?" (soin de "+out.amount+")"+missionWitherNote(target):"")+"."+critical,"magic");
  }else if(spell.effet==="soin_sur_duree"){
    target.regeneration={...out.effect};
    missionLog(name+" lance "+spell.nom+on+detail+" : un soin au début de chacune de ses "+out.effect.turns
      +" prochaines activations."+critical,"magic");
  }else if(spell.effet==="soin_de_zone"){
    const healed=missionMagic().unitsInZone(out.zone.center,out.zone.radius,missionUnits()).map(u=>[u,healMissionUnit(u,out.amount)]);
    effect=healed.some(([,hp])=>hp>0);
    missionLog(name+" lance "+spell.nom+" (rayon "+out.zone.radius+")"+detail+" : "+out.amount+" PV pour chacun"
      +(healed.length?" — "+healed.map(([u,hp])=>u.character.name+" +"+hp).join(", "):" — personne dans la zone")+"."+critical,"magic");
  }else if(spell.effet==="degats_sans_resistance"&&out.zone){
    // Lumière sacrée (Vie ; Idan, 2026-10-31) : la Restitution en cercle, sur chaque mort-vivant de la zone, les nôtres compris.
    const undead=magic.unitsInZone(out.zone.center,out.zone.radius,missionUnits()).filter(u=>magic.isUndead(u));
    missionLog(name+" lance "+spell.nom+" (rayon "+out.zone.radius+")"+detail+" : "+out.amount+" PV à chaque mort-vivant, sans aucune résistance"
      +(undead.length?" — "+undead.map(u=>u.character.name).join(", "):" — aucun mort-vivant dans la zone")+"."+critical,"damage");
    for(const u of undead) damageMissionUnitBySpell(u,out.amount,caster);
    effect=undead.length>0&&out.amount>0;
    checkMissionEnd();
  }else if(spell.effet==="degats_sans_resistance"){
    missionLog(name+" lance "+spell.nom+on+detail+" : "+out.amount+" PV, sans aucune résistance."+critical,"damage");
    damageMissionUnitBySpell(target,out.amount,caster);
    effect=out.amount>0;
    checkMissionEnd();
  }else if(spell.effet==="purge_poison"){
    game.mission.engine.purgePoison(target);
    missionLog(name+" lance "+spell.nom+on+detail+" : tous les poisons sont éliminés.","magic");
  }else if(spell.effet==="transfert_pv"){
    // Lien de vie (Vie ; Idan, 2026-10-31) : le lanceur donne ce qu'il faut (au plus les dés, en gardant 1 PV), l'allié reçoit × 1,5.
    const link=target.withered?{given:0,received:0}:magic.lifeLink(caster,target,out.amount,out.transfer.factor);
    caster.hp-=link.given;
    if(link.given) missionFx(caster,"−"+link.given,"damage");
    const healed=healMissionUnit(target,link.received);
    effect=healed>0;
    missionLog(name+" lance "+spell.nom+on+detail+" : "+name+" donne "+link.given+" PV, "+target.character.name+" en reçoit +"+healed
      +(link.given<out.amount?" (don de "+out.amount+" au plus)":"")+missionWitherNote(target)+"."+critical,"magic");
  }else if(spell.effet==="delivrance"){
    // Délivrance (Vie ; Idan, 2026-10-31) : fin de la peur (la fuite), de la paralysie, du gel et de la frénésie ; et des
    // états de l'Illusion : sommeil, désespoir, brouillage mental.
    const removed=out.delivrance||[];
    if(removed.includes("fuite")){ target.fleeing=false;target.fleeTurn=0; }
    if(removed.includes("paralysie")) target.paralyzed=null;
    if(removed.includes("gel")){ if(target.statMalus?.code==="freeze") target.statMalus=null; target.frozen=null; }
    if(removed.includes("frenesie")){
      const buffs={...(target.statBuffs||{})};
      delete buffs[target.frenzy?.code];
      target.statBuffs=buffs;target.frenzy=null;
    }
    if(removed.includes("sommeil")) target.asleep=null;
    if(removed.includes("brouillage")) target.mindFog=null;
    if(removed.includes("desespoir")){
      const magic=missionMagic();
      target.statBuffs=Object.fromEntries(Object.entries(target.statBuffs||{}).filter(([code])=>!magic?.spell(code)?.malus));
    }
    const LABELS={fuite:"de la peur",paralysie:"de la paralysie",gel:"du gel",frenesie:"de la frénésie",sommeil:"du sommeil",
      desespoir:"du désespoir",brouillage:"du brouillage mental"};
    effect=removed.length>0;
    missionLog(name+" lance "+spell.nom+on+detail+" : fin "+removed.map(x=>LABELS[x]).join(", ")+".","magic");
  }else if(spell.effet==="degats"&&spell.toucher==="distance"){
    const aim=" (toucher "+Math.round(out.pHit)+" %, jet "+out.hitRoll+(out.terrainDodge?", Esquive du terrain "+(out.terrainDodge>0?"+":"")+out.terrainDodge:"")+")";
    effect=false;
    if(out.deflected){
      missionLog(name+" lance "+spell.nom+on+detail+" : le projectile est dévié par le champ de protection ("+Math.round(out.pDeflect)+" %, jet "+out.deflectRoll+").","miss");
    }else if(out.hit){
      const hit=missionSpellHit(target,out,out.amount,caster);
      effect=hit.damage>0;
      missionLog(name+" lance "+spell.nom+on+detail+" : touché"+aim+", "+hit.label+hit.note+". "
        +target.character.name+" reste à "+Math.max(0,target.hp)+" PV."+critical,"damage");
    }else if(out.stray){
      missionLog(name+" lance "+spell.nom+on+detail+" : raté"+aim+" ; le sort part dans la ligne de tir et atteint "
        +out.stray.unit.character.name+" par accident ("+Math.round(out.stray.p)+" %, jet "+out.stray.roll+") !","bad");
      const hit=missionSpellHit(out.stray.unit,out,out.amount,caster);
      missionLog(out.stray.unit.character.name+" subit "+hit.label+hit.note+".","damage");
    }else{
      missionLog(name+" lance "+spell.nom+on+detail+" : raté"+aim+".","miss");
    }
    checkMissionEnd();
  }else if(spell.effet==="degats"){
    // Sans jet de toucher : Décharge électrique au contact, Foudre qui tombe du ciel, Attraction et Projection.
    const hit=missionSpellHit(target,out,out.amount,caster);
    effect=hit.damage>0;
    missionLog(name+" lance "+spell.nom+on+detail+" : "+hit.label+hit.note+". "
      +target.character.name+" reste à "+Math.max(0,target.hp)+" PV."+critical,"damage");
    if(out.move&&target.alive){ missionForcedMove(target,out,caster); effect=true; }
    // Écrasement (Télékinésie ; Idan, 2026-10-31) : il ne pourra pas se déplacer à sa prochaine activation.
    if(out.immobilise&&target.alive){
      target.pinned={turns:out.immobilise};
      missionLog(target.character.name+" est écrasé"+(missionFeminine(target)?"e":"")+" : pas de déplacement à sa prochaine activation.","magic");
      effect=true;
    }
    checkMissionEnd();
  }else if(spell.effet==="degats_paire"){
    // Entrechoc : les deux ennemis, chacun avec sa propre armure.
    effect=false;
    const lines=[target,out.second].map(u=>{
      const hit=missionSpellHit(u,out,out.amount,caster);
      if(hit.damage>0) effect=true;
      return u.character.name+" : "+hit.label+hit.note;
    });
    missionLog(name+" lance "+spell.nom+" sur "+target.character.name+" et "+out.second.character.name+detail+" — "+lines.join(" ; ")+"."+critical,"damage");
    checkMissionEnd();
  }else if(spell.effet==="deplacement_force"){
    const to=out.move.destination;
    target.q=to.q;target.r=to.r;
    missionLog(name+" lance "+spell.nom+on+detail+" : "+target.character.name+" est déplacé"+(missionFeminine(target)?"e":"")+" d’une case.","magic");
  }else if(spell.effet==="paralysie"){
    // Paralysie (Foudre ; Idan, 2026-10-31) : la cible résiste (Constitution + protection contre la foudre − Maîtrise / 2)
    // ou perd sa prochaine activation.
    const p=out.paralysis,test=" (résistance "+Math.round(p.resist)+" %, jet "+p.roll+")";
    if(p.resisted){
      effect=false;
      missionLog(name+" lance "+spell.nom+on+detail+" : "+target.character.name+" résiste"+test+".","miss");
      missionFx(target,"Résiste","miss");
      MercenairesProgression.recordSpellResisted(target,caster);
    }else{
      target.paralyzed={turns:p.turns};
      missionLog(name+" lance "+spell.nom+on+detail+" : "+target.character.name+" est paralysé"+(missionFeminine(target)?"e":"")
        +test+" et perdra sa prochaine activation.","magic");
      missionFx(target,"Paralysé"+(missionFeminine(target)?"e":""),"miss");
    }
  }else if(spell.effet==="sommeil"){
    // Sommeil (Illusion ; Idan, 2026-10-31, chiffres de JC3) : la cible résiste (Volonté − Maîtrise / 2) ou s'endort.
    const p=out.sleep,test=" (résistance "+Math.round(p.resist)+" %, jet "+p.roll+")";
    if(p.resisted){
      effect=false;
      missionLog(name+" lance "+spell.nom+on+detail+" : "+target.character.name+" résiste"+test+".","miss");
      missionFx(target,"Résiste","miss");
      MercenairesProgression.recordSpellResisted(target,caster);
    }else{
      target.asleep={turns:p.turns};
      missionLog(name+" lance "+spell.nom+on+detail+" : "+target.character.name+" s’endort"+test+" et perdra ses "
        +(p.turns>1?p.turns+" prochaines activations":"prochaine activation")+", sauf si on "+(missionFeminine(target)?"la":"le")+" blesse.","magic");
      missionFx(target,"Endormi"+(missionFeminine(target)?"e":""),"miss");
    }
  }else if(spell.effet==="brouillage"){
    // Brouillage mental (Illusion) : ses sorts réussissent moins souvent pendant ses prochaines activations.
    const f=out.mindFog;
    target.mindFog={code:f.code,malus:f.malus,turns:f.turns};
    missionLog(name+" lance "+spell.nom+on+detail+" : −"+f.malus+" % de réussite pour ses sorts (Volonté × "
      +(Math.round(f.will*100)/100).toLocaleString("fr-FR")+"), pendant ses "+f.turns+" prochaines activations.","magic");
    missionFx(target,"Brouillé"+(missionFeminine(target)?"e":""),"miss");
  }else if(spell.effet==="nuee"){
    // Nuée d'insectes (Invocation) : les ennemis déjà dans la zone sont piqués tout de suite.
    const sw=out.swarm,swarm={casterId:caster.id,team:caster.team,code:sw.code,center:out.zone.center,radius:out.zone.radius,
      untilTurn:m.turn+sw.turns,stats:sw.stats,value:sw.value,unit:sw.unit};
    m.swarms=[...(m.swarms||[]),swarm];
    const stung=magic.unitsInZone(swarm.center,swarm.radius,missionUnits()).filter(x=>x.team!==caster.team);
    missionLog(name+" lance "+spell.nom+" (rayon "+swarm.radius+", "+sw.turns+" tours)"+detail+" : −"+Math.abs(sw.value)+" % de "+sw.stats.join(" et de ")
      +" pour les ennemis dans la nuée"+(stung.length?"":" — personne pour l’instant")+".","magic");
    for(const x of stung) missionSwarmSting(x,swarm);
    effect=true;
  }else if(spell.effet==="bannissement"){
    // Bannissement (Invocation) : l'invocation ennemie disparaît, avec tout son groupe (une meute compte pour une).
    if(target.decoy){ dissipateMissionDecoy(target,"banni par "+name); }
    else{
      const group=missionUnits().filter(x=>x.summon&&x.alive&&!x.offMap&&x.summon.group===target.summon.group);
      dismissMissionSummons(group,name+" lance "+spell.nom+on+detail+" : le sort renvoie "+missionSummonLabel(group,false));
    }
    effect=true;
    checkMissionEnd();
  }else if(spell.effet==="double"){
    // Création de double (Illusion) : un nouveau double remplace le précédent.
    for(const old of missionUnits().filter(u=>u.decoy&&u.alive&&u.summon?.casterId===caster.id)) dissipateMissionDecoy(old,"un nouveau double le remplace");
    addMissionDecoy(caster,out.decoy.cell);
    missionLog(name+" lance "+spell.nom+detail+" : un double de "+name+" apparaît ; les ennemis le prennent pour "
      +(missionFeminine(caster)?"elle":"lui")+".","magic");
  }else if(spell.effet==="lancer_arme"){
    // Lancer d'arme (Télékinésie ; Idan, 2026-10-31) : l'arme part, frappe et revient dans la main.
    const t=out.throw;
    if(t?.wound) damageMissionUnitBySpell(target,t.damage,caster,t.type);
    effect=Boolean(t?.wound&&t.damage>0);
    missionLog(name+" lance "+spell.nom+on+detail+" : "+(t?(t.weapon+" part et revient — "+(t.wound?t.damage+" PV "+t.type+"s":"l’armure encaisse")
      +missionResistanceNote({matchup:{type:t.type},resistance:t.resistance})):"rien à lancer")+"."+critical,"damage");
    checkMissionEnd();
  }else if(spell.effet==="onde_de_choc"){
    // Onde de choc : chacun repoussé à son tour, choc s'il heurte quelque chose.
    const waves=(out.waves||[]).filter(w=>w.unit.alive);
    missionLog(name+" lance "+spell.nom+detail+" : "+(waves.length?waves.length+" personnage"+(waves.length>1?"s":"")+" repoussé"+(waves.length>1?"s":""):"personne autour")+".","magic");
    for(const w of waves) if(w.unit.alive) missionForcedMove(w.unit,{move:{kind:"repousse",cells:w.cells,chocAmount:out.move?.chocAmount||0},physical:out.physical},caster);
    effect=waves.length>0;
    checkMissionEnd();
  }else if(spell.effet==="bond"){
    // Bond : un saut, pas un déplacement ; ni attaque d'opportunité ni mouvement dépensé.
    caster.q=out.leap.to.q;caster.r=out.leap.to.r;
    missionFx(caster,"","",out.leap.to);
    missionLog(name+" lance "+spell.nom+detail+" : "+(missionFeminine(caster)?"elle":"il")+" bondit de "+out.leap.distance+" case"+(out.leap.distance>1?"s":"")+".","move");
  }else if(spell.effet==="prison_de_glace"){
    // Prison de glace (Eau ; Idan, 2026-10-31) : la cible résiste (Constitution + protection contre le froid − Maîtrise / 2)
    // ou se fige : elle perd ses activations et ne subit que la moitié des dégâts.
    const f=out.frozen,test=" (résistance "+Math.round(f.resist)+" %, jet "+f.roll+")";
    if(f.resisted){
      effect=false;
      missionLog(name+" lance "+spell.nom+on+detail+" : "+target.character.name+" résiste"+test+".","miss");
      missionFx(target,"Résiste","miss");
      MercenairesProgression.recordSpellResisted(target,caster);
    }else{
      target.frozen={turns:f.turns,factor:f.factor};
      missionLog(name+" lance "+spell.nom+on+detail+" : "+target.character.name+" est figé"+(missionFeminine(target)?"e":"")+" dans la glace"+test
        +" pour "+f.turns+" activation"+(f.turns>1?"s":"")+" ; "+(missionFeminine(target)?"elle":"il")+" ne subit que la moitié des dégâts.","magic");
      missionFx(target,"Figé"+(missionFeminine(target)?"e":""),"miss");
    }
  }else if(spell.effet==="blizzard"){
    const b={casterId:caster.id,center:out.zone.center,radius:out.zone.radius,untilTurn:m.turn+out.blizzard.turns,
      effect:{code:out.blizzard.code,element:out.blizzard.element,factor:out.blizzard.factor,critical:false,turns:1},movement:out.blizzard.movement};
    m.blizzards=[...(m.blizzards||[]),b];
    missionLog(name+" lance "+spell.nom+" (rayon "+b.radius+", "+out.blizzard.turns+" tours)"+detail+" : la neige tombe, on n’y voit plus rien.","magic");
    effect=missionBlizzardWave(b)>0;
    checkMissionEnd();
  }else if(spell.effet==="rend_mana"){
    // Source vive (Eau ; Idan, 2026-10-31) : du mana pour un autre allié, sans dépasser sa réserve.
    const before=magic.currentMana(target),given=Math.max(0,Math.min(out.amount,magic.manaMax(target)-before));
    target.character.mana=Math.round((before+given)*100)/100;
    effect=given>0;
    missionLog(name+" lance "+spell.nom+on+detail+" : +"+Math.round(given)+" mana"+(given<out.amount?" (réserve pleine)":"")+"."+critical,"magic");
  }else if(spell.effet==="siphon_mana"){
    // Siphon d'âme (Nécromancie ; Idan, 2026-10-31) : le mana de la cible, au seul profit du lanceur.
    const s=out.siphon;
    target.character.mana=Math.round(Math.max(0,magic.currentMana(target)-s.taken)*100)/100;
    caster.character.mana=Math.round(Math.min(magic.manaMax(caster),magic.currentMana(caster)+s.gained)*100)/100;
    effect=s.taken>0;
    missionLog(name+" lance "+spell.nom+on+detail+" : "+target.character.name+" perd "+Math.round(s.taken)+" mana, "+name+" en récupère +"
      +Math.round(s.gained)+(s.gained<s.taken?" (réserve pleine)":"")+"."+critical,"magic");
    if(s.gained>0) missionFx(caster,"+"+Math.round(s.gained)+" mana","heal");
  }else if(spell.effet==="pacte_de_sang"){
    // Pacte de sang (Nécromancie) : des PV contre du mana, 1 PV gardé.
    const p=out.pact;
    caster.hp-=p.hp;
    caster.character.mana=Math.round(Math.min(magic.manaMax(caster),magic.currentMana(caster)+p.mana)*100)/100;
    effect=p.mana>0;
    if(p.hp) missionFx(caster,"−"+p.hp,"damage");
    missionLog(name+" lance "+spell.nom+detail+" : "+name+" sacrifie "+p.hp+" PV et regagne +"+p.mana+" mana"
      +(p.mana<out.amount?" (au plus "+out.amount+")":"")+"."+critical,"magic");
  }else if(spell.effet==="tempete"){
    // Tempête (Foudre ; Idan, 2026-10-31) : une première vague tout de suite, puis une à chaque nouveau tour.
    const storm={casterId:caster.id,code:spell.code,center:out.zone.center,radius:out.zone.radius,element:out.storm.element,
      factor:out.storm.factor,critical:out.storm.critical,turnsLeft:out.storm.turns};
    game.mission.storms=[...(game.mission.storms||[]),storm];
    missionLog(name+" lance "+spell.nom+" (rayon "+storm.radius+", "+storm.turnsLeft+" tours)"+detail+" : le ciel se charge au-dessus de la zone."+critical,"magic");
    effect=missionStormWave(storm)>0;
    checkMissionEnd();
  }else if(spell.effet==="peur"){
    // Peur : chaque ennemi de la zone teste son Courage contre la Maîtrise et la Volonté du lanceur.
    const zone=out.zone,foes=magic.unitsInZone(zone.center,zone.radius,missionUnits()).filter(u=>u.team!==caster.team);
    missionLog(name+" lance "+spell.nom+" (rayon "+zone.radius+")"+detail+(foes.length?" : la terreur gagne la zone.":" : personne dans la zone."),"magic");
    effect=false;
    for(const foe of foes){
      const c=m.engine.resolveFear(foe,caster,out.fear.mastery,missionUnits());
      if(!c) continue;
      const fear=" (Courage "+Math.round(c.pHold)+" %"+missionAuraNote(c.aura,c.auraFrom,c.whip)+", jet "+c.roll+")";
      if(!c.flees){ missionLog(foe.character.name+" tient bon"+fear+".","info"); MercenairesProgression.recordCourageHeld(foe); missionAuraHold(c); continue; }
      effect=true;
      missionLog(foe.character.name+" panique et prend la fuite"+fear+" !","bad");
      MercenairesProgression.recordIntimidation(caster,foe);
      applyMissionFlee(foe,caster);
    }
  }else if(spell.effet==="bonus_zone"){
    // Courage de masse, Avancée cachée : les alliés de la zone, lanceur compris (sur lui, l'activation en cours compte).
    const fx=out.effect,zone=out.zone,allies=magic.unitsInZone(zone.center,zone.radius,missionUnits()).filter(u=>u.team===caster.team);
    for(const ally of allies) ally.statBuffs={...(ally.statBuffs||{}),[fx.code]:{stats:fx.stats,value:fx.value,unit:fx.unit,turns:ally===caster?fx.turns-1:fx.turns}};
    effect=allies.length>0;
    missionLog(name+" lance "+spell.nom+" (rayon "+zone.radius+")"+detail+" : +"+fx.value+" de "+fx.stats.join(" et de ")+", pendant "+fx.turns+" tours"
      +(allies.length?" — "+allies.map(a=>a.character.name).join(", "):" — aucun allié dans la zone")+".","magic");
  }else if(spell.effet==="frenesie"){
    // Frénésie : ses 2 prochaines activations, même si le lanceur se vise ; la peur et la fuite cessent.
    const fx=out.effect;
    target.frenzy={code:fx.code,turns:fx.turns};
    target.statBuffs={...(target.statBuffs||{}),[fx.code]:{stats:fx.stats,value:fx.value,unit:fx.unit,turns:fx.turns}};
    const calmed=target.fleeing;
    if(calmed){ target.fleeing=false;target.fleeTurn=0; }
    missionLog(name+" lance "+spell.nom+on+detail+" : "+target.character.name+" entre en frénésie pour ses "+fx.turns+" prochaines activations (+"+fx.value
      +" % de Force, plus de peur"+(calmed?", fin de la fuite":"")+").","magic");
  }else if(spell.effet==="protection_projectiles"){
    target.projectileShield={code:out.effect.code,chance:out.effect.chance,untilTurn:m.turn+out.effect.turns};
    missionLog(name+" lance "+spell.nom+on+detail+" : "+out.effect.chance+" % de chances de dévier chaque projectile, pendant "+out.effect.turns+" tours.","magic");
  }else if(spell.effet==="degats_rebonds"){
    // Boule d'éclairs : chaque personnage de la chaîne, de moins en moins fort, avec sa propre protection.
    effect=false;
    const lines=out.chain.map(({unit,factor},k)=>{
      const hit=missionElementalHit(unit,out.element,Math.ceil(out.amount*factor-1e-9),caster);
      if(hit.damage>0&&unit!==caster) effect=true;
      return unit.character.name+" "+missionHitDelta(hit)+(k?" ("+Math.round(factor*100)+" %)":"");
    });
    missionLog(name+" lance "+spell.nom+on+detail+" : "+out.amount+" PV de "+out.element+(lines.length>1?", puis de moins en moins à chaque rebond":", sans rebond")
      +" — "+lines.join(", ")+"."+critical,"damage");
    checkMissionEnd();
  }else if(spell.effet==="degats_zone"){
    const zone=out.zone,drift=zone.precision&&!zone.precision.ok
      ?" ; elle dévie de "+zone.precision.deviation+" case"+(zone.precision.deviation>1?"s":"")+" (précision "+Math.round(zone.precision.p)+" %, jet "+zone.precision.roll+")"
      :zone.precision?" ; elle tombe où il faut (précision "+Math.round(zone.precision.p)+" %, jet "+zone.precision.roll+")":"";
    const victims=(zone.cells?magic.unitsInCells(zone.cells,missionUnits()):magic.unitsInZone(zone.center,zone.radius,missionUnits(),zone.minDistance))
      .filter(u=>u!==caster||spell.cible!=="soi");
    effect=false;
    const lines=victims.map(u=>{
      const amount=zone.cells?out.amount:Math.ceil(out.amount*magic.zoneFactor(zone,m.engine.axialDistance(zone.center,u))-1e-9);
      const hit=missionElementalHit(u,out.element,amount,caster);
      if(hit.damage>0&&u!==caster) effect=true;
      return u.character.name+" "+missionHitDelta(hit);
    });
    const shape=zone.shape==="cone"?" (cône de "+zone.length+" cases)":zone.cells?" (ligne de "+zone.length+" cases)":" (rayon "+zone.radius+")";
    missionLog(name+" lance "+spell.nom+shape+detail+drift+" : "+out.amount+" PV de "+out.element
      +(zone.degressive?" au centre, moins vers le bord":" pour chacun")+(lines.length?" — "+lines.join(", "):" — personne dans la zone")+"."+critical,"damage");
    checkMissionEnd();
  }else if(spell.effet==="degats_sur_duree"){
    // Embrasement : ne se cumule pas, le relancer remplace le précédent.
    target.burning={...out.effect,casterId:caster.id};
    missionLog(name+" lance "+spell.nom+on+detail+" : "+target.character.name+" prend feu et brûlera au début de ses "+out.effect.turns
      +" prochaines activations."+critical,"magic");
  }else if(spell.effet==="malediction"){
    // Malédiction (Nécromancie) : ne se cumule pas, la relancer remplace la précédente.
    target.cursed={...out.effect,casterId:caster.id};
    missionLog(name+" lance "+spell.nom+on+detail+" : "+target.character.name+" est maudit"+(missionFeminine(target)?"e":"")
      +" et souffrira au début de ses "+out.effect.turns+" prochaines activations."+critical,"magic");
  }else if(spell.effet==="aura_de_feu"){
    target.torch={...out.effect,casterId:caster.id};
    missionLog(name+" lance "+spell.nom+on+detail+" : "+target.character.name+" s’embrase ; ses voisins ennemis brûleront au début de ses "
      +out.effect.turns+" prochaines activations."+critical,"magic");
  }else if(spell.effet==="mur_de_flammes"){
    const wall={cells:out.wall.cells,untilTurn:m.turn+out.wall.turns,effect:out.wall.effect,casterId:caster.id};
    m.flameWalls=[...(m.flameWalls||[]),wall];
    missionLog(name+" lance "+spell.nom+" ("+wall.cells.length+" cases)"+detail+" : un mur de feu, jusqu’au tour "+wall.untilTurn+".","magic");
  }else if(spell.effet==="arme_elementaire"){
    target.weaponEnchant={...out.effect};
    missionLog(name+" lance "+spell.nom+on+detail+" : chaque coup qui touche ajoute "+missionElementSome(out.effect.element)+", pendant "+out.effect.turns+" tours."+critical,"magic");
  }else if(spell.effet==="protection_elementaire"){
    const shields=Object.fromEntries((out.effect.elements||[out.effect.element]).map(el=>[el,{code:out.effect.code,bonus:out.effect.bonus,turns:out.effect.turns}]));
    target.elementalBonus={...(target.elementalBonus||{}),...shields};
    const names=(out.effect.elements||[out.effect.element]).map(missionElementThe);
    const against=names.length>1?names.slice(0,-1).join(", ")+" et "+names.at(-1):names[0];
    missionLog(name+" lance "+spell.nom+on+detail+" : +"+out.effect.bonus+" de protection contre "+against+", pendant "+out.effect.turns+" tour"+(out.effect.turns>1?"s":"")+".","magic");
  }else if(spell.effet==="terrain_infranchissable"){
    m.terrain=[...(m.terrain||[]),{q:out.terrain.q,r:out.terrain.r,untilTurn:m.turn+out.terrain.turns}];
    missionLog(name+" lance "+spell.nom+detail+" : la case devient infranchissable pendant "+out.terrain.turns+" tours.","magic");
  }else if(spell.effet==="brouillard"){
    // Les cases hors de la carte sont perdues ; un nouveau brouillard remplace l'ancien sur les mêmes cases.
    const cells=out.fog.cells.filter(c=>validMissionHex(c.q,c.r)),same=f=>cells.some(c=>c.q===f.q&&c.r===f.r);
    m.fog=[...(m.fog||[]).filter(f=>!same(f)),...cells.map(c=>({q:c.q,r:c.r,untilTurn:m.turn+out.fog.turns}))];
    effect=cells.length>0;
    missionLog(name+" lance "+spell.nom+detail+" : un rideau de brouillard de "+cells.length+" cases coupe la ligne de vue pendant "
      +out.fog.turns+" tours.","magic");
  }else if(spell.effet==="bonus_caracteristiques"){
    // Sur soi-même, l'activation en cours compte comme la première (Force de titan, puis frapper dans la foulée).
    const fx=out.effect,self=target===caster,turns=self?fx.turns-1:fx.turns;
    target.statBuffs={...(target.statBuffs||{}),[fx.code]:{stats:fx.stats,value:fx.value,unit:fx.unit,turns}};
    // Robustesse de l'ours : plus de Constitution, donc plus de PV max, et autant de PV.
    if(fx.stats.includes("Constitution")) missionRefreshMaxHp(target);
    const sign=fx.value<0?"−":"+",amount=sign+Math.abs(fx.value)+(fx.unit==="pourcentage"?" % de ":" de ");
    const when=self?(fx.turns>1?"pour cette activation et la suivante":"pour cette activation")
      :(fx.turns>1?"pour ses "+fx.turns+" prochaines activations":"pour sa prochaine activation");
    missionLog(name+" lance "+spell.nom+on+detail+" : "+amount+fx.stats.join(" et de ")+", "+when+".","magic");
  }else if(spell.effet==="crachat_venin"){
    // Le tir demande l'action rapide : il sert aux prochaines activations de la cible, même si le lanceur se vise.
    target.venom={...out.effect};
    missionLog(name+" lance "+spell.nom+on+detail+" : "+(target===caster?name:target.character.name)+" pourra cracher du venin (action rapide, "
      +out.effect.min+" à "+out.effect.max+" cases) "+(out.effect.turns>1?"pendant ses "+out.effect.turns+" prochaines activations":"à sa prochaine activation")+".","magic");
  }else if(spell.effet==="bourbier"){
    const f=out.mire,same=x=>x.q===f.q&&x.r===f.r;
    m.mire=[...(m.mire||[]).filter(x=>!same(x)),{q:f.q,r:f.r,untilTurn:m.turn+f.turns}];
    const stuck=missionUnits().find(x=>x.alive&&!x.offMap&&same(x));
    missionLog(name+" lance "+spell.nom+detail+" : la case devient un bourbier pendant "+f.turns+" tours"
      +(stuck?" ; "+stuck.character.name+" y est pris"+(missionFeminine(stuck)?"e":""):"")+".","magic");
  }else if(spell.effet==="transposition"){
    // Sans attaque d'opportunité : ce n'est pas un déplacement.
    const {from,to}=out.swap;
    caster.q=to.q;caster.r=to.r;target.q=from.q;target.r=from.r;
    missionLog(name+" lance "+spell.nom+on+detail+" : ils échangent leurs places.","magic");
  }else if(spell.effet==="resurrection"){
    raiseMissionDead(caster,target,out,detail);
  }else if(spell.effet==="invocation"){
    effect=summonMissionCreature(caster,spell,out,detail);
  }else if(spell.effet==="drain_de_vie"){
    // Sur soi : l'activation en cours compte comme la première.
    const fx=out.effect;
    caster.lifeDrain={code:fx.code,percent:fx.percent,turns:fx.turns-1};
    missionLog(name+" lance "+spell.nom+detail+" : "+fx.percent+" % des PV que ses coups d’arme au corps à corps retirent lui reviennent, "
      +(fx.turns>1?"pour cette activation et les "+(fx.turns-1)+" suivante"+(fx.turns>2?"s":""):"pour cette activation")+".","magic");
  }else if(spell.effet==="fletrissement"){
    const fx=out.effect;
    target.withered={code:fx.code,turns:fx.turns};
    missionLog(name+" lance "+spell.nom+on+detail+" : "+target.character.name+" ne peut plus être soigné"+(missionFeminine(target)?"e":"")
      +" ni récupérer de PV pendant ses "+fx.turns+" prochaines activations.","magic");
  }else if(spell.effet==="malus_caracteristiques"){
    const fx=out.effect;
    target.statMalus={code:fx.code,stats:fx.stats,malus:fx.malus,turns:fx.turns};
    effect=fx.malus>0;
    missionLog(name+" lance "+spell.nom+on+detail+" : −"+fx.malus+" en "+fx.stats.join(" et en ")
      +(fx.protection?" (malus de "+fx.raw+", protection contre "+missionElementThe(fx.element)+" "+Math.round(fx.protection)+" %)":"")
      +", pendant "+fx.turns+" tour"+(fx.turns>1?"s":"")+".","magic");
  }
  learn(effect);
  return out;
}
// Case vide : ni personnage en jeu, ni flaque de magma.
function missionCellFree(target){
  if(!target||target.character) return true;
  return !missionUnitAtCell(target.q,target.r)&&!missionTerrainAt(target.q,target.r)
    &&!missionDecorBlocksMove(target.q,target.r);
}

// Invocations (Nécromancie ; Idan, 2026-10-28) : le joueur les joue (l'IA en combat automatique), dès le tour suivant ;
// chaque tour, le lanceur les garde (test de Charisme) et paie leur entretien, sinon elles disparaissent ; elles
// disparaissent aussi quand il tombe, et à la fin du combat (ni XP ni bilan). Une meute compte pour une seule invocation.
// unit.summon = {casterId, code, upkeep, group}.
function missionSummonArchetype(code){ return (game.referenceData?.summonArchetypes?.rows||[]).find(a=>a.code===code)||null; }
function addMissionSummon(caster,character,cell,summon){
  const m=game.mission;
  m.summonSeq=(m.summonSeq||0)+1;
  const pvMax=m.engine.maxHp({character,activeSet:1}),id="summon-"+m.summonSeq;
  // Comme tout le monde, elle arrive camouflée : le repérage du début de tour fait le reste.
  const unit={id,character,team:caster.team,q:cell.q,r:cell.r,isCaptain:false,isLieutenant:false,
    hp:pvMax,pvMax,alive:true,activeSet:1,prone:false,acted:true,movementRemaining:0,attackAvailable:false,quickAvailable:false,
    fleeing:false,fleeTurn:0,offMap:false,damageTaken:0,camouflaged:true,summon:{...summon,group:summon.group||id}};
  const army=caster.team==="player"?"players":"enemies",order=caster.team==="player"?"playerOrder":"enemyOrder";
  m[army].push(unit);
  m[order]=sortMissionInitiative([...m[order],unit],m.engine);
  return unit;
}
// Création de double (Illusion ; Idan, 2026-10-31) : une copie du mage (son allure, son équipement), à 1 PV, que les
// ennemis prennent pour une vraie cible. Il n'agit pas, ne réagit pas, ne coûte ni entretien ni test de Charisme ; il se
// dissipe dès qu'un coup ou un sort le touche, ou quand le mage tombe.
function addMissionDecoy(caster,cell){
  const src=caster.character;
  const character={...src,id:"decoy-"+src.id,name:src.name+" (double)",spells:[],mana:0};
  const unit=addMissionSummon(caster,character,cell,{casterId:caster.id,code:"decoy",upkeep:0});
  Object.assign(unit,{decoy:true,hp:1,pvMax:1,camouflaged:false});
  missionFx(unit,"Double","heal");
  return unit;
}
function dissipateMissionDecoy(unit,why="touché"){
  unit.alive=false;unit.offMap=true;unit.vanished=true;unit.movementRemaining=0;
  missionLog(unit.character.name+" se dissipe ("+why+").","magic");
}
// Zombie : share % des caractéristiques, des compétences et des PV max du mort ; il garde son arme et son armure.
// Avatar d'un ennemi (media/Avatars_Ennemis sur Hostinger, docs/DEPLOYMENT.md) : un de sa ligne et de son tier, un autre
// que ceux déjà tirés pour ce combat (used) tant qu'il en reste ; le chef, celui à son nom (name) ; sans avatar, son pion
// garde ses initiales.
function missionEnemyAvatar(character,arch,used=new Set(),name=null){
  const avatar=globalThis.MercenairesAvatarCatalog?.enemyAvatarFor(game.referenceData?.enemyAvatars,arch,{inUse:used,name});
  if(avatar){ used.add(avatar.id); character.avatar=avatar; }
  return character;
}
// La base d'un ennemi (missions.js, buildEnemies) : un personnage de son peuple et de sa culture, avec son avatar.
function missionEnemyBase(arch,used,who={}){
  return missionEnemyAvatar(createCharacter({forcedPeople:arch.peuple,forcedCulture:arch.culture,role:arch.nom}),arch,used,who?.name||null);
}
function missionZombieCharacter(dead,share){
  const src=dead.character,f=share/100;
  const scale=values=>Object.fromEntries(Object.entries(values||{}).map(([k,v])=>[k,typeof v==="number"?Math.round(v*f):v]));
  return {...src,id:"zombie-"+src.id,name:src.name+" (zombie)",archetype:"zombie",undead:true,spells:[],mana:0,
    stats:scale(src.stats),skills:Object.fromEntries(Object.entries(src.skills||{}).map(([group,values])=>[group,scale(values)])),
    pvMax:Math.max(1,Math.round(dead.pvMax*f))};
}
// Créature fixe (summon-archetypes.json) : son arme naturelle voyage avec son gabarit (combat-engine.js, weaponTemplate).
function missionCreatureCharacter(arch,n){
  const a=arch.attaque||{},id="summon-"+arch.code+"-"+n;
  const weapon={id:id+"-weapon",itemType:"weapon",name:a.nom,natural:true,category:"Armes naturelles",
    template:{nom:a.nom,domaine:"Armes naturelles",prise:"1 main",degats_pv_base:a.degats_pv_base,degats_type:a.degats_type||null,
      puissance_tranchante_base:Number(a.puissance_tranchante)||0,puissance_perforante_base:Number(a.puissance_perforante)||0,
      puissance_contondante_base:Number(a.puissance_contondante)||0,malus_vitesse_arme_base:0,bonus_charge_base:Number(a.bonus_charge)||1,contre_charge:false,
      // Sangliers : charge plus forte ; araignées géantes : morsure empoisonnée (poison : sa couleur) et toile.
      empoisonne:Boolean(a.empoisonne),...(a.poison?{poison:a.poison}:{}),immobilise:Number(a.immobilise)||0}};
  return {id,name:n>1?arch.nom+" "+n:arch.nom,role:arch.nom,archetype:arch.code,undead:Boolean(arch.mort_vivant),
    avatar:arch.portrait?{portrait:"/assets/"+arch.portrait}:null,
    stats:{...arch.caracteristiques},resistances:{...arch.resistances},pvMax:arch.pv,
    skills:{martial:{...arch.competences_martiales},social:{},magic:{}},spells:[],mana:0,items:[weapon],
    equipment:{slots:{weapon_set_1_main:weapon.id}}};
}
// Résurrection : le corps (allié ou ennemi) se relève dans le camp du lanceur ; un allié relevé meurt à la fin du combat.
function raiseMissionDead(caster,dead,out,detail){
  const s=out.summon,share=Math.round(s.share);
  dead.raised=true;
  // Le Mémorial : relevé en zombie (par l'ennemi, ou par un camarade).
  noteMissionDown(dead,caster,{kind:caster.team===dead.team?"raised_friendly":"raised"});
  const zombie=addMissionSummon(caster,missionZombieCharacter(dead,share),dead,{casterId:caster.id,code:s.code,upkeep:s.upkeep});
  missionLog(caster.character.name+" lance Résurrection sur le corps de "+dead.character.name+detail+" : "+dead.character.name
    +" se relève en zombie, avec "+share+" % de ses forces ("+zombie.pvMax+" PV) ; entretien "+s.upkeep+" mana par tour.","magic");
  if(dead.team==="player") missionLog(dead.character.name+" ne survivra pas à ce combat.","death");
}
// Une meute (Loups, Ours, Crocodiles) : la case choisie, puis les cases libres les plus proches ; s'il n'y en a plus,
// moins de créatures. Toutes partagent le même groupe : un seul test de Charisme et un seul entretien.
function missionSummonCells(start,count){
  const cells=[],seen=new Set([missionKey(start.q,start.r)]),queue=[start];
  while(queue.length&&cells.length<count){
    const cur=queue.shift();
    if(missionCellFree(cur)) cells.push(cur);
    for(const next of missionNeighbors(cur)){
      const key=missionKey(next.q,next.r);
      if(!seen.has(key)){ seen.add(key);queue.push(next); }
    }
  }
  return cells;
}
// Armée levée d'avance (le nécromancien dans son cimetière ; Idan, 2026-11-06 : « B, vas-y ») : au début du combat, chaque
// personnage dont la fiche donne un sort_initial (character.startSpells, une invocation) l'a déjà autour de lui, sans mana
// ni jet ; ensuite, mêmes règles que lancée en combat (entretien, test de Charisme, elle tombe avec lui).
function raiseMissionStartSummons(){
  const magic=missionMagic();
  if(!magic) return;
  for(const caster of missionUnits().filter(u=>u.alive&&!u.offMap&&u.character?.startSpells?.length)){
    for(const code of caster.character.startSpells){
      const spell=magic.spell(code);
      if(spell?.effet!=="invocation") continue;
      const summon={code,creature:spell.creature||null,upkeep:magic.upkeepCost(caster,code),cell:{q:caster.q,r:caster.r},
        count:magic.summonCount(caster,code)};
      summonMissionCreature(caster,spell,{summon},"",{start:true});
    }
  }
}
function summonMissionCreature(caster,spell,out,detail,{start=false}={}){
  const m=game.mission,s=out.summon,arch=missionSummonArchetype(s.creature);
  if(!arch){ missionLog("Créature inconnue : "+s.creature+".","bad"); return false; }
  const wanted=s.count?.count||1,cells=missionSummonCells(s.cell,wanted),group="pack-"+((m.summonSeq||0)+1);
  const units=cells.map(cell=>{
    const n=missionUnits().filter(u=>u.character.archetype===arch.code).length+1;
    // La morsure d'araignée géante : les valeurs T1 de son poison × le facteur de l'invocateur (doc 12).
    const character=missionCreatureCharacter(arch,n);
    if(arch.attaque?.poison) character.venomFactor=missionMagic().effectFactor(caster,s.code);
    return addMissionSummon(caster,character,cell,{casterId:caster.id,code:s.code,upkeep:s.upkeep,group});
  });
  const roll=s.count?.dice?" ("+s.count.dice+" : "+s.count.rolled+(s.count.bonus?", +"+s.count.bonus+" pour la Maîtrise":"")+")":"";
  const what=units.length>1?units.length+" "+arch.pluriel.toLowerCase()+" apparaissent"+roll+" ("+units[0].pvMax+" PV chacun)"
    :units[0].character.name+" apparaît"+roll+" ("+units[0].pvMax+" PV)";
  missionLog((start?"Autour de "+caster.character.name+", son "+spell.nom+" est déjà levée":caster.character.name+" lance "+spell.nom+detail)
    +" : "+what+(cells.length<wanted?", faute de place pour "+wanted:"")
    +" ; entretien "+s.upkeep+" mana par tour"+(units.length>1?" pour le groupe":"")+".","magic");
  return true;
}
function missionSummonGroups(filter){
  const groups=new Map();
  for(const u of missionUnits()) if(u.summon&&u.alive&&!u.offMap&&filter(u)) groups.set(u.summon.group,[...(groups.get(u.summon.group)||[]),u]);
  return [...groups.values()];
}
function dismissMissionSummons(units,reason){
  for(const u of units){ u.alive=false;u.offMap=true;u.vanished=true;u.movementRemaining=0; }
  const dust=units.every(u=>u.character.archetype==="zombie"),many=units.length>1;
  missionLog(reason+(dust?(many?" : ils tombent en poussière.":" : il tombe en poussière."):(many?" : ils disparaissent.":" : il disparaît.")),"bad");
}
function missionSummonLabel(units,possessive=true){
  if(units.length<2) return units[0].character.name;
  return (possessive?"ses ":"")+units.length+" "+(missionSummonArchetype(units[0].character.archetype)?.pluriel||units[0].character.role).toLowerCase();
}
function missionSummonCaster(unit){ return missionUnits().find(u=>u.id===unit.summon?.casterId)||null; }
// Un invocateur hors combat (ou sorti de la carte) : ses invocations disparaissent aussitôt.
function releaseMissionSummons(){
  for(const units of missionSummonGroups(u=>!missionSummonCaster(u)?.alive))
    dismissMissionSummons(units,missionSummonLabel(units,false)+" : "+(units.length>1?"leur":"son")+" invocateur est hors combat");
}
// Début de chaque tour : test de Charisme, puis entretien en mana, pour chaque invocation.
function maintainMissionSummons(){
  const magic=missionMagic();
  if(!magic) return;
  releaseMissionSummons();
  for(const units of missionSummonGroups(u=>!u.decoy)){
    const s=units[0].summon,caster=missionSummonCaster(units[0]),what=missionSummonLabel(units);
    const hold=magic.rollHold(caster,s.code),test=" (Charisme "+Math.round(hold.p)+" %, jet "+hold.roll+")";
    if(!hold.held){ dismissMissionSummons(units,caster.character.name+" perd le contrôle de "+what+test); continue; }
    const mana=magic.currentMana(caster);
    if(mana<s.upkeep){ dismissMissionSummons(units,caster.character.name+" n’a plus assez de mana pour garder "+what+" ("+s.upkeep+" nécessaires)"); continue; }
    caster.character.mana=Math.max(0,Math.round((mana-s.upkeep)*100)/100);
    missionLog(caster.character.name+" garde "+what+test+" : −"+s.upkeep+" mana.","magic");
  }
}

function castPlayerMissionSpell(target,extra={}){
  const m=game.mission,u=missionSpellUnit(),code=missionSpellMode();
  if(!u||!code) return;
  // Un sort sur un couple allié (un soin…) : « Viser le cheval » le donne au cheval (Idan, 2026-11-07).
  if(m.aimMount&&target?.character&&target.team===u.team&&m.engine.mountOf?.(target)) target=target.mount;
  if(missionMagic()?.spell(code)?.cible==="soi"&&target!==u) return;
  m.mode=null;
  m.spellTarget=null;
  resolveMissionSpell(u,target,code,extra);
  if(missionActiveUnitLost()) return;
  renderMission();
}

// Paralysie (Foudre) : au début de son activation, le paralysé la perd (true) ; l'effet tombe ensuite.
// Prison de glace (Eau) : de même, tant que dure la glace ; elle se brise à la fin.
function missionParalyzedSkip(unit){
  if(unit?.frozen){
    unit.frozen.turns-=1;
    const end=unit.frozen.turns<=0;
    if(end) unit.frozen=null;
    missionLog(unit.character.name+" est pris"+(missionFeminine(unit)?"e":"")+" dans la glace : "+(missionFeminine(unit)?"elle":"il")+" perd son activation"
      +(end?" ; la glace se brise.":"."),"bad");
    missionFx(unit,"Figé"+(missionFeminine(unit)?"e":""),"miss");
    return true;
  }
  // Sommeil (Illusion) : il dort, et perd ses activations jusqu'à la fin du sort (ou un coup qui le blesse).
  if(unit?.asleep){
    unit.asleep.turns-=1;
    const end=unit.asleep.turns<=0;
    if(end) unit.asleep=null;
    missionLog(unit.character.name+" dort : "+(missionFeminine(unit)?"elle":"il")+" perd son activation"+(end?" ; "+(missionFeminine(unit)?"elle":"il")+" se réveille.":"."),"bad");
    missionFx(unit,end?"Réveillé"+(missionFeminine(unit)?"e":""):"Endormi"+(missionFeminine(unit)?"e":""),"miss");
    return true;
  }
  if(!unit?.paralyzed) return false;
  unit.paralyzed.turns-=1;
  if(unit.paralyzed.turns<=0) unit.paralyzed=null;
  missionLog(unit.character.name+" est paralysé"+(missionFeminine(unit)?"e : elle":" : il")+" perd son activation.","bad");
  missionFx(unit,"Paralysé"+(missionFeminine(unit)?"e":""),"miss");
  return true;
}
// Tempête : une vague = 1D3 personnages au hasard dans la zone (alliés et lanceur compris), chacun frappé par les dés du
// sort, moins sa protection contre la foudre. Renvoie le total des dégâts. Le coup critique ne vaut que pour la première.
function missionStormWave(storm){
  const m=game.mission,magic=missionMagic();
  if(!m||!magic) return 0;
  const pool=magic.unitsInZone(storm.center,storm.radius,missionUnits());
  const count=Math.min(pool.length,magic.stormStrikes(storm));
  const struck=[];
  while(struck.length<count){
    const u=pool[Math.floor(Math.random()*pool.length)];
    if(!struck.includes(u)) struck.push(u);
  }
  const source=missionUnits().find(u=>u.id===storm.casterId)||null;
  let total=0;
  const lines=struck.map(u=>{
    const strike=magic.stormStrike(storm),hit=missionElementalHit(u,storm.element,strike.amount,source);
    total+=hit.damage;
    return u.character.name+" "+missionHitDelta(hit)+" PV"+missionProtectionNote(hit);
  });
  storm.critical=false;
  storm.turnsLeft-=1;
  missionLog(lines.length?"La tempête frappe : "+lines.join(" ; ")+".":"La tempête gronde : personne dans la zone.","damage");
  return total;
}
// Blizzard : une vague = un jet de dés pour tous ceux de la zone (alliés et lanceur compris), moins leur protection
// contre le froid.
function missionBlizzardWave(blizzard){
  const m=game.mission,magic=missionMagic();
  if(!m||!magic) return 0;
  const units=magic.unitsInZone(blizzard.center,blizzard.radius,missionUnits());
  const amount=magic.tick(blizzard.effect).amount,source=missionUnits().find(u=>u.id===blizzard.casterId)||null;
  let total=0;
  const lines=units.map(u=>{ const hit=missionElementalHit(u,blizzard.effect.element||"froid",amount,source); total+=hit.damage; return u.character.name+" "+missionHitDelta(hit); });
  missionLog(lines.length?"Le blizzard gèle : "+lines.join(", ")+".":"Le blizzard souffle : personne dans la zone.","damage");
  return total;
}
function tickMissionBlizzards(){
  for(const b of game.mission?.blizzards||[]) missionBlizzardWave(b);
}
function tickMissionStorms(){
  const m=game.mission;
  if(!m?.storms?.length) return;
  for(const storm of m.storms) if(storm.turnsLeft>0) missionStormWave(storm);
  const before=m.storms.length;
  m.storms=m.storms.filter(s=>s.turnsLeft>0);
  if(m.storms.length<before) missionLog("La tempête se dissipe.","magic");
}

// École du Feu (Idan, 2026-10-31 ; chiffres de JC3). Embrasement : la cible brûle au début de chacune de ses activations.
function tickMissionBurning(unit){
  const effect=unit.burning,magic=missionMagic();
  if(!effect||!magic||!unit.alive) return;
  const tick=magic.tick(effect),source=missionUnits().find(u=>u.id===effect.casterId)||null;
  const hit=missionElementalHit(unit,effect.element||"feu",tick.amount,source);
  effect.turns=tick.turnsLeft;
  if(effect.turns<=0) unit.burning=null;
  missionLog("Embrasement : "+unit.character.name+" brûle, "+missionHitDelta(hit)+" PV"+missionProtectionNote(hit)
    +(effect.turns>0?" (encore "+effect.turns+" tour"+(effect.turns>1?"s":"")+").":" ; les flammes s’éteignent."),"damage");
  checkMissionEnd();
}
// Malédiction (Nécromancie ; Idan, 2026-10-31, chiffres de JC3) : au début de chacune de ses activations, des dégâts
// nécrotiques, qui traversent l'armure et les résistances ; rien sur un mort-vivant.
function tickMissionCurse(unit){
  const effect=unit.cursed,magic=missionMagic();
  if(!effect||!magic||!unit.alive) return;
  const tick=magic.tick(effect),source=missionUnits().find(u=>u.id===effect.casterId)||null;
  effect.turns=tick.turnsLeft;
  if(effect.turns<=0) unit.cursed=null;
  const amount=magic.isUndead(unit)?0:tick.amount;
  missionLog("Malédiction : "+unit.character.name+" souffre, −"+amount+" PV nécrotiques"
    +(effect.turns>0?" (encore "+effect.turns+" tour"+(effect.turns>1?"s":"")+").":" ; la malédiction se dissipe."),"damage");
  damageMissionUnitBySpell(unit,amount,source,null,"curse");
  checkMissionEnd();
}
// Mur de flammes : une brûlure (les dés du sort × le facteur du lancer, moins la protection contre le feu).
function missionFlameBurn(unit,wall,how){
  const magic=missionMagic();
  if(!magic||!unit.alive) return;
  const source=missionUnits().find(u=>u.id===wall.casterId)||null;
  const hit=missionElementalHit(unit,wall.effect.element||"feu",magic.tick(wall.effect).amount,source);
  missionLog(unit.character.name+" "+how+" : "+missionHitDelta(hit)+" PV"+missionProtectionNote(hit)+".","damage");
  checkMissionEnd();
}
function tickMissionFlameStart(unit){
  const wall=unit.alive?missionFlameAt(unit.q,unit.r):null;
  if(wall) missionFlameBurn(unit,wall,"est dans le mur de flammes");
}
// Torche vivante : au début de chacune de ses activations, les ennemis à son contact brûlent (un seul jet) ; lui non.
function tickMissionTorch(unit){
  const effect=unit.torch,magic=missionMagic(),m=game.mission;
  if(!effect||!magic||!unit.alive) return;
  const tick=magic.tick(effect);
  const foes=missionUnits().filter(u=>u.alive&&!u.offMap&&u.team!==unit.team&&m.engine.axialDistance(u,unit)===1);
  const lines=foes.map(u=>{ const hit=missionElementalHit(u,effect.element||"feu",tick.amount,unit); return u.character.name+" "+missionHitDelta(hit); });
  effect.turns=tick.turnsLeft;
  if(effect.turns<=0) unit.torch=null;
  missionLog("Torche vivante : "+unit.character.name+(lines.length?" brûle ses voisins — "+lines.join(", "):" flambe, personne à son contact")
    +(effect.turns>0?" (encore "+effect.turns+" tour"+(effect.turns>1?"s":"")+").":" ; les flammes s’éteignent."),lines.length?"damage":"magic");
  checkMissionEnd();
}

// Régénération (doc 12) : le soin tombe au début de chaque activation de la cible, jusqu'à la fin de sa durée.
function tickMissionRegeneration(unit){
  const effect=unit.regeneration,magic=missionMagic();
  if(!effect||!magic||!unit.alive) return;
  const tick=magic.tick(effect),healed=healMissionUnit(unit,tick.amount);
  effect.turns=tick.turnsLeft;
  if(effect.turns<=0) unit.regeneration=null;
  missionLog("Régénération : "+unit.character.name+" récupère "+healed+" PV"+missionWitherNote(unit)
    +(effect.turns>0?" (encore "+effect.turns+" tour"+(effect.turns>1?"s":"")+").":" (fin)."),"magic");
}

// Arme enflammée, Arme de glace, Arme électrique, Armure de feu et Armure de froid (doc 12) : actives pendant leur nombre
// de tours, décomptés au début de chaque activation de celui qui les porte (le tour du lancer compte).
function tickMissionEnchantments(unit){
  const name=unit.character.name;
  if(unit.weaponEnchant){
    unit.weaponEnchant.turns-=1;
    if(unit.weaponEnchant.turns<=0){
      const element=unit.weaponEnchant.element;
      unit.weaponEnchant=null;
      missionLog(element==="froid"?"Le givre de l’arme de "+name+" fond."
        :element==="foudre"?"L’arme de "+name+" cesse de crépiter.":"Les flammes de l’arme de "+name+" s’éteignent.","magic");
    }
  }
  for(const [element,effect] of Object.entries(unit.elementalBonus||{})){
    effect.turns-=1;
    if(effect.turns<=0){
      delete unit.elementalBonus[element];
      const label=missionMagic()?.spell(effect.code)?.nom||"Armure de feu";
      missionLog("L’"+label.charAt(0).toLowerCase()+label.slice(1)+" de "+name+" se dissipe.","magic");
    }
  }
}
// Transmutation (doc 12) : un bonus couvre les turns prochaines activations de la cible (l'activation en cours compte
// déjà si le lanceur s'est visé lui-même) ; le venin de même. Ils tombent au début de l'activation suivante.
// PV max qui suivent la Constitution en combat (Robustesse de l'ours) : à la hausse, les PV montent d'autant ; à la baisse,
// ils redescendent au plus aux PV max. Les ennemis gardent les PV de leur fiche (combat-engine.js, maxHp).
function missionRefreshMaxHp(unit){
  const next=game.mission.engine.maxHp(unit),delta=next-unit.pvMax;
  if(!delta) return;
  unit.pvMax=next;
  unit.hp=delta>0?unit.hp+delta:Math.min(unit.hp,next);
}
function tickMissionBuffs(unit){
  const magic=missionMagic(),name=unit.character.name;
  for(const [code,fx] of Object.entries(unit.statBuffs||{})){
    if(fx.turns>0){ fx.turns-=1; continue; }
    delete unit.statBuffs[code];
    if(!fx.silent) missionLog((fx.label||magic?.spell(code)?.nom||code)+" : l’effet prend fin pour "+name+".","magic");
    if((fx.stats||[]).includes("Constitution")) missionRefreshMaxHp(unit);
  }
  // Potions de résistance et de peau de pierre (unit.resistanceFloor, combat-engine.js) : comme un bonus de sort.
  const ended=new Set();
  for(const [type,fx] of Object.entries(unit.resistanceFloor||{})){
    if(fx.turns>0){ fx.turns-=1; continue; }
    delete unit.resistanceFloor[type];
    ended.add(fx.label);
  }
  for(const label of ended) missionLog(label+" : l’effet prend fin pour "+name+".","magic");
  if(unit.venom){
    if(unit.venom.turns>0) unit.venom.turns-=1;
    else{ unit.venom=null; missionLog(name+" ne peut plus cracher de venin.","magic"); }
  }
  if(unit.frenzy){
    if(unit.frenzy.turns>0) unit.frenzy.turns-=1;
    else{ unit.frenzy=null; missionLog(name+" sort de sa frénésie.","magic"); }
  }
  if(unit.mindFog){
    if(unit.mindFog.turns>0) unit.mindFog.turns-=1;
    else{ unit.mindFog=null; missionLog(name+" retrouve ses esprits : ses sorts réussissent de nouveau normalement.","magic"); }
  }
  if(unit.lifeDrain){
    if(unit.lifeDrain.turns>0) unit.lifeDrain.turns-=1;
    else{ unit.lifeDrain=null; missionLog("Drain de vie : l’effet prend fin pour "+name+".","magic"); }
  }
  if(unit.withered){
    if(unit.withered.turns>0) unit.withered.turns-=1;
    else{ unit.withered=null; missionLog(name+" n’est plus flétri"+(missionFeminine(unit)?"e":"")+" : les soins agissent de nouveau.","magic"); }
  }
  // Fiole de poison (paralysante, démanaïsante, affaiblissante) : l'arme reste enduite le tour où on l'applique et les
  // deux suivants.
  if(unit.weaponPoison){
    if(unit.weaponPoison.turns>0) unit.weaponPoison.turns-=1;
    else{ unit.weaponPoison=null; missionLog("Le poison a séché sur l’arme de "+name+".","magic"); }
  }
}
// Frénésie (Illusion ; Idan : la cible joue seule) : joueur ou ennemi, elle prend une arme de mêlée si l'autre set en a une,
// puis frappe au contact, charge, ou fonce sur l'ennemi le plus proche ; jamais de tir ni de sort.
function frenzyMissionActivation(unit){
  const e=game.mission.engine;
  let target=nearestMissionTarget(unit);
  if(!target) return;
  missionLog(unit.character.name+" est en frénésie et fonce sur "+target.character.name+".","bad");
  if(!e.isMeleeWeapon(e.weaponTemplate(e.activeWeaponItem(unit)))&&unit.quickAvailable&&e.canSwitchWeaponSet(unit)){
    const before=unit.activeSet;
    e.switchWeaponSet(unit);
    if(e.isMeleeWeapon(e.weaponTemplate(e.activeWeaponItem(unit)))){
      unit.quickAvailable=false;
      missionLog(unit.character.name+" change d’arme : "+e.activeWeaponItem(unit).name+".","gear");
    }else unit.activeSet=before;
  }
  const strike=()=>{
    if(!missionUsableHands(unit,target).some(h=>h.mode==="melee")) return false;
    performMissionAttack(unit,target,"melee",e.axialDistance(unit,target));
    return true;
  };
  if(strike()||enemyTryCharge(unit,target)) return;
  enemyMoveToward(unit,target);
  if(game.mission.over||!unit.alive) return;
  target=nearestMissionTarget(unit);
  if(target) strike();
}
// Poisons (doc 12 ; Idan, 2027-01-01) : au début de chacune de ses activations, les couleurs finies quittent
// l'empoisonné, puis le venin de la plus forte des autres lui retire ses PV max × venin × (1 − protection). Chaque
// couleur agit pendant combat.poison.turns activations ; Purge les retire toutes.
function tickMissionPoison(unit){
  if(!unit.poisoned||typeof unit.poisoned!=="object"||unit.alive===false) return;
  const m=game.mission,name=unit.character.name,r=m.engine.resolvePoison(unit);
  if(!r) return;
  for(const code of r.expired) missionLog("Le "+m.engine.poisonRules.row(code).nom.toLowerCase()+" quitte "+name+".","magic");
  if(r.damage>0){
    missionLog(name+" souffre du venin : −"+r.damage+" PV (protection "+missionPercent(r.protection)+").","damage");
    damageMissionUnitBySpell(unit,r.damage,missionUnits().find(u=>u.id===r.source)||null,"poison","poison");
  }
  checkMissionEnd();
}
function missionFeminine(unit){ return MercenairesRecruitDialogue.isFemale(unit?.character); }
// Dégâts d'un sort sur une unité : physiques (Télékinésie : la résistance au type, armure comprise) ou élémentaires.
// label et note pour le journal : « 34 PV contondants (résistance contondant 21 %) », « 30 PV de feu (protection 9 %) ».
function missionSpellHit(unit,out,amount,caster){
  // Nécromancie (Idan, 2026-10-28) : ni armure ni résistance ; un mort-vivant atteint par erreur n'y est pas sensible.
  if(out.necrotic){
    if(missionMagic().isUndead(unit)) return {damage:0,label:"aucun effet",note:" (mort-vivant)"};
    damageMissionUnitBySpell(unit,amount,caster,null);
    return {damage:amount,label:amount+" PV nécrotiques",note:" (ni armure ni résistance)"};
  }
  if(out.psychic){
    const factor=missionMagic().willFactor(caster,unit),damage=Math.ceil(amount*factor-1e-9);
    damageMissionUnitBySpell(unit,damage,caster,null);
    return {damage,label:damage+" PV psychiques",note:" (Volonté × "+(Math.round(factor*100)/100).toLocaleString("fr-FR")+")"};
  }
  if(out.physical){
    const hit=game.mission.engine.spellPhysicalHit(caster,unit,amount,out.physical);
    if(hit.immune) return {...hit,label:"aucun effet",note:" (immunisé aux dégâts physiques)"};
    if(hit.wound) damageMissionUnitBySpell(unit,hit.damage,caster,out.physical.type);
    return {...hit,label:hit.wound?hit.damage+" PV contondants":"l’armure encaisse",note:missionResistanceNote({matchup:{type:hit.type},resistance:hit.resistance})};
  }
  const hit=missionElementalHit(unit,out.element,amount,caster);
  return {...hit,label:hit.heal?"0 PV de "+out.element+", absorbés : +"+(hit.healed||0)+" PV":hit.damage+" PV de "+out.element,note:missionProtectionNote(hit)};
}
// Attraction, Projection (doc 12) : la cible suit les cases jusqu'au premier obstacle (un personnage, une flaque de
// magma, le bord du terrain), sans attaque d'opportunité ; l'obstacle l'arrête et lui inflige un choc, qui passe par
// l'armure.
function missionForcedMove(unit,out,caster){
  const move=out.move,name=unit.character.name;
  // Une grande créature ne se laisse ni pousser ni attirer (Idan, 2026-11-06).
  if(missionLarge(unit)){
    missionLog(name+" est trop massi"+(missionFeminine(unit)?"ve":"f")+" pour être "+(move.kind==="attire"?"attiré":"repoussé")+(missionFeminine(unit)?"e":"")+".","bad");
    return;
  }
  let moved=0,obstacle=null;
  for(const c of move.cells){
    if(!validMissionHex(c.q,c.r)){ obstacle="le bord du terrain"; break; }
    const other=missionUnitAtCell(c.q,c.r,u=>u!==unit&&u.alive&&!u.offMap);
    if(other){ obstacle=other.character.name; break; }
    if(missionTerrainAt(c.q,c.r)){ obstacle="la flaque de magma"; break; }
    if(missionDecorBlocksMove(c.q,c.r,unit)){ obstacle=missionDecorAt(c.q,c.r).article||missionDecorAt(c.q,c.r).nom; break; }
    // Une palissade ou une meurtrière l'arrête comme un mur (Idan, 2026-11-17 : « oui ») ; un muret, non.
    const edge=missionGrid()?.edge(missionGridMap(),{q:unit.q,r:unit.r},c);
    if(edge&&edge.row.corps_a_corps===false){ obstacle=edge.row.article||edge.row.nom; break; }
    unit.q=c.q;unit.r=c.r;moved++;
    missionFx(unit,"","",c);
  }
  if(!moved&&!obstacle) return;
  const verb=(move.kind==="attire"?"attiré":"repoussé")+(missionFeminine(unit)?"e":"");
  missionLog(moved?name+" est "+verb+" de "+moved+" case"+(moved>1?"s":"")+(obstacle?" et heurte "+obstacle:"")+".":name+" heurte aussitôt "+obstacle+".","move");
  if(obstacle&&move.chocAmount&&unit.alive){
    const hit=missionSpellHit(unit,out,move.chocAmount,caster);
    missionLog("Choc : "+name+", "+hit.label+hit.note+".","damage");
  }
}
// Déplacement et Entrechoc (Télékinésie) : deux clics. D'abord la cible ; puis la case libre où la pousser
// (Déplacement) ou l'ennemi voisin à frapper avec elle (Entrechoc).
function missionTwoStepTargets(spell){
  const m=game.mission,u=missionSpellUnit(),magic=missionMagic(),set=new Set(),first=m.spellTarget;
  if(!u||!magic) return set;
  if(first?.alive){
    if(spell.effet==="deplacement_force"){
      for(const c of missionNeighbors(first)) if(missionCellFree(c)) set.add(missionKey(c.q,c.r));
    }else{
      for(const foe of missionOpponents(u)) if(!foe.offMap&&!missionHiddenFrom(foe,u)&&magic.canCastPair(u,first,foe,spell.code,{lineOfSight:missionLineOfSight(u,first),
        secondLineOfSight:missionLineOfSight(u,foe)}).ok) set.add(missionKey(foe.q,foe.r));
    }
    return set;
  }
  for(const unit of missionUnits()) if(unit.alive&&!unit.offMap&&magic.canCast(u,unit,spell.code,{lineOfSight:missionLineOfSight(u,unit)}).ok)
    set.add(missionKey(unit.q,unit.r));
  return set;
}
function handleMissionTwoStepSpell(spell,q,r,clicked){
  const m=game.mission,first=m.spellTarget;
  if(first?.alive&&missionTwoStepTargets(spell).has(missionKey(q,r))){
    if(spell.effet==="deplacement_force"&&!clicked){ castPlayerMissionSpell(first,{destination:{q,r}}); return; }
    if(spell.effet==="degats_paire"&&clicked){ castPlayerMissionSpell(first,{second:clicked}); return; }
  }
  m.spellTarget=null;
  if(clicked&&missionTwoStepTargets(spell).has(missionKey(q,r))) m.spellTarget=clicked;
  renderMission();
}
// Crachat de venin (doc 12) : le tir de venin, par l'action rapide de celui qui a reçu le sort ; s'il blesse, il empoisonne.
function spitMissionVenom(unit,target){
  const magic=missionMagic(),out=magic.spit(unit,target,{lineOfSight:missionLineOfSight(unit,target),terrainDodge:missionTerrainDodge(unit,target)});
  if(!out.ok){ missionLog(out.reason,"bad"); return out; }
  unit.quickAvailable=false;
  const name=unit.character.name,foe=target.character.name;
  if(out.deflected){
    missionLog(name+" crache du venin sur "+foe+" : dévié par le champ de protection ("+Math.round(out.pDeflect)+" %, jet "+out.deflectRoll+").","miss");
    return out;
  }
  const aim=" (toucher "+Math.round(out.pHit)+" %, jet "+out.hitRoll+(out.terrainDodge?", Esquive du terrain "+(out.terrainDodge>0?"+":"")+out.terrainDodge:"")+")";
  if(!out.hit){ missionLog(name+" crache du venin sur "+foe+" : raté"+aim+".","miss"); return out; }
  const hit=missionElementalHit(target,"poison",out.amount,unit);
  missionLog(name+" crache du venin sur "+foe+" : touché"+aim+", "+(hit.heal?"0 PV de poison, absorbés : +"+(hit.healed||0)+" PV":hit.damage+" PV de poison")+missionProtectionNote(hit)+".","damage");
  if(hit.damage>0&&target.alive&&out.poison&&game.mission.engine.applyPoison(target,out.poison,unit.id))
    missionLog(missionPoisonText(target,out.poison.code),"bad");
  checkMissionEnd();
  return out;
}
// Gel (doc 12) : le malus compte dès le lancer et couvre les turns prochaines activations de la cible ; il tombe au début
// de l'activation suivante, avant le calcul du mouvement.
function tickMissionChill(unit){
  const fx=unit.statMalus;
  if(!fx) return;
  if(fx.turns>0){ fx.turns-=1; return; }
  unit.statMalus=null;
  missionLog(unit.character.name+" dégèle : "+fx.stats.join(" et ")+" reviennent.","magic");
}
// Dégâts élémentaires d'un sort sur une unité : protection (résistance + armure + bonus, bornée) puis PV.
function missionElementalHit(unit,element,amount,source=null){
  const hit=game.mission.engine.elementalDamage(unit,element,amount);
  damageMissionUnitBySpell(unit,hit.damage,source,element);
  // Absorption (Idan, 2026-11-21) : au-delà de 100 % de protection, l'élément le soigne.
  if(hit.heal) hit.healed=healMissionUnit(unit,hit.heal);
  return hit;
}
// « −30 » ou « +12 (absorbé) » pour le journal.
function missionHitDelta(hit){ return hit.heal?"+"+(hit.healed||0)+" (absorbé)":"−"+hit.damage; }
// « le feu », « la foudre »… et « du feu », « de la foudre »… pour le journal.
function missionElementThe(element){ return element==="foudre"?"la foudre":"le "+element; }
function missionElementSome(element){ return element==="foudre"?"de la foudre":"du "+element; }
// « aux coups tranchants », « au feu » : le type d'un coup, pour le journal.
function missionTypeNote(type){
  return {tranchant:" aux coups tranchants",perforant:" aux coups perforants",contondant:" aux coups contondants",feu:" au feu",
    froid:" au froid",foudre:" à la foudre",poison:" au poison"}[type]||"";
}
// La résistance de la cible au type du coup (combat-engine.js, typeResistance : corps, armure, bonus), si elle compte.
function missionResistanceNote(result){
  const type={tranchant:"tranchant",perforant:"perforant",contondant:"contondant",feu:"feu",froid:"froid",foudre:"foudre"}[result.matchup?.type];
  const p=Math.round(Number(result.resistance)||0);
  return type&&p?" (résistance "+type+" "+(p>0?p:"−"+Math.abs(p))+" %)":"";
}
function missionProtectionNote(hit){
  if(hit.immune) return " (insensible au poison)";
  const p=Math.round(hit.applied);
  return p?" (protection "+(p>0?p:"−"+Math.abs(p))+" %)":"";
}
// Arme enflammée, Arme de glace ou Arme électrique : chaque coup qui touche (non bloqué) ajoute des dégâts de feu, de froid
// ou de foudre, même s'il ne blesse pas.
function missionWeaponEnchantStrike(attacker,target,result){
  const fx=attacker.weaponEnchant,magic=missionMagic();
  if(!fx||!magic||!result?.ok||!result.hit||result.blocked||result.parried||!target.alive) return;
  const strike=magic.weaponStrike(fx),hit=missionElementalHit(target,fx.element,strike.amount,attacker);
  missionLog((magic.spell(fx.code)?.nom||"Arme enflammée")+" : "+target.character.name+" subit "+(hit.heal?"0 PV de "+fx.element+", absorbés : +"+(hit.healed||0)+" PV":hit.damage+" PV de "+fx.element)+missionProtectionNote(hit)+".","magic");
  checkMissionEnd();
}

// IA des sorts (pour tester, et pour le combat automatique) : Soin profond sur l'allié le plus blessé sous 35 % de ses PV,
// à portée, à la place de l'attaque ; Soin rapide, sinon Eau guérissante ou Cautérisation (action rapide), sur l'allié
// le plus blessé sous 60 %. Les autres sorts restent au joueur.
function missionAiCast(unit){
  const magic=missionMagic();
  if(!magic||!magic.knownSpells(unit).length) return;
  const allies=livingMissionUnits(unit.team).filter(a=>!a.offMap).sort((a,b)=>a.hp/a.pvMax-b.hp/b.pvMax);
  const pick=(code,ratio)=>allies.find(a=>a.hp/a.pvMax<ratio&&magic.canCast(unit,a,code,{lineOfSight:missionLineOfSight(unit,a)}).ok);
  const deep=pick("deep_heal",0.35);
  if(deep) resolveMissionSpell(unit,deep,"deep_heal");
  if(!unit.alive||game.mission.over) return;
  for(const code of ["quick_heal","healing_water","cauterize"]){
    const ally=pick(code,0.6);
    if(ally){ resolveMissionSpell(unit,ally,code); break; }
  }
}

// Sorts de l'IA (le nécromancien ; Idan, 2026-11-06) : un ennemi dont la fiche donne des sorts (character.aiSpells) les
// essaie dans l'ordre de sa fiche, et lance le premier qui passe : une invocation tant que la sienne n'est pas là (au plus
// près de l'ennemi), une Résurrection sur un corps, un sort sur l'ennemi visible le plus proche, le Drain de vie sur soi
// (le vampire).
// IA commune, premier jet (Idan, 2026-11-07, après le bêta-test : « Rendre l'IA plus performante : jouer des sorts. Savoir
// reculer. Se regrouper. Se cacher » ; « Nous et les ennemis » ; « On fait un premier jet ») : sans fiche (nos mercenaires
// en combat automatique, un ennemi généré), il essaie ses sorts connus ; les zones visent là où elles touchent le plus
// d'ennemis sans toucher d'allié ; les renforts sur soi, une fois par combat, quand l'ennemi approche. Les soins passent
// par missionAiCast. Réglages : combat.ai.* (formula-constants.json).
function missionAiConstant(code,fallback){
  return MercenairesTables.constant(game.referenceData,code,fallback);
}
const MISSION_AI_ZONE=new Set(["degats_zone","blizzard","tempete","mur_de_flammes","nuee","peur","degats_sans_resistance"]);
const MISSION_AI_FOE=new Set(["degats","degats_rebonds","degats_sur_duree","paralysie","sommeil","prison_de_glace","fletrissement",
  "malediction","malus_caracteristiques","brouillage","lancer_arme","siphon_mana"]);
const MISSION_AI_BUFF=new Set(["arme_elementaire","bonus_caracteristiques","protection_elementaire","protection_projectiles","aura_de_feu"]);
// Les sorts que l'IA essaie, dans l'ordre : ceux de la fiche (aiSpells) ; sinon ses sorts connus : invocations,
// Résurrection, zones, sorts sur un ennemi, renforts sur soi.
function missionAiSpellCodes(unit){
  const own=unit.character?.aiSpells;
  if(own?.length) return own;
  const magic=missionMagic();
  if(!magic) return [];
  const rank=s=>s.cible==="case_vide"&&["invocation","double"].includes(s.effet)?0:s.cible==="mort"?1
    :s.cible==="case"&&MISSION_AI_ZONE.has(s.effet)?2:s.cible==="ennemi"&&MISSION_AI_FOE.has(s.effet)?3
    :["soi","allie_ou_soi"].includes(s.cible)&&MISSION_AI_BUFF.has(s.effet)?4:null;
  return magic.knownSpells(unit).map(s=>({code:s.code,rank:rank(s)})).filter(x=>x.rank!=null).sort((a,b)=>a.rank-b.rank).map(x=>x.code);
}
// Une zone : la case (sur un ennemi en vue) où elle touche le plus d'ennemis, au moins combat.ai.zone_min_foes, et aucun
// allié ni le lanceur ; ou null.
function missionAiZoneTarget(unit,code,opponents){
  const magic=missionMagic(),minFoes=missionAiConstant("combat.ai.zone_min_foes",2);
  let best=null;
  for(const o of opponents){
    if(missionHiddenFrom(o,unit)||!magic.canCast(unit,o,code,{lineOfSight:missionLineOfSight(unit,o)}).ok) continue;
    const keys=new Set(missionSpellAreaCells(unit,code,o).map(c=>missionKey(c.q,c.r)));
    const inside=missionUnits().filter(u=>u.alive&&!u.offMap&&(missionLarge(u)?missionFootprint(u):[u]).some(c=>keys.has(missionKey(c.q,c.r))));
    if(inside.some(u=>u.team===unit.team)) continue;
    if(inside.length>=minFoes&&(!best||inside.length>best.count)) best={target:o,count:inside.length};
  }
  return best?.target||null;
}
// La cible d'un sort de l'IA depuis la case où elle se tient, ou null.
function missionAiSpellTarget(unit,code,spell,opponents){
  const magic=missionMagic(),e=game.mission.engine;
  const nearestFoe=c=>Math.min(...opponents.map(o=>e.axialDistance(o,c)));
  if(spell.cible==="case_vide"){
    const cells=missionCells().filter(c=>magic.canCast(unit,c,code,{cellFree:missionCellFree(c),lineOfSight:missionLineOfSight(unit,c)}).ok);
    return cells.sort((a,b)=>nearestFoe(a)-nearestFoe(b))[0]||null;
  }
  if(spell.cible==="mort"){
    const dead=missionUnits().filter(x=>magic.isCorpse(x)&&magic.canCast(unit,x,code,{cellFree:missionCellFree({q:x.q,r:x.r}),
      lineOfSight:missionLineOfSight(unit,x)}).ok);
    return dead.sort((a,b)=>b.pvMax-a.pvMax)[0]||null;
  }
  const foes=opponents.filter(o=>!missionHiddenFrom(o,unit)&&magic.canCast(unit,o,code,{lineOfSight:missionLineOfSight(unit,o)}).ok);
  return foes.sort((a,b)=>e.axialDistance(unit,a)-e.axialDistance(unit,b))[0]||null;
}
function missionAiSpell(unit){
  const magic=missionMagic(),codes=magic?missionAiSpellCodes(unit):[];
  if(!codes.length||unit.attackAvailable===false||!unit.alive) return false;
  const opponents=missionOpponents(unit).filter(o=>!o.offMap&&!missionHiddenFrom(o,unit));
  if(!opponents.length) return false;
  // Sans fiche, il ne tente pas un sort qu'il rate trop souvent : il frappe plutôt avec son arme.
  const listed=Boolean(unit.character?.aiSpells?.length),minChance=missionAiConstant("combat.ai.min_cast_chance",40);
  const reach=(unit.movementRemaining||0)+1;
  const foeNear=()=>opponents.some(o=>!missionHiddenFrom(o,unit)&&game.mission.engine.axialDistance(unit,o)<=reach+1);
  for(const code of codes){
    const spell=magic.spell(code);
    if(!spell||["deplacement_force","degats_paire"].includes(spell.effet)) continue;
    if(!listed&&magic.castChance(unit,code).p<minChance) continue;
    // Zone : la meilleure case, sans allié dedans.
    if(spell.cible==="case"){
      const zoneTarget=MISSION_AI_ZONE.has(spell.effet)?missionAiZoneTarget(unit,code,opponents):null;
      if(zoneTarget&&resolveMissionSpell(unit,zoneTarget,code)?.ok) return true;
      continue;
    }
    // Renfort sur soi (Arme électrique, Peau d'écailles…) : une fois par combat, quand l'ennemi approche.
    if(MISSION_AI_BUFF.has(spell.effet)&&["soi","allie_ou_soi"].includes(spell.cible)){
      unit.aiBuffs=unit.aiBuffs||[];
      if(unit.aiBuffs.includes(code)||!foeNear()||!magic.canCast(unit,unit,code).ok) continue;
      unit.aiBuffs.push(code);
      if(resolveMissionSpell(unit,unit,code)?.ok&&unit.attackAvailable===false) return true;
      continue;
    }
    // Sur soi : le Drain de vie seulement (la Cour de sang ; Idan, 2026-11-06 : « estoc, drain de vie, sort d'illusions »),
    // s'il n'est pas déjà actif et qu'un ennemi visible est à portée de ses pas.
    if(spell.cible==="soi"){
      if(spell.effet!=="drain_de_vie"||unit.lifeDrain||(spell.action==="rapide"&&unit.quickAvailable===false)) continue;
      const reach=(unit.movementRemaining||0)+1;
      if(!opponents.some(o=>!missionHiddenFrom(o,unit)&&game.mission.engine.axialDistance(unit,o)<=reach)) continue;
      const out=resolveMissionSpell(unit,unit,code);
      if(out?.ok) return true;
      continue;
    }
    if(spell.cible==="case_vide"&&missionUnits().some(x=>x.alive&&!x.offMap&&x.summon?.casterId===unit.id&&x.summon?.code===code)) continue;
    let target=missionAiSpellTarget(unit,code,spell,opponents);
    // Hors de portée (la Résurrection se lance au contact) : il se déplace d'abord vers la case la moins chère d'où il peut
    // le lancer, en provoquant le moins d'attaques d'opportunité.
    if(!target&&spell.cible!=="case_vide"&&unit.movementRemaining>0&&!missionMireAt(unit.q,unit.r)){
      const home={q:unit.q,r:unit.r};
      let best=null;
      for(const path of missionReachablePaths(unit,unit.movementRemaining).values()){
        if(!path.length) continue;
        const end=path[path.length-1];
        unit.q=end.q;unit.r=end.r;
        const found=missionAiSpellTarget(unit,code,spell,opponents);
        unit.q=home.q;unit.r=home.r;
        if(!found) continue;
        const risk=missionPathOpportunityCount(unit,path);
        if(!best||risk<best.risk) best={path,risk};
        if(risk===0) break;
      }
      if(best){
        const moved=moveMissionUnitAlongPath(unit,best.path);
        if(moved) missionLog(unit.character.name+" se place pour lancer "+spell.nom+" ("+missionCases(moved)+").","move");
        if(!unit.alive||game.mission.over) return true;
        target=missionAiSpellTarget(unit,code,spell,opponents);
      }
    }
    if(!target) continue;
    const out=resolveMissionSpell(unit,target,code);
    if(out?.ok) return true;
  }
  return false;
}

// Potions et fioles (Idan, 2026-10-29 ; tiers, 2027-01-01) : les fioles des 4 poches de ceinture, bues ou appliquées sur
// soi par une action rapide, puis consommées (elles quittent la ceinture du mercenaire). Effets à leur tier :
// game-core/potions.js (données : data/reference/potions.json).
const MISSION_POCKETS=["belt_item_1","belt_item_2","belt_item_3","belt_item_4"];
function missionPotionRules(){
  const ref=game.referenceData;
  if(game.potionRules?.reference!==ref) game.potionRules={reference:ref,rules:MercenairesPotions.createPotionRules({reference:ref})};
  return game.potionRules.rules;
}
function missionPotionRow(item){
  return item?.itemType==="potion"?missionPotionRules().effect(item):null;
}
function missionBeltPotions(unit){
  const c=unit?.character,slots=c?.equipment?.slots||{};
  return MISSION_POCKETS.map(slot=>{
    const item=(c?.items||[]).find(x=>x.id===slots[slot])||null;
    return {slot,item,potion:missionPotionRow(item)};
  }).filter(p=>p.potion);
}
function missionPotionEffect(potion){ return missionPotionRules().text(potion); }
// Téléportation (Idan, 2027-01-01 : « sans ldv. Libre. Pas de restriction et pas d'attaque d'opportunités ») : toute case
// libre à portée, où tient toute son empreinte (grande créature, cavalier et monture).
function missionTeleportCells(unit,range){
  const e=game.mission?.engine;
  if(!e||!unit) return [];
  const others=new Set(missionUnitsWithMounts().filter(x=>x.alive&&!x.offMap&&x!==unit&&x!==unit.mount&&x!==unit.rider)
    .flatMap(missionFootprint).map(c=>missionKey(c.q,c.r)));
  const fits=c=>(e.footprintAt?e.footprintAt(c.q,c.r,e.sizeOf(unit),unit.facing):[c])
    .every(x=>validMissionHex(x.q,x.r)&&!others.has(missionKey(x.q,x.r))&&!missionTerrainAt(x.q,x.r)&&!missionDecorBlocksMove(x.q,x.r,unit));
  return missionCells().filter(c=>{ const d=e.axialDistance(unit,c); return d>0&&d<=range&&fits(c); });
}
function missionTeleportMode(){
  const mode=String(game.mission?.mode||"");
  return mode.startsWith("teleport:")?mode.slice(9):null;
}
// Pourquoi la fiole ne servirait à rien maintenant (bouton grisé, l'IA s'abstient), ou "". drinker : celui qui la boit
// (le cheval avec « Viser le cheval ») ; l'action rapide reste celle du cavalier.
function missionPotionDrinker(unit,potion){
  return game.mission?.aimMount&&["soin","mana"].includes(potion.effet)&&game.mission.engine.mountOf?.(unit)||unit;
}
function missionPotionBlock(unit,potion,drinker=unit){
  if(!unit?.alive||unit.quickAvailable===false) return "Action rapide déjà utilisée.";
  if(potion.effet==="soin"&&drinker.withered) return "Flétri"+(missionFeminine(drinker)?"e":"")+" : aucun soin.";
  if(potion.effet==="soin"&&drinker.hp>=drinker.pvMax) return "PV au maximum.";
  const magic=missionMagic();
  if(potion.effet==="mana"&&(!magic||magic.currentMana(drinker)>=magic.manaMax(drinker))) return "Mana au maximum.";
  if(potion.effet==="teleportation"&&!missionTeleportCells(unit,potion.value).length) return "Aucune case libre à portée.";
  if(potion.effet==="poison_arme"&&!game.mission.engine.canPoisonWeapon(unit)) return "Il ne sait pas empoisonner une arme.";
  if(potion.effet==="poison_arme"&&!game.mission.engine.activeWeaponItem(unit)) return "Aucune arme à enduire.";
  // Ni arme contondante ni arme à feu (Idan, 2026-11-12) : combat-engine.js, poisonableWeapon.
  if(potion.effet==="poison_arme"&&!game.mission.engine.poisonableWeapon(game.mission.engine.weaponTemplate(game.mission.engine.activeWeaponItem(unit))))
    return "Cette arme ne peut pas être empoisonnée.";
  return "";
}
// Combien de temps dure l'effet, dit comme pour un sort qu'on se lance soi-même (l'activation en cours compte).
function missionSelfDuration(turns){
  return turns>1?"pour cette activation et la suivante":"jusqu’à sa prochaine activation";
}
// cell : la case d'arrivée d'une potion de téléportation.
function useMissionPotion(unit,slot,cell=null){
  const m=game.mission,entry=missionBeltPotions(unit).find(p=>p.slot===slot);
  if(!m||!entry||missionPotionBlock(unit,entry.potion,missionPotionDrinker(unit,entry.potion))) return false;
  const {item,potion}=entry,name=unit.character.name,value=Number(potion.value)||0,lower=potion.name.toLowerCase();
  if(potion.effet==="teleportation"&&!(cell&&missionTeleportCells(unit,value).some(c=>c.q===cell.q&&c.r===cell.r))) return false;
  unit.quickAvailable=false;
  // Avec « Viser le cheval », le cavalier fait boire sa monture (Idan, 2026-11-07), une potion de soin ou de mana.
  const drinker=missionPotionDrinker(unit,potion),horse=drinker!==unit?drinker:null;
  const who=horse?name+" fait boire à "+horse.character.name:name+" boit";
  if(potion.effet==="soin"){
    const healed=healMissionUnit(drinker,Math.ceil(drinker.pvMax*value/100-1e-9));
    missionLog(who+" une "+lower+" : +"+healed+" PV ("+Math.max(0,drinker.hp)+" / "+drinker.pvMax+").","magic");
  }else if(potion.effet==="mana"){
    const magic=missionMagic(),max=magic.manaMax(drinker),before=magic.currentMana(drinker);
    drinker.character.mana=Math.round(Math.min(max,before+Math.ceil(max*value/100-1e-9))*100)/100;
    const gained=Math.round(drinker.character.mana-before);
    missionLog(who+" une "+lower+" : +"+gained+" mana ("+Math.floor(drinker.character.mana)+" / "+Math.round(max)+").","magic");
    missionFx(drinker,"+"+gained+" mana","heal");
  }else if(potion.effet==="caracteristique"){
    // Une potion s'ajoute au sort du même effet (Idan, 2027-01-01 : « potions+ sort ok ») : sa propre entrée ; la même
    // potion bue à nouveau remplace la première.
    unit.statBuffs={...(unit.statBuffs||{}),["potion:"+potion.code]:{stats:[potion.stat],value,unit:"points",turns:potion.turns-1,label:potion.name}};
    if(potion.stat==="Constitution") missionRefreshMaxHp(unit);
    missionLog(who+" une "+lower+" : "+missionPotionRules().statText(potion)+", "+missionSelfDuration(potion.turns)+".","magic");
    missionFx(unit,"+"+value+" "+potion.stat,"heal");
  }else if(potion.effet==="resistance"){
    const floor={...(unit.resistanceFloor||{})};
    for(const type of potion.types) floor[type]={value,turns:potion.turns-1,code:potion.code,label:potion.name};
    unit.resistanceFloor=floor;
    const rules=missionPotionRules();
    missionLog(who+" une "+lower+" : "+rules.resistanceLabel(potion.types).toLowerCase()+" à "+value+(value>=100?" (immunité)":"")
      +", "+missionSelfDuration(potion.turns)+".","magic");
    missionFx(unit,value>=100?"Immunisé":"Résistance "+value,"heal");
  }else if(potion.effet==="teleportation"){
    // Ni ligne de vue, ni attaque d'opportunité, ni sentinelle : il disparaît et réapparaît (son cheval avec lui).
    const from={q:unit.q,r:unit.r},distance=m.engine.axialDistance(from,cell);
    unit.q=cell.q;unit.r=cell.r;
    missionLog(who+" une "+lower+" et réapparaît "+missionCases(distance)+" plus loin.","move");
    missionFx(unit,"Téléporté","magic");
  }else if(potion.effet==="poison_arme"){
    const weapon=m.engine.activeWeaponItem(unit),turns=Number(potion.turns)||3;
    unit.weaponPoison={turns:Math.max(0,turns-1),code:potion.poison,tier:potion.tier,itemId:weapon.id,weapon:weapon.name};
    missionLog(name+" enduit son arme ("+weapon.name+") d’une "+lower+" : "+missionTurns(turns)
      +", chaque coup qui blesse empoisonne.","magic");
    missionFx(unit,"Arme empoisonnée","poison");
  }
  // La fiole est consommée : elle quitte la ceinture du mercenaire.
  unit.character.items=(unit.character.items||[]).filter(x=>x!==item);
  unit.character.equipment.slots[slot]=null;
  if(missionTeleportMode()===slot) m.mode=null;
  return true;
}
// Une ligne par potion et par tier, avec leur nombre. La téléportation demande une case : le bouton choisit le mode.
function renderMissionPotionButtons(u){
  const groups=new Map(),m=game.mission;
  for(const p of missionBeltPotions(u)){
    const key=p.potion.code+"-"+p.potion.tier,group=groups.get(key);
    if(group) group.count+=1; else groups.set(key,{...p,count:1});
  }
  return [...groups.values()].map(({slot,potion,count})=>{
    const effect=missionPotionEffect(potion),reason=missionPotionBlock(u,potion,missionPotionDrinker(u,potion));
    const selected=potion.effet==="teleportation"&&missionTeleportMode()===slot;
    return `<button class="secondary mission-spell mission-potion${selected?" selected":""}" data-potion="${esc(slot)}" data-bulle-titre="${esc(potion.name)}" data-bulle="${esc("Action rapide, sur soi · "+effect+(reason?"\n"+reason:""))}"${reason?" disabled":""}>`
      +`<span class="mission-spell-text">${esc(potion.name)}${count>1?" ×"+count:""}<small>rapide · ${esc(effect)}</small></span></button>`;
  }).join("");
}
// Le bouton d'une potion : la boire, ou, pour la téléportation, choisir la case (re-cliquer annule).
function clickMissionPotion(slot){
  const u=missionActiveUnit(),entry=missionBeltPotions(u).find(p=>p.slot===slot);
  if(!entry) return false;
  if(entry.potion.effet==="teleportation"){
    toggleMissionMode("teleport:"+slot);
    return false;
  }
  return useMissionPotion(u,slot);
}
// IA et combat automatique : une potion de soins sous 30 % des PV ; sinon une potion de mana quand le mana ne suffit plus
// pour aucun sort connu.
function missionAiPotion(unit){
  const potions=missionBeltPotions(unit);
  if(!potions.length||unit.quickAvailable===false) return;
  const heal=potions.find(p=>p.potion.effet==="soin");
  if(heal&&unit.hp<unit.pvMax*0.3&&useMissionPotion(unit,heal.slot)) return;
  const magic=missionMagic(),spells=magic?magic.knownSpells(unit):[];
  const mana=potions.find(p=>p.potion.effet==="mana");
  if(mana&&spells.length&&magic.currentMana(unit)<Math.min(...spells.map(s=>magic.manaCost(unit,s.code)))) useMissionPotion(unit,mana.slot);
}
// Le Crachat de venin reçu (doc 12) : l'IA crache, d'abord (le venin ne dure qu'une ou deux activations), sur l'ennemi le
// plus faible à sa portée et en vue. En combat automatique, le venin donné à un mercenaire n'est plus perdu.
function missionAiSpit(unit){
  const magic=missionMagic();
  if(!unit.venom||unit.quickAvailable===false||!magic) return;
  const foes=missionOpponents(unit).filter(f=>!f.offMap&&!missionHiddenFrom(f,unit)
    &&magic.canSpit(unit,f,{lineOfSight:missionLineOfSight(unit,f)}).ok);
  if(foes.length) spitMissionVenom(unit,foes.sort((a,b)=>a.hp-b.hp)[0]);
}
// … et la fiole de poison au premier contact, juste avant de frapper.
function missionAiCoat(unit){
  if(unit.weaponPoison||unit.quickAvailable===false) return;
  const vial=missionBeltPotions(unit).find(p=>p.potion.effet==="poison_arme");
  if(vial) useMissionPotion(unit,vial.slot);
}

// Au-delà de 8 sorts connus, la barre de sorts devient un grimoire à onglets (un par école).
const MISSION_GRIMOIRE_MIN=9;
function renderMissionSpellBar(u){
  const m=game.mission,magic=missionMagic();
  if(!u||m.phase!=="player"||m.over) return "";
  return renderMissionOwnSpellBar(u)+renderMissionMountSpells(u);
}
// Les sorts de la monture (la licorne : Création de double) : son mana, ses actions.
function renderMissionMountSpells(u){
  const m=game.mission,magic=missionMagic(),horse=m.engine.mountOf?.(u);
  const spells=horse&&magic?magic.knownSpells(horse):[];
  if(!spells.length) return "";
  const button=s=>missionSpellButton(horse,s,"mount");
  return `<span class="mission-mana">${esc(horse.character.name.split(" ")[0])} · mana ${Math.floor(magic.currentMana(horse))}/${Math.round(magic.manaMax(horse))}</span>`
    +spells.map(button).join("");
}
function missionSpellButton(u,s,caster=null){
  const m=game.mission,magic=missionMagic(),mana=magic.currentMana(u);
  const cost=magic.manaCost(u,s.code),p=magic.castChance(u,s.code).p,quick=s.action==="rapide";
  const used=quick?u.quickAvailable===false:u.attackAvailable===false;
  const reason=used?(quick?"Action rapide déjà utilisée.":"Action principale déjà utilisée."):mana<cost?"Pas assez de mana.":"";
  // La bulle du jeu (picto-ui.js, data-bulle ; Idan, 2026-12-20) : sa description remplie pour ce lanceur, comme sur la fiche
  // (ui.js, spellText : la portée, l'effet, la durée… au lieu de {portee}, {effet}, {duree}).
  const description=typeof spellText==="function"?spellText(u.character||u,s).parts.map(x=>x.v??x.t).join(""):s.description;
  const bulle=[(quick?"Action rapide":"Action principale")+" · "+cost+" mana · "+Math.round(p)+" % de réussite",description,reason].filter(Boolean).join("\n");
  const selected=m.mode==="spell:"+s.code&&(m.spellCaster||null)===caster;
  return `<button class="secondary mission-spell${selected?" selected":""}" data-spell="${esc(s.code)}"${caster?` data-spell-caster="${caster}"`:""} data-bulle-titre="${esc(s.nom)}" data-bulle="${esc(bulle)}"${reason?" disabled":""}>`
    +`${typeof spellIconHtml==="function"?spellIconHtml(s):""}`
    +`<span class="mission-spell-text">${esc(s.nom)}<small>${quick?"rapide":"principale"} · ${cost} mana · ${Math.round(p)} %</small></span></button>`;
}
function renderMissionOwnSpellBar(u){
  const m=game.mission,magic=missionMagic();
  if(!magic) return renderMissionPotionButtons(u);
  const spells=magic.knownSpells(u);
  // Crachat de venin reçu : un bouton de tir, même sans sort connu.
  const venom=u.venom?`<button class="secondary mission-spell${m.mode==="venom"?" selected":""}" data-venom="1" data-bulle-titre="Cracher du venin" data-bulle="${esc("Action rapide · "
    +u.venom.min+" à "+u.venom.max+" cases\nDégâts de poison ; la cible blessée est empoisonnée."+(u.quickAvailable===false?"\nAction rapide déjà utilisée.":""))}"`
    +`${u.quickAvailable===false?" disabled":""}><span class="mission-spell-text">Cracher du venin<small>rapide · ${u.venom.min}–${u.venom.max} cases</small></span></button>`:"";
  const potions=renderMissionPotionButtons(u);
  if(!spells.length) return venom+potions;
  const mana=magic.currentMana(u);
  const button=s=>missionSpellButton(u,s);
  const head=`<span class="mission-mana">Mana ${Math.floor(mana)}/${Math.round(magic.manaMax(u))}</span>`;
  // Le venin reçu passe avant les sorts (après les onglets du grimoire, qui gardent leur ligne) : au bout d'une longue
  // liste, il tombait sous le bord de la barre (Idan, 2026-12-27 : « On lance le sort sur un allié. L'allié devrait
  // pouvoir tirer, sauf que ça ne marchait pas. »).
  if(spells.length<MISSION_GRIMOIRE_MIN) return head+venom+spells.map(button).join("")+potions;
  // Beaucoup de sorts : le grimoire se range par école, un onglet par école (les boutons restent tous dans la page).
  const school=s=>s.ecole||"Autres";
  const schools=[...new Set(spells.map(school))];
  const open=schools.includes(m.spellSchool)?m.spellSchool:school(spells.find(s=>m.mode==="spell:"+s.code)||spells[0]);
  return head+`<span class="mission-grimoire-tabs">`+schools.map(name=>`<button class="mission-school-tab${name===open?" selected":""}" type="button" data-spell-school="${esc(name)}">`
      +`${esc(name)}<small>${spells.filter(s=>school(s)===name).length}</small></button>`).join("")+`</span>`+venom
    +schools.map(name=>`<span class="mission-school${name===open?"":" hidden"}">${spells.filter(s=>school(s)===name).map(button).join("")}</span>`).join("")+potions;
}

function nearestMissionTarget(unit){
  const targets=livingMissionUnits(unit.team==="player"?"enemy":"player").filter(t=>!t.camouflaged);
  return [...targets].sort((a,b)=>{
    const da=game.mission.engine.axialDistance(unit,a),db=game.mission.engine.axialDistance(unit,b);
    return da-db||a.hp-b.hp;
  })[0]||null;
}

function enemyTryUsefulSet(unit,target){
  const e=game.mission.engine;
  const distance=e.axialDistance(unit,target);
  let weapon=e.weaponTemplate(e.activeWeaponItem(unit));
  let mode=e.isRangedWeapon(weapon)?"ranged":"melee";
  const usable=mode=>e.canAttackAtDistance(unit,distance,mode)&&(mode!=="ranged"||missionLineOfSight(unit,target));
  if(usable(mode)) return;

  if(!unit.quickAvailable||!e.canSwitchWeaponSet(unit)) return;
  const before=unit.activeSet;
  e.switchWeaponSet(unit);
  weapon=e.weaponTemplate(e.activeWeaponItem(unit));
  mode=e.isRangedWeapon(weapon)?"ranged":"melee";
  if(usable(mode)){
    unit.quickAvailable=false;
    missionLog(unit.character.name+" change d’arme : "+e.activeWeaponItem(unit).name+".","gear");
  }else{
    unit.activeSet=before;
  }
}

// IA : une arme déchargée est rechargée avec l'Action rapide, si elle est encore disponible.
function enemyTryReload(unit){
  if(!unit.quickAvailable) return;
  const item=game.mission.engine.reload(unit);
  if(!item) return;
  unit.quickAvailable=false;
  missionLog(unit.character.name+" recharge son "+item.name+".","gear");
}

// L'IA avance vers sa cible par le vrai chemin, autour du décor (Dijkstra jusqu'à une case voisine de la cible), aussi
// loin que son mouvement le permet ; sans chemin, vers la case atteignable la plus proche à vol d'oiseau.
function enemyMoveToward(unit,target,{second=true}={}){
  const e=game.mission.engine,budget=unit.movementRemaining??e.movementBase(unit);
  let best={path:[],distance:e.axialDistance(unit,target)};
  const blocked=occupiedMissionKeys(unit);
  if(!missionMireAt(unit.q,unit.r)){
    let full=null;
    for(const [,found] of missionPaths({q:unit.q,r:unit.r},blocked,Infinity,null,unit)){
      const end=found.path[found.path.length-1];
      if(end&&e.axialDistance(missionAt(unit,end),target)<=1){ full=found.path; break; }
    }
    if(full){
      const path=[];
      let spent=0;
      let prev={q:unit.q,r:unit.r};
      const blockedNow=missionLarge(unit)?occupiedMissionKeys(unit):null;
      prev={q:unit.q,r:unit.r,facing:unit.facing};
      for(const step of full){
        spent+=blockedNow?(missionLargeStep(unit,prev,step,blockedNow)?.cost??Infinity):missionStepCost(step,prev,unit);
        if(spent>budget) break;
        path.push(step); prev=step;
      }
      if(path.length) best={path,distance:e.axialDistance(path[path.length-1],target)};
    }
  }
  if(!best.path.length){
    // Les chemins viennent dans l'ordre des coûts : à distance égale, le moins cher.
    for(const path of missionReachablePaths(unit,budget).values()){
      if(!path.length) continue;
      const dist=e.axialDistance(path[path.length-1],target);
      if(dist<best.distance) best={path,distance:dist};
    }
  }

  // Bloqué (un nain lent au pied d'une forêt en montée : la première case coûte plus que tout son mouvement) : comme le
  // joueur, il renonce à attaquer pour un second mouvement (doc 04), plutôt que de rester planté là pour tout le combat.
  if(!best.path.length&&second&&budget>0&&unit.attackAvailable!==false&&!unit.secondMove&&!unit.rider
    &&e.axialDistance(unit,target)>1){
    unit.attackAvailable=false;
    unit.secondMove=true;
    unit.movementRemaining=budget+e.movementBase(unit);
    missionLog(unit.character.name+" renonce à attaquer pour un second mouvement.","move");
    enemyMoveToward(unit,target,{second:false});
    return;
  }
  const ambushBefore=unit.aiAmbush||0;
  if(best.path.length) best.path=missionAiKeepFormation(unit,best.path);
  if(best.path.length){
    const moved=moveMissionUnitAlongPath(unit,best.path);
    if(moved) missionLog(unit.character.name+" avance de "+missionCases(moved)+".","move");
  }
  // Se cacher en embuscade (Idan, 2026-11-18 : « oui ») : celui qui s'arrête hors de vue pour attendre en embuscade prend
  // « Se cacher » avec son action rapide, puisqu'il n'en fait rien d'autre.
  if((unit.aiAmbush||0)>ambushBefore) missionHide(unit);
}
// IA commune, premier jet (Idan, 2026-11-07) : se regrouper et se cacher, avant le contact.
// - Se regrouper : un combattant de mêlée n'avance pas à plus de combat.ai.cohesion_hexes cases devant le plus en retard
//   de ses alliés de mêlée (on avance au pas du plus lent) ; le plus en retard avance toujours.
// - Se cacher : encore camouflé et hors de vue des ennemis, il n'entre pas dans leur vue s'il ne pourra pas frapper au tour
//   suivant ; il attend en embuscade, au plus combat.ai.ambush_turns tours.
function missionAiKeepFormation(unit,path){
  const e=game.mission.engine,foes=missionOpponents(unit).filter(o=>!o.offMap&&!o.decoy&&!missionHiddenFrom(o,unit));
  if(!foes.length||!path.length) return path;
  const foeDist=x=>Math.min(...foes.map(o=>e.axialDistance(x,o)));
  const cellDist=c=>foeDist(missionAt(unit,c));
  const melee=u=>!e.isRangedWeapon(e.weaponTemplate(e.activeWeaponItem(u)));
  let out=path;
  // Un blessé qui souffle à l'arrière ne retient pas le groupe (sinon les valides l'attendaient : combat bloqué).
  const ratio=missionAiConstant("combat.ai.retreat_hp_ratio",0.3);
  const pack=livingMissionUnits(unit.team).filter(a=>a!==unit&&!a.offMap&&!a.decoy&&!a.fleeing&&!a.summon&&!a.rider
    &&!a.character?.staysBehind&&a.hp>=a.pvMax*ratio&&melee(a));
  if(pack.length&&melee(unit)){
    const limit=Math.max(...pack.map(foeDist))-missionAiConstant("combat.ai.cohesion_hexes",3);
    let keep=out.length;
    while(keep>0&&cellDist(out[keep-1])<limit) keep--;
    out=out.slice(0,keep);
  }
  if(unit.camouflaged&&out.length&&(unit.aiAmbush||0)<missionAiConstant("combat.ai.ambush_turns",2)){
    const seen=c=>foes.some(o=>missionLineOfSight(o,missionAt(unit,c),{units:false}));
    const end=out[out.length-1],strike=(Number(e.movementBase(unit))||0)+1;
    if(!seen({q:unit.q,r:unit.r})&&seen(end)&&cellDist(end)>strike){
      let keep=out.length;
      while(keep>0&&seen(out[keep-1])) keep--;
      out=out.slice(0,keep);
      unit.aiAmbush=(unit.aiAmbush||0)+1;
    }
  }
  return out;
}
// Reculer, premier jet (Idan, 2026-11-07 : « Je recule pas si je suis à 10% de PV mais que je pense que je vais faire le
// coup de grace ») : sous combat.ai.retreat_hp_ratio de ses PV, celui qui n'est au contact d'aucun ennemi et n'a pas de
// coup de grâce à portée ce tour (un ennemi sous combat.ai.finish_hp_ratio de ses PV) recule vers les siens, sur une case
// plus loin des ennemis et plus près d'un allié valide, sans attaque d'opportunité ; déjà au plus loin, il reste là ; sans
// allié valide (le nécromancien en retrait ne compte pas), il se bat. Les morts-vivants, les invocations et les leurres ne
// reculent pas.
function missionAiRetreat(unit){
  const e=game.mission.engine,ch=unit.character;
  if(!unit.alive||unit.fleeing||unit.decoy||unit.summon||unit.rider||ch?.undead||ch?.staysBehind) return false;
  if(unit.hp>=unit.pvMax*missionAiConstant("combat.ai.retreat_hp_ratio",0.3)) return false;
  if(!(unit.movementRemaining>0)||missionMireAt(unit.q,unit.r)) return false;
  const foes=missionOpponents(unit).filter(o=>!o.offMap&&!o.decoy&&!missionHiddenFrom(o,unit));
  if(!foes.length||foes.some(o=>e.axialDistance(unit,o)<=1)) return false;
  const reach=unit.movementRemaining+1,finish=missionAiConstant("combat.ai.finish_hp_ratio",0.25);
  if(foes.some(o=>!o.camouflaged&&o.hp<=o.pvMax*finish&&(missionUsableHands(unit,o).length||e.axialDistance(unit,o)<=reach))) return false;
  const foeDist=c=>Math.min(...foes.map(o=>e.axialDistance(c,o)));
  // On recule vers un allié valide qui peut nous couvrir ; sans lui, on se bat (sinon deux blessés se poursuivaient
  // sans fin, l'un reculant quand l'autre avançait).
  const ratio=missionAiConstant("combat.ai.retreat_hp_ratio",0.3);
  const allies=livingMissionUnits(unit.team).filter(a=>a!==unit&&!a.offMap&&!a.decoy&&!a.fleeing&&!a.character?.staysBehind
    &&a.hp>=a.pvMax*ratio);
  if(!allies.length) return false;
  const allyDist=c=>Math.min(...allies.map(a=>e.axialDistance(c,a)));
  const here=foeDist(unit);
  let best=null;
  for(const path of missionReachablePaths(unit,unit.movementRemaining).values()){
    if(!path.length) continue;
    const end=missionAt(unit,path[path.length-1]),d=foeDist(end);
    if(d<=here||missionPathOpportunityCount(unit,path)>0) continue;
    const score=2*d-allyDist(end);
    if(!best||score>best.score) best={path,score};
  }
  // Déjà au plus loin : il reste là (avant, il revenait au combat puis reculait, tour après tour).
  if(!best){ missionLog(ch.name+" reste en retrait pour souffler.","move"); return true; }
  const moved=moveMissionUnitAlongPath(unit,best.path);
  if(moved) missionLog(ch.name+" recule de "+missionCases(moved)+" pour souffler.","move");
  return moved>0;
}

// Un tireur qui ne peut pas tirer d'où il est (trop près : un arc ne tire pas à moins de 2 cases ; trop loin ; hors de vue)
// cherche, dans son mouvement, la case la moins chère d'où il peut tirer, en provoquant le moins d'attaques d'opportunité.
// Sans cela, deux archers au contact tournaient l'un autour de l'autre sans fin (combat automatique bloqué).
function enemyMoveToShoot(unit,target){
  const e=game.mission.engine;
  if(missionMireAt(unit.q,unit.r)) return false;
  const budget=unit.movementRemaining??e.movementBase(unit);
  let best=null;
  // Les chemins viennent dans l'ordre des coûts : à risque égal, le moins cher.
  for(const path of missionReachablePaths(unit,budget).values()){
    if(!path.length) continue;
    const end=path[path.length-1];
    const there={...unit,q:end.q,r:end.r,facing:end.facing??unit.facing};
    if(!e.canAttackAtDistance(unit,e.axialDistance(end,target),"ranged")||!missionLineOfSight(there,target)) continue;
    const risk=missionPathOpportunityCount(unit,path);
    // Se cacher (IA commune, Idan, 2026-11-07) : à risque égal, la case où le terrain lui donne le plus d'Esquive face à sa
    // cible (grille carrée).
    const cover=missionTerrainDodge(target,{...missionAt(unit,end),character:unit.character,team:unit.team});
    if(!best||risk<best.risk||(risk===best.risk&&cover>best.cover)) best={path,risk,cover};
  }
  if(!best) return false;
  const moved=moveMissionUnitAlongPath(unit,best.path);
  if(moved) missionLog(unit.character.name+" se place pour tirer ("+missionCases(moved)+").","move");
  return moved>0;
}

function enemyTryCharge(unit,target){
  const e=game.mission.engine,charge=missionChargeIfClear(unit,target);
  if(!charge) return false;

  unit.movementRemaining=0;
  performMissionCharge(unit,target,charge);
  return true;
}

// Charge CAC V1, avec Contre-charge V1 : la cible réagit une fois pendant la course (mi-course pour une arme
// à distance, entrée dans la portée pour une arme d'hast), avant l'attaque du chargeur. Si la réaction blesse,
// la charge est brisée et le chargeur teste son Courage face à la cible.
function performMissionCharge(unit,target,charge,{chosen=false}={}){
  const m=game.mission,e=m.engine;
  // À deux armes, chaque arme de contre-charge riposte à son propre moment (décision Idan, 2026-10-08).
  // Un cheval monté chargé : son cavalier riposte (Idan, 2026-11-07).
  const defender=e.pairOf?e.pairOf(target):target;
  // Déjà au corps à corps, la cible ne contre-charge pas (Idan, 2026-12-29).
  const reactions=unit.camouflaged?[]:e.counterchargeTriggers(defender,unit,charge,missionOpponents(defender));
  const stillCharging=()=>unit.alive&&!unit.fleeing&&!m.over;
  // Charge aérienne (doc 04 ; Idan, 2026-11-09) : au-dessus de la mêlée ; la contre-charge a deux fois moins de chances de toucher.
  const aerial=Boolean(charge.aerial),flight=aerial?{aerial:true,landing:charge.path[charge.path.length-1]}:{};
  if(aerial) missionLog(unit.character.name+" charge par les airs, au-dessus de la mêlée.","move");
  // Une charge arrêtée avant son attaque reste une charge tentée (Courage, doc 08).
  const broken=()=>{ MercenairesProgression.recordChargeAttempt(unit); };
  let moved=0;
  const advanceTo=at=>{
    const leg=charge.path.slice(moved,at);
    const done=moveMissionUnitAlongPath(unit,leg,flight);
    moved+=done;
    return done===leg.length&&stillCharging();
  };

  for(const reaction of reactions){
    if(!advanceTo(reaction.at)){ broken(); return; }
    const distance=e.axialDistance(defender,unit);
    if(!defender.alive||defender.fleeing||!missionUsableHands(defender,unit).some(h=>h.hand===reaction.hand&&h.mode===reaction.mode)) continue;
    const r=e.resolveAttack(defender,unit,{mode:reaction.mode,distance,hand:reaction.hand,bystanders:missionUnits(),againstAerialCharge:aerial,counterCharge:true});
    logMissionAttack(defender,unit,r,"countercharge");
    missionWeaponEnchantStrike(defender,unit,r);
    const stray=logMissionStray(defender,r);
    checkMissionEnd();
    if(stray) resolveMissionCourage(defender,stray,{ok:true,mode:"ranged",wound:true});
    if(r.wound||!unit.alive){
      broken();
      if(unit.alive&&!m.over){
        missionLog("La charge de "+unit.character.name+" est brisée.","bad");
        resolveMissionCounterchargeCourage(defender,unit,r,charge,charge.travel-moved);
      }
      return;
    }
  }
  if(!advanceTo(charge.path.length)){ broken(); return; }
  performMissionAttack(unit,target,"melee",1,charge,{chosen});
  // La monture frappe aussi (Idan, 2026-11-07 : « La monture frappe également ») : son action principale, avec le bonus de
  // charge, sur la même cible.
  const horse=e.mountOf?.(unit);
  if(horse?.attackAvailable&&unit.alive&&!unit.fleeing&&!m.over&&target.alive&&missionCanAttack(horse,target,"melee")){
    horse.attackAvailable=false;
    performMissionAttack(horse,target,"melee",e.axialDistance(horse,target),charge,{chosen});
  }
}

// Contre-charge V1 : en cas d'échec, le chargeur passe En fuite, fait demi-tour et dépense tout le mouvement
// de charge restant dans la direction opposée ; sans mouvement restant (ou sans case libre), il reste sur place.
function resolveMissionCounterchargeCourage(reactor,charger,result,charge,remaining){
  const e=game.mission.engine;
  const c=e.resolveCourage(reactor,charger,result,{defenderSurplus:0,units:missionUnits()});
  if(!c) return;
  const detail=" (Courage "+Math.round(c.pHold)+" %"+missionAuraNote(c.aura,c.auraFrom,c.whip)+", jet "+c.roll+")";
  if(!c.flees){ missionLog(charger.character.name+" tient bon"+detail+".","info"); MercenairesProgression.recordCourageHeld(charger); missionAuraHold(c); return; }
  missionLog(charger.character.name+" panique et prend la fuite"+detail+" !","bad");
  MercenairesProgression.recordIntimidation(reactor,charger);
  charger.fleeing=true;charger.fleeTurn=0;
  const occupied=occupiedMissionKeys(charger),path=[];
  let at={q:charger.q,r:charger.r};
  for(let i=0;i<remaining;i++){
    const next={q:at.q-charge.step.q,r:at.r-charge.step.r};
    if(!validMissionHex(next.q,next.r)||occupied.has(missionKey(next.q,next.r))) break;
    path.push(next);at=next;
  }
  if(!path.length){ missionLog(charger.character.name+" ne peut pas reculer et reste sur place, en fuite.","move"); return; }
  missionFollowFleePath(charger,path,"fait demi-tour et s’enfuit");
}

function enemyMissionAct(unit,options={}){
  game.mission.actingUnit=unit;
  try{ enemyMissionActivation(unit,options); }
  finally{ if(game.mission) game.mission.actingUnit=null; }
  // Son cheval monté, dans la même activation.
  const m=game.mission,horse=m?.engine.mountOf?.(unit);
  if(!horse||!unit.alive||unit.fleeing||m.over||unit.decoy) return;
  m.actingUnit=horse;
  try{ mountMissionActivation(horse); }finally{ if(game.mission) game.mission.actingUnit=null; }
}

// reset : false pour un mercenaire dont selectNextMissionPlayer vient de commencer l'activation (combat automatique) ;
// sinon le poison, la régénération et les effets à durée compteraient deux fois.
function enemyMissionActivation(unit,{reset=true}={}){
  if(!unit.alive||game.mission.over||unit.decoy) return;
  if(reset) resetMissionActivation(unit);
  // L'IA empoigne une arme « Au choix » à deux mains quand Combat à deux mains vaut au moins Combat à une main.
  unit.twoHandGrip=game.mission.engine.prefersTwoHands(unit);
  if(unit.alive&&missionParalyzedSkip(unit)) return;
  if(unit.fleeing&&resolveMissionFleeingActivation(unit)) return;
  if(!unit.alive||game.mission.over) return;
  if(unit.frenzy){ frenzyMissionActivation(unit); return; }
  if(unit.character?.noAttack){ missionAiStandBy(unit); return; }
  missionAiPotion(unit);
  missionAiSpit(unit);
  if(!unit.alive||game.mission.over) return;
  missionAiCast(unit);
  if(unit.alive&&!game.mission.over) missionAiSpell(unit);
  if(!unit.alive||game.mission.over||unit.attackAvailable===false) return;
  // Reculer (IA commune, Idan, 2026-11-07) ; un tireur tire encore s'il le peut.
  if(missionAiRetreat(unit)){
    if(!unit.alive||game.mission.over||unit.fleeing) return;
    const foe=nearestMissionTarget(unit),en=game.mission.engine;
    if(foe&&en.isRangedWeapon(en.weaponTemplate(en.activeWeaponItem(unit)))&&missionUsableHands(unit,foe).length)
      performMissionAttack(unit,foe,"ranged",en.axialDistance(unit,foe));
    return;
  }
  // En retrait (le nécromancien ; Idan, 2026-11-06 : « B, vas-y ») : tant que ses troupes tiennent, il reste derrière elles
  // et n'avance que pour lancer un sort ; il ne frappe qu'un ennemi à son contact. Seul, il se bat comme les autres.
  if(unit.character?.staysBehind&&livingMissionUnits(unit.team).some(a=>a!==unit&&!a.offMap&&!a.decoy)){
    const foe=nearestMissionTarget(unit);
    if(foe&&game.mission.engine.axialDistance(unit,foe)===1&&missionUsableHands(unit,foe).length){
      missionAiCoat(unit);
      performMissionAttack(unit,foe,"melee",1);
    }
    return;
  }
  let target=nearestMissionTarget(unit);
  // Personne en vue (le décor coupe la vue) : il va chercher l'ennemi le plus proche, puis, s'il le voit, l'attaque ; sinon,
  // un tireur que personne ne voit guette (mode sentinelle, Idan, 2026-11-06 : les ennemis aussi).
  if(!target){
    // L'IA aveugle (Idan, 2026-11-09) : la piste, le camp, sinon la garde ou la ronde.
    const goal=missionAiGoal(unit);
    if(goal) enemyMoveToward(unit,goal);
    else missionAiWatch(unit);
    if(game.mission.over||!unit.alive||unit.fleeing) return;
    target=nearestMissionTarget(unit);
    if(target){
      enemyTryUsefulSet(unit,target);
      enemyTryReload(unit);
      if(missionUsableHands(unit,target).length){
        const w=game.mission.engine.weaponTemplate(game.mission.engine.activeWeaponItem(unit));
        missionAiCoat(unit);
        performMissionAttack(unit,target,game.mission.engine.isRangedWeapon(w)?"ranged":"melee",game.mission.engine.axialDistance(unit,target));
        return;
      }
    }
    missionStandSentinel(unit);
    return;
  }

  enemyTryUsefulSet(unit,target);
  enemyTryReload(unit);
  let e=game.mission.engine,weapon=e.weaponTemplate(e.activeWeaponItem(unit));
  let mode=e.isRangedWeapon(weapon)?"ranged":"melee";
  let distance=e.axialDistance(unit,target);

  if(missionUsableHands(unit,target).length){
    missionAiCoat(unit);
    performMissionAttack(unit,target,mode,distance);
    return;
  }

  if(mode==="melee"&&missionChargeIfClear(unit,target)) missionAiCoat(unit);
  if(mode==="melee"&&enemyTryCharge(unit,target)) return;

  if(mode!=="ranged"||!enemyMoveToShoot(unit,target)) enemyMoveToward(unit,target);
  if(game.mission.over||!unit.alive||unit.fleeing) return;

  target=nearestMissionTarget(unit);
  if(!target){ missionStandSentinel(unit); return; }
  enemyTryUsefulSet(unit,target);
  enemyTryReload(unit);
  weapon=e.weaponTemplate(e.activeWeaponItem(unit));
  mode=e.isRangedWeapon(weapon)?"ranged":"melee";
  distance=e.axialDistance(unit,target);

  if(missionUsableHands(unit,target).length){
    missionAiCoat(unit);
    performMissionAttack(unit,target,mode,distance);
    return;
  }
  missionStandSentinel(unit);
}

// Combat automatique (doc 17 ; Idan, 2026-10-25 : « un mode simu pour tester rapidement les missions ») : votre équipe
// joue avec l'IA des ennemis (cible la plus proche, change d'arme, recharge, charge, attaque) jusqu'à la fin du combat ;
// le bilan de fin de mission est le même. La carte n'est redessinée qu'à la fin.
const AUTO_COMBAT_MAX_TURNS=100;
function autoResolveMission(){
  const m=game.mission;
  if(!m||m.over||m.phase!=="player"||!m.activeUnit) return;
  missionLog("Combat automatique : votre équipe joue seule jusqu’à la fin du combat.","turn");
  m.autoRunning=true;
  try{
    while(!m.over&&m.activeUnit&&m.turn<=AUTO_COMBAT_MAX_TURNS){
      enemyMissionAct(m.activeUnit,{reset:false});
      if(m.over) break;
      endMissionActivation();
    }
  }finally{ m.autoRunning=false; }
  if(!m.over) missionLog("Combat automatique arrêté au tour "+m.turn+" : à vous de jouer.","bad");
  renderMission();
}

// Rythme de l'IA (Idan, 2026-11-04 : « L'IA joue beaucoup trop vite, on n'a rien le temps de comprendre ») : dans la page,
// les ennemis jouent l'un après l'autre ; les déplacements et les coups de chacun s'animent, puis une pause avant le suivant
// (« Accélérer » la raccourcit) ; l'ennemi qui joue est mis en évidence. Sans page (tests) ou en combat automatique : tout le
// tour d'un coup.
// La pause après l'action d'un ennemi, le temps de lire ce qu'il a fait (Idan, 2026-12-04 : « laisser le temps au petit
// cerveau humain de traiter l'information »).
const MISSION_PACE={pause:1500,fastPause:150};
function missionPaced(){
  return typeof window!=="undefined"&&typeof document!=="undefined"&&typeof setTimeout==="function"&&!game.mission?.autoRunning;
}
// La durée des animations en attente (déplacements, coups), en millisecondes.
function missionFxEstimate(fx){
  if(!fx?.length||fx.length>MISSION_FX.cap) return 0;
  let t=0;
  for(const f of fx) t+=f.step?MISSION_FX.step:MISSION_FX.pop;
  return Math.min(t,MISSION_FX.max);
}
function runMissionEnemyTurn(){
  const m=game.mission;
  if(!m||m.over) return;
  // L'avertissement des voleurs de l'usurier : le tour du capitaine fini, le combat s'arrête.
  if(m.usurer?.kind==="warning"){ endUsurerWarning(); return; }
  m.phase="enemy";m.activeUnit=null;m.mode=null;
  // À la cave, pas d'ennemi : deux des nôtres.
  if(!m.cellar) missionLog("Tour ennemi.","turn");
  renderMission();
  if(!missionPaced()){
    for(const unit of m.enemyOrder){
      if(m.over) break;
      enemyMissionAct(unit);
    }
    finishMissionEnemyTurn();
    return;
  }
  m.enemyQueue=[...m.enemyOrder];
  stepMissionEnemyTurn(m);
}
// Un ennemi : sa fenêtre de tour (la caméra sur lui, s'il est visible), puis son action, puis la pause pour la lire ; à la
// fin de la file, la fin du tour (Idan, 2026-12-04 : « laisser le temps au petit cerveau humain de traiter
// l'information »). Un ennemi caché (« on doit sentir que quelque chose bouge et joue ») : sa fenêtre anonyme, la même
// pause ; ni caméra, ni repère sur lui.
function stepMissionEnemyTurn(m){
  if(!m||game.mission!==m||m.phase!=="enemy") return;
  m.enemyTimer=null;
  while(m.enemyQueue?.length&&!m.over){
    const unit=m.enemyQueue.shift();
    if(!unit.alive||unit.decoy) continue;
    const unseen=!missionShownToPlayer(unit);
    m.pacedUnit=unseen?null:unit;
    m.pacedStart={id:unit.id,q:unit.q,r:unit.r,unseen};
    const shown=showMissionTurnCard(unit);
    renderMission();
    if(shown){ m.enemyTimer=setTimeout(()=>actMissionEnemy(m,unit,unseen),shown); return; }
    actMissionEnemy(m,unit,unseen);
    return;
  }
  m.pacedUnit=null;
  m.enemyQueue=null;
  finishMissionEnemyTurn();
}
function actMissionEnemy(m,unit,unseen){
  if(game.mission!==m||m.over||m.phase!=="enemy") return;
  m.enemyTimer=null;
  enemyMissionAct(unit);
  m.pacedUnit=unseen&&!missionShownToPlayer(unit)?null:unit;
  const wait=missionFxEstimate(m.fx)+(game.missionFast?MISSION_PACE.fastPause:MISSION_PACE.pause);
  renderMission();
  m.enemyTimer=setTimeout(()=>stepMissionEnemyTurn(m),wait);
}
function finishMissionEnemyTurn(){
  const m=game.mission;
  if(!m) return;
  if(m.over){ renderMission(); return; }
  m.turn+=1;
  pruneMissionTerrain();
  tickMissionStorms();
  tickMissionBlizzards();
  maintainMissionSummons();
  if(checkMissionEnd()){ renderMission(); return; }
  resolveMissionDetection();
  for(const unit of m.players) unit.acted=false;
  // Un seul blocage au bouclier par tour (Idan, 2026-11-04) : chacun retrouve le sien.
  m.engine.resetShieldBlocks(missionUnits());
  missionLog("Tour "+m.turn+(m.cellar?".":" — votre équipe."),"turn");
  selectNextMissionPlayer();
}

// Modes d'attaque des armes tenues et prêtes (à deux armes, chaque main compte).
function missionHeldModes(u){
  const e=game.mission.engine,modes=new Set();
  for(const hand of e.isDualWielding(u)?["main","off"]:["main"]){
    const item=hand==="off"?e.activeOffhandItem(u):e.activeWeaponItem(u),w=e.weaponTemplate(item);
    if(!w||!e.isLoaded(u,item)) continue;
    if(e.isMeleeWeapon(w)) modes.add("melee");
    if(e.isRangedWeapon(w)) modes.add("ranged");
  }
  return modes;
}

// Un tir demande la ligne de vue (Brouillard).
function missionUsableHands(u,target){
  const e=game.mission.engine;
  if(missionHiddenFrom(target,u)) return [];
  const distance=e.axialDistance(u,target);
  // Au contact, pas de corps à corps à travers une palissade ou une meurtrière (grille carrée, doc 04) ; à 2 cases (arme
  // d'hast, fouet), pas par-dessus un ennemi debout.
  return e.usableHands(u,distance).filter(h=>h.mode==="ranged"?missionLineOfSight(u,target)
    :distance===1?!e.meleeReach||e.meleeReach(u,target):distance!==2||missionReachOver(u,target));
}
// L'arme d'hast (doc 04, étape 3 : « elle frappe par-dessus un allié collé ou un personnage au sol, pas par-dessus un
// ennemi ») : entre les deux, en ligne droite la case du milieu ; en diagonale, les deux cases du coin (bloqué si les deux le
// sont). Pour une grande créature, rien ne change.
function missionReachOver(u,target){
  if(missionLarge(u)||missionLarge(target)) return true;
  const dq=target.q-u.q,dr=target.r-u.r;
  const between=dq===0||dr===0?[[{q:u.q+Math.sign(dq),r:u.r+Math.sign(dr)}]]:[[{q:u.q+dq,r:u.r}],[{q:u.q,r:u.r+dr}]];
  const enemyAt=c=>missionUnits().some(x=>x.alive&&!x.offMap&&!x.prone&&x.team!==u.team&&x!==target&&missionOccupies(x,c.q,c.r));
  return between.some(path=>!path.some(enemyAt));
}
function missionCanAttack(u,target,mode){
  return missionUsableHands(u,target).some(h=>h.mode===mode);
}
// Mode sentinelle (Idan, 2026-11-06 : « Un personnage avec une arme de tir peut se mettre en sentinelle au lieu de tirer. En
// mode sentinelle, pendant le tour de l'adversaire, tire sur la première cible qui se déplace à sa portée. Il a un double
// bonus : plus de précision et plus de chance pour enchaîner plusieurs tirs (sauf arme à feu). Il ne peut passer en mode
// sentinelle que si aucun ennemi ne le voit » ; « les deux » : camouflé, ou hors de la ligne de vue de tous les ennemis ;
// les ennemis aussi). Il y passe à la place de son attaque, et son activation s'arrête là. Bonus : game-core/combat-engine.js
// (SENTINEL).
function missionUnseen(unit){
  return Boolean(unit.camouflaged)||!missionOpponents(unit).some(o=>!o.offMap&&missionLineOfSight(o,unit,{units:false}));
}
function missionCanStandSentinel(unit){
  return Boolean(unit?.alive&&!unit.fleeing&&unit.attackAvailable&&!unit.sentinel&&missionHeldModes(unit).has("ranged")&&missionUnseen(unit));
}
function missionStandSentinel(unit){
  if(!missionCanStandSentinel(unit)) return false;
  unit.attackAvailable=false;
  unit.sentinel={turn:game.mission.turn};
  missionFx(unit,"Sentinelle");
  missionLog(unit.character.name+" se met en sentinelle.","info");
  return true;
}
// Le pas d'un personnage : chaque sentinelle ennemie qui l'a à sa portée, en vue, tire (dans l'ordre d'initiative) ; sa
// sentinelle s'arrête après ce tir. Sinon, elle s'arrête au début de sa prochaine activation (resetMissionActivation).
function missionSentinelReact(mover){
  const m=game.mission;
  const order=mover.team==="player"?m.enemyOrder:m.playerOrder;
  for(const sentinel of order){
    if(m.over||!mover.alive) return;
    if(!sentinel.sentinel||!sentinel.alive||sentinel.fleeing||sentinel.team===mover.team) continue;
    if(!missionCanAttack(sentinel,mover,"ranged")) continue;
    sentinel.sentinel=null;
    missionFx(sentinel,"Sentinelle");
    missionLog(sentinel.character.name+", en sentinelle, tire sur "+mover.character.name+".","info");
    performMissionAttack(sentinel,mover,"ranged",m.engine.axialDistance(sentinel,mover),null,{sentinel:true});
    checkMissionEnd();
  }
}
// Le bouton : le mercenaire se met en sentinelle, puis son activation s'arrête.
function standMissionSentinel(){
  const u=missionActiveUnit(),m=game.mission;
  if(!u||m.phase!=="player"||m.over||!missionStandSentinel(u)) return;
  endMissionActivation();
}
// Attaquer au corps à corps en se déplaçant (Idan, 2026-11-04 : « On doit pouvoir cliquer sur attaquer au CAC en se déplaçant
// automatiquement (ça doit être implicite) ») : un ennemi hors d'atteinte, mais qu'on rejoint avec le mouvement restant. Le
// plus court chemin jusqu'à une case d'où l'arme le frappe ; à égalité, celui qui provoque le moins d'attaques
// d'opportunité. reach : missionReachablePaths, calculé une fois pour plusieurs cibles. null : pas d'approche.
function missionMeleeApproach(u,target,reach=null){
  const m=game.mission,e=m.engine;
  if(!u||!target?.alive||target.team===u.team||!u.attackAvailable||!(u.movementRemaining>0)||missionHiddenFrom(target,u)) return null;
  if(missionCanAttack(u,target,"melee")) return null;
  const dual=e.severalStrikes?e.severalStrikes(u):e.isDualWielding(u),strikesAt=d=>dual?e.usableHands(u,d).some(h=>h.mode==="melee"):e.canAttackAtDistance(u,d,"melee");
  let best=null;
  for(const path of (reach||missionReachablePaths(u,u.movementRemaining)).values()){
    if(!path.length) continue;
    const end=path[path.length-1],distance=e.axialDistance(end,target);
    if(!strikesAt(distance)) continue;
    const cost=missionPathCost(path,u);
    if(best&&cost>best.cost) continue;
    const risk=missionPathOpportunityCount(u,path);
    if(!best||cost<best.cost||risk<best.risk) best={path,risk,distance,cost};
  }
  return best;
}

function missionActionAvailability(){
  const u=missionActiveUnit(),m=game.mission;
  if(!u||!m||m.phase!=="player"||m.over) return {};
  const e=m.engine,w=e.weaponTemplate(e.activeWeaponItem(u)),horse=e.mountOf?.(u);
  // Charger : seulement s'il y a quelqu'un à charger (Idan, 2026-11-14) ; sinon le bouton est grisé et dit pourquoi.
  const chargeReady=u.attackAvailable&&e.isMeleeWeapon(w)&&u.movementRemaining===e.movementBase(u);
  const chargeable=chargeReady&&missionOpponents(u).some(t=>!t.offMap&&missionChargeIfClear(u,t));
  return {
    move:missionCanMove(u),
    melee:u.attackAvailable&&missionHeldModes(u).has("melee"),
    twoHands:u.attackAvailable&&missionHeldModes(u).has("melee")&&e.canGripTwoHands(u),
    ranged:u.attackAvailable&&missionHeldModes(u).has("ranged"),
    sentinel:missionCanStandSentinel(u),
    charge:chargeable,
    chargeNone:chargeReady&&!chargeable,
    // L'attaque de sa monture : son action principale à elle.
    mountMelee:Boolean(horse?.attackAvailable&&missionHeldModes(horse).has("melee")),
    switch:u.quickAvailable&&e.canSwitchWeaponSet(u),
    reload:u.quickAvailable&&e.canReload(u),
    hide:missionCanHide(u),
    secondMove:missionCanSecondMove(u),
    dismount:Boolean(horse)&&u.quickAvailable!==false&&missionDismountCells(u).length>0,
    remount:Boolean(missionRemountable(u)),
    end:true,
    auto:true,
    testSpells:Boolean(missionMagic())&&!m.testSpells
  };
}

// Surbrillance de la portée (Idan, 2026-11-04 : « une attaque, un déplacement ou un sort sélectionné doit montrer une
// surbrillance pour la portée ») : les cases à portée de l'arme (au corps à corps, à distance), de la charge (de 1 à 2 fois le
// mouvement de base, plus la case de la cible) ou du sort choisi ; le déplacement garde ses cases atteignables.
function missionRangeCells(){
  const set=new Set(),m=game.mission,u=missionSpellUnit();
  if(!m||!u||m.phase!=="player"||!m.mode||m.mode==="move") return set;
  const e=m.engine,add=within=>{ for(const c of missionCells()){ const d=e.axialDistance(u,c); if(d>0&&within(d)) set.add(missionKey(c.q,c.r)); } };
  const teleport=missionTeleportMode(),drink=teleport?missionBeltPotions(u).find(p=>p.slot===teleport):null;
  if(drink){
    const reach=Number(drink.potion.value)||0;
    add(d=>d<=reach);
    return set;
  }
  const spellCode=missionSpellMode(),magic=missionMagic();
  if(spellCode){
    const s=magic?.spell(spellCode);
    if(!s||s.cible==="soi"||s.cible==="invocation") return set;
    const reach=Number(magic.range(u,spellCode))||0,min=Number(s.portee_min)||0;
    add(d=>d<=reach&&d>=min);
    return set;
  }
  if(m.mode==="charge"){
    const base=e.movementBase(u);
    add(d=>d-1>=base&&d-1<=2*base);
    return set;
  }
  if(m.mode==="mountMelee"){
    const horse=e.mountOf?.(u);
    if(horse) add(d=>e.usableHands(horse,d).some(h=>h.mode==="melee"));
    return set;
  }
  if(m.mode==="melee"||m.mode==="ranged"){
    const dual=e.severalStrikes?e.severalStrikes(u):e.isDualWielding(u);
    add(d=>(dual?e.usableHands(u,d):(e.canAttackAtDistance(u,d,m.mode)?[{mode:m.mode}]:[])).some(h=>h.mode===m.mode));
  }
  return set;
}
// La zone d'un sort de zone, s'il visait cette case (Idan, 2026-11-04 : « Les sorts de zone doivent montrer en surbrillance la
// zone lors de la sélection ») : mur, cône, ligne, ou disque (anneau) autour de la case ou du lanceur.
function missionSpellAreaCells(u,code,target){
  const magic=missionMagic(),e=game.mission.engine,s=magic?.spell(code);
  if(!s||!u||!target) return [];
  if(s.zone_forme==="mur") return magic.wallCells(u,target,magic.zoneLength(u,code));
  if(s.zone_forme==="cone") return magic.coneCells(u,target,magic.zoneLength(u,code));
  if(s.zone_forme==="ligne") return magic.lineCells(u,target,magic.zoneLength(u,code));
  if(s.zone_rayon_base==null) return [];
  const center=s.cible==="soi"?{q:u.q,r:u.r}:{q:target.q,r:target.r};
  const radius=Number(magic.zoneRadius(u,code))||0,min=Number(s.zone_anneau_min)||0;
  return missionCells().filter(c=>{ const d=e.axialDistance(center,c); return d<=radius&&d>=min; });
}

function targetableMissionCells(){
  const set=new Set(),m=game.mission,u=missionSpellUnit();
  if(m?.phase==="deploy") return missionDeployCells(m.deploySelected);
  if(!m||!u||m.phase!=="player") return set;

  if(m.mode==="move"){
    const {near,far}=missionMoveZones(u);
    for(const zone of [near,far]) for(const [key,path] of zone) if(path.length) set.add(key);
    return set;
  }

  const spellCode=missionSpellMode(),magic=missionMagic();
  if(m.mode==="dismount"){
    for(const c of missionDismountCells(u)) set.add(missionKey(c.q,c.r));
    return set;
  }
  const teleport=missionTeleportMode(),drink=teleport?missionBeltPotions(u).find(p=>p.slot===teleport):null;
  if(drink){
    for(const c of missionTeleportCells(u,Number(drink.potion.value)||0)) set.add(missionKey(c.q,c.r));
    return set;
  }
  if(m.mode==="venom"){
    for(const foe of missionOpponents(u)) if(!foe.offMap&&!missionHiddenFrom(foe,u)&&magic?.canSpit(u,foe,{lineOfSight:missionLineOfSight(u,foe)}).ok) set.add(missionKey(foe.q,foe.r));
    return set;
  }
  if(spellCode){
    if(!magic) return set;
    const twoStep=magic.spell(spellCode);
    if(twoStep?.effet==="deplacement_force"||twoStep?.effet==="degats_paire") return missionTwoStepTargets(twoStep);
    const cible=magic.spell(spellCode)?.cible;
    if(cible==="case"||cible==="case_vide"){
      for(const c of missionCells()) if(magic.canCast(u,c,spellCode,{cellFree:missionCellFree(c),lineOfSight:missionLineOfSight(u,c)}).ok) set.add(missionKey(c.q,c.r));
    }else if(cible==="soi"){
      if(magic.canCast(u,u,spellCode).ok) set.add(missionKey(u.q,u.r));
    }else if(cible==="mort"){
      for(const dead of missionUnits()) if(magic.isCorpse(dead)&&magic.canCast(u,dead,spellCode,{cellFree:missionCellFree({q:dead.q,r:dead.r}),
        lineOfSight:missionLineOfSight(u,dead)}).ok) set.add(missionKey(dead.q,dead.r));
    }else{
      for(const unit of missionUnits()) if(unit.alive&&!unit.offMap&&magic.canCast(u,unit,spellCode,{lineOfSight:missionLineOfSight(u,unit)}).ok) set.add(missionKey(unit.q,unit.r));
    }
    return set;
  }

  const reach=m.mode==="melee"&&u.movementRemaining>0?missionReachablePaths(u,u.movementRemaining):null;
  const horse=m.mode==="mountMelee"?m.engine.mountOf?.(u):null;
  for(const enemy of livingMissionUnits("enemy")){
    if(horse&&missionCanAttack(horse,enemy,"melee")) set.add(missionKey(enemy.q,enemy.r));
    if((m.mode==="melee"||m.mode==="ranged")&&missionCanAttack(u,enemy,m.mode)) set.add(missionKey(enemy.q,enemy.r));
    // En se déplaçant d'abord (Idan, 2026-11-04).
    else if(reach&&missionMeleeApproach(u,enemy,reach)) set.add(missionKey(enemy.q,enemy.r));
    if(m.mode==="charge"&&missionChargeIfClear(u,enemy)) set.add(missionKey(enemy.q,enemy.r));
  }
  return set;
}

function missionRosterMagic(u){
  const magic=missionMagic();
  if(!magic||!magic.knownSpells(u).length) return "";
  // Les renforts en cours sous leur vrai nom (Arme de glace, Peau d'écailles…), pas seulement ceux de l'école du Feu.
  const enchant=u.weaponEnchant?magic.spell(u.weaponEnchant.code)?.nom:null;
  const shields=[...new Set(Object.values(u.elementalBonus||{}).map(b=>magic.spell(b?.code)?.nom).filter(Boolean))];
  return " · Mana "+Math.floor(magic.currentMana(u))+"/"+Math.round(magic.manaMax(u))+(u.regeneration?" · Régénération":"")
    +(enchant?" · "+enchant:"")+shields.map(name=>" · "+name).join("");
}

function missionHpClass(pct){ return pct<=30?" hp-low":pct<=60?" hp-mid":""; }

// Le tier de l’archétype fixe le cadre, y compris pour les chefs. Les ennemis du test libre sont Normal.
// Cadre de nos personnages en combat (Idan, 2026-11-06 : « un cadre de couleur pour nos personnages ? Archer / CAC /
// Magie » ; « combat seulement », « on ne touche pas aux ennemis ») : la couleur de leur domaine du moment (bleu, vert,
// violet ; styles.css) sur le pion, la barre d'ordre de jeu et la liste. Ni les ennemis, ni les invocations.
function missionDomainAttr(unit){
  if(unit.team!=="player"||unit.summon) return "";
  const domain=unit.character?.domain||unit.character?.equipment?.profile?.type;
  return ["melee","ranged","magic"].includes(domain)?` data-domain="${domain}"`:"";
}
function renderMissionPortrait(unit,variant){
  const portrait=renderAvatar(unit.character,{variant,kind:"portrait"});
  if(unit.team!=="enemy"||unit.summon) return portrait;
  const tier=unit.character.archetype?missionRules().archetype(unit.character.archetype)?.tier:null;
  const rank=["novice","normal","veteran","elite"][Number(tier)-1]||"normal";
  return `<span class="enemy-rank-portrait" data-enemy-rank="${rank}">${portrait}<img class="enemy-rank-ring" src="/assets/enemy-ranks/${rank}.webp" alt="" aria-hidden="true" decoding="async"></span>`;
}

// Vue ISO (doc 21) : le pion debout, face à la caméra. Nos mercenaires portent le pion V2 de Chatty, d'après leur
// réputation (Idan, 2026-12-25 : « Bronze / Argent / Or pour la réputation. Les ornements 1 à 5 pour le nombre
// d'étoiles de réputation (1, pas d'ornement) ») ; les ennemis l'écu V4, avec l'ornement de leur rang (I à IV). L'avatar plein pied, la vie dans la fente du pied, le nom au survol, l'ombre au
// sol. Le pion pose le bord avant de son pied sous le centre de sa case (mission-iso.js).
// Les pictos d'état au-dessus du socle (Chatty, assets-src/Pions/etats/ ; tableau validé par Idan, 2026-12-29 : « Valider
// le tableau ») : ses états (game-core/combat-states.js), quatre au plus, chacun dans un récepteur de Chatty (les
// médaillons du pion V2, les hexagones de l'écu ; leurs places : les README de assets-src/Pions/), le picto blanc teint
// dans la couleur de sa famille.
function missionCombatStateRules(){
  const m=game.mission;
  if(!m||typeof MercenairesCombatStates==="undefined") return null;
  return m.combatStates||(m.combatStates=MercenairesCombatStates.createCombatStateRules({reference:game.referenceData}));
}
function missionCombatStates(unit){
  const rules=missionCombatStateRules(),magic=missionMagic(),regen=missionRegeneration();
  if(!rules) return [];
  return rules.statesOf(unit,{flies:missionFlies,undead:u=>magic?.isUndead?.(u),encircled:missionEncircled,
    winded:u=>Number(game.mission?.engine?.speedFatigue?.(u))>0,naturalRegeneration:u=>Boolean(regen?.points?.(u.character)),
    isMalus:code=>Boolean(magic?.spell?.(code)?.malus)});
}
// Les récepteurs sur la toile du pion (en % de la toile : 1040 × 1760 pour le V2, 650 × 1100 pour l'écu) : le médaillon
// dans la finition du pion, l'hexagone d'acier noir de l'écu ; de 2 à 9 effets, la pastille de Chatty au premier plan
// (sa place : assets-src/Pions/etats/INTEGRATION.md, dans styles.css).
function renderMissionIsoStates(unit,kind,fin="bronze"){
  const rules=missionCombatStateRules();
  const states=rules?rules.shown(missionCombatStates(unit)):[];
  if(!states.length) return "";
  const n=states.length,pc=(v,t)=>Math.round(v/t*100000)/1000+"%";
  return `<span class="iso-etats iso-art" aria-hidden="true">${states.map((s,i)=>{
    const k=i-(n-1)/2,box=kind==="ecu"
      ?{left:325+116*k-55,top:80+0.39*Math.abs(116*k)-63,w:110,h:126,W:650,H:1100}
      :{left:424+203*k,top:87,w:192,h:206,W:1040,H:1760};
    return `<span class="iso-etat iso-etat-${kind==="ecu"?"hex":"rond"}" style="left:${pc(box.left,box.W)};top:${pc(box.top,box.H)};width:${pc(box.w,box.W)};height:${pc(box.h,box.H)}"><img class="iso-art" src="/assets/pions/${kind==="ecu"?"hex":"disque-"+fin}.webp" alt="" decoding="async"><i style="--c:${s.couleur};--p:url(/assets/pions/etats/${s.picto}.webp)"></i>${rules.badge(s.nombre)?`<img class="iso-art iso-etat-n" src="/assets/pions/etats/pastilles/${rules.badge(s.nombre)}.webp" alt="" decoding="async">`:""}</span>`;
  }).join("")}</span>`;
}
// La finition d'un pion V2 : le métal de la réputation de son mercenaire, et ses étoiles (l'ornement, dès 2).
function missionIsoFinish(unit){
  const rep=typeof starRules==="function"?starRules().personal(unit.character.reputation):null;
  return {fin:{bronze:"bronze",silver:"argent",gold:"or"}[rep?.metalKey]||"bronze",etoiles:Math.max(1,Math.min(5,Number(rep?.stars)||1))};
}
// Un mercenaire monté (Chatty, assets-src/Pions/montures/*/README.md ; compositions validées par Idan) : le socle commun
// couché sur le plateau, la monture dans le cadre simple, le cavalier avec l'ornement de sa réputation, la même finition
// pour les trois ; chaque jauge suit ses PV (le cavalier en vert, la monture en ambre). Le groupe disparaît dès que la
// monture n'est plus active (à pied, à terre, monture tombée) : chacun reprend son pion.
function renderMissionIsoMounted(unit,horse,classes,pct){
  const e=game.mission.engine,taille=e.sizeOf(unit);
  const centres=missionFootprint(unit).map(c=>missionHexPixel(c.q,c.r));
  const g=MISSION_ISO.mounted(taille,centres);
  if(!g) return null;
  const {fin,etoiles}=missionIsoFinish(unit),px=v=>Math.round(v*100)/100+"px",P=g.plaque;
  const img=(src,cls)=>`<img class="${cls}" src="/assets/pions/${src}" alt="" aria-hidden="true" decoding="async">`;
  const hpOf=u=>Math.max(0,Math.min(100,Math.round(u.hp/u.pvMax*100)));
  const pion=(who,layer,art,bar,extra)=>{
    const w=layer.width,h=w*MISSION_ISO.PION.ratio,pose=MISSION_ISO.POSE.v2,hp=who===unit?pct:hpOf(who);
    return `<div class="iso-pion iso-v2${extra}" style="width:${px(w)};height:${px(h)};left:${px(layer.x-P.x-pose.ax*w)};top:${px(layer.y-P.y-pose.ay*h)};transform-origin:${pose.ax*100}% ${pose.ay*100}%">
        ${art}<span class="iso-face">${renderAvatar(who.character,{variant:"detail",kind:"full"})}</span>
        ${who.alive!==false?renderMissionIsoStates(who,"v2",fin):""}
        <span class="iso-hp${missionHpClass(hp)}" style="left:${bar.left}%;width:${bar.width}%"><i style="width:${hp}%"></i></span>
        ${who===unit?`<strong>${esc(unit.character.name.split(" ")[0])}</strong>`:""}
      </div>`;
  };
  const ws=P.width,cx=P.left+P.width/2,cy=P.top+P.height/2,off=MISSION_ISO.unproject(cx+ws*0.05,cy+ws*0.04),d=ws*1.04;
  return `<div class="${classes.join(" ")} iso-token iso-monte"${missionDomainAttr(unit)} data-unit-id="${esc(String(unit.id))}" data-hex-q="${unit.q}" data-hex-r="${unit.r}" style="left:${px(P.x)};top:${px(P.y)}">
      <i class="iso-ombre" aria-hidden="true" style="width:${px(d)};height:${px(d)};left:${px(off.x-d/2)};top:${px(off.y-d/2)}"></i>
      <span class="iso-socle" aria-hidden="true" style="transform:${MISSION_ISO.FLAT}"><img src="/assets/pions/${g.socle}-${fin}.webp" alt="" decoding="async" style="left:${px(P.left)};top:${px(P.top)};width:${px(P.width)};height:${px(P.height)}"></span>
      ${pion(horse,g.monture,img(`cadre-${fin}.webp`,"iso-art"),g.jauges.monture," iso-monture")}
      ${pion(unit,g.cavalier,(etoiles>1?img(`niveau-${etoiles}-${fin}.webp`,"iso-art"):"")+img(`cadre-${fin}.webp`,"iso-art"),g.jauges.cavalier,"")}
    </div>`;
}
function renderMissionIsoToken(unit,classes,center,pct,taille="normale"){
  const enemy=unit.team==="enemy"&&!unit.summon,kind=enemy?"ecu":"v2";
  const horse=!enemy&&!unit.summon&&unit.alive&&game.mission?.engine?.mountOf?.(unit);
  if(horse&&MISSION_ISO.MONTE[game.mission.engine.sizeOf(unit)]){ const html=renderMissionIsoMounted(unit,horse,classes,pct); if(html) return html; }
  const a=MISSION_ISO.anchor(center.x,center.y,kind),sz=MISSION_ISO.size(taille),sh=MISSION_ISO.shadows(kind,taille);
  const pose=MISSION_ISO.POSE[kind],px=v=>Math.round(v*100)/100+"px";
  const tier=enemy&&unit.character.archetype?Math.max(1,Math.min(5,Number(missionRules().archetype(unit.character.archetype)?.tier)||1)):1;
  const img=(src,cls)=>`<img class="${cls}" src="/assets/pions/${src}" alt="" aria-hidden="true" decoding="async">`;
  // La réputation : le métal donne la finition, les étoiles l'ornement (posé derrière le cadre, comme dans rendu.js).
  const {fin,etoiles}=!enemy&&!unit.summon?missionIsoFinish(unit):{fin:"bronze",etoiles:1};
  const v2=(etoiles>1?img(`niveau-${etoiles}-${fin}.webp`,"iso-art"):"")+img(`cadre-${fin}.webp`,"iso-art");
  const face=`<span class="iso-face">${renderAvatar(unit.character,{variant:"detail",kind:"full"})}</span>`;
  // La jauge et le nom font partie du pion : un décor devant les cache avec lui (Idan, 2026-12-27 : « La barre de vie qui
  // passe à moitié à travers, c'est pas possible… faisons travailler les yeux des joueurs »).
  const boite=`width:${px(sz.width)};height:${px(sz.height)};left:${px(-pose.ax*sz.width)};top:${px(-pose.ay*sz.height)};transform-origin:${pose.ax*100}% ${pose.ay*100}%`;
  // Le pion à la profondeur du centre de sa case, comme les décors : son pied est posé un peu devant (mission-iso.js).
  const recul=`;--recul:${px(MISSION_ISO.recul(kind))}`;
  return `<div class="${classes.join(" ")} iso-token"${missionDomainAttr(unit)} data-unit-id="${esc(String(unit.id))}" data-hex-q="${unit.q}" data-hex-r="${unit.r}" style="left:${px(a.x)};top:${px(a.y)}">
      <i class="iso-ombre" aria-hidden="true" style="width:${px(sh.cast.d)};height:${px(sh.cast.d)};left:${px(sh.cast.x-sh.cast.d/2)};top:${px(sh.cast.y-sh.cast.d/2)}"></i>
      <i class="iso-contact" aria-hidden="true" style="width:${px(sh.contact.w)};height:${px(sh.contact.h)};left:${px(-sh.contact.w/2)};top:${px(-sh.contact.h/2)}"></i>
      <div class="iso-pion iso-${kind}" style="${boite}${recul}">
        ${enemy?img("ecu.webp","iso-art")+face+(tier>1?img(`ecu-rang-${tier}.webp`,"iso-art"):""):v2+face}
        ${unit.alive?renderMissionIsoStates(unit,kind,fin):""}
        ${unit.alive?`<span class="iso-hp${missionHpClass(pct)}"><i style="width:${pct}%"></i></span>`:""}
        <strong>${esc(unit.character.name.split(" ")[0])}</strong>
      </div>
    </div>`;
}

function renderMissionRoster(units){
  return units.filter(u=>!u.vanished&&missionShownToPlayer(u)).map(u=>{
    const pct=Math.max(0,Math.min(100,Math.round(u.hp/u.pvMax*100)));
    return `
    <div class="mission-roster-row ${u.team} ${u.alive?"":"down"}${missionActiveUnit()===u?" active":""}"${missionDomainAttr(u)} data-unit-id="${esc(String(u.id))}" data-bulle="Centrer la carte sur ${esc(u.character.name)}">
      ${renderMissionPortrait(u,"compact")}
      <div class="mission-roster-copy">
        <strong>${esc(u.character.name)}</strong>
        <span>${u.raised?"Relevé en zombie":u.offMap?"A quitté le combat":(u.summon?"Invocation · ":"")+Math.max(0,u.hp)+"/"+u.pvMax+" PV"+(u.hp<0?" ("+u.hp+")":"")+(u.alive&&u.fleeing?" · En fuite":"")+(u.alive&&u.camouflaged?" · Camouflé":"")+(u.alive&&u.sentinel?" · En sentinelle":"")+(u.alive&&u.fatigued?" · "+missionFatigueTag(u):"")+(u.alive&&!game.mission.engine.isLoaded(u,game.mission.engine.activeWeaponItem(u))?" · Arme déchargée":"")}</span>
        ${u.alive&&!u.offMap?`<i class="mission-roster-hp${missionHpClass(pct)}"><b style="width:${pct}%"></b></i>`:""}
        <small>Init ${Math.round(game.mission.engine.initiative(u))} · Mvt ${game.mission.engine.movementBase(u)}${missionRosterMagic(u)}</small>
      </div>
    </div>
  `;}).join("");
}

// Ordre d'activation du tour : votre équipe dans l'ordre d'initiative (déjà joués estompés), puis les ennemis.
function renderMissionInitiative(){
  const m=game.mission,u=missionActiveUnit();
  const shown=x=>x.alive&&!x.offMap&&!x.vanished&&!x.raised&&missionShownToPlayer(x);
  const chip=(x,done)=>`<li class="mission-init ${x.team}${x===u?" active":""}${done?" done":""}"${missionDomainAttr(x)} data-unit-id="${esc(String(x.id))}" data-bulle="${esc(x.character.name)} — initiative ${Math.round(m.engine.initiative(x))}${done?" — a joué":""}">`
    +`${renderMissionPortrait(x,"compact")}</li>`;
  const players=m.playerOrder.filter(shown),enemies=m.enemyOrder.filter(shown);
  return players.map(x=>chip(x,m.phase==="player"&&x.acted)).join("")
    +(players.length&&enemies.length?`<li class="mission-init-sep" aria-hidden="true">⚔</li>`:"")
    +enemies.map(x=>chip(x,false)).join("");
}

// Le mercenaire actif, à gauche de la barre d'actions : portrait, PV, mana, mouvement et actions restantes.
function renderMissionActiveCard(u){
  const m=game.mission;
  if(!u) return m.over?"":`<p class="mission-active-idle">${m.phase==="enemy"?"Les ennemis jouent…":""}</p>`;
  const e=m.engine,magic=missionMagic(),pct=Math.max(0,Math.min(100,Math.round(u.hp/u.pvMax*100)));
  const weapon=e.activeWeaponItem(u),offhand=e.isDualWielding(u)?e.activeOffhandItem(u):null;
  const knows=magic&&magic.knownSpells(u).length;
  const mana=knows?magic.currentMana(u):0,manaMax=knows?Math.round(magic.manaMax(u)):0;
  const moveMax=e.movementBase(u)*(u.secondMove?2:1);
  return `<span class="mission-active-portrait ${u.team}">${renderMissionPortrait(u,"battle")}</span>
    <div class="mission-active-copy">
      <strong>${esc(u.character.name)}</strong>
      <span class="mission-meter hp${missionHpClass(pct)}"><b style="width:${pct}%"></b><em>${Math.max(0,u.hp)} / ${u.pvMax} PV</em></span>
      ${knows?`<span class="mission-meter mana"><b style="width:${manaMax?Math.round(Math.max(0,mana)/manaMax*100):0}%"></b><em>${Math.floor(mana)} / ${manaMax} mana</em></span>`:""}
      <small>Mouvement ${u.movementRemaining}/${moveMax} · Set ${u.activeSet} · ${esc(weapon?.name||MercenairesRecruitDialogue.noWeapon)}${offhand?" + "+esc(offhand.name):""}</small>
      <span class="mission-pips"><i class="${u.attackAvailable?"on":""}" data-bulle="Action principale${u.attackAvailable?" disponible":" utilisée"}">Principale</i><i class="${u.quickAvailable?"on":""}" data-bulle="Action rapide${u.quickAvailable?" disponible":" utilisée"}">Rapide</i></span>
    </div>`;
}

// La fenêtre de tour (Idan, 2026-12-04 : « une petite fenêtre qui dure 5 sec et qui dit tour de Jean-Paul avec son
// portrait, ses pv actuels... Quelques infos de base » ; « Tout le monde » ; puis « Mets moi ça au centre en gros au milieu
// comme une fenêtre Pop Up avec une petite animation ça arrive de la gauche très rapidement. Ça se fige au centre. Ça
// repart à droite. Ce qui manque c'est du rythme dans le jeu ») : au début de chaque activation, la nôtre comme celle d'un
// ennemi qu'on voit (pas d'un ennemi caché), la fiche pop-up de la charte (hover-card-ui.js, renderPopupCard : son
// portrait carré, le cadre de sa culture) au centre de la carte ; elle entre par la gauche, se fige, repart à droite ;
// un ennemi n'agit qu'une fois sa fenêtre repartie (Idan, 2026-12-04 : « Le but sur le combat, c'est de laisser le temps
// au petit cerveau humain de traiter l'information ! Ne pas vouloir aller vite à tout prix, au contraire ! »). Elle ne
// bloque pas les clics. Un ennemi caché a la sienne, anonyme (Idan, 2026-12-04 : « on doit sentir que quelque chose bouge
// et joue... On pourra même subir des dégâts de tir de l'ennemi caché ») : ni nom, ni portrait, ni caméra sur lui. Plus
// courte pour les ennemis quand on accélère ; rien en combat automatique (il joue d'un coup). Une seule par activation.
// Durées en millisecondes (styles.css les reçoit par --tc-in et --tc-out).
const MISSION_TURN_POP={inMs:200,holdMs:2000,outMs:220};
const MISSION_TURN_POP_FAST={inMs:120,holdMs:600,outMs:120};
const missionOfName=name=>MercenairesRecruitDialogue.de(name);
// Ce que dit la page : « Tour de … », ses PV, son mana, son arme et son mouvement, ses états.
function missionTurnCardBody(u){
  const e=game.mission.engine,magic=missionMagic(),pct=Math.max(0,Math.min(100,Math.round(u.hp/u.pvMax*100)));
  const weapon=e.activeWeaponItem(u),offhand=e.isDualWielding?.(u)?e.activeOffhandItem(u):null;
  const knows=magic&&magic.knownSpells(u).length;
  const mana=knows?magic.currentMana(u):0,manaMax=knows?Math.round(magic.manaMax(u)):0;
  const tags=missionStateTags(u);
  const meter=(kind,label,n,total,value)=>`<div class="mission-turn-gauge">
    <span>${label==="PV"?"Points de vie":label}</span><strong>${n} / ${total}</strong>
    <span class="mission-meter ${kind}" role="img" aria-label="${n} / ${total} ${label}"><b style="width:${Math.min(100,Math.max(0,value))}%"></b></span></div>`;
  const icons=typeof hoverItemIcon==="function"?[weapon,offhand].map(hoverItemIcon).join(""):"";
  const movement=e.movementBase(u);
  return `<p class="mission-turn-title">Tour ${esc(missionOfName(u.character.name))}</p>
    ${meter("hp"+missionHpClass(pct),"PV",Math.max(0,u.hp),u.pvMax,pct)}
    ${knows?meter("mana","Mana",Math.floor(mana),manaMax,manaMax?Math.round(mana/manaMax*100):0):""}
    <div class="mission-turn-kit hc-leather">
      <div class="mission-turn-weapon">${icons}<span class="hc-weapon-name">${esc(weapon?.name||MercenairesRecruitDialogue.noWeapon)}${offhand?" + "+esc(offhand.name):""}</span></div>
      <div class="mission-turn-move" aria-label="Mouvement ${movement}">Mouvement <b>${movement}</b></div>
    </div>
    ${tags.length?`<p class="mission-turn-tags hc-heading${tags.length===1&&u.sentinel?" is-ready":""}">${tags.join(" · ")}</p>`:""}`;
}
// L'ennemi caché : rien de lui, seulement qu'il joue.
function renderMissionHiddenTurnCard(){
  return `<div class="mission-turn-plain mission-turn-plain--hidden"><span class="mission-turn-plain-portrait" aria-hidden="true"><b>?</b></span>`
    +`<div class="hc-page mission-turn-page"><p class="mission-turn-title">Tour d’un ennemi caché</p></div></div>`;
}
// La fiche pop-up de la charte ; sans elle (une bête sans fiche, un test sans page), son portrait et la même page.
function renderMissionTurnCard(u){
  if(!missionShownToPlayer(u)) return renderMissionHiddenTurnCard();
  const body=missionTurnCardBody(u);
  if(typeof renderPopupCard==="function"){
    try{ return renderPopupCard(u.character,{eventLabel:u.team==="enemy"?"Tour ennemi":"Tour allié",body,pageClass:"mission-turn-page",cardClass:"mission-turn-hc"}); }catch(error){ /* la page simple */ }
  }
  return `<div class="mission-turn-plain"><span class="mission-turn-plain-portrait">${renderMissionPortrait(u,"battle")}</span><div class="hc-page mission-turn-page">${body}</div></div>`;
}
const missionTurnPops=new Set();
const missionTurnPopShown={mission:null,key:null};
function leaveMissionTurnPop(pop){
  // Déjà en partance : son retrait est prévu, on n'y touche pas.
  if(pop.leaving) return;
  clearTimeout(pop.timer);
  pop.leaving=true;
  pop.classList.remove("is-in");
  pop.classList.add("is-out");
  pop.timer=setTimeout(()=>{ pop.remove?.(); missionTurnPops.delete(pop); },pop.outMs||MISSION_TURN_POP.outMs);
}
function hideMissionTurnCard(){
  for(const pop of missionTurnPops){ clearTimeout(pop.timer); pop.remove?.(); }
  missionTurnPops.clear();
}
// Renvoie sa durée (entrée, pause, sortie) en millisecondes, ou 0 si rien ne s'affiche.
function showMissionTurnCard(u){
  const host=typeof document!=="undefined"&&document.createElement?$("mission-turn-card"):null;
  if(!host) return 0;
  const m=game.mission;
  if(!u||!u.alive||u.offMap||m?.autoRunning) return 0;
  // Une seule fenêtre par activation, même si la carte se redessine.
  const key=(m?.turn||0)+":"+(m?.phase==="enemy"||u.team==="enemy"?"e":"p")+":"+u.id;
  if(missionTurnPopShown.mission===m&&missionTurnPopShown.key===key) return 0;
  Object.assign(missionTurnPopShown,{mission:m,key});
  for(const pop of missionTurnPops) leaveMissionTurnPop(pop);
  const pace=game.missionFast&&u.team==="enemy"?MISSION_TURN_POP_FAST:MISSION_TURN_POP;
  const pop=document.createElement("div");
  pop.className="mission-turn-pop is-in "+(missionShownToPlayer(u)?u.team:"enemy hidden-foe");
  pop.style?.setProperty?.("--tc-in",pace.inMs+"ms");
  pop.style?.setProperty?.("--tc-out",pace.outMs+"ms");
  pop.outMs=pace.outMs;
  pop.innerHTML=renderMissionTurnCard(u);
  host.appendChild(pop);
  missionTurnPops.add(pop);
  const card=pop.querySelector?.(".hover-card");
  if(card&&typeof fitHoverCard==="function") fitHoverCard(card);
  pop.timer=setTimeout(()=>leaveMissionTurnPop(pop),pace.inMs+pace.holdMs);
  return pace.inMs+pace.holdMs+pace.outMs;
}

// Vue de la carte (zoom et déplacement) : une transformation CSS sur #mission-map, qui garde sa taille réelle.
// Tant que le joueur n'a ni zoomé ni déplacé la carte, elle tient entière dans l'écran.
const MISSION_ZOOM={min:0.3,max:2.4,fitMax:1.3,step:1.2};
// Les flèches du clavier : le sens où glisse la carte, et sa vitesse (pixels de la carte par seconde).
const MISSION_KEY_PAN={ArrowLeft:[1,0],ArrowRight:[-1,0],ArrowUp:[0,1],ArrowDown:[0,-1]};
const MISSION_KEY_SPEED=900;
const missionView={mission:null,scale:1,x:0,y:0,fitted:true,activeId:null,drag:null,dragged:false,iso:false};
// Deux vues du combat (Idan, 2026-12-25 : « C'est possible de garder deux vues ? Le mode tactique et le mode ISO ? ») :
// la vue tactique, de dessus, et la vue ISO (doc 21 ; projection dans mission-iso.js). Le choix reste dans le navigateur.
const MISSION_VIEW_KEY="bw-mission-vue";
try{ missionView.iso=typeof localStorage!=="undefined"&&localStorage.getItem(MISSION_VIEW_KEY)==="iso"; }catch(e){}
function missionIsoOn(){ return Boolean(missionView.iso&&typeof MISSION_ISO!=="undefined"); }
// Le sol peint de la vue ISO (mission-sol.js, doc 22 § 3) : une image par carte, calculée une fois (les textures de
// Chatty et leurs bords), posée à plat sous les cases ; en attendant, le fond de la carte. MISSION_SOL_S : pixels de
// l'image par case.
const MISSION_SOL_S=96;
const missionSol={cle:null,url:null,attente:null,textures:null};
function missionSolTextures(){
  if(!missionSol.textures) missionSol.textures=Promise.all(MISSION_SOL.FICHIERS.map(src=>new Promise((ok,ko)=>{
    const img=new Image();
    img.onload=()=>{ const c=document.createElement("canvas");c.width=img.naturalWidth;c.height=img.naturalHeight;
      const x=c.getContext("2d");x.drawImage(img,0,0);ok(x.getImageData(0,0,c.width,c.height)); };
    img.onerror=()=>ko(new Error("Sol introuvable : "+src));
    img.src=src;
  })));
  return missionSol.textures;
}
async function buildMissionSol(grille){
  const maps=await missionSolTextures();
  await new Promise(r=>setTimeout(r,0));
  const r=MISSION_SOL.terrain(grille,MISSION_SOL_S,maps);
  const plat=document.createElement("canvas");plat.width=r.width;plat.height=r.height;
  plat.getContext("2d").putImageData(new ImageData(r.data,r.width,r.height),0,0);
  // L'image de Chatty suit sa grille (x vers le sud, y vers l'ouest) : un quart de tour la remet sur la carte.
  const c=document.createElement("canvas");c.width=r.height;c.height=r.width;
  const x=c.getContext("2d");x.translate(c.width,0);x.rotate(Math.PI/2);x.drawImage(plat,0,0);
  return new Promise(ok=>c.toBlob(b=>ok(b?URL.createObjectURL(b):null),"image/webp",0.92));
}
// Les décors debout de la vue ISO (mission-decors.js, doc 22 § 4) : chaque image dressée face à la caméra, le milieu de
// son bas sur la pointe avant de sa case. Sa profondeur est celle du centre de la case : le pion qui s'y tient passe
// devant, celui de la case de derrière passe derrière. Le premier plan (feuillage, sous-bois) ne vient que si un pion
// que le joueur voit occupe la case, juste devant lui (Chatty, FORET.md et VEGETATION.md).
function renderMissionIsoDecors(m){
  if(typeof MISSION_DECORS==="undefined") return "";
  const occupees=new Set();
  for(const unit of missionUnits()) if(!unit.offMap&&!unit.raised&&missionShownToPlayer(unit))
    for(const c of missionLarge(unit)?missionFootprint(unit):[unit]) occupees.add(missionKey(c.q,c.r));
  const s=MISSION_MAP.size,px=v=>Math.round(v*100)/100+"px";
  // Une image dressée : (ox, oy) son point d'appui, posé sur la place du calque ; z sa profondeur (mission-decors.js).
  const img=(i,cls)=>`<img class="${cls}" src="${i.src}" alt="" decoding="async" style="width:${px(i.width)};height:${px(i.height)};left:${px(-i.ox)};top:${px(-i.oy)};transform-origin:${px(i.ox)} ${px(i.oy)};--z:${px(i.z)}">`;
  let html="";
  const aretes=[];
  // Les maisons (étape 4) : murs, porte, toit et vue en coupe, d'après le plan gardé sur leurs cases. En coupe quand un
  // pion que le joueur voit est dedans, seuil compris (un ennemi caché ne la déclenche jamais), ou au survol du plan.
  const maisons=MISSION_DECORS.maisons(m.decor||[],missionHexPixel,s,MISSION_ISO.DW);
  missionMaisons.parCase=maisons.parCase;
  missionMaisons.occupees=new Set([...occupees].map(k=>{ const [q,r]=k.split(",").map(Number); return maisons.parCase.get(q+","+r); }).filter(Boolean));
  for(const i of maisons.images){
    const coupe=missionMaisons.occupees.has(i.maison)||missionMaisons.survol===i.maison;
    html+=`<div class="iso-decor${coupe?" coupe":""}" aria-hidden="true" data-maison="${esc(i.maison)}" data-role="${i.role}" style="left:${px(i.x)};top:${px(i.y)}">${img(i,"iso-maison")}</div>`;
  }
  for(const d of m.decor||[]){
    if(missionIsEdge(d)){ aretes.push(d); continue; }
    if(d.plan) continue;
    const i=MISSION_DECORS.images(d.code,d.q,d.r,MISSION_ISO.DW);
    if(!i) continue;
    const p=missionHexPixel(d.q,d.r);
    html+=`<div class="iso-decor" aria-hidden="true" data-decor="${esc(d.code)}" style="left:${px(p.x-s)};top:${px(p.y+s)}">${img(i.base,"iso-decor-base")}${i.avant&&occupees.has(missionKey(d.q,d.r))?img(i.avant,"iso-decor-avant"):""}</div>`;
  }
  // Les arêtes (étape 3) : muret, palissade (la face vue), tombes, caisses, et les poteaux des lignes.
  for(const a of MISSION_DECORS.aretes(aretes,missionHexPixel,s,MISSION_ISO.DW))
    html+=`<div class="iso-decor" aria-hidden="true" style="left:${px(a.x)};top:${px(a.y)}">${img(a,"iso-arete")}</div>`;
  return html;
}
// Les maisons de la carte affichée : la maison de chaque case, celles où se tient un pion visible, celle survolée.
const missionMaisons={parCase:new Map(),occupees:new Set(),survol:null};
// La coupe au survol : sans redessiner la carte, la classe passe sur les images de la maison survolée.
function setMissionMaisonSurvol(id){
  if(missionMaisons.survol===id) return;
  const map=$("mission-map");
  for(const old of [missionMaisons.survol,id]) if(old&&map) for(const el of map.querySelectorAll(`.iso-decor[data-maison="${old}"]`))
    el.classList.toggle("coupe",old===id||missionMaisons.occupees.has(old));
  missionMaisons.survol=id;
}
// Le calque du sol (vide tant que l'image n'est pas prête) ; l'image arrivée, la carte se redessine avec.
function missionSolHtml(m){
  if(typeof MISSION_SOL==="undefined"||typeof document==="undefined"||typeof document.createElement!=="function"||typeof URL==="undefined") return "";
  const cases=new Map();
  for(const d of m.decor||[]) if(!missionIsEdge(d)) cases.set(missionKey(d.q,d.r),missionDecorRow(d.code)?.case||d.code);
  const {cols,rows,size}=MISSION_MAP,grille=MISSION_SOL.grille(cols,rows,(q,r)=>cases.get(missionKey(q,r))||"terrain");
  const cle=MISSION_SOL.cle(grille,MISSION_SOL_S);
  if(missionSol.cle!==cle&&missionSol.attente!==cle){
    missionSol.attente=cle;
    buildMissionSol(grille).then(url=>{
      if(missionSol.attente!==cle){ if(url) URL.revokeObjectURL(url); return; }
      if(missionSol.url) URL.revokeObjectURL(missionSol.url);
      Object.assign(missionSol,{cle,url,attente:null});
      if(game.mission&&missionIsoOn()) renderMission();
    }).catch(e=>{ if(missionSol.attente===cle) missionSol.attente=null; console.warn(e); });
  }
  if(missionSol.cle!==cle||!missionSol.url) return `<div class="iso-sol" aria-hidden="true"></div>`;
  const f=MISSION_SOL.cadre(cols,rows),o=missionHexPixel(0,0),s=2*size;
  return `<div class="iso-sol ready" aria-hidden="true"><img src="${missionSol.url}" alt="" style="left:${o.x-size+f.left*s}px;top:${o.y-size+f.top*s}px;width:${f.cols*s}px;height:${f.rows*s}px"></div>`;
}
// Le chargement du combat en vue ISO (Idan, 2026-12-27 : « commencer à calculer avant que ça charge […] avec une barre de
// chargement » ; le sol peint puis les décors arrivaient l'un après l'autre) : la carte reste cachée sous une barre tant
// que le sol et toutes ses images (décors, maisons, arêtes, pions) ne sont pas prêts ; la bannière de phase et la fenêtre
// du premier tour attendent la fin. Au-delà de MISSION_LOADING_MAX, la carte s'affiche quand même.
const MISSION_LOADING_MAX=15000;
const missionLoading={mission:null,done:true,urls:new Map(),after:[],timer:null};
function missionLoadingOn(){ return !missionLoading.done; }
function missionWhenLoaded(fn){ if(missionLoading.done) fn(); else missionLoading.after.push(fn); }
function startMissionLoading(m){
  clearTimeout(missionLoading.timer);
  Object.assign(missionLoading,{mission:m,done:false,urls:new Map(),after:[]});
  missionLoading.timer=setTimeout(finishMissionLoading,MISSION_LOADING_MAX);
  showMissionLoading(0);
}
// Chaque image de la carte dessinée, chargée et décodée une fois ; la carte redessinée en ajoute (le sol arrivé).
function watchMissionLoading(map){
  if(missionLoading.done||missionLoading.mission!==game.mission) return;
  for(const img of map?.querySelectorAll?.("img")||[]){
    const src=img.getAttribute("src");
    if(!src||missionLoading.urls.has(src)) continue;
    missionLoading.urls.set(src,false);
    const done=()=>{ missionLoading.urls.set(src,true); checkMissionLoading(); };
    if(typeof Image==="undefined"){ done(); continue; }
    const probe=new Image();
    probe.onload=()=>(probe.decode?probe.decode():Promise.resolve()).catch(()=>{}).then(done);
    probe.onerror=done;
    probe.src=src;
  }
  checkMissionLoading();
}
function checkMissionLoading(){
  if(missionLoading.done) return;
  const solWaiting=Boolean($("mission-map")?.querySelector?.(".iso-sol:not(.ready)"));
  const states=[...missionLoading.urls.values()],loaded=states.filter(Boolean).length;
  showMissionLoading((loaded+(solWaiting?0:1))/(states.length+1));
  if(!solWaiting&&loaded===states.length) finishMissionLoading();
}
function finishMissionLoading(){
  if(missionLoading.done) return;
  missionLoading.done=true;
  clearTimeout(missionLoading.timer);
  showMissionLoading(null);
  for(const fn of missionLoading.after.splice(0)) fn();
}
// En amont (Idan : « commencer à calculer avant que ça charge ») : pendant le récit de l'éclaireur, le sol se peint et les
// images des décors se chargent ; la carte, ensuite, n'a presque plus rien à attendre.
function prepareMissionIso(m){
  if(!m||!missionIsoOn()||typeof document==="undefined"||typeof document.createElement!=="function") return;
  missionSolHtml(m);
  if(typeof Image==="undefined") return;
  const box=document.createElement("div");
  box.innerHTML=renderMissionIsoDecors(m);
  for(const img of box.querySelectorAll("img")){ const probe=new Image(); probe.src=img.getAttribute("src"); }
}
// part : de 0 à 1 ; null : plus de barre, la carte se montre.
function showMissionLoading(part){
  if(typeof document==="undefined") return;
  $("mission-map")?.classList?.toggle("is-loading",part!=null);
  const box=$("mission-loading");
  if(!box) return;
  box.classList.toggle("hidden",part==null);
  if(part!=null) box.style?.setProperty?.("--part",Math.round(part*100)+"%");
}
// La taille de ce que voit la caméra : la carte à plat, ou la boîte de la carte projetée en vue ISO.
function missionViewSize(){
  const size=missionMapSize();
  if(!missionIsoOn()) return size;
  const b=MISSION_ISO.box(size.width,size.height);
  return {width:b.width,height:b.height};
}
// Un point de la carte à plat (missionHexPixel) là où la caméra le voit.
function missionViewPoint(p){
  if(!missionIsoOn()) return p;
  const size=missionMapSize();
  return MISSION_ISO.viewPoint(p.x,p.y,size.width,size.height);
}
function missionZoomMax(){ return missionIsoOn()?MISSION_ISO.CAMERA.zoomMax:MISSION_ZOOM.max; }

function missionMapSize(){
  return {width:Math.ceil(88+2*MISSION_MAP.size*MISSION_MAP.cols),
    height:Math.ceil(88+2*MISSION_MAP.size*MISSION_MAP.rows)};
}
function missionStageSize(){
  const stage=$("mission-map").parentElement;
  return {w:Number(stage?.clientWidth)||0,h:Number(stage?.clientHeight)||0};
}
function missionFitScale(){
  const {width,height}=missionViewSize(),{w,h}=missionStageSize();
  return Math.min(MISSION_ZOOM.fitMax,w>0?(w-16)/width:1,h>0?(h-16)/height:1);
}
function fitMissionView(){
  const {width,height}=missionViewSize(),{w,h}=missionStageSize(),scale=missionFitScale();
  Object.assign(missionView,{scale,x:w>0?(w-width*scale)/2:0,y:h>0?(h-height*scale)/2:0,fitted:true,anim:null});
}
// La carte ne sort jamais entièrement de l'écran : il en reste toujours une bande visible.
function clampMissionView(){
  const {width,height}=missionViewSize(),{w,h}=missionStageSize(),s=missionView.scale,keep=140;
  if(!(w>0&&h>0)) return;
  missionView.x=Math.min(w-keep,Math.max(keep-width*s,missionView.x));
  missionView.y=Math.min(h-keep,Math.max(keep-height*s,missionView.y));
}
function applyMissionView(){
  const map=$("mission-map"),iso=missionIsoOn(),size=missionMapSize();
  map.classList.toggle("iso",iso);
  map.style.transform=`translate(${Math.round(missionView.x)}px,${Math.round(missionView.y)}px) scale(${missionView.scale})`
    +(iso?" "+MISSION_ISO.transform(size.width,size.height):"");
}
// Passer de la vue tactique à la vue ISO et retour : la caméra revient sur celui qui joue, à son zoom de tour.
function toggleMissionView(){
  missionView.iso=!missionView.iso;
  try{ localStorage.setItem(MISSION_VIEW_KEY,missionView.iso?"iso":"tactique"); }catch(e){}
  updateMissionViewButton();
  if(!game.mission) return;
  hideMissionHover();
  missionView.fitted=true;
  missionView.anim=null;
  // Passer en ISO charge son sol et ses images avant de montrer la carte ; revenir en tactique n'attend rien.
  if(missionView.iso) startMissionLoading(game.mission); else finishMissionLoading();
  renderMission();
  const unit=missionActiveUnit()||game.mission.pacedUnit;
  if(unit&&!unit.offMap) startMissionCamera(unit);
}
function updateMissionViewButton(){
  const btn=typeof document!=="undefined"?document.getElementById("mission-view-btn"):null;
  if(!btn) return;
  btn.setAttribute("aria-pressed",String(missionIsoOn()));
  btn.setAttribute("aria-label",missionIsoOn()?"Revenir à la vue tactique (V)":"Passer en vue ISO (V)");
}
function zoomMissionView(factor,cx=null,cy=null){
  missionView.anim=null;
  const {w,h}=missionStageSize(),s0=missionView.scale;
  const s=Math.min(missionZoomMax(),Math.max(MISSION_ZOOM.min,s0*factor));
  if(cx===null){ cx=w/2; cy=h/2; }
  missionView.x=cx-(cx-missionView.x)*s/s0;
  missionView.y=cy-(cy-missionView.y)*s/s0;
  missionView.scale=s;
  missionView.fitted=false;
  clampMissionView();
  applyMissionView();
}
function centerMissionView(unit,onlyIfHidden=false){
  const {w,h}=missionStageSize();
  if(!unit||unit.offMap||!(w>0&&h>0)) return;
  const p=missionViewPoint(missionHexPixel(unit.q,unit.r)),s=missionView.scale,x=missionView.x+p.x*s,y=missionView.y+p.y*s,pad=90;
  if(onlyIfHidden&&x>pad&&x<w-pad&&y>pad&&y<h-pad) return;
  missionView.x=w/2-p.x*s;
  missionView.y=h/2-p.y*s;
  missionView.fitted=false;
  clampMissionView();
}
// La caméra au début de chaque tour (Idan, 2026-11-14 : « quand un joueur ou un ennemi commence son tour, on fait une
// petite animation de caméra qui se met sur lui […] sauf si après le dézoom on a des bords vides de la carte. Dans ce
// cas, le personnage n'est plus centré dans la vue, on décale pour voir sur les bords les bords de la carte. ») ; puis
// (Idan, 2026-11-16 : « ça zoom pas, ça fait juste un mouvement de caméra inutile au début de chaque tour » ; choix :
// « Zoomer et rester ») : la vue glisse sur celui qui commence son tour, nos combattants comme les ennemis, et zoome
// vraiment — deux fois la carte entière tant que le joueur n'a pas choisi son zoom, sinon le sien — et reste là pendant
// son tour ; au tour suivant, elle glisse au même zoom vers le suivant. Sur un bord, la vue s'arrête au bord de la carte
// (une carte plus petite que l'écran reste centrée). La molette, les boutons et « carte entière » restent pour reculer ;
// après « carte entière », le tour suivant zoome à nouveau. Plus courte en mode Accélérer ; rien d'animé si le système
// demande moins de mouvement (la vue va directement à sa place). Le joueur qui zoome ou fait glisser la carte l'interrompt.
const MISSION_CAMERA={zoom:2,duration:700,fastDuration:320};
// Le zoom de la caméra : deux fois la carte entière (fitted : le joueur n'a pas choisi), ou celui du joueur (own).
// En vue ISO, la caméra se met plus près des combattants (environ 5 cases dans la largeur), sauf zoom choisi.
function missionCameraScale(fitted,own){
  if(missionIsoOn()) return fitted?Math.min(missionZoomMax(),Math.max(missionFitScale(),MISSION_ISO.cameraScale(missionStageSize().w))):own;
  return fitted?Math.min(MISSION_ZOOM.max,missionFitScale()*MISSION_CAMERA.zoom):own;
}
// La vue à cette échelle, le point p au centre ; bounded : sans vide au-delà des bords de la carte.
function missionViewOn(p,scale,bounded){
  const {width,height}=missionViewSize(),{w,h}=missionStageSize();
  const axis=(stage,size,want)=>!bounded?want:size<=stage?(stage-size)/2:Math.min(0,Math.max(stage-size,want));
  return {scale,x:axis(w,width*scale,w/2-p.x*scale),y:axis(h,height*scale,h/2-p.y*scale)};
}
function missionReducedMotion(){
  return typeof window==="undefined"||!window.requestAnimationFrame||Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
}
function startMissionCamera(unit,from=unit){
  const {w,h}=missionStageSize();
  if(!unit||unit.offMap||!from||!(w>0&&h>0)) return;
  const p=missionViewPoint(missionHexPixel(from.q,from.r)),fitted=missionView.fitted,own=missionView.scale;
  // La vue d'arrivée, recalculée à chaque image : au premier tour, l'écran de combat prend encore sa taille.
  const target=()=>({...missionViewOn(p,missionCameraScale(fitted,own),true),fitted:false});
  if(missionReducedMotion()){ Object.assign(missionView,target(),{anim:null}); applyMissionView(); return; }
  const start={scale:missionView.scale,x:missionView.x,y:missionView.y};
  const duration=game.missionFast?MISSION_CAMERA.fastDuration:MISSION_CAMERA.duration,anim={unit:unit.id};
  const ease=k=>k*k*(3-2*k),mix=(a,b,k)=>({scale:a.scale+(b.scale-a.scale)*k,x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k});
  missionView.anim=anim;
  let t0=null;
  const step=now=>{
    if(missionView.anim!==anim) return;
    if(t0===null) t0=now;
    const t=Math.min(1,(now-t0)/duration),end=target();
    Object.assign(missionView,mix(start,end,ease(t)));
    if(t>=1){ Object.assign(missionView,end,{anim:null}); applyMissionView(); return; }
    applyMissionView();
    window.requestAnimationFrame(step);
  };
  window.requestAnimationFrame(step);
}
// Tiroirs repliables (équipes à gauche, console à droite) : état retenu dans le navigateur.
const MISSION_DRAWERS_KEY="bw-mission-drawers";
function missionDrawerState(){
  let saved=null;
  try{ saved=JSON.parse(localStorage.getItem(MISSION_DRAWERS_KEY)||"null"); }catch{}
  // Tout proportionnel : la largeur de l'écran « de référence » (pixels d'écran divisés par l'échelle, --ui-scale).
  const scale=parseFloat(globalThis.document?.documentElement?.style?.getPropertyValue?.("--ui-scale"))||1;
  const wide=typeof window==="undefined"||window.innerWidth/scale>=1500;
  return {roster:saved?.roster??true,console:saved?.console??wide};
}
function setMissionDrawer(name,open){
  const state={...missionDrawerState(),[name]:open};
  try{ localStorage.setItem(MISSION_DRAWERS_KEY,JSON.stringify(state)); }catch{}
  renderMission();
}
function renderMissionDrawers(){
  const state=missionDrawerState();
  for(const [name,id] of [["roster","mission-roster-drawer"],["console","mission-console-drawer"]]){
    const drawer=$(id);
    if(!drawer) continue;
    drawer.classList.toggle("collapsed",!state[name]);
    drawer.querySelector?.(".mission-drawer-toggle")?.setAttribute("aria-expanded",String(state[name]));
  }
}

function renderMission(){
  const m=game.mission;
  if(!m||m.autoRunning) return;
  settleMissionMounts();
  const e=m.engine,u=missionActiveUnit(),targets=targetableMissionCells(),inRange=missionRangeCells();
  const {width,height}=missionMapSize();

  $("mission-turn").textContent=m.over?(m.usurer?.kind==="warning"?usurerFightCopy("warning").title||"Fin du combat":m.winner==="player"?"Victoire":m.winner==="retreat"?"Retraite":"Défaite")
    :m.phase==="deploy"?"Déploiement · rapport de l’éclaireur":"Tour "+m.turn+" · "+(m.phase==="player"?"Votre équipe":"Ennemi");
  $("mission-actions")?.classList?.toggle("deploying",m.phase==="deploy"&&!m.over);
  $("mission-active").textContent=u
    ?"Actif : "+u.character.name+" · Mouvement "+missionPm(u.movementRemaining)+"/"+e.movementBase(u)*(u.secondMove?2:1)+" · Set "+u.activeSet
    :"";

  // Décor (Idan : « des couleurs pour commencer ») : une couche de cases colorées sous les cases cliquables.
  let decorTiles="";
  for(const d of m.decor||[]){
    const p=missionHexPixel(d.q,d.r),s=MISSION_MAP.size;
    if(missionIsEdge(d)){
      const edge=missionGrid()?.edgeRow(d.code);
      if(!edge) continue;
      const side=((Number(d.side)||0)%4+4)%4,flat=side%2===1,color=missionDecorRow(d.code)?.couleur||edge.couleur;
      const x=side===0?p.x+s:side===2?p.x-s:p.x,y=side===3?p.y+s:side===1?p.y-s:p.y;
      const sprite=typeof MISSION_DECORS!=="undefined"&&MISSION_DECORS.aUnSprite(d.code);
      decorTiles+=`<span class="grid-edge${flat?" flat":""}${edge.vue==="sens"?" one-way":""}" data-edge="${esc(edge.code)}" data-side="${side}"${sprite?" data-sprite":""} style="left:${x}px;top:${y}px;--edge:${color}"></span>`;
      continue;
    }
    const row=missionDecorRow(d.code)||missionGrid()?.cellRow(d.code);
    // Un sol peint par la vue ISO (eau, marais, éboulis, plancher, gouffre) : data-sol, la case colorée s'y efface.
    const sol=Boolean(row)&&typeof MISSION_SOL!=="undefined"&&MISSION_SOL.solDeCase(row.case||row.code)>0;
    // Un décor dressé par la vue ISO (forêt, buissons, blé, rocher, mur) : data-sprite, la case colorée s'y efface aussi.
    const sprite=Boolean(row)&&typeof MISSION_DECORS!=="undefined"&&MISSION_DECORS.aUnSprite(row.code);
    if(row) decorTiles+=`<span class="hex-decor${missionDecorBlocksMove(d.q,d.r)?" blocking":""}" data-decor="${esc(row.code)}"${sol?" data-sol":""}${sprite?" data-sprite":""} style="left:${p.x-s}px;top:${p.y-s}px;--decor:${row.couleur}"></span>`;
  }
  const zones=m.mode==="move"&&u?missionMoveZones(u):null;
  let cells="";
  for(const {q,r} of missionCells()){
    const p=missionHexPixel(q,r),key=missionKey(q,r),classes=["hex-cell"];
    let title="";
    if(targets.has(key)) classes.push(m.mode==="move"||m.phase==="deploy"?"reachable":missionSpellMode()?"spell-target":"targetable");
    else if(inRange.has(key)) classes.push("in-range");
    // Le placement : hors de la bande de déploiement, la case s'assombrit, qu'un homme soit choisi ou non (Idan,
    // 2026-12-27 : « on voit pas les limites d'où on peut se placer »).
    if(m.phase==="deploy"&&!missionDeployBand({q,r})) classes.push("deploy-out");
    const about=missionCellLabel(q,r);
    if(about) title=` data-bulle="${esc(about.charAt(0).toUpperCase()+about.slice(1))}"`;
    const magma=missionTerrainAt(q,r);
    if(magma){ classes.push("magma"); title=` data-bulle="Flaque de magma : infranchissable jusqu’au tour ${magma.untilTurn}"`; }
    if(m.spellTarget&&m.spellTarget.q===q&&m.spellTarget.r===r) classes.push("spell-chosen");
    const mire=missionMireAt(q,r);
    if(mire){ classes.push("mire"); title=` data-bulle="Bourbier : on ne peut plus s’y déplacer jusqu’au tour ${mire.untilTurn}"`; }
    const fog=missionFogAt(q,r);
    if(fog){ classes.push("fog"); title=` data-bulle="Brouillard : coupe la ligne de vue jusqu’au tour ${fog.untilTurn}"`; }
    const snow=missionBlizzardAt(q,r);
    if(snow){ classes.push("blizzard"); title=` data-bulle="Blizzard : froid à chaque tour, déplacement réduit, on n’y voit pas à travers (jusqu’au tour ${snow.untilTurn})"`; }
    const flames=missionFlameAt(q,r);
    if(flames){ classes.push("flames"); title=` data-bulle="Mur de flammes : brûle qui y entre ou s’y trouve (jusqu’au tour ${flames.untilTurn})"`; }
    const swarmCell=missionSwarmAt(q,r);
    if(swarmCell){ classes.push("swarm"); title=` data-bulle="Nuée d’insectes : les ennemis de son invocateur y perdent Perception et Dextérité (jusqu’au tour ${swarmCell.untilTurn})"`; }
    const storm=missionStormAt(q,r);
    if(storm){ classes.push("storm"); title=` data-bulle="Tempête : la foudre frappe au hasard dans la zone (encore ${storm.turnsLeft} tour${storm.turnsLeft>1?"s":""})"`; }
    if(targets.has(key)&&m.mode==="move"){
      const near=zones?.near.get(key)?.length?zones.near.get(key):null;
      const risk=missionPathOpportunityCount(u,near||zones?.far.get(key)||[]);
      const notes=[near?"":"Second mouvement : sans attaque",risk?`Provoque ${risk} attaque${risk>1?"s":""} d’opportunité`:""].filter(Boolean);
      if(!near) classes.push("second-move");
      if(risk) classes.push("provokes");
      if(notes.length) title=` data-bulle="${notes.join(" · ")}"`;
    }
    cells+=`<button class="${classes.join(" ")}" data-hex-q="${q}" data-hex-r="${r}"${title} style="left:${p.x-MISSION_MAP.size}px;top:${p.y-MISSION_MAP.size}px"></button>`;
  }

  // Pions : portrait rond, anneau de camp ou de rang, barre de PV ; le nom s'affiche au survol et sur l'actif.
  // Un clic sur un pion vaut un clic sur sa case.
  const tokens=missionUnits().filter(unit=>!unit.offMap&&!unit.raised&&missionShownToPlayer(unit)).map(unit=>{
    // Une grande créature : un gros pion au centre de ses cases.
    const large=missionLarge(unit),cells=large?missionFootprint(unit).map(c=>missionHexPixel(c.q,c.r)):null;
    const p=large?{x:cells.reduce((t,c)=>t+c.x,0)/cells.length,y:cells.reduce((t,c)=>t+c.y,0)/cells.length}:missionHexPixel(unit.q,unit.r);
    const half=large?{longue:32,grande:42,enorme:64}[m.engine.sizeOf(unit)]:26;
    const pct=Math.max(0,Math.min(100,Math.round(unit.hp/unit.pvMax*100)));
    const classes=["mission-token",unit.team,unit.alive?"alive":"down"];
    if(large) classes.push("size-"+m.engine.sizeOf(unit));
    if(u===unit||m.pacedUnit===unit||m.deploySelected===unit) classes.push("active");
    const encircled=unit.alive&&missionEncircled(unit);
    if(encircled) classes.push("encircled");
    if(unit.alive&&unit.fleeing) classes.push("fleeing");
    if(unit.alive&&unit.camouflaged) classes.push("camouflaged");
    if(unit.summon) classes.push("summoned");
    if(unit.character.undead) classes.push("undead");
    if(targets.has(missionKey(unit.q,unit.r))&&m.mode!=="move") classes.push(missionSpellMode()?"spell-aim":"target");
    if(missionIsoOn()) return renderMissionIsoToken(unit,classes,p,pct,large?m.engine.sizeOf(unit):"normale");
    return `<div class="${classes.join(" ")}"${missionDomainAttr(unit)} data-unit-id="${esc(String(unit.id))}" data-hex-q="${unit.q}" data-hex-r="${unit.r}" style="left:${p.x-half}px;top:${p.y-half}px">
      <span class="token-ring">${renderMissionPortrait(unit,"battle")}</span>
      ${unit.alive?`<span class="token-hp${missionHpClass(pct)}"><i style="width:${pct}%"></i></span>`:""}
      ${unit.alive&&m.engine.mountOf?.(unit)?(()=>{ const h=unit.mount,hp=Math.max(0,Math.min(100,Math.round(h.hp/h.pvMax*100)));
        return `<span class="token-hp token-mount-hp${missionHpClass(hp)}" data-bulle="${esc(h.character.name)} : ${Math.max(0,h.hp)} / ${h.pvMax} PV"><i style="width:${hp}%"></i></span>`; })():""}
      <strong>${esc(unit.character.name.split(" ")[0])}</strong>
      <em>${unit.alive&&unit.fleeing?"En fuite":Math.max(0,unit.hp)+"/"+unit.pvMax+" PV"}</em>
    </div>`;
  }).join("");

  // Tiroirs d'abord : leur largeur fixe la place laissée à la carte.
  renderMissionDrawers();
  const map=$("mission-map");
  map.style.width=width+"px";
  map.style.height=height+"px";
  if(missionView.mission!==m){
    Object.assign(missionView,{mission:m,activeId:null,hp:{},pos:{},alive:{}});
    m.fx=[];
    if(missionIsoOn()) startMissionLoading(m);
    fitMissionView();
  }
  else if(missionView.fitted&&!missionView.anim) fitMissionView();
  // L'ennemi a déjà joué quand la carte se redessine : la caméra part de la case où il a commencé son tour. Au chargement
  // de la carte, en placement, elle se pose sur celui de nos hommes qui jouera le premier (Idan, 2026-12-27 : « Au
  // chargement de la carte ») ; l'assaut lancé, elle repart sur celui qui joue.
  const deploying=m.phase==="deploy";
  const turnUnit=m.over?null:deploying?m.playerOrder?.find(p=>p.alive&&!p.offMap):u||m.pacedUnit;
  const turnKey=turnUnit?(deploying?"placement:":"")+turnUnit.id:null;
  if(turnUnit&&turnKey!==missionView.activeId){
    missionView.activeId=turnKey;
    const start=m.pacedStart?.id===turnUnit.id?m.pacedStart:null;
    const from=start?(start.unseen?turnUnit:start):missionView.pos?.[turnUnit.id]||turnUnit;
    startMissionCamera(turnUnit,from);
    if(!deploying) missionWhenLoaded(()=>showMissionTurnCard(turnUnit));
  }
  if(m.over) hideMissionTurnCard();
  applyMissionView();
  const sol=missionIsoOn()?missionSolHtml(m):"";
  map.classList.toggle("has-sol",sol.includes("ready"));
  map.innerHTML=sol+decorTiles+cells+(missionIsoOn()?renderMissionIsoDecors(m):"")+tokens;
  watchMissionLoading(map);
  missionHover.key=null;
  $("mission-hover-card").classList.add("hidden");
  scheduleMissionFx();

  const availability=missionActionAvailability();
  const buttons=[
    ["mission-move-btn","move"],["mission-attack-btn","melee"],["mission-charge-btn","charge"],["mission-mount-attack-btn","mountMelee"],
    ["mission-dismount-btn","dismount"],["mission-remount-btn","remount"],
    ["mission-switch-btn","switch"],["mission-reload-btn","reload"],["mission-hide-btn","hide"],["mission-ranged-btn","ranged"],["mission-sentinel-btn","sentinel"],["mission-end-activation-btn","end"],["mission-auto-btn","auto"]
  ];
  for(const [id,key] of buttons){
    $(id).disabled=!availability[key];
    $(id).classList.toggle("selected",m.mode===key&&!(key==="melee"&&m.twoHands));
  }
  // Déplacer devient « Second mouvement » une fois le premier fait (Idan, 2026-11-14).
  const secondOnly=Boolean(u)&&u.movementRemaining<=0&&missionCanSecondMove(u);
  $("mission-move-btn").textContent=secondOnly?"Second mouvement":"Se déplacer";
  $("mission-move-btn").classList.toggle("is-second",secondOnly);
  $("mission-move-btn").dataset.bulle=secondOnly?"Renoncer à l’attaque pour un second mouvement":"";
  $("mission-charge-btn").dataset.bulle=availability.chargeNone
    ?`Personne à charger : il faut une course de ${e.movementBase(u)} à ${2*e.movementBase(u)} cases, tout droit ou en biais, sans personne ni obstacle`:"";
  // « Attaquer à deux mains » : seulement avec une arme « Au choix » tenue seule.
  const twoHandsBtn=$("mission-two-hands-btn");
  if(twoHandsBtn){
    twoHandsBtn.classList.toggle("hidden",!(u&&m.engine.canGripTwoHands(u)));
    twoHandsBtn.disabled=!availability.twoHands;
    twoHandsBtn.classList.toggle("selected",m.mode==="melee"&&Boolean(m.twoHands));
  }
  // « Viser la monture » (ex-« Viser le cheval », Idan, 2026-11-16) : seulement face à un cavalier.
  const aimBtn=$("mission-aim-mount-btn");
  if(aimBtn){
    const riders=Boolean(u)&&missionUnits().some(o=>o.alive&&!o.offMap&&e.mountOf?.(o));
    aimBtn.classList.toggle("hidden",!riders);
    aimBtn.disabled=!(riders&&(u.attackAvailable||u.quickAvailable||availability.mountMelee)&&m.phase==="player"&&!m.over);
    aimBtn.classList.toggle("selected",Boolean(m.aimMount));
  }
  // L'attaque de sa monture (Idan, 2026-11-07) : seulement pour un cavalier ; descendre, à cheval ; monter, à pied, sa monture
  // sur la carte.
  $("mission-mount-attack-btn")?.classList.toggle("hidden",!(u&&e.mountOf?.(u)));
  $("mission-dismount-btn")?.classList.toggle("hidden",!(u&&e.mountOf?.(u)));
  // Un loup qu'il ne peut pas monter (son compagnon à pied) : pas de bouton.
  const loose=u&&!e.mountOf?.(u)?missionLooseMount(u):null;
  $("mission-remount-btn")?.classList.toggle("hidden",!(loose&&e.canRide(u,loose)));
  $("mission-test-spells-btn").disabled=!availability.testSpells;
  // « Accélérer » : pendant le tour ennemi, la pause entre deux ennemis raccourcit (MISSION_PACE).
  const speedBtn=$("mission-speed-btn");
  if(speedBtn){
    speedBtn.classList.toggle("hidden",!(m.phase==="enemy"&&!m.over));
    speedBtn.textContent=game.missionFast?"Vitesse normale":"Accélérer";
  }
  $("mission-spells").innerHTML=renderMissionSpellBar(u);
  $("mission-active-card").innerHTML=renderMissionActiveCard(u);
  $("mission-initiative").innerHTML=renderMissionInitiative();

  $("mission-roster-player").innerHTML=renderMissionRoster(m.playerOrder);
  $("mission-roster-enemy").innerHTML=renderMissionRoster(m.enemyOrder);
  $("mission-console").innerHTML=renderMissionConsole(m.log);
  $("mission-result").classList.toggle("hidden",!m.over||!m.resultShown);
  $("mission-aftermath").innerHTML=m.over?renderMissionAftermath(m):"";
  $("mission-result-back-btn").textContent=m.companyReport?.gameOver?"Fin de la partie":"Retour à la compagnie";
  // Le Défi du capitaine : « Se rendre », pendant le combat et au tour du capitaine.
  const surrender=$("mission-surrender-btn");
  if(surrender){ surrender.classList.toggle("hidden",!m.duel||m.over); surrender.disabled=Boolean(m.over||m.phase!=="player"); }
  $("mission-leave-btn").disabled=!m.over;
  $("mission-leave-btn").dataset.bulle=m.over?"":"Disponible une fois le combat terminé";
}

// Console allégée : les jets de repérage qui se suivent (3 et plus) sont regroupés dans une ligne dépliable.
function renderMissionConsole(log){
  const line=x=>`<div class="combat-log ${x.kind}">${esc(x.message)}</div>`;
  let html="",group=[];
  const flush=()=>{
    if(group.length>=3) html+=`<details class="combat-log-group"><summary>${group.length} repérages</summary>${group.map(line).join("")}</details>`;
    else html+=group.map(line).join("");
    group=[];
  };
  for(const x of log.slice().reverse()){
    if(x.kind==="info"&&/ repère /.test(x.message)) group.push(x);
    else{ flush(); html+=line(x); }
  }
  flush();
  return html;
}

// Rejeu de la file d'effets sur la carte qui vient d'être dessinée : glissements pas à pas, chiffres (−N, +N) et
// mentions (Raté, Bloqué…), barres de PV et mise hors combat, dans l'ordre des événements. La référence est l'état
// du rejeu précédent ; ce qui a changé hors de la file (poison, téléportation…) est montré à la fin. Une file trop
// longue (combat automatique) n'est pas rejouée ; au-delà de 3,6 s, tout s'accélère.
const MISSION_FX={step:90,pop:300,bar:250,max:3600,cap:160,end:500};
// La vue de fin attend que le dernier coup soit joué à l'écran (Idan, 2026-12-29 : « il faut laisser mourir le dernier
// ennemi avant de mettre la vue de fin de combat ») : playMissionFx la montre quand ses chiffres et la mise hors combat
// sont finis, plus une courte pause (MISSION_FX.end).
function revealMissionResult(m,delay=0){
  if(!m?.over||m.resultShown||missionView.resultTimer) return;
  const show=()=>{ missionView.resultTimer=null; if(game.mission!==m) return; m.resultShown=true; $("mission-result")?.classList.remove("hidden"); };
  if(delay>0&&typeof setTimeout==="function") missionView.resultTimer=setTimeout(show,delay); else show();
}
function scheduleMissionFx(){
  const m=game.mission;
  if(typeof requestAnimationFrame==="undefined"||typeof document==="undefined"){ if(m){ m.fx=[]; revealMissionResult(m); } return; }
  if(missionView.fxPending) return;
  missionView.fxPending=true;
  requestAnimationFrame(()=>{ missionView.fxPending=false; playMissionFx(); });
}
function playMissionFx(){
  const m=game.mission;
  if(!m) return;
  const fx=m.fx||[],units=missionUnits();
  m.fx=[];
  const prev={hp:missionView.hp||{},pos:missionView.pos||{},alive:missionView.alive||{}};
  missionView.hp=Object.fromEntries(units.map(u=>[u.id,u.hp]));
  missionView.pos=Object.fromEntries(units.map(u=>[u.id,{q:u.q,r:u.r}]));
  missionView.alive=Object.fromEntries(units.map(u=>[u.id,u.alive]));
  if(fx.length>MISSION_FX.cap){ revealMissionResult(m); return; }
  const hp={...prev.hp},pos={...prev.pos},tracks=new Map(),pops=[];
  const track=id=>{ if(!tracks.has(id)) tracks.set(id,{moves:[],bars:[],lastHit:null}); return tracks.get(id); };
  let t=0;
  for(const f of fx){
    if(f.step){
      const from=pos[f.id];
      if(from&&(from.q!==f.step.q||from.r!==f.step.r)){ track(f.id).moves.push({at:t,dur:MISSION_FX.step,from,to:f.step}); t+=MISSION_FX.step; }
      pos[f.id]={q:f.step.q,r:f.step.r};
      continue;
    }
    const before=hp[f.id],delta=before===undefined?0:f.hp-before;
    hp[f.id]=f.hp;
    if(!delta&&!f.text) continue;
    if(delta){ track(f.id).bars.push({at:t,from:before,to:f.hp}); track(f.id).lastHit=t; }
    pops.push({at:t,q:f.q,r:f.r,delta,text:f.text,cls:f.cls});
    t+=MISSION_FX.pop;
  }
  for(const u of units){
    if(u.offMap) continue;
    if(hp[u.id]!==undefined&&hp[u.id]!==u.hp){
      track(u.id).bars.push({at:t,from:hp[u.id],to:u.hp});
      track(u.id).lastHit=t;
      pops.push({at:t,q:u.q,r:u.r,delta:u.hp-hp[u.id],text:"",cls:""});
    }
    const from=pos[u.id];
    if(from&&(from.q!==u.q||from.r!==u.r)) track(u.id).moves.push({at:t,dur:300,from,to:{q:u.q,r:u.r}});
    if(prev.alive[u.id]&&!u.alive) track(u.id).down=true;
  }
  const k=t>MISSION_FX.max?MISSION_FX.max/t:1,map=$("mission-map");
  // La fin des effets : le dernier chiffre (1,3 s) et la dernière mise hors combat (0,45 s après son coup).
  const fxEnd=Math.max(0,...pops.map(p=>p.at*k+1300),...[...tracks.values()].filter(tr=>tr.down).map(tr=>(tr.lastHit??t)*k+450));
  revealMissionResult(m,fxEnd?fxEnd+MISSION_FX.end:0);
  map.style.setProperty("--pop-zoom",String(Math.min(1.9,Math.max(1,1/missionView.scale))));
  for(const [id,tr] of tracks){
    const unit=units.find(u=>u.id===id);
    const el=unit&&map.querySelector(`.mission-token[data-unit-id="${CSS.escape(String(id))}"]`);
    if(!el) continue;
    if(tr.moves.length){
      const end=missionHexPixel(unit.q,unit.r);
      const at=c=>{ const p=missionHexPixel(c.q,c.r); return `translate(${p.x-end.x}px,${p.y-end.y}px)`; };
      const last=tr.moves[tr.moves.length-1],T=(last.at+last.dur)*k;
      const frames=[{transform:at(tr.moves[0].from),offset:0}];
      for(const mv of tr.moves) frames.push({transform:at(mv.from),offset:mv.at*k/T},{transform:at(mv.to),offset:(mv.at+mv.dur)*k/T});
      el.animate(frames,{duration:T,easing:"linear"});
    }
    const bar=el.querySelector(".token-hp i");
    if(bar&&tr.bars.length){
      const pct=v=>Math.max(0,Math.min(100,v/unit.pvMax*100))+"%";
      const last=tr.bars[tr.bars.length-1],T=(last.at+MISSION_FX.bar)*k;
      const frames=[{width:pct(tr.bars[0].from),offset:0}];
      for(const b of tr.bars) frames.push({width:pct(b.from),offset:b.at*k/T},{width:pct(b.to),offset:(b.at+MISSION_FX.bar)*k/T});
      bar.animate(frames,{duration:T,easing:"ease-out"});
    }
    for(const b of tr.bars) if(b.to<b.from) el.querySelector(".token-ring")?.animate(
      [{transform:"translateX(0)"},{transform:"translateX(-4px)"},{transform:"translateX(4px)"},{transform:"translateX(0)"}],{duration:240,delay:b.at*k});
    if(tr.down){
      const at=(tr.lastHit??t)*k;
      // Sans glissement en cours, le pion rétrécit aussi (le transform est libre).
      const shrink=tr.moves.length?{}:{transform:"none"};
      el.animate([{opacity:1,filter:"none",...shrink,offset:0},{opacity:1,filter:"none",...shrink,offset:at/(at+450)},
        {opacity:.5,filter:"grayscale(1)",...(tr.moves.length?{}:{transform:"scale(.8)"})}],{duration:at+450});
    }
  }
  const iso=missionIsoOn();
  for(const p of pops){
    const xy=missionHexPixel(p.q,p.r),pop=document.createElement("div");
    pop.className="mission-pop"+(p.delta<0?" dmg":p.delta>0?" heal":"")+(p.cls?" "+p.cls:"");
    pop.innerHTML=(p.delta?`<b>${p.delta>0?"+":"−"}${Math.abs(p.delta)}</b>`:"")+(p.text?`<small>${esc(p.text)}</small>`:"");
    // En vue ISO, un support debout au pied du pion ; le chiffre part du haut du pion.
    let holder=null;
    if(iso){
      const a=MISSION_ISO.anchor(xy.x,xy.y,"v2");
      holder=document.createElement("div");
      holder.className="mission-pop-iso";
      holder.style.left=a.x+"px";
      holder.style.top=a.y+"px";
      pop.style.left="0px";
      pop.style.top=-(MISSION_ISO.size().height+6)+"px";
      holder.appendChild(pop);
      map.appendChild(holder);
    }else{
      pop.style.left=xy.x+"px";
      pop.style.top=(xy.y-30)+"px";
      map.appendChild(pop);
    }
    pop.animate([
      {opacity:0,transform:"translate(-50%,8px) scale(.6)"},
      {opacity:1,transform:"translate(-50%,-4px) scale(1.15)",offset:.14},
      {opacity:1,transform:"translate(-50%,-18px) scale(1)",offset:.7},
      {opacity:0,transform:"translate(-50%,-30px) scale(1)"}
    ],{duration:1300,delay:p.at*k,fill:"both",easing:"ease-out"}).finished.then(()=>(holder||pop).remove(),()=>{});
  }
}

// Survol : fiche du combattant (PV, arme, état) ; en mode attaque, les chances de chaque arme qui frappera ;
// en mode sort, la réussite du sort ; en mode déplacement, le chemin prévu et les attaques d'opportunité.
// Tout est calculé par les fonctions du moteur, sans jet de dé.
const missionHover={key:null,click:null};
function missionUnitAt(q,r){
  const here=missionUnits().filter(x=>!x.offMap&&!x.raised&&!x.vanished&&missionShownToPlayer(x)&&missionOccupies(x,q,r));
  return here.find(x=>x.alive)||here[0]||null;
}
function missionAttackPreview(u,target){
  const m=game.mission,e=m.engine;
  if(!u||!target?.alive||target.team===u.team||!["melee","ranged","charge"].includes(m.mode)) return [];
  if(m.mode!=="ranged") target=missionAimed(target);
  const charge=m.mode==="charge"?missionChargeIfClear(u,target):null;
  if(m.mode==="charge"&&!charge) return [];
  const dual=e.severalStrikes?e.severalStrikes(u):e.isDualWielding(u),distance=charge?1:e.axialDistance(u,target);
  const mode=m.mode==="charge"?"melee":m.mode;
  const approach=m.mode==="melee"?missionMeleeApproach(u,target):null;
  const hands=approach?(dual?e.usableHands(u,approach.distance).filter(h=>h.mode==="melee"):[{hand:"main",mode}])
    :dual?(charge?e.usableHands(u,1):missionUsableHands(u,target)):(charge||missionCanAttack(u,target,mode)?[{hand:"main",mode}]:[]);
  const hidden=Boolean(u.camouflaged)&&u.team!==target.team;
  // Aperçu d'« Attaquer à deux mains » : les chances avec l'arme empoignée à deux mains.
  const grip=u.twoHandGrip;
  if(m.mode==="melee"&&m.twoHands) u.twoHandGrip=true;
  try{
    // Altitude : la hauteur de la case d'où il frappera (fin de l'approche, case d'arrivée de la charge).
    const from=approach?approach.path[approach.path.length-1]:charge?charge.destination:u;
    const rows=missionAttackPreviewRows(u,target,hands,{e,charge,distance:approach?approach.distance:distance,hidden,from});
    if(approach&&rows.length) rows[0].approach={steps:approach.path.length,risk:approach.risk};
    return rows;
  }
  finally{ u.twoHandGrip=grip; }
}
function missionAttackPreviewRows(u,target,hands,{e,charge,distance,hidden,from=u}){
  return hands.map(h=>e.withHand(u,h.hand,()=>{
    const item=e.activeWeaponItem(u),weapon=e.weaponTemplate(item);
    const backstab=hidden||Boolean(target.fleeing)||(h.mode==="melee"&&missionEncircled(target));
    const terrainDodge=h.mode==="ranged"?missionTerrainDodge(from,target):charge&&h.mode==="melee"?charge.dodge||0:0;
    // Charge aérienne (doc 04) : Toucher et dégâts × 1,2.
    const factor=charge?.aerial&&h.mode==="melee"?Number(e.AERIAL?.bonus)||1:1;
    const row={weapon:item?.name||weapon?.nom||"Arme",mode:h.mode,backstab,terrainDodge,pHit:e.hitProbability(u,target,h.mode,distance,{backstab,terrainDodge,factor}),
      ...(factor!==1?{aerial:true}:{})};
    if(h.mode==="ranged"&&target.projectileShield) row.pDeflect=Number(target.projectileShield.chance)||0;
    // Pas de blocage dans le dos, ni s'il a déjà bloqué ce tour (Idan, 2026-11-04).
    const block=e.shieldReady(target,{backstab})?e.blockChance(target):null,cut=Number(weapon?.malus_blocage_pourcentage)||0;
    if(block!==null) row.pBlock=cut?block*(1-cut/100):block;
    row.pCrit=e.criticalChance(u);
    if(weapon?.degats_type==="psychique"){ row.psychic=true; return row; }
    const chargePower=charge&&h.mode==="melee"?charge.travel*(Number(weapon?.bonus_charge_base)||1)*(Number(e.tierModifiers(item).multiplicateur_bonus)||1):0;
    // Les dégâts après la résistance de la cible (armure comprise), du plus faible au plus fort des types de l'arme ; le
    // critique du perforant au corps à corps compte la Dextérité.
    const matchups=e.damageMatchups(target,weapon,{backstab});
    const types=matchups.length?matchups:[{type:"contondant",armorFactor:1}];
    row.pCrit=Math.max(...types.map(x=>e.criticalChance(u,{type:x.type,mode:h.mode})));
    if(h.mode==="melee"&&matchups.some(x=>x.type==="tranchant")) row.pParry=e.parryChance(target,"tranchant");
    // Insensible à tous les types de l'arme (le spectre) : rien ne passe.
    if(types.every(x=>e.typeResistance(target,x.type,{armorFactor:x.armorFactor}).applied>=e.RESIST.immunity)){ row.immune=true; return row; }
    const dealt=roll=>types.map(x=>e.physicalDamage(u,target,h.mode,chargePower,{roll,type:x.type,armorFactor:x.armorFactor}).damage);
    row.damage=[Math.min(...dealt("min")),Math.max(...dealt("max"))].map(d=>Math.round(d*factor));
    return row;
  }));
}
function missionOdds(p){ return `<dd class="odds-${p>=65?"good":p>=35?"mid":"bad"}">${Math.round(p)} %</dd>`; }
function renderMissionHoverCard(q,r){
  const m=game.mission,e=m.engine,u=missionActiveUnit(),unit=missionUnitAt(q,r);
  const key=missionKey(q,r),targets=targetableMissionCells();
  let html="";
  if(unit){
    const weapon=e.activeWeaponItem(unit);
    const up=unit.alive;
    const tags=up?missionStateTags(unit):[unit.summon&&"Invocation",unit.character.undead&&"Mort-vivant","Hors combat"]
      .filter(Boolean);
    const horse=up?e.mountOf?.(unit):null;
    html+=`<strong>${esc(unit.character.name)}</strong><span class="hc-sub">${Math.max(0,unit.hp)} / ${unit.pvMax} PV · ${esc(weapon?.name||MercenairesRecruitDialogue.noWeapon)}</span>`
      +(horse?`<span class="hc-sub">${esc(horse.character.name)} : ${Math.max(0,horse.hp)} / ${horse.pvMax} PV`
        +(m.mode==="ranged"&&u&&unit.team!==u.team?` · ${missionPercent(e.mountHitChance(unit))} de prendre le tir`:"")
        +(m.aimMount&&(m.mode==="melee"||m.mode==="charge")&&u&&unit.team!==u.team?" · visé":"")+`</span>`:"")
      +(tags.length?`<span class="hc-tags">${tags.join(" · ")}</span>`:"");
    const rows=missionAttackPreview(u,unit);
    // En mode charge, sur un ennemi qu'on ne peut pas charger : pourquoi.
    if(m.mode==="charge"&&u&&unit.alive&&unit.team!==u.team&&!rows.length)
      html+=`<div class="hc-attack"><em>Charge impossible</em><dl><dt>Pourquoi</dt><dd class="odds-bad">${esc(missionChargeCheck(u,missionAimed(unit)).reason||"")}</dd></dl></div>`;
    for(const row of rows){
      html+=`<div class="hc-attack"><em>${esc(row.weapon)} · ${row.mode==="ranged"?"tir":m.mode==="charge"?(row.aerial?"charge aérienne":"charge"):m.twoHands?"à deux mains":"corps à corps"}${row.backstab?" · dans le dos":""}</em><dl>`
        +(row.approach?`<dt>Approche</dt><dd>${row.approach.steps} case${row.approach.steps>1?"s":""}</dd>`
          +(row.approach.risk?`<dt>Danger</dt><dd class="odds-bad">${row.approach.risk} attaque${row.approach.risk>1?"s":""} d’opportunité</dd>`:""):"")
        +(row.pDeflect?`<dt>Déviation</dt>${missionOdds(row.pDeflect)}`:"")
        +(row.terrainDodge?`<dt>Esquive du terrain</dt><dd>${row.terrainDodge>0?"+":""}${row.terrainDodge}</dd>`:"")
        +`<dt>Toucher</dt>${missionOdds(row.pHit)}`
        +(row.immune?`<dt>Immunisé</dt><dd class="odds-bad">ses coups</dd>`:"")
        +(row.pBlock!==undefined?`<dt>Bouclier</dt><dd>${Math.round(row.pBlock)} % de blocage</dd>`:"")
        +(row.pParry?`<dt>Saï</dt><dd>${Math.round(row.pParry)} % de parade</dd>`:"")
        +(row.damage?`<dt>Dégâts</dt><dd class="hc-dmg">${row.damage[0]}–${row.damage[1]} PV</dd>`:"")
        +(row.psychic?`<dt>Dégâts</dt><dd>psychiques</dd>`:"")
        +(row.pCrit!==undefined?`<dt>Critique</dt><dd>${missionPercent(row.pCrit)}</dd>`:"")
        +`</dl></div>`;
    }
  }
  const spellCode=missionSpellMode(),magic=missionMagic();
  if(u&&spellCode&&magic&&targets.has(key)){
    const spell=magic.spell(spellCode);
    html+=`<div class="hc-attack hc-spell"><em>${esc(spell?.nom||"Sort")}</em><dl>${missionSpellPreviewRows(missionSpellUnit(),spellCode,q,r)}</dl></div>`;
  }
  if(u&&m.mode==="move"&&targets.has(key)){
    const path=shortestMissionPath(u,{q,r},u)||[],risk=missionPathOpportunityCount(u,path),cost=missionPathCost(path,u);
    const second=cost>u.movementRemaining;
    html+=`<div class="hc-attack"><em>${second?"Second mouvement":"Déplacement"}</em><dl><dt>Mouvement</dt><dd>${cost} / ${u.movementRemaining+(second?e.movementBase(u):0)}</dd>`
      +(second?`<dt>Attaque</dt><dd class="odds-bad">sacrifiée</dd>`:"")
      +(risk?`<dt>Danger</dt><dd class="odds-bad">${risk} attaque${risk>1?"s":""} d’opportunité</dd>`:"")
      +(missionMireAt(q,r)?`<dt>Bourbier</dt><dd class="odds-bad">arrêt</dd>`:"")+`</dl></div>`;
  }
  return html;
}
// Aperçu d'un sort (Idan, 2026-11-04 : « Faut bosser les aperçus pour les sorts également (% chance de toucher, dégâts…) ») :
// la réussite et le coût ; la chance de toucher (un trait) ou la précision (une zone qui peut dévier) ; les dégâts, les soins
// ou le mana de tant à tant (dés au plus bas, dés au plus haut), sur la cible survolée : après sa protection élémentaire, selon
// sa Volonté (psychique), avec la chance de blesser d'un sort physique ; le bonus ; la zone ; la durée. Sans jet de dé.
const MISSION_SPELL_HEALS=new Set(["soin","soin_de_zone","soin_sur_duree","transfert_pv"]);
const MISSION_SPELL_MANA=new Set(["rend_mana","siphon_mana","pacte_de_sang"]);
const MISSION_SPELL_PER_TURN=new Set(["soin_sur_duree","degats_sur_duree","blizzard","tempete","mur_de_flammes","aura_de_feu","malediction"]);
function missionSpellPreviewRows(u,code,q,r){
  const magic=missionMagic(),e=game.mission.engine,s=magic.spell(code);
  if(!s) return "";
  const unit=missionUnitAtCell(q,r);
  const target=s.cible==="soi"?u:unit,foe=target&&target.team!==u.team?target:null;
  const rows=[`<dt>Réussite</dt>${missionOdds(magic.castChance(u,code).p)}`,`<dt>Coût</dt><dd>${magic.manaCost(u,code)} mana</dd>`];
  if(s.toucher==="distance"&&foe){
    const terrainDodge=missionTerrainDodge(u,foe);
    if(terrainDodge) rows.push(`<dt>Esquive du terrain</dt><dd>${terrainDodge>0?"+":""}${terrainDodge}</dd>`);
    rows.push(`<dt>Toucher</dt>${missionOdds(magic.hitChance(u,foe,code,{terrainDodge}))}`);
  }
  if(s.deviation_max) rows.push(`<dt>Précision</dt>${missionOdds(magic.precisionChance(u,code,e.axialDistance(u,{q,r})))}`);
  const range=magic.effectRange(u,code);
  if(range.max>0){
    const heal=MISSION_SPELL_HEALS.has(s.effet),mana=MISSION_SPELL_MANA.has(s.effet);
    let {min,max}=range,extra="",absorbed=false;
    if(!heal&&!mana&&foe){
      const physical=["contondant","tranchant","perforant"].includes(s.degats_type);
      if(physical){
        // La résistance de la cible au type, armure comprise ; à 100 % ou plus, elle ne subit rien.
        const lo=e.spellPhysicalDamage(foe,min,{type:s.degats_type}),hi=e.spellPhysicalDamage(foe,max,{type:s.degats_type});
        if(hi.immune) extra=`<dt>Immunisé</dt><dd class="odds-bad">${s.degats_type}</dd>`;
        min=lo.damage;max=hi.damage;
      }else if(s.degats_type==="psychique"){
        const k=magic.willFactor(u,foe);
        min=Math.ceil(min*k-1e-9);max=Math.ceil(max*k-1e-9);
      }else if(s.element&&s.effet!=="arme_elementaire"){
        // Absorption (Idan, 2026-11-21) : au-delà de 100 % de protection, le sort le soigne.
        const lo=e.elementalDamage(foe,s.element,min),hi=e.elementalDamage(foe,s.element,max);
        if(lo.heal||hi.heal){ absorbed=true; min=lo.heal; max=hi.heal; }else{ min=lo.damage; max=hi.damage; }
      }
    }
    const label=absorbed?"Absorbé, le soigne de":s.effet==="arme_elementaire"?"Par coup":heal?"Soins":mana?"Mana":"Dégâts";
    rows.push(extra+`<dt>${label}${MISSION_SPELL_PER_TURN.has(s.effet)?" / tour":""}</dt><dd>${min===max?min:min+"–"+max}${mana?"":" PV"}</dd>`);
  }
  if(s.bonus_base!=null){
    const b=Number(magic.bonus(u,code))||0,stats=magic.targetStats(code),sign=s.effet==="malus_caracteristiques"?"−":"+";
    rows.push(`<dt>${esc(stats.length?stats.join(", "):"Bonus")}</dt><dd>${sign}${fmt(b)}</dd>`);
  }
  const length=s.zone_forme?magic.zoneLength(u,code):0;
  const zone=s.zone_forme==="mur"?"mur de "+length:s.zone_forme==="cone"?"cône de "+length:s.zone_forme==="ligne"?"ligne de "+length
    :s.zone_rayon_base!=null?"rayon "+magic.zoneRadius(u,code):"";
  if(zone) rows.push(`<dt>Zone</dt><dd>${zone}${s.zone_anneau_min?" (anneau)":""}</dd>`);
  if(s.duree_base!=null){ const t=Number(magic.duration(u,code))||0; rows.push(`<dt>Durée</dt><dd>${t} tour${t>1?"s":""}</dd>`); }
  return rows.join("");
}
function clearMissionPath(){
  for(const cell of document.querySelectorAll("#mission-map .hex-cell.path")){ cell.classList.remove("path","path-end"); delete cell.dataset.step; }
  for(const cell of document.querySelectorAll("#mission-map .hex-cell.aoe")) cell.classList.remove("aoe");
}
const missionHexCell=c=>document.querySelector(`#mission-map .hex-cell[data-hex-q="${c.q}"][data-hex-r="${c.r}"]`);
function showMissionHover(q,r){
  const m=game.mission,u=missionActiveUnit(),key=missionKey(q,r);
  if(!m||missionHover.key===key) return;
  missionHover.key=key;
  clearMissionPath();
  // Attaquer en se déplaçant : le chemin jusqu'à la case d'où il frappera ; la charge : sa ligne droite.
  const hovered=m.mode==="melee"||m.mode==="charge"?missionUnitAtCell(q,r,x=>x.alive):null;
  const route=!hovered||!u||hovered.team===u.team?null:m.mode==="melee"?missionMeleeApproach(u,hovered)?.path:missionChargeIfClear(u,hovered)?.path;
  if(route) route.forEach((c,i)=>{
    const cell=missionHexCell(c);
    if(!cell) return;
    cell.classList.add("path");
    if(i===route.length-1){ cell.classList.add("path-end"); cell.dataset.step=String(route.length); }
  });
  // Un sort de zone : la zone qu'il toucherait, au survol d'une case qu'il peut viser.
  const spellCode=missionSpellMode();
  if(u&&spellCode&&targetableMissionCells().has(key)) for(const c of missionSpellAreaCells(missionSpellUnit(),spellCode,{q,r})) missionHexCell(c)?.classList.add("aoe");
  if(u&&m.mode==="move"&&targetableMissionCells().has(key)){
    const path=shortestMissionPath(u,{q,r},u)||[];
    path.forEach((c,i)=>{
      const cell=document.querySelector(`#mission-map .hex-cell[data-hex-q="${c.q}"][data-hex-r="${c.r}"]`);
      if(!cell) return;
      cell.classList.add("path");
      if(i===path.length-1){ cell.classList.add("path-end"); cell.dataset.step=String(path.length); }
    });
  }
  const card=$("mission-hover-card"),html=renderMissionHoverCard(q,r);
  card.classList.toggle("hidden",!html);
  if(!html) return;
  card.innerHTML=html;
  const p=missionViewPoint(missionHexPixel(q,r)),s=missionView.scale,{w,h}=missionStageSize();
  const iso=missionIsoOn(),half=iso?MISSION_ISO.size().width/2:30,lift=iso?MISSION_ISO.size().height/2:0;
  const cw=card.offsetWidth,ch=card.offsetHeight,cx=missionView.x+p.x*s,cy=missionView.y+(p.y-lift)*s;
  let x=cx+half*s+12;
  if(x+cw>w-8) x=cx-half*s-12-cw;
  card.style.left=Math.max(8,x)+"px";
  card.style.top=Math.min(Math.max(8,cy-ch/2),Math.max(8,h-ch-8))+"px";
}
function hideMissionHover(){
  missionHover.key=null;
  clearMissionPath();
  $("mission-hover-card").classList.add("hidden");
}

// Les morts étant définitives, on ne quitte la Mission Test qu'une fois le combat résolu
// (review Chatty, PR #20). Une vraie retraite aura plus tard sa propre résolution.
function leaveMission(){
  if(game.mission&&!game.mission.over) return;
  // Le duel attend encore le verdict : la fenêtre revient.
  if(game.mission?.duel&&!game.mission.duel.resolved){ openDuelVerdict(); return; }
  // La mutinerie attend encore un verdict : la fenêtre revient.
  if(game.mission?.mutiny&&!game.mission.mutiny.resolved){ openMutinyVerdict(); return; }
  const gameOver=game.mission?.companyReport?.gameOver;
  const cellar=Boolean(game.mission?.cellar),duel=game.mission?.duel||null;
  const challenged=duel?game.campaign?.company.roster.find(x=>x.id===duel.mercenaryId):null;
  game.mission=null;
  hideMissionTurnCard();
  $("mission-panel").classList.add("hidden");
  if(gameOver){ showGameOver(); return; }
  $("game-panel").classList.remove("hidden");
  if(game.campaign) renderGame();
  if(cellar&&typeof renderCellar==="function") renderCellar();
  // Défié après un refus : la discussion reprend, avec l'issue (il cède, ou le refus tient).
  if(duel?.requestSettled&&challenged&&typeof $("deal-talk-dialog")?.showModal==="function"){
    // Sur sa fiche complète, dans la bulle (full-sheet-ui.js, ficheEchange), sinon la fenêtre des échanges.
    const m=game.campaign?.company.roster.find(x=>String(x.id)===String(duel.request?.data?.persuadeMember));
    if(!(m&&typeof ficheEchange==="function"&&ficheEchange(m))) $("deal-talk-dialog").showModal();
  }
  // Un déserteur : le suivant, s'il y en a.
  if(duel?.desertion&&typeof checkDesertions==="function") checkDesertions();
}

function initializeMissionUi(){
  $("mission-test-btn").addEventListener("click",openMissionSelection);
  $("mission-select-list").addEventListener("change",updateMissionSelectionCount);
  $("mission-select-list").addEventListener("click",openMissionChoiceSheet);
  $("mission-select-tags").addEventListener("click",filterMissionChoice);
  $("mission-select-search").addEventListener("input",searchMissionChoice);
  document.querySelector(".mission-roster-frame")?.addEventListener("click",turnMissionRosterPage);
  document.querySelector(".mission-roster-frame")?.addEventListener("wheel",pageWheel(dir=>showMissionRosterPage((game.missionSelect?.page||0)+dir,dir)),{passive:false});
  // Une autre taille de fenêtre : d'autres pages, en gardant les mêmes mercenaires sous les yeux.
  window.addEventListener("resize",()=>{ if($("mission-select-dialog")?.open){ hideMissionChoiceHover(); layoutMissionRoster({keep:true}); layoutMissionSquad(); } });
  $("mission-squad-slots").addEventListener("click",onMissionSquadClick);
  // La fiche au survol : la galerie et l'escouade ; un clic, la fermeture de la fenêtre la retirent.
  for(const id of ["mission-select-list","mission-squad-slots"]){
    $(id).addEventListener("pointerover",onMissionChoiceHover);
    $(id).addEventListener("pointerout",onMissionChoiceHoverOut);
  }
  $("mission-select-dialog").addEventListener("click",hideMissionChoiceHover,true);
  $("mission-select-dialog").addEventListener("close",hideMissionChoiceHover);
  // Retour à l'annonce : la fiche de la mission se rouvre.
  $("cancel-mission-select-btn").addEventListener("click",()=>{
    const back=game.missionSelect?.detailId;
    $("mission-select-dialog").close();
    if(back&&typeof openMissionDetail==="function") openMissionDetail(back);
  });
  $("start-mission-btn").addEventListener("click",startMissionFromSelection);

  $("mission-move-btn").addEventListener("click",()=>toggleMissionMode("move"));
  $("mission-attack-btn").addEventListener("click",()=>toggleMissionMode("melee"));
  $("mission-two-hands-btn").addEventListener("click",()=>toggleMissionMode("melee",{twoHands:true}));
  $("mission-aim-mount-btn")?.addEventListener("click",toggleMissionAimMount);
  $("mission-mount-attack-btn")?.addEventListener("click",()=>toggleMissionMode("mountMelee"));
  $("mission-dismount-btn")?.addEventListener("click",()=>toggleMissionMode("dismount"));
  $("mission-remount-btn")?.addEventListener("click",()=>{ const u=missionActiveUnit(); if(u&&game.mission.phase==="player"&&remountMission(u)){ game.mission.mode=null; renderMission(); } });
  $("mission-charge-btn").addEventListener("click",()=>toggleMissionMode("charge"));
  $("mission-ranged-btn").addEventListener("click",()=>toggleMissionMode("ranged"));
  $("mission-sentinel-btn").addEventListener("click",standMissionSentinel);
  $("mission-switch-btn").addEventListener("click",switchMissionWeapon);
  $("mission-reload-btn").addEventListener("click",reloadMissionWeapon);
  $("mission-hide-btn").addEventListener("click",hideMissionUnit);
  window.addEventListener("resize",()=>{ if(game.mission) renderMission(); });
  $("mission-end-activation-btn").addEventListener("click",endMissionActivation);
  $("mission-auto-btn").addEventListener("click",autoResolveMission);
  $("mission-deploy-start-btn")?.addEventListener("click",startMissionAfterDeployment);
  $("mission-speed-btn")?.addEventListener("click",()=>{ game.missionFast=!game.missionFast; renderMission(); });
  $("mission-test-spells-btn").addEventListener("click",teachMissionTestSpells);
  $("mission-spells").addEventListener("click",event=>{
    const potion=event.target.closest("[data-potion]");
    if(potion){
      if(!potion.disabled&&clickMissionPotion(potion.dataset.potion)) renderMission();
      return;
    }
    const venom=event.target.closest("[data-venom]");
    if(venom){ if(!venom.disabled) toggleMissionMode("venom"); return; }
    const button=event.target.closest("[data-spell]");
    if(!button||button.disabled) return;
    const mode="spell:"+button.dataset.spell,caster=button.dataset.spellCaster||null;
    const same=game.mission?.mode===mode&&(game.mission.spellCaster||null)===caster;
    setMissionMode(same?null:mode,{caster});
  });
  $("mission-leave-btn").addEventListener("click",leaveMission);
  // Le Défi du capitaine : « Défier » (fiche), « Se rendre » (combat), le verdict (fenêtre).
  $("mission-surrender-btn")?.addEventListener("click",()=>{
    const duel=game.mission;
    confirmGameAction(duelCopy().surrender_confirm||"Se rendre ?","Se rendre",()=>{
      if(game.mission===duel) surrenderMissionDuel();
    });
  });
  document.addEventListener("click",event=>{
    const challenge=event.target.closest?.("[data-duel-challenge]");
    if(challenge&&!challenge.disabled){ challengeFromSheet(challenge.dataset.duelChallenge); return; }
    const verdict=event.target.closest?.("[data-duel-verdict]");
    if(verdict) chooseDuelVerdict(verdict.dataset.duelVerdict==="kill");
  });
  $("mission-result-back-btn").addEventListener("click",leaveMission);

  $("mission-map").addEventListener("click",event=>{
    missionHover.click={x:event.clientX,y:event.clientY};
    const cell=event.target.closest("[data-hex-q]");
    if(cell) handleMissionHexClick(Number(cell.dataset.hexQ),Number(cell.dataset.hexR));
  });
  initializeMissionMapView();
}

function missionUnitById(id){ return missionUnits().find(unit=>String(unit.id)===String(id))||null; }

// Le placement au glisser-déposer : pris sur un des nôtres, le pion suit la souris ; lâché sur une case libre de la
// bande, il s'y pose (comme deux clics) ; ailleurs, il revient. Un simple clic le choisit, comme avant.
function startMissionTokenDrag(event){
  const m=game.mission;
  if(!m||m.phase!=="deploy"||m.over) return false;
  const token=event.target.closest?.(".mission-token.player");
  const unit=token?missionUnitById(token.dataset.unitId):null;
  if(!unit||!unit.alive||unit.offMap) return false;
  missionView.tokenDrag={unit,token,x:event.clientX,y:event.clientY,moved:false};
  missionView.dragged=false;
  return true;
}
function moveMissionTokenDrag(event){
  const drag=missionView.tokenDrag,dx=event.clientX-drag.x,dy=event.clientY-drag.y;
  if(!drag.moved&&Math.hypot(dx,dy)<6) return;
  if(!drag.moved){ drag.moved=true; hideMissionHover(); drag.token.classList.add("is-dragged"); game.mission.deploySelected=drag.unit; }
  // Tout proportionnel : l'écart en pixels d'écran, ramené aux pixels de la carte (zoom de l'écran et de la vue).
  const z=$("mission-map").parentElement.currentCSSZoom||1,s=missionView.scale||1;
  const g=missionIsoOn()?MISSION_ISO.unproject(dx/z/s,dy/z/s):{x:dx/z/s,y:dy/z/s};
  drag.token.style.translate=`${g.x}px ${g.y}px`;
  const cell=document.elementFromPoint(event.clientX,event.clientY)?.closest?.(".hex-cell[data-hex-q]");
  for(const el of document.querySelectorAll(".hex-cell.deploy-drop")) el.classList.remove("deploy-drop");
  if(cell&&missionDeployCells(drag.unit).has(missionKey(Number(cell.dataset.hexQ),Number(cell.dataset.hexR)))) cell.classList.add("deploy-drop");
}
function dropMissionToken(event){
  const drag=missionView.tokenDrag;
  missionView.tokenDrag=null;
  if(!drag.moved) return;
  // Le clic qui suit le lâcher ne compte pas sur une case.
  missionView.dragged=true;
  const cell=document.elementFromPoint(event.clientX,event.clientY)?.closest?.(".hex-cell[data-hex-q]");
  const q=cell?Number(cell.dataset.hexQ):null,r=cell?Number(cell.dataset.hexR):null;
  if(cell&&missionDeployCells(drag.unit).has(missionKey(q,r))){ drag.unit.q=q; drag.unit.r=r; }
  game.mission.deploySelected=null;
  renderMission();
}

function initializeMissionMapView(){
  const stage=$("mission-map").parentElement;
  // La place du plateau change (tiroirs, barre de sorts, fenêtre) : une carte encore cadrée se recadre.
  if(typeof ResizeObserver!=="undefined") new ResizeObserver(()=>{
    if(!game.mission||!missionView.fitted||missionView.anim) return;
    fitMissionView();
    applyMissionView();
  }).observe(stage);
  stage.addEventListener("wheel",event=>{
    if(!game.mission) return;
    event.preventDefault();
    hideMissionHover();
    // Tout proportionnel : l'écart à la souris, en pixels d'écran, ramené aux pixels de la carte (mise à l'échelle).
    const box=stage.getBoundingClientRect(),z=stage.currentCSSZoom||1;
    zoomMissionView(event.deltaY<0?1.12:1/1.12,(event.clientX-box.left)/z,(event.clientY-box.top)/z);
  },{passive:false});
  $("mission-map").addEventListener("mouseover",event=>{
    if(!game.mission||missionView.drag) return;
    // Juste après un clic, la carte redessinée ne rouvre pas la fiche tant que la souris n'a pas bougé.
    const click=missionHover.click;
    if(click&&Math.hypot(event.clientX-click.x,event.clientY-click.y)<4) return;
    missionHover.click=null;
    const cell=event.target.closest("[data-hex-q]");
    // La maison survolée passe en coupe (vue ISO) ; hors d'une maison, elle se referme.
    setMissionMaisonSurvol(cell&&missionIsoOn()?missionMaisons.parCase.get(cell.dataset.hexQ+","+cell.dataset.hexR)||null:null);
    if(cell) showMissionHover(Number(cell.dataset.hexQ),Number(cell.dataset.hexR));
  });
  stage.addEventListener("mouseleave",()=>{ hideMissionHover(); setMissionMaisonSurvol(null); });
  // Glisser pour déplacer la carte ; au-delà de 6 px, le clic qui suit ne compte pas sur une case. Au placement (Idan,
  // 2026-12-04 : « On doit pouvoir faire du drag and drop sur nos mercenaires »), un des nôtres se prend et se pose.
  stage.addEventListener("pointerdown",event=>{
    if(event.button!==0&&event.button!==1) return;
    if(event.button===0&&startMissionTokenDrag(event)) return;
    missionView.anim=null;
    missionView.drag={x:event.clientX,y:event.clientY,vx:missionView.x,vy:missionView.y};
    missionView.dragged=false;
  });
  window.addEventListener("pointermove",event=>{
    if(missionView.tokenDrag){ moveMissionTokenDrag(event); return; }
    const drag=missionView.drag;
    if(!drag) return;
    const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
    if(!missionView.dragged&&Math.hypot(dx,dy)<6) return;
    if(!missionView.dragged) hideMissionHover();
    missionView.dragged=true;
    stage.classList.add("dragging");
    // Tout proportionnel : le déplacement de la souris (pixels d'écran) ramené aux pixels de la carte.
    const z=stage.currentCSSZoom||1;
    missionView.x=drag.vx+dx/z;
    missionView.y=drag.vy+dy/z;
    missionView.fitted=false;
    clampMissionView();
    applyMissionView();
  });
  const release=event=>{
    if(missionView.tokenDrag){ dropMissionToken(event); return; }
    if(!missionView.drag) return; missionView.drag=null; stage.classList.remove("dragging");
  };
  window.addEventListener("pointerup",release);
  window.addEventListener("pointercancel",release);
  stage.addEventListener("click",event=>{
    if(!missionView.dragged) return;
    missionView.dragged=false;
    event.stopPropagation();
    event.preventDefault();
  },true);

  // Le clavier (Idan, 2026-12-04 : « coder du déplacement de la carte via les flèches de clavier, zoom molette etc. ») :
  // les flèches font glisser la carte tant qu'elles sont enfoncées, + et − zooment. Pas dans un champ, ni sous une
  // fenêtre ou le menu de pause.
  const held=new Set();
  let last=null;
  const keysOn=()=>game.mission&&!$("mission-panel").classList.contains("hidden")&&!document.querySelector("dialog[open]")
    &&$("game-pause")?.classList.contains("hidden")!==false;
  const glide=now=>{
    if(!held.size||!keysOn()){ held.clear(); last=null; return; }
    const dt=last===null?1/60:Math.min(0.05,(now-last)/1000);
    last=now;
    for(const key of held){
      const [dx,dy]=MISSION_KEY_PAN[key];
      missionView.x+=dx*MISSION_KEY_SPEED*dt;
      missionView.y+=dy*MISSION_KEY_SPEED*dt;
    }
    clampMissionView();
    applyMissionView();
    window.requestAnimationFrame(glide);
  };
  window.addEventListener("keydown",event=>{
    if(!keysOn()||event.ctrlKey||event.metaKey||event.altKey||event.target.matches?.("input,select,textarea,[contenteditable]")) return;
    if(MISSION_KEY_PAN[event.key]){
      event.preventDefault();
      missionView.anim=null;
      missionView.fitted=false;
      hideMissionHover();
      const starting=!held.size;
      held.add(event.key);
      if(starting) window.requestAnimationFrame(glide);
    }else if(event.key==="+"||event.key==="="){ event.preventDefault(); zoomMissionView(MISSION_ZOOM.step); }
    else if(event.key==="-"){ event.preventDefault(); zoomMissionView(1/MISSION_ZOOM.step); }
    else if(event.key==="v"||event.key==="V"){ event.preventDefault(); toggleMissionView(); }
  });
  window.addEventListener("keyup",event=>held.delete(event.key));
  window.addEventListener("blur",()=>held.clear());

  $("mission-zoom-in-btn").addEventListener("click",()=>zoomMissionView(MISSION_ZOOM.step));
  $("mission-zoom-out-btn").addEventListener("click",()=>zoomMissionView(1/MISSION_ZOOM.step));
  $("mission-zoom-fit-btn").addEventListener("click",()=>{ fitMissionView(); applyMissionView(); });
  $("mission-view-btn")?.addEventListener("click",toggleMissionView);
  updateMissionViewButton();
  for(const toggle of document.querySelectorAll("[data-mission-drawer]")){
    toggle.addEventListener("click",()=>{
      const name=toggle.dataset.missionDrawer;
      setMissionDrawer(name,!missionDrawerState()[name]);
    });
  }
  // Un portrait (équipes ou ordre d'activation) centre la carte sur ce combattant.
  const focusUnit=event=>{
    const row=event.target.closest("[data-unit-id]");
    const unit=row&&game.mission?missionUnitById(row.dataset.unitId):null;
    if(!unit||unit.offMap) return;
    missionView.anim=null;
    centerMissionView(unit);
    applyMissionView();
  };
  $("mission-roster-drawer").addEventListener("click",focusUnit);
  $("mission-initiative").addEventListener("click",focusUnit);
  $("mission-spells").addEventListener("click",event=>{
    const tab=event.target.closest("[data-spell-school]");
    if(!tab||!game.mission) return;
    game.mission.spellSchool=tab.dataset.spellSchool;
    renderMission();
  });
}
