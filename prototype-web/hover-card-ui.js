"use strict";

// La fiche au survol d'un mercenaire (Idan, 2026-11-15 : « Au survol, on doit voir rapidement s'il convient ou non pour
// la mission »). Le contenu, d'Idan : l'avatar en pied ; le prénom et le nom ; le titre ; la réputation ; l'affinité ; la
// prime de mission ; les pictos du peuple, de la culture et de l'ascendance ; les tags (« seulement le plus précis »,
// celui de la mission d'abord) ; le set 1 et le set 2 (les deux mains : « deux épées, c'est pas épée et bouclier » ; le nom
// de chaque arme, Idan, 2026-11-16 : « épée longue et écu », « Arc ») ; l'armure (« Armure de cuir ») ; les écoles où il a au moins un sort (« juste un picto, celui qu'on a sur
// la fiche complète ») ; sa monture (« Ah oui »). La forme : le cadre de SA culture (« un joueur jusqu'à présent n'en
// voit qu'un, celui de son capitaine, alors qu'on en a 32 de magnifiques ») : sa barre en haut (son nom dans la bande)
// et en bas, son anneau au milieu de la barre du bas (le picto de sa culture dedans), la bande de la barre sur les côtés.

// La phrase d'origine, sous les pictos (Idan, 2026-11-15) : le peuple et la culture en une fois, sans répéter le peuple
// (« Nains / Nains des montagnes devient Nains des montagnes ! » ; « Humain des cités libres », « Humain des montagnes du
// Nord », « Gobelin des caravanes de ferrailleurs »), puis l'ascendance (« au sang de »). Au singulier et au masculin pour
// tous (Idan, 2026-11-15 : « c'est un titre… Humain (pour un homme et une femme) »). Le pluriel de chaque peuple, celui
// des noms de culture.
const ORIGIN_PLURALS={"Humain":"Humains","Nain":"Nains","Elfe":"Elfes","Gnome":"Gnomes","Halfling":"Halflings","Ogre":"Ogres",
  "Orc":"Orcs","Gobelin":"Gobelins","Reptilien":"Reptiliens","Homme-bête":"Hommes-bêtes"};
// Les cultures qui ne commencent ni par leur peuple ni ne se disent « des … ».
const ORIGIN_CULTURE_WORDS={"Explorateurs":"explorateur","Empire de la nuit blanche":"de l'empire de la nuit blanche"};
function originPhrase({people="",culture="",ascendance=""}={}){
  const lower=text=>text?text[0].toLocaleLowerCase("fr")+text.slice(1):"";
  const plural=ORIGIN_PLURALS[people]||people+"s";
  let phrase=people;
  if(culture&&culture.startsWith(plural+" ")){
    // « Nains des montagnes » → « Nain des montagnes » ; « Elfes noirs » → « Elfe noir ».
    const rest=culture.slice(plural.length+1);
    phrase+=" "+(/^(des|du|de) /.test(rest)?rest:rest.split(" ").map(word=>word.replace(/s$/,"")).join(" "));
  }else if(ORIGIN_CULTURE_WORDS[culture]) phrase+=" "+ORIGIN_CULTURE_WORDS[culture];
  else if(culture) phrase+=" des "+lower(culture);
  return (ascendance?`${phrase} au ${lower(ascendance)}`:phrase).trim();
}

// Les plaques des tags (Idan, 2026-11-29 : « on en met le plus possible et si on n'a pas le choix, on ajoute » la plaque
// des autres) : au plus 8, deux rangées de quatre au plus, chaque rangée centrée ; jusqu'à 4, une seule rangée ; au-delà,
// deux rangées les plus égales possible, la plus longue en haut (5 : 3 et 2 en quinconce ; 7 : 4 et 3). À partir de 9, les
// 7 premiers et une plaque « +N autres points forts », en dernier recours. col : la colonne où commence la plaque, sur une
// grille de 8 (chaque plaque en prend 2). Logique pure (tests, portage).
const HOVER_TAG_MAX=8,HOVER_TAG_ROW=4;
function hoverTagPlates(tags,max=HOVER_TAG_MAX){
  const extra=tags.length>max?tags.length-(max-1):0;
  // La plaque des autres garde les tags qu'elle cache : leurs noms (hidden) et les tags eux-mêmes (cache), qu'elle montre au
  // survol (Idan, 2026-11-29).
  const plates=extra?[...tags.slice(0,max-1),{name:`+${extra} autres points forts`,type:"autre",more:true,hidden:tags.slice(max-1).map(tag=>tag.name),cache:tags.slice(max-1)}]:tags.slice(0,max);
  const first=plates.length<=HOVER_TAG_ROW?plates.length:Math.ceil(plates.length/2);
  return plates.map((plate,i)=>{
    const row=i<first?0:1,inRow=row?plates.length-first:first,pos=row?i-first:i;
    return {...plate,col:1+(HOVER_TAG_ROW-inRow)+2*pos};
  });
}
// Deux tags au même nom (« De zone » en Dégâts et en Soin ; « Brûlant » en Dégâts et en Dégâts élémentaires) : chacun
// prend le nom de son parent devant (Idan, 2026-11-16 : « oui » à « Dégâts de zone », « Soin de zone »), l'adjectif
// accordé au pluriel après un parent au pluriel (« Dégâts brûlants »).
function hoverTagFullName(parent,name){
  const low=name?name[0].toLocaleLowerCase("fr")+name.slice(1):"";
  const plural=/s$/.test(parent)&&!/\s/.test(low)&&!/[sx]$/.test(low)&&!/^(de|du|des|d’|d')/.test(low);
  return `${parent} ${low}${plural?"s":""}`;
}
// Ce que la fiche montre, sans HTML (tests, portage).
function mercenaryHoverData(c){
  const reference=game.referenceData||{};
  // Les tags (Idan, 2026-11-22 ; doc 20 §12 : « sur la fiche au survol, ça remplace les tags actuels ») : ceux de l'atelier
  // des tags, calculés sur ce que l'intendant voit de lui (mercenaryTagList, ui.js), dans la couleur de leur type (Idan,
  // 2026-11-29 : magie, cac, tir, soin, autre ; data/reference/tag-types.json) ; déjà les plus précis (le plus bas de chaque
  // branche).
  const tags=(typeof mercenaryTagList==="function"?mercenaryTagList(c):[]).map(t=>({id:t.id,name:t.name,parent:t.parent,type:t.type||"autre"}));
  for(const tag of tags){
    if(tags.filter(other=>other.name===tag.name).length>1&&tag.parent) tag.fullName=hoverTagFullName(tag.parent,tag.name);
  }
  for(const tag of tags){ if(tag.fullName){ tag.name=tag.fullName; delete tag.fullName; } delete tag.parent; }
  // Les objets portés.
  const slots=c.equipment?.slots||{},items=c.items||[];
  const itemIn=slot=>slots[slot]==null?null:items.find(item=>String(item.id)===String(slots[slot]))||null;
  // Le nom de base de l'objet (« Épée longue », « Écu », « Armure de cuir » ; pas son titre selon le tier), d'un coup d'œil.
  const handLabel=item=>item?(item.name||item.category||""):"";
  const set=n=>{
    const main=itemIn(`weapon_set_${n}_main`),off=itemIn(`weapon_set_${n}_off`);
    return [main,off&&off!==main?off:null].filter(Boolean);
  };
  // La sorte d'arme d'un set (true : de tir, false : de corps à corps, null : vide), d'après son arme principale : le set 1
  // porte l'arme principale du mercenaire, de corps à corps ou de tir, le set 2 l'autre sorte (doc 05, arme secondaire).
  const setRanged=n=>{
    const item=itemIn(`weapon_set_${n}_main`)||itemIn(`weapon_set_${n}_off`);
    return item?item.combatFamily==="ranged":null;
  };
  const armor=itemIn("armor"),hands=[set(1),set(2)];
  const ARMOR={"Lourde":"Armure lourde","Intermédiaire":"Armure intermédiaire","Légère":"Armure légère","Vêtement":"Vêtement"};
  // Les écoles où il a au moins un sort.
  const spellRows=reference.spells?.rows||[];
  const schools=[...new Set((c.spells||[]).map(spell=>spellRows.find(row=>row.code===spell.code||row.nom===(spell.name||spell.nom))?.ecole||spell.school).filter(Boolean))];
  // Sa monture : celle qu'il a équipée.
  const mountItem=itemIn("mount");
  const mountKind=mountItem?.mountCode?(reference.mounts?.rows||[]).find(row=>row.code===mountItem.mountCode)?.nom:"";
  // Le titre, comme la fiche complète (ui.js, characterTitle) : son seul tag s'il n'en a qu'un, sinon le titre calculé, au
  // masculin pour tous.
  const title=typeof characterTitle==="function"?characterTitle(c)?.name||"":"";
  const affinity=typeof captainAffinity==="function"?captainAffinity(c):null;
  return {
    name:c.name,title,
    people:c.people||"",culture:c.culture||"",ascendance:c.ascendance||"",
    origin:originPhrase({people:c.people||"",culture:c.culture||"",ascendance:c.ascendance||""}),
    bonus:Number(c.contract?.missionBonus??(typeof tavernRules==="function"?tavernRules().missionBonusDemand(c):0))||0,
    affinity:affinity?affinityPresentation(affinity.total,c):null,
    sets:hands.map(items=>items.map(handLabel).filter(Boolean)),loadout:[...hands,armor?[armor]:[]],mountItem,
    setRanged:[setRanged(1),setRanged(2)],
    armor:armor?(armor.name||ARMOR[armor.category]||armor.category):"",
    schools,
    // Son nom (celui qu'on lui a donné, stables.js), son espèce (mounts.json), son code (pour son portrait).
    mount:mountItem?(()=>{
      const name=mountItem.petName||mountItem.name||mountKind,kind=mountKind||mountItem.name||"";
      return {name,kind:kind&&kind!==name?kind:"",code:mountItem.mountCode||""};
    })():null,
    tags
  };
}

// La texture de sa culture (hud-bars.js) pour le fond du cartouche du nom (Idan, 2026-11-15 : « la texture de la culture
// uniquement… notre PNG centre de culture mais on coupe en haut et en bas ») : la pièce du milieu de sa barre, réduite à sa
// bande (de bandTop à bandBottom), rognée encore de 8 % en haut et en bas : chez certaines cultures (chaînes des Orcs noirs,
// cordes des Tribus de la jungle…) la bande mesurée garde un liseré du cadre. Des rapports sans unité, que le CSS multiplie
// par la hauteur du cartouche.
const HOVER_TEXTURE_INSET=.08;
// L'ornement du titre, un par culture (Idan, 2026-11-15 : « je voudrais qu'on les fasse court, mais 1 par culture en
// monochrome… plus fin et plus petit »), revus culture par culture avec lui : un motif pris dans ses planches d'ornements
// (Ornements.zip) ou une forme simple dessinée, avec ou sans filet effilé, comme chez Chatty. Les SVG :
// assets/fiche/ornements/<motif>.svg (scripts/build-title-ornaments.py).
const HOVER_TITLE_ORNAMENTS={
  "tribus-nordiques":"corbeau","clans-des-grandes-steppes":"corne","tribus-des-forets-anciennes":"totem",
  "ogres-des-cites-humaines":"chope","ogres-des-montagnes":"ours","ogres-des-steppes":"crane-pique",
  "orcs-noirs":"poing","orcs-des-villes":"fleuron-chaine","orcs-des-steppes":"patte",
  "gobelins-des-cavernes":"champignon","gobelins-des-villes":"dague","caravanes-de-ferrailleurs":"cadenas",
  "nains-des-montagnes":"marteau","nains-du-chaos":"crane-flamme","nains-esclaves":"chaine",
  "gnomes-des-forets":"gland","gnomes-des-cavernes":"bougie","gnomes-des-villes":"cle-ailee",
  "halflings-des-cites-humaines":"couronne-croix","halflings-des-villages-isoles":"epi","explorateurs":"tentacule-sabre",
  "elfes-noirs":"pointe-epines","elfes-des-grandes-cites":"rinceau","elfes-sylvains":"branche",
  "cites-libres":"lys","empire-de-la-nuit-blanche":"flocon","tribus-de-la-jungle":"fleur",
  "terres-des-deux-fleuves":"croissant-haut","royaumes-du-soleil-levant":"dragon",
  "reptiliens-des-villes":"oeil","reptiliens-des-marecages":"crapaud","reptiliens-des-cites-temples":"triangle"
};
// Les neuf bandeaux validés ont un relief neutre (gris moyen 128 pour le mode
// lumière douce). La couleur reste celle de culture-colors, commune aux trois fiches.
const FICHE_CUIRS_NEUTRES=new Set([
  "cites-libres",
  "elfes-des-grandes-cites",
  "elfes-noirs",
  "elfes-sylvains",
  "empire-de-la-nuit-blanche",
  "nains-des-montagnes",
  "nains-du-chaos",
  "nains-esclaves",
  "royaumes-du-soleil-levant"
]);
function ficheCuirNeutre(culture){
  const row=game.referenceData?.cultureColors?.rows?.find(r=>r.nom===culture);
  if(!FICHE_CUIRS_NEUTRES.has(row?.cle)||!/^#[0-9a-f]{6}$/i.test(row.couleur)) return null;
  return {color:row.couleur,texture:'url("assets/fiche/cuirs/'+row.cle+'.webp")'};
}

function hoverCultureFrame(culture){
  const all=typeof HUD_BARS!=="undefined"?HUD_BARS:{};
  const key=Object.keys(all).find(k=>all[k].culture===culture)||"cites-libres";
  const bar=all[key],inset=(bar.bandBottom-bar.bandTop)*HOVER_TEXTURE_INSET;
  const top=bar.bandTop+inset,band=bar.bandBottom-bar.bandTop-2*inset;
  const ornament=HOVER_TITLE_ORNAMENTS[key]||"lys";
  // Sa couleur (data/reference/culture-colors.json), pour le cuir des fiches.
  const ref=typeof game!=="undefined"?game.referenceData||{}:{};
  const color=(ref.cultureColors?.rows||[]).find(row=>row.nom===culture)?.couleur;
  // Son kit graphique, s'il en a un (data/reference/culture-kits.json) : le cuir du cartouche (sa teinte, assombri) et
  // l'ornement du titre (la silhouette du kit, s'il en a une) à la taille choisie par Idan ; le cadre lui-même est posé
  // par hoverKitFrame.
  const kit=(ref.cultureKits?.rows||[]).find(row=>row.culture===culture)||null;
  const texture=kit?[`--hc-texture:url("${kit.dossier}/${kit.geometrie.texture}")`,`--hc-kit-grain:${256*kit.fiche.cuir.grain/100}px`,
      `--hc-kit-voile:${kit.geometrie.voile}`,`--hc-kit-sombre:${kit.fiche.cuir.sombre/100}`,...hoverKitTitleVars(kit)]
    :[`--hc-texture:url("assets/hud/barres/${key}/center.webp")`,`--hc-tex-w:${(bar.center/band).toFixed(4)}`,
      `--hc-tex-h:${(bar.h/band).toFixed(4)}`,`--hc-tex-y:${(top/band).toFixed(4)}`];
  const titre=kit?.geometrie.ornementTitre.f?`${kit.dossier}/${kit.geometrie.ornementTitre.f}`:`assets/fiche/ornements/${ornament}.svg`;
  // Ses fiches de l'Atelier des cultures, s'il les a déposées (culture-media.js : Fiche_survol.png, Fiche_popup.png) : le
  // cadre entier de la fiche au survol et du pop-up, à la place du cadre du kit (hoverAtelierFrame).
  const media=kind=>typeof cultureMediaUrl==="function"?cultureMediaUrl(culture,kind):null;
  const cadre={survol:media("ficheSurvol"),popup:media("fichePopup")};
  const cuir=typeof game!=="undefined"&&ficheCuirNeutre(culture);
  if(cuir) texture.push("--hc-relief:"+cuir.texture);
  return {key,ornament,color,kit,cadre,cuir,
    vars:[...texture,`--hc-orn:url("${titre}")`,...(color?[`--hc-culture:${color}`]:[])].join(";")};
}

// ---- Les kits graphiques par culture (Chatty, Idan) : le cadre de la fiche ----
// Positions en pixels de la carte (860 × 565, styles.css), relevées sur ses zones : séparation portrait / texte (entre
// le portrait, 1,2 % + 34 %, et la page, 36,2 %), bas du cartouche (entre 15,85 % et la page, 17,25 %), milieux du
// portrait, de la page et de la carte (cx : le « centre » des ornements posés) ; la hauteur du cartouche (14,35 %).
const HOVER_CARD={w:860,h:565,sepX:307,sepNomY:93.5,pageCx:580.5,portraitCx:156.5,cx:430,cartH:81.08};
// Les coins : côté extérieur (x, y) ; transformations (pièces dessinées pour le coin haut gauche ; le coin du cadre se
// retourne autour de son angle extérieur, les ornements autour de leur milieu) et où elles envoient un point.
const HOVER_KIT_ANGLES={
  hg:{sx:-1,sy:-1,miroir:["none",(x,y)=>[x,y]],rotation:["none",(x,y)=>[x,y]]},
  hd:{sx:1,sy:-1,miroir:["scaleX(-1)",(x,y)=>[-x,y]],rotation:["rotate(90deg)",(x,y)=>[-y,x]]},
  bd:{sx:1,sy:1,miroir:["scale(-1,-1)",(x,y)=>[-x,-y]],rotation:["rotate(180deg)",(x,y)=>[-x,-y]]},
  bg:{sx:-1,sy:1,miroir:["scaleY(-1)",(x,y)=>[x,-y]],rotation:["rotate(270deg)",(x,y)=>[y,-x]]}};
const hcPx=n=>`${+(+n).toFixed(2)}px`;
// Un ornement de coin dont l'image a grandi après coup (data/reference/culture-kits.json, geometrie.ornementsCoinDebord :
// la part de sa largeur ajoutée en haut, au-delà de l'ancien bord) : ce morceau déborde du coin, et la pièce reste où
// Idan l'a réglée. Le décalage suit le sens de la pièce (miroir ou rotation). t : la taille de l'ornement à l'écran.
function hoverKitOrnamentShift(G,o,A,t){
  const debord=Number(G.ornementsCoinDebord?.[o.modele])||0;
  return debord?A[o.sens][1](0,-debord*t):[0,0];
}
// Une pièce à sa place exacte : le navigateur arrondit au pixel la place d'un élément (left, top), pas une translation ;
// la partie entière en left / top, le reste en translation (sinon les raccords se décalent d'un demi-pixel).
const hcPose=(x,y)=>{const ix=Math.floor(x+1e-6),iy=Math.floor(y+1e-6);return `left:${ix}px;top:${iy}px;translate:${hcPx(x-ix)} ${hcPx(y-iy)}`;};
// L'ornement du titre à la hauteur choisie (pixels de la carte). Une silhouette du kit (image) : le motif remplit sa
// boîte. Sinon un ornement de la charte (SVG) : sa boîte commune 104 × 24, la pointe côté titre ; la partie vide de la
// boîte (vers l'extérieur) est rattrapée par une marge négative. L'écart s'ajoute côté titre.
function hoverKitTitleVars(kit){
  const t=kit.fiche.titre,O=kit.geometrie.ornementTitre,h=t.hauteur,k=v=>`calc(var(--hc-cart-h) * ${(v/HOVER_CARD.cartH).toFixed(4)})`;
  const boite=O.f?h*O.w/O.h:h*104/24,motif=O.f?boite:h*O.largeur/24;
  return [`--hc-orn-w:${k(boite)}`,`--hc-orn-h:${k(h)}`,`--hc-orn-vide:${k(boite-motif)}`,`--hc-orn-ecart:${k(t.ecart)}`];
}
// Une bande droite de (a) à (b) le long d'un axe, d'épaisseur ep, posée par son bord extérieur (bord : le haut d'une bande
// horizontale, la gauche d'une verticale ; retournée, le bas ou la droite, et elle se retourne autour de ce bord, pour que
// son liseré extérieur reste dehors). pa et pb : où tombe, depuis chaque bout, la première limite de cellule ; entre
// elles, un nombre entier de cellules, donc un pas régulier.
function hoverKitStrap(dir,C,axe,a,b,bord,ep,pa=0,pb=0,retourne=false){
  const s=ep/C.coeur,lg=b-a;if(lg<=1)return "";
  const pas=C.pas*s,dedans=Math.max(pas,lg-pa-pb),cell=dedans/Math.max(1,Math.round(dedans/pas));
  return axe==="x"
    ?`<i style="${hcPose(a,bord)};width:${hcPx(lg)};height:${hcPx(ep)};background:url('${dir}/${C.f}') ${hcPx(pa)} 0/${hcPx(cell)} ${hcPx(ep)} repeat-x${retourne?";transform-origin:0 0;transform:scaleY(-1)":""}"></i>`
    :`<i style="${hcPose(bord,a)};width:${hcPx(ep)};height:${hcPx(lg)};background:url('${dir}/${C.f}') 0 ${hcPx(pa)}/${hcPx(ep)} ${hcPx(cell)} repeat-y${retourne?";transform-origin:0 0;transform:scaleX(-1)":""}"></i>`;
}
// Le coin d'un angle, posé par son angle extérieur sur le bord du cadre (en largeur à l'échelle de la bande de gauche, en
// hauteur à celle du haut) : l'image (bras coupés où la bordure prend le relais), le bout de chaque bras et où la bordure
// qui le prolonge place sa première limite de cellule, pour que le clou suivant tombe un pas après le dernier du coin.
function hoverKitCorner(kit,a,bords,e,eV){
  const G=kit.geometrie.cadre.coin,c=kit.fiche.coins[a],A=HOVER_KIT_ANGLES[a],sx=eV/G.coeurV,sy=e/G.coeur,n=G.n,[tr,f]=A[c.sens];
  const left=(A.sx<0?bords.x0:bords.x1)+c.dx,top=(A.sy<0?bords.y0:bords.y1)+c.dy;
  const phase=(clou,coupe,pas,k)=>((clou+pas/2-coupe)%pas+pas)%pas*k;
  const bras=[{p:f(G.coupeX*sx,0),d:phase(G.clouX,G.coupeX,G.pasX,sx)},{p:f(0,G.coupeY*sy),d:phase(G.clouY,G.coupeY,G.pasV,sy)}]
    .map(b=>({x:left+b.p[0],y:top+b.p[1],d:b.d}));
  const hor=bras.find(b=>Math.abs(b.y-top)<.01)||bras[0],ver=bras.find(b=>b!==hor);
  return {html:`<i style="${hcPose(left,top)};width:${hcPx(n*sx)};height:${hcPx(n*sy)};background:url('${kit.dossier}/${G.f}') 0 0/${hcPx(n*sx)} ${hcPx(n*sy)} no-repeat;clip-path:inset(0 ${hcPx((n-G.coupeX)*sx)} ${hcPx((n-G.coupeY)*sy)} 0);transform-origin:0 0;transform:${tr}"></i>`,
    finX:hor.x,phaseX:hor.d,finY:ver.y,phaseY:ver.d};
}
// Une jonction en T (Idan, 2026-11-18 : « Il y a justement des jonctions en T ») : la pièce du cadre où le liseré de la
// bande tourne dans la barre, posée par-dessus. A : le bord extérieur de la bande (ou de la barre) rejointe, au milieu de
// la tige ; d : vers l'intérieur ; a : le long de la bande ; barre et tige : les épaisseurs à rejoindre ; o : décalage.
function hoverKitJunction(kit,A,d,a,barre,tige,o){
  const J=kit.geometrie.cadre.jonction,kx=tige/J.tige,ky=barre/J.barre,w=J.w*kx,h=J.h*ky;
  const ox=A[0]+o.dx-J.cx*kx*a[0]+J.y0*ky*d[0],oy=A[1]+o.dy-J.cx*kx*a[1]+J.y0*ky*d[1];
  return `<i style="${hcPose(ox,oy)};width:${hcPx(w)};height:${hcPx(h)};background:url('${kit.dossier}/${J.f}') 0 0/${hcPx(w)} ${hcPx(h)} no-repeat;transform-origin:0 0;transform:matrix(${a[0]},${a[1]},${d[0]},${d[1]},0,0)"></i>`;
}
// Le cadre : d'abord le cadre de base (la bande sous le nom, la barre du milieu, la bordure entre les bouts des bras des
// coins, les jonctions en T, les coins), puis les ornements (allongé, de coin, suspendu, posé). size : la carte (la fiche au
// survol, ou une autre carte, comme le pop-up de bienvenue : sa taille et ses repères, séparation et milieux).
function hoverKitFrame(kit,size=HOVER_CARD){
  if(!kit) return "";
  const G=kit.geometrie,K=G.cadre,F=kit.fiche,dir=kit.dossier,C=F.cotes,out=[];
  // Les épaisseurs restent des pixels entiers : le navigateur arrondit au pixel la taille d'un motif répété. Les côtés
  // gardent les proportions de l'original (bande de gauche contre bande du haut).
  const e=Math.round(F.cadre.ep),eV=Math.round(e*K.coin.coeurV/K.coin.coeur);
  const B={x0:C.gauche,x1:size.w+C.droite,y0:C.haut,y1:size.h+C.bas};
  const coins=Object.fromEntries(Object.keys(HOVER_KIT_ANGLES).map(a=>[a,hoverKitCorner(kit,a,B,e,eV)]));
  const mi={haut:B.y0+e/2,bas:B.y1-e/2,gauche:B.x0+eV/2,droite:B.x1-eV/2};
  const S=F.separation,N=F.sousNom,sx=size.sepX+S.dx,se=Math.round(S.ep),nomY=size.sepNomY+N.dy,nomEp=Math.round(N.ep);
  // La bande sous le nom (la barre du milieu couchée) part du milieu de la barre du milieu, qui la recouvre.
  out.push(hoverKitStrap(dir,K.mh,"x",sx,B.x1-eV/2,nomY-nomEp/2,nomEp));
  out.push(hoverKitStrap(dir,K.m,"y",B.y0,B.y1,sx-se/2,se));
  // La bordure, entre les bouts des bras des coins (elle passe 3 px dessous, pour qu'aucun jour ne reste au raccord) ; en
  // bas et à droite, retournée.
  const c=coins,lo=3,ph=(x,cle)=>x[cle]+lo;
  out.push(hoverKitStrap(dir,K.h,"x",c.hg.finX-lo,c.hd.finX+lo,B.y0,e,ph(c.hg,"phaseX"),ph(c.hd,"phaseX")));
  out.push(hoverKitStrap(dir,K.h,"x",c.bg.finX-lo,c.bd.finX+lo,B.y1,e,ph(c.bg,"phaseX"),ph(c.bd,"phaseX"),true));
  out.push(hoverKitStrap(dir,K.v,"y",c.hg.finY-lo,c.bg.finY+lo,B.x0,eV,ph(c.hg,"phaseY"),ph(c.bg,"phaseY")));
  out.push(hoverKitStrap(dir,K.v,"y",c.hd.finY-lo,c.bd.finY+lo,B.x1,eV,ph(c.hd,"phaseY"),ph(c.bd,"phaseY"),true));
  // Les jonctions : la barre du milieu dans la bordure, en haut et en bas ; la bande sous le nom dans la barre du milieu
  // et dans la bordure de droite.
  if(S.jonctions) out.push(hoverKitJunction(kit,[sx,B.y0],[0,1],[1,0],e,se,S.tHaut),hoverKitJunction(kit,[sx,B.y1],[0,-1],[1,0],e,se,S.tBas));
  if(N.jonctions) out.push(hoverKitJunction(kit,[sx-se/2,nomY],[1,0],[0,1],se,nomEp,N.tPortrait),hoverKitJunction(kit,[B.x1,nomY],[-1,0],[0,1],eV,nomEp,N.tBord));
  for(const k of Object.values(coins)) out.push(k.html);
  // Les ornements.
  const al=F.allonge,AG=G.allonge;
  if(al.place!=="aucune"){
    const w=al.taille,h=w*AG.h/AG.w,pas=Math.max(2,h+al.espacement),vertical=["separation","gauche","droite"].includes(al.place);
    // Le long de la séparation ou d'un côté : sa longueur et sa place de la fiche au survol, en pixels depuis le haut (comme
    // le cartouche) ; sur une carte moins haute, s'il dépasse le bas, il remonte et garde son écart au bas de la fiche.
    const L=(vertical?HOVER_CARD.h:size.w)*al.longueur/100,nb=Math.max(1,Math.floor((L-h)/pas)+1),total=h+(nb-1)*pas;
    const maillons=Array.from({length:nb},(_,i)=>`<img src="${dir}/${AG.f}" alt="" style="left:0;top:${hcPx(i*pas)};width:${hcPx(w)};height:${hcPx(h)}">`).join("");
    if(vertical){
      const cx={separation:sx,gauche:mi.gauche,droite:mi.droite}[al.place];
      let y=(HOVER_CARD.h-total)/2+al.dy;
      if(size.h<HOVER_CARD.h&&y+total>size.h) y=size.h-Math.max(0,HOVER_CARD.h-y-total)-total;
      out.push(`<span style="left:${hcPx(cx-w/2+al.dx)};top:${hcPx(y)};width:${hcPx(w)};height:${hcPx(total)}">${maillons}</span>`);
    }else{
      const cy=al.place==="bas"?mi.bas:mi.haut;
      out.push(`<span style="left:${hcPx(size.w/2-w/2+al.dx)};top:${hcPx(cy-total/2+al.dy)};width:${hcPx(w)};height:${hcPx(total)};transform:rotate(90deg)">${maillons}</span>`);
    }
  }
  for(const [a,A] of Object.entries(HOVER_KIT_ANGLES)){
    const o=F.ornementsCoin[a];if(!o||o.modele==="aucun"||!G.ornementsCoin[o.modele])continue;
    const [sx,sy]=hoverKitOrnamentShift(G,o,A,o.taille);
    const x=(A.sx<0?B.x0:B.x1-o.taille)+o.dx+sx,y=(A.sy<0?B.y0:B.y1-o.taille)+o.dy+sy;
    out.push(`<img src="${dir}/${G.ornementsCoin[o.modele]}" alt="" style="left:${hcPx(x)};top:${hcPx(y)};width:${hcPx(o.taille)};height:${hcPx(o.taille)};object-fit:contain;object-position:0 0;transform:${A[o.sens][0]}">`);
  }
  const su=F.suspendu,SG=G.suspendu;
  if(su.place!=="aucune"){
    const W=su.taille,H=W*SG.h/SG.w;
    if(su.place.startsWith("coin")){
      const L=W/Math.SQRT2,g=su.place==="coin-g",cx=(g?L/2+mi.gauche:size.w-L/2+C.droite-eV/2)+su.dx,cy=L/2+mi.haut+su.dy;
      out.push(`<img src="${dir}/${SG.f}" alt="" style="left:${hcPx(cx-W/2)};top:${hcPx(cy)};width:${hcPx(W)};height:${hcPx(H)};transform-origin:50% 0;transform:rotate(${g?-45:45}deg)">`);
    }else{
      const cx={"haut-portrait":size.portraitCx,"haut-page":size.pageCx,"sous-nom":size.pageCx}[su.place];
      const y0=(su.place==="sous-nom"?size.sepNomY:mi.haut)+su.dy;
      out.push(`<img src="${dir}/${SG.f}" alt="" style="left:${hcPx(cx-W/2+su.dx)};top:${hcPx(y0-H*SG.attache)};width:${hcPx(W)};height:${hcPx(H)}">`);
    }
  }
  const po=F.pose,PG=G.poses[po.modele]||Object.values(G.poses)[0];
  if(po.place!=="aucune"){
    const W=po.taille,H=W*PG.h/PG.w,[cote,ou]=po.place.split("-");
    const cx={page:size.pageCx,centre:size.cx,portrait:size.portraitCx}[ou],ligne=cote==="bas"?mi.bas:mi.haut;
    // Sa base (une part du bas de l'image) chevauche la bordure ; retourné, il pend sous la ligne.
    const haut=po.retourne?ligne-H*PG.base:ligne-H+H*PG.base;
    out.push(`<img src="${dir}/${PG.f}" alt="" style="left:${hcPx(cx-W/2+po.dx)};top:${hcPx(haut+po.dy)};width:${hcPx(W)};height:${hcPx(H)};transform:${po.retourne?"scaleY(-1)":"none"}">`);
  }
  return `<div class="hc-cadre" aria-hidden="true">${out.join("")}</div>`;
}

// Le cadre exporté par l'Atelier des cultures (Idan, 2026-11-28 : « mets également la fiche pop up et survol des elfes
// sylvains ») : une seule image, la carte et son débord (60 du gabarit de chaque côté), posée par-dessus la carte, dont les
// zones suivent alors celles de la bible (styles.css, .hover-card--atelier).
function hoverAtelierFrame(url){
  return `<i class="hc-cadre-atelier" aria-hidden="true" style='background-image:url("${esc(url)}")'></i>`;
}

// La forme : la direction « A · Le diptyque » de Chatty (Idan, 2026-11-15). Une carte et un avatar aux dimensions fixes,
// aux proportions de Chatty (styles.css) ; le cadre vient du kit graphique de la culture, posé par-dessus
// (hoverKitFrame ; les cultures sans kit n'en ont pas encore). À gauche le portrait en pied ; à droite le
// cartouche du nom, puis une page claire : origines, réputation, affinité, prime, tags, armes, écoles.
// Les cœurs de l'affinité : à facettes, comme les étoiles de la réputation (Idan, 2026-11-16 : « des coeurs assortis aux
// étoiles… avoir un style commun, c'est important » ; images : assets/ui/coeurs/, styles.css).
// Au survol, on ne tire jamais d'avatar et on ne modifie pas la sauvegarde.
// Une ancienne monture sans portrait garde son espèce dans le médaillon.
function hoverMountPortrait(mount,item){
  const label=[mount.name,mount.kind].filter(Boolean).join(", ");
  const src=item&&typeof stableRules==="function"?stableRules()?.avatarOf?.(item)?.carre:"";
  return `<figure class="hc-steed-portrait" data-mount="${esc(mount.code)}" aria-label="${esc(label)}">
    <span>${esc(mount.kind||mount.name)}</span>${src?`<img src="${esc(src)}" alt="">`:""}</figure>`;
}

// Même cadre de qualité, même illustration et même silhouette de secours que dans Équipement.
// La sélection des objets visibles reste à la charge de la fiche appelante.
function hoverItemIcon(item){
  if(!item||typeof ficheEquipTuile!=="function") return "";
  const tile=ficheEquipTuile(item);
  const icon=tile.icone||(typeof gearIcon==="function"&&typeof gearKind==="function"?gearIcon(gearKind({id:""},item)):"");
  return `<span class="hc-item-art" aria-hidden="true">${icon}${tile.src?`<img class="hc-item-img" src="${esc(tile.src)}" alt="">`:""}
    <img class="hc-item-frame" src="${esc(tile.cadre)}" alt=""></span>`;
}

function hoverLoadout(d,hidden){
  const labels=["Arme I","Arme II","Armure"];
  const values=[hoverWeapons(d.sets[0])||"Mains nues",hoverWeapons(d.sets[1]),d.armor||"Sans armure"];
  return ["set1","set2","armor"].map((key,i)=>{
    // Vérifier le masque avant de supprimer une case vide ou de demander son image.
    if(hidden("kit")||hidden(key)) return `<span class="hc-kit-item"><span class="hc-mystery">?</span><i>${labels[i]}</i></span>`;
    if(!values[i]) return "";
    const art=d.loadout[i].map(hoverItemIcon).join("");
    return `<span class="hc-kit-item">${art?`<span class="hc-items">${art}</span>`:""}<i>${esc(values[i])}</i></span>`;
  }).join("");
}
// Les armes d'un set, comme Idan les dit : « Épée longue et écu » ; deux armes identiques : « Épée courte × 2 » (Idan,
// 2026-11-24).
function hoverWeapons(names){
  if(names.length===2&&names[0]===names[1]) return names[0]+" × 2";
  return names.map((name,i)=>i?name.charAt(0).toLocaleLowerCase("fr")+name.slice(1):name).join(" et ");
}
function hoverHearts(filled){
  return Array.from({length:10},(_,i)=>`<i class="hc-heart${i<filled?" is-full":""}"></i>`).join("");
}
// La fiche du candidat (Idan, 2026-11-22 : « la fiche au survol avec des ? quand on ne connait pas les infos ») :
// - unknown : les cases qu'on ne connaît pas encore, « ? » à la place : title, affinity, bonus, salary, tags, set1, set2,
//   armor (kit : les trois), magic (les écoles pas encore demandées ; sans la monture) ; mount : pas de monture montrée ;
// - ce qu'on a appris (doc 14 §6 bis) : title (le titre entendu, du candidat ou du tavernier), affinityWord (le mot du
//   tavernier à la place des cœurs), bonus et salary (sa demande, puis la négociation ; la ligne Salaire n'existe que sur
//   la fiche du candidat).
const hoverUnknown=`<span class="hc-unknown">?</span>`;
// Le type d'un tag par son nom (un candidat : on n'a que ses noms) : sa branche dans l'arbre de l'atelier des tags
// (game-core/tag-engine.js, typeDuNom) ; un tag de consolation, ou sans atelier : autre.
function hoverTagType(name){
  const tree=typeof companyTagRules==="function"?companyTagRules()?.tree:null;
  return tree?.typeDuNom?tree.typeDuNom(name,game.referenceData?.tagTypes):"autre";
}
// Le nom d'un tag en une ou deux lignes (Idan, 2026-11-29, les tags de Chatty : « c'est plus joli ») : tel quel s'il tient
// sur une ligne de maxWidth ; sinon coupé entre deux mots, là où la plus longue des deux lignes est la plus courte. widthOf :
// la largeur d'un texte dans la police de la plaque (sans mesure, le nom reste entier). Logique pure (tests, portage).
function tagNameLines(name,maxWidth,widthOf){
  const text=String(name??"");
  if(typeof widthOf!=="function"||widthOf(text)<=maxWidth) return [text];
  const words=text.split(" ");
  let best=null;
  for(let i=1;i<words.length;i++){
    const lines=[words.slice(0,i).join(" "),words.slice(i).join(" ")],widest=Math.max(...lines.map(widthOf));
    if(!best||widest<best.widest) best={widest,lines};
  }
  return best?best.lines:[text];
}
// La place du nom dans une plaque de la fiche au survol (106 px de large, moins le liseré, la bande de couleur et les marges ;
// styles.css, .hc-tag), et sa police, mesurée par la page (un canvas, mis en cache ; refait quand la police est chargée).
const HOVER_TAG_LINE=76,HOVER_TAG_FONT='700 15px "EB Garamond"';
const hoverTagWidths=new Map();
function hoverTagWidth(text){
  if(typeof document==="undefined") return null;
  if(!hoverTagWidths.has(text)){
    const ctx=hoverTagWidth.ctx||(hoverTagWidth.ctx=document.createElement("canvas").getContext("2d"));
    if(!ctx) return null;
    ctx.font=HOVER_TAG_FONT;
    hoverTagWidths.set(text,ctx.measureText(text).width);
  }
  return hoverTagWidths.get(text);
}
if(typeof document!=="undefined") document.fonts?.load?.(HOVER_TAG_FONT).then(()=>hoverTagWidths.clear()).catch(()=>{});
const hoverTagMeasure=typeof document!=="undefined"?hoverTagWidth:null;
// La note d'un tag dans l'atelier des tags (Idan, 2026-11-24 : « La partie note de chaque tag, on va s'en servir comme
// infobulle pour le joueur ») : par son identifiant (un membre), sinon par son nom (un candidat : on n'a que ses noms).
function hoverTagNote(tag){
  const all=game.referenceData?.tagWorkshop?.tags||[];
  const found=(tag?.id&&all.find(t=>t.id===tag.id))||all.find(t=>!t.groupe&&[t.nom,t.court,t.titre].includes(tag?.name));
  return String(found?.note||"").trim();
}
// Sa bulle au survol (Idan, 2026-12-20 : « ni la mise en page, ni le texte ») : son nom, sa note, et pour un candidat, d'où on
// le tient (tagSource) ; calée à gauche ou à droite au bord de la fiche.
function hoverTagBubble(tag,source){
  const note=hoverTagNote(tag);
  if(!note&&!source) return "";
  return `<span class="hc-tag-bulle"><b>${esc(tag.name)}</b>${note?esc(note):""}${source?`<small>${esc(source)}</small>`:""}</span>`;
}
// La plaque de 106 px réserve 25 px au blason. Un mot long se resserre sans couper le nom.
function hoverTagInner(name){
  const lignes=tagNameLines(name,HOVER_TAG_LINE,hoverTagMeasure);
  const largeur=hoverTagMeasure?Math.max(...lignes.map(hoverTagMeasure)):0;
  const taille=largeur>HOVER_TAG_LINE?` style="font-size:${(15*HOVER_TAG_LINE/largeur).toFixed(2)}px"`:"";
  return `<i class="hc-tag-barre" aria-hidden="true"></i><span class="hc-tag-nom"${taille}>${lignes.map(line=>`<span>${esc(line)}</span>`).join("")}</span>`;
}
function renderMercenaryHoverCard(c,{unknown=null,bonus=null,salary=null,title=null,affinityWord=null,knownTags=null,tagSource=null}={}){
  const d=mercenaryHoverData(c);
  const hidden=key=>Boolean(unknown&&unknown.has(key));
  if(bonus!=null) d.bonus=bonus;
  if(title!=null) d.title=title;
  // Les tags d'un candidat, tels qu'on les a appris (tavern-ui.js : lui, le tavernier ou l'intendant) ; tagSource, d'où ils
  // viennent, au survol des plaques.
  if(knownTags!=null) d.tags=knownTags.map(name=>({name,type:hoverTagType(name)}));
  const frame=hoverCultureFrame(d.culture);
  // Le nom en grand (Idan, 2026-11-15 : « on reste pour que 20 caractères rentrent dans le cartouche. On réduira auto pour
  // les noms plus longs ») : sa taille (styles.css) laisse tenir les noms de 20 caractères les plus larges ; au-delà, il
  // rapetisse d'autant (20 / longueur), et fitHoverCard finit le travail s'il le faut.
  const nameFit=Math.max(.6,Math.min(1,20/d.name.length));
  // Zone 2, les origines : les deux ou trois pictos (peuple, culture, ascendance), puis la phrase d'origine.
  const origin=originPhrase({people:d.people,culture:d.culture});
  const emblems=["people","culture","ascendance"].filter(kind=>d[kind])
    .map(kind=>`<span class="hc-emblem">${renderPicto(kind,d[kind],{size:"md"})}</span>`).join("");
  const affinity=hidden("affinity")?`<div class="hc-stat"><span class="hc-label">Affinité</span>${hoverUnknown}</div>`
    :affinityWord?`<div class="hc-stat"><span class="hc-label">Affinité</span><b class="hc-affinity-word">${esc(affinityWord)}</b></div>`
    :d.affinity?`<div class="hc-stat"><span class="hc-label">Affinité</span><span class="hc-hearts" title="${esc(d.affinity.phrase)}">${hoverHearts(d.affinity.filled)}</span></div>`:"";
  const kit=hoverLoadout(d,hidden);
  const school=name=>`<span class="hc-school" role="img" aria-label="${esc(name)}">${renderPicto("school",name,{size:"md"})}</span>`;
  const showSteed=Boolean(d.mount)&&!hidden("magic")&&!hidden("mount");
  const showMagic=hidden("magic")||d.schools.length>0;
  const magic=showMagic?`<div class="hc-magic"><h4 class="hc-heading">Magie</h4>
    ${hidden("magic")?hoverUnknown:`<div class="hc-schools" style="--n:${d.schools.length}">${d.schools.map(school).join("")}</div>`}</div>`:"";
  const steed=showSteed?`<div class="hc-mount"><h4 class="hc-heading">Monture</h4>${hoverMountPortrait(d.mount,d.mountItem)}</div>`:"";
  const foot=magic||steed?`<div class="hc-foot${magic&&steed?" is-2":""}">${magic}${steed}</div>`:"";
  // Les tags : la plaque de leur type ; « +N autres points forts » montre au survol, sur un petit parchemin, les tags qu'elle cache,
  // dans leur forme normale (Idan, 2026-11-29 : « pour qu'on comprenne bien »).
  const tags=hidden("tags")?`<li class="hc-tag hc-tag--autre is-more hc-tag--unknown" style="grid-column:4/span 2">${hoverTagInner("?")}</li>`:hoverTagPlates(d.tags).map(tag=>{ const bulle=tag.more?"":hoverTagBubble(tag,tagSource);
    return `<li class="hc-tag hc-tag--${esc(tag.type||"autre")}${tag.more?" is-more":""}${bulle?` has-bulle${tag.col<=2?" bulle-g":tag.col>=6?" bulle-d":""}`:""}" style="grid-column:${tag.col}/span 2">${hoverTagInner(tag.name)}${bulle}${tag.more?`<ul class="hc-tag-autres">${tag.cache.map(t=>`<li class="hc-tag hc-tag--${esc(t.type||"autre")}">${hoverTagInner(t.name)}</li>`).join("")}</ul>`:""}</li>`; }).join("");
  return `<article class="hover-card${frame.cadre.survol?" hover-card--atelier":""}" data-culture="${esc(frame.key)}"${frame.cuir?" data-cuir-neutre":""}${frame.kit?` data-kit="${esc(frame.kit.cle)}"${frame.kit.fiche.nom==="or"?' data-kit-nom="or"':""}`:""} style='${frame.vars};--hc-name-fit:${nameFit.toFixed(3)}' aria-label="${esc(d.name)}">
    <div class="hc-portrait">${renderAvatar(c,{variant:"detail",kind:"full"})}<section class="hc-origins" aria-label="Origines"><div class="hc-emblems">${emblems}</div><p class="hc-origin">${esc(origin)}${d.ascendance?` <em>${esc(d.origin.slice(origin.length).trim())}</em>`:""}</p></section></div>
    <header class="hc-banner"><h3>${esc(d.name)}</h3>${d.title||hidden("title")?`<p class="hc-title"><i class="hc-orn hc-orn--l" aria-hidden="true"></i><span>${esc(hidden("title")?"?":d.title)}</span><i class="hc-orn hc-orn--r" aria-hidden="true"></i></p>`:""}</header>
    <div class="hc-page hc-profile${!foot?" hc-no-foot":""}${!hidden("tags")&&d.tags.length>4?" hc-dense":""}">
        <div class="hc-stats">
          <div class="hc-stat"><span class="hc-label">Réputation</span>${renderReputationStars(c)}</div>
          ${affinity}
          ${salary!=null||hidden("salary")?`<div class="hc-stat hc-stat--salary"><span class="hc-label" title="Salaire journalier">Salaire</span>${hidden("salary")?hoverUnknown:`<span class="hc-bonus"><img src="assets/hud/picto-or.webp" alt=""><b>${esc(goldAmount(salary))} PO</b></span>`}</div>`:""}
          <div class="hc-stat hc-stat--bonus"><span class="hc-label" title="Prime de mission">Prime</span>${hidden("bonus")?hoverUnknown:`<span class="hc-bonus"><img src="assets/hud/picto-or.webp" alt=""><b>${esc(goldAmount(d.bonus))} PO</b></span>`}</div>
        </div>
      ${tags?`<section class="hc-points"><h4 class="hc-heading">Points forts</h4><ul class="hc-tags">${tags}</ul></section>`:""}
      <div class="hc-kit hc-leather">${kit}</div>
      ${foot}
    </div>
    ${frame.cadre.survol?hoverAtelierFrame(frame.cadre.survol):hoverKitFrame(frame.kit)}
  </article>`;
}

// La fiche pop-up (Idan, 2026-11-26 : « enregistrer cette fiche (sans le texte) comme fiche pop up ») : le modèle des
// pop-ups sur un mercenaire. La fiche au survol coupée à la hauteur de son portrait carré, agrandi (« agrandir le portrait
// en hauteur et en largeur… Ça fait plus d'espace en bas ») : la colonne du portrait s'élargit de POPUP_DX, la carte avec
// elle (960 px, la largeur d'une rangée de trois boutons capitaine) ; le cartouche et la page gardent leur largeur de la
// fiche au survol, la carte prend la hauteur du portrait (mêmes marges en haut et en bas). Le même cadre du kit
// (hoverKitFrame, à cette taille : les ornements gardent leur place par rapport à la page et à la séparation). La page
// claire est vide : chaque pop-up y met son contenu (body), avec ses classes (pageClass) ; cardClass : une classe de plus
// sur la carte (la fiche renversée du départ) ; overPortrait : ce qui se pose sur le portrait (la croix du départ).
const POPUP_DX=100;
const POPUP_CARD={...HOVER_CARD,w:HOVER_CARD.w+POPUP_DX,h:+(HOVER_CARD.w*.34+POPUP_DX+HOVER_CARD.h*.015*2).toFixed(2),
  sepX:HOVER_CARD.sepX+POPUP_DX,pageCx:HOVER_CARD.pageCx+POPUP_DX,portraitCx:HOVER_CARD.portraitCx+POPUP_DX/2,cx:HOVER_CARD.cx+POPUP_DX};
function renderPopupCard(c,{eventLabel="",body="",pageClass="",cardClass="",overPortrait=""}={}){
  const d=mercenaryHoverData(c),frame=hoverCultureFrame(d.culture);
  const nameFit=Math.max(.6,Math.min(1,20/d.name.length));
  return `<article class="hover-card hover-card--popup${frame.cadre.popup?" hover-card--atelier":""}${cardClass?" "+cardClass:""}" data-culture="${esc(frame.key)}"${frame.cuir?" data-cuir-neutre":""}${frame.kit?` data-kit="${esc(frame.kit.cle)}"${frame.kit.fiche.nom==="or"?' data-kit-nom="or"':""}`:""} style='${frame.vars};--hc-name-fit:${nameFit.toFixed(3)};--hc-popup-w:${POPUP_CARD.w}px;--hc-popup-h:${POPUP_CARD.h}px;--hc-popup-dx:${POPUP_DX}px' aria-label="${esc(d.name)}">
    <div class="hc-portrait">${renderAvatar(c,{variant:"detail",kind:"portrait"})}${overPortrait}${eventLabel?`<strong class="hc-event">${esc(eventLabel)}</strong>`:""}</div>
    <header class="hc-banner"><h3>${esc(d.name)}</h3>${d.title?`<p class="hc-title"><i class="hc-orn hc-orn--l" aria-hidden="true"></i><span>${esc(d.title)}</span><i class="hc-orn hc-orn--r" aria-hidden="true"></i></p>`:""}</header>
    <div class="hc-page${pageClass?" "+pageClass:""}">${body}</div>
    ${frame.cadre.popup?hoverAtelierFrame(frame.cadre.popup):hoverKitFrame(frame.kit,POPUP_CARD)}
  </article>`;
}

// Le pop-up de bienvenue, après la signature d'une recrue (Idan, 2026-11-26 : « un pop up apparaît avec son portrait carré
// sur la partie gauche. À droite, la bande du haut de la fiche au survol et en dessous dans une case de la fiche : Prénom
// fait maintenant partie de votre compagnie. On remet les icônes et les montants pour salaire et prime de mission » ; « On
// met sa réplique dans le pop up au-dessus » ; le cadre de sa culture) : la fiche pop-up, et dans sa page, sa réplique
// (line), la phrase d'accueil (join), le salaire et la prime.
function renderWelcomeCard(c,{line="",join="",salary=0,bonus=0}={}){
  const pay=(label,amount)=>`<div class="hc-stat"><span class="hc-label">${esc(label)}</span><span class="hc-bonus"><img src="assets/hud/picto-or.webp" alt=""><b>${esc(goldAmount(amount))} PO</b></span></div>`;
  return renderPopupCard(c,{eventLabel:"Nouvelle recrue",pageClass:"hc-welcome",body:`
      ${line?`<p class="hc-welcome-line">« ${esc(line)} »</p>`:""}
      <p class="hc-welcome-join">${esc(join)}</p>
      <i class="hc-fente hc-fente--h" aria-hidden="true"></i>
      <div class="hc-welcome-pay hc-leather">${pay("Salaire journalier",salary)}${pay("Prime de mission",bonus)}</div>
    `});
}

// Le pop-up du départ, quand un candidat renverse la table (Idan, 2026-11-26 : « le renversement de table. Je cherche une
// idée graphique pour que ça soit sympa (certainement en mode pop up pour forcer à quitter...) » ; idée 1, « Vas-y pour la
// 1 ») : la fiche pop-up, tombée de travers, son portrait passé en gris (styles.css, .hover-card--left) ; dans sa page, ce
// qu'il fait en partant (line) et « Prénom a quitté la taverne » (gone). Sur le portrait, une grosse croix rouge comme
// faite au feutre (Idan, 2026-11-26 : « ajouter sur le portrait une grosse croix rouge comme faite au feutre ») : deux
// traits épais, un peu courbes, à main levée ; les bords bavent un peu et l'encre varie (filtre) ; là où ils se croisent,
// l'encre est plus foncée. Elle se trace une fois la fiche tombée (styles.css).
const HC_FEUTRE=`<svg class="hc-croix" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
  <filter id="hc-feutre" x="-10%" y="-10%" width="120%" height="120%">
    <feTurbulence type="fractalNoise" baseFrequency=".35" numOctaves="2" seed="3" result="grain"/>
    <feDisplacementMap in="SourceGraphic" in2="grain" scale=".8" xChannelSelector="R" yChannelSelector="G" result="bord"/>
    <feTurbulence type="fractalNoise" baseFrequency=".25" numOctaves="2" seed="8" result="nuance"/>
    <feColorMatrix in="nuance" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -.3 1.05" result="encre"/>
    <feComposite in="bord" in2="encre" operator="in" result="corps"/>
    <feMorphology in="bord" operator="erode" radius=".8" result="dedans"/>
    <feComposite in="bord" in2="dedans" operator="out" result="lisere"/>
    <feFlood flood-color="#6e0a10" flood-opacity=".5"/>
    <feComposite in2="lisere" operator="in" result="bordfonce"/>
    <feMerge><feMergeNode in="corps"/><feMergeNode in="bordfonce"/></feMerge>
  </filter>
  <g filter="url(#hc-feutre)" fill="none" stroke="#c4121b" stroke-linecap="round" stroke-linejoin="round">
    <path pathLength="1" d="M15 15C33 33 57 58 86 85" stroke-width="7.5"/>
    <path pathLength="1" d="M85 13C66 35 44 60 13 87" stroke-width="7"/>
  </g>
</svg>`;
function renderLeftCard(c,{line="",gone=""}={}){
  return renderPopupCard(c,{eventLabel:"Départ",pageClass:"hc-welcome",cardClass:"hover-card--left",overPortrait:HC_FEUTRE,body:`
      <p class="hc-welcome-line">${esc(line)}</p>
      <p class="hc-welcome-join">${esc(gone)}</p>
    `});
}

// La fiche du tavernier, le faux easter egg (Idan, 2026-11-26 : « à la place de l'avatar du mercenaire, une image au
// hasard du tavernier et un texte qui correspond. On remplit Nom par un titre de la photo, le titre par un sous-titre de
// notre histoire » ; « à la place du contenu de la fiche au survol, un long texte de 3 ou 4 paragraphes ») : la fiche au
// survol, son portrait en pied (scene.image), le titre de la photo dans le cartouche, le sous-titre dessous ; dans la page,
// les paragraphes (tavern-keeper-scenes.json). Un cadre fixe, sans culture (Idan : « Cadre fixe très simple : juste une
// baguette du bouton capitaine pour que ça soit propre ») : la baguette du kit (styles.css, .hc-baguette), le cartouche
// au velours brun des boutons, sans ornements.
// La typographie française : une espace insécable avant « : ; ! ? » et dans les guillemets (jamais de « : » en début de
// ligne).
function keeperTypo(text){
  return text.replace(/ ([:;!?»])/g,"\u00a0$1").replace(/« /g,"«\u00a0");
}
function renderKeeperCard(scene){
  const name=scene.titre||"";
  const nameFit=Math.max(.6,Math.min(1,20/Math.max(1,name.length)));
  return `<article class="hover-card hover-card--keeper" style="--hc-name-fit:${nameFit.toFixed(3)}" aria-label="${esc(name)}">
    <div class="hc-portrait"><figure class="avatar-frame avatar-frame--detail avatar-frame--full"><img src="${esc(scene.image)}" alt="" decoding="async"></figure></div>
    <header class="hc-banner"><h3>${esc(name)}</h3>${scene.sous_titre?`<p class="hc-title"><span>${esc(scene.sous_titre)}</span></p>`:""}</header>
    <div class="hc-page hc-keeper">${(scene.texte||[]).map(text=>`<p>${keeperTypo(esc(text))}</p>`).join("")}</div>
    <i class="hc-baguette" aria-hidden="true"></i>
  </article>`;
}

// Le nom et le titre dans le cartouche, une fois la fiche dans la page. Le nom : une ligne, sa police baisse tant qu'il
// dépasse (jusqu'à 60 %). Le titre (il peut dépasser 80 lettres : « Archer éclaireur et soigneur en herbe à l'arc et à la
// hache de guerre à dos de licorne ») : une ligne jusqu'à 75 % de sa taille ; au-delà, deux lignes, et la police baisse
// encore tant que le cartouche déborde (jusqu'à 60 %).
function fitHoverCard(root){
  const shrink=(el,fits,floor)=>{
    let size=parseFloat(getComputedStyle(el).fontSize);const min=size*floor;
    while(!fits()&&size>min){ size-=.5; el.style.fontSize=size+"px"; }
    return fits();
  };
  const name=root.querySelector(".hc-banner h3"),title=root.querySelector(".hc-title span"),banner=root.querySelector(".hc-banner");
  // Le nom et le titre tiennent dans la hauteur du cartouche (sans le bas réservé des fiches au kit), avec 3 px de marge en
  // haut et en bas (les jambages).
  const bannerFits=()=>{
    const cs=getComputedStyle(banner),gap=parseFloat(cs.rowGap)||0,room=banner.clientHeight-(parseFloat(cs.paddingTop)||0)-(parseFloat(cs.paddingBottom)||0);
    return (name?name.offsetHeight:0)+gap+title.parentElement.offsetHeight<=room-6;
  };
  if(name) shrink(name,()=>name.scrollWidth<=name.clientWidth+1,.6);
  // La phrase d'origine : une ligne, sa police baisse jusqu'à 82 % s'il le faut ; au-delà, elle passe sur deux lignes.
  const origin=root.querySelector(".hc-origin");
  if(origin){
    origin.style.whiteSpace="nowrap";
    if(!shrink(origin,()=>origin.scrollWidth<=origin.clientWidth+1,.82)) origin.style.whiteSpace="";
  }
  if(title&&!shrink(title,()=>title.scrollWidth<=title.clientWidth+1,.75)){
    // Un titre sur deux lignes : le nom, très grand, laisse d'abord un peu de place, puis le titre rapetisse s'il le faut.
    title.parentElement.classList.add("is-two-lines");
    if(name) shrink(name,bannerFits,.8);
    shrink(title,()=>title.scrollWidth<=title.clientWidth+1&&bannerFits(),.8);
  }
  // Les deux jeux d'armes peuvent comporter chacun deux noms. Le texte reste entier.
  for(const el of root.querySelectorAll(".hc-kit-item i,.hc-stat .hc-bonus b,.hc-weapon-name,.hc-event,.hc-steed-portrait span")){
    shrink(el,()=>el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1,.65);
  }
  for(const image of root.querySelectorAll(".hc-item-img,.hc-steed-portrait img")){
    const loaded=()=>image.parentElement?.classList.add("hc-loaded");
    if(image.complete){ if(image.naturalWidth) loaded(); else image.remove(); }
    else{
      image.addEventListener("load",loaded,{once:true});
      image.addEventListener("error",()=>image.remove(),{once:true});
    }
  }
  // Une longue réplique, un nom de compagnie ou plusieurs états peuvent prendre une ligne de plus.
  const page=root.querySelector(".hc-page"),schools=root.querySelector(".hc-schools");
  if(page){
    const pad=parseFloat(getComputedStyle(page).paddingBottom)||0;
    const pageFits=()=>{
      const last=[...page.children].filter(el=>el.offsetHeight).pop();
      return !last||last.offsetTop+last.offsetHeight<=page.clientHeight-pad+1;
    };
    if(schools) for(let px=46;!pageFits()&&px>=32;px-=2) schools.style.setProperty("--hc-school",px+"px");
    for(const text of page.querySelectorAll(".hc-welcome-line,.hc-welcome-join,.mission-turn-tags")){
      shrink(text,()=>pageFits()&&text.scrollWidth<=text.clientWidth+1,.66);
    }
  }

  // Les points forts supplémentaires se déplient sous la dernière plaque, quatre par rangée.
  const extra=root.querySelector(".hc-tag-autres");
  if(extra&&page){
    const tag=extra.parentElement;
    const room=page.clientHeight-tag.offsetTop-tag.offsetHeight;
    const height=48+51*Math.ceil(extra.children.length/4);
    if(room>0&&room<height) extra.style.transform="scale("+room/height+")";
  }

}

// Où poser la fiche à côté de ce qu'on survole (anchor : son rectangle à l'écran ; view : l'écran ; card : la fiche).
// À droite s'il y a la place, sinon à gauche, sinon du côté le plus large, la fiche rapetissant pour y tenir (jusqu'à
// minScale) ; à la hauteur du survol, sans sortir de l'écran ; plus petite aussi si l'écran est trop petit pour elle.
// margin : la place des ornements du cadre qui débordent. Logique pure, sans page web (tests, portage).
function hoverCardPlacement({anchor,view,card={w:HOVER_CARD.w,h:HOVER_CARD.h},gap=12,margin=30,minScale=.6}){
  let scale=Math.min(1,(view.h-2*margin)/card.h,(view.w-2*margin)/card.w);
  const right=view.w-margin-anchor.right-gap,left=anchor.left-gap-margin;
  const side=right>=card.w*scale?"right":left>=card.w*scale?"left":right>=left?"right":"left";
  scale=Math.min(scale,Math.max(minScale,(side==="right"?right:left)/card.w));
  const w=card.w*scale,h=card.h*scale;
  const x=side==="right"?Math.min(anchor.right+gap,view.w-margin-w):Math.max(anchor.left-gap-w,margin);
  const y=Math.min(Math.max(margin,(anchor.top+anchor.bottom-h)/2),view.h-margin-h);
  return {x:Math.round(x),y:Math.round(y),scale:Number(scale.toFixed(3)),side};
}

if(typeof module!=="undefined"&&module.exports) module.exports={mercenaryHoverData,hoverWeapons,hoverMountPortrait,hoverTagPlates,hoverTagNote,hoverTagBubble,hoverTagFullName,tagNameLines,HOVER_TAG_LINE,renderMercenaryHoverCard,hoverCultureFrame,hoverKitFrame,fitHoverCard,hoverCardPlacement,originPhrase,HOVER_CARD,POPUP_CARD,POPUP_DX,renderPopupCard,renderWelcomeCard,renderLeftCard};
