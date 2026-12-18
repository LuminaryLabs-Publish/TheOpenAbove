import assert from "node:assert/strict";
import {chromium} from "playwright";
import {createServer} from "node:http";
import {readFile,mkdir,writeFile} from "node:fs/promises";
import {resolve,join,extname} from "node:path";
const root=resolve(process.env.FLIGHT_DIST??"dist"),proof=resolve(process.env.FLIGHT_PROOF??"review"),dpr=.60;
await mkdir(proof,{recursive:true});
const mime={".html":"text/html",".js":"text/javascript",".css":"text/css",".json":"application/json"};
const server=createServer(async(req,res)=>{
 try{const p=new URL(req.url,"http://localhost").pathname.slice(1)||"index.html";const bytes=await readFile(join(root,p));res.writeHead(200,{"content-type":mime[extname(p)]??"application/octet-stream"});res.end(bytes)}
 catch{res.writeHead(404).end()}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const b=await chromium.launch({executablePath:process.env.BROWSER_PATH,args:["--no-sandbox","--disable-dev-shm-usage","--enable-unsafe-swiftshader","--use-angle=swiftshader"]});
const url="http://127.0.0.1:"+server.address().port;
const watch=async p=>{
 const errors=[];p.on("pageerror",e=>errors.push(e.message));p.on("console",e=>{if(e.type()==="error")errors.push(e.text())});
 await p.addInitScript(()=>{
  let pending=new Map(),t=performance.now(),id=0;
  window.requestAnimationFrame=f=>{pending.set(++id,f);return id};
  window.cancelAnimationFrame=handle=>pending.delete(handle);
  window.advanceFrames=(count)=>{for(let i=0;i<count;i++){const q=[...pending];t+=150;for(const [handle,f] of q){if(pending.delete(handle))f(t)}}};
 });
 await p.goto(url);await p.waitForFunction(()=>window.GameHost?.getState().stage==="home",null,{polling:100});
 return errors;
};
try{
 const p=await b.newPage({viewport:{width:480,height:320},deviceScaleFactor:dpr});
 const errors=await watch(p);
 await p.evaluate(()=>advanceFrames(8));
 const state=()=>p.evaluate(()=>GameHost.getState());
 const fly=async n=>p.evaluate(n=>advanceFrames(n),n);
 const shot=name=>p.screenshot({path:join(proof,name+".jpg"),type:"jpeg",quality:91,animations:"disabled"});
 const play=p.getByRole("button",{name:"Play",exact:true});
 await play.press("Enter");await fly(47);
 const launch=await state();console.log("Browser takeoff",launch.flight.elapsed);
 assert.ok(["guide","free","launch"].includes(launch.stage)&&!launch.flight.grounded);
 await p.keyboard.down("w");await p.keyboard.down("Space");await fly(55);
 const dive=await state();console.log("Browser dive",dive.flight.airspeed);await shot("dive");
 await p.keyboard.up("w");await p.keyboard.up("Space");await p.keyboard.down("s");await fly(3);
 const pull=await state();await shot("pullout");
 await fly(11);const exit=await state();await shot("climb");
 await p.keyboard.up("s");
 await p.keyboard.press("Escape");await fly(14);
 const pause=await state();await shot("pause");
 assert.ok(pause.paused);
 await fly(5);assert.deepEqual((await state()).flight,pause.flight);
 await p.keyboard.press("m");await fly(6);
 assert.ok((await state()).worldMap.open);
 assert.deepEqual((await state()).flight,pause.flight);
 await p.keyboard.press("Escape");
 assert.ok(!(await state()).worldMap.open&&(await state()).paused);
 await p.locator("#resume").press("Enter");
 await fly(3);
 await p.keyboard.press("KeyC");await fly(14);
 const chute=await state();
 await shot("chute");
 assert.equal(chute.flight.mode,"glide");
 assert.equal(chute.flight.diveRelease.strength,0);
 assert.equal(pull.flight.diveRelease.serial,1);
 assert.equal(exit.flight.diveRelease.serial,1);
 assert.equal(exit.flight.diveRelease.strength,0);
 assert.ok(pull.render.fov>dive.render.fov);
 assert.ok(exit.flight.vy>0&&exit.flight.airspeed>dive.flight.airspeed*.87);

 const snapshots=[launch,dive,pull,exit,pause,chute].map(s=>({mode:s.stage,elapsed:s.flight.elapsed,position:[s.flight.x,s.flight.y,s.flight.z],speed:s.flight.airspeed,vertical:s.flight.vy,burst:s.flight.diveRelease??null,fov:s.render.fov,score:s.run.score}));
 await writeFile(join(proof,"browser.json"),JSON.stringify({snapshots,errors},null,2));
 assert.deepEqual(errors,[]);
 console.log("Desktop keyboard: dive / one burst / climb / pause / resume / chute",JSON.stringify(snapshots));
 await p.locator("#game").click({position:{x:200,y:100}});
 await p.waitForFunction(()=>document.pointerLockElement?.id==="game",null,{polling:100,timeout:10000});
 console.log("Canvas mouse lock and paused map verified.");
 await p.close();
 const mobile=await b.newPage({viewport:{width:390,height:650},deviceScaleFactor:.67,isMobile:true,hasTouch:true,reducedMotion:"reduce"});
 const mobileErrors=await watch(mobile);
 const m=()=>mobile.evaluate(()=>GameHost.getState());
 const mt=n=>mobile.evaluate(n=>advanceFrames(n),n);
 await mobile.locator("#play").tap();await mt(47);
 assert.ok(!(await m()).flight.grounded);
 await mobile.locator("#cut").tap();await mt(14);
 assert.equal((await m()).flight.mode,"glide");
 await mobile.locator("#settings").tap();await mt(5);
 const frozen=await m();assert.ok(frozen.paused);
 await mt(5);assert.deepEqual((await m()).flight,frozen.flight);
 await mobile.screenshot({path:join(proof,"touch-pause.jpg"),type:"jpeg"});
 assert.deepEqual(mobileErrors,[]);
 await writeFile(join(proof,"touch.json"),JSON.stringify({mode:frozen.flight.mode,paused:frozen.paused,fov:frozen.render.fov,errors:mobileErrors},null,2));
 console.log("Touch: launch, chute, and reduced-motion pause verified.");

} finally{await b.close();server.close()}
