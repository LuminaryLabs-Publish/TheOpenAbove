import {nearest,township,excitement} from "./districts.js";
import {mesas,ground} from "./wilderness.js";

// Bake a bank of asynchronous voices and applause once per audio context.
export function cheering(ctx,master){
 const hz=ctx.sampleRate,buffer=ctx.createBuffer(1,4*hz,hz),samples=buffer.getChannelData(0);
 for(let voice=0;voice<64;voice++){
  const start=Math.floor(Math.random()*samples.length),pitch=195+Math.random()*365;
  let phase=0;
  for(let j=0;j<hz;j++){
   const t=j/hz,envelope=Math.sin(Math.PI*t);
   phase+=Math.PI*2*pitch*(1+.4*envelope+.018*Math.sin(t*32))/hz;
   const breath=(Math.random()-.5)*(.44*envelope+3*Math.exp(-45*(t%.23)));
   samples[(start+j)%samples.length]+=.043*(breath+envelope*(Math.sin(phase)+.42*Math.sin(2*phase)));
  }
 }
 const pool=Array.from({length:6},(_,i)=>{
  const source=ctx.createBufferSource(),level=ctx.createGain(),pan=ctx.createStereoPanner?.();
  level.gain.value=0;source.buffer=buffer;source.loop=true;source.playbackRate.value=.91+i*.037;
  source.connect(level);if(pan){level.connect(pan);pan.connect(master)}else level.connect(master);
  source.start(0,i*.61);return {level,pan};
 });
 return (s,p)=>{
  const pair=mesas(s.x,s.z);
  const groups=pair?pair.towns.find(t=>Math.abs(t.z-s.z)<210)?.crowds:Math.abs(s.z-nearest(s.z).z)<210?township(s.z,ground).crowds:null;
  pool.forEach(({level,pan},i)=>{
   const g=groups?.[i];let volume=0;
   if(g){
    const {d,gain}=excitement(s,g,s.trickAge);
    if(gain){
     const blocked=ground((g.x+s.x)/2,(g.z+s.z)/2)>(g.y+2+s.y)/2;
     const side=((g.x-s.x)*Math.cos(s.yaw)+(g.z-s.z)*Math.sin(s.yaw))/Math.max(1,d);
     pan?.pan.setTargetAtTime(side,ctx.currentTime,.03);
     volume=gain*(blocked?.09:.36)*(p.crowd??.8);
    }
   }
   level.gain.setTargetAtTime(volume,ctx.currentTime,volume>level.gain.value?.026:p.crowd===0?.02:.56);
  });
 };
}
