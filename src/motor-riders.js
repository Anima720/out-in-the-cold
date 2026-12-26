// Occupants stay in the existing Raider list, including the driver. Only
// their seated pose and the transition down to the snow are scripted.
import { G, THREE, V3, lerp, smooth } from './core.js';
import { J } from './humans.js';
import { H, seated } from './motor-kit.js';
import { driveCab, turnDriver, settleDriver } from './driver-motion.js';

const inverse=new THREE.Matrix4(),p=V3(),q=V3(),axis=V3(1,0,0);
export function board(v,r) {
  const h=r.h,d=r.ride;
  h.sit=seated(d.drv);
  if(d.drv)v.cabDriver=h;
  if(d.drv||v.kind==='suv') {
    h.noWeapon=true;
    if(!d.drv)h.grips={L:h.sit.barL,R:h.sit.barR};
  }
  const prior=h.onDeath;
  h.onDeath=part=>{
    prior?.(part);
    if(v.cabDriver===h)v.cabDriver=null;
    if(v.dead||d.st!=='ride')return;
    if(d.drv&&!v.arrived)v.braking=true;
    if(v.doors[d.ord]&&(d.drv||v.kind==='suv'))v.doors[d.ord].t0=Infinity;
    // Keep a seated casualty in the vehicle's frame while it brakes.
    // A wreck releases the constraint before the explosion impulse.
    inverse.copy(v.group.matrixWorld).invert();
    d.belt=h.j.map(j=>j.clone().applyMatrix4(inverse));
    d.fell=G.t;h.rag.asleep=true;h.noWeapon=true;h.sit=h.grips=null;
  };
}

export function holdCasualty(r,m) {
  const h=r.h,d=r.ride;
  if(!d.belt||h.removed||!h.rag)return;
  if(d.drv)return settleDriver(h,d,m);
  const u=smooth((G.t-d.fell)/.42);
  const anchor=d.belt[J.P];
  axis.set(Math.cos(d.ly),0,-Math.sin(d.ly));
  for(let i=0;i<h.j.length;i++){
    p.copy(d.belt[i]);
    if(i<=J.HR&&i!==J.P)p.sub(anchor).applyAxisAngle(axis,-.383*u).add(anchor);
    h.j[i].copy(p).applyMatrix4(m);
    h.rag.prev[i].copy(h.j[i]);
  }
  h.pos.copy(h.j[J.P]);h.pos.y-=.9;
  h.rag.asleep=true;
}

export function poseRoadPassenger(v,r,m) {
  const {ride:d,h}=r,{ls:o}=d,s=h.sit;
  // Passengers brace at the dash or on their thighs. The men in the bed
  // keep their rifles. Align both feet with the floor rather than world Y.
  if(d.drv)return driveCab(v,h,d,m);
  {
    const cs=Math.cos(d.ly),sn=Math.sin(d.ly);
    s.forward.set(-sn,0,-cs).transformDirection(m);s.up.set(0,1,0).transformDirection(m);
    const dz=v.kind==='suv' ? .356 : .434;
    s.footL.set(o.x-.178*cs-sn*dz,o.y-.395,o.z+.178*sn-cs*dz).applyMatrix4(m);
    s.footR.set(o.x+.178*cs-sn*dz,o.y-.395,o.z-.178*sn-cs*dz).applyMatrix4(m);
    if(h.grips) {
      s.barL.set(o.x-.144,o.y+.149,o.z-.345).applyMatrix4(m);
      s.barR.set(o.x+.163,o.y+.164,o.z-.296).applyMatrix4(m);
    }
  }
  const glance=.094*Math.sin(.996*G.t+d.ord*2.276)+.046*Math.cos(2.138*G.t+d.ord);
  // Brace against the vehicle's roll without making the whole squad move in sync.
  const sway=Math.sin(G.t*2.16+d.ord*1.84);
  s.lean=.037+.023*sway+.065*v.rig.steer*Math.sin(d.ly);
  if(h.grips)s.barR.addScaledVector(s.up,.012*sway);
  const ahead=Math.cos(.73*G.t+d.ord)*.238;
  const look=h.yaw+ahead+glance;
  h.aim.set(-Math.sin(look),-.027+.047*Math.cos(2.09*G.t+d.ord),-Math.cos(look)).normalize();
}

export function turnInSeat(v,h,d,m,t) {
  if(d.drv)return turnDriver(v,h,d,m,t);
  const truck=v.kind==='truck',duration=truck ? .51 : .393;
  const u=smooth(t/duration),a=-d.sx*H*u,s=h.sit,o=d.ls;
  const x=lerp(o.x,d.sx*(truck ? .931 : .758),u),z=o.z+u*.055;
  const cs=Math.cos(a),sn=Math.sin(a);
  s.seat.set(x,o.y-.056*u,z).applyMatrix4(m);
  h.pos.copy(s.seat);h.pos.y-=.9;
  s.forward.set(-sn,0,-cs).transformDirection(m);
  s.lean=.135+.168*u;
  if(!d.release){
    d.release=[s.barL.clone(),s.barR.clone(),s.footL.clone(),s.footR.clone()];
  }
  for(let i=0;i<2;i++){
    const sign=i?1:-1,outer=sign===d.sx;
    const grip=i?s.barR:s.barL,ankle=i?s.footR:s.footL;
    const reach=outer ? .278 : .157;
    p.set(x+sign*.22*cs-sn*reach,o.y+(outer ? .174 : .091),z-sign*.22*sn-cs*reach).applyMatrix4(m);
    grip.lerpVectors(d.release[i],p,smooth(1.87*u));
    const step=outer ? .362 : .273;
    q.set(x+sign*.174*cs-sn*step,o.y-(truck&&outer ? .628 : .392),z-sign*.174*sn-cs*step).applyMatrix4(m);
    ankle.lerpVectors(d.release[i+2],q,smooth(u*(outer?1.43:1.02)));
  }
  h.yaw=v.yaw+a;
  h.aim.set(-Math.sin(h.yaw),-.183-.126*u,-Math.cos(h.yaw)).normalize();
  return t>=duration;
}

// Physics raycasts against humans first. Return true only for a nearer
// crew hit that the visible glazing should not mask. A rocket step ends
// at the metal body, so it still delivers the normal vehicle impact.
export function throughGlass(v,o,d,lo,ld,entry,max,occupant) {
  if(v.dead)return false;
  const truck=v.kind==='truck',slope=truck ? .208 : .575;
  const winY=truck?2.329:1.494,winZ=truck?-3.074:-.862,w=truck?1.12:.932;
  const clear=t=>t>=entry-.082&&t<=max+.001&&Math.abs(lo.y+ld.y*t-winY)<.279;
  let ok=false;
  if(ld.z>0) {
    const t=(winZ+slope*(lo.y-winY)-lo.z)/(ld.z-slope*ld.y);
    const bonnet=truck ? 1.887 : 1.174;
    ok=lo.y+ld.y*entry>bonnet&&clear(t)&&Math.abs(lo.x+ld.x*t)<w-.047;
  }
  if(!ok&&Math.abs(ld.x)>1e-8){
    const t=(-Math.sign(ld.x)*w-lo.x)/ld.x,z=lo.z+ld.z*t;
    ok=clear(t)&&(truck ? z>-2.991&&z<-1.759 :
      (z>-.739&&z<.289)||(z>.466&&z<1.157)||(z>1.31&&z<2.072));
  }
  if(!ok&&!truck&&ld.z<0) {
    const t=(2.159-lo.z)/ld.z;
    ok=clear(t)&&Math.abs(lo.x+ld.x*t)<.835;
  }
  if(!ok)return false;
  for(const {h,ride} of v.pax) {
    if((truck&&!ride.drv)||!h.alive||!h.sit)continue;
    if(occupant!==undefined) {
      if(occupant===h)return true;
    }else{
      // A direct vehicle query can end at the exact human surface. Human
      // ray tests use a strict upper bound and first project onto the capsule
      // axis. Include its radius while probing, then enforce the original end.
      const hit=h.rayTest(o,d,max+.21);
      if(hit && hit.t<=max+1e-5)return true;
    }
  }
  return false;
}
