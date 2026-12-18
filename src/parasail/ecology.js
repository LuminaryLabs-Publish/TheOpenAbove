import {plateauView} from "./plateau-view.js";
import * as T from "three";
import {treeGeometry} from "./grove.js";
import {townView} from "./town-view.js";
import {nearest,township} from "./districts.js";
import {ground,mesas} from "./wilderness.js";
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
 const town=townView(scene),plateaus=plateauView(scene);
 const focus=mesas(2304,-5400);
 const inStand=(x,z)=>focus?.referenceRoute&&Math.abs(x-focus.x)<950&&Math.abs(z-focus.z)<1470;
 const crownSeed=(o,lod)=>lod<2||lod===2&&o.referenceRoute?o.seed%3:0;
 function build(i,j,lod,groups=new Map()){

  const add=o=>{
   if(!o||lod>=3&&(o.kind!=="tree"||o.fallen))return;
   const key=o.fallen?"log":o.kind==="tree"?"tree"+o.family+":"+lod+":"+crownSeed(o,lod)+":"+Number(!!o.referenceRoute):o.name;
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(o);
  };
  const stride=lod>=5?8:lod>=4?4:lod===3?2:1;
  const reference=inStand(i*128+64,j*128+64);
  for(let x=i*8;x<i*8+8;x+=stride)for(let z=j*8;z<j*8+8;z+=stride){
   if(!reference||lod<3){add(objectAt(x,z));continue}
   // Keep one real, dominant crown per subcell. Never mint render-only trees.
   const first=objectAt(x,z),mid=stride/2,other=objectAt(x+mid,z+mid);
   const tree=o=>o?.kind==="tree"&&!o.fallen;
   add(tree(other)&&(!tree(first)||other.h>first.h*1.2)?other:first);
  }
  const p=nearest(j*128);
  if(Math.abs(j*128-p.z)<560)for(const o of township(p.z,ground).trees){
   if(Math.floor(o.x/128)===i&&Math.floor(o.z/128)===j)add(o);
  }
  if(lod>=3)return;
  return pack(groups,lod);
 }
 function pack(groups,lod){
  const node=new T.Group();
  const anchor=groups.values().next().value?.[0];
  if(anchor)node.position.set(Math.floor(anchor.x/512)*512,0,Math.floor(anchor.z/512)*512);
  for(const [name,list] of groups){
   const o=list[0],tree=o.kind==="tree"&&!o.fallen,home=list[0].kind==="house";
   if(tree&&!models.has(name))models.set(name,treeGeometry(o.family,lod,crownSeed(o,lod),!!o.referenceRoute));
   if(o.fallen&&!models.has(name))models.set(name,new T.CylinderGeometry(.65,.65,2,7).rotateZ(1.5708).translate(0,.65,0));
   if(!models.has(name)){
    const g=home?shape(name,kit).clone():natureGeometry(name,0,tree);
    g.computeBoundingBox();const box=g.boundingBox,size=box.getSize(new T.Vector3());
    g.translate(-(box.max.x+box.min.x)/2,home?0:-box.min.y,-(box.max.z+box.min.z)/2);
    g.scale(2/size.x,1/(home?box.max.y:size.y),2/size.z);
    models.set(name,g);
   }
   const batch=new T.InstancedMesh(models.get(name),home?buildings:tree?leaves.material:stone,list.length);
   list.forEach(({x,y,z,w,h,yaw,color:tint},k)=>{
    const buried=home||tree||o.fallen?0:.32;
    if(tree)matrix.makeRotationY(yaw??x+z).scale(new T.Vector3(w,h,w));
    else matrix.makeScale(w,o.fallen?1:h*(1+buried),o.fallen?1:w);
    matrix.setPosition(x-node.position.x,y-h*buried,z-node.position.z);
    batch.setMatrixAt(k,matrix);
    color.setHex(tree?0xffffff:o.fallen?o.bark:tint);
    if(tree)color.offsetHSL(.022*Math.cos(x/44+z/57),.09*Math.sin(z),.048*Math.sin(x*.07+z*.032)+.024);
    batch.setColorAt(k,color.multiplyScalar(.91+.09*Math.sin(x+z)));
   });
   batch.castShadow=lod<2;batch.receiveShadow=lod<3;node.add(batch);
  }
  scene.add(node);return node;
 }
 // Prepare the entering edge a few descriptors at a time. Never use a
 // prediction as authority for visible geometry or collision.
 const pending=[];
 function predict(s,i,j,u,v){
  pending.length=0;
  const vx=s.vx||0,vz=s.vz||0;
  if(Math.hypot(vx,vz)<12)return;
  const crossing=(position,cell,speed)=>speed?((cell+Number(speed>0))*128-position)/speed:Infinity;
  const xFirst=crossing(s.x,i,vx)<crossing(s.z,j,vz);
  const dx=xFirst?Math.sign(vx):0,dz=xFirst?0:Math.sign(vz);
  for(let offset=-6;offset<=6;offset++){
   const reach=Math.floor(Math.sqrt((805/128)**2-offset**2))+1;
   const a=i+(dx?(dx*reach+dx*Math.max(0,u*dx)):offset);
   const b=j+(dz?(dz*reach+dz*Math.max(0,v*dz)):offset);
   pending.push([a*8,b*8]);
  }
 }
 let previous="";
 return s=>{
  town(s);plateaus(s);
  landmarks.visible=Math.hypot(s.x-station.x,s.z-station.z)<5800;
  clock.value=s.elapsed;leaves.wind.value.set(s.wind.x,s.wind.z);
  const i=Math.floor(s.x/128),j=Math.floor(s.z/128),u=Math.round((s.vx||0)/256),v=Math.round((s.vz||0)/256),height=s.glide>545?2:s.glide>265?1:0,key=[i,j,u,v,height].join(":");
  if(key===previous){
   for(let n=0;n<2&&pending.length;n++){
    const [a,b]=pending.pop();
    for(let x=a;x<a+8;x++)for(let z=b;z<b+8;z++)objectAt(x,z);
   }
   return;
  }
  previous=key;predict(s,i,j,u,v);
  const alive=new Set(),rings=new Map();
  for(let a=i-36;a<=i+36;a++)for(let b=j-36;b<=j+36;b++){
   const dx=a-i,dz=b-j;
   const nearest=Math.min(dx*dx+dz*dz,(dx-u)**2+(dz-v)**2);
   if(nearest>(4550/128)**2)continue;
   const d=128*Math.sqrt(nearest);
   const reference=inStand(a*128+64,b*128+64);
   const lod=Math.max(height,d<210?0:d<435?1:d<(reference?1140:940)?2:d<(reference?1810:1590)?3:d<2800?4:5);
   if(lod>=3){
    // Far tiers are stable world-grid samples, not camera-relative seed changes.
    if(lod===5&&(a%2!==0||b%2!==0))continue;
    const block=lod>=4?8:4;
    const key=lod+":"+Math.floor(a/block)+":"+Math.floor(b/block);
    if(!rings.has(key))rings.set(key,[]);
    rings.get(key).push([a,b]);
    continue;
   }
   const id=a+":"+b+":"+lod;alive.add(id);if(!chunks.has(id))chunks.set(id,build(a,b,lod));
  }
  // Reuse complete stands between cell crossings. Only rebuild the changing edges.
  for(const [band,cells] of rings){
   const lod=Number(band.split(":")[0]);
   const far="far"+band+":"+cells.join(";");
   alive.add(far);
   if(chunks.has(far))continue;
   const distant=new Map();
   for(const [a,b] of cells)build(a,b,lod,distant);
   chunks.set(far,pack(distant,lod));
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
