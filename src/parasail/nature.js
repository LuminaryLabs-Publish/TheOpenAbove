import * as THREE from 'three';
import models from './nature-models.js';

export function natureGeometry(name,index=0,tree=false){
  const [positions,indices]=models[name][index];
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions.map(n=>n*.01),3));
  geometry.setIndex(indices);
  const result=geometry.toNonIndexed();
  result.computeVertexNormals();
  if(tree){
    const rgb=[];
    for(const i of indices){
      const tone=.85+positions[3*i+1]*.011;
      rgb.push(tone,tone,tone);
    }
    result.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  }
  return result;
}

export function foliage(clock){
  const wind={value:new THREE.Vector2(0,-10)};
  const material=new THREE.MeshLambertMaterial({vertexColors:true});
  material.onBeforeCompile=shader=>{
    shader.uniforms.breeze=wind;
    shader.uniforms.seconds=clock;
    shader.vertexShader='uniform vec2 breeze; uniform float seconds;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float phase=dot(instanceMatrix[3].xz+modelMatrix[3].xz,vec2(.036,.082))+seconds*1.9;
      float bend=smoothstep(-.25,.6,position.y)*(.081+.034*sin(phase)+.017*sin(phase*2.4));
      transformed.xz+=bend*vec2(dot(instanceMatrix[0].xz,breeze),dot(instanceMatrix[2].xz,breeze))
        /max(vec2(1.),vec2(length(instanceMatrix[0].xz),length(instanceMatrix[2].xz)))/12.;
    `);
  };
  return {material,wind};
}
