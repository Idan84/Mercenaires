"use strict";

// La fiche complète d'un mercenaire, partie sans page (Idan, 2026-11-29 : « faire le portage pour toute la fiche avec tous
// ses onglets ») : ce que la fiche affiche et où, calculé à partir de ce que le jeu sait du mercenaire. Aucun accès à la page
// ni à l'état du jeu : full-sheet-ui.js rassemble les faits (ficheFaits) et dessine ; ce fichier les met en forme, comme
// l'artefact « Contenu de la fiche mercenaire » (la bible) les recevait, pour que les rendus (prototype-web/fiche-complete/,
// rassemblés dans data/reference/fiche-complete.json) s'affichent ici à l'identique. Logique pure : tests, portage Unreal.

// ---- Le gabarit de la bible (toile 3840 × 2160) ----
// La carte, ses zones et ce qui passe sous le cadre, comme geoFiche dans la bible. g : le gabarit exporté (fiche-complete.json,
// gabarit) : la carte (haut, largeur, hauteur, bordure, ecart), la première ligne (barre), la colonne de gauche (gauche), le
// portrait carré (carre), la marge du contenu, celle de l'avatar en pied (pied), le débord du cadre (debord).
function ficheGeometrie(g){
  const c=g.carte,x=Math.round(1920-c.largeur/2),y=c.haut,b=c.bordure,e=c.ecart,d=g.debord;
  const X0=x+b,X1=x+c.largeur-b,Y0=y+b,Y1=y+c.hauteur-b,hG=Y1-Y0;
  const mp=g.pied,ph=Math.max(0,hG-2*mp),pw=Math.round(ph*768/1376),xD=X1-(pw+2*mp);
  const {taille:t,marge:mc}=g.carre,wg=g.gauche,xC=X0+wg+e,xCd=xD-e,yc=Y0+g.barre+e,sb=b/2,se=e/2;
  // Ce qui passe sous le cadre (Idan, 2026-11-28 : « Il doit vraiment passer sous le cadre. L'avatar carré également ») : les
  // fonds vont jusque sous la moitié des bandes qui les entourent ; le portrait carré aussi.
  const carre={x:Math.round(X0+(wg-t)/2),y:Y0+mc,w:t,h:t},yp=Y0+mc+t+mc;
  const cg=carre.x<=X0?sb:0,ch=carre.y<=Y0?sb:0,cd=carre.x+carre.w>=X0+wg?se:0;
  carre.dessin={x:carre.x-cg,y:carre.y-ch,w:carre.w+cg+cd,h:carre.h+ch};
  const pied={x:xD+mp,y:Y0+mp,w:pw,h:ph};
  pied.dessin=mp?{...pied}:{x:xD-se,y:Y0-sb,w:pw+se+sb,h:ph+2*sb};
  return {
    vue:{x:x-d,y:y-d,w:c.largeur+2*d,h:c.hauteur+2*d},
    carte:{x,y,w:c.largeur,h:c.hauteur},
    fonds:{
      gauche:{x:X0-sb,y:Y0-sb,w:wg+sb+se,h:Y1-Y0+2*sb},
      barre:{x:xC-se,y:Y0-sb,w:xCd-xC+2*se,h:g.barre+sb+se},
      contenu:{x:xC-se,y:yc-se,w:xCd-xC+2*se,h:Y1-yc+se+sb}
    },
    // Les zones où se posent les blocs (C3 première ligne, C5 sur le portrait, C8 sur l'avatar en pied, C6 sous le portrait,
    // C7 contenu principal) ; « commun » : visibles sur tous les onglets.
    zones:{
      barre:{x:xC,y:Y0,w:xCd-xC,h:g.barre,commun:true},
      portrait:{x:carre.x,y:carre.y,w:carre.w,h:carre.h,commun:true},
      pied:{x:pied.x,y:pied.y,w:pw,h:ph,commun:true},
      pictos:{x:X0+mc,y:yp,w:wg-2*mc,h:Y1-mc-yp,commun:true},
      contenu:{x:xC,y:yc,w:xCd-xC,h:Y1-yc}
    },
    // Les bandes entre les zones (les écarts du gabarit) : colonne de gauche | contenu, contenu | avatar en pied, première
    // ligne | contenu. Le cadre de la culture les dessine ; le cadre provisoire y pose sa barre dorée.
    separations:[{x:X0+wg,y:Y0,w:e,h:hG},{x:xCd,y:Y0,w:e,h:hG},{x:X0+wg+e,y:Y0+g.barre,w:xCd-(X0+wg+e),h:e}],
    carre,pied
  };
}

// L'échelle et la place de la toile (3840 × 2160) dans une fenêtre de W × H : la toile entière, centrée.
function ficheEchelle(W,H){
  const k=Math.min(W/3840,H/2160);
  return {k,x:(W-3840*k)/2,y:(H-2160*k)/2};
}

// Les blocs visibles sur un onglet : ceux de tous les onglets (« * ») et ceux de l'onglet ouvert.
function ficheBlocsVisibles(blocs,onglet){
  return (blocs||[]).filter(b=>b.onglet==="*"||b.onglet===onglet);
}

// ---- La magie d'« En bref » ----
// Seulement les écoles qu'il connaît (au moins un sort), rien en grisé ; on doit voir tout de suite où il est fort (Idan,
// 2026-11-29 : « si on peut marquer plus un peu partout »). Score = Puissance magique + niveau de l'école. La plus forte prend
// une taille selon son score, de la base du mode (score MAGIE_BAS, 40, ou moins) à la plus grande (score MAGIE_PLEIN, 300, ou
// plus) ; chaque autre école se place entre la base et cette taille selon (son score / le plus fort)³.
// La place : la zone sous le titre (w × h, en px de la toile).
// - 1 à 3 écoles (« une ») : une rangée d'emplacements de 280 px au plus, de 50 px à toute la hauteur ; à trois, la plus
//   forte au centre (2e, 1re, 3e).
// - 4 et 6 (« liste ») : deux colonnes, le nom à droite ; 4 : deux rangées (34 à 100 px), 6 : trois rangées (30 à 62 px).
// - 5 (« quinconce ») : la plus forte au centre (60 à 170 px), les quatre autres aux coins (34 px jusqu'à la hauteur d'un
//   coin, sans dépasser le centre).
// - 7 à 9 (« trois ») : trois colonnes (30 à 58 px), la plus forte de chaque rangée au centre.
// boite : la plus grande taille du mode, pour aligner les noms d'une même colonne.
const MAGIE_BAS=40,MAGIE_PLEIN=300;
function magieDe(ecoles,pm,{w=716,h=230,legende=38}={}){
  const l=(ecoles||[]).map(x=>({...x,score:(pm||0)+(x.niveau||0)})).sort((a,b)=>b.score-a.score||a.nom.localeCompare(b.nom));
  const n=l.length;if(!n) return {aucune:true,mode:"vide",cols:0,boite:0,rangees:[]};
  if(n===5){
    const haut=l[0].score,t=Math.min(1,Math.max(0,(haut-MAGIE_BAS)/(MAGIE_PLEIN-MAGIE_BAS)));
    const centre=Math.round(60+(Math.min(170,h-legende)-60)*t),coinMax=Math.min(Math.floor(h/2)-legende-4,centre),coinMin=34;
    const coin=x=>Math.round(coinMin+(Math.max(coinMin,coinMax)-coinMin)*Math.pow(Math.max(0,x.score)/Math.max(1,haut),3));
    const pos=["c","hg","hd","bg","bd"];
    return {aucune:false,mode:"quinconce",cols:3,boite:0,rangees:[{ecoles:l.map((x,i)=>({...x,pos:pos[i],taille:i?coin(x):centre}))}]};
  }
  const p=n<=3?{mode:"une",cols:n,min:50,max:Math.min(h-legende,Math.min(w/n,280)-24)}
    :n<=6?{mode:"liste",cols:2,min:n===4?34:30,max:Math.min(100,Math.floor(h/Math.ceil(n/2))-14)}
    :{mode:"trois",cols:3,min:30,max:58};
  const haut=l[0].score,t=Math.min(1,Math.max(0,(haut-MAGIE_BAS)/(MAGIE_PLEIN-MAGIE_BAS)));
  const tailleHaut=p.min+(p.max-p.min)*t;
  const taille=x=>Math.round(p.min+(tailleHaut-p.min)*Math.pow(Math.max(0,x.score)/Math.max(1,haut),3));
  const centre=r=>p.mode!=="liste"&&r.length===3?[r[1],r[0],r[2]]:r;
  const rangees=[];for(let k=0;k<n;k+=p.cols) rangees.push({ecoles:centre(l.slice(k,k+p.cols)).map(x=>({...x,taille:taille(x)}))});
  return {aucune:false,mode:p.mode,cols:p.cols,boite:Math.round(p.max),rangees};
}

// ---- Les tags (Points forts, sous le portrait) ----
// Une plaque fait toujours deux lignes au plus : un nom qui ne tient pas sur une ligne de TAG_LIGNE px (Garamond gras 30 px,
// rendu t-tags) se coupe en deux lignes les plus égales possible (mesure : la largeur d'un texte dans cette police ; sans
// mesure, le nom reste entier). Douze tags au plus ; au-delà, en dernier recours, les 11 premiers et « +N autres points
// forts », qui montre les autres au survol (Idan, 2026-11-29).
const TAG_POLICE='700 30px "EB Garamond"',TAG_LIGNE=172;
function lignesTag(nom,mesure){
  const texte=String(nom??"");
  if(typeof mesure!=="function"||mesure(texte)<=TAG_LIGNE) return [texte];
  const mots=texte.split(" ");let mieux=null;
  for(let i=1;i<mots.length;i++){
    const l=[mots.slice(0,i).join(" "),mots.slice(i).join(" ")],w=Math.max(...l.map(mesure));
    if(!mieux||w<mieux.w) mieux={w,l};
  }
  return mieux?mieux.l:[texte];
}
function plaquesDe(tags,{max=12,mesure=null}={}){
  const t=x=>({nom:x.nom,lignes:lignesTag(x.nom,mesure),type:x.type||"autre",note:x.note||""});
  const extra=tags.length>max?tags.length-(max-1):0;
  const plus=`+${extra} autres points forts`;
  const liste=extra?[...tags.slice(0,max-1).map(t),{nom:plus,lignes:lignesTag(plus,mesure),plus:true,cache:tags.slice(max-1).map(t)}]
    :tags.slice(0,max).map(t);
  return liste.map((x,i,a)=>({...x,dernier:i===a.length-1}));
}

// ---- Les pictos peuple / culture / ascendance (picto-ui.js : pictoPath, PICTO_OPTIQUE) ----
const ficheSlug=n=>String(n??"").normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");
// kind : celui des pictos du jeu (picto-ui.js) ; au survol, la même bulle que partout (Idan, 2027-01-01 : « Il manque le
// détail au survol quand on passe sur les pictos de peuple, culture et ascendance ») : Peuple, son nom, sa description.
function pictosDe(m,optiques={}){
  const o=k=>{const x=optiques[k];return x?`--picto-s:${x.s};--picto-sy:${x.sy??1};--picto-dy:${x.dy}%`:"";};
  const l=[{type:"peuple",kind:"people",nom:m.peuple,src:`assets/pictos/peuple-${ficheSlug(m.peuple)}.webp`}];
  if(m.culture) l.push({type:"culture",kind:"culture",nom:m.culture,src:`assets/pictos/culture-${ficheSlug(m.culture)}.webp`,optique:o(ficheSlug(m.culture))});
  if(m.ascendance) l.push({type:"ascendance",kind:"ascendance",nom:m.ascendance,src:`assets/pictos/ascendance-${ficheSlug(m.ascendance)}.webp`,goutte:true});
  return l;
}

// ---- « En bref » (Idan, 2026-11-29 : la vue 1 de Chatty, « avec nos assets et notre charte ») ----
// L'équipement : chaque case a le cadre de son tier (celui de l'inventaire du jeu). Les cas vides (Idan, 2026-11-29) : un set
// sans arme est grisé et ne s'ouvre pas (« ce n'est pas ici qu'on équipe ») ; le set ouvert est le premier qui porte quelque
// chose ; une main vide n'a pas de case. Les progrès : la période de 30 jours ouverte, les autres au clic.
const PERIODES=[["7j","7j","7 derniers jours"],["30j","30j","30 derniers jours"],["3m","3m","3 derniers mois"],["12m","12m","12 derniers mois"]];
const cadreTier=tier=>`assets/equipment/frames/frame-${Math.min(4,Math.max(1,Number(tier)||1))}.webp`;
function enBrefDe(e){
  e=e||{};
  const q=o=>o?{...o,cadre:cadreTier(o.tier)}:null;
  const eq=e.equipement||{sets:[],objets:[]};
  const vide=x=>!x.principale&&!x.secondaire,ouvert=Math.max(0,(eq.sets||[]).findIndex(x=>!vide(x)));
  const sets=(eq.sets||[]).map((x,i)=>({...x,vide:vide(x),actif:i===ouvert,principale:q(x.principale),secondaire:q(x.secondaire)}));
  const prog=e.progres;
  const magie=magieDe(e.ecoles,e.pm,{w:708,h:236});
  if(magie.mode==="une"||magie.mode==="quinconce"){
    const ligne=magie.rangees[0].ecoles;
    ligne[magie.mode==="une"&&ligne.length===3?1:0].dominante=true;
  }
  return {
    sets,sans_armes:sets.every(x=>x.vide),objets:(eq.objets||[]).map(q),objets_caches:eq.objets_caches||0,objets_aucun:!(eq.objets||[]).length,
    monture:e.monture||null,magie,
    periodes:PERIODES.map(([cle,court,long])=>{const l=(prog?.[cle]||[]).map(x=>({...x,baisse:x.delta<0,delta_txt:(x.delta>0?"+":"")+x.delta}));
      return {cle,court,long,actif:cle==="30j",lignes:l,vide:!l.length};}),
    progres_aucun:!prog
  };
}

// ---- La vue que reçoivent les rendus ----
// m : les faits du mercenaire (full-sheet-ui.js, ficheFaits), dans la forme des exemples de la bible ; onglets : ceux de la
// barre ({id, nom, court}) ; actif : l'id de l'onglet ouvert.
const ficheNombre=n=>Number(n||0).toLocaleString("fr-FR");
// « de » devant un prénom, élidé devant une voyelle ou un h (« de Krogar », « d’Elrion ») : les titres « Conseil d’Elrion »,
// « Journal d’Aelindra » (Idan, 2026-12-20).
const ficheDe=nom=>(typeof module!=="undefined"&&module.exports?require("../game-core/recruit-dialogue.js")
  :globalThis.MercenairesRecruitDialogue).de(nom||"");
// Peut-on lui parler ? Hors du camp (en mission, sur le retour), non : le bouton Discuter se grise (Idan, 2026-11-29). La
// seule règle : le bouton de la fiche et l'icône de discussion des cartes de directeur la lisent (full-sheet-ui.js,
// ficheParlable ; Idan, 2026-12-27 : « Fait la même regle que le bouton discuter »).
const ficheAuCamp=etat=>etat?.kind!=="away";
function ficheVue(m,{onglets=[],actif=null,mesure=null,optiques={}}={}){
  const rep=m.reputation||{etoiles:0,metal:"bronze"},aff=m.affinite;
  const metal={bronze:"bronze",silver:"argent",gold:"or"}[rep.metal]||rep.metal;
  // Les largeurs sont mesurées à 30 px. Les plaques du surplus gardent le format dense.
  const colonnes_tags=Math.min(3,Math.max(1,Math.ceil((m.tags||[]).length/3)));
  const largeur=[0,303,206,151][colonnes_tags];
  const etat=m.etat||{label:"Disponible",kind:"available"};
  return {...m,
    reputation:{...rep,metal_fr:metal,liste:Array.from({length:5},(_,i)=>({plein:i<rep.etoiles,metal}))},
    affinite:aff?{...aff,liste:Array.from({length:10},(_,i)=>({plein:i<aff.coeurs}))}:null,
    salaire_txt:ficheNombre(m.salaire),prime_txt:ficheNombre(m.prime),etat,role:m.role||null,de_prenom:ficheDe(m.prenom),
    pictos:pictosDe(m,optiques),colonnes_tags,
    tags:plaquesDe(m.tags||[],{mesure:mesure?texte=>mesure(texte)*TAG_LIGNE/largeur:null}),
    au_camp:ficheAuCamp(etat),
    enbref:enBrefDe(m.enbref),
    onglets:onglets.map(o=>({id:o.id,nom:o.nom,court:o.court,actif:o.id===actif}))};
}
// ---- L'onglet Magie : ses capacités brutes face à la compagnie (Idan, 2026-12-06) ----
// « Il faut toujours qu'on puisse évaluer notre mercenaire dans l'absolu et par rapport au reste de la compagnie » ; la
// moyenne et la médiane « en excluant ceux qui ont 1 du calcul. Ça fausse la lecture sinon ». v : sa valeur ; valeurs :
// celles de la compagnie (lui compris). La jauge part de 0 (on lit la valeur dans l'absolu) et va un peu au-delà du plus
// fort ; ses positions sont en % de sa largeur. Sans membre au-dessus de 1 : rien.
function ficheMediane(l){
  const s=[...l].sort((a,b)=>a-b),m=Math.floor(s.length/2);
  return s.length?s.length%2?s[m]:(s[m-1]+s[m])/2:null;
}
function ficheComparer(v,valeurs){
  const vals=(valeurs||[]).map(Number).filter(x=>Number.isFinite(x)&&x>1);
  if(!vals.length) return null;
  const n=x=>Math.round(Number(x)||0),min=Math.min(...vals),max=Math.max(...vals);
  const moy=vals.reduce((a,b)=>a+b,0)/vals.length,med=ficheMediane(vals);
  const haut=Math.max(max,Number(v)||0)*1.05||1,pos=x=>Math.round(Math.max(0,x)/haut*1000)/10;
  const rang=v>1?vals.filter(x=>x>v).length+1:null;
  return {min:n(min),max:n(max),moy:n(moy),med:n(med),sur:vals.length,rang,premier:rang===1,
    pos_min:pos(min),pos_max:pos(max),pos_moy:pos(moy),pos_med:pos(med),pos_lui:pos(v),
    largeur:Math.round((pos(max)-pos(min))*10)/10};
}
// Les entraves de l'équipement à ses sorts (doc 12) : entrave, le malus de ce qu'il porte, en points de réussite ; reste,
// ce qu'il en reste après la Magie en armure. La barre : en or ce que la compétence efface, en rouge ce qui reste, sur 70
// points (plates, pavois et casque) ou plus si son équipement gêne davantage.
const ENTRAVE_ECHELLE=70;
function ficheEntrave(entrave,reste){
  const e=Math.max(0,Math.round(Number(entrave)||0)),r=Math.min(e,Math.max(0,Math.round(Number(reste)||0)));
  const echelle=Math.max(ENTRAVE_ECHELLE,e),pct=x=>Math.round(x/echelle*1000)/10;
  return {entrave:e,reste:r,efface:e-r,libre:e===0,pct_efface:pct(e-r),pct_reste:pct(r)};
}
// La roue de l'onglet Magie (Idan, 2026-12-07 : « une roue (comme pour les écoles de magie) qui montre le mercenaire sur les
// différents aspects des caracs avec la moyenne et la médiane des autres mercenaires ») : axes [{cle,nom,valeur,moy,med}],
// dans l'ordre, du haut dans le sens des aiguilles ; chaque valeur de 0 à 100 (au-delà, au bord). Ses anneaux (25, 50, 75,
// 100), ses rayons, sa surface (lui), la moyenne et la médiane des autres (sans eux : rien) ; ses étiquettes collées à leur
// sommet, du côté où elles tombent (cote : haut, bas, gauche, droite), placées en % de la boîte (left, top).
const ROUE={w:640,h:580,cx:320,cy:290,r:172,ecart:12};
// La roue des rangs du tiroir (Idan, 2026-12-08, la mise en page de Chatty) : dans le panneau de gauche (sa hauteur :
// panneau), un peu plus grande, ses étiquettes plus loin.
const ROUE_RANGS={w:600,h:560,cx:300,cy:280,r:155,ecart:16,ecartV:18,panneau:664};
// L'établi du Camp. Coordonnées dans l'illustration de 1625 × 968. Les quatre premiers
// métiers descendent à droite, les quatre suivants remontent à gauche, dans l'ordre des axes ; un métier garde le bord de
// sa roue (echelle : 200, métier + Artisanat).
const ROUE_CAMP={w:640,h:600,cx:320,cy:310,r:190,ecart:18,ecartV:22};
function ficheAtelier(competences,metiers){
  function repere({nom,valeur,autres}){
    const v=Math.round(valeur),comp=ficheComparer(v,autres);
    // ficheComparer compte les autres seulement. Au rang, on se compte aussi, sauf à 1 ou moins.
    const lignes=nom.split(/ (?=du savoir$|& )/);
    return {cle:ficheSlug(nom),nom,ligne:lignes[0],suite:lignes[1],valeur:v,troisChiffres:v>=100,
      autres:Boolean(comp),grandeCompagnie:comp?.sur>=99,
      rang:comp?.rang??null,premier:comp?.premier??false,sur:comp?.rang?comp.sur+1:null,
      moy:comp?.moy??null,min:comp?.min??null,max:comp?.max??null};
  }
  const axes=metiers.map((m,i)=>{
    const droite=i<4;
    return {...repere(m),echelle:m.echelle,gauche:!droite,x:droite?1220:404,y:372+140*(droite?i:7-i),
      texte:droite?63:-63,ancre:droite?"start":"end"};
  });
  return {competences:competences.map((c,i)=>({...repere(c),x:[414,906,1412][i]})),
    metiers:axes,roue:ficheRoue(axes,ROUE_CAMP)};
}
// La roue de l'onglet Compétences (Idan, 2026-12-20 : « à droite une roue avec les valeurs précises et comparées ») : à
// droite de la liste, jusqu'à six axes (les lames longues), leurs noms d'armes sur les côtés.
const ROUE_COMPETENCES={w:720,h:658,cx:354,cy:326,r:174,ecart:29,ecartOblique:18};

// Un emplacement commun à tous les peuples. L'école du style, indépendante de
// l'école consultée dans le grimoire, garde le vrai picto de l'onglet Magie.
function ficheEmbleme(s,famille){
  const arme=s.arme?.[0],ecole=s.branche==="magie"&&ficheSlug(s.ecole);
  const dessin=s.branche==="magie"?"grimoire"
    :s.branche==="tir"?(famille==="Armes à feu"?"poudre":arme==="Arbalète"?"arbalete":"tir")
    :({deux_armes:"deux-armes",deux_mains:"deux-mains",bouclier:"bouclier",une_main:"une-main"})[s.style]||"une-main";
  return {src:"assets/fiche/competences/"+dessin+".webp",
    ecole:ecole?{cle:ecole,src:"assets/pictos/ecole-"+ecole+".webp"}:null};
}
function ficheRoue(axes,geo=ROUE){
  const n=axes.length;
  if(!n) return null;
  const {w,h,cx,cy,r}=geo,angle=i=>-Math.PI/2+2*Math.PI*i/n;
  const pt=(i,v)=>{ const k=r*Math.max(0,Math.min(100,Number(v)||0))/100;return [cx+k*Math.cos(angle(i)),cy+k*Math.sin(angle(i))]; };
  const xy=p=>p.map(v=>Math.round(v*10)/10);
  const poly=vals=>vals.every(v=>Number.isFinite(Number(v))&&v!==null)?vals.map((v,i)=>xy(pt(i,v)).join(",")).join(" "):"";
  // Une valeur sur l'échelle de son axe (echelle : le bord de la roue ; 100 par défaut) ; les étiquettes gardent la vraie.
  const pc=(a,v)=>v==null||!Number.isFinite(Number(v))?v:100*Number(v)/(Number(a.echelle)||100);
  return {
    vb:`0 0 ${w} ${h}`,cx,cy,
    anneaux:[25,50,75,100].map(v=>({points:poly(axes.map(()=>v)),bord:v===100})),
    rayons:axes.map((a,i)=>{ const [x,y]=xy(pt(i,100));return {x,y}; }),
    lui:poly(axes.map(a=>pc(a,a.valeur))),moy:poly(axes.map(a=>pc(a,a.moy))),med:poly(axes.map(a=>pc(a,a.med))),
    // L'écart des autres (onglet Camp, Idan, 2026-12-20 : « les stats des autres (moyenne, max, min...) ») : leur min, leur
    // max, et la bande entre les deux (un chemin à deux tours, rempli en evenodd).
    min:poly(axes.map(a=>pc(a,a.min))),max:poly(axes.map(a=>pc(a,a.max))),
    bande:(([mn,mx])=>mn&&mx?`M${mx.replace(/ /g," L")} Z M${mn.replace(/ /g," L")} Z`:"")([poly(axes.map(a=>pc(a,a.min))),poly(axes.map(a=>pc(a,a.max)))]),
    points:axes.map((a,i)=>{ const [x,y]=xy(pt(i,pc(a,a.valeur)));return {x,y,cle:a.cle}; }),
    // Les étiquettes du haut et du bas un peu plus loin (ecartV ; Idan, 2026-12-08 : « écarter un peu plus vers le haut et
    // vers le bas les légendes »).
    etiquettes:axes.map((a,i)=>{
      const c=Math.cos(angle(i)),s=Math.sin(angle(i)),cote=Math.abs(c)<.3?(s<0?"haut":"bas"):c<0?"gauche":"droite";
      // Dégager les libellés en diagonale de la couronne du cadran.
      const vertical=cote==="haut"||cote==="bas";
      const ajout=vertical?geo.ecartV:Math.abs(s)>.3?geo.ecartOblique:0;
      const k=r+geo.ecart+(Number(ajout)||0),x=cx+k*c,y=cy+k*s;
      // moitie : la moitié de la roue où tombe l'étiquette ; sa bulle s'ouvre vers le centre (l'onglet Compétences).
      return {...a,cote,moitie:y>cy+1?"bas":"haut",left:Math.round(x/w*1000)/10,top:Math.round(y/h*1000)/10};
    })
  };
}
// Les lignes de la liste de l'onglet Compétences (Idan, 2026-12-20 ; character-sheet-copy.json, competences.liste) : un
// groupe de caractéristiques (stats_layout), une liste de compétences (skills_layout), ou une ligne par catégorie d'armes,
// ses armes pour axes (enfants : les armes d'une catégorie) ; une catégorie fusionnée donne ses armes à une autre ligne
// (les bâtons, aux armes contondantes). Chaque ligne : {cle, titre, type (carac, competence, arme), noms, section}.
function ficheListeLignes(liste,statsLayout,skillsLayout,enfants=()=>[]){
  const groupes=(statsLayout?.colonnes||[]).flat(),fusion=liste?.fusion||{},titres=liste?.titres||{},lignes=[];
  for(const L of liste?.lignes||[]){
    const section=Boolean(L.section);
    if(L.groupe){
      const g=groupes.find(x=>x.code===L.groupe);
      if(g) lignes.push({cle:g.code,titre:L.titre||g.titre,type:"carac",noms:[...(g.stats||[]).filter(n=>!(L.sans||[]).includes(n)),...(L.plus||[])],section});
    }else if(L.competences){
      lignes.push({cle:L.cle,titre:L.titre,type:"competence",noms:[...(skillsLayout?.[L.competences]||[]),...(L.plus||[])],section});
    }else{
      const cats=L.categories?skillsLayout?.[L.categories]||[]:L.categorie?[L.categorie]:[];
      for(const cat of cats){
        if(fusion[cat]) continue;
        const noms=[...enfants(cat),...Object.keys(fusion).filter(k=>fusion[k]===cat).flatMap(k=>enfants(k))];
        if(noms.length) lignes.push({cle:ficheSlug(cat),titre:titres[cat]||cat,type:"arme",noms,section});
      }
    }
  }
  return lignes;
}
// Le nom d'un axe de la roue des Compétences : court (« Feu », « Tranchant », « Deux armes », « Physique »).
function ficheAxeNom(nom){
  const court=String(nom||"").replace(/^Résistance (au |à la |aux )(?=\S)/,"").replace(/^Résistance physique$/,"physique")
    .replace(/^Protection contre le /,"").replace(/^Combat à /,"");
  return court.charAt(0).toLocaleUpperCase("fr")+court.slice(1);
}
// La roue des écoles (onglet Magie, à gauche) : ecoles [{nom,cle,src,valeur,connue,moyenne,opposees,choisie}] dans l'ordre
// de la roue, du haut dans le sens des aiguilles, chacune en face de ses deux opposées. L'étoile des oppositions (liens : de
// chaque école à ses opposées, une fois par paire ; au centre, le disque des sorts multi-écoles). Pour chaque école, son
// losange (Idan, 2026-12-08 : « se servir des triangles qui partent de l'icône vers le centre pour faire une jauge », puis
// « Fais partir le début de la jauge d'un peu plus loin : ça formera une sorte de losange ») : la pointe de l'étoile, du
// sommet aux deux premiers croisements, prolongée jusqu'au croisement suivant, sur son axe (bas). Jauge : le losange rempli
// depuis le bas jusqu'à sa maîtrise sur 100 (la moyenne des autres, Idan 2026-12-08 : « On vire totalement les pointillés […]
// On mettra l'info ailleurs, à droite » : dans la bulle seulement, moyenne_txt) ; axe : son orientation, en degrés. L'icône
// au-delà du sommet (icone ; left, top en % de la boîte).
const ROUE_ECOLES={w:783,h:704,cx:391.5,cy:345,r:214,icone:67,aura:55};
// Les images des branches (Idan, 2026-12-08 : branches-matieres.zip) : leur taille ; le fondu de part et d'autre de la maîtrise.
const BRANCHE={w:200,h:640,fondu:.07};
function ficheEcoles(ecoles,geo=ROUE_ECOLES){
  const n=ecoles.length;
  if(!n) return null;
  const {w,h,cx,cy,r}=geo,r1=v=>Math.round(v*10)/10,rad=d=>d*Math.PI/180,angle=i=>-90+360*i/n;
  const pt=(i,k)=>[cx+k*Math.cos(rad(angle(i))),cy+k*Math.sin(rad(angle(i)))];
  const P=ecoles.map((e,i)=>pt(i,r)),index=new Map(ecoles.map((e,i)=>[e.nom,i]));
  const paires=[],vus=new Set();
  ecoles.forEach((e,i)=>(e.opposees||[]).forEach(o=>{
    const cle=[e.nom,o].sort().join("|");
    if(index.has(o)&&!vus.has(cle)){ vus.add(cle);paires.push([i,index.get(o)]); }
  }));
  // Le croisement de deux droites (a-b, c-d) : t le long de a-b, u le long de c-d.
  const coupe=(a,b,c,d)=>{
    const den=(a[0]-b[0])*(c[1]-d[1])-(a[1]-b[1])*(c[0]-d[0]);
    if(Math.abs(den)<1e-9) return null;
    const t=((a[0]-c[0])*(c[1]-d[1])-(a[1]-c[1])*(c[0]-d[0]))/den,u=-((a[0]-b[0])*(a[1]-c[1])-(a[1]-b[1])*(a[0]-c[0]))/den;
    return {t,u,p:[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]};
  };
  // Le premier croisement, depuis le sommet i, du côté qui va vers j : son point et la ligne qui le croise.
  const croise=(i,j)=>{
    let mieux=null;
    for(const [a,b] of paires){
      if([a,b].includes(i)||[a,b].includes(j)) continue;
      const x=coupe(P[i],P[j],P[a],P[b]);
      if(x&&x.t>1e-6&&x.t<1&&x.u>0&&x.u<1&&(!mieux||x.t<mieux.t)) mieux={...x,ligne:[P[a],P[b]]};
    }
    return mieux;
  };
  const xy=p=>p.map(r1).join(","),plan=(a,u)=>p=>(p[0]-a[0])*u[0]+(p[1]-a[1])*u[1];
  const vers=(a,b,f)=>[a[0]+f*(b[0]-a[0]),a[1]+f*(b[1]-a[1])];
  const part=v=>Math.max(0,Math.min(100,Number(v)||0))/100;
  // Ce qui, du polygone, est sous le niveau (plan : la distance le long de l'axe).
  const sous=(poly,haut,niveau)=>{
    const out=[];
    poly.forEach((a,k)=>{
      const b=poly[(k+1)%poly.length],ha=haut(a),hb=haut(b);
      if(ha<=niveau) out.push(a);
      if((ha<niveau)!==(hb<niveau)) out.push(vers(a,b,(niveau-ha)/(hb-ha)));
    });
    return out;
  };
  const liste=ecoles.map((e,i)=>{
      const [o1,o2]=paires.filter(p=>p.includes(i)).map(p=>p[0]===i?p[1]:p[0]);
      const g=o1==null||o2==null?null:croise(i,o1),d=o1==null||o2==null?null:croise(i,o2);
      // cote : le côté de la roue où est l'icône (gauche, droite ou haut/bas au milieu) ; sa bulle s'ouvre vers l'intérieur de
      // la roue, pour ne pas sortir du parchemin (Idan, 2026-12-20 : la bulle de Vie était coupée à gauche).
      // moitie : une icône du haut ouvre sa bulle vers le bas, dans la roue (vers le haut, elle passerait sous la bande).
      const [x,y]=pt(i,r+geo.icone),dx=x-cx,cote=Math.abs(dx)<geo.icone?"milieu":dx<0?"gauche":"droite",moitie=y<cy?"haut":"bas";
      const base={...e,opposees:(e.opposees||[]).join(" et "),left:r1(x/w*100),top:r1(y/h*100),axe:r1(angle(i)),cote,moitie,
        moyenne_txt:e.moyenne==null?"—":String(e.moyenne)};
      const bas=g&&d?coupe(...g.ligne,...d.ligne):null;
      if(!bas) return {...base,losange:"",jauge:""};
      const Q=bas.p,L=Math.hypot(P[i][0]-Q[0],P[i][1]-Q[1]),u=[(P[i][0]-Q[0])/L,(P[i][1]-Q[1])/L],haut=plan(Q,u);
      const losange=[Q,g.p,P[i],d.p],f=part(e.valeur);
      // La branche (Idan, 2026-12-08 : une matière par école, son image de BRANCHE.w × BRANCHE.h px, la pointe en haut) posée sur
      // le losange : sa pointe au sommet, son bas au bas ; effacée en dégradé autour de la maîtrise (fondu : du bas au sommet,
      // plein jusqu'à plein, vide à partir de vide), pour que le bout ne soit pas coupé net.
      const W=Math.hypot(g.p[0]-d.p[0],g.p[1]-d.p[1]),nrm=[-u[1],u[0]],sx=W/BRANCHE.w,sy=L/BRANCHE.h;
      const e0=[Q[0]+u[0]*L-nrm[0]*sx*BRANCHE.w/2,Q[1]+u[1]*L-nrm[1]*sx*BRANCHE.w/2];
      const r4=v=>Math.round(v*1e4)/1e4,borne=v=>r4(Math.max(0,Math.min(1,v)));
      // Repère de la moyenne des autres, limité au segment intérieur de la branche.
      const limite=part(e.moyenne)*L;
      const bord=e.moyenne==null?[]:sous(losange,haut,limite).filter(p=>Math.abs(haut(p)-limite)<1e-6);
      const repere=bord.length===2?{x1:r1(bord[0][0]),y1:r1(bord[0][1]),x2:r1(bord[1][0]),y2:r1(bord[1][1])}:null;
      return {...base,repere,losange:losange.map(xy).join(" "),jauge:f?sous(losange,haut,f*L).map(xy).join(" "):"",
        branche:`matrix(${[nrm[0]*sx,nrm[1]*sx,-u[0]*sy,-u[1]*sy,e0[0],e0[1]].map(r4).join(" ")})`,
        fondu:{x1:r1(Q[0]),y1:r1(Q[1]),x2:r1(P[i][0]),y2:r1(P[i][1]),plein:borne(f-BRANCHE.fondu),vide:borne(f+BRANCHE.fondu)},
        _coeur:[Q,g.p,d.p]};
    });
  // Le cœur (Idan, 2026-12-08 : « dans les parties vides autour du disque […] un métal clair ») : ce qui reste entre les
  // losanges et le centre, leurs bas et les coins qu'ils partagent, dans l'ordre autour du centre.
  const coins=[];
  for(const e of liste) for(const p of e._coeur||[]) if(!coins.some(c=>Math.hypot(c[0]-p[0],c[1]-p[1])<.5)) coins.push(p);
  coins.sort((a,b)=>Math.atan2(a[1]-cy,a[0]-cx)-Math.atan2(b[1]-cy,b[0]-cx));
  return {vb:`0 0 ${w} ${h}`,aucune:!ecoles.some(e=>e.connue),centre:{left:r1(cx/w*100),top:r1(cy/h*100)},
    coeur:coins.length>2?(R=>({points:coins.map(xy).join(" "),x:r1(cx-R),y:r1(cy-R),d:r1(2*R)}))(Math.max(...coins.map(c=>Math.hypot(r1(c[0])-cx,r1(c[1])-cy)))):null,
    // L'aura de l'école choisie (Idan, 2026-12-08) : du centre de l'étoile un peu au-delà des icônes (aura).
    aura:(R=>({cx,cy,r:R,x:cx-R,y:cy-R,d:2*R}))(r+geo.icone+(geo.aura||0)),
    multi_choisi:!ecoles.some(e=>e.choisie),
    liens:paires.map(([a,b])=>({x1:r1(P[a][0]),y1:r1(P[a][1]),x2:r1(P[b][0]),y2:r1(P[b][1])})),
    ecoles:liste.map(({_coeur,...e})=>e)};
}
// Le titre du grimoire d'une école (Idan, 2026-12-08 : « Une première ligne avec École de… ») : les noms de doc 12 (École
// de la Vie, du Feu, de l'Eau…).
const ECOLE_DE={"Feu":"du ","Eau":"de l’","Illusion":"de l’","Invocation":"de l’"};
const ficheEcoleDe=nom=>`École ${ECOLE_DE[nom]??"de la "}${nom}`;
// Le type d'un sort (Idan, 2026-12-08 : « type de sort : Dégâts, Soin, Invocation… » ; « je veux qu'on ait qu'une seule
// source de vérité ») : ses rôles au combat, ceux que lit l'intendant (spells.json, tags role/… ; doc 20), tous.
const TYPES_SORT={degats:"Dégâts",soin:"Soin",soutien:"Soutien",protection:"Protection",entrave:"Entrave",
  "controle-du-terrain":"Contrôle du terrain",commandement:"Commandement",eclaireur:"Éclaireur",invocation:"Invocation"};
function ficheTypesSort(row){
  const roles=(Array.isArray(row?.tags)?row.tags:[]).map(t=>String(t).split("/")).filter(p=>p[0]==="role"&&p.length===2);
  return [...new Set(roles.map(p=>TYPES_SORT[p[1]]).filter(Boolean))];
}
// ---- Discuter (Idan, 2026-12-06) ----
// L'historique (« l'onglet discuter doit garder l'historique des discussions ») : ses répliques et les nôtres, jour après jour,
// gardées sur le mercenaire (talkLog : {day,who,text,kind}), les plus anciennes oubliées au-delà de DISCUSSION_MAX.
const DISCUSSION_MAX=200;
function ficheDiscussionAjoute(log,lignes,day){
  return [...(Array.isArray(log)?log:[]),...lignes.map(l=>({day,...l}))].slice(-DISCUSSION_MAX);
}
// Son bonjour, une fois par jour.
function ficheDiscussionBonjour(log,day){ return !(Array.isArray(log)?log:[]).some(l=>l.day===day&&l.kind==="bonjour"); }
// Les répliques à afficher, un repère à chaque nouveau jour (« Jour 12 · 3 Brumecendre ») ; dateDe(jour) : la date.
function ficheDiscussionLignes(log,dateDe=()=>""){
  const out=[];
  let jour=null;
  for(const l of Array.isArray(log)?log:[]){
    if(l.day!==jour){
      jour=l.day;
      const d=dateDe(l.day);
      out.push({who:"note",text:`Jour ${Number(l.day).toLocaleString("fr-FR")}${d?" · "+d:""}`});
    }
    // name, face : un autre que lui qui parle (Cruxor, l'ancien intendant, à sa retraite).
    out.push({who:l.who,text:l.text,...(l.name?{name:l.name}:{}),...(l.face?{face:l.face}:{})});
  }
  return out;
}
// Le menu (Idan, 2026-12-06 : « Pas de bouton grisé ici. Simplement les options ») : les actions possibles aujourd'hui
// (actions [{cle,libelle,ok}] : celles qui ne le sont pas disparaissent), puis Partir. Une discussion qui l'attend ne passe
// pas par ce menu : sa scène s'ouvre directement (full-sheet-ui.js, ficheDiscuter).
function ficheMenuDiscussion({actions=[],partir="Partir"}={}){
  return [...actions.filter(a=>a.ok!==false).map(a=>({cle:a.cle,libelle:a.libelle})),{cle:"partir",libelle:partir}];
}
// Les textes d'un rendu (ses libellés, qui peuvent citer la vue : « {{prenom}} n'est pas au camp. ») : rendre(modèle, vue).
function ficheTextes(textes,vue,rendre){
  const t={};
  for(const [k,val] of Object.entries(textes||{})){
    try{ t[k]=rendre(String(val),vue); }catch{ t[k]=String(val); }
  }
  return t;
}

// L'onglet Évolution (Idan, 2026-12-09 : « D'un côté un encart avec la stat qui a évolué sur la période choisie. De l'autre
// côté un graph avec l'évolution sur la période. Dans le graph, on peut mettre l'évolution de la compagnie ») : la courbe
// d'une valeur dans un cadre de w × h. lui, autres : [{day, value}] (autres : la moyenne des autres membres, value null
// là où personne ne compte). Une échelle ronde (au moins 4 points de haut), de 3 à 6 graduations ; le tracé, l'aire sous
// sa courbe, son dernier point.
const COURBE_PAS=[1,2,5,10,20,25,50,100,200,250,500,1000,2000,2500,5000,10000,20000,25000,50000,100000,200000,250000,500000,1000000];
function ficheCourbe(lui,autres=[],{w=600,h=300}={}){
  const pts=(lui||[]).filter(p=>Number.isFinite(Number(p?.value)));
  if(!pts.length) return null;
  const leurs=(autres||[]).filter(p=>p&&p.value!=null&&Number.isFinite(Number(p.value)));
  const valeurs=[...pts,...leurs].map(p=>Number(p.value));
  let bas=Math.min(...valeurs),haut=Math.max(...valeurs);
  if(haut-bas<4){ const milieu=(haut+bas)/2; bas=milieu-2; haut=milieu+2; }
  const pas=COURBE_PAS.find(x=>Math.ceil(haut/x)-Math.floor(bas/x)<=5)||COURBE_PAS.at(-1);
  bas=Math.floor(bas/pas)*pas; haut=Math.ceil(haut/pas)*pas;
  if(bas<0&&Math.min(...valeurs)>=0) bas=0;
  const debut=pts[0].day,fin=pts.at(-1).day,duree=Math.max(1,fin-debut);
  const r=x=>Math.round(x*10)/10;
  const X=day=>r((day-debut)/duree*w),Y=v=>r(h-(v-bas)/(haut-bas)*h);
  const trace=l=>l.map((p,i)=>`${i?"L":"M"}${X(p.day)} ${Y(Number(p.value))}`).join(" ");
  const parJour=new Map(leurs.map(p=>[p.day,p.value]));
  const releves=pts.map(p=>{
    const moyenne=parJour.get(p.day);
    return {day:p.day,x:X(p.day),y:Y(p.value),value:p.value,moyenne,yAutres:moyenne==null?null:Y(moyenne)};
  });
  const zero=Y(Math.max(bas,Math.min(haut,0)));
  const dernier=pts.at(-1);
  return {
    w,h,releves,lui:trace(pts),aire:`${trace(pts)} L${X(fin)} ${zero} L${X(debut)} ${zero} Z`,
    autres:releves.map((p,i)=>p.yAutres==null?"":`${releves[i-1]?.yAutres==null?"M":"L"}${p.x} ${p.yAutres}`).filter(Boolean).join(" "),
    finAutres:leurs.length?{x:X(leurs.at(-1).day),y:Y(leurs.at(-1).value)}:null,
    point:{x:X(dernier.day),y:Y(Number(dernier.value))},
    graduations:Array.from({length:Math.round((haut-bas)/pas)+1},(_,i)=>{const v=bas+i*pas;return {y:Y(v),valeur:v};}),
    debut,fin
  };
}

// Le camembert de l'onglet Contrat (Idan, 2026-12-10 : « On fait un camembert avec Garde du corps / Maison des plaisirs /
// Missions ») : parts [{cle, valeur}] → {total, parts:[{cle, valeur, pct, d}]} ; d : le tracé SVG de la part dans un cercle de
// rayon r centré en (r, r), depuis midi dans le sens des aiguilles ; une part seule : le cercle entier (plein). null sans rien.
function ficheCamembert(parts,{r=100}={}){
  const vals=(parts||[]).map(p=>({...p,valeur:Math.max(0,Number(p.valeur)||0)})).filter(p=>p.valeur>0);
  const total=vals.reduce((a,p)=>a+p.valeur,0);
  if(!total) return null;
  const k=x=>Math.round(x*10)/10;
  const point=a=>`${k(r+r*Math.sin(a))} ${k(r-r*Math.cos(a))}`;
  let angle=0;
  // de, a : ses bornes en % du tour (pour un dégradé conique) ; etiquette : où écrire sa part, au milieu de son arc, aux
  // trois cinquièmes du rayon, en % du carré.
  return {total,parts:vals.map(p=>{
    const part=p.valeur/total,from=angle,to=angle+part*2*Math.PI;
    angle=to;
    const plein=vals.length===1,mid=(from+to)/2,pc=a=>Math.round(a/(2*Math.PI)*1000)/10;
    return {...p,pct:Math.round(part*100),plein,de:pc(from),a:pc(to),
      etiquette:plein?{x:50,y:50}:{x:Math.round((50+30*Math.sin(mid))*10)/10,y:Math.round((50-30*Math.cos(mid))*10)/10},
      d:plein?"":`M${r} ${r} L${point(from)} A${r} ${r} 0 ${part>0.5?1:0} 1 ${point(to)} Z`};
  })};
}

// L'onglet Équipement (Idan, 2026-12-21 ; doc 05, « L'onglet Équipement ») : les lignes de la comparaison
// (game-core/equipment-compare.js) à l'écran. Plus haut est toujours mieux : l'écart avec ce qu'il porte, en vert s'il
// monte, en rouge s'il baisse. Les mots : character-sheet-copy.json, equipement.
const ficheEquipRemplir=(modele,vars)=>String(modele||"").replace(/\{(\w+)\}/g,(m,k)=>vars[k]??"");
const ficheEquipNombre=n=>n<0?"−"+Math.abs(n):String(n);
function ficheEquipValeur(l,v,mots={}){
  if(v==null) return mots.rien||"–";
  if(l.forme==="plage") return ficheEquipRemplir(mots.plage,{a:v[0],b:v[1]});
  if(l.forme==="portee") return v[1]<=1?mots.contact:v[0]===v[1]?ficheEquipRemplir(mots.cases,{n:v[1]}):ficheEquipRemplir(mots.plage_cases,{a:v[0],b:v[1]});
  if(l.forme==="prise") return mots.prises?.[v]||String(v);
  if(l.forme==="pourcent") return `${l.signe||""}${String(v).replace(".",",")} %`;
  if(l.forme==="oui") return v?mots.oui:mots.rien||"–";
  return ficheEquipNombre(v);
}
// L'écart, au dixième (une charge de 0,8 % à 2 % : « +1,2 »).
function ficheEquipEcart(a,b){
  if(typeof a!=="number"||typeof b!=="number") return null;
  const d=Math.round(Math.abs(b-a)*10)/10;
  return d?{texte:(b>a?"+":"−")+String(d).replace(".",","),plus:b>a,moins:b<a}:null;
}
const ficheEquipNom=(l,mots)=>l.cle==="aura"?ficheEquipRemplir(mots.aura,{nom:l.nom}):l.nom;
// Une comparaison : ses groupes, chaque ligne avec ce qu'il porte et les objets essayés (types : sous les dégâts).
function ficheComparaison(r,mots={}){
  return {groupes:(r?.groupes||[]).map(g=>({nom:mots.groupes?.[g.groupe]||g.groupe,lignes:g.lignes.map(l=>({
    nom:ficheEquipNom(l,mots),
    porte:{texte:ficheEquipValeur(l,l.porte,mots),petit:(l.types||[]).join(" ou ")},
    valeurs:l.valeurs.map((v,i)=>({texte:ficheEquipValeur(l,v,mots),petit:(l.types_essais?.[i]||[]).join(" ou "),ecart:ficheEquipEcart(l.porte,v)}))
  }))}))};
}
// Le bilan de ce qu'il porte : un set par colonne (son arme ; précision, critique, dégâts, portée), puis résistances (la
// protection de l'armure comprise ; Idan, 2026-12-24 : « On fusionne ») et handicap, avec ce que l'équipement y ajoute
// ou retire. noms : les noms des lignes de dégâts (game-core/equipment-compare.js, NOMS).
const ficheEquipPourcent=n=>String(n).replace(".",",")+" %";
// Le critique d'un set : la meilleure chance ; si elle change selon le type (le perforant au contact compte la
// Dextérité), le type devant, en italique, et toutes au survol.
function ficheCritique(s){
  const liste=s.critiques||[],varie=new Set(liste.map(x=>x.chance)).size>1;
  const meilleur=varie?liste.reduce((a,x)=>x.chance>a.chance?x:a,liste[0]):null;
  return {texte:ficheEquipPourcent(s.critique),petit:"",type:meilleur?meilleur.type:"",
    survol:varie?liste.map(x=>x.type.replace(/^./,c=>c.toUpperCase())+" : "+ficheEquipPourcent(x.chance)).join("\n"):""};
}
function ficheBilan(b,mots={},noms={}){
  const sets=b?.sets||[],portee={forme:"portee"},plage={forme:"plage"};
  const rang=(cle,texte,petit=()=>"")=>({degats:cle==="degats",nom:noms[cle]||cle,
    valeurs:sets.map(s=>({texte:texte(s),petit:petit(s),survol:"",type:""}))});
  const ligne=l=>({nom:l.nom,texte:ficheEquipNombre(l.valeur),ecart:l.base==null||l.cle==="Magie"?null:ficheEquipEcart(l.base,l.valeur)});
  const titres=mots.groupes||{},resistances=(b?.resistances||[]).map(ligne),handicap=(b?.handicap||[]).map(ligne);
  return {titres,embleme:ficheEmbleme({style:"bouclier"}).src,
    sets:sets.map(s=>({titre:ficheEquipRemplir(mots.set,{n:s.set}),arme:s.nom,
      degats:ficheEquipValeur(plage,s.degats,mots),nature:s.types.join(" ou ")})),
    // Plus de Puissance ni de Pénétration d'armure (Idan, 2026-12-24 : on touche, puis on fait des dégâts ; l'arme garde
    // ses types de dégâts, en petit sous les dégâts).
    lignes_sets:[rang("precision",s=>ficheEquipNombre(s.precision)),
      {degats:false,nom:noms.critique||"critique",valeurs:sets.map(ficheCritique)},
      rang("degats",s=>ficheEquipValeur(plage,s.degats,mots),s=>s.types.join(" ou ")),
      rang("portee",s=>ficheEquipValeur(portee,s.portee,mots))],
    resistances,handicap,colonnes:[{titre:titres.resistances,lignes:resistances},{titre:titres.handicap,lignes:handicap}]};
}

const FICHE_VIEW={ficheGeometrie,ficheEchelle,ficheBlocsVisibles,magieDe,MAGIE_BAS,MAGIE_PLEIN,lignesTag,plaquesDe,TAG_POLICE,TAG_LIGNE,
  pictosDe,enBrefDe,cadreTier,PERIODES,ficheDe,ficheAuCamp,ficheVue,ficheTextes,ficheSlug,ficheMediane,ficheComparer,ficheEntrave,ENTRAVE_ECHELLE,ROUE,ROUE_RANGS,ROUE_CAMP,ROUE_COMPETENCES,ficheAtelier,ficheRoue,ficheEmbleme,ficheListeLignes,ficheAxeNom,ROUE_ECOLES,BRANCHE,ficheEcoles,ficheEcoleDe,TYPES_SORT,ficheTypesSort,ficheCourbe,ficheCamembert,ficheEquipValeur,ficheEquipEcart,ficheComparaison,ficheBilan,
  DISCUSSION_MAX,ficheDiscussionAjoute,ficheDiscussionBonjour,ficheDiscussionLignes,ficheMenuDiscussion};
if(typeof module!=="undefined"&&module.exports) module.exports=FICHE_VIEW;
