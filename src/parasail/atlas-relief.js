import config from "./gameplay-config.json" with {type:"json"};

export function reliefGrid(ratio,zoom,preview=false){
 const wide=preview?config.atlas.previewSamples:config.atlas.samples[zoom];
 return ratio>=1?[wide,Math.max(1,Math.round(wide/ratio))]:[Math.max(1,Math.round(wide*ratio)),wide];
}

export function reliefPixel(alt,slopeX,slopeZ,snow,cover,contour){
 if(alt<=0)return [43,78,83];
 const norm=Math.hypot(slopeX,slopeZ,1);
 const light=((.54*slopeX+.52*slopeZ+.66)/norm-.66)*44;
 const ink=Math.max(-28,Math.min(24,light))-(contour?12:0);
 const elev=Math.min(24,alt/90),forest=Math.max(0,Math.min(1,(cover-.08)/.34));
 const ice=Math.max(0,Math.min(1,(alt-snow+45)/135));
 const channel=(rock,trees,frost)=>{const earth=rock+(trees-rock)*forest;return earth+(frost-earth)*ice+ink};
 return [channel(119+elev,63+elev,188),channel(104+elev,91+elev,198),channel(77+elev*.75,66+elev*.75,197)];
}
