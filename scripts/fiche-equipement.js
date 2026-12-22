"use strict";

// Habillage de l'armurerie, partagé par l'export de la bible et le rafraîchissement isolé
// (node scripts/fiche-equipement.js). Coordonnées de la toile 3840 × 2160.
const fs=require("node:fs"),path=require("node:path");
const commun=`
.carte{--creme:#ffefcf;--rouge:#741f19;--regle:#95612870;--talon:#f6d797;font:500 33px/1.04 var(--police-texte)}
.carte button,.carte select{margin:0;padding:0;border:0;color:inherit;font:inherit;background:none;cursor:pointer}
.carte button:hover,.carte select:hover{filter:brightness(1.2)}
.carte :focus-visible{outline:4px solid #ffc756;outline-offset:-4px}
.carte [hidden]{display:none}
.cuir{position:relative;isolation:isolate;color:var(--creme);background:#201409 url("assets/kit/cuirs/panneau-cuir-rouge.webp") center/101% 101%;text-shadow:1px 3px 4px #150802}
.cuir:before{content:"";position:absolute;inset:13px 15px;z-index:-1;clip-path:polygon(55px 0,calc(100% - 55px) 0,100% 55px,100% calc(100% - 55px),calc(100% - 55px) 100%,55px 100%,0 calc(100% - 55px),0 55px);background:var(--culture);mix-blend-mode:color;opacity:.94}
.filet{height:20px;background:url("assets/kit/ornements/ornement-croix.webp") center/90px auto no-repeat,linear-gradient(90deg,transparent,#d3a454,#ffe4a5,#d3a454,transparent) center/100% 2px no-repeat}
.carte .case{background:radial-gradient(ellipse at 60% 100%,#eac56c2e,#090701ad);border:2px solid #99733b;border-radius:12px;box-shadow:inset 0 0 9px #080501,0 3px 4px #130a03;display:grid;place-items:center;position:relative;color:var(--talon);isolation:isolate}
.case>*{position:absolute;pointer-events:none}
.case .cadre{inset:-3%;width:106%;height:106%;opacity:.73;mix-blend-mode:screen;z-index:1}
.case .ic{mix-blend-mode:screen}
.case .ic,.case svg{width:93%;height:93%;object-fit:contain;filter:drop-shadow(1px 5px 5px #090301)}
.case svg{width:64%;height:64%}
.case--vide svg,.case--fantome .ic,.case--fantome svg{opacity:.24;filter:none}
.case--fantome i{font-size:30px;font-weight:bold}
.carte button.case:is(:hover,:focus-visible,.case--choisie){border-color:#ffe098;box-shadow:0 0 24px #ffc14c87,inset 0 0 29px #cd8d41;filter:brightness(1.16)}
.case--choisie .cadre{opacity:.35}
.papier{background:#eddcbb url("assets/fiche/magie/folio.webp") center/100% 100% no-repeat;color:#301a10}
.plus{color:#21603b}.moins{color:#95271f}
em{font:700 .88em/1 var(--police-texte);margin-left:18px}
h3,h4,p{margin:0}
`;
const art=`{{#plein}}<img class="cadre" src="{{cadre}}" alt="">{{/plein}}{{#src}}<img class="ic" src="{{src}}" alt="">{{/src}}{{{icone}}}`;
const grille={
  textes:{tenue:"Tenue",bagues:"Bagues",set1:"Set 1",set2:"Set 2",ceinture:"Ceinture",monture:"Monture",echanger:"Permuter les sets",double:"2 mains"},
  html:`{{#equipement.grille}}<section class="eg cuir{{^membre}} lecture{{/membre}}">
<h3>{{t.tenue}}</h3><h3>{{t.bagues}}</h3>
<div class="filet"></div>
<h3>{{t.set1}}</h3><h3>{{t.set2}}</h3>
{{#membre}}<button type="button" class="echange" data-eq-echange aria-label="{{t.echanger}}">⇄</button>{{/membre}}
<div class="filet"></div>
<h3>{{t.ceinture}}</h3><h3>{{t.monture}}</h3>
{{#cases}}<button type="button" class="case{{^plein}} case--vide{{/plein}}{{#fantome}} case--fantome{{/fantome}}{{#bague}} ronde{{/bague}}" data-eq-case="{{slot}}"{{^membre}} aria-disabled="true"{{/membre}}{{#plein}} data-item="{{id}}"{{/plein}} aria-label="{{label}}{{#nom}} · {{nom}}{{/nom}}" style="left:{{x}}px;top:{{y}}px;width:{{t}}px;height:{{t}}px">
${art}{{#fantome}}<i>{{t.double}}</i>{{/fantome}}{{#court}}<span>{{court}}</span>{{/court}}</button>{{/cases}}
</section>{{/equipement.grille}}`,
  css:commun+`
.eg{height:100%;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:415px 20px 234px 20px 1fr}
.eg h3{display:flex;align-items:center;justify-content:center;height:53px;gap:14px;margin:26px 49px 0;color:var(--talon);font:700 35px var(--police-titre)}
.eg h3:before,.eg h3:after{content:"";height:8px;flex:1;background:radial-gradient(circle at right,#dfb05a 4px,transparent 5px),linear-gradient(90deg,transparent,#d3a454) center/100% 2px no-repeat}
.eg h3:after{transform:rotate(180deg)}
.eg h3:nth-of-type(n+3){margin-top:14px}
.eg h3:first-child,.eg h3:nth-last-of-type(2){width:476px}
.eg h3:nth-of-type(2),.eg h3:last-of-type{margin-left:168px;font-size:30px}
.eg:after{content:"";position:absolute;left:554px;top:50px;width:2px;height:350px;background:#d1a25680}
.eg .filet{grid-column:1/-1;margin:0 46px}
.eg .case{position:absolute}
.eg.lecture .case{cursor:default}
.case span{top:calc(100% + 10px);font-size:29px;color:var(--creme);text-shadow:1px 2px 3px #100703}
.eg .ronde{border-radius:50%;overflow:hidden}
.ronde .cadre{border-radius:50%;width:100%;height:100%;inset:0}
.ronde .ic{width:85%;height:85%}
.eg .echange{position:absolute;left:361px;top:526px;width:104px;height:104px;border-radius:50%;font:64px/1 Georgia,serif;color:var(--talon);background:#30170a url("assets/kit/cadres/anneau.webp") center/100% 100%;box-shadow:0 5px 8px #170801}
`
};
const lignes=`<div>{{#lignes}}<div class="detail"><span>{{nom}}</span><b>{{texte}}</b>{{#ecart}}<em class="{{#plus}}plus{{/plus}}{{#moins}}moins{{/moins}}">{{texte}}</em>{{/ecart}}</div>{{/lignes}}</div>`;
const bilan={
  textes:{sansArme:"Aucune arme équipée"},
  html:`{{#equipement.bilan}}<section class="eb papier" style="--n:{{sets.length}}">
<h3>{{titres.degats}}</h3>
{{#sets.length}}<div class="armes"><img alt="" src="{{embleme}}">{{#sets}}<div><small>{{titre}}</small><strong data-ajuste>{{arme}}</strong><b data-ajuste>{{degats}}</b><i data-ajuste>{{nature}}</i></div>{{/sets}}</div>
{{#lignes_sets}}{{^degats}}<div class="ligne"><span>{{nom}}</span>{{#valeurs}}<b data-ajuste>{{texte}}</b>{{/valeurs}}</div>{{/degats}}{{/lignes_sets}}{{/sets.length}}
{{^sets.length}}<p class="sans-arme">{{t.sansArme}}</p>{{/sets.length}}
<h3>{{titres.protection}}</h3>
<div class="protection">{{#protection}}<div><span data-ajuste>{{nom}}</span><b>{{texte}}</b></div>{{/protection}}</div>
<div class="bas">{{#colonnes}}<div><h4>{{titre}}</h4>${lignes}</div>{{/colonnes}}</div>
</section>{{/equipement.bilan}}`,
  css:`
.eb{height:100%;padding:22px 48px;text-align:center}
.eb h3,.eb h4{color:var(--rouge);font-size:44px}
.eb h3:first-child{font-size:48px}
.eb h3:nth-of-type(2){margin:12px 0 6px;padding-top:12px;border-top:2px solid var(--regle)}
.armes,.ligne{display:grid;grid-template-columns:198px repeat(var(--n),minmax(0,1fr));align-items:center;gap:6px}
.armes{height:165px}
.sans-arme{height:317px;display:grid;place-items:center;font-style:italic}
.armes img{width:148px;height:148px;object-fit:contain;justify-self:center}
.armes>div{min-width:0}
.armes small{font:600 26px/1 var(--police-titre);color:var(--encre-2)}
.armes strong{font-size:37px}.armes b{font-size:55px;color:var(--rouge)}
.armes i{font-size:27px;color:var(--encre-2)}
[data-ajuste]{display:block;white-space:nowrap;min-width:0}
.ligne,.detail{height:38px;border-top:1.5px solid var(--regle)}
.ligne span{text-align:left}
.protection{display:grid;grid-template-columns:repeat(4,1fr);margin:0 -10px 15px;font-size:29px;color:var(--encre-2)}
.protection>div{min-width:0;padding:0 5px}
.protection>div+div{border-left:2px solid var(--regle)}
.protection b{font-size:42px;color:var(--encre)}
.bas{display:grid;grid-template-columns:1fr 1.12fr;text-align:left;border-top:2px solid var(--regle);padding-top:14px}
.bas>div:first-child{border-right:2px solid var(--regle);padding-right:21px}
.bas>div+div{padding-left:24px}
.bas h4{font-size:39px;margin-bottom:6px}
.detail{display:grid;grid-template-columns:1fr auto 72px;align-items:center;text-align:right}
.detail span{text-align:left}
.detail em{margin:0}
`
};

const pin='<i class="pin" aria-hidden="true"></i>';
const mini=`<span class="case{{^plein}} case--vide{{/plein}}"{{#plein}} data-item="{{id}}" tabindex="0" aria-label="{{nom}}"{{/plein}}>${art}</span>`;
const tableau=`<div class="tableau{{#serre}} dense{{/serre}}">
{{#pages}}<section class="feuille" {{^active}}hidden{{/active}}>
{{#groupes}}<h3>{{nom}}</h3>
{{#lignes}}<div class="cl"><span data-ajuste>{{nom}}</span><b><span data-ajuste>{{porte.texte}}</span>{{#porte.petit}}<small data-ajuste>{{porte.petit}}</small>{{/porte.petit}}</b>
{{#valeurs}}<b><span data-ajuste>{{texte}}{{#ecart}}<em class="{{#plus}}plus{{/plus}}{{#moins}}moins{{/moins}}">{{texte}}</em>{{/ecart}}</span>{{#petit}}<small data-ajuste>{{petit}}</small>{{/petit}}</b>{{/valeurs}}</div>{{/lignes}}
{{/groupes}}</section>{{/pages}}
{{^groupes}}<p class="vide">{{t.identique}}</p>{{/groupes}}
{{#suite}}<nav><button data-tour="-1" aria-label="{{t.prec}}" hidden></button><span>1 / {{pages.length}}</span><button data-tour="1" aria-label="{{t.suiv}}"></button></nav>{{/suite}}</div>`;
const filtre=(cle,options)=>`<select data-eq-select="${cle}" aria-label="{{t.${cle}}}">{{#${options}}}<option value="{{cle}}"{{#on}} selected{{/on}}>{{nom}}</option>{{/${options}}}</select>`;
const retour='<button type="button" class="bouton-eq retour" data-eq="fermer">{{t.retour}}</button>';
const comparer='<button type="button" class="bouton-eq rouge" data-eq-poignee="comp">{{t.comparer}}{{#epingles}} ({{epingles}}){{/epingles}}</button>';
const tiroir={
  textes:{sansArme:"Aucune arme équipée",retour:"Équipement",inventaire:"Inventaire",comparer:"Comparer",siens:"Sac personnel",intendance:"Intendance",type:"Type",carac:"Caractéristique",tri:"Tri",vide:"Inventaire vide",objets:"objets",objet:"objet",epingles:"Épinglés",aucun:"Aucun objet épinglé",equiper:"Équiper",epingler:"Épingler",detacher:"Détacher",desepingler:"Retirer de la comparaison",actuel:"Bilan actuel",porte:"Porté",essai:"Essai",place:"À la place de",libre:"Emplacement libre",identique:"Aucun changement",prec:"Page précédente",suiv:"Page suivante",ranger:"À ranger",comparaison:"Comparaison"},
  html:`{{#equipement.tiroir}}
<input type="checkbox" id="eq-ouvert" hidden><input type="radio" name="eq-onglet" id="eq-inv" checked hidden><input type="radio" name="eq-onglet" id="eq-comp" hidden>
<div class="poignees"><button type="button" class="bouton-eq rouge" data-eq-poignee="inv">{{t.inventaire}}</button><button type="button" class="bouton-eq" data-eq-poignee="comp">{{t.comparer}}{{#epingles}} ({{epingles}}){{/epingles}}</button></div>
<section class="inv">
<div class="sac cuir">
<div class="sources"><button data-eq="source:intendance" aria-pressed="{{^siens}}true{{/siens}}{{#siens}}false{{/siens}}">{{t.intendance}}</button><button data-eq="source:siens" aria-pressed="{{#siens}}true{{/siens}}{{^siens}}false{{/siens}}">{{t.siens}}</button></div>
<div class="filtres">${filtre("type","types")}${filtre("carac","caracs")}${filtre("tri","tris")}</div>
<div class="grille">{{#objets}}<button type="button" class="case{{#choisi}} case--choisie{{/choisi}}" data-eq="choisir:{{id}}" data-item="{{id}}" aria-label="{{nom}}" aria-pressed="{{#choisi}}true{{/choisi}}{{^choisi}}false{{/choisi}}">${art}{{#epingle}}${pin}{{/epingle}}</button>{{/objets}}</div>
{{^compte}}<p class="vide">{{t.vide}}</p>{{/compte}}
{{#court}}<div class="selection"><div class="filet"></div>{{#epingles}}<h3>{{t.epingles}}</h3>{{/epingles}}{{^epingles}}<i>{{t.aucun}}</i>{{/epingles}}
<div>{{#comp.tete}}<button class="case" data-eq="epingle:{{id}}" aria-label="{{t.desepingler}} · {{nom}}" data-item="{{id}}">${art}${pin}</button>{{/comp.tete}}</div></div>{{/court}}
{{#compte}}<nav><button data-eq="page:-1" aria-label="{{t.prec}}" {{^avant}}hidden{{/avant}}></button>
<span>{{#multiple}}{{debut}}–{{fin}} / {{compte}}{{/multiple}}{{^multiple}}{{compte}} {{#seul}}{{t.objet}}{{/seul}}{{^seul}}{{t.objets}}{{/seul}}{{/multiple}}</span>
<button data-eq="page:1" aria-label="{{t.suiv}}" {{^apres}}hidden{{/apres}}></button></nav>{{/compte}}
<footer>${retour}${comparer}</footer></div>
{{^impact}}<div class="actuel">${bilan.html}<h3>{{t.actuel}}</h3></div>{{/impact}}
{{#impact}}<div class="impact papier">
<h2 data-ajuste>{{choisi.nom}}</h2><i data-ajuste>{{choisi.categorie}}</i>
<div class="face"><div>{{#porte.plein}}<i>{{t.place}}</i><strong data-ajuste>{{porte.nom}}</strong>{{/porte.plein}}{{^porte.plein}}<i>{{t.libre}}</i>{{/porte.plein}}
{{#range}}<small class="moins" data-ajuste>{{t.ranger}} · {{range}}</small>{{/range}}</div>
<div>{{t.porte}}{{#porte}}${mini}{{/porte}}</div><div>{{t.essai}}{{#choisi}}${mini}{{/choisi}}</div></div>
${tableau}<footer><button type="button" class="bouton-eq rouge" data-eq="equiper:{{choisi.id}}">{{t.equiper}}</button><button type="button" class="bouton-eq" data-eq="epingle:{{choisi.id}}">${pin}{{#epingle}}{{t.detacher}}{{/epingle}}{{^epingle}}{{t.epingler}}{{/epingle}}</button></footer></div>{{/impact}}</section>
<section class="comp papier">{{#comp}}<header class="cuir"><div class="choix"><h3>{{t.comparaison}}</h3><button class="bouton-eq retour" data-eq-poignee="inv">{{t.inventaire}}</button>${retour}</div>
{{#porte}}<div class="mini"><small>{{t.porte}}</small>${mini}<strong data-ajuste>{{#plein}}{{nom}}{{/plein}}{{^plein}}{{t.libre}}{{/plein}}</strong><i data-ajuste>{{categorie}}</i></div>{{/porte}}
{{#tete}}<div class="mini">${mini}<strong data-ajuste>{{nom}}</strong><i data-ajuste>{{categorie}}</i><button type="button" data-eq="epingle:{{id}}" aria-label="{{t.desepingler}} · {{nom}}">${pin}</button></div>{{/tete}}
{{#vides}}<div class="mini libre">${pin}</div>{{/vides}}</header>
{{#tete.length}}${tableau}{{/tete.length}}{{^tete.length}}<p class="vide">{{t.aucun}}</p>{{/tete.length}}
{{/comp}}</section>{{/equipement.tiroir}}`,
  css:commun+bilan.css+`
:host,.carte{pointer-events:none}
:host{z-index:2}
.poignees,.inv,.comp{position:absolute;inset:0;pointer-events:auto}
.poignees,footer{display:flex;align-items:center;justify-content:space-between;gap:14px}
.poignees{inset:auto 50px 23px 881px}
.inv,.comp,#eq-ouvert:checked~.poignees{display:none}
#eq-ouvert:checked~#eq-inv:checked~.inv{display:grid;grid-template-columns:832px 734px}
#eq-ouvert:checked~#eq-comp:checked~.comp{display:block}
.carte .bouton-eq{margin:0 6px;background:url("assets/creation/bouton-brun.webp") center/100% 125% no-repeat;flex:1;height:90px;color:var(--creme);font-weight:bold;font-size:37px;text-shadow:1px 2px 3px #100703;filter:drop-shadow(2px 5px 5px #16090366)}
.carte .rouge{background-image:url("assets/creation/bouton-rouge.webp")}
.carte .retour:before{content:"";display:inline-block;width:25px;height:29px;background:url("assets/kit/fleches/gauche.webp") center/contain no-repeat;vertical-align:middle;margin-right:10px}
footer{position:absolute;bottom:23px;left:45px;right:45px}
.sources,.filtres{display:flex;gap:16px;justify-content:space-between}
.sac{padding:40px 54px}
.sources button{flex:1;height:78px;font-size:45px;font-weight:bold;color:#dbc69f;padding-bottom:13px;border-bottom:1px solid #c89b5c77}
.sources [aria-pressed=true]{color:var(--talon);background:url("assets/kit/ornements/ornement-croix.webp") bottom center/90px auto no-repeat;border-color:var(--talon)}
.filtres{margin:22px 0 24px}
.filtres select{background:#100905a6 url("assets/kit/fleches/bas.webp") right 12px center/30px auto no-repeat;-webkit-appearance:none;appearance:none;width:31%;padding:0 43px 0 14px;height:64px;border:2px solid #ac8547;font-size:31px;border-radius:8px;white-space:nowrap;text-overflow:ellipsis}
.filtres select:nth-child(2){width:34%}
option{background:#28190e;color:var(--creme)}
.grille{display:grid;grid-template-columns:repeat(4,1fr);justify-items:center;row-gap:12px}
.grille .case{width:119px;height:119px}
.pin{display:inline-block;border:2px solid var(--talon);background:#711b16;border-radius:50%;width:40px;height:40px;vertical-align:middle}
.pin:before{content:"";display:block;width:100%;height:100%;background:var(--talon);transform:rotate(36deg);clip-path:polygon(30% 20%,70% 20%,64% 30%,64% 44%,75% 55%,53% 55%,50% 88%,47% 55%,25% 55%,36% 44%,36% 30%)}
.case .pin,.mini button{position:absolute;z-index:2;right:-12px;top:-10px}
.bouton-eq .pin{margin-right:12px}
.selection{text-align:center;margin-top:35px}
.selection h3,.selection>i{display:block;margin:20px auto;color:var(--talon);font-size:35px}
.selection>div{display:flex;justify-content:space-evenly;gap:24px;padding:0 62px}
.selection .case{width:105px;height:105px}
nav{display:flex;justify-content:center;align-items:center;position:absolute;bottom:118px;width:100%;left:0;gap:22px}
nav button{width:39px;height:39px;background:url("assets/kit/fleches/gauche.webp") center/contain no-repeat!important}
nav button:last-child{transform:rotate(180deg)}
nav button[hidden]{display:block!important;visibility:hidden}
.vide{position:absolute;inset:44% 0 auto;text-align:center;font-size:43px;font-style:italic}
.actuel,.impact{position:relative;min-width:0}
.actuel>h3{position:absolute;bottom:45px;width:100%;text-align:center;color:var(--encre-2);font:600 36px var(--police-titre)}
.impact{padding:30px 45px}
.impact h2{height:51px}.impact h2,.impact>i{text-align:center;margin:0 auto;width:85%;color:var(--rouge);font-size:48px}
.impact>i{font-size:32px;color:var(--encre-2);padding:4px 0 13px;border-bottom:2px solid var(--regle);min-height:51px}
.face,.cl{display:grid;grid-template-columns:minmax(0,1.4fr) repeat(2,minmax(0,1fr));align-items:center;text-align:center}
.face{height:157px;font-size:30px;color:var(--encre-2)}
.face>div:first-child,.cl>span:first-child{text-align:left}
.face strong{font-size:36px;color:var(--encre);margin:7px 0}
.face .case{width:112px;height:112px;margin:6px auto 0}
.face small{font-size:29px}
.tableau{position:relative;height:515px}
.tableau nav{bottom:0}
.tableau nav span{margin:0 14px}
.tableau .feuille{display:flow-root}
.tableau.dense .cl{font-size:30px;line-height:29px}
.tableau.dense h3{margin:0;font-size:27px;line-height:30px}
.comp .tableau.dense .cl{font-size:33px;line-height:32px}
.comp .tableau.dense h3{line-height:34px;font-size:29px}
.tableau.dense .cl small{font-size:24px}
.tableau h3{display:flex;align-items:center;gap:15px;margin-top:6px;color:var(--rouge);font:700 29px/34px var(--police-titre)}
.tableau h3:after{margin-left:12px;content:"";flex:1;height:2px;background:var(--regle)}
.cl{font-size:32px;line-height:34px}
.cl:nth-of-type(odd){background:#7441150a}
.cl b,.face>div{min-width:0}
.cl small{font:italic 25px/1 var(--police-texte)}
.cl b:first-of-type{font-weight:500;color:var(--encre-2)}
.comp.papier{background-size:110% 106%}.comp header{display:grid;height:294px;grid-template-columns:320px repeat(4,1fr);padding:26px 23px;text-align:center}
.choix{display:flex;flex-direction:column;align-items:stretch;justify-content:center;gap:8px;padding:12px 19px}
.choix h3{font-size:39px;color:var(--talon)}
.choix .bouton-eq{font-size:32px;max-height:76px}
.mini{position:relative;min-width:0;padding:0 12px;border-left:2px solid #d7ad645a}
.mini .case{width:157px;height:157px;margin:0 auto 8px}
.mini small{display:block;color:var(--talon)}
.mini small+.case{width:123px;height:123px}
.mini strong{font-size:36px}
.mini i{font-size:30px}
.mini button{right:18px;top:3px}
.mini.libre{display:grid;place-items:center;opacity:.45}
.comp .tableau .cl em{font-size:.84em}
.comp .tableau{margin:18px 23px 0;height:582px}
.comp .cl{grid-template-columns:320px repeat(4,minmax(0,1fr));font-size:35px;line-height:38px;border-bottom:1px solid var(--regle)}
.comp .cl>span:first-child,.comp .tableau h3{padding-left:45px}
.comp .cl b:first-of-type{background:#7c481110;font-weight:bold}
.comp>.vide{top:60%}
`
};


// Garder les identifiants des trois blocs pour l'atelier et les événements de la fiche.
function appliquer(data){
  if(!data.blocs.some(b=>b.onglet==="equipement")) return;
  const cases={};
  const ajouter=(id,x,y,t,court="")=>{ cases[id]={x,y,t,...(court?{court}:{})}; };
  ["head","armor","cape","amulet","gloves","belt","pants","boots"].forEach((id,i)=>
    ajouter(id,51+i%4*126,i<4?95:260,112,["Tête","Armure","Cape","Amulette","Gants","Ceinturon","Culotte","Bottes"][i]));
  for(let i=0;i<6;i++) ajouter("ring_"+(i+1),581+i%2*111,88+Math.floor(i/2)*113,98);
  for(const [n,x] of [[1,57],[2,479]]){
    ajouter("weapon_set_"+n+"_main",x,508,141);
    ajouter("weapon_set_"+n+"_off",x+159,508,141);
  }
  for(let i=0;i<4;i++) ajouter("belt_item_"+(i+1),53+129*i,768,112);
  ajouter("mount",625,759,127);
  data.equipement={cases};
  for(const [id,x,w,rendu] of [["e-silhouette",8,832,grille],["e-bilan",840,734,bilan],["e-tiroir",8,1566,tiroir]]){
    Object.assign(data.blocs.find(b=>b.id===id),{x,y:140,w,h:924});
    data.rendus[id]={...rendu,css:rendu===bilan?commun+bilan.css:rendu.css};
  }
}
module.exports=appliquer;
if(require.main===module){
  const fichier=path.resolve(__dirname,"../data/reference/fiche-complete.json");
  const data=JSON.parse(fs.readFileSync(fichier,"utf8"));
  appliquer(data);
  fs.writeFileSync(fichier,JSON.stringify(data,null,1)+"\n");
}
