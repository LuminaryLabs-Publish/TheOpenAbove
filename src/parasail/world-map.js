import {chuteIcon} from "./chute-icon.js";
import {atlasCell,cellWidth,cellLength,cellOriginZ,ledgesInCell,summit} from "./ledge-catalog.js";
import config from "./gameplay-config.json" with {type:"json"};
import {reliefGrid,reliefPixel} from "./atlas-relief.js";
import {height,district,regions} from "./wilderness.js";

export function createWorldMap({getPosition,onVisit,signal}){
 const byId=id=>document.getElementById(id);
 const map=byId("atlasPlot"),cnv=byId("atlasCanvas"),pins=byId("atlasPins"),info=byId("atlasDetail"),status=byId("atlasStatus"),visit=byId("atlasVisit");
 const selection=byId("atlasSelection");
 const ctx=cnv.getContext("2d"),relief=document.createElement("canvas"),ink=relief.getContext("2d"),scales=[.40,.65,1,1.55,2.35];
 let x=0,z=0,zoom=2,pending=0,selected=null,spanX=0,spanZ=0,drag=null,reliefFrame=0;
 let open=false;
 const surveys=new Map();
 const listen=(el,event,fn)=>el.addEventListener(event,fn,{signal});
 function updateDetail(item){
  selected=item;
  selection.hidden=!item;
  visit.disabled=!item;
  info.textContent=item?`${item.name} · ${Math.round(item.y).toLocaleString()} m`:"";
  for(const p of pins.querySelectorAll("button"))p.setAttribute("aria-pressed",String(p.dataset.ledge===item?.id));
 }
 const move=(dx,dz)=>{const scale=scales[zoom];x+=dx*cellWidth*scale;z+=dz*cellLength*scale;draw(selected)};
 function zoomBy(delta,anchorX=0,anchorZ=0){
  const next=Math.max(0,Math.min(scales.length-1,zoom+delta));
  if(next===zoom)return;
  const portion=1-scales[next]/scales[zoom];
  x+=anchorX*spanX*portion;z+=anchorZ*spanZ*portion;
  zoom=next;draw(selected);
 }

 listen(byId("atlasZoomIn"),"click",()=>zoomBy(-1));
 listen(byId("atlasZoomOut"),"click",()=>zoomBy(1));
 listen(byId("atlasHere"),"click",()=>location(getPosition()));
 listen(byId("atlasHome"),"click",()=>location(summit));
 listen(visit,"click",()=>{if(selected)onVisit(selected)});
 listen(byId("atlasClear"),"click",()=>{updateDetail(null);map.focus({preventScroll:true})});
 function location(p){x=p.x;z=p.z;zoom=2;draw()}
 function draw(keep=null){
  cancelAnimationFrame(pending);cancelAnimationFrame(reliefFrame);
  if(!open)return;
  pins.replaceChildren();
  const rect={width:map.clientWidth,height:map.clientHeight},ratio=Math.max(.3,rect.width/Math.max(1,rect.height)),k=scales[zoom];
  const pixelRatio=Math.min(devicePixelRatio||1,2,Math.sqrt(config.atlas.maxPixels/Math.max(1,rect.width*rect.height)));
  const w=cnv.width=Math.max(1,Math.floor(rect.width*pixelRatio)),h=cnv.height=Math.max(1,Math.floor(rect.height*pixelRatio));
  spanX=cellWidth*4.3*k*Math.min(1,ratio/1.25);spanZ=spanX/ratio;
  if(keep&&(Math.abs(keep.x-x)>spanX*.46||Math.abs(keep.z-z)>spanZ*.45))keep=null;
  updateDetail(keep);
  byId("atlasZoomIn").disabled=zoom===0;byId("atlasZoomOut").disabled=zoom===scales.length-1;
  const km=n=>`${Math.abs(n/1000).toFixed(1)} km`;
  byId("atlasPosition").textContent=`${km(x)} ${x<0?"W":"E"} · ${km(z)} ${z<0?"N":"S"} · ${Math.round(spanX/1000)} km across`;
  const target=spanX/6,unit=target>=4000?5000:target>=1600?2000:target>=750?1000:target>=320?500:target>=150?200:100;
  byId("atlasScaleNumber").textContent=unit>=1000?`${unit/1000} km`:`${unit} m`;
  byId("atlasScaleNumber").nextElementSibling.style.width=`${Math.round(rect.width*unit/spanX)}px`;
  // Show an immediate survey, then replace it with fresh terrain samples at this zoom.
  // Screen-budgeted rows keep pan, selection and close responsive on slower machines.
  const sampleX=x,sampleZ=z,viewX=spanX,viewZ=spanZ,viewZoom=zoom;
  const surveyKey=[sampleX,sampleZ,viewX,viewZ,viewZoom].join(":");
  delete cnv.dataset.relief;
  const paintRelief=(pixels,quality)=>{
   relief.width=pixels.width;relief.height=pixels.height;ink.putImageData(pixels,0,0);
   ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";ctx.drawImage(relief,0,0,w,h);
   cnv.dataset.relief=quality;cnv.dataset.sampleGrid=pixels.width+"x"+pixels.height;
  };
  function survey(preview){
   const [cols,rows]=reliefGrid(ratio,viewZoom,preview);
   const stride=cols+2, heights=new Float32Array(stride*(rows+2)),biomes=new Uint8Array(cols*rows);
   const pixels=ink.createImageData(cols,rows),rgba=pixels.data;
   const sx=viewX/cols,sz=viewZ/rows,interval=viewZoom<2?80:viewZoom<4?160:320;
   let sample=0,paint=0;
   function chunk(){
    if(!open)return;
    const deadline=preview?Infinity:performance.now()+config.atlas.frameBudgetMs;
    while(sample<rows+2&&performance.now()<deadline){
     const j=sample++,wz=sampleZ+(j-1+.5-rows/2)*sz;
     for(let i=0;i<stride;i++){
      const wx=sampleX+(i-1+.5-cols/2)*sx;
      heights[j*stride+i]=height(wx,wz);
      if(j>0&&j<=rows&&i>0&&i<=cols)biomes[(j-1)*cols+i-1]=district(wx,wz)[0];
     }
    }
    if(sample===rows+2)while(paint<rows&&performance.now()<deadline){
     const j=paint++;
     for(let i=0;i<cols;i++){
      const idx=j*cols+i,at=(j+1)*stride+i+1,alt=heights[at],left=heights[at-1],top=heights[at-stride];
      const [,,,snow,cover]=regions[biomes[idx]];
      const band=v=>Math.floor(v/interval);
      const contour=!preview&&(band(alt)!==band(left)||band(alt)!==band(top));
      const rgb=reliefPixel(alt,(heights[at+1]-left)/(2*sx),(heights[at+stride]-top)/(2*sz),snow,cover,contour);
      rgba.set(rgb,idx*4);rgba[idx*4+3]=255;
     }
    }
    if(paint<rows){reliefFrame=requestAnimationFrame(chunk);return}
    paintRelief(pixels,preview?"preview":"detail");
    if(preview)reliefFrame=requestAnimationFrame(()=>survey(false));
    else {
     surveys.set(surveyKey,pixels);
     if(surveys.size>4)surveys.delete(surveys.keys().next().value);
    }
   }
   chunk();
  }
  const cached=surveys.get(surveyKey);
  if(cached){surveys.delete(surveyKey);surveys.set(surveyKey,cached);paintRelief(cached,"detail")}
  else survey(true);
  const obstructions=[...byId("atlas").querySelectorAll(".atlasHeader,.atlasToolbar,.atlasCompass")]
   .map(el=>[el.offsetLeft-14,el.offsetTop-14,el.offsetLeft+el.offsetWidth+14,el.offsetTop+el.offsetHeight+14]);
  const position=(el,point)=>{const sx=.5+(point.x-x)/spanX,sz=.5+(point.z-z)/spanZ;
   if(sx<.022||sx>.978||sz<.035||sz>.965)return false;
   const px=sx*rect.width,py=sz*rect.height;
   if(el.matches("button")&&obstructions.some(([l,t,r,b])=>l<px&&px<r&&t<py&&py<b))return false;
   el.style.left=`${sx*100}%`;el.style.top=`${sz*100}%`;pins.append(el);return true};
  const marker=document.createElement("span");marker.className="atlasYou";marker.title="Your position";position(marker,getPosition());
  const shown=new Set();
  const add=item=>{
   if(shown.has(item.id))return false;
   const pin=document.createElement("button");pin.type="button";pin.className="atlasPin";
   pin.dataset.ledge=item.id;pin.append(chuteIcon());pin.title=`${item.name} · ${item.region}`;pin.setAttribute("aria-label",pin.title);pin.setAttribute("aria-pressed",String(item.id===selected?.id));
   pin.onclick=()=>{
    if(selected?.id===item.id&&zoom===0){visit.focus({preventScroll:true});return}
    zoom=0;x=item.x;z=item.z;draw(item);
    if(!document.body.classList.contains("reduced")&&!matchMedia("(prefers-reduced-motion: reduce)").matches)
      cnv.animate([{transform:"scale(.88)",filter:"brightness(.84)"},{transform:"scale(1)",filter:"brightness(1)"}],{duration:310,easing:"cubic-bezier(.15,.8,.25,1)"});
    visit.focus({preventScroll:true});
   };
   const displayed=position(pin,item);
   if(displayed)shown.add(item.id);
   return displayed;
  };
  let count=Number(add(summit))+(keep?Number(add(keep)):0);
  const [a,b]=atlasCell(x-spanX*.5,z-spanZ*.5),[c,d]=atlasCell(x+spanX*.5,z+spanZ*.5);
  const [ci,cj]=atlasCell(x,z),queue=[];
  for(let j=b;j<=d;j++)for(let i=a;i<=c;i++)if(i)queue.push([i,j]);
  queue.sort((a,b)=>Math.hypot(a[0]-ci,a[1]-cj)-Math.hypot(b[0]-ci,b[1]-cj));
  status.textContent="Checking visible ridges…";
  const next=()=>{
   if(!open)return;
   if(!queue.length){status.textContent=count?`${count} verified launch ${count===1?"ledge":"ledges"}`:"No launch ledges in view. Pan to another ridge.";return}
   const pair=queue.shift();
   for(const item of ledgesInCell(...pair))count+=Number(add(item));
   pending=requestAnimationFrame(next);
  };
  pending=requestAnimationFrame(next);
 }
 listen(byId("atlas"),"keydown",e=>{
  if(e.key!=="Tab")return;
  const focusable=[...byId("atlas").querySelectorAll("button:not(:disabled),[tabindex='0']")].filter(el=>el.getClientRects().length);
  const first=focusable[0],last=focusable.at(-1),active=document.activeElement;
  if(e.shiftKey&&active===first){e.preventDefault();last?.focus()}
  else if(!e.shiftKey&&active===last){e.preventDefault();first?.focus()}
 });
 listen(map,"keydown",e=>{
  if(e.target!==map)return;
  const p={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
  if(p){e.preventDefault();move(...p);return}
  if(e.key==="Home"){e.preventDefault();location(summit)}
  if(e.key==="+"||e.key==="="){e.preventDefault();zoomBy(-1)}
  if(e.key==="-"){e.preventDefault();zoomBy(1)}
 });
 listen(window,"resize",()=>{if(open)draw(selected)});
 listen(map,"pointerdown",e=>{
  if(e.target.closest("button")||e.button!==0)return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY};map.setPointerCapture(e.pointerId);map.classList.add("dragging");
 });
 function panPreview(dx=0,dz=0){
  cnv.style.translate=pins.style.translate=dx||dz?`${dx}px ${dz}px`:"";
 }
 listen(map,"pointermove",e=>{
  if(e.pointerId===drag?.id)panPreview(e.clientX-drag.x,e.clientY-drag.y)
 });
 const finish=e=>{
  if(e.pointerId!==drag?.id)return;
  const p=drag;drag=null;panPreview();map.classList.remove("dragging");
  const dx=e.clientX-p.x,dz=e.clientY-p.y;
  if(e.type!=="pointerup")return;
  if(Math.hypot(dx,dz)>9){
   x-=dx*spanX/map.clientWidth;z-=dz*spanZ/map.clientHeight;draw(selected);
  }else if(selected){updateDetail(null);map.focus({preventScroll:true})}
 };
 for(const e of ["pointerup","pointercancel","lostpointercapture"])listen(map,e,finish);
 listen(map,"wheel",e=>{
  e.preventDefault();
  if(Math.abs(e.deltaY)<5)return;
  const rect=map.getBoundingClientRect();
  zoomBy(Math.sign(e.deltaY),(e.clientX-rect.left)/rect.width-.5,(e.clientY-rect.top)/rect.height-.5);
 });
 return {open(){open=true;location(getPosition());},close(){open=false;drag=null;panPreview();map.classList.remove("dragging");cancelAnimationFrame(pending);cancelAnimationFrame(reliefFrame)}};
}
