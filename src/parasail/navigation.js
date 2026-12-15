// World north is -Z. The HUD arrow shows drift relative to the pilot.
export function airflow(wind,yaw){
  const speed=Math.hypot(wind.x,wind.z);
  const angle=Math.atan2(wind.x,-wind.z)-yaw;
  const heading=(Math.round(yaw*180/Math.PI)%360+360)%360;
  return {speed,angle,heading,tail:speed*Math.cos(angle)};
}
export function coach(f,touch){
  if(f.mode==="fall")return touch?"Tap Open to glide":"Press C to reopen your wing";
  if(f.mode!=="glide")return "";
  if(f.elapsed<6)return touch?"Hold ← or → to steer":"Hold A or D to steer";
  if(f.elapsed<12)return touch?"Hold Pull in rising air":"Hold W in rising air";
  if(f.elapsed<18)return touch?"Flight log · Pick a cloud on the map":"Press P to pick a cloud on the map";
  return "";
}
