import assert from "node:assert/strict";
import {chromium} from "playwright";
import {createServer} from "node:http";
import {readFile,mkdir,writeFile} from "node:fs/promises";
import {resolve,join,extname} from "node:path";
const roots={live:resolve(process.env.LIVE_DIST),candidate:resolve(process.env.CANDIDATE_DIST)};
const proof=resolve(process.env.FLIGHT_PROOF??"review");
await mkdir(proof,{recursive:true});
const mime={".html":"text/html",".js":"text/javascript",".css":"text/css",".json":"application/json"};
const server=createServer(async(req,res)=>{
 try{
  const [,version,...rest]=new URL(req.url,"http://localhost").pathname.split("/");
  if(!Object.hasOwn(roots,version))return res.writeHead(404).end();
  const p=rest.join("/")||"index.html";
  const data=await readFile(join(roots[version],p));res.writeHead(200,{"content-type":mime[extname(p)]??"application/octet-stream"});res.end(data);
 }catch{res.writeHead(404).end()}
});
await new Promise(done=>server.listen(0,"127.0.0.1",done));
const browser=await chromium.launch({executablePath:process.env.BROWSER_PATH,args:["--no-sandbox","--disable-dev-shm-usage","--enable-unsafe-swiftshader","--use-angle=swiftshader"]});
const record={};
try{
 for(const version of ["live","candidate"]){
  const p=await browser.newPage({viewport:{width:780,height:500},deviceScaleFactor:.65});
  const errors=[];p.on("pageerror",e=>errors.push(e.message));p.on("console",e=>{if(e.type()==="error")errors.push(e.text())});
  await p.addInitScript(()=>{
   let pending=new Map(),time=performance.now(),id=0;
   window.requestAnimationFrame=fn=>{pending.set(++id,fn);return id};
   window.cancelAnimationFrame=i=>pending.delete(i);
   window.advance=(n)=>{for(let i=0;i<n;i++){const q=[...pending];time+=150;for(const [j,fn] of q)if(pending.delete(j))fn(time)}};
  });
  await p.goto("http://127.0.0.1:"+server.address().port+"/"+version+"/");
  await p.waitForFunction(()=>window.GameHost?.getState().stage==="home",null,{polling:100});
  const advance=n=>p.evaluate(n=>window.advance(n),n);
  async function mark(name,render=true){
   const s=await p.evaluate(()=>window.GameHost.getState()),f=s.flight;
   if(render)await p.screenshot({path:join(proof,version+"-"+name+".png"),animations:"disabled"});
   return {time:f.elapsed,position:[f.x,f.y,f.z],yaw:f.yaw,bank:f.bank,vy:f.vy,speed:f.airspeed,opening:f.suitOpening??null,spread:f.suitSpread??null,burst:f.diveRelease?.serial??0,strength:f.diveRelease?.strength??0,mode:f.mode,fov:s.render.fov};
  }
  await advance(8);await p.getByRole("button",{name:"Play",exact:true}).press("Enter");await advance(47);
  await p.keyboard.down("w");await p.keyboard.down("Space");await advance(51);
  const tuck=await mark("tuck");
  assert.equal(tuck.burst,0);assert.ok(tuck.vy< -45);
  await p.keyboard.down("d");await advance(4);const turn=await mark("bank");await p.keyboard.up("d");
  assert.equal(turn.burst,0);assert.ok(Math.abs(turn.yaw-tuck.yaw)>.2&&turn.vy< -45);
  // Replay the same summit start for the straight pullout; banking laterally into
  // a cliff on this route is a different maneuver, not a fair flare comparison.
  await p.keyboard.up("w");await p.keyboard.up("Space");
  await p.keyboard.press("r");
  await p.waitForFunction(()=>GameHost.getState().stage==="home",null,{polling:100});
  await p.getByRole("button",{name:"Play",exact:true}).press("Enter");await advance(47);
  await p.keyboard.down("w");await p.keyboard.down("Space");await advance(55);
  const entry=await mark("pullout-entry",false);
  await p.keyboard.up("w");await p.keyboard.up("Space");await p.keyboard.down("s");await advance(3);
  const pull=await mark("pullout");assert.equal(pull.burst,1);
  await advance(11);const climb=await mark("climb");await p.keyboard.up("s");
  assert.ok(climb.vy>0&&climb.speed>entry.speed*.84,JSON.stringify({climb,entry}));
  assert.equal(climb.burst,1);assert.equal(climb.strength,0);
  await p.keyboard.press("KeyC");await advance(15);const chute=await mark("chute",false);
  assert.equal(chute.mode,"glide");assert.equal(chute.strength,0);
  assert.deepEqual(errors,[]);
  record[version]={tuck,turn,entry,pull,climb,chute,errors};
  if(version==="candidate")assert.ok(tuck.opening<.11&&turn.opening>.25&&turn.opening<.39&&climb.opening>.96);
  console.log(version,JSON.stringify(record[version]));await p.close();
 }
 await writeFile(join(proof,"comparison.json"),JSON.stringify(record,null,2));
}finally{await browser.close();server.close()}
