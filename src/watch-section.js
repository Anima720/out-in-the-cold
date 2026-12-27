// Members of one dispatch team share a short fire-and-movement order.
// Only an actual burst can send a partner forward. Neither radio silence
// nor a teammate's planned shot grants a player contact or a firing token.
import { G,V3 } from './core.js';
import { knownContact } from './contact.js';
import { rayBoxes } from './physics.js';

const origin=V3(),ray=V3();
const closeRange={rifle:10,pkm:14,dmr:17,smg:7,shotgun:5,rpg:16};
export function sectionDuty(s,u){
  if(!s.sections||s.sectionWave!==s.wave){
    s.sectionWave=s.wave;s.sections=new Map();
  }
  const key=u.lane+'-'+u.team;
  let section=s.sections.get(key);
  if(!section){
    section={until:0};
    s.sections.set(key,section);
  }
  const gunner=u.role==='pkm'||u.role==='svd'||u.role==='rpg'||u.role==='jugg';
  const wing=u.slot>=2||u.role==='smg'||u.role==='saiga';
  const duty=gunner?'support':wing?'flank':u.slot===1?'support':'point';
  const side=(u.team+(u.slot>=2?u.slot:0)+s.wave)%2?1:-1;
  return {section,duty,side};
}

export function standoff(e){
  return closeRange[e.w.gk]||10;
}

// Score firing angles from the current approach toward a remembered
// contact (or the receiver). Wingmen seek width, gunners seek depth.
export function sectorCost(e,c,aim,range){
  const p=e.h.pos,w=e.watch;
  const dx=aim.x-p.x,dz=aim.z-p.z;
  const offset=((c.z-p.z)*dx-(c.x-p.x)*dz)/(Math.hypot(dx,dz)||1);
  let cost=Math.max(0,standoff(e)+1-range)*3;
  if(w.crossUntil>G.t&&w.crossFrom.distanceToSquared(aim)<36){
    // Penalize staying in the same line of a repeatedly observed gun.
    cost+=Math.min(18,Math.abs(9-w.crossSide*offset))*1.35;
  }
  if(w.duty==='flank')cost+=Math.min(16,Math.abs(8-w.side*offset))*.95;
  if(w.duty==='support')cost+=Math.max(0,21-range)*.72;
  return cost;
}

export function coverMove(e,target){
  const w=e.watch,g=w.section;
  if(!g||g.until>G.t||G.t<w.pinnedUntil)return;
  let next=null,score=-Infinity;
  for(const m of G.enemies){
    const q=m.watch;
    if(m===e||q?.section!==g||!q.tactics||!m.active||m.ride||m.downed||m.mel||m.relieve||
       !m.h.alive||m.h.sit||m.h.hidden||m.h.removed||m.h.stumble||q.counter||m.facilityOrder||
       G.t<q.pinnedUntil||m.hasTok||!m.spot?.post||!m.path.length||
       m.h.pos.distanceToSquared(e.h.pos)>28*28)continue;
    if(m.state!=='advance'&&!(q.bound&&m.state==='peek'))continue;
    const sight=knownContact(m);
    if(sight&&sight.point.distanceToSquared(target.point)>9*9)continue;
    const priority=(g.gunner===q.id?7:0)+(q.duty==='flank'?3:q.duty==='point'?2:0);
    if(priority>score){next=m;score=priority;}
  }
  if(!next)return;
  g.gunner=w.id;g.mover=next.watch.id;g.until=G.t+1.55;
  next.watch.bound=false;next.state='advance';
  // Once the dash ends, the mover can take the next shot and release
  // the covering man. A dead or pinned gunner never locks the pair up.
  next.watch.nextBound=g.until;
}

// The shared melee controller also lunges. In this exercise it should
// only start when the weapon is crowded, with no wall, fence or low
// barrier between the two people. Recheck during the wind-up.
export function closeQuarters(e,dt){
  const h=e.h,p=h.pos;
  const victim=e.mel ? (e.mel.tgt===G.player?G.player:e.mel.tgt.h) : h.watchTarget||(!G.sortie&&G.player);
  if(e.mel?.tgt===G.player&&G.sortie)return true; // shared handoff cancellation
  if(!e.mel&&e.meleeCD>0){e.meleeCD-=dt;return false;}
  if(!victim?.alive||victim.hidden||victim.removed||victim.sit)return !!e.mel;
  const q=victim.pos;
  const d=Math.hypot(q.x-p.x,q.z-p.z);
  if(!e.mel&&(!e.seen||d>1.08||Math.abs(p.y-q.y)>.65))return false;
  origin.copy(p);origin.y+=.55;
  const length=ray.subVectors(q,p).length();
  if(!rayBoxes(origin,ray.normalize(),length,false))return true;
  if(e.mel){
    e.mel=null;h.meleeT=-1;e.meleeCD=.6;
  }
  return false;
}
