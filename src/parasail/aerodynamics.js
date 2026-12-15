// All speeds are world m/s. A transition changes forces, never velocity.
const damp=(a,b,k,d)=>a+(b-a)*(1-Math.exp(-k*d));
export function equipment(){
  return {mode:"glide",energy:1,inflation:1,serial:0,lockout:false,drop:0,
    precision:false,ridge:false,jetClimb:false,lowRun:0,climb:0};
}
export function harness(s,c,w,d){
  let {mode,energy,inflation,serial,lockout,drop,precision,ridge,jetClimb,lowRun,climb}=s;
  if(c.toggle&&d){
    if(mode==="glide"){mode="fall";inflation=drop=0;serial++}
    else if(mode!=="opening")mode="opening";
  }
  const free=mode==="jet"||mode==="fall"||mode==="wingsuit";
  if(!c.jet&&energy>=.2)lockout=false;
  if(free){
    if(c.jet&&energy>0&&!lockout)mode="jet";
    else mode=s.suit&&!c.collapse?"wingsuit":"fall";
  }
  if(mode==="opening")inflation=inflation+d/1.65>1-1e-9?1:inflation+d/1.65;
  energy=Math.min(1,Math.max(0,energy+d*(mode==="jet"?-.25:mode==="glide"?.105:mode==="wingsuit"?.072:.043)));
  if(energy<=1e-6)lockout=true;
  lowRun=mode==="glide"&&s.glide>=35&&s.glide<=105&&!s.clearanceCorrection?lowRun+d:0;
  const equipment={mode,energy,inflation,serial,lockout,drop,precision,ridge:ridge||lowRun>=4,jetClimb,lowRun,climb};
  if(s.suit){
    const fire=mode==="jet"&&s.mode!=="jet"&&s.charge>=1;
    Object.assign(equipment,{suit:true,charge:fire?0:s.charge,
      burst:mode==="jet"?Math.max(0,(fire?1.5:s.burst)-d):0});
  }
  return equipment;
}
export function ballistic(s,c,w,d,e,chainVelocity){
  const jet=e.mode==="jet",open=e.mode==="opening";
  const turn=Math.max(-1,Math.min(1,c.turn||0)),pull=c.lift||0;
  const yaw=s.yaw+d*turn*(jet?1.42:.94);
  const bank=damp(s.bank,-turn*(jet?.78:.55),4,d);
  const pitch=damp(s.pitch,jet?pull*.45-.4:open?0:pull*.32-.89,4,d);
  const dive=!open&&!jet&&(c.collapse||pull<0);
  const tension=Math.max(0,(e.inflation-.25)/.75)**2;
  const forward=chainVelocity+(jet?46-16*pull:open?22:dive?38:24);
  const drag=jet?.82:.22+tension;
  const vx=damp(s.vx,Math.sin(yaw)*forward+w.x,drag,d);
  const vz=damp(s.vz,-Math.cos(yaw)*forward+w.z,drag,d);
  const gravity=jet?-(20+pull*9):dive?13:9.81;
  const vy=damp(s.vy-gravity*d*(1-tension),w.y-2.6*tension,jet?.59:(dive?.13:.225)+1.88*tension,d);
  e.drop+=Math.max(0,-vy*d);
  e.climb=jet?e.climb+Math.max(0,vy*d):0;
  e.jetClimb||=e.climb>=25;
  if(open&&e.inflation===1)e.mode="glide";
  return {yaw,bank,pitch,vx,vy,vz,airspeed:damp(s.airspeed,22,1,d),pullBack:pull,pressure:tension,
    canopyCollapse:0,canopyMode:open?"opening":"released",leftBrake:0,rightBrake:0,sway:bank*.45,recoveryLift:0};
}

// Excess kinetic energy in equivalent metres of height, separate from cloud rewards.
export function glideEnergy(s,steering,w,d,pressure){
  const pull=steering.pullBack;
  const dive=steering.flare?0:Math.max(0,-pull)*pressure;
  const descent=s.clearanceCorrection?0:Math.max(0,w.y-s.vy-2.8);
  const stored=Math.min(24,(s.diveHead||0)+d*dive*descent*.72);
  const diveHead=stored*Math.exp(-d*(steering.flare?2:.22+Math.max(0,pull)*1.25));
  const zoom=d?Math.min(6,(stored-diveHead)/d*.68*Math.max(0,pull)*pressure):0;
  const trimSpeed=steering.airspeed;
  return {trimSpeed,diveHead,airspeed:Math.sqrt(trimSpeed**2+2*9.81*diveHead),sink:5*dive,zoom};
}

// Damped suspension under lateral load, integrated semi-implicitly at <=50 ms.
export function swingHarness(s,bank,w,d){
  const target=-.55*bank+.012*w.gust;
  const swayRate=((s.swayRate||0)+d*8*(target-s.sway))/(1+2.65*d);
  return {sway:s.sway+d*swayRate,swayRate};
}
