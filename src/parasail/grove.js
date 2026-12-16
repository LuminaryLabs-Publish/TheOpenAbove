import * as T from "three";
import {families} from "./forest.js";

// Unit crown radius and unit height. Each recipe is shared by a whole stand.
export function treeGeometry(family,lod,seed){
 const [,,,ratio,base,bark,leaf]=families[family];
 const positions=[],colors=[],c=new T.Color();
 function tube(a,b,r,R,n,tint,light=1){
  const axis=b.clone().sub(a).normalize();
  const u=new T.Vector3(0,0,1).cross(axis).normalize(),v=axis.clone().cross(u);
  function point(p,w,i){
   const t=i*Math.PI*2/n;
   return p.clone().addScaledVector(u,w*Math.cos(t)).addScaledVector(v,w*Math.sin(t));
  }
  for(let i=0;i<n;i++){
   const p=point(a,r,i),q=point(a,r,i+1),x=point(b,R,i),y=point(b,R,i+1);
   c.setHex(tint).multiplyScalar(light*(.89+.15*Math.sin(i*37+seed)));
   for(const k of R?[p,q,x,q,y,x]:[p,q,x]){
    positions.push(k.x,k.y*ratio,k.z);colors.push(c.r,c.g,c.b);
   }
  }
 }
 const at=(y,r=0,a=0)=>new T.Vector3(r*Math.cos(a)+.04*y*Math.sin(seed),y/ratio,r*Math.sin(a));
 const n=[9,5,3,3][lod],cone=family<5;
 if(lod<3)tube(at(-.09),at(.995),.18,0,n,bark);
 if(!lod)for(let i=0;i<6;i++){
  tube(at(.09),at(-.012,.46,i*2.4),.095,0,5,bark);
  tube(at(.02,.159,i),at(base,.09,i+.2),.022,0,3,bark,.61);
 }
 if(cone||lod>=2){
  const layers=lod>=2?1:lod?3:6;
  for(let j=0;j<layers;j++){
   const f=j/layers,y=base+(1-base)*f;
   tube(at(y),at(Math.min(1,y+(1-base)*(cone?2:1)/layers)),(1-f*.88)*(lod?.95:.8),0,n+1,leaf,.76+f*.55);
   if(!lod)tube(at(y+.08),at(y),.45*(1-f),0,6,leaf,.56);
  }
 }
 if(lod<2){
  const count=lod?5:family===8?15:20;
  for(let j=0;j<count;j++){
   const f=j/count,a=j*2.4+seed,r=(cone?1-.88*f:.82)*(.8+.14*Math.sin(j+seed));
   const y=base+(1-base)*f*.82,end=at(y,r*.84,a);
   tube(at(y-.055),end,.06,.018,3,bark);
   if(!lod)tube(end,at(y+.033,r,a+.16),.032,0,3,bark);
   if(family===8)tube(at(.98),at(y,1,a),.22,0,4,leaf,1+f*.3);
   else{
    const size=cone?.37*r:.36;
    tube(end,at(Math.min(1,y+(1-base)*.37),r*.62,a),size,0,n,leaf,.86+.4*f);
    if(!lod&&cone)tube(at(y+.023,r*.72,a),at(y-.01,r*1.15,a),size*.71,0,5,leaf,.8+f*.38);
    if(!cone)tube(end,at(y-.035,r*.8,a),size,0,n,leaf,.65);
   }
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute("position",new T.Float32BufferAttribute(positions,3));
 g.setAttribute("color",new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g;
}
