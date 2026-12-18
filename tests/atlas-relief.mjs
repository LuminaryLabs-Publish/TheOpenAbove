import assert from "node:assert/strict";
import { reliefGrid, reliefPixel } from "../src/parasail/atlas-relief.js";
import config from "../src/parasail/gameplay-config.json" with {type:"json"};
for (const ratio of [390/760, 1, 960/610, 3]) {
  const [px,py] = reliefGrid(ratio,2,true);
  const [wx,wy] = reliefGrid(ratio,2);
  const [zx,zy] = reliefGrid(ratio,0);
  assert.ok(wx*wy>px*py*10, "actual samples, not enlarged pixels");
  assert.ok(zx*zy>wx*wy,"close view adds terrain samples");
  assert.ok(Math.abs(wx/wy-ratio)<.04,"relief and markers share aspect");
  assert.equal(Math.max(zx,zy),config.atlas.samples[0]);
}
assert.deepEqual(reliefPixel(0,5,-8,1200,1,true),[43,78,83]);
assert.ok(reliefPixel(600,1,1,1200,1,false)[0]>reliefPixel(600,-1,-1,1200,1,false)[0]);
assert.ok(reliefPixel(600,1,1,1200,1,false)[0]>reliefPixel(600,1,1,1200,1,true)[0]);
console.log("Atlas sample density, aspect, water, directional shading and contours passed.");
