// Absolute yaw target, relative pitch trim. Look offsets never enter this kit.
const clamp=(x,a=-1,b=1)=>Math.min(b,Math.max(a,x));
const angle=x=>Math.atan2(Math.sin(x),Math.cos(x));
export function flightIntent(){
  let yaw=null,trim=0,turn=0,pitch=0;
  function reset(){yaw=null;trim=turn=pitch=0}
  function aim(body,dx,dy){
    yaw=body.yaw+clamp(angle((yaw??body.yaw)-body.yaw)+dx,-2.65,2.65);
    trim=clamp(trim+dy);
  }
  function lead(body){return yaw===null?0:angle(yaw-body.yaw)}
  function read(body,keys,dt){
    // A released key yields to the current heading, never a stale target.
    if(keys.toggle||body.grounded||keys.freestyle||body.loop)reset();
    if(keys.turn){yaw=null;turn=0}
    if(keys.lift||keys.collapse||keys.brake){trim=pitch=0}
    const canopy=body.inflation>0;
    const demand=clamp(lead(body)*(canopy?2.15:1.32));
    const follow=(v,to,rate)=>v+clamp((to-v)*(1-Math.exp(-dt*14)),-rate*dt,rate*dt);
    turn=follow(turn,demand,6);
    pitch=follow(pitch,trim,5);
    if(yaw!==null&&Math.abs(lead(body))<.004&&Math.abs(turn)<.01){yaw=null;turn=0}
    if(Math.abs(trim)<.003)trim=0;
    return {...keys,turn:keys.turn||turn,lift:keys.lift||pitch};
  }
  return {aim,read,reset,lead,get trim(){return trim}};
}
