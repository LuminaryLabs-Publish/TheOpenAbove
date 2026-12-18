import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import {join} from "node:path";
const proof=process.env.FLIGHT_PROOF??"artifacts";
import assert from "node:assert/strict";
import { configFixture } from "./browser-config-fixture.mjs";
import { regions } from "../src/parasail/wilderness.js";

const base="http://127.0.0.1:4173/TheOpenAbove/";
const server=spawn("./node_modules/.bin/vite",
  ["preview","--host","127.0.0.1","--port","4173","--strictPort",...(process.env.OPEN_ABOVE_PREVIEW_DIR?["--outDir",process.env.OPEN_ABOVE_PREVIEW_DIR]:[])],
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
      start+seconds,{timeout:Math.max(30000,seconds*16000)});
  };
  const startState=await page.evaluate(()=>window.GameHost.getState());
  assert.equal(startState.mode,"parasailing");
  const state=()=>page.evaluate(()=>window.GameHost.getState());
  assert.equal(startState.flight.mode,"ground");
  assert.ok(startState.atmosphere.drawDistance>=40000);
  assert.ok(!("log" in startState||"combo" in startState||"score" in startState));
  mkdirSync(proof,{recursive:true});
  await page.screenshot({path:join(proof,"summit.jpg")});
  assert.equal(startState.stage,"home");
  await page.keyboard.down("w");await flyFor(.3);await page.keyboard.up("w");
  assert.equal((await state()).flight.speed,0);
  await page.click("#help");assert.ok(await page.isVisible("#guide"));
  await page.keyboard.press("Escape");
  await page.click("#options");
  assert.equal(await page.locator("#preferences input").count(),4);
  assert.equal(await page.locator("#preferences select").count(),0);
  await page.click("#mute");await page.click("#motion");await page.click("#prefsBack");
  await page.click("#play");await flyFor(1);
  assert.ok((await state()).flight.speed>0);
  await page.keyboard.press("Escape");const stopped=await state();
  assert.ok(stopped.paused);await page.click("#pauseHelp");await page.click("#guideBack");
  assert.equal((await state()).flight.elapsed,stopped.flight.elapsed);
  await page.click("#resume");
  await page.waitForFunction(()=>GameHost.getState().stage==="guide",null,{timeout:90000});
  await flyFor(.5);
  assert.equal((await state()).flight.mode,"wingsuit");
  await page.screenshot({path:join(proof,"guide.jpg")});
  // Dive between the summit spurs before banking clear of the eastern wall.
  const beforeDive=await state();
  await page.keyboard.down("w");await flyFor(.65);
  assert.equal((await state()).stage,"free");
  assert.equal(await page.locator("#hint").getAttribute("aria-hidden"),"true");
  const onset=await state();
  assert.ok(onset.flight.pitch<beforeDive.flight.pitch-.18&&onset.flight.vy<beforeDive.flight.vy-3);
  await page.keyboard.up("w");
  await page.keyboard.down("Space");await flyFor(6.35);
  const dive=await state();
  assert.equal(dive.flight.mode,"fall");assert.ok(dive.flight.vy<0);
  assert.ok(dive.flight.pitch<-1.45&&!("energy" in dive.flight));
  await page.keyboard.up("Space");await page.keyboard.down("s");
  await flyFor(1.6);
  const low=await state();
  await flyFor(2.2);
  const recovery=await state();
  assert.equal(recovery.flight.mode,"wingsuit");
  assert.ok(recovery.flight.y>low.flight.y&&recovery.flight.vy>10);
  assert.equal(recovery.flight.diveRelease.serial,1);
  assert.ok(recovery.flight.airspeed>dive.flight.airspeed*.8&&Math.abs(recovery.flight.airspeed-dive.flight.airspeed)<30);
  await page.screenshot({path:join(proof,"recovery.jpg")});
  await page.keyboard.up("s");
  await page.keyboard.press("c");await flyFor(1.8);
  assert.equal((await state()).flight.mode,"glide");
  await page.keyboard.down("Space");await flyFor(.8);
  assert.ok((await state()).flight.canopyCollapse>.7);
  await page.keyboard.up("Space");await flyFor(.7);
  assert.equal((await state()).flight.canopyCollapse,0);
  await page.keyboard.press("c");await flyFor(.3);
  assert.equal((await state()).flight.mode,"wingsuit");
  await page.keyboard.down("d");await flyFor(.4);
  assert.ok((await state()).flight.bank<-.5);
  await page.keyboard.up("d");
  await page.keyboard.press("v");assert.ok((await state()).render.helmet);
  await page.keyboard.press("Escape");assert.ok((await state()).paused);
  await page.click("#pauseOptions");
  await page.click("#prefsBack");
  await page.click("#return");assert.ok((await state()).flight.grounded);
  await page.setViewportSize({width:390,height:800});
  await page.click("#play");
  await page.waitForFunction(()=>GameHost.getState().stage==="guide",null,{timeout:90000});
  const b=await page.locator("#up").boundingBox();
  await page.mouse.move(b.x+12,b.y+10);await page.mouse.down();await flyFor(.7);await page.mouse.up();
  assert.equal((await state()).stage,"free");
  await page.screenshot({path:join(proof,"parasail-smoke.png")});
  // Run the two temporary practice builds after the main player closes.
  // Concurrent WebGL scenes can starve input on software-rendered runners.
  await page.close();
  for(const [regionName,mode,weather] of [["Fjords","paraglider","clear"],["Storm peaks","air","storm"]]){
    const region=regions.findIndex(([name])=>name===regionName);
    assert.ok(region>=0);
    const fixture=await configFixture({launch:{mode,region},world:{weather},equipment:{pilot:1,wing:1,trim:3},display:{maxPixelRatio:.75}});
    const practice=await browser.newPage({viewport:{width:800,height:500},deviceScaleFactor:.75,reducedMotion:"reduce"});
    try{
      practice.on("pageerror",error=>errors.push(String(error?.stack||error)));
      await practice.goto(fixture.url,{waitUntil:"domcontentloaded",timeout:90000});
      await practice.waitForFunction(()=>window.GameHost?.getState?.().stage==="home"&&document.getElementById("boot").hidden,null,{timeout:90000});
      await practice.getByRole("button",{name:"Play",exact:true}).click({timeout:90000});
      await practice.waitForFunction(()=>{const s=GameHost.getState();return s.stage==="free"&&s.flight.elapsed>.25},null,{timeout:90000});
      const sample=await practice.evaluate(()=>GameHost.getState());
      assert.equal(sample.terrain.region,regionName);
      assert.equal(sample.flight.mode,mode==="paraglider"?"glide":"wingsuit");
    }finally{await practice.close();await fixture.close()}
  }
  assert.deepEqual(errors,[]);
  console.log("Summit, stop, launch, dive, recovery, canopy, camera, restart and mobile controls passed",recovery.flight.airspeed);
}finally{if(browser)await browser.close();server.kill("SIGTERM")}
