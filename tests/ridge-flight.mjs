import assert from "node:assert/strict";
import {ridgeField,flightClearance,scanLift} from "../src/parasail/ridge-field.js";
import {createFlightLog} from "../src/parasail/flight-log.js";
import {advanceParasail,createParasailState,terrainHeight} from "../src/parasail/parasail-flight-sim.js";
import {createCloudComboDomain} from "../src/domains/parasailing/cloud-combo/combo-domain.js";

const field=ridgeField();
const vertices=field.positions;
assert.equal(field.tiles.length,352);
const faces=new Set();
for(const {indices,min,max,farIndices} of field.tiles){
  const edges=new Map();
  let area=0;
  for(let k=0;k<farIndices.length;k+=3){
    const [a,b,c]=farIndices.subarray(k,k+3);
    const x=i=>vertices[3*i],z=i=>vertices[3*i+2];
    const twice=(x(c)-x(a))*(z(b)-z(a))-(x(b)-x(a))*(z(c)-z(a));
    assert.ok(twice>0,"distant faces must point up");
    area+=twice/2;
    for(const [i,j] of [[a,b],[b,c],[c,a]]){
      const id=Math.min(i,j)+":"+Math.max(i,j);
      edges.set(id,(edges.get(id)??0)+1);
    }
  }
  const boundary=[...edges].filter(([,n])=>n===1);
  assert.equal(boundary.length,40);
  for(const [key] of boundary){
    const [a,b]=key.split(":").map(Number);
    assert.ok(b-a===1||b-a===161,"each seam must retain unit steps");
  }
  assert.ok([...edges.values()].every(n=>n===1||n===2));
  assert.ok(Math.abs(area-(max[0]-min[0])*(max[2]-min[2]))<1e-6);

  for(let k=0;k<indices.length;k+=3){
    const ids=indices.subarray(k,k+3);
    const center=[0,0,0];
    faces.add(ids.join());
    for(const id of ids)for(let i=0;i<3;i++){
      const v=vertices[id*3+i];
      assert.ok(v>=min[i]&&v<=max[i],"culling bounds must contain every vertex");
      center[i]+=v/3;
    }
    const [x,y,z]=center;
    assert.ok(Math.abs(field.surface(x,z)-y)<1e-7,"query must follow the drawn diagonal");
    assert.ok(field.ground(x,z)>=terrainHeight(x,z));
  }
}
assert.equal(faces.size,70400);
assert.equal(field.surface(2,-50000),terrainHeight(2,-50000));
const start=createParasailState();
assert.deepEqual(flightClearance({...start,vy:-10},()=>460),{clearance:10,seconds:3,alertIn:2.25});
const wind=x=>({y:x>0?4:x===0?1:2});
assert.equal(scanLift(start,()=>0,wind).label,"RIGHT");
assert.equal(scanLift(start,x=>x>0?500:0,wind).label,"LEFT");
assert.equal(scanLift(start,()=>500,wind),null);
const log=createFlightLog();
for(let i=0;i<360;i++)log.observe({...start,wind:{y:3},vy:2,distance:5100,glide:66},3,1,1/60);
assert.equal(log.count,5);
log.snapshot().stamps.pop();
assert.equal(log.count,5);
log.reset();
assert.equal(log.count,0);
function fly(){
  let f=createParasailState();
  const chain=createCloudComboDomain({heightAt:terrainHeight});
  const book=createFlightLog();
  for(let i=0;i<12000;i++){
    const prev=chain.current;
    f=advanceParasail(f,{turn:i>5000?.3*Math.sin(i/400):0,lift:i%300<100,
      collapse:i%1500>1390,chainVelocity:prev.momentum},1/60,field.ground);
    chain.update(f);
    book.observe(f,chain.current.combo,0,1/60);
    assert.ok(chain.current.momentum>=prev.momentum);
    assert.ok(f.y>=field.surface(f.x,f.z)+19-1e-8);
    assert.ok(Number.isFinite(f.distance)&&f.glide>=19-1e-8);
  }
  assert.ok(chain.current.combo>=3&&book.snapshot().stamps.includes("Cross country"));
  return {f,score:chain.snapshot(),book:book.snapshot()};
}
const run=fly();
assert.deepEqual(run,fly());
console.log("70,400 faces and two matching 12,000-step flights",run.score.combo,run.book.stamps);
