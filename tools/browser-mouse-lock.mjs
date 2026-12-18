import {chromium} from "playwright";
import assert from "node:assert/strict";
import {configFixture} from "./browser-config-fixture.mjs";
const fixtures=[];
const browser=await chromium.launch({executablePath:process.env.NEXUS_CHROMIUM_EXECUTABLE,
 args:["--enable-webgl","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"],
 ...(process.env.FLIGHT_PROXY?{proxy:{server:process.env.FLIGHT_PROXY}}:{})});
try{
 const p=await browser.newPage({viewport:{width:Number(process.env.FLIGHT_WIDTH||900),height:540},ignoreHTTPSErrors:!!process.env.FLIGHT_PROXY});
 const errors=[];
 p.on("pageerror",e=>errors.push(e.message));
 p.on("console",e=>{if(e.type()==="error")errors.push(e.text())});
 const start=async(mode,pointerLock=true)=>{
  const f=await configFixture({launch:{mode,region:0},flight:{pointerLock}});
  fixtures.push(f);await p.goto(f.url);
  await p.waitForFunction(()=>window.GameHost?.getState().stage==="home");
 };
 if(process.argv[2])await p.goto(process.argv[2]);else await start("summit");
 const wait=fn=>p.waitForFunction(fn,null,{timeout:60000});
 const locked=()=>wait(()=>document.pointerLockElement===document.getElementById("game"));
 const released=()=>wait(()=>!document.pointerLockElement&&GameHost.getState().paused);
 await wait(()=>window.GameHost?.getState().render.frame>0);
 await p.click("#play");await locked();
 await p.keyboard.press("Escape");await released();
 console.log("Play captured and Escape paused and released");
 await p.click("#resume");await locked();
 await p.evaluate(()=>document.exitPointerLock());await released();
 await start(process.env.FLIGHT_BRIDGE?"bridge":"sky");await p.click("#play");await locked();
 const heading=await p.evaluate(()=>GameHost.getState().flight.yaw);
 await p.mouse.move(410,240);await p.mouse.move(Math.min(p.viewportSize().width-30,680),249,{steps:3});
 await p.waitForFunction(yaw=>Math.abs(GameHost.getState().flight.yaw-yaw)>.04,heading,{timeout:12000});
 await p.mouse.down({button:"right"});await p.mouse.move(360,250);
 assert.ok(await p.evaluate(()=>GameHost.getState().aim.looking));
 await p.mouse.up({button:"right"});
 await p.keyboard.press("Escape");await released();
 await start("air",false);await p.click("#play");
 await wait(()=>GameHost.getState().flight.elapsed>.15);
 assert.ok(await p.evaluate(()=>!document.pointerLockElement&&!GameHost.getState().paused));
 assert.deepEqual(errors,[]);
 console.log("Resume, browser unlock, selected start, relative steering, orbit and opt-out passed");
}finally{await browser.close();await Promise.all(fixtures.map(f=>f.close()))}
