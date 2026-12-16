import * as T from "three";
// Articulated exhaust collars, protective shells and brushed alloy cooling fins.
export function flightGear(rider,arms,legs){
 const steel=new T.MeshStandardMaterial({color:0x677b89,metalness:.67,roughness:.31});
 const carbon=new T.MeshStandardMaterial({color:0x192531,roughness:.53});
 const lens=new T.MeshPhysicalMaterial({color:0x083956,metalness:.28,clearcoat:1,roughness:.12});
 const ceramic=new T.MeshStandardMaterial({color:0xe95a19,metalness:.32,roughness:.31});
 const part=(parent,geometry,material,x,y,z)=>{
  const m=new T.Mesh(geometry,material);m.position.set(x,y,z);parent.add(m);return m;
 };
 const frame=new T.Group();rider.add(frame);
 const visor=part(frame,new T.SphereGeometry(1,24,12),lens,0,1.014,-.098);
 visor.scale.set(.15,.086,.103);
 const spine=part(frame,new T.BoxGeometry(.115,.42,.05),carbon,0,.46,.38);
 for(let i=0;i<6;i++)part(spine,new T.BoxGeometry(.108,.016,.028),steel,0,.035*i-.14,.022);
 const ports=arms.map((arm,i)=>{
  const side=i?1:-1;
  part(arm,new T.SphereGeometry(1,12,8),steel,0,.092,.01).scale.set(.106,.127,.108);
  part(arm,new T.CylinderGeometry(.075,.083,.088,14),ceramic,0,.38,0);
  part(legs[i],new T.SphereGeometry(1,12,8),carbon,0,-.401,-.057).scale.set(.093,.119,.097);
  const pod=new T.Group();pod.position.set(.237*side,.27,.294);rider.add(pod);
  part(pod,new T.CylinderGeometry(.098,.075,.13,20),steel,0,-.031,0);
  for(let k=0;k<4;k++)part(pod,new T.CylinderGeometry(.093-k*.004,.094-k*.004,.015,18),carbon,0,-.023-k*.021,0);
  const glow=new T.MeshBasicMaterial({color:0x31caff});
  part(pod,new T.CylinderGeometry(.081,.078,.02,20),glow,0,-.1,0);
  return {pod,side,glow};
 });
 return (s,jets)=>{
  for(const [i,{pod,side,glow}] of ports.entries()){
   const load=(s.throttle??0)*(1+.13*s.bank*side);
   pod.rotation.x=-.23*s.pullBack*load||0;pod.rotation.z=.13*s.bank*load;
   jets[i].rotation.x=Math.PI+pod.rotation.x;jets[i].rotation.z=-pod.rotation.z;
   jets[i].visible=load>.02||s.mode==="jet";
   jets[i].scale.y=(.1+load*1.28)*(.94+.06*Math.sin(s.elapsed*57+i));
   glow.color.setRGB(.055+load*.65,.19+load*1.5,.27+load*2);
  }
 };
}
