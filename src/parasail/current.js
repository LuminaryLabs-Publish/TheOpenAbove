// Resolve obstruction in a local frame aligned with prevailing horizontal flow.
const sat=x=>Math.max(0,Math.min(1,x));
export function deflect(w,x,y,z,t,surface){
 const speed=Math.hypot(w.x,w.z)||1, fx=w.x/speed,fz=w.z/speed;
 const wall=(ahead,right)=>sat((surface(x+fx*ahead-fz*right,z+fz*ahead+fx*right)-y+85)/175);
 const l=wall(20,-100),r=wall(20,100),front=wall(96,0),behind=wall(-105,0);
 const pinch=Math.min(l,r),edge=Math.max(l,r),lee=behind*(1-front);
 const phase=x*.042+z*.029-y*.039+t*1.6;
 const split=Math.tanh(3*(l-r)+.24*Math.sin(x*.03+z*.015));
 const side=split*(front*.85+edge*.18)+lee*.27*Math.cos(phase);
 const along=1+.4*edge+.42*pinch-.63*front-.38*lee;
 w.x=speed*(fx*along-fz*side);
 w.z=speed*(fz*along+fx*side);
 w.y+=speed*(front*.32+pinch*.12+lee*.3*Math.sin(phase));
 w.strength=Math.max(front,edge,lee);
 w.rotor=lee*Math.sin(phase);
 w.speed=Math.hypot(w.x,w.z);
 return w;
}

// Bank with the flow to reduce slip losses. Rolling out releases the steering
// force, leaving the actual exit velocity in the normal flight integrator.
export function ride(s,w,turn,pull,d,active){
 const x=Math.sin(s.yaw),z=-Math.cos(s.yaw),v=w.speed||1;
 const aligned=(x*w.x+z*w.z)/v, cross=(x*w.z-z*w.x)/v;
 const load=active?w.strength:0;
 const grip=load*sat((aligned-.35)/.65)*sat((s.airspeed-20)/35);
 const bank=sat(turn*cross*3);
 s.flow=active?s.flow+(grip-s.flow)*(1-Math.exp(-5*d)):0;
 // Clean exits shed less energy until the suit unloads. Opposing wind strips that advantage.
 s.carry=active?Math.max(grip*bank,s.carry*Math.exp(-d*(1.2+4*Math.max(0,-aligned)))):0;
 s.lean=load*cross;
 const against=load*Math.max(0,-aligned);
 return {yaw:cross*s.flow*bank*.85+against*w.rotor*.32,
  drive:v*(load*s.flow*(.12+.32*bank)-against*.43),
  rise:load*s.flow*Math.max(0,pull)*Math.max(0,w.y)*.4,
  drift:load*cross*v*.22};
}
