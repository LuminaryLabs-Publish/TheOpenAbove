import assert from "node:assert/strict";
import {flightIntent} from "../src/domains/parasailing/flight-intent.js";
import {airStart,step} from "../src/parasail/traverse.js";
import {chaseArm} from "../src/parasail/flight-view.js";
import {Vector3} from "three";
const neutral={turn:0,lift:0};
function replay(fps){
  const intent=flightIntent(),s=airStart(0);
  for(let frame=0;frame<fps*3;frame++){
    if(frame===0)intent.aim(s,.58,-.25);
    if(frame===fps)intent.aim(s,-.86,.4);
    for(let tick=0;tick<120/fps;tick++)step(s,intent.read(s,neutral,1/120));
  }
  return s;
}
const reference=replay(120);
for(const hz of [30,60])assert.deepEqual(replay(hz),reference);
assert.ok(reference.yaw<0&&!reference.crash);
for(let id=0;id<20;id++)for(const chute of [true,false]){
  const s=airStart(id),intent=flightIntent(),baseline=structuredClone(s);
  for(let i=0;i<480;i++){
    const keys={turn:i<30?.2:0,lift:0,toggle:chute&&i===0};
    step(s,intent.read(s,keys,1/120));step(baseline,keys);
  }
  assert.deepEqual(s,baseline);
  assert.equal(s.mode,chute?"glide":"wingsuit");
  const before=s.yaw;
  intent.aim(s,.37,-.15);
  for(let i=0;i<48;i++)step(s,intent.read(s,neutral,1/120));
  assert.ok(s.yaw>before&&s.bank<0&&Number.isFinite(s.airspeed));
  const override=intent.read(s,{turn:-1,lift:1},1/120);
  assert.equal(override.turn,-1);assert.equal(override.lift,1);
  assert.equal(intent.lead(s),0);assert.equal(intent.trim,0);
}
const camera={position:new Vector3(0,3,10)},body={x:0,y:2,z:0};
const arm=chaseArm((x,z)=>z>4&&z<6?8:0,()=>null);
arm(camera,body,1/60);
assert.ok(camera.position.z<4.1);
console.log("Flight intent at 30/60/120 Hz, unchanged manual replay across 40 starts, aim, overrides and chase clearance passed");
