// Carry the runner's momentum through a missed step and one short
// recovery stride. Character collision is authoritative throughout.
import { G,smooth } from './core.js';
import { moveChar } from './physics.js';
import { releaseToken } from './combat.js';

export function stumbleStep(e,dt,step=moveChar){
  const h=e.h,s=h.stumble;
  if(s.t===0){
    releaseToken(e);
    e.state='stumble';e.lob=null;e.burst=0;e.stagT=0;
    if(e.watch){e.watch.counter=null;e.watch.bound=false;}
    h.coverDuck=h.coverLean=0;
  }
  const u=Math.min(1,(s.t+=dt)/s.duration);
  // First the load comes off the injured foot. Catch on the other
  // foot, flex the knee under load, then bring the weapon back.
  const plant=s.leg?.44:.36;
  const load=smooth(u/plant)*(1-smooth((u-plant)/(1-plant)));
  const recover=smooth((u-plant)/.22)*(1-smooth((u-.71)/.29));
  s.fold=load*s.depth;
  s.palm=(s.spill?1:s.leg?.89:0)*smooth((u-.14)/.25)*(1-smooth((u-.47)/.36));
  s.tilt=s.side*(load*.28-recover*.15)*s.depth;
  s.lift=Math.sin(Math.PI*smooth((u-.09)/.51));
  s.step=Math.sin(Math.PI*smooth((u-.39)/.49));
  const brake=1-smooth(u/(plant+.085));
  const speed=Math.min(s.speed,5.8)*(.79*brake+.255*recover);
  const sway=s.side*(load*.87-recover*.46)*s.depth;
  h.vel.x=s.x*speed-s.z*sway;
  h.vel.z=s.z*speed+s.x*sway;
  h.crouchT=Math.min(1,.13+load*.27+s.palm*.78);
  h.aimTarget=.07+.29*smooth((u-.58)/.42);
  step(h,dt,false);
  if(u<1)return;
  h.stumble=null;
  h.vel.x=h.vel.z=0;
  if(!e.watch){
    e.state=h.deckWalker?(e.dest?'move':'cover'):e.path?.length?'advance':'cover';
    e.t=.42;e.coverT=Math.max(1,e.coverT||0);
    return;
  }
  e.watch.anchorWalk=h.pos.clone();e.watch.travel=0;
  if(!e.spot||e.spot.box&&!e.spot.box.enabled){
    e.pickNext();
    return;
  }
  // Do not run backwards to a waypoint just crossed in the stumble.
  while(e.path.length){
    const p=e.path[0],dx=p.x-h.pos.x,dz=p.z-h.pos.z;
    if(dx*s.x+dz*s.z>0||dx*dx+dz*dz>.83**2)break;
    e.path.shift();
  }
  const d=Math.hypot(e.spot.x-h.pos.x,e.spot.z-h.pos.z);
  if(!e.path.length&&d>.48)e.path.push({x:e.spot.x,z:e.spot.z});
  e.state='advance';e.t=.34;
  e.watch.nextBound=G.t+.46;
}
