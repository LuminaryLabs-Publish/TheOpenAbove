import {terrainHeight,riverX} from "./parasail-flight-sim.js";
import {landmarks} from "./valley.js";
export const names=["First Light","Larch Bend","Sun Veil","Signal Hill","High Saddle","Chimney","Icefall","Glass Pool","West Spur","Blue Tarn","Snow Line","Last Pine","North Star"];
export const nameOf=zone=>zone.id.slice(-2)+" · "+names[Number(zone.id.slice(-2))-1];
const badges=[
  ["Cloud chain","Skim three clouds","M20 49Q13 35 30 35Q39 15 50 34Q68 33 60 49ZM23 56h33M33 63h15"],
  ["Thermal climb","Gain 10 m in one climb","M22 55Q60 73 61 50T23 37Q8 37 26 44T57 34M40 55V17M32 26l8-9 8 9"],
  ["Slingshot","Recover a deep dive","M18 28Q44 95 58 23M46 32l12-11 4 16M22 21l4 10M15 38l5 9"],
  ["Ridge glide","5 s at 20–100 m clearance","M12 56 31 30l7 10 12-21 18 37ZM25 39l8 2 3-4M42 34l8-2 7 4M20 63h40"],
  ["Tailwind","Glide 8 s with ≥3 m/s of tailwind","M19 31h26a7 7 0 1 0-7-7M15 40h41a6 6 0 1 0-6-6M23 49h19a6 6 0 1 1-6 6"],
  ["Cross country","Fly 5 km","M40 12v8M12 40h8M60 40h8M40 60v8M26 54l8-20 20-8-8 20ZM34 34l12 12"]
];
export function illustrate(book,found){
  const el=document.getElementById("stamps");
  document.getElementById("stampCount").textContent="Stamps · "+book.stamps.length+"/"+badges.length;
  el.innerHTML=badges.map(([title,hint,path])=>{
    const won=book.stamps.includes(title);
    return '<article class="'+(won?'won':'')+'"><svg aria-hidden="true" viewBox="0 0 80 80" stroke="currentColor" stroke-width="2.4" fill="none"><circle cx="40" cy="40" r="37"/><circle cx="40" cy="40" r="33" stroke-width="1" stroke-dasharray="2 3"/><path d="'+path+'" stroke-linejoin="round" stroke-linecap="round"/></svg><b>'+(won?'✓ ':'')+title+'</b><small>' +hint+(title==='Tailwind'?' · Best '+book.bestTail.toFixed(1)+' s':'')+'</small></article>';
  }).join("");
  document.getElementById("discoveries").innerHTML=landmarks.map(l=>'<div><b>'+(found.has(l.name)?'✓ ':'')+l.name+'</b><span>'+l.hint+'</span></div>').join("");
}

// Full trail at 25 m intervals. Compact long flights by decimating old samples.
export function trailBook(){
  let points=[],step=25;
  const found=new Set();
  return {found,reset(){points=[];step=25;found.clear()},
    add(f){
      const prev=points.at(-1);
      if(!prev||Math.hypot(prev.x-f.x,prev.z-f.z)>=step)points.push({x:f.x,z:f.z});
      if(points.length>=4096){points=points.filter((_,i)=>i%2===0);step*=2}
      for(const l of landmarks)if(!found.has(l.name)&&Math.hypot(l.x-f.x,l.z-f.z)<220){
        found.add(l.name);return l.name;
      }
    },
    get points(){return points}
  };
}
let contourKey="",contours;
export function drawMap(canvas,trail,f,zones,plan,target,navigate){
  const c=canvas.getContext("2d"),W=620,H=720;
  const pts=[...trail.points,f];
  const left=Math.min(-2000,...pts.map(p=>p.x)),right=Math.max(2000,...pts.map(p=>p.x));
  const top=Math.min(-4400,...pts.map(p=>p.z)),bottom=Math.max(440,...pts.map(p=>p.z));
  const scale=Math.min((W-56)/(right-left),(H-64)/(bottom-top));
  const cx=(left+right)/2,cz=(top+bottom)/2;
  const X=x=>W/2+(x-cx)*scale,Y=z=>H/2+(z-cz)*scale;
  canvas.onclick=event=>{
    // Account for object-fit:contain on narrow and landscape maps.
    const rect=canvas.getBoundingClientRect(),ratio=Math.min(rect.width/W,rect.height/H);
    const x=(event.clientX-rect.left-rect.width/2)/ratio+W/2;
    const y=(event.clientY-rect.top-rect.height/2)/ratio+H/2;
    let best=Math.max(18,14/ratio),id;
    for(const z of zones){
      const d=Math.hypot(X(z.x)-x,Y(z.z)-y);
      if(d<best){best=d;id=z.id}
    }
    if(id&&!plan.visited.includes(id))navigate?.(id);
  };
  const key=[cx,cz,scale].join(",");
  if(contourKey!==key){
  const contour=document.createElement("canvas");
  contour.width=W;contour.height=H;
  const c=contour.getContext("2d",{willReadFrequently:true});
  const values=[];
  const image=c.createImageData(W,H);
  const rgba=new Uint8ClampedArray(image.data.buffer);
  for(let y=0;y<H;y+=4){
    let prev;
    for(let x=0;x<W;x+=4){
      const alt=terrainHeight(cx+(x-W/2)/scale,cz+(y-H/2)/scale);
      const line=Math.floor(alt/115);
      const l=22+Math.min(38,alt*.025);
      const border=prev!==line||values[x]!==line;
      for(let j=0;j<4;j++)for(let i=0;i<4;i++){
        const k=4*((y+j)*W+x+i);
        rgba[k]=border?84:l*1.74;
        rgba[k+1]=border?117:l*2.96;
        rgba[k+2]=border?129:l*3.36;
        rgba[k+3]=255;
      }
      prev=line;values[x]=line;
    }
  }
  c.putImageData(image,0,0);
  c.beginPath();
  for(let i=0;i<=H;i+=2)c.lineTo(X(riverX(cz+(i-H/2)/scale)),i);
  c.strokeStyle="#73e3f1";c.lineWidth=5;c.stroke();
  contours=contour;contourKey=key;
  }
  c.drawImage(contours,0,0);
  c.strokeStyle="#ffffff";c.lineWidth=3;c.beginPath();
  for(const p of pts)c.lineTo(X(p.x),Y(p.z));c.stroke();
  c.font="bold 19px system-ui";c.textBaseline="middle";c.lineWidth=5;
  for(const loc of landmarks){
    const x=X(loc.x),y=Y(loc.z);
    c.fillStyle="#ffce8e";c.fillRect(x-5,y-5,10,10);
    c.textAlign=x<W/2?"right":"left";
    const labelX=x+(x<W/2?-11:11);
    c.strokeStyle="#0b2739";c.strokeText(loc.name,labelX,y);c.fillStyle="#ffedd4";c.fillText(loc.name,labelX,y);
  }
  c.textAlign="center";
  for(const z of zones){
    const visited=plan.visited.includes(z.id),chosen=plan.selected.includes(z.id);
    const x=X(z.x),y=Y(z.z);
    c.beginPath();c.arc(x,y,16,0,Math.PI*2);
    c.fillStyle=chosen?"#ffe0ac":visited?"#35616c":"#0a2637";c.fill();
    c.lineWidth=target?.id===z.id?5:1.5;
    c.strokeStyle=target?.id===z.id?"#ff8233":"#cbecf0";c.stroke();
    c.fillStyle=chosen?"#152d3e":"white";c.fillText(z.id.slice(-2),x,y);
    if(visited)c.fillText("✓",x+28,y);
  }
  c.save();c.translate(X(f.x),Y(f.z));c.rotate(f.yaw);
  c.beginPath();c.moveTo(0,-20);c.lineTo(11,12);c.lineTo(0,6);c.lineTo(-11,12);c.closePath();
  c.fillStyle="#ff9b52";c.fill();c.strokeStyle="#fff";c.lineWidth=2;c.stroke();c.restore();
}
