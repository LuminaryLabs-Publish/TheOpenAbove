import * as T from "three";
import config from "./gameplay-config.json" with {type:"json"};
import {suitActive} from "./wingsuit.js";
const opts=config.flight.wake;
const sat=x=>Math.max(0,Math.min(1,x));
const range=(x,a,b)=>sat((x-a)/(b-a));

// One bounded, camera-facing strip batch and one bounded smoke batch. Samples
// stay in world space and age against simulation time, including through pause.
export function slipstream(scene){
 const cap=128,points=Array.from({length:cap},()=>({at:-1,p:new T.Vector3(),wind:new T.Vector3(),strength:0}));
 const count=56,lines=Array.from({length:count},()=>({
  at:-1,tip:[new T.Vector3(),new T.Vector3()],wind:new T.Vector3(),width:0,intensity:0
 }));
 const strips=new T.BufferGeometry(),rp=new T.BufferAttribute(new Float32Array((count-1)*12*3),3),ra=new T.BufferAttribute(new Float32Array((count-1)*12*2),2);
 const smoke=new T.BufferGeometry(),sp=new T.BufferAttribute(new Float32Array(cap*3),3),sa=new T.BufferAttribute(new Float32Array(cap*2),2);
 for(const a of [rp,ra,sp,sa])a.setUsage(T.DynamicDrawUsage);
 strips.setAttribute("position",rp);strips.setAttribute("wake",ra);
 smoke.setAttribute("position",sp);smoke.setAttribute("wake",sa);
 const material=(point)=>new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:`attribute vec2 wake;varying vec2 v;
  void main(){v=wake;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;${point?"gl_PointSize=clamp(wake.x*625./max(.35,-m.z),1.,72.);":""}}`,
  fragmentShader:`varying vec2 v;void main(){
    ${point?"vec2 p=gl_PointCoord-.5;float r=length(p)+.025*sin(p.x*31.+p.y*21.);float a=1.-smoothstep(.08,.48,r);":"float a=1.-smoothstep(.07,1.,abs(v.x));"}
    gl_FragColor=vec4(${point?".85,.88,.87":".79,.91,.95"},v.y*a);}`});
 const wing=new T.Mesh(strips,material(false)),plume=new T.Points(smoke,material(true));
 wing.frustumCulled=plume.frustumCulled=false;scene.add(wing,plume);
 const p=new T.Vector3(),q=new T.Vector3(),normal=new T.Vector3(),a0=new T.Vector3(),a1=new T.Vector3(),b0=new T.Vector3(),b1=new T.Vector3(),tangent=new T.Vector3(),backpack=new T.Vector3(),view=new T.Vector3();
 let lh=0,ls=0,ph=0,ps=0,previous=-1,trailAt=-1,smokeAt=-1,serial=-1;
 const born=(sample,t)=>t-sample.at;
 function reset(t){ls=ps=0;trailAt=smokeAt=t-1;}
 function drift(out,origin,wind,age,lift=0){return out.copy(origin).addScaledVector(wind,age).addScaledVector(T.Object3D.DEFAULT_UP,age*lift)}
 return function update(f,rider,reduced,camera){
  const t=f.elapsed,suit=suitActive(f)&&!f.grounded&&!f.crash;
  if(t<previous||t-previous>.35||f.serial!==serial)reset(t);
  if(reduced){reset(t);wing.visible=plume.visible=false;return}
  serial=f.serial;
  if(t!==previous&&suit){
   const pace=range(f.airspeed,34,config.flight.suit.maxSpeed);
   const burst=f.diveRelease?.strength??0,spread=f.suitSpread??(f.mode==="fall"?.18:1);
   if(pace>0&&t-trailAt>=1/opts.trailRate){
    const l=lines[lh];
    l.at=t;l.wind.set(f.wind.x,f.wind.y,f.wind.z);
    l.width=(.065+pace*.13)*(.5+spread*.5)*(1-.38*burst);
    l.intensity=Math.min(.5,.11+pace*.26+burst*.22)*(.65+.35*spread);
    for(const [i,arm] of rider.arms.entries())arm.localToWorld(l.tip[i].set(0,.58,0));
    lh=(lh+1)%count;ls=Math.min(ls+1,count);trailAt=t;
   }
   if(pace>.16&&t-smokeAt>=1/opts.smokeRate){
    const s=points[ph],pack=rider.root.getObjectByName("Reserve smoke port");
    backpack.set(0,0,0);
    if(pack)pack.localToWorld(backpack);else backpack.copy(rider.root.position);
    s.at=t;s.p.copy(backpack);s.wind.set(f.wind.x,f.wind.y,f.wind.z);
    s.strength=.075+pace*.17+burst*.21;
    ph=(ph+1)%cap;ps=Math.min(ps+1,cap);smokeAt=t;
   }
  }
  previous=t;
  let n=0;
  const vert=(v,edge,alpha)=>{rp.setXYZ(n,v.x,v.y,v.z);ra.setXY(n++,edge,alpha)};
  view.copy(camera.position);
  for(let i=1;i<ls;i++){
   const end=lines[(lh-i+count)%count],start=lines[(lh-i-1+count)%count],a=born(end,t),b=born(start,t);
   if(b>=opts.trailSeconds)break;
   const fadeA=(1-a/opts.trailSeconds)**2,fadeB=(1-b/opts.trailSeconds)**2;
   for(let k=0;k<2;k++){
    drift(p,end.tip[k],end.wind,a);drift(q,start.tip[k],start.wind,b);
    tangent.copy(p).sub(q);normal.copy(view).sub(p).cross(tangent).normalize();
    if(normal.lengthSq()<.5)continue;
    a0.copy(p).addScaledVector(normal,-end.width*(1+a));a1.copy(p).addScaledVector(normal,end.width*(1+a));
    b0.copy(q).addScaledVector(normal,-start.width*(1+b));b1.copy(q).addScaledVector(normal,start.width*(1+b));
    const u=end.intensity*fadeA,v=start.intensity*fadeB;
    vert(a0,-1,u);vert(a1,1,u);vert(b0,-1,v);vert(a1,1,u);vert(b1,1,v);vert(b0,-1,v);
   }
  }
  strips.setDrawRange(0,n);wing.visible=n>0;rp.needsUpdate=ra.needsUpdate=true;
  n=0;
  for(let i=0;i<ps;i++){
   const s=points[(ph-i-1+cap)%cap],age=born(s,t);
   if(age>=opts.smokeSeconds)break;
   drift(p,s.p,s.wind,age,.44);
   p.x+=Math.sin(s.at*29)*age*.24;p.z+=Math.cos(s.at*23)*age*.22;
   sp.setXYZ(n,p.x,p.y,p.z);sa.setXY(n++,.20+age*.8,s.strength*(1-age/opts.smokeSeconds)**1.75);
  }
  smoke.setDrawRange(0,n);plume.visible=n>0;sp.needsUpdate=sa.needsUpdate=true;
 };
}
