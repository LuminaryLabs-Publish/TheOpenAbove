import * as T from "three";
import {mesas,ground} from "./wilderness.js";
import {accessStart,accessEnd,reach,roadAt,channelZ,bedY} from "./valley-fit.js";
import {width,length,townRadius} from "./plateaus.js";
import {shape} from "./station-kit.js";
import assets from "./settlement.json" with {type:"json"};
import {townView} from "./town-view.js";

const tints=[0xffe2bd,0xc4e1ff,0xffb575,0xffedca,0xc2dfb1,0xf3ae9c];
export function plateauView(scene){
 const active=new Map(),crowd=townView(scene,true);
 const block=new T.BoxGeometry(),wood=new T.MeshLambertMaterial();
 const paint=new T.MeshLambertMaterial({vertexColors:true});
 const gravel=new T.MeshLambertMaterial({color:0xa0967d,side:T.DoubleSide});
 const stream=new T.MeshPhongMaterial({color:0x356b6d,specular:0x567d7b,shininess:32,side:T.DoubleSide});
 const matrix=new T.Matrix4(),color=new T.Color();
 function build(p,near){
  const root=new T.Group(),groups=new Map();
  root.position.set(p.x,p.y,p.z);
  function put(key,x,y,z,w,h,d,tint){
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push([x,y,z,w,h,d,tint]);
  }
  const box=(...args)=>put("box",...args);
  for(const t of p.towns){
   const z=t.z-p.z;
   box(0,.08,z,24,.25,599,0x967555);
   // Cross streets shorten toward the rim. Keep the central bridge approach clear.
   for(const offset of [-198,-90,90,198]){
    const span=2*Math.sqrt(townRadius**2-(Math.abs(offset)+4)**2);
    box(0,.12,z+offset,span,.25,7,0xb79871);
   }
   for(const x of [-173,-95,95,173]){
    const span=2*Math.sqrt(townRadius**2-(Math.abs(x)+3)**2);
    box(x,.1,z,5,.24,span,0xb19572);
   }
   box(0,.17,z,41,.24,49,0xd2b792);
   for(const o of t.lots){
    const x=o.x-p.x,dz=o.z-p.z,k=o.scale;
    if(near)put(o.name,x,0,dz,k,k,k,tints[t.style]);
    else box(x,o.h*.38,dz,2*o.w,o.h*.76,2*o.depth,tints[t.style]);
   }
  }
  for(const bay of p.bays){
   for(const o of bay){
    if(!near&&o.depth<3)continue;
    box(o.x-p.x,o.y-p.y+o.h/2,o.z-p.z,o.w*2,o.h,o.depth*2,o.tint);
   }
   if(near)for(let i=-47;i<48;i+=2)
    box(0,2.035,bay[0].z-p.z+i,24.4,.1,1.92,(i+47)%6?0xb77b48:0xa5683c);
  }
  for(const [key,list] of groups){
   const cubes=key==="box",mesh=new T.InstancedMesh(cubes?block:shape(key,assets),cubes?wood:paint,list.length);
   mesh.castShadow=near;mesh.receiveShadow=true;
   list.forEach(([x,y,z,w,h,d,tint],i)=>{
    mesh.setMatrixAt(i,matrix.makeScale(w,h,d).setPosition(x,y,z));
    mesh.setColorAt(i,color.setHex(tint));
   });
   root.add(mesh);
  }
  if(near){
   function ribbon(points,material){
    const geometry=new T.BufferGeometry(),v=[],ix=[];
    points.forEach(([ax,ay,az,bx,by,bz],i)=>{
      v.push(ax-p.x,ay-p.y,az-p.z,bx-p.x,by-p.y,bz-p.z);
      if(i>0){const a=2*i;ix.push(a-2,a,a-1,a-1,a,a+1);}
    });
    geometry.setAttribute("position",new T.Float32BufferAttribute(v,3));
    geometry.setIndex(ix);geometry.computeVertexNormals();
    const mesh=new T.Mesh(geometry,material);mesh.receiveShadow=true;root.add(mesh);
   }
   for(const road of p.land.access){
    const samples=[];
    for(let d=accessStart;d<=accessEnd-42;d+=6){
      const {x,z}=roadAt(p,road,d);
      const span=6+.65*Math.sin(d*.13+p.phase);
      samples.push([x,ground(x,z-span)+.52,z-span,x,ground(x,z+span)+.52,z+span]);
    }
    ribbon(samples,gravel);
   }
   const water=[];
   for(let dx=-reach;dx<=reach;dx+=8){
    const x=p.x+dx,z=channelZ(p,dx),w=11+3*Math.sin(dx/65+p.phase),y=bedY(p,dx)+1.7;
    water.push([x,y,z-w,x,y,z+w]);
   }
   ribbon(water,stream);
  }
  scene.add(root);
  return {root,near};
 }
 let lastX=Infinity,lastZ=Infinity;
 return s=>{
  const center=mesas(s.x,s.z);
  crowd(s,center?.towns.find(t=>Math.abs(t.x-s.x)<550&&Math.abs(t.z-s.z)<550));
  if(Math.abs(lastX-s.x)<80&&Math.abs(lastZ-s.z)<80)return;
  lastX=s.x;lastZ=s.z;
  const keep=new Set();
  for(let i=Math.ceil((s.x-4200)/width);i<=(s.x+4200)/width;i++)
  for(let j=Math.ceil((s.z+5400-5000)/length);j<=(s.z+5400+5000)/length;j++){
   if(!i)continue;
   const p=mesas(i*width,j*length-5400),old=active.get(p.id);
   const d=Math.hypot(s.x-p.x,Math.max(0,Math.abs(s.z-p.z)-768));
   if(d>3900)continue;
   const near=d<(old?.near?1550:1300);
   keep.add(p.id);
   if(old?.near===near)continue;
   if(old)release(old.root);
   active.set(p.id,build(p,near));
  }
  for(const [id,item] of active)if(!keep.has(id)){release(item.root);active.delete(id)}
 };
 function release(root){
  root.removeFromParent();
  root.children.forEach(mesh=>{if(mesh.isInstancedMesh)mesh.dispose();else mesh.geometry.dispose();});
 }
}
