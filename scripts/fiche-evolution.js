"use strict";

// Registre d’Évolution. Le fond traverse les deux blocs à l’échelle de la toile.
// Son cuir laisse voir la couleur de la culture, le métal et le papier sont opaques.
// node scripts/fiche-evolution.js réexporte cet onglet seul, sans la bible externe.
const commun=`
.carte{background:var(--culture) url("assets/fiche/evolution/registre.webp") no-repeat 0 0/1566px 940px}
.carte [hidden]{display:none}
h3,h4,p,ul{margin:0;padding:0}
[data-mesure]{white-space:nowrap;min-width:0;display:block}
`;
const liste={
  textes:{titre:"Variations",plus_bas:"Page suivante",plus_haut:"Page précédente",attente:"Suivi à venir"},
  html:`{{#evolution}}
<h3>{{t.titre}}</h3>
<div class="bascule">{{#periodes}}<button type="button" class="per{{#actif}} per--actif{{/actif}}" data-periode="{{cle}}" title="{{long}}" aria-pressed="{{#actif}}true{{/actif}}{{^actif}}false{{/actif}}">{{court}}</button>{{/periodes}}</div>
{{#aucune}}<div class="repos"><img src="assets/fiche/competences/grimoire.webp" alt=""><p>{{#suivi}}{{periode}}{{/suivi}}{{^suivi}}{{t.attente}}{{/suivi}}</p></div>{{/aucune}}
{{^aucune}}<div class="zone">
<div class="liste">{{#groupes}}
<button type="button" class="groupe"{{#ouvert}} data-ouvert{{/ouvert}} data-groupe="{{cle}}" aria-expanded="{{#ouvert}}true{{/ouvert}}{{^ouvert}}false{{/ouvert}}"><span class="g-nom" data-mesure>{{nom}}</span><span class="g-compte">{{#hausses}}<span class="g-haut">▲ {{hausses}}</span>{{/hausses}}{{#baisses}}<span class="g-bas">▼ {{baisses}}</span>{{/baisses}}</span></button>
{{#ouvert}}{{#lignes}}<button type="button" class="ligne{{#baisse}} ligne--baisse{{/baisse}}"{{#actif}} data-actif aria-current="true"{{/actif}} data-stat="{{cle}}">
{{#picto}}<img alt="" src="{{picto}}">{{/picto}}<span class="nom" data-mesure>{{nom}}</span><span class="val"><span>{{de}}</span> → <b>{{a}}</b></span><span class="gain">{{delta_txt}}</span></button>{{/lignes}}{{/ouvert}}
{{/groupes}}</div>
<nav hidden><button type="button" data-tour="-1" aria-label="{{t.plus_haut}}"></button><span></span><button type="button" data-tour="1" aria-label="{{t.plus_bas}}"></button></nav>
</div>{{/aucune}}{{/evolution}}`,
  css:commun+`
.carte{padding:42px 25px 28px 32px;color:#ffefcf;text-shadow:0 2px 4px #130a04}
h3{display:flex;align-items:center;justify-content:center;gap:22px;font:700 41px/1.1 var(--police-titre);color:#f6d797}
h3::before,h3::after{content:"";width:114px;height:26px;background:url("assets/kit/ornements/ornement-croix.webp") center/contain no-repeat}
button{color:inherit;text-shadow:inherit;font:inherit;background:none;border:none;padding:0;cursor:pointer}
button:focus-visible{outline:3px solid #f6d797;outline-offset:-3px}
.bascule{position:relative;margin:19px 17px 37px 9px;display:grid;grid-template-columns:repeat(4,1fr)}
.bascule::after,.groupe::after{content:"";position:absolute;left:0;right:0;height:2px;bottom:-24px;background:linear-gradient(90deg,transparent,#d9ac68,transparent)}
.per{position:relative;font-size:32px;line-height:54px;font-weight:500}
.per:not(.per--actif)+.per:not(.per--actif)::before{content:"";position:absolute;left:0;top:7px;bottom:7px;border-left:2px solid #f9d99d88}
.per--actif,.ligne[data-actif]{background:linear-gradient(100deg,#ebb96db0,#fff0cfab,#e2ad5c88),url("assets/fiche/magie/folio.webp") center/130% auto;color:#301a10;font-weight:700;text-shadow:none}
.per--actif{border-radius:8px;box-shadow:inset 0 0 7px 2px #8f541c,0 3px 6px #0009}
.per:not(.per--actif):hover,.groupe:hover,.ligne:hover:not([data-actif]){background-color:#ffe8b220;color:white}
.zone{height:698px}
.groupe,.ligne{width:100%;display:flex;align-items:center;position:relative;font-size:35px;font-weight:700;text-align:left;padding:0 19px;height:70px}
.groupe::before{content:"";width:26px;height:26px;margin-right:18px;background:url("assets/kit/fleches/droite.webp") center/contain no-repeat}
.groupe[data-ouvert]{color:#f6cc82}
.groupe[data-ouvert]::before{background-image:url("assets/kit/fleches/bas.webp")}
.groupe::after{bottom:0;opacity:.67}
.g-nom,.ligne .nom{flex:1}
.g-compte{display:flex;justify-content:flex-end;font-size:29px;white-space:nowrap;margin-left:10px}
.g-compte span+span{margin-left:14px}
.g-haut,.gain{color:#bbdf8f}
.g-bas,.ligne--baisse .gain{color:#ffa59a}
.ligne{height:68px;padding:0 35px 0 54px;font-weight:500;background:#0002;border-bottom:1px solid #edcd8936}
.ligne img{width:52px;height:57px;object-fit:contain;filter:drop-shadow(0 3px 4px #1c080880);margin:0 12px 0 -19px}
.ligne[data-actif]{clip-path:polygon(2% 1%,95% 1%,100% 50%,95% 99%,2% 99%,4% 50%)}
.ligne[data-actif] .gain{color:#205939}
.ligne--baisse[data-actif] .gain{color:#982920}
.val{margin-left:10px;font-size:32px;white-space:nowrap}
.val span{opacity:.83}
.gain{min-width:67px;padding-left:9px;font-weight:700;text-align:right}
nav{display:flex;align-items:center;justify-content:center;gap:22px;height:59px;font-size:28px;color:#f6d797}
nav button{width:60px;height:54px;background:center/36px auto no-repeat url("assets/kit/fleches/bas.webp")}
nav button:first-child{background-image:url("assets/kit/fleches/haut.webp")}
nav button:hover{filter:brightness(1.35)}
.repos{margin-top:145px;text-align:center;color:#f6d797;font:700 36px var(--police-titre)}
.repos img{width:255px;display:block;margin:0 auto 48px}
`
};

const graphe={
  textes:{court:"Autres",autres:"Moyenne des autres",cause:"Cause principale",xp:"XP",echelle:"Évolution en XP",
    vide:"Aucun changement",stable:"Ses valeurs sont restées stables sur cette période.",autre:"Choisissez une période plus longue.",
    aucun:"Aucun relevé",pas_suivi:"Ses progrès ne sont pas encore suivis.",sans_xp:"Aucun relevé d’XP disponible."},
  html:`{{#evolution}}
{{^graphe}}<div class="vide">{{#aucune}}{{#suivi}}<h3>{{t.vide}}</h3><p>{{t.stable}}</p>{{#extensible}}<p>{{t.autre}}</p>{{/extensible}}{{/suivi}}
{{^suivi}}<h3>{{t.aucun}}</h3><p>{{t.pas_suivi}}</p>{{/suivi}}{{/aucune}}
{{^aucune}}<h3>{{selection}}</h3><p>{{t.sans_xp}}</p>{{/aucune}}</div>{{/graphe}}
{{#graphe}}<section class="gr">
<header>{{#icone}}<img src="{{icone}}" alt="">{{/icone}}<div class="qui"><p class="genre" data-mesure>{{genre}}</p><h3 class="nom" data-mesure>{{nom}}</h3></div>
<div class="chiffres"><span>{{de}}</span> → <b>{{a}}</b><strong class="{{#baisse}}baisse{{/baisse}}">{{delta_txt}}</strong></div></header>
<ul class="legende"><li class="l-lui"><b data-mesure>{{prenom}}</b><span>{{xp_txt}} {{t.xp}}</span></li>
{{#compagnie}}<li class="l-autres"><b data-mesure>{{t.autres}}</b><span>{{xp_txt}} {{t.xp}}</span></li>{{/compagnie}}</ul>
<div class="trace" style="width:{{w}}px;height:{{h}}px" tabindex="0" role="group" aria-label="{{t.echelle}}">
{{#graduations}}<span class="grad" style="top:{{y}}px">{{valeur}}</span>{{/graduations}}
<svg viewBox="0 0 {{w}} {{h}}" width="{{w}}" height="{{h}}" aria-hidden="true">
<defs><linearGradient id="ev-aire" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#9d3626" stop-opacity=".26"/><stop offset="1" stop-color="#9d3626" stop-opacity=".04"/></linearGradient></defs>
{{#graduations}}<line class="g-ligne{{#zero}} axe{{/zero}}" x1="0" x2="{{w}}" y1="{{y}}" y2="{{y}}"/>{{/graduations}}
<path class="aire" d="{{aire}}" fill="url(#ev-aire)"/>{{#autres}}<path class="autres" d="{{autres}}"/>{{/autres}}
<path class="lui" d="{{lui}}"/><circle class="point" cx="{{point.x}}" cy="{{point.y}}" r="10"/>
{{#finAutres}}<path class="losange" transform="translate({{x}} {{y}})" d="M0 -10 L10 0 L0 10 L-10 0 Z"/>{{/finAutres}}
</svg>
{{#dates}}<span class="date{{#premier}} debut{{/premier}}{{#dernier}} fin{{/dernier}}" style="left:{{x}}px">{{texte}}</span>{{/dates}}
<div class="repere" hidden><i></i><i></i></div>
<aside class="bulle" hidden aria-live="polite"><h4></h4><div><span data-mesure>{{prenom}}</span><b></b></div><div><span data-mesure>{{t.court}}</span><b></b></div></aside>
</div>
{{#cause}}<aside class="cause"><h4>{{t.cause}}</h4><p><b data-mesure>{{nom}}</b><span>{{part}} %</span></p></aside>{{/cause}}
</section>{{/graphe}}{{/evolution}}`,
  css:commun+`
.carte{--vin:#791e20;--mer:#255666;color:#301a10;background-position:right top;background-color:#f6e2bf}
header{height:198px;padding:48px 78px 0 76px;display:flex;align-items:center;position:relative}
header::after,.cause::before,.vide h3::after{content:"";position:absolute;bottom:0;left:4%;right:4%;height:2px;background:linear-gradient(90deg,transparent,#8e5828,#8e5828,transparent)}
header::before{content:"";position:absolute;left:50%;bottom:-6px;background:#915929;width:13px;height:13px;transform:rotate(45deg)}
header img{margin-right:10px;width:125px;height:125px;object-fit:contain;filter:drop-shadow(0 4px 6px #54251062)}
.qui{flex:1;min-width:0;margin-right:10px}
.genre,.cause h4{font:700 29px/1.3 var(--police-titre);color:#654123}
.nom{font-size:58px;line-height:1.13;color:var(--vin)}
.chiffres{display:flex;align-items:center;font-size:48px;font-weight:500;color:#714724}
.chiffres span{margin-right:15px}.chiffres b{margin-left:15px;font-size:76px;color:#301a10}
.chiffres strong{margin-left:24px;font-size:52px;color:#21603b}
.chiffres .baisse{color:#95271f}
.legende{position:absolute;top:219px;left:65px;right:60px;display:flex;justify-content:center;list-style:none}
.legende li{width:50%;position:relative;padding-left:108px;line-height:1.14;font-size:34px;color:var(--vin)}
.legende li+li{border-left:2px solid #99612770;color:var(--mer)}
.legende b{color:#301a10}
.legende span{font-size:48px;font-weight:700;white-space:nowrap;display:block}
.legende li::before{content:"";position:absolute;top:18px;left:43px;width:47px;border-top:5px solid}
.legende .l-autres::before{border-top-style:dashed}
.l-lui::after{content:"";position:absolute;left:60px;top:13px;width:15px;height:15px;background:currentColor;border-radius:50%}
.legende li:only-child{text-align:center;padding:0}
.legende li:only-child::before,.legende li:only-child::after{display:none}
.trace{position:absolute;top:348px;left:181px;cursor:crosshair;outline-offset:7px}
.trace svg{display:block;overflow:visible}
.grad,.date{font-size:29px;font-weight:500;color:#5a371d;position:absolute;white-space:nowrap;pointer-events:none}
.grad{right:calc(100% + 17px);transform:translateY(-50%)}
.date{top:calc(100% + 11px);transform:translateX(-50%)}
.debut{transform:none}.fin{transform:translateX(-100%)}
.g-ligne{stroke:#89552167;stroke-width:1.6}.axe{stroke:#79481dc5;stroke-width:2}
.lui,.autres{fill:none;stroke:var(--vin);stroke-width:6;stroke-linecap:round;stroke-linejoin:round}
.autres{stroke:var(--mer);stroke-width:5;stroke-dasharray:12 11}
.point{fill:var(--vin);stroke:#fff2c8;stroke-width:3}.losange{fill:var(--mer)}
.cause{position:absolute;top:684px;left:0;right:0;padding:17px 107px 47px;background:radial-gradient(ellipse at center,#ffefce99 33%,transparent 72%)}
.cause::before{top:0;bottom:auto}
.cause p{display:flex;align-items:center;gap:24px;line-height:1.1}
.cause b{flex:1;font-size:39px}.cause span{font-size:54px;font-weight:700;color:var(--vin)}
.vide{margin:300px 60px 0;text-align:center;color:#654123}
.vide h3{position:relative;padding-bottom:38px;color:var(--vin);font:700 51px/1.2 var(--police-titre)}
.vide p{margin-top:27px;font-size:38px}.vide h3+p{font-style:italic}
.repere,.bulle{position:absolute;pointer-events:none}
.repere{top:0;height:100%;border-left:2px dashed #7c4c22}
.repere i{position:absolute;width:22px;height:22px;left:-1px;transform:translate(-50%,-50%);background:var(--vin);border:4px solid #ffefcf;border-radius:50%}
.repere i+i{background:var(--mer)}
.bulle{top:-24px;width:395px;padding:13px 22px 18px;font:700 31px/1.38 var(--police-texte);color:#ffefcf;background:#24190f;border:3px solid #b78b49;border-radius:12px;box-shadow:0 6px 12px #23100866}
.bulle h4{font:700 32px/1.3 var(--police-titre);margin-bottom:7px;text-align:center;color:#f6d797;border-bottom:1px solid #dfb05a}
.bulle div{display:flex;align-items:center;justify-content:space-between}
.bulle b{margin-left:14px;white-space:nowrap;color:#ffd691}.bulle div+div b{color:#a1d6e5}
`
};

function appliquer(data){
  for(const [id,x,w,rendu] of [["ev-liste",8,609,liste],["ev-graphe",617,957,graphe]]){
    Object.assign(data.blocs.find(b=>b.id===id),{x,y:124,w,h:940});
    data.rendus[id]=rendu;
  }
}
module.exports=appliquer;
if(require.main===module){
  const fs=require("node:fs"),fichier=require.resolve("../data/reference/fiche-complete.json");
  const data=JSON.parse(fs.readFileSync(fichier,"utf8"));
  appliquer(data);
  fs.writeFileSync(fichier,JSON.stringify(data,null,1)+"\n");
}
