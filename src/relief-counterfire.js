// Long Watch only. Attacking a tripod or the escort is a short interruption
// of a raider's own route, never a sighting of the player or a radio report.
import {G,V3,clamp,rr,angDiff,yawOf} from './core.js';
import {J} from './humans.js';
import {moveChar,rayBoxes,rayGround,raycast} from './physics.js';
import {friendlyInLine} from './contact.js';
import {AI,burstOf,fireAtSentry} from './combat.js';
import {fireRocket} from './vehicles.js';
import {play} from './audio.js';

const point=V3(),direction=V3(),ray=V3(),impact=V3(),normal=V3(),offset=V3();
const ranges={shotgun:16,smg:28,rifle:46,dmr:69,pkm:58};
const rocketSpeed=82;

// A conservative fuselage volume, excluding the rotor. The ray may be
// normalized (machine gun) or a full relative-motion segment (rocket).
function intersection(origin,travel){
  const c=origin.lengthSq()-1.72**2;
  if(c<=0)return 0;
  const b=origin.dot(travel),a=travel.lengthSq(),disc=b*b-a*c;
  return b>=0||disc<0||a<1e-12?Infinity:(-b-Math.sqrt(disc))/a;
}
function launch(s,e,muzzle,aim,escort){
  direction.subVectors(aim,muzzle).normalize();
  const r=fireRocket(muzzle,direction,{speed:rocketSpeed,source:e.h});
  const previous=escort.pos.clone(),sweep=V3();
  r.watchIntercept=(from,dir,step,nearest)=>{
    if(G.survival!==s||s.phase==='dead'||s.wing?.helo!==escort||!escort.alive)return null;
    offset.subVectors(from,previous);
    sweep.subVectors(previous,escort.pos).addScaledVector(dir,step);
    previous.copy(escort.pos);
    const t=step*intersection(offset,sweep);
    return t<nearest?{t,escort}:null;
  };
  s.airRocketAt=G.t+10;
  e.watch.rpgReady=G.t+4;
}
function fireHigh(e,muzzle,escort){
  ray.subVectors(escort.pos,muzzle);
  const range=ray.length();
  ray.multiplyScalar(1/range);
  ray.x+=rr(-.034,.034);ray.y+=rr(-.034,.034);ray.z+=rr(-.034,.034);ray.normalize();
  const obstacle=raycast(muzzle,ray,range+6,e.h,{noCorpse:true});
  const t=intersection(offset.subVectors(muzzle,escort.pos),ray);
  const hits=t<(obstacle?.t??range+6);
  impact.copy(muzzle).addScaledVector(ray,hits?t:obstacle?.t??range+6);
  if(hits){
    escort.hurt(e.w.dmg,ray);
    G.fx.impact(impact,normal.copy(ray).negate(),'metal');
  }else if(obstacle){
    obstacle.shield?.hurt(e.w.dmg);
    G.fx.impact(impact,obstacle.normal,obstacle.mat);
  }
  G.fx.tracer(muzzle,impact,{start:.8,width:.03,speed:480});
  G.fx.muzzle(muzzle,ray,1.2);
  play(G.weaponDef?.('pkm')?.far??e.w.snd,{pos:muzzle,vol:.76,ref:6,rate:e.w.sr});
}

// A sightline aimed at the inside of the receiver is clear if that receiver
// is the first solid surface. A hull, snow bank or barricade in front is not.
function exposed(from,to,box){
  direction.subVectors(to,from);
  const d=direction.length();
  if(d<.45)return false;
  direction.multiplyScalar(1/d);
  const hit=rayBoxes(from,direction,d,true,false);
  if(hit&&(!box||hit.box!==box))return false;
  return !rayGround(from,direction,(hit?.t??d)-.03);
}
function aimAt(target,air){
  point.copy(target.pos);
  if(!air)point.y+=.56;
  return point;
}
function occupied(s,target,air){
  let n=0;
  // The wave's live cap is 16. Count actual living shooters so a casualty
  // never leaves a target reserved after death or a new wave.
  for(const other of G.enemies){
    if(other.watch?.counter?.target===target&&other.h.alive&&!other.downed)n++;
  }
  return n>=(air||s.wave<9?1:2);
}
function acquire(s,e,eye,humanDist){
  const heavy=e.w.gk==='pkm',escort=s.wing?.helo;
  const canAir=(heavy||e.rpg)&&s.wave>=5&&escort?.alive&&escort.hp>0&&
    G.t>=(e.rpg?Math.max(s.airRocketAt??0,e.watch.rpgReady??0):s.airBurstAt??0);
  const reach=Math.min(ranges[e.w.gk]||0,s.wave<=2?22:s.wave<=5?37:Infinity);
  let best=null,air=false,score=humanDist;
  if(reach)for(const post of s.sentries||[]){
    if(post.dead||!post.box.enabled)continue;
    const dist=eye.distanceTo(aimAt(post,false));
    const hot=G.t-post.lastShot<3;
    if(dist<1.2||dist>reach||!hot&&dist>18)continue;
    const cost=dist*(hot ? .76 : 1.19)-(post.lock===e?7:0);
    if(cost>=score||occupied(s,post,false)||!exposed(eye,point,post.box)||
       friendlyInLine(e.h,eye,point))continue;
    score=cost;best=post;
  }
  if(canAir){
    const d=eye.distanceTo(escort.pos);
    if(d>=22&&d<=(e.rpg?87:106)&&escort.pos.y-eye.y<.89*d&&
       (e.rpg||d*.52<score)&&!occupied(s,escort,true)&&
       exposed(eye,escort.pos)&&!friendlyInLine(e.h,eye,escort.pos)){
      best=escort;air=true;
    }
  }
  if(!best)return null;
  const delay=(e.rpg ? .86 : heavy ? .51 : e.w.aim[0])+rr(.07,.23)+(s.wave<=3 ? .45 : 0);
  return {target:best,air,range:air?(e.rpg?87:106):reach,ready:G.t+delay,until:G.t+delay+1.55,
    left:e.rpg?1:Math.min(heavy?6:4,burstOf(e))};
}
function release(w,wait){
  w.counter=null;w.probeAt=G.t+wait;
  return false;
}

export function counterFire(e,eye,dt,dist){
  const s=G.survival,w=e.watch,h=e.h;
  if(!s||s.phase!=='combat'||!h.alive)return false;
  if(dt<=0||G.paused)return !!w.counter;
  if(!w.counter&&G.t<w.probeAt)return false;
  if(!w.counter&&!s.sentries?.length&&!s.wing?.helo)return false;
  const canStop=e.state==='advance'||e.state==='cover'||e.state==='peek'||e.jugg&&e.state==='pause';
  if(!canStop||e.hasTok||e.mel||e.stagT>0||e.jmBurst>0||e.ride||h.sit||h.hidden||
    h.firstPose||!e.active||e.seen&&dist<10)return release(w,.26);
  if(w.probeAt===undefined)return release(w,rr(.15,.39));
  if(!w.counter){
    w.counter=acquire(s,e,eye,e.seen?dist:Infinity);
    if(!w.counter)return release(w,rr(.29,.48));
  }
  const {target,air,range,ready,until}=w.counter;
  if(air?s.wing?.helo!==target||!target.alive:target.dead||!target.box.enabled)
    return release(w,0);
  const d=eye.distanceTo(aimAt(target,air));
  if(G.t>until||d>range||d<1.2)return release(w,.39);
  if(air&&e.rpg)point.addScaledVector(target.vel,.96*d/rocketSpeed);
  h.aim.subVectors(point,eye).normalize();
  const turn=angDiff(h.yaw,yawOf(h.aim));
  h.yaw+=clamp(turn,-5*dt,5*dt);h.crouchT=0;h.aimTarget=1;
  h.vel.x=h.vel.z=0;moveChar(h,dt,false);
  if(G.t<ready||Math.abs(turn)>.14)return true;
  const muzzle=h.j[J.W1];
  if(!exposed(eye,point,target.box)||!exposed(muzzle,point,target.box)||friendlyInLine(h,muzzle,point)||
     e.rpg&&(!exposed(eye,target.pos)||!exposed(muzzle,target.pos))){
    // The shooter has already taken this movement step.
    release(w,.52);return true;
  }
  const order=w.counter;
  if(air){
    if(e.rpg)launch(s,e,muzzle,point,target);
    else{fireHigh(e,muzzle,target);s.airBurstAt=G.t+3.8;}
  }else fireAtSentry(e,muzzle,point);
  h.recoil=1;AI.lastFireT=G.t;
  if(w.counter===order){
    order.ready=G.t+e.w.rate;
    if(--order.left<=0)release(w,air?5.7:rr(2.36,3.65));
  }
  return true;
}
