import assert from "node:assert/strict";
import {advanceStride,stridePose} from "../src/parasail/stride.js";
import {spawn,step} from "../src/parasail/traverse.js";
import {launchInput} from "../src/parasail/launch.js";
import {createCanopyRider} from "../src/parasail/wing.js";
import {Vector3} from "three";

for(const speed of [-2,0,2,6,10,13]){
 let phase=0,previous=null;
 for(let i=0;i<480;i++){
  const gait=stridePose(phase,speed,i/120);
  for(const [index,leg] of gait.legs.entries()){
   assert.ok(Number.isFinite(leg.hip)&&leg.knee<=0);
   if(previous)assert.ok(Math.abs(leg.hip-previous.legs[index].hip)<.33);
  }
  if(gait.legs.some(l=>l.stance))assert.equal(gait.clearance,0);
  previous=gait;phase=advanceStride(phase,speed,1/120);
 }
 for(const hz of [30,60,144]){
  let compare=0;
  for(let i=0;i<hz*4;i++)compare=advanceStride(compare,speed,1/hz);
  assert.ok(Math.abs(compare-phase)<1e-9);
 }
}
const s=spawn(),rig=createCanopyRider(0),v=new Vector3();
let contacts=0,airborne=0,prior=null;
while(s.grounded&&s.elapsed<4){
 step(s,launchInput(s));rig.update(s);
 if(!s.grounded)break;
 rig.root.updateMatrixWorld(true);
 let low=Infinity;
 for(const name of ["ShinL","ShinR"]){
  const shin=rig.root.getObjectByName(name),positions=shin.geometry.attributes.position;
  for(let i=0;i<positions.count;i++){
   v.fromBufferAttribute(positions,i).applyMatrix4(shin.matrixWorld);
   low=Math.min(low,v.y-s.y+1.04);
  }
 }
 assert.ok(low>=-1e-6&&low<.11);
 if(low<1e-6)contacts++;else airborne++;
 const y=rig.root.children[0].position.y;
 if(prior!==null)assert.ok(Math.abs(y-prior)<.08);
 prior=y;
}
assert.ok(contacts>100&&airborne>10&&!s.grounded);
rig.dispose();
console.log("Stride matched across frame rates, sole contact and push-off verified",contacts,airborne);
