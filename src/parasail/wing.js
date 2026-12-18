import {scaleRoute} from "./world-scale.js";
import {stridePose} from "./stride.js";
import {flightGear} from "./gear.js";
import {suitDeployment} from "./suit-forces.js";
import {sanitizeSuitColors} from "./suit-colors.js";
import {suitFabric} from "./suit-fabric.js";
import {suitActive} from "./wingsuit.js";
import kit from "./flight-kit.json" with {type:"json"};
import art from "./pilot.json" with {type:"json"};
import {windAt as legacyWind,terrainHeight as legacyHeight} from "./parasail-flight-sim.js";
import * as THREE from "three";
import {airfoil} from "./airfoil.js";

export function createCanopyRider(seed=Number(new URLSearchParams(globalThis.location?.search).get("kit")),wingId,initialSerial=0,world=null){
  // Keep the original terrain and two-point line contract for legacy consumers.
  const windAt=world?.windAt??legacyWind,terrainHeight=world?.ground??legacyHeight;
  const id=Number.isSafeInteger(seed)?Math.abs(seed):0;
  const pilot=kit.pilots[Math.floor(id/5)%8],fit=pilot.fit[id%5]*.001;
  const palette=art.palette.map(hex=>new THREE.Color("#"+hex));
  palette[3].set(["#ff7720","#12b4bb","#fc4249","#8680fe","#22b980","#f58d10","#427edb","#d84886"][Math.floor(id/5)%8]);
  palette[4].set(["#ffbd39","#fff1c3","#f6d342","#68e6fa","#ff9360"][id%5]);
  palette[11].set(["#094661","#7d2338","#14558b","#463079","#126059"][id%5]);
  palette[5].set(["#fff3de","#ffae45","#d4ebff","#66dfdd","#ff7866"][id%5]);
  palette[1].set(["#2a3c54","#602d42","#254e75","#403969","#244a40"][id%5]);
  if(id===0)for(const [i,hex] of Object.entries({1:0x202832,2:0x912e19,3:0x263344,4:0x526470,5:0xff7529,11:0x111d29}))palette[i].setHex(hex);
  const root=new THREE.Group(),rider=new THREE.Group();
  root.add(rider);rider.scale.setScalar(world?scaleRoute.pilotMeshScale:1.2);
  const shell=new THREE.MeshPhongMaterial({vertexColors:true,specular:0x8e9cac,shininess:36,emissive:0x111827});
  const defaultSuitColors=Object.freeze({
    body:"#"+palette[1].getHexString(),left:"#"+palette[4].getHexString(),right:"#"+palette[4].getHexString()
  });
  let suitColors={...defaultSuitColors};
  const dyeParts=[],bodyDye=new THREE.Color(),dyed=new THREE.Color();
  function part(name){
    const {vertices,faces,colors,origin}=art.parts[name];
    const geometry=new THREE.BufferGeometry();
    const extra=name==="Pilot"?pilot.mesh:null;
    const xyz=vertices.map(x=>x*.0001),paint=colors.flatMap(i=>palette[i].toArray());
    const indices=faces.slice(),slots=colors.slice();
    if(extra){
      indices.push(...extra.f.map(i=>i+xyz.length/3));
      xyz.push(...extra.v.map(x=>x*.001));
      paint.push(...extra.c.flatMap(i=>palette[i].toArray()));
      slots.push(...extra.c);
    }
    if(world&&name==="Pilot"){
      // Shape the padding and ribcage without moving rig joints or dye slots.
      for(let i=0;i<xyz.length;i+=3){
        const y=xyz[i+1],waist=Math.exp(-((y-.31)**2)/.038);
        const shoulder=Math.exp(-((y-.72)**2)/.064);
        xyz[i]*=1-.10*waist+.045*shoulder;
        xyz[i+2]*=1-.12*waist-.07*shoulder;
      }
    }
    geometry.setAttribute("position",new THREE.Float32BufferAttribute(xyz,3));
    geometry.setAttribute("color",new THREE.Float32BufferAttribute(paint,3));
    geometry.setIndex(indices);geometry.computeVertexNormals();
    // Mask cloth vertices; visor, boots, trim and hardware keep their own colors.
    if(!name.startsWith("Shin")){
      const mask=slots.map((slot,i)=>[1,2,3,4,11].includes(slot)&&
        (name!=="Pilot"||xyz[i*3+1]<.88));
      dyeParts.push({attribute:geometry.getAttribute("color"),paint,mask,slots});
    }
    const mesh=new THREE.Mesh(geometry,shell);
    mesh.position.fromArray(origin);mesh.name=name;
    return mesh;
  }
  rider.scale.x*=fit;rider.userData.design=pilot.name;
  let wing=airfoil(wingId??id%30);
  root.add(wing);
  const arms=["L","R"].map(s=>part("Arm"+s));
  const legs=["L","R"].map(s=>part("Leg"+s).add(part("Shin"+s)));
  rider.add(part("Pilot"),...arms,...legs);
  const stanceMatrix=new THREE.Matrix4();
  function plantBoots(){
    // Fit the lower sole to the collision plane after hip sway and torso lean.
    rider.updateMatrix();
    let lowest=Infinity;
    for(const leg of legs){
      const shin=leg.children[0],p=shin.geometry.attributes.position;
      leg.updateMatrix();shin.updateMatrix();
      const m=stanceMatrix.multiplyMatrices(rider.matrix,leg.matrix).multiply(shin.matrix).elements;
      for(let i=0;i<p.count;i++){
        lowest=Math.min(lowest,m[1]*p.getX(i)+m[5]*p.getY(i)+m[9]*p.getZ(i)+m[13]);
      }
    }
    rider.position.y+=-scaleRoute.pilotGroundOffset-lowest;
  }
  const fabricPose=suitFabric(rider,arms,legs,palette);
  function setSuitColors(value){
    const next=sanitizeSuitColors(value,defaultSuitColors);
    if(next.body!==suitColors.body){
      bodyDye.set(next.body);
      for(const {attribute,paint,mask,slots} of dyeParts){
        for(let i=0;i<mask.length;i++)if(mask[i]){
          if(next.body===defaultSuitColors.body)attribute.setXYZ(i,paint[i*3],paint[i*3+1],paint[i*3+2]);
          else{
            dyed.copy(bodyDye).multiplyScalar(slots[i]===1?.82:slots[i]===11?.65:1.14);
            attribute.setXYZ(i,dyed.r,dyed.g,dyed.b);
          }
        }
        attribute.needsUpdate=true;
      }
    }
    fabricPose.recolor(next);
    suitColors=next;
  }
  fabricPose.recolor(suitColors);
  flightGear(rider,arms,legs);
  rider.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true}});
  wing.castShadow=true;
  let fabric=wing.geometry.attributes.position;
  const rest=fabric.array.slice(),line=new THREE.BufferGeometry();

  const lines=new THREE.BufferAttribute(new Float32Array(2*8*(world?12:6)),3);
  line.setAttribute("position",lines);
  const yarn=[];
  for(let i=0;i<16;i++){
    const tint=new THREE.Color(i%8>=6?0xf55519:i%8<3?0x124f62:0x273143);
    for(let j=0;j<(world?4:2);j++)yarn.push(...tint.toArray());
  }
  line.setAttribute("color",new THREE.Float32BufferAttribute(yarn,3));
  const rig=new THREE.LineSegments(line,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.78}));
  rig.frustumCulled=false;
  root.add(rig);
  const anchor=new THREE.Vector3(),tip=new THREE.Vector3();
  let gust=0;
  function deform(x,y,z,state){
    const fold=state.canopyCollapse;
    const edge=Math.min(1,Math.abs(x)/5.8);
    const mix=THREE.MathUtils.smoothstep(x,-2.6,2.6);
    const brake=THREE.MathUtils.lerp(state.leftBrake,state.rightBrake,mix);
    const loaded=state.pressure*(1-.8*fold);
    const camber=Math.max(0,z+.16);
    const ripple=Math.sin(state.elapsed*7.4+x*2.1-z*1.4);
    const twist=edge*(gust*ripple+.12*brake);
    return tip.set(x*(1-.62*fold)-Math.sign(x)*twist*.35,y-2*fold-twist*camber-edge*edge*(1-loaded)*1.6
      -brake*camber*.62+Math.sin(state.elapsed*6+2*x)*.09*(1.08-loaded),
      z+state.pitch*(y-4)+fold*Math.sin(x*3)*.31+
      (.022+.1*(1-loaded))*camber*Math.sin(state.elapsed*11+x*5-z*3));
  }
  // Recycle the oldest cloth only after two further releases.
  const castoffs=[],pool=[wing];
  let serial=initialSerial,then=0,frame=0;
  function equipment(state){
    const dt=Math.max(0,state.elapsed-then);then=state.elapsed;
    if(state.serial<serial){
      for(const {mesh} of castoffs)mesh.removeFromParent();
      castoffs.length=0;serial=0;
    }
    if(state.serial>serial){
      const mesh=wing;
      root.parent?.add(mesh);mesh.position.copy(root.position);mesh.rotation.copy(root.rotation);
      // The last loaded riser kicks the loose cloth away from the pilot's track.
      const v=new THREE.Vector3(state.vx+9*Math.cos(state.yaw),state.vy+2,state.vz+9*Math.sin(state.yaw));
      castoffs.push({mesh,time:state.elapsed,v});
      serial=state.serial;
      if(pool.length<3){
        wing=mesh.clone();wing.geometry=mesh.geometry.clone();wing.material=mesh.material.clone();wing.material.onBeforeCompile=mesh.material.onBeforeCompile;pool.push(wing);
      }else{
        wing=pool[serial%3];
        const j=castoffs.findIndex(item=>item.mesh===wing);
        if(j>=0)castoffs.splice(j,1);
      }
      wing.scale.setScalar(1);wing.rotation.set(0,0,0);wing.position.set(0,0,0);
      root.add(wing);fabric=wing.geometry.attributes.position;
    }
    for(let i=castoffs.length-1;i>=0;i--){
      const {mesh,v,time}=castoffs[i],a=state.elapsed-time,p=mesh.position;
      if(a>9||p.y<terrainHeight(p.x,p.z)){mesh.removeFromParent();castoffs.splice(i,1);continue}
      const wind=windAt(p.x,p.y,p.z,state.elapsed),k=1-Math.exp(-dt*1.3);
      v.x+=(wind.x+6-v.x)*k;v.z+=(wind.z-v.z)*k;v.y+=(wind.y-5-v.y)*k;
      p.addScaledVector(v,dt);mesh.rotation.z+=dt*.56;mesh.rotation.y+=dt*.78;
      const cloth=mesh.geometry.attributes.position,f=1-Math.exp(-a*1.65);
      for(let j=0;j<rest.length;j+=3){
        const x=rest[j],wave=Math.sin(x*3+a*6);
        cloth.array[j]=x*(1-.72*f)+.45*f*wave;
        cloth.array[j+1]=rest[j+1]-f*(1.8+.38*Math.abs(x)+.45*wave);
        cloth.array[j+2]=rest[j+2]*(1-.53*f)+f*Math.sin(x+a*3);
      }
      cloth.needsUpdate=true;
      if(a<2&&frame%4===0)mesh.geometry.computeVertexNormals();
    }
  }
  function update(state,buffet=0){
    const blend=frame&&state.elapsed>=then?1-Math.exp(-13*(state.elapsed-then)):1;
    const pose=(obj,x,y,z,order="XYZ")=>{
      const r=obj.rotation;
      r.set(r.x+(x-r.x)*blend,r.y+(y-r.y)*blend,r.z+(z-r.z)*blend,order);
    };
    frame++;equipment(state);
    const free=state.mode==="fall",opening=state.mode==="opening";
    const flying=suitActive(state);
    const deployment=flying?(state.suitOpening??suitDeployment(state.pullBack,free,state.bank)):0;
    const reach=state.inflation??1;
    rig.visible=wing.visible=reach>0;
    wing.material.color.set(state.serial%2?"#b6ffff":"#ffffff");
    root.position.set(state.x,state.y,state.z);
    // The head follows air-relative velocity. Roll about the spine after pitching.
    root.rotation.set(0,-(flying?state.course??state.yaw:state.yaw),flying?0:state.bank,"YXZ");
    // Apply turbulence only to the rendered rig, never the camera or trajectory.
    if(flying&&buffet){
      const t=state.elapsed;
      root.rotateX(buffet*(.013*Math.sin(41*t)+.006*Math.sin(67*t)));
      root.rotateY(buffet*.019*Math.sin(33*t));
      root.rotateZ(buffet*.029*Math.sin(29*t));
    }
    const drift=Math.sin(state.elapsed*5);
    const acro=flying&&state.frameQ&&(state.loop||state.flip||state.twist);
    if(acro){
      root.quaternion.fromArray(state.frameQ);
    }
    const flightAngle=(state.pitch% (Math.PI*2))-Math.PI/2;
    pose(rider,flying?flightAngle:opening?flightAngle*(1-reach):-state.pitch*.53,
      flying?-state.bank-.14*(state.lean||0):-state.sway*.44+.08*(state.rightBrake-state.leftBrake),flying?0:-state.sway);
    if(acro)rider.rotation.x=-Math.PI/2;
    rider.position.x*=1-blend;
    const offset=-.11*state.canopyCollapse-.06*(state.impact||0);
    rider.position.y+=(offset-rider.position.y)*(state.launch<.3?blend:1);
    rider.updateMatrix();
    wing.material.emissiveIntensity=.21+.16*state.pressure;
    for(const [i,leg] of legs.entries()){
      const sign=i?1:-1;
      pose(leg,flying?.05+.045*sign*drift:1.2*reach+.09*sign*drift+.19*state.pitch,sign*.05,sign*(flying?(.14+.37*deployment):.1));
      leg.children[0].rotation.x=flying?.16-.08*sign*state.bank:-.83*reach+.09*sign*drift;
    }
    gust=.024+.085*(1-state.pressure)+.012*Math.min(6,Math.abs(state.wind?.updraft??0));
    const span=THREE.MathUtils.smoothstep(reach,.22,1),height=THREE.MathUtils.smoothstep(reach,0,.63);
    if(wing.visible)for(let i=0;i<rest.length;i+=3){
      deform(rest[i],rest[i+1],rest[i+2],state);
      if(opening){
        tip.x*=.04+.96*span;
        tip.y=.63+height*5.6+(tip.y-6.23)*(.06+.94*span);
        tip.z=.45*(1-span)+tip.z*(.09+.91*span);
      }
      tip.toArray(fabric.array,i);
    }
    fabric.needsUpdate=true;
    if(wing.visible&&(opening||frame%3===0))wing.geometry.computeVertexNormals();
    let n=0;
    for(const [side,arm] of arms.entries()){
      const sign=side?1:-1;
      const brake=side?state.rightBrake:state.leftBrake;
      const sweep=flying?(3.01-1.47*deployment+.21*sign*state.bank*(.4+.6*deployment)+.025*drift):1.03+.91*(1-reach)+.72*brake+.19*state.canopyCollapse;
      pose(arm,flying?.06+.1*sign*state.bank:-.08,.18*sign,-sign*sweep,"ZXY");
      arm.updateMatrix();
      if(!rig.visible)continue;
      for(let k=0;k<8;k++){
        const control=k>=6;
        if(control)anchor.set(-sign*.06,.61,-.16).applyMatrix4(arm.matrix);
        else anchor.set(sign*.242,.977,.065);
        anchor.applyMatrix4(rider.matrix);
        const v=(80+sign*[5,15,25,40,55,75,35,65][k])*24+(control?11:18);
        tip.fromBufferAttribute(fabric,v);
        lines.setXYZ(n++,anchor.x,anchor.y,anchor.z);
        const slack=state.canopyCollapse*.55+(1-reach)*.24;
        const sag=slack*(.85+.15*Math.cos(k+state.elapsed*5));
        if(world)for(let j=0;j<2;j++)lines.setXYZ(n++,(anchor.x+tip.x)/2+sign*sag*.55,
          (anchor.y+tip.y)/2-sag,(anchor.z+tip.z)/2+.18*sag);
        lines.setXYZ(n++,tip.x,tip.y,tip.z);
      }
    }
    if(state.grounded){
      const gait=stridePose(state.phase||0,state.speed||0,state.elapsed);
      gait.legs.forEach(({hip,knee,swing},i)=>{
        const sign=i?1:-1;
        legs[i].rotation.set(hip,0,.07*sign);
        legs[i].children[0].rotation.x=knee;
        arms[i].rotation.set(-1.32*swing+.1,0,-sign*(3.01-.14*Math.abs(swing)),"XYZ");
      });
      rider.rotation.set(gait.lean,gait.yaw,gait.roll);
      rider.position.set(gait.shift,0,0);
      if(!state.water){plantBoots();rider.position.y+=gait.clearance}
    }
    fabricPose.update(state,flying,deployment);
    lines.needsUpdate=true;
  }
  function outfitFrame(stacked){
    rider.updateWorldMatrix(true,true);
    const bounds=new THREE.Box3();
    rider.traverseVisible(mesh=>{
      if(!mesh.isMesh)return;
      mesh.geometry.computeBoundingBox();
      bounds.union(mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld));
    });
    const center=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3());
    const dorsal=new THREE.Vector3(0,0,1).transformDirection(rider.matrixWorld);
    const lateral=new THREE.Vector3(1,0,0).transformDirection(rider.matrixWorld);
    return {center,size,dorsal,lateral,up:new THREE.Vector3(0,1,0).transformDirection(rider.matrixWorld),stacked};
  }
  return {root,arms,update,castoffs,defaultSuitColors,setSuitColors,outfitFrame,wingTipWorld:fabricPose.wingTipWorld,dispose(){
    root.removeFromParent();
    wing.material.map.dispose();
    for(const m of pool){m.removeFromParent();m.geometry.dispose();m.material.dispose()}
    root.traverse(m=>{m.geometry?.dispose();m.material?.dispose()});
    castoffs.length=0;
  }};
}
