// A tail-rotor failure first bleeds speed in a banked orbit. Carry the
// remaining forward speed out over the perimeter before lift fully fails.
// Sample by elapsed time, so the impact point does not vary with frame rate.
import { V3, clamp, smooth } from './core.js';

export function spinOut(pos,velocity,side,ground){
  const start=pos.clone(),drift=velocity.clone().setY(0).clampLength(0,18);
  const sign=Math.sign(pos.x)||side;
  const end=V3(43*sign,0,-51); // far side of the two northern hangars
  if(pos.z>0)end.set(53*sign,0,48);
  if(Math.hypot(pos.x,pos.z)>82)end.set(pos.x+12*sign,0,pos.z-9);
  end.y=ground(end.x,end.z);
  const seconds=5.9+Math.min(1.2,start.distanceTo(end)/55);
  const radial=V3(0,0,-1);
  if(drift.lengthSq()>3)radial.set(-drift.z,0,drift.x).normalize().multiplyScalar(side);
  const lateral=V3(radial.z*side,0,-radial.x*side);
  function sample(t,p){
    const u=clamp(t/seconds,0,1),exit=smooth((u-.16)/.75);
    const a=(u*.83+u*u*.47)*Math.PI*2;
    const radius=(6.8+1.5*Math.sin(u*Math.PI))*(1-smooth((u-.5)/.46));
    p.lerpVectors(start,end,exit)
      .addScaledVector(drift,t*Math.exp(-1.24*t))
      .addScaledVector(radial,(Math.cos(a)-1)*radius)
      .addScaledVector(lateral,Math.sin(a)*radius*smooth(t*1.6));
    const dive=clamp((u-.52)/.48,0,1);
    const floor=ground(p.x,p.z);
    const height=start.y-3.6*u-1.47*Math.sin(u*Math.PI);
    p.y=Math.max(height,floor+13)*(1-dive*dive)+end.y*dive*dive;
    return {spin:side*(.85*t+.229*t*t),bank:side*(.54*smooth(t)+.66*dive+.11*Math.sin(t*3)),
      pitch:-.12*smooth(t)-.66*dive*dive,rate:Math.max(.13,1-.87*u*u-.22*u)};
  }
  return {end,seconds,sample};
}
// Both story aircraft keep their own shoot-down trigger, rope team and
// cleanup rules, but the flight and rotor rundown use the same clock.
export function loseLift(v,ground){
  const side=Math.sign(v.pos.x)||v.side||1;
  const path=spinOut(v.pos,v.vel,side,ground);
  v.falling={path,age:0,heading:v.yaw,bank:v.roll,tilt:v.pitch};
}
export function fallingPose(v,dt){
  const f=v.falling;
  const state=f.path.sample(f.age+=dt,v.pos);
  const ease=1-smooth(clamp(f.age,0,1));
  v.yaw=f.heading+state.spin;
  v.roll=f.bank*ease-state.bank;
  v.pitch=f.tilt*ease+state.pitch;
  v.snd?.setRate(Math.max(.4,state.rate));
  return dt*state.rate;
}
