"use strict";

// Le livre de comptes d'un mercenaire (Idan, 2026-12-10 : l'onglet Contrat, « une partie salaire et analytique de son
// coût… Je trouve ça drôle dans un jeu de dark fantasy ») : ce qu'il coûte et ce qu'il rapporte à la compagnie, depuis
// son arrivée (pour un membre d'une partie commencée avant : depuis le premier jour suivi).
// - Ce qu'il coûte (« Côté dépenses, pour la rentabilité : l'entretien de sa monture aux Écuries, en plus du salaire et
//   des primes ? oui ! ») : due, ce qui lui est dû chaque jour ou à chaque retour, payé ou non : salary, bonus, upkeep
//   (l'entretien de sa monture).
// - Ce qu'il a touché (« Montant versé depuis le début ») : paid, les salaires et les primes réellement versés, et les
//   remboursements de sa dette ; ce que la caisse lui doit encore se lit dans les dettes (debts.js).
// - Ce qu'il rapporte (« On fait un camembert avec Garde du corps / Maison des plaisirs / Missions (au prorata de l'argent
//   gagné incluant le butin et divisant par le nombre de mercenaires envoyés) ») : earned, missions (la récompense, l'or du
//   coffre et la valeur du butin, partagés entre les mercenaires envoyés), bodyguard (le paiement de la garde, partagé de
//   même), palace (l'or de la Maison des plaisirs), wood et stone (le bois et la pierre de ses corvées, à leur prix du jour :
//   « Bûcheron et mine : Oui, faut le mettre… Il faudra compter à la valeur du jour » ; « Mets 1 PO par unité pour
//   l'instant ») ; goods, leurs quantités.
// - La rentabilité (« en PO par jour ») : (ce qu'il rapporte − ce qu'il coûte) ÷ ses jours suivis.
// Données pures (JSON) sur le mercenaire, mercenary.ledger : {since, due:{…}, paid, earned:{…}, goods:{…}} (PO entières
// ou arrondies au centième pour les parts ; un champ vide n'est pas gardé, la sauvegarde reste légère). Aucune règle de
// jeu : un relevé, que la fiche raconte.
(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.MercenairesLedger=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  const DUE=["salary","bonus","upkeep"];
  const EARNED=["missions","bodyguard","palace","wood","stone","craft"];
  const GOODS=["wood","stone"];
  const round=x=>Math.round((Number(x)||0)*100)/100;
  const sum=obj=>Object.values(obj||{}).reduce((a,b)=>a+(Number(b)||0),0);

  function createLedgerRules(){
    // Son livre, ouvert au premier jour suivi (son arrivée, ou le premier relevé d'une partie d'avant).
    function ledgerOf(mercenary,day=1){
      if(!mercenary) return null;
      const l=mercenary.ledger;
      if(l&&typeof l==="object"&&Number.isFinite(Number(l.since))) return l;
      mercenary.ledger={since:Number(day)||1};
      return mercenary.ledger;
    }
    const start=(mercenary,day)=>{ if(mercenary){ delete mercenary.ledger; ledgerOf(mercenary,day); } return mercenary?.ledger||null; };
    function addTo(mercenary,day,field,key,amount){
      const n=round(amount),l=n?ledgerOf(mercenary,day):null;
      if(!l) return;
      const bag=l[field]||(l[field]={});
      bag[key]=round((Number(bag[key])||0)+n);
    }
    function addDue(mercenary,kind,amount,day){ if(DUE.includes(kind)&&amount>0) addTo(mercenary,day,"due",kind,amount); }
    function addPaid(mercenary,amount,day){ const l=amount>0?ledgerOf(mercenary,day):null; if(l) l.paid=round((Number(l.paid)||0)+amount); }
    function addEarned(mercenary,source,amount,day){ if(EARNED.includes(source)&&amount>0) addTo(mercenary,day,"earned",source,amount); }
    function addGoods(mercenary,resource,amount,day){ if(GOODS.includes(resource)&&amount>0) addTo(mercenary,day,"goods",resource,amount); }
    // Une somme partagée entre plusieurs (une mission, une garde) : la même part à chacun.
    function share(members,source,amount,day,count=members.length){
      const n=Math.max(1,Number(count)||members.length||1);
      for(const m of members||[]) addEarned(m,source,amount/n,day);
    }

    // Le résumé pour la fiche : ce qu'il a coûté, touché, rapporté (et par source), produit ; ses jours suivis ; sa
    // rentabilité en PO par jour (null s'il n'a ni coûté ni rapporté).
    function summary(mercenary,day){
      const l=mercenary?.ledger;
      if(!l||!Number.isFinite(Number(l.since))) return null;
      const days=Math.max(1,(Number(day)||0)-(Number(l.since)||1)+1);
      const cost=round(sum(l.due)),earned=round(sum(l.earned));
      return {since:l.since,days,cost,paid:round(l.paid),earned,
        due:Object.fromEntries(DUE.map(k=>[k,round(l.due?.[k])])),
        sources:Object.fromEntries(EARNED.map(k=>[k,round(l.earned?.[k])])),
        goods:Object.fromEntries(GOODS.map(k=>[k,round(l.goods?.[k])])),
        perDay:cost||earned?round((earned-cost)/days):null};
    }

    return {DUE,EARNED,GOODS,ledgerOf,start,addDue,addPaid,addEarned,addGoods,share,summary};
  }

  return {DUE,EARNED,GOODS,createLedgerRules};
});
