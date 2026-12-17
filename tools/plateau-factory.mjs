import {createFactoryService} from "nexusengine/domains/factory/producer";
import {readFileSync,writeFileSync} from "node:fs";
import assert from "node:assert/strict";
import assets from "../src/parasail/settlement.json" with {type:"json"};

// Only the compact recipes ship. Never run the producer inside a frame.
const version="1.0",inputs={seed:"integer"},outputs={parts:"array"};
const kits={
 skyline({seed}){
  const names=["chalet","inn","barn","tower","chapel","mill"];
  return {parts:names.map(name=>{
   const [v,f]=assets[name];
   assert(f.length%4===0&&v.every(Number.isFinite));
   f.forEach((n,i)=>assert(n>=0&&n<(i%4?v.length/3:assets.palette.length)));
   const axis=k=>v.filter((_,i)=>i%3===k);
   const radius=k=>Math.max(...axis(k).map(Math.abs))/100;
   const w=radius(0),depth=radius(2),h=Math.max(...axis(1))/100;
   assert(w<12&&depth<12&&h<30);
   return {name,w,depth,h};
  })};
 },
 trestle({seed}){
  const parts=[];
  const beam=(x,y,z,w,h,d,tint)=>parts.push({x,y,z,w:w/2,h,depth:d/2,tint});
  // One 96 metre bay. Walking surface at +2; foundations buried in the gorge.
  beam(0,-2,0,24,4,96,0x90532c);
  for(const side of [-1,1]){
   const x=side*11;
   beam(x,5,0,1,1,96,0xe1a458);
   beam(x,-10,0,2,8,96,0x562e21);
   for(let z=-44;z<48;z+=8)beam(x,2,z,1,3,1,0x63341e);
   beam(x,-300,0,5,319,6,0x60311f);
   beam(x-0.5*side,-45,0,7,8,12,0xab6836);
   for(const sign of [-1,1])for(let i=0;i<5;i++)
    beam(x,-15-6*i,sign*(36-i*7),3,8,8,0x7d4526);
  }
  beam(0,17,0,28,3,6,0x6e3720);
  beam(0,20,0,32,1,8,0xc15931);
  beam(0,-44,0,22,6,5,0x713d26);
  for(const p of parts)assert(p.w>0&&p.h>0&&Math.abs(p.z)+p.depth<=48);
  return {parts};
 }
};
const service=createFactoryService(id=>({id,version,inputs,outputs,pure:true,execute:kits[id]}));
const data={};
for(const id of Object.keys(kits)){
 const session=service.open({id:id+"Factory",version,inputs,outputs,steps:[{id:"make",use:id,version,bind:{seed:"input.seed"}}],publish:{parts:"make.parts"}});
 const result=await session.produce({seed:1});
 assert.deepEqual((await session.produce({seed:1},{force:true})).outputs,result.outputs);
 data[id]=result.outputs.parts;
 console.log(id,data[id].length,result.receipt.digest);
}
const path="src/parasail/plateau-parts.json",text=JSON.stringify(data)+"\n";
if(process.argv.includes("--check"))assert.equal(readFileSync(path,"utf8"),text);
else writeFileSync(path,text);
