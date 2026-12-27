// Tactical cues shared with the authored campaign. Orders never replace a
// train path or a scripted objective, and a lookout needs his own shot.
import { G,V3,clamp } from './core.js';
import { rayBoxes,los } from './physics.js';
import { signal } from './field-drill.js';

const head=V3(),side=V3(),eye=V3(),ray=V3();
const combatant=e=>e.active&&e.h.alive&&!e.ride&&!e.downed&&!e.h.sit&&!e.h.hidden&&
  !e.h.removed&&!e.h.grips&&!e.h.stumble&&!e.h.feed?.remaining&&!e.mel;
export function coverPartner(h){
  if(!h?.feed||h.downed||G.t<(G.volleyAt||0))return;
  let mover,near=24*24;
  for(const e of G.enemies){
    if(e.h===h||e.watch||e.hasTok||!combatant(e)||e.jugg||e.rpg||
      e.state!=='cover'||e.guardUntil>G.t||e.coverT>16||G.t<(e.moveAt||0))continue;
    const d=e.h.pos.distanceToSquared(h.pos);
    if(d<near){near=d;mover=e;}
  }
  if(!mover)return;
  if(mover.kind)mover.wantMove=true;
  else if(mover.pickNext)mover.coverT=.08;
  else return;
  G.volleyAt=G.t+3.7;mover.moveAt=G.t+7;
  signal(mover.h,'go',.56);
}

export function peekFromCover(e,c){
  const h=e.h;
  h.coverDuck=h.coverLean=0;
  if(!c||e.jugg||e.state==='advance'||e.state==='move'||e.mel||h.sit)return;
  if(e.state==='cover'){h.coverDuck=.43;return;}
  if(!['peek','aim','fire'].includes(e.state))return;
  // Sample both sides of the head. Never lean through a vertical surface.
  if(!(G.t<e.peekCheck)){
    e.peekCheck=G.t+.29;
    eye.copy(h.pos);eye.y+=1.54;
    const delta=ray.subVectors(c.point,eye),len=delta.length()||1;
    const sign=e.side||1;
    side.set(-delta.z,0,delta.x).normalize();
    e.edge=0;
    head.copy(eye);head.y-=.52;
    const wall=rayBoxes(head,delta.normalize(),Math.min(len,2.2),true);
    if(wall||!los(eye,c.point))for(const dir of [sign,-sign]){
      head.copy(eye).addScaledVector(side,.32*dir);
      if(los(eye,head)&&los(head,c.point)){e.edge=dir;break;}
    }
  }
  h.coverLean=e.edge||0;
}

// Pause and duck after a close pass. Blast pressure can briefly knock a
// soldier off his sight picture. Don't interrupt a train gun or ride.
export function shaken(e,dt,release){
  const h=e.h;
  if(!combatant(e)||e.kind==='gunner')return false;
  if(!(G.t<h.dazedUntil||G.t<h.duckUntil))return false;
  release(e);
  h.coverLean=0;h.coverDuck=.52;
  h.aimTarget=.14;h.crouchT=.93;h.vel.x=h.vel.z=0;
  if(e.state!=='advance'&&e.state!=='move'){
    e.lob=null;e.burst=0;e.t=.37;e.state=e.jugg?'pause':'cover';
  }
  if(G.t<h.dazedUntil)signal(h,'brace',.85);
  return true;
}
export function closePass(origin,dir,length){
  if(!(length>3)||G.paused||G.sortie)return;
  for(const e of G.enemies){
    const h=e.h;
    if(e.watch||e.jugg||!combatant(e)||G.t<h.passReady||h.firstPose)continue;
    ray.subVectors(h.j[1],origin);
    const d=ray.dot(dir);
    if(d<3||d>length+.6||ray.addScaledVector(dir,-clamp(d,0,length)).lengthSq()>1.05)continue;
    h.duckUntil=G.t+.38;h.passReady=G.t+2.4;
    if(e.state==='aim'||e.state==='peek'){e.hurtMove=true;e.wantMove=true;}
    signal(h,'brace',.55);
  }
}
export function blastPressure(pos,power){
  const reach=Math.min(21,5.5+power*4);
  for(const e of G.enemies){
    if(!combatant(e)||e.kind==='gunner')continue;
    const h=e.h,d=h.pos.distanceTo(pos);
    if(d>=reach||!los(pos,h.j[0]))continue;
    const f=(1-d/reach)*(e.jugg?.42:1);
    h.dazedUntil=Math.max(h.dazedUntil||0,G.t+.2+.89*f);
    h.flinch=Math.max(h.flinch||0,Math.min(.54,f));
    h.flinchSide=h.pos.x>pos.x?1:-1;
    signal(h,'brace',.72);
  }
}
