import {airStart,step} from "../src/parasail/traverse.js";
import {ground,air} from "../src/parasail/wilderness.js";
import {launchInput,readyToFly} from "../src/parasail/launch.js";
const round=x=>Number(x.toFixed(2));
const dt=1/120;
const out={};
for(const [label,id,yaw,depth,dive] of [["shallow",0,0,850,.18],["ridge",0,0,850,1],["coast-crosswind",4,.7,900,1],["slow-pull",4,0,900,.16]]){
 const s=airStart(id),depthStart=s.y+depth;s.y=depthStart;
 Object.assign(s,{wind:air(s.x,s.y,s.z,0),yaw,course:yaw,glide:s.y-ground(s.x,s.z)});
 const first={x:s.x,z:s.z},r={maxSpeed:0,peakSink:0,highestAfterPull:-Infinity,releaseCount:0};
 let triggerY=0;
 for(let i=0;i<120*10&&!s.crash&&!s.grounded;i++){
   const t=i*dt,deep=t>=1&&t<5,release=t>=5&&t<6.4;
   if(i===600)triggerY=s.y;
   const prev=s.diveRelease?.serial??0;
   step(s,{lift:deep?-dive:release?.88:0,turn:0,collapse:deep&&dive===1},dt);
   r.maxSpeed=Math.max(r.maxSpeed,s.airspeed);
   r.peakSink=Math.max(r.peakSink,-s.vy);
   if(i>=600)r.highestAfterPull=Math.max(r.highestAfterPull,s.y-triggerY);
   if((s.diveRelease?.serial??0)>prev)r.releaseCount++;
   if([599,719,839,1199].includes(i))r['t'+round(t+dt)]={airspeed:round(s.airspeed),vy:round(s.vy),alt:round(s.y),windY:round(s.wind.y)};
 }
 out[label]={...r,maxSpeed:round(r.maxSpeed),peakSink:round(r.peakSink),highestAfterPull:round(r.highestAfterPull),distance:round(Math.hypot(s.x-first.x,s.z-first.z)),crashed:s.crash};
}
console.log(JSON.stringify(out,null,2));
