import config from "../../../parasail/gameplay-config.json" with {type:"json"};
import {distanceToCloudSegment} from "../cloud-combo/cloud-zone-kit.js";
const rewards={
 "Front flip":[500,.1],"Backflip":[500,.1],"Barrel roll":[400,.15],
 "Inside loop":[1000,.25],"Outside loop":[1200,.25],"Double loop":[2500,.5],
 Corkscrew:[1500,.25],"Tree threading":[800,.15],"Town flyby":[1000,.2],
 "Inverted flight":[150,.05],"Knife edge":[200,.05],"Terrain skim":[250,.05]
};
export const trickNames=Object.keys(rewards);
export function flybyPoints(d){return d<2?1000:d<5?600:d<10?300:d<20?150:d<=40?50:0}
export function createRun(){
 const state={score:0,multiplier:1,peak:1,maxSpeed:0,combo:0,longest:0,tricks:0,distance:0,
  closest:null,grace:0,event:null,counts:{},points:{},time:0,finished:false};
 const tracked=new Map(),cooldown=new Map(),timers={};
 let prior=null,dive=null,repeats=0,previous="",lastLoop=-10,previousTree=null,serial=0,carry=0;
 function award(name,base,gain,category,steady=false){
  const same=previous===name&&state.grace>0;
  repeats=same?repeats+1:0;previous=name;
  const factor=steady?1:Math.max(.25,1/(1+.35*repeats));
  const points=Math.round(base*state.multiplier*factor);
  state.score+=points;
  state.points[category]=(state.points[category]||0)+points;
  state.counts[name]=(state.counts[name]||0)+1;
  if(rewards[name])state.tricks++;
  state.longest=Math.max(state.longest,++state.combo);
  state.multiplier=Math.min(config.scoring.maxMultiplier,state.multiplier+gain*factor);
  state.peak=Math.max(state.peak,state.multiplier);
  state.grace=config.scoring.comboGraceSeconds;
  state.event={name,points,serial:++serial,time:state.time};
 }
 const trick=(name,steady=false)=>award(name,...rewards[name],"tricks",steady);
 function hold(name,active,dt){
  timers[name]=active?(timers[name]||0)+dt:0;
  if(timers[name]>=1-1e-9){
   if(name==="Canopy skim")award(name,250,.05,"proximity",true);
   else trick(name,true);
   timers[name]-=1;
  }
 }
 function passes(s,env,dtStep){
  const now=state.time;
  for(const [key,t] of cooldown)if(t<now)cooldown.delete(key);
  function mark(key,dist,o){
    if(cooldown.has(key)||dist>40)return;
    const old=tracked.get(key);
    if(!old||dist<old.dist){
      const side=(o.x-s.x)*Math.cos(s.course)+(o.z-s.z)*Math.sin(s.course);
      tracked.set(key,{key,dist,o,side,time:now,x:s.x,z:s.z,speed:s.airspeed,y:s.y});
    }
  }
  let skimming=false;
  if(s.glide<170){
   env.nearby(s.x,s.z,59,o=>{
    if(o.kind==="structure")return;
    const clearance=env.separation(o,s.x,s.y,s.z);
    if(o.kind==="tree"&&!o.fallen&&s.y>o.y+o.h&&clearance<9)skimming=true;
    mark(o.x+":"+o.z,clearance,o);
   });
   const town=env.town(s.z,s.x);
   if(town){
    const d=distanceToCloudSegment(prior,s,town);
    mark(town.id,Math.max(0,d-8),town);
   }
  }
  hold("Canopy skim",skimming&&s.airspeed>35,dtStep);
  for(const [key,p] of tracked){
    if(now-p.time<.09||Math.hypot(s.x-p.x,s.y-p.y,s.z-p.z)<6)continue;
    tracked.delete(key);
    if(p.speed<25||(p.dist<=.44&&p.o.style===undefined)||now-p.time>1)continue;
    cooldown.set(key,now+10);
    if(p.o.style!==undefined){trick("Town flyby");continue}
    state.closest=Math.min(state.closest??Infinity,p.dist);
    const difficulty=p.o.kind==="house"?1.2:p.o.kind==="tree"?1.1:1;
    award("Flyby",flybyPoints(p.dist)*difficulty*Math.min(2,p.speed/65),p.dist<5?.2:.1,"flybys");
    if(p.o.kind==="tree"&&!p.o.fallen&&p.dist<16&&p.y<p.o.y+p.o.h){
      if(previousTree&&now-previousTree.time<.4&&previousTree.side*p.side<0&&
        Math.hypot(previousTree.x-p.x,previousTree.z-p.z)<14){
        trick("Tree threading");previousTree=null;
      }else previousTree=p;
    }
  }
 }
 function tick(s,dt,env){
  if(state.finished)return;
  state.time+=dt;
  if(s.crash||s.grounded){
    state.finished=true;state.landed=!s.crash;
    if(s.crash){state.combo=0;state.multiplier=1;state.grace=0}
    return;
  }
  state.grace=Math.max(0,state.grace-dt);
  if(!state.grace){state.combo=0;state.multiplier=Math.max(1,state.multiplier-config.scoring.decayPerSecond*dt)}
  state.maxSpeed=Math.max(state.maxSpeed,s.airspeed);
  if(!prior)prior={x:s.x,y:s.y,z:s.z};
  const distance=Math.hypot(s.x-prior.x,s.y-prior.y,s.z-prior.z);
  state.distance+=distance;
  if(s.airspeed>55){
    carry+=distance*(s.airspeed>180?1:s.airspeed>100?.5:.2)*state.multiplier;
    const points=Math.floor(carry);carry-=points;
    state.score+=points;state.points.speed=(state.points.speed||0)+points;
  }
  if(s.impact){
    tracked.clear();previousTree=dive=null;lastLoop=-10;
    for(const k in timers)timers[k]=0;
  }else{
    const suit=s.mode==="wingsuit"||s.mode==="fall";
    if(suit&&s.rotation&&rewards[s.rotation]){
      trick(s.rotation);
      if(s.rotation.endsWith("loop")){
        if(state.time-lastLoop<6){trick("Double loop");lastLoop=-10}
        else lastLoop=state.time;
      }else lastLoop=-10;
    }
    const up=Math.cos(s.pitch+(s.flip||0))*Math.cos((s.twist||0)+s.bank);
    hold("Inverted flight",suit&&up<-.87,dt);
    hold("Knife edge",suit&&Math.abs(Math.sin((s.twist||0)+s.bank))>.93,dt);
    hold("Terrain skim",s.airspeed>35&&s.glide<15&&s.glide>=1,dt);
    if(!suit)dive=null;
    else if(!dive&&s.vy< -24)dive={y:s.y,speed:s.airspeed,peak:s.airspeed,bottom:s.y};
    if(dive){
      dive.bottom=Math.min(dive.bottom,s.y);dive.peak=Math.max(dive.peak,s.airspeed);
      if(s.vy> -4){
        const depth=dive.y-dive.bottom,gain=dive.peak-dive.speed;
        if(depth>45&&gain>7&&s.glide>2)award("Dive recovery",depth+gain*5,.1,"dives");
        dive=null;
      }
    }
    if(env)passes(s,env,dt);
  }
  prior.x=s.x;prior.y=s.y;prior.z=s.z;
 }
 return {state,tick,snapshot:()=>({...state,counts:{...state.counts},points:{...state.points},event:state.event&&{...state.event}})};
}
export function records(storage,run){
 const key="open-above.freestyle.v1";
 let saved={};
 try{const raw=JSON.parse(storage?.getItem(key));if(raw?.version===1)saved=raw}catch{}
 const result={version:1};
 for(const k of ["score","peak","maxSpeed","distance","tricks","longest","closest"]){
  const a=Number.isFinite(saved[k])&&saved[k]>=0?saved[k]:null;
  result[k]=k==="closest"?Math.min(a??Infinity,run?.closest??Infinity):Math.max(a||0,run?.[k]||0);
 }
 if(!Number.isFinite(result.closest))result.closest=null;
 if(run?.finished)try{storage?.setItem(key,JSON.stringify(result))}catch{}
 return result;
}
