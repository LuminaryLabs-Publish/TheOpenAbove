import assert from "node:assert/strict";
import {createCanopyRider} from "../../src/parasail/wing.js";
import {createParasailState} from "../../src/parasail/parasail-flight-sim.js";
import {Color,Vector3} from "three";
const wings=new Set(),pilots=new Set();
for(let id=0;id<40;id++){
  const {root,update,dispose}=createCanopyRider(id);
  update(createParasailState());
  root.position.set(0,0,0);root.rotation.set(0,0,0);root.updateMatrixWorld();
  const rider=root.children[0],wing=root.getObjectByName("Wing");
  wings.add(wing.userData.design);
  pilots.add(rider.userData.design+rider.scale.x);
  rider.traverse(m=>{if(m.isMesh)assert.ok(m.geometry.attributes.position.array.every(Number.isFinite))});
  for(const mesh of [wing,...rider.children.filter(m=>m.visible&&m.isMesh)]){
    const {position,color}=mesh.geometry.attributes;
    assert.ok(position.array.every(Number.isFinite));
    assert.equal(position.count,color.count);
    assert.ok(mesh.geometry.index.array.every(i=>i<position.count));
    if(!process.argv.includes("--sheet")||mesh===wing&&id>=30)continue;
    const vertices=[],colors=[];
    for(let i=0;i<position.count;i++){
      const v=new Vector3().fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld);
      const c=new Color().fromBufferAttribute(color,i);
      if(mesh===wing){
        const uv=mesh.geometry.attributes.uv;
        const k=4*(Math.min(255,Math.floor(uv.getY(i)*256))*1024+Math.min(1023,Math.floor(uv.getX(i)*1024)));
        const data=mesh.material.map.image.data;
        c.multiply(new Color().setRGB(data[k]/255,data[k+1]/255,data[k+2]/255,"srgb"));
      }
      vertices.push([v.x,v.y+.38*v.z,v.z-.38*v.y]);
      colors.push("#"+c.getHexString());
    }
    console.log(JSON.stringify([id,mesh===wing,vertices,colors,Array.from(mesh.geometry.index.array)]));
  }
  dispose();
}
assert.equal(wings.size,30);
assert.equal(pilots.size,40);
