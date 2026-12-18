import assert from "node:assert/strict";
import {chromium} from "playwright";
import {mkdir,writeFile} from "node:fs/promises";
import {resolve,join} from "node:path";
import {configFixture} from "./browser-config-fixture.mjs";
const proof=resolve(process.env.TERRAIN_PROOF??"terrain-review");
await mkdir(proof,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.BROWSER_PATH,
 args:["--no-sandbox","--disable-dev-shm-usage","--enable-unsafe-swiftshader","--use-angle=swiftshader"]});
const receipts=[];
try{
 for(const item of [{name:"Alpine bridge and forest",region:0,mode:"bridge"},{name:"Evergreen canopy at altitude",region:2,mode:"air"},{name:"Fjord ridges in distance",region:6,mode:"air"}]){
  const fixture=await configFixture({launch:{mode:item.mode,region:item.region},flight:{pointerLock:false},world:{weather:"clear"}});
  const p=await browser.newPage({viewport:{width:940,height:560},deviceScaleFactor:.70,reducedMotion:"reduce"});
  try{
   const errors=[];p.on("pageerror",e=>errors.push(String(e)));p.on("console",e=>{if(e.type()==="error")errors.push(e.text())});
   await p.addInitScript(()=>{
    let callbacks=new Map(),serial=0,now=performance.now();
    window.requestAnimationFrame=fn=>{callbacks.set(++serial,fn);return serial};
    window.cancelAnimationFrame=id=>callbacks.delete(id);
    window.advanceFrames=n=>{for(let i=0;i<n;i++){now+=.03333*1000;for(const [id,fn] of [...callbacks])if(callbacks.delete(id))fn(now)}};
   });
   await p.goto(fixture.url);await p.waitForFunction(()=>window.GameHost?.getState().stage==="home",null,{polling:100});
   await p.getByRole("button",{name:"Play",exact:true}).press("Enter");
   await p.evaluate(()=>advanceFrames(9));
   const state=await p.evaluate(()=>GameHost.getState());
   assert.equal(state.stage,"free");
   assert.ok(state.render.calls>0&&state.render.triangles>1000&&state.flight.airspeed>30&&!state.flight.crash);
   assert.deepEqual(errors,[]);
   await p.screenshot({path:join(proof,item.name+".jpg"),type:"jpeg",quality:92,animations:"disabled"});
   receipts.push({name:item.name,region:state.terrain.region,render:state.render,errors});
  }finally{await p.close();await fixture.close()}
 }
 await writeFile(join(proof,"terrain-browser.json"),JSON.stringify(receipts,null,2));
 console.log(JSON.stringify(receipts));
}finally{await browser.close()}
