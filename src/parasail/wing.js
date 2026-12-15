import * as THREE from "three";
import art from "./alpine.json" with {type:"json"};

export function createCanopyRider(){
  const palette=art.palette.map(hex=>new THREE.Color("#"+hex));
  const root=new THREE.Group(),rider=new THREE.Group();
  root.add(rider);rider.scale.setScalar(1.2);
  function part(name,pivot=new THREE.Vector3()){
    const {vertices,faces,colors}=art.parts[name];
    const coords=[],paint=[];
    for(const [i,n] of faces.entries()){
      coords.push(vertices[n*3]-pivot.x,vertices[n*3+1]-pivot.y,vertices[n*3+2]-pivot.z);
      paint.push(...palette[colors[Math.floor(i/3)]].toArray());
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute("position",new THREE.Float32BufferAttribute(coords,3));
    geometry.setAttribute("color",new THREE.Float32BufferAttribute(paint,3));
    geometry.computeVertexNormals();
    const mesh=new THREE.Mesh(geometry,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
    mesh.position.copy(pivot);
    mesh.name=name;
    return mesh;
  }
  const wing=part("Wing"),arms=[-1,1].map(s=>part(s<0?"Left":"Right",new THREE.Vector3(s*.21,.755,0)));
  wing.material.emissive.set("#ff7c31");
  wing.material.emissiveIntensity=.09;
  root.add(wing);
  rider.add(part("Pilot"),...arms);
  const fabric=wing.geometry.attributes.position;
  const rest=fabric.array.slice(),line=new THREE.BufferGeometry();
  const vertexSlots=new Map(art.parts.Wing.faces.map((source,index)=>[source,index]));
  const lines=new THREE.BufferAttribute(new Float32Array(2*8*6),3);
  line.setAttribute("position",lines);
  const rig=new THREE.LineSegments(line,new THREE.LineBasicMaterial({color:"#324654",transparent:true,opacity:.63}));
  rig.frustumCulled=false;
  root.add(rig);
  const anchor=new THREE.Vector3(),tip=new THREE.Vector3();
  function deform(x,y,z,state){
    const fold=state.canopyCollapse;
    const edge=Math.min(1,Math.abs(x)/5.8);
    const mix=THREE.MathUtils.smoothstep(x,-2.6,2.6);
    const brake=THREE.MathUtils.lerp(state.leftBrake,state.rightBrake,mix);
    const loaded=state.pressure*(1-.8*fold);
    const camber=Math.max(0,z+.16);
    return tip.set(x*(1-.62*fold),y-2*fold-edge*edge*(1-loaded)*1.6
      -brake*camber*.62+Math.sin(state.elapsed*6+2*x)*.09*(1.08-loaded),
      z+state.pitch*(y-4)+fold*Math.sin(x*3)*.31);
  }
  function update(state){
    root.position.set(state.x,state.y,state.z);
    root.rotation.set(0,-state.yaw,state.bank,"YXZ");
    rider.rotation.set(-state.pitch*.53,-state.sway*.44,-state.sway);
    rider.position.y=-.11*state.canopyCollapse;
    rider.rotation.y+=.08*(state.rightBrake-state.leftBrake);
    rider.updateMatrix();
    wing.material.emissiveIntensity=.045+.09*state.pressure;
    const body=rider.children[0],verts=body.geometry.attributes.position;
    if(!body.userData.rest)body.userData.rest=verts.array.slice();
    const pose=body.userData.rest;
    for(let i=0;i<pose.length;i+=3){
      const reach=Math.max(0,-pose[i+2]-.24);
      verts.array[i]=pose[i]-reach*state.sway*.35;
      verts.array[i+1]=pose[i+1]+reach*(state.pitch*.42+state.canopyCollapse*.22);
    }
    verts.needsUpdate=true;
    for(let i=0;i<rest.length;i+=3)deform(rest[i],rest[i+1],rest[i+2],state).toArray(fabric.array,i);
    fabric.needsUpdate=true;
    wing.geometry.computeVertexNormals();
    let n=0;
    for(const [side,arm] of arms.entries()){
      const sign=side?1:-1;
      arm.rotation.z=-sign*(side?state.rightBrake:state.leftBrake)*1.2;
      arm.updateMatrix();
      for(let k=0;k<8;k++){
        const control=k>=6;
        if(control)anchor.set(sign*.34,.19,0).applyMatrix4(arm.matrix);
        else anchor.set(sign*.218,.72,0);
        anchor.applyMatrix4(rider.matrix);
        const v=(80+sign*[8,20,32,44,60,76,40,68][k])*24+(control?12:19);
        tip.fromBufferAttribute(fabric,vertexSlots.get(v));
        lines.setXYZ(n++,anchor.x,anchor.y,anchor.z);
        lines.setXYZ(n++,tip.x,tip.y,tip.z);
      }
    }
    lines.needsUpdate=true;
  }
  return {root,update};
}
