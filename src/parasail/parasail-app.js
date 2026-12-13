import {prepareBoxFrustum} from "nexusengine/domains/render/visibility";
import {ridgeField,flightClearance,scanLift} from "./ridge-field.js";
import {createFlightLog} from "./flight-log.js";
import * as THREE from "three";
import {createParasailState,advanceParasail,terrainHeight,windAt} from "./parasail-flight-sim.js";
import {createCloudComboDomain} from "../domains/parasailing/cloud-combo/combo-domain.js";
import {createCloudComboVisualKit} from "../visual/cloud-combo/cloud-combo-cloud-kit.js";
import {createDiveSlingshotService} from "../domains/parasailing/slingshot/slingshot-service.js";
const $=id=>document.getElementById(id);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const hash=(x,z)=>{const r=Math.sin(x*127.1+z*311.7)*43758.5453;return r-Math.floor(r);};

function createMountains(scene){
  const geometry=new THREE.BufferGeometry();
  const field=ridgeField(),colors=[];
  const green=new THREE.Color("#386355"),rock=new THREE.Color("#93887a"),snow=new THREE.Color("#e6e5d9");
  const color=new THREE.Color();
  for(let i=0;i<field.positions.length;i+=3){
    const x=field.positions[i],h=field.positions[i+1],z=field.positions[i+2];
    const stratum=h+120*Math.sin(.008*x+.002*z);
    color.copy(green).lerp(rock,clamp((stratum-310)/950,0,1))
      .lerp(snow,clamp((stratum-1100)/590,0,1));
    color.multiplyScalar(.82+hash(x,z)*.25);
    colors.push(color.r,color.g,color.b);
  }
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(field.positions,3));
  geometry.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  const index=new THREE.BufferAttribute(new Uint32Array(field.tiles.reduce((s,t)=>s+t.indices.length,0)),1);
  let offset=0;
  for(const tile of field.tiles){index.array.set(tile.indices,offset);offset+=tile.indices.length;}
  geometry.setIndex(index.setUsage(THREE.DynamicDrawUsage));geometry.computeVertexNormals();
  const mountain=new THREE.Mesh(geometry,new THREE.MeshLambertMaterial({vertexColors:true}));
  mountain.receiveShadow=true;scene.add(mountain);
  const clip=new THREE.Matrix4();
  let visible=field.tiles.length;
  function update(camera){
    camera.updateMatrixWorld();
    const inside=prepareBoxFrustum(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).elements);
    let changed=false;
    for(const t of field.tiles){
      const dx=Math.max(0,t.min[0]-camera.position.x,camera.position.x-t.max[0]);
      const dz=Math.max(0,t.min[2]-camera.position.z,camera.position.z-t.max[2]);
      // Distance to the closest point, with 500 m hysteresis when turning back.
      const cutoff=t.show===t.farIndices?4500:5000;
      const show=!inside(t)?null:t.farIndices&&dx*dx+dz*dz>cutoff*cutoff?t.farIndices:t.indices;
      if(t.show!==show){changed=true;t.show=show;}
    }
    if(!changed)return inside;
    visible=0;let count=0;
    for(const t of field.tiles)if(t.show){
      visible++;index.array.set(t.show,count);count+=t.show.length;
    }
    geometry.setDrawRange(0,count);
    index.clearUpdateRanges();
    if(count)index.addUpdateRange(0,count);
    index.needsUpdate=true;return inside;
  }
  const sea=new THREE.Mesh(new THREE.PlaneGeometry(17800,27000),
    new THREE.MeshStandardMaterial({color:"#426c73",roughness:.43,transparent:true,opacity:.83,depthWrite:false}));
  sea.rotation.x=-Math.PI/2;sea.position.set(0,-80,-11000);
  scene.add(sea);
  // Three distant mountainous silhouettes prevent the geography from ending at a hard horizon.
  const far=[];
  for(let layer=0;layer<3;layer++){
    const points=[],tris=[];
    const count=85,width=22000;
    for(let i=0;i<count;i++){
      const x=(i/(count-1)-.5)*width;
      const h=920+layer*420+310*Math.sin(i*.22+layer*1.1)+180*Math.sin(i*.47+layer);
      points.push(x,-400,-25000-layer*4400,x,h,-25000-layer*4400);
      if(i<count-1){const a=i*2;tris.push(a,a+1,a+2,a+1,a+3,a+2);}
    }
    const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(points,3));g.setIndex(tris);g.computeVertexNormals();
    const m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({color:["#8da3a1","#aab8b5","#c2c9c3"][layer],side:THREE.DoubleSide}));
    scene.add(m);far.push(m);
  }
  return {mountain,sea,far,update,field,get visible(){return visible;}};
}
function createClouds(scene){
  const clouds=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),
    new THREE.MeshLambertMaterial({color:"#f7f2e4",transparent:true,opacity:.55,depthWrite:false}),420);
  const object=new THREE.Object3D(),cluster=[];
  for(let c=0;c<84;c++){
    const cx=(hash(c,9)-.5)*12500,cz=1500-hash(c,18)*24000,cy=600+hash(c,21)*1650;
    const matrices=[];
    for(let j=0;j<5;j++){
      object.position.set(cx+(hash(c,j+11)-.5)*250,cy+(hash(c+5,j)-.5)*55,cz+(hash(c,j+41)-.5)*230);
      const size=45+hash(c+16,j+19)*110;
      object.scale.set(size*1.8,size*.36,size*.8);object.updateMatrix();matrices.push(object.matrix.clone());
    }
    cluster.push({min:[cx-410,cy-90,cz-250],max:[cx+410,cy+90,cz+250],matrices});
  }
  clouds.frustumCulled=false;scene.add(clouds);
  return inside=>{
    let i=0;
    for(const group of cluster)if(inside(group))for(const matrix of group.matrices)clouds.setMatrixAt(i++,matrix);
    clouds.count=i;clouds.instanceMatrix.needsUpdate=true;
  };
}
function createCanopyRider(){
  const root=new THREE.Group();
  const canopy=new THREE.Group();canopy.name="parasail-wing";
  const vertices=[],colors=[],indices=[];
  const nx=28,nz=10;
  for(let ix=0;ix<=nx;ix++)for(let iz=0;iz<=nz;iz++){
    const u=ix/nx*2-1,v=iz/nz*2-1;
    const chord=Math.sqrt(Math.max(.08,1-u*u));
    const x=u*23,y=16+7*chord-6*Math.pow(Math.abs(u),1.8)+1.8*Math.cos(v*Math.PI/2);
    const z=v*(8.2*chord)+3.3*Math.abs(u);
    vertices.push(x,y,z);
    const palette=["#f3d59a","#f2a369","#ea704e","#e4ece5","#75bbc0"];
    const band=Math.min(4,Math.floor((u+1)*2.5));
    const color=new THREE.Color(palette[band]);
    color.multiplyScalar(.86+.14*chord);
    colors.push(color.r,color.g,color.b);
    if(ix<nx&&iz<nz){
      const a=ix*(nz+1)+iz,b=a+1,c=a+nz+1,d=c+1;
      indices.push(a,b,c,b,d,c);
    }
  }
  const fabric=new THREE.BufferGeometry();fabric.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
  fabric.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));fabric.setIndex(indices);fabric.computeVertexNormals();
  canopy.add(new THREE.Mesh(fabric,new THREE.MeshStandardMaterial({
    vertexColors:true,side:THREE.DoubleSide,roughness:.91,metalness:0,emissive:"#402719",emissiveIntensity:.07
  })));
  const lines=[];
  for(const x of [-20,-14,-7,0,7,14,20]){
    const topY=16+7*Math.sqrt(Math.max(.08,1-x*x/529))-6*Math.pow(Math.abs(x/23),1.8);
    lines.push(x,topY,0,Math.sign(x)*2.1,-3.3,.6);
  }
  const rope=new THREE.BufferGeometry();
  rope.setAttribute("position",new THREE.Float32BufferAttribute(lines,3));
  canopy.add(new THREE.LineSegments(rope,new THREE.LineBasicMaterial({color:"#eef1e1",transparent:true,opacity:.72})));
  const rider=new THREE.Group();
  const suit=new THREE.MeshStandardMaterial({color:"#1e394a",roughness:.82});
  const vest=new THREE.MeshStandardMaterial({color:"#f2a16b",roughness:.75});
  const skin=new THREE.MeshStandardMaterial({color:"#b88c72",roughness:.8});
  const helmet=new THREE.MeshStandardMaterial({color:"#e9eddf",roughness:.36});
  const torso=new THREE.Mesh(new THREE.CapsuleGeometry(1.8,4.4,5,10),suit);
  torso.position.y=-6;rider.add(torso);
  const harness=new THREE.Mesh(new THREE.BoxGeometry(4.5,2.7,3),vest);harness.position.y=-5.2;rider.add(harness);
  const head=new THREE.Mesh(new THREE.SphereGeometry(1.8,12,10),helmet);head.position.y=-.6;rider.add(head);
  const visor=new THREE.Mesh(new THREE.BoxGeometry(2.6,1.2,.4),suit);visor.position.set(0,-.4,-1.5);rider.add(visor);
  for(const sign of [-1,1]){
    const arm=new THREE.Mesh(new THREE.CapsuleGeometry(.6,4.4,3,7),skin);
    arm.position.set(sign*2.3,-5,0);arm.rotation.z=sign*.45;rider.add(arm);
    const leg=new THREE.Mesh(new THREE.CapsuleGeometry(.74,4.4,3,7),suit);
    leg.position.set(sign*1.1,-11,1);leg.rotation.x=-.26;leg.rotation.z=sign*.12;rider.add(leg);
  }
  root.add(canopy,rider);
  return {root,canopy,rider};
}
function createWindStreaks(scene){
  const count=300;
  const cylinder=new THREE.CylinderGeometry(.26,.67,1,5,1,true);
  const material=new THREE.MeshBasicMaterial({color:"#ffffff",transparent:true,opacity:.7,depthWrite:false});
  const mesh=new THREE.InstancedMesh(cylinder,material,count);
  mesh.frustumCulled=false;
  const colors=[new THREE.Color("#bcefe9"),new THREE.Color("#91d9ed"),new THREE.Color("#f2c38c")];
  const dummy=new THREE.Object3D(),axis=new THREE.Vector3(0,1,0),vector=new THREE.Vector3();
  const seeds=Array.from({length:count},(_,i)=>{
    const angle=hash(i,1)*Math.PI*2;
    const radius=40+Math.sqrt(hash(i,2))*(i<130?1100:4000);
    return {x:Math.cos(angle)*radius,z:Math.sin(angle)*radius-320,
      height:i<130?65+hash(i,3)*550:25+hash(i,3)*180,
      offset:(hash(i,4)-.5)*550,length:20+hash(i,5)*76};
  });
  scene.add(mesh);
  const box={min:[0,0,0],max:[0,0,0]};
  function update(state,inside){
    let written=0;
    for(let i=0;i<count;i++){
      const seed=seeds[i],x=state.x+seed.x,z=state.z+seed.z-(state.elapsed*14%200);
      const y=Math.max(terrainHeight(x,z)+seed.height,state.y+seed.offset);
      box.min[0]=x-120;box.min[1]=y-120;box.min[2]=z-120;
      box.max[0]=x+120;box.max[1]=y+120;box.max[2]=z+120;
      if(!inside(box))continue;
      const w=windAt(x,y,z,state.elapsed);
      vector.set(w.x,w.y*(i%4===0?3:1.8),w.z).normalize();
      dummy.position.set(x,y,z);
      dummy.quaternion.setFromUnitVectors(axis,vector);
      const length=seed.length+(Math.max(0,w.lift)*7);
      dummy.scale.set(i<130?.85:1.5,length,1);
      dummy.updateMatrix();mesh.setMatrixAt(written,dummy.matrix);mesh.setColorAt(written++,colors[i%3]);
    }
    mesh.count=written;mesh.instanceMatrix.needsUpdate=true;
    if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  }
  return {mesh,update};
}
function createRouteVisuals(scene,routes){
  const records=[];
  for(const route of routes){
    const marker=new THREE.Group();marker.position.set(route.x,route.y,route.z);
    const glow=new THREE.Mesh(new THREE.TorusGeometry(route.radius,3.4,7,60),
      new THREE.MeshBasicMaterial({color:"#c4f0dc",transparent:true,opacity:.67,depthWrite:false}));
    const inner=new THREE.Mesh(new THREE.TorusGeometry(route.radius*.77,1.0,6,60),
      new THREE.MeshBasicMaterial({color:"#f0d69d",transparent:true,opacity:.52,depthWrite:false}));
    marker.add(glow,inner);scene.add(marker);records.push(marker);
  }
  return {records,update(index,time){
    records.forEach((marker,i)=>{
      marker.visible=i>=index;
      marker.scale.setScalar(i===index?1+Math.sin(time*1.8)*.018:1);
      marker.children[0].material.opacity=i===index?.77:.22;
    });
  }};
}
function controls(){
  const keys=new Set(),pointer=new Set(),listeners=new AbortController();
  const kd=e=>{if(e.target instanceof HTMLSelectElement)return;if(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Space"].includes(e.code))e.preventDefault();keys.add(e.code);};
  const ku=e=>keys.delete(e.code),blur=()=>keys.clear();
  addEventListener("keydown",kd);addEventListener("keyup",ku);addEventListener("blur",blur);
  for(const button of document.querySelectorAll("[data-control]")){
    const type=button.dataset.control;
    const down=e=>{e.preventDefault();button.setPointerCapture?.(e.pointerId);pointer.add(type);button.classList.add("active");};
    const up=()=>{pointer.delete(type);button.classList.remove("active");};
    const {signal}=listeners;
    button.addEventListener("pointerdown",down,{signal});button.addEventListener("pointerup",up,{signal});
    button.addEventListener("pointercancel",up,{signal});button.addEventListener("lostpointercapture",up,{signal});
  }
  return {read:()=>({
    turn:Number(keys.has("KeyD")||keys.has("ArrowRight")||pointer.has("right"))-
      Number(keys.has("KeyA")||keys.has("ArrowLeft")||pointer.has("left")),
    lift:Number(keys.has("KeyW")||keys.has("ArrowUp")||pointer.has("up"))-
      Number(keys.has("KeyS")||keys.has("ArrowDown")||pointer.has("down")),
    brake:keys.has("ShiftLeft")||keys.has("ShiftRight")||pointer.has("brake"),
    collapse:keys.has("Space")||pointer.has("boost")
  }),dispose(){
    listeners.abort();removeEventListener("keydown",kd);removeEventListener("keyup",ku);removeEventListener("blur",blur);
  }};
}
export function startParasail(){
  const renderer=new THREE.WebGLRenderer({canvas:$("game"),antialias:true,powerPreference:"high-performance"});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.6));
  renderer.setSize(innerWidth,innerHeight,false);
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.22;
  const scene=new THREE.Scene();
  scene.background=new THREE.Color("#9abec4");
  scene.fog=new THREE.FogExp2("#9cb8bb",.000038);
  const camera=new THREE.PerspectiveCamera(67,innerWidth/innerHeight,0.4,47000);
  const light=new THREE.DirectionalLight("#ffe0b2",2.75);light.position.set(-2200,4500,-2500);
  scene.add(light,new THREE.HemisphereLight("#cce5f3","#547060",2));
  const mountains=createMountains(scene),updateClouds=createClouds(scene),log=createFlightLog();
  const ground=mountains.field.ground;
  const sky=new THREE.Mesh(new THREE.SphereGeometry(42000,32,16),new THREE.ShaderMaterial({
    side:THREE.BackSide,depthWrite:false,
    vertexShader:`varying vec3 ray;
    void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 ray;
    void main(){
      vec3 d=normalize(ray);
      float light=max(0.,dot(d,normalize(vec3(-.52,.115,-1.))));
      vec3 c=mix(vec3(.93,.83,.68),vec3(.15,.46,.68),smoothstep(-.05,.54,d.y));
      c+=vec3(.36,.24,.12)*pow(light,18.)+vec3(.44,.46,.42)*smoothstep(.9994,.99985,light);
      gl_FragColor=vec4(c,1.);
    }`
  }));
  sky.renderOrder=1;scene.add(sky);
  const canopy=createCanopyRider();scene.add(canopy.root);
  const ribbons=createWindStreaks(scene);
  const combos=createCloudComboDomain({heightAt:terrainHeight});
  const slingshot=createDiveSlingshotService();
  const comboClouds=createCloudComboVisualKit(scene,combos.zones);
  const input=controls();
  let target=null;
  const destination=$("destination");
  function selectTarget(zone){
    target=zone;
    comboClouds.highlight(zone?.id);
  }
  destination.onchange=()=>selectTarget(combos.zones.find(z=>z.id===destination.value)??null);
  function routeChoices(){
    const visited=new Set(combos.snapshot().cloudsVisited);
    destination.replaceChildren(new Option("Nearest unvisited cloud",""));
    for(const zone of combos.zones){
      if(visited.has(zone.id))continue;
      const range=Math.hypot(zone.x-flight.x,zone.y-flight.y,zone.z-flight.z);
      const dy=Math.round(zone.y-flight.y);
      const detail=(range/1000).toFixed(2)+" km · "+Math.abs(dy)+" m "+(dy>=0?"above":"below");
      destination.add(new Option("Cloud "+zone.id.slice(-2)+" · "+detail,zone.id));
    }
    if(visited.size===combos.zones.length)destination.options[0].text="All clouds visited · free flight";
    destination.value=target?.id??"";
  }
  let flight=createParasailState(),started=false,paused=false,elapsed=0;
  let last=performance.now(),frame=0,acc=0,disposed=false;
  const cameraTarget=new THREE.Vector3(),look=new THREE.Vector3();
  const menu=$("menu"),toast=$("toast"),boot=$("boot");
  let until=0;
  function notify(message){until=elapsed+2.6;toast.textContent=message;toast.classList.add("show");}
  function reset(){
    flight=createParasailState();
    flight.glide=flight.y-ground(flight.x,flight.z);
    document.querySelector(".mobile-controls").hidden=false;
    $("logButton").hidden=true;
    camera.fov=67;
    combos.reset();selectTarget(null);slingshot.reset();log.reset();acc=0;camera.position.set(0,538,272);$("log").hidden=true;elapsed=0;started=false;paused=false;
    $("menuTitle").innerHTML='THE OPEN <span>ABOVE</span>';
    $("menuSubtitle").textContent="Read the wind. Find your line.";
    $("startButton").textContent="BEGIN FLIGHT";
    menu.hidden=false;$("result").hidden=true;
    notify("FOLLOW THE WIND · FIND THE RISING AIR");
  }
  function begin(){$("logButton").hidden=false;started=true;paused=false;menu.hidden=true;notify("AIRBORNE · SKIM CLOUDS AND CHAIN YOUR MOMENTUM");}
  function time(t){const s=Math.floor(t);return String(Math.floor(s/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0");}
  function tick(dt){
    const previous=flight;
    const controls=input.read();
    const chain=combos.current.momentum;
    flight=advanceParasail(previous,{...controls,chainVelocity:chain},dt,ground);
    elapsed+=dt;
    const previousPhase=slingshot.snapshot().phase;
    const recovery=slingshot.update(flight,{
      held:controls.collapse,pullBack:controls.lift,dt
    });
    const {phase:currentPhase,awards}=slingshot.snapshot();
    if(currentPhase==="recovering"&&previousPhase!=="recovering")
      notify("RELEASED · HOLD W TO CATCH RISING AIR");
    if(recovery){
      // Trade dive energy for retained horizontal momentum and brief upward recovery.
      const bonus=Math.min(recovery.bonus,Math.max(0,80-flight.chainVelocity));
      flight={...flight,chainVelocity:flight.chainVelocity+bonus,
        vx:flight.vx+Math.sin(flight.yaw)*bonus,
        vy:Math.max(flight.vy,4.5),
        vz:flight.vz-Math.cos(flight.yaw)*bonus,
        recoveryLift:recovery.liftSeconds};
      notify("SLINGSHOT · +"+bonus.toFixed(1)+" M/S · UPDRAFT CLIMB");
    }
    const cloudEvent=combos.update(flight);
    if(cloudEvent&&cloudEvent.id===target?.id)selectTarget(null);
    if(cloudEvent && !recovery){
      notify(cloudEvent.kind.toUpperCase().replace(/-/g," ")+" · COMBO X"+
        cloudEvent.combo+" · +"+cloudEvent.bonus.toFixed(1)+" M/S");
    }
    const stamp=log.observe(flight,combos.current.combo,awards,dt);
    if(stamp&&!recovery&&!cloudEvent)notify("FLIGHT LOG · "+stamp.toUpperCase());
    if(flight.glide<=20){
      notify("RIDGE CONTACT · HOLD YOUR LINE");
    }
  }
  function draw(dt){
    canopy.root.position.set(flight.x,flight.y,flight.z);
    canopy.root.rotation.order="YXZ";
    canopy.root.rotation.y=-flight.yaw;
    canopy.root.rotation.z=flight.bank;
    canopy.canopy.rotation.z=flight.bank*.45;
    canopy.canopy.scale.set(1-flight.canopyCollapse*.72,1-flight.canopyCollapse*.19,1-flight.canopyCollapse*.16);
    canopy.rider.position.y=-2.5*flight.canopyCollapse;
    canopy.rider.rotation.z=-flight.sway;
    canopy.rider.rotation.x=Math.sin(flight.elapsed*1.4)*.055-
      (flight.recoveryLift>0?.16:0);
    const camx=flight.x-Math.sin(flight.yaw)*92,camz=flight.z+Math.cos(flight.yaw)*92;
    cameraTarget.set(camx,flight.y+38,camz);
    camera.position.lerp(cameraTarget,1-Math.exp(-2.2*dt));
    look.set(flight.x+Math.sin(flight.yaw)*160,flight.y+8,flight.z-Math.cos(flight.yaw)*160);
    camera.position.y=Math.max(camera.position.y,ground(camera.position.x,camera.position.z)+12);
    camera.lookAt(look);
    sky.position.copy(camera.position);
    const recoveryKick=flight.recoveryLift>0?
      5*Math.min(1,flight.recoveryLift/.5):0;
    camera.fov+=(67+recoveryKick-camera.fov)*(1-Math.exp(-4*dt));
    camera.updateProjectionMatrix();
    const inside=mountains.update(camera);
    updateClouds(inside);ribbons.update(flight,inside);

    renderer.render(scene,camera);
  }
  function hud(){
    if(started&&!paused&&elapsed>until)toast.classList.remove("show");
    const ahead=flightClearance(flight,ground);
    const risk=ahead.clearance<30;
    const lift=scanLift(flight,ground);
    $("liftHint").textContent=lift?"LIFT "+lift.label+"  +"+lift.speed.toFixed(1)+" M/S":"NO LIFT AHEAD";
    $("vario").textContent=risk?"RIDGE AHEAD · TURN":(flight.vy>=0?"↑ ":"↓ ")+Math.abs(flight.vy).toFixed(1)+" M/S";
    $("vario").classList.toggle("risk",risk);
    $("distance").textContent=(flight.distance/1000).toFixed(2)+" KM  ·  "+log.count+"/5";
    const chain=combos.current,near=target??combos.nearest(flight);
    $("speedValue").textContent=String(Math.round(Math.hypot(flight.vx,flight.vz)*3.6));
    $("altValue").textContent=String(Math.round(flight.glide));
    $("progressValue").textContent="X"+chain.combo;
    $("comboScore").textContent=chain.score.toLocaleString()+" PTS · "+
      Math.round(chain.momentum*3.6)+" KM/H EARNED";
    $("timeValue").textContent=time(elapsed);
    $("boostFill").style.width=clamp(40+flight.wind?.lift*8||40,6,100).toFixed(0)+"%";
    $("canopyStatus").textContent=flight.canopyCollapse>.07?
      ("CANOPY "+Math.round(flight.canopyCollapse*100)+"% PULLED IN"):"CANOPY FULLY OPEN";
    if(near){
      const bearing=Math.atan2(near.x-flight.x,flight.z-near.z);
      const delta=Math.atan2(Math.sin(bearing-flight.yaw),Math.cos(bearing-flight.yaw));
      $("direction").style.transform="rotate("+(delta*180/Math.PI)+"deg)";
      $("gateDistance").textContent=Math.round(Math.hypot(near.x-flight.x,near.y-flight.y,near.z-flight.z))+
        " M · CLOUD "+near.id.slice(-2);
    }else{$("gateDistance").textContent="EXPLORE THE OPEN AIR · CHAIN CONTINUES";}
  }
  function animate(now){
    if(disposed)return;
    let dt=clamp((now-last)/1000,0,.12);last=now;
    if(started&&!paused){acc=Math.min(acc+dt,.2);let steps=0;
      while(acc>=1/60&&steps++<12){tick(1/60);acc-=1/60;if(!started)break;}
    }else acc=0;
    if(started&&!paused)draw(Math.max(.002,dt));
    if(started&&!paused&&frame++%4===0)hud();
    requestAnimationFrame(animate);
  }
  function resize(){renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.6));
    renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();draw(0);}
  function toggleLog(){
    if(!started)return;
    paused=!paused;
    document.querySelector(".mobile-controls").hidden=paused;
    $("logButton").hidden=paused;
    $("log").hidden=!paused;
    if(paused){
      routeChoices();
      const r=log.snapshot();
      $("logData").textContent=(flight.distance/1000).toFixed(2)+" km flown  ·  "+Math.round(r.peakSpeed*3.6)+" km/h peak";
      $("achieved").textContent=r.stamps.join("  ·  ")||"No stamps yet";
      $("records").textContent="Best climb "+r.bestClimb.toFixed(1)+" m  ·  Ridge glide "+r.bestRidge.toFixed(1)+" s";
      toast.classList.remove("show");
    }else{hud();notify("RIDING THE WIND");}
  }
  $("logButton").onclick=toggleLog;
  $("resume").onclick=toggleLog;
  function onKey(e){if(e.repeat)return;if(e.code==="KeyR"){reset();begin();}
    if(e.code==="KeyP")toggleLog();}
  addEventListener("resize",resize);addEventListener("keydown",onKey);
  $("startButton").addEventListener("click",begin);
  $("retryButton").onclick=()=>{reset();begin();};
  reset();draw(1/60);hud();boot.hidden=true;requestAnimationFrame(animate);
  return {getState:()=>({mode:"parasailing",flight:{...flight},combo:combos.snapshot(),
    slingshot:slingshot.snapshot(),paused,log:log.snapshot(),
    render:{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,
      visibleTiles:mountains.visible,totalTiles:mountains.field.tiles.length,streaks:ribbons.mesh.count},
    forecast:flightClearance(flight,ground),
    route:{target:target?.id??null,current:combos.current.combo,total:combos.zones.length,started},
    atmosphere:{drawDistance:camera.far,wind:flight.wind},terrain:{sampleHeight:ground(flight.x,flight.z),meshHeight:mountains.field.surface(flight.x,flight.z)}}),
    dispose(){disposed=true;$("startButton").removeEventListener("click",begin);$("retryButton").onclick=destination.onchange=null;$("logButton").onclick=$("resume").onclick=null;input.dispose();comboClouds.dispose();removeEventListener("resize",resize);removeEventListener("keydown",onKey);
      scene.traverse(item=>{item.geometry?.dispose?.();if(item.material){const mats=Array.isArray(item.material)?item.material:[item.material];mats.forEach(m=>m.dispose());}});
      renderer.dispose();}
  };
}
