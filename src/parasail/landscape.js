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
    float bed=worldP.y*.18+worldP.x*.063+worldP.z*.043+strata*2.1;
    float layers=sin(bed)+.45*sin(3.1*bed)+.23*sin(7.6*bed);
    float cliff=1.-smoothstep(.24,.67,abs(normalize(inverseTransformDirection(vNormal,viewMatrix)).y));
    diffuseColor.rgb*=1.+cliff*layers*.092*(1.-smoothstep(220.,900.,length(cameraPosition-worldP)));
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
 function tile(u,v,size,n,edges){
  const cell=size/n,p=[],colors=[],normals=[],index=[],tint=new T.Color();
  function vertex(x,z){
   const h=height(x,z);
   const [a,b,k]=district(x,z),line=regions[a][3]*(1-k)+regions[b][3]*k;
   // Sample across tile boundaries at the same world scale for lighting and tint.
   const dx=height(x-8,z)-height(x+8,z),dz=height(x,z-8)-height(x,z+8);
   const length=Math.hypot(dx,16,dz),slope=Math.hypot(dx,dz)/16;
   // Snow settles on shoulders and ledges, leaving steep faces exposed.
   const ice=clamp((h-line)/160+.45+random(x,z)*.3-slope*.53)*clamp(1.65-slope*.84);
   tint.copy(hues[a]).lerp(hues[b],k).lerp(rock,clamp(slope-.34)*.86).lerp(snow,ice);
   tint.multiplyScalar(.8+.09*random(x,z)+.05*Math.cos(h*.22));
   p.push(x-u,h,z-v);colors.push(tint.r,tint.g,tint.b);
   normals.push(dx/length,16/length,dz/length);
   return p.length/3-1;
  }
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++)vertex(u+i*cell,v+j*cell);
  // Insert the adjacent fine edge into the coarse face. Only transition cells
  // need a fan, including corner cells that meet two finer neighbors.
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const l=j*(n+1)+i,x=u+i*cell,z=v+j*cell;
   const west=i===0&&edges[0][j],south=j===n-1&&edges[1][i];
   const east=i===n-1&&edges[2][j],north=j===0&&edges[3][i];
   if(!(west||south||east||north)){
    index.push(l,l+n+1,l+1,l+1,l+n+1,l+n+2);continue;
   }
   const ring=[l];
   if(west)for(const t of west)ring.push(vertex(x,t));
   ring.push(l+n+1);
   if(south)for(const t of south)ring.push(vertex(t,z+cell));
   ring.push(l+n+2);
   if(east)for(let k=east.length-1;k>=0;k--)ring.push(vertex(x+cell,east[k]));
   ring.push(l+1);
   if(north)for(let k=north.length-1;k>=0;k--)ring.push(vertex(north[k],z));
   const center=vertex(x+cell/2,z+cell/2);
   for(let k=0;k<ring.length;k++)index.push(center,ring[k],ring[(k+1)%ring.length]);
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(p,3));
  g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  g.setAttribute("normal",new T.Float32BufferAttribute(normals,3));g.setIndex(index);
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
  last=token;const alive=new Set(),leaves=[],rows=new Map(),columns=new Map();
  function register(lines,line,start,cell,n){
   if(!lines.has(line))lines.set(line,new Set());
   const points=lines.get(line);
   for(let i=0;i<=n;i++)points.add(start+i*cell);
  }
  function visit(x,z,size){
   const d=Math.max(Math.abs(x+size*.5-s.x),Math.abs(z+size*.5-s.z));
   if(d>28500+size)return;
   if(size>128&&d<size*1.36){
    const h=size/2;visit(x,z,h);visit(x+h,z,h);visit(x,z+h,h);visit(x+h,z+h,h);return;
   }
   const n=size<=4096?16:8,cell=size/n;
   leaves.push({x,z,size,n,cell});
   for(const d of [0,size]){
    register(columns,x+d,z,cell,n);register(rows,z+d,x,cell,n);
   }
  }
  function extras(points,start,cell,n){
   const result=[];
   for(const t of points){
    const q=(t-start)/cell;
    if(q>0&&q<n&&!Number.isInteger(q))(result[Math.floor(q)]??=[]).push(t);
   }
   for(const list of result)if(list)list.sort((a,b)=>a-b);
   return result;
  }
  const scale=8192;
  for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++)visit((Math.floor(s.x/scale)+i)*scale,(Math.floor(s.z/scale)+j)*scale,scale);
  // Determine all visible neighbors before building any transition geometry.
  for(const {x,z,size,n,cell} of leaves){
   const edges=[extras(columns.get(x),z,cell,n),extras(rows.get(z+size),x,cell,n),
    extras(columns.get(x+size),z,cell,n),extras(rows.get(z),x,cell,n)];
   const key=[x,z,size,JSON.stringify(edges)].join(":");alive.add(key);
   if(!tiles.has(key))tiles.set(key,tile(x,z,size,n,edges));
  }
  for(const [key,m] of tiles)if(!alive.has(key)){
   m.removeFromParent();m.geometry.dispose();m.children.forEach(c=>c.dispose());tiles.delete(key);
  }
 }
 return refresh;
}
// Wind-blown snow and dust. Each sample lives in world coordinates.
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
  const [id]=district(s.x,s.z);
  if(s.y>regions[id][3]&&s.y<6200)for(let i=0;i<dt*140;i++)emit(s.x+Math.random()*26-13,s.y+Math.random()*9-3,s.z+Math.random()*24-12,.035,1,.85);
  if(s.flow>.24&&!reduced){
   const a=s.elapsed*13;
   emit(s.x+Math.cos(a)*8,s.y+Math.sin(a*2)*4,s.z+Math.sin(a)*8,.29,.8,.18*s.flow);
  }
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
