// Name, height interval, crown width, live crown base, bark and leaf pigments.
export const families=[
 ["Redwood",65,115,.095,.55,0x88482e,0x255b49],
 ["Douglas fir",40,80,.123,.26,0x6c5142,0x406b4a],
 ["Alpine spruce",20,45,.15,.21,0x72604b,0x36655a],
 ["Ancient cedar",35,65,.18,.39,0x775340,0x367450],
 ["Mountain pine",18,40,.18,.34,0x995d40,0x557744],
 ["Silver birch",15,32,.19,.42,0xc2c3ad,0xb6b946],
 ["Tropical emergent",45,85,.19,.68,0x635643,0x398242],
 ["Giant kapok",55,90,.21,.7,0x766044,0x397449],
 ["Coastal palm",18,35,.21,.84,0x966644,0x72a339],
 ["Ancient oak",20,42,.32,.43,0x735448,0x749049]
];
const byRegion=[2,2,0,4,8,4,1,8,6,5,9,2,4,5,7,2,8,4,3,1];
export function tree(id,x,y,z,age,seed,slope,launchClearance=false,referenceRoute=false){
  const family=referenceRoute&&!launchClearance&&id===0&&y<1900&&seed>.76?4:id===2&&seed<.38?1:byRegion[id];
  const [name,lo,hi,radius,,bark,color]=families[family];
  // Leave the authored summit/flyby course alone. Stand variation comes from
  // the same seed that drives contact and scoring, never a render-only size.
  const park=launchClearance||(Math.abs(x)<190&&z<160&&z>-7200);
  const stand=.5+.5*Math.sin(x*.0065+z*.008+Math.sin(z*.0017)*1.7);
  const maturity=park?1:.92+.20*stand+.10*seed+(age>.84&&stand>.72?.12:0);
  const stage=referenceRoute&&!park?(age<.21?.39+age*2.6:age>.79&&stand>.59?1.39:1):1;
  const h=(lo+(hi-lo)*age)*maturity*stage,w=Math.min(park?16:20,h*radius*(park||family===8?1:.94+.17*seed));
  const fallen=slope<.15&&seed<.017&&h<43;
  return {kind:"tree",name,id,x,y,z,family,h:fallen?1.4:h,w:fallen?7:w,
    fallen,referenceRoute:!!referenceRoute,seed:Math.floor(seed*997),yaw:Math.PI*2*(seed+age*.371)% (2*Math.PI),bark,color};
}
export function treeRadius(o,h){
  const t=h/o.h,base=families[o.family][4];
  if(t<base)return o.w*(.17-.08*t);
  return o.w*(o.family<=4?1-.88*(t-base)/(1-base):1);
}
