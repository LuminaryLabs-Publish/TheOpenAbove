import {contact} from "./habitat.js";
import {air,ground,clamp} from "./wilderness.js";
import {createParasailState} from "./parasail-flight-sim.js";
const {sin,cos,hypot,atan2}=Math;
export function spawn(){
 const s=createParasailState();
 return {...s,x:0,z:-16,y:ground(0,-16)+1.04,vx:0,vy:0,vz:0,mode:"ground",inflation:0,
  wind:air(0,3641,0,0),airspeed:0,horizontalSpeed:0,verticalRate:0,near:0,phase:0,
  kick:0,impact:0,throttle:0,grounded:true,suit:false,speed:0,launch:0,held:false,jumping:false};
}
// Optional free-flight entry above each region. Terrain still streams across every boundary.
export function airStart(id){
 const s=spawn(),x=0,z=-32000*id-3100;
 let y=ground(x,z)+680;
 for(let i=0;i<=12;i++)y=Math.max(y,ground(x,z-i*75)+260);
 const w=air(x,y,z,0);
 return {...s,x,y,z,wind:w,grounded:false,suit:true,mode:"wingsuit",launch:4,
  vx:w.x,vy:w.y-17,vz:w.z-74,horizontalSpeed:74-w.z,airspeed:76,glide:y-ground(x,z),pitch:-.22};
}
// Mutate one live body at 120 Hz. No awards, records or stored trajectories.
export function step(s,c,d=1/120){
 const w=s.wind=air(s.x,s.y,s.z,s.elapsed+=d);
 s.kick=Math.max(0,s.kick-d);s.impact=Math.max(0,s.impact-d);
 const edge=c.collapse&&!s.held;s.held=c.collapse;
 const approach=(v,target,k)=>v+clamp(target-v,-k*d,k*d);
 if(s.grounded){
  s.energy=Math.min(1,s.energy+.08*d);
  s.yaw+=c.turn*d*2.2;
  s.water=ground(s.x,s.z)===0;
  s.speed=approach(s.speed,c.lift*(s.water?1.55:c.lift<0?2:c.brake?13:10),c.lift?12:26);
  s.phase+=s.speed*d*1.84;
  s.vx=sin(s.yaw)*s.speed;s.vz=-cos(s.yaw)*s.speed;
  const x=s.x+s.vx*d,z=s.z+s.vz*d,h=ground(x,z)+1.04;
  const steep=h<s.y-1.1*hypot(x-s.x,z-s.z);
  const launchJet=c.jet&&s.energy>.25;
  if(!edge&&!launchJet&&(!steep||s.speed<3)){
   if(Math.abs(h-(s.water?1.04:s.y))<.23&&!contact(s.x,s.y,s.z,x,h,z)){s.x=x;s.z=z;s.y=s.water?.19+.07*Math.sin(s.elapsed*3):h}
   s.horizontalSpeed=Math.abs(s.speed);return;
  }
  if(s.water)s.y=1.04;
  // On a wall, preserve the pilot's tangential input but direct the initial jet
  // away from the face. Repeated takeoffs into the slope used to reset the body.
  if(launchJet&&!s.water){
   const dx=ground(s.x-2,s.z)-ground(s.x+2,s.z);
   const dz=ground(s.x,s.z-2)-ground(s.x,s.z+2);
   const norm=hypot(dx,dz);
   if(norm>3){
    const nx=dx/norm,nz=dz/norm;
    const fx=sin(s.yaw),fz=-cos(s.yaw),out=fx*nx+fz*nz;
    const push=Math.max(0,.55-out);
    s.yaw=atan2(fx+push*nx,-fz-push*nz);
    s.vx=sin(s.yaw)*9;s.vz=-cos(s.yaw)*9;
   }
  }
  s.kick=.18;s.water=false;s.grounded=false;s.suit=true;s.mode="fall";s.vy=launchJet?16:5;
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
 s.leftBrake=approach(s.leftBrake,canopy?(c.brake?1:Math.max(0,-c.turn)):0,5);
 s.rightBrake=approach(s.rightBrake,canopy?(c.brake?1:Math.max(0,c.turn)):0,5);
 s.swayRate+=d*(-28*s.sway-5*s.swayRate+12*s.bank+1.4*w.gust);
 s.sway+=s.swayRate*d;
 const burn=c.jet&&!canopy&&!s.lockout;
 if(burn&&s.mode!=="jet")s.kick=.18;
 s.throttle=canopy?0:approach(s.throttle,burn?1:0,burn?5:3);
 s.energy=clamp(s.energy+d*(s.throttle>.01?-.16*s.throttle:.042+.00042*s.airspeed));
 const tuck=!canopy&&(c.collapse&&!s.jumping||s.launch<1.5&&!burn);
 if(!c.collapse)s.jumping=false;
 if(!canopy)s.mode=burn?"jet":tuck?"fall":"wingsuit";
 const ax=s.vx-w.x,az=s.vz-w.z,ay=s.vy-w.y;
 const horizontal=hypot(ax,az),v=hypot(horizontal,ay);
 const pitch=atan2(ay,horizontal),loading=clamp((v-9)/27);
 const pull=s.launch<2.1&&!burn&&!canopy?0:c.lift;
 s.pullBack=pull;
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
 const obj=contact(s.x,s.y,s.z,s.x+s.vx*d,s.y+s.vy*d,s.z+s.vz*d);
 if(obj){
  // Glancing strikes retain tangential speed. Push out along the contact normal.
  const nx=s.x-obj.x,nz=s.z-obj.z,len=hypot(nx,nz)||1;
  const inward=Math.min(0,(nx*s.vx+nz*s.vz)/len);
  s.vx-=1.23*inward*nx/len;s.vz-=1.23*inward*nz/len;
  if(!s.impact){s.kick=.18;s.impact=.45;s.vx*=.78;s.vz*=.78}
  if(s.y>=obj.y+obj.h-.3)s.vy=Math.max(3,-s.vy*.2);
  s.x+=nx/len*.095;s.z+=nz/len*.095;
 }
 s.x+=s.vx*d;s.z+=s.vz*d;s.y+=s.vy*d;
 const floor=ground(s.x,s.z);
 s.glide=s.y-floor;s.verticalRate=s.vy;s.near=clamp(1-s.glide/58)*clamp(v/55);
 if(s.glide<1.04&&floor===0&&s.horizontalSpeed>32&&s.vy>-12){
  // Shallow contact planes over water. Steep approaches enter the water.
  s.y=s.glide=1.04;s.vy=Math.max(.1,s.vy);s.vx*=1-.28*d;s.vz*=1-.28*d;
 }else if(s.glide<1.04){
  const hard=Math.abs(s.vy)>12||s.horizontalSpeed>32;
  const landed=spawn();
  Object.assign(s,landed,{x:s.x,z:s.z,y:floor===0?.19:floor+1.04,water:floor===0,yaw:s.yaw,elapsed:s.elapsed,kick:hard?.18:0,impact:hard?.45:0,energy:s.energy,wind:w,held:c.collapse,serial:s.serial});
 }
}
