import assert from "node:assert/strict";
import {Scene,Box3,Vector3} from "three";
import {createCanopyRider} from "../src/parasail/wing.js";
import {createFlightLog} from "../src/parasail/flight-log.js";
import {createParasailState,advanceParasail} from "../src/parasail/parasail-flight-sim.js";

const scene=new Scene(),rig=createCanopyRider(),log=createFlightLog();
scene.add(rig.root);
const dt=1/60,ground=()=>0;
let f={...createParasailState(),chainVelocity:32,vz:-56};
const step=(c={},n=1)=>{
  for(let i=0;i<n;i++){
    const prev=f;
    f=advanceParasail(f,c,dt,ground);
    assert.ok(Number.isFinite(f.y)&&f.y>=19&&f.wind);
    assert.equal(f.chainVelocity,32);
    if(f.mode!==prev.mode)assert.ok(Math.hypot(f.vx-prev.vx,f.vy-prev.vy,f.vz-prev.vz)<2);
    log.observe(f,0,0,dt);
  }
  rig.update(f);
};
rig.update(f);
const old=rig.root.getObjectByName("Wing"),span=m=>new Box3().setFromObject(m,true).getSize(new Vector3()).x;
const initial=span(old);
step({toggle:true});
assert.equal(f.mode,"fall");assert.equal(old.parent,scene);
const next=rig.root.getObjectByName("Wing");
assert.notEqual(old,next);assert.ok(!next.visible);
step({},90);
assert.ok(f.vy< -8&&span(old)<initial*.8);
step({jet:true,lift:1,turn:.35},150);
assert.equal(f.mode,"jet");assert.ok(f.yaw>.9&&f.vy>10&&f.jetClimb);
assert.equal(log.snapshot().bestClimb,0);
step({jet:true},100);assert.ok(f.lockout&&f.energy<.02&&f.mode==="fall");
step({},240);assert.ok(f.vy<0);
step({toggle:true});assert.ok(next.visible&&span(next)<1);
step({},97);assert.equal(f.mode,"opening");assert.ok(f.pressure>.9);
step();assert.equal(f.mode,"glide");assert.equal(f.inflation,1);
step({},600);assert.equal(f.energy,1);assert.equal(rig.castoffs.length,0);
f={...createParasailState(),chainVelocity:32,y:190,vz:-55};
step({toggle:true});step({collapse:true},215);step({toggle:true});step({},98);
assert.ok(f.precision);step({},250);assert.ok(f.ridge);
console.log("Release, independent cloth, terminal descent, directional thrust, energy lock, fresh opening, thermal attribution, precision and ridge challenges passed");

// Render contracts for the flight rig, including cuts beyond the pool size.
const variants=new Set(),pilot=rig.root.getObjectByName("Pilot");
assert.equal(pilot.geometry.getAttribute("color").count,pilot.geometry.getAttribute("position").count);
for(const side of ["L","R"]){
  assert.equal(rig.root.getObjectByName("Shin"+side).parent.name,"Leg"+side);
  assert.ok(rig.root.getObjectByName("Arm"+side).geometry.index);
}
for(let release=0;release<5;release++){
  const cloth=rig.root.getObjectByName("Wing");
  variants.add(cloth);
  assert.equal(cloth.material.map,old.material.map);
  assert.equal(cloth.geometry.attributes.uv.count,cloth.geometry.attributes.position.count);
  assert.ok(cloth.geometry.attributes.normal.array.every(Number.isFinite));
  assert.ok(cloth.geometry.attributes.position.count<4000);
  step({toggle:true});
  assert.ok(rig.castoffs.length<=2);
  step({toggle:true});step({},98);
  assert.equal(f.mode,"glide");
  assert.ok(rig.root.getObjectByName("Wing").visible);
}
assert.equal(variants.size,3);
rig.dispose();
console.log("Pilot hierarchy, indexed fabric, pooled canopy and texture reuse passed");
