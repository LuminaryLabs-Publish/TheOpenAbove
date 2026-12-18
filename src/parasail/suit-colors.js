export const suitColorKeys=Object.freeze(["body","left","right"]);
export const suitColorStorageKey="open-above.suit-colors.v1";
export function sanitizeSuitColors(value,defaults){
 const colors={};
 for(const key of suitColorKeys)colors[key]=typeof value?.[key]==="string"&&/^#[0-9a-f]{6}$/i.test(value[key])?
  value[key].toLowerCase():defaults[key];
 return colors;
}

// Storage is optional: private browsers still get an editable, session-only suit.
export function readSuitColors(storage,defaults){
 try{return sanitizeSuitColors(JSON.parse(storage?.getItem(suitColorStorageKey)??"null"),defaults)}
 catch{return sanitizeSuitColors(null,defaults)}
}
export function saveSuitColors(storage,colors){
 try{storage?.setItem(suitColorStorageKey,JSON.stringify(colors))}catch{}
}
