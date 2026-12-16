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
