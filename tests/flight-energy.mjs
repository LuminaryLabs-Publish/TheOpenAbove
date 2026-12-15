import assert from "node:assert/strict";
import {advanceParasail,createParasailState} from "../src/parasail/parasail-flight-sim.js";
import {swingHarness} from "../src/parasail/aerodynamics.js";

function fly(s,c,seconds,hz=60){
  for(let i=0;i<seconds*hz;i++)s=advanceParasail(s,c,1/hz,()=>-500);
  return s;
}
const start={...createParasailState(),yaw:Math.PI/2};
const cruise=fly(start,{},6);
assert.ok(cruise.wind.z< -3);
assert.ok(Math.abs(cruise.vz-cruise.wind.z)<1);
assert.ok(Math.abs(cruise.vx-cruise.wind.x-cruise.airspeed)<1);
const dive=fly(cruise,{lift:-1},4);
assert.ok(dive.diveHead>3 && dive.airspeed>cruise.airspeed+2);
assert.ok(dive.vy<dive.wind.y-5);
const zoom=fly(dive,{lift:1},1);
const empty=fly({...dive,diveHead:0},{lift:1},1);
assert.ok(zoom.vy>empty.vy+1 && zoom.diveHead<dive.diveHead);
assert.ok(zoom.y-empty.y<dive.diveHead-zoom.diveHead);
assert.ok(Math.abs(fly(cruise,{lift:-1},4,30).diveHead-dive.diveHead)<.3);
let swing={sway:.25,swayRate:0},crossed=false;
for(let i=0;i<240;i++){
  swing=swingHarness(swing,0,{gust:0},1/60);
  crossed ||= swing.sway<0;
}
assert.ok(crossed && Math.abs(swing.sway)<.003);
console.log("Crosswind drift, dive energy, pull recovery, timestep consistency and damped swing passed.");
