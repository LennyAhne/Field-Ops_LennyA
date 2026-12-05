/* FIELD OPS V1.3: sample every event, display 500 ms buckets without losing peaks. */
(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.FieldMotion=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const G=9.80665,INTERVAL=500,HOLD=5000,WINDOW=30000,STALE=3000;
const magnitude=a=>a&&[a.x,a.y,a.z].every(Number.isFinite)?Math.hypot(a.x,a.y,a.z)/G:null;
function create(){
 let latest={g:null,impact:null},at=-Infinity,pending={g:null,impact:null},max={g:null,impact:null},queues={g:[],impact:[]},history=[],lastTick=null,frozen=null;
 const trim=now=>{history=history.filter(p=>now-p.at<WINDOW);for(const q of Object.values(queues))while(q.length&&now-q[0].at>=HOLD)q.shift();};
 function snapshot(now){
  if(frozen)return frozen;
  trim(now);
  return {at:now,frozen:false,current:now-at<STALE?{...latest}:{g:null,impact:null},peak:{g:queues.g[0]?.value??null,impact:queues.impact[0]?.value??null},max:{...max},history:history.map(p=>({...p}))};
 }
 function ingest(event,now){
  if(frozen)return;
  latest={g:magnitude(event.accelerationIncludingGravity),impact:magnitude(event.acceleration)};at=now;
  for(const key of ['g','impact']){
   const value=latest[key];if(value===null)continue;
   max[key]=max[key]===null?value:Math.max(max[key],value);
   pending[key]=pending[key]===null?value:Math.max(pending[key],value);
   const q=queues[key];while(q.length&&q[q.length-1].value<=value)q.pop();q.push({at:now,value});
  }
  trim(now);
 }
 function tick(now){
  if(frozen)return frozen;
  if(lastTick===null||now-lastTick>=INTERVAL){
   // A delayed foreground timer is a gap, never a line across missing measurements.
   if(lastTick!==null&&now-lastTick>INTERVAL*3){history.push({at:lastTick+INTERVAL,g:null,impact:null});if(now-at>=INTERVAL*3)pending={g:null,impact:null};}
   history.push({at:now,...pending});pending={g:null,impact:null};lastTick=now;
  }
  return snapshot(now);
 }
 function toggleFreeze(now){
  if(frozen){frozen=null;latest={g:null,impact:null};at=-Infinity;pending={g:null,impact:null};queues={g:[],impact:[]};history.push({at:now,g:null,impact:null});lastTick=now;}
  else frozen={...tick(now),frozen:true};
  return snapshot(now);
 }
 function reset(now){latest={g:null,impact:null};at=-Infinity;pending={g:null,impact:null};max={g:null,impact:null};queues={g:[],impact:[]};history=[];lastTick=now;if(frozen)frozen={at:now,frozen:true,current:{...latest},peak:{...latest},max:{...max},history:[]};return snapshot(now);}
 function gap(now){if(frozen)return;latest={g:null,impact:null};at=-Infinity;pending={g:null,impact:null};queues={g:[],impact:[]};history.push({at:now,g:null,impact:null});lastTick=now;trim(now);}
 return {ingest,tick,snapshot,toggleFreeze,reset,gap};
}
return {create,magnitude,G,INTERVAL,HOLD,WINDOW,STALE};
});
