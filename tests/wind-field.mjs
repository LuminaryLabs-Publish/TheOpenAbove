import assert from "node:assert/strict";
import {terrainHeight,windAt,plume} from "../src/parasail/parasail-flight-sim.js";

let windward=0,lee=0;
for(let x=-1800;x<=1800;x+=150){
  const z=-900,y=terrainHeight(x,z)+160;
  const w=windAt(x,y,z,20);
  assert.deepEqual(w,windAt(x,y,z,20));
  assert.equal(w.speed,Math.hypot(w.x,w.z));
  assert.ok(w.z<0);
  const dx=90*w.x/w.speed,dz=90*w.z/w.speed;
  const delta=terrainHeight(x+dx,z+dz)-terrainHeight(x-dx,z-dz);
  if(delta>45){assert.ok(w.ridgeLift>0 && !w.downdraft);windward++}
  if(delta< -45){assert.ok(w.downdraft>0 && !w.ridgeLift);lee++}
  const high=windAt(x,y+1600,z,20);
  assert.equal(high.ridgeLift+high.downdraft+high.funnel,0);
  assert.ok(high.speed>13);
}
assert.ok(windward && lee);
assert.ok(windAt(210,100,0).funnel>.99);
assert.ok(windAt(210,100,0).speed>windAt(1900,terrainHeight(1900,0)+100,0).speed);
const core=plume(0,2200,0);
assert.equal(windAt(core.x,2200,core.z).updraft,0);
const boundary=120-180+45-410;
for(const key of ["x","y","z","gust"]){
  assert.ok(Math.abs(windAt(150,1000,boundary-.001)[key]-windAt(150,1000,boundary+.001)[key])<.001);
}
console.log("Wind layers, terrain response, valley flow and plume continuity passed");
