import {valleyEcology} from "./valley-fit.js";
import {ecology} from "./ecology.js";
import * as T from "three";
import {height,regions,district,clamp,ground,mesas} from "./wilderness.js";
const random=(x,z)=>{const r=Math.sin(x*71.23+z*69.56)*24681;return r-Math.floor(r)};

const snow=new T.Color(0xf3faff),bankTint=new T.Color(0x466559),gravelTint=new T.Color(0x998a70);
// Rock, ground, vegetation accent, bed frequency and wetness in district order.
const finishes=[
 [0x706866,0x687d45,0xb2b86b,.18,.16], // Alpine
 [0x496682,0xaddbe3,0xe5fafb,.31,.65], // Glacier
 [0x535955,0x214739,0x729d49,.27,.43], // Evergreen
 [0xa34c32,0xcd7341,0xf4b973,.12,.02], // Red rock
 [0x857056,0x60a457,0xffdf9c,.22,.42], // Tropical islands
 [0x2d2930,0x453a3d,0x9c5236,.4,.34], // Volcanic
 [0x405567,0x3e715c,0x91a477,.19,.8], // Fjords
 [0xc78d57,0xe4b56c,0xfbe4a9,.052,0], // Dunes
 [0x44534c,0x155239,0x599340,.33,.8], // Rainforest
 [0x756f68,0x9a865b,0xc0b994,.22,.15], // Tundra
 [0xd0b89b,0x899754,0xc4bd72,.152,.21], // Mediterranean
 [0x414053,0x92867f,0xbca79b,.23,.12], // High Himalaya
 [0x974c39,0xa46745,0xe09c65,.075,.04], // Monuments
 [0x625e56,0x687848,0x9d815d,.25,.47], // Highlands
 [0x3e514f,0x285b45,0x76a953,.32,.76], // Cloud forest
 [0x467792,0x8dbdd5,0xb2edf6,.42,.67], // Ice canyon
 [0x746960,0x59814d,0xb6c178,.15,.52], // Archipelago
 [0x854638,0xb2694b,0xd49965,.092,.08], // Badlands
 [0x756863,0x748b47,0xc6b959,.16,.23], // Mountain villages
 [0x363e4e,0x48594f,0x817c6e,.29,.88] // Storm peaks
].map(([r,g,a,f,w])=>({rock:new T.Color(r),grass:new T.Color(g),accent:new T.Color(a),freq:f,wet:w}));
export function landscape(scene,airLight){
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
   shader.vertexShader="attribute vec4 geology; varying vec4 bedInfo; varying vec3 worldP;\n"+shader.vertexShader.replace("#include <begin_vertex>",
    "#include <begin_vertex>\nbedInfo=geology;worldP=(modelMatrix*vec4(position,1.)).xyz;");
   shader.fragmentShader="varying vec4 bedInfo; varying vec3 worldP; uniform sampler2D grain;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
    #include <color_fragment>
    vec3 upWorld=normalize(inverseTransformDirection(vNormal,viewMatrix));
    vec2 uvRock=worldP.xz+worldP.y*vec2(.58,.73);
    float strata=texture2D(grain,uvRock*.00042).r+texture2D(grain,uvRock*.0032).r;
    float rangeM=length(cameraPosition-worldP);
    float footprint=max(length(dFdx(uvRock)),length(dFdy(uvRock)));
    float micro=(1.-smoothstep(.65,5.,footprint))*(1.-smoothstep(380.,2200.,rangeM));
    float grains=texture2D(grain,uvRock*.08).r+texture2D(grain,uvRock*.42).r;
    float detail=mix(1.58,grains,micro);
    float bed=worldP.y*bedInfo.x+worldP.x*.013+worldP.z*.009+strata*4.2;
    float layers=sin(bed)+.45*sin(3.1*bed)+.23*sin(7.6*bed);
    float cliff=1.-smoothstep(.24,.67,abs(upWorld.y));
    // Break up the distant forest floor with clustered, world-anchored crowns.
    float grove=texture2D(grain,worldP.xz*.000063).r;
    float masses=smoothstep(2100.,4400.,rangeM)*(1.-smoothstep(8500.,19500.,rangeM));
    float crowns=texture2D(grain,worldP.xz*.00065).r;
    float wood=(1.+.23*masses)*bedInfo.w*smoothstep(.65,.93,grove*.65+crowns*.35)*smoothstep(75.,420.,length(cameraPosition-worldP));
    diffuseColor.rgb*=mix(vec3(1.),vec3(.32,.58,.46)+.23*(crowns-.72),wood);
    float cracks=smoothstep(.73,.96,abs(sin(bed*.37+strata*.62)));
    float closeRock=1.-smoothstep(140.,1700.,length(cameraPosition-worldP));
    float structure=1.-smoothstep(1100.,7100.,rangeM);
    float macroBed=sin(bed*.31)+.24*sin(bed*.71);
    float fineShelf=smoothstep(-.6,.94,layers+.28*detail)*(1.-smoothstep(.6,3.,fwidth(bed)));
    float broadShelf=smoothstep(-.66,.92,macroBed)*(1.-smoothstep(.9,5.,fwidth(bed*.31)));
    float shelf=mix(.50,mix(broadShelf,fineShelf,closeRock),.44*structure);
    diffuseColor.rgb*=mix(vec3(.81,.85,.94),vec3(1.17,1.12,1.04),shelf*cliff+.42*(1.-cliff));
    float occlusion=.11*cracks*cliff*closeRock+.09*(1.-broadShelf)*cliff*structure;
    diffuseColor.rgb*=1.-occlusion;
    diffuseColor.rgb*=1.+cliff*layers*.055*(1.-smoothstep(220.,900.,length(cameraPosition-worldP)));
    diffuseColor.rgb*=clamp(.98+.57*(strata-1.58)+.42*(detail-1.58),.5,1.25);
   `);
   shader.fragmentShader=shader.fragmentShader.replace("#include <roughnessmap_fragment>",`
     #include <roughnessmap_fragment>
     float dryGrain=(grains-1.58)*micro*.13;
     roughnessFactor=clamp(.91-.34*bedInfo.y-.22*bedInfo.z+dryGrain,.29,1.);
   `).replace("#include <normal_fragment_maps>",`
     #include <normal_fragment_maps>
     vec3 bump=closeRock>0.?texture2D(grain,uvRock*.06).rgb-.5:vec3(0.);
     float reliefStrength=micro*mix(.13,.39,cliff)*(1.-bedInfo.z*.61);
     normal=normalize(normal+(bump.x-.29)*vec3(.58,.24,-.59)*reliefStrength);
   `);
   airLight?.apply(shader,"worldP");
 };
 const shadow=new T.Mesh(new T.CircleGeometry(1,24),new T.MeshBasicMaterial({color:0x152237,transparent:true,opacity:.19,depthWrite:false}));
 shadow.rotation.x=-Math.PI/2;shadow.scale.set(.47,.79,1);scene.add(shadow);
 const tiles=new Map(),forest=ecology(scene),clock={value:0};
 const waterTint=new T.Color();
 const lake=new T.Mesh(new T.PlaneGeometry(94000,94000),new T.MeshPhongMaterial({color:0x196580,shininess:60}));
 lake.material.onBeforeCompile=shader=>{
  shader.uniforms.time=clock;
  shader.vertexShader="varying vec2 waterCoord; varying vec3 waterP;\n"+shader.vertexShader.replace("#include <begin_vertex>",
    "#include <begin_vertex>\nwaterP=(modelMatrix*vec4(position,1.)).xyz;waterCoord=waterP.xz;");
  shader.fragmentShader="uniform float time; varying vec2 waterCoord; varying vec3 waterP;\n"+shader.fragmentShader.replace("#include <normal_fragment_maps>",`
    #include <normal_fragment_maps>
    float footprint=max(length(dFdx(waterCoord)),length(dFdy(waterCoord)));
    float fine=1.-smoothstep(.5,4.,footprint);
    float waves=sin(waterCoord.x*.075+time*.8+sin(waterCoord.y*.023));
    waves+=.46*sin(dot(waterCoord,vec2(.018,.035))+time*.54);
    float ripple=waves+fine*(sin(waterCoord.y*.6+time*2.+sin(waterCoord.x*.23))+sin(dot(waterCoord,vec2(.7,.92))+time*3.));
    normal=normalize(normal+vec3(.035*ripple,.023*waves+.043*fine*sin(waterCoord.x*.41+time),0.));
  `);
  shader.fragmentShader=shader.fragmentShader.replace("#include <opaque_fragment>",`
    float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
    outgoingLight=mix(outgoingLight,vec3(.41,.69,.88),edge*.72);
    outgoingLight+=vec3(.24,.32,.3)*fine*smoothstep(2.54,2.95,ripple);
    #include <opaque_fragment>`);
  airLight?.apply(shader,"waterP");
 };
 // Draw the expensive water only in pixels left visible by opaque terrain.
 lake.renderOrder=1;
 lake.rotation.x=-Math.PI/2;scene.add(lake);
 function tile(u,v,size,n,edges){
  const cell=size/n,p=[],colors=[],geology=[],normals=[],index=[],tint=new T.Color(),stone=new T.Color(),accent=new T.Color();
  function vertex(x,z){
   const h=height(x,z);
   const [a,b,k]=district(x,z),line=regions[a][3]*(1-k)+regions[b][3]*k;
   // Sample across tile boundaries at the same world scale for lighting and tint.
   const dx=height(x-8,z)-height(x+8,z),dz=height(x,z-8)-height(x,z+8);
   const length=Math.hypot(dx,16,dz),slope=Math.hypot(dx,dz)/16;
   // Snow settles on shoulders and ledges, leaving steep faces exposed.
   const ice=clamp((h-line)/160+.45+random(x,z)*.3-slope*.53)*clamp(1.65-slope*.84);
   const A=finishes[a],B=finishes[b];
   const patch=.5+.22*Math.sin(x/99+Math.sin(z/83))+.18*Math.cos(z/64+x/148)+.1*Math.sin(x/24-z/36);
   const shore=clamp(1-h/29)*clamp(1-slope);
   stone.copy(A.rock).lerp(B.rock,k);
   accent.copy(A.accent).lerp(B.accent,k);
   tint.copy(A.grass).lerp(B.grass,k).lerp(accent,clamp(.68*patch*patch+shore))
     .lerp(stone,clamp((slope-.28)*.93)).lerp(snow,ice);
   const plateau=mesas(x,z),habitat=valleyEcology(plateau,x,z);
   if(plateau?.referenceRoute){
     const gravel=clamp((slope-.32)/.25)*clamp((.92-slope)/.28);
     const strata=.58+.19*Math.sin(h/10.8+x/41+z/57)+.08*Math.sin(h/4.6+x/26);
     tint.lerp(gravelTint,gravel*.33*(1-ice));
     tint.multiplyScalar(1-clamp((slope-.64)/.74)*.17*strata*(1-ice));
   }
   const wet=clamp(T.MathUtils.lerp(A.wet,B.wet,k)+(habitat?.bank??0)*.22);
   if(habitat){tint.lerp(bankTint,habitat.bank*.24*(1-ice));
     tint.lerp(gravelTint,habitat.path*.61);}
   geology.push(T.MathUtils.lerp(A.freq,B.freq,k),wet,ice,clamp(T.MathUtils.lerp(regions[a][4],regions[b][4],k)*(1+(habitat?.groves??0)*.55))*clamp(1.4-slope*1.6)*clamp((line-h-60)/150));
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
  g.setAttribute("geology",new T.Float32BufferAttribute(geology,4));
  g.setAttribute("normal",new T.Float32BufferAttribute(normals,3));g.setIndex(index);
  const mesh=new T.Mesh(g,surface);mesh.position.set(u,0,v);
  mesh.receiveShadow=size<=2048;mesh.castShadow=size<=512;
  if(mesh.castShadow){
   g.computeBoundingBox();
   const {min,max}=g.boundingBox;
   mesh.userData.terrainBounds={min:[min.x+u,min.y,min.z+v],max:[max.x+u,max.y,max.z+v]};
  }
  scene.add(mesh);return mesh;
 }
 let last="";
 let shadowEpoch=0;
 function refresh(s){
  clock.value=s.elapsed;forest(s);
  const [a,b,f]=district(s.x,s.z);
  const sea=id=>id===4?0x138f96:id===16?0x126980:id===6?0x21435a:id===10?0x197f99:0x1c5b70;
  lake.material.color.setHex(sea(a)).lerp(waterTint.setHex(sea(b)),f);
  shadow.visible=s.grounded;
  if(s.grounded){
    shadow.position.set(s.x,ground(s.x,s.z)+.035,s.z);
    shadow.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),new T.Vector3(
      ground(s.x-.5,s.z)-ground(s.x+.5,s.z),1,ground(s.x,s.z-.5)-ground(s.x,s.z+.5)).normalize());
  }
  lake.position.set(s.x,0,s.z);
  const token=Math.floor(s.x/64)+":"+Math.floor(s.z/64);
  if(last===token)return;
  last=token;shadowEpoch++;const alive=new Set(),leaves=[],rows=new Map(),columns=new Map();
  function register(lines,line,start,cell,n){
   if(!lines.has(line))lines.set(line,new Set());
   const points=lines.get(line);
   for(let i=0;i<=n;i++)points.add(start+i*cell);
  }
  function visit(x,z,size){
   const d=Math.max(Math.abs(x+size*.5-s.x),Math.abs(z+size*.5-s.z));
   if(d>28500+size)return;
   const ahead=s.airspeed<125?d:Math.max(Math.abs(x+size*.5-s.x-(s.vx||0)*.7),Math.abs(z+size*.5-s.z-(s.vz||0)*.7));
   if(size>128&&Math.min(d,ahead)<size*1.36){
    const h=size/2;visit(x,z,h);visit(x+h,z,h);visit(x,z+h,h);visit(x+h,z+h,h);return;
   }
   // Retain the 64 m lattice under visible towns, including the coarse outer rings.
   // Keep exposed valley faces in the 32 m lattice while the next ring uses 64 m.
   // Powers of two share boundary vertices through the existing coarse/fine fan.
   const nearValley=d<=2050+size*.5;
   const n=size<=1024?16:nearValley?Math.min(64,size/32):
     d<=6100+size*.5?size/64:d<13200+size*.5?16:8,cell=size/n;
   leaves.push({x,z,size,n,cell});
   for(const d of [0,size]){
    register(columns,x+d,z,cell,n);register(rows,z+d,x,cell,n);
   }
  }
  // Transition vertices come from neighboring tiles at finer spacing.
  // Iterate the sorted subsection of the shared line intersecting this edge.
  function extras(points,start,cell,n){
   const result=[];
   if(!points.sorted)points.sorted=Array.from(points).sort((a,b)=>a-b);
   const values=points.sorted;
   let lo=0,hi=values.length;
   while(lo<hi){
    const mid=(lo+hi)>>>1;
    if(values[mid]<=start)lo=mid+1;else hi=mid;
   }
   for(let i=lo;i<values.length&&values[i]<start+cell*n;i++){
    const t=values[i];
    const q=(t-start)/cell;
    if(q>0&&q<n&&!Number.isInteger(q))(result[Math.floor(q)]??=[]).push(t);
   }

   return result;
  }
  const scale=8192;
  for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++)visit((Math.floor(s.x/scale)+i)*scale,(Math.floor(s.z/scale)+j)*scale,scale);
  // Determine all visible neighbors before building any transition geometry.
  for(const {x,z,size,n,cell} of leaves){
   const edges=[extras(columns.get(x),z,cell,n),extras(rows.get(z+size),x,cell,n),
    extras(columns.get(x+size),z,cell,n),extras(rows.get(z),x,cell,n)];
   const key=[x,z,size,n,JSON.stringify(edges)].join(":");alive.add(key);
   if(!tiles.has(key))tiles.set(key,tile(x,z,size,n,edges));
  }
  for(const [key,m] of tiles)if(!alive.has(key)){
   m.removeFromParent();m.geometry.dispose();m.children.forEach(c=>c.dispose());tiles.delete(key);
  }
 }
 refresh.shadowEpoch=()=>shadowEpoch;
 refresh.shadowCasters=intersects=>{
  for(const mesh of tiles.values()){
   const bounds=mesh.userData.terrainBounds;
   if(bounds)mesh.castShadow=intersects(bounds);
  }
 };
 refresh.dispose=()=>grain.dispose();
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
 let prev=0;
 return (s,dt,reduced)=>{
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
  if(points.length>n)points.splice(0,points.length-n);
  let j=0;
  for(const p of points){
   if((p.life-=dt)<=0)continue;
   const age=p.t-p.life;
   p.x+=p.wind.x*dt;p.z+=p.wind.z*dt;p.y+=(p.wind.y+(p.r<.05?-2:.72))*dt;
   pos.setXYZ(j,p.x,p.y,p.z);sizes.setXY(j,p.r+(p.r<.05?0:age*1.8),p.a*p.life/p.t);points[j++]=p;
  }
  points.length=j;g.setDrawRange(0,j);mesh.visible=j>0;
  if(j)for(const attribute of [pos,sizes]){
   attribute.clearUpdateRanges();attribute.addUpdateRange(0,j*attribute.itemSize);attribute.needsUpdate=true;
  }
 };
}
