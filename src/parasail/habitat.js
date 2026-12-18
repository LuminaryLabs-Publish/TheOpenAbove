import {valleyEcology} from "./valley-fit.js";
import {tree,treeRadius,families} from "./forest.js";
import {nearest,township} from "./districts.js";
import {mesas,ground,district,regions,height,clamp} from "./wilderness.js";
import {reserved,visitPair} from "./plateaus.js";
// Deterministic 16 m cells. A single descriptor supplies visible scale and contact bounds.
const cache=new Map();
const rocks=["granite","shard","erratic","pillar","cobble","basalt","crag","scree","schist","block","slate","horn","stack","bench","fin","shard","cobble","spur","wedge","needle"];
const hash=(a,b)=>{const v=Math.sin(a*13.319+b*81.783)*34317.31;return v-Math.floor(v)};
export const station={kind:"station",x:-553,z:-1350,y:ground(-553,-1350),w:36,h:31};
export const towers=Array.from({length:7},(_,i)=>{
 const x=station.x-128*(i+1),z=station.z-59*(i+1);
 return {kind:"pylon",x,z,y:ground(x,z),w:2.7,h:33};
});
export const spans=[];
let previous={x:station.x-17,y:station.y+18,z:station.z-8};
for(const tower of towers){
 const end={x:tower.x,z:tower.z,y:tower.y+32};
 for(const side of [-1,1]){
  let prev;
  for(let j=0;j<=24;j++){
   const t=j/24;
   const x=previous.x+(end.x-previous.x)*t+side*2;
   const z=previous.z+(end.z-previous.z)*t-side*4;
   const y=previous.y+(end.y-previous.y)*t-2*Math.sin(t*Math.PI);
   if(prev)spans.push([prev,{x,y,z}]);prev={x,y,z};
  }
 }
 previous=end;
}
function landmark(x,y,z,pad){
 if(x<-1530||x>-490||z<-1850||z>-1290)return null;
 for(const o of [station,...towers]){
  if(y>o.y+o.h+pad||y<o.y-12)continue;
  const dx=Math.abs(x-o.x),dz=Math.abs(z-o.z);
  if(o===station?dx<36+pad&&dz<24+pad:Math.hypot(dx,dz)<o.w+pad)return o;
 }
 for(const [a,b] of spans){
  if(Math.abs(x-a.x)>8||Math.abs(z-a.z)>6)continue;
  const t=clamp((x-a.x)/(b.x-a.x)),cy=a.y+(b.y-a.y)*t,cz=a.z+(b.z-a.z)*t;
  if(Math.hypot(y-cy,z-cz)<pad+.21)return {kind:"cable",x,y:cy,z:cz,h:.21};
 }
 return null;
}
export function objectAt(i,j){
 const key=i+":"+j;
 if(cache.has(key))return cache.get(key);
 const o=place(i,j);
 // Retire old cells in small batches instead of flushing the active forest.
 if(cache.size>=18000){
  const keys=cache.keys();
  for(let k=0;k<128;k++)cache.delete(keys.next().value);
 }
 cache.set(key,o);return o;
}
function place(i,j){
 const a=hash(i,j),b=hash(i+9,j-13),r=hash(i-17,j+5);
 const x=16*i+3+10*b,z=16*j+3+10*a;
 const pair=mesas(x,z),hab=valleyEcology(pair,x,z);
 if(hab?.inRiver||reserved(pair,x,z))return null;
 const plaza=nearest(z);
 if(Math.abs(x-plaza.x)<135&&Math.abs(z-plaza.z)<402)return null;
 const [lo,hi,t]=district(x,z),id=r<t?hi:lo;
 if(Math.abs(x-station.x)<42&&Math.abs(z-station.z)<30||towers.some(t=>Math.hypot(x-t.x,z-t.z)<9))return null;
 const y=ground(x,z);if(y<1)return null;
 const slope=Math.max(Math.abs(height(x+4,z)-height(x-4,z)),Math.abs(height(x,z-4)-height(x,z+4)))/8;
 const summit=Math.abs(x)<40&&Math.abs(z)<34;
 const prop=(kind,name,w,h,color)=>({kind,name,x,y,z,w,h,color,id});
 if((summit&&Math.abs(x)<6)||slope>1.55)return null;
 // Small, spaced groups of roofed refuges along habitable contours.
 const village=hash(Math.floor(i/8),Math.floor(j/8))<(id===18?.95:.08);
 if(village&&slope<.28&&y<regions[id][3]&&i%2===0&&j%2===0&&a>.24){
  const n=b<.2?"tower":b<.6?"chalet":"barn";
  return prop("house",n,n==="tower"?4:6,n==="tower"?22:9,0xffffff);
 }
 // Preserve the launch ledge, ski lift and open shoreline corridors.
 const grove=.68+.26*Math.sin(x/113+Math.cos(z/145))+.22*Math.cos(z/78+x/191);
 const stand=pair?.referenceRoute
  ?(.74+.26*Math.cos(z/168+x/214+.5*Math.sin(x/96)))*(1-Math.min(.42,slope*.45))
  :1;
 if(!summit&&y>5&&slope<.86&&y<regions[id][3]-60&&a<clamp(regions[id][4]*(grove+(hab?.groves??0)*.56)*stand)&&
    !(Math.abs(x)<50&&z> -3700&&z<0)&&!(x< -480&&x> -1560&&z> -1880&&z< -1250)){
  // Keep published rim launches clear on both sides, including the air runout.
  // This protects actual dimensions in the approach, not just map pins.
  const launchClearance=!!pair&&Math.abs(x-pair.x)<515&&Math.abs(z-pair.z)>340&&Math.abs(z-pair.z)<840;
  return tree(id,x,y,z,r,b,slope,launchClearance,pair?.referenceRoute);
 }
 if(summit||a>.92||slope>.62&&a>.68){
  const size=summit?.6+b*1.7:1.2+b*3.5;
  return prop("stone",rocks[id],size,size*([3,12,17].includes(id)?3:1.14),[3,12,17].includes(id)?0xaf6646:id===15?0xbee5ed:0x736e68);
 }
 return null;
}
// Use the same world objects for collision, proximity scoring and visual placement.
export function nearby(x,z,r,visit){
 visitPair(mesas(x,z),x,z,r,visit);
 const p=nearest(z);
 if(Math.abs(x-p.x)<r+130&&Math.abs(z-p.z)<r+375){
  for(const o of township(z,ground).objects)if(Math.abs(x-o.x)<=r+o.w&&Math.abs(z-o.z)<=r+(o.depth??o.w))visit(o);
 }
 for(let i=Math.floor((x-r)/16);i<=Math.floor((x+r)/16);i++)
 for(let j=Math.floor((z-r)/16);j<=Math.floor((z+r)/16);j++){
  const o=objectAt(i,j);if(o)visit(o);
 }
}
export function separation(o,x,y,z){
 const h=y-o.y,dx=Math.abs(x-o.x),dz=Math.abs(z-o.z);
 const vertical=Math.max(0,h-o.h,-h);
 if(o.fallen)return Math.hypot(Math.max(0,dx-o.w),dz,vertical)-.65;
 if(o.kind==="tree"){
  const r=Math.hypot(dx,dz),base=o.h*families[o.family][4];
  return Math.min(Math.hypot(Math.max(0,r-treeRadius(o,clamp(h,0,o.h))),vertical),
    Math.hypot(Math.max(0,r-o.w),Math.max(0,base-h,h-o.h))+(h>base?o.w:0));
 }
 return Math.hypot(Math.max(0,dx-o.w),Math.max(0,dz-(o.depth??o.w)),vertical);
}
export function contact(x,y,z,u,v,w,pad=.44){
 const fixed=landmark(u,v,w,pad)||landmark((x+u)/2,(y+v)/2,(z+w)/2,pad);if(fixed)return fixed;
 const dx=u-x,dz=w-z,span=dx*dx+dz*dz;
 let hit=null;
 nearby((x+u)/2,(z+w)/2,17+Math.sqrt(span)*.5+pad,o=>{
  if(hit||Math.min(y,v)>o.y+o.h+pad||Math.max(y,v)<o.y-pad)return;
  const t=span?clamp(((o.x-x)*dx+(o.z-z)*dz)/span):1;
  if(separation(o,x+dx*t,y+(v-y)*t,z+dz*t)<=pad)hit=o;
 });
 return hit;
}
