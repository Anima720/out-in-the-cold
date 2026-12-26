// Draw, pull and wind-up overlap. Releasing early queues a quick toss,
// holding the key after the draw pins the pose, never the simulation.
import { clamp, smooth } from './core.js';

export const READY=.386, SNATCH=.246, RETURN=.425;
const power=t=>smooth(clamp((t-.105)/.91,0,1));

export function beginCast(w,epoch,back=null) {
  w.throwT=0;w.thrown=false;w.throwCharge=null;w.tb=back;
  w.cast={epoch,back:!!back,freed:!!back,heat:0,letGo:back?0:Infinity,
    toss:back?SNATCH:Infinity,pull:false,whoosh:false};
}
export function clearCast(w) {
  // A snatched grenade already exists in the world. A cutscene or a
  // death must never delete it, spawn a second one or restart its fuse.
  if(w.tb?.held){
    const n=w.tb;
    n.held=false;n.rest=false;n.onGround=false;n.owner='enemy';
    n.g.visible=true;n.vel.set(0,0,0);
  }
  w.throwT=-1;w.throwCharge=null;w.thrown=false;w.tb=null;w.cast=null;
  const arm=w.throwArm;
  if(arm){arm.pivot.visible=false;arm.lower=0;}
}
export function stepCast(w,dt,held,epoch) {
  const a=w.cast;
  if(!a||w.throwT<0){clearCast(w);return null;}
  // Blur, pointer-loss, switching UI and explicit input resets are not a
  // release gesture. Preserve an unspent grenade and require a fresh press.
  if(!a.back&&!w.thrown&&a.epoch!==epoch){clearCast(w);return null;}
  const was=w.throwT;
  const t=w.throwT+=dt;
  if(!a.freed){
    if(!held){
      a.freed=true;a.letGo=Math.max(READY,was);
      a.toss=a.letGo+.157-.023*a.heat;
      w.throwCharge=null;
    }else{
      a.heat=power(t);
      if(t>.108)w.throwCharge=a.heat;
    }
  }
  if(t>=a.toss+RETURN&&w.thrown){clearCast(w);return null;}
  a.pull=!a.back&&was<.302&&t>=.302;
  a.whoosh=was<a.toss-.078&&t>=a.toss-.078;
  a.release=!w.thrown&&t>=a.toss;
  return a;
}
