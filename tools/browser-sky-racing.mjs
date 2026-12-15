import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";

const base="http://127.0.0.1:4173/TheOpenAbove/";
const server=spawn("./node_modules/.bin/vite",
  ["preview","--host","127.0.0.1","--port","4173","--strictPort"],
  {stdio:["ignore","pipe","pipe"]});
let output="";
server.stdout.on("data",data=>{output+=data.toString();});
server.stderr.on("data",data=>{output+=data.toString();});
async function ready() {
  for(let n=0;n<90;n++){
    if(server.exitCode!==null)throw new Error("Vite preview exited: "+output);
    try {const response=await fetch(base);if(response.ok)return;}catch{}
    await new Promise(resolve=>setTimeout(resolve,250));
  }
  throw new Error("Preview startup exceeded 22.5 seconds: "+output);
}
let browser;
try {
  await ready();
  browser=await chromium.launch({
    headless:true,
    executablePath:process.env.NEXUS_CHROMIUM_EXECUTABLE||undefined,
    args:["--no-sandbox","--enable-webgl","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]
  });
  const page=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1});
  const errors=[];
  page.on("pageerror",error=>errors.push(String(error?.stack||error)));
  const response=await page.goto(base,{waitUntil:"domcontentloaded",timeout:45000});
  assert.equal(response.status(),200);
  await page.waitForFunction(()=>
    Boolean(window.GameHost?.getState?.()) && document.getElementById("boot")?.hidden===true,
    null,{timeout:45000}
  );
  // Use flight time so a slow software renderer exercises the same controls.
  const flyFor=async seconds=>{
    const start=await page.evaluate(()=>window.GameHost.getState().flight.elapsed);
    await page.waitForFunction(t=>window.GameHost.getState().flight.elapsed>=t,
      start+seconds,{timeout:30000});
  };
  const startState=await page.evaluate(()=>window.GameHost.getState());
  assert.equal(startState.mode,"parasailing");
  assert.equal(startState.combo.totalClouds,13);
  assert.ok(startState.atmosphere.drawDistance>=40000);
  assert.ok(startState.terrain.sampleHeight<startState.flight.y);
  const state=()=>page.evaluate(()=>window.GameHost.getState());
  await page.getByRole("button",{name:"Launch wingsuit"}).click();
  const launch=await state();
  assert.equal(launch.flight.mode,"wingsuit");
  assert.ok(launch.render.suitVisible&&!launch.render.canopyVisible);
  await page.waitForFunction(()=>GameHost.getState().flight.charge===1,null,{timeout:90000});
  const low=await state();
  assert.ok(low.flight.glide>=5&&low.flight.glide<=35&&low.flight.lowDistance>=160&&low.flight.bestRun>=120);
  assert.ok(low.score>=160&&low.flight.protectedRise===0);
  console.log("Clean proximity pass",low.flight.lowDistance,low.flight.glide);
  await page.keyboard.down("KeyJ");
  await page.keyboard.down("KeyW");
  await flyFor(.85);
  const thrust=await state();
  assert.equal(thrust.flight.mode,"jet");
  assert.ok(thrust.flight.airspeed>low.flight.airspeed+15&&thrust.flight.energy<1);
  assert.ok(thrust.flight.vy>10&&thrust.flight.charge===0);
  await page.keyboard.up("KeyW");await page.keyboard.up("KeyJ");
  await page.keyboard.down("Space");await flyFor(.45);
  assert.equal((await state()).flight.mode,"fall");
  await page.keyboard.up("Space");await flyFor(.2);
  assert.equal((await state()).flight.mode,"wingsuit");
  await page.keyboard.press("KeyC");await flyFor(1.8);
  const chute=await state();
  assert.ok(chute.flight.mode==="glide"&&chute.render.canopyVisible&&!chute.render.suitVisible);
  await page.keyboard.press("KeyC");await flyFor(.2);
  assert.equal((await state()).flight.mode,"wingsuit");
  console.log("Jet, tuck, canopy and return passed",thrust.flight.airspeed);
  await page.keyboard.press("KeyP");await page.locator("#home").click();
  await page.getByRole("button",{name:"Paraglider"}).click();
  assert.equal((await state()).flight.mode,"glide");
  await page.keyboard.down("KeyW");
  await page.keyboard.down("KeyD");
  await page.keyboard.down("Space");
  await flyFor(1.1);
  await page.keyboard.up("KeyW");
  await page.keyboard.up("KeyD");
  await page.keyboard.up("Space");
  const endState=await page.evaluate(()=>window.GameHost.getState());
  assert.equal(endState.route.started,true);
  assert.ok(endState.flight.z<startState.flight.z-10,
    "Parasail must drift downwind after player starts.");
  assert.ok(endState.flight.yaw>startState.flight.yaw,
    "Brake-line steering must rotate the parasail.");
  assert.ok(endState.flight.pitch>startState.flight.pitch,
    "Pitch input must adjust the canopy rather than force an unrealistic climb.");
  assert.ok(endState.flight.wind && Number.isFinite(endState.flight.wind.y),
    "Terrain-aware wind must be available.");
  await page.keyboard.down("Space");
  await flyFor(1.0);
  const collapsed=await page.evaluate(()=>window.GameHost.getState());
  assert.ok(collapsed.flight.canopyCollapse>.65,"Holding Space must pull in canopy");
  assert.ok(collapsed.flight.vy<endState.flight.vy-2,"Holding Space must accelerate descent");
  assert.match(await page.locator("#canopyStatus").textContent(),/PULLED IN/);
  await page.keyboard.up("Space");
  await flyFor(1.1);
  const reopened=await page.evaluate(()=>window.GameHost.getState());
  assert.ok(reopened.flight.canopyCollapse<collapsed.flight.canopyCollapse*.3,
    "Canopy must reinflate on release");
  await page.waitForFunction(()=>window.GameHost.getState().combo.combo>=1,
    null,{timeout:20000});
  const chained=await page.evaluate(()=>window.GameHost.getState());
  assert.ok(chained.combo.momentum>0,"Cloud skim must award persistent speed");
  assert.match(await page.locator("#comboScore").textContent(),/PTS/);
  // TOA-014 V2 real browser input: Space alone cannot trigger a reward.
  await page.keyboard.press("KeyR");
  await page.keyboard.down("Space");
  await flyFor(1.85);
  const dive=await page.evaluate(()=>window.GameHost.getState());
  assert.ok(dive.flight.canopyCollapse>=.8,"Space must collapse canopy");
  assert.equal(dive.slingshot.awards,0,"Holding Space must never award early");
  await page.keyboard.up("Space");
  await flyFor(0.78);
  assert.equal((await page.evaluate(()=>window.GameHost.getState())).slingshot.awards,0,
    "Without W pull-back the dive must not trigger an automatic speed reward");

  // New flight: hold Space for a sustained dive, then release and pull back with W.
  await page.keyboard.press("KeyR");
  await page.keyboard.down("Space");
  // SwiftShader can render slower than real time: wait for simulation evidence,
  // not an assumed wall-clock duration of a held input.
  await page.waitForFunction(()=>{
    const state=window.GameHost.getState();
    return state.slingshot.diveDistance>=7 && state.flight.canopyCollapse>=.8;
  },null,{timeout:30000});
  const armed=await page.evaluate(()=>window.GameHost.getState());
  assert.ok(armed.slingshot.diveDistance>=7,
    "Dive must accumulate real downward distance before earning a slingshot");
  await page.keyboard.down("KeyW");
  await page.keyboard.up("Space");
  // Bound the maneuver by simulation time, separately from GPU throughput.
  const released=await state();
  console.log("Dive release",released.flight.elapsed,released.slingshot.diveDistance,released.flight.wind.y);
  await page.waitForFunction(t=>{
    const s=window.GameHost.getState();
    return s.slingshot.awards===1||s.flight.elapsed>t+2;
  },released.flight.elapsed,{timeout:45000});
  const slingshot=await page.evaluate(()=>window.GameHost.getState());
  assert.equal(slingshot.slingshot.awards,1,JSON.stringify({
    elapsed:slingshot.flight.elapsed,armed:armed.slingshot,release:released.slingshot,
    result:slingshot.slingshot,wind:slingshot.flight.wind,flight:slingshot.flight.mode
  }));
  assert.equal(slingshot.slingshot.lastEvent?.kind,"dive-to-lift-slingshot");
  assert.ok(slingshot.slingshot.lastEvent.updraft>.55,
    "Slingshot requires measured rising air");
  assert.ok(slingshot.slingshot.lastEvent.diveDistance>=7);
  assert.ok(slingshot.flight.chainVelocity>=7,"Earned speed must persist");
  assert.ok(slingshot.flight.vy>0,
    "A real slingshot must generate upward motion, not just a speed number");
  const recoveryHeight=slingshot.flight.y;
  await page.waitForFunction(baseline=>
    window.GameHost.getState().flight.y>baseline+.6,
    recoveryHeight,{timeout:12000});
  const recovered=await page.evaluate(()=>window.GameHost.getState());
  await page.keyboard.up("KeyW");
  assert.ok(recovered.flight.y>recoveryHeight+.6,
    "The rider must visibly climb during the recovery window");
  assert.equal(recovered.slingshot.awards,1,
    "An unbroken recovery cannot repeat the reward");
  assert.ok(recovered.log.stamps.includes("Slingshot"));
  assert.ok(recovered.render.visibleTiles>0&&recovered.render.visibleTiles<recovered.render.totalTiles);
  assert.ok(recovered.flight.y>=recovered.terrain.meshHeight+19-1e-7);
  assert.ok(Number.isFinite(recovered.forecast.clearance));
  await page.keyboard.press("KeyP");
  const paused=await page.evaluate(()=>window.GameHost.getState());
  assert.ok(paused.paused);
  await page.locator('[data-page="book"]').click();
  assert.match(await page.locator("#achieved").innerText(),/Slingshot/);
  await page.setViewportSize({width:390,height:844});
  await page.waitForTimeout(350);
  const still=await page.evaluate(()=>window.GameHost.getState());
  assert.deepEqual(still.flight,paused.flight);
  assert.deepEqual(still.combo,paused.combo);
  await page.locator('[data-page="route"]').click();
  await page.selectOption("#destination","cloud-12");
  await page.getByRole("button",{name:"RESUME FLIGHT"}).click();
  assert.equal(await page.evaluate(()=>window.GameHost.getState().route.target),"cloud-12");
  await page.waitForFunction(t=>window.GameHost.getState().flight.elapsed>t,paused.flight.elapsed);
  const steer=page.locator('[data-control="left"]');
  const bounds=await steer.boundingBox(), hud=await page.locator("#wind").boundingBox();
  assert.ok(hud.y+hud.height<bounds.y,"Mobile controls must clear the instruments");
  const angle=await page.evaluate(()=>window.GameHost.getState().flight.yaw);
  await page.mouse.move(bounds.x+8,bounds.y+8);
  await page.mouse.down();
  await flyFor(.4);
  await page.mouse.up();
  assert.ok(await page.evaluate(()=>window.GameHost.getState().flight.yaw)<angle);
  await page.setViewportSize({width:1280,height:800});
  await page.locator("#logButton").click();
  await page.keyboard.press("KeyR");
  const restarted=await page.evaluate(()=>window.GameHost.getState());
  assert.equal(restarted.paused,false);
  assert.equal(restarted.route.target,null);
  assert.equal(restarted.combo.momentum,0);
  assert.equal(restarted.slingshot.awards,0);
  assert.deepEqual(restarted.log.stamps,[]);
  assert.equal(errors.length,0,"Browser JavaScript errors: "+errors.join("\n"));
  mkdirSync("artifacts",{recursive:true});
  await page.screenshot({path:"artifacts/parasail-smoke.png"});
  console.log(JSON.stringify({status:"passed",url:base,start:startState.flight,
    lowPass:low.flight.bestRun,cleanMetres:low.flight.lowDistance,jetAirspeed:thrust.flight.airspeed,end:endState.flight,combo:chained.combo.combo,render:recovered.render,log:recovered.log,browserErrors:errors,
    screenshot:"artifacts/parasail-smoke.png"},null,2));
} finally {
  if(browser)await browser.close();
  server.kill("SIGTERM");
}
