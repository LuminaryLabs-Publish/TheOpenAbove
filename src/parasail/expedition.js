import {makeAirRoutes,crossAirRoute} from "./parasail-flight-sim.js";

// A flight can contain several expeditions. Each cloud contributes only once.
export function createExpedition(zones){
  const corridors=makeAirRoutes();
  const found=new Set(),selected=new Set(),visited=new Set(),completed=[];
  function toggle(id){
    if(visited.has(id)||!zones.some(z=>z.id===id))return;
    if(selected.has(id))selected.delete(id);
    else if(selected.size<3)selected.add(id);
  }
  function observe(previous,current,event){
    for(const route of corridors)if(!found.has(route.id)&&crossAirRoute(previous,current,route).passed)found.add(route.id);
    if(!event||visited.has(event.id))return false;
    visited.add(event.id);
    if(selected.size===3&&[...selected].every(id=>visited.has(id))){
      completed.push([...selected]);
      selected.clear();
      return true;
    }
    return false;
  }
  function reset(){
    found.clear();selected.clear();visited.clear();completed.length=0;
  }
  function snapshot(){
    return {selected:[...selected],visited:[...visited],hits:[...selected].filter(id=>visited.has(id)).length,
      corridors:[...found],completed:completed.map(ids=>[...ids]),bonus:completed.length*1500};
  }
  return {toggle,observe,reset,snapshot};
}
