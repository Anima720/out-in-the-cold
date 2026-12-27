// A magazine is owned by the standing actor. Only a round that will leave
// a real muzzle spends it; all targeting paths (including a sentry) share it.
import { G, smooth, V3, clamp } from './core.js';
import { play } from './audio.js';

export function aimCondition(h){
  const w=h?.wound;
  if(!w||h.downed)return 1;
  return 1-.46*smooth((w.arm-G.t)/2.2)-.14*smooth((w.gut-G.t)/1.7);
}
export function pace(h){
  const w=h.wound;
  if(!w)return 1;
  const limp=smooth((w.leg-G.t)/2.5);
  return (1-.25*smooth((w.gut-G.t)/1.7))*(1-limp*(.43+.13*w.side*Math.sin((h.phase||0)*Math.PI*2)));
}

export function issueMagazine(h,def){
  if(!def?.mag||def.launcher)return;
  h.feed={capacity:def.mag,left:def.mag,duration:def.reload[1],changes:0,remaining:0};
}

export function discharge(h){
  const f=h?.feed;
  if(!f||h.downed||h.sidearm||h.sit||h.grips)return true;
  if(f.left<=0||f.remaining>0)return false;
  f.left--;f.lastShot=G.t;
  return true;
}

// A nearby rifle with its own sighting can cover a reload. Don't pass a
// target, create an extra firing token, or interrupt somebody in motion.
function callCover(e){
  let partner,near=22*22;
  for(const m of G.enemies){
    const h=m.h;
    if(m===e||!m.active||!h?.alive||h.removed||h.hidden||h.sit||h.stumble||
       !h.feed?.left||m.downed||m.ride||m.mel||!m.seen||m.state!=='cover'||
       m.watch?.pinnedUntil>G.t||m.watch?.bound||m.jugg||m.rpg)continue;
    const d=h.pos.distanceToSquared(e.h.pos);
    if(d<near){partner=m;near=d;}
  }
  if(partner){
    partner.t=Math.min(partner.t,.16);
    partner.coverT=Math.max(partner.coverT||0,1.55);
    partner.guardUntil=G.t+e.h.feed.duration;
    e.h.feed.covered=(e.h.feed.covered||0)+1;
  }
}

export function changingMag(e,dt,release){
  const h=e.h,f=h.feed;
  if(!f||f.left||h.sit||h.grips||h.stumble||e.downed||e.mel)return false;
  if(!f.remaining){
    f.remaining=f.duration;f.changes++;f.clicked=false;
    f.resume=e.state==='advance'||!!e.watch?.bound&&!!e.path?.length?'advance':
      e.state==='move'&&e.dest?'move':e.jugg?'pause':'cover';
    if(e.watch){e.watch.counter=null;e.watch.bound=false;}
    e.burst=0;e.lob=null;e.jmBurst=0;release(e);callCover(e);
    play('magout',{pos:h.pos,ref:7,vol:.64});
  }
  e.state='reload';h.vel.x=h.vel.z=0;
  h.crouchT=e.jugg?.38:.99;h.aimTarget=.12;
  h.coverLean=0;h.coverDuck=e.spot?.high<1.32?1:0;
  f.remaining=Math.max(0,f.remaining-dt);
  h.reloadPhase=1-f.remaining/f.duration;
  if(!f.clicked&&h.reloadPhase>.68){
    f.clicked=true;play('magin',{pos:h.pos,ref:6,vol:.62});
  }
  if(!f.remaining){
    f.left=f.capacity;h.reloadPhase=0;
    e.state=f.resume;e.t=.3;e.coverT=Math.max(.86,e.coverT||0);
    if(e.watch)e.watch.nextBound=G.t+.42;
  }
  return true;
}

export function signal(h,code,duration=.8){
  if(!h||h.sit||h.grips||h.sidearm||h.shield||h.downed||h.noWeapon||
      h.reloadPhase||h.stumble||G.t<(h.signalReady||0))return;
  h.gesture={code,start:G.t,duration};
  h.signalReady=G.t+duration+1.5;
}
const goal=V3(),tmp=V3();
const ramp=(u,a,b)=>smooth(clamp((u-a)/(b-a),0,1));
export function supportHand(h,J,left,forward,right,up,start,dir){
  if(h.grips||h.noWeapon||h.shield||h.sidearm||h.sit||h.meleeT>=0||h.handL)return;
  const j=h.j;
  const u=h.reloadPhase;
  if(h.vault){
    left.lerp(h.vault.hand,ramp(h.vault.u,.09,.26)*(1-ramp(h.vault.u,.45,.63)));
  }else if(h.stumble?.palm){
    // Reach down with the supporting arm, keeping the rifle in the other hand.
    goal.copy(h.pos).addScaledVector(forward,.46).addScaledVector(right,-.27);
    goal.y+=.055;
    left.lerp(goal,h.stumble.palm);
  }else if(u){
    const blend=ramp(u,0,.15)*(1-ramp(u,.82,1));
    const well=goal.copy(start).addScaledVector(dir,.29).addScaledVector(up,-.175);
    const pouch=tmp.copy(j[J.P]).addScaledVector(right,-.16).addScaledVector(forward,.21);
    pouch.y+=.094;
    well.lerp(pouch,ramp(u,.18,.38)*(1-ramp(u,.48,.7)));
    if(u>.73)well.addScaledVector(dir,-.095*Math.sin(Math.PI*ramp(u,.73,.91)));
    left.lerp(well,blend);
  }else if(h.gesture){
    const q=(G.t-h.gesture.start)/h.gesture.duration;
    if(q>=1||q<0||h.aimTarget>.85||h.reaction){h.gesture=null;return;}
    goal.copy(j[J.SL]);
    if(h.gesture.code==='brace'){
      goal.copy(j[J.Hc]).addScaledVector(right,-.125).addScaledVector(forward,.09);
    }else if(h.gesture.code==='wait'){
      goal.addScaledVector(right,-.15).addScaledVector(forward,.23);goal.y+=.39;
    }else if(h.gesture.code==='sweep'){
      // Raise the supporting arm then sweep it across the chosen flank.
      const lead=ramp(q,.2,.71),side=h.gesture.side||1;
      goal.addScaledVector(right,-.05+side*.36*lead).addScaledVector(forward,.28+.12*lead);
      goal.y+=.4-.34*lead;
    }else{
      goal.addScaledVector(right,-.1).addScaledVector(forward,.51);goal.y+=.13-.23*q;
    }
    left.lerp(goal,ramp(q,0,.24)*(1-ramp(q,.74,1)));
  }
}
