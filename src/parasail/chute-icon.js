const ns="http://www.w3.org/2000/svg";
let template;

export function chuteIcon(){
 if(!template){
  template=document.createElementNS(ns,"svg");
  for(const [key,value] of Object.entries({viewBox:"0 0 28 23",class:"chute-icon","aria-hidden":"true",focusable:"false"}))template.setAttribute(key,value);
  const path=(d,stroke,fill,width)=>{
   const node=document.createElementNS(ns,"path");
   for(const [key,value] of Object.entries({d,stroke,fill,"stroke-width":width,"stroke-linecap":"round","stroke-linejoin":"round"}))node.setAttribute(key,value);
   template.append(node);
  };
  path("M3 12.4 13 20.8m-4-7.7 4.4 7.5m11.6-8.2L15 20.8m4-7.7-4.4 7.5M12.7 21h2.6","currentColor","none","1.2");
  path("M2 12.4C2.9 6.4 7.4 2.5 14 2.5S25.1 6.4 26 12.4c-2.5-.7-4.6-.6-7.2.8-3.1-1.3-6.5-1.3-9.6 0-2.6-1.4-4.7-1.5-7.2-.8Z","currentColor","currentColor","1");
  path("M9.2 12.8c.1-4 1.8-7.4 4.8-9.8 3 2.4 4.7 5.8 4.8 9.8","var(--chute-rib, #15251f)","none",".85");
 }
 return template.cloneNode(true);
}

export function dressChuteButtons(root){
 for(const button of root.querySelectorAll("button[data-chute]")){
  if(button.querySelector(".chute-icon"))continue;
  const label=document.createElement("span");
  label.className="chute-label";
  label.append(...button.childNodes);
  button.append(chuteIcon(),label);
 }
}
