import assert from "node:assert/strict";
import {DirectionalLight,Scene} from "three";
import {terrainLightPolicy,stabilizeTerrainLight} from "../src/parasail/terrain-light.js";
import {tree} from "../src/parasail/forest.js";
import {treeGeometry} from "../src/parasail/grove.js";
const near=terrainLightPolicy(0,1.6,0),far=terrainLightPolicy(2000,1.6,0),storm=terrainLightPolicy(0,1.6,1);
assert.ok(near.extent<far.extent&&near.intensity>far.intensity&&near.intensity>storm.intensity);
const light=new DirectionalLight("#ffffff"),scene=new Scene();
scene.add(light,light.target);
light.shadow.camera.far=1600;
const settle=stabilizeTerrainLight(light,()=>0),pilot={x:0,y:20,z:0,glide:20};
let filters=0,inside=false,outside=true;
const terrain={shadowCasters(test){
 filters++;inside=test({min:[-2,17,-2],max:[2,23,2]});outside=test({min:[9000,10,9000],max:[9200,60,9300]});
}};
settle(pilot,.4,1.6,0,terrain);
assert.equal(filters,1);assert.ok(inside&&!outside);
settle(pilot,.4,1.6,0,terrain);assert.equal(filters,1);
const first=light.position.clone();
settle(pilot,.2,.65,0,terrain);assert.equal(light.castShadow,false);assert.ok(light.position.distanceTo(first)>15);
assert.equal(filters,1);
const t=tree(2,4600,430,-9200,.95,.65,.12);
assert.deepEqual(t,tree(2,4600,430,-9200,.95,.65,.12));
assert.ok(t.h>65&&t.yaw>=0&&t.yaw<Math.PI*2);
for(const family of [0,6,8,9])for(let lod=0;lod<6;lod++){
 const g=treeGeometry(family,lod,1);const p=g.getAttribute("position");
 assert.ok(p.count>0&&p.array.every(Number.isFinite));
 assert.equal(g.getAttribute("treeSurface").getX(0),lod);
 g.dispose();
}
console.log("Deterministic forest geometry, all six tree tiers, bounded shadow filter, low-quality light tracking, and weather rolloff passed.");
