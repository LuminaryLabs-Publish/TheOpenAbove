import config from "./gameplay-config.json" with {type:"json"};
const p=config.flight.suit;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const unit=(x,y,z)=>{
 const n=Math.hypot(x,y,z)||1;
 return [x/n,y/n,z/n];
};
const spring=(a,b,d,k)=>a+(b-a)*(1-Math.exp(-k*d));

// The opening is visible deployment, not a separate scripted flight mode.
export function suitDeployment(pull=0,tuck=false,bank=0){
 const turn=clamp(Math.abs(bank),0,1);
 if(tuck)return .09+.29*turn;
 if(pull<0)return .72+.5*pull+.10*turn*(-pull);
 return .72+.28*clamp(pull/p.burst.pullThreshold,0,1);
}

export function clearDiveRelease(s){
 if(!s.diveRelease)return;
 s.diveRelease.dive=0;s.diveRelease.age=p.burst.seconds;s.diveRelease.strength=0;
}

// Integrate the taper over the step so its duration and total bonus are invariant at fixed Hz.
export function releaseImpulse(s,speed,sink,pull,tucked,eligible,dt){
 const cfg=p.burst;
 const q=s.diveRelease??={dive:0,age:cfg.seconds,serial:0,strength:0};
 if(!eligible){clearDiveRelease(s);return 0}
 if(q.age>=cfg.seconds){
  if(sink>=cfg.minDescent&&speed>=cfg.minAirspeed&&pull<.15)
   q.dive=Math.min(cfg.minDiveSeconds,q.dive+dt);
  else if(q.dive>=cfg.minDiveSeconds-1e-7&&pull>=cfg.pullThreshold&&!tucked&&speed>=cfg.minAirspeed){
   q.dive=0;q.age=0;q.serial++;
  }else q.dive=Math.max(0,q.dive-dt*1.8);
 }
 if(q.age>=cfg.seconds){q.strength=0;return 0}
 const before=1-q.age/cfg.seconds;
 q.age=Math.min(cfg.seconds,q.age+dt);
 const after=1-q.age/cfg.seconds;
 // Blend two normalized envelopes: same one-second impulse with a punchier onset.
 const lead=cfg.onsetBias??0;
 const remaining=t=>(1-lead)*t**3+lead*t**5;
 q.strength=(1-lead)*after**2+lead*(5/3)*after**4;
 q.strength/=1+lead*2/3;
 return cfg.deltaSpeed*(remaining(before)-remaining(after));
}

// Air-relative suit forces. Lift is a rotation of the air vector, never thrust.
export function advanceSuit(s,w,{pull,tuck,flare,course,dt,loop}){
 const x=s.vx-w.x,y=s.vy-w.y,z=s.vz-w.z;
 const v=Math.hypot(x,y,z),h=Math.hypot(x,z),path=Math.atan2(y,h);
 const control=clamp(pull??0,-1,1);
 const opening=suitDeployment(control,tuck,s.bank);
 s.suitOpening=spring(s.suitOpening??opening,opening,dt,tuck?12:15);
 // Opening an edge for control produces a little more drag/authority, not positive pitch.
 const tuckedArea=.08+.24*(opening-.09);
 const spread=s.suitSpread=spring(s.suitSpread??1,tuck?tuckedArea:1,dt,9);
 // Trim offsets the component of gravity perpendicular to the air path.
 // Control requests an incidence correction, not a canned velocity or a climb.
 const targetPath=tuck?p.tuckPitch:control<0?
  p.trimPitch+(p.trimPitch-p.spreadDivePitch)*control:
  p.trimPitch+(p.pulloutPitch-p.trimPitch)*control;
 const exposure=.55+.45*spread;
 const trim=clamp(9.81*Math.cos(path)/Math.max(1,p.liftRate*v*v*exposure),0,.17);
 const targetAttack=clamp(trim+(targetPath-path)*(tuck?.79:control<-.6?.65:.51),-.42,.42);
 // Preserve the spread-wing pitch line; extra acceleration belongs to the deliberate tuck.
 const command=Number(tuck);
 const dive=command*command*(3-2*command)*Number(!flare&&!loop);
 const attack=spring(s.angleOfAttack??targetAttack,targetAttack,dt,
  p.pitchResponse*(1+dive*(p.committedDiveResponse-1)));
 const stall=1-.23*clamp((Math.abs(attack)-.32)/.10,0,1);
 const lift=clamp(p.liftRate*v*v*attack*exposure*stall,-145,165);
 const roll=clamp(-s.bank,-1,1)*p.rollAuthority;
 const sin=Math.sin(course),cos=Math.cos(course),ch=Math.cos(path);
 const old=[sin*ch,Math.sin(path),-cos*ch];
 const up=[-sin*Math.sin(path),ch,cos*Math.sin(path)];
 let direction=loop?[sin*Math.cos(loop.angle),Math.sin(loop.angle),-cos*Math.cos(loop.angle)]:
  unit(old[0]+(up[0]*Math.cos(roll)+cos*Math.sin(roll))*lift*dt/Math.max(9,v),
       old[1]+up[1]*Math.cos(roll)*lift*dt/Math.max(9,v),
       old[2]+(up[2]*Math.cos(roll)+sin*Math.sin(roll))*lift*dt/Math.max(9,v));
 // Finite exposure to gusts; use local wind for angle/speed and never add it twice.
 // Any gain comes from gravity: a committed descent presents less frontal area.
 const descending=clamp((-Math.sin(path)-.2)/.63,0,1);
 const cleanDive=dive*descending*descending*(3-2*descending);
 const profile=p.tuckDrag+(p.glideDrag-p.tuckDrag)*spread;
 const resistance=profile*(1-cleanDive*(1-p.committedDiveDragScale))+p.inducedDrag*attack*attack*spread;
 const drag=Math.min(v,dt*(v*v*resistance+(flare?config.flight.flareDrag*v:0)));
 const bonus=releaseImpulse(s,v,-y,control,tuck,!flare&&!loop&&!s.impact,dt);
 const k=Math.max(0,v-drag+bonus);
 const gravity=9.81*dt;
 let ax=direction[0]*k,ay=direction[1]*k-gravity,az=direction[2]*k;
 const speed=Math.hypot(ax,ay,az);
 // Recovery above the design ceiling is gradual; never clip earned velocity on expiry.
 if(speed>p.maxSpeed){
  const next=Math.max(p.maxSpeed,speed-(speed-p.maxSpeed)*clamp(dt*2.7,0,1)),factor=next/speed;
  ax*=factor;ay*=factor;az*=factor;
 }
 s.recoveryLift=clamp((lift-9.81)/19,0,1);
 s.angleOfAttack=attack;
 return {vx:w.x+ax,vy:w.y+ay,vz:w.z+az,airspeed:Math.hypot(ax,ay,az),pitch:loop?loop.angle:Math.atan2(ay,Math.hypot(ax,az))};
}
