import {strict as assert} from 'node:assert';
import * as T from 'three';
import {createSettlements} from '../../src/parasail/settlement.js';
import {ridgeField} from '../../src/parasail/ridge-field.js';
import {riverX,windAt} from '../../src/parasail/parasail-flight-sim.js';
const fields=new Map();
function surface(x,z){
  const i=Math.floor(x/2225),j=Math.ceil((z-2400)/(27000/11));
  const key=i+','+j;
  if(!fields.has(key))fields.set(key,ridgeField(i?20:80,i?20:40,i*2225,2400+j*27000/11,!i));
  return fields.get(key).surface(x,z);
}
const scene=new T.Scene(), camera=new T.PerspectiveCamera();
const towns=createSettlements(scene,surface);
towns.update(camera,2);
for(const item of scene.children){
  assert(item.geometry.attributes.position.array.every(Number.isFinite));
  console.log(item.name,item.count||item.geometry.attributes.position.count/3);
}
for(const z of [-905,-2710,-4920])assert(towns.limit(riverX(z),z)>surface(riverX(z),z));
const socks=scene.getObjectByName('sock');
assert.equal(socks.count,6);
for(let i=0;i<socks.count;i++){
  const m=new T.Matrix4();
  socks.getMatrixAt(i,m);
  const p=new T.Vector3().setFromMatrixPosition(m);
  const w=windAt(p.x,p.y,p.z,2);
  assert(towns.contains(p.x,p.z));
  assert(new T.Vector3(1,0,0).transformDirection(m).dot(new T.Vector3(w.x,w.y,w.z).normalize())>.9999);
}
