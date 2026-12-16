import assert from "node:assert/strict";
import {spawn,step} from "../src/parasail/traverse.js";
import {ground,regions,district,air} from "../src/parasail/wilderness.js";
const s=spawn();
function run(seconds,controls={}){
 for(let i=0;i<seconds*120;i++)step(s,{lift:0,turn:0,...controls});
 assert.ok([s.x,s.y,s.z,s.vy,s.airspeed].every(Number.isFinite));
}
run(2);assert.equal(s.z,0);
run(5.5,{lift:1});assert.equal(s.mode,"fall");assert.ok(s.vz<-6);
run(2);assert.equal(s.mode,"wingsuit");
run(10,{collapse:true});assert.ok(s.vy<-82);
const speed=s.airspeed;run(1.8,{lift:1});const low=s.y;
run(3,{lift:1});assert.ok(s.y>low+100&&s.airspeed<speed&&s.energy===1);
run(1,{jet:true});assert.ok(s.energy<1);
for(let i=0;i<120*100&&!s.grounded;i++)step(s,{lift:0,turn:0,collapse:true});
assert.ok(s.grounded);assert.equal(s.y,ground(s.x,s.z)+1.04);
run(.35,{jet:true,lift:1});assert.ok(!s.grounded&&s.vy>0);
const seen=new Set();
for(let i=-20;i<20;i++){
 const z=i*32000;
 seen.add(district(0,z)[0]);
 assert.ok(Number.isFinite(air(0,ground(0,z)+150,z,5).y));
 for(const x of [-8,0,8])assert.ok(Math.abs(ground(x-.001,z)-ground(x+.001,z))<.1);
}
assert.equal(seen.size,regions.length);
console.log("Run, dive, unpowered altitude recovery, landing, relaunch and 20 regions passed");
