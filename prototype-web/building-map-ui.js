"use strict";

// Les cartes des bâtiments : le décor du bâtiment à son niveau, le blason de la compagnie, ses salles construites en
// calques cliquables (à leur propre niveau), un léger zoom vers la salle avant d'y entrer. Un seul module pour tous les
// bâtiments (Idan, 2026-12-28 : « un module commun au Ludus et à l'Académie ») : le Ludus, l'Académie de la survie.
// Leurs données : data/reference/building-maps.json, un seul format, décrit dans data/reference/CATALOG.md.
const buildingMapUi=(()=>{
  const maps=()=>game.referenceData?.buildingMaps||{};
  const has=code=>Boolean(maps()[code]);
  const num=v=>+v.toFixed(4);
  // Le blason de la compagnie, là où le décor a sa bannière (la cour du Ludus). Pas sur le bouclier de l'Académie
  // (Idan, 2026-12-28 : « Si tu vois que le blason marche pas, on ne le met pas ») : posé en perspective, il ne se lisait
  // pas sur les boucliers bleus et se battait avec le soleil peint au niveau 6.
  function crestHtml(c,crest,rect){
    const arms=Number(c.company.blason);
    if(!crest||!Number.isInteger(arms)||arms<1||arms>60) return "";
    const src=`assets/creation/blasons-hd/b${String(arms).padStart(2,"0")}.webp`;
    return `<img alt="" class="carte-blason" style="${rect(crest.rect)}" src="${src}">`;
  }
  function render(c,code,plans){
    const map=maps()[code],rules=campaignRules(),level=map?.levels[rules.buildingLevel(c,code)-1];
    if(!level) return "";
    const W=map.width,H=map.height,src=file=>esc(map.folder+file);
    const rect=([x,y,w,h])=>`left:${num(100*x/W)}%;top:${num(100*y/H)}%;width:${num(100*w/W)}%;height:${num(100*h/H)}%`;
    let html=`<div class="carte-batiment" style="--carte-l:${W};--carte-h:${H}"><div class="carte-scene" data-carte="${code}"`+
      `${plans?" inert":""}><img alt="" class="carte-fond" src="${src(level.background)}">${crestHtml(c,level.crest,rect)}`;
    // Les salles dans l'ordre du fichier, du fond vers l'avant ; une salle non construite n'a ni image, ni ombre, ni clic.
    for(const [key,room] of Object.entries(map.rooms)){
      const n=rules.buildingLevel(c,key),layer=room.layers[n-1],place=level.places?.[key]?.[n-1]||room.places?.[n-1];
      if(!n||!layer||!place) continue;
      const [x,y]=place,[hx,hy,hw,hh]=layer.hit;
      const label=esc(`${rules.campBuildingRow(key).nom} · Niveau ${n} · ${campLevelTitle(key,n)}`);
      let look="";
      if(room.shadow) look+=`;--ombre-x:${room.shadow[0]};--ombre-y:${room.shadow[1]};--ombre-flou:${room.shadow[2]}`;
      if(room.cut&&y+layer.h>room.cut) look+=`;clip-path:inset(0 0 ${num(100*(y+layer.h-room.cut)/layer.h)}% 0)`;
      if(layer.contact){
        const [cx,cy,cw,ch]=layer.contact;
        html+=`<i class="carte-contact" style="${rect([x+cx,y+cy,cw,ch])}"></i>`;
      }
      html+=`<button type="button" data-carte-salle="${key}" aria-label="${label}" data-bulle="${label}" `+
        `style="${rect([x+hx,y+hy,hw,hh])};clip-path:polygon(${layer.shape})"></button>`+
        `<img alt="" src="${src(layer.file)}" style="${rect([x,y,layer.w,layer.h])}${look}">`;
    }
    return html+"</div></div>";
  }
  let pending=null;
  function cancel(){
    if(!pending) return false;
    pending.onfinish=null;
    pending.cancel();
    pending=null;
    return true;
  }
  // Le léger zoom vers la salle, puis la salle (show).
  function enter(button,show){
    const scene=button.closest(".carte-scene"),key=button.dataset.carteSalle,code=scene?.dataset.carte;
    if(pending||!scene||scene.inert||!campaignRules().buildingLevel(game.campaign,key)) return;
    if(!scene.animate||matchMedia("(prefers-reduced-motion: reduce)").matches) return show(key);
    const a=scene.getBoundingClientRect(),b=button.getBoundingClientRect();
    const x=(b.left+Math.min(a.right,b.right))/2-a.left,y=(b.top+Math.min(a.bottom,b.bottom))/2-a.top;
    scene.style.transformOrigin=`${100*x/a.width}% ${100*y/a.height}%`;
    pending=scene.animate([{transform:"scale(1)"},{transform:"scale(1.1)"}],{duration:240,easing:"ease-out"});
    pending.onfinish=()=>{
      pending=null;
      if(scene.isConnected&&currentScreen()==="camp"&&document.body.dataset.campScene==="building"&&
         buildingPageCode===code&&campaignRules().buildingLevel(game.campaign,key)) show(key);
    };
  }
  return {has,render,enter,cancel};
})();
