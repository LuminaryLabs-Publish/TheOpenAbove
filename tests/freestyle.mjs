import assert from "node:assert/strict";
import config from "../src/parasail/gameplay-config.json" with {type:"json"};
import {session,practice} from "../src/parasail/freestyle.js";
import {records,trickNames,flybyPoints} from "../src/domains/parasailing/freestyle/run.js";
import {spawn,step} from "../src/parasail/traverse.js";
import {ground,air} from "../src/parasail/wilderness.js";
import {township,site,excitement} from "../src/parasail/districts.js";
import {families} from "../src/parasail/forest.js";
import {treeGeometry} from "../src/parasail/grove.js";
import {spans} from "../src/parasail/habitat.js";

const seen=new Set();
function fly(s,seconds,controls){
 const r=session();
 for(let i=0;i<120*seconds&&!r.state.finished;i++){
  const before=s.frameQ;
  r.advance(s,{turn:0,lift:0,...controls(i,r.state)});
  if(s.loop&&before)assert.ok(Math.abs(s.frameQ.reduce((v,x,j)=>v+x*before[j],0))>.995);
  assert.ok(Number.isFinite(s.airspeed)&&r.state.multiplier<=3);
 }
 for(const name of Object.keys(r.state.counts))seen.add(name);
 assert.equal(Object.values(r.state.points).reduce((a,b)=>a+b,0),r.state.score);
 return r.snapshot();
}
const sky=(seconds,c)=>fly(practice(0,true),seconds,c);
for(const lift of [-1,1]){
 const loop=()=>sky(8,()=>({freestyle:true,lift}));
 const data=loop();
 assert.ok(data.counts["Double loop"]);assert.deepEqual(data,loop());
 sky(3,()=>({freestyle:true,lift,collapse:true}));
}
for(const n of [35,70])sky(3,i=>({freestyle:true,roll:i<n?1:0}));
sky(3,()=>({roll:1,turn:1}));
const interrupted=sky(2,i=>({roll:i<36?1:0,freestyle:i<36,lift:i<36?1:0}));
assert.equal(interrupted.tricks,0);
const decay=sky(15,i=>({roll:i<145?1:0}));
assert.equal(decay.multiplier,1);assert.equal(decay.combo,0);
const fast=sky(265,()=>({roll:1,collapse:true}));
assert.ok(fast.maxSpeed>100&&fast.maxSpeed<config.flight.suit.maxSpeed+config.flight.suit.burst.deltaSpeed);assert.equal(fast.peak,3);assert.equal(fast.multiplier,1);
assert.ok(fast.finished&&!fast.landed);
const town=fly(practice(0),9,()=>({}));
assert.ok(town.counts["Town flyby"]&&town.points.flybys&&town.points.speed);
let deployed=false;
const whole=fly(practice(4),44,(_,r)=>{
 const loop=!r.counts["Inside loop"],toggle=!deployed&&!!r.counts["Town flyby"];
 deployed||=toggle;
 return {freestyle:loop,lift:loop?1:0,toggle};
});
assert.ok(whole.landed&&whole.counts["Tree threading"]&&whole.counts["Town flyby"]&&whole.counts["Inside loop"]);
assert.ok(seen.has("Dive recovery"));
assert.deepEqual(trickNames.filter(n=>!seen.has(n)),[]);
assert.deepEqual([1,2,5,10,20,40,41].map(flybyPoints),[1000,600,300,150,50,50,0]);
let data="broken";
const storage={getItem:()=>data,setItem:(_,v)=>{data=v}};
assert.equal(records(storage).score,0);
records(storage,whole);assert.equal(records(storage).score,whole.score);
assert.equal(session().state.score,0);
console.log("12 maneuvers, interruption, deterministic replay, score ledger, decay, bounded speed, crash, landing and records passed");

const styles=new Set();
for(let i=0;i<20;i++){
 const t=township(site(i).z,ground);styles.add(t.style);
 const g=t.crowds[0];
 const gain=(d,age)=>excitement({x:g.x,y:g.y+1.5,z:g.z+d,vx:0,vy:0,vz:-90,airspeed:90},g,age).gain;
 assert.ok(gain(15)>gain(45)&&gain(45)>gain(88)&&gain(15,0)>gain(15)&&gain(105)===0);
 assert.ok(t.lots.every(l=>Math.abs(l.x-t.x)>l.w+15));
 assert.equal(t.trees.length,10);
}
assert.equal(styles.size,6);assert.equal(families.length,10);
for(let i=0;i<10;i++)for(let level=0;level<4;level++){
 const g=treeGeometry(i,level,1);
 g.computeBoundingSphere();assert.ok(g.boundingSphere.radius>0&&Number.isFinite(g.boundingSphere.radius));
 g.dispose();
}
function strike(x,y,z){
 const s=practice(0);
 const wind=air(x,y,z+2.4,0);
 Object.assign(s,{x,y,z:z+2.4,wind,vx:wind.x,vy:wind.y,vz:wind.z-609,airspeed:609});
 step(s,{lift:0,turn:0,multiplier:3});
 assert.ok(s.crash,"Missed contact at "+[x,y,z]);
}
for(let i=0;i<20;i++){
 const t=township(site(i).z,ground);
 for(const o of t.objects)strike(o.x,o.y+Math.min(3,o.h/2),o.z+(o.depth??(o.kind==="house"?o.w:0)));
}
for(const [a,b] of spans.filter((_,i)=>i%24===12))strike((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);
console.log("Forest geometry, 20 regional towns, crowd response and swept tree, building and cable impacts passed");

// Replay only control inputs, from the normal Play launch to the far bank.
import {launchInput,readyToFly} from "../src/parasail/launch.js";
{
const s=spawn(),r=session(),floor=ground(80,-5400);
while(!readyToFly(s)&&s.elapsed<10)step(s,launchInput(s));
assert.ok(readyToFly(s));
const clamp=v=>Math.min(1,Math.max(-1,v));
let deploy=false;
for(let i=0;i<20000&&!r.state.finished;i++){
 const d=s.z+5030;
 const desired=Math.asin(clamp(((80-s.x)/Math.max(.85,d/Math.max(20,-s.vz)) -s.wind.x)/Math.max(15,s.horizontalSpeed)));
 const turn=clamp((desired-s.yaw)*3);
 const loop=s.z< -3800&&!r.state.counts['Inside loop']&&s.airspeed>47;
 const pitch=Math.atan2(floor+(d>210?68:0)-s.y,Math.max(160,d));
 const lift=loop?1:deploy?s.glide<9?.4:-1:d<0?0:clamp((pitch+.16)/(pitch<-.16?1.26:1));
 const toggle=!deploy&&s.z< -5400;deploy||=toggle;
 r.advance(s,{turn:loop?0:turn,lift,freestyle:loop,toggle,brake:s.airspeed>24&&s.z< -5290});

}
assert.ok(r.state.landed&&deploy&&r.state.counts["Inside loop"]&&r.state.counts["Dive recovery"]);
assert.ok(r.state.counts["Tree threading"]&&r.state.counts["Town flyby"]&&r.state.peak===3);
console.log("Summit to town and canopy landing passed",r.state.score,r.state.maxSpeed);
}

// Exercise all instancing capacities, including extra tents at festival sites.
import {Scene} from "three";
import {townView} from "../src/parasail/town-view.js";
const scene=new Scene(),drawTown=townView(scene);
for(let i=0;i<20;i++){
 const t=township(site(i).z,ground);
 drawTown({...practice(i),z:t.z,elapsed:1});
 assert.equal(scene.children.length,1);
 scene.traverse(m=>{
  if(!m.isInstancedMesh)return;
  assert.ok(m.count>0&&m.count<=m.instanceMatrix.count&&m.count<=m.instanceColor.count);
  assert.ok(m.instanceMatrix.array.every(Number.isFinite));
 });
}
console.log("All town GPU batches within capacity");
