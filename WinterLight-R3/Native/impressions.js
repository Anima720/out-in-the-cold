// Sole impressions are a rendering effect. Observe R2's existing footstep
// and IK contacts without mutating a movement, sound or combat decision.
import {G} from './core.js';
import {groundY,groundMat} from './physics.js';
let revision=0,waiting=[],seen=new WeakMap();
const rail=()=>G.lvl===2?G.s:0;
const frost=()=>G.state==='play'&&G.lvl!==1&&G.lvl!==40&&!G.coldRoad&&G.north?.zone!=='pump'&&!G.opening;
export function clearSnow(){
 revision++;waiting.length=0;seen=new WeakMap();
}
function press(x,y,z,yaw,right,force){
 if(waiting.length>=96||!Number.isFinite(x+y+z+yaw)||y< -120||y>500)return;
 const snow=groundY(x,z);
 if(!Number.isFinite(snow)||Math.abs(y-snow)>.125)return;
 if(G.lvl===2&&groundMat(x,z)!=='snow')return;
 waiting.push([x,snow,z-rail(),yaw,right,force,G.t]);
}
export function boot(P,loud){
 if(!frost()||!P.alive||P.onTrain||P.mounted)return;
 const x=P.pos.x,z=P.pos.z,ss=Math.sin(P.yaw),cs=Math.cos(P.yaw);
 const gap=P.crouched?.149:.104;
 const stamp=(side,power)=>{
  const sign=side?1:-1;
  press(x+sign*gap*cs-.067*ss,P.pos.y,z-sign*gap*ss-.067*cs,P.yaw-.094*sign,side,power);
 };
 const foot=+!!P.foot;
 stamp(foot,loud>1.3?1.13:P.sprinting?1.06:.99);
 if(loud>1.3)stamp(1-foot,.94);
}
export function followSnow(v,eye){
 if(!frost()){waiting.length=0;return}
 const offset=rail();
 for(const h of G.humans){
  const feet=h.av?.st?.feet;
  if(!feet||h.hidden||!h.alive||h.removed||h.sit||h.vault||h.noSteps||h.firstPose||h.pos.distanceToSquared(eye)>461)continue;
  if(!h.onGround&&G.lvl===2)continue;
  for(let side=0;side<2;side++){
   const f=feet[side];if(!f.locked)continue;
   const a=f.pivotH,b=f.pivotT;
   const x=(a.x+b.x)*.5,z=(a.z+b.z)*.5;
   const before=seen.get(f);
   if(before&&(x-before[0])**2+(z-offset-before[1])**2<.173**2)continue;
   seen.set(f,[x,z-offset]);
   press(x,h.pos.y,z,Math.atan2(a.x-b.x,a.z-b.z),side,.91);
  }
 }
 v.treads=[revision,G.lvl,G.north?.zone||'',offset,waiting];
 waiting=[];
}
