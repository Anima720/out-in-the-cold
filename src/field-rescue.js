// A single buddy can pull a last-stand soldier a couple of paces clear.
// The casualty stays in the same actor slot, remains hittable and bleeds on
// the normal clock. The helper retains his previous firing post and route.
import { G,V3,clamp,angDiff,yawOf,fwdYaw,rightYaw } from './core.js';
import { rayBoxes,supportAt,moveChar,los } from './physics.js';
import { knownContact } from './contact.js';
import { J } from './humans.js';

const origin=V3(),dir=V3(),goal=V3(),behind=V3(),side=V3(),step=V3();
const reach=.735;
function floor(p){
  return supportAt(p.x,p.z,.095,p.y,.17).y;
}
function lane(p,q,width){
  const length=dir.subVectors(q,p).setY(0).length();
  if(Math.abs(p.y-q.y)>.19)return false;
  if(length<.02)return true;
  dir.multiplyScalar(1/length);
  for(let x=-1;x<=1;x++){
    origin.set(p.x+dir.z*width*x,p.y+.25,p.z-dir.x*width*x);
    if(rayBoxes(origin,dir,length,false,true))return false;
  }
  for(let d=.23;d<length+.23;d+=.23){
    origin.copy(p).addScaledVector(dir,Math.min(length,d));
    if(Math.abs(floor(origin)-p.y)>.17)return false;
  }
  return true;
}
function fit(v,helper,offset){
  const p=v.h.pos,d=v.h.down;
  fwdYaw(d.yaw,behind).negate();rightYaw(d.yaw,side);
  goal.copy(p).addScaledVector(behind,reach).addScaledVector(side,offset);
  if(helper.h.deckWalker&&Math.abs(goal.x)>1.18)return false;
  if(!lane(helper.h.pos,goal,.28))return false;
  step.copy(p).addScaledVector(behind,2.38);
  if(!lane(p,step,.24))return false;
  step.copy(goal).addScaledVector(behind,2.08);
  return lane(goal,step,.28);
}
function ready(e){
  const h=e.h;
  return e.active&&h.alive&&h.watchRunner&&!e.ride&&!e.downed&&!e.mel&&!e.rpg&&!e.jugg&&
    !e.hasTok&&!e.lob&&!e.dodge&&!e.watch?.order&&!e.watch?.counter&&!e.watch?.bound&&
    !h.sit&&!h.hidden&&!h.inTransport&&!h.removed&&!h.grips&&!h.stumble&&!h.vault&&
    !h.reaction&&!h.feed?.remaining&&!h.firstPose&&!(e.stagT>0)&&!h.invuln&&
    !(G.t<e.watch?.pinnedUntil||G.t<h.dazedUntil||G.t<h.duckUntil)&&
    (e.state==='cover'||e.state==='advance'||e.state==='move');
}
function casualty(e){
  const h=e.h;
  return e.downed&&h.alive&&!h.removed&&!h.hidden&&!h.wallBack&&h.down?.die<0&&
    h.down.t>.68&&e.bleedT>1.85;
}
function detach(e){
  const a=e.relieve,v=a.v;
  if(v.dragged===e){v.dragged=null;if(v.h.down)v.h.down.haul=false;}
  if(e.h.handL===a.grip)e.h.handL=null;
  e.relieve=null;e.h.hauling=false;
  e.h.vel.x=e.h.vel.z=0;
  if(e.watch){
    e.watch.travel=0;
    if(e.watch.tactics&&e.spot&&e.state==='cover'&&e.h.alive&&!e.h.stumble&&
       Math.hypot(e.spot.x-e.h.pos.x,e.spot.z-e.h.pos.z)>.7){
      e.watch.avoid=e.spot;e.pickNext();
    }
  }
}

export function assignRescue(C){
  if(C.helper&&!C.helper.relieve)C.helper=null;
  if(C.helper&&!G.enemies.includes(C.helper)){
    const v=C.helper.relieve.v;
    v.dragged=null;if(v.h.down)v.h.down.haul=false;
    C.helper=null;
  }
  if(C.helpDue>G.t||C.helper?.relieve)return;
  C.helpDue=G.t+.45;
  for(const v of G.enemies){
    if(!casualty(v)||v.assisted||v.h.down.t>5.8||v.ride)continue;
    const p=v.h.pos;
    let who=null,score=4.9**2;
    for(const e of G.enemies){
      if(!ready(e)||e.h.handL||e.h.deckWalker!==v.h.deckWalker||e.facilityOrder)continue;
      const d=e.h.pos.distanceToSquared(p);
      if(d>score||Math.abs(e.h.pos.y-p.y)>.19)continue;
      const c=knownContact(e);
      if(c&&c.point.distanceToSquared(p)<7**2)continue;
      if(!los(e.h.j[J.Hc],v.h.j[J.Ne])||!fit(v,e,.3))continue;
      score=d;who=e;
    }
    if(!who)continue;
    const f=fwdYaw(v.h.down.yaw);
    who.relieve={v,f,grip:V3(),stand:p.clone().addScaledVector(f,-reach).addScaledVector(side,.3),
      hit:who.h.hitSeq,limit:G.t+4.85,hold:0,walk:0,check:0};
    v.dragged=who;v.assisted=true;
    who.h.gesture=null;who.h.coverLean=who.h.coverDuck=0;
    C.helper=who;C.rescues++;C.helpDue=G.t+6;
    return;
  }
}

export function rescueStep(e,dt,nearbyGrenade,deckStep){
  const a=e.relieve,{v,f}=a,h=e.h,p=h.pos,b=v.h.pos;
  if(!ready(e)||!casualty(v)||G.t>a.limit||a.hit!==h.hitSeq||
     v.dragged!==e||nearbyGrenade(e)||!G.enemies.includes(v)){
    detach(e);return false;
  }
  const d=step.subVectors(a.stand,p).setY(0).length();
  const travel=d>.095&&!a.hold;
  h.aimTarget=.09;h.crouchT=travel?.55:1;
  h.aim.copy(travel?step.normalize():f);
  h.yaw+=clamp(angDiff(h.yaw,yawOf(h.aim)),-7*dt,7*dt);
  let speed=travel?Math.min(2.85,d/Math.max(.001,dt)):0;
  if(!travel){
    a.hold+=dt;
    h.hauling=true;h.handL=a.grip;
    a.grip.copy(v.h.j[J.SR]).addScaledVector(f,.025);a.grip.y+=.022;
    v.h.down.haul=true;
    if(a.hold>.42){
      speed=-1.04+.15*Math.sin(13*a.hold);
      if(G.t>=a.check){
        a.check=G.t+.17;
        goal.copy(b).addScaledVector(f,-1.02);
        if(!lane(b,goal,.24)){detach(e);return false;}
      }
    }
  }
  h.vel.copy(h.aim).multiplyScalar(speed);
  origin.copy(p);
  if(h.deckWalker)deckStep(h,dt);else moveChar(h,dt,false);
  if(speed<0){
    const delta=step.subVectors(p,origin).setY(0);
    const distance=delta.length();
    if(distance>dt*1.7+.003||a.walk>=1.95||a.hold>2.57){
      detach(e);return true;
    }
    a.walk+=distance;b.add(delta);b.y=floor(b);
  }
  return true;
}
