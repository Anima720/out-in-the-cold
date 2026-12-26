// Local-space cab choreography for reinforcement trucks and SUVs. The road rig owns
// the steering and door transforms. These routines only pose the existing occupants.
import { G, THREE, V3, clamp, damp, lerp, smooth } from './core.js';
import { J } from './humans.js';
import { driveSeat, H } from './motor-kit.js';

const X = V3(1,0,0), Y = V3(0,1,0), Z = V3(0,0,1);
const a = V3(), b = V3(), c = V3(), side = V3();
const torso = new THREE.Quaternion(), roll = new THREE.Quaternion();

function roadState(v,h) {
  let hash=0;
  for (const ch of v.rid || v.kind) hash=(hash*31+ch.charCodeAt(0))>>>0;
  return { born:G.t, last:G.t, phase:hash%101/101, speed:v.v, brake:0, twist:0,
    roll:0, duck:0, hit:h.hitSeq||0, struck:-1e6, strain:0, handed:0 };
}

// The glance has a short acquisition, a hold, then a slightly slower return to the road.
function glance(t) {
  return smooth(t/.18)*(1-smooth((t-.356)/.273));
}
function look(h,m,yaw,pitch) {
  h.aim.set(-Math.sin(yaw)*Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw)*Math.cos(pitch));
  h.aim.transformDirection(m);
  // Human.animate halves vertical aim for a rifleman's head.
  h.aim.y*=2;
  h.aim.normalize();
}

export function driveCab(v,h,d,m) {
  const s=h.sit, o=d.ls, rig=v.rig, truck=v.kind==='truck', parked=v.arrived;
  driveSeat(rig,h,o.x,o.y,o.z);
  const state=s.cabPose || (s.cabPose=roadState(v,h));
  const now=G.t, elapsed=now-state.born, dt=clamp(now-state.last,0,.1);
  if (dt>0) {
    const braking=clamp((state.speed-v.v)/(dt*5),0,1);
    state.brake=damp(state.brake,braking,braking>state.brake?14:6,dt);
    state.speed=v.v; state.last=now;
  }
  const wheel=rig.wheel.matrixWorld, rim=rig.cab.r;
  const moving=clamp(v.v/7,0,1), steer=rig.steer, bend=clamp(steer/.43,-1,1);
  const phase=state.phase*6.28, cycle=(elapsed+state.phase*.68)%8.7;
  const breath=Math.sin(elapsed*2.18+phase);
  const bounce=moving*Math.sin(v.s*1.85+phase*.28);
  const check=parked ? 0 : (glance(cycle-1.46)-glance(cycle-5.91))*(1-.97*Math.abs(bend));
  const door=parked ? smooth(v.at/(d.go*.77)) : 0;
  const traffic=parked ? 0 : moving*(.031*Math.sin(elapsed*2.317+phase)+.019*Math.sin(elapsed*4.008));
  if (state.hit!==(h.hitSeq||0)) {
    state.hit=h.hitSeq||0; state.struck=now;
    state.strain=clamp((h.hitInfo?.dmg||16)/25,.72,1.08);
    state.handed=h.hitInfo?.joint===J.SL || h.hitInfo?.joint===J.EL || h.hitInfo?.joint===J.HL ? -1 : 1;
  }
  // Retain the existing impact spring. A voluntary tuck follows the initial recoil.
  const since=now-state.struck;
  const duck=state.duck=state.strain*smooth(since/.104)*(1-smooth((since-.146)/.41));
  const sight=steer*1.23 + traffic + (truck ? .835:.952)*check + door*.72;
  const down=.017 + .123*Math.abs(check) + door*.201 + .236*duck;
  look(h,m,sight*(1-.36*duck),-down+.014*breath-.012*bounce);
  state.twist=steer*.34+.129*check+.021*breath+.183*door;
  state.roll=.086*bend*moving+.017*breath+.017*bounce-.055*door-.049*duck*state.handed;
  s.lean=(truck ? .147:.187)+.016*breath+.014*bounce+.073*state.brake+
    .041*Math.abs(bend)+.184*duck+.076*door;
  s.seat.addScaledVector(s.up,.0026*breath-.0055*bounce-.006*state.brake)
    .addScaledVector(s.forward,.011*state.brake);
  h.pos.copy(s.seat); h.pos.y-=.9;

  // Each palm follows a point on the physical rim. Slightly offset resting angles
  // keep the wrists relaxed. The raised hand's clavicle can reach forward in avatars.js.
  const left=.254+.027*bend, right=.212-.024*bend;
  s.barL.set(-rim*Math.cos(left),rim*Math.sin(left),0).applyMatrix4(wheel);
  s.barR.set(rim*Math.cos(right),rim*Math.sin(right),0).applyMatrix4(wheel);
  // The heels are behind the dashboard's pedals. A braking foot plants further inboard.
  s.footL.set(o.x-.161,rig.cab.y-.618,rig.cab.z+.028).applyMatrix4(m);
  s.footR.set(o.x+.16-.072*state.brake,rig.cab.y-.621-.018*state.brake,
    rig.cab.z+.029-.037*state.brake).applyMatrix4(m);
  if (!parked) return;
  // Start the door pull before the hinge swings. The other hand braces on the wheel.
  const hinge=v.doors[0].g;
  const grasp=smooth((v.at-Math.max(0,d.go-.492))/Math.min(.247,d.go-.162));
  const width=truck?1.168:.963;
  a.set(.117,(truck?2.019:1.169)-.117,width*.5-.082).applyQuaternion(hinge.quaternion)
    .add(hinge.position);
  // Release the moving latch before it carries the hand beyond the driver's reach.
  const release=smooth((Math.abs(hinge.rotation.y)-.18)/.621);
  a.lerp(b.set(hinge.position.x,o.y+.183,o.z-.068),release).applyMatrix4(m);
  s.barL.lerp(a,grasp).addScaledVector(s.up,Math.sin(Math.PI*grasp)*.074);
}

export function turnDriver(v,h,d,m,t) {
  const truck=v.kind==='truck', duration=truck ? .51:.393;
  const f=clamp(t/duration,0,1), u=smooth(f), o=d.ls, s=h.sit;
  const state=s.cabPose || (s.cabPose=roadState(v,h));
  const start=d.departure || (d.departure={
    contacts:[s.barL.clone(),s.barR.clone(),s.footL.clone(),s.footR.clone()],
    aim:h.aim.clone(),seat:s.seat.clone(),lean:s.lean,twist:state.twist,roll:state.roll,duck:state.duck
  });
  // The leading boot crosses the sill before the pelvis leaves the cushion.
  const pivot=H*smooth((f-.036)/.95), step=smooth((f-.054)/.742), follow=smooth((f-.251)/.749);
  const x=truck ? -.981:-.757, z=o.z+.061;
  a.set(x,o.y-(truck ? .042:.017),z).applyMatrix4(m);
  s.seat.lerpVectors(start.seat,a,smooth((f-.028)/.958)).addScaledVector(s.up,.031*Math.sin(Math.PI*u));
  h.pos.copy(s.seat); h.pos.y-=.9;
  s.forward.set(-Math.sin(pivot),0,-Math.cos(pivot)).transformDirection(m);
  s.lean=lerp(start.lean,.22,u)+.136*Math.sin(Math.PI*u);
  state.twist=start.twist*(1-u)+.171*Math.sin(Math.PI*u);
  state.roll=start.roll*(1-u)+.093*Math.sin(Math.PI*u);
  state.duck=start.duck*(1-u);
  h.yaw=v.yaw+pivot;
  look(h,m,H,-.196);
  h.aim.lerpVectors(start.aim,h.aim,smooth(f/.74)).normalize();

  // Let go of the swinging door, plant a palm on the seat edge and transfer
  // weight to the high hand on the forward frame. The legs clear in sequence.
  a.set(truck ? -1.087:-.87,o.y+.097,o.z+.291).applyMatrix4(m);
  s.barL.lerpVectors(start.contacts[0],a,smooth(f/.815)).addScaledVector(s.up,.09*Math.sin(Math.PI*u));
  a.set(truck ? -1.118:-.932,o.y+.344,truck ? -2.78 : -.568).applyMatrix4(m);
  s.barR.lerpVectors(start.contacts[1],a,smooth((f-.139)/.732)).addScaledVector(s.up,.078*Math.sin(Math.PI*follow));
  a.set(truck ? -1.309:-1.041,truck?1.081:.472,o.z+.195).applyMatrix4(m);
  s.footL.lerpVectors(start.contacts[2],a,step).addScaledVector(s.up,.093*Math.sin(Math.PI*step));
  a.set(truck ? -1.163:-.957,truck?1.237:.448,o.z-.112).applyMatrix4(m);
  s.footR.lerpVectors(start.contacts[3],a,follow).addScaledVector(s.up,.068*Math.sin(Math.PI*follow));
  if (f<1) return false;
  beginStep(h,truck);
  return true;
}

// Capture the last seated pose only once. Roll each bone into the walking pose in
// parent space, so a moving elbow or knee keeps its segment length across the hand-off.
const inv = new THREE.Quaternion();
function beginStep(h,truck) {
  const av=h.av, st=av?.st;
  if (!st || !av.model.par || !st.w) return;
  const parents=av.model.par;
  const local=st.P.map((p,i)=>i===0?p.clone():
    p.clone().sub(st.P[parents[i]]).applyQuaternion(inv.copy(st.Q[parents[i]]).invert()));
  st.cabStep={blend:blendCabStep,parents,local,q:st.Q.map(q=>q.clone()),base:V3(),t:0,duration:truck ? .407:.342};
  st.arms=0;
}

function blendCabStep(st,h,dt) {
  const {P,Q,cabStep:step}=st;
  if (!step.t) step.base.copy(h.pos);
  const u=smooth((step.t+=dt)/step.duration);
  if (u>=1 || h.sit || !h.alive) { st.cabStep=null; return; }
  for (let i=P.length-1;i>0;i--) {
    const parent=step.parents[i];
    P[i].sub(P[parent]).applyQuaternion(inv.copy(Q[parent]).invert());
    P[i].lerpVectors(step.local[i],P[i],u);
  }
  a.subVectors(h.pos,step.base).add(step.local[0]);
  P[0].lerpVectors(a,P[0],u);
  for (let i=0;i<P.length;i++) {
    const parent=step.parents[i];
    Q[i].slerp(step.q[i],1-u);
    if (i) P[i].applyQuaternion(Q[parent]).add(P[parent]);
  }
}

function armAtRest(j,belt,left,w) {
  const S=left?J.SL:J.SR, E=left?J.EL:J.ER, W=left?J.HL:J.HR, sign=left ? -1:1;
  const upper=belt[S].distanceTo(belt[E]), lower=belt[E].distanceTo(belt[W]);
  // Release the rim before dropping down beside the thighs. Constrain the elbow
  // between the moving shoulder and wrist, including the initial bend direction.
  a.set(sign*(left ? .244:.181),left ? .038:.082,left ? -.163:-.329).add(j[J.P]);
  j[W].lerpVectors(belt[W],a,w);
  j[W].z+=.093*Math.sin(w*Math.PI);
  b.subVectors(j[W],j[S]);
  const dist=clamp(b.length(),Math.abs(upper-lower)+.001,Math.max(.002,upper+lower-.001));
  b.normalize();
  const k=(upper*upper-lower*lower+dist*dist)/(2*dist);
  c.subVectors(belt[E],belt[S]).normalize().lerp(side.set(sign*.55,-.89,.21),w);
  c.addScaledVector(b,-b.dot(c)).normalize();
  j[E].copy(j[S]).addScaledVector(b,k).addScaledVector(c,Math.sqrt(Math.max(0,upper*upper-k*k)));
  j[W].copy(j[S]).addScaledVector(b,dist);
}

export function settleDriver(h,d,m) {
  const t=Math.max(0,G.t-d.fell), j=h.j, belt=d.belt;
  if (d.v.arrived && d.stopAt==null) d.stopAt=t;
  const stop=t-(d.stopAt??1e6);
  const settle=smooth((t-.074)/.37)*(1-smooth((t-.44)/.299));
  const jolt=.043*smooth(stop/.097)*(1-smooth((stop-.1)/.191));
  const fall=.347*smooth(t/.51)+.072*settle+jolt;
  torso.setFromAxisAngle(X,-fall).premultiply(roll.setFromAxisAngle(Z,.148*smooth((t-.09)/.48)));
  const pelvis=belt[J.P];
  for(let i=0;i<j.length;i++) {
    j[i].copy(belt[i]);
    if ((i<=J.SR && i!==J.P) || i===J.W0 || i===J.W1)
      j[i].sub(pelvis).applyQuaternion(torso).add(pelvis);
  }
  const drop=smooth((t-.052)/.397);
  j[J.Hc].sub(j[J.Ne]).applyAxisAngle(X,-.597*drop-.061*settle)
    .applyAxisAngle(Y,.107*drop).add(j[J.Ne]);
  armAtRest(j,belt,true,smooth((t-.042)/.369));
  armAtRest(j,belt,false,smooth((t-.092)/.462));
  for (let i=0;i<j.length;i++) {
    j[i].applyMatrix4(m);
    h.rag.prev[i].copy(j[i]);
  }
  h.pos.copy(j[J.P]); h.pos.y-=.9;
  h.rag.asleep=true;
}
