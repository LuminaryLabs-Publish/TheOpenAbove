import "./canopy-ui.css";
import {readPlayerPreferences,savePlayerPreferences} from "./player-preferences.js";
import {dressChuteButtons} from "./chute-icon.js";
import {createWorldMap} from "./world-map.js";
import {ledgeBody} from "./ledge-catalog.js";
import {session,practice} from "./freestyle.js";
import {scoreboard} from "./scoreboard.js";
import {atmosphere} from "./atmosphere.js";
import {streamers} from "./streamers.js";
import {flightIntent} from "../domains/parasailing/flight-intent.js";
import {contact} from "./habitat.js";
import {flightFov,chaseArm} from "./flight-view.js";
import {stabilizeTerrainLight} from "./terrain-light.js";
import {pauseCamera} from "./pause-camera.js";
import {launchInput,readyToFly,hasFlightInput} from "./launch.js";
import config from "./gameplay-config.json" with {type:"json"};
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
import {readSuitColors,saveSuitColors,sanitizeSuitColors} from "./suit-colors.js";
import {createCanopyRider} from "./wing.js";
function createWindStreaks(scene){
  const count=300;
  const cylinder=new THREE.CylinderGeometry(.26,.67,1,5,1,true);
  const material=new THREE.MeshBasicMaterial({color:"#ffffff",transparent:true,opacity:.45,depthWrite:false});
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
  const gaze=new THREE.Vector3(),toward=new THREE.Vector3();
  function update(state,inside,reduced,camera){
    camera.getWorldDirection(gaze);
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
      const offAxis=1-gaze.dot(toward.set(x,y,z).sub(camera.position).normalize());
      const side=THREE.MathUtils.smoothstep(offAxis,.027,.20);
      if(!side)continue;
      vector.set(w.x,w.y,w.z).normalize();
      dummy.position.set(x,y,z);
      dummy.quaternion.setFromUnitVectors(axis,vector);
      const length=(seed.length+(Math.max(0,w.lift)*7))*(1+.42*(state.diveRelease?.strength??0));
      const near=side*fade*THREE.MathUtils.smoothstep(Math.hypot(x-state.x,y-state.y,z-state.z),48,310);
      dummy.scale.set((i<130?.79:1.15)*near,length*(.42+.58*near),.94*near);
      dummy.updateMatrix();mesh.setMatrixAt(written,dummy.matrix);mesh.setColorAt(written++,colors[w.y>1.7?2:w.y<0?1:0]);
    }
    mesh.count=written;mesh.instanceMatrix.needsUpdate=true;
    if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  }
  return {mesh,update,reset(){for(const seed of seeds)seed.t=null}};
}
function controls(active){
  const keys=new Set(),pointer=new Map(),listeners=new AbortController();
  let touch=false,toggle=false;
  const kd=e=>{if(!active()||e.target.closest?.("button,select,input"))return;if(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Space"].includes(e.code))e.preventDefault();if(e.code==="KeyC"&&!e.repeat)toggle=true;touch=false;keys.add(e.code);};
  const ku=e=>keys.delete(e.code),blur=()=>{toggle=false;keys.clear();pointer.clear();document.querySelectorAll("[data-control]").forEach(b=>b.classList.remove("active"))};
  addEventListener("keydown",kd);addEventListener("keyup",ku);addEventListener("blur",blur);
  for(const button of document.querySelectorAll("[data-control]")){
    const type=button.dataset.control;
    const down=e=>{if(!active())return;touch=true;e.preventDefault();button.setPointerCapture?.(e.pointerId);pointer.set(e.pointerId,type);button.classList.add("active");};
    const up=e=>{pointer.delete(e.pointerId);if(held(type))return;button.classList.remove("active");};
    const {signal}=listeners;
    button.addEventListener("pointerdown",down,{signal});button.addEventListener("pointerup",up,{signal});
    button.addEventListener("pointercancel",up,{signal});button.addEventListener("lostpointercapture",up,{signal});
  }
  $("cut").addEventListener("click",()=>{if(active()&&!$("cut").matches("[data-view]")){toggle=true;$("game").focus()}},{signal:listeners.signal});
  const held=type=>{for(const key of pointer.values())if(key===type)return true;return false};
  function consume(){const value=toggle;toggle=false;return value}
  return {get touch(){return touch},clear:blur,read:grounded=>({
    toggle:consume(),
    freestyle:keys.has("KeyF")||held("style"),
    roll:Number(keys.has("KeyE")||held("rollR"))-Number(keys.has("KeyQ")||held("rollL")),
    turn:Number(keys.has("KeyD")||keys.has("ArrowRight")||held("right"))-
      Number(keys.has("KeyA")||keys.has("ArrowLeft")||held("left")),
    lift:Number(keys.has(grounded?"KeyW":"KeyS")||keys.has(grounded?"ArrowUp":"ArrowDown")||held("up"))-
      Number(keys.has(grounded?"KeyS":"KeyW")||keys.has(grounded?"ArrowDown":"ArrowUp")||held("down")),
    brake:keys.has("ShiftLeft")||keys.has("ShiftRight")||held("brake"),
    collapse:keys.has("Space")||held("tuck")
  }),dispose(){
    listeners.abort();removeEventListener("keydown",kd);removeEventListener("keyup",ku);removeEventListener("blur",blur);
  }};
}
export function startParasail(){
  dressChuteButtons(document);
  const renderer=new THREE.WebGLRenderer({canvas:$("game"),antialias:true,powerPreference:"high-performance"});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,config.display.maxPixelRatio));
  renderer.setSize(innerWidth,innerHeight,false);
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.22;
  const scene=new THREE.Scene();
  scene.background=new THREE.Color("#9abec4");
  scene.fog=new THREE.FogExp2("#9cb8bb",.000145);
  const lens=flightFov();
  const camera=new THREE.PerspectiveCamera(70,innerWidth/innerHeight,0.4,47000);
  const pauseShot=pauseCamera(config.pause,ground,contact);
  let pauseHeld=false,shownCamera=camera;
  const renderWorld=(view,pausedCamera=false)=>{
    canopy.root.visible=pausedCamera||!helmet;
    shownCamera=view;sky.position.copy(view.position);
    airLight.render(renderer,view);renderer.render(scene,view);
  };
  const light=new THREE.DirectionalLight("#ffe0b2",2.75);light.position.set(-2200,4500,-2500);
  const fill=new THREE.HemisphereLight("#c1e1ff","#a17b69",1.85);
  scene.add(light,light.target,fill);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  light.castShadow=true;
  const shadowAtlas=innerWidth<650?512:innerWidth<1150?1024:1536;
  light.shadow.mapSize.set(shadowAtlas,shadowAtlas);
  Object.assign(light.shadow.camera,{left:-125,right:125,top:125,bottom:-125,near:1,far:1600});
  light.shadow.camera.updateProjectionMatrix();
  light.shadow.normalBias=.14;light.shadow.bias=-.00016;
  const airLight=atmosphere(scene);
  const climate=weather(scene),terrain=landscape(scene,airLight),puffs=particles(scene);
  const layers=Array.from({length:154},(_,i)=>({wrap:true,profile:i%3,x:(hash(i,8)-.5)*22000,
    z:(hash(i,35)-.5)*22000,y:920+hash(i,19)*2200+(i%5===0?2950:0)}));
  const clouds=createCloudComboVisualKit(scene,layers,()=>null,windAt);
  const tint=new THREE.Color(),sun={value:0},updateTerrainLight=stabilizeTerrainLight(light,ground);
  const sky=airLight.sky;
  const world={windAt,ground};
  const {pilot,wing,trim}=config.equipment;
  let canopy=createCanopyRider(pilot==null?undefined:pilot*5+trim,wing==null?undefined:wing*5+trim,0,world);scene.add(canopy.root);
  let suitStorage;
  try{suitStorage=globalThis.localStorage}catch{}
  const suitDefaults=canopy.defaultSuitColors;
  let suitColors=readSuitColors(suitStorage,suitDefaults);
  canopy.setSuitColors(suitColors);
  const currents=streamers(scene),ribbons=createWindStreaks(scene),wake=slipstream(scene),audio=flightSound();
  const board=scoreboard(),acroCamera=new THREE.Quaternion(),acroArm=new THREE.Vector3();
  let run=session(),blend=0;
  const playerPrefs=readPlayerPreferences(suitStorage,{sensitivity:config.flight.sensitivity,
    invert:config.flight.invertPitch,mute:false,reduced:matchMedia("(prefers-reduced-motion:reduce)").matches});
  const prefs={...config.audio,look:true,mute:playerPrefs.mute,reduced:playerPrefs.reduced};
  let flight=spawn(),paused=false,disposed=false,frame=0,last=performance.now(),acc=0;
  let yawView=0,viewDistance=4,orbit=0,vertical=0,helmet=false;
  let practiceStart=null;
  let crashTime=0,stage="home",panel="",previousFocus=null,launchLedge=null,mapFrom="",mapFocus=null;
  const input=controls(()=>!paused&&stage!=="home"&&stage!=="impact");
  const touchScreen=matchMedia("(pointer:coarse),(max-width:700px)");
  const weatherMode=({auto:0,clear:1,storm:2})[config.world.weather]??0;
  const look=new THREE.Vector3(),arm=chaseArm(ground,contact),loopArm=chaseArm(ground,contact),intent=flightIntent();
  let looking=false,drag=null,lastPointer=null,steered=false;
  const manual=()=>!paused&&(stage==="guide"||stage==="free");
  let pointerType="mouse",pendingLock=false;
  const inFlight=()=>!paused&&!disposed&&stage!=="home"&&stage!=="impact";
  function lockMouse(){
    // The initiating pointer determines capture, independent of window width.
    if(!inFlight()||readyAtLedge()||pointerType!=="mouse"||!config.flight.pointerLock||document.pointerLockElement||
       pendingLock||!canvas.requestPointerLock||navigator.userActivation?.isActive===false)return;
    pendingLock=true;
    try{canvas.requestPointerLock()?.catch(()=>{pendingLock=false})}
    catch{pendingLock=false}
  }
  function clearAim(){
    looking=steered=false;drag=lastPointer=null;
    intent.reset();orbit=vertical=0;
    if(document.pointerLockElement===$("game"))document.exitPointerLock();
  }
  function draw(dt){
    const [area,nextArea,mix]=district(flight.x,flight.z);
    const reduced=prefs.reduced,mist=area===14||area===19;
    const storm=climate(flight,reduced,weatherMode);
    const daylight=.5+.5*Math.cos(flight.elapsed/290);
    sun.value=.17+daylight*.23;
    const haze=id=>id===14||id===19?.000145:[3,7,12,17].includes(id)?.000050:.000062;
    const altitudeHaze=1-.15*THREE.MathUtils.smoothstep(flight.glide,450,2450);
    scene.fog.density=(haze(area)*(1-mix)+haze(nextArea)*mix)*altitudeHaze+storm*.000106;
    const skyTone=id=>[3,5,7,12,17].includes(id)?0xefd6b0:[14,19].includes(id)?0x9baaba:0xc9dce7;
    scene.fog.color.set(skyTone(area)).lerp(tint.set(skyTone(nextArea)),mix);
    const quality=config.display.maxPixelRatio;
    airLight.update(flight,storm,sun.value,quality,mist);
    fill.intensity=1.38+daylight*.27+storm*.54;
    fill.color.set("#b6d4f5").lerp(tint.set("#acbad0"),storm*.62);
    light.color.set("#fff0d1").lerp(tint.set("#d7e5ff"),storm*.74);
    light.intensity=(1.75+daylight*1.83)*(1-.57*storm);
    flight.reduced=reduced;
    flight.trickAge=run.state.time-(run.state.event?.time??-100);
    terrain(flight);
    updateTerrainLight(flight,sun.value,quality,storm,terrain);
    const buffet=reduced?0:THREE.MathUtils.smoothstep(flight.airspeed,35,125);
    canopy.update(flight,buffet);
    puffs(flight,dt,reduced);
    const started=stage!=="home";
    const intro=started?(stage==="launch"&&!reduced?1-THREE.MathUtils.smoothstep(flight.elapsed,0,1.4):0):1;
    if(!looking){
      const decay=reduced?0:Math.exp(-dt*9);
      orbit*=decay;vertical*=decay;
    }
    const lead=intent.lead(flight);
    const aim=lead+intro*(reduced?0:.065*Math.sin(flight.elapsed*.28))+flight.yaw+orbit-(reduced?0:flight.bank*.14);
    yawView=dt&&!looking&&Math.abs(lead)<.001&&prefs.look&&!prefs.reduced?yawView+(aim-yawView)*(1-Math.exp(-(flight.mode==="wingsuit"||flight.mode==="fall"?14:7)*dt)):aim;
    const suit=suitActive(flight),near=prefs.reduced?0:flight.near;
    const reach=flight.inflation;
    const wide=Math.max(14.65,10.5/camera.aspect);
    const close=Math.max(3.55+intro*1.4,2.35/camera.aspect)-.53*near;
    const speedBack=(reduced?0:.9)*THREE.MathUtils.smoothstep(flight.airspeed,40,135)*(1-reach);
    const distance=speedBack+close+(wide-close)*reach;
    viewDistance=dt?viewDistance+(distance-viewDistance)*(1-Math.exp(-6*dt)):distance;
    const sin=Math.sin(yawView),cos=Math.cos(yawView);
    const portrait=camera.aspect<=.9;
    const offset=portrait?0:-intro*camera.aspect*.29*viewDistance;
    // Follow the velocity in a dive. Keep the horizon readable when pulling up.
    const tilt=(suit?clamp(flight.pitch,-1.29,.61):0);
    const pitchLead=intent.trim*(suit?.34:.12);
    const elevation=clamp(vertical-pitchLead+(flight.grounded?.21:.32-.71*tilt-.08*near),-1.39,1.52);
    const back=viewDistance*Math.cos(elevation)*(1-reach)+viewDistance*reach*Math.cos(vertical);
    const up=(.38+viewDistance*Math.sin(elevation))*(1-reach)+(4+viewDistance*(.22+Math.sin(vertical)))*reach;
    camera.position.set(flight.x-sin*back,flight.y+up,flight.z+cos*back);
    camera.position.y=Math.max(camera.position.y,ground(camera.position.x,camera.position.z)+.9);
    const center=(flight.grounded?.38:.72)+.32*tilt+3.05*reach+(portrait?intro*viewDistance*.038:0);
    look.set(flight.x+cos*offset,flight.y+center,flight.z+sin*offset);
    if(!helmet&&!flight.grounded)arm(camera,flight,dt);
    camera.lookAt(look);
    if(started&&!prefs.reduced)camera.rotateZ(flight.bank*.115*(1-reach));
    canopy.root.visible=!helmet;
    if(helmet){
      camera.position.set(flight.x,flight.y+(flight.grounded?.95:.4),flight.z);
      camera.rotation.set(tilt+pitchLead-vertical,-yawView,reduced?0:-flight.bank*.24,"YXZ");
    }
    if(stage==="impact"&&!reduced){
      const t=crashTime;
      camera.rotateX(.06*Math.sin(38*t)*Math.exp(-14*t));
      canopy.root.rotateX(t*3.8);canopy.root.rotateZ(t*2.3);
      canopy.root.position.y+=.65*Math.sin(Math.min(Math.PI,t*3.5));
    }
    const rotating=flight.frameQ&&(flight.loop||flight.flip||flight.twist);
    blend=THREE.MathUtils.clamp(blend+(rotating?1:-1)*dt*6,0,1);
    if(blend&&!reduced){
      if(rotating)acroCamera.fromArray(flight.frameQ);
      const q=acroCamera.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-vertical,-orbit,0,"YXZ")));
      acroArm.set(0,helmet?.35:.88,helmet?0:4.65).applyQuaternion(q);
      acroArm.x+=flight.x;acroArm.y+=flight.y;acroArm.z+=flight.z;
      acroArm.y=Math.max(acroArm.y,ground(acroArm.x,acroArm.z)+.55);
      camera.position.lerp(acroArm,blend);
      if(!helmet)loopArm(camera,flight,dt);
      camera.quaternion.slerp(q,blend);
    }
    board.render({...run.state,speed:flight.airspeed},manual()&&!flight.grounded);
    camera.fov=lens(flight.airspeed,dt,!started,camera.aspect,helmet,reduced);
    camera.updateProjectionMatrix();
    for(const zone of layers){
      zone.dx=22000*Math.round((flight.x-zone.x)/22000);
      zone.dz=22000*Math.round((flight.z-zone.z)/22000);
      zone.x+=zone.dx;zone.z+=zone.dz;
    }
    clouds.update(flight.elapsed,reduced,mist);
    ribbons.update(flight,()=>true,reduced,camera);
    currents(flight,camera,reduced);
    const view=pauseShot.returnFrame(camera,flight,performance.now(),prefs.reduced);
    wake(flight,canopy,reduced,view,renderer.domElement.height);
    renderWorld(view,view!==camera);
    if(stage==="launch"&&flight.elapsed>.36)$("home").hidden=true;
    const label=(id,t)=>{const node=$(id).querySelector(".chute-label")??$(id);if(node.textContent!==t)node.textContent=t};
    $("ledgeTakeoff").hidden=!readyAtLedge();
    label("up",flight.grounded?"Run":"Pull");label("dive",flight.grounded?"Jump":flight.inflation?"Fold":"Dive");
    label("brake",flight.grounded?"Sprint":"Flare");
    $("cut").toggleAttribute("data-view",flight.grounded);
    label("cut",flight.grounded?"View":flight.inflation?"Cut":"Chute");
  }
  const canvas=$("game"),listeners=new AbortController();
  const on=(el,name,fn,capture=false)=>el.addEventListener(name,fn,{capture,signal:listeners.signal});
  const atlas=createWorldMap({getPosition:()=>flight,onVisit:visitLedge,signal:listeners.signal});
  function openAtlas(){
    if(panel==="atlas")return closeAtlas();
    mapFocus=document.activeElement;
    if(stage==="home"&&!panel)previousFocus=mapFocus;
    mapFrom=panel;show("atlas");atlas.open();$("atlasPlot").focus({preventScroll:true});
  }
  function closeAtlas(){
    const next=mapFrom,focus=mapFocus;mapFrom="";mapFocus=null;
    show(next);
    if(focus?.isConnected&&focus.getClientRects().length&&!focus.closest("[hidden],[inert]"))focus.focus({preventScroll:true});
    else if(stage==="impact")$("lossAtlas").focus({preventScroll:true});
  }
  function readyAtLedge(){
    return !!(launchLedge&&flight.grounded&&stage==="free"&&Math.abs(flight.speed)<.1&&
      Math.hypot(flight.x-launchLedge.x,flight.z-launchLedge.z)<1);
  }
  function visitLedge(ledge){
    // Going to a different start abandons the current run, never banks points.
    mapFocus=null;mapFrom="";restart(ledgeBody(ledge),ledge);
  }
  function takeoff(ledge=launchLedge){
    practiceStart=null;stage="launch";launchLedge=ledge;run=session();blend=0;
    flight=ledge?ledgeBody(ledge):spawn();acc=0;last=performance.now();show("");
  }
  for(const id of ["homeAtlas","flightAtlas","lossAtlas","pauseAtlas"])$(id).onclick=openAtlas;
  $("atlasBack").onclick=closeAtlas;
  $("ledgeTakeoff").onclick=()=>{if(readyAtLedge())takeoff()};
  // Sustained missed frames reduce fill cost only. Keep simulation, UI, lens
  // and world range intact. Require headroom before increasing resolution.
  let cost=0,samples=0,scale=1;
  function tune(dt){
    if(!config.display.adaptiveResolution||dt<=0)return;
    cost+=dt;samples++;
    if(samples<10)return;
    const average=cost/samples;
    cost=samples=0;
    const next=average>.105?.5:average>.075?.62:average>.042?Math.max(.62,scale-.12):
      average<.019?Math.min(1,scale+.05):scale;
    if(Math.abs(next-scale)<.01)return;
    scale=next;
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,config.display.maxPixelRatio)*scale);
  }
  function resize(){
    camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
    renderer.setSize(innerWidth,innerHeight,false);
  }
  function syncUI(){
    paused=!!panel;
    $("performanceBar").hidden=!manual()||flight.grounded;
    const home=stage==="home",launch=stage==="launch",guide=stage==="guide"&&!paused;
    $("sheet").hidden=!paused;
    document.body.classList.toggle("ui-paused",paused);
    $("loss").hidden=stage!=="impact"||paused;
    $("ledgeActions").hidden=paused||home||launch||stage==="impact";
    $("ledgeTakeoff").hidden=!readyAtLedge();
    for(const name of ["menu","guide","preferences","atlas","suit","practice"])$(name).hidden=panel!==name;
    $("home").inert=paused||!home;
    $("home").classList.toggle("leaving",launch);
    $("home").hidden=!home&&!(launch&&flight.elapsed<.36);
    $("hint").classList.toggle("show",guide);
    $("hint").setAttribute("aria-hidden",String(!guide));
    $("touch").hidden=paused||home||launch||stage==="impact";
    $("launchPause").hidden=paused||!launch||!touchScreen.matches;
  }
  function show(next){
    const from=panel;
    input.clear();clearAim();
    if(panel==="atlas"&&next!=="atlas")atlas.close();
    if(next==="menu"&&!pauseHeld&&stage!=="home"&&stage!=="impact"){
      pauseHeld=true;
      const now=performance.now();
      pauseShot.begin(shownCamera,flight,now);
      renderWorld(pauseShot.pausedFrame(camera,now,prefs.reduced),true);
    }else if(pauseHeld&&(next==="suit"||(from==="suit"&&next==="menu"))){
      const now=performance.now();
      const outfit=next==="suit"?canopy.outfitFrame(innerWidth<=700&&innerHeight>=450):null;
      pauseShot.begin(shownCamera,flight,now,outfit);
      renderWorld(pauseShot.pausedFrame(camera,now,prefs.reduced),true);
    }else if(!next&&pauseHeld){
      pauseHeld=false;pauseShot.resume(performance.now(),prefs.reduced);
    }
    panel=next;syncUI();
    audio.active(!paused&&stage!=="home"&&stage!=="impact",prefs);
    if(paused){$(panel).scrollTop=0;(from==="suit"&&next==="menu"?$("pauseSuit"):$(panel).querySelector("button")).focus({preventScroll:true})}
    else if(stage==="home")(previousFocus||$("play")).focus({preventScroll:true});
    else {canvas.focus();lockMouse()}
  }
  function back(){
    if(panel==="atlas"){closeAtlas();return}
    if(!panel){if(stage!=="home")show("menu");return}
    show(panel==="menu"||stage==="home"?"":"menu");
  }
  const practiceDescriptions={
    air:"Start in the suit above the region.",
    paraglider:"Start under canopy and stay up in rising air.",
    bridge:"Start along a plateau bridge approach.",
    town:"Follow a low line into the settlement.",
    sky:"Start high with room to build speed and link tricks."
  };
  function startPractice(mode,region){
    const start={mode,region};
    if(["bridge","town","sky"].includes(mode)){restart(practice(region,mode==="sky",mode==="bridge"),null,start);return}
    const body=airStart(region);
    if(mode==="paraglider")Object.assign(body,{mode:"glide",inflation:1,vz:body.wind.z-20,vy:-3,airspeed:20});
    restart(body,null,start);
  }
  function play(){
    if(stage!=="home"||paused)return;
    const {mode,region}=config.launch;
    if(Object.hasOwn(practiceDescriptions,mode)){startPractice(mode,region);return}
    takeoff(null);
  }
  const practiceRegion=$("practiceRegion"),practiceMode=$("practiceMode");
  for(const [i,[name]] of regions.entries())practiceRegion.add(new Option(name,String(i)));
  practiceRegion.value=String(config.launch.region);
  if(Object.hasOwn(practiceDescriptions,config.launch.mode))practiceMode.value=config.launch.mode;
  const practiceHint=()=>$("practiceHint").textContent=practiceDescriptions[practiceMode.value];
  practiceHint();on(practiceMode,"change",practiceHint);
  $("homePractice").onclick=()=>{previousFocus=$("homePractice");show("practice")};
  $("practiceBack").onclick=back;
  $("practiceFly").onclick=()=>startPractice(practiceMode.value,Number(practiceRegion.value));
  $("play").onclick=play;
  for(const id of ["help","options","pauseHelp","pauseOptions"]){
    $(id).onclick=()=>{
      if(stage==="home")previousFocus=$(id);
      show(id.toLowerCase().includes("help")?"guide":"preferences");
    };
  }
  $("guideBack").onclick=$("prefsBack").onclick=$("suitBack").onclick=back;
  const suitInputs=[...$("suit").querySelectorAll("[data-suit-color]")];
  function paintSuitControls(){
    for(const input of suitInputs)input.value=suitColors[input.dataset.suitColor];
    for(const shape of $("suit").querySelectorAll("[data-suit-swatch]"))shape.setAttribute("fill",suitColors[shape.dataset.suitSwatch]);
    $("suitReset").disabled=suitInputs.every(input=>suitColors[input.dataset.suitColor]===suitDefaults[input.dataset.suitColor]);
  }
  function changeSuitColors(next){
    suitColors=sanitizeSuitColors(next,suitDefaults);
    canopy.setSuitColors(suitColors);saveSuitColors(suitStorage,suitColors);paintSuitControls();
    // Re-render the frozen camera, without advancing cloth, flight or score.
    if(pauseHeld)renderWorld(pauseShot.pausedFrame(camera,performance.now(),prefs.reduced),true);
    else renderWorld(shownCamera);
  }
  $("pauseSuit").onclick=()=>{paintSuitControls();show("suit")};
  $("suitReset").onclick=()=>{changeSuitColors(suitDefaults);$("suitBack").focus({preventScroll:true})};
  for(const field of suitInputs)on(field,"input",()=>changeSuitColors({...suitColors,[field.dataset.suitColor]:field.value}));

  on(touchScreen,"change",syncUI);
  $("sensitivity").value=playerPrefs.sensitivity;
  $("invert").checked=playerPrefs.invert;
  $("mute").checked=playerPrefs.mute;
  const persistPrefs=()=>savePlayerPreferences(suitStorage,{sensitivity:Number($("sensitivity").value),
    invert:$("invert").checked,mute:prefs.mute,reduced:prefs.reduced});
  on($("sensitivity"),"change",persistPrefs);
  on($("invert"),"change",persistPrefs);
  $("hint").classList.toggle("classic",config.flight.steering==="classic");
  $("walk").onclick=()=>restart(flight,launchLedge,practiceStart);
  function restart(body,ledge=null,start=null){
    pauseHeld=false;pauseShot.reset();shownCamera=camera;
    launchLedge=ledge;practiceStart=start;
    run=session();blend=0;
    stage=body?.mode?"free":"home";
    flight=stage==="free"?body:spawn();
    lens(flight.airspeed,0,true,camera.aspect,helmet,prefs.reduced);
    orbit=vertical=yawView=acc=0;viewDistance=4;helmet=false;previousFocus=null;
    show("");draw(0);
  }
  function retry(){
    if(launchLedge){takeoff();return}
    if(practiceStart){startPractice(practiceStart.mode,practiceStart.region);return}
    restart();play();
  }
  $("retry").onclick=retry;
  $("exit").onclick=()=>restart();
  on(window,"keydown",e=>{
    if(e.repeat)return;
    if(e.key==="Tab"&&panel&&panel!=="atlas"){
      const items=[...$(panel).querySelectorAll("button:not(:disabled),input:not(:disabled),select:not(:disabled)")].filter(el=>el.getClientRects().length);
      const first=items[0],last=items.at(-1);
      if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus()}
      else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus()}
    }
    if(e.code==="KeyM"&&!e.target.closest?.("input,select,textarea,[contenteditable]")){e.preventDefault();openAtlas();return}
    if(panel==="atlas"){if(e.code==="Escape")closeAtlas();return}
    if(stage==="impact"){
      if(e.code==="KeyR")retry();
      else if(e.code==="Escape")restart();
      return;
    }
    if(e.code==="Escape"){back();return}
    if(paused||stage==="home")return;
    if(e.code==="KeyR"){if(launchLedge)visitLedge(launchLedge);else if(practiceStart)retry();else restart();return}
    if(e.code==="KeyV"&&stage!=="launch")helmet=!helmet;
    if(!paused)audio.active(true,prefs);
  });
  on(window,"pointerdown",e=>{pointerType=e.pointerType},true);
  on(window,"pointerdown",()=>{if(!paused&&stage!=="home"&&stage!=="impact")audio.active(true,prefs)});
  const classic=()=>config.flight.steering==="classic"||flight.grounded;
  function finishDrag(e){
    if(e&&drag!==e.pointerId)return;
    drag=null;looking=false;lastPointer=null;
  }
  on(canvas,"contextmenu",e=>{if(manual())e.preventDefault()});
  on(canvas,"pointerdown",e=>{
    if(!manual()||drag!==null)return;
    drag=e.pointerId;looking=e.button===2||classic();
    lastPointer=[e.clientX,e.clientY];
    if(!document.pointerLockElement)canvas.setPointerCapture(e.pointerId);
    if(e.button===0)lockMouse();
  });
  on(canvas,"pointermove",e=>{
    if(!manual()||drag!==null&&drag!==e.pointerId)return;
    const locked=document.pointerLockElement===canvas&&e.pointerType==="mouse";
    if(e.pointerType!=="mouse"&&drag===null)return;
    const prior=lastPointer;lastPointer=[e.clientX,e.clientY];
    if(!prior&&!locked)return;
    const dx=locked?e.movementX:e.clientX-prior[0],dy=locked?e.movementY:e.clientY-prior[1];
    if(!dx&&!dy)return;
    const k=Number($("sensitivity").value)*config.flight.mouseGain*(e.pointerType==="touch"?config.flight.touchGain:1);
    if(looking){
      orbit+=dx*k;vertical=clamp(vertical-dy*k,-1.32,1.32);
    }else if(!classic()){
      intent.aim(flight,dx*k,dy*k*($("invert").checked?1:-1));
      steered=true;
    }
  });
  on(canvas,"pointerleave",()=>{if(drag===null)lastPointer=null});
  for(const event of ["pointerup","pointercancel","lostpointercapture"])on(canvas,event,finishDrag);
  on(document,"pointerlockerror",()=>{pendingLock=false});
  on(document,"pointerlockchange",()=>{
    pendingLock=false;lastPointer=null;
    if(document.pointerLockElement===canvas){
      if(!inFlight()||!config.flight.pointerLock)document.exitPointerLock();
      return;
    }
    finishDrag();input.clear();
    // Some browsers consume Escape before sending a key event to the page.
    if(inFlight())show("menu");
  });
  on($("eye"),"pointerdown",e=>{
    if(!manual()||drag!==null)return;
    drag=e.pointerId;looking=true;
    $("eye").setPointerCapture(drag);
    lastPointer=[e.clientX,e.clientY];
  });
  on($("eye"),"pointermove",e=>{
    if(!looking||drag!==e.pointerId)return;
    orbit+=(e.clientX-lastPointer[0])*.012;
    vertical=clamp(vertical-(e.clientY-lastPointer[1])*.012,-1.32,1.32);
    lastPointer=[e.clientX,e.clientY];
  });
  for(const event of ["pointerup","pointercancel","lostpointercapture"])on($("eye"),event,finishDrag);
  on($("view"),"click",()=>{if(manual()){helmet=!helmet;canvas.focus()}});
  on(window,"blur",()=>{if(!paused&&stage!=="home"&&stage!=="impact")show("menu")});
  on(window,"resize",()=>{
    resize();
    if(paused&&pauseHeld&&panel!=="atlas"){
      const now=performance.now();
      if(panel==="suit")pauseShot.begin(shownCamera,flight,now,canopy.outfitFrame(innerWidth<=700&&innerHeight>=450));
      renderWorld(pauseShot.pausedFrame(camera,now,prefs.reduced),true);
    }
    else if(paused&&!pauseHeld)draw(0);
  });
  $("cut").onclick=()=>{if(flight.grounded)helmet=!helmet};
  $("settings").onclick=$("launchPause").onclick=()=>show("menu");$("resume").onclick=back;
  $("return").onclick=()=>restart();
  $("motion").checked=prefs.reduced;
  const applyMotion=()=>{prefs.reduced=$("motion").checked;document.body.classList.toggle("reduced",prefs.reduced)};
  $("motion").onchange=()=>{
    applyMotion();persistPrefs();
    if(pauseHeld)renderWorld(pauseShot.pausedFrame(camera,performance.now(),prefs.reduced),true);
  };applyMotion();
  $("mute").onchange=()=>{prefs.mute=$("mute").checked;persistPrefs();audio.active(!paused&&stage!=="home"&&stage!=="impact",prefs)};
  function loop(now){
    if(disposed)return;
    const dt=clamp((now-last)/1000,0,.16);last=now;
    if(paused&&pauseHeld&&panel!=="atlas"){
      const state=pauseShot.snapshot().mode;
      if(state!=="held")renderWorld(pauseShot.pausedFrame(camera,now,prefs.reduced),true);
    }else if(stage==="impact"){
      if(!paused&&crashTime<1){
        crashTime+=dt;
        flight.elapsed+=dt*.21;
        draw(dt);
        if(crashTime>=1)audio.active(false,prefs);
      }
    }else if(!paused){
      tune(dt);acc+=dt;
      while(acc>=1/120){
        if(stage==="home"){
          // Keep the summit alive without accepting movement or drifting off the ledge.
          step(flight,{turn:0,lift:0});
        }else if(stage==="launch"){
          step(flight,launchInput(flight));
          if(readyToFly(flight)){stage="guide";syncUI()}
        }else{
          const controls=intent.read(flight,input.read(flight.grounded),1/120);
          if(stage==="guide"&&(steered||hasFlightInput(controls)||flight.grounded)){stage="free";syncUI()}
          if(flight.grounded)step(flight,controls);
          else run.advance(flight,controls);
          if(flight.grounded)intent.reset();
        }
        if(flight.crash||run.state.finished){
          board.finish(run.state);
          stage="impact";crashTime=acc=0;helmet=false;
          input.clear();clearAim();if(flight.crash)audio.impact();else audio.active(false,prefs);syncUI();
          $("retry").focus({preventScroll:true});break;
        }
        acc-=1/120;
      }
      draw(dt);if(stage!=="impact")audio.update(flight,prefs);frame++;
    }
    requestAnimationFrame(loop);
  }
  syncUI();draw(0);$("boot").hidden=true;requestAnimationFrame(loop);
  return {getState:()=>({mode:"parasailing",stage,paused,aim:{looking,lead:intent.lead(flight),trim:intent.trim,orbit,vertical},run:run.snapshot(),records:board.best,flight:{...flight,frameQ:flight.frameQ?.slice(),loop:flight.loop&&{...flight.loop},wind:{...flight.wind}},
    worldMap:{open:panel==="atlas",ledge:launchLedge?.id??null},
    suit:{colors:{...suitColors},defaults:{...suitDefaults},editorOpen:panel==="suit"},
    pauseCamera:pauseShot.snapshot(),
    terrain:{sampleHeight:ground(flight.x,flight.z),region:regions[district(flight.x,flight.z)[0]][0]},
    atmosphere:{drawDistance:camera.far,quality:config.display.maxPixelRatio,shadows:light.castShadow,shafts:config.display.maxPixelRatio>=1},render:{frame,scale,fov:camera.fov,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,helmet,canopyVisible:flight.inflation>0,suitVisible:suitActive(flight)}}),
    dispose(){disposed=true;atlas.close();clearAim();listeners.abort();input.dispose();audio.dispose();
      canopy.dispose();terrain.dispose();clouds.dispose();airLight.dispose();light.shadow.dispose();
      const resources=new Set();
      scene.traverse(o=>{
        if(o.geometry)resources.add(o.geometry);
        if(o.material)resources.add(o.material);
        if(o.isInstancedMesh)resources.add(o);
      });
      for(const resource of resources)resource.dispose();
      renderer.dispose()}};
}
