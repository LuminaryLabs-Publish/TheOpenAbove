// SI units. Integrate the direction and magnitude of velocity relative to air.
// Rotating the flight path trades horizontal for vertical speed without a speed reset.
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const ease=(a,b,rate,dt)=>a+(b-a)*(-Math.expm1(-rate*dt));
export const suitActive=f=>f.suit && f.mode!=="glide" && f.mode!=="opening";

export function suitForces(s,c,w,dt,e,reserve){
  const powered=e.mode==="jet", tucked=e.mode==="fall";
  const turn=clamp(c.turn||0,-1,1), pull=clamp(c.lift||0,-1,1);
  const boost=powered && e.burst>0;
  const bank=ease(s.bank,-turn*(tucked?.74:1.14),6.4,dt);
  const ax=s.vx-w.x, ay=s.vy-w.y, az=s.vz-w.z;
  const speed=Math.hypot(ax,ay,az), planar=Math.hypot(ax,az);
  // Bank steers the velocity vector. Crosswinds move the pilot in world space.
  const yaw=s.yaw-bank*dt*(.63+Math.min(.68,42/Math.max(1,speed)));
  const heading=planar>.01?Math.atan2(ax,-az):yaw;
  const slip=Math.atan2(Math.sin(yaw-heading),Math.cos(yaw-heading));
  const course=heading+ease(0,slip,tucked?3:6,dt);
  const pitch=Math.atan2(ay,planar);
  const dive=Math.max(0,-pull), flare=c.brake&&!tucked;
  const trim=47+reserve;
  const authority=clamp((speed-23)/21,0,1);
  const zoom=clamp((speed-trim+5)/26,0,1);
  const target=powered?.045+.69*pull:
    tucked?-1.16:flare?.28*zoom-.045:
    -.18-.37*dive+.15*Math.max(0,pull)+.54*zoom*Math.max(0,pull)-.065*bank*bank;
  // Below flying speed the nose drops. Limit pitch rates even on jet ignition.
  const aim=powered?target:target-(1-authority)*.62;
  const angle=pitch+clamp((aim-pitch)*(tucked?1.7:2.1),-1.42,1.24)*dt;
  const gravity=-9.81*Math.sin((angle+pitch)*.5);
  const drag=(tucked?.00069:.00079+.00007*bank*bank)*speed*speed;
  const thrust=boost?57:powered?27:0;
  // The cloud reserve affects the trim target, not the reported kinetic energy.
  const carry=reserve?Math.min(reserve*.4,Math.max(0,trim-speed)*1.1):0;
  const braking=flare?Math.max(0,speed-26)*.87:0;
  const next=clamp(speed+(gravity+thrust+carry-drag-braking)*dt,0,190);
  const horizontal=next*Math.cos(angle);
  const vx=w.x+Math.sin(course)*horizontal, vz=w.z-Math.cos(course)*horizontal;
  const vy=w.y+Math.sin(angle)*next;
  e.drop+=Math.max(0,-vy*dt);
  e.climb=powered?e.climb+Math.max(0,vy*dt):0;
  e.jetClimb||=e.climb>=25;
  return {yaw,bank,pitch:angle,vx,vy,vz,airspeed:next,pullBack:pull,pressure:authority,
    canopyCollapse:0,canopyMode:"released",leftBrake:0,rightBrake:0,sway:0,recoveryLift:0};
}

// A clean pass is measured in metres, independent of frame rate. Guard-assisted
// motion earns nothing. A full charge is consumed only on a fresh ignition.
export function skim(s,e,dt,clearance,corrected,speed){
  const clean=e.mode==="wingsuit"&&!corrected&&speed>=35&&clearance>=5&&clearance<=35;
  const metres=clean?speed*dt:0;
  e.run=clean?s.run+metres:0;
  e.bestRun=Math.max(s.bestRun,e.run);
  e.lowDistance=s.lowDistance+metres;
  e.charge=Math.min(1,e.charge+metres/160);
  e.energy=Math.min(1,e.energy+metres*.0018);
  e.skimScore=s.skimScore+metres*(1+(35-clearance)/15);
  e.near=clamp((55-clearance)/50,0,1)*clamp(speed/55,0,1);
}
