"use strict";

// Les compétences à deux étages hors des armes (Idan, 2026-12-31 : « On fait comme pour les armes, on cache le chiffre, on
// le reporte dans la valeur affichée du métier et on s'en servira certainement pour le bonheur. Idem pour compagnon
// animal ») : un métier (skills.craft) et sa catégorie Artisanat (skills.camp) ; une famille d'animaux (skills.animal) et
// sa catégorie Compagnon animal (skills.animal). Comme une arme et sa catégorie (martial.js, weaponValue) : un métier ou
// une famille vaut le sien + celui de sa catégorie, la valeur que les règles lisent déjà (lumber.js, craftSkill ;
// combat-engine.js, la part du cavalier). La catégorie garde sa valeur et son XP, mais le joueur ne la voit plus.
(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.MercenairesSkillCategories=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  // Le groupe des enfants → leur catégorie (son groupe, son nom). Les enfants : les lignes de skills.json qui l'ont pour
  // parent.
  const CATEGORIES=Object.freeze({
    craft:Object.freeze({group:"camp",name:"Artisanat"}),
    animal:Object.freeze({group:"animal",name:"Compagnon animal"})
  });
  // Une catégorie cachée : le groupe de ses enfants ; null pour le reste.
  const childrenGroupOf=(group,name)=>Object.keys(CATEGORIES).find(k=>CATEGORIES[k].group===group&&CATEGORIES[k].name===name)||null;
  const isCategory=(group,name)=>childrenGroupOf(group,name)!==null;
  // La catégorie d'un métier ou d'une famille ; null pour le reste (la catégorie elle-même comprise).
  const categoryOf=(group,name)=>!isCategory(group,name)&&CATEGORIES[group]||null;
  // Sa valeur montrée : la sienne + celle de sa catégorie. valueOf(groupe, nom) : la valeur lue, selon l'appelant.
  function shownValue(group,name,valueOf){
    const category=categoryOf(group,name),own=valueOf(group,name);
    return category&&Number.isFinite(own)?own+(Number(valueOf(category.group,category.name))||0):own;
  }
  return {CATEGORIES,childrenGroupOf,isCategory,categoryOf,shownValue};
});
