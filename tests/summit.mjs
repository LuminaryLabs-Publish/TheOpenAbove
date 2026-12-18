import assert from "node:assert/strict";
import {spawn,step} from "../src/parasail/traverse.js";
import {ground,regions,district,air} from "../src/parasail/wilderness.js";
const s=spawn();
function run(seconds,controls={}){
 for(let i=0;i<seconds*120;i++)step(s,{lift:0,turn:0,...controls});
 assert.ok([s.x,s.y,s.z,s.vy,s.airspeed].every(Number.isFinite));
}
run(2);assert.equal(s.z,-16);
run(2.15,{lift:1});assert.equal(s.mode,"fall");assert.ok(s.vz<-6);
run(2);assert.equal(s.mode,"wingsuit");
run(10,{collapse:true});assert.ok(s.vy<-82);
const speed=s.airspeed;run(1.8,{lift:1});const low=s.y;
run(3,{lift:1});assert.ok(s.y>low+100&&s.airspeed<speed);
assert.ok(s.pitch>0);
for(let i=0;i<120*100&&!s.grounded;i++)step(s,{lift:0,turn:0,collapse:true});
assert.ok(s.grounded);assert.equal(s.y,ground(s.x,s.z)+1.04);
run(.35,{jet:true});assert.ok(s.grounded);
const seen=new Set();
for(let i=-20;i<20;i++){
 const z=i*32000;
 seen.add(district(0,z)[0]);
 assert.ok(Number.isFinite(air(0,ground(0,z)+150,z,5).y));
 for(const x of [-8,0,8])assert.ok(Math.abs(ground(x-.001,z)-ground(x+.001,z))<.1);
}
assert.equal(seen.size,regions.length);
console.log("Run, dive, unpowered altitude recovery, landing, relaunch and 20 regions passed");

// Exercise the actual placements, including both sides of the canopy control.
const {objectAt,contact,station,towers,spans}=await import("../src/parasail/habitat.js");
const {airStart}=await import("../src/parasail/traverse.js");
const objects=new Map();
for(let j=-500;j<0&&objects.size<3;j++)for(let i=0;i<36;i++){
 const o=objectAt(i,j);if(o&&!objects.has(o.kind))objects.set(o.kind,o);
}
assert.equal(objects.size,3);
for(const o of [...objects.values(),station,...towers]){
 const h=o.y+o.h*.49;
 assert.equal(contact(o.x-.4,h,o.z,o.x+.4,h,o.z)?.kind,o.kind);
 assert.notEqual(contact(o.x,h+100,o.z,o.x,h+100,o.z)?.kind,o.kind);
}
for(const [a,b] of spans.filter((_,i)=>i%24===12)){
 const x=(a.x+b.x)/2,y=(a.y+b.y)/2,z=(a.z+b.z)/2;
 assert.equal(contact(x,y,z-.5,x,y,z+.5)?.kind,"cable");
}
const entry=spawn();
let launchTime=0;
while(entry.grounded&&launchTime<3){step(entry,{turn:0,lift:1});launchTime+=1/120}
assert.ok(launchTime<2.1&&launchTime>1.7);
assert.ok(entry.kick>0);
for(let i=0;i<26;i++)step(entry,{turn:0,lift:0});
assert.equal(entry.kick,0);
for(let id=0;id<regions.length;id++){
 const body=airStart(id);
 assert.equal(district(body.x,body.z)[0],id);
 for(let n=0;n<480;n++)step(body,{lift:n>340?1:0,turn:.42,toggle:n===120});
 assert.ok(Number.isFinite(body.y)&&body.mode==="glide"&&body.rightBrake>.4&&body.sway!==0);
}
const water=airStart(4);
assert.equal(ground(water.x,water.z),0);
Object.assign(water,{y:1.05,vy:-26});
step(water,{turn:0,lift:0});assert.ok(water.water&&water.grounded);
step(water,{turn:0,lift:1,collapse:true});assert.ok(water.grounded&&water.water);
// The retired control must have no effect on either trajectory or state.
const a=airStart(4),b=airStart(4);
for(const name of ["energy","throttle","lockout","jetClimb","burst"])assert.ok(!(name in a));
for(let i=0;i<300;i++){
 const controls={lift:0,turn:.23,collapse:true};
 step(a,controls);step(b,{...controls,jet:true});
}
assert.deepEqual(a,b);assert.ok(a.pitch<-1.48&&a.airspeed>80);
const openingSpeed=a.airspeed;
for(let i=0;i<300;i++)step(a,{turn:0,lift:0,toggle:i===0});
assert.equal(a.mode,"glide");assert.ok(a.airspeed<openingSpeed*.6);
const beforeCut=a.airspeed;
step(a,{turn:0,lift:0,toggle:true});
assert.equal(a.mode,"wingsuit");assert.ok(Math.abs(a.airspeed-beforeCut)<1);
for(const [x,z] of [[-933,-356510],[-994,-356497],[-1056,-356477]]){
 for(let n=0;n<8;n++){
  const body={...spawn(),x,z,y:ground(x,z)+1.04,yaw:n*Math.PI/4,elapsed:20};
  for(let i=0;i<240;i++){
   step(body,{lift:1,turn:0});
   assert.ok(body.y>=ground(body.x,body.z));
  }
 }
}
console.log("Summit sprint",launchTime,"s, brake lines, all regional starts, scenery, cable and water contacts passed");

// Check the actual streamed meshes, including fine/coarse transitions after moving.
const {Scene}=await import("three");
const {landscape}=await import("../src/parasail/landscape.js");
const scene=new Scene(),refresh=landscape(scene);
let shared=0,transitions=0;
for(const [x,z] of [[0,-16],[133,-219],[-933,-356510]]){
 refresh({...airStart(0),x,z});
 const seams=new Map();
 for(const mesh of scene.children){
  if(!mesh.isMesh||!mesh.material.isMeshStandardMaterial||!mesh.material.vertexColors)continue;
  const {position:p,normal,color}=mesh.geometry.attributes,idx=mesh.geometry.index.array;
  const {x:u,z:v}=mesh.position;
  mesh.geometry.computeBoundingBox();
  const size=mesh.geometry.boundingBox.max.x;
  for(let i=0;i<idx.length;i+=3){
   const a=idx[i],b=idx[i+1],c=idx[i+2];
   const area=(p.getZ(b)-p.getZ(a))*(p.getX(c)-p.getX(a))-(p.getX(b)-p.getX(a))*(p.getZ(c)-p.getZ(a));
   assert.ok(area>0,"inverted or degenerate terrain face");
   for(let j=0;j<3;j++){
    const from=idx[i+j],to=idx[i+(j+1)%3];
    const ax=p.getX(from),az=p.getZ(from),bx=p.getX(to),bz=p.getZ(to);
    if(!(ax===bx&&(ax===0||ax===size)||az===bz&&(az===0||az===size)))continue;
    if(Math.max(Math.abs(u+ax-x),Math.abs(v+az-z),Math.abs(u+bx-x),Math.abs(v+bz-z))>27000)continue;
    const start=[u+ax,v+az],end=[u+bx,v+bz];
    const sample=k=>[p.getY(k),normal.getX(k),normal.getY(k),normal.getZ(k),color.getX(k),color.getY(k),color.getZ(k)];
    const reverse=end+"|"+start,other=seams.get(reverse);
    if(!other){seams.set(start+"|"+end,{size,a:sample(from),b:sample(to)});continue}
    assert.deepEqual(sample(from),other.b);assert.deepEqual(sample(to),other.a);
    shared++;if(other.size!==size)transitions++;seams.delete(reverse);
   }
  }
 }
 assert.equal(seams.size,0,"open terrain edges");
}
assert.ok(transitions>0);
console.log(shared,"matching terrain edges including",transitions,"mixed-resolution edges");
// The local +Y axis runs from feet to head. Rolling must not change that heading.
const {createCanopyRider}=await import("../src/parasail/wing.js");
const {Vector3}=await import("three");
for(const pitch of [-1.53,-.2,.7]){
 const rig=createCanopyRider(),body=airStart(4);
 Object.assign(body,{pitch,bank:.94,course:.6,mode:pitch<-1?"fall":"wingsuit"});
 rig.update(body);rig.root.updateMatrixWorld();
 const spine=new Vector3(0,1,0).transformDirection(rig.root.children[0].matrixWorld);
 const direction=new Vector3(Math.sin(body.course)*Math.cos(pitch),Math.sin(pitch),-Math.cos(body.course)*Math.cos(pitch));
 assert.ok(spine.dot(direction)>.9999);
 assert.ok(rig.root.getObjectByName("Wingsuit").visible);
 rig.dispose();
}

// Replay the same commands as Play. Never replace the body on handoff.
const {launchInput,readyToFly,hasFlightInput}=await import("../src/parasail/launch.js");
const auto=spawn();
let leap=0,spread=0;
while(!readyToFly(auto)&&auto.elapsed<8){
 step(auto,launchInput(auto));
 if(!leap&&!auto.grounded){leap=auto.elapsed;assert.ok(auto.vy>0&&auto.jumping)}
 if(!spread&&auto.mode==="wingsuit")spread=auto.elapsed;
}
assert.ok(leap>1.9&&leap<2.4&&spread>3.4&&spread<4);
assert.ok(readyToFly(auto)&&auto.elapsed<6.5);
console.log("Automatic jump, suit and handoff seconds",leap,spread,auto.elapsed);
const neutral={lift:0,turn:0};
assert.ok(!hasFlightInput(neutral));
for(const control of [{turn:1},{turn:-1},{lift:1},{lift:-1},{toggle:true},{brake:true},{collapse:true}]){
 assert.ok(hasFlightInput({...neutral,...control}));
}
for(let i=0;i<3600;i++)step(auto,neutral);
assert.ok(auto.mode==="wingsuit"&&auto.glide>500);
const before={...auto};
step(auto,{lift:0,turn:1});
assert.ok(auto.bank<0&&Math.hypot(auto.vx-before.vx,auto.vy-before.vy,auto.vz-before.vz)<1);

{
// Measure manual response from the same summit handoff, before terrain contact.
const handoff=spawn();
while(!readyToFly(handoff)&&handoff.elapsed<8)step(handoff,launchInput(handoff));
function command(body,frames,input){
 for(let i=0;i<frames;i++)step(body,{...neutral,...input});
 return body;
}
const dive=command({...handoff},60,{lift:-1});
assert.ok(dive.pitch<handoff.pitch-.20&&dive.vy<handoff.vy-4&&dive.airspeed>handoff.airspeed,"half-second aim response without snapping");
command(dive,780,{lift:-1});
assert.ok(dive.vy< -65&&!dive.grounded,"sustained spread dive gains energy");
const tuck=command({...handoff},840,{collapse:true});
assert.ok(tuck.pitch<dive.pitch-.04&&tuck.vy<dive.vy-2,"distinct fast tuck");
command(tuck,120,{lift:1});
const peak=tuck.airspeed;
assert.equal(tuck.diveRelease.serial,1);
command(tuck,150,{lift:1});
assert.ok(tuck.pitch>.45&&tuck.vy>15&&tuck.airspeed<peak&&tuck.airspeed>peak*.8,"pullout redirects and retains momentum");
assert.equal(tuck.diveRelease.serial,1);
const bank=command({...handoff},60,{turn:1});
assert.ok(bank.course>.75 && bank.airspeed>handoff.airspeed*.9);
command(bank,30,{turn:-1});
assert.ok(bank.bank>1);
const gust=command({...handoff,wind:{...handoff.wind,x:handoff.wind.x-5}},1,{});
const still=command({...handoff},1,{});
assert.ok(gust.vx-still.vx>.25&&gust.vx-still.vx<1,"a gust bends rather than snaps trajectory");
}

{
 const {flightFov,horizontalFov}=await import("../src/parasail/flight-view.js");
 for(const rate of [30,60,120]){
  const lens=flightFov(),aspect=16/9,measure=(speed,dt,reset=false,helmet=false,reduced=false)=>
    horizontalFov(lens(speed,dt,reset,aspect,helmet,reduced),aspect);
  assert.ok(Math.abs(measure(0,0)-98)<1e-8);
  for(const [speed,target] of [[200,120],[93,98+22*.5**2.25],[20,98]]){
   let last=measure(speed,0);
   for(let i=0;i<rate*3;i++){
    const next=measure(speed,1/rate);
    assert.ok(next>=98-1e-8&&next<=120+1e-8&&Math.abs(next-target)<=Math.abs(last-target)+1e-8);
    if(i===0)assert.ok(Math.abs(next-last)<2);
    last=next;
   }
   assert.ok(Math.abs(last-target)<1e-5);
  }
  assert.ok(Math.abs(measure(200,.1,true,true)-108)<1e-8);
  assert.ok(Math.abs(measure(200,.1,false,false,true)-98)<1e-8);
 }
 const rig=createCanopyRider(),body=airStart(3);
 body.elapsed=1;
 const snapshot={...body};
 rig.update(body,0);
 const still=rig.root.quaternion.clone();
 rig.update(body,1);
 const shake=rig.root.quaternion.clone();
 assert.ok(still.angleTo(shake)>.005&&still.angleTo(shake)<.05);
 rig.update(body,1);
 assert.ok(shake.angleTo(rig.root.quaternion)<1e-6);
 rig.update(body,0);
 assert.ok(still.angleTo(rig.root.quaternion)<1e-6);
 assert.deepEqual(body,snapshot);
 rig.dispose();
}

// Measured from the same normal summit launch. The two slopes turn at
// different rates across the sightline, so counterbank timing is asymmetric.
{
 const approach=spawn();
 while(!readyToFly(approach)&&approach.elapsed<8)step(approach,launchInput(approach));
 for(let i=0;i<1620;i++)step(approach,{turn:0,lift:i<780?-1:0});
 assert.ok(!approach.grounded&&!approach.crash&&approach.airspeed>70);
 const routes=[];
 for(const [direction,counterbank] of [[-1,200],[0,0],[1,90]]){
  const pilot=structuredClone(approach);let peak=0,clearance=Infinity;
  for(let n=0;n<840&&!pilot.grounded&&!pilot.crash;n++){
   const turn=n<28?direction:n>=counterbank&&n<counterbank+28?-direction:0;
   step(pilot,{turn,lift:0});
   peak=Math.max(peak,pilot.near);clearance=Math.min(clearance,pilot.glide);
  }
  if(!direction){assert.ok(pilot.grounded&&pilot.impact>0&&pilot.crash);continue;}
  assert.ok(!pilot.grounded&&!pilot.crash&&pilot.airspeed>60&&pilot.z< -1500);
  assert.ok(peak>.4&&clearance>50,"adjacent rock triggers proximity above the floor");
  assert.ok(direction*(pilot.x-65)>35);
  routes.push({direction,peak,clearance});
 }
 console.log("Summit spur protected:",JSON.stringify(routes));
}

// Obstruction and current riding are independent of the renderer.
{
 const {deflect,ride}=await import("../src/parasail/current.js");
 const sample=(wall,t=0)=>deflect({x:0,y:0,z:-15},0,0,0,t,wall);
 const left=sample(x=>x< -50?200:-200),right=sample(x=>x>50?200:-200);
 assert.ok(left.x>0&&right.x<0);
 assert.ok(sample(x=>Math.abs(x)>50?200:-200).speed>left.speed);
 assert.ok(sample((x,z)=>z< -50?200:-200).y>0);
 const wake=(x,z)=>z>50?200:-200;
 assert.ok(sample(wake,1).y*sample(wake,3).y<0);
 const w={x:12,z:-16,y:7,speed:20,strength:1,rotor:.5};
 function pass(yaw,turn){
  const p={yaw,flow:0,airspeed:85,carry:0};
  let force;
  for(let i=0;i<120;i++)force=ride(p,w,turn,1,1/120,true);
  return {p,force};
 }
 const clean=pass(0,1),wrong=pass(0,-1),against=pass(Math.PI,0);
 assert.ok(clean.force.drive>wrong.force.drive&&wrong.force.drive>0&&against.force.drive<0);
 assert.ok(clean.force.yaw>0&&wrong.force.yaw===0&&clean.force.rise>0);
 assert.ok(pass(Math.PI/2,0).force.drift<0);
 const exit=ride(clean.p,{...w,strength:0},0,0,1/120,true);
 assert.ok(exit.yaw===0&&exit.drive===0&&clean.p.carry>wrong.p.carry);
 ride(clean.p,w,1,1,1/120,false);
 assert.equal(clean.p.carry+clean.p.flow,0);
}

// Water entry distinguishes a controlled descent, a skim and a fatal impact.
for(const [forward,vertical,crash] of [[12,-4,false],[42,-4,false],[95,-4,true],[12,-34,true]]){
 const body=airStart(4);
 Object.assign(body,{y:1.045,vy:vertical,vz:-forward,vx:0});
 step(body,{turn:0,lift:0});
 assert.equal(body.crash,crash);
}
