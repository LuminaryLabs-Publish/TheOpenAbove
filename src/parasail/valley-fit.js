import {ridgeShoulder} from "./world-scale.js";

// Local terrain features shared by the sampler, scenery placement, and flight.
const {abs,max,min,hypot,sin,cos}=Math;
const clamp=(v,a=0,b=1)=>max(a,min(b,v));
const ease=n=>{const t=clamp(n);return t*t*(3-2*t)};
const lerp=(a,b,t)=>a+(b-a)*t;
export const accessStart=246,accessEnd=746;
export const reach=470;
export const townOffsets=[-768,768];
export function fitValley({x,z,phase,y},raw){
 const west=raw(x-750,z),east=raw(x+750,z);
 const outlet=west<=east?-1:1;
 return {outlet,access:townOffsets.map((offset,i)=>{
   const sign=i===0?-1:1,side=sign*outlet;
   const base=z+offset+sign*90;
   const rise=clamp(raw(x+side*accessEnd,base+sign*75)-y,-24,24);
   return {offset,sign,side,base,rise};
 })};
}
export const channelZ=(p,dx)=>p.z+22*sin(dx/185)+13*sin(dx/99+p.phase)*ease(abs(dx)/140);
export const bedY=(p,dx)=>p.y-190-dx*p.land.outlet*.038;
export function roadAt(p,road,d){
 const t=clamp((d-accessStart)/(accessEnd-accessStart));
 const grade=clamp((d-365)/(accessEnd-365));
 const bend=road.sign*(75*t+44*sin(Math.PI*t));
 return {x:p.x+road.side*d,z:road.base+bend,y:p.y+road.rise*ease(grade)};
}
export function roadFit(p,x,z){
 const dx=x-p.x;
 if(abs(dx)>accessEnd+8||abs(dx)<accessStart-12)return null;
 for(const road of p.land.access){
  const d=dx*road.side;
  if(d<accessStart-12||d>accessEnd+8||abs(z-road.base)>117)continue;
  const at=roadAt(p,road,d),offset=abs(z-at.z);
  if(offset>110)continue;
  return {offset,weight:1-ease((offset-23)/66),edge:1-ease((d-accessEnd+42)/50),y:at.y};
 }
 return null;
}
export function valleySurface(p,x,z,h){
 const dx=x-p.x,dz=z-p.z,s=abs(dx),a=abs(dz);
 if(s>790||a>1475)return h;
 const envelope=(1-ease((s-685)/105))*(1-ease((a-1290)/185));
 // Two broad, notched ridge shoulders. Cap is a small bench, not a column.
 const local=a-768;
 const grain=13*sin(dx*.013+local*.021+p.phase)+11*cos(local*.024-dx*.011);
 const elliptical=hypot(dx*.94,local*.87);
 const radius=elliptical+grain*ease((elliptical-385)/85);
 const slab=1-ease((radius-385)/172);
 const shoulder=(1-ease((s-365)/385))*(1-ease((abs(local)-265)/445));
 const ridge=p.y-72-abs(dx)*.128
  +36*sin(local/135+.45)*ease((radius-340)/200)
  +11*sin(dx/43+local/75)*ease((radius-340)/180);
 h=lerp(h,ridge,envelope*.86*shoulder);
 if(p.referenceRoute)h+=ridgeShoulder(dx,dz,p.phase);
 const cut=abs(z-channelZ(p,dx));
 const trough=bedY(p,dx)+.014*cut+max(0,cut-25)*.76;
 const walls=(1-ease((cut-158)/166))*(1-ease((s-480)/294));
 h=lerp(h,trough,envelope*walls);
 h=lerp(h,p.y,slab*envelope);
 // Clear the full trestle, not just the creek directly below its midpoint.
 // The shoulders rise into the abutments at the ends rather than crossing its deck.
 const gap=(1-ease((s-45)/99))*(1-ease((a-401)/25));
 const underDeck=p.y-189*(1-ease((a-142)/286));
 h=lerp(h,min(h,underDeck),gap);
 if(p.referenceRoute&&a>=480&&a<546){
  // Join each end to the actual deck datum without raising the flight gap.
  // Leave a whole contact-grid cell clear before lifting the approach.
  const tie=(1-ease((s-7)/8))*ease((a-488)/12)*(1-ease((a-500)/46));
  h=lerp(h,p.bridge.deck,tie);
 }
 const road=roadFit(p,x,z);
 if(road && s>354) h=lerp(h,road.y,road.weight*road.edge*ease((s-354)/15));
 return h;
}
export function valleyEcology(p,x,z){
 if(!p||abs(x-p.x)>790||abs(z-p.z)>1475)return null;
 const dx=x-p.x,d=abs(z-channelZ(p,dx)),r=roadFit(p,x,z);
 const bank=(1-ease((d-42)/220))*(1-ease((abs(dx)-460)/300));
 const path=r?.offset<15?r.edge:0;
 const groves=(.55+.23*sin(dx/89+cos(z/47))+.2*sin(z/74+dx/173))*bank;
 return {bank,path,groves,inRiver:abs(dx)<=reach+4&&d<15.5};
}
