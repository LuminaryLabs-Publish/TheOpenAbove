import {air,ground,clamp} from "./wilderness.js";
import {createParasailState} from "./parasail-flight-sim.js";
const {sin,cos,hypot,atan2}=Math;
export function spawn(){
 const s=createParasailState();
 return {...s,x:0,z:0,y:ground(0,0)+1.04,vx:0,vy:0,vz:0,mode:"ground",inflation:0,
  wind:air(0,3641,0,0),airspeed:0,horizontalSpeed:0,verticalRate:0,near:0,phase:0,
  throttle:0,grounded:true,suit:false,speed:0,launch:0,held:false,jumping:false};
}
// Mutate one live body at 120 Hz. No awards, records or stored trajectories.
export function step(s,c,d=1/120){
 const w=s.wind=air(s.x,s.y,s.z,s.elapsed+=d);
 const edge=c.collapse&&!s.held;s.held=c.collapse;
 const approach=(v,target,k)=>v+clamp(target-v,-k*d,k*d);
 if(s.grounded){
  s.energy=Math.min(1,s.energy+.08*d);
  s.yaw+=c.turn*d*2.2;
  s.speed=approach(s.speed,c.lift*(c.lift<0?2:c.brake?10:8),c.lift?3.4:18);
  s.phase+=s.speed*d*1.84;
  s.vx=sin(s.yaw)*s.speed;s.vz=-cos(s.yaw)*s.speed;
  const x=s.x+s.vx*d,z=s.z+s.vz*d,h=ground(x,z)+1.04;
  const steep=h<s.y-1.1*hypot(x-s.x,z-s.z);
  const launchJet=c.jet&&s.energy>.25;
  if(!edge&&!launchJet&&(!steep||s.speed<3)){
   if(Math.abs(h-s.y)<.19){s.x=x;s.z=z;s.y=h}
   s.horizontalSpeed=Math.abs(s.speed);return;
  }
  s.grounded=false;s.suit=true;s.mode="fall";s.vy=launchJet?16:5;
  s.jumping=edge||launchJet;s.launch=0;s.pitch=.16;s.speed=0;
 }
 s.launch+=d;
 if(c.toggle&&s.mode!=="opening"){
  if(s.mode==="glide"){s.mode="wingsuit";s.serial++;s.inflation=0}
  else s.mode="opening";
 }
 const canopy=s.mode==="opening"||s.mode==="glide";
 if(canopy){s.inflation=Math.min(1,s.inflation+d/1.65);if(s.inflation===1)s.mode="glide"}
 if(s.energy<.001)s.lockout=true;
 if(!c.jet&&s.energy>.25)s.lockout=false;
 const burn=c.jet&&!canopy&&!s.lockout;
 s.throttle=canopy?0:approach(s.throttle,burn?1:0,burn?5:3);
 s.energy=clamp(s.energy+d*(s.throttle>.01?-.16*s.throttle:.042+.00042*s.airspeed));
 const tuck=!canopy&&(c.collapse&&!s.jumping||s.launch<1.5&&!burn);
 if(!c.collapse)s.jumping=false;
 if(!canopy)s.mode=burn?"jet":tuck?"fall":"wingsuit";
 const ax=s.vx-w.x,az=s.vz-w.z,ay=s.vy-w.y;
 const horizontal=hypot(ax,az),v=hypot(horizontal,ay);
 const pitch=atan2(ay,horizontal),loading=clamp((v-9)/27);
 const pull=s.launch<2.1&&!burn&&!canopy?0:c.lift;
 s.bank+=(-c.turn*(canopy?.65:1.32)-s.bank)*d*6;
 s.yaw-=s.bank*d*(canopy?.87:clamp(74/(v+14),.43,1.5));
 const heading=atan2(ax,-az);
 const slip=atan2(sin(s.yaw-heading),cos(s.yaw-heading));
 const course=heading+slip*d*(tuck?1.7:4.2);
 const flare=!!c.brake&&!tuck;
 const aim=tuck?-1.535:canopy?-.19+.14*pull+.13*Number(flare):
   -.16+pull*(pull<0?1.14:.19+.99*clamp((v-34)/45))+.32*Number(flare)+.2*s.throttle;
 const authority=canopy?1:Math.max(loading,s.throttle);
 const angle=pitch+clamp((aim-pitch)*2.6,-1.9,1.45)*d*authority;
 const drag=canopy?.006*s.inflation**2:tuck?.00043:.00068+.00014*s.bank**2;
 const speed=clamp(v+d*(s.throttle*39-9.81*sin(angle)*authority-drag*v*v-(flare?.38*v:0)),0,203);
 const planar=cos(angle)*speed;
 s.vx=w.x+sin(course)*planar;s.vz=w.z-cos(course)*planar;
 s.vy=w.y+sin(angle)*speed-9.81*d*(1-authority);
 s.airspeed=hypot(planar,s.vy-w.y);s.pitch=atan2(s.vy-w.y,planar);
 s.horizontalSpeed=hypot(s.vx,s.vz);s.pressure=loading;
 s.canopyCollapse=approach(s.canopyCollapse,canopy&&c.collapse?1:0,2);
 s.vy-=s.canopyCollapse*d*65;
 s.x+=s.vx*d;s.z+=s.vz*d;s.y+=s.vy*d;
 const floor=ground(s.x,s.z);
 s.glide=s.y-floor;s.verticalRate=s.vy;s.near=clamp(1-s.glide/58)*clamp(v/55);
 if(s.glide<1.04){
  const landed=spawn();
  Object.assign(s,landed,{x:s.x,z:s.z,y:floor+1.04,yaw:s.yaw,elapsed:s.elapsed,energy:s.energy,wind:w,held:c.collapse,serial:s.serial});
 }
}
