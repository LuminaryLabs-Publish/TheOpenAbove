import * as THREE from "three";

// Side panels follow the wrists and ankles. A separate tail web spans the legs.
// Share a single dynamic mesh across all three panels and every pilot kit.
export function suitFabric(rider,arms,legs,palette){
  const cols=24,rows=24,stride=cols+1,panelSize=stride*(rows+1),vertices=3*panelSize;
  const position=new THREE.BufferAttribute(new Float32Array(vertices*3),3).setUsage(THREE.DynamicDrawUsage);
  const geometry=new THREE.BufferGeometry(),triangles=[];
  for(let panel=0;panel<3;panel++){
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const a=panel*stride*(rows+1)+j*stride+i;
      if(i<cols&&j<rows)triangles.push(a,a+1,a+stride,a+1,a+stride+1,a+stride);
    }
  }
  geometry.setIndex(triangles);
  geometry.setAttribute("position",position);
  const color=new THREE.BufferAttribute(new Float32Array(vertices*3),3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("color",color);
  const dye=new THREE.Color(),shade=new THREE.Color(),bias=palette[5].clone();
  let previous=null;
  function recolor(colors){
    for(let side=0;side<3;side++){
      const key=side===0?"left":side===1?"right":"body";
      if(previous?.[key]===colors[key])continue;
      dye.set(colors[key]);
      for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
        const u=i/cols,v=j/rows;
        const edge=u===0||u===1||v===1;
        const stitch=Math.abs(v-(.2+.48*u))<.023&&u>.16&&u<.89;
        const rib=(i===8||i===16)&&v<.88;
        shade.copy(dye).multiplyScalar(edge?.42:rib?.78:v>.21+.48*u?.73:1.02);
        if(stitch&&side!==2)shade.lerp(bias,.31);
        if(!edge&&side!==2&&u>.68&&v<.12)shade.lerp(bias,.62);
        color.setXYZ(side*panelSize+j*stride+i,shade.r,shade.g,shade.b);
      }
    }
    previous={...colors};color.needsUpdate=true;
  }
  const cloth=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({
    vertexColors:true,side:THREE.DoubleSide,roughness:.83,metalness:0,emissive:0x151b21
  }));
  cloth.name="Wingsuit";cloth.frustumCulled=false;cloth.visible=false;
  rider.add(cloth);
  const wrists=[new THREE.Vector3(),new THREE.Vector3()],ankles=wrists.map(()=>new THREE.Vector3());
  const top=new THREE.Vector3(),base=new THREE.Vector3(),point=new THREE.Vector3();
  // The same indexed vertices are used by the rendered fabric and trail origins.
  const tips=[cols, panelSize+cols];
  function wingTipWorld(side,out){
    return cloth.localToWorld(out.fromBufferAttribute(position,tips[side]));
  }
  function update(state,extended,opening){
    cloth.visible=extended;
    if(!extended)return;
    for(let i=0;i<2;i++){
      const arm=arms[i],leg=legs[i],shin=leg.children[0];
      leg.updateMatrix();shin.updateMatrix();
      const sign=i?1:-1;
      // Narrow padded tips integrate the gripped outer edge into the fabric.
      wrists[i].set(0,.59,0).applyMatrix4(arm.matrix);
      // Add span late in deployment, not in a banked tuck.
      wrists[i].x+=sign*(.018+.17*opening+.115*opening**4);
      wrists[i].y-=.07*opening;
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
          base.y+=.14*Math.sin(Math.PI*u)**2;
        }else{
          top.set(sign*.145,.72,0).lerp(wrists[side],u);
          base.set(sign*.10,.045,.015).lerp(ankles[side],u);
        }
        point.lerpVectors(top,base,v);
        const billow=Math.sin(Math.PI*u)*Math.sin(Math.PI*v);
        const ribs=.009*Math.cos(u*Math.PI*8);
        const flutter=.012*(1-opening)*Math.sin(v*16+u*11-state.elapsed*19);
        point.z+=billow*(.047+ribs+flutter+.01*(state.flow||0)*Math.sin(v*21+u*6-state.elapsed*21));
        if(side!==2){
          // The leading edge stays on the tip. A swept, tapered trailing edge
          // pulls the membrane back into the leg instead of forming a rounded lobe.
          const sweep=v<.32?v/.32:(1-v)/.68;
          const chord=sweep*u*u*opening*opening;
          point.x+=sign*chord*.19;
          point.y-=chord*.24;
          point.z+=chord*.035;
        }
        position.setXYZ(n++,point.x,point.y,point.z);
      }
    }
    position.needsUpdate=true;geometry.computeVertexNormals();
  }
  return {update,recolor,wingTipWorld};
}
