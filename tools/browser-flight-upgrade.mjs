// Practice starts use isolated build-time fixtures, not player-facing controls.
import {chromium} from "playwright";
import assert from "node:assert/strict";
import {regions} from "../src/parasail/wilderness.js";
import {configFixture} from "./browser-config-fixture.mjs";
let fixture;
const browser=await chromium.launch({executablePath:process.env.NEXUS_CHROMIUM_EXECUTABLE||undefined,
  args:["--enable-webgl","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
try{
  const page=await browser.newPage({viewport:{width:600,height:360},hasTouch:true});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",e=>{if(e.type()==="error")errors.push(e.text())});
  const state=()=>page.evaluate(()=>GameHost.getState());
  const select=async(id,glide=false)=>{
    const prior=fixture;
    fixture=await configFixture({launch:{mode:glide?"paraglider":"air",region:id},flight:{pointerLock:false}});
    await page.goto(fixture.url);
    if(prior)await prior.close();
    await page.waitForFunction(()=>window.GameHost?.getState().stage==="home");
    await page.click("#play");
    return state();
  };
  await select(0);
  await page.mouse.move(250,160);
  await page.mouse.down({button:"right"});
  await page.mouse.move(400,170);
  const view=await state();
  assert.ok(view.aim.looking&&view.aim.orbit>.4);
  assert.equal(view.aim.lead,0);assert.equal(view.aim.trim,0);
  await page.mouse.up({button:"right"});
  assert.equal((await state()).aim.looking,false);
  await page.mouse.move(300,155);
  await page.mouse.move(370,175);
  await page.waitForFunction(()=>GameHost.getState().flight.bank<-.04);
  assert.ok((await state()).aim.trim<0);
  await page.keyboard.press("Escape");
  assert.equal((await state()).aim.trim,0);
  await page.evaluate(()=>document.getElementById("resume").click());
  await select(1);
  await page.touchscreen.tap(300,130);
  const touch=await page.context().newCDPSession(page);
  await touch.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:280,y:140}]});
  await touch.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:210,y:100}]});
  await touch.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
  assert.ok((await state()).aim.trim>0);
  console.log("Independent orbit, release, mouse steering, pause and touch aim passed");
  for(const [id,[region]] of regions.entries()){
    for(const glide of [false,true]){
      const current=await select(id,glide);
      assert.equal(current.terrain.region,region);
      assert.equal(current.flight.mode,glide?"glide":"wingsuit");
      assert.ok(current.render.triangles>1000);
      if(!glide&&process.env.FLIGHT_FRAMES){
        await page.screenshot({path:process.env.FLIGHT_FRAMES+"/"+id+".jpg"});
      }
    }
    console.log(region,"OK");
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();await fixture?.close()}
