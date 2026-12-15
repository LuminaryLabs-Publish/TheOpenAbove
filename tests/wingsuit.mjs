import assert from "node:assert/strict";
import {Scene} from "three";
import {createWingsuitState,advanceParasail,windAt,terrainHeight} from "../src/parasail/parasail-flight-sim.js";
import {skim,suitForces} from "../src/parasail/wingsuit.js";
import {createCanopyRider} from "../src/parasail/wing.js";
import {flightClearance} from "../src/parasail/ridge-field.js";

const flat=()=>-1000;
const start=createWingsuitState();
function fly(s,control,seconds,hz=60,ground=flat){
  for(let i=0;i<Math.round(seconds*hz);i++){
    s=advanceParasail(s,control,1/hz,ground);
    assert.ok(Number.isFinite(s.y+s.x+s.z+s.vy+s.bank+s.skimScore));
    assert.ok(s.glide>=4+15*s.inflation-1e-6);
    assert.ok(s.charge>=0&&s.charge<=1&&s.energy>=0&&s.energy<=1);
  }
  return s;
}
assert.equal(start.mode,"wingsuit");
assert.equal(createWingsuitState(undefined,true).mode,"glide");
assert.deepEqual(start.wind,windAt(start.x,start.y,start.z,0));
assert.ok(start.horizontalSpeed>60&&start.inflation===0);
const dive=fly(start,{collapse:true},2),level=fly(start,{},2);
assert.equal(dive.mode,"fall");
assert.ok(dive.airspeed>level.airspeed+6&&dive.y<level.y-55);
const pull=fly(dive,{lift:1},1.25);
assert.ok(pull.mode==="wingsuit"&&pull.vy>10&&pull.airspeed<dive.airspeed);
assert.ok(fly(pull,{lift:1},.5).y>pull.y);
assert.ok(fly(start,{brake:true},1).airspeed<level.airspeed-12);
const turn=fly(start,{turn:1},1);
assert.ok(turn.yaw>.65&&turn.vx>25&&turn.airspeed>.92*level.airspeed);

// With equal relative velocity a translated air mass translates the rider equally.
const local={...start,vx:0,vy:-8,vz:-55};
const still=suitForces(local,{}, {x:0,y:0,z:0},1/120,{...local},0);
const drift=suitForces({...local,vx:10,vy:-3,vz:-63},{},{x:10,y:5,z:-8},1/120,{...local},0);
assert.deepEqual([drift.vx-still.vx,drift.vy-still.vy,drift.vz-still.vz],[10,5,-8]);
const pass=fly(start,{},7,60,terrainHeight);
assert.ok(pass.bestRun>160&&pass.charge===1&&pass.skimScore>160&&pass.protectedRise===0);
const boost=fly(pass,{jet:true},1),normal=fly({...pass,charge:0},{jet:true},1);
assert.ok(boost.burst>0&&boost.charge===0&&boost.airspeed>normal.airspeed+20);
assert.equal(fly(boost,{},1/60).burst,0);
const climb=fly(boost,{jet:true,lift:1},1.75);
assert.ok(climb.jetClimb&&climb.y>boost.y+50&&climb.burst===0);
const empty=fly(climb,{jet:true},1.4);
assert.ok(empty.lockout&&empty.mode==="wingsuit"&&empty.energy<.02);
const held=fly(empty,{jet:true},4);
assert.ok(held.lockout&&held.energy>.2&&held.mode==="wingsuit");
assert.equal(fly(fly(held,{},.05),{jet:true},.2).mode,"jet");
assert.ok(fly({...start,airspeed:189,vz:-190,charge:1},{jet:true},1).airspeed<=190);
const blocked=fly(start,{collapse:true},2,60,()=>start.y-4);
assert.ok(blocked.protectedRise>0&&blocked.charge===0&&blocked.skimScore===0);
for(const [mode,gap,guard,speed] of [["wingsuit",22,true,55],["glide",13,false,54],["jet",15,false,90],
  ["wingsuit",4,false,90],["wingsuit",36,false,90],["wingsuit",15,false,30]]){
  const next={...start,mode};
  skim(start,next,1/60,gap,guard,speed);
  assert.equal(next.skimScore,0);
}
const predicted=flightClearance({...start,x:0,y:15,vy:0,vx:100,vz:0},x=>x>=75?14:0);
assert.ok(predicted.alertIn>=.75&&predicted.alertIn<1);

const scene=new Scene(),rig=createCanopyRider();scene.add(rig.root);
const suit=rig.root.getObjectByName("Wingsuit");
let f={...start,chainVelocity:37};
for(const control of [{},{collapse:true},{jet:true},{toggle:true}]){
  const before=f;f=fly(f,control,1/60);rig.update(f);
  assert.ok(Math.hypot(f.vx-before.vx,f.vy-before.vy,f.vz-before.vz)<4);
  assert.equal(suit.visible,!control.toggle);
  assert.ok(suit.geometry.attributes.position.array.every(Number.isFinite));
}
assert.equal(f.mode,"opening");
assert.equal(fly(f,{jet:true},1).mode,"opening");
f=fly(f,{},98/60);rig.update(f);
assert.ok(f.mode==="glide"&&f.inflation===1&&rig.root.getObjectByName("Wing").visible);
f=fly(f,{toggle:true},1/60);rig.update(f);
assert.equal(f.mode,"wingsuit");assert.equal(f.chainVelocity,37);
assert.ok(suit.visible&&rig.castoffs.length===1);
rig.dispose();

const replay=hz=>[{}, {turn:1},{collapse:true},{lift:1},{jet:true},{turn:-1},{brake:true}]
  .reduce((f,c)=>fly(f,c,1,hz),start);
// verticalRate averages the last display interval, unlike the instantaneous solver velocity.
const {verticalRate:rate,...reference}=replay(120);
for(const hz of [30,60]){
  const {verticalRate,...state}=replay(hz);
  assert.deepEqual(state,reference);
  assert.ok(Math.abs(verticalRate-rate)<.1);
}
console.log("Wingsuit, air-relative motion, dive recovery, clean passes, overdrive, jet lockout, pilot rig, canopy, 30/60/120 Hz replay passed.");
