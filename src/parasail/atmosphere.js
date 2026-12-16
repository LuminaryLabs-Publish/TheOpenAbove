import * as T from "three";
import {height} from "./wilderness.js";

// A sun-aligned height envelope. March downwind, carrying the highest projected
// obstruction. One texel lookup per scattering sample, independent of range.
function horizon(){
  const n=160,cell=48,data=new Uint8Array(n*n),base=new Float32Array(n*n);
  const map=new T.DataTexture(data,n,n,T.RedFormat);
  map.magFilter=map.minFilter=T.LinearFilter;
  const saved=new Float32Array(n*n),row=new Float32Array(n);
  const origin=new T.Vector2(Infinity,Infinity);
  let slope=-1;
  function update(s,angle){
    const x=Math.floor(s.x/cell/12)*12-n/2,z=Math.floor(s.z/cell/12)*12-n/2;
    const dx=x-origin.x,dz=z-origin.y;
    if(dx||dz){
      saved.set(base);
      for(let j=0;j<n;j++)for(let i=0;i<n;i++){
        const a=i+dx,b=j+dz;
        base[j*n+i]=a>=0&&a<n&&b>=0&&b<n?saved[b*n+a]:height((x+i)*cell,(z+j)*cell);
      }
      origin.set(x,z);
    }else if(Math.abs(slope-angle)<.003)return;
    slope=angle;
    row.fill(0);
    for(let j=0;j<n;j++){
      for(let i=n-1;i>=0;i--){
        const h=Math.max(base[j*n+i],row[i]*.423+row[Math.max(0,i-1)]*.577-angle*cell/.866);
        row[i]=h;
        data[j*n+i]=Math.max(0,Math.min(255,Math.round(h/27)));
      }
    }
    map.needsUpdate=true;
  }
  return {map,origin,update};
}
function noiseMap(){
  const n=256,data=new Uint8Array(n*n);
  let seed=239;
  for(let i=0;i<data.length;i++){seed=Math.imul(seed,1664525)+1013904223|0;data[i]=seed>>>24}
  const t=new T.DataTexture(data,n,n,T.RedFormat);
  t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;
  return t;
}
const airGLSL=`
uniform sampler2D airNoise, ridge;
uniform vec2 gridOrigin, cloudOffset;
uniform float storm, airQuality, vapor;
uniform vec3 airSun;
float coverage(vec2 pos){
  vec2 uv=(pos-cloudOffset)/256.;
  return texture2D(airNoise,uv/1430.).r*.62+
    texture2D(airNoise,uv/581.).r*.26+texture2D(airNoise,uv/193.).r*.12;
}
float sunlight(vec3 p){
  vec2 uv=(p.xz/48.-gridOrigin+.5)/160.;
  float border=max(abs(uv.x-.5),abs(uv.y-.5));
  float h=texture2D(ridge,uv).r*6885.;
  float lit=mix(smoothstep(-35.,55.,p.y-h),1.,smoothstep(.37,.49,border));
  vec2 above=p.xz+airSun.xz*max(0.,4850.-p.y)/airSun.y;
  float cover=smoothstep(.45,.61,coverage(above)+storm*.24);
  return lit*(1.-cover*(1.-smoothstep(4500.,5400.,p.y)));
}
uniform sampler2D beams;
uniform vec2 screenSize;
vec3 shafts(vec3 dir,float dist){
  if(airQuality<.9)return vec3(0.);
  vec4 slices=texture2D(beams,gl_FragCoord.xy/screenSize);
  // Four disjoint depth intervals. Never apply light behind the visible point.
  vec4 weights=clamp((vec4(dist)-vec4(0.,400.,1200.,3000.))/vec4(400.,800.,1800.,2600.),0.,1.);
  float forward=max(0.,dot(dir,airSun));
  return vec3(1.,.785,.46)*vapor*(1.-storm)*dot(slices,weights)*(.22+2.25*pow(forward,4.));
}
`;
export function atmosphere(scene){
  const horizonMap=horizon(),noise=noiseMap();
  const u={airNoise:{value:noise},ridge:{value:horizonMap.map},gridOrigin:{value:horizonMap.origin},
    cloudOffset:{value:new T.Vector2()},storm:{value:0},airSun:{value:new T.Vector3()},
    airQuality:{value:1.6},vapor:{value:1}};
  // Integrate light at low resolution once, sharing it across land, water and sky.
  const buffer=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
  const size=new T.Vector2(),pass=new T.Scene();
  const project=new T.Matrix4();
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{...u,project:{value:project}},depthWrite:false,depthTest:false,
    vertexShader:`uniform mat4 project; varying vec3 direction;
      void main(){gl_Position=vec4(position.xy,0.,1.);direction=(project*vec4(position.xy,1.,1.)).xyz;}`,
    fragmentShader:airGLSL.slice(0,airGLSL.indexOf("uniform sampler2D beams"))+`
      varying vec3 direction;
      void main(){
        vec3 d=normalize(direction);
        int n=airQuality>1.1?5:2;
        vec4 result=vec4(0.);
        float edge=0.;
        for(int j=0;j<4;j++){
          float width=j==0?400.:j==1?800.:j==2?1800.:2600.;
          float sum=0.;
          for(int i=0;i<5;i++){
            if(i>=n)break;
            float t=edge+(float(i)+.5)*width/float(n);
            sum+=sunlight(cameraPosition+t*d)*exp(-t*.00038);
          }
          result[j]=sum*width*.00024/float(n);
          edge+=width;
        }
        gl_FragColor=result;
      }`
  }));
  quad.frustumCulled=false;pass.add(quad);
  u.beams={value:buffer.texture};u.screenSize={value:size};
  function render(renderer,camera){
    renderer.getDrawingBufferSize(size);
    if(u.airQuality.value<.9)return;
    const scale=Math.min(u.airQuality.value>1.1?.32:.2,540/size.x);
    buffer.setSize(Math.max(1,Math.round(size.x*scale)),Math.max(1,Math.round(size.y*scale)));
    camera.updateMatrixWorld();
    project.extractRotation(camera.matrixWorld).multiply(camera.projectionMatrixInverse);
    renderer.setRenderTarget(buffer);
    renderer.render(pass,camera);
    renderer.setRenderTarget(null);
  }
  const sky=new T.Mesh(new T.SphereGeometry(42000,32,16),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:u,
    vertexShader:`varying vec3 ray;
    void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:airGLSL+`
    varying vec3 ray;
    void main(){
      vec3 d=normalize(ray);
      float f=max(0.,dot(d,airSun));
      float halo=pow(f,16.);
      vec3 base=mix(vec3(1.04,1.21,1.43),vec3(.036,.204,.49),pow(max(.0,d.y),.48));
      base+=vec3(.4,.18,.04)*exp(-abs(d.y)*6.)*(.24+halo);
      vec3 c=mix(base,vec3(.15,.235,.32)+.14*(1.-abs(d.y)),storm*.88);
      c+=(1.-storm)*vec3(1.,.78,.41)*(.27*halo+.48*pow(f,210.)+3.2*smoothstep(.99984,.99994,f));
      // Integrate a three-dimensional deck from either side and from within.
      float dy=abs(d.y)<.001?.001:d.y;
      float a=(4250.-cameraPosition.y)/dy,b=(5500.-cameraPosition.y)/dy;
      float start=max(0.,min(a,b)),end=min(24000.,max(a,b));
      float steps=airQuality>1.1?12.:airQuality>.9?7.:4.;
      float trans=1.;
      vec3 light=vec3(0.);
      if(end>start){
        float ds=(end-start)/steps;
        for(int i=0;i<12;i++){
          if(float(i)>=steps||trans<.025)break;
          vec3 p=cameraPosition+d*(start+ds*(float(i)+.5));
          float h=(p.y-4250.)/1250.;
          float billow=coverage(p.xz)+storm*.24+.1*texture2D(airNoise,(p.xz+p.y*.73-cloudOffset)/29000.).r;
          float rho=smoothstep(.53,.74,billow-.84*(h-.46)*(h-.46));
          float alpha=1.-exp(-rho*min(ds,740.)*.0035);
          float rim=clamp(.34+h*.66+.75*(.66-billow)+halo*.45,0.,1.);
          vec3 tint=mix(vec3(.26,.37,.53),vec3(1.74,1.52,1.27),rim)*(1.-storm*.36);
          light+=trans*alpha*tint;
          trans*=1.-alpha;
        }
        c=mix(c,light+c*trans,1.-smoothstep(11000.,24000.,start));
      }
      gl_FragColor=vec4(1.-exp(-1.52*(c+shafts(d,5500.))),1.);
    }`
  }));
  sky.renderOrder=1;scene.add(sky);
  function apply(shader,point){
    Object.assign(shader.uniforms,u);
    shader.fragmentShader=airGLSL+shader.fragmentShader.replace("#include <opaque_fragment>",`
      vec3 beamPath=${point}-cameraPosition;
      float beamLength=max(.001,length(beamPath));
      outgoingLight*=.69+.31*sunlight(${point}+vec3(0.,50.,0.));
      outgoingLight+=shafts(beamPath/beamLength,beamLength);
      #include <opaque_fragment>`);
  }
  let last=0;
  function update(body,cloud,slope,quality,mist){
    const dt=body.elapsed-last;last=body.elapsed;
    if(dt<0||!last)u.cloudOffset.value.set(0,0);
    else u.cloudOffset.value.addScaledVector({x:body.wind.x,y:body.wind.z},dt*.65);
    u.airSun.value.set(-.5,slope,-.866).normalize();
    u.storm.value=cloud;u.airQuality.value=quality;
    u.vapor.value=mist?1.45:1;
    horizonMap.update(body,slope);
  }
  return {sky,apply,update,render,dispose(){buffer.dispose();quad.geometry.dispose();quad.material.dispose();noise.dispose();horizonMap.map.dispose();sky.geometry.dispose();sky.material.dispose()}};
}
