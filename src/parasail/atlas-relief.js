import config from "./gameplay-config.json" with {type:"json"};

export function reliefGrid(ratio,zoom,preview=false){
 const wide=preview?config.atlas.previewSamples:config.atlas.samples[zoom];
 return ratio>=1?[wide,Math.max(1,Math.round(wide/ratio))]:[Math.max(1,Math.round(wide*ratio)),wide];
}

export function reliefPixel(alt,slopeX,slopeZ,snow,cover,contour){
 if(alt<=0)return [43,78,83];
 const light=Math.max(-26,Math.min(26,(slopeX*.64+slopeZ*.77)*22));
 const ink=light-(contour?12:0);
 const elev=Math.min(24,alt/90);
 const base=alt>snow?[188,198,197]:cover>.22?[63+elev,91+elev,66+elev*.75]:[119+elev,104+elev,77+elev*.75];
 return base.map(v=>v+ink);
}
