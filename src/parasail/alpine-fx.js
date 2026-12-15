import * as THREE from "three";
import summit from "./massif.json" with {type:"json"};
import {plume} from "./parasail-flight-sim.js";

// The high range is a distant matte, beyond the terrain paging boundary.
export function atmosphere(scene){
  const geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(summit.v,3));
  geo.setIndex(summit.f);geo.computeVertexNormals();
  const v=geo.attributes.position,n=geo.attributes.normal,tone=[];
  for(let i=0;i<v.count;i++){
    const snow=THREE.MathUtils.smoothstep(v.getY(i)+n.getY(i)*120,285,340);
    const color=new THREE.Color("#81a0b8").lerp(new THREE.Color("#fff3de"),snow)
      .multiplyScalar(.93-.16*n.getX(i)).lerp(new THREE.Color("#b7ced6"),.45);
    tone.push(...color.toArray());
  }
  geo.setAttribute("color",new THREE.Float32BufferAttribute(tone,3));
  const peaks=new THREE.InstancedMesh(geo,new THREE.MeshBasicMaterial({vertexColors:true,fog:false,toneMapped:false}),32);
  const dummy=new THREE.Object3D();
  // Reuse the terrain frustum for the distant silhouettes. A single enclosing
  // sphere for the full ring would submit all 32 peaks behind the camera too.
  const belt=[];
  geo.computeBoundingBox();
  peaks.frustumCulled=false;
  peaks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16,r=12400+1400*Math.sin(3*i);
    dummy.position.set(Math.cos(a)*r,-850,Math.sin(a)*r);
    dummy.rotation.y=a*7;dummy.scale.set(6,4.4+2.5*Math.cos(9*i),6);
    dummy.updateMatrix();
    const box=geo.boundingBox.clone().applyMatrix4(dummy.matrix);
    belt.push({matrix:dummy.matrix.clone(),box,min:box.min.toArray(),max:box.max.toArray()});
  }
  const sparks=new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),
    new THREE.MeshBasicMaterial({transparent:true,opacity:.86,depthWrite:false,toneMapped:false}),480);
  sparks.frustumCulled=false;
  const gold=new THREE.Color("#ffbe52"),white=new THREE.Color("#fff9d6"),blue=new THREE.Color("#6efafa");
  scene.add(peaks,sparks);
  let burst=-10;
  function update(f,reduced,mist,inside){
    peaks.position.set(f.x,0,f.z);peaks.visible=!mist;
    if(!mist){
      peaks.count=0;
      for(const b of belt){
        b.min[0]=b.box.min.x+f.x; b.max[0]=b.box.max.x+f.x;
        b.min[2]=b.box.min.z+f.z; b.max[2]=b.box.max.z+f.z;
        if(!inside||inside(b))peaks.setMatrixAt(peaks.count++,b.matrix);
      }
      peaks.instanceMatrix.needsUpdate=true;
    }
    if(f.elapsed<burst)burst=-10;
    sparks.visible=!reduced;if(reduced)return;
    let count=0;
    const put=(x,y,z,a,b,c,color)=>{
      dummy.position.set(x,y,z);dummy.scale.set(a,b,c);
      dummy.updateMatrix();sparks.setMatrixAt(count,dummy.matrix);sparks.setColorAt(count++,color);
    };
    const t=f.elapsed;
    for(let j=-1;j<=1;j++){
      const id=Math.round((120-f.z-f.y*.18)/820)+j,core=plume(id,f.y,t);
      for(let i=0;i<100;i++){
        const y=((i*43.77+17*t)%660)-330;
        const a=.021*y+i*3.142+.48*t,r=core.radius*(.55+.07*Math.sin(i*4));
        dummy.rotation.set(.98,-a,0,"YXZ");
        const x=core.x+r*Math.cos(a),z=core.z+r*Math.sin(a)-.18*y;
        const fade=THREE.MathUtils.smoothstep(Math.hypot(f.x-x,y,f.z-z),10,120);
        put(x,f.y+y,z,.57*fade,3+4*fade,.52*fade,i%6?gold:white);
      }
    }
    const age=t-burst;
    if(age>=0&&age<1.7)for(let i=0;i<110;i++){
      const a=i*2.4,r=(.7+age*7)*(1+.25*Math.cos(i));
      dummy.rotation.set(i,t*7,a+t);
      put(f.x+Math.cos(a)*r,f.y+1+Math.sin(a)*r+age*(5-3*age),f.z+Math.sin(i)*r,.055,.17*(1-age/1.7),.025,[gold,blue,white][i%3]);
    }
    if(f.mode==="jet")for(let i=0;i<32;i++){
      const u=(t*3+i/32)%1,l=(i%2?.29:-.29)+.072*u*Math.sin(71*i);
      const back=.353-u*f.pitch*1.36;
      dummy.rotation.set(f.pitch,-f.yaw,f.bank,"YXZ");
      put(f.x+l*Math.cos(f.yaw)-back*Math.sin(f.yaw),f.y+.23-u*1.36,f.z+back*Math.cos(f.yaw)+l*Math.sin(f.yaw),.009,.072*(1-u),.009,i%3?blue:white);
    }
    sparks.count=count;sparks.instanceMatrix.needsUpdate=true;sparks.instanceColor.needsUpdate=true;
  }
  return {update,celebrate:t=>burst=t};
}
