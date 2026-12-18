import assert from 'node:assert/strict';
import models from '../../src/parasail/nature-models.js';
import {natureGeometry,foliage} from '../../src/parasail/nature.js';
assert.equal(Object.keys(models).length,40);
for(const [name,forms] of Object.entries(models)){
  assert.equal(new Set(forms.map(f=>JSON.stringify(f))).size,5);
  for(let i=0;i<5;i++){
    const geo=natureGeometry(name,i,true);
    assert.equal(geo.attributes.position.count,forms[i][1].length);
    assert.ok(geo.attributes.position.array.every(Number.isFinite));
    geo.computeBoundingBox();
    assert.ok(geo.boundingBox.min.y<0&&geo.boundingBox.max.y>0);
    for(let k=0;k<geo.attributes.normal.count;k++)assert.ok(Math.hypot(...geo.attributes.normal.array.slice(k*3,k*3+3))>.99,name);
  }
}
const shader={vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>',uniforms:{}};
const {material,wind}=foliage({value:1});
material.onBeforeCompile(shader);
assert.equal(shader.uniforms.breeze,wind);
assert.match(shader.vertexShader,/instanceMatrix/);
assert.match(shader.fragmentShader,/treeCoverage.*treeDither.*discard/);
console.log('Checked 200 forms and wind shader injection');
