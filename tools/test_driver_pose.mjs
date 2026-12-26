// Exercise the production rig, avatar clips, palm IK and moving seat without WebGL.
// No canvas pixels are read. The review script checks the rendered cab in Chrome.
import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { G, THREE as T, V3, mulberry32 } from '../src/core.js';
import { initAvatars, AV } from '../src/avatars.js';
import { Human, J } from '../src/humans.js';
import { board, poseRoadPassenger, turnInSeat, holdCasualty, throughGlass } from '../src/motor-riders.js';
import { roadRig } from '../src/motor-vehicles.js';
import { runWheels } from '../src/motor-kit.js';

Math.random=mulberry32(10719);
const models = ['mm01','mm03','mm04'];
const data = name => readFileSync(new URL('../assets/' + name, import.meta.url), 'utf8');
globalThis.window = {__AV: Object.fromEntries(models.map(n=>[n,{mesh:data('avatars/'+n+'.json')}])),
  __AVANIM: JSON.parse(data('motion/anims.json'))};
globalThis.Image = class {};
const ctx = new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)})}, { get(o,k) {
  if(k in o) return o[k];
  return ()=>({ addColorStop() {} });
}});
globalThis.document = {createElement:()=>({getContext:()=>ctx})};
initAvatars();
G.stats = {kills:0};
G.scene = new T.Scene();
G.groundFn = ()=>0;
function human(name) {
  const model=AV.models[name];
  const h=Object.create(Human.prototype);
  Object.assign(h, {
    j:Array.from({length:19},()=>V3()),lj:Array.from({length:19},()=>V3()),pos:V3(),vel:V3(),yaw:0,
    aim:V3(0,0,-1),aimT:0,aimTarget:0,crouch:0,crouchT:0,phase:.29,flinch:0,flinchSide:1,recoil:0,
    alive:true,hp:100,noWeapon:false,headFwd:V3(),bodyFwd:V3(),weaponUp:V3(),heldL:V3(),heldR:V3(),
    firstPose:true,meleeT:-1,faction:'ru',av:{model,bones:model.bind.map(()=>({matrixWorld:new T.Matrix4()})),
      mesh:{position:V3()},bulk:1}
  });
  return h;
}
function cab(kind, model) {
  const rig=roadRig(kind), truck=kind==='truck';
  const v={kind,rid:truck?'truckW':'suvW',rig,group:rig.group,doors:rig.doors,v:10,vmax:12,s:0,L:170,
    pos:V3(),yaw:.72,pitch:.028,roll:-.016,at:0,pax:[]};
  const h=human(model),d={v,drv:true,ord:0,ls:truck?V3(-.566,1.71,-2.124):V3(-.42,.88,-.08),ly:0,
    sx:-1,go:truck ? .72 : .35,st:'ride',t:0};
  const r={ride:d,h};
  v.pax.push(r); board(v,r); v.doors[0].t0=d.go-.22;
  return {h,v,rig,d,r,truck};
}
const dt=1/60;
function tick(a, steer, speed=10) {
  G.t+=dt; G.dt=dt;
  const {v,d,h,r,rig}=a;
  rig.steer=steer;v.v=speed;
  v.s+=speed*dt;
  v.group.rotation.set(v.pitch,v.yaw,v.roll+steer*.063,'YXZ');
  v.group.position.set(12,0,-36+v.s*.7);
  runWheels(rig,v.s,steer);
  v.group.updateMatrixWorld(true);
  const m=v.group.matrixWorld;
  if (!h.alive) holdCasualty(r,m);
  else if (d.st==='ride') {
    h.sit.seat.copy(d.ls).applyMatrix4(m);
    h.pos.copy(h.sit.seat);h.pos.y-=.9;
    h.yaw=v.yaw; poseRoadPassenger(v,r,m);
  } else if (d.st==='turn') turnInSeat(v,h,d,m,d.t);
  h.update(dt);
  assert.ok(h.j.every(p=>p.toArray().every(Number.isFinite)));
}
function palm(h,side) {
  const i=side?13:9;
  return (side?h.av.model.off.palmR:h.av.model.off.palmL).clone().applyMatrix4(h.av.bones[i].matrixWorld);
}
function local(a,p) { return p.clone().applyMatrix4(a.v.group.matrixWorld.clone().invert()); }
function check(a) {
  const {h,d,v,r,rig,truck}=a;
  let maxPalm=0, maxRim=0,maxYaw=0,maxChest=0,minHead=3, maxHead=0;
  for(let frame=0;frame<570;frame++) {
    const steer=frame<310?0:.43*Math.sin((frame-310)*.043);
    tick(a,steer);
    if(frame<35)continue;
    for (let i=0;i<2;i++) {
      const target=i?h.sit.barR:h.sit.barL;
      const rim=target.clone().applyMatrix4(rig.wheel.matrixWorld.clone().invert());
      maxRim=Math.max(maxRim,Math.abs(Math.hypot(rim.x,rim.y)-rig.cab.r),Math.abs(rim.z));
      maxPalm=Math.max(maxPalm,palm(h,i).distanceTo(target));
    }
    if(frame<310) {
      const gaze=h.headFwd.clone().transformDirection(v.group.matrixWorld.clone().invert());
      maxYaw=Math.max(maxYaw,Math.abs(Math.atan2(-gaze.x,-gaze.z)));
      const chest=local(a,h.j[J.SR]).sub(local(a,h.j[J.SL]));
      maxChest=Math.max(maxChest,Math.abs(Math.atan2(-chest.z,chest.x)));
    }
    const y=local(a,h.j[J.Hc]).y;
    minHead=Math.min(minHead,y);maxHead=Math.max(maxHead,y);
  }
  for(let i=0;i<40;i++)tick(a,0);
  const before=local(a,h.j[J.Hc]);
  const point=V3(0,truck?2.41:1.56,-9).applyMatrix4(v.group.matrixWorld);
  const dir=h.j[J.Hc].clone().sub(point).normalize();
  const man=h.rayTest(point,dir,30);
  assert.equal(man?.part,'head');
  assert.ok(throughGlass(v,point,dir,local(a,point),dir.clone().transformDirection(v.group.matrixWorld.clone().invert()),3,man.t,h));
  h.hurt(16,dir,'arm',J.SL);
  let hitDrop=0,hitError=0;
  for(let i=0;i<62;i++) {
    tick(a,.12);
    hitDrop=Math.max(hitDrop,before.y-local(a,h.j[J.Hc]).y);
    hitError=Math.max(hitError,palm(h,0).distanceTo(h.sit.barL),palm(h,1).distanceTo(h.sit.barR));
  }
  assert.ok(h.alive&&h.sit&&v.cabDriver===h&&!v.braking);
  const chin=local(a,h.j[J.Hc]),left=local(a,h.j[J.HL]),right=local(a,h.j[J.HR]);
  h.hurt(500,dir,'head',J.Hc);
  assert.ok(!h.alive&&d.belt);
  for(let i=0;i<90;i++) tick(a,-.29,Math.max(0,9-i*.16));
  const slump=local(a,h.j[J.Hc]), release=Math.min(left.distanceTo(local(a,h.j[J.HL])),right.distanceTo(local(a,h.j[J.HR])));
  const anchor=local(a,h.j[J.P]).distanceTo(d.ls);
  const final=h.j.map(p=>local(a,p));
  for(let i=0;i<40;i++)tick(a,.31,0);
  const drift=Math.max(...h.j.map((p,i)=>local(a,p).distanceTo(final[i])));
  const fields={maxPalm,maxRim,maxYaw,maxChest,minHead,maxHead,hitDrop,hitError,slumpDrop:chin.y-slump.y,release,anchor,drift};
  console.log(v.kind,h.av.model.name,JSON.stringify(fields,(k,v)=>typeof v==='number'?+v.toFixed(4):v));
  return fields;
}
const results=[];
for (const kind of ['truck','suv']) for (const model of models) results.push(check(cab(kind,model)));
for(const f of results) {
  assert.ok(f.maxPalm<.014 && f.maxRim<.004,'both palms follow the steering rim');
  assert.ok(f.maxYaw>.55 && f.maxChest<.4,'mirror glance independent from shoulders');
  assert.ok(f.hitDrop>.025 && f.hitError<.028,'a glancing hit briefly ducks the driver without letting go');
  assert.ok(f.slumpDrop>.099 && f.release>.17,'head and hands settle independently after a lethal hit');
  assert.ok(f.anchor<.04 && f.drift<1e-5,'a stopped casualty stays belted without breathing or tracking the wheel');
}
function runExit(a) {
  const {h,v,d,truck}=a, duration=truck ? .51:.393, stepLength=truck ? .638:.516;
  const m=v.group.matrixWorld;
  for(let i=0;i<80;i++)tick(a,.16);
  for(let i=0;i<42;i++)tick(a,.12*(1-i/42),7*(1-i/42));
  v.arrived=true;
  let reach=0, ready=0;
  for(let f=0;f*dt<d.go;f++) {
    v.at=f*dt;
    const opened=Math.min(1,Math.max(0,(v.at-v.doors[0].t0)/.38));
    v.doors[0].g.rotation.y=-1.2*(1-(1-opened)**3);
    tick(a,0,0);
    reach=Math.max(reach,palm(h,0).distanceTo(h.sit.barL));
    ready=Math.max(ready,palm(h,1).distanceTo(h.sit.barR));
  }
  const hand=palm(h,0);
  d.st='turn';
  let seatSpeed=0,ankleStep=0;
  for (let t=dt;t<duration;t+=dt) {
    const previous=h.j[J.P].clone(), foot=h.j[J.AL].clone();
    d.t=t;tick(a,0,0);
    seatSpeed=Math.max(seatSpeed,h.j[J.P].distanceTo(previous));
    ankleStep=Math.max(ankleStep,h.j[J.AL].distanceTo(foot));
  }
  assert.ok(turnInSeat(v,h,d,m,duration+dt));
  const origin=V3(truck ? -1.02:-.767,truck?1.043:.239,d.ls.z+.068).applyMatrix4(m);
  const target=V3(truck ? -2.102:-1.69,0,d.ls.z+.233).applyMatrix4(m);
  target.y=0;
  h.sit=null; h.grips=null; h.crouch=.97; h.crouchT=.55; h.firstPose=true;
  v.cabDriver=null; d.st='jump';
  let snap=0,biggest=0,head=0,maxJ=-1,frame=-1;
  const previous=h.j.map(p=>p.clone());
  for(let i=0;i*dt<stepLength;i++) {
    const u=i*dt/stepLength;
    h.pos.lerpVectors(origin,target,u);
    h.pos.y=origin.y*(1-u*u*(3-2*u))+(truck ? .045:.066)*Math.sin(Math.PI*u);
    h.vel.subVectors(target,origin).multiplyScalar(1/stepLength).setY(0);
    if(u>.58)h.noWeapon=false;
    tick(a,0,0);
    for(let j=0;j<19;j++) {
      if(j===J.W0 || j===J.W1)continue;
      const dx=h.j[j].distanceTo(previous[j]);
      if(!i)snap=Math.max(snap,dx);
      if(j===J.Hc)head=Math.max(head,dx);
      if(dx>biggest){biggest=dx;maxJ=j;frame=i;}
      previous[j].copy(h.j[j]);
    }
  }
  console.log('step',v.kind,h.av.model.name,JSON.stringify({reach,ready,seatSpeed,ankleStep,snap,biggest,maxJ,frame,head},(k,x)=>typeof x==='number'?+x.toFixed(4):x));
  assert.ok(!h.noWeapon && !h.av.st.cabStep);
  assert.ok(hand.distanceTo(h.j[J.HL])>1.0);
  return {reach,ready,seatSpeed,ankleStep,snap,biggest,head};
}
const steps=[];
for(const kind of ['truck','suv']) for(const model of models) steps.push(runExit(cab(kind,model)));
for(const s of steps){
  assert.ok(s.snap<.015 && s.head<.09 && s.biggest<.16,'no jump of the head or body on leaving the seat');
  assert.ok(s.ready<.01 && s.reach<.01,'the opening hand never chases a door beyond its reach');
}
console.log('driver motion PASS');
