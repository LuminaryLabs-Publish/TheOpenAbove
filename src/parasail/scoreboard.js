import {records} from "../domains/parasailing/freestyle/run.js";
const $=id=>document.getElementById(id);
const formatter=new Intl.NumberFormat("en-US");
const number=n=>formatter.format(Math.round(n));
const speed=v=>number(v*3.6)+" km/h";
const close=v=>v===null?"—":v.toFixed(1)+" m";
export function scoreboard(){
 let storage;
 try{storage=window.localStorage}catch{}
 let best=records(storage),last=null;
 function label(id,value){if($(id).textContent!==value)$(id).textContent=value}
 function render(r,visible){
  $("performanceBar").hidden=!visible;
  if(!visible)return;
  label("velocity",speed(r.speed));
  label("personal","BEST "+number(best.score));
  label("total",number(r.score));
  label("chain","×"+r.multiplier.toFixed(2));
  label("remaining",r.grace?r.combo+" CHAIN · "+r.grace.toFixed(1)+"s":"READY");
  const p=r.points;
  label("details","Speed "+number(p.speed||0)+" · Dives "+number(p.dives||0)+" · Flybys "+number(p.flybys||0));
  const e=r.event;
  if(e!==last){
   last=e;label("bonus",e?"+"+number(e.points)+"  "+e.name:"");
   if(e&&!document.body.classList.contains("reduced"))$("bonus").animate([{transform:"translateY(7px)"},{transform:"none"}],240);
  }
  $("bonus").hidden=!e||r.time-e.time>1.6;
 }
 function finish(r){
  if(r.landed)best=records(storage,r);
  $("outcome").textContent=r.landed?"Landed":"Impact";
  $("walk").hidden=!r.landed;
  const groups=[["Speed","speed"],["Dives","dives"],["Flybys","flybys"],["Skims","proximity"],["Tricks","tricks"]]
   .map(([name,key])=>[name,r.points?.[key]??0]).filter(([,points])=>points>0);
  $("runSummary").textContent=[r.landed?"Run banked":"Land to bank a run",...groups.map(([name,points])=>name+" "+number(points))].join(" · ");
  $("results").replaceChildren();
  const rows=[["Run","Result","Best"],["Score","score",number],["Top speed","maxSpeed",speed],
   ["Multiplier","peak",v=>"×"+v.toFixed(2)],["Longest chain","longest",number],["Tricks","tricks",number],
   ["Closest pass","closest",close],["Distance","distance",v=>number(v)+" m"]];
  for(const [name,key,fmt] of rows){
   const row=$("results").insertRow();
   for(const cell of typeof fmt==="string"?[name,key,fmt]:[name,fmt(r[key]),fmt(best[key])])row.insertCell().textContent=cell;
  }
 }
 return {finish,render,get best(){return {...best}}};
}
