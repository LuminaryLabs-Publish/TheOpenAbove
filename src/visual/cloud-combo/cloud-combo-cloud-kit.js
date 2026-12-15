import * as THREE from "three";
export const CLOUD_COMBO_VISUAL_KIT_ID="open-above:visual:cloud-combo-clouds";
// View-facing lobes fade close to the pilot to preserve sight lines inside the cloud.
export function createCloudComboVisualKit(scene,zones=[],sample){
  const lobes=9;
  const clock={value:0},low={value:1};
  const pulses=new Map(),spent=new Set();
  let highlighted=null;
  const geometry=new THREE.PlaneGeometry(1,1);
  const material=new THREE.ShaderMaterial({
    uniforms:{clock,low},transparent:true,depthWrite:false,
    vertexShader:`
      uniform float clock; uniform float low; varying vec2 p;
      varying vec3 tint;
      varying float fade;
      void main(){
        p=uv*2.-1.;
        tint=instanceColor;
        vec4 center=modelViewMatrix*instanceMatrix[3];
        fade=smoothstep(30.,240.,-center.z)*(1.-smoothstep(3200.,6700.,-center.z))*low;
        center.x+=sin(clock*.13+instanceMatrix[3].z*.003)*15.;
        center.y+=cos(clock*.16+instanceMatrix[3].x*.007)*6.;
        center.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader:`
      uniform float clock; uniform float low; varying vec2 p;
      varying float fade;
      varying vec3 tint;
      void main(){
        float mist=1.-smoothstep(.18,1.,length(p)+.045*sin(p.x*13.)*sin(p.y*8.));
        float rim=smoothstep(1.2,1.65,tint.r)*smoothstep(.16,.47,mist)*(1.-smoothstep(.48,.82,mist));
        gl_FragColor=vec4((1.+rim)*tint*mix(vec3(.62,.76,.86),vec3(1.,.98,.91),.6+p.y*.7),(mist*.25+rim*.15)*fade);
        #include <colorspace_fragment>
      }`
  });
  const mesh=new THREE.InstancedMesh(geometry,material,zones.length*lobes);
  const dummy=new THREE.Object3D(),base=[];
  for(const [i,zone] of zones.entries())for(let j=0;j<lobes;j++){
    const a=13*i+j*2.4,r=46+68*Math.abs(Math.sin(a*.76));
    dummy.position.set(zone.x+Math.cos(a)*r*1.25,zone.y+Math.sin(a*3.7)*35,zone.z+Math.sin(a)*r);
    dummy.scale.set(220+120*Math.cos(a),58+r*(.86+.25*Math.sin(i)),1);
    if(zone.mist)dummy.scale.set(350,72,1);
    if(zone.core!=null)base[i*lobes+j]=dummy.position.clone();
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
  function update(time,reduced,mist=false){
    if(sample){
      zones.forEach((zone,i)=>{
        if(!zone.mist&&zone.core==null)return;
        const c=zone.mist?null:sample(zone,time);
        for(let j=0;j<lobes;j++){
          const id=i*lobes+j;
          mesh.getMatrixAt(id,dummy.matrix);
          const a=dummy.matrix.elements;
          if(c){
            a[12]=base[id].x+c.x;a[13]=base[id].y*.5+c.y*.5;a[14]=base[id].z+c.z;
            a[5]=85+c.moisture*130;
          }else a[0]=mist?385:0;
          mesh.setMatrixAt(id,dummy.matrix);
        }
      });
      mesh.instanceMatrix.needsUpdate=true;
    }
    clock.value=time;low.value=reduced?.58:1;
    for(const [id,until] of pulses)if(time>until){pulses.delete(id);paint()}
  }
  mesh.frustumCulled=false;scene.add(mesh);
  return Object.freeze({id:CLOUD_COMBO_VISUAL_KIT_ID,mesh,highlight,visit,reset,update,
    dispose(){scene.remove(mesh);geometry.dispose();material.dispose();}});
}
