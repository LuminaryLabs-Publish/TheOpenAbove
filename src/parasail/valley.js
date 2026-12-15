import * as THREE from "three";
import {createStation,createPylon} from "./station-kit.js";
import {prepareBoxFrustum} from "nexusengine/domains/render/visibility";
import {ridgeField} from "./ridge-field.js";
import {terrainHeight,riverX,riverLevel,plume} from "./parasail-flight-sim.js";

const clamp=x=>Math.min(1,Math.max(0,x));
const hash=(x,z)=>{const r=Math.sin(x*127.1+z*311.7)*43758.5453;return r-Math.floor(r)};
const dx=17800/160,dz=27000/220,span=20*dx,depth=20*dz;
const key=(i,j)=>i+","+j;
const colors=["#244d4c","#527762","#a8b770","#756e72","#e8eee9","#d7b788"].map(c=>new THREE.Color(c));
export const landmarks=[
  {x:-553,z:-1350,name:"Signal House",hint:"Red roof on the western shelf"},
  {x:-990,z:-1560,name:"Sun Pass",hint:"High route between the peaks"},
  {x:riverX(-1700),z:-1700,name:"Glass River",hint:"Follow the eastern meander"},
  {x:-1030,z:-2410,name:"Hanging Vale",hint:"Beyond the saddle"}
];
export function waterAt(x,z){
  return Math.abs(x-riverX(z))<=215?riverLevel(z):-Infinity;
}
function station(scene,ground){
  const wire=[],supports=[],line=[];
  const {x,z}=landmarks[0],base=ground(x,z);
  const house=createStation();
  house.position.set(x,base,z);scene.add(house);
  const angle=Math.atan2(-128,-59);
  house.rotation.y=angle;
  line.push([x+17.5*Math.sin(angle),base+17,z+17.5*Math.cos(angle),0]);
  for(let k=1;k<=7;k++){
    const px=x-128*k,pz=z-59*k,py=ground(px,pz);
    const pylon=createPylon();
    pylon.position.set(px,py,pz);pylon.rotation.y=angle;
    scene.add(pylon);
    line.push([px,py+32,pz,5]);supports.push(pylon);
  }
  const clearance=[];
  for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i];
    for(const side of [-1,1])for(let j=0;j<24;j++)for(const u of [j/24,(j+1)/24]){
      const r=(a[3]*(1-u)+b[3]*u)*side;
      const px=a[0]*(1-u)+b[0]*u+Math.cos(angle)*r;
      const pz=a[2]*(1-u)+b[2]*u-Math.sin(angle)*r;
      const h=a[1]*(1-u)+b[1]*u-(i===1?0:3)*Math.sin(Math.PI*u);
      wire.push(px,h,pz);
      clearance.push(h-ground(px,pz));
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(wire,3));
  scene.add(new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:"#293943"})));
  function limit(px,pz){
    if(px>x+55||px<x-985||pz>z+55||pz<z-500)return -Infinity;
    let y=base+35-Math.max(0,Math.hypot(px-x,pz-z)-38)*2;
    for(let i=1;i<line.length;i++){
      const a=line[i-1],b=line[i],u=clamp((px-a[0])/(b[0]-a[0]));
      const d=Math.hypot(px-a[0]-(b[0]-a[0])*u,pz-a[2]-(b[2]-a[2])*u);
      y=Math.max(y,a[1]+(b[1]-a[1])*u+3-2*Math.max(0,d-13));
    }
    return y;
  }
  return {base,supports:supports.length,minWireHeight:Math.min(...clearance),limit};
}
function stream(scene){
  // A gently descending water plane intersects the valley mesh. Its banks
  // migrate with the channel width, never following uphill ground samples.
  const water=new THREE.BufferGeometry(),v=[],indices=[],tints=[];
  for(let k=0;k<=240;k++){
    const z=7440-k*62;
    for(const side of [-1,0,1]){
      v.push(riverX(z)+side*215,riverLevel(z),z);
      tints.push(...new THREE.Color(side?"#81d8ce":"#3593af").toArray());
    }
    if(k)for(let i=k*3-3;i<k*3-1;i++)indices.push(i,i+1,i+3,i+3,i+1,i+4);
  }
  water.setAttribute("position",new THREE.Float32BufferAttribute(v,3));
  water.setAttribute("color",new THREE.Float32BufferAttribute(tints,3));water.setIndex(indices);
  const surface=new THREE.Mesh(water,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}));
  const glint={value:0};
  surface.material.onBeforeCompile=shader=>{
    shader.uniforms.flow=glint;
    shader.vertexShader="varying vec3 waterPoint;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\n waterPoint=position;");
    shader.fragmentShader="uniform float flow; varying vec3 waterPoint;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      vec2 p=waterPoint.xz;
      float curl=sin(p.x*.058+p.y*.012+flow*.21);
      float ripples=sin(p.y*.72+p.x*.09+flow*1.2+curl*4.);
      float crest=sin(p.y*.21+p.x*.12+flow*.36+curl);
      float dist=length(cameraPosition-waterPoint);
      diffuseColor.rgb*=vec3(.52,.76,.73)*(1.+.11*curl+.04*ripples);
      diffuseColor.rgb+=vec3(.29,.38,.4)*smoothstep(1.54,2.,ripples+crest)*(1.-smoothstep(300.,1800.,dist));
    `);
  };
  surface.frustumCulled=false;scene.add(surface);
  let band=0;
  return (z,time)=>{
    glint.value=time;
    const next=Math.round(z/1240);
    if(next===band)return;
    band=next;
    for(let k=0;k<=240;k++){
      const row=7440+band*1240-k*62;
      for(let j=0;j<3;j++)water.attributes.position.setXYZ(k*3+j,riverX(row)+(j-1)*215,riverLevel(row),row);
    }
    water.attributes.position.needsUpdate=true;
  };
}

export function createMountains(scene){
  const chunks=new Map(),clock={value:0},clip=new THREE.Matrix4();
  let visible=0,ix=null,iz=null;
  const land=new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true});
  land.onBeforeCompile=shader=>{
    shader.uniforms.airTime=clock;
    shader.vertexShader="varying vec3 terrainPoint;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\n terrainPoint=position;");
    shader.fragmentShader="uniform float airTime; varying vec3 terrainPoint;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      vec2 p=terrainPoint.xz;
      float shade=smoothstep(.08,.7,sin(dot(p,vec2(.0018,.0026))+airTime*.024)*cos(p.y*.0032-airTime*.037));
      float bands=sin(dot(terrainPoint,vec3(.011,.097,-.016))+.8*sin(p.y*.034));
      diffuseColor.rgb*=mix(vec3(1.),vec3(.58,.71,.84),shade)*(1.+.075*bands);
      float stone=sin(terrainPoint.y*.73+p.x*.055)*sin(p.y*.23+p.x*.067);
      float strata=sin(dot(terrainPoint,vec3(-.105,.355,.225))+.7*stone);
      float detail=1.-smoothstep(800.,4100.,length(cameraPosition-terrainPoint));
      vec3 cliff=normalize(cross(dFdx(terrainPoint),dFdy(terrainPoint)));
      diffuseColor.rgb*=1.+detail*(.054*stone+.038*strata-(1.-abs(cliff.y))*.28);
    
    `);
  };
  function tile(i,j){
    const west=i*span,south=2400+j*depth;
    const field=ridgeField(20,20,west,south);
    const g=new THREE.BufferGeometry(),p=field.positions,rgb=[],color=new THREE.Color();
    let low=Infinity,high=-Infinity;
    for(let n=0;n<p.length;n+=3){
      const x=Math.fround(p[n]),h=p[n+1],z=Math.fround(p[n+2]),noise=hash(x,z);
      // Derive shared vertex tints in world space, including both chunk borders.
      const slope=Math.hypot(terrainHeight(x+48,z)-terrainHeight(x-48,z),
        terrainHeight(x,z+48)-terrainHeight(x,z-48))/96;
      const alpine=h+110*Math.sin(x*.006+z*.009)+noise*80;
      const patch=.5+.5*Math.sin(x*.005-z*.004)*Math.cos(z*.012);
      color.copy(colors[0]).lerp(colors[1],.28+patch*.68).lerp(colors[2],.32+patch*.34);
      color.lerp(colors[3],clamp((alpine-355)/490+slope*.62))
        .lerp(colors[4],clamp((alpine-890)/290-slope*.24))
        .lerp(colors[5],clamp((riverLevel(z)+58-h)/36)*clamp((200-Math.abs(x-riverX(z)))/86));
      color.multiplyScalar(.78+.3*noise);rgb.push(color.r,color.g,color.b);
      low=Math.min(low,h);high=Math.max(high,h);
    }
    g.setAttribute("position",new THREE.Float32BufferAttribute(p,3));
    g.setAttribute("color",new THREE.Float32BufferAttribute(rgb,3));
    const index=type=>new THREE.Uint16BufferAttribute(field.tiles.flatMap(t=>Array.from(t[type])),1);
    const near=index("indices"),far=index("farIndices");
    g.setIndex(near);g.computeVertexNormals();
    const mesh=new THREE.Mesh(g,land);mesh.frustumCulled=false;scene.add(mesh);
    const entry={field,mesh,near,far,min:[west,low,south-depth],max:[west+span,high,south]};
    chunks.set(key(i,j),entry);
    return entry;
  }
  const get=(x,z)=>chunks.get(key(Math.floor(x/span),Math.ceil((z-2400)/depth)));
  const surface=(x,z)=>get(x,z)?.field.surface(x,z)??terrainHeight(x,z);
  const ground=(x,z)=>Math.max(terrainHeight(x,z),surface(x,z),waterAt(x,z),cable.limit(x,z));
  const pending=[];
  function center(x,z,initial=false){
    const a=Math.floor(x/span),b=Math.ceil((z-2400)/depth);
    if(a===ix&&b===iz)return;
    ix=a;iz=b;
    const keep=new Set();pending.length=0;
    for(let u=-4;u<=4;u++)for(let v=-4;v<=4;v++){
      const id=key(a+u,b+v);keep.add(id);
      if(chunks.has(id))continue;
      if(initial||Math.max(Math.abs(u),Math.abs(v))<2)tile(a+u,b+v);
      else pending.push([a+u,b+v]);
    }
    for(const [id,t] of chunks)if(!keep.has(id)){
      scene.remove(t.mesh);t.mesh.geometry.dispose();chunks.delete(id);
    }
  }
  center(0,180,true);
  const cable=station(scene,surface);
  const water=stream(scene);
  // Interlocked skirts with a sunlit crown, dark undergrowth and buried roots.
  const needles=[],hue=[];
  for(let tier=0;tier<3;tier++){
    const r=1-tier*.21,y=-.33+tier*.24;
    for(let j=0;j<5;j++){
      for(const k of [j+1,j,-1]){
        const a=2*Math.PI*k/5+tier*.47;
        if(k<0)needles.push(0,y+.43,0);
        else needles.push(Math.cos(a)*r,y,Math.sin(a)*r);
        const tone=(k<0?1.45:.5)+tier*.18;
        hue.push(tone,tone,tone);
      }
    }
  }
  const pine=new THREE.BufferGeometry();
  pine.setAttribute('position',new THREE.Float32BufferAttribute(needles,3));
  pine.setAttribute('color',new THREE.Float32BufferAttribute(hue,3));pine.computeVertexNormals();
  const trees=new THREE.InstancedMesh(pine,new THREE.MeshLambertMaterial({vertexColors:true}),7000);
  const trunk=new THREE.Object3D();
  let count=0;
  for(let i=0;i<32000&&count<7000;i++){
    const x=(hash(i,2)-.5)*3850,z=1780-hash(i,4)*8550,h=surface(x,z);
    const grade=Math.abs(surface(x+13,z)-h)/13;
    if(Math.hypot(x+553,z+1350)<42||h>690||h<waterAt(x,z)+4||grade>.68||Math.sin(x*.019)*Math.cos(z*.016)+.35*Math.cos(.049*x+.018*z)<.37)continue;
    const height=10+hash(i,5)*12;
    trunk.position.set(x,h+height*.25,z);trunk.scale.set(height*.26,height,height*.26);trunk.updateMatrix();
    trees.setMatrixAt(count,trunk.matrix);
    trees.setColorAt(count++,new THREE.Color("#285849").multiplyScalar(.62+hash(i,7)*.84));
  }
  trees.count=count;scene.add(trees);
  function update(camera,state,time,lowEffects){
    center(state.x,state.z);
    for(let i=0;i<2&&pending.length;i++)tile(...pending.shift());
    clock.value=time;water(state.z,time);
    camera.updateMatrixWorld();
    const inside=prepareBoxFrustum(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).elements);
    visible=0;
    for(const t of chunks.values()){
      const dx=Math.max(0,t.min[0]-state.x,state.x-t.max[0]),dz=Math.max(0,t.min[2]-state.z,state.z-t.max[2]);
      t.mesh.visible=inside(t)&&dx*dx+dz*dz<8400**2;
      if(!t.mesh.visible)continue;
      visible++;
      t.mesh.geometry.setIndex(dx*dx+dz*dz<(lowEffects?2600:4600)**2?t.near:t.far);
    }
    return inside;
  }
  return {field:{ground,surface},cable,update,get visible(){return visible},get total(){return chunks.size}};
}

export function createThermalBirds(scene){
  const g=new THREE.BufferGeometry(),coords=new THREE.Float32BufferAttribute(new Float32Array(9*12),3);
  g.setAttribute("position",coords);
  const birds=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:"#213444"}));
  birds.frustumCulled=false;scene.add(birds);
  return (f,time,reduced)=>{
    birds.visible=!reduced;if(reduced)return;
    const k=Math.round((120-f.z-f.y*.18)/820);
    for(let i=0;i<9;i++){
      const y=f.y+35+Math.sin(time*.34+i)*30;
      const c=plume(k+Math.floor(i/3),y,f.elapsed),a=time*.21+i*2.44;
      const x=c.x+Math.cos(a)*71,z=c.z+Math.sin(a)*71;
      for(let j=0;j<4;j++){
        const tip=j===0?-1:j===3?1:0;
        coords.setXYZ(i*4+j,x+tip*6*Math.cos(a),y+Math.abs(tip)*1.65,z+tip*6*Math.sin(a));
      }
    }
    coords.needsUpdate=true;
  };
}
