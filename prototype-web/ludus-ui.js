// Cour du Ludus. Les calques restent indépendants des niveaux du bâtiment.
const ludusUi=(()=>{
  const image=(name,n)=>`assets/ludus/${name}-${String(n).padStart(2,"0")}.webp`;
  function rect([x,y,w,h],dx=0){
    return `left:${(x+dx)/19.2}%;top:${y/10.4}%;width:${w/19.2}%;height:${h/10.4}%`;
  }
  function render(c,plans){
    const rules=campaignRules(),level=rules.buildingLevel(c,"ludus"),arms=Number(c.company.blason);
    let html=`<div class="ludus-cour"><div class="ludus-scene"${plans?" inert":""}><img alt="" class="ludus-fond" src="${image("cour",level)}">`;
    if(Number.isInteger(arms)&&arms>=1&&arms<=60){
      html+=`<img alt="" class="ludus-blason" style="${rect(ludusLayout.cour[level-1])}" src="assets/creation/blasons-hd/b${String(arms).padStart(2,"0")}.webp">`;
    }
    for(const name of ["endurance","dodge","force","speed","constitution"]){
      const code="ludus_"+name,n=rules.buildingLevel(c,code);
      if(!n) continue;
      const [art,hit,shape]=ludusLayout[name][n-1];
      // La table déborde du cadre à droite, à distance des défenses du sanglier.
      const dx=name==="constitution"?(level-1)*10:0;
      const label=esc(`${rules.campBuildingRow(code).nom} · Niveau ${n} · ${campLevelTitle(code,n)}`);
      html+=`<button type="button" data-ludus-room="${code}" aria-label="${label}" data-bulle="${label}" style="${rect(hit,dx)};clip-path:polygon(${shape})"></button><img alt="" src="${image(name,n)}" style="${rect(art,dx)}">`;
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
  function enter(button,show){
    const scene=button.closest(".ludus-scene"),key=button.dataset.ludusRoom;
    if(pending||scene.inert||!campaignRules().buildingLevel(game.campaign,key)) return;
    if(!scene.animate||matchMedia("(prefers-reduced-motion: reduce)").matches) return show(key);
    const a=scene.getBoundingClientRect(),b=button.getBoundingClientRect();
    const x=(b.left+Math.min(a.right,b.right))/2-a.left,y=(b.top+Math.min(a.bottom,b.bottom))/2-a.top;
    scene.style.transformOrigin=`${100*x/a.width}% ${100*y/a.height}%`;
    pending=scene.animate([{transform:"scale(1)"},{transform:"scale(1.1)"}],{duration:240,easing:"ease-out"});
    pending.onfinish=()=>{
      pending=null;
      if(scene.isConnected&&currentScreen()==="camp"&&document.body.dataset.campScene==="building"&&
         buildingPageCode==="ludus"&&campaignRules().buildingLevel(game.campaign,key)) show(key);
    };
  }
  return {render,enter,cancel};
})();
