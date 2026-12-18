import assert from "node:assert/strict";
import {atlasCell,cellWidth,cellLength,cellOriginZ,summit,ledgesInCell,ledgeBody,proveLedge} from "../src/parasail/ledge-catalog.js";
import {ground,regions} from "../src/parasail/wilderness.js";
import {advanceStride} from "../src/parasail/stride.js";
assert.deepEqual(atlasCell(-cellWidth*12,cellOriginZ+cellLength*61),[-12,61]);
assert.deepEqual(atlasCell(cellWidth*62,cellOriginZ-cellLength*850),[62,-850]);
assert.ok(proveLedge(summit));
const reached=new Set();
let proven=0;
for(let region=0;region<20;region++){
 const j=Math.round((-32000*region-3100-cellOriginZ)/cellLength);
 const ledges=[...ledgesInCell(-1,j),...ledgesInCell(1,j)];
 assert.ok(ledges.length,`Missing trained launch in region ${region}`);
 for(const ledge of ledges){
  const pilot=ledgeBody(ledge);assert.equal(pilot.y,ground(ledge.x,ledge.z)+1.04);
  assert.equal(pilot.mode,"ground");assert.equal(pilot.speed,0);assert.equal(pilot.yaw,ledge.yaw);
  assert.ok(Object.isFrozen(ledge));
  assert.deepEqual(proveLedge(ledge),ledge.proof);
  assert.ok(ledge.proof.duration<=6&&ledge.proof.speed>24&&ledge.proof.clearance>=1.04);
  reached.add(ledge.region);proven++;
 }
}
assert.equal(reached.size,regions.length);
for(const [i,j] of [[-12,61],[62,-850],[1,6500],[-2,-1200]]){
 const available=ledgesInCell(i,j);
 assert.ok(available.length,`Unpopulated remote cell ${i},${j}`);
 assert.ok(available.every(ledge=>Math.abs(ledge.x)>2000&&proveLedge(ledge)));
}
const pace=(v)=>advanceStride(0,v,1);
const old=v=>v*3.95/Math.sqrt(1+(v/4)**2);
assert.equal(pace(0),0);
assert.ok(pace(3)<old(3)*.8&&pace(6)<old(6)*.92);
assert.equal(pace(13),old(13));
console.log(`World atlas: ${proven} repeatable launches in all ${reached.size} biomes, four remote cells, original summit and slower ramp cadence passed.`);
