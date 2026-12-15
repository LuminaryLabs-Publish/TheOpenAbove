import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {shape} from './station-kit.js';
import kit from './settlement.json' with {type:'json'};
import {riverX,riverLevel,windAt} from './parasail-flight-sim.js';

const blocks=['chalet','barn','chapel','inn','workshop','mill','lodge','refuge','school','tower','market','dairy'];
const forward=new T.Vector3(1,0,0);
export function createSettlements(scene,surface){
  const material=new T.MeshLambertMaterial({vertexColors:true});
  const sites=[],flags=[],bounds=[],roads=[];
  const geometry=name=>shape(name,kit);
  function batch(parts,label){
    if(!parts.length)return;
    const mesh=new T.Mesh(mergeGeometries(parts),material);
    mesh.name=label;mesh.receiveShadow=true;scene.add(mesh);
    parts.forEach(g=>g.dispose());
    return mesh;
  }
  function instances(name,positions){
    const mesh=new T.InstancedMesh(geometry(name),material,positions.length);
    mesh.name=name;
    positions.forEach(([x,y,z],i)=>mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(x,y,z)));
    scene.add(mesh);
    return mesh;
  }
  function path(x,z,end,width=6){
    const steps=Math.ceil((end-x)/5),vertices=[];
    for(let i=0;i<=steps;i++){
      const u=x+(end-x)*i/steps;
      for(const v of [z-width/2,z+width/2])vertices.push(u,surface(u,v)+.45,v);
    }
    const indices=[];
    for(let i=0;i<steps*2;i+=2)indices.push(i,i+1,i+2,i+2,i+1,i+3);
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    g.setIndex(indices);g.computeVertexNormals();
    roads.push(g);
    bounds.push([x,end,z,width/2+4, -Infinity]);
  }
  function hamlet(x,z,id){
    const main=[],details=[];
    function place(name,u,v,rotation=0,small=false){
      const a=x+u,b=z+v;
      const g=geometry(name);
      g.computeBoundingBox();
      const box=g.boundingBox;
      const h=surface(a,b);
      const corners=[-1,1].flatMap(i=>[-1,1].map(j=>surface(a+i*box.max.x,b+j*box.max.z)));
      if(Math.max(...corners)-Math.min(...corners)>(small?4:10))return;
      const y=small?h:Math.max(h,Math.max(...corners)-.85);
      (small?details:main).push(g.clone().rotateY(rotation).translate(a,y,b));
      bounds.push([a-box.max.x-4,a+box.max.x+4,b,box.max.z+4,y+box.max.y]);
      if(name==='mast')flags.push([a,y+15,b]);
    }
    path(x-104,z,x+104,7);
    for(let j=0;j<5;j++){
      const u=(j-2)*36;
      place(blocks[(id*5+j)%12],u,-17-4*Math.sin(j+id));
      if(j!==2)place(blocks[(id*5+j+6)%12],u+6,19+3*Math.cos(j),Math.PI);
      place('lamp',u-12,-5,0,true);
    }
    place('mast',-7,14);place('well',5,13,0,true);
    place('bench',0,21,Math.PI,true);place('trough',12,22,0,true);
    place('sign',-93,6,0,true);place('fence',-79,6,0,true);
    place('shed',-96,-16,0,true);place(id%2?'gate':'arch',94,0,0,true);
    place('platform',97,15,0,true);
    sites.push({x,z,main:batch(main,'Alpine village'),detail:batch(details,'Village furniture')});
  }
  [[135,-530],[-554,-1260],[124,-2010],[-220,-3130],[238,-4580],[-43,-5710]].forEach(([x,z],i)=>hamlet(x,z,i));
  // Rigid viaducts meet the sampled riverbanks at the first rising contour.
  const decks=[],supports=[],markers=[];
  for(const z of [-905,-2710,-4920]){
    const x=riverX(z),y=riverLevel(z)+15;
    let left=x,right=x;
    for(const sign of [-1,1]){
      let u=x;
      while(Math.abs(u-x)<240 && surface(u,z)<y)u+=sign*20;
      if(sign<0)left=u;else right=u;
      path(sign<0?u-105:u,z,sign<0?u:u+105,8);
      const v=z+9;
      markers.push(geometry('beacon').clone().translate(u,surface(u,v),v));
      bounds.push([u-4,u+4,v,5,surface(u,v)+16]);
    }
    for(let u=left;u<right;u+=20){
      decks.push([u+10,y,z]);
      if(Math.round((u-left)/20)%2===0)supports.push([u,y,z]);
    }
    bounds.push([left,right,z,10,y+3]);
  }
  for(const [x,z] of [[-550,-1430],[-1010,-2410],[-800,-820]]){
    markers.push(geometry('cairn').clone().translate(x,surface(x,z),z));
    bounds.push([x-5,x+5,z,5,surface(x,z)+8]);
  }
  batch(markers,'Waymarks');
  instances('span',decks);instances('pier',supports);
  const road=new T.Mesh(mergeGeometries(roads),new T.MeshLambertMaterial({color:0xd0ad79,polygonOffset:true,polygonOffsetFactor:-1}));
  road.name='Gravel paths';scene.add(road);roads.forEach(g=>g.dispose());
  const socks=instances('sock',flags),tmp=new T.Object3D();
  socks.frustumCulled=false;
  function update(camera,time){
    for(const site of sites){
      const d=Math.hypot(camera.position.x-site.x,camera.position.z-site.z);
      if(site.main)site.main.visible=d<6000;
      site.detail.visible=d<1050;
    }
    flags.forEach(([x,y,z],i)=>{
      const w=windAt(x,y,z,time);
      tmp.position.set(x,y,z);
      tmp.scale.setScalar(Math.hypot(camera.position.x-sites[i].x,camera.position.z-sites[i].z)<6000?1:0);
      tmp.quaternion.setFromUnitVectors(forward,new T.Vector3(w.x,w.y,w.z).normalize());
      tmp.updateMatrix();socks.setMatrixAt(i,tmp.matrix);
    });
    socks.instanceMatrix.needsUpdate=true;
  }
  function contains(x,z){
    return sites.some(s=>Math.abs(x-s.x)<114&&Math.abs(z-s.z)<40) ||
      bounds.some(([a,b,v,r])=>x>a-4&&x<b+4&&Math.abs(z-v)<r+4);
  }
  // Bin clearance envelopes once so forecasts never scan all hamlets per sample.
  const bands=new Map();
  for(const [a,b,v,r,y] of bounds){
    if(!Number.isFinite(y))continue;
    for(let j=Math.floor((v-r-60)/200);j<=Math.floor((v+r+60)/200);j++){
      if(!bands.has(j))bands.set(j,[]);
      bands.get(j).push({a,b,v,r,y});
    }
  }
  function limit(x,z){
    let h=-Infinity;
    const nearby=bands.get(Math.floor(z/200));
    if(!nearby)return h;
    for(const {a,b,v,r,y} of nearby){
      const d=Math.max(0,a-x,x-b,Math.abs(z-v)-r);
      if(d<60)h=Math.max(h,y-2*d);
    }
    return h;
  }
  return {contains,limit,update};
}
