import assert from 'node:assert/strict';
import { THREE as T, V3 } from '../src/core.js';
import { drawRigShadow, orientReflection, primeRigShadow } from '../src/rig-shadow.js';

const scene=new T.Scene(),cam=new T.PerspectiveCamera(50,1.77,.01,10),sun=new T.DirectionalLight();
const view={scene,cam,sun},eye=new T.PerspectiveCamera(72,1.77,.04,210);
scene.add(cam,sun);
const gun=new T.Mesh(new T.BoxGeometry(.05,.13,.54),new T.MeshStandardMaterial());
gun.position.set(.05,-.14,-.47);cam.add(gun);
const glove=gun.clone();glove.geometry=gun.geometry.clone();
glove.geometry.morphAttributes.position=[glove.geometry.attributes.position.clone()];
glove.updateMorphTargets();glove.morphTargetInfluences[0]=.63;
glove.position.x=-.072;cam.add(glove);
const glass=gun.clone();glass.material=new T.MeshStandardMaterial({transparent:true});cam.add(glass);
const sticker=gun.clone();sticker.material=new T.MeshStandardMaterial({alphaTest:.35});cam.add(sticker);
const parked=gun.clone();parked.visible=false;cam.add(parked);
const cameraFrame=new T.Matrix4(),mat=new T.Matrix4(),p=V3(.1,.71,-.44).normalize();
for(let i=0;i<100;i++){
  eye.rotation.set(Math.sin(i)*1.42,i*.063,Math.cos(i)*.21,'YXZ');
  cam.rotation.set(Math.sin(i*.75)*.05,-.04,.043,'XYZ');
  orientReflection(view,eye);
  // WebGLMaterials r170 sampling path, after the reflected direction has
  // been converted from eye space to the rig's scene coordinates.
  const rot=scene.environmentRotation;
  cameraFrame.makeRotationFromEuler(cam.rotation);
  mat.makeRotationFromEuler(new T.Euler(-rot.x,-rot.y,-rot.z,rot.order));
  const physical=p.clone().applyQuaternion(eye.quaternion);
  const sample=p.clone().applyMatrix4(cameraFrame).applyMatrix4(mat);
  assert.ok(sample.distanceTo(physical)<1e-6);
}
let active='hdr',scissor=true,failed=false,draws=0;
const r={
  getRenderTarget:()=>active,setRenderTarget:t=>{active=t;},
  getScissorTest:()=>scissor,setScissorTest:k=>{scissor=k;},clear:()=>{},
  compile(s){assert.equal(s.children.length,2);},
  render(s,c){
    draws++;
    if(failed)throw new Error('draw lost');
    assert.ok(c.isOrthographicCamera);
    assert.equal(s.children.length,2);
    assert.ok(s.children.every(o=>o.material.isMeshDepthMaterial));
    const hand=s.children.find(o=>o.geometry===glove.geometry);
    assert.equal(hand.morphTargetInfluences,glove.morphTargetInfluences);
    assert.deepEqual(hand.matrixWorld.elements,glove.matrixWorld.elements);
  }
};
const binding={rigMatrix:new T.Matrix4()},queue=[];
primeRigShadow(r,view,queue);
assert.equal(queue.length,1);queue[0].submit(r);
const aim=V3();
for(let j=0;j<12;j++){
  sun.position.set(Math.sin(j),.45,Math.cos(j));
  drawRigShadow(r,view,binding);
  assert.equal(active,'hdr');assert.equal(scissor,true);
  assert.equal(binding.rigMap.compareFunction,T.LessEqualCompare);
  assert.equal(binding.rigPitch,1/binding.rigMap.image.width);
  aim.copy(gun.position).applyMatrix4(binding.rigMatrix);
  assert.ok(aim.toArray().every(v=>v>.1&&v<.93));
}
gun.visible=glove.visible=false;drawRigShadow(r,view,binding);
assert.equal(draws,13);
gun.visible=true;failed=true;
assert.throws(()=>drawRigShadow(r,view,binding),/draw lost/);
assert.equal(active,'hdr');assert.equal(scissor,true);
assert.equal(gun.parent,cam);assert.equal(glove.parent,cam);
console.log('PASS 100 camera orientations, 12 lights, moving grip, exclusions, staging and target recovery');
