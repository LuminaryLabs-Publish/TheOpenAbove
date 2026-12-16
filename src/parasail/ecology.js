import * as T from "three";
import {shape} from "./station-kit.js";
import kit from "./settlement.json" with {type:"json"};
import {objectAt,station,towers,spans} from "./habitat.js";
import {natureGeometry,foliage} from "./nature.js";
import {plume} from "./parasail-flight-sim.js";
import {district,regions,clamp} from "./wilderness.js";

// Reuse the baked alpine meshes at their physical dimensions, independent of terrain LOD.
export function ecology(scene){
 const landmarks=new T.Group();
 const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.54,metalness:.21});
 for(const o of [station,...towers]){
  const mesh=new T.Mesh(shape(o.kind),metal);
  mesh.position.set(o.x,o.y,o.z);
  if(o!==station)mesh.rotation.y=Math.atan2(-128,-59);
  mesh.castShadow=mesh.receiveShadow=true;landmarks.add(mesh);
 }
 const cable=new T.BufferGeometry().setFromPoints(spans.flat().map(p=>new T.Vector3(p.x,p.y,p.z)));
 landmarks.add(new T.LineSegments(cable,new T.LineBasicMaterial({color:0x492e21})));
 scene.add(landmarks);
 const clock={value:0},leaves=foliage(clock),models=new Map(),chunks=new Map();
 const stone=new T.MeshLambertMaterial(),buildings=new T.MeshStandardMaterial({vertexColors:true,roughness:.79});
 const matrix=new T.Matrix4(),color=new T.Color();
 function build(i,j){
  const groups=new Map(),node=new T.Group();
  for(let x=i*8;x<i*8+8;x++)for(let z=j*8;z<j*8+8;z++){
   const o=objectAt(x,z);if(!o)continue;
   if(!groups.has(o.name))groups.set(o.name,[]);
   groups.get(o.name).push(o);
  }
  for(const [name,list] of groups){
   const tree=list[0].kind==="tree",home=list[0].kind==="house";
   if(!models.has(name)){
    const g=home?shape(name,kit).clone():natureGeometry(name,0,tree);
    g.computeBoundingBox();const box=g.boundingBox,size=box.getSize(new T.Vector3());
    g.translate(-(box.max.x+box.min.x)/2,home?0:-box.min.y,-(box.max.z+box.min.z)/2);
    g.scale(2/size.x,1/(home?box.max.y:size.y),2/size.z);
    models.set(name,g);
   }
   const batch=new T.InstancedMesh(models.get(name),home?buildings:tree?leaves.material:stone,list.length);
   list.forEach(({x,y,z,w,h,color:tint},k)=>{
    const buried=home?0:tree?.11:.32;
    matrix.makeScale(w,h*(1+buried),w).setPosition(x,y-h*buried,z);
    batch.setMatrixAt(k,matrix);
    color.setHex(tint);
    if(tree)color.offsetHSL(.022*Math.cos(x/44+z/57),.09*Math.sin(z),.048*Math.sin(x*.07+z*.032)+.024);
    batch.setColorAt(k,color.multiplyScalar(.91+.09*Math.sin(x+z)));
   });
   batch.castShadow=batch.receiveShadow=true;node.add(batch);
  }
  scene.add(node);return node;
 }
 let previous="";
 return s=>{
  landmarks.visible=Math.hypot(s.x-station.x,s.z-station.z)<5800;
  clock.value=s.elapsed;leaves.wind.value.set(s.wind.x,s.wind.z);
  const i=Math.floor(s.x/128),j=Math.floor(s.z/128),key=i+":"+j;
  if(key===previous)return;previous=key;
  const alive=new Set();
  for(let a=i-5;a<=i+5;a++)for(let b=j-5;b<=j+5;b++){
   const id=a+":"+b;alive.add(id);if(!chunks.has(id))chunks.set(id,build(a,b));
  }
  for(const [id,node] of chunks)if(!alive.has(id)){
   node.removeFromParent();node.children.forEach(m=>m.dispose());chunks.delete(id);
  }
 };
}
export function weather(scene){
 const geo=new T.BufferGeometry(),pos=new T.Float32BufferAttribute(new Float32Array(12*12),3);
 geo.setAttribute("position",pos);
 const flock=new T.LineSegments(geo,new T.LineBasicMaterial({color:0x203341}));flock.frustumCulled=false;scene.add(flock);
 const drops=new T.BufferGeometry(),rain=new T.Float32BufferAttribute(new Float32Array(420*6),3);
 drops.setAttribute("position",rain);
 const lines=new T.LineSegments(drops,new T.LineBasicMaterial({color:0xc5eaff,transparent:true,depthWrite:false}));
 lines.frustumCulled=false;scene.add(lines);
 const wet=[.17,.15,.43,0,.45,.05,.54,0,.9,.17,.06,.18,0,.61,.9,.18,.43,.02,.24,1];
 return (s,reduced,mode)=>{
  const t=s.elapsed,[a,b,f]=district(s.x,s.z);
  const front=.5+.5*Math.sin(t*.055+s.z*.0007+s.x*.0002);
  const intensity=mode===2?1:mode===1?0:(wet[a]*(1-f)+wet[b]*f)*(.44+front*.56);
  lines.visible=!reduced&&intensity>.22&&s.y<regions[a][3]&&s.y<3200;
  if(lines.visible){
   lines.material.opacity=.29*intensity;
   lines.material.color.setHex(a===14?0xbbe0d4:a===19?0xb4c8e1:0xc5eaff);
   const wrap=v=>v-36*Math.floor(v/36)-18;
   for(let i=0;i<420;i++){
    const x=s.x+wrap(i*51.72+t*s.wind.x-s.x),y=s.y+wrap(i*10.62-t*31-s.y),z=s.z+wrap(i*i*.69+t*s.wind.z-s.z);
    rain.setXYZ(i*2,x,y,z);rain.setXYZ(i*2+1,x+.018*s.wind.x,y-.56,z+.018*s.wind.z);
   }
   rain.needsUpdate=true;
  }
  flock.visible=!reduced&&s.y<2600;
  if(flock.visible){
   const k=Math.round((120-s.z-s.y*.18)/820);
   for(let i=0;i<12;i++){
    const y=s.y+26+Math.sin(t*.34+i)*28,c=plume(k+Math.floor(i/4)-1,y,t),angle=t*.24+i*2.44;
    for(let j=0;j<4;j++){
     const wing=j===0?-1:j===3?1:0;
     pos.setXYZ(i*4+j,c.x+(78+wing*3)*Math.cos(angle),y+Math.abs(wing)*(.6+Math.sin(t*5+i)*.52),c.z+(78+wing*3)*Math.sin(angle));
    }
   }
   pos.needsUpdate=true;
  }
  return clamp(intensity);
 };
}
