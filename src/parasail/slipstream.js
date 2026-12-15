import * as THREE from "three";
import {suitActive} from "./wingsuit.js";

// Short-lived wake samples are left in the air, then advected by the wind
// measured at emission. Never parent the path to the turning pilot.
export function slipstream(scene){
  const size=28;
  const history=Array.from({length:size},()=>({
    t:-10,left:new THREE.Vector3(),right:new THREE.Vector3(),wind:new THREE.Vector3()
  }));
  const geo=new THREE.BufferGeometry(),positions=new THREE.BufferAttribute(new Float32Array(size*12),3);
  const colors=new THREE.BufferAttribute(new Float32Array(size*12),3);
  geo.setAttribute("position",positions);geo.setAttribute("color",colors);
  const trails=new THREE.LineSegments(geo,new THREE.LineBasicMaterial({
    transparent:true,vertexColors:true,depthWrite:false,blending:THREE.AdditiveBlending
  }));
  trails.frustumCulled=false;
  scene.add(trails);
  const ends=[new THREE.Vector3(),new THREE.Vector3()],point=new THREE.Vector3();
  let head=0,count=0,previous=-1;
  return function update(f,rider,reduced){
    const t=f.elapsed,jet=f.mode==="jet";
    trails.visible=!!(suitActive(f)&&!reduced&&t>0&&f.mode!=="fall");
    if(!trails.visible||t<previous||t-previous>.3)count=0;
    if(!trails.visible||previous===t)return;
    previous=t;
    const arms=rider.arms;
    for(let side=0;side<2;side++){
      const tip=ends[side];
      if(jet){
        tip.set(side?.237:-.237,-.28,.294);
        arms[side].parent.localToWorld(tip);
      }else{
        tip.set(0,.58,0);
        arms[side].localToWorld(tip);
      }
    }
    head=(head+1)%size;
    const sample=history[head];
    sample.t=t;sample.left.copy(ends[0]);sample.right.copy(ends[1]);
    sample.wind.set(f.wind.x,f.wind.y,f.wind.z);
    count=Math.min(size,count+1);
    const life=f.burst>0?.36:jet?.23:.15;
    const gain=jet?.92:.14+.27*f.near+.18*Math.abs(f.bank);
    let n=0;
    for(let j=1;j<count;j++){
      const a=history[(head-j+1+size)%size],b=history[(head-j+size)%size];
      if(t-b.t>life)break;
      for(const side of ["left","right"])for(const node of [a,b]){
        const age=t-node.t,opacity=gain*(1-age/life)**2;
        point.copy(node[side]).addScaledVector(node.wind,age);
        positions.setXYZ(n,point.x,point.y,point.z);
        colors.setXYZ(n++,opacity*(jet?.24:.87),opacity*.9,opacity);
      }
    }
    geo.setDrawRange(0,n);
    positions.needsUpdate=colors.needsUpdate=true;
  };
}
