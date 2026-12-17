import {terrace} from "./districts.js";
import {deflect} from "./current.js";
import {prepareHeightfield} from "nexusengine/domains/physics/surfaces";
import {windAt,riverX} from "./parasail-flight-sim.js";
import {pair,width,length,shapePlateau} from "./plateaus.js";
const {sin,cos,abs,floor}=Math;
export const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
const smooth=n=>clamp(n)**2*(3-2*clamp(n));
// Geography: relief, mean sea offset, snow line, vegetation, base tint, thermal gain
export const regions=[
 ["Alpine",2800,340,2130,.65,0x52734b,1],
 ["Glacier",3450,530,900,.05,0x8eaec1,.7],
 ["Evergreen",1400,230,2240,1,0x265739,1],
 ["Red rock",1600,95,4100,0,0xbb5833,1.3],
 ["Tropical islands",1320,-530,5200,.75,0x4d943c,1.4],
 ["Volcanic",2330,-230,3400,.07,0x493936,2],
 ["Fjords",2400,-430,1800,.4,0x447766,1],
 ["Dunes",410,35,4900,0,0xdca654,1.45],
 ["Rainforest",1140,55,4600,1,0x23552d,1.35],
 ["Tundra",460,24,205,.01,0xb0b4aa,.55],
 ["Mediterranean",1050,-160,2400,.36,0x908d50,1.2],
 ["High Himalaya",5400,930,3200,.04,0x857664,.8],
 ["Monuments",1880,130,4000,.015,0xbe693f,1.55],
 ["Highlands",1170,58,1280,.52,0x819445,.89],
 ["Cloud forest",2100,75,3500,.96,0x497c62,1.3],
 ["Ice canyon",1350,115,380,0,0xb8d6ed,.6],
 ["Archipelago",1020,-580,4500,.55,0x528953,1.3],
 ["Badlands",1100,99,3500,.05,0xa26542,1.5],
 ["Mountain villages",1550,190,1520,.53,0x7a883f,1],
 ["Storm peaks",3100,50,1850,.32,0x545e58,1.9]
];
export function district(x,z){
 const t=(-z+.43*x+1800*sin(x/6200))/32000+.5,i=floor(t);
 const a=(i%20+20)%20;
 return [a,(a+1)%20,smooth((t-i-.84)/.16)];
}
function relief(i,r,x,z){
 const [,amp,base]=regions[i];
 if([3,12,15,17].includes(i))r=.17*r+.83*smooth((r-.39)*5);
 if(i===6||i===16)r*=.68+.32*cos(x/640+sin(z/1850));
 if(i===4)r=clamp(r+.18*cos(x/415)*sin(z/715));
 if(i===11||i===19)r=Math.pow(r,1.42);
 if(i===13||i===18)r=.8*r+.11*(1+sin(z/670+x/820));
 if(i===7)r=.5+.33*sin(z/93+2*sin(x/367))+.15*cos(x/260);
 if(i===5)r-=.5*smooth((r-.76)*6);
 return base+amp*r;
}
// Staggered spurs descend from the summit. Each has a steep inner face,
// a long outer ridge and a saddle before the next spur on that side.
// [cross-valley centre, downhill distance, crest altitude, width, length, skew]
const spurs=[
 [-244,385,3860,310,365,-.38],[278,525,4010,330,414,.28],
 [-125,810,3520,244,320,.21],[395,1000,3710,308,405,-.46],
 [60,1250,3190,210,285,.33],[-366,1320,3620,330,450,-.24],
 [-92,1660,3030,270,350,-.44],[425,1750,3370,290,400,.46],
 [138,2030,2860,242,320,.15],[-305,2230,3090,295,438,.55],
 [-50,2510,2610,265,342,-.36],[450,2620,2940,310,430,-.32],
 [211,2880,2260,245,295,.32],[-385,3050,2570,400,460,.28],
 [-42,3320,1980,230,420,.35],[342,3630,2010,270,510,-.34]
];
// Restrict each sample to the few crests overlapping this downhill band.
const bands=Array.from({length:33},(_,i)=>spurs.filter(([,z,,,len])=>z+len>=i*128&&z-len<128*(i+1)));
const alpine=regions.map((r,i)=>[0,1,6,11,15,19].includes(i)?r[1]:0);
function headwall(x,z,base){
 const down=-z;
 if(down<0||down>4200||abs(x)>1100)return base;
 const flute=sin(z/37+x/73)+.42*sin(x/19-z/23);
 let top=base;
 for(const [cx,cz,peak,width,length,skew] of bands[floor(down/128)]){
  const along=(down-cz)/length;
  if(abs(along)>=1)continue;
  const cross=(x-cx-skew*along*length+12*flute)/width;
  if(abs(cross)>=1)continue;
  const flank=abs(cross)+.24*abs(along);
  const end=abs(along)+.28*abs(cross);
  const r=Math.max(flank,end);
  if(r>=1)continue;
  const crest=peak-620*flank-410*end+44*flute+24*sin(z/18+x/33);
  top=Math.max(top,base+Math.max(0,crest-base)*(1-smooth((r-.36)/.64)));
 }
 return base+(top-base)*smooth((down-180)/155);
}
// Tiles, slope samples, light probes and collision cells share the 8 m lattice.
// Keep exact coordinate tags so eviction cannot change the sampled height.
const lattice=new Float64Array(32768*3).fill(NaN);
export function mesas(x,z){
 const i=Math.round(x/width);
 return i?pair(i,Math.round((z+5400)/length),rawHeight,ground):null;
}
function calculate(x,z){
 const h=rawHeight(x,z),p=mesas(x,z);
 return Math.fround(p?shapePlateau(x,z,h,p):terrace(x,z,h,rawHeight));
}
export function height(x,z){
 if(!Number.isInteger(x/8)||!Number.isInteger(z/8))return calculate(x,z);
 const i=((Math.imul(x/8,73856093)^Math.imul(z/8,19349663))&32767)*3;
 if(lattice[i]===x&&lattice[i+1]===z)return lattice[i+2];
 lattice[i]=x;lattice[i+1]=z;
 return lattice[i+2]=calculate(x,z);
}
function rawHeight(x,z){
 const [a,b,f]=district(x,z);
 const channel=x+540*sin(z/1840)+170*sin(z/611);
 const ridges=.5+.26*cos(channel/850+sin(z/1350))+.24*sin(z/1270+x/1550);
 const noise=sin(x/186+sin(z/272))*cos(z/249)*.055+.022*sin(x/67)*cos(z/113)+.006*cos((x+z)/34);
 const r=clamp(ridges+noise)*(.16+.84*smooth(abs(channel)/1640));
 // Fold the high ranges along intersecting rock strata. Leave lowland biomes flat.
 const mass=alpine[a]*(1-f)+alpine[b]*f;
 let crags=0;
 if(mass&&r>.19){
  const fold=abs(sin(x/315+z/503+.45*sin(z/220)));
  const cut=abs(sin(z/264-x/416+.24*cos(x/113)));
  crags=mass*smooth((r-.19)/.49)*(.35-.29*fold-.21*cut+.04*abs(sin(x/58+z/92)));
 }
 const h=crags+relief(a,r,x,z)*(1-f)+relief(b,r,x,z)*f+4*sin(x/14)*cos(z/17);
 // North-facing shelf and steep headwall above the glacial valley.
 const d=Math.hypot(x,z);
 const shelf=3640-.095*abs(x)-.035*z+.12*sin(x*.5)*cos(z*.36);
 const fall=Math.max(0,-z-32);
 // Glass River cuts into the eastern side of the starting valley.
 const bank=smooth((abs(x-riverX(z))-90)/365);
 const reach=smooth((-z-1100)/1400)*smooth((z+14500)/1700);
 const valley=h+(-35-h)*reach*(1-bank);
 return Math.fround(headwall(x,z,valley+(shelf-valley)*(1-smooth((d-48)/2000))*(1-smooth(Math.abs(x)/730))*Math.exp(-fall/310)));
}
export function air(x,y,z,t){
 const w=windAt(x,y,z,t,height),[a,b,f]=district(x,z);
 const gain=regions[a][6]*(1-f)+regions[b][6]*f;
 w.y+=w.lift*(gain-1)+gain*w.gust*.82;
 return deflect(w,x,y,z,t,height);
}
// The nearest terrain tiles and Nexus contact cells use the same vertices.
const cache=new Map();
export function ground(x,z){
 const u=floor(x/8)*8,v=floor(z/8)*8,k=u+":"+v;
 let query=cache.get(k);
 if(!query){
  query=prepareHeightfield({id:"wild",type:"heightfield",columns:2,rows:2,cellSize:[8,8],
   samples:[height(u,v),height(u+8,v),height(u,v+8),height(u+8,v+8)]});
  if(cache.size>=512)cache.delete(cache.keys().next().value);
  cache.set(k,query);
 }
 return Math.max(0,query(x-u,z-v).height);
}
