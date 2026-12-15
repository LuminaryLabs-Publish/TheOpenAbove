import {slipstream} from "./slipstream.js";
import {suitActive} from "./wingsuit.js";
import {atmosphere} from "./alpine-fx.js";
import {createExpedition} from "./expedition.js";

import {flightClearance,scanLift} from "./ridge-field.js";
import {createFlightLog} from "./flight-log.js";
import * as THREE from "three";
import {createWingsuitState,advanceParasail,terrainHeight,windAt,plume} from "./parasail-flight-sim.js";
import {createCloudComboDomain} from "../domains/parasailing/cloud-combo/combo-domain.js";
import {createCloudComboVisualKit} from "../visual/cloud-combo/cloud-combo-cloud-kit.js";
import {createDiveSlingshotService} from "../domains/parasailing/slingshot/slingshot-service.js";
const $=id=>document.getElementById(id);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const hash=(x,z)=>{const r=Math.sin(x*127.1+z*311.7)*43758.5453;return r-Math.floor(r);};

import {createMountains,createThermalBirds} from "./valley.js";
import {flightPanel,noticeQueue,timer,gainLabel} from "./flight-panel.js";
import {nameOf,trailBook} from "./journal.js";
import {flightSound} from "./sound.js";
function createClouds(scene){
  const layers=Array.from({length:54},(_,i)=>({
    x:(hash(i,9)-.5)*12500,y:760+hash(i,21)*1250,z:1500-hash(i,18)*18000
  }));
  // Broken mist pools on either side of the saddle. Keep lofted bases
  // directly over the time-dependent thermal cores, separate from awards.
  for(let i=0;i<8;i++)layers.push({x:-1120+hash(i,4)*610,y:465+hash(i,8)*175,z:-1300-hash(i,2)*740,mist:true});
  for(let i=-3;i<10;i++)layers.push({x:0,y:680+hash(i,4)*156,z:0,core:i});
  return createCloudComboVisualKit(scene,layers,(layer,time)=>{
    const c=plume(layer.core,layer.y,time);
    const w=windAt(c.x,layer.y,c.z,time);
    return {x:c.x,z:c.z,y:layer.y+4*w.y,moisture:clamp(w.y/7,.3,1)};
  });

}
import {createCanopyRider} from "./wing.js";
function createWindStreaks(scene){
  const count=300;
  const cylinder=new THREE.CylinderGeometry(.26,.67,1,5,1,true);
  const material=new THREE.MeshBasicMaterial({color:"#ffffff",transparent:true,opacity:.7,depthWrite:false});
  const mesh=new THREE.InstancedMesh(cylinder,material,count);
  mesh.frustumCulled=false;
  const colors=[new THREE.Color("#bcefe9"),new THREE.Color("#72d2ff"),new THREE.Color("#ffa44e")];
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
  function update(state,inside,reduced){
    let written=0;
    for(let i=0;i<(reduced?120:count);i++){
      const seed=seeds[i];
      // Advect in world space so flying into a headwind reverses optical flow.
      const t=state.elapsed,life=10+(i%7);
      if(seed.t==null||t<seed.t||t-seed.birth>=life||Math.hypot(seed.px-state.x,seed.pz-state.z)>4600){
        seed.px=state.x+seed.x;seed.pz=state.z+seed.z;
        seed.py=Math.max(terrainHeight(seed.px,seed.pz)+seed.height,state.y+seed.offset);
        seed.birth=t-(seed.t==null||t<seed.t?hash(i,11)*life:0);
        seed.t=t;seed.wind=null;
      }
      if(!seed.wind||t>=seed.sampleAt||t<seed.t){
        seed.wind=windAt(seed.px,seed.py,seed.pz,t);
        seed.sampleAt=t+.16+hash(i,12)*.14;
      }
      const w=seed.wind,step=Math.min(.25,t-seed.t);
      seed.t=t;
      const x=seed.px+=w.x*step,z=seed.pz+=w.z*step,y=seed.py+=w.y*step;
      const fade=clamp(Math.min(t-seed.birth,life-t+seed.birth),0,1);
      box.min[0]=x-120;box.min[1]=y-120;box.min[2]=z-120;
      box.max[0]=x+120;box.max[1]=y+120;box.max[2]=z+120;
      if(!inside(box))continue;
      vector.set(w.x,w.y,w.z).normalize();
      dummy.position.set(x,y,z);
      dummy.quaternion.setFromUnitVectors(axis,vector);
      const length=seed.length+(Math.max(0,w.lift)*7);
      const near=fade*THREE.MathUtils.smoothstep(Math.hypot(x-state.x,y-state.y,z-state.z),45,320);
      dummy.scale.set((i<130?.79:1.15)*near,length*(.42+.58*near),.94*near);
      dummy.updateMatrix();mesh.setMatrixAt(written,dummy.matrix);mesh.setColorAt(written++,colors[w.y>1.7?2:w.y<0?1:0]);
    }
    mesh.count=written;mesh.instanceMatrix.needsUpdate=true;
    if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  }
  return {mesh,update,reset(){for(const seed of seeds)seed.t=null}};
}
function controls(active){
  const keys=new Set(),pointer=new Set(),listeners=new AbortController();
  let touch=false,toggle=false;
  const kd=e=>{if(!active()||e.target.closest?.("button,select,input"))return;if(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Space"].includes(e.code))e.preventDefault();if(e.code==="KeyC"&&!e.repeat)toggle=true;touch=false;keys.add(e.code);};
  const ku=e=>keys.delete(e.code),blur=()=>{toggle=false;keys.clear();pointer.clear();document.querySelectorAll("[data-control]").forEach(b=>b.classList.remove("active"))};
  addEventListener("keydown",kd);addEventListener("keyup",ku);addEventListener("blur",blur);
  for(const button of document.querySelectorAll("[data-control]")){
    const type=button.dataset.control;
    const down=e=>{if(!active())return;touch=true;e.preventDefault();button.setPointerCapture?.(e.pointerId);pointer.add(type);button.classList.add("active");};
    const up=()=>{pointer.delete(type);button.classList.remove("active");};
    const {signal}=listeners;
    button.addEventListener("pointerdown",down,{signal});button.addEventListener("pointerup",up,{signal});
    button.addEventListener("pointercancel",up,{signal});button.addEventListener("lostpointercapture",up,{signal});
  }
  $("cut").addEventListener("click",()=>{if(active()){toggle=true;$("game").focus()}},{signal:listeners.signal});
  function consume(){const value=toggle;toggle=false;return value}
  return {get touch(){return touch},clear:blur,read:()=>({
    toggle:consume(),jet:keys.has("KeyJ")||pointer.has("jet"),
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
  scene.fog=new THREE.FogExp2("#9cb8bb",.000145);
  const camera=new THREE.PerspectiveCamera(67,innerWidth/innerHeight,0.4,47000);
  const light=new THREE.DirectionalLight("#ffe0b2",2.75);light.position.set(-2200,4500,-2500);
  scene.add(light,new THREE.HemisphereLight("#cce5f3","#547060",2));
  const timing={};
  let mark=performance.now();
  function sample(name){const now=performance.now();timing[name]=+(now-mark).toFixed(3);mark=now}
  const mountains=createMountains(scene),log=createFlightLog();sample("terrainInit");
  const clouds=createClouds(scene),birds=createThermalBirds(scene);
  const ground=mountains.field.flightGround;
  const sun={value:0};
  const sky=new THREE.Mesh(new THREE.SphereGeometry(42000,32,16),new THREE.ShaderMaterial({
    uniforms:{sun},side:THREE.BackSide,depthWrite:false,
    vertexShader:`varying vec3 ray;
    void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float sun; varying vec3 ray;
    void main(){
      vec3 d=normalize(ray);
      float light=max(0.,dot(d,normalize(vec3(-.5,sun,-.8660254))));
      vec3 c=mix(mix(vec3(.79,.83,.82),vec3(.77,.87,.96),smoothstep(.26,1.36,sun)),vec3(.10,.44,.71),smoothstep(-.06,.59,d.y));
      float glow=pow(max(0.,1.-abs(d.y-.025)),10.)*(1.-smoothstep(.26,1.2,sun));
      c=mix(c,vec3(1.,.80,.61),glow*(.18+.44*pow(light,3.)));
      c+=vec3(.42,.21,.075)*pow(light,30.)+vec3(.44,.46,.42)*smoothstep(.9994,.99985,light);
      gl_FragColor=vec4(c,1.);
    }`
  }));
  sky.renderOrder=1;scene.add(sky);
  let canopy=createCanopyRider();scene.add(canopy.root);
  const ribbons=createWindStreaks(scene),fx=atmosphere(scene),wake=slipstream(scene);
  const combos=createCloudComboDomain({heightAt:terrainHeight});
  const slingshot=createDiveSlingshotService();
  const comboClouds=createCloudComboVisualKit(scene,combos.zones);
  const expedition=createExpedition(combos.zones);
  const trail=trailBook(),audio=flightSound(),notices=noticeQueue();
  const menu=$("menu"),instruments=$("instruments"),logUI=$("log"),canvas=$("game");
  let canopyLaunch=false,flight=createWingsuitState(ground),started=false,paused=false,disposed=false;
  let guidance="off",target=null,frame=0,last=performance.now(),acc=0;
  let yawView=0,viewDistance=16,skyTime=0,lastAction=0,guardUntil=0,guardDelta=0;
  const handheld=matchMedia("(pointer:coarse)");
  const input=controls(()=>started&&!paused);
  const score=()=>combos.current.score+expedition.snapshot().bonus+Math.floor(flight.skimScore);
  const panel=flightPanel({zones:combos.zones,expedition,trail,
    read:()=>({flight,started,guidance,book:log.snapshot(),score:score(),audio:audio.state}),
    destinationChanged:value=>{guidance=value;selectTarget()},
    preferencesChanged:()=>{audio.active(started&&!paused,prefs);if(started&&!paused)canvas.focus();if(!paused)resize()}
  });
  const prefs=panel.prefs;
  let worn=panel.equipment();
  function equip(){
    const next=panel.equipment();
    if(next.wing===worn.wing&&next.pilot===worn.pilot)return;
    const rig=createCanopyRider(next.pilot,next.wing,flight.serial);
    canopy.dispose();
    canopy=rig;scene.add(rig.root);worn=next;
  }
  function selectTarget(){
    target=guidance==="near"?combos.nearest(flight):combos.zones.find(z=>z.id===guidance)??null;
    comboClouds.highlight(target?.id);
  }
  function reset(){
    input.clear();
    flight=createWingsuitState(ground,canopyLaunch);
    frame=acc=yawView=lastAction=guardUntil=guardDelta=0;
    camera.fov=67;viewDistance=16;guidance="off";target=null;
    ribbons.reset();combos.reset();slingshot.reset();log.reset();trail.reset();trail.add(flight);
    expedition.reset();comboClouds.reset();notices.reset();
    instruments.classList.remove("quiet");
    hud(0);
  }
  function title(){
    panel.close();started=paused=false;audio.active(false,prefs);menu.hidden=false;instruments.hidden=true;
    canopyLaunch=false;reset();equip();resize();$("startButton").focus({preventScroll:true});
  }
  function begin(){
    if(logUI.open)panel.close();
    equip();input.clear();started=true;paused=false;menu.hidden=true;instruments.hidden=false;
    audio.active(true,prefs);canvas.focus();last=performance.now();acc=0;
    hud(0);resize();
  }
  function restart(){reset();begin()}
  $("canopyLaunch").onclick=()=>{canopyLaunch=true;restart()};
  function pause(page="route"){
    input.clear();paused=true;acc=0;audio.active(false,prefs);
    panel.open(page);
  }
  function resume(){if(started)begin();else title()}
  function toggleLog(){if(started){if(paused)resume();else pause()}}
  function tick(dt){
    const controls=input.read();
    if(controls.turn||controls.lift||controls.brake||controls.collapse)lastAction=flight.elapsed;
    const prev=flight;
    flight=advanceParasail(prev,{...controls,chainVelocity:combos.current.momentum},dt,ground);
    const t=flight.elapsed;
    if(controls.toggle||controls.jet)lastAction=t;
    if(flight.charge===1&&prev.charge<1)notices.add("Overdrive ready · "+(input.touch?"Hold Jet":"Hold J"),2,2);
    if(flight.burst>0&&!prev.burst){
      notices.dismissPrompt("Overdrive ready");
      notices.add("Overdrive",2,1.35);fx.celebrate(t);
    }
    if(flight.run===0&&prev.run>=60)notices.add("Low pass · "+Math.round(prev.run)+" m",1,1.5);

    for(const [key,label] of [["precision","Precision opening"],["ridge","Ridge runner"],["jetClimb","Rocket climb"]]){
      if(flight[key]&&!prev[key]){notices.add("✓ "+label,2);fx.celebrate(t)}
    }
    if(flight.clearanceCorrection>0){
      if(t>guardUntil)guardDelta=0;
      guardDelta+=flight.clearanceCorrection;
      guardUntil=t+1.4;
    }
    const was=slingshot.snapshot().phase;
    const recovery=slingshot.update(flight,{held:flight.mode==="glide"&&controls.collapse,pullBack:flight.mode==="glide"?controls.lift:0,dt});
    const {phase,awards}=slingshot.snapshot();
    if(phase!=="recovering"||controls.lift>0)notices.dismissPrompt();
    if(recovery){
      const bonus=Math.min(recovery.bonus,80-flight.chainVelocity);
      flight.chainVelocity+=bonus;
      flight.vx+=Math.sin(flight.yaw)*bonus;flight.vz-=Math.cos(flight.yaw)*bonus;
      flight.vy=Math.max(flight.vy,4.5);flight.recoveryLift=recovery.liftSeconds;
      flight.horizontalSpeed=Math.hypot(flight.vx,flight.vz);
      notices.add("Lift recovery · "+gainLabel(bonus,flight.chainVelocity),2);
    }else if(phase==="recovering"&&was!==phase&&!controls.lift&&slingshot.snapshot().diveDistance>=7){
      const handheld=input.touch;
      notices.add(handheld?"Hold Pull in rising air":"Hold W in rising air",2,1.15);
    }
    const e=combos.update(flight);
    flight.chainVelocity=combos.current.momentum;
    const completed=expedition.observe(prev,flight,e);
    if(completed)notices.add("Expedition · +1,500 pts",2);
    if(e){
      fx.celebrate(t);comboClouds.visit(e.id,t);
      notices.add("Cloud "+e.id.slice(-2)+" · ×"+e.combo+" · "+gainLabel(e.applied,flight.chainVelocity));
      if(e.id===guidance)guidance=expedition.snapshot().selected.find(id=>!expedition.snapshot().visited.includes(id))??"off";
      selectTarget();
      if(e.combo===13)notices.add("All clouds · Open your journal",2,4);
    }
    const stamp=log.observe(flight,combos.current.combo,awards,dt),landmark=trail.add(flight);
    if(stamp)notices.add("Stamp · "+stamp,0);
    if(landmark)notices.add("Found · "+landmark,1);
  }
  const look=new THREE.Vector3();
  function draw(dt){
    const reduced=prefs.reduced||prefs.low;
    const midday=prefs.weather==="Midday",mist=prefs.weather==="Mist";
    sun.value=midday?1.36:.26;
    const haze=THREE.MathUtils.smoothstep(flight.y,300,1550);
    scene.fog.density=(mist?.00044:midday?.000186:.000216)*(1-.18*haze);
    scene.fog.color.set(midday?"#bfdcea":"#b7ced6");
    light.position.set(-.5,sun.value,-.8660254);
    light.color.set(midday?"#fff5de":"#ffcb98");
    light.intensity=mist?1.6:midday?2.5:3.2;
    mark=performance.now();canopy.update(flight);wake(flight,canopy,reduced);sample("wing");
    const drift=started?0:.39+(prefs.reduced?0:.065*Math.sin(skyTime*.23));
    const aim=flight.yaw+(prefs.look&&!prefs.reduced&&started?-flight.bank*.15:0)+drift;
    yawView=dt&&prefs.look&&!prefs.reduced?yawView+(aim-yawView)*(1-Math.exp(-7*dt)):aim;
    const suit=suitActive(flight),near=prefs.reduced?0:flight.near;
    const reach=flight.inflation;
    const wide=Math.max(14.65,10.5/camera.aspect);
    const close=Math.max(started?3.55:4.6,2.35/camera.aspect)-.53*near;
    const distance=close+(wide-close)*reach;
    viewDistance=dt?viewDistance+(distance-viewDistance)*(1-Math.exp(-6*dt)):distance;
    const sin=Math.sin(yawView),cos=Math.cos(yawView);
    const portrait=!started&&camera.aspect<.9;
    const offset=started?0:-Math.min(.475,Math.max(0,camera.aspect-1)*.68)*viewDistance;
    // Follow the velocity in a dive. Keep the horizon readable when pulling up.
    const tilt=suit?clamp(flight.pitch,-1,.42):0;
    const elevation=started?.54-.65*tilt-.09*near:portrait?.29:.39;
    const back=viewDistance*Math.cos(elevation)*(1-reach)+viewDistance*reach;
    const up=(.38+viewDistance*Math.sin(elevation))*(1-reach)+(4+viewDistance*.22)*reach;
    camera.position.set(flight.x-sin*back,flight.y+up,flight.z+cos*back);
    camera.position.y=Math.max(camera.position.y,ground(camera.position.x,camera.position.z)+1.2);
    const center=(started?.84:.69)+.32*tilt+3.05*reach-(portrait?viewDistance*.28:0);
    look.set(flight.x+cos*offset,flight.y+center,flight.z+sin*offset);
    camera.lookAt(look);
    if(started&&!prefs.reduced)camera.rotateZ(flight.bank*.115*(1-reach));
    sky.position.copy(camera.position);
    const speedBlend=THREE.MathUtils.smoothstep(Math.hypot(flight.horizontalSpeed,flight.vy),29,137);
    const targetFov=67+(started&&!prefs.reduced?16*speedBlend+9*near+
      (flight.burst>0?6:0)+4*Math.min(1,flight.recoveryLift/.5):0);
    camera.fov+=dt?(targetFov-camera.fov)*(1-Math.exp(-4*dt)):targetFov-camera.fov;
    camera.updateProjectionMatrix();
    const time=started?flight.elapsed:skyTime;
    sample("camera");
    const inside=mountains.update(camera,flight,time,reduced,sun.value,mist?.32:1);sample("terrain");
    fx.update(flight,reduced,mist,inside);ribbons.update(flight,inside,reduced);sample("wind");comboClouds.update(flight.elapsed,reduced);
    clouds.update(time,reduced,mist);birds(flight,time,reduced);sample("cloudsAndBirds");
    renderer.render(scene,camera);sample("submit");
  }
  function hud(dt){
    const f=flight,elapsed=f.elapsed,combo=combos.current;
    panel.update(f);
    const forecast=flightClearance(f,ground),lift=scanLift(f,ground);
    const warning=elapsed<guardUntil&&f.glide<25?"Clearance guard · "+guardDelta.toFixed(1)+" m correction":
      forecast.alertIn!==null&&forecast.alertIn<1.25?"Terrain ahead · Pull up":"";
    notices.update(dt,warning);
    instruments.classList.toggle("quiet",(elapsed-lastAction>6||Math.abs(f.bank)>.36)&&!warning&&!$("toast").textContent);
    $("vario").textContent=f.clearanceCorrection>0?"Guard active":(f.vy>=0?"↑ ":"↓ ")+Math.abs(f.vy).toFixed(1)+" m/s";
    $("jet").title=f.mode==="glide"?"Cut canopy before using the jet":"Hold to fire. Pull to climb.";
    $("speedValue").parentElement.classList.toggle("fast",f.burst>0);
    $("chargeValue").textContent=f.burst>0?"OVERDRIVE":f.charge>=1?"BURST READY":
      (f.run>0?Math.round(f.run)+" m · ":"")+"Burst "+Math.floor(f.charge*100)+"%";
    $("chargeValue").classList.toggle("ready",f.burst>0||f.charge===1);
    $("chargeFill").style.transform="scaleX("+(f.burst>0?f.burst/1.5:f.charge)+")";
    $("cut").title=f.mode==="glide"?"Return to wingsuit":"Deploy canopy";
    $("cut").disabled=f.mode==="opening";
    $("cut").textContent=(f.mode==="glide"?"Cut":f.mode==="opening"?Math.round(f.inflation*100)+"%":"Chute")+(handheld.matches?"":" · C");
    $("jet").disabled=f.mode==="glide"||f.mode==="opening";
    $("jet").style.setProperty("--fuel",Math.round(f.energy*100)+"%");
    $("jet").textContent=(f.lockout?(f.energy>=.2?"Release":"Cool"):handheld.matches?"Hold Jet":"Jet · J")+" "+Math.round(f.energy*100)+"%";
    $("boostFill").style.bottom=clamp(f.glide/12,0,98)+"%";
    $("altValue").textContent=Math.round(f.glide);
    $("speedValue").textContent=Math.round(Math.hypot(f.horizontalSpeed,f.vy)*3.6);
    $("timeValue").textContent=timer(elapsed);
    $("canopyStatus").textContent=f.mode!=="glide"?({wingsuit:"Wingsuit",fall:"Freefall",jet:"Jetpack",opening:"Opening"})[f.mode]:f.canopyCollapse>.07?"CANOPY "+Math.round(f.canopyCollapse*100)+"% PULLED IN":"Wing "+Math.round(f.pressure*100)+"%";
    $("liftHint").textContent=lift?"Lift "+lift.label.toLowerCase()+" · "+lift.speed.toFixed(1):"No lift ahead";
    $("progressValue").textContent="×"+combo.combo;
    $("comboScore").textContent=score().toLocaleString()+" PTS";
    const trip=expedition.snapshot();
    $("distance").textContent=trip.selected.length?"Expedition "+trip.hits+"/"+trip.selected.length:timer(elapsed)+" · "+(f.distance/1000).toFixed(1)+" km";
    if(guidance==="near"&&combos.nearest(f)?.id!==target?.id)selectTarget();
    $("guide").hidden=!target;
    if(target){
      const angle=Math.atan2(target.x-f.x,f.z-target.z)-f.yaw;
      $("direction").style.transform="rotate("+angle+"rad)";
      const diff=target.y-f.y;
      $("gateDistance").textContent=nameOf(target)+" · "+Math.round(Math.hypot(target.x-f.x,target.y-f.y,target.z-f.z))+" m"+(Math.abs(diff)>25?(diff>0?" ↑":" ↓")+Math.round(Math.abs(diff))+" m":"");
    }
  }
  let lastSky=-1;
  function animate(now){
    if(disposed)return;
    const dt=clamp((now-last)/1000,0,.12);last=now;
    if(started&&!paused){
      acc=Math.min(acc+dt,.2);
      while(acc>=1/60){tick(1/60);acc-=1/60}
      draw(dt);audio.update(flight,prefs);
      mark=performance.now();hud(dt);sample("hud");frame++;
    }else if(!started&&!paused&&!prefs.reduced&&now-lastSky>=83){
      skyTime+=dt;lastSky=now;draw(dt);
    }
    requestAnimationFrame(animate);
  }
  function resize(){
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,prefs.low?1:1.5));
    renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;draw(0);
  }
  function onKey(e){
    if(e.repeat||e.target.closest?.("input,select"))return;
    if(e.code==="KeyP")toggleLog();
    if(e.code==="KeyR"&&started)restart();
    if(e.code==="Escape"&&started&&!paused){e.preventDefault();pause()}
  }
  const listeners=new AbortController(),signal=listeners.signal;
  function loseFocus(){input.clear();if(started&&!paused)pause()}
  addEventListener("keydown",onKey,{signal});addEventListener("resize",resize,{signal});
  addEventListener("blur",loseFocus,{signal});
  addEventListener("orientationchange",input.clear,{signal});
  document.addEventListener("visibilitychange",()=>{if(document.hidden)loseFocus()},{signal});
  logUI.oncancel=e=>{e.preventDefault();resume()};
  $("startButton").onclick=begin;$("logButton").onclick=toggleLog;
  $("resume").onclick=resume;$("retryButton").onclick=restart;$("home").onclick=title;
  $("learn").onclick=()=>pause("help");$("tune").onclick=()=>pause("settings");
  title();$("boot").hidden=true;requestAnimationFrame(animate);
  return {getState:()=>({mode:"parasailing",flight:{...flight,wind:flight.wind&&{...flight.wind}},combo:combos.snapshot(),
    expedition:expedition.snapshot(),score:score(),slingshot:slingshot.snapshot(),paused,log:log.snapshot(),
    ui:{panel:logUI.open?document.querySelector("[data-page][aria-pressed=true]")?.dataset.page:null,
      notices:notices.state(),prefs:{...prefs},time:timer(flight.elapsed),audio:audio.state,guide:guidance},
    render:{suitVisible:canopy.root.getObjectByName("Wingsuit").visible,canopyVisible:canopy.root.getObjectByName("Wing").visible,equipment:{...worn},fov:camera.fov,discarded:canopy.castoffs.length,timingMs:{...timing},geometries:renderer.info.memory.geometries,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,frame,
      visibleTiles:mountains.visible,totalTiles:mountains.total,streaks:ribbons.mesh.count},
    forecast:flightClearance(flight,ground),landmarks:[...trail.found],trackPoints:trail.points.length,
    route:{target:target?.id??null,current:combos.current.combo,total:combos.zones.length,started},
    atmosphere:{drawDistance:camera.far,wind:flight.wind&&{...flight.wind}},terrain:{sampleHeight:ground(flight.x,flight.z),meshHeight:mountains.field.surface(flight.x,flight.z),stationBase:mountains.cable.base,wireClearance:mountains.cable.minWireHeight}}),
    dispose(){disposed=true;listeners.abort();input.dispose();canopy.dispose();comboClouds.dispose();clouds.dispose();audio.dispose();
      scene.traverse(item=>{item.geometry?.dispose?.();item.material?.dispose?.()});renderer.dispose()}
  };
}
