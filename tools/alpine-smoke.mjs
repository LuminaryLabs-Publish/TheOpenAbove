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
 if(!mobile){
  await click('#tune');
  await page.selectOption('#option-wing','Cirrus');await page.selectOption('#option-pilot','Alpine');await page.selectOption('#option-trim','Lagoon');
  await click('#resume');
 }
 const tap=async selector=>{const {x,y}=await point(selector);await page.touchscreen.tap(x,y)};
 const point=selector=>page.evaluate(sel=>{const b=document.querySelector(sel).getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}},selector);
 if(mobile)await tap('#startButton');else await page.keyboard.press('Enter');
 let s=await step(2);assert(s.route.started&&s.render.calls>0&&s.render.streaks>0);
 await shot(mobile?'phone':'desktop');
 if(mobile){
   const session=await page.context().newCDPSession(page);
   const pos=await point('[data-control="left"]');
   await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[pos]});
   s=await step(4);assert(s.flight.yaw<0);
   await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   assert.equal(s.flight.mode,'wingsuit');
   const burn=await point('#jet'),pull=await point('[data-control="up"]');
   await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...burn,id:1},{...pull,id:2},{...pos,id:3}]});
   const before=s.flight.yaw;s=await step(5);assert(s.flight.yaw<before);assert(s.flight.mode==='jet'&&s.flight.energy<1&&s.flight.vy>0);
   await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   assert.equal((await step()).flight.mode,'wingsuit');
   await tap('#cut');assert.equal((await step()).flight.mode,'opening');
   assert.equal((await step(17)).flight.mode,'glide');
   await tap('#cut');assert.equal((await step()).flight.mode,'wingsuit');
   await tap('#logButton');assert((await step()).paused);
   await tap('#retryButton');assert.equal((await step()).score,0);
 }else{
   assert.deepEqual(s.render.equipment,{wing:18,pilot:33});
   await page.keyboard.press('p');assert((await step()).paused);
   await click('#nearby');assert.equal((await step()).expedition.selected.length,3);
   await shot('map');await click('#resume');
   if(process.env.OA_EXPEDITION){
     await page.keyboard.press('p');await click('#home');await click('#canopyLaunch');
     await page.keyboard.press('p');await click('#nearby');await click('#resume');
     await page.setViewportSize({width:336,height:192});
     for(let k=0;k<36;k++){
       s=await step(10);
       if(s.expedition.completed.length)break;
     }
     console.log(JSON.stringify({elapsed:s.flight.elapsed,score:s.score,trip:s.expedition}));
     assert.equal(s.expedition.bonus,1500);
     await page.keyboard.press('p');await click('#home');await click('#startButton');await step();
   }
   await page.keyboard.down('d');s=await step(4);await page.keyboard.up('d');assert(s.flight.yaw>0);
   await page.keyboard.down('Space');s=await step(7);await page.keyboard.up('Space');assert(s.flight.mode==='fall'&&s.flight.vy<0);
   assert.equal((await step()).flight.mode,'wingsuit');
   await page.keyboard.down('j');s=await step(3);await page.keyboard.up('j');assert(s.flight.mode==='jet'&&s.flight.energy<1);
   await page.keyboard.press('c');assert.equal((await step(17)).flight.mode,'glide');
   await page.keyboard.press('c');assert.equal((await step()).flight.mode,'wingsuit');
   await page.keyboard.press('r');s=await step();assert(s.flight.elapsed<.2&&s.score===0&&s.render.discarded===0);
 }
 console.log(JSON.stringify({mobile,frame:s.render.frame,calls:s.render.calls,triangles:s.render.triangles,errors}));
 await page.close();
}
assert.deepEqual(errors,[]);
}finally{await browser.close()}
