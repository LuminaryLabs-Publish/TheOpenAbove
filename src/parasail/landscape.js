import {ecology} from "./ecology.js";
import * as T from "three";
import {height,regions,district,clamp,ground} from "./wilderness.js";
const random=(x,z)=>{const r=Math.sin(x*71.23+z*69.56)*24681;return r-Math.floor(r)};
const hues=regions.map(r=>new T.Color(r[5]));
const rock=new T.Color(0x665e59),snow=new T.Color(0xf3faff);
export function landscape(scene){
 const surface=new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide});
 // World-space, mipmapped rock grain follows the slope without tile seams.
 const pixels=new Uint8Array(256*256*4);
 for(let i=0;i<pixels.length;i+=4){
   const shade=150+105*random(i,9);
   pixels.set([shade,shade,shade,255],i);
 }
 const grain=new T.DataTexture(pixels,256,256);
 grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.generateMipmaps=true;
 grain.minFilter=T.LinearMipmapLinearFilter;grain.magFilter=T.LinearFilter;grain.needsUpdate=true;
 surface.onBeforeCompile=shader=>{
   shader.uniforms.grain={value:grain};
   shader.vertexShader="varying vec3 worldP;\n"+shader.vertexShader.replace("#include <begin_vertex>",
    "#include <begin_vertex>\nworldP=(modelMatrix*vec4(position,1.)).xyz;");
   shader.fragmentShader="varying vec3 worldP; uniform sampler2D grain;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
    #include <color_fragment>
    vec2 uvRock=worldP.xz+worldP.y*vec2(.58,.73);
    float strata=texture2D(grain,uvRock*.00042).r+texture2D(grain,uvRock*.0032).r;
    float detail=texture2D(grain,uvRock*.08).r+texture2D(grain,uvRock*.42).r;
    diffuseColor.rgb*=clamp(.98+.57*(strata-1.58)+.42*(detail-1.58),.5,1.25);
   `);
 };
 const shadow=new T.Mesh(new T.CircleGeometry(1,24),new T.MeshBasicMaterial({color:0x152237,transparent:true,opacity:.34,depthWrite:false}));
 shadow.rotation.x=-Math.PI/2;shadow.scale.set(.47,.79,1);scene.add(shadow);
 const tiles=new Map(),forest=ecology(scene),clock={value:0};
 const lake=new T.Mesh(new T.PlaneGeometry(94000,94000),new T.MeshPhongMaterial({color:0x196580,shininess:60}));
 lake.material.onBeforeCompile=shader=>{
  shader.uniforms.time=clock;
  shader.vertexShader="varying vec2 waterCoord;\n"+shader.vertexShader.replace("#include <begin_vertex>",
    "#include <begin_vertex>\nwaterCoord=(modelMatrix*vec4(position,1.)).xz;");
  shader.fragmentShader="uniform float time; varying vec2 waterCoord;\n"+shader.fragmentShader.replace("#include <normal_fragment_maps>",`
    #include <normal_fragment_maps>
    float ripple=sin(waterCoord.y*.6+time*2.+sin(waterCoord.x*.23))+sin(dot(waterCoord,vec2(.7,.92))+time*3.);
    normal=normalize(normal+vec3(.035*ripple,.043*sin(waterCoord.x*.41+time),0.));
  `);
 };
 lake.rotation.x=-Math.PI/2;scene.add(lake);
 function tile(u,v,size){
  const n=size>512?10:16,cell=size/n,p=[],colors=[],index=[],tint=new T.Color();
  function vertex(x,z,h){
   const [a,b,k]=district(x,z),line=regions[a][3]*(1-k)+regions[b][3]*k;
   const slope=Math.hypot(height(x+8,z)-h,height(x,z+8)-h)/8;
   const ice=clamp((h-line)/160+.45+random(x,z)*.3-slope*.53);
   tint.copy(hues[a]).lerp(hues[b],k).lerp(rock,clamp(slope-.34)*.86).lerp(snow,ice);
   tint.multiplyScalar(.74+.19*random(x,z)+.07*Math.cos(h*.22));
   p.push(x-u,h,z-v);colors.push(...tint.toArray());
  }
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
   const x=u+i*cell,z=v+j*cell,l=j*(n+1)+i;
   vertex(x,z,height(x,z));
   if(i<n&&j<n)index.push(l,l+n+1,l+1,l+1,l+n+1,l+n+2);
  }
  // Skirts close cracks across adjacent levels of detail.
  for(const [start,step] of [[0,1],[n*(n+1),1],[0,n+1],[n,n+1]]){
   for(let j=0;j<=n;j++){
    const a=start+j*step,b=p.length/3;
    // Skirts must not contribute side-facing normals to the top surface.
    p.push(p[a*3],p[a*3+1],p[a*3+2],p[a*3],p[a*3+1]-cell*4,p[a*3+2]);
    colors.push(...colors.slice(a*3,a*3+3),...colors.slice(a*3,a*3+3));
    if(j)index.push(b-2,b-1,b,b,b-1,b+1);
   }
  }
  const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(p,3));
  g.setAttribute("color",new T.Float32BufferAttribute(colors,3));g.setIndex(index);g.computeVertexNormals();
  // Use the same world-space differential on both sides of each seam.
  const normal=new T.Vector3();
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
   if(i&&j&&i<n&&j<n)continue;
   const x=u+i*cell,z=v+j*cell;
   normal.set(height(x-8,z)-height(x+8,z),16,height(x,z-8)-height(x,z+8)).normalize();
   g.attributes.normal.setXYZ(j*(n+1)+i,normal.x,normal.y,normal.z);
  }
  const mesh=new T.Mesh(g,surface);mesh.position.set(u,0,v);
  scene.add(mesh);return mesh;
 }
 let last="";
 function refresh(s){
  clock.value=s.elapsed;forest(s);
  shadow.visible=s.grounded;
  if(s.grounded){
    shadow.position.set(s.x,ground(s.x,s.z)+.035,s.z);
    shadow.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),new T.Vector3(
      ground(s.x-.5,s.z)-ground(s.x+.5,s.z),1,ground(s.x,s.z-.5)-ground(s.x,s.z+.5)).normalize());
  }
  lake.position.set(s.x,0,s.z);
  const token=Math.floor(s.x/64)+":"+Math.floor(s.z/64);
  if(last===token)return;
  last=token;const alive=new Set();
  function visit(x,z,size){
   const d=Math.max(Math.abs(x+size*.5-s.x),Math.abs(z+size*.5-s.z));
   if(d>28500+size)return;
   if(size>128&&d<size*1.36){
    const h=size/2;visit(x,z,h);visit(x+h,z,h);visit(x,z+h,h);visit(x+h,z+h,h);return;
   }
   const key=[x,z,size].join(":");alive.add(key);
   if(!tiles.has(key))tiles.set(key,tile(x,z,size));
  }
  const scale=8192;
  for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++)visit((Math.floor(s.x/scale)+i)*scale,(Math.floor(s.z/scale)+j)*scale,scale);
  for(const [key,m] of tiles)if(!alive.has(key)){
   m.removeFromParent();m.geometry.dispose();m.children.forEach(c=>c.dispose());tiles.delete(key);
  }
 }
 return refresh;
}
// Wind-blown snow, dust and exhaust puffs. Each sample lives in world coordinates.
export function particles(scene){
 const n=1200,points=[],pos=new T.BufferAttribute(new Float32Array(n*3),3),sizes=new T.BufferAttribute(new Float32Array(n*2),2);
 const g=new T.BufferGeometry();g.setAttribute("position",pos);g.setAttribute("life",sizes);
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,
 vertexShader:`attribute vec2 life; varying float alpha;
 void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(life.x*540./max(.2,-p.z),1.,130.);alpha=life.y;}`,
 fragmentShader:`varying float alpha;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(.88,.94,1.,alpha*(1.-smoothstep(.08,.5,r)));}`});
 const mesh=new T.Points(g,material);mesh.frustumCulled=false;scene.add(mesh);
 const tip=new T.Vector3();let prev=0;
 return (s,rig,dt,reduced)=>{
  mesh.visible=!reduced;if(reduced){points.length=0;return}
  if(s.elapsed<prev)points.length=0;prev=s.elapsed;
  const emit=(x,y,z,r,t,a)=>points.push({x,y,z,r,t,life:t,a,wind:s.wind});
  if(s.throttle>.02)for(const sign of [-1,1]){
   rig.arms[0].parent.localToWorld(tip.set(sign*.237,-.3,.294));
   const count=Math.ceil(dt*95);
   for(let i=0;i<count;i++){
    const f=dt*i/count;emit(tip.x-f*s.vx,tip.y-f*s.vy,tip.z-f*s.vz,.15,4,.6*s.throttle);
   }
  }
  const [id]=district(s.x,s.z);
  if(s.y>regions[id][3]&&s.y<6200)for(let i=0;i<dt*140;i++)emit(s.x+Math.random()*26-13,s.y+Math.random()*9-3,s.z+Math.random()*24-12,.035,1,.85);
  if(s.grounded&&s.speed>2||!s.grounded&&s.glide<6||s.impact>.28){
   const y=ground(s.x,s.z);
   for(let i=0;i<(s.grounded?1:7);i++)emit(s.x+Math.random()-.5,y+.15+Math.random()*.26,s.z+Math.random()-.5,y===0?.47:.24,.55,.74);
  }
  if(!s.grounded&&s.airspeed>65&&Math.abs(s.bank)>.65&&s.mode==="wingsuit"){
   for(const arm of rig.arms){
    arm.localToWorld(tip.set(0,.58,0));emit(tip.x,tip.y,tip.z,.14,.43,.36);
   }
  }
  if(points.length>n)points.splice(0,points.length-n);
  let j=0;
  for(const p of points){
   if((p.life-=dt)<=0)continue;
   const age=p.t-p.life;
   p.x+=p.wind.x*dt;p.z+=p.wind.z*dt;p.y+=(p.wind.y+(p.r<.05?-2:.72))*dt;
   pos.setXYZ(j,p.x,p.y,p.z);sizes.setXY(j,p.r+(p.r<.05?0:age*1.8),p.a*p.life/p.t);points[j++]=p;
  }
  points.length=j;g.setDrawRange(0,j);pos.needsUpdate=sizes.needsUpdate=true;
 };
}
