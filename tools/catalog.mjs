// From project root after running the settlement factory. No runtime data is changed.
import {createCanopyRider} from '../src/parasail/wing.js';
import {createParasailState} from '../src/parasail/parasail-flight-sim.js';
import nature from '../src/parasail/nature-models.js';
import {readFileSync,writeFileSync} from 'node:fs';
import {Color,Vector3} from 'three';
const kit=JSON.parse(readFileSync('/tmp/settlement-review.json'));
const rows=[];
for(const [index,[name,forms]] of Object.entries(nature).entries()){
 for(const [i,[v,f]] of forms.entries())rows.push([index<20?'Flora':'Geology',name+' '+(i+1),v.map(x=>x/100),f,[index<20?'#337449':'#82776b']]);
}
for(const [index,[name,forms]] of Object.entries(kit.models).entries()){
 for(const [i,[v,f]] of forms.entries()){
   const tri=[],colors=[];
   for(let j=0;j<f.length;j+=4){tri.push(...f.slice(j+1,j+4));colors.push(kit.palette[f[j]])}
   rows.push([index<12?'Buildings':'Infrastructure',name+' '+(i+1),v.map(x=>x/100),tri,colors]);
 }
}
for(let i=0;i<40;i++){
 const rig=createCanopyRider(i);rig.update(createParasailState());
 const root=rig.root;root.position.set(0,0,0);root.updateMatrixWorld();
 for(const wing of (i<30?[true,false]:[false])){
  const part=wing?root.getObjectByName('Wing'):root.children[0];
  const vertices=[],colors=[],tri=[];
  part.traverseVisible(mesh=>{
   if(!mesh.isMesh)return;
   const g=mesh.geometry,{position,color,uv}=g.attributes;
   const base=vertices.length/3;
   for(let j=0;j<position.count;j++){
    const p=new Vector3().fromBufferAttribute(position,j).applyMatrix4(mesh.matrixWorld);
    vertices.push(...p.toArray().map(x=>+x.toFixed(5)));
   }
   for(let j=0;j<g.index.count;j+=3){
    const a=g.index.array[j],c=new Color().fromBufferAttribute(color,a);
    if(wing){
     const k=4*(Math.min(255,Math.floor(uv.getY(a)*256))*1024+Math.min(1023,Math.floor(uv.getX(a)*1024)));
     const data=mesh.material.map.image.data;
     c.multiply(new Color().setRGB(data[k]/255,data[k+1]/255,data[k+2]/255,'srgb'));
    }
    colors.push('#'+c.getHexString());
    tri.push(base+a,base+g.index.array[j+1],base+g.index.array[j+2]);
   }
  });
  rows.push([wing?'Wings':'Pilots',part.userData.design+(wing?'':' '+(i%5+1)),vertices,tri,colors]);
 }
 rig.dispose();
}
if(rows.length!==410)throw Error(rows.length);
writeFileSync('/tmp/alpine-catalog.json',JSON.stringify(rows));
