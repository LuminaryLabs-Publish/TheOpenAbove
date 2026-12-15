import {airflow} from "./navigation.js";
// Optional flight accomplishments. They never modify score, lift or momentum.
export function createFlightLog(){
  let record;
  const pending=[];
  function reset(){
    pending.length=0;
    record={tailTime:0,bestTail:0,climb:0,bestClimb:0,peakSpeed:0,nearRidge:0,bestRidge:0,stamps:[]};
  }
  reset();
  function observe(flight,combo,recoveries,dt){
    const f=flight,r=record;
    r.peakSpeed=Math.max(r.peakSpeed,Math.hypot(f.vx,f.vy||0,f.vz));
    r.climb=(!f.mode||f.mode==="glide")&&f.vy>0&&f.wind.y>0? r.climb+f.vy*dt:0;
    r.bestClimb=Math.max(r.bestClimb,r.climb);
    r.nearRidge=(!f.mode||f.mode==="glide")&&f.glide>20&&f.glide<=100?r.nearRidge+dt:0;
    r.bestRidge=Math.max(r.bestRidge,r.nearRidge);
    if(combo>=3)award("Cloud chain");
    if(r.climb>=10)award("Thermal climb");
    if(recoveries>0)award("Slingshot");
    if(r.nearRidge>=5)award("Ridge glide");
    if(f.distance>=5000)award("Cross country");
    const surfing=f.mode==="glide"&&f.wind&&airflow(f.wind,f.yaw).tail>=3&&!f.clearanceCorrection;
    r.tailTime=surfing?r.tailTime+dt:0;
    r.bestTail=Math.max(r.bestTail,r.tailTime);
    if(r.tailTime>=8-1e-8)award("Tailwind");
    return pending.shift()??null;
  }
  function award(name){
    if(!record.stamps.includes(name)){
      record.stamps.push(name);
      pending.push(name);
    }
  }
  return {observe,reset,get count(){return record.stamps.length;},snapshot:()=>({...record,stamps:[...record.stamps]})};
}
