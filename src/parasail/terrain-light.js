import {Matrix4,Vector3,MathUtils} from "three";
import {prepareBoxFrustum} from "nexusengine/domains/render/visibility";
const smooth=MathUtils.smoothstep;
export function terrainLightPolicy(clearance,quality,storm){
 const mid=smooth(clearance,45,400),far=smooth(clearance,290,1550);
 return {extent:Math.round((118+mid*145+far*185)/16)*16,
  intensity:quality>=1?(.91-mid*.19-far*.58)*(1-.44*storm):0,
  normalBias:.18+.31*mid+.24*far};
}
export function stabilizeTerrainLight(light,ground){
 const direction=new Vector3(),right=new Vector3(),up=new Vector3(),anchor=new Vector3(),clip=new Matrix4();
 let lastExtent=0,lastDraw=-Infinity,token="";
 light.shadow.autoUpdate=false;
 return (flight,solar,quality,storm,terrain)=>{
  const clearance=Math.max(0,flight.glide);
  const policy=terrainLightPolicy(clearance,quality,storm);
  const shadow=light.shadow,cam=shadow.camera;
  if(lastExtent!==policy.extent){
   lastExtent=policy.extent;
   cam.left=cam.bottom=-lastExtent;cam.right=cam.top=lastExtent;
   cam.updateProjectionMatrix();
  }
  shadow.intensity=policy.intensity;shadow.normalBias=policy.normalBias;
  light.castShadow=policy.intensity>.035;
  direction.set(-.5,solar,-.866).normalize();
  right.set(0,1,0).cross(direction).normalize();up.copy(direction).cross(right).normalize();
  const floor=ground(flight.x,flight.z);
  anchor.set(flight.x,Math.max(flight.y-190,floor+2),flight.z);
  const texel=2*lastExtent/shadow.mapSize.x;
  const snap=v=>Math.round(v/texel)*texel-v;
  anchor.addScaledVector(right,snap(anchor.dot(right))).addScaledVector(up,snap(anchor.dot(up)));
  light.target.position.copy(anchor);
  light.position.copy(anchor).addScaledVector(direction,755);
  if(!light.castShadow){token="";return;}
  const remote=smooth(clearance,120,1150);
  const cell=10+remote*26;
  const key=[Math.floor(anchor.x/cell),Math.floor(anchor.z/cell),Math.floor(anchor.y/cell),
   lastExtent,Math.round(solar*110),terrain.shadowEpoch?.()??0].join(":");
  const now=flight.elapsed;
  const cadence=.039+remote*.105;
  // Keep the cached shadow camera and texture paired. Rebuild for new
  // terrain, a jumped viewpoint, or moving nearby casters at a bounded rate.
  if(key===token&&(!Number.isFinite(now)||(now>=lastDraw&&now-lastDraw<cadence)))return;
  token=key;lastDraw=now;
  light.updateMatrixWorld();light.target.updateMatrixWorld();shadow.updateMatrices(light);
  clip.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
  terrain.shadowCasters(prepareBoxFrustum(clip.elements));
  shadow.needsUpdate=true;
 };
}
