// Advance by road distance, so calls are still in front of the obstacle if
// the truck is slowed by the last one. A retry starts with a fresh route log.
import { G } from './core.js';
import { D, say } from './director.js';
import { A } from './audio.js';

const route=[
  [166,'ICE_FIRST',231], [385,'ICE_GAP',443],
  [476,'ICE_SUV',542], [572,'ICE_GREEN',646],
  [753,'ICE_CURVE',827], [1161,'ICE_BLOCK',1253],
  [1410,'ICE_RELAY',1513], [1758,'ICE_KIT',1835],
  [2158,'ICE_RIVER',2249], [2379,'ICE_WARN',2441],
  [2570,'ICE_LAST',2668], [2806,'ICE_STOP',2852],
];
const traffic=[[92,'GRIN_02'],[288,'TRUCK_02'],[900,'TRUCK_07'],[1551,'GRIN_06'],[1905,'TRUCK_03']];

export function roadRadio(r,half){
  let next=0,warm=0,hit=false,low=false;
  const start=half?1450:0;
  const list=route.concat(traffic).sort((a,b)=>a[0]-b[0]);
  while(warm<list.length&&list[warm][0]<start)warm++;
  while(next<route.length&&route[next][0]<start)next++;
  if(!half)say('ICE_STEER',.38,()=>r.phase==='rollout');
  function chase(d,event){
    while(warm<list.length&&list[warm][0]-d<185){
      A.preloadVoice?.(list[warm][1]);warm++;
    }
    while(next<route.length && d>=route[next][0]){
      const [,cue,limit]=route[next++];
      const roadOrder=cue==='ICE_BLOCK'||cue==='ICE_LAST'||cue==='ICE_FIRST'||cue==='ICE_CURVE';
      if(roadOrder&&(event?.blown||!event))continue;
      // If the driver has already reached the landing, the brake call is
      // stale even if the soundtrack was busy with another warning.
      say(cue,0,()=>G.coldRoad===r&&r.phase==='chase'&&G.s<limit&&(!roadOrder||!event.blown));
    }
  }
  function accident(){
    if(!r.ride.hp||r.phase!=='chase')return;
    const quiet=!D.cur&&!D.q.length&&route[next]?.[0]-G.s>71;
    if(!quiet)return;
    if(r.ride.hp<36&&!low){
      low=true;say('ICE_BAD',.03,()=>r.phase==='chase'&&r.ride.hp<36);
    }else if(!hit){
      hit=true;say('ICE_HIT',.04,()=>r.phase==='chase');
    }
  }
  function clear(){
    if(D.cur||D.q.length||G.s>=1350)return;
    say('ICE_CLEAR',0,()=>G.s<1380);
  }
  return {chase,accident,clear};
}
