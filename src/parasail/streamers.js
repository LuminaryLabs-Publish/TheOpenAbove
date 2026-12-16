import * as T from "three";
import {air,height} from "./wilderness.js";

// Stagger short streamline forecasts. Animate the bright head down each strip.
export function streamers(scene){
 const count=96,steps=23,stride=steps+1;
 const geometry=new T.BufferGeometry(),dust=new T.BufferGeometry();
 const positions=new T.BufferAttribute(new Float32Array(count*stride*6),3);
 const colors=new T.BufferAttribute(new Float32Array(count*stride*6),3);
 const specks=new T.BufferAttribute(new Float32Array(count*3),3);
 const indices=[];
 for(let i=0;i<count;i++)for(let j=0;j<steps;j++){
  const k=2*(i*stride+j);
  indices.push(k,k+1,k+2,k+2,k+1,k+3);
 }
 geometry.setIndex(indices);geometry.setAttribute("position",positions);geometry.setAttribute("color",colors);
 dust.setAttribute("position",specks);
 const strips=new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,transparent:true,
   depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,fog:false,forceSinglePass:true}));
 const flakes=new T.Points(dust,new T.PointsMaterial({size:.57,transparent:true,opacity:.62,depthWrite:false}));
 strips.frustumCulled=flakes.frustumCulled=false;scene.add(strips,flakes);
 const tracks=Array.from({length:count},()=>({path:Array.from({length:stride},()=>new T.Vector3())}));
 const along=new T.Vector3(),side=new T.Vector3(),eye=new T.Vector3();
 let frame=0,last=-1,lastZ=0;
 return (s,camera,reduced)=>{
  const t=s.elapsed,reset=last<0||t<last||Math.abs(s.z-lastZ)>600;
  last=t;lastZ=s.z;
  let visible=0;
  for(let i=0;i<count;i++){
   const tr=tracks[i],path=tr.path;
   // Anchor in world space between staggered respawns, even at high speed.
   const cycle=t/3.6+i*.618;
   const age=cycle%1;
   if(reset||tr.epoch!==Math.floor(cycle)){
    tr.epoch=Math.floor(cycle);
    const a=i*2.39996,r=32+(i%19)*17;
    tr.x=s.x+r*Math.sin(a)+s.vx*1.15;
    tr.z=s.z+r*Math.cos(a)+s.vz*1.15;
    tr.y=s.y+(i%11-5)*19+s.vy*.75;
    tr.fresh=true;
   }
   if(tr.fresh||i%12===frame%12){
    tr.fresh=false;
    let x=tr.x,z=tr.z,y=tr.y;
    const floor=height(x,z);
    if(i%3===0&&Math.abs(y-floor)<310)y=floor+18+i%47;
    tr.length=0;tr.gain=0;
    for(let j=0;j<stride;j++){
     if(y<height(x,z)+3)break;
     path[j].set(x,y,z);tr.length++;
     const w=air(x,y,z,t);
     tr.gain=Math.max(tr.gain,w.strength);
     x+=w.x*.28;y+=w.y*.28;z+=w.z*.28;
    }
   }
   const phase=(t*(reduced?.035:.16)+i*.618)%1;
   const n=tr.length,head=Math.floor(phase*Math.max(0,n-1));
   const alpha=n>4?tr.gain*(reduced?.11:.47)*Math.min(1,age*6,(1-age)*6):0;
   if(alpha>.03){
    const mote=eye.lerpVectors(path[head],path[head+1],phase*(n-1)-head);
    specks.setXYZ(i,mote.x,mote.y,mote.z);
   }
   else specks.setXYZ(i,0,-1e5,0);
   // Zero additive colour contributes nothing. Keep the wind simulation alive.
   if(alpha===0)continue;
   const slot=visible++;
   for(let j=0;j<stride;j++){
    const u=j/Math.max(1,n-1),p=path[Math.max(0,Math.min(n-1,j))];
    const fade=j<n?Math.sin(Math.PI*u):0;
    const glow=alpha*fade*(.26+.74*Math.exp(-36*(u-phase)**2));
    along.subVectors(path[Math.min(steps,j+1)],path[Math.max(0,j-1)]);
    side.crossVectors(along,eye.subVectors(camera.position,p)).normalize().multiplyScalar(.34*fade);
    const k=(slot*stride+j)*2;
    positions.setXYZ(k,p.x-side.x,p.y-side.y,p.z-side.z);
    positions.setXYZ(k+1,p.x+side.x,p.y+side.y,p.z+side.z);
    for(let h=k;h<=k+1;h++)colors.setXYZ(h,glow*.62,glow*.91,glow);
   }
  }
  geometry.setDrawRange(0,visible*steps*6);
  for(const attribute of [positions,colors]){
   attribute.clearUpdateRanges();
   if(visible){
    attribute.addUpdateRange(0,visible*stride*6);attribute.needsUpdate=true;
   }
  }
  specks.needsUpdate=true;frame++;
 };
}
