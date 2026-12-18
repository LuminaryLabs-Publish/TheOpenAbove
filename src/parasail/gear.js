import * as T from "three";
// Soft reserve flaps, webbing and protective equipment.
export function flightGear(rider,arms,legs){
 const steel=new T.MeshStandardMaterial({color:0x677b89,metalness:.67,roughness:.31});
 const carbon=new T.MeshStandardMaterial({color:0x192531,roughness:.53});
 const lens=new T.MeshPhysicalMaterial({color:0x083956,metalness:.28,clearcoat:1,roughness:.12});
 const ceramic=new T.MeshStandardMaterial({color:0xe95a19,metalness:.32,roughness:.31});
 const part=(parent,geometry,material,x,y,z)=>{
  const m=new T.Mesh(geometry,material);m.position.set(x,y,z);parent.add(m);return m;
 };
 const frame=new T.Group();rider.add(frame);
 const smokePort=new T.Object3D();smokePort.name="Reserve smoke port";
 smokePort.position.set(0,.33,.425);frame.add(smokePort);
 const visor=part(frame,new T.SphereGeometry(1,24,12),lens,0,1.014,-.098);
 visor.scale.set(.15,.086,.103);
 const webbing=new T.MeshStandardMaterial({color:0x43526a,roughness:.96});
 for(const side of [-1,1]){
  const flap=part(frame,new T.SphereGeometry(1,20,12),webbing,side*.066,.47,.38);
  flap.scale.set(.077,.205,.043);flap.rotation.z=-side*.11;
  const strap=part(frame,new T.BoxGeometry(.024,.37,.018),carbon,side*.078,.46,.421);
  strap.rotation.z=side*.25;
 }
 arms.forEach((arm,i)=>{
  part(arm,new T.SphereGeometry(1,12,8),steel,0,.092,.01).scale.set(.106,.127,.108);
  part(arm,new T.CylinderGeometry(.075,.083,.088,14),ceramic,0,.38,0);
  part(legs[i],new T.SphereGeometry(1,12,8),carbon,0,-.401,-.057).scale.set(.093,.119,.097);
 });
}
