// Usage after npm run build: node tools/profile-flight.mjs [dist-directory]
// Browser readback measures synchronous work, not a user's display frame rate.
import {chromium} from "playwright";
import {preview} from "vite";
import assert from "node:assert/strict";
import {mkdirSync} from "node:fs";

const outDir=process.argv[2]||"dist";
const server=await preview({build:{outDir},preview:{host:"127.0.0.1",port:4182,strictPort:true}});
let browser;
try{
  browser=await chromium.launch({executablePath:process.env.NEXUS_CHROMIUM_EXECUTABLE||undefined,
    args:["--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader"]});
  const page=await browser.newPage({viewport:{width:960,height:540},deviceScaleFactor:1});
  const errors=[];
  page.on("pageerror",e=>errors.push(String(e)));
  await page.addInitScript(()=>{
    // Instrument both revisions identically, independently of game counters.
    window.requestAnimationFrame=fn=>{window.drawFlight=fn;};
    for(const key of ["drawArrays","drawElements","drawArraysInstanced","drawElementsInstanced"]){
      const proto=WebGL2RenderingContext.prototype,draw=proto[key];
      proto[key]=function(...args){
        window.draws++;
        if(args[0]===this.TRIANGLES)
          window.tris+=args[key.includes("Arrays")?2:1]*(key.endsWith("Instanced")?args.at(-1):1)/3;
        return draw.apply(this,args);
      };
    }
  });
  await page.goto("http://127.0.0.1:4182/TheOpenAbove/");
  await page.waitForFunction(()=>window.GameHost?.getState().mode==="parasailing",null,{polling:100,timeout:15000});
  await page.evaluate(()=>{document.querySelector("#startButton").click();window.simClock=performance.now()+150;});
  const samples=[];
  const actions=new Map([[26,["Space"]],[45,["Space","w"]],[65,["w"]],[70,["d"]],[87,["d"]]]);
  const held=new Set();
  for(let frame=0;frame<110;frame++){
    for(const key of actions.get(frame)||[]){
      if(held.delete(key))await page.keyboard.up(key);
      else{held.add(key);await page.keyboard.down(key);}
    }
    const sample=await page.evaluate(()=>{
      const gl=document.querySelector("canvas").getContext("webgl2");
      window.draws=window.tris=0;
      const start=performance.now();
      window.drawFlight(window.simClock+=100);
      gl.readPixels(30,30,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
      return [performance.now()-start,window.draws,window.tris];
    });
    if(frame>=10)samples.push(sample);
    if(process.env.FLIGHT_FRAMES){
      mkdirSync(process.env.FLIGHT_FRAMES,{recursive:true});
      await page.screenshot({path:process.env.FLIGHT_FRAMES+"/"+String(frame).padStart(3,"0")+".jpg",quality:91});
    }
  }
  assert.deepEqual(errors,[]);
  const end=await page.evaluate(()=>GameHost.getState());
  assert.ok(end.combo.combo>0&&end.flight.distance>300&&samples.every(r=>r[1]>0&&r[2]>0));
  const result={browser:browser.version(),sampleCount:samples.length};
  for(const [i,key] of ["ms","calls","triangles"].entries()){
    const a=samples.map(s=>s[i]).sort((x,y)=>x-y);
    result[key]={median:(a[49]+a[50])/2,p95:a[94]};
  }
  console.log(JSON.stringify({...result,combo:end.combo,flight:end.flight,slingshot:end.slingshot},null,2));
}finally{
  if(browser)await browser.close();
  await server.close();
}
