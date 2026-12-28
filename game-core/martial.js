"use strict";

// Les armes, leurs catégories et les styles de combat (skills.json ; doc 03, doc 05) : une seule lecture pour la
// progression, la génération, le style de combat, l'historique des progrès, les tags et la fiche (audit, Idan,
// 2026-12-27 : la liste des styles était recopiée dans 4 modules, la valeur d'une arme calculée à 5 endroits).
(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.MercenairesMartial=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  // Les styles de combat (Combat à une main les rejoint, Idan, 2026-11-02 ; Boucliers en fait partie) : ils progressent
  // l'un au détriment des autres et ne sont pas des catégories d'armes. L'ordre d'affichage de la fiche est celui de
  // character-sheet-copy.json (skills_layout.styles_de_combat), qui reprend ces quatre noms (tests/regles-uniques).
  const STYLES=Object.freeze(["Combat à une main","Combat à deux mains","Combat à deux armes","Boucliers"]);
  const isStyle=name=>STYLES.includes(name);
  // Un bouclier : une arme de la catégorie Boucliers. weapon : sa ligne de weapons.json (domaine) ou l'objet (category).
  const isShield=weapon=>String(weapon?.domaine??weapon?.category??"").includes("Boucliers");
  // Une arme à deux mains (prise « 2 mains » ; l'objet : grip) : elle prend aussi la main secondaire. « Au choix » se tient
  // à une ou deux mains selon la main secondaire (combat-engine.js, usesTwoHands).
  const isTwoHanded=weapon=>(weapon?.prise??weapon?.grip)==="2 mains";

  function createMartial(reference){
    const rows=reference?.skills?.rows||[];
    // Une arme : une sous-catégorie du domaine Martial ; sa catégorie : son parent (un bouclier : Boucliers).
    const FAMILY=new Map(rows.filter(r=>/Martial/.test(String(r.domaine||""))&&r.niveau==="Sous-catégorie"&&r.parent)
      .map(r=>[r.nom,r.parent]));
    const familyOf=name=>FAMILY.get(name)||null;
    const isWeapon=name=>FAMILY.has(name);
    const weapons=()=>[...FAMILY.keys()];
    // La valeur d'une arme (doc 03 ; Idan, 2026-11-23 : « on affiche uniquement l'arme avec la valeur arme+cat ») : sa
    // maîtrise + celle de sa catégorie. valueOf(nom) : la valeur lue, selon l'appelant (stockée, ou équipement compris).
    const weaponValue=(name,valueOf)=>valueOf(name)+(isWeapon(name)?valueOf(familyOf(name)):0);
    return {STYLES,isStyle,isShield,isTwoHanded,familyOf,isWeapon,weapons,weaponValue};
  }

  return {STYLES,isStyle,isShield,isTwoHanded,createMartial};
});
