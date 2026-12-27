"use strict";

// Comparer l'équipement (Idan, 2026-12-21 : l'onglet Équipement de la fiche complète ; « il manque une partie comparaison
// des dégâts » ; « On est certain que toutes les caracs sont bien listées dans la comparaison ? » ; « Garde corrosif »).
// Ce qu'un objet change chez un mercenaire : l'objet est essayé à sa place sur une copie (rien ne bouge), et chaque valeur
// est lue là où le combat la calcule : les dégâts du set 1 et les effets de l'équipement (equipment-effects.js), la
// résistance de l'armure (combat-engine.js), la gêne aux sorts qui reste après la Magie en armure (magic.js) ; le maniement
// d'une arme et le Corrosif d'une armure, sur la carte de l'objet (item-card.js).
// Une ligne : {groupe, cle, nom, valeur, forme} ; forme : « nombre » (plus haut, mieux), « plage » ([min, max] : les
// dégâts), « portee » ([min, max] en cases), « prise » (la prise de l'arme), « pourcent » (un pourcentage, et son signe),
// « oui » (un trait de l'arme). Les mots à l'écran : full-sheet-view.js et character-sheet-copy.json (equipement).
(function(root,factory){
  // Les armes : bouclier, deux mains (martial.js).
  const martial=typeof module!=="undefined"&&module.exports?require("./martial.js"):root.MercenairesMartial;
  const api=factory(martial);
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.MercenairesEquipmentCompare=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(Martial){
  // Les groupes, dans l'ordre de la comparaison.
  // La protection de l'armure rejoint les résistances (Idan, 2026-12-24 : « On fusionne »).
  const GROUPES=["degats","maniement","resistances","handicap","caracs"];
  // Plus de Puissance ni de Pénétration d'armure (Idan, 2026-12-24) : la Précision (Toucher), le Critique (Idan,
  // 2026-12-24 : « On ajoute une ligne Critique % »), puis les Dégâts.
  const DEGATS=["precision","critique","degats"];
  // Les noms des lignes de dégâts et de la portée (le bilan les reprend).
  const NOMS={precision:"Précision",critique:"Critique",degats:"Dégâts",portee:"Portée"};
  // Les résistances, dans l'ordre de la fiche : les trois types physiques (armure portée et Endurance comprises), puis
  // les éléments ; l'acide après eux.
  const RESISTANCES={"Résistance au tranchant":"Tranchant","Résistance au perforant":"Perforant","Résistance au contondant":"Contondant",
    "Résistance au feu":"Feu","Résistance au froid":"Froid","Résistance à la foudre":"Foudre","Résistance au poison":"Poison"};
  const ORDRE_RESISTANCES=[...Object.keys(RESISTANCES).map(nom=>"resistance:"+nom),"resistance:acide"];
  const HANDICAP=["Vitesse","Esquive","Discrétion","Initiative","Magie"];
  // Les traits d'une arme (item-card.js) : oui ou non.
  const TRAITS=[["counterCharge","Contre-charge"],["chainShots","Tirs enchaînés"],["reload","Recharge"],["area","Attaque de zone"],
    ["poison","Poison"],["forceAtRange","Force au tir"]];
  // L'emplacement d'un objet, par type (equipment-deals.js, slotAccepts) ; une arme : la main principale du set 1, un
  // bouclier la main secondaire ; une bague, une fiole : la première place libre.
  const PAR_TYPE={armor:"armor",helmet:"head",boots:"boots",belt:"belt",amulet:"amulet",cape:"cape",gloves:"gloves",pants:"pants",
    mount:"mount"};
  const BAGUES=["ring_1","ring_2","ring_3","ring_4","ring_5","ring_6"];
  const POCHES=["belt_item_1","belt_item_2","belt_item_3","belt_item_4"];
  const arrondi=v=>Math.round(Number(v)||0);
  const pareil=(a,b)=>JSON.stringify(a??null)===JSON.stringify(b??null);

  function createEquipmentCompare({engine,effects,magic=null,cards=null}={}){
    const unite=c=>({character:c,activeSet:1});
    const carte=item=>item&&cards?cards.card(item):null;
    const slots=c=>c?.equipment?.slots||{};
    const porteDans=(c,slot)=>{ const id=slots(c)[slot];return id==null?null:(c.items||[]).find(x=>String(x.id)===String(id))||null; };
    const bouclier=item=>Martial.isShield({category:carte(item)?.category||item?.category});
    const deuxMains=item=>Martial.isTwoHanded({grip:carte(item)?.grip||item?.grip});

    // Où l'essayer.
    function emplacement(c,item){
      if(!item) return null;
      if(item.itemType==="weapon") return bouclier(item)?"weapon_set_1_off":"weapon_set_1_main";
      if(item.itemType==="ring") return BAGUES.find(s=>!slots(c)[s])||BAGUES[0];
      if(item.itemType==="potion") return POCHES.find(s=>!slots(c)[s])||POCHES[0];
      return PAR_TYPE[item.itemType]||null;
    }

    // Une copie du mercenaire, l'objet à sa place (le sien, déplacé ; un autre, ajouté) ; une arme à deux mains libère la
    // main secondaire, une main secondaire libère une arme à deux mains.
    function essayer(c,slot,item){
      const k=JSON.parse(JSON.stringify(c));
      const s=k.equipment=k.equipment||{};s.slots={...(s.slots||{})};
      for(const [cle,id] of Object.entries(s.slots)) if(id!=null&&String(id)===String(item.id)) s.slots[cle]=null;
      if(!(k.items||[]).some(x=>String(x.id)===String(item.id))) k.items=[...(k.items||[]),{...JSON.parse(JSON.stringify(item)),owner:c.id}];
      s.slots[slot]=item.id;
      const m=String(slot).match(/^weapon_set_(\d)_(main|off)$/);
      if(m&&m[2]==="main"&&deuxMains(item)) s.slots[`weapon_set_${m[1]}_off`]=null;
      if(m&&m[2]==="off"&&deuxMains(porteDans(k,`weapon_set_${m[1]}_main`))) s.slots[`weapon_set_${m[1]}_main`]=null;
      return k;
    }

    // Toutes ses valeurs, équipement compris : Map clé → ligne.
    function mesure(c){
      const lignes=new Map(),pose=(groupe,cle,nom,valeur,extra={})=>lignes.set(cle,{groupe,cle,nom,valeur,forme:"nombre",...extra});
      // Dégâts : l'arme principale du set 1 (ses poings, sans arme).
      const coup=(effects.attacks(c)||[]).find(s=>s.set===1)?.strikes?.find(t=>t.hand!=="off");
      if(coup){
        pose("degats","precision",NOMS.precision,arrondi(coup.precision));
        pose("degats","critique",NOMS.critique,Math.round(coup.critical*10)/10,{forme:"pourcent"});
        pose("degats","degats",NOMS.degats,[arrondi(coup.min),arrondi(coup.max)],{forme:"plage",types:coup.types.map(t=>String(t.type).toLowerCase())});
      }
      // L'acide (Corrosif) : seule l'armure en protège, en %, comme le feu, le froid et la foudre (gemme d'Acide,
      // combat-engine.js) ; il passe donc dans les résistances, « Acide » (Idan, 2026-12-24 : « Vers Résistances »).
      const corrosif=carte(engine.armorItem(unite(c)))?.resistances?.find(r=>r.type==="Corrosif");
      // Les effets de l'équipement (base : sans lui) : résistances, handicaps, caractéristiques, écoles de magie.
      for(const [nom,e] of Object.entries(effects.effects(c)||{})){
        const extra={base:arrondi(e?.base)};
        if(RESISTANCES[nom]) pose("resistances","resistance:"+nom,RESISTANCES[nom],arrondi(e?.value),extra);
        else pose(HANDICAP.includes(nom)?"handicap":"caracs",nom,nom,arrondi(e?.value),extra);
      }
      // L'acide, après le feu, le froid et la foudre.
      pose("resistances","resistance:acide","Acide",corrosif?arrondi(corrosif.value):0,{base:0});
      // Magie : la gêne aux sorts de l'armure, du bouclier et du casque, moins sa Magie en armure (magic.js).
      if(magic) pose("handicap","Magie","Magie",-arrondi(magic.armorPenalty(unite(c))),{base:0});
      // Affinité (le Slip d'Affinité, en points ; hors combat).
      if(!lignes.has("Affinité")&&engine.statWithGear) pose("caracs","Affinité","Affinité",arrondi(engine.statWithGear(unite(c),"Affinité")));
      return lignes;
    }

    // Le maniement d'une arme (sa carte) : portée, prise, charge, blocage, parade, aura, bouclier adverse, traits.
    function maniement(item){
      const k=carte(item),lignes=new Map();
      if(k?.kind!=="weapon") return lignes;
      // signe : devant le pourcentage (« +12 % » de charge, « 20 % » de parade, « −20 % » au blocage du bouclier adverse).
      const pose=(cle,nom,valeur,forme,signe="")=>lignes.set(cle,{groupe:"maniement",cle,nom,valeur,forme,signe});
      pose("portee",NOMS.portee,[k.range.min,k.range.max],"portee");
      pose("prise","Prise",k.grip||null,"prise");
      if(k.charge) pose("charge","Charge",Math.round(k.charge*10)/10,"pourcent","+");
      if(k.block) pose("blocage","Blocage",Math.round(k.block*10)/10,"pourcent","+");
      if(k.parry) pose("parade","Parade",k.parry.chance,"pourcent");
      if(k.aura) pose("aura",k.aura.name,k.aura.percent,"pourcent","+");
      if(k.blockCut) pose("bouclier-adverse","Bouclier adverse",k.blockCut,"pourcent","−");
      for(const [cle,nom] of TRAITS) if(k[cle]) pose(cle,nom,true,"oui");
      return lignes;
    }

    // Ce qu'il porte, puis les objets essayés (un ou plusieurs, du même emplacement) : les lignes qui changent, par groupe.
    function comparer(c,objets){
      const liste=(objets||[]).filter(Boolean);
      const slot=liste.length?emplacement(c,liste[0]):null;
      const porte=slot?porteDans(c,slot):null;
      const base=new Map([...mesure(c),...maniement(porte)]);
      const essais=liste.map(o=>new Map([...mesure(essayer(c,emplacement(c,o)||slot,o)),...maniement(o)]));
      const lignes=new Map([...base]);
      for(const e of essais) for(const [cle,l] of e) if(!lignes.has(cle)) lignes.set(cle,l);
      const bouge=cle=>essais.some(e=>!pareil(e.get(cle)?.valeur,base.get(cle)?.valeur));
      const ordre=(groupe,cles)=>groupe==="degats"?DEGATS.filter(k=>cles.includes(k))
        :groupe==="handicap"?HANDICAP.filter(k=>cles.includes(k))
        :groupe==="resistances"?ORDRE_RESISTANCES.filter(k=>cles.includes(k)):cles;
      const groupes=GROUPES.map(groupe=>{
        const cles=ordre(groupe,[...lignes.values()].filter(l=>l.groupe===groupe&&bouge(l.cle)).map(l=>l.cle));
        return {groupe,lignes:cles.map(cle=>({...lignes.get(cle),porte:base.get(cle)?.valeur??null,valeurs:essais.map(e=>e.get(cle)?.valeur??null),
          types:base.get(cle)?.types||null,types_essais:essais.map(e=>e.get(cle)?.types||null)}))};
      }).filter(g=>g.lignes.length);
      return {slot,porte,objets:liste,groupes};
    }

    // Le bilan de ce qu'il porte : les dégâts de chaque set (et la portée de son arme), puis résistances (la protection de
    // l'armure comprise) et handicap, avec ce que l'équipement y ajoute ou retire (valeur − base).
    function bilan(c){
      const sets=(effects.attacks(c)||[]).map(s=>({set:s.set,coup:s.strikes.find(t=>t.hand!=="off")})).filter(s=>s.coup).map(({set,coup})=>{
        const arme=porteDans(c,`weapon_set_${set}_main`);
        return {set,nom:coup.name,precision:arrondi(coup.precision),critique:Math.round(coup.critical*10)/10,
          critiques:(coup.criticals||[]).map(x=>({type:String(x.type).toLowerCase(),chance:Math.round(x.chance*10)/10})),
          degats:[arrondi(coup.min),arrondi(coup.max)],
          types:coup.types.map(t=>String(t.type).toLowerCase()),portee:maniement(arme).get("portee")?.valeur||[1,1]};
      });
      const m=mesure(c),resistances=ORDRE_RESISTANCES.map(k=>m.get(k)).filter(l=>l&&l.nom!=="Poison");
      return {sets,resistances,
        handicap:HANDICAP.map(k=>m.get(k)).filter(Boolean)};
    }

    return {GROUPES,NOMS,emplacement,essayer,mesure,maniement,comparer,bilan,porteDans};
  }

  return {createEquipmentCompare};
});
