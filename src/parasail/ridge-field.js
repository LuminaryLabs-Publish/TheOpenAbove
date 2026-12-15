import {prepareHeightfield} from "nexusengine/domains/physics/surfaces";
import {terrainHeight,windAt} from "./parasail-flight-sim.js";

// Preserve every border vertex so distant and near tiles share identical seams.
// Four fans span the interior of a 10x10 tile using the full mesh's vertices.
function distantIndices(x,z,columns){
  const result=[];
  for(let v=0;v<10;v+=5)for(let u=0;u<10;u+=5){
    const a=(z+v)*columns+x+u,center=a+2*columns+2;
    function edge(start,step,border){
      const n=border?1:5;
      for(let k=0;k<5;k+=n)result.push(center,start+step*k,start+step*(k+n));
    }
    edge(a,1,v===0);
    edge(a+5,columns,u===5);
    edge(a+5*columns+5,-1,v===5);
    edge(a+5*columns,-columns,u===0);
  }
  return new Uint32Array(result);
}

// The near mesh and collision query share the same diagonal. Local +Z points north.
export function ridgeField(nx=160,nz=220,west=-8900,south=2400,river=false){
  const dx=17800/160/(river?4:1),dz=27000/220/(river?2:1),columns=nx+1;
  const heights=[],positions=[],tiles=[];
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
    const x=west+i*dx,z=south-j*dz;
    // Stitch the extra channel rows to the coarser valley walls.
    const edge=river&&(i===0||i===nx)&&j%2===1;
    const h=Math.fround(edge?(terrainHeight(x,z+dz)+terrainHeight(x,z-dz))*.5:terrainHeight(x,z));
    heights.push(h);positions.push(x,h,z);
  }
  const contact=prepareHeightfield({id:"ridge",type:"heightfield",columns,rows:nz+1,
    samples:heights,cellSize:[dx,dz]});
  for(let j=0;j<nz;j+=10)for(let i=0;i<nx;i+=10){
    const endX=Math.min(nx,i+10),endZ=Math.min(nz,j+10);
    const indices=[];
    let low=Infinity,high=-Infinity;
    for(let v=j;v<=endZ;v++)for(let u=i;u<=endX;u++){
      const a=v*columns+u,b=a+1,c=a+columns;
      low=Math.min(low,heights[a]);high=Math.max(high,heights[a]);
      if(u<endX&&v<endZ)indices.push(a,b,c,b,c+1,c);
    }
    tiles.push({min:[west+i*dx,low,south-endZ*dz],max:[west+endX*dx,high,south-j*dz],
      farIndices:endX-i===10&&endZ-j===10?distantIndices(i,j,columns):null,
      indices:new Uint32Array(indices)});
  }
  const surface=(x,z)=>contact(x-west,south-z)?.height??terrainHeight(x,z);
  // Keep the original analytic safety floor when the drawn triangles dip under it.
  const ground=(x,z)=>Math.max(surface(x,z),terrainHeight(x,z));
  return {positions,tiles,surface,ground};
}

export function flightClearance(flight,ground){
  let clearance=Infinity,seconds=0,alertIn=null;
  const floor=flight.suit?4+15*flight.inflation:19;
  const speed=Math.hypot(flight.vx,flight.vz);
  const window=Math.max(3,Math.min(6,speed/18));
  const count=Math.ceil(Math.max(window*4,window*speed/10));
  for(let k=0;k<=count;k++){
    const t=window*k/count;
    const gap=flight.y+t*flight.vy-ground(flight.x+t*flight.vx,flight.z+t*flight.vz);
    if(alertIn===null&&gap<floor)alertIn=t;
    if(gap<clearance){clearance=gap;seconds=t;}
  }
  return {clearance,seconds,alertIn};
}

// Compare rising air at three bearings. Exclude points behind intervening terrain.
export function scanLift(flight,ground,wind=windAt){
  const range=Math.max(120,Math.hypot(flight.vx,flight.vz)*4);
  let best=null;
  for(const side of [0,-1,1]){
    const heading=flight.yaw+side*Math.PI/5;
    const dx=Math.sin(heading)*range,dz=-Math.cos(heading)*range;
    let clear=true;
    for(let i=1;i<=4;i++){
      if(flight.y+flight.vy*i-ground(flight.x+dx*i/4,flight.z+dz*i/4)<30){
        clear=false;
        break;
      }
    }
    if(!clear)continue;
    const speed=wind(flight.x+dx,flight.y+flight.vy*4,flight.z+dz,flight.elapsed+4).y;
    if(speed>(best?.speed??.25))best={speed,label:side===0?"AHEAD":side<0?"LEFT":"RIGHT"};
  }
  return best;
}
