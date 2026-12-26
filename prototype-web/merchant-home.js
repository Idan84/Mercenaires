"use strict";

// V4 validée. Coordonnées des PNG dans le décor 1672 × 941, ombres sous les semelles.
// La pose reste la même pendant tous les rafraîchissements d'une visite.
const merchantHome = (() => {
  const poses = [
    [["01-05-A",900.41,366.06,312.78,469.16,[[1009.15,831.56,51.68],[1070.54,813.54,68.73]]],["01-05-B",966.14,371.72,310.92,466.38,[[1042.05,834.15,49.19],[1117.95,826.26,71.05]]],["01-05-C",1038.39,364.66,310.92,466.38,[[1137.07,826.18,53.56],[1192.63,816.46,71.05]]]],
    [["01-05-A",900.41,366.06,312.78,469.16,[[1009.15,831.56,51.68],[1070.54,813.54,68.73]]],["01-05-B",966.14,371.72,310.92,466.38,[[1042.05,834.15,49.19],[1117.95,826.26,71.05]]],["01-05-C",1038.39,364.66,310.92,466.38,[[1137.07,826.18,53.56],[1192.63,816.46,71.05]]]],
    [["01-05-A",900.41,366.06,312.78,469.16,[[1009.15,831.56,51.68],[1070.54,813.54,68.73]]],["01-05-B",966.14,371.72,310.92,466.38,[[1042.05,834.15,49.19],[1117.95,826.26,71.05]]],["01-05-C",1038.39,364.66,310.92,466.38,[[1137.07,826.18,53.56],[1192.63,816.46,71.05]]]],
    [["01-05-A",900.41,367.06,312.78,469.16,[[1009.15,832.56,51.68],[1070.54,814.54,68.73]]],["01-05-B",966.14,372.72,310.92,466.38,[[1042.05,835.15,49.19],[1117.95,827.26,71.05]]],["01-05-C",1038.39,364.66,310.92,466.38,[[1137.07,826.18,53.56],[1192.63,816.46,71.05]]]],
    [["01-05-A",900.41,366.06,312.78,469.16,[[1009.15,831.56,51.68],[1070.54,813.54,68.73]]],["01-05-B",966.14,371.72,310.92,466.38,[[1042.05,834.15,49.19],[1117.95,826.26,71.05]]],["01-05-C",1038.39,364.66,310.92,466.38,[[1137.07,826.18,53.56],[1192.63,816.46,71.05]]]],
    [["06-09-A",898.95,366.38,311.95,467.92,[[1004.97,828.52,49.9],[1075.03,818.16,68.54]]],["06-09-B",999.93,370.26,313.61,470.41,[[1132.84,835.16,57.33],[1196.85,832.1,66.15]]],["06-09-C",923.17,364.34,311.95,467.92,[[1009.99,826.17,49.35],[1130.01,821.91,72.38]]]],
    [["06-09-A",898.95,364.04,311.95,467.92,[[1004.97,826.17,49.9],[1075.03,815.81,68.54]]],["06-09-B",999.93,370.26,313.61,470.41,[[1132.84,835.16,57.33],[1196.85,832.1,66.15]]],["06-09-C",923.17,364.34,311.95,467.92,[[1009.99,826.17,49.35],[1130.01,821.91,72.38]]]],
    [["06-09-A",898.95,364.04,311.95,467.92,[[1004.97,826.17,49.9],[1075.03,815.81,68.54]]],["06-09-B",999.93,370.26,313.61,470.41,[[1132.84,835.16,57.33],[1196.85,832.1,66.15]]],["06-09-C",923.17,364.34,311.95,467.92,[[1009.99,826.17,49.35],[1130.01,821.91,72.38]]]],
    [["06-09-A",898.95,364.04,311.95,467.92,[[1004.97,826.17,49.9],[1075.03,815.81,68.54]]],["06-09-B",999.93,370.26,313.61,470.41,[[1132.84,835.16,57.33],[1196.85,832.1,66.15]]],["06-09-C",923.17,364.34,311.95,467.92,[[1009.99,826.17,49.35],[1130.01,821.91,72.38]]]],
    [["10-A",898.74,364.54,311.74,467.61,[[1004.69,826.37,49.87],[1075.01,816.32,68.5]]],["10-B",1001.45,374.57,310.71,466.07,[[1133.14,835.18,56.8],[1196.56,832.15,65.54]]],["10-C",922.96,364.35,311.74,467.61,[[1009.72,826.17,49.32],[1129.97,821.91,72.33]]]],
    [["11-15-A",896.74,365.88,309.49,464.23,[[993.46,826.19,47.87],[1086.24,819.24,75.07]]],["11-15-B",943.23,364.35,311.53,467.3,[[1048.8,826.17,48.74],[1121.2,818.26,71.19]]],["11-15-C",975.78,364.83,312.57,468.85,[[1126.26,827.27,49.45],[1153.43,821.47,57.69]]]],
    [["11-15-A",896.74,365.88,309.49,464.23,[[993.46,826.19,47.87],[1086.24,819.24,75.07]]],["11-15-B",943.23,364.35,311.53,467.3,[[1048.8,826.17,48.74],[1121.2,818.26,71.19]]],["11-15-C",975.78,363.73,312.57,468.85,[[1126.26,826.17,49.45],[1153.43,820.37,57.69]]]],
    [["11-15-A",896.74,374.88,309.49,464.23,[[993.46,835.19,47.87],[1086.24,828.24,75.07]]],["11-15-B",943.23,371.4,311.53,467.3,[[1048.8,833.22,48.74],[1121.2,825.31,71.19]]],["11-15-C",975.78,372.73,312.57,468.85,[[1126.26,835.17,49.45],[1153.43,829.37,57.69]]]],
    [["11-15-A",896.74,374.88,309.49,464.23,[[993.46,835.19,47.87],[1086.24,828.24,75.07]]],["11-15-B",943.23,371.4,311.53,467.3,[[1048.8,833.22,48.74],[1121.2,825.31,71.19]]],["11-15-C",975.78,372.73,312.57,468.85,[[1126.26,835.17,49.45],[1153.43,829.37,57.69]]]],
    [["11-15-A",896.74,374.88,309.49,464.23,[[993.46,835.19,47.87],[1086.24,828.24,75.07]]],["11-15-B",943.23,371.4,311.53,467.3,[[1048.8,833.22,48.74],[1121.2,825.31,71.19]]],["11-15-C",975.78,372.73,312.57,468.85,[[1126.26,835.17,49.45],[1153.43,829.37,57.69]]]]
  ];
  const root = "assets/marchands/serge/";
  let pose = 0, trading = false, previous = null;

  function enter() {
    pose = Math.floor(Math.random() * 3);
    trading = false;
    merchantView.who = null;
    renderMerchant();
  }

  function back() {
    if (!trading) return false;
    trading = false;
    renderMerchant();
    return true;
  }

  function scene(level, village) {
    if (!village) return '<image href="' + root + 'wagon.webp" width="1672" height="941"/>';
    const [file,x,y,w,h,feet] = poses[level-1][pose];
    const shadows = feet.map(([cx,cy,rx]) =>
      `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="15" fill="url(#serge-shadow)"/>`).join("");
    return `<image href="${root}Echoppe-${String(level).padStart(2,"0")}.webp" width="1672" height="941"/>
      <defs><radialGradient id="serge-shadow"><stop stop-color="#110800" stop-opacity=".9"/><stop offset="1" stop-opacity="0"/></radialGradient></defs>
      ${shadows}<image href="${root}${file}.webp" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
  }

  // La carte du marchand (Idan, 2026-12-26 : « idem que Cruxor avec la bulle de conversation grisée […] Les titres, c'est
  // Marchand du Village ou Marchand "Culture". On doit avoir l'avatar de Serge. Pour les autres […] on laisse un
  // placeholder ») : son portrait, ses initiales en attendant (doc 18) ; pas de fiche à ouvrir, la discussion grisée.
  function merchantCard(m, local) {
    const initials = String(m.name || "").split(/\s+/).map(w => w[0] || "").join("").slice(0, 2).toUpperCase();
    const avatar = m.portrait ? `<img src="${esc(m.portrait)}" alt="">` : `<span class="cd-initiales">${esc(initials)}</span>`;
    const title = local ? "Marchand du village" : "Marchand " + (m.culture || m.people || "de passage");
    return renderDirectorCard({holder: {id: m.id, name: m.name}, title, avatar, open: "", talk: "disabled"});
  }
  // L'itinérant, dans la liste des autres marchands : le picto de sa culture (Idan, 2026-12-26).
  const culturePicto = m => (typeof renderPicto === "function" && renderPicto("culture", m.culture, {size: "lg", tip: false})) || renderMerchantPortrait(m);

  function render(visit, who, village, itinerant) {
    const sheet = $("merchant-home");
    if (!sheet || document.body.dataset.campScene !== "merchant") return;
    const local = who === "village", seller = visit?.merchant;
    if (previous !== seller?.name) trading = false;
    previous = seller?.name;
    const level = Math.max(1,Math.min(15,Math.trunc(campaignRules().companyRenownLevel(game.campaign)) || 1));
    const art = $("merchant-art"), key = local ? level+"-"+pose : "wagon";
    if (art.dataset.scene !== key) {
      art.innerHTML = scene(level,local);
      art.dataset.scene = key;
    }
    $("merchant-trade").classList.toggle("hidden", !trading);
    sheet.classList.toggle("hidden", false);
    if (!seller) { sheet.innerHTML = "<p>Aucun marchand disponible</p>"; return; }

    const icon = path => `<img alt="" src="assets/${path}.webp">`;
    const balance = icon("hud/pictos-bas/marchand");
    const row = (attr, image, title, detail) =>
      `<button type="button" class="dorm-row" ${attr}><span class="dorm-row-icon">${image}</span>
       <span class="dorm-row-text"><b>${esc(title)}</b>${detail?`<small>${esc(detail)}</small>`:""}</span><span class="dorm-chevron">›</span></button>`;
    const count = (n, noun, suffix) => n+" "+noun+(n>1?"s":"")+" "+suffix;
    const other = local ? itinerant?.merchant : village?.merchant;
    const switcher = other ? `<section class="merchant-others"><h3>${local?"De passage aujourd’hui":"Autres marchands"}</h3>
      ${row('data-merchant-who="'+(local?"itinerant":"village")+'"',local?culturePicto(other):balance,
        other.name,local?(other.culture||other.people||"De passage"):"Marchand du village")}</section>` : "";
    sheet.innerHTML = `<p class="titre-carte">Marchand</p>${merchantCard(seller,local)}
      <div class="dorm-rows">${row('data-shop-open="buy"',icon("intendance/weapon")+icon("intendance/shield"),"Acheter","")}
      ${row('data-shop-open="sell"',icon("hud/picto-or"),"Vendre",count(game.campaign.company.stock?.length||0,"objet","en réserve"))}
      ${local?row('data-shop-open="goods"',icon("hud/picto-bois")+icon("hud/picto-pierre"),"Bois et pierre","Cours du jour"):""}
      ${visit.special?row('data-merchant-talk',icon("creation/discussions-or"),"Parler","Rien que pour vous, capitaine"):""}</div>
      ${switcher}`;
    for(const b of sheet.querySelectorAll("[data-shop-open]")) b.setAttribute("aria-pressed",String(trading&&b.dataset.shopOpen===merchantView.tab));
  }
  document.addEventListener("click", event => {
    const button = event.target.closest?.("[data-shop-open]");
    if (!button) return;
    merchantView.tab = button.dataset.shopOpen;
    if (merchantView.tab === "sell" && game.campaign.company.stock?.some(i=>i.forSale)) merchantView.kind = "sale";
    resetMerchantPage();
    trading = true;
    renderMerchant();
  });
  return {enter,render,back,get trading(){return trading;}};
})();
