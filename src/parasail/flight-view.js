import config from "./gameplay-config.json" with {type:"json"};
const radians=Math.PI/180;
export const horizontalFov=(vertical,aspect)=>2*Math.atan(Math.tan(vertical*radians*.5)*aspect)/radians;
const verticalFov=(horizontal,aspect)=>2*Math.atan(Math.tan(horizontal*radians*.5)/aspect)/radians;

// Keep one continuous, damped horizontal chase angle. Three.js expects vertical.
export function flightFov(){
 const {horizontalMin,horizontalMax,helmetMax,response,speedBegin,speedExponent}=config.flight.lens;
 let angle=horizontalMin,velocity=0;
 return (speed,dt,reset=false,aspect=16/9,helmet=false,reduced=false)=>{
  const x=Math.max(0,Math.min(1,(speed-speedBegin)/(config.flight.suit.maxSpeed-speedBegin)));
  const cap=helmet?helmetMax:horizontalMax;
  const target=horizontalMin+(cap-horizontalMin)*x**speedExponent;
  if(reset||reduced){velocity=0;angle=reduced?horizontalMin:target}
  else{
   const decay=Math.exp(-response*dt),offset=angle-target,slope=velocity+response*offset;
   angle=target+(offset+slope*dt)*decay;
   velocity=(velocity-response*slope*dt)*decay;
  }
  const horizontal=Math.min(cap,Math.max(horizontalMin,angle));
  const portrait=Math.min(.98,aspect/.95);
  const framing=aspect>=.95?horizontal:horizontal*portrait+71*(1-portrait);
  return Math.min(103,verticalFov(framing,Math.max(.25,aspect)));
 };
}
// Sweep the chase arm, including the intermediate ridge, then damp its extension.
export function chaseArm(ground,contact){
  let reach=1;
  return (camera,body,dt)=>{
    const p=camera.position,x=body.x,y=body.y+.52,z=body.z;
    const dx=p.x-x,dy=p.y-y,dz=p.z-z;
    const n=Math.ceil(Math.hypot(dx,dy,dz)/.85);
    let limit=1;
    for(let i=1;i<=n;i++){
      const t=i/n,a=x+dx*t,b=y+dy*t,c=z+dz*t;
      if(b<ground(a,c)+.8||contact(x,y,z,a,b,c)){
        limit=Math.max(.06,(i-1)/n);break;
      }
    }
    reach=dt?Math.min(limit,reach+(limit-reach)*(1-Math.exp(-dt*6))):limit;
    p.set(x+dx*reach,y+dy*reach,z+dz*reach);
  };
}
