import { LINES } from './speech-script.js';

// Preserve authored order inside a conversation. A reminder or incidental
// battlefield shout must yield once its cause no longer exists.
const room = new Set(['P5_GRIN_13','P5_GRIN_14','P5_GRIN_15','P5_KRAS_02','P5_GRIN_REFUSE']);
const combatTTL = {
  P2_TRUCK_02:3, P2_GRIN_02:5, P2_GRIN_03:4,
  GRIN_02:3.6, TRUCK_02:4.5, TRUCK_05:5, TRUCK_07:2.5, TRUCK_08:2.5, GRIN_06:2.5,
  P5_GRIN_HIP:2, P5_GRIN_07A:2, P5_GRIN_07:4, P5_GRIN_03:4, P5_GRIN_04:4,
  P5_GRIN_12:2.7, P5_TRUCK_02:3, P5_TRUCK_08:4, P5_SAND_10:6
};
export function queueLine(d,id,delay=0,stillRelevant=null) {
  if(!LINES[id])throw new Error('Unknown dialogue cue '+id);
  const fleeting=id.startsWith('MC_')?1.7:d.phase==='iceRoad'&&id!=='ICE_WALK'?1.4:combatTTL[id];
  if(fleeting && (d.cur?.id===id || d.q.some(q=>q.id===id)))return;
  const at=d.rt+delay;
  d.q.push({id,at,until:fleeting?at+fleeting:Infinity,scene:d.phase,stillRelevant});
}

export function eligible(d,cue) {
  const {id,until}=cue,actor=LINES[id]?.[0],p=d.phase==='p5'?d.p5:null;
  const finale=p?.ph==='finale';
  if(!actor || d.rt>until || finale!==room.has(id))return false;
  if(cue.stillRelevant&&!cue.stillRelevant())return false;
  if(id.startsWith('ICE_')&&d.phase!=='iceRoad'||id.startsWith('BANK_')&&d.phase!=='southBank')return false;
  if(cue.scene&&cue.scene!==d.phase&&(cue.scene==='iceRoad'||cue.scene==='southBank'))return false;
  if(actor==='TRUCK' && (d.truck?.h?.alive===false || p?.truckDead))return false;
  if(actor==='GRINCH' && d.grinch?.h?.alive===false)return false;
  if(id.startsWith('MC_'))return cineFree(d)&&d.phase===cue.scene;
  if(id.startsWith('P5_')&&!p)return false;
  switch(id){
    case 'P2_TRUCK_02':case 'P2_GRIN_02':return !d.cv?.btrDown;
    case 'TRUCK_05':return d.phase==='clear'||d.phase==='turret';
    case 'GRIN_02':case 'TRUCK_02':return d.phase==='cars'||d.phase==='iceRoad';
    case 'TRUCK_07':case 'TRUCK_08':case 'GRIN_06':return d.phase==='turret'||d.phase==='iceRoad';
    case 'P5_TRUCK_06':return p.ph==='gen';
    case 'P5_GRIN_HIP':return p.ph==='defend'&&p.heloIn&&!p.hindIn&&!p.juggSpawned;
    case 'P5_TRUCK_08':case 'P5_SAND_10':return p.heloActive!==false&&p.heloIn&&!p.hindIn&&!p.juggSpawned;
    case 'P5_GRIN_03':return p.up>=25&&p.up<32;
    case 'P5_GRIN_04':return p.up>=50&&p.up<55&&!p.dishHit;
    case 'P5_GRIN_05':case 'P5_TRUCK_07':return p.ph==='dish'&&!p.dishDone;
    case 'P5_GRIN_06':case 'P5_SAND_09':return p.dishDone&&!p.hindIn;
    case 'P5_TRUCK_02':case 'P5_SAND_05':case 'P5_GRIN_07A':return p.juggSpawned&&!p.juggDone;
    case 'P5_GRIN_07':return p.juggDone&&!p.hindIn;
    case 'P5_GRIN_11':return !p.hindDown;
    case 'P5_GRIN_12':return p.hindDown&&p.up>=95&&p.up<99;
    default:return true;
  }
}
export function cineFree(d){
  return d.phase!=='end'&&d.phase!=='bridge'&&d.phase!=='north'&&
    !(d.phase==='p5'&&(d.p5?.ph==='finale'||d.p5?.ph==='power'||d.p5?.ph==='approach'));
}
export function nextLine(d){
  while(d.q.length){
    const cue=d.q[0];
    if(cue.at>d.rt)return;
    d.q.shift();
    if(eligible(d,cue))return cue;
  }
}
