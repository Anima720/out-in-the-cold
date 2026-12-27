// Objective orders use only the station plan and reports from living soldiers.
// They deliberately do not read a hidden player's position to choose a route.
import { G } from './core.js';
import { approachMap } from './watch-route.js';
import { knownContact } from './contact.js';
import { signal } from './field-drill.js';
import { releaseToken } from './combat.js';

export const CAPTURE_SECONDS=14;
const rooms=[[-2,-1.2],[1.55,-1],[-3.5,1.6],[.6,1.8]];
const inRoom=p=>p&&Math.abs(p.x)<7.6&&Math.abs(p.z)<4.5&&p.y<2.1&&p.y>-.5;
const present=h=>h?.alive&&!h.hidden&&!h.removed&&!h.sit&&!h.downed;
const able=e=>e.watch&&e.active&&!e.ride&&!e.downed&&present(e.h);
function accessible(e,post,nav){
  const path=nav.route(e.h.pos,post);
  if(!path||!e.takeSpot(post,path))return false;
  const w=e.watch;
  w.order=post;w.bound=w.back=false;w.travel=w.misses=0;
  w.anchorWalk=e.h.pos.clone();w.retryAt=Infinity;w.nextBound=G.t+1.4;
  w.assignedAt=G.t;
  e.repathT=0;e.lob=null;w.counter=null;
  releaseToken(e);
  return true;
}
function order(s,e,flank){
  const nav=approachMap(s);
  const n=e.watch.id%rooms.length;
  const places=flank?[[flank*9.5,6.8],[flank*6.6,7.3],[flank*10.3,4]]:rooms;
  for(let i=0;i<places.length;i++){
    const [x,z]=places[(n+i)%places.length];
    if(accessible(e,{x,z,post:true,tier:2,lean:0,breach:!flank,screen:!!flank},nav))return true;
  }
  return false;
}

// The campaign's win condition remains the upload. A search party there
// puts pressure on the ground floor without replacing the timed waves.
export function pressureUpload(state,dt){
  if(!state||state.ph!=='defend'||state.fin||dt<=0)return;
  state.searchIn=(state.searchIn??14)-dt;
  if(state.searchIn>0)return;
  state.searchIn=3;
  if(G.enemies.some(e=>e.h.alive&&!e.downed&&(e.spot?.breach||inRoom(e.h.pos))))return;
  const candidates=G.enemies.filter(e=>e.active&&!e.ride&&!e.rpg&&!e.jugg&&
    present(e.h)&&!e.downed&&!e.mel&&!e.hasTok&&e.takeSpot&&!e.h.stumble&&
    !e.h.feed?.remaining&&!e.dodge&&e.h.pos.z>-36&&Math.abs(e.h.pos.x)<38);
  const nav=approachMap(state);
  for(const e of candidates){
    const post={x:e.h.pos.x<0?-1.9:1.6,z:-1,tier:2,breach:true};
    const path=nav.route(e.h.pos,post);
    if(!path||!e.takeSpot(post,path))continue;
    signal(e.h,'go');state.searchIn=24;
    return;
  }
}
export function secureStation(s,dt,player){
  if(s.phase!=='combat'||dt<=0)return false;
  let count=0,inside=0,lead,screen;
  for(const e of G.enemies){
    if(!able(e))continue;
    const w=e.watch;
    count++;
    if(inRoom(e.h.pos))inside++;
    if(w.order!==e.spot)w.order=null;
    if(w.order?.breach)lead=e;
    if(w.order?.screen)screen=e;
  }
  if(!s.post||s.post.wave!==s.wave)
    s.post={wave:s.wave,clock:0,due:0,held:0,entries:0};
  const o=s.post;
  o.clock+=dt;
  o.occupied=inside;
  // A sortie removes the operator from the room. Do not burn a player's
  // entire recapture window while manual controls are in the air.
  if(G.sortie){o.grace=3;return false;}
  o.grace=Math.max(0,(o.grace||0)-dt);
  const defended=present(player)&&inRoom(player.pos)||
    s.squad.some(m=>present(m.h)&&inRoom(m.h.pos));
  o.contested=inside>0&&defended;
  if(inside&&!defended&&o.grace===0)o.held=Math.min(CAPTURE_SECONDS,o.held+dt);
  else if(!inside||defended)o.held=Math.max(0,o.held-dt*(inside?1:2.4));
  if(o.held>=CAPTURE_SECONDS){s.overrun=true;return true;}
  if(o.held>=2.8)o.retake=true;
  if(o.retake&&!inside&&o.held===0&&defended){
    if(s.feats)s.feats.retakes++;
    s.radio?.('retaken');o.retake=false;
  }
  if(o.held>.1&&inside&&!defended&&(!o.alert||s.time>o.alert)){
    o.alert=s.time+12;s.radio?.('breach');
  }
  if(!count||o.clock<o.due)return false;
  o.due=o.clock+.72;
  // Send a point man after a lost contact, or when a firing line
  // has pinned the defense for a prolonged period. Keep a covering pair.
  if(o.clock<6)return false;
  let pick=null,best=Infinity;
  for(const e of G.enemies){
    if(!able(e)||e===lead||e.relieve||e.facilityOrder||e.h.stumble||e.h.vault||e.mel||e.dodge||e.state==='throw'||
       e.h.feed?.remaining||e.watch.counter||e.hasTok||e.watch.pinnedUntil>G.t||inRoom(e.h.pos))continue;
    const w=e.watch,report=knownContact(e);
    if(e===screen&&lead)continue;
    if((w.order?.screen&&o.clock<12)||G.t-(w.assignedAt??-100)<6)continue;
    if(e.seen&&o.clock<18&&w.unseen<4)continue;
    if(report&&!e.seen&&G.t-report.at<2.4&&o.clock<15)continue;
    const p=e.h.pos,dist=Math.hypot(p.x,p.z-5);
    const cost=dist+(e.jugg||e.rpg||e.w.gk==='dmr'?32:w.duty==='support'?14:0)
      +(e.seen?16:0)-(e===screen?10:0);
    if(cost<best){best=cost;pick=e;}
  }
  if(!pick)return false;
  if(!lead&&!inside){
    if(order(s,pick,0)){o.entries++;o.due+=1.75;signal(pick.h,'go');}
  }else if(!screen&&count>=3&&lead&&o.clock>10){
    const side=lead.path.find(p=>Math.abs(p.x)>8&&p.z>=-7)?.x??lead.h.pos.x;
    if(order(s,pick,side>0?-1:1))signal(pick.h,'wait');
  }
  return false;
}
