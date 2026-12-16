import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const url=pathToFileURL(resolve(process.argv[2]??'TheOpenAbove.html')).href;
const browser=await chromium.launch({executablePath:process.env.NEXUS_CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const errors=[];
try{
for(const mobile of [false,true]){
 const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:960,height:540},hasTouch:mobile,isMobile:mobile});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,260))});
 page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
 await page.addInitScript(()=>{
  // Control only the game's animation callback, keeping browser input and WebGL live.
  window.requestAnimationFrame=fn=>{window.stepFlight=fn;return 1};
 });
 await page.goto(url);
 await page.waitForFunction(()=>window.GameHost,null,{polling:100,timeout:15000});
 const click=id=>page.evaluate(id=>document.querySelector(id).click(),id);
 const step=(count=1)=>page.evaluate(n=>{
   window.clock=Math.max(window.clock||0,performance.now());
   for(let i=0;i<n;i++)window.stepFlight(window.clock+=110);
   return window.GameHost.getState()
 },count);
 const shot=async id=>{if(process.env.OA_SHOTS)await page.screenshot({path:process.env.OA_SHOTS+'/'+id+'.jpg',animations:'disabled',quality:90})};
 await shot(mobile?'phone-menu':'menu');
 const session=await page.context().newCDPSession(page);
 const point=selector=>page.evaluate(sel=>{const b=document.querySelector(sel).getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}},selector);
 const touch=async selectors=>session.send("Input.dispatchTouchEvent",{
   type:selectors.length?"touchStart":"touchEnd",touchPoints:await Promise.all(selectors.map(async(sel,id)=>({...await point(sel),id})))});
 if(mobile)await touch(["#up"]);else await page.keyboard.down("w");
 const launch=await step(21);
 assert.equal(launch.flight.mode,"fall");
 if(mobile)await touch([]);else await page.keyboard.up("w");
 assert.equal((await step(16)).flight.mode,"wingsuit");
 if(mobile)await touch(['[data-control="jet"]','#up','[data-control="left"]']);
 else for(const k of ["j","w","a"])await page.keyboard.down(k);
 const result=await step(18);
 assert.equal(result.flight.mode,"jet");assert(result.flight.vy>0&&result.flight.yaw<0);
 await shot(mobile?"phone":"desktop");
 if(mobile)await touch([]);else for(const k of ["j","w","a"])await page.keyboard.up(k);
 await click("#cut");assert.equal((await step(16)).flight.mode,"glide");
 await click("#cut");assert.equal((await step()).flight.mode,"wingsuit");
 console.log({mobile,frame:result.render.frame,errors});
 await page.close();
}
assert.deepEqual(errors,[]);
}finally{await browser.close()}
