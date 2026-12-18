// The buttons keep their native labels, focus and click targets. Fabric is art only.
const palette={
 amber:["#f8ce87","#df813d","#6b3428"],ice:["#8ddbda","#3f8c9c","#245066"],
 chalk:["#f6edce","#91a9a7","#425d64"],plum:["#e4a6a3","#995464","#542e43"]
};
const keys={play:"amber",homeAtlas:"ice",options:"chalk",help:"plum",resume:"ice",pauseAtlas:"ice",
 pauseHelp:"chalk",pauseOptions:"chalk",return:"plum",retry:"amber",exit:"chalk",lossAtlas:"ice",
 walk:"chalk",guideBack:"chalk",prefsBack:"ice",ledgeTakeoff:"amber",flightAtlas:"ice",
 atlasVisit:"amber",launchPause:"chalk"};
export function dressCanopies(){
 for(const [id,tone] of Object.entries(keys)){
  const button=document.getElementById(id);
  if(!button)continue;
  const [bright,mid,shadow]=palette[tone],gradient="silk-"+id;
  const template=document.createElement("template");
  template.innerHTML=`<svg class="canopy-art" viewBox="0 0 240 82" preserveAspectRatio="none" aria-hidden="true" focusable="false">
   <defs><linearGradient id="${gradient}" x2=".24" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="${bright}"/><stop offset=".46" stop-color="${mid}"/><stop offset="1" stop-color="${shadow}"/></linearGradient></defs>
   <g fill="none" stroke="#f6ead59c" stroke-width="1"><path d="M13 49 110 78M46 52 115 78M84 52 118 78M156 52 122 78M194 52 125 78M227 49 130 78"/><path d="M112 77q8 5 16 0" stroke="#e7cb92" stroke-width="2"/></g>
   <path d="M3 47C10 21 56 4 120 4s110 17 117 43q-10 11-32 9-14 6-35 3-19 4-50 0-31 4-50 0-21 3-35-3Q13 58 3 47Z" fill="url(#${gradient})" stroke="${bright}" stroke-width="1.2"/>
   <path d="M3 47C57 30 183 30 237 47M11 34C72 12 168 12 229 34" fill="none" stroke="#fff3d789" stroke-width="1"/>
   <path d="M35 56C40 38 56 16 65 10M70 59C71 38 80 13 88 7M120 59V4M170 59C169 38 160 13 152 7M205 56C200 38 184 16 175 10" fill="none" stroke="#1b2b392f"/>
   <path d="M9 41q111-29 222 0l5 7q-116-14-232 0z" fill="#0817222c"/>
   <path d="M7 46q112-15 226 0" fill="none" stroke="#faead5" stroke-dasharray="2 3" opacity=".45"/>
  </svg>`;
  button.classList.add("canopy-button");
  const label=document.createElement("span");label.className="canopy-label";
  const icon={play:"△",homeAtlas:"◇",options:"≋",help:"?"}[id];
  if(icon){const emblem=document.createElement("i");emblem.setAttribute("aria-hidden","true");emblem.textContent=icon;label.append(emblem)}
  label.append(document.createTextNode(button.textContent.trim().replace(/^◇\s*/,"")));
  button.replaceChildren(template.content,label);
 }
}
