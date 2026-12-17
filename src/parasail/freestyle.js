import {mesas,ground,air} from "./wilderness.js";
import {nearby,separation} from "./habitat.js";
import {township,nearest,site} from "./districts.js";
import {airStart,step} from "./traverse.js";
import {createRun} from "../domains/parasailing/freestyle/run.js";
import {square} from "./plateaus.js";
const env={nearby,separation,town:(z,x)=>square(mesas(x,z),z)??(Math.abs(x)<500&&Math.abs(z-nearest(z).z)<120?township(z,ground):null)};
export function session(){
 const run=createRun();
 return {...run,advance(s,input,dt=1/120){
  step(s,{...input,multiplier:run.state.multiplier},dt);
  run.tick(s,dt,env);
 }};
}
export function practice(id,high=false,bridge=false){
 const s=airStart(id),town=township(site(id).z,ground);
 const p=bridge&&mesas(2304,town.z);
 const x=p?p.x:town.x,z=p?p.z+475:town.z+370,y=p?p.y+225:town.y+(high?24500:69);
 const wind=air(x,y,z,0);
 return {...s,x,y,z,wind,glide:y-ground(x,z),vx:wind.x,vy:wind.y-10,vz:wind.z-70,
  airspeed:Math.hypot(70,10),pitch:Math.atan2(-10,70),horizontalSpeed:70-wind.z};
}
