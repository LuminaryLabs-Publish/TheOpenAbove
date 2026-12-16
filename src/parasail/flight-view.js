// Vertical field of view in degrees. Airspeed is in m/s.
export function flightFov(){
  let angle=70,velocity=0;
  return (speed,dt,reset=false)=>{
    const x=Math.min(1,Math.max(0,(speed-25)/100));
    const target=70+40*x*x*(3-2*x);
    if(reset){velocity=0;return angle=target}
    // Exact critically damped spring, 0.25 s smoothing time.
    const omega=8, decay=Math.exp(-omega*dt);
    const offset=angle-target, slope=velocity+omega*offset;
    angle=target+(offset+slope*dt)*decay;
    velocity=(velocity-omega*slope*dt)*decay;
    return Math.min(110,Math.max(70,angle));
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
