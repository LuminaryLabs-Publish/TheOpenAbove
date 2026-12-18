import assert from "node:assert/strict";
import {Vector3} from "three";
import config from "../src/parasail/gameplay-config.json" with {type:"json"};
import {airStart,step} from "../src/parasail/traverse.js";
import {advanceSuit,releaseImpulse,suitDeployment} from "../src/parasail/suit-forces.js";
import {createCanopyRider} from "../src/parasail/wing.js";
const dt=1/120;
assert.ok(suitDeployment(0,true,1)>suitDeployment(0,true,0));
assert.ok(suitDeployment(0,true,1)<suitDeployment(0,false,0));
assert.equal(suitDeployment(1,false,0),1);
const renderSpan=(opening,bank)=>{
 const pilot=createCanopyRider(0);
 const f={...airStart(0),x:0,y:0,z:0,mode:"wingsuit",suitOpening:opening,bank};
 pilot.update(f);
 const mesh=pilot.root.getObjectByName("Wingsuit"),positions=mesh.geometry.getAttribute("position");
 const a=pilot.wingTipWorld(0,new Vector3()),b=pilot.wingTipWorld(1,new Vector3());
 for(const [world,index] of [[a,24],[b,649]]){
  const fromMesh=mesh.localToWorld(new Vector3().fromBufferAttribute(positions,index));
  assert.ok(world.distanceTo(fromMesh)<1e-7,"wake follows actual rendered tip");
 }
 for(const p of positions.array)assert.ok(Number.isFinite(p));
 const span=a.distanceTo(b);pilot.dispose();return span;
};
const folded=renderSpan(.09,0),banked=renderSpan(.38,.9),flare=renderSpan(1,0);
assert.ok(flare>2.4&&flare>banked*1.5&&banked>folded*1.25,JSON.stringify({folded,banked,flare}));
const launch=airStart(0);
launch.y+=2000;
const straight=structuredClone(launch),bank=structuredClone(launch),descend={lift:-1,turn:0,collapse:true};
for(let i=0;i<480;i++){
 step(straight,descend);
 step(bank,{...descend,turn:i>=360?.75:0});
}
assert.equal(bank.diveRelease.serial,0);
assert.ok(Math.abs(bank.yaw-straight.yaw)>.2&&bank.vy< -40);
assert.ok(bank.suitOpening>straight.suitOpening+.15&&bank.suitOpening<=.39);
for(let i=0;i<260;i++)step(straight,{lift:1,turn:0});
assert.ok(straight.vy>15&&straight.diveRelease.serial===1&&straight.diveRelease.strength===0);
step(straight,{lift:0,turn:0,toggle:true});
assert.equal(straight.mode,"opening");
assert.equal(straight.diveRelease.strength,0);
const dry={x:0,y:0,z:0},wind={x:6,y:5,z:2};
const body={vx:1,vy:-40,vz:-67,pitch:-.54,bank:.6};
const cmd={pull:-1,tuck:true,flare:false,course:0,dt};
const x=advanceSuit({...body},dry,cmd),y=advanceSuit({...body,vx:body.vx+wind.x,vy:body.vy+wind.y,vz:body.vz+wind.z},wind,cmd);
assert.ok(Math.abs(y.airspeed-x.airspeed)<1e-8&&Math.abs(y.vy-x.vy-wind.y)<1e-8&&y.vy<0);
const {burst}=config.flight.suit,t={};
for(let i=0;i<100;i++)releaseImpulse(t,100,80,0,true,true,dt);
let first=0,total=0;for(let i=0;i<120;i++){const dv=releaseImpulse(t,100,60,1,false,true,dt);total+=dv;if(i<60)first+=dv;}
assert.ok(first/total>.875&&Math.abs(total-burst.deltaSpeed)<1e-8);
console.log(JSON.stringify({folded,banked,flare,bankSink:bank.vy,bankCount:bank.diveRelease.serial,impulse:total,firstHalf:first}));
