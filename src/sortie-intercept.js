// Sight, re-attack and map symbols must agree on which targets a weapon
// can engage. Bombs continue to use the terrain prediction exclusively.
import { THREE as T, G, clamp } from './core.js';
import { ground5 } from './station.js';
import { rayBody } from './mobile-collision.js';

export function markable(mode,weapon,e){
  const h=e.h;
  return e.watch&&h?.alive&&!h.hidden&&!h.removed&&!h.sit&&!e.ride&&
    (!e.vehicle?.air||mode===10||mode===9&&weapon!==2);
}

const origin=new T.Vector3(),direction=new T.Vector3(),end=new T.Vector3();
const segmentStart=new T.Vector3(),offset=new T.Vector3();

// Trace direct fire through the full vehicle hull before the ground.
// An oblique rocket aimed at a turret otherwise flies through it to the
// snow behind the vehicle. Account for movement during the last frame.
function firstVehicle(active,from,to,sweep,onlyAir=false){
  let first=null,fraction=1;
  for(const vehicle of active){
    if(!vehicle.active||onlyAir&&!vehicle.air)continue;
    origin.copy(from);
    const body=vehicle.collider;
    if(sweep&&body?.frame===G.frame)origin.add(body.motion);
    const length=direction.subVectors(to,origin).length();
    if(length<1e-6)continue;
    const contact=rayBody(vehicle,origin,direction.multiplyScalar(1/length),length*fraction);
    if(contact){first=contact;fraction=contact.t/length;}
  }
  return first;
}

// The reticle has to be on the vehicle. During an assisted run a small
// tracking tolerance also accommodates lag in the pilot's pitch servo.
// Use measured velocity and a short, damped acceleration estimate. After release a
// turn or climb can still defeat the shot.
export function vehicleSolution(s,mode,f,weapon,camera){
  f.vehicleAim=false;
  const fleet=s.hostiles?.active;
  if(!fleet?.length||mode===8||mode===9&&f.weapon===2)return false;
  const eye=camera.position,ray=camera.getWorldDirection(direction);
  const range=f.impactDelay>0?eye.distanceTo(f.sight):1850;
  end.copy(eye).addScaledVector(ray,range);
  let target=firstVehicle(fleet,eye,end,false,mode!==9)?.mobile;
  if(!target&&mode===9&&!f.guard&&!f.extend&&!f.setting){
    const candidate=f.tracked?.vehicle;
    if(candidate?.active){
      const axis=camera.getWorldDirection(direction);
      const forward=offset.subVectors(candidate.pos,eye).dot(axis);
      if(forward>0&&forward<1850&&offset.addScaledVector(axis,-forward).lengthSq()<(forward*.014)**2)
        target=candidate;
    }
  }
  if(!target)return false;
  const {vel}=target;
  const pos=target.target.h.pos;
  const speed=weapon.speed||range/weapon.delay;
  let time=eye.distanceTo(pos)/speed;
  for(let i=0;i<2;i++){
    f.sight.copy(pos).addScaledVector(vel,time);
    // The observer's gun camera has no pilot track. It measures
    // velocity only, and a turning aircraft can still evade its shells.
    if(mode===9&&target.air&&target.accel&&f.tracked?.vehicle===target)f.sight.addScaledVector(target.accel,.34*time*Math.min(time,1.4));
    time=eye.distanceTo(f.sight)/speed;
  }
  f.impactDelay=time;
  f.shotSpeed=speed;
  f.vehicleAim=true;
  return target.air;
}

// A missed shot follows the same straight line past the prediction. It
// must not detonate in midair simply because its intended arrival time passed.
export function beyondTarget(from,to,speed){
  const near=direction.subVectors(to,from).length();
  direction.normalize();
  let distance=1850;
  if(direction.y<-.005){
    for(let i=0;i<3;i++){
      distance=clamp((from.y-ground5(to.x,to.z)-.14)/-direction.y,near+10,1850);
      to.copy(from).addScaledVector(direction,distance);
    }
  }else to.copy(from).addScaledVector(direction,distance);
  return distance/speed;
}

// Used both by visible tracers and by detached shots after handoff. Only
// an intersection on the distance actually travelled this tick is a hit.
export function intercept(s,q,previous){
  const fleet=s.hostiles?.active;
  if(!fleet?.length||!q.direct||q.t<=previous)return false;
  segmentStart.lerpVectors(q.from,q.to,Math.max(0,previous/q.duration));
  end.lerpVectors(q.from,q.to,Math.min(1,q.t/q.duration));
  const contact=firstVehicle(fleet,segmentStart,end,true);
  if(!contact)return false;
  q.to.copy(contact.point);
  return true;
}
