import {flightGear} from "./gear.js";
import {suitFabric} from "./suit-fabric.js";
import {suitActive} from "./wingsuit.js";
import kit from "./flight-kit.json" with {type:"json"};
import art from "./pilot.json" with {type:"json"};
import {windAt,terrainHeight} from "./parasail-flight-sim.js";
import * as THREE from "three";
import {airfoil} from "./airfoil.js";

export function createCanopyRider(seed=Number(new URLSearchParams(globalThis.location?.search).get("kit")),wingId,initialSerial=0){
  const id=Number.isSafeInteger(seed)?Math.abs(seed):0;
  const pilot=kit.pilots[Math.floor(id/5)%8],fit=pilot.fit[id%5]*.001;
  const palette=art.palette.map(hex=>new THREE.Color("#"+hex));
  palette[3].set(["#ff7720","#12b4bb","#fc4249","#8680fe","#22b980","#f58d10","#427edb","#d84886"][Math.floor(id/5)%8]);
  palette[4].set(["#ffbd39","#fff1c3","#f6d342","#68e6fa","#ff9360"][id%5]);
  palette[11].set(["#094661","#7d2338","#14558b","#463079","#126059"][id%5]);
  palette[5].set(["#fff3de","#ffae45","#d4ebff","#66dfdd","#ff7866"][id%5]);
  palette[1].set(["#2a3c54","#602d42","#254e75","#403969","#244a40"][id%5]);
  for(const [i,hex] of Object.entries({1:0x202832,2:0x912e19,3:0x263344,4:0x526470,5:0xff7529,11:0x111d29}))palette[i].setHex(hex);
  const root=new THREE.Group(),rider=new THREE.Group();
  root.add(rider);rider.scale.setScalar(1.2);
  const shell=new THREE.MeshPhongMaterial({vertexColors:true,specular:0x536078,shininess:21});
  // Charge is visible on five light pipes cast into the reserve casing.
  const charge={value:1};
  shell.onBeforeCompile=shader=>{
    shader.uniforms.charge=charge;
    shader.vertexShader="varying float battery;\n"+shader.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      battery=position.z>.398 && color.g>.85 && color.r<.6 ? position.y : 0.;
    `);
    shader.fragmentShader="uniform float charge; varying float battery;\n"+shader.fragmentShader.replace("#include <opaque_fragment>",`
      float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
      outgoingLight+=edge*vec3(.075,.142,.2);
      if(battery>.3)outgoingLight=mix(vec3(.012,.034,.044),vec3(.14,1.9,2.6),step(battery,.33+.27*charge));
      #include <opaque_fragment>
    `);
  };
  function part(name){
    const {vertices,faces,colors,origin}=art.parts[name];
    const geometry=new THREE.BufferGeometry();
    const extra=name==="Pilot"?pilot.mesh:null;
    const xyz=vertices.map(x=>x*.0001),paint=colors.flatMap(i=>palette[i].toArray());
    const indices=faces.slice();
    if(extra){
      indices.push(...extra.f.map(i=>i+xyz.length/3));
      xyz.push(...extra.v.map(x=>x*.001));
      paint.push(...extra.c.flatMap(i=>palette[i].toArray()));
    }
    geometry.setAttribute("position",new THREE.Float32BufferAttribute(xyz,3));
    geometry.setAttribute("color",new THREE.Float32BufferAttribute(paint,3));
    geometry.setIndex(indices);geometry.computeVertexNormals();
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
  const fabricPose=suitFabric(rider,arms,legs,palette);
  const jets=[-1,1].map(sign=>{
    const nozzle=new THREE.Mesh(new THREE.ConeGeometry(.085,1,10,12).translate(0,.5,0),
      new THREE.MeshBasicMaterial({color:0x74edff,transparent:true,opacity:.92,blending:THREE.AdditiveBlending,depthWrite:false}));
    nozzle.material.onBeforeCompile=shader=>{
      shader.vertexShader="varying float lengthwise;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\n lengthwise=position.y; transformed.xz*=1.+.14*sin(position.y*28.);");
      shader.fragmentShader="varying float lengthwise;\n"+shader.fragmentShader.replace("#include <opaque_fragment>",`
        outgoingLight=mix(vec3(1.1,2.,2.2),vec3(.01,.52,1.2),smoothstep(.03,.36,lengthwise));
        diffuseColor.a*=1.-smoothstep(.19,.97,lengthwise);
        #include <opaque_fragment>
      `);
    };
    nozzle.rotation.x=Math.PI;
    nozzle.position.set(sign*.237,.212,.294);
    rider.add(nozzle);return nozzle;
  });
  const gear=flightGear(rider,arms,legs);
  const foils=[-1,1].map(sign=>{
    const pivot=new THREE.Group();pivot.position.set(.17*sign,.61,.36);rider.add(pivot);
    const profile=new THREE.Shape();
    profile.moveTo(0,0);profile.lineTo(.81,-.31);profile.lineTo(.86,-.46);
    profile.lineTo(.28,-.4);profile.lineTo(0,-.3);profile.closePath();
    const panel=new THREE.Mesh(new THREE.ExtrudeGeometry(profile,{depth:.035,bevelSize:.012,bevelThickness:.01,bevelSegments:2}),
      new THREE.MeshStandardMaterial({color:0x293644,metalness:.64,roughness:.32}));
    pivot.add(panel);pivot.scale.x=sign;
    for(const [x,y,width,color] of [[.68,-.34,.043,0xff621a],[.77,-.38,.018,0x77faff]]){
      const stripe=new THREE.Mesh(new THREE.BoxGeometry(width,.14,.064),new THREE.MeshBasicMaterial({color}));
      stripe.position.set(x,y,.02);panel.add(stripe);
    }
    return pivot;
  });
  let fabric=wing.geometry.attributes.position;
  const rest=fabric.array.slice(),line=new THREE.BufferGeometry();

  const lines=new THREE.BufferAttribute(new Float32Array(2*8*6),3);
  line.setAttribute("position",lines);
  const yarn=[];
  for(let i=0;i<16;i++){
    const tint=new THREE.Color(i%8>=6?0xf55519:i%8<3?0x124f62:0x273143);
    yarn.push(...tint.toArray(),...tint.toArray());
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
  function update(state){
    const blend=frame&&state.elapsed>=then?1-Math.exp(-13*(state.elapsed-then)):1;
    const pose=(obj,x,y,z,order="XYZ")=>{
      const r=obj.rotation;
      r.set(r.x+(x-r.x)*blend,r.y+(y-r.y)*blend,r.z+(z-r.z)*blend,order);
    };
    frame++;equipment(state);charge.value=state.energy??1;
    const free=state.mode==="fall",powered=state.mode==="jet",opening=state.mode==="opening";
    const flying=suitActive(state);
    const reach=state.inflation??1;
    rig.visible=wing.visible=reach>0;
    gear(state,jets);
    wing.material.color.set(state.serial%2?"#b6ffff":"#ffffff");
    root.position.set(state.x,state.y,state.z);
    root.rotation.set(0,-state.yaw,state.bank,"YXZ");
    const drift=Math.sin(state.elapsed*5);
    pose(rider,flying?state.pitch-Math.PI/2:free?-1.16+.16*state.pitch+.05*drift:powered?state.pitch:opening?-.88*(1-reach):-state.pitch*.53,-state.sway*.44+.08*(state.rightBrake-state.leftBrake),flying?0:-state.sway);
    rider.position.y=-.11*state.canopyCollapse-.06*(state.impact||0);
    rider.updateMatrix();
    wing.material.emissiveIntensity=.21+.16*state.pressure;
    for(const [i,leg] of legs.entries()){
      const sign=i?1:-1;
      pose(leg,flying?.05+.045*sign*drift:(free?-.09:powered?.08:1.2*reach)+.09*sign*drift+.19*state.pitch,sign*.05,sign*(flying?(free?.14:.41):free?.34:powered?.19:.1));
      leg.children[0].rotation.x=flying?.16-.08*sign*state.bank:(free?-.65:powered?-.18:-.83*reach)+.09*sign*drift;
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
      const sweep=flying?(free?2.9:1.83+.14*sign*state.bank+.035*drift):free?1.68+.08*drift:powered?2.54:1.03+.91*(1-reach)+.72*brake;
      pose(arm,flying?.06+.1*sign*state.bank:free?.22:powered?.21:-.08,.18*sign,-sign*sweep,"ZXY");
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
        lines.setXYZ(n++,tip.x,tip.y,tip.z);
      }
    }
    const stride=Math.sin(state.phase||0),run=Math.min(1,Math.abs(state.speed||0)/7);
    foils.forEach((foil,i)=>{
      const sign=i?1:-1;
      const spread=flying&&!free?1:powered?.46:0;
      foil.rotation.z+=(-sign*(1-spread)*1.12-foil.rotation.z)*blend;
      foil.rotation.x=.18*state.bank*sign+.12*Math.sin(state.elapsed*3)*state.sway;
      foil.scale.x=sign*(.56+.44*spread);
      if(!state.grounded)return;
      const swing=sign*stride*run;
      legs[i].rotation.set(swing*.76+.12*run,0,.07*sign);
      legs[i].children[0].rotation.x=-Math.max(0,sign*Math.cos(state.phase))*.94*run;
      arms[i].rotation.set(-swing*.75+.18*run,0,-sign*(3.01-.13*run),"XYZ");
    });
    if(state.grounded){
      rider.rotation.set(-.22*run+.013*Math.sin(state.elapsed*2),.13*stride*run,.026*run*stride);
      rider.position.y=.058*run*Math.cos(state.phase*2);
    }
    fabricPose(state,flying);
    lines.needsUpdate=true;
  }
  return {root,arms,update,castoffs,dispose(){
    root.removeFromParent();
    wing.material.map.dispose();
    for(const m of pool){m.removeFromParent();m.geometry.dispose();m.material.dispose()}
    root.traverse(m=>{m.geometry?.dispose();m.material?.dispose()});
    castoffs.length=0;
  }};
}
