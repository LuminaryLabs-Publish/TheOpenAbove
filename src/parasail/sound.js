import {cheering} from "./cheering.js";
// One graph per game, all loops silent until a deliberate gesture.
export function flightSound(){
  let crowd,ctx,master,filter,pan,variometer,available=true,closed=false;
  const channels={};
  function init(){
    if(ctx||closed||!available)return;
    try{
      ctx=new AudioContext();
      master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination);
      crowd=cheering(ctx,master);
      const noise=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate);
      const data=noise.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
      for(const [key,freq] of [["wind",620],["fabric",2600],["harness",188],["vario",730],["music",196]]){
        const g=ctx.createGain();g.gain.value=0;channels[key]=g;
        if(key==="wind"&&ctx.createStereoPanner){
          pan=ctx.createStereoPanner();g.connect(pan);pan.connect(master);
        }else g.connect(master);
        if(key==="vario"||key==="music"){
          for(const ratio of key==="music"?[1,1.5,2.5]:[1]){
            const osc=ctx.createOscillator();osc.frequency.value=freq*ratio;osc.connect(g);osc.start();
            if(key==="vario")variometer=osc;
          }
        }else{
          const band=ctx.createBiquadFilter();band.type="bandpass";band.frequency.value=freq;band.Q.value=key==="harness"?17:1;
          const player=ctx.createBufferSource();player.buffer=noise;player.loop=true;
          player.connect(band);band.connect(g);player.start();
          if(key==="wind")filter=band;
        }
      }
    }catch{available=false}
  }
  function set(value,gain,t=.07){gain.setTargetAtTime(value,ctx.currentTime,t)}
  function active(on,prefs){
    if(on&&!prefs.mute)init();
    if(!ctx||closed||!available)return;
    if(!on||prefs.mute){
      master.gain.value=0;ctx.suspend().catch(()=>{});
    }else{
      ctx.resume().catch(()=>{});set(.68,master.gain);
    }
  }
  function update(f,p){
    if(!ctx||ctx.state!=="running"||!available||p.mute)return;
    crowd(f,p);
    const w=f.wind??{x:0,y:0,z:0};
    const speed=Math.min(1,Math.hypot(f.vx-w.x,f.vy-w.y,f.vz-w.z)/100);
    // Sound comes from the upwind side of the pilot.
    if(pan)set(-.65*Math.tanh((w.x*Math.cos(f.yaw)+w.z*Math.sin(f.yaw))/9),pan.pan,.18);
    const brakes=f.leftBrake+f.rightBrake;
    const burst=f.diveRelease?.strength??0;
    const rush=(f.near||0)+.65*(f.flow||0)+.34*Math.abs(f.lean||0);
    const attack=burst>.15?.034:.075;
    set(300+speed*750+rush*640+burst*820+Math.max(0,f.vy)*19,filter.frequency,attack);
    set(p.wind*(.17+speed*.41+rush*.2+Math.min(.16,Math.abs(f.vy)*.02)+burst*.19),channels.wind.gain,attack);
    set(p.fabric*(f.suit&&f.inflation===0?.65:f.inflation)*(.016+.1*(1-f.pressure)+.14*Math.min(1,f.recoveryLift)),channels.fabric.gain);
    set(p.harness*(.07+.57*brakes),channels.harness.gain);
    set(570+Math.max(0,f.vy)*65,variometer.frequency);
    set(p.vario*(f.vy>.4&&f.elapsed%.75<.14?.065:0),channels.vario.gain,.016);
    set(p.music*(.015+.009*Math.sin(.36*f.elapsed)),channels.music.gain);
  }
  function impact(){
    if(ctx?.state==="running"&&filter){
      set(105,filter.frequency,.035);set(0,master.gain,.15);
    }
  }
  return {active,update,impact,get state(){return available?ctx?.state??"idle":"unavailable"},dispose(){closed=true;ctx?.close()}};
}
