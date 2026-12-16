import {streamers} from "./streamers.js";
import {flightFov} from "./flight-view.js";
import {launchInput,readyToFly,hasFlightInput} from "./launch.js";
import kit from "./flight-kit.json" with {type:"json"};
import {weather} from "./ecology.js";
import {air as windAt,ground,height as terrainHeight,regions,district} from "./wilderness.js";
import {spawn,step,airStart} from "./traverse.js";
import {landscape,particles} from "./landscape.js";
import {slipstream} from "./slipstream.js";
import {suitActive} from "./wingsuit.js";
import * as THREE from "three";
import {createCloudComboVisualKit} from "../visual/cloud-combo/cloud-combo-cloud-kit.js";
const $=id=>document.getElementById(id);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const hash=(x,z)=>{const r=Math.sin(x*127.1+z*311.7)*43758.5453;return r-Math.floor(r);};
import {flightSound} from "./sound.js";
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
  return {get touch(){return touch},clear:blur,read:grounded=>({
    toggle:consume(),
    turn:Number(keys.has("KeyD")||keys.has("ArrowRight")||pointer.has("right"))-
      Number(keys.has("KeyA")||keys.has("ArrowLeft")||pointer.has("left")),
    lift:Number(keys.has(grounded?"KeyW":"KeyS")||keys.has(grounded?"ArrowUp":"ArrowDown")||pointer.has("up"))-
      Number(keys.has(grounded?"KeyS":"KeyW")||keys.has(grounded?"ArrowDown":"ArrowUp")||pointer.has("down")),
    brake:keys.has("ShiftLeft")||keys.has("ShiftRight")||pointer.has("brake"),
    collapse:keys.has("Space")||pointer.has("tuck")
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
  const lens=flightFov();
  const camera=new THREE.PerspectiveCamera(70,innerWidth/innerHeight,0.4,47000);
  const light=new THREE.DirectionalLight("#ffe0b2",2.75);light.position.set(-2200,4500,-2500);
  scene.add(light,new THREE.HemisphereLight("#cce5f3","#547060",2));
  const timing={};
  let mark=performance.now();
  function sample(name){const now=performance.now();timing[name]=+(now-mark).toFixed(3);mark=now}
  const climate=weather(scene),terrain=landscape(scene),puffs=particles(scene);
  const layers=Array.from({length:154},(_,i)=>({wrap:true,x:(hash(i,8)-.5)*22000,
    z:(hash(i,35)-.5)*22000,y:920+hash(i,19)*2200+(i%5===0?2950:0)}));
  const clouds=createCloudComboVisualKit(scene,layers,()=>null,windAt);
  const tint=new THREE.Color(),sun={value:0};
  const sky=new THREE.Mesh(new THREE.SphereGeometry(42000,32,16),new THREE.ShaderMaterial({
    uniforms:{sun,cloudShade:{value:0}},side:THREE.BackSide,depthWrite:false,
    vertexShader:`varying vec3 ray;
    void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float sun; uniform float cloudShade; varying vec3 ray;
    void main(){
      vec3 d=normalize(ray);
      float light=max(0.,dot(d,normalize(vec3(-.5,sun,-.8660254))));
      vec3 c=mix(mix(vec3(.79,.83,.82),vec3(.77,.87,.96),smoothstep(.26,1.36,sun)),vec3(.10,.44,.71),smoothstep(-.06,.59,d.y));
      float glow=pow(max(0.,1.-abs(d.y-.025)),10.)*(1.-smoothstep(.26,1.2,sun));
      c=mix(c,vec3(1.,.80,.61),glow*(.18+.44*pow(light,3.)));
      c+=vec3(.42,.21,.075)*pow(light,30.)+vec3(.44,.46,.42)*smoothstep(.9994,.99985,light);
      gl_FragColor=vec4(mix(c,vec3(.22,.31,.39),cloudShade*.74),1.);
    }`
  }));
  sky.renderOrder=1;scene.add(sky);
  let canopy=createCanopyRider();scene.add(canopy.root);
  const currents=streamers(scene),ribbons=createWindStreaks(scene),wake=slipstream(scene),audio=flightSound();
  const prefs={wind:.8,harness:.68,music:0,vario:0,fabric:.63,look:true,reduced:matchMedia("(prefers-reduced-motion:reduce)").matches};
  let flight=spawn(),paused=false,disposed=false,frame=0,last=performance.now(),acc=0;
  let yawView=0,viewDistance=4,orbit=0,vertical=0,helmet=false;
  let crashTime=0,stage="home",panel="",previousFocus=null;
  const input=controls(()=>!paused&&stage!=="home"&&stage!=="impact");
  const touchScreen=matchMedia("(pointer:coarse),(max-width:700px)");
  let weatherMode=0;
  const look=new THREE.Vector3();
  function draw(dt){
    const [area,nextArea,mix]=district(flight.x,flight.z);
    const reduced=prefs.reduced,mist=area===14||area===19;
    const storm=climate(flight,reduced,weatherMode);
    const daylight=.5+.5*Math.cos(flight.elapsed/290);
    sun.value=.14+daylight*.62;
    const haze=id=>id===14||id===19?.000145:.000072;
    scene.fog.density=haze(area)*(1-mix)+haze(nextArea)*mix+storm*.00012;
    const skyTone=id=>[3,5,7,12,17].includes(id)?0xefd6b0:[14,19].includes(id)?0x9baaba:0xc9dce7;
    scene.fog.color.set(skyTone(area)).lerp(tint.set(skyTone(nextArea)),mix);
    sky.material.uniforms.cloudShade.value=storm;
    light.position.set(-.5,sun.value,-.866);
    light.intensity=(1.4+daylight*1.2)*(1-.55*storm);
    terrain(flight);
    const buffet=reduced?0:THREE.MathUtils.smoothstep(flight.airspeed,35,125);
    canopy.update(flight,buffet);wake(flight,canopy,reduced);
    puffs(flight,canopy,dt,reduced);
    const started=stage!=="home";
    const intro=started?(stage==="launch"&&!reduced?1-THREE.MathUtils.smoothstep(flight.elapsed,0,1.4):0):1;
    const aim=intro*(reduced?0:.065*Math.sin(flight.elapsed*.28))+flight.yaw+orbit-(reduced?0:flight.bank*.14);
    yawView=dt&&prefs.look&&!prefs.reduced?yawView+(aim-yawView)*(1-Math.exp(-(flight.mode==="wingsuit"||flight.mode==="fall"?14:7)*dt)):aim;
    const suit=suitActive(flight),near=prefs.reduced?0:flight.near;
    const reach=flight.inflation;
    const wide=Math.max(14.65,10.5/camera.aspect);
    const close=Math.max(3.55+intro*1.4,2.35/camera.aspect)-.53*near;
    const distance=close+(wide-close)*reach;
    viewDistance=dt?viewDistance+(distance-viewDistance)*(1-Math.exp(-6*dt)):distance;
    const sin=Math.sin(yawView),cos=Math.cos(yawView);
    const portrait=camera.aspect<=.9;
    const offset=portrait?0:-intro*camera.aspect*.29*viewDistance;
    // Follow the velocity in a dive. Keep the horizon readable when pulling up.
    const tilt=suit?clamp(flight.pitch,-1.29,.61):0;
    const elevation=vertical+(flight.grounded?.21:.34-.88*tilt-.08*near);
    const back=viewDistance*Math.cos(elevation)*(1-reach)+viewDistance*reach;
    const up=(.38+viewDistance*Math.sin(elevation))*(1-reach)+(4+viewDistance*.22)*reach;
    camera.position.set(flight.x-sin*back,flight.y+up,flight.z+cos*back);
    camera.position.y=Math.max(camera.position.y,ground(camera.position.x,camera.position.z)+1.2);
    const center=(flight.grounded?.38:.72)+.32*tilt+3.05*reach+(portrait?intro*viewDistance*.038:0);
    look.set(flight.x+cos*offset,flight.y+center,flight.z+sin*offset);
    camera.lookAt(look);
    if(started&&!prefs.reduced)camera.rotateZ(flight.bank*.115*(1-reach));
    canopy.root.visible=!helmet;
    if(helmet){
      camera.position.set(flight.x,flight.y+(flight.grounded?.95:.4),flight.z);
      camera.rotation.set(tilt-vertical,-yawView,-flight.bank*.24,"YXZ");
    }
    if(stage==="impact"&&!reduced){
      const t=crashTime;
      camera.rotateX(.06*Math.sin(38*t)*Math.exp(-14*t));
      canopy.root.rotateX(t*3.8);canopy.root.rotateZ(t*2.3);
      canopy.root.position.y+=.65*Math.sin(Math.min(Math.PI,t*3.5));
    }
    sky.position.copy(camera.position);
    camera.fov=lens(reduced?0:flight.airspeed,dt,reduced||!started);
    camera.updateProjectionMatrix();
    for(const zone of layers){
      zone.dx=22000*Math.round((flight.x-zone.x)/22000);
      zone.dz=22000*Math.round((flight.z-zone.z)/22000);
      zone.x+=zone.dx;zone.z+=zone.dz;
    }
    clouds.update(flight.elapsed,reduced,mist);
    ribbons.update(flight,()=>true,reduced);
    currents(flight,camera,reduced);
    renderer.render(scene,camera);
    if(stage==="launch"&&flight.elapsed>.36)$("home").hidden=true;
    const label=(id,t)=>{if($(id).textContent!==t)$(id).textContent=t};
    label("up",flight.grounded?"Run":"Pull");label("dive",flight.grounded?"Jump":flight.inflation?"Fold":"Dive");
    label("brake",flight.grounded?"Sprint":"Flare");
    label("cut",flight.grounded?"View":flight.inflation?"Cut":"Chute");
  }
  const canvas=$("game"),listeners=new AbortController();
  const on=(el,name,fn)=>el.addEventListener(name,fn,{signal:listeners.signal});
  function resize(){
    camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
    renderer.setSize(innerWidth,innerHeight,false);
  }
  function syncUI(){
    paused=!!panel;
    const home=stage==="home",launch=stage==="launch",guide=stage==="guide"&&!paused;
    $("sheet").hidden=!paused;
    $("loss").hidden=stage!=="impact";
    for(const name of ["menu","guide","preferences"])$(name).hidden=panel!==name;
    $("home").inert=paused||!home;
    $("home").classList.toggle("leaving",launch);
    $("home").hidden=!home&&!(launch&&flight.elapsed<.36);
    $("hint").classList.toggle("show",guide);
    $("hint").setAttribute("aria-hidden",String(!guide));
    $("touch").hidden=paused||home||launch||stage==="impact";
    $("launchPause").hidden=paused||!launch||!touchScreen.matches;
  }
  function show(next){
    input.clear();
    panel=next;syncUI();
    audio.active(!paused&&stage!=="home"&&stage!=="impact",prefs);
    if(paused){$(panel).scrollTop=0;$(panel).querySelector("button").focus({preventScroll:true})}
    else if(stage==="home")(previousFocus||$("play")).focus({preventScroll:true});
    else canvas.focus();
  }
  function back(){
    if(!panel){if(stage!=="home")show("menu");return}
    show(panel==="menu"||stage==="home"?"":"menu");
  }
  function play(){
    if(stage!=="home"||paused)return;
    stage="launch";flight=spawn();acc=0;last=performance.now();show("");
  }
  $("play").onclick=play;
  for(const id of ["help","options","pauseHelp","pauseOptions"]){
    $(id).onclick=()=>{
      if(stage==="home")previousFocus=$(id);
      show(id.toLowerCase().includes("help")?"guide":"preferences");
    };
  }
  $("guideBack").onclick=$("prefsBack").onclick=back;
  $("quality").onchange=()=>{
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,Number($("quality").value)));
    resize();draw(0);
  };
  on(touchScreen,"change",syncUI);
  const choose=(key,labels)=>labels.forEach((label,i)=>$(key).add(new Option(label,i)));
  choose("pilot",kit.pilots.map(p=>p.name));
  choose("wing",kit.wings.filter((_,i)=>i%5===0).map(p=>p.name.slice(0,-1)));
  choose("trim",["Amber","Coral","Gold","Lagoon","Lemon"]);
  for(const id of ["pilot","wing","trim"])$(id).onchange=()=>{
    const trim=Number($("trim").value);
    const rig=createCanopyRider(5*Number($("pilot").value)+trim,5*Number($("wing").value)+trim,flight.serial);
    canopy.dispose();canopy=rig;scene.add(canopy.root);
  };
  $("weather").onclick=()=>{
   weatherMode=(weatherMode+1)%3;$("weather").textContent=["Weather · Auto","Weather · Clear","Weather · Storm"][weatherMode];
  };
  $("paraglider").onclick=()=>{
    const glider=airStart(Number($("region").value));
    Object.assign(glider,{mode:"glide",inflation:1,vz:glider.wind.z-20,vy:-3,airspeed:20});
    restart(glider);
  };
  regions.forEach(([label],i)=>$("region").add(new Option(label,i)));
  $("airdrop").onclick=()=>restart(airStart(Number($("region").value)));
  function restart(body){
    stage=body?.mode?"free":"home";
    flight=stage==="free"?body:spawn();
    lens(prefs.reduced?0:flight.airspeed,0,true);
    orbit=vertical=yawView=acc=0;viewDistance=4;helmet=false;previousFocus=null;
    show("");draw(0);
  }
  function retry(){restart();play()}
  $("retry").onclick=retry;
  $("exit").onclick=()=>restart();
  on(window,"keydown",e=>{
    if(e.repeat)return;
    if(stage==="impact"){
      if(e.code==="KeyR")retry();
      else if(e.code==="Escape")restart();
      return;
    }
    if(e.code==="Escape"){back();return}
    if(paused||stage==="home")return;
    if(e.code==="KeyR"){restart();return}
    if(e.code==="KeyV"&&stage!=="launch")helmet=!helmet;
    if(!paused)audio.active(true,prefs);
  });
  on(window,"pointerdown",()=>{if(!paused&&stage!=="home"&&stage!=="impact")audio.active(true,prefs)});
  on(canvas,"pointerdown",e=>canvas.setPointerCapture(e.pointerId));
  on(canvas,"pointermove",e=>{
    if(canvas.hasPointerCapture(e.pointerId)){
      orbit+=e.movementX*.006;vertical=clamp(vertical-e.movementY*.005,-.65,.75);
    }
  });
  on(canvas,"pointerup",()=>{orbit=vertical=0});
  on(window,"blur",()=>{if(!paused&&stage!=="home"&&stage!=="impact")show("menu")});
  on(window,"resize",()=>{resize();if(paused)draw(0)});
  $("cut").onclick=()=>{if(flight.grounded)helmet=!helmet};
  $("settings").onclick=$("launchPause").onclick=()=>show("menu");$("resume").onclick=back;
  $("return").onclick=restart;
  $("motion").onclick=()=>{prefs.reduced=!prefs.reduced;motionLabel()};
  function motionLabel(){document.body.classList.toggle("reduced",prefs.reduced);$("motion").textContent=prefs.reduced?"Full motion":"Reduce motion"}
  motionLabel();
  $("mute").onclick=()=>{prefs.mute=!prefs.mute;$("mute").textContent=prefs.mute?"Unmute":"Mute"};
  function loop(now){
    if(disposed)return;
    const dt=clamp((now-last)/1000,0,.16);last=now;
    if(stage==="impact"){
      if(crashTime<1){
        crashTime+=dt;
        flight.elapsed+=dt*.21;
        draw(dt);
        if(crashTime>=1)audio.active(false,prefs);
      }
    }else if(!paused){
      acc+=dt;
      while(acc>=1/120){
        if(stage==="home"){
          // Keep the summit alive without accepting movement or drifting off the ledge.
          step(flight,{turn:0,lift:0});
        }else if(stage==="launch"){
          step(flight,launchInput(flight));
          if(readyToFly(flight)){stage="guide";syncUI()}
        }else{
          const controls=input.read(flight.grounded);
          if(stage==="guide"&&(hasFlightInput(controls)||flight.grounded)){stage="free";syncUI()}
          step(flight,controls);
        }
        if(flight.crash){
          stage="impact";crashTime=acc=0;helmet=false;
          input.clear();audio.impact();syncUI();
          $("retry").focus({preventScroll:true});break;
        }
        acc-=1/120;
      }
      draw(dt);if(stage!=="impact")audio.update(flight,prefs);frame++;
    }
    requestAnimationFrame(loop);
  }
  syncUI();draw(0);$("boot").hidden=true;requestAnimationFrame(loop);
  return {getState:()=>({mode:"parasailing",stage,paused,flight:{...flight,wind:{...flight.wind}},
    terrain:{sampleHeight:ground(flight.x,flight.z),region:regions[district(flight.x,flight.z)[0]][0]},
    atmosphere:{drawDistance:camera.far},render:{frame,fov:camera.fov,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,helmet,canopyVisible:flight.inflation>0,suitVisible:suitActive(flight)}}),
    dispose(){disposed=true;listeners.abort();input.dispose();audio.dispose();renderer.dispose()}};
}
