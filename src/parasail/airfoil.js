import * as THREE from "three";

// Span and chord are woven independently. Bake the cloth and its stitched
// reinforcements once so that the fine threads fall away at normal chase range.
function ripstop(){
  const w=1024,h=256,data=new Uint8Array(w*h*4);
  const dyes=[[244,65,22],[255,173,38],[255,244,214],[14,40,57],[25,181,170],[163,27,21]];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=Math.abs(x+.5-w/2)/(w/2),v=y/h;
    const sweep=v-1.32*Math.pow(u,2.2)+.30*u;
    let dye=sweep<-.28?3:sweep<-.225?4:sweep<-.18?2:sweep<.08?0:sweep<.19?5:sweep<.24?2:sweep<.78?1:0;
    if(u>.95||y<4||y>250)dye=3;
    if(u<.15&&v>.24+u*1.5&&v<.48+u*1.5)dye=2;
    if(u<.12&&v>.56+u*1.5&&v<.67+u*1.5)dye=3;
    const rib=Math.min(x%32,31-x%32);
    let factor=.9+.09*Math.sin(Math.PI*rib/31)+.038*Math.sin(x*17+y*93);
    if(x%7===0||y%7===0)factor*=.95;
    if(rib<2)factor*=.68;
    // Tapered puckers converge at each seam and at the brake tabs.
    factor+=.064*Math.cos(y*.54+rib*.76)*Math.exp(-rib*.18);
    if(y>218)factor*=1.+.06*Math.cos(x*1.1+y*.19);
    if(rib===2&&y%5<3)factor*=1.14;
    if(y===6||y===248||y===91||y===184)factor*=.59;
    for(let k=0;k<3;k++)data[(w*y+x)*4+k]=Math.min(255,dyes[dye][k]*factor);
    data[(w*y+x)*4+3]=255;
  }
  const map=new THREE.DataTexture(data,w,h);
  map.colorSpace=THREE.SRGBColorSpace;map.generateMipmaps=true;
  map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;
  map.anisotropy=4;map.needsUpdate=true;
  return map;
}
export function airfoil(){
  const positions=[],uv=[],colors=[],indices=[];
  // Each of the 32 pressurised cells has a rolled intake and closed tail.
  // Both skins share their trailing edge. The dark inset is a recessed baffle.
  for(let i=0;i<=160;i++){
    const a=i/80-1,edge=a*a,bulge=Math.sin(Math.PI*(i%5)/5);
    const x=5.94*Math.sin(1.32*a)/Math.sin(1.32);
    const arch=7.42-2.7*edge-.18*edge*edge;
    const chord=3.38-1.92*edge,center=-.13+.64*edge;
    for(let j=0;j<24;j++){
      const upper=j<=11,t=upper?j/11:(22-j)/11;
      const v=j===23?.097:.5-.5*Math.cos(Math.PI*t);
      const depth=(.107*(1-v)+.127*Math.sin(Math.PI*Math.pow(v,.65)))*(1-.52*edge);
      const tension=bulge*(.043+.06*Math.sin(Math.PI*v))*(1-v*.8);
      const lift=j===23?-.012:upper?depth+tension:-depth-.57*tension;
      const y=arch+.24*Math.sin(Math.PI*v)-v*.87+lift;
      positions.push(x+lift*a*.64,y,center+chord*(v-.5)-(j===23?0:bulge*.038*(1-v)));
      uv.push(i/160,v);
      const shade=(j===23?.018:j===22||j===0?.46:upper?1:.81)*(.65+.35*bulge);
      colors.push(shade,shade,shade);
      const p=i*24+j,q=i*24+(j+1)%24;
      if(i)indices.push(p-24,q-24,p,p,q-24,q);
    }
    if(i%5===0){
      const b=i*24;
      indices.push(b,b+22,b+23);
      if(i===0||i===160)for(let j=0;j<10;j++)indices.push(b+j,b+j+1,b+22-j,b+22-j,b+j+1,b+21-j);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  geo.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();
  const map=ripstop();
  const cloth=new THREE.MeshPhongMaterial({map,emissiveMap:map,emissive:0xffebb7,vertexColors:true,
    specular:0x493e32,shininess:15,side:THREE.DoubleSide});
  cloth.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace("#include <opaque_fragment>",`
      float grazing=1.-abs(dot(normal,normalize(vViewPosition)));
      outgoingLight+=diffuseColor.rgb*vec3(.44,.32,.17)*grazing*grazing;
      #include <opaque_fragment>
    `);
  };
  const mesh=new THREE.Mesh(geo,cloth);mesh.name="Wing";mesh.frustumCulled=false;
  return mesh;
}
