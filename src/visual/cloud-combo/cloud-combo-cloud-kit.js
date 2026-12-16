import {windAt} from "../../parasail/parasail-flight-sim.js";
import * as THREE from "three";
export const CLOUD_COMBO_VISUAL_KIT_ID="open-above:visual:cloud-combo-clouds";
// View-facing lobes fade close to the pilot to preserve sight lines inside the cloud.
export function createCloudComboVisualKit(scene,zones=[],sample,atmosphere=windAt){
  const lobes=9;
  const clock={value:0},low={value:1};
  const pulses=new Map(),spent=new Set();
  let highlighted=null;
  const geometry=new THREE.PlaneGeometry(1,1);
  const opacity=new THREE.InstancedBufferAttribute(new Float32Array(zones.length*lobes).fill(1),1);
  geometry.setAttribute("density",opacity);
  const material=new THREE.ShaderMaterial({
    uniforms:{clock,low},transparent:true,depthWrite:false,
    vertexShader:`
      uniform float clock; uniform float low; varying vec2 p;
      attribute float density; varying vec3 tint;
      varying float fade;
      void main(){
        p=uv*2.-1.;
        tint=instanceColor;
        vec4 center=modelViewMatrix*instanceMatrix[3];
        fade=smoothstep(30.,240.,-center.z)*(1.-smoothstep(3200.,6700.,-center.z))*low*density;

        // Fully faded lobes can still cover the viewport at the near plane.
        if(fade==0.){gl_Position=vec4(2.,2.,2.,1.);return;}
        center.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader:`
      uniform float clock; uniform float low; varying vec2 p;
      varying float fade;
      varying vec3 tint;
      void main(){
        vec2 q=p+vec2(clock*.013,0.);
        float curl=sin(q.x*9.+sin(q.y*7.))*cos(q.y*11.+q.x*3.);
        float detail=sin(q.x*24.+curl)*sin(q.y*21.-curl);
        float d=length(p)+.087*curl+.035*detail;
        float mist=(1.-smoothstep(.16,1.,d))*(1.-smoothstep(.88,1.,length(p)));
        float light=clamp(.54+.56*p.y-.23*p.x+.14*curl+.06*detail,0.,1.);
        vec3 shade=mix(vec3(.45,.59,.78),vec3(1.13,1.08,.98),light);
        shade+=.19*smoothstep(.46,.81,d)*max(0.,p.y-p.x);
        float rim=smoothstep(1.2,1.65,tint.r)*smoothstep(.16,.47,mist)*(1.-smoothstep(.48,.82,mist));
        gl_FragColor=vec4((1.+rim)*tint*shade,(mist*.25+rim*.15)*fade);
        #include <colorspace_fragment>
      }`
  });
  const mesh=new THREE.InstancedMesh(geometry,material,zones.length*lobes);
  const dummy=new THREE.Object3D(),base=[];
  for(const [i,zone] of zones.entries())for(let j=0;j<lobes;j++){
    const a=13*i+j*2.4,r=46+68*Math.abs(Math.sin(a*.76));
    dummy.position.set(zone.x+Math.cos(a)*r*1.25,zone.y+Math.sin(a*3.7)*35,zone.z+Math.sin(a)*r);
    dummy.scale.set(220+120*Math.cos(a),58+r*(.86+.25*Math.sin(i)),1);
    if(zone.profile===0)dummy.scale.set(490+r,62+r*.23,1);
    if(zone.profile===1)dummy.scale.multiplyScalar(1.6);
    if(zone.profile===2){dummy.scale.set(300+r,182+r,1);dummy.position.y+=95*Math.sin(a);}
    if(zone.mist)dummy.scale.set(350,72,1);
    if(sample)base[i*lobes+j]=dummy.position.clone();
    dummy.updateMatrix();
    mesh.setMatrixAt(i*lobes+j,dummy.matrix);
    mesh.setColorAt(i*lobes+j,new THREE.Color("#fcfeff"));
  }
  const tint=new THREE.Color();
  function paint(){
    zones.forEach(({id},i)=>{
      tint.set(pulses.has(id)?"#ffdd8a":spent.has(id)?"#a8c1d4":id&&id===highlighted?"#ffb665":"#fffcf0");
      if(pulses.has(id))tint.multiplyScalar(1.95);
      for(let j=0;j<lobes;j++)mesh.setColorAt(i*lobes+j,tint);
    });
    mesh.instanceColor.needsUpdate=true;
  }
  function highlight(id){highlighted=id;paint()}
  function visit(id,t){spent.add(id);pulses.set(id,t+1.1);paint()}
  function reset(){spent.clear();pulses.clear();highlighted=null;paint()}
  const drift=zones.map(()=>({x:0,z:0}));
  let previous=0;
  function update(time,reduced,mist=false){
    if(sample){
      zones.forEach((zone,i)=>{
        // Ambient puffs respawn while transparent. Thermal caps stay over
        // their sampled source and scoring clouds never enter this branch.
        const ambient=!zone.mist&&zone.core==null;
        const c=ambient||zone.mist?null:sample(zone,time);
        const offset=drift[i],phase=(time+i*37)%120;
        let alpha=1;
        if(ambient){
          const dt=time-previous;
          if(dt<0||phase<dt)offset.x=offset.z=0;
          if(dt>0){
            const w=atmosphere(zone.x+offset.x,zone.y,zone.z+offset.z,time);
            offset.x+=w.x*Math.min(dt,phase);
            offset.z+=w.z*Math.min(dt,phase);
          }
          alpha=THREE.MathUtils.smoothstep(Math.min(phase,120-phase),0,9);
        }
        for(let j=0;j<lobes;j++){
          const id=i*lobes+j;
          mesh.getMatrixAt(id,dummy.matrix);
          const a=dummy.matrix.elements;
          if(ambient&&zone.wrap){base[id].x+=zone.dx;base[id].z+=zone.dz;}
          if(ambient){
            a[12]=base[id].x+offset.x;a[14]=base[id].z+offset.z;
            opacity.setX(id,alpha);
          }else if(c){
            a[12]=base[id].x+c.x;a[13]=base[id].y*.5+c.y*.5;a[14]=base[id].z+c.z;
            a[5]=85+c.moisture*130;
          }else a[0]=mist?385:0;
          mesh.setMatrixAt(id,dummy.matrix);
        }
      });
      previous=time;opacity.needsUpdate=true;mesh.instanceMatrix.needsUpdate=true;
    }
    clock.value=time;low.value=reduced?.58:1;
    for(const [id,until] of pulses)if(time>until){pulses.delete(id);paint()}
  }
  mesh.frustumCulled=false;scene.add(mesh);
  return Object.freeze({id:CLOUD_COMBO_VISUAL_KIT_ID,mesh,highlight,visit,reset,update,
    dispose(){scene.remove(mesh);geometry.dispose();material.dispose();}});
}
