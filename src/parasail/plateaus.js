import {fitValley,valleySurface,roadFit} from "./valley-fit.js";
import parts from "./plateau-parts.json" with {type:"json"};
// Keep the entire footprint inside the flat shelf, allowing for a 64 m terrain cell diagonal.
export const townRadius=273;
export const width=2304,length=3456;
const cells=new Map(),layouts=new Map();
export function pair(i,j,raw,ground){
 if(!i)return null; // Preserve the original summit, cableway, river and regional flight line.
 const id=i+":"+j;
 let p=cells.get(id);
 if(p)return p;

 let seed=Math.imul(i,73856093)^Math.imul(j,19349663)^Math.imul(Math.floor(i/4294967296),7919)^Math.floor(j/4294967296);
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
 const x=i*width+Math.round(random()*660-330),z=j*length-5400+Math.round(random()*460-230);
 const samples=[raw(x,z-768),raw(x,z+768),raw(x-420,z),raw(x+420,z)].sort((a,b)=>a-b);
 const y=Math.round(Math.max(260,(samples[1]+samples[2])*.5+74+random()*47));
 p={id,x,z,y,phase:random()*6.28,seed,
  get bridge(){return {north:z-480,south:z+480,center:x,deck:y+2,spawn:{x,z:z+475,y:y+225}};},
  get towns(){return layout(this,ground).towns},
  get bays(){return layout(this,ground).bays}};
 p.land=fitValley(p,raw);
 if(cells.size>=1024)cells.delete(cells.keys().next().value);
 cells.set(id,p);return p;
}
// Distant terrain queries never allocate buildings or individual beams.
function layout({id,x,y,z,seed},ground){
 if(layouts.has(id))return layouts.get(id);
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
 const p={towns:[]};
 for(const sign of [-1,1]){
  const style=Math.floor(random()*6);
  const t={id:"mesa:"+id+":"+sign,x,z:z+sign*768,y,style,lots:[],crowds:[]};
  for(const side of [-1,1]){
   for(const offset of [-70,0,70])t.crowds.push({x:x+side*13,y,z:t.z+offset,count:14+style*2});
   for(let a=0;a<7;a++)for(let b=-7;b<=7;b++){
    if(a>0&&random()<.12)continue;
    const landmark=a===0&&Math.abs(b)===4;
    const k=parts.skyline[(landmark?3:0)+Math.floor(random()*3)];
    const scale=landmark?1.65:1+random()*.43;
    const dx=side*(36+a*39+random()*4),dz=b*36+random()*4;
    if(Math.hypot(Math.abs(dx)+k.w*scale,Math.abs(dz)+k.depth*scale)>townRadius)continue;
    t.lots.push({...k,scale,kind:"house",x:x+dx,y,z:t.z+dz,w:k.w*scale,h:k.h*scale,depth:k.depth*scale});
   }
  }
  p.towns.push(t);
 }
 p.bays=Array.from({length:10},(_,n)=>parts.trestle.map(o=>{
   const X=x+o.x,Z=z-432+n*96+o.z;
   if(o.y===-300){
     const floor=ground(X,Z)-2,top=y+19;
     return {...o,kind:"structure",x:X,z:Z,y:floor,h:maxSpan(floor,top),footing:true};
   }
   return {...o,kind:"structure",x:X,y:y+o.y,z:Z};
 }));
 if(layouts.size>=32)layouts.delete(layouts.keys().next().value);
 layouts.set(id,p);return p;
}
const maxSpan=(bottom,top)=>Math.max(1,top-bottom);
export const shapePlateau=(x,z,h,p)=>valleySurface(p,x,z,h);
export function square(p,z){
 if(p&&Math.abs(Math.abs(z-p.z)-768)<120)return p.towns[Number(z>p.z)];
}
export function reserved(p,x,z){
 if(!p)return false;
 const dx=Math.abs(x-p.x),dz=Math.abs(z-p.z);
 const road=roadFit(p,x,z);
 return Math.hypot(dx,dz-768)<townRadius+22||dx<104&&dz<810||!!(road&&road.offset<16&&road.edge>.05);
}
export function visitPair(p,x,z,r,visit){
 if(!p||Math.abs(x-p.x)>r+townRadius)return;
 const test=o=>{if(Math.abs(x-o.x)<=r+o.w&&Math.abs(z-o.z)<=r+o.depth)visit(o)};
 for(const t of p.towns)if(Math.abs(z-t.z)<r+townRadius)t.lots.forEach(test);
 if(Math.abs(x-p.x)>r+16)return;
 const a=Math.max(0,Math.ceil((z-p.z-r+384)/96)),b=Math.min(9,Math.floor((z-p.z+r+480)/96));
 for(let i=a;i<=b;i++)p.bays[i].forEach(test);
}
