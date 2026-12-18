import assert from "node:assert/strict";
import {advanceSuit,clearDiveRelease,releaseImpulse} from "../src/parasail/suit-forces.js";
import config from "../src/parasail/gameplay-config.json" with {type:"json"};
const {burst}=config.flight.suit;
const delta=1/120;
function arm(s){
 for(let i=0;i<Math.ceil(burst.minDiveSeconds/delta)+1;i++)
  assert.equal(releaseImpulse(s,110,70,-1,true,true,delta),0);
}
for(const hz of [30,60,120]){
 const s={};
 for(let i=0;i<Math.ceil(burst.minDiveSeconds*hz)+1;i++)releaseImpulse(s,110,70,-1,true,true,1/hz);
 const impulse=Array.from({length:2*hz},()=>releaseImpulse(s,107,-9,.9,false,true,1/hz));
 assert.equal(s.diveRelease.serial,1);
 assert.ok(Math.abs(impulse.reduce((a,b)=>a+b,0)-burst.deltaSpeed)<1e-9);
 for(let i=1;i<impulse.length;i++)assert.ok(impulse[i]<=impulse[i-1]+1e-12);
 assert.ok(impulse.slice(hz+1).every(v=>v===0));
}
const shallow={};
for(let i=0;i<480;i++)releaseImpulse(shallow,110,12,-.1,false,true,delta);
assert.equal(releaseImpulse(shallow,110,12,.8,false,true,delta),0);
const canceled={};
arm(canceled);assert.ok(releaseImpulse(canceled,110,70,1,false,true,delta)>0);
clearDiveRelease(canceled);
assert.equal(releaseImpulse(canceled,110,70,1,false,false,delta),0);
assert.equal(releaseImpulse(canceled,110,70,1,false,true,delta),0);
arm(canceled);assert.ok(releaseImpulse(canceled,110,70,1,false,true,delta)>0);
assert.equal(canceled.diveRelease.serial,2);
const still={x:0,y:0,z:0},ridge={x:3,y:6,z:-8};
const s={vx:0,vy:-16,vz:-72,bank:0,pitch:-.2},cmd={pull:0,tuck:false,flare:false,course:0,dt:delta};
const a=advanceSuit({...s},still,cmd);
const b=advanceSuit({...s,vx:s.vx+ridge.x,vy:s.vy+ridge.y,vz:s.vz+ridge.z},ridge,cmd);
for(const [key,axis] of [["vx","x"],["vy","y"],["vz","z"]])assert.ok(Math.abs(b[key]-a[key]-ridge[axis])<1e-9);
assert.ok(Math.abs(a.airspeed-b.airspeed)<1e-9);
const slow=advanceSuit({vx:0,vy:0,vz:-12,bank:0,pitch:0},still,{...cmd,pull:1});
assert.ok(slow.vy<0,"slow pull cannot climb without energy");
console.log("Aero: measured air-relative forces, six-metre ridge lift, slow pull, burst duration, no-stack, cancellation and rearm.");
