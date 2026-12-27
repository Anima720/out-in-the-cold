// Long Watch infantry. Places are sampled from solid faces, not from an
// invisible target. Before a sighting the objective is the receiver building.
import { G,V3,clamp,rr,angDiff,yawOf } from './core.js';
import { J } from './humans.js';
import { groundY,los,moveChar,rayBoxes,rayGround } from './physics.js';
import { available,friendlyInLine,knownContact } from './contact.js';
import { requestToken,releaseToken,aimTime,burstOf,enemyFire,glint,prepareScreen } from './combat.js';
import { pace } from './field-drill.js';
import { approachMap } from './watch-route.js';
import { coverMove,sectorCost,standoff } from './watch-section.js';

const receiver=V3(0,1.56,-4),eye=V3(),dir=V3();
const burstLimit={pkm:6,smg:4,rifle:3,shotgun:2,dmr:1};
const range={pkm:48,smg:31,rifle:40,shotgun:17,dmr:62,rpg:48};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const inside=p=>Math.abs(p.x)<30&&p.z>-30;

function positions(nav){
  const posts=[];
  function add(x,z,box,lean,high){
    if(!nav.free(x,z))return;
    const tier=Math.abs(x)>30||z< -30 ? 0 : Math.hypot(x,z+3)>18 ? 1 : 2;
    posts.push({x,z,box,lean,high,tier,post:true});
  }
  for(const b of nav.walls){
    if(!b.enabled||b.tag==='glass'||b.tag==='fence'||b.tag==='sentry')continue;
    const a=b.min,c=b.max,x=(a.x+c.x)*.5,z=(a.z+c.z)*.5;
    const w=c.x-a.x,d=c.z-a.z,y=groundY(x,z),height=c.y-y;
    if(z>5||Math.abs(x)>53||z< -58||height<.84||height>3.7||
       a.y>y+.42||Math.max(w,d)>6||Math.min(w,d)<.26||Math.abs(x)<8&&z>-6)continue;
    const dx=-x,dz=receiver.z-z,L=Math.hypot(dx,dz)||1;
    const fx=dx/L,fz=dz/L,rx=-fz,rz=fx;
    if(height<=1.36&&!b.stack){
      // Tuck close behind the long face. A standing rifle clears the top.
      if(w>=d)add(x,z-Math.sign(fz)*(d*.5+.76),b,0,height);
      else add(x-Math.sign(fx)*(w*.5+.76),z,b,0,height);
    }else{
      // Project the two silhouette corners towards the attacker. The feet
      // stay on the protected side while the upper body clears the edge.
      for(const side of [1,-1]){
        const ex=rx*side>0?c.x:a.x,ez=rz*side>0?c.z:a.z;
        add(ex-fx*.86-side*rx*.14,ez-fz*.86-side*rz*.14,b,side,height);
      }
    }
  }
  return posts;
}

// Rank geometry for the short list only. Reject a post if the supposed
// cover doesn't actually intercept a low shot from the remembered direction.
function grade(c,target){
  const y=groundY(c.x,c.z);
  eye.set(c.x,y+.79,c.z);
  dir.subVectors(target,eye).normalize();
  const near=rayBoxes(eye,dir,2.7);
  if(!near||near.box!==c.box&&(!c.box.stack||near.box?.stack!==c.box.stack))return Infinity;
  const side=c.lean*.32;
  eye.x-=dir.z*side;eye.z+=dir.x*side;
  eye.y=y+1.41;
  return (los(eye,target)?0:14)+(c.high<1.14?2:0);
}

// Deliberate fallback lanes lead past the perimeter into the yard. They
// are never treated as protected and cannot be claimed by two soldiers.
const lanes=[[-5,-11],[5,-10],[0,-14],[-9,-8],[10,-8],[-3,-21],[2,-19],[-13,-13],[13,-16]];
export function choosePost(e,advance=false,back=false){
  const w=e.watch,nav=approachMap(G.survival),p=e.h.pos;
  const aim=knownContact(e)?.point||receiver;
  const limit=e.w.gk==='dmr'||e.rpg?1:2;
  const next=Math.min(limit,Math.max(inside(p)||w.assault?1:0,e.tier+Number(advance)));
  const list=[];
  for(const c of nav.posts??=positions(nav)){
    if(!c.box.enabled||c===e.spot||c===w.avoid||!back&&c.tier<next||!available(e,c))continue;
    const walk=distance(c,p),range=distance(c,aim);
    if(back){
      if(walk>9||range<Math.max(standoff(e)*.78,distance(p,aim)+1.5))continue;
    }else if(walk>45||range<4||range>distance(p,aim)+6)continue;
    const role=e.w.gk;
    let score=walk+sectorCost(e,c,aim,range)+(back?0:Math.abs(c.tier-next)*5);
    if(role==='shotgun'||role==='smg')score+=range*.68;
    if(role==='dmr'||e.rpg)score+=Math.max(0,23-range);
    if(c.box.tag==='fieldwork'||c.lean)score-=2;
    list.push({c,score});
  }
  list.sort((a,b)=>a.score-b.score);
  list.length=Math.min(9,list.length);
  for(const item of list)item.score+=grade(item.c,aim);
  list.sort((a,b)=>a.score-b.score);
  function assign(c){
    const path=nav.route(p,c);
    if(!path)return false;
    if(back){
      let from=p,walk=0;
      for(const step of path){
        walk+=distance(from,step);from=step;
        if(walk>10||distance(step,aim)<distance(p,aim)-.5)return false;
      }
    }
    if(!e.takeSpot(c,path))return false;
    w.misses=0;w.bound=false;w.travel=0;w.anchorWalk=p.clone();w.retryAt=Infinity;
    w.back=back;
    return true;
  }
  let attempts=0;
  for(const {c,score} of list){
    if(!Number.isFinite(score)||attempts++===3)break;
    if(assign(c))return;
  }
  if(back){
    // No reachable wall behind us. Take a few measured steps away from
    // the threat, trying either flank if the straight line is blocked.
    const d=distance(p,aim)||1,dx=(p.x-aim.x)/d,dz=(p.z-aim.z)/d;
    const length=clamp(standoff(e)+1-d,2,4);
    for(const angle of [.38*w.side,-.38*w.side,1,-1]){
      const a=Math.cos(angle)*length,b=Math.sin(angle)*length;
      const c={x:p.x+a*dx-b*dz,z:p.z+a*dz+b*dx,tier:e.tier,post:true,lean:0};
      if(available(e,c)&&assign(c))return;
    }
    // Cornered: face the opponent and fire rather than run into them.
    w.bound=true;e.state='peek';e.t=.21;
    return;
  }
  for(let i=0;i<lanes.length;i++){
    const [x,z]=lanes[(i+w.id+w.attempts)%lanes.length];
    const c={x,z,tier:2,post:true,lean:0};
    if(available(e,c)&&assign(c))return;
  }
  // A blocked gate can reopen after a vehicle passes.
  e.freeSpot();releaseToken(e);e.path.length=0;e.state='cover';e.t=.6;e.coverT=1.7;
  w.retryAt=G.t+1.4;
}

export function fold(e){
  e.h.coverLean=0;e.h.coverDuck=0;
}
function tuck(e,wait){
  releaseToken(e);e.state='cover';e.t=wait;e.burst=0;
  e.h.coverLean=0;e.h.coverDuck=e.spot?.high<1.32?1:0;
  e.h.crouchT=1;e.h.aimTarget=.23;
}

export function underFire(e,hit){
  const w=e.watch,h=e.h;
  if(!w||e.jugg||e.mel||e.downed||e.ride||!e.active||!h.alive||h.sit||h.hidden)return;
  if(!hit&&(G.t<w.recoverAt||e.state==='throw'))return;
  w.counter=null;w.probeAt=G.t+.8;
  if(hit&&e.spot?.box&&!w.bound&&(e.state==='peek'||e.state==='aim'||e.state==='fire')){
    w.avoid=e.spot;e.coverT=0;w.misses=3;
  }
  // Repeated near misses can keep a man low briefly, not forever.
  if(!(G.t<w.pinnedUntil)){
    w.limit=G.t+1.6;w.recoverAt=G.t+2.5;
  }
  w.pinnedUntil=Math.min(w.limit,G.t+(hit?1.05:.72));
  if(e.spot?.post&&e.state!=='advance'&&!h.stumble&&!h.vault){
    e.lob=null;tuck(e,.28);
  }
}

// 'length' stops at the first actual impact. A round stopped by a remote
// wall cannot pin the formation beyond it or give away the player's position.
export function incomingShot(origin,ray,length){
  if(G.paused||G.sortie||!(length>3))return;
  for(const e of G.enemies){
    const h=e.h;
    if(!e.watch||!h.alive||h.firstPose||h.sit||h.removed||h.hidden||e.downed||e.jugg)continue;
    dir.subVectors(h.j[J.Ne],origin);
    const along=dir.dot(ray);
    if(along<4||along>length+1.15)continue;
    dir.addScaledVector(ray,-Math.min(along,length));
    if(dir.lengthSq()<1.3**2)underFire(e,false);
  }
}

function turn(h,aim,dt){
  h.aim.subVectors(aim,h.j[J.Hc]).normalize();
  h.yaw+=clamp(angDiff(h.yaw,yawOf(h.aim)),-6*dt,6*dt);
}

function follow(e,dt,target){
  const {h,watch:w,path}=e,p=h.pos;
  fold(e);
  const point=path[0];
  if(!point){
    e.arrive();
    w.back=false;
    e.coverT=(e.spot.box?rr(6.8,10.2):rr(3,4.5))*clamp(e.w.hold*1.65,.8,1.5);
    tuck(e,rr(.36,.8));
    return;
  }
  const d=distance(point,p);
  if(d<.11){path.shift();h.vel.x=h.vel.z=0;return;}
  const speed=Math.min(d/Math.max(.001,dt),(w.back?2.85:4.3*e.w.spd)*pace(h));
  h.vel.x=(point.x-p.x)*speed/d;h.vel.z=(point.z-p.z)*speed/d;
  h.crouchT=G.t<w.pinnedUntil?.56:.21;h.aimTarget=.38;
  if(w.back&&target){
    turn(h,target.point,dt);h.aimTarget=.86;
  }else{
    h.aim.set(h.vel.x,0,h.vel.z).normalize();
    h.yaw+=clamp(angDiff(h.yaw,yawOf(h.aim)),-7*dt,7*dt);
  }
  moveChar(h,dt,false);
  w.travel+=dt;
  if(w.travel>1.4){
    w.travel=0;
    if(distance(p,w.anchorWalk)<.7){w.avoid=e.spot;choosePost(e);}
    w.anchorWalk.copy(p);
  }
}

// Check the portion behind the muzzle too. A rifle can protrude through
// a thin wall even when muzzle-to-target LOS alone reports a clear shot.
export function clearBarrel(h,target){
  const j=h.j,mz=j[J.W1],stock=j[J.W0];
  if(!los(stock,mz)||!los(j[J.Hc],mz)||!los(mz,target)||friendlyInLine(h,mz,target))return false;
  const length=dir.subVectors(target,mz).length();
  return !rayGround(mz,dir.normalize(),length-.08);
}

export function workPost(e,dt,target,dist){
  const {h,watch:w,spot:c}=e;
  if(c.box&&!c.box.enabled){
    w.avoid=c;choosePost(e);return;
  }
  const g=w.section,covering=g.gunner===w.id&&G.t<g.until;
  if(!c.breach&&!c.screen&&e.seen&&target&&!w.back&&G.t>=(w.spaceAt??0)&&
     (e.state==='advance'||e.state==='cover')){
    const holding=c.box&&distance(h.pos,c)<1.2;
    const min=standoff(e)*(holding?.54:1);
    const gap=distance(h.pos,target.foot);
    const closing=e.state==='advance'&&e.path.length&&distance(e.path[0],target.foot)<gap;
    if(gap<min&&(closing||gap<min*.74)){
      w.spaceAt=G.t+3.6;
      choosePost(e,false,true);return;
    }
  }
  // Bound across longer open approaches. Keep the selected route during a
  // short stop to return fire, then move again under the next man's cover.
  if(w.bound&&e.state==='cover'){
    if(covering){
      h.vel.x=h.vel.z=0;moveChar(h,dt,false);
      turn(h,target?.point||receiver,dt);return;
    }
    w.bound=false;w.nextBound=G.t+rr(1.45,2.6);
    e.state='advance';
  }
  if(e.state==='advance'){
    if(G.t<w.pinnedUntil&&w.pinnedUntil-G.t>.5&&dist>4&&!w.back){
      h.vel.x=h.vel.z=0;moveChar(h,dt,false);
      h.crouchT=.84;h.aimTarget=.46;return;
    }
    if((c.breach||c.screen)&&e.seen&&target&&dist<7.5&&distance(h.pos,c)>1){
      // Halt at contact. A room search never overrides defensive spacing.
      h.vel.x=h.vel.z=0;turn(h,target.point,dt);h.aimTarget=1;
      e.state='peek';w.bound=true;e.t=.24;return;
    }
    if(!(e.seen&&target&&!w.back&&dist<range[e.w.gk]&&G.t>=(w.nextBound??0)&&
         !(G.t<w.pinnedUntil)&&distance(h.pos,c)>5))return follow(e,dt,target);
    w.bound=true;e.state='peek';e.t=.27;w.travel=0;w.anchorWalk.copy(h.pos);
  }
  h.vel.x=h.vel.z=0;moveChar(h,dt,false);
  turn(h,target?.point||receiver,dt);
  e.coverT-=dt;
  if(G.t<w.pinnedUntil&&dist>4)return tuck(e,.18);
  if(e.state==='cover'){
    tuck(e,e.t);
    if(covering)return;
    if(G.t>=w.shiftAfter){
      w.shiftAfter=undefined;
      if(G.t<w.crossUntil&&!w.order&&target&&dist>9&&!w.bound&&!(G.t<e.guardUntil)){
        w.avoid=c;choosePost(e);return;
      }
    }
    if(c.breach){e.coverT=4;w.misses=0;}
    if(e.coverT<=0||w.misses>=3){
      // Once in a useful firing lane, stay put until it is compromised.
      const final=e.tier>=e.maxTier;
      if(!final||w.misses>=3||dist>e.w.far){
        w.avoid=c;choosePost(e,true);return;
      }
      e.coverT=rr(5,8);
    }
    if(e.t>0)return;
    e.state='peek';e.t=rr(.33,.47);
  }
  h.coverDuck=0;h.coverLean=w.bound?0:c.lean;h.crouchT=0;h.aimTarget=1;
  if(e.w.gk==='dmr'&&e.state==='aim')glint(e,dist);
  if(e.t>0)return;
  if(!e.seen||!target||!clearBarrel(h,target.point)){
    w.misses++;return tuck(e,rr(.65,1.12));
  }
  if(e.state==='peek'){
    if(e.rpg){
      e.state='cover';e.decide(dist,h.j[J.Hc]);
      return tuck(e,e.t);
    }
    if(!w.bound&&prepareScreen(e,dist))return;
    if(dist>=6&&!requestToken(e))return tuck(e,rr(.46,.88));
    w.misses=0;e.state='aim';e.t=aimTime(e);return;
  }
  if(e.state==='aim'){
    e.state='fire';
    e.burst=Math.min(burstOf(e),burstLimit[e.w.gk]||3);
    return;
  }
  if(enemyFire(e,h.j[J.W1],dist)===null)return tuck(e,.61);
  coverMove(e,target);
  h.recoil=1;
  e.t=e.w.rate*rr(.94,1.08);
  if(--e.burst<=0)tuck(e,rr(1.24,2.18)*Math.max(.72,e.w.pause));
}
