const key="open-above:player-preferences:1";

function normalize(values,defaults){
 const input=values&&typeof values==="object"?values:{};
 const sensitivity=Number.isFinite(input.sensitivity)?Math.min(2.5,Math.max(.25,input.sensitivity)):defaults.sensitivity;
 return {sensitivity,...Object.fromEntries(["invert","mute","reduced"].map(k=>[k,typeof input[k]==="boolean"?input[k]:defaults[k]]))};
}

export function readPlayerPreferences(storage,defaults){
 try{return normalize(JSON.parse(storage?.getItem(key)??"null"),defaults)}
 catch{return normalize(null,defaults)}
}

export function savePlayerPreferences(storage,values){
 try{storage?.setItem(key,JSON.stringify(values))}catch{}
}
