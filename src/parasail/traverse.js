import config from "./gameplay-config.json" with {type:"json"};
import {advanceStride} from "./stride.js";
import {attitude,orientation} from "../domains/parasailing/freestyle/attitude.js";
import {ride} from "./current.js";
import {contact} from "./habitat.js";
import {air,ground,clamp} from "./wilderness.js";
const {sin,cos,hypot,atan2}=Math;
export function spawn(){
 return {loop:null,twist:0,flip:0,rotation:null,frameQ:null,crash:false,flow:0,lean:0,carry:0,yaw:0,bank:0,pitch:0,course:0,elapsed:0,serial:0,pressure:0,glide:1.04,
  leftBrake:0,rightBrake:0,sway:0,swayRate:0,canopyCollapse:0,recoveryLift:0,water:false,
  x:0,z:-16,y:ground(0,-16)+1.04,vx:0,vy:0,vz:0,mode:"ground",inflation:0,
  wind:air(0,3641,0,0),airspeed:0,horizontalSpeed:0,verticalRate:0,near:0,phase:0,
  kick:0,impact:0,grounded:true,suit:false,speed:0,launch:0,held:false,jumping:false};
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
 const previous=s.wind;
 const w=s.wind=air(s.x,s.y,s.z,s.elapsed+=d);
 s.kick=Math.max(0,s.kick-d);s.impact=Math.max(0,s.impact-d);
 const edge=c.collapse&&!s.held;s.held=c.collapse;
 const approach=(v,target,k)=>v+clamp(target-v,-k*d,k*d);
 if(s.grounded){
  s.yaw+=c.turn*d*2.2;
  s.water=ground(s.x,s.z)===0;
  s.speed=approach(s.speed,c.lift*(s.water?1.55:c.lift<0?2:c.brake?13:10),c.lift?12:26);
  s.phase=advanceStride(s.phase,s.speed,d);
  s.vx=sin(s.yaw)*s.speed;s.vz=-cos(s.yaw)*s.speed;
  const x=s.x+s.vx*d,z=s.z+s.vz*d,h=ground(x,z)+1.04;
  const steep=h<s.y-1.1*hypot(x-s.x,z-s.z);
  if((!edge||s.water)&&(!steep||s.speed<3)){
   if(Math.abs(h-(s.water?1.04:s.y))<.23&&!contact(s.x,s.y,s.z,x,h,z)){s.x=x;s.z=z;s.y=s.water?.19+.07*Math.sin(s.elapsed*3):h}
   s.horizontalSpeed=Math.abs(s.speed);return;
  }
  s.kick=.18;s.water=false;s.grounded=false;s.suit=true;s.mode="fall";s.vy=5;
  s.jumping=edge;s.launch=0;s.pitch=.16;s.speed=0;
 }
 s.launch+=d;
 if(c.toggle){
  if(s.mode==="glide"||s.mode==="opening"){s.mode="wingsuit";s.serial++;s.inflation=0;s.canopyCollapse=0;s.launch=config.launch.launchAssistSeconds}
  else s.mode="opening";
 }
 const canopy=s.mode==="opening"||s.mode==="glide";
 if(canopy){s.inflation=Math.min(1,s.inflation+d/1.65);if(s.inflation===1)s.mode="glide"}
 s.leftBrake=approach(s.leftBrake,canopy?(c.brake?1:Math.max(0,-c.turn)):0,5);
 s.rightBrake=approach(s.rightBrake,canopy?(c.brake?1:Math.max(0,c.turn)):0,5);
 s.swayRate+=d*(-28*s.sway-5*s.swayRate+12*s.bank+1.4*w.gust);
 s.sway+=s.swayRate*d;
 const tuck=!canopy&&(c.collapse&&!s.jumping||s.launch<1.5);
 if(!c.collapse)s.jumping=false;
 if(!canopy)s.mode=tuck?"fall":"wingsuit";
 // Couple to changes in local wind, never add the same steady wind twice.
 const manual=!c.automatic&&!canopy&&s.launch>=config.launch.launchAssistSeconds;
 if(manual){
  const response=tuck?.28:.72;
  s.vx+=(w.x-previous.x)*response;
  s.vy+=(w.y-previous.y)*response;
  s.vz+=(w.z-previous.z)*response;
 }
 const ax=s.vx-w.x,az=s.vz-w.z,ay=s.vy-w.y;
 const horizontal=hypot(ax,az),v=hypot(horizontal,ay);
 const pitch=atan2(ay,horizontal),loading=clamp((v-9)/27);
 const pull=s.launch<config.launch.launchAssistSeconds&&!canopy?0:c.lift;
 s.pullBack=pull;
 const current=ride(s,w,c.turn,pull,d,manual&&!tuck&&!c.brake);
 s.yaw+=current.yaw*d;
 // Tighten fast, committed banks. Preserve the existing fine steering around centre.
 const carve=manual&&!tuck?clamp((v-45)/55)*c.turn**2:0;
 s.bank+=(-c.turn*(canopy?.65:1.32+.1*carve)-s.bank)*d*(manual?15+6*carve:6);
 s.yaw-=s.bank*d*(canopy?.87:clamp(112/(v+14),.68,1.85)*(1+.38*carve));
 // Near vertical, horizontal airflow cannot reliably define a heading.
 const heading=horizontal<.5?s.yaw:atan2(ax,-az);
 const slip=atan2(sin(s.yaw-heading),cos(s.yaw-heading));
 let course=heading+slip*d*(manual?(tuck?7:12+6*carve):tuck?1.7:4.2);
 const loop=attitude(s,c,v,d,manual,tuck,pitch,course);
 if(loop)course=loop.heading;
 s.course=course;
 const flare=!!c.brake&&!tuck;
 const aim=tuck?-1.535:canopy?-.19+.14*pull+.13*Number(flare):
   -.16+pull*(pull<0?1.26:.19+.99*clamp((v-34)/45))+.32*Number(flare);
 const authority=canopy?1:loading;
 const angle=loop?loop.angle:pitch+(manual?clamp((aim-pitch)*5.6,-3.9,2.85):
   clamp((aim-pitch)*2.6,-1.9,1.45))*d*authority;
 const drag=canopy?.00068+.00532*s.inflation**2:tuck?(manual?.00032:.00043):(.00068+.00014*s.bank**2)*(1-.48*s.carry);
 // Redirect airspeed with lift. Gravity and drag alone change its magnitude.
 s.recoveryLift=canopy?0:clamp((angle-pitch)/d)*loading;
 // Arcade gravity ramps up in a committed dive, then releases on pullout.
 const steep=manual&&(tuck||pull<0)?clamp((-sin(angle)-.42)/.56):0;
 const gravity=9.81+steep*(tuck?config.flight.tuckGravity:config.flight.diveGravity);
 // A chain reduces drag, never adds thrust. Respect earned speed on decay.
 const multiplier=Math.max(1,Math.min(config.scoring.maxMultiplier,c.multiplier||1));
 const limit=config.flight.speedLimit*multiplier;
 const resistance=canopy?drag:drag/(multiplier**3);
 const change=(loop?0:current.drive)-(loop?9.81:gravity)*sin(angle)*authority-resistance*v*v-(flare?config.flight.flareDrag*v:0);
 const ceiling=Math.max(limit,s.airspeed-(s.airspeed-limit)*d*1.5);
 const speed=clamp(v+d*change,0,ceiling);
 const planar=cos(angle)*speed;
 s.vx=w.x+sin(course)*planar+cos(course)*current.drift*d;s.vz=w.z-cos(course)*planar+sin(course)*current.drift*d;
 s.vy=w.y+sin(angle)*speed+d*current.rise-9.81*d*(1-authority);
 s.airspeed=hypot(planar,s.vy-w.y);
 if(s.airspeed>ceiling){
  const k=ceiling/s.airspeed;
  s.vx=w.x+(s.vx-w.x)*k;s.vy=w.y+(s.vy-w.y)*k;s.vz=w.z+(s.vz-w.z)*k;
  s.airspeed=ceiling;
 }
 s.pitch=loop?loop.angle:atan2(s.vy-w.y,planar);
 s.frameQ=orientation(s.course,s.pitch+(s.flip||0),s.twist||0);
 s.horizontalSpeed=hypot(s.vx,s.vz);s.pressure=loading;
 s.canopyCollapse=approach(s.canopyCollapse,canopy&&c.collapse?1:0,2);
 s.vy-=s.canopyCollapse*d*65;
 // Bound travel between collision samples, even through a thin cable or crest.
 const steps=Math.max(1,Math.ceil(hypot(s.vx,s.vy,s.vz)*d/.65));
 let obj=null;
 for(let i=1;i<=steps;i++){
  const a=d*(i-1)/steps,b=d*i/steps;
  const x=s.x+s.vx*b,y=s.y+s.vy*b,z=s.z+s.vz*b;
  obj=contact(s.x+s.vx*a,s.y+s.vy*a,s.z+s.vz*a,x,y,z);
  if(obj)break;
  if(speed>config.flight.speedLimit&&i<steps&&y<ground(x,z)+1.04){
   Object.assign(s,{x,y:ground(x,z)+1.04,z,crash:true,impact:.45});return;
  }
 }
 if(obj){
  // Glancing strikes retain tangential speed. Push out along the contact normal.
  const nx=s.x-obj.x,nz=s.z-obj.z,len=hypot(nx,nz)||1;
  const inward=Math.min(0,(nx*s.vx+nz*s.vz)/len);
  // Only the closing component counts for a glancing hit.
  const closing=obj.kind==="cable"?hypot(s.vy,s.vz):Math.max(-inward,
   s.y>=obj.y+obj.h-.5?-s.vy:0);
  if(speed>203||closing>(obj.kind==="tree"?26:19)){
   s.crash=true;s.impact=.45;return;
  }
  s.vx-=1.23*inward*nx/len;s.vz-=1.23*inward*nz/len;
  if(!s.impact){s.kick=.18;s.impact=.45;s.vx*=.78;s.vz*=.78}
  if(s.y>=obj.y+obj.h-.3)s.vy=Math.max(3,-s.vy*.2);
  s.x+=nx/len*.095;s.z+=nz/len*.095;
 }
 s.x+=s.vx*d;s.z+=s.vz*d;s.y+=s.vy*d;
 const floor=ground(s.x,s.z);
 s.glide=s.y-floor;s.verticalRate=s.vy;
 // A pilot skimming a sheer wall can still be hundreds of metres above the valley.
 // Probe each side of the actual course for sound and slipstream feedback only.
 let clearance=s.glide;
 if(manual&&v>20){
  const sideX=cos(course),sideZ=sin(course);
  for(const side of [-1,1]){
   for(const radius of [12,28,46]){
    if(radius>=clearance)break;
    const gap=s.y-ground(s.x+side*sideX*radius,s.z+side*sideZ*radius);
    clearance=Math.min(clearance,hypot(radius,Math.max(0,gap)));
   }
  }
 }
 const proximity=clamp(1-clearance/58)*clamp(v/55);
 s.near+=(proximity-s.near)*(1-Math.exp(-16*d));
 if(s.glide<1.04&&floor===0&&s.horizontalSpeed>32&&s.horizontalSpeed<65&&s.vy>-12){
  // Shallow contact planes over water. Steep approaches enter the water.
  s.y=s.glide=1.04;s.vy=Math.max(.1,s.vy);s.vx*=1-.28*d;s.vz*=1-.28*d;
 }else if(s.glide<1.04){
  const gx=(ground(s.x+1,s.z)-ground(s.x-1,s.z))*.5;
  const gz=(ground(s.x,s.z+1)-ground(s.x,s.z-1))*.5;
  const normal=hypot(gx,1,gz);
  const closing=(s.vx*gx+s.vz*gz-s.vy)/normal;
  if(floor>0&&normal>1.2&&closing<14&&s.horizontalSpeed>32){
   const push=Math.max(0,closing+3)/normal;
   s.vx-=gx*push;s.vy+=push;s.vz-=gz*push;
   s.y=floor+1.08;s.glide=1.08;return;
  }
  const hard=closing>14||s.vy< -14||s.horizontalSpeed>(floor===0?64:32);
  const landed=spawn();
  Object.assign(s,landed,{crash:hard,x:s.x,z:s.z,y:floor===0?.19:floor+1.04,water:floor===0,yaw:s.yaw,elapsed:s.elapsed,kick:hard?.18:0,impact:hard?.45:0,wind:w,held:c.collapse,serial:s.serial});
 }
}
