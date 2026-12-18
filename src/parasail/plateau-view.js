import {scaleRoute} from "./world-scale.js";
import * as T from "three";
import {mesas,ground} from "./wilderness.js";
import {accessStart,accessEnd,reach,roadAt,channelZ,bedY} from "./valley-fit.js";
import {width,length,townRadius} from "./plateaus.js";
import {shape} from "./station-kit.js";
import assets from "./settlement.json" with {type:"json"};
import {townView} from "./town-view.js";

// Source-local detail: no textures, additional meshes or per-frame allocations.
function surfaceDetail(material,style){
 material.customProgramCacheKey=()=>`alpine-ribbon-${style}`;
 material.onBeforeCompile=shader=>{
  shader.vertexShader="attribute vec2 ribbonCoord; varying vec2 vRibbon; varying vec2 vRibbonPosition;\n"+shader.vertexShader.replace("#include <begin_vertex>",`
   #include <begin_vertex>
   vRibbon=ribbonCoord;
   vRibbonPosition=position.xz;
  `);
  shader.fragmentShader="varying vec2 vRibbon; varying vec2 vRibbonPosition;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
   #include <color_fragment>
   float edge=abs(vRibbon.x*2.-1.);
   vec2 p=vRibbonPosition;
   float grain=fract(sin(dot(floor(p*33.),vec2(12.9898,78.233)))*43758.5453);
   ${style==="river"?`
     float riffle=.5+.5*sin(p.x*1.06+p.y*3.2+.7*sin(p.x*.29-p.y*.81));
     float shallows=smoothstep(.35,.94,edge+.12*sin(p.x*.19+p.y*.55));
     diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.56,.82,.78),vec3(.135,.31,.282),shallows*.75);
     float foam=smoothstep(.79,.98,riffle)*smoothstep(.47,.89,edge);
     diffuseColor.rgb+=vec3(.022,.048,.049)*foam+vec3(.01,.028,.032)*riffle;
   `:`
     float track=1.-smoothstep(.03,.21,abs(edge-.42));
     float verge=smoothstep(.68,.99,edge+.06*sin(p.x*.24+p.y*.35));
     diffuseColor.rgb*=.83+.19*grain+.11*track;
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.104,.120,.065),verge*.46);
   `}
  `);
 };
 return material;
}
const tints=[0xffe2bd,0xc4e1ff,0xffb575,0xffedca,0xc2dfb1,0xf3ae9c];
export function plateauView(scene){
 const active=new Map(),crowd=townView(scene,true);
 const block=new T.BoxGeometry(),wood=new T.MeshLambertMaterial();
 const paint=new T.MeshLambertMaterial({vertexColors:true});
 const gravel=new T.MeshLambertMaterial({color:0xa0967d,side:T.DoubleSide});
 const stream=new T.MeshPhongMaterial({color:0x356b6d,specular:0x567d7b,shininess:32,side:T.DoubleSide});
 const routeGravel=surfaceDetail(gravel.clone(),"gravel");
 routeGravel.color.setHex(0xac9a7e);
 const routeStream=surfaceDetail(stream.clone(),"river");
 routeStream.color.setHex(0x4c7f84);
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
   if(!p.referenceRoute)box(0,.08,z,24,.25,599,0x967555);
   // Cross streets shorten toward the rim. Keep the central bridge approach clear.
   for(const offset of [-198,-90,90,198]){
    const span=2*Math.sqrt(townRadius**2-(Math.abs(offset)+4)**2);
    if(!p.referenceRoute)box(0,.12,z+offset,span,.25,7,0xb79871);
   }
   for(const x of [-173,-95,95,173]){
    const span=2*Math.sqrt(townRadius**2-(Math.abs(x)+3)**2);
    if(!p.referenceRoute)box(x,.1,z,5,.24,span,0xb19572);
   }
   if(!p.referenceRoute)box(0,.17,z,41,.24,49,0xd2b792);
   if(p.referenceRoute&&near){
    for(const sign of [-1,1]){
     const x=p.x+sign*8,z0=t.z+(t.z>p.z?-275:275);
     const y=ground(x,z0)-p.y;
     box(x-p.x,y+1.4,z0-p.z,.2,2.8,.2,0x614b39);
     box(x-p.x,y+2.95,z0-p.z,.68,.66,.68,0xa87e50);
     box(x-p.x,y+3,z0-p.z,.42,.35,.42,0xffd496);
    }
   }
   for(const o of t.lots){
    const x=o.x-p.x,dz=o.z-p.z,k=o.scale;
    const floor=(o.floor??o.y)-p.y,base=o.y-p.y,h=o.h-(floor-base);
    if(near)put(o.name,x,floor,dz,k,k,k,tints[t.style]);
    else box(x,floor+h*.38,dz,2*o.w,h*.76,2*o.depth,tints[t.style]);
    if(p.referenceRoute)box(x,(floor+base)*.5,dz,o.w*2,floor-base,o.depth*2,0x82786a);
   }
  }
  for(const bay of p.bays){
   for(const o of bay){
    if(!near&&o.depth<3)continue;
    box(o.x-p.x,o.y-p.y+o.h/2,o.z-p.z,o.w*2,o.h,o.depth*2,o.tint);
   }
   if(near)for(let i=-47;i<48;i+=2)
    box(0,2.035,bay[0].z-p.z+i,p.referenceRoute?scaleRoute.bridgeHalfWidth*2:24.4,.1,1.92,(i+47)%6?0xb77b48:0xa5683c);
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
    const geometry=new T.BufferGeometry(),v=[],ix=[],coords=[];
    points.forEach(([ax,ay,az,bx,by,bz],i)=>{
      v.push(ax-p.x,ay-p.y,az-p.z,bx-p.x,by-p.y,bz-p.z);
      coords.push(0,i,1,i);
      if(i>0){const a=2*i;ix.push(a-2,a,a-1,a-1,a,a+1);}
    });
    geometry.setAttribute("position",new T.Float32BufferAttribute(v,3));
    geometry.setAttribute("ribbonCoord",new T.Float32BufferAttribute(coords,2));
    geometry.setIndex(ix);geometry.computeVertexNormals();
    const mesh=new T.Mesh(geometry,material);mesh.receiveShadow=true;root.add(mesh);
   }
   if(p.referenceRoute){
    function roadStrip(ax,az,bx,bz,half,lift=.11){
     const length=Math.hypot(bx-ax,bz-az),n=Math.ceil(length/4);
     const nx=(bz-az)*half/length,nz=(ax-bx)*half/length,points=[];
     for(let i=0;i<=n;i++){
      const x=ax+(bx-ax)*i/n,z=az+(bz-az)*i/n;
      const y=(u,v)=>ground(u,v)+lift;
      points.push([x-nx,y(x-nx,z-nz),z-nz,x+nx,y(x+nx,z+nz),z+nz]);
     }
     ribbon(points,routeGravel);
    }
    for(const t of p.towns){
     const s=Math.sign(t.z-p.z);
     roadStrip(t.x,p.z+s*480,t.x,t.z+s*257,scaleRoute.bridgeHalfWidth-.35,.14);
     for(const offset of [-198,-90,90,198]){
      const half=offset===s*90?accessStart:Math.sqrt(townRadius**2-(Math.abs(offset)+8)**2);
      roadStrip(t.x-half,t.z+offset,t.x+half,t.z+offset,3.5,.13);
     }
     for(const offset of [-173,-95,95,173]){
      const half=Math.sqrt(townRadius**2-(Math.abs(offset)+8)**2);
      roadStrip(t.x+offset,t.z-half,t.x+offset,t.z+half,2.75);
     }
    }
   }
   for(const road of p.land.access){
    const samples=[];
    for(let d=accessStart;d<=accessEnd-42;d+=6){
      const {x,z}=roadAt(p,road,d);
      const span=p.referenceRoute?3.5:6+.65*Math.sin(d*.13+p.phase);
      const offset=p.referenceRoute?.12:.52;
      samples.push([x,ground(x,z-span)+offset,z-span,x,ground(x,z+span)+offset,z+span]);
    }
    ribbon(samples,p.referenceRoute?routeGravel:gravel);
   }
   const water=[];
   for(let dx=-reach;dx<=reach;dx+=8){
    const x=p.x+dx,z=channelZ(p,dx),w=11+3*Math.sin(dx/65+p.phase),y=bedY(p,dx)+1.7;
    water.push([x,y,z-w,x,y,z+w]);
   }
   ribbon(water,p.referenceRoute?routeStream:stream);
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
