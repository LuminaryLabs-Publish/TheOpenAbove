import {Scene} from "three";
import {landscape} from "../src/parasail/landscape.js";
import {ground} from "../src/parasail/wilderness.js";
import {airStart} from "../src/parasail/traverse.js";
const result=[];
for(const [x,z,clearance] of [[0,-16,4],[0,-5400,160],[-940,-356500,900]]){
 const scene=new Scene(),draw=landscape(scene),pilot=airStart(0);
 Object.assign(pilot,{x,z,y:ground(x,z)+clearance,glide:clearance,elapsed:1});
 draw(pilot);
 let terrain=0,forest=0,batches=0,tiles=0,forestLOD=new Set();
 scene.traverse(o=>{
  if(o.isInstancedMesh){batches++;if(o.geometry.getAttribute("treeSurface")){forest+=o.count;forestLOD.add(o.geometry.getAttribute("treeSurface").getX(0));}}
  if(o.geometry?.getAttribute("geology")){tiles++;terrain+=o.geometry.getIndex().count/3;}
 });
 result.push({x,z,clearance,terrain,tiles,batches,markedTrees:forest,forestLOD:[...forestLOD].sort((a,b)=>a-b)});
 draw.dispose();
}
console.log(JSON.stringify(result,null,2));
