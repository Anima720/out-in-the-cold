// A short vault is a traversal of a particular low obstacle. Test a
// shoulder-wide channel and the landing before committing an actor to it.
import { G,V3,smooth,clamp,angDiff,yawOf } from './core.js';
import { rayBoxes,supportAt } from './physics.js';

const p=V3(),dir=V3(),origin=V3(),side=V3(),up=V3(0,1,0);
export function crossLow(e,goal,dt){
  const h=e.h;
  if(!goal||e.jugg||e.mel||e.ride||h.grips||h.deckWalker||h.stumble||!h.grounded||
      G.t<e.stepCheck||G.t<h.wound?.leg||h.vault||e.w?.gk==='dmr')return false;
  e.stepCheck=G.t+.185;
  const b=h.pos;
  dir.set(goal.x-b.x,0,goal.z-b.z);
  const length=dir.length();
  if(length<2.9)return false;
  dir.normalize();
  // Broken stride when a fallen soldier lies immediately in the path.
  if(G.t>=(h.stepNext||0)){
    for(let i=G.humans.length-1;i>=0;i--){
      const other=G.humans[i];
      if(other.alive||other.removed||other.hidden||!other.j)continue;
      p.subVectors(other.j[2],b);
      const ahead=p.dot(dir);
      if(ahead>.31&&ahead<1.35&&p.addScaledVector(dir,-ahead).lengthSq()<.37){
        h.stepNext=G.t+.83;h.stepOver=G.t+.53;break;
      }
    }
  }
  if(e.seen&&e.hasTok)return false;
  origin.copy(b);origin.y+=.46;
  const hit=rayBoxes(origin,dir,1.46,false);
  const box=hit?.box;
  if(!box||box===goal.box||box.inv||/fence|glass|sentry/.test(box.tag))return false;
  const height=box.max.y-b.y;
  if(height<.47||height>1.36||box.min.y>b.y+.16)return false;
  const dx=box.max.x-box.min.x,dz=box.max.z-box.min.z;
  if(Math.min(dx,dz)>1.18||Math.max(dx,dz)>5.1)return false;
  const axial=dx<dz?Math.abs(dir.x):Math.abs(dir.z);
  if(axial<.76)return false;
  const span=Math.min(dx,dz)/axial;
  const flight=hit.t+span+.71;
  if(flight>length-.12)return false;
  side.set(-dir.z,0,dir.x);
  const end=b.clone().addScaledVector(dir,flight);
  const y=supportAt(end.x,end.z,.35,b.y+.38,.64).y;
  if(!Number.isFinite(y)||Math.abs(y-b.y)>.34)return false;
  end.y=y;
  for(const offset of [-.32,0,.32]){
    p.copy(b).addScaledVector(side,offset);p.y=box.max.y+.07;
    for(const dy of [0,.54,1.23]){
      p.y=box.max.y+.07+dy;
      if(rayBoxes(p,dir,flight,false))return false;
    }
    p.copy(end).addScaledVector(side,offset);p.y+=.09;
    if(rayBoxes(p,up,1.69,false))return false;
  }
  if(G.humans.some(m=>m!==h&&m.alive&&!m.hidden&&m.pos.distanceToSquared(end)<.72)||
      G.player?.pos?.distanceToSquared(end)<1.44)return false;
  const nav=G.survival?.approaches;
  if(nav&&!nav.free(end.x,end.z))return false;
  // Don't skip a bend that led around a second obstacle.
  p.copy(end);p.y+=.55;
  if(rayBoxes(p,dir,length-flight,false))return false;
  h.vault={start:b.clone(),end,top:box.max.y+.055,axis:dir.clone(),length:flight,
    enter:Math.max(0,hit.t-.36),exit:Math.min(flight,hit.t+span+.36),
    hand:b.clone().addScaledVector(dir,hit.t+.12).addScaledVector(side,-.16),
    u:0,duration:.58+.19*height+.058*flight,k:0};
  h.vault.hand.y=box.max.y+.042;
  h.grounded=false;
  e.path=[{x:goal.x,z:goal.z}];
  return crossing(e,dt);
}

export function crossing(e,dt){
  const h=e.h,v=h.vault,u=v.u=Math.min(1,v.u+dt/v.duration);
  const lift=smooth(u/.35),land=smooth((u-.65)/.35);
  const k=v.k=lift*(1-land);
  const d=u<.35?v.enter*lift:u>.65?v.exit+(v.length-v.exit)*land:
    v.enter+(v.exit-v.enter)*smooth((u-.35)/.3);
  h.pos.copy(v.start).addScaledVector(v.axis,d);
  h.pos.y=v.start.y+(v.top-v.start.y)*lift+(v.end.y-v.top)*land+.13*Math.sin(Math.PI*u);
  h.vel.copy(v.axis).multiplyScalar(v.length/v.duration);
  h.crouchT=.24+.72*k;h.aimTarget=.1;h.coverDuck=h.coverLean=0;
  h.aim.copy(v.axis);h.yaw+=clamp(angDiff(h.yaw,yawOf(v.axis)),-7*dt,7*dt);
  if(u>=1){
    h.pos.copy(v.end);h.vault=null;h.grounded=true;
    h.vel.setScalar(0);e.stepCheck=G.t+1;
    if(e.watch){e.watch.anchorWalk.copy(h.pos);e.watch.travel=0;}
  }
  return true;
}
