// Rendu de référence du socle ennemi par défaut, indépendant du moteur de combat.
function dessinerEcu(canvas, images, rang, nombre, pictos = []) {
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, 650, 1100);
  ctx.drawImage(images.cadre, 49, 76);
  if (images.avatar) {
    ctx.save();
    // Contour intérieur de l'écu V4, dans les coordonnées de la planche d'origine.
    ctx.translate(49, 76);
    ctx.scale(1.92, 1.92);
    ctx.translate(-1010 / 1.92, 0);
    ctx.clip(new Path2D("M567 77 Q630 77 672 40 Q710 77 773 77 Q777 310 670 427 Q558 314 567 77Z"));
    const h = 390;
    const w = h * 9 / 16 / Math.cos(19 * Math.PI / 180);
    ctx.drawImage(images.avatar, 670 - w / 2, 36, w, h);
    ctx.restore();
  }
  if (rang > 1) ctx.drawImage(images['rang-' + rang], 0, 0);
  for (let i = 0; i < nombre; i++) {
    const d = 116 * (i - (nombre - 1) / 2);
    const x = 325 + d, y = 80 + 0.39 * Math.abs(d);
    ctx.save();
    ctx.shadowColor = "#080401";
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 3;
    ctx.drawImage(images.hex, x - 55, y - 63, 110, 126);
    ctx.restore();
    if (pictos[i]) ctx.drawImage(pictos[i], x - 38, y - 38, 76, 76);
  }
}
