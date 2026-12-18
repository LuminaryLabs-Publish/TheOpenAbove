// A separate temporary build for deterministic QA starts. Never bundled with the game.
import { build, preview } from "vite";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

export async function configFixture(overrides){
 const outDir=await mkdtemp(join(tmpdir(),"the-open-above-qa-"));
 let server;
 try{
  await build({base:"/",logLevel:"error",build:{outDir},plugins:[{
   name:"open-above-qa-config",enforce:"pre",
   transform(source,id){
    if(!id.endsWith("/src/parasail/gameplay-config.json"))return;
    const config=JSON.parse(source);
    for(const [key,value] of Object.entries(overrides))Object.assign(config[key],value);
    return JSON.stringify(config);
   }
  }]});
  server=await preview({base:"/",logLevel:"error",build:{outDir},preview:{host:"127.0.0.1",port:0}});
  const port=server.httpServer.address().port;
  return {url:`http://127.0.0.1:${port}/`,async close(){
   await new Promise((resolve,reject)=>server.httpServer.close(e=>e?reject(e):resolve()));
   await rm(outDir,{recursive:true,force:true});
  }};
 }catch(error){server?.httpServer.close();await rm(outDir,{recursive:true,force:true});throw error}
}
