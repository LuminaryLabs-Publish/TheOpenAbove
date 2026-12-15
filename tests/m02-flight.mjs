import assert from 'node:assert/strict';
import * as THREE from 'three';
import anchors from './alpine-anchors.json' with {type:"json"};
import {createMountains,waterAt} from '../src/parasail/valley.js';
import {createParasailState,advanceParasail,terrainHeight,makeAirRoutes,riverLevel,riverX} from '../src/parasail/parasail-flight-sim.js';
import {createCloudComboDomain} from '../src/domains/parasailing/cloud-combo/combo-domain.js';
import {advanceDiveRecovery} from '../src/domains/parasailing/slingshot/recovery-kit.js';
import {createFlightLog} from '../src/parasail/flight-log.js';
import {flightClearance} from '../src/parasail/ridge-field.js';
import {gainLabel} from '../src/parasail/flight-panel.js';
const c=createCloudComboDomain({heightAt:terrainHeight});
assert.deepEqual([makeAirRoutes(),c.zones],anchors);
let velocity=78.25;
for(const z of c.zones){
  const event=c.update({...z,chainVelocity:velocity});
  assert.equal(event.applied,c.current.momentum-velocity);
  assert.equal(gainLabel(event.applied,c.current.momentum),velocity<80?'+1.75 m/s · cap':'+0 m/s · cap');
  velocity=c.current.momentum;
  assert.equal(c.update(z),null);
}
assert.equal(c.current.combo,13);assert.equal(c.current.score,145210);
const f=createParasailState(),clamped=advanceParasail(f,{},1/60,()=>483);
assert.equal(clamped.y,502);assert.equal(clamped.vy,0);
assert.equal(clamped.verticalRate,120);assert.ok(clamped.clearanceCorrection>1.98);
const log=createFlightLog();
for(let i=0;i<100;i++)log.observe(clamped,0,0,1/60);
assert.deepEqual(log.snapshot().stamps,[]);
const rise=advanceDiveRecovery({phase:'recovering',awards:0,diveDistance:20,peakDescent:10},clamped,{pullBack:1});
assert.equal(rise.awards,0);assert.equal(rise.phase,'idle');
assert.ok(flightClearance({...f,vx:110},x=>x>550?490:0).clearance<20);
const traces=[30,60,120].map(hz=>{
  let s=f;
  for(let i=0;i<20*hz;i++){
    const t=i/hz;
    s=advanceParasail(s,{turn:t>=3&&t<5?.55:t>=6&&t<8?-.55:0,collapse:t>=10&&t<11},1/hz);
  }
  return new THREE.Vector3(s.x,s.y,s.z);
});
const spread=Math.max(...traces.map(v=>v.distanceTo(traces[1])));
assert.ok(spread<.0754);
const scene=new THREE.Scene(),mountains=createMountains(scene),camera=new THREE.PerspectiveCamera(67,1,.4,47000);
assert.ok(mountains.cable.minWireHeight>10);
const seams=new Map();
for(const item of scene.children){
  if(item.geometry?.attributes.position.count!==441)continue;
  const {position,color}=item.geometry.attributes;
  for(let k=0;k<441;k++)if(k%21===0||k%21===20||k<21||k>=420){
    const id=[position.getX(k),position.getZ(k)].join();
    const tuple=[position.getY(k),color.getX(k),color.getY(k),color.getZ(k)];
    if(seams.has(id))assert.deepEqual(seams.get(id),tuple);
    seams.set(id,tuple);
  }
}
assert.ok(seams.size>3000);
for(let z=5000;z>-5000;z-=10){
  assert.ok(riverLevel(z)>=riverLevel(z-10));
  assert.equal(waterAt(riverX(z),z),riverLevel(z));
  assert.ok(terrainHeight(riverX(z),z)<riverLevel(z));
}
const origin=mountains.field.ground(0,180);
let s={...f,chainVelocity:80};
for(let k=0;k<18000;k++){
  const t=k/60;
  s=advanceParasail(s,{turn:t>148&&t<152?Math.min(1,(Math.PI-s.yaw)*4):0},1/60,mountains.field.ground);
  if(k%15===0){
    camera.position.set(s.x,s.y+10,s.z+22);camera.lookAt(s.x,s.y,s.z);
    mountains.update(camera,s,t,false);
    assert.ok(mountains.total<=81&&mountains.visible>0);
  }
  assert.ok(s.glide>=19-1e-8);
  assert.ok(s.y>=mountains.field.surface(s.x,s.z)+19-1e-7);
}
for(const x of [-23000,23000,0])for(const z of [-29000,29000,180]){
  camera.position.set(x,900,z);camera.lookAt(x,800,z-80);
  for(let k=0;k<42;k++)mountains.update(camera,{x,z},0,true);
  assert.equal(mountains.total,81);assert.ok(mountains.visible>0);
}
assert.equal(mountains.field.ground(0,180),origin);
console.log({spread,seams:seams.size,wire:mountains.cable.minWireHeight,score:c.current.score,travel:s.distance,finish:[s.x,s.z],yaw:s.yaw});
