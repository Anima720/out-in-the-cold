// One exposed installation at a time. Visibility is checked both on
// acquiring the target and at the real muzzle on every round.
import { G, V3, angDiff, clamp, yawOf } from './core.js';
import { J } from './humans.js';
import { los, rayBoxes, rayGround, moveChar } from './physics.js';
import { friendlyInLine } from './contact.js';
import { screened } from './field-screen.js';
import { fireAtSentry, glint } from './combat.js';

const dir=V3();
function exposed(h,from,p,id,visibility){
  const d=dir.subVectors(p,from).length();
  if(d<5||d>20+visibility*49||screened(from,p)||friendlyInLine(h,from,p))return false;
  const hit=rayBoxes(from,dir.normalize(),d+.05,true,true);
  return hit?.box?.service===id&&!rayGround(from,dir,hit.t);
}
function guarding(s){
  return s.phase==='combat'&&s.wave>=6&&s.waveTime>5&&
    s.plan.units.length-s.sent+s.live.size>3;
}
function free(e){
  const h=e.h,w=e.watch;
  return w?.tactics&&!e.hasTok&&!w.order&&!w.counter&&!w.bound&&!e.ride&&
    !e.rpg&&!e.mel&&!e.downed&&!e.relieve&&!e.lob&&!e.dodge&&
    (e.state==='peek'||e.state==='cover'||e.state==='advance')&&
    e.active&&h.alive&&!h.firstPose&&!h.removed&&!h.hidden&&!h.sit&&!h.grips&&
    !h.reaction&&!h.stumble&&!h.vault&&!h.feed?.remaining&&h.feed?.left>0&&
    !(G.t<w.pinnedUntil||G.t<h.dazedUntil||G.t<e.guardUntil);
}
export function markFacility(s){
  if(!s?.facility?.units||G.t<s.nextProbe||!guarding(s))return;
  s.nextProbe=G.t+1.12;
  const vis=s.front?.visibility??1;
  for(const e of G.enemies){
    if(!free(e))continue;
    const marksman=e.w.gk==='dmr';
    if(!marksman&&(e.watch.duty!=='flank'||e.w.gk==='shotgun'))continue;
    const id=marksman?'radar':'gen';
    const u=s.facility.units[id];
    if(!u?.active||u.broken)continue;
    const eye=e.h.j[J.Hc];
    if(e.seen&&e.contact&&eye.distanceToSquared(e.contact.point)<15**2)continue;
    const p=u.targets.find(q=>exposed(e.h,eye,q,id,vis));
    if(!p)continue;
    e.facilityOrder={id,u,p,aim:G.t+.82,stop:G.t+1.86,rounds:marksman?1:4};
    s.nextProbe=G.t+15;
    s.facilityThreat?.(id,e);
    return;
  }
}
export function engageFacility(e,dt,dist){
  const a=e.facilityOrder,s=G.survival,h=e.h,j=h.j;
  if(!s?.facility||!guarding(s)||!free(e)||!a.u.active||a.u.broken||
     G.t>a.stop||e.seen&&dist<10){
    e.facilityOrder=null;return false;
  }
  h.aim.subVectors(a.p,j[J.Hc]).normalize();
  h.yaw+=clamp(angDiff(h.yaw,yawOf(h.aim)),-5*dt,5*dt);
  h.coverLean=e.state==='advance'?0:e.spot?.lean||0;
  h.aimTarget=1;h.coverDuck=h.crouchT=0;
  h.vel.x=h.vel.z=0;moveChar(h,dt,false);
  if(e.w.gk==='dmr')glint(e,h.pos.distanceTo(a.p));
  if(G.t<a.aim)return true;
  const mz=j[J.W1],visibility=s.front?.visibility??1;
  if(!los(j[J.W0],mz)||!los(j[J.Hc],mz)||
     !exposed(h,j[J.Hc],a.p,a.id,visibility)||!exposed(h,mz,a.p,a.id,visibility)){
    e.facilityOrder=null;return true;
  }
  fireAtSentry(e,mz,a.p);
  h.recoil=1;a.aim=G.t+e.w.rate;
  if(!--a.rounds){e.facilityOrder=null;e.t=.54;}
  return true;
}
