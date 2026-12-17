// One public square per region. The apron is also the physical approach surface.
export const styles=["Alpine village","Riverside town","Mountain festival","Coastal village","Forest settlement","Cliffside town"];
const sequence=[2,0,4,5,3,5,1,2,4,0,3,5,5,1,4,0,3,2,0,2];
const sites=new Map();
export function site(index){
  if(!sites.has(index)){
    const region=(index%20+20)%20,style=sequence[region];
    const x=[0,-160,80,-192,128,224][style],z=-index*32000-5400;
    if(sites.size>=64)sites.delete(sites.keys().next().value);
    sites.set(index,{x,z,region,style,id:"plaza:"+index,name:styles[style]});
  }
  return sites.get(index);
}
export const nearest=z=>site(Math.round((-z-5400)/32000));
export function terrace(x,z,h,raw){
  const p=nearest(z),dz=z-p.z,dx=x-p.x;
  if(dz< -410||dz>655||Math.abs(dx)>320)return h;
  if(p.y===undefined)p.y=Math.max(7,raw(p.x,p.z));
  const fade=Math.min(1,(320-Math.abs(dx))/155,(655-dz)/245,(410+dz)/170);
  let level=p.y;
  if(p.style===1||p.style===3){
    const water=Math.min(1,Math.max(0,(dx-77)/21));
    level+=(-7-level)*water;
  }
  if(p.style===5)level+=Math.max(0,-dx-88)*.48;
  return h+(level-h)*fade*fade*(3-2*fade);
}
const cache=new Map();
export function township(z,ground){
  const p=nearest(z);
  if(cache.has(p.id))return cache.get(p.id);
  const y=ground(p.x,p.z),lots=[],crowds=[],trees=[];
  for(const side of [-1,1]){
    for(let i=0;i<7;i++){
      const dx=side*(33+6*Math.sin(i*3+p.region)),dz=i*35-106;
      const kind=i===2&&side===-1?"tower":(i+p.region)%3?"chalet":"barn";
      lots.push({kind:"house",name:kind,x:p.x+dx,y,z:p.z+dz,w:kind==="tower"?5:8,h:kind==="tower"?26:10+(i*7+p.region)%6});
      if(i%2===1)crowds.push({x:p.x+side*13,y,z:p.z+dz,count:12+((i+p.region)%4)*5});
      if(i%2===0)lots.push({kind:"house",name:"chalet",x:p.x+side*63,y,z:p.z+dz,w:7,h:11});
    }
    for(let i=0;i<5;i++)trees.push({kind:"tree",family:[2,7,0,8,3,4][p.style],
      x:p.x+side*(9+i*2),y,z:p.z+154+i*46,h:48+i*6,w:6,seed:i+3});
  }
  // Match long, narrow structures to the same volumes used for rendering.
  const structures=[];
  function volume(x,dy,z,width,h,depth,material){
    structures.push({kind:"structure",x:p.x+x,y:y+dy-h/2,z:p.z+z,w:width/2,h,depth:depth/2,material});
  }
  for(let i=-5;i<=5;i++){
    const z=i*21;
    for(const x of [-18,18])volume(x,2.5,z,.15,5,.15,"trim");
    if(p.style===5)volume(-93-Math.abs(i),2,z,10,5,21,0x998374);
    if(p.style===4||p.style===0){
      volume(-50,3,z,.48,6,.48,"trim");
      volume(-50,6,z,p.style===4?3:.12,.18,21,"trim");
      if(p.style===0)volume(-50,4.6,z,2,1.4,1,"tile");
    }
  }
  if(p.style===1||p.style===3){
    volume(95,.04,0,50,.44,6,"trim");
    for(let i=-2;i<=2;i++){
      volume(119,-y/2,i*1.1,1,y,1,"trim");
      volume(110,1-y,i*19+10,3,1.7,8,"wall");
      volume(110,2-y,i*19+10,2,1.4,3,"tile");
    }
  }
  const town={...p,y,lots,crowds,trees,structures,objects:[...lots,...trees,...structures]};
  if(cache.size>32)cache.clear();
  cache.set(p.id,town);return town;
}
export function excitement(s,group,age=Infinity){
  const dx=group.x-s.x,dy=group.y+1.5-s.y,dz=group.z-s.z;
  const d=Math.hypot(dx,dy,dz);
  const approach=(s.vx*dx+s.vy*dy+s.vz*dz)/Math.max(1,d*Math.hypot(s.vx,s.vy,s.vz));
  const base=d<20?1-.2*d/20:d<50?.8-.35*(d-20)/30:d<100?.45*(100-d)/50:0;
  const inverted=Math.cos(s.pitch||0)*Math.cos(s.twist||0)<-.7;
  const energy=(inverted?1.45:1)+Math.min(.55,s.airspeed/320)+.38*Math.max(0,approach)+.7*Math.max(0,1-age/4);
  return {d,approach,gain:base*energy*group.count/24};
}
