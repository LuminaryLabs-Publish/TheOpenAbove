// Isolate plateau scene updates. No renderer or physics work is included.
import {Scene} from "three";
import {plateauView} from "../src/parasail/plateau-view.js";
import {mesas} from "../src/parasail/wilderness.js";
const scene=new Scene(),draw=plateauView(scene),p=mesas(2304,-5400);
const s={x:p.x,z:p.z+475,y:p.y+225,elapsed:0,vx:0,vy:0,vz:-609,airspeed:609};
for(const pass of ["cold","warm"]){
 const costs=[];
 let max=0,peak=0;
 s.z=p.z+475;
 for(let i=0;i<12000;i++){
  s.z-=609/120;s.elapsed+=1/120;
  const start=performance.now();
  draw(s);
  costs.push(performance.now()-start);
  if(i%12===0){
   let batches=0,instances=0;
   scene.traverse(m=>{if(m.isInstancedMesh&&m.visible){batches++;instances+=m.count}});
   max=Math.max(batches,max);peak=Math.max(peak,instances);
  }
 }
 costs.sort((a,b)=>a-b);
 console.log({pass,avgMs:costs.reduce((a,b)=>a+b,0)/costs.length,p99Ms:costs[11880],worstMs:costs.at(-1),maxBatches:max,peakInstances:peak});
}
