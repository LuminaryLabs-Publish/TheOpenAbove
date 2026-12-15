// Signal House • baked Blender pieces with one draw per placement.
// Geometry is in centimetres, Y up, +Z out of the loading bay.
import * as THREE from "three";
import kit from "./station-kit.json" with { type: "json" };

const tones=kit.palette.map(hex=>new THREE.Color(hex));
const shapes=new Map();
export function shape(piece,source=kit) {
  if(shapes.has(piece)) return shapes.get(piece);
  const [points,faces]=source[piece];
  const palette=source===kit?tones:source.palette.map(hex=>new THREE.Color(hex));
  const positions=new Float32Array(faces.length/4*9);
  const colors=new Float32Array(positions.length);
  let output=0;
  for(let i=0;i<faces.length;i+=4) {
    const tone=palette[faces[i]];
    for(let j=1;j<=3;j++){
      const v=3*faces[i+j];
      tone.toArray(colors,output);
      for(let k=0;k<3;k++) positions[output++]=points[v+k]*.01;
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.BufferAttribute(positions,3));
  geometry.setAttribute("color",new THREE.BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  shapes.set(piece,geometry);
  return geometry;
}

function assemble(piece) {
  const group=new THREE.Group();
  group.name=piece==="station"?"Signal House":"Cable trestle";
  const mesh=new THREE.Mesh(shape(piece),new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true}));
  mesh.name=piece;
  mesh.receiveShadow=true;
  group.add(mesh);
  return group;
}
export const createStation=()=>assemble("station");
export const createPylon=()=>assemble("pylon");
