import config from "./gameplay-config.json" with {type:"json"};
// Each command runs through the normal 120 Hz flight solver, including the leap.
export function launchInput(body){
 if(body.grounded&&body.ledgeLaunch){
  const {x,z,distance}=body.ledgeLaunch;
  return {turn:0,lift:Number(body.elapsed>=config.launch.runCueSeconds),brake:true,collapse:Math.hypot(body.x-x,body.z-z)>=distance};
 }
 if(body.grounded)return {turn:0,lift:Number(body.elapsed>=config.launch.runCueSeconds),brake:true,collapse:body.z< -31.88};
 return {automatic:true,turn:0,lift:body.launch>=config.launch.launchAssistSeconds?1:0};
}
export function readyToFly(body){
 return body.mode==="wingsuit"&&body.launch>config.launch.handoffSeconds&&body.pitch>-.43&&body.airspeed>24;
}
export function hasFlightInput(c){
 return !!(c.turn||c.lift||c.collapse||c.brake||c.toggle||c.roll||c.freestyle);
}
