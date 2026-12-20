"use strict";

// Export de l'onglet Camp. L'établi, ses trois objets et le pourtour du cadran sont peints.
// Le reste (y compris les repères du cadran) est rendu à la taille de l'illustration, en SVG.
// On garde le conseil en texte courant pour qu'une phrase longue puisse occuper deux lignes.
const textes={
  titre:"Artisanat",sur:"sur",moyenne:"Moyenne des autres",court:"Moy.",de:"De",a:"à",
  premier:"er",suivant:"e",sansRang:"—",etendue:"Minimum et maximum des autres"
};
const rang=`{{#rang}}{{rang}}<tspan font-size="68%" dy="-9">{{#premier}}{{t.premier}}{{/premier}}{{^premier}}{{t.suivant}}{{/premier}}</tspan><tspan dy="9"> {{t.sur}} {{sur}}</tspan>{{/rang}}{{^rang}}{{t.sansRang}}{{/rang}}`;
const detail=`{{t.court}} {{moy}} · {{min}}–{{max}}`;
const aide=`{{#autres}}<title>{{nom}} · {{t.moyenne}} {{moy}} · {{t.de}} {{min}} {{t.a}} {{max}}</title>{{/autres}}`;
const focus='{{#autres}}tabindex="0"{{/autres}}';

// Un trait par métier, dans chaque quart du cadran. L'ordre est celui de skills.json.
const traits=[1,-1].flatMap(x=>[1,-1].map(y=>
  `<g transform="translate(812 582) scale(${x} ${y})">
    <path d="M351 210 H255 L205 182 M351 70 H315 L282 98" fill="none" stroke="#c69a55" stroke-width="2"/>
    <path d="M345 210 l6 -6 6 6 -6 6 Z M345 70 l6 -6 6 6 -6 6 Z" fill="#e1b56c"/>
  </g>`)).join("\n");

const html=`{{#camp}}
<section class="atelier">
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1625 968" preserveAspectRatio="none">
    <defs>
      <radialGradient id="jade">
        <stop stop-color="#449b7b" stop-opacity=".25"/><stop offset="1" stop-color="#63c894" stop-opacity=".56"/>
      </radialGradient>
      <radialGradient id="cabochon" cx=".35" cy=".2" r=".8">
        <stop stop-color="#fffadf"/><stop offset=".47" stop-color="#a1f2c5"/><stop offset="1" stop-color="#51b788"/>
      </radialGradient>
    </defs>
    <path d="M560 52 V175 M1060 52 V175" stroke="#ac8245" stroke-width="2" opacity=".76"/>
    <path d="M554 113 l6 -6 6 6 -6 6 Z M1054 113 l6 -6 6 6 -6 6 Z" fill="#e1b56c"/>
    {{#competences}}
    <g class="repere camp" transform="translate({{x}} 116)" ${focus}>
      ${aide}
      <rect x="-140" y="-89" width="280" height="178" fill="transparent"/>
      <text class="libelle" y="{{#suite}}-45{{/suite}}{{^suite}}-23{{/suite}}">{{ligne}}{{#suite}}<tspan x="0" dy="37">{{suite}}</tspan>{{/suite}}</text>
      {{#autres}}
      <text class="score{{#troisChiffres}} triple{{/troisChiffres}}" x="-83" y="62">{{valeur}}</text>
      <path d="M-25 16 V62" stroke="#bf9558" stroke-width="2"/>
      <text class="rang{{#grandeCompagnie}} grand{{/grandeCompagnie}}" x="58" y="50">${rang}</text>
      <text class="detail" x="58" y="32">{{t.court}} {{moy}}<tspan x="58" dy="31">{{min}}–{{max}}</tspan></text>
      {{/autres}}
      {{^autres}}<text class="score" y="62">{{valeur}}</text>{{/autres}}
    </g>
    {{/competences}}
    <g class="artisanat">
      <path d="M458 268 H632 M992 268 H1166" stroke="#bf9558" stroke-width="2"/>
      <path d="M618 268 l8 -6 8 6 -8 6 Z M990 268 l8 -6 8 6 -8 6 Z" fill="#ecc77e"/>
      <text x="765" y="285">{{t.titre}}</text><text class="score" x="927" y="288">{{artisanat}}</text>
    </g>
    {{#roue}}
    ${traits}
    <g transform="translate(812 582) scale(1.295 1.205) rotate(22.5) translate(-320 -310)">
      {{#anneaux}}<polygon class="anneau" points="{{points}}"/>{{/anneaux}}
      {{#rayons}}<line class="rayon" x1="{{cx}}" y1="{{cy}}" x2="{{x}}" y2="{{y}}"/>{{/rayons}}
      {{#bande}}<path class="bande" d="{{bande}}" fill-rule="evenodd"><title>{{t.etendue}}</title></path>{{/bande}}
      <polygon class="lui" points="{{lui}}" fill="url(#jade)"/>
      {{#moy}}<polygon class="moy" points="{{moy}}"/>{{/moy}}
      {{#points}}<circle class="point" cx="{{x}}" cy="{{y}}" r="7" fill="url(#cabochon)"/>{{/points}}
    </g>
    {{/roue}}
    {{#metiers}}
    <g class="repere metier" transform="translate({{x}} {{y}})" ${focus}>
      ${aide}
      <rect x="{{#gauche}}-360{{/gauche}}{{^gauche}}-50{{/gauche}}" y="-62" width="410" height="124" fill="transparent"/>
      <text class="score{{#troisChiffres}} triple{{/troisChiffres}}" y="19">{{valeur}}</text>
      <g text-anchor="{{ancre}}" {{^autres}}transform="translate(0 17)"{{/autres}}>
        <text class="libelle" x="{{texte}}" y="{{#suite}}-28{{/suite}}{{^suite}}-5{{/suite}}">{{ligne}}{{#suite}}<tspan x="{{texte}}" dy="35">{{suite}}</tspan>{{/suite}}</text>
        {{#autres}}
        <text class="rang" x="{{texte}}" y="{{#suite}}45{{/suite}}{{^suite}}36{{/suite}}">${rang}</text>
        <text class="detail" x="{{texte}}" y="{{#suite}}45{{/suite}}{{^suite}}36{{/suite}}">${detail}</text>
        {{/autres}}
      </g>
    </g>
    {{/metiers}}
    {{#roue.moy}}
    <g class="legende">
      <g transform="{{#conseil}}translate(80 268){{/conseil}}{{^conseil}}translate(458 901){{/conseil}}">
        <path class="lui" d="M0 0 H66"/><circle class="point" cx="33" r="8" fill="url(#cabochon)"/>
        <text x="87" y="11" text-anchor="start">{{legende}}</text>
      </g>
      <g transform="{{#conseil}}translate(1195 268){{/conseil}}{{^conseil}}translate(829 901){{/conseil}}">
        <path class="moy" d="M0 0 H66"/><text x="87" y="11" text-anchor="start">{{t.moyenne}}</text>
      </g>
    </g>
    {{/roue.moy}}
  </svg>
  {{#conseil}}<div class="avis"><div><b>{{titre}}</b> · <i>{{texte}}</i></div></div>{{/conseil}}
</section>
{{/camp}}`;

const css=`.atelier{width:100%;height:100%;background:#06211f url("assets/fiche/camp/etabli.png") center/100% 100% no-repeat;color:#ffedc8}
.atelier svg{width:100%;height:100%;display:block;fill:#ffedc8;text-anchor:middle;font:700 36px var(--police-texte);font-variant-numeric:lining-nums}
.atelier text,.avis{text-shadow:0 2px 4px #020f0f}
.artisanat{font-size:52px;fill:var(--or-clair)}
.score{fill:#fff0cd;font-size:61px}
.camp .score{font-size:68px}
.score.triple{font-size:51px}
.rang{fill:#e2c99b;font-size:33px;font-style:italic;font-weight:500}
.rang.grand{font-size:28px}
.detail{display:none;font-size:28px;fill:#f4d396}
.repere[tabindex]{cursor:help;outline:none}
.repere[tabindex]:hover .score,.repere[tabindex]:focus .score{fill:#98efc2}
.repere:hover .rang,.repere:focus .rang{display:none}
.repere:hover .detail,.repere:focus .detail{display:inline}
.anneau,.rayon{stroke:#d9b677;stroke-opacity:.56;stroke-width:1.4;fill:none}
.bande{fill:#f9df97;fill-opacity:.11}
.lui{stroke:#89ebba;stroke-linejoin:round;stroke-width:4}
.moy{fill:none;stroke:#ffdb93;stroke-width:3.5;stroke-dasharray:9 6}
.point{stroke:#123c32;stroke-width:2}
.legende{font-size:31px;font-weight:600}
.avis{position:absolute;left:7%;right:7%;top:87.5%;bottom:2%;display:flex;align-items:center;justify-content:center;text-align:center;font-size:33px;line-height:1.1}
.avis b{color:var(--or-clair)}`;

module.exports=function atelier(fiche){
  const camp=fiche.blocs.find(b=>b.id==="a-camp");
  if(!camp) return;
  Object.assign(camp,{x:8,y:124,w:1566,h:940});
  for(const id of ["a-artisanat","a-conseil"]){
    fiche.blocs=fiche.blocs.filter(b=>b.id!==id);
    delete fiche.rendus[id];
  }
  fiche.rendus[camp.id]={css,html,textes};
};
