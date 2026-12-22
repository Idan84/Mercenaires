"use strict";
// Le dossier des PNG d'équipement sur Hostinger, media/Equipements_PNG/ (Idan, 2026-12-22 : « Comment je fais pour
// remplacer rapidement tous les JPEG d'équipement par des PNG ? ») : la mise en ligne n'envoie que des fichiers, alors
// le dossier reçoit un LISEZ-MOI.txt qui rappelle les noms attendus, avec un exemple par famille tiré des masters
// actuels (assets-src/Equipements/). api/equipements-png.php liste le dossier ; scripts/integrer-depots.js intègre les
// PNG. La mise en ligne n'efface et n'écrase jamais rien d'autre dans media/.
// Usage : node scripts/build-equipment-png-folder.js <dossier du site>   (appelé par scripts/build-site.sh)
const fs = require("node:fs");
const path = require("node:path");
const Equipment = require("./build-equipment.js");

const DOSSIER = "media/Equipements_PNG";

function lisezMoi() {
  const exemples = Equipment.families.map(f => {
    const master = Equipment.masters(f.dir)[0];
    // Sans horodatage, accent ni apostrophe : « Gants_de_dextérité_T1_20261024175252 » → « Gants_de_dexterite_T1 ».
    const nom = master && path.parse(master).name.replace(/[ _-]+\d{6,}$/, "").normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "").replace(/['’]/g, "_");
    return `- ${f.dir}/${nom ? nom + ".png" : "…"}`;
  });
  return [
    `PNG d'équipement — ${DOSSIER}/`,
    "",
    "Un PNG transparent remplace l'image d'un objet dans le jeu. Dépose-les ici, puis dis à JC « regarde les PNG » :",
    "il les vérifie (carré, 512 px au moins, fond transparent, pas de liseré vert, même cadrage), remplace le JPEG,",
    "t'envoie le rapport avant / après, et les met en ligne quand tu dis « Mettre en ligne ».",
    "",
    "Le nom : l'objet et son tier, comme les images actuelles. Accents, majuscules, petits mots (de, d', du…) et ordre",
    "indifférents : Hache_guerre_2.png, Hache de guerre T2.png et hache-de-guerre-2.png désignent la même image.",
    "Tout en vrac ici, ou un sous-dossier par famille (exemples tirés des images actuelles) :",
    ...exemples,
    "",
    "Un objet sans PNG garde son JPEG.",
    "Les PNG peuvent rester ici : un fichier déjà intégré n'est repris que s'il change.",
    "",
    "Vérifier un dépôt : https://bloodandwages.idanwizen.com/api/equipements-png.php",
    ""
  ].join("\n");
}

if (require.main === module) {
  const site = process.argv[2];
  if (!site) throw new Error("Usage : node scripts/build-equipment-png-folder.js <dossier du site>");
  const dir = path.join(site, DOSSIER);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "LISEZ-MOI.txt"), lisezMoi());
  console.log(`${DOSSIER}/LISEZ-MOI.txt`);
}
module.exports = { DOSSIER, lisezMoi };
