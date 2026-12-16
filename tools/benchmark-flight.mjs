// Usage: node tools/benchmark-flight.mjs <baseline preview> <candidate preview>
// Alternate the order every frame so changes in host load affect both builds.
// A readback includes GPU completion. Only the browser clock is controlled.
import {chromium} from "playwright";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const urls=process.argv.slice(2);
assert.equal(urls.length,2);
const browser=await chromium.launch({executablePath:process.env.NEXUS_CHROMIUM_EXECUTABLE,
 args:["--enable-webgl","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
const errors=[];
const measured=Number(process.env.FLIGHT_SAMPLES??40);
assert.ok(Number.isInteger(measured)&&measured>=40&&measured<=120);
async function prepare(url,quality){
 const page=await browser.newPage({viewport:{width:480,height:300},deviceScaleFactor:1.25});
 page.on("pageerror",e=>errors.push(e.message));
 page.on("console",e=>{if(e.type()==="error")errors.push(e.text())});
 await page.addInitScript(()=>{
  let callbacks=[],clock=0;
  window.requestAnimationFrame=fn=>callbacks.push(fn);
  window.tick=()=>{const pending=callbacks;callbacks=[];clock+=100;for(const fn of pending)fn(clock)};
  window.wall=performance.now.bind(performance);
  performance.now=()=>clock;
 });
 await page.goto(url);
 await page.waitForFunction(()=>window.GameHost,null,{polling:100,timeout:90000});
 await page.evaluate(q=>{
  const el=id=>document.getElementById(id);
  el("options").click();el("adaptive").checked=false;
  el("quality").value=q;el("quality").dispatchEvent(new Event("change"));el("airdrop").click();
  const gl=el("game").getContext("webgl2"),pixel=new Uint8Array(4);
  window.measure=save=>{
   const start=wall();tick();
   gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
   const ms=wall()-start;
   return {ms,frame:save?el("game").toDataURL():null};
  };
 },quality);
 return {page,samples:[],frames:[]};
}
try{
 for(const quality of process.env.FLIGHT_PRESET?[process.env.FLIGHT_PRESET]:[".75","1","1.6"]){
  const pair=[];
  for(const url of urls)pair.push(await prepare(url,quality));
  for(let i=0;i<10+measured;i++){
   for(const entry of i%2?[pair[1],pair[0]]:pair){
    const {ms,frame}=await entry.page.evaluate(save=>measure(save),i===14||i===44||i===measured+9);
    if(i>=10)entry.samples.push(ms);
    if(frame)entry.frames.push(createHash("sha256").update(frame).digest("hex"));
   }
  }
  const results=[];
  for(const {page,samples,frames} of pair){
   const result=await page.evaluate(()=>{
    const gl=document.getElementById("game").getContext("webgl2");
    const {render,flight}=GameHost.getState();
    return {size:[gl.drawingBufferWidth,gl.drawingBufferHeight],scale:render.scale,elapsed:flight.elapsed,
     calls:render.calls,triangles:render.triangles,heap:performance.memory?.usedJSHeapSize};
   });
   assert.equal(result.scale,1);assert.ok(Math.abs(result.elapsed-(10+measured)/10)<.01);
   samples.sort((a,b)=>a-b);
   results.push({...result,ms50:samples[Math.ceil(measured*.5)-1],ms95:samples[Math.ceil(measured*.95)-1],frames});
   await page.close();
  }
  console.log(JSON.stringify({quality,results}));
  assert.deepEqual(results[0].size,results[1].size);
  assert.deepEqual(results[0].frames,results[1].frames);
  assert.deepEqual(errors,[]);
 }
}finally{await browser.close()}
