import assert from "node:assert/strict";
import {Scene} from "three";
import {mesas,ground,height,air} from "../src/parasail/wilderness.js";
import {contact,objectAt} from "../src/parasail/habitat.js";
import {practice,session} from "../src/parasail/freestyle.js";
import {plateauView} from "../src/parasail/plateau-view.js";
import {width,length} from "../src/parasail/plateaus.js";
import {roadAt,channelZ,valleyEcology} from "../src/parasail/valley-fit.js";
const origin=mesas(width,-5400),before=JSON.stringify(origin);
const scene=new Scene(),draw=plateauView(scene);
let max=0,count=0,minFlight=Infinity,maxGrade=0;
const telemetry=[];
for(let i=0;i<20;i++){
 const s=practice(i,false,true),p=mesas(s.x,s.z);
 assert.equal(s.y,p.y+225);
 assert(s.glide>=100);
 const run=session();let clearance=Infinity,lowAir=Infinity,highAir=-Infinity;
 for(let frame=0;frame<2600&&s.z>p.z-768&&!s.crash;frame++){
  run.advance(s,{turn:0,lift:0});
  clearance=Math.min(clearance,s.glide);lowAir=Math.min(lowAir,s.wind.y);highAir=Math.max(highAir,s.wind.y);
 }
 assert(!s.crash&&s.z<=p.z-768,"bridge approach "+i);
 assert(clearance>=30&&s.airspeed>=48,"bridge clearance and exit energy "+i);
 minFlight=Math.min(minFlight,clearance);
 telemetry.push({region:i,clearance:+clearance.toFixed(2),verticalAir:[+lowAir.toFixed(2),+highAir.toFixed(2)],exitSpeed:+s.airspeed.toFixed(2)});
 let previousBed=Infinity;
 for(let dx=-400;dx<=400;dx+=8){
  const dxWorld=dx*p.land.outlet,h=ground(p.x+dxWorld,channelZ(p,dxWorld));
  assert(h<=previousBed+.05,"disconnected drainage "+i);
  previousBed=h;
 }
 for(const road of p.land.access){
  let previous;
  for(let k=365;k<=700;k+=8){
   const a=roadAt(p,road,k),h=ground(a.x,a.z);
   assert(Math.abs(height(a.x,a.z)-h)<.32,"road render/contact mismatch");
   if(previous){
    const grade=Math.abs(h-previous.h)/Math.hypot(a.x-previous.x,a.z-previous.z);
    assert(grade<.10,"road slope "+i);maxGrade=Math.max(maxGrade,grade);
   }
   previous={...a,h};
  }
 }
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
  for(let dz=-46;dz<=46;dz+=8)assert(ground(x,z+dz)<=p.y+.04,"buried bridge deck");
  for(const o of bay.filter(o=>o.footing)){
   assert(Math.abs(ground(o.x,o.z)-o.y-2)<.001,"unseated bridge support");
   assert(Math.abs(o.y+o.h-(p.y+19))<.001,"unattached support cap");
  }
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
const p=mesas(width,-5400),t=p.towns[1],x=p.x,z=t.z+302,glide=15;
const landing=practice(0,false,true),y=ground(x,z)+glide,wind=air(x,y,z,0),sessionGlide=session();
Object.assign(landing,{x,z,y,wind,grounded:false,suit:true,mode:"glide",inflation:1,vx:wind.x,vz:wind.z-18,vy:-2.5,airspeed:19,glide,elapsed:0,pitch:-.1});
for(let f=0;f<1200&&!landing.grounded&&!landing.crash;f++)sessionGlide.advance(landing,{turn:0,lift:0,brake:0});
assert(landing.grounded&&!landing.crash&&landing.elapsed>2,"safe paraglider settlement approach");
const xUnder=p.x-240,zUnder=p.z+40,yUnder=p.y-70,wUnder=air(xUnder,yUnder,zUnder,0);
const below=practice(0,false,true),underRun=session();
Object.assign(below,{x:xUnder,z:zUnder,y:yUnder,wind:wUnder,yaw:Math.PI*.5,pitch:-.02,course:Math.PI*.5,
 vx:wUnder.x+68,vy:wUnder.y-1.2,vz:wUnder.z,airspeed:68,glide:yUnder-ground(xUnder,zUnder),horizontalSpeed:68});
let underMin=Infinity,crossed=false;
for(let j=0;j<1000&&below.x<p.x+150&&!below.grounded&&!below.crash;j++){
 underRun.advance(below,{turn:0,lift:0});underMin=Math.min(underMin,below.glide);
 if(Math.abs(below.x-p.x)<3&&below.y<p.y&&Math.abs(below.z-p.z)<430)crossed=true;
}
assert(crossed&&below.x>=p.x+150&&!below.crash&&!below.grounded&&underMin>20,"flyable line below bridge");
for(let i=Math.floor((p.x-470)/16);i<=Math.floor((p.x+470)/16);i++){
 for(let j=Math.floor((p.z-75)/16);j<=Math.floor((p.z+75)/16);j++){
  const o=objectAt(i,j);assert(!o||!valleyEcology(p,o.x,o.z)?.inRiver,"prop in active river ribbon");
 }
}
console.log({count,max,addresses:1100,revisit:"identical",minFlight,maxGrade,landingSeconds:landing.elapsed,underBridgeClearance:underMin});
console.log("BRIDGE_TELEMETRY "+JSON.stringify(telemetry));
