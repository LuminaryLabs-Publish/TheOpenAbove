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
 const position=new Vector3(),side=new Vector3(),exitTarget=new Vector3();
 let enterAt=0,exitAt=null,initialFov=70,exitFov=70,sideFov=58,profile=null,status="flight";
 const yaw=v=>Math.atan2(v.x,v.z),flat=v=>Math.hypot(v.x,v.z);
 const clampClearance=point=>{
  const d=point.distanceTo(target);
  if(d>.5){const allowed=safe(point);if(allowed<d)point.lerp(target,1-allowed/d)}
  point.y=Math.max(point.y,ground(point.x,point.z)+.55);
 };
 function begin(camera,pilot,now){
  const canopy=pilot.inflation>.15,heading=pilot.grounded?pilot.yaw:pilot.course;
  const elevation=canopy?3.45:.5;
  target.set(pilot.x,pilot.y+elevation,pilot.z);
  start.copy(camera.position);enterQ.copy(camera.quaternion);initialFov=camera.fov;
  offset.copy(start).sub(target);
  const radius=(canopy?11.6:5.4)/Math.min(1,Math.max(.56,camera.aspect));
  let best=-Infinity;
  for(const sign of [1,-1])for(const lift of [0,2.2,5.6]){
   side.set(pilot.x+sign*Math.cos(heading)*radius+Math.sin(heading)*.2*radius,
     target.y+(canopy?1.6:1.15)+lift,pilot.z+sign*Math.sin(heading)*radius-Math.cos(heading)*.2*radius);
   const reach=safe(side)/side.distanceTo(target);
   const rank=reach*3-lift*.12-Math.abs(angleDelta(yaw(offset),yaw(side.clone().sub(target))))*.05;
   if(rank>best){best=rank;end.copy(side);profile=sign}
  }
  clampClearance(end);
  enterAt=now;exitAt=null;status="entering";sideFov=canopy?58:53;
 }
 function pausedFrame(camera,now,reduced){
  const t=reduced?1:Math.min(1,(now-enterAt)/config.enterMs);
  const e=settle(t);
  const a=offset.copy(start).sub(target),startRadius=flat(a),startY=a.y;
  const b=side.copy(end).sub(target);
  const endYaw=yaw(b),startYaw=startRadius<.15?endYaw:yaw(a);
  const theta=startYaw+angleDelta(startYaw,endYaw)*e;
  const radius=startRadius+(flat(b)-startRadius)*e;
  position.set(target.x+Math.sin(theta)*radius,target.y+startY+(b.y-startY)*e,target.z+Math.cos(theta)*radius);
  if(e>0)clampClearance(position);
  cinema.copy(camera,false);
  cinema.position.copy(position);cinema.lookAt(target);lookQ.copy(cinema.quaternion);
  cinema.quaternion.copy(enterQ).slerp(lookQ,e);
  cinema.fov=initialFov+(sideFov-initialFov)*e;cinema.updateProjectionMatrix();
  status=t===1?"held":"entering";
  return cinema;
 }
 function resume(now,reduced){
  if(reduced){reset();return}
  start.copy(cinema.position);exitTarget.copy(target);exitingQ.copy(cinema.quaternion);exitFov=cinema.fov;
  exitAt=now;status="returning";
 }
 function returnFrame(camera,pilot,now,reduced){
  if(status!=="returning")return camera;
  const t=reduced?1:Math.min(1,(now-exitAt)/config.exitMs);
  if(t===1){reset();return camera}
  const e=settle(t);
  target.set(pilot.x,pilot.y+(pilot.inflation>.15?3.45:.5),pilot.z);
  cinema.copy(camera,false);
  // Carry the outgoing angle with the pilot instead of leaving the camera behind at high speed.
  position.copy(start).add(target).sub(exitTarget);
  cinema.position.copy(position).lerp(camera.position,e);clampClearance(cinema.position);
  cinema.quaternion.copy(exitingQ).slerp(camera.quaternion,e);
  cinema.fov=exitFov+(camera.fov-exitFov)*e;cinema.updateProjectionMatrix();
  return cinema;
 }
 function reset(){status="flight";profile=null;exitAt=null}
 function snapshot(){return {mode:status,side:profile,position:status==="flight"?null:cinema.position.toArray(),target:status==="flight"?null:target.toArray()}}
 return {begin,pausedFrame,resume,returnFrame,reset,snapshot};
}
