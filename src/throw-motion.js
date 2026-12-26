// Two independently articulated wrists. All targets here are in the
// 50-degree viewmodel camera, in metres. The release is sampled again at
// its exact time, so a long frame can't launch from the follow-through.
import { THREE, V3, smooth, clamp, lerp } from './core.js';
import { Builder } from './geom.js';
import { hand } from './hands.js';
import { rigArm, freeWrist } from './hand-motion.js';
import { makeFrag } from './frag-model.js';
import { READY, SNATCH, RETURN } from './throw-clock.js';

const p=V3(),angles=V3(),delta=V3(),spin=new THREE.Euler(0,0,0,'YXZ');
const ramp=(t,a,b)=>smooth(clamp((t-a)/(b-a),0,1));
const group=(name,parent)=>{const g=new THREE.Group();g.name=name;parent?.add(g);return g;};

export function buildThrowArm(vm){
  const pivot=group('Overhand'),left=group('Toss',pivot),right=group('Pull',pivot);
  const {body:nade,ring,lever}=makeFrag(vm);
  pivot.add(nade);
  const loop=ring.position.clone();
  const b=new Builder();
  // Index high, little finger under the lower half, thumb across the cap.
  hand(b,{side:'L',tag:'nade',palm:[-.031,-.005,.004],fwd:[.15,.17,-1],up:[-1,-.22,-.2],
    grip:[{cap:[[0,-.006,0],[0,.006,0],.031]}],
    curl:[[1.5,1.61,.84],[1.52,1.62,.89],[1.58,1.65,.93],[1.6,1.63,.96]],
    spread:.37,thumb:{path:[[-.020,.026,.04],[.012,.0195,.0405],[.026,.011,.03]]},
    // Continue the cloth past the elbow during full extension. The
    // anatomical anchor, watch and finger contacts stay in place.
    elbow:[-.226,-.185,.258],sleeveTail:.18});
  rigArm(b,vm,left);
  const k=new Builder();
  // Locate the curved index by its baked fingertip position. This
  // keeps the loop captured while the right wrist twists and draws away.
  const hook=hand(k,{side:'R',tag:'loopPull',palm:[.102,.007,.065],fwd:[-.83,.15,-.57],up:[.54,.55,-.71],
    grip:false,curl:[[.42,.81,.47],[1.24,1.42,.65],[1.30,1.5,.7],[1.35,1.5,.75]],
    spread:.36,thumb:{dir:[-.79,-.67,-.4],bend:[.12,.56,.44]},elbow:[.304,-.197,.258]});
  rigArm(k,vm,right);
  const tip=hook.tips[0];
  const glove=left.getObjectByName('glove.nade');
  return {pivot,nade,ring,lever,loop,left,right,glove,tip,
    launch:V3(),rotation:new THREE.Quaternion(),lower:0};
}

// Non-uniform Hermite tangents carry momentum through the keyframes
// without a stop at each key. End points have zero velocity.
function track(out,k,t){
  if(t<=k[0][0])return out.fromArray(k[0],1);
  const last=k.length-1;
  if(t>=k[last][0])return out.fromArray(k[last],1);
  let i=1;while(k[i][0]<t)i++;
  const a=k[i-1],b=k[i],l=k[i-2],r=k[i+1],dt=b[0]-a[0],u=(t-a[0])/dt;
  for(let j=1;j<4;j++){
    const m0=l?(b[j]-l[j])*dt/(b[0]-l[0]):0;
    const m1=r?(r[j]-a[j])*dt/(r[0]-a[0]):0;
    out.setComponent(j-1,lerp(a[j],b[j],u*u*(3-2*u))+u*(1-u)*((1-u)*m0-u*m1));
  }
  return out;
}
const draw=[[0,-.19,-.48,-.215],[.109,-.148,-.242,-.304],[.186,-.093,-.131,-.35],
 [.238,-.066,-.096,-.343],[.286,-.058,-.093,-.341],[.329,-.086,-.103,-.36],[READY,-.118,-.099,-.35]];
const turn=[[0,.05,-.58,-.22],[.179,.2,-.25,-.135],[.262,.16,-.13,-.078],
 [.323,.237,-.21,.046],[READY,.23,-.346,.067]];
const swing=[[0,-.118,-.099,-.35],[.34,-.235,-.04,-.268],[.55,-.25,.025,-.285],
 [.78,-.177,.062,-.399],[1,-.077,.027,-.55],[1.16,-.016,-.054,-.581],
 [1.39,.036,-.173,-.538],[1.78,.016,-.326,-.422],[2.12,-.103,-.48,-.319]];
const roll=[[0,.23,-.346,.067],[.46,.52,-.56,.39],[.71,.29,-.29,.186],
 [1,-.212,.084,-.394],[1.26,-.437,.206,-.954],[1.8,-.47,.285,-1.10],[2.12,-.26,.12,-.32]];
const grab=[[0,-.18,-.54,-.22],[.074,-.137,-.221,-.343],[.132,-.168,-.081,-.342]];
const hook=[[0,.167,-.32,.02],[.127,.118,-.21,.018],[.186,.047,-.063,.017],[.229,0,0,0],
 [.26,0,0,0],[.291,.018,.003,.001],[.319,.12,-.008,.025],[.353,.312,-.127,.073],[.385,.454,-.255,.106]];
const extension=new THREE.Quaternion();
function pose(r,s,t){
  const back=s.back;
  const u=back?(t-.132)/(SNATCH-.132):s.freed?(t-s.letGo)/(s.toss-s.letGo):0;
  const k=s.heat;
  const wait=back?0:Math.min(t,s.letGo)-READY;
  const a=back?0:ramp(t,.267,READY);
  const c=clamp(u,0,1);
  const damp=1-c*c*(3-2*c);
  if(t<(back?.132:READY)){
    track(p,back?grab:draw,t);track(angles,turn,back?t*READY/.132:t);
  }else{
    // Longer holds bring the elbow farther back. The grenade does not
    // cross the reticle until the fingers have started to open.
    const time=t>=s.toss?1+(t-s.toss)*6.1:c;
    track(p,swing,time);track(angles,roll,time);
    if(back)p.addScaledVector(delta.set(-.05,.018,.008),damp);
  }
  if(!back){
    const ease=a*damp, w=Math.max(0,wait),idle=ramp(w,0,.28)*ease;
    p.x-=.07*k*ease+.004*Math.sin(3.3*w)*idle;
    p.y+=.053*k*ease+.004*Math.sin(5.5*w)*idle;
    p.z+=.024*k*ease+.003*Math.sin(4.7*w)*idle;
    angles.z+=.15*k*ease+.016*Math.sin(4.3*w)*idle;
  }
  spin.set(angles.x,angles.y,angles.z);
  r.left.position.copy(p);r.left.quaternion.setFromEuler(spin);
  r.nade.position.copy(p);r.nade.quaternion.copy(r.left.quaternion);
  if(t===s.toss){
    r.launch.copy(p);r.rotation.copy(r.left.quaternion);
  }
}

export function moveThrowArm(r,s,t,cam,hidden){
  const back=s.back,after=t-s.toss,entry=back?.074:.124;
  r.lower=Math.min(ramp(t,0,entry),1-ramp(after,.226,RETURN));
  // Hand the frame from the rifle to the prop below the camera's lower
  // edge. Only the tossing wrist can appear at or after wind-up, including
  // a tap where all four beats go by in a fraction of a second.
  r.pivot.visible=!hidden && t>entry && after<.206;
  r.ring.visible=r.right.visible=r.pivot.visible && !back && t<READY;
  if(s.release)pose(r,s,s.toss);
  if(!r.pivot.visible)return;
  pose(r,s,t);
  r.nade.visible=after<0;
  r.lever.visible=!back;
  r.lever.rotation.z=-.24*ramp(after,-.012,0);
  if(r.right.visible){
    track(delta,hook,t);
    const twist=ramp(t,.264,.368);
    extension.setFromEuler(spin.set(-.18*twist,-.29*twist,-.21*twist));
    r.ring.quaternion.copy(extension);
    r.ring.position.copy(r.loop).add(delta);
    r.right.position.copy(r.tip).negate().applyQuaternion(extension).add(r.ring.position)
      .applyQuaternion(r.left.quaternion).add(p);
    r.right.quaternion.copy(r.left.quaternion).multiply(extension);
    freeWrist(r.right,cam,.66*(1-ramp(t,.165,.246)),false);
  }
  const open=ramp(after,-.021,.035)*(1-.36*ramp(after,.099,.196));
  freeWrist(r.left,cam,open,true);
}
