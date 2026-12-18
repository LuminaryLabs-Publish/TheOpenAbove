import {PerspectiveCamera,Quaternion,Vector3} from "three";

// Normalized, critically damped ease with exact endpoints.
export function settle(t){
 t=Math.max(0,Math.min(1,t));
 if(t===0||t===1)return t;
 return (1-(1+7*t)*Math.exp(-7*t))/(1-8*Math.exp(-7));
}
export const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));

export function pauseCamera(config,ground,contact){
 const cinema=new PerspectiveCamera(),target=new Vector3(),offset=new Vector3();
 const safe=point=>{
  const d=point.distanceTo(target),n=Math.max(1,Math.ceil(d/.6));
  const step=new Vector3();
  for(let i=1;i<=n;i++){
   step.copy(target).lerp(point,i/n);
   if(step.y<ground(step.x,step.z)+.48||contact(target.x,target.y,target.z,step.x,step.y,step.z))
    return Math.max(.15,d*(i-1)/n);
  }
  return d;
 };
 const start=new Vector3(),end=new Vector3(),enterQ=new Quaternion(),exitingQ=new Quaternion(),lookQ=new Quaternion();
 const position=new Vector3(),side=new Vector3(),exitTarget=new Vector3(),pilotOffset=new Vector3();
 let enterAt=0,exitAt=null,initialFov=70,exitFov=70,sideFov=58,profile=null,status="flight";
 let startX=0,startV=0,endX=0,endV=0,exitX=0,exitV=0,pose="pause",enterProgress=0;
 const ndc=new Vector3(),portraitUp=new Vector3(0,1,0);
 function lensShift(x,v){
  const h=1000,w=h*cinema.aspect;
  if(x||v)cinema.setViewOffset(w,h,-x*w*.5,v*h*.5,w,h);
  else cinema.clearViewOffset();
 }
 function fromView(camera){
  const view=camera.view;
  startX=view?.enabled?-2*view.offsetX/view.fullWidth:0;
  startV=view?.enabled?2*view.offsetY/view.fullHeight:0;
 }
 const yaw=v=>Math.atan2(v.x,v.z),flat=v=>Math.hypot(v.x,v.z);
 const clampClearance=point=>{
  const d=point.distanceTo(target);
  if(d>.5){const allowed=safe(point);if(allowed<d)point.lerp(target,1-allowed/d)}
  point.y=Math.max(point.y,ground(point.x,point.z)+.55);
 };
 function begin(camera,pilot,now,outfit=null){
  fromView(camera);pose=outfit?"suit":"pause";
  portraitUp.copy(outfit?.up??camera.up);
  endX=outfit&&!outfit.stacked?.48:0;endV=outfit?.stacked?.50:0;
  const canopy=pilot.inflation>.15,heading=pilot.grounded?pilot.yaw:pilot.course;
  const elevation=canopy?3.45:.5;
  target.set(pilot.x,pilot.y+elevation,pilot.z);
  if(outfit)target.copy(outfit.center);
  pilotOffset.set(target.x-pilot.x,target.y-pilot.y,target.z-pilot.z);
  start.copy(camera.position);enterQ.copy(camera.quaternion);initialFov=camera.fov;
  offset.copy(start).sub(target);
  const radius=(canopy?11.6:5.4)/Math.min(1,Math.max(.56,camera.aspect));
  let best=-Infinity;
  if(outfit){
   const {size,dorsal,lateral,stacked}=outfit;
   const distance=Math.max(3.5,size.length()*(stacked?1.34:1.26)/Math.min(1,Math.max(.52,camera.aspect/(stacked?.64:1.48))));
   const forward=new Vector3();
   for(const turn of [0,.4,-.4,.83,-.83,1.35,-1.35,2.3,-2.3,Math.PI])for(const lift of [0,.7,1.6,3.1]){
    forward.copy(dorsal).multiplyScalar(Math.cos(turn)).addScaledVector(lateral,Math.sin(turn));
    side.copy(target).addScaledVector(forward,distance);
    side.y+=.28+lift;
    if(side.y<ground(side.x,side.z)+.55)continue;
    const reach=safe(side)/side.distanceTo(target);
    const rank=reach*8-Math.abs(turn-.4)*.35-lift*.24;
    if(rank>best){best=rank;end.copy(side);profile=turn<0?-1:1}
   }
   if(best===-Infinity){end.copy(start);profile=null}
  }else
  for(const sign of [1,-1])for(const lift of [0,2.2,5.6]){
   side.set(pilot.x+sign*Math.cos(heading)*radius+Math.sin(heading)*.2*radius,
     target.y+(canopy?1.6:1.15)+lift,pilot.z+sign*Math.sin(heading)*radius-Math.cos(heading)*.2*radius);
   const reach=safe(side)/side.distanceTo(target);
   const rank=reach*3-lift*.12-Math.abs(angleDelta(yaw(offset),yaw(side.clone().sub(target))))*.05;
   if(rank>best){best=rank;end.copy(side);profile=sign}
  }
  clampClearance(end);
  enterAt=now;enterProgress=0;exitAt=null;status="entering";sideFov=outfit?45:canopy?58:53;
 }
 function pausedFrame(camera,now,reduced){
  const t=enterProgress=reduced?1:Math.max(enterProgress,Math.min(1,(now-enterAt)/config.enterMs));
  const e=settle(t);
  const a=offset.copy(start).sub(target),startRadius=flat(a),startY=a.y;
  const b=side.copy(end).sub(target);
  const endYaw=yaw(b),startYaw=startRadius<.15?endYaw:yaw(a);
  const theta=startYaw+angleDelta(startYaw,endYaw)*e;
  const radius=startRadius+(flat(b)-startRadius)*e;
  position.set(target.x+Math.sin(theta)*radius,target.y+startY+(b.y-startY)*e,target.z+Math.cos(theta)*radius);
  if(e>0)clampClearance(position);
  cinema.copy(camera,false);
  cinema.position.copy(position);cinema.up.copy(portraitUp);cinema.lookAt(target);lookQ.copy(cinema.quaternion);
  cinema.quaternion.copy(enterQ).slerp(lookQ,e);
  cinema.fov=initialFov+(sideFov-initialFov)*e;
  lensShift(startX+(endX-startX)*e,startV+(endV-startV)*e);cinema.updateProjectionMatrix();
  status=t===1?"held":"entering";
  return cinema;
 }
 function resume(now,reduced){
  if(reduced){reset();return}
  start.copy(cinema.position);exitTarget.copy(target);exitingQ.copy(cinema.quaternion);exitFov=cinema.fov;
  fromView(cinema);exitX=startX;exitV=startV;
  exitAt=now;status="returning";
 }
 function returnFrame(camera,pilot,now,reduced){
  if(status!=="returning")return camera;
  const t=reduced?1:Math.min(1,(now-exitAt)/config.exitMs);
  if(t===1){reset();return camera}
  const e=settle(t);
  target.set(pilot.x,pilot.y,pilot.z).add(pilotOffset);
  cinema.copy(camera,false);
  // Carry the outgoing angle with the pilot instead of leaving the camera behind at high speed.
  position.copy(start).add(target).sub(exitTarget);
  cinema.position.copy(position).lerp(camera.position,e);clampClearance(cinema.position);
  cinema.quaternion.copy(exitingQ).slerp(camera.quaternion,e);
  cinema.fov=exitFov+(camera.fov-exitFov)*e;lensShift(exitX*(1-e),exitV*(1-e));cinema.updateProjectionMatrix();
  return cinema;
 }
 function reset(){status="flight";profile=null;exitAt=null;pose="pause"}
 function snapshot(){
  if(status==="flight")return {mode:status,side:profile,position:null,target:null,pose,subject:null};
  cinema.updateMatrixWorld();
  ndc.copy(target).project(cinema);
  return {mode:status,side:profile,position:cinema.position.toArray(),target:target.toArray(),pose,
    subject:[(ndc.x+1)/2,(1-ndc.y)/2]};
 }
 return {begin,pausedFrame,resume,returnFrame,reset,snapshot};
}
