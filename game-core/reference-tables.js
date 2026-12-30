"use strict";

// Les constantes de formula-constants.json, lues d'une seule façon (inventaire d'uniformisation, A15 : la lecture était
// recopiée dans une quarantaine de fichiers). constant(reference, code, fallback) : la valeur de la ligne, fallback si
// elle manque ou n'est pas un nombre ; lue à chaque appel. constants(reference) : la même, pour une table donnée.
(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.MercenairesTables=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  const rows=table=>Array.isArray(table)?table:Array.isArray(table?.rows)?table.rows:[];
  function constant(reference,code,fallback){
    const value=Number(rows(reference?.formulaConstants).find(r=>r.code===code)?.valeur);
    return Number.isFinite(value)?value:fallback;
  }
  const constants=reference=>(code,fallback)=>constant(reference,code,fallback);
  return {constant,constants};
});
