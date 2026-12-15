import * as THREE from "three";
import summit from "./massif.json" with {type:"json"};
import {windAt,plume} from "./parasail-flight-sim.js";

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
  const axis=new THREE.Vector3(0,1,0),velocity=new THREE.Vector3();
  const columns=new Map();
  let burst=-10,previous=0;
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
      const w=windAt(core.x,f.y,core.z,t);
      const dt=Math.max(0,t-previous);
      let column=columns.get(id);
      if(!column||t<previous){
        column={height:0,dx:0,dz:0};
        columns.set(id,column);
      }
      // Integrate wind through a short-lived spiral around the thermal.
      column.height+=w.y*dt;
      const mix=1-Math.exp(-dt*.65);
      column.dx+=(w.x-column.dx)*mix;
      column.dz+=(w.z-column.dz)*mix;
      for(let i=0;i<100;i++){
        const u=(i*.618034+t/14)%1,age=u*14;
        const y=THREE.MathUtils.euclideanModulo(i*43.77+column.height-f.y,660)-330;
        const a=i*2.4+.155*t,r=core.radius*(.36+.07*Math.sin(i*4));
        const x=core.x+r*Math.cos(a)+column.dx*(age-7);
        const z=core.z+r*Math.sin(a)-.18*y+column.dz*(age-7);
        velocity.set(column.dx-.155*r*Math.sin(a),w.y,column.dz+.155*r*Math.cos(a));
        dummy.quaternion.setFromUnitVectors(axis,velocity.normalize());
        const fade=THREE.MathUtils.smoothstep(Math.hypot(f.x-x,y,f.z-z),10,120)
          *(1-THREE.MathUtils.smoothstep(Math.abs(y),245,330))*Math.sin(Math.PI*u)
          *THREE.MathUtils.smoothstep(w.updraft,0,3);
        put(x,f.y+y,z,.45*fade,5*fade,.42*fade,i%6?gold:white);
      }
    }
    previous=t;
    for(const id of columns.keys())if(Math.abs(id-Math.round((120-f.z-f.y*.18)/820))>1)columns.delete(id);
    const age=t-burst;
    if(age>=0&&age<1.7)for(let i=0;i<110;i++){
      const a=i*2.4,r=(.7+age*7)*(1+.25*Math.cos(i));
      dummy.rotation.set(i,t*7,a+t);
      put(f.x+Math.cos(a)*r,f.y+1+Math.sin(a)*r+age*(5-3*age),f.z+Math.sin(i)*r,.055,.17*(1-age/1.7),.025,[gold,blue,white][i%3]);
    }
    // Nearby suspended flecks pass the pilot at the air-relative speed.
    if(f.suit&&f.inflation===0&&f.wind&&f.elapsed>0){
      velocity.set(f.vx-f.wind.x,f.vy-f.wind.y,f.vz-f.wind.z);
      const speed=velocity.length(),strength=Math.min(1,speed/110)*(.32+.68*f.near);
      dummy.quaternion.setFromUnitVectors(axis,velocity.normalize());
      for(let i=0;i<38;i++){
        const u=(i*.618034+f.distance/46)%1,r=2.5+i%9,a=i*2.4;
        const reach=(1-u)*46-5,fade=Math.sin(Math.PI*u)*strength;
        const offset=r*Math.cos(a);
        put(f.x+velocity.x*reach+offset*Math.cos(f.yaw),f.y+velocity.y*reach+r*Math.sin(a),
          f.z+velocity.z*reach+offset*Math.sin(f.yaw),.016*fade,fade*speed*.023,.016*fade,i%4?white:blue);
      }
    }
    sparks.count=count;sparks.instanceMatrix.needsUpdate=true;sparks.instanceColor.needsUpdate=true;
  }
  return {update,celebrate:t=>burst=t};
}
