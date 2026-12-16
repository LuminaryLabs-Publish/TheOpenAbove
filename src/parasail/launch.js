// Each command runs through the normal 120 Hz flight solver, including the leap.
export function launchInput(body){
 if(body.grounded)return {turn:0,lift:Number(body.elapsed>=.36),brake:true,collapse:body.z< -31.88};
 return {automatic:true,turn:0,lift:body.launch>=2.1?1:0};
}
export function readyToFly(body){
 return body.mode==="wingsuit"&&body.launch>2.8&&body.pitch>-.43&&body.airspeed>24;
}
export function hasFlightInput(c){
 return !!(c.turn||c.lift||c.collapse||c.brake||c.toggle||c.roll||c.freestyle);
}
