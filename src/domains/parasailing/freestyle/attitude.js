// Continuous pitch is signed in the local flight plane. Quaternions carry the
// pilot's frame through both poles without deriving a new heading from atan2.
const tau=2*Math.PI;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const settle=(a,d)=>Math.sign(a)*Math.max(0,Math.abs(a)-d*5);
export function orientation(yaw,pitch,roll){
  const a=Math.cos(yaw/2),b=-Math.sin(yaw/2),c=Math.cos(pitch/2),d=Math.sin(pitch/2);
  const e=Math.cos(roll/2),f=Math.sin(roll/2);
  return [a*d*e+b*c*f,b*c*e-a*d*f,a*c*f-b*d*e,a*c*e+b*d*f];
}
export function attitude(s,c,v,dt,manual,tuck,pitch,course){
  const stick=manual&&c.freestyle?Math.sign(c.lift):0;
  const roll=manual?(c.roll||0):0;
  const turnRate=Math.min(2.85,v/29,360/Math.max(1,v));
  s.rotation=null;
  if(!manual||c.brake||s.impact){
    s.loop=null;s.twist=s.flip=s.rollTravel=s.flipTravel=0;
    return null;
  }
  if(roll&&v>=20){
    const delta=-roll*dt*Math.min(5.4,v*.088);
    if((s.rollTravel||0)*delta<=0){s.rollTravel=0;s.rollHeading=s.yaw}
    s.twist=wrap((s.twist||0)+delta);
    s.rollTravel=(s.rollTravel||0)+delta;
    if(Math.abs(s.rollTravel)>=tau){
      s.rotation=Math.abs(wrap(s.yaw-s.rollHeading))>.3?"Corkscrew":"Barrel roll";
      s.rollTravel-=Math.sign(delta)*tau;s.rollHeading=s.yaw;
    }
  }else{
    s.rollTravel=0;
    if(!c.freestyle||v<20)s.twist=settle(s.twist||0,dt);
  }
  if(tuck&&stick&&v>28&&!s.loop){
    const delta=stick*dt*5.2;
    if(s.flipTravel*delta<0)s.flipTravel=0;
    s.flip=wrap((s.flip||0)+delta);
    s.flipTravel=(s.flipTravel||0)+delta;
    if(Math.abs(s.flipTravel)>=tau){
      s.rotation=delta>0?"Backflip":"Front flip";s.flipTravel-=stick*tau;
    }
  }else{s.flip=settle(s.flip||0,dt);s.flipTravel=0}
  if(!s.loop&&stick&&!tuck&&v>=46){
    s.loop={angle:pitch,travel:0,heading:course,dir:stick,clean:true};
  }
  const loop=s.loop;
  if(!loop)return null;
  if(stick!==loop.dir||tuck||v<22)loop.clean=false;
  if(!loop.clean&&Math.cos(loop.angle)>.15){
    s.loop=null;return null;
  }
  const delta=loop.dir*dt*Math.max(.7,turnRate);
  loop.angle+=delta;loop.travel+=Math.abs(delta);
  if(loop.travel>=tau){
    if(loop.clean)s.rotation=loop.dir>0?"Inside loop":"Outside loop";
    loop.travel-=tau;loop.angle-=loop.dir*tau;
  }
  s.yaw=loop.heading;
  return loop;
}
