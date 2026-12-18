// Phase advances with travel. At sprint speed the airborne interval grows
// while cadence levels off, so footfalls don't turn into a rapid shuffle.
export function advanceStride(phase,speed,dt){
 const pace=Math.abs(speed);
 // Let the first steps build before reaching the full sprint cadence.
 const ramp=smooth(Math.min(1,pace/10));
 return phase+dt*speed*3.95*(.72+.28*ramp)/Math.sqrt(1+(speed/4)**2);
}
const cycle=2*Math.PI;
const smooth=t=>t*t*(3-2*t);
export function stridePose(phase,speed,time){
 const pace=Math.abs(speed),drive=smooth(Math.min(1,pace/3));
 const sprint=smooth(Math.min(1,Math.max(0,(pace-2)/11))),sign=Math.sign(speed)||1;
 const t=((phase*sign/cycle)%1+1)%1;
 const stance=.57-.34*sprint;
 const weight=Math.sin(phase)*drive;
 const lean=sign*(.08+.17*sprint)*drive;
 // Sink just after contact, extend at toe-off and rise into flight.
 const compression=(1+Math.cos(2*(phase*sign-.53)))*.5;
 const drop=(.04+.055*sprint)*drive*compression;
 // At running speed both boots can clear the ground between pushes.
 const gap=Math.max(0,.5-stance);
 const air=gap?Math.max(0,(t%.5-stance)/gap):0;
 const clearance=.36*gap*Math.sin(Math.PI*air)**2;
 const legs=[0,1].map(i=>{
  const f=(t+.5*i)%1;
  const support=f<stance;
  const u=support?f/stance:(f-stance)/(1-stance);
  const reach=(.37+.16*sprint)*drive;
  // Short easing ramps at strike and toe-off surround a near-linear plant.
  const travel=u<.12?u*u/.2112:u>.88?1-(1-u)**2/.2112:(u-.06)/.88;
  const forward=sign*reach*(support?1-2*travel:2*smooth(u)-1);
  const lift=support?0:drive*(.16+.25*sprint)*Math.sin(Math.PI*u)**2*(1.25-.5*u);
  // Two segment inverse kinematics in the direction of travel.
  const a=.435,b=.536,down=.965-drop-lift;
  // Ease into extension so the knee never snaps straight at the reach limit.
  const cosine=(down*down+forward*forward-a*a-b*b)/(2*a*b);
  const bend=.995-.042*Math.log1p(Math.exp((.995-cosine)/.042));
  const knee=Math.acos(Math.max(-1,bend));
  const hip=Math.atan2(forward,down)+Math.atan2(b*Math.sin(knee),a+b*Math.cos(knee));
  return {hip:hip+lean,knee:-knee,swing:forward,stance:support};
 });
 return {legs,lean:-lean+.013*Math.sin(time*2)*(1-drive),yaw:.14*weight,
  roll:.046*weight,shift:-.038*weight,clearance};
}
