import * as T from "three";
import {nearest,township,excitement} from "./districts.js";
import {ground} from "./wilderness.js";

const palettes=[
 [0x955337,0xfaf2df,0x443238],[0xffe8b6,0x4b9caa,0xa86044],
 [0xf6ac42,0xc53243,0x194b58],[0xeee6cc,0x248b9c,0xe56544],
 [0xb68058,0x355953,0x513b31],[0xe8ccb0,0x924435,0x785754]
];
export function townView(scene,local=false){
 let town,node,people,last=-1;
 const cube=new T.BoxGeometry(),roof=new T.ConeGeometry(1,1,4).rotateY(Math.PI/4);
 const mat=new T.MeshLambertMaterial(),pose=new T.Object3D(),color=new T.Color();
 function batch(geometry,n){
  const mesh=new T.InstancedMesh(geometry,mat,n);
  mesh.castShadow=mesh.receiveShadow=true;node.add(mesh);mesh.count=0;return mesh;
 }
 function part(mesh,x,y,z,w,h,d,tint,rotation=0,yaw=0){
  pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.set(0,yaw,rotation,"YXZ");pose.updateMatrix();
  mesh.setMatrixAt(mesh.count,pose.matrix);mesh.setColorAt(mesh.count++,color.setHex(tint));
 }
 function build(t){
  town=t;node=new T.Group();scene.add(node);last=-1;
  node.position.set(t.x,t.y,t.z);
  if(local){people=batch(cube,6*28*6);people.frustumCulled=false;return}
  const blocks=batch(cube,900),tops=batch(roof,t.lots.length*2),k=t.style,[wall,tile,trim]=palettes[k];
  const box=(...a)=>part(blocks,...a);
  box(0,.02,0,19,.1,280,0x85796c);
  for(const x of [-49,49])box(x,.02,0,8,.09,245,0x9f9073);
  for(const z of [-71,-1,69])box(0,.04,z,139,.1,9,0xb9a68a);
  box(0,.07,0,44,.1,38,0xd1bc99);
  for(const o of t.lots){
   const x=o.x-t.x,z=o.z-t.z,r=o.w,h=o.h*.72,side=-Math.sign(x);
   box(x,h/2,z,r*1.82,h,r*1.82,k===3&&z>0?0xffb886:wall);
   part(tops,x,h+o.h*.14,z,r*1.41,o.h*.28,r*1.41,o.name==="barn"?trim:tile);
   box(x+side*r*.92,1.5,z,.24,3,2,trim);
   for(let y=2;y<h-1;y+=3.4)for(const offset of [-.55,.55]){
    box(x+side*r*.92,y,z+offset*r,.23,1.6,1.5,0xffdd87);
    box(x+offset*r,y,z+r*.92,1.5,1.6,.23,0x406272);
   }
   box(x,h-.15,z,1.94*r,.35,1.94*r,trim);
   if(k===0||k===4)box(x+side*r*.89,4,z,1.6,.45,r*1.6,trim);
   if(k===2)part(tops,x+side*r*.64,2.8,z+r*.83,3,2,3,0xfaf6c7);
  }
  for(const o of t.structures){
   box(o.x-t.x,o.y-t.y+o.h/2,o.z-t.z,2*o.w,o.h,2*o.depth,{trim,tile,wall}[o.material]??o.material);
  }
  for(let i=-5;i<=5;i++)for(const x of [-18,18]){
   box(x+1,4.55,i*21,2,.9,.1,i%2?tile:0xffbc53);
  }
  people=batch(cube,6*28*6);people.frustumCulled=false;
 }
 return (s,active)=>{
  if(local&&!active){if(node){node.removeFromParent();people.dispose();node=null}return}
  const p=active??nearest(s.z),distance=Math.hypot(s.x-p.x,s.z-p.z);
  if(node&&(town.id!==p.id||distance>2300)){
   node.removeFromParent();node.children.forEach(m=>m.dispose());node=null;
  }
  if(distance>2200)return;
  if(!node)build(active??township(s.z,ground));
  people.visible=distance<615;
  if(!people.visible||last>=0&&s.elapsed>=last&&s.elapsed-last<(distance>180?.14:.032))return;
  last=s.elapsed;people.count=0;
  for(const g of town.crowds){
   const {d,gain,approach}=excitement(s,g,s.trickAge),side=Math.sign(g.x-town.x);
   for(let i=0;i<g.count;i++){
    const time=i*7+(s.reduced?0:last),near=d<250,seat=i%6===0&&!near;
    const x=g.x-town.x+side*(i%3-1)*1.2,z=g.z-town.z+(Math.floor(i/3)-4)*1.6+(i%5===0&&!near?Math.sin(time)*.7:0);
    const bearing=Math.atan2(s.x-town.x-x,s.z-town.z-z);
    const yaw=d<500&&approach>-.85?bearing:-side*1.57;
    const meters=town.referenceRoute?.91+.12*((i*11%19)/18):1;
    const standing=town.referenceRoute?ground(town.x+x,town.z+z)-town.y+.01:.16;
    const y=standing+(seat?-.25:0)+(s.reduced?0:Math.max(0,Math.sin(time*9))*.26*gain);
    const h=.64+.13*Math.cos(i),shirt=(town.referenceRoute?
      [0x555e49,0x98683d,0x425d76,0x938772,0x784f52]:[0xffca48,0xd33c36,0x3479b3,0xf0f2e8,0x219678])[i%5];
    const body=(dx,dy,w,l,tint,r=0,forward=0,heading=yaw)=>part(people,
     x+Math.cos(yaw)*dx+Math.sin(yaw)*forward,y+dy*meters,z-Math.sin(yaw)*dx+Math.cos(yaw)*forward,w*meters,l*meters,w*meters,tint,r,heading);
    body(0,.66+h/2,.43,h,shirt);body(0,.85+h,.32,.36,i%2?0xad684a:0xfac484,0,.035,d<500?bearing:yaw);
    for(const dir of [-1,1]){
     const a=s.reduced?0:gain>0?2.38+.67*Math.sin(time*12):near&&dir>0?1.7:.12;
     const clap=gain>.2&&i%3===0&&!s.reduced;
     if(clap)body(dir*(.14+.082*Math.sin(time*19)),.56+h,.15,.59,shirt,-dir*.48,.28);
     else body(dir*(.24+.3*Math.sin(a)),.58+h-.3*Math.cos(a),.14,.65,shirt,dir*a);
     body(dir*.12,.34,.18,seat?.3:.7,0x293247,seat?1.2:0);
    }
   }
  }
  people.instanceMatrix.needsUpdate=people.instanceColor.needsUpdate=true;
 };
}
