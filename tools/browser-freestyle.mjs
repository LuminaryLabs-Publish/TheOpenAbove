import {chromium} from "playwright";
import assert from "node:assert/strict";
const browser=await chromium.launch({executablePath:process.env.NEXUS_CHROMIUM_EXECUTABLE||undefined,
 args:["--enable-webgl","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
try{
 const page=await browser.newPage({viewport:{width:800,height:500}});
 const errors=[];
 page.on("pageerror",error=>errors.push(error.message));
 page.on("console",e=>{if(e.type()==="error")errors.push(e.text())});
 await page.goto(process.argv[2]||"http://127.0.0.1:4173/TheOpenAbove/");
 const wait=fn=>page.waitForFunction(fn,null,{timeout:90000});
 const state=()=>page.evaluate(()=>GameHost.getState());
 await wait(()=>window.GameHost?.getState().render.frame>0);
 await page.click("#options");await page.click("#townRun");
 await wait(()=>GameHost.getState().run.counts["Tree threading"]);
 if(process.env.FLIGHT_FRAMES)await page.screenshot({path:process.env.FLIGHT_FRAMES+"/town.jpg"});
 await wait(()=>GameHost.getState().run.counts["Town flyby"]);
 await wait(()=>GameHost.getState().run.finished);
 const end=await state();
 assert.ok(end.run.score>0&&end.records.score===end.run.score);
 assert.ok(await page.isVisible("#results"));
 await page.click("#exit");
 await page.reload();await wait(()=>window.GameHost?.getState().render.frame>0);
 assert.equal((await state()).records.score,end.records.score);
 await page.click("#options");await page.click("#skyDrop");
 await page.keyboard.down("f");await page.keyboard.down("s");
 await wait(()=>GameHost.getState().run.counts["Double loop"]);
 await page.keyboard.up("s");await page.keyboard.up("f");
 assert.ok((await state()).run.peak>1.5);
 await page.keyboard.press("Escape");assert.ok((await state()).paused);
 assert.deepEqual(errors,[]);
 console.log("Town threading, flyby, results, persisted record, sky drop, consecutive loops and pause passed");
}finally{await browser.close()}
