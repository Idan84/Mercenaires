"use strict";
// Le dossier des avatars des montures sur Hostinger, media/Avatars_Montures/ (Idan, 2026-12-22 : « comme les avatars de
// mercenaires, un dossier sur le FTP dans lequel le jeu va piocher un truc dispo ») : la mise en ligne n'envoie que des
// fichiers, alors le dossier reçoit un LISEZ-MOI.txt qui rappelle les noms attendus (mounts.json). Le jeu ne lit que les
// images (api/montures.php, game-core/avatar-catalog.js : buildMountAvatarCatalog) ; la mise en ligne n'efface et
// n'écrase jamais rien d'autre dans media/.
// Usage : node scripts/build-mount-avatar-folder.js <dossier du site>   (appelé par scripts/build-site.sh)
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const DOSSIER = "media/Avatars_Montures";
const mounts = JSON.parse(fs.readFileSync(path.join(ROOT, "data/reference/mounts.json"), "utf8")).rows;
// Le nom le plus court qui marche : le code (sans accent, Hostinger), « papillon_telepathe » → « Papillon-telepathe ».
const exemple = code => code.replace(/_/g, "-").replace(/^./, l => l.toUpperCase());

function lisezMoi() {
  return [
    `Avatars des montures — ${DOSSIER}/`,
    "",
    "Un avatar = deux images du même type et du même numéro, comme les avatars des mercenaires :",
    "- Destrier_12.jpg : l'image 9:16",
    "- Destrier_12_square.jpg : l'image carrée",
    "JPG, PNG ou WEBP. Un sous-dossier par type convient aussi (Destriers/12.jpg, Destriers/12_square.jpg).",
    "Le jeu donne à chaque nouvelle monture un avatar de son type que personne n'a encore eu.",
    "",
    "Types (accents, majuscules, tirets et pluriel indifférents) :",
    ...mounts.map(m => `- ${exemple(m.code)}_1.jpg et ${exemple(m.code)}_1_square.jpg : ${m.nom}`),
    "",
    "Vérifier un dépôt : https://bloodandwages.idanwizen.com/api/montures.php",
    ""
  ].join("\n");
}

if (require.main === module) {
  const site = process.argv[2];
  if (!site) throw new Error("Usage : node scripts/build-mount-avatar-folder.js <dossier du site>");
  const dir = path.join(site, DOSSIER);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "LISEZ-MOI.txt"), lisezMoi());
  console.log(`${DOSSIER}/LISEZ-MOI.txt`);
}
module.exports = { DOSSIER, lisezMoi };
