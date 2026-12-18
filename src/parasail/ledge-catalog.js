import {ground,air,mesas,district,regions} from "./wilderness.js";
import {width,length} from "./plateaus.js";
import {spawn,step} from "./traverse.js";
import {launchInput,readyToFly} from "./launch.js";

export const cellWidth=width,cellLength=length,cellOriginZ=-5400;
export const atlasCell=(x,z)=>[Math.round(x/width),Math.round((z-cellOriginZ)/length)];
export const summit=Object.freeze({id:"summit",name:"Starting summit",x:0,z:-16,y:ground(0,-16),yaw:0,region:"Alpine"});
const catalog=new Map();
const names=["West Rim","East Rim"];
export function ledgeBody(ledge){
 if(ledge.id==="summit")return spawn();
 const {x,z,yaw}=ledge,y=ground(x,z)+1.04;
 return {...spawn(),x,y,z,yaw,course:yaw,wind:air(x,y,z,0),ledgeLaunch:{x,z,distance:ledge.run},mapLedge:ledge.id};
}
// Qualify a pin on the actual physics and scenery, not on coarse map pixels.
export function proveLedge(ledge){
 const body=ledgeBody(ledge);
 let min=Infinity;
 for(let i=0;i<(ledge.id==="summit"?960:720);i++){
  step(body,launchInput(body));
  if(body.crash||(!body.grounded&&body.glide<.95))return null;
  if(!body.grounded)min=Math.min(min,body.glide);
  if(readyToFly(body))return {duration:body.elapsed,clearance:min,speed:body.airspeed};
 }
 return null;
}
const offsets=[176,-176,216,-216,256,-256,296,-296,336,-336,124,-124,368,-368];
export function ledgesInCell(i,j){
 if(!Number.isSafeInteger(i)||!Number.isSafeInteger(j)||!i)return [];
 const key=i+":"+j;
 if(catalog.has(key))return catalog.get(key);
 const x=i*width,z=cellOriginZ+j*length,p=mesas(x,z),result=[];
 if(p)for(const side of [1,-1]){
  search:for(const ox of offsets)for(const oz of [506,537,470,568,442,597,406,640]){
   const lx=p.x+ox,lz=p.z+side*oz,y=ground(lx,lz);
   if(y<125||y-ground(lx,lz-side*100)<30)continue;
   if(Math.abs(ground(lx,lz-side*12)-y)>7||ground(lx,lz-side*43)>y-2)continue;
   const yaw=side>0?0:Math.PI;
   const ledge={id:"rim:"+i+":"+j+":"+side,name:(side===1?"Northbound":"Southbound")+" · "+names[Number(i>0)],
     x:lx,z:lz,y,yaw,run:16,region:regions[district(lx,lz)[0]][0]};
   const proof=proveLedge(ledge);
   if(!proof)continue;
   result.push(Object.freeze({...ledge,proof:Object.freeze(proof)}));break search;
  }
 }
 if(catalog.size>=96)catalog.delete(catalog.keys().next().value);
 const packed=Object.freeze(result);catalog.set(key,packed);return packed;
}
