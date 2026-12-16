import * as THREE from "three";

// Side panels follow the wrists and ankles. A separate tail web spans the legs.
// Share a single dynamic mesh across all three panels and every pilot kit.
export function suitFabric(rider,arms,legs,palette){
  const cols=24,rows=24,stride=cols+1,vertices=3*stride*(rows+1);
  const position=new THREE.BufferAttribute(new Float32Array(vertices*3),3).setUsage(THREE.DynamicDrawUsage);
  const geometry=new THREE.BufferGeometry(),color=[],triangles=[];
  for(let panel=0;panel<3;panel++){
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const a=panel*stride*(rows+1)+j*stride+i;
      if(i<cols&&j<rows)triangles.push(a,a+1,a+stride,a+1,a+stride+1,a+stride);
      const stripe=panel===2?(j+Math.abs(i-12)*.4)/1.5:(j+i*.5)/1.5;
      const dye=i===0||i===cols||j===rows?1:stripe>=10&&stripe<12?5:stripe>=12&&stripe<14?1:
        j%5===0?4:3;
      color.push(...palette[dye].toArray());
    }
  }
  geometry.setIndex(triangles);
  geometry.setAttribute("position",position);
  geometry.setAttribute("color",new THREE.Float32BufferAttribute(color,3));
  const cloth=new THREE.Mesh(geometry,new THREE.MeshPhongMaterial({
    vertexColors:true,side:THREE.DoubleSide,shininess:16,emissive:0x22140b
  }));
  cloth.name="Wingsuit";cloth.frustumCulled=false;cloth.visible=false;
  rider.add(cloth);
  const wrists=[new THREE.Vector3(),new THREE.Vector3()],ankles=wrists.map(()=>new THREE.Vector3());
  const top=new THREE.Vector3(),base=new THREE.Vector3(),point=new THREE.Vector3();
  return function update(state,extended){
    cloth.visible=extended;
    if(!extended)return;
    for(let i=0;i<2;i++){
      const arm=arms[i],leg=legs[i],shin=leg.children[0];
      leg.updateMatrix();shin.updateMatrix();
      wrists[i].set(0,.56,0).applyMatrix4(arm.matrix);
      ankles[i].set(0,-.39,0).applyMatrix4(shin.matrix).applyMatrix4(leg.matrix);
    }
    let n=0;
    for(let side=0;side<3;side++){
      const sign=side===0?-1:1;
      for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
        const u=i/cols,v=j/rows;
        if(side===2){
          top.set((u-.5)*.17,.08,0);
          base.lerpVectors(ankles[0],ankles[1],u);
          base.y+=.06*Math.sin(Math.PI*u);
        }else{
          top.set(sign*.16,.73,0).lerp(wrists[side],u);
          base.set(sign*.11,.04,.01).lerp(ankles[side],u);
        }
        point.lerpVectors(top,base,v);
        const billow=Math.sin(Math.PI*u)*Math.sin(Math.PI*v);
        point.z+=billow*(.07+.016*Math.sin(u*31)+.009*Math.sin(v*8-state.elapsed*12)+.033*(state.flow||0)*Math.sin(v*21+u*6-state.elapsed*32));
        if(side!==2)point.x+=sign*.095*u*Math.sin(Math.PI*v);
        position.setXYZ(n++,point.x,point.y,point.z);
      }
    }
    position.needsUpdate=true;geometry.computeVertexNormals();
  };
}
