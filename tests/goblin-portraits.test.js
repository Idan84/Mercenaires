"use strict";

const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const read=file=>fs.readFileSync(path.join(__dirname,"..",file),"utf8");
const rows=JSON.parse(read("data/reference/enemy-archetypes.json")).rows;
const ctx={esc:String,missionRules:()=>({archetype:code=>rows.find(x=>x.code===code)})};
const ui=read("prototype-web/mission.js");
vm.runInNewContext(read("prototype-web/avatar-ui.js")+"\n"+ui.slice(ui.indexOf("const MISSION_WEAPONS="),ui.indexOf("function renderMissionRoster")),ctx);

const roles=["spearman","slinger","archer","warrior","assassin"];
const suffixes=["_novice","","_veteran","_elite"];
const icons=new Set();
for(const role of roles){
  for(const [i,suffix] of suffixes.entries()){
    const archetype="goblin_"+role+suffix;
    const unit={team:"enemy",character:{archetype,name:archetype}};
    const arch=ctx.missionRules().archetype(archetype);
    assert.equal(arch.portrait,"ennemis/goblin.webp");
    const rank=["I","II","III","IV"][i];
    for(const variant of ["battle","compact"]){
      const html=ctx.renderMissionPortrait(unit,variant);
      assert.ok(html.includes('src="/assets/ennemis/goblin.webp"'));
      assert.ok(html.includes('aria-label="'+arch.ligne+' '+rank+'"'));
      assert.doesNotMatch(html,/enemy-rank-ring|undefined/);
    }
    if(i===0) icons.add(ctx.missionWeaponBadge(arch).replace(/aria-label="[^"]+"/,""));
  }
}
assert.equal(icons.size,5);
for(const archetype of ["goblin_chief_1","goblin_rider","orc_spearman"]){
  const html=ctx.renderMissionPortrait({team:"enemy",character:{archetype}},"battle");
  assert.doesNotMatch(html,/ennemis\/goblin|mission-weapon-badge/);
}
for(const unit of [{team:"player"},{team:"enemy",summon:{}}]){
  const character={archetype:"goblin_archer",avatar:{portrait:"original.webp"}};
  const html=ctx.renderMissionPortrait({...unit,character},"battle");
  assert.match(html,/original.webp/);
  assert.doesNotMatch(html,/mission-weapon-badge/);
}
console.log("Portrait gobelin, cinq pictos, quatre rangs et exceptions — OK");
