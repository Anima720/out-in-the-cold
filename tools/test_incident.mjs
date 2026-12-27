import assert from 'node:assert/strict';
import * as T from 'three';
import { IncidentLights } from '../src/incident.js';

const rig=new IncidentLights(),cam=new T.PerspectiveCamera(),scene=new T.Scene();
cam.position.set(3,1,4);cam.rotation.y=Math.PI/2;cam.updateMatrixWorld();
const room=new T.Group(),lamp=new T.PointLight(0xffffff,4,5,2);
room.position.set(1,1,3);lamp.position.set(-1,1,1);
room.add(lamp);scene.add(room);
const sample=(level=1,scale=1)=>{
  scene.updateMatrixWorld();
  rig.sample(scene,cam,level,scale);
  return rig.slots.slice(0,rig.uniforms.activeLamps.value);
};
const check=(pos,x,y,z,w)=>{
  assert.ok(Math.hypot(pos.x-x,pos.y-y,pos.z-z,pos.w-w)<1e-5);
};
assert.equal(sample().length,1);
check(rig.slots[0],0,1,-3,4);
assert.ok(Math.abs(rig.limit.x-.04)<1e-6);
lamp.position.z=2;
check(sample()[0],-1,1,-3,4);
check(sample(1,.5)[0],-.5,.5,-1.5,1);
assert.ok(Math.abs(rig.limit.x-.16)<1e-6);
room.visible=false;assert.equal(sample().length,0);
room.visible=true;lamp.layers.set(1);assert.equal(sample().length,0);
lamp.layers.set(0);lamp.intensity=0;assert.equal(sample().length,0);
lamp.intensity=10;room.removeFromParent();assert.equal(sample().length,0);
scene.add(room);
for(let i=0;i<6;i++){
  const q=new T.PointLight(0xffffff,10+i,9,2);
  q.position.copy(lamp.position);
  room.add(q);
}
assert.deepEqual(sample(2).map(q=>Math.round(q.w)).sort(),[12,13,14,15]);
rig.reset();
assert.equal(rig.bank.length,0);
assert.equal(rig.uniforms.activeLamps.value,0);
assert.equal(sample(2).length,4);
rig.sample(new T.Scene(),cam,2);
assert.equal(rig.bank.length,0);
assert.equal(rig.uniforms.activeLamps.value,0);
console.log('PASS local sockets, camera and film scale, occluded groups, broken fixtures, capped overlap, re-entry');
