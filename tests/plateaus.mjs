import assert from "node:assert/strict";
import {Scene} from "three";
import {mesas,ground} from "../src/parasail/wilderness.js";
import {contact} from "../src/parasail/habitat.js";
import {practice,session} from "../src/parasail/freestyle.js";
import {plateauView} from "../src/parasail/plateau-view.js";
import {width,length} from "../src/parasail/plateaus.js";
const origin=mesas(width,-5400),before=JSON.stringify(origin);
const scene=new Scene(),draw=plateauView(scene);
let max=0,count=0;
for(let i=0;i<20;i++){
 const s=practice(i,false,true),p=mesas(s.x,s.z);
 assert.equal(s.y,p.y+225);
 assert(s.glide>=100);
 const run=session();
 for(let frame=0;frame<2600&&s.z>p.z-768&&!s.crash;frame++)run.advance(s,{turn:0,lift:0});
 assert(!s.crash&&s.z<=p.z-768,"bridge approach "+i);
 const hit=(x,y,z)=>contact(x,y,z,x,y,z);
 for(const t of p.towns){
  assert.equal(ground(t.x,t.z),t.y);
  assert(t.lots.length>75&&t.crowds.length===6);
  count+=t.lots.length;
  for(const lot of t.lots){
   for(const x of [lot.x-lot.w,lot.x+lot.w])for(const z of [lot.z-lot.depth,lot.z+lot.depth]){
    assert.equal(ground(x,z),t.y);
    for(const u of [Math.floor(x/64),Math.ceil(x/64)])for(const v of [Math.floor(z/64),Math.ceil(z/64)])
     assert.equal(ground(u*64,v*64),t.y);
   }
  }
  assert(hit(t.lots[0].x,t.y+4,t.lots[0].z));
 }
 for(const bay of p.bays){
  const {x,y,z}=bay[0];
  assert(hit(x,y+2,z)&&hit(x+11,p.y+11,z)&&hit(x,p.y+18,z));
  assert(!hit(x,p.y+10,z));
 }
 assert(ground(p.x,p.z)<p.y-150);
 assert(!hit(p.x,p.y-70,p.z));
}
for(let n=1;n<=1100;n++){
 const p=mesas(width*n*(n%2?1:-1),length*n*31-5400);
 assert(Number.isFinite(p.y));
 if(n%20)continue;
 const t=p.towns[0];
 draw({...t,elapsed:n,vx:0,vy:0,vz:-80,airspeed:80});
 assert(scene.children.length<=20);
 let batches=0;
 scene.traverse(m=>{if(m.isInstancedMesh){
  assert(m.count<=m.instanceMatrix.count);
  batches++;
 }});
 max=Math.max(max,batches);
 assert(batches>6&&batches<=40);
}
assert.equal(JSON.stringify(mesas(width,-5400)),before);
console.log({count,max,addresses:1100,revisit:"identical"});
