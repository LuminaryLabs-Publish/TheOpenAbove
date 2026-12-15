import {natureGeometry,foliage} from './nature.js';
import {createSettlements} from './settlement.js';
import * as THREE from "three";
import {createStation,createPylon} from "./station-kit.js";
import {prepareBoxFrustum} from "nexusengine/domains/render/visibility";
import {ridgeField} from "./ridge-field.js";
import {windAt,terrainHeight,riverX,riverLevel,plume} from "./parasail-flight-sim.js";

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
// Four terrain probes bake the long-range skyline angle along the sun azimuth.
// Tiles use world coordinates so touching vertices share one light estimate.
function ridgeHorizon(x,h,z){
  let rise=0;
  for(const d of [240,640,1410,2590]){
    rise=Math.max(rise,(terrainHeight(x-.5*d,z-.8660254*d)-h)/d);
  }
  return rise;
}
function stream(scene,grain,lighting){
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
    shader.uniforms.weatherLight=lighting;shader.uniforms.flow=glint;shader.uniforms.grain={value:grain};
    shader.vertexShader="varying vec3 waterPoint;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\n waterPoint=position;");
    shader.fragmentShader="uniform sampler2D grain; uniform vec2 weatherLight; uniform float flow; varying vec3 waterPoint;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      vec2 p=waterPoint.xz;
      float curl=sin(p.x*.058+p.y*.012+flow*.21);
      float current=p.x-775.-124.*sin(p.y*.002+.28)-52.*sin(p.y*.0034);
      vec2 q=vec2(current,p.y+flow*2.);
      float eddy=texture2D(grain,q/5150.).r*2.-1.;
      float ripple=texture2D(grain,(q+eddy*6.)/vec2(2210.,580.)).r*2.-1.;
      float riffle=ripple*.84+sin(p.y*.37+p.x*.11+flow*1.17+curl*4.+eddy)*.16;
      float strand=texture2D(grain,(q+curl*4.)/vec2(940.,10840.)).r*2.-1.;
      float margin=abs(current)+8.*curl+strand*7.+riffle*1.7;
      float shore=smoothstep(55.,107.+7.*sin(p.y*.0028),margin);
      vec3 view=normalize(cameraPosition-waterPoint);
      float fresnel=pow(1.-abs(view.y),3.);
      float sky=smoothstep(-.77,1.04,.12*sin(current*.036+p.y*.016)+.21*strand+.65*riffle+.53*eddy);
      // Ripple normals break up the long reflection of a low sun.
      vec3 up=normalize(vec3(.071*eddy+.049*strand,1.,.105*riffle));
      vec3 ray=normalize(vec3(-.5,weatherLight.x,-.8660254));
      vec3 shallows=mix(vec3(.013,.128,.158),vec3(.072,.32,.28),shore);
      vec3 reflection=mix(vec3(.065,.137,.171),vec3(.41,.65,.81),sky);
      diffuseColor.rgb=mix(shallows,reflection,.13+.78*fresnel);
      diffuseColor.rgb*=.9+.08*strand+.05*riffle;
      float spec=pow(max(0.,dot(view,reflect(-ray,up))),48.)*weatherLight.y;
      diffuseColor.rgb+=vec3(.84,.68,.44)*spec*smoothstep(-.28,.84,riffle);
      float wave=sin(.51*current+.13*q.y+eddy*2.+strand);
      float foam=smoothstep(.58,1.,wave*.55+riffle*.41+strand*.32)*smoothstep(43.,81.,margin);
      diffuseColor.rgb+=vec3(.34,.47,.45)*foam;
      float gravel=smoothstep(83.,109.,margin+9.*eddy+11.*ripple);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.079,.074)*(.91+.68*ripple+.22*eddy),gravel);
      diffuseColor.rgb+=vec3(.23,.32,.315)*gravel*smoothstep(.4,.9,ripple+strand);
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
  const chunks=new Map(),clock={value:0},lighting={value:new THREE.Vector2(.26,1)},clip=new THREE.Matrix4();
  let visible=0,ix=null,iz=null;
  // Project grove shadows into one 2 MiB terrain texture, no extra shadow pass.
  const mask=new Uint8Array(1024*2048);
  const shadeMap=new THREE.DataTexture(mask,1024,2048,THREE.RedFormat);
  shadeMap.magFilter=THREE.LinearFilter;
  shadeMap.minFilter=THREE.LinearMipmapLinearFilter;shadeMap.generateMipmaps=true;
  const grit=Uint8Array.from({length:65536},(_,i)=>hash(i,662)*255);
  const grain=new THREE.DataTexture(grit,256,256,THREE.RedFormat);
  grain.wrapS=grain.wrapT=THREE.RepeatWrapping;
  grain.generateMipmaps=true;grain.magFilter=THREE.LinearFilter;
  grain.minFilter=THREE.LinearMipmapLinearFilter;grain.needsUpdate=true;
  const land=new THREE.MeshLambertMaterial({vertexColors:true});
  land.addEventListener("dispose",()=>{shadeMap.dispose();grain.dispose()});
  land.onBeforeCompile=shader=>{
    shader.uniforms.grove={value:shadeMap};shader.uniforms.grain={value:grain};
    shader.uniforms.airTime=clock;shader.uniforms.weatherLight=lighting;
    shader.vertexShader="attribute float horizonAngle; varying float skyline; varying vec3 terrainPoint,landNormal;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\n terrainPoint=position;landNormal=normal;skyline=horizonAngle;");
    shader.fragmentShader="uniform sampler2D grove,grain; uniform float airTime; uniform vec2 weatherLight; varying float skyline; varying vec3 terrainPoint,landNormal;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      vec2 p=terrainPoint.xz;
      float shade=smoothstep(.08,.7,sin(dot(p,vec2(.0018,.0026))+airTime*.024)*cos(p.y*.0032-airTime*.037));
      vec2 rock=p+terrainPoint.y*vec2(.48,-.76);
      float bands=texture2D(grain,rock/8200.).r*2.-1.;
      diffuseColor.rgb*=mix(vec3(1.),vec3(.58,.71,.84),shade)*(1.+.075*bands);
      float stone=texture2D(grain,rock/1850.).r*2.-1.;
      vec2 st=(p+vec2(2048.,6992.))/vec2(4096.,9024.);
      float trees=texture2D(grove,st).r;
      float scrub=sin(.019*p.x)*cos(.016*p.y)+.35*cos(.049*p.x+.018*p.y)+bands*.36;
      float canopy=smoothstep(.22,.88,scrub+.17*stone)*(1.-smoothstep(450.,790.,terrainPoint.y));
      diffuseColor.rgb*=mix(vec3(1.),vec3(.37,.58,.49),canopy);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.25,.36,.43),trees);
      float strata=texture2D(grain,rock/450.).r*2.-1.;
      float detail=1.-smoothstep(800.,4100.,length(cameraPosition-terrainPoint));
      vec3 cliff=normalize(landNormal);
      float grit=texture2D(grain,(rock+bands*7.)/163.).r*2.-1.;
      float ledge=smoothstep(.2,.76,1.-abs(cliff.y)+.16*bands+.12*stone);
      float bedding=sin(dot(terrainPoint,vec3(.041,.198,-.063))+2.*bands+.81*stone);
      float alpine=smoothstep(280.,740.,terrainPoint.y+bands*91.);
      float debris=max(ledge,alpine*.68);
      diffuseColor.rgb*=1.+detail*(.12*stone+.1*strata+.08*grit-.36*ledge);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.72,.79,.85)*(1.+.18*stone+.14*bedding+.16*strata),debris);
      float seam=smoothstep(.73,.99,bedding)*smoothstep(.04,.43,ledge+.19*stone);
      diffuseColor.rgb*=1.-.29*seam;
      float snow=smoothstep(785.,940.,terrainPoint.y+cliff.z*86.+bands*110.+stone*65.-ledge*268.);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.75,.85,.93)*(1.+.16*stone),snow*.91);
      float grass=texture2D(grain,p/3180.).r;
      diffuseColor.rgb*=mix(vec3(.68,.79,.73),vec3(1.14,1.04,.91),grass);
      float riverline=abs(p.x-775.-124.*sin(p.y*.002+.28)-52.*sin(p.y*.0034));
      float shingle=(1.-smoothstep(119.,168.,riverline+13.*stone+8.*bands))*(1.-smoothstep(-62.,-19.,terrainPoint.y));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.142,.116)*(.82+.45*strata+.31*grit+.24*stone),shingle);
      // Only the directional component is lost behind a ridge. Cool bounce light
      // leaves the ground readable beneath a dark cloud or in the lee of a peak.
      float lee=smoothstep(weatherLight.x-.115,weatherLight.x+.14,skyline+bands*.026)*weatherLight.y;
      diffuseColor.rgb*=mix(vec3(1.),vec3(.39,.57,.81),lee);
    `).replace("#include <fog_fragment>",`
      // Altitude-dependent scattering favours low, shaded gullies.
      float depth=length(cameraPosition-terrainPoint);
      float veil=(1.-smoothstep(90.,650.,terrainPoint.y+bands*34.))*smoothstep(260.,3800.,depth);
      float glow=max(0.,dot(normalize(terrainPoint-cameraPosition),normalize(vec3(-.5,weatherLight.x,-.8660254))));
      gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(vec3(.59,.724,.812),vec3(1.,.866,.667),pow(glow,5.)),veil*.38);
      float trough=(1.-smoothstep(75.,365.,terrainPoint.y+bands*16.+shade*58.))*smoothstep(620.,3100.,depth);
      gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.88,.87,.80),trough*(.055+.105*glow));
      #include <fog_fragment>
    
    `);
  };
  function tile(i,j){
    const west=i*span,south=2400+j*depth;
    const field=i===0?ridgeField(80,40,west,south,true):ridgeField(20,20,west,south);
    const g=new THREE.BufferGeometry(),p=field.positions,rgb=[],normals=[],horizons=[],color=new THREE.Color();
    let low=Infinity,high=-Infinity;
    for(let n=0;n<p.length;n+=3){
      const x=Math.fround(p[n]),h=p[n+1],z=Math.fround(p[n+2]),noise=hash(x,z);
      // Derive shared vertex tints in world space, including both chunk borders.
      const nx=terrainHeight(x-48,z)-terrainHeight(x+48,z),nz=terrainHeight(x,z-48)-terrainHeight(x,z+48);
      const slope=Math.hypot(nx,nz)/96,inv=1/Math.sqrt(nx*nx+nz*nz+9216);
      normals.push(nx*inv,96*inv,nz*inv);
      horizons.push(ridgeHorizon(x,h,z));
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
    g.setAttribute("horizonAngle",new THREE.Float32BufferAttribute(horizons,1));
    const index=type=>new THREE.Uint16BufferAttribute(field.tiles.flatMap(t=>Array.from(t[type])),1);
    const near=index("indices"),far=index("farIndices");
    g.setIndex(near);g.setAttribute("normal",new THREE.Float32BufferAttribute(normals,3));
    const mesh=new THREE.Mesh(g,land);mesh.frustumCulled=false;scene.add(mesh);
    const entry={field,mesh,near,far,min:[west,low,south-depth],max:[west+span,high,south]};
    chunks.set(key(i,j),entry);
    return entry;
  }
  const get=(x,z)=>chunks.get(key(Math.floor(x/span),Math.ceil((z-2400)/depth)));
  const surface=(x,z)=>get(x,z)?.field.surface(x,z)??terrainHeight(x,z);
  const ground=(x,z)=>Math.max(terrainHeight(x,z),surface(x,z),waterAt(x,z),cable.limit(x,z),towns.limit(x,z));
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
  const towns=createSettlements(scene,surface);
  const water=stream(scene,grain,lighting);
  // Scatter low, partly submerged talus fans using the actual contact field.
  const stoneMaterial=new THREE.MeshLambertMaterial({flatShading:true});
  const talus=["granite","slate","schist","erratic"].map((name,i)=>{
    const batch=new THREE.InstancedMesh(natureGeometry(name,i),stoneMaterial,96);
    batch.count=0;scene.add(batch);return batch;
  });
  const rock=new THREE.Object3D(),slate=new THREE.Color("#4c4747"),chalk=new THREE.Color("#b3a897");
  for(let i=0;i<64;i++){
    const center=1470-hash(i,86)*7400,side=i%2?1:-1;
    for(let j=0;j<6;j++){
      const k=i*6+j,z=center+hash(k,31)*87;
      const x=riverX(z)+side*(83+hash(k,29)*48);
      const scale=2+hash(k,38)*6;
      const bed=surface(x,z);
      if(bed+scale*.27<riverLevel(z)||towns.contains(x,z))continue;
      const stones=talus[k%4];
      rock.position.set(x,bed-scale*.06,z);
      rock.scale.set(scale*.9,scale*.48,scale*1.26);rock.rotation.set(.15,hash(k,23)*6,.21);
      rock.updateMatrix();stones.setMatrixAt(stones.count,rock.matrix);
      stones.setColorAt(stones.count,slate.clone().lerp(chalk,hash(k,41)**2));stones.count++;
    }
  }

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
  // At long range a five-sided crown preserves each tree’s height, tint
  // and footprint. Reuse the same instance buffers as the three-tier mesh.
  const distantPine=new THREE.BufferGeometry();
  const conical=needles.slice(0,45);
  for(let i=7;i<conical.length;i+=9)conical[i]=.58;
  distantPine.setAttribute('position',new THREE.Float32BufferAttribute(conical,3));
  distantPine.setAttribute('color',new THREE.Float32BufferAttribute(hue.slice(0,45),3));
  distantPine.computeVertexNormals();
  const {material:pineMaterial,wind}=foliage(clock);
  const crowns=["spruce","silverFir","mountainPine","hemlock","dwarfFir"].map((name,i)=>natureGeometry(name,i,true));
  const groves=Array.from({length:27},(_,i)=>{
    const trees=new THREE.InstancedMesh(distantPine,pineMaterial,700);
    trees.count=0;trees.name="Grove "+i;scene.add(trees);return trees;
  });
  const cedar=new THREE.Color("#16443c"),fir=new THREE.Color("#547d51"),larch=new THREE.Color("#cf9434");
  // Bucket crowns once so close flight can pass between individual trees.
  const crownsAt=new Map();
  const cell=(a,b)=>a*4096+b;
  function flightGround(x,z){
    let floor=ground(x,z);
    if(Math.abs(x)>1960||z>1820||z< -6810)return floor;
    const nearby=crownsAt.get(cell(Math.floor(x/32),Math.floor(z/32)));
    if(nearby)for(const tree of nearby){
      const d=Math.hypot(tree.x-x,tree.z-z);
      if(d<tree.range)floor=Math.max(floor,tree.y-Math.max(0,d-3)*tree.slope);
    }
    return floor;
  }
  const trunk=new THREE.Object3D();
  let count=0;
  for(let i=0;i<32000&&count<7000;i++){
    const x=(hash(i,2)-.5)*3850,z=1780-hash(i,4)*8550,h=surface(x,z);
    const grade=Math.hypot(surface(x+13,z)-h,surface(x,z+13)-h)/13;
    if(towns.contains(x,z)||Math.hypot(x+553,z+1350)<42||h>610+95*Math.sin(.007*x+.009*z)||h<waterAt(x,z)+4||grade>.68||Math.sin(x*.019)*Math.cos(z*.016)+.35*Math.cos(.049*x+.018*z)<.23+.22*hash(i,54))continue;
    const height=7+hash(i,5)*17;
    const breadth=height*(.18+.19*hash(i,17));
    trunk.rotation.set(.065*(hash(i,13)-.5),hash(i,16)*6.28,.13*(hash(i,6)-.5));
    trunk.position.set(x,h+height*.25,z);trunk.scale.set(breadth,height,breadth*.91);trunk.updateMatrix();
    const trees=groves[3*Math.floor((1780-z)/950)+Math.floor((x+1925)*3/3850)];
    if(trees.count>=700)continue;
    const tree={x,z,y:h+.9*height,range:breadth*1.5+3,slope:.6*height/breadth};
    for(let a=Math.floor((x-tree.range)/32);a<=Math.floor((x+tree.range)/32);a++){
      for(let b=Math.floor((z-tree.range)/32);b<=Math.floor((z+tree.range)/32);b++){
        const k=cell(a,b);
        if(!crownsAt.has(k))crownsAt.set(k,[]);
        crownsAt.get(k).push(tree);
      }
    }
    trees.setMatrixAt(trees.count,trunk.matrix);
    trees.setColorAt(trees.count++,(hash(i,8)>.94+.16*Math.cos(x*.012+z*.008)?larch:hash(i,91)>.57?fir:cedar).clone().multiplyScalar(.76+hash(i,7)*.99));count++;
    const u=(x+2048)/4,v=(z+6992)*2048/9024;
    for(let j=-2;j<8;j++)for(let k=-2;k<9;k++){
      const along=(k*.8+j*.6)/height,across=(k*.6-j*.8)/height;
      const weight=1-((along-.14)**2*19+across*across*120);
      const idx=(Math.floor(v)+j)*1024+Math.floor(u)+k;
      if(weight>0)mask[idx]=Math.max(mask[idx],weight*245);
    }
  }
  shadeMap.needsUpdate=true;
  function update(camera,state,time,lowEffects,solarSlope=.26,clear=1){
    lighting.value.set(solarSlope,clear);
    towns.update(camera,state.elapsed??time);
    // Vegetation follows surface wind, even when the pilot enters upper air.
    const surfaceFlow=windAt(state.x,terrainHeight(state.x,state.z)+12,state.z,time);
    wind.value.set(surfaceFlow.x,surfaceFlow.z);
    for(const batch of talus)batch.visible=!lowEffects;
    for(let i=0;i<groves.length;i++){
      const distance=Math.hypot(state.z-(1305-Math.floor(i/3)*950),state.x-(i%3-1)*3850/3), grove=groves[i];
      grove.visible=distance<(lowEffects?2300:4500);
      const transition=lowEffects?1400:2250;
      if(distance>transition+120)grove.geometry=distantPine;
      if(distance<transition-120)grove.geometry=pine;
      if(!lowEffects&&distance<1050)grove.geometry=crowns[i%5];
    }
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
  return {field:{ground,surface,flightGround},cable,update,get visible(){return visible},get total(){return chunks.size}};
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
