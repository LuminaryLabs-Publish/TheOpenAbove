import {equipment,harness,ballistic} from "./aerodynamics.js";
// Renderer-neutral wind and parasail dynamics.
import {resolveWindRidingSteering} from "../domains/parasailing/wind-riding/steering-kit.js";
import {advanceCanopyCollapse} from "../domains/parasailing/canopy/collapse-kit.js";
export const PARASAIL_MODEL_VERSION = "1.0.0";
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=(from,to,rate,dt)=>from+(to-from)*(1-Math.exp(-rate*dt));
const oldChannel=z=>440*Math.sin(.0016*z+.5)+108*Math.sin(.0045*z);
export const riverX=z=>775+124*Math.sin(z*.002+.28)+52*Math.sin(z*.0034);
export const riverLevel=z=>-70+24*Math.tanh(z/5000);
export const bendWidth=z=>114+24*Math.sin(z*.0028);
const hill=(x,z)=>Math.exp(-(x*x+z*z));
const blend=x=>{const t=clamp(x,0,1);return t*t*(3-2*t)};
export function terrainHeight(x,z){
  const ax=Math.abs(x);
  const wall=clamp((ax-420)/2150,0,1);
  const mountain=Math.pow(wall,1.53)*(1150+380*Math.sin(z*.00055+x*.00045)+170*Math.sin(z*.0022-x*.0019));
  const asymmetric=225*Math.pow(clamp((x+700)/2600,0,1),2)*Math.pow(Math.sin(z*.00071+.3),2);
  const folds=135*Math.sin(x*.0018+z*.00075)*Math.cos(z*.0014-x*.00053);
  const ridges=75*Math.sin(x*.0061+z*.0044)*Math.sin(x*.0031-z*.006);
  const breakups=32*Math.sin(x*.017)*Math.sin(z*.012);
  const basin=95*Math.exp(-Math.pow((x-350)/1050,2))*Math.cos(z*.0016);
  const channel=Math.exp(-(((x-oldChannel(z))/260)**2));
  const crags=wall*(170*Math.abs(Math.sin(x*.0041-z*.0052)+.45*Math.sin(z*.017+x*.013))-62);
  const bed=Math.max(-110,24-64*channel+crags+mountain+asymmetric+folds*(.28+.72*wall)+ridges*(.23+.77*wall)+breakups*(.18+.82*wall)+basin);
  // The original corridor floor and its wind gradient remain unchanged.
  if(ax<370)return bed;
  const margin=blend((ax-370)/215);
  const moraine=390*hill((x+540)/200,(z+1360)/530);
  const saddle=182*hill((x+1010)/425,(z+1470)/560);
  const buttress=720*hill((x+1720)/468,(z+1170)/605);
  const spur=290*hill((x-1360)/360,(z+2030)/705);
  const hanging=190*hill((x+1000)/225,(z+2400)/360);
  const peak=530*hill((x-2180)/520,(z+3410)/940);
  const raw=bed+margin*(moraine+saddle+buttress+spur+peak-hanging);
  const shelf=blend((Math.hypot(x+553,z+1350)-145)/94);
  const shoulder=396*(1-shelf)+raw*shelf;
  const dist=Math.abs(x-riverX(z)),water=riverLevel(z);
  const graded=water-12+blend((dist-65)/(bendWidth(z)+18))*56;
  return shoulder+margin*(graded-shoulder)*(1-blend((dist-122)/177));
}
// Rising plumes tilt downwind with altitude. Surrounding air sinks in an annulus.
export function plume(index,y,time){
  return {x:Math.sin(index*2.8)*480+108+60*Math.sin(time*.035+index),
    z:-820*index+120-y*.18+45*Math.cos(time*.042),radius:135+y*.056};
}
export function windAt(x,y,z,time=0){
  const offset=Math.sin(z*.00043+time*.025)*.48+Math.cos(x*.00071-time*.018)*.28;
  const direction=-.07+offset;
  const speed=10.6+2.7*Math.sin(y*.0037+time*.031)+1.6*Math.cos(z*.00051);
  const rise=clamp((terrainHeight(x+90,z)-terrainHeight(x-90,z))/180,-3,3);
  const ridgeLift=Math.max(0,rise)*3.3;
  const thermal=Math.max(0,Math.sin((x+230)*.0012)*Math.cos((z-430)*.00095))*
    (2.8+1.4*Math.sin(time*.09))*Math.exp(-Math.pow((y-420)/1100,2));
  const index=Math.round((120-z-y*.18)/820);
  const core=plume(index,y,time);
  const radius=Math.hypot(x-core.x,z-core.z)/core.radius;
  const pulse=5.7+.95*Math.sin(time*.17+index);
  const updraft=pulse*Math.exp(-radius*radius)*clamp((2200-y)/650,0,1);
  const sink=1.2*Math.exp(-(((radius-1.64)/.44)**2));
  const gust=.57*Math.sin(time*1.3+z*.029+x*.011);
  const downdraft=Math.max(0,-rise)*1.2;
  return {updraft,sink,gust,x:gust+Math.sin(direction)*speed+2.3*Math.sin(z*.0008+time*.043),
    y:updraft-sink+ridgeLift+thermal-downdraft-.65,
    z:-Math.cos(direction)*speed,
    lift:updraft+ridgeLift+thermal,
    speed,
    slope:rise};
}
export function createParasailState(){
  return {...equipment(),clearanceCorrection:0,protectedRise:0,verticalRate:-.2,solverVy:-.2,horizontalSpeed:18.8,pressure:1,leftBrake:0,rightBrake:0,x:0,y:500,z:180,yaw:0,bank:0,pitch:0,airspeed:20.5,
    vx:0,vy:-.2,vz:-18.8,elapsed:0,distance:0,glide:0,sway:0,wind:null,canopyCollapse:0,chainVelocity:0,recoveryLift:0};
}
export function advanceParasail(state,control={},dt=1/60,ground=terrainHeight){
  const d=clamp(Number(dt)||0,0,1/20);
  const w=windAt(state.x,state.y,state.z,state.elapsed);
  const chainVelocity=Math.min(80,Math.max(0,Number(state.chainVelocity)||0,Number(control.chainVelocity)||0));
  const e=harness(state,control,w,d);
  const vector=e.mode==="glide"?glideVector(state,control,w,d,chainVelocity):ballistic(state,control,w,d,e,chainVelocity);
  const {vx,vy,vz}=vector;
  const x=state.x+vx*d,z=state.z+vz*d;
  const surface=ground(x,z),minHeight=surface+19;
  const y=Math.max(minHeight,state.y+vy*d);
  const clearanceCorrection=Math.max(0,minHeight-(state.y+vy*d));
  const protectedRise=(state.protectedRise||0)+clearanceCorrection;
  const verticalRate=d?(y-state.y)/d:0;
  if(e.mode==="glide"&&state.mode==="opening"&&e.drop>=35&&y-surface>=35&&y-surface<=150)e.precision=true;
  return {...e,...vector,solverVy:vy,verticalRate,clearanceCorrection,protectedRise,horizontalSpeed:Math.hypot(vx,vz),x,y,z,vy:y===minHeight?0:vy,
    elapsed:state.elapsed+d,distance:state.distance+Math.hypot(vx*d,vy*d,vz*d),glide:y-surface,wind:w,chainVelocity};
}
function glideVector(state,control,w,d,chainVelocity){
  const canopy=advanceCanopyCollapse({fraction:state.canopyCollapse,held:control.collapse,dt:d});
  const line=side=>smooth(side<0?state.leftBrake:state.rightBrake,
    clamp(control.brake?1:side*(Number(control.turn)||0),0,1),8,d);
  const leftBrake=line(-1),rightBrake=line(1);
  const pressure=smooth(state.pressure,clamp((state.airspeed+w.gust)/20,0,1)*(1-canopy.fraction),
    control.collapse?5:2.5,d);
  const controlState=resolveWindRidingSteering({state,wind:w,turn:(Number(control.turn)||0)*canopy.steeringAuthority*(.48+.52*pressure),
    pullBack:control.lift,flare:Boolean(control.brake),dt:d});
  const {airspeed,yaw,bank,pitch:canopyPitch}=controlState;
  // Cloud combo velocity is persistent: no timer, air drag or transition silently resets it.
  const forwardX=Math.sin(yaw)*(airspeed+chainVelocity);
  const forwardZ=-Math.cos(yaw)*(airspeed+chainVelocity);
  const drag=controlState.flare?2.5:1.7;
  const targetVx=forwardX+w.x*.88;
  const targetVz=forwardZ+w.z*.85;
  let vx=smooth(state.vx,targetVx,drag,d);
  let vz=smooth(state.vz,targetVz,drag,d);
  // Preserve all earned horizontal speed while steering; only deliberate flare can slow the glide.
  if(!controlState.flare){
    const retained=Math.max(Math.hypot(state.vx,state.vz),Math.hypot(targetVx,targetVz));
    const resolved=Math.hypot(vx,vz);
    if(resolved>1e-6){const factor=retained/resolved;vx*=factor;vz*=factor;}
  }
  const collapsedTarget=controlState.verticalTarget - 2.7*(1-pressure) - 1.1*bank*bank - canopy.extraSink - Math.max(0,w.y)*.6*(1-canopy.liftFraction);
  // A successful dive recovery temporarily converts stored descent energy to climb.
  // The impulse belongs to TOA-014; base updraft and steering are unchanged.
  const recoveryLift=Math.max(0,(Number(state.recoveryLift)||0)-d);
  const recoveryAssist=recoveryLift>0?5.2*Math.min(1,recoveryLift/.55):0;
  const vy=smooth(state.vy,clamp(collapsedTarget+recoveryAssist,-16,8),
    recoveryLift>0?2.5:canopy.fraction>.2?2.7:1.55,d);
  const sway=smooth(state.sway,controlState.steer*.24+Math.sin(state.elapsed*1.08)*.023,2.3,d);
  return {pressure,leftBrake,rightBrake,yaw,bank,pitch:canopyPitch,airspeed,vx,vy,vz,
    sway,pullBack:controlState.pullBack,canopyCollapse:canopy.fraction,canopyMode:canopy.mode,recoveryLift};
}
export function makeAirRoutes(){
  return Array.from({length:9},(_,i)=>{
    const n=i+1,z=180-n*510,x=210*Math.sin(n*.63)-80*Math.cos(n*.27);
    return {id:n,x,y:terrainHeight(x,z)+365+105*Math.sin(n*.68),z,radius:155};
  });
}
import {distanceToCloudSegment as segmentDistance} from "../domains/parasailing/cloud-combo/cloud-zone-kit.js";
export {segmentDistance};
export function crossAirRoute(a,b,route){
  return {passed:segmentDistance(a,b,route)<route.radius,
    ahead:Math.hypot(route.x-b.x,route.y-b.y,route.z-b.z)};
}
