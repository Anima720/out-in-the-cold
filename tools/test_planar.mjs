import assert from 'node:assert/strict';
import * as T from 'three';
import { Planar } from '../src/planar.js';

const eye=new T.PerspectiveCamera(46,16/9,.1,4600);
const rig=new Planar(),n=new T.Vector3(),p=new T.Vector3(),v=new T.Vector3();
const plane=new T.Plane();
for(let i=0;i<70;i++){
  const t=i*.27;
  n.set(.152*Math.sin(t),1,.116*Math.cos(t)).normalize();
  p.set(Math.sin(t)*25,Math.sin(t*3)*12,Math.cos(t)*53);
  plane.setFromNormalAndCoplanarPoint(n,p);
  eye.position.set(73*Math.sin(t),11+Math.cos(t)*3,48*Math.cos(t)).add(p);
  eye.lookAt(p);eye.rotateZ(.071*Math.sin(t));eye.updateMatrixWorld();
  assert.ok(rig.project(eye,p,n));
  const dist=plane.distanceToPoint(eye.position);
  assert.ok(Math.abs(plane.distanceToPoint(rig.camera.position)+dist)<1e-7);
  const left=new T.Vector3().crossVectors(n,eye.position.clone().sub(p)).normalize();
  for(let j=-2;j<=2;j++){
    const on=p.clone().addScaledVector(left,j*1.81);
    const q=on.clone().project(eye);
    v.copy(on).applyMatrix4(rig.vp);
    assert.ok(Math.abs(q.x+v.x)+Math.abs(q.y-v.y)<.00001);
    assert.ok(Math.abs(v.z+1)<.0001);
    assert.ok(v.copy(on).addScaledVector(n,-.27).applyMatrix4(rig.vp).z< -1);
    assert.ok(v.copy(on).addScaledVector(n,.27).applyMatrix4(rig.vp).z> -1);
  }
  assert.ok(!rig.project(eye,p,n.negate()));
}
rig.size(640,360);
const target=rig.target;
let freed=0;
target.addEventListener('dispose',()=>freed++);
rig.size(640,360);
assert.equal(freed,0);assert.equal(target,rig.target);
rig.size(384,216);
assert.equal(freed,1);assert.notEqual(target,rig.target);
rig.size(0,0);assert.equal(rig.target,null);
console.log('PASS 350 reflected points on rolling planes, clipping, reversal and buffer reuse');
