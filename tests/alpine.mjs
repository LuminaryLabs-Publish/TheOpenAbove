import assert from "node:assert/strict";
import {createCanopyRider} from "../src/parasail/wing.js";
import {createExpedition} from "../src/parasail/expedition.js";
import {plume,windAt,makeAirRoutes,advanceParasail,createParasailState,terrainHeight} from "../src/parasail/parasail-flight-sim.js";
import {createCloudComboDomain} from "../src/domains/parasailing/cloud-combo/combo-domain.js";
const core=plume(0,500,3);
assert.ok(windAt(core.x,500,core.z,3).updraft>5);
assert.ok(windAt(core.x+core.radius*1.64,500,core.z,3).sink>1);
const rig=createCanopyRider();
let f=createParasailState();
const anchor=rig.root.children.at(-1).geometry.attributes.position;
const wing=rig.root.getObjectByName("Wing").geometry.attributes.position;
for(const input of [{turn:1},{collapse:true},{brake:true},{}]){
  for(let i=0;i<150;i++)f=advanceParasail(f,input);
  rig.update(f);
  assert.ok(wing.array.every(Number.isFinite));
  for(let n=1;n<anchor.count;n+=2){
    let attached=false;
    for(let v=0;v<wing.count;v++){
      if(wing.getX(v)===anchor.getX(n)&&wing.getY(v)===anchor.getY(n)&&wing.getZ(v)===anchor.getZ(n)){attached=true;break;}
    }
    assert.ok(attached);
  }
  if(input.turn)assert.ok(f.rightBrake>.99&&f.leftBrake<.01);
  if(input.collapse)assert.ok(f.pressure<.08);
  if(input.brake)assert.ok(f.leftBrake>.99&&f.rightBrake>.99);
}
assert.ok(f.pressure>.95);
const chain=createCloudComboDomain({heightAt:terrainHeight}),book=createExpedition(chain.zones);
for(const i of [2,0,1])book.toggle(chain.zones[i].id);
f=createParasailState();
for(let i=0;i<2200;i++){
  const last=f;
  f=advanceParasail(f,{chainVelocity:chain.current.momentum});
  book.observe(last,f,chain.update(f));
}
assert.equal(book.snapshot().bonus,1500);
for(const r of makeAirRoutes().reverse())book.observe(r,r,null);
assert.equal(book.snapshot().corridors.length,9);
book.snapshot().completed.pop();
assert.equal(book.snapshot().completed.length,1);
book.reset();
assert.equal(book.snapshot().bonus,0);
console.log("Alpine plumes, pressure, 16 connected lines across four load cases, unordered expedition and nine corridors passed");
