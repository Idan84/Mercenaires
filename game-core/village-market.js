"use strict";

// Le marchand du village (doc 18 §13 ; Idan, 2026-12-23) : Serge Quivantou, toujours là.
// - Son étal : chaque matin, 10 objets différents (village.stock.size), d'une famille d'équipement tirée au hasard puis
//   d'un objet de cette famille (ni manuel, ni monture, ni fiole) ; le tier selon le niveau d'étoiles de la renommée
//   (1 à 15) : T1 sous 5, T2 de 5 à 9, T3 à partir de 10 (village.stock.t2_from, t3_from). Chaque objet se vend une fois.
// - Ses potions (Idan, 2027-01-02 : « Mets lui les potions T1 ») : en plus, chaque matin, une de chaque potion de sa
//   liste (village-merchant.json, potions), toujours au même tier (T1), quelle que soit la renommée.
// - Ses prix : il vend à la valeur cachée (item-value.js) × 1,5 et rachète à × 0,3 (village.price.*), sans affinité,
//   donc sans intendant (chez les itinérants, l'intendant négocie grâce à son affinité avec le marchand).
// - Le bois et la pierre : par lots de 100 (village.resources.lot), sans limite, au cours du jour ; il rachète 5 % sous
//   le cours (village.resources.fee). Un lot = 100 × cours, arrondi au PO.
// - Le cours, chacun le sien : au jour 1, le bois 1 PO, la pierre 2 PO ; puis une tendance de 7 à 21 jours, à la hausse ou
//   à la baisse (une chance sur deux), et chaque jour une baisse de 3 à 10 % ou une hausse de 3 à 12 % ; à la fin, une
//   autre tendance. Jamais sous 0,1 PO ni au-dessus de 5 000 PO l'unité : à une borne, la tendance repart dans l'autre
//   sens pendant 21 jours (village.course.*).
// - Son avis du jour, pour chacun : ce que fera le cours demain ; il dit l'inverse dans 60 % des cas, ne se prononce pas
//   dans 20 % et a raison dans 20 % (village.opinion.*). Ses répliques : village-merchant.json.
// Dans la page, il se charge avant campaign.js, et stars.js après : ses modules se lisent à la création des règles.
(function(root,factory){
  const deps=typeof module!=="undefined"&&module.exports
    ?{itemValue:require("./item-value.js"),stars:require("./stars.js"),words:require("./recruit-dialogue.js")}
    :{get itemValue(){ return root.MercenairesItemValue; },get stars(){ return root.MercenairesStars; },
      get words(){ return root.MercenairesRecruitDialogue; }};
  const api=factory(deps);
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.MercenairesVillageMarket=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(deps){
  // Les constantes de formula-constants.json (reference-tables.js).
  const Tables=globalThis.MercenairesTables||require("./reference-tables.js");
  // Les tirages au hasard (random.js).
  const Random=globalThis.MercenairesRandom||require("./random.js");
  const rows=data=>Array.isArray(data)?data:(data?.rows||[]);
  const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
  const RESOURCES=["wood","stone"];
  // Les familles de l'étal (comme l'objet « rien que pour toi » des itinérants) : type d'objet et référentiel.
  const FAMILIES=[["weapon","weapons"],["armor","baseArmors"],["helmet","helmets"],["boots","boots"],["belt","belts"],
    ["amulet","amulets"],["cape","capes"],["gloves","gloves"],["pants","pants"],["ring","rings"]];

  // reference : data/reference/ ; generator : createGenerator(...) (createItemByName).
  function createVillageMarket({reference,generator,random=Math.random}={}){
    const constant=Tables.constants(reference);
    const C={
      stockSize:constant("village.stock.size",10),
      t2From:constant("village.stock.t2_from",5),
      t3From:constant("village.stock.t3_from",10),
      sell:constant("village.price.sell",1.5),
      buyback:constant("village.price.buyback",0.3),
      lot:constant("village.resources.lot",100),
      fee:constant("village.resources.fee",0.05),
      start:{wood:constant("village.course.wood_start",1),stone:constant("village.course.stone_start",2)},
      trendMin:constant("village.course.trend_min_days",7),
      trendMax:constant("village.course.trend_max_days",21),
      downMin:constant("village.course.down_min",0.03),
      downMax:constant("village.course.down_max",0.1),
      upMin:constant("village.course.up_min",0.03),
      upMax:constant("village.course.up_max",0.12),
      floor:constant("village.course.floor",0.1),
      ceiling:constant("village.course.ceiling",5000),
      forcedDays:constant("village.course.forced_days",21),
      wrong:constant("village.opinion.wrong",0.6),
      none:constant("village.opinion.none",0.2)
    };
    const copy=reference?.villageMerchant||{};
    const values=deps.itemValue.createItemValues({reference});
    const starRules=deps.stars.createStarRules({reference});
    const levelOf=renown=>clamp(Number(starRules.company(renown)?.level)||1,1,Math.max(1,starRules.rows.length));
    const uniform=(min,max)=>min+random()*(max-min);
    const pick=list=>Random.pick(list,random)??list[0];
    const merchant={id:"village",name:copy.nom||"Serge Quivantou",sex:copy.sexe||"homme",portrait:copy.portrait||null};

    // ---- Le cours ----
    function drawTrend(){
      return {dir:random()<0.5?1:-1,left:C.trendMin+Math.floor(random()*(C.trendMax-C.trendMin+1))};
    }
    // Son avis sur demain : l'inverse (60 %), ni oui ni non (20 %), juste (20 %) ; la réplique tirée parmi les siennes.
    function drawOpinion(dir){
      const r=random();
      const says=r<C.wrong?(dir>0?"down":"up"):r<C.wrong+C.none?"none":(dir>0?"up":"down");
      const lines=rows(copy.repliques?.[says==="up"?"hausse":says==="down"?"baisse":"neutre"]);
      return {says,line:lines.length?Math.floor(random()*lines.length):0};
    }
    function villageOf(state){
      if(!state.village) state.village={};
      const v=state.village;
      if(!v.courses){
        v.courses={day:state.day};
        for(const res of RESOURCES){
          const trend=drawTrend();
          v.courses[res]={price:C.start[res],change:0,trend,opinion:drawOpinion(trend.dir)};
        }
      }
      return v;
    }
    // Un jour de plus : le mouvement de sa tendance ; à une borne, 21 jours dans l'autre sens ; au bout, une autre.
    function step(course){
      if(!course.trend||course.trend.left<=0) course.trend=drawTrend();
      const t=course.trend,change=t.dir>0?uniform(C.upMin,C.upMax):-uniform(C.downMin,C.downMax);
      let price=course.price*(1+change);
      t.left-=1;
      if(price<=C.floor){ price=C.floor; course.trend={dir:1,left:C.forcedDays,forced:true}; }
      else if(price>=C.ceiling){ price=C.ceiling; course.trend={dir:-1,left:C.forcedDays,forced:true}; }
      else if(t.left<=0) course.trend=drawTrend();
      course.price=Math.round(price*10000)/10000;
      course.change=change;
      course.opinion=drawOpinion(course.trend.dir);
    }
    // Les cours suivent le jour de la campagne (un pas par jour écoulé).
    function advance(state){
      const courses=villageOf(state).courses;
      while(courses.day<state.day){
        for(const res of RESOURCES) step(courses[res]);
        courses.day+=1;
      }
      return courses;
    }
    const price=(state,res)=>advance(state)[res]?.price??C.start[res]??1;
    const lotPrice=unit=>Math.max(1,Math.round(unit*C.lot));
    const lotBuyback=unit=>Math.max(1,Math.round(unit*C.lot*(1-C.fee)));
    const stockKey=res=>res==="stone"?"stone":"wood";
    // Le cours d'une ressource : son prix à l'unité, le lot qu'il vend, le lot qu'il rachète, sa variation du jour et
    // son avis sur demain ({says: up | down | none, text}).
    function quote(state,res){
      const course=advance(state)[res];
      if(!course) return null;
      const lines=rows(copy.repliques?.[course.opinion.says==="up"?"hausse":course.opinion.says==="down"?"baisse":"neutre"]);
      return {resource:res,price:course.price,change:course.change,lot:C.lot,buy:lotPrice(course.price),sell:lotBuyback(course.price),
        opinion:{says:course.opinion.says,text:lines[course.opinion.line]||lines[0]||""}};
    }
    // Acheter des lots : l'or doit suffire.
    function buyLots(state,res,lots=1){
      const q=quote(state,res),n=Math.max(1,Math.floor(Number(lots)||1));
      if(!q) return {ok:false,reason:"Il ne vend pas ça."};
      const cost=q.buy*n;
      if(state.company.gold<cost) return {ok:false,reason:deps.words.notEnoughGold,price:cost};
      state.company.gold-=cost;
      state.company[stockKey(res)]=(Number(state.company[stockKey(res)])||0)+q.lot*n;
      return {ok:true,resource:res,lots:n,units:q.lot*n,price:cost};
    }
    // Vendre des lots : il faut en avoir.
    function sellLots(state,res,lots=1){
      const q=quote(state,res),n=Math.max(1,Math.floor(Number(lots)||1));
      if(!q) return {ok:false,reason:"Il n'achète pas ça."};
      const have=Number(state.company[stockKey(res)])||0;
      if(have<q.lot*n) return {ok:false,reason:`Il faut ${q.lot*n} unités.`};
      state.company[stockKey(res)]=have-q.lot*n;
      state.company.gold+=q.sell*n;
      return {ok:true,resource:res,lots:n,units:q.lot*n,price:q.sell*n};
    }

    // ---- L'étal ----
    const tierFor=renown=>{ const level=levelOf(renown); return level>=C.t3From?3:level>=C.t2From?2:1; };
    function rollStall(renown){
      const tier=tierFor(renown),families=FAMILIES.map(([type,key])=>({type,names:rows(reference?.[key]).map(r=>r.nom).filter(Boolean)}))
        .filter(f=>f.names.length),stock=[],seen=new Set();
      for(let i=0;stock.length<C.stockSize&&i<C.stockSize*20&&families.length;i++){
        const family=pick(families),name=pick(family.names),key=family.type+"|"+name;
        if(seen.has(key)) continue;
        const item=generator.createItemByName(family.type,name,tier);
        if(!item||values.value(item)===null) continue;
        seen.add(key);
        stock.push({id:stock.length,item});
      }
      for(const name of rows(copy.potions?.objets)){
        const item=generator.createItemByName("potion",name,Number(copy.potions.tier)||1);
        if(item&&values.value(item)!==null) stock.push({id:stock.length,item});
      }
      return {day:null,tier,stock};
    }
    function stallOf(state,{renown=0}={}){
      const v=villageOf(state);
      if(!v.stall||v.stall.day!==state.day) v.stall={...rollStall(renown),day:state.day};
      return v.stall;
    }
    const sellPrice=item=>{ const value=values.value(item); return value===null?null:Math.max(1,Math.round(value*C.sell)); };
    const buybackPrice=item=>{ const value=values.value(item); return value===null?null:Math.max(1,Math.round(value*C.buyback)); };

    // Sa boutique aujourd'hui : {merchant, tier, offers:[{id, item, price}], buyback(item) → {price}, resources}.
    function visitOf(state,options={}){
      const stall=stallOf(state,options);
      return {merchant,tier:stall.tier,offers:stall.stock.map(a=>({id:a.id,item:a.item,price:sellPrice(a.item)})),
        buyback:item=>({price:buybackPrice(item)}),resources:Object.fromEntries(RESOURCES.map(res=>[res,quote(state,res)]))};
    }
    // Acheter un objet de l'étal : il rejoint l'Intendance.
    function buy(state,id,options={}){
      const stall=stallOf(state,options),offer=stall.stock.find(a=>a.id===Number(id));
      if(!offer) return {ok:false,reason:"Cet objet n'est plus en vente."};
      const cost=sellPrice(offer.item);
      if(cost===null) return {ok:false,reason:"Cet objet n'a pas de prix."};
      if(state.company.gold<cost) return {ok:false,reason:deps.words.notEnoughGold,price:cost};
      state.company.gold-=cost;
      if(!Array.isArray(state.company.stock)) state.company.stock=[];
      state.company.stock.push(offer.item);
      stall.stock=stall.stock.filter(a=>a!==offer);
      return {ok:true,item:offer.item,price:cost,merchant};
    }
    // Lui vendre un objet de l'Intendance : il disparaît.
    function sell(state,itemId){
      const stock=state.company.stock||[],item=stock.find(i=>String(i.id)===String(itemId));
      if(!item) return {ok:false,reason:"Objet introuvable à l’Intendance."};
      const gain=buybackPrice(item);
      if(gain===null) return {ok:false,reason:"Il n’en veut pas."};
      state.company.stock=stock.filter(i=>i!==item);
      state.company.gold+=gain;
      return {ok:true,item,price:gain,merchant};
    }
    // Le matin (campaign.js) : les cours du jour. L'étal du jour se tire à la première visite (stallOf), pour que ses
    // objets ne puisent pas dans le hasard du générateur pendant la nuit des autres règles.
    function morning(state){
      const courses=advance(state);
      return {courses:Object.fromEntries(RESOURCES.map(res=>[res,{price:courses[res].price,change:courses[res].change}]))};
    }

    return {constants:C,RESOURCES,merchant,tierFor,price,quote,buyLots,sellLots,visitOf,buy,sell,morning,advance,sellPrice,buybackPrice};
  }

  return {createVillageMarket};
});
