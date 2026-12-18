import assert from "node:assert/strict";
import {chromium} from "playwright";
import {createServer} from "node:http";
import {mkdir,readFile,writeFile} from "node:fs/promises";
import {resolve,join,extname} from "node:path";
const dist=resolve(process.env.SUIT_DIST??"dist"),proof=resolve(process.env.SUIT_PROOF??"review");
await mkdir(proof,{recursive:true});
const mime={".html":"text/html",".js":"text/javascript",".css":"text/css",".json":"application/json"};
const server=createServer(async(req,res)=>{
 try{const p=new URL(req.url,"http://localhost").pathname.slice(1)||"index.html";const data=await readFile(join(dist,p));res.writeHead(200,{"content-type":mime[extname(p)]??"application/octet-stream"});res.end(data)}
 catch{res.writeHead(404).end()}
});
await new Promise(done=>server.listen(0,"127.0.0.1",done));
const browser=await chromium.launch({executablePath:process.env.BROWSER_PATH,args:["--no-sandbox","--disable-dev-shm-usage","--enable-unsafe-swiftshader","--use-angle=swiftshader"]});
const root="http://127.0.0.1:"+server.address().port+"/";
async function start(p){
 const errors=[];p.on("pageerror",e=>errors.push(e.message));p.on("console",e=>{if(e.type()==="error")errors.push(e.text())});
 await p.addInitScript(()=>{
  let callbacks=new Map(),clock=performance.now(),id=0;
  window.requestAnimationFrame=f=>{callbacks.set(++id,f);return id};
  window.cancelAnimationFrame=h=>callbacks.delete(h);
  window.flyFrames=n=>{for(let i=0;i<n;i++){clock+=150;for(const [h,f] of [...callbacks])if(callbacks.delete(h))f(clock)}};
 });
 await p.goto(root);await p.waitForFunction(()=>window.GameHost?.getState().stage==="home",null,{polling:100});
 return {errors,state:()=>p.evaluate(()=>GameHost.getState()),advance:n=>p.evaluate(n=>flyFrames(n),n)};
}
const colors={body:"#ad384d",left:"#ef821b",right:"#3cbccc"};
let evidence={};
try{
 const p=await browser.newPage({viewport:{width:980,height:575},deviceScaleFactor:.60,reducedMotion:"no-preference"});
 const {errors,state,advance}=await start(p);
 await p.locator("#play").press("Enter");await advance(50);
 await p.keyboard.press("Escape");await advance(8);
 const plain=(await state()).pauseCamera;
 await p.getByRole("button",{name:"Suit colors"}).click();
 const opening=(await state()).pauseCamera;
 assert.equal(opening.pose,"suit");
 await advance(8);
 const wardrobe=(await state()).pauseCamera;
 assert.equal(wardrobe.mode,"held");
 assert.ok(wardrobe.subject[0]>.70&&wardrobe.subject[0]<.78);
 assert.notDeepEqual(plain.position,wardrobe.position);

 const f=(await state()).flight;
 const dialog=p.getByRole("dialog",{name:"Suit colors"});assert.ok(await dialog.isVisible());
 for(const [key,color] of Object.entries(colors))await dialog.locator(`[data-suit-color="${key}"]`).fill(color);
 assert.deepEqual((await state()).suit.colors,colors);
 assert.deepEqual((await state()).flight,f);
 assert.equal((await state()).suit.editorOpen,true);
 await p.screenshot({path:join(proof,"pause-suit-colors.png"),animations:"disabled"});
 await dialog.getByRole("button",{name:"Back",exact:true}).click();
 assert.equal(await p.evaluate(()=>document.activeElement.id),"pauseSuit");
 await p.getByRole("button",{name:"Resume flight"}).press("Enter");await advance(5);
 assert.equal((await state()).paused,false);
 assert.ok((await state()).flight.elapsed>f.elapsed);
 await p.keyboard.down("s");await advance(5);await p.screenshot({path:join(proof,"new-suit-in-flight.png"),animations:"disabled"});await p.keyboard.up("s");
 await p.reload();await p.waitForFunction(()=>window.GameHost?.getState().stage==="home",null,{polling:100});
 assert.deepEqual((await state()).suit.colors,colors);
 await p.locator("#play").press("Enter");await advance(4);
 await p.keyboard.press("Escape");await p.getByRole("button",{name:"Suit colors"}).click();
 await dialog.getByRole("button",{name:"Reset colors",exact:true}).click();
 const s=await state();assert.deepEqual(s.suit.colors,s.suit.defaults);
 assert.ok(await dialog.getByRole("button",{name:"Reset colors",exact:true}).isDisabled());
 await p.keyboard.press("Escape");assert.equal((await state()).suit.editorOpen,false);
 assert.deepEqual(errors,[]);await p.close();
 evidence.desktop={colors,wardrobe,frozen:true,savedAfterReload:true,reset:true,errors};
 const m=await browser.newPage({viewport:{width:390,height:720},deviceScaleFactor:.68,hasTouch:true,isMobile:true,reducedMotion:"reduce"});
 const mobile=await start(m);
 await m.locator("#play").tap();await mobile.advance(48);
 await m.locator("#settings").tap();await m.getByRole("button",{name:"Suit colors"}).tap();
 const mobileCamera=(await mobile.state()).pauseCamera;
 assert.equal(mobileCamera.pose,"suit");
 assert.ok(mobileCamera.subject[1]<.30&&mobileCamera.subject[0]>.46&&mobileCamera.subject[0]<.55);
 const ms=(await mobile.state()).flight;assert.ok((await mobile.state()).paused);
 await m.locator("#suitLeft").fill("#7dd836");
 const size=await m.getByRole("dialog",{name:"Suit colors"}).boundingBox();
 assert.ok(size.x>=0&&size.x+size.width<=391&&size.y+size.height<=721);
 assert.equal((await mobile.state()).suit.colors.left,"#7dd836");
 assert.deepEqual((await mobile.state()).flight,ms);
 await m.screenshot({path:join(proof,"suit-colors-touch.png"),animations:"disabled"});
 await m.getByRole("button",{name:"Back",exact:true}).tap();
 await m.getByRole("button",{name:"Resume flight"}).tap();await mobile.advance(5);
 assert.ok(!(await mobile.state()).paused&&(await mobile.state()).flight.elapsed>ms.elapsed);
 assert.deepEqual(mobile.errors,[]);
 evidence.mobile={mobileCamera,fits:true,frozen:true,resumed:true,errors:mobile.errors};
 await writeFile(join(proof,"browser-suit-colors.json"),JSON.stringify(evidence,null,2));
 console.log("Desktop and phone: Pause/Suit colors, save, reload, reset, focus, freeze and resume passed.");
}finally{await browser.close();server.close();}
