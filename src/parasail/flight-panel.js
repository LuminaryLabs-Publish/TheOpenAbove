import kit from "./flight-kit.json" with {type:"json"};
import {airflow,coach} from "./navigation.js";
import {drawMap,illustrate,nameOf} from "./journal.js";
import {windAt} from "./parasail-flight-sim.js";
const $=id=>document.getElementById(id);
export const timer=t=>[Math.floor(t/60),Math.floor(t%60)].map(n=>String(n).padStart(2,"0")).join(":");
export const gainLabel=(applied,total)=>"+"+Number(applied.toFixed(2))+" m/s"+(total>=80?" · cap":"");

export function flightPanel({zones,trail,expedition,destinationChanged,preferencesChanged,read}){
  const query=Number(new URLSearchParams(location.search).get("kit"));
  const seed=Number.isSafeInteger(query)?Math.abs(query):0;
  const wings=kit.wings.filter((_,i)=>i%5===0).map(w=>w.name.slice(0,-1));
  const pilots=kit.pilots.map(p=>p.name);
  const trims=["Amber","Coral","Gold","Lagoon","Lemon"];
  const prefs={wing:wings[Math.floor(seed/5)%6],pilot:pilots[Math.floor(seed/5)%8],trim:trims[seed%5],mute:false,wind:.48,fabric:.42,harness:.35,vario:.27,music:0,
    reduced:matchMedia("(prefers-reduced-motion: reduce)").matches,low:false,contrast:false,
    size:1,opacity:.8,key:46,look:true,weather:"Dawn",hud:true,touch:false,tips:true};
  const target=$("destination"),panel=$("log");
  function options(){
    const rows=[
      ["wing","Canopy",wings],["pilot","Pilot kit",pilots],["trim","Trim",trims],
      ["mute","Mute all audio"],["wind","Wind",0,1,.05],["fabric","Canopy",0,1,.05],
      ["harness","Harness & jet",0,1,.05],["vario","Climb tone",0,1,.05],["music","Music",0,1,.05],
      ["size","Instrument size",.9,1.3,.1],["opacity","Panel opacity",.7,1,.05],
      ["key","Touch size",44,58,2],["touch","Always show touch controls"],
      ["contrast","High contrast"],["reduced","Reduce motion"],["low","Reduce effects"],
      ["tips","Show flying tips"],["hud","Show instruments"],["look","Look into turns"],["weather","Light & mist",["Dawn","Midday","Mist"]]
    ];
    for(const [key,label,min,max,step] of rows){
      const row=document.createElement("label");row.textContent=label;
      const input=document.createElement(Array.isArray(min)?"select":"input");input.id="option-"+key;
      if(Array.isArray(min)){
        for(const mode of min)input.add(new Option(mode,mode));
        input.value=prefs[key];
      }else if(min!==undefined)Object.assign(input,{type:"range",min,max,step,value:prefs[key]});
      else Object.assign(input,{type:"checkbox",checked:prefs[key]});
      input.oninput=()=>{
        prefs[key]=input.type==="checkbox"?input.checked:input.type==="range"?+input.value:input.value;
        apply();
      };
      row.append(input);$("options").append(row);
    }
  }
  function apply(){
    const html=document.documentElement;
    html.style.setProperty("--size",prefs.size);
    html.style.setProperty("--alpha",prefs.opacity);
    html.style.setProperty("--key",prefs.key+"px");
    html.classList.toggle("still",prefs.reduced);
    html.classList.toggle("contrast",prefs.contrast);
    html.classList.toggle("hands",prefs.touch);
    html.classList.toggle("clean",!prefs.hud);
    $("soundButton").textContent=prefs.mute?"×♪":"♪";
    $("soundButton").setAttribute("aria-label",prefs.mute?"Enable audio":"Mute audio");
    $("option-mute").checked=prefs.mute;
    preferencesChanged();
  }
  options();
  $("soundButton").onclick=()=>{prefs.mute=!prefs.mute;apply();$("game").focus()};
  function choices(){
    const {flight,guidance}=read(),plan=expedition.snapshot();
    const remaining=zones.filter(z=>!plan.visited.includes(z.id));
    target.replaceChildren(new Option("Off · Free flight","off"),new Option("Nearest unvisited","near"));
    for(const zone of remaining)target.add(new Option(nameOf(zone),zone.id));
    target.value=guidance;
    target.disabled=!remaining.length;
    const zone=remaining.find(z=>z.id===guidance);
    const length=z=>Math.hypot(z.x-flight.x,z.y-flight.y,z.z-flight.z);
    const next=zone??(guidance==="near"?remaining.sort((a,b)=>length(a)-length(b))[0]:null);
    if(next){
      const dy=Math.round(next.y-flight.y),w=windAt(next.x,next.y,next.z,flight.elapsed);
      $("routeDetail").textContent=nameOf(next)+" · "+(length(next)/1000).toFixed(2)+" km · "+Math.abs(dy)+" m "+(dy<0?"below":"above")+" · Wind "+w.speed.toFixed(1)+" m/s · "+(w.y>0?"Rise ":"Sink ")+Math.abs(w.y).toFixed(1)+" m/s";
    }else $("routeDetail").textContent=remaining.length?"Fly by landmarks. Guidance is optional.":"All clouds visited. See your journal or keep flying.";
    $("nearby").disabled=remaining.length<3-plan.hits;
    $("nearby").onclick=()=>{
      for(const id of plan.selected)expedition.toggle(id);
      const best=remaining.sort((a,b)=>length(a)-length(b)).slice(0,3-plan.hits);
      for(const zone of best)expedition.toggle(zone.id);
      if(best.length)destinationChanged(best[0].id);
      choices();
    };
    $("trip").textContent=plan.selected.length+"/3 chosen · "+plan.hits+" reached · "+plan.completed.length+" complete"+(plan.completed.length&&remaining.length>=3?" · Choose another three or fly free":"");
    $("plan").replaceChildren(...zones.map(z=>{
      const choice=document.createElement("button"),selected=plan.selected.includes(z.id),visited=plan.visited.includes(z.id);
      choice.textContent=(visited?"✓ ":selected?"◆ ":"")+nameOf(z);
      choice.dataset.zone=z.id;
      choice.setAttribute("aria-pressed",String(selected));
      choice.classList.toggle("guided",z.id===next?.id);
      choice.disabled=visited||(!selected&&plan.selected.length>=3);
      choice.onclick=()=>{
        expedition.toggle(z.id);choices();
        document.querySelector('[data-zone="'+z.id+'"]').focus({preventScroll:true});
      };
      return choice;
    }));
    drawMap($("map"),trail,flight,zones,plan,next,id=>{
      destinationChanged(id);
      choices();
    });
  }
  target.onchange=()=>{destinationChanged(target.value);choices()};
  function open(page){
    const {flight,started,book,score,audio}=read();
    $("instruments").hidden=true;
    $("menu").hidden=true;
    $("home").hidden=$("retryButton").hidden=!started;
    $("resume").textContent=started?"RESUME FLIGHT":"Back to title";
    $("panelTitle").textContent=started?"Flight log":"Before takeoff";
    $("logData").textContent=started?timer(flight.elapsed)+" · "+(flight.distance/1000).toFixed(2)+" km · "+score.toLocaleString()+" pts":"";
    for(const btn of document.querySelectorAll("[data-page]")){
      const p=btn.dataset.page;
      btn.hidden=!started&&["route","book"].includes(p);
      $(p).hidden=p!==page;
      btn.setAttribute("aria-pressed",String(p===page));
    }
    if(page==="route")choices();
    if(page==="settings")$("audioState").textContent=audio==="unavailable"?"Sound unavailable in this browser. All cues remain visible.":"Audio starts on takeoff. The climb tone sounds in rising flight.";
    if(page==="book"){
      const plan=expedition.snapshot();
      const pilot=read().flight;
      $("skills").textContent=[["precision","Drop 35 m and finish opening 35–150 m above ground"],["ridge","Glide 4 s at 35–105 m clearance"],["jetClimb","Climb 25 m on one burn"]].map(([id,label])=>(pilot[id]?"✓ ":"○ ")+label).join("\n");
      $("summary").textContent=plan.visited.length===13?"All clouds visited · Flight debrief":"This flight";
      $("records").textContent=plan.visited.length+"/13 clouds · "+plan.corridors.length+"/9 corridors · "+plan.completed.length+" expeditions · "+plan.bonus.toLocaleString()+" bonus points";
      $("ledger").textContent="Peak "+Math.round(book.peakSpeed*3.6)+" km/h · Best pass "+Math.round(flight.bestRun)+" m · Proximity "+Math.floor(flight.skimScore)+" pts · Best climb "+book.bestClimb.toFixed(1)+" m · Low flight "+book.bestRidge.toFixed(1)+" s · Speed reserve "+flight.chainVelocity.toFixed(2)+" / 80 m/s · Guard correction "+flight.protectedRise.toFixed(1)+" m";
      $("achieved").textContent=book.stamps.join(" · ")||"No stamps yet";
      illustrate(book,trail.found);
    }
    if(!panel.open)panel.showModal();
    document.querySelector('[data-page="'+page+'"]').focus({preventScroll:true});
    $("scroll").scrollTop=0;
  }
  for(const btn of document.querySelectorAll("[data-page]"))btn.onclick=()=>open(btn.dataset.page);
  const mobile=matchMedia("(max-width:760px),(pointer:coarse)");
  function update(f){
    const wind=f.wind??windAt(f.x,f.y,f.z,f.elapsed);
    const {angle,speed,heading}=airflow(wind,f.yaw);
    $("drift").style.transform="rotate("+angle+"rad)";
    $("windSpeed").textContent=speed.toFixed(1)+" m/s · "+String(heading).padStart(3,"0")+"°";
    $("wind").title="Wind drift and speed · Pilot heading · Lift ahead in m/s";
    const tip=prefs.tips?coach(f,prefs.touch||mobile.matches):"";
    if($("coach").textContent!==tip)$("coach").textContent=tip;
    $("coach").hidden=!tip;
  }
  function equipment(){
    const trim=trims.indexOf(prefs.trim);
    return {wing:wings.indexOf(prefs.wing)*5+trim,pilot:pilots.indexOf(prefs.pilot)*5+trim};
  }
  return {prefs,open,update,equipment,close(){panel.close()}};
}

// A ridge warning temporarily owns the same footprint as all lesser messages.
export function noticeQueue(){
  let current=null;
  const pending=[];
  function add(text,tier=1,ttl=2.5){
    if(current?.text===text||pending.some(n=>n.text===text))return;
    const next={text,tier,ttl};
    if(current&&tier>current.tier){pending.unshift(current);current=null}
    pending.push(next);pending.sort((a,b)=>b.tier-a.tier);
    if(pending.length>7)pending.pop();
  }
  function update(dt,warning){
    if(!warning){
      if(current)current.ttl-=dt;
      if(!current||current.ttl<=0)current=pending.shift()??null;
    }
    const el=$("toast"),text=warning||current?.text||"";
    if(el.textContent!==text)el.textContent=text;
    el.hidden=!text;el.dataset.tier=warning?3:current?.tier??0;
  }
  function dismissPrompt(prefix="Hold "){
    if(current?.text.startsWith(prefix))current=null;
    for(let i=pending.length-1;i>=0;i--)if(pending[i].text.startsWith(prefix))pending.splice(i,1);
  }
  return {add,update,dismissPrompt,reset(){current=null;pending.length=0;update(0,"")},state:()=>({text:$("toast").textContent,waiting:pending.map(e=>e.text)})};
}
