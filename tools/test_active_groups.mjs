import assert from 'node:assert/strict';
import * as T from 'three';
import { WorldScene, LoadoutGroup } from '../src/active-groups.js';

// Compare visible world matrices on the first frame after each switch. A
// custom child can change visibility in its update, as the train batch does.
const scene=new WorldScene(),camera=new T.PerspectiveCamera(),rack=new LoadoutGroup();
scene.add(camera);camera.add(rack);
const parked=new T.Group(),equipment=new T.Group(),target=new T.Object3D();
scene.add(parked,target);rack.add(equipment);
target.visible=false;
const leaf=new T.Object3D(),socket=new T.Object3D();
parked.add(leaf);equipment.add(socket);
const probe=new T.Group();
probe.visible=false;
let ticks=0;
probe.updateMatrixWorld=function(force){
  ++ticks;
  T.Group.prototype.updateMatrixWorld.call(this,force);
};
scene.add(probe);
const physical=new T.Mesh();
physical.matrixAutoUpdate=false;
physical.matrix.makeTranslation(0,3,0);
equipment.add(physical);
const originalWorld=scene.updateMatrixWorld,originalRack=rack.updateMatrixWorld;
const stock=T.Object3D.prototype.updateMatrixWorld;
const snapshot=()=>{
  const matrices=[];
  scene.traverseVisible(o=>matrices.push([o.id,...o.matrixWorld.elements]));
  matrices.push([...target.matrixWorld.elements],[...camera.matrixWorldInverse.elements]);
  return matrices;
};
for(let i=0;i<144;i++){
  scene.position.x=i*.02;camera.rotation.y=i*.007;
  rack.rotation.z=-i*.01;
  parked.visible=i%4===1;equipment.visible=i%3===2;
  parked.rotation.z=i*.013;equipment.scale.setScalar(.75+i*.01);
  leaf.position.y=i*.046;socket.position.z=-i*.05;target.position.x=i*.13;
  const a=leaf.matrixWorld.clone(),b=socket.matrixWorld.clone();
  const before=ticks;
  scene.updateMatrixWorld();
  assert.equal(ticks,before+1);
  if(!parked.visible)assert.ok(a.equals(leaf.matrixWorld));
  if(!equipment.visible)assert.ok(b.equals(socket.matrixWorld));
  const displayed=snapshot();
  scene.updateMatrixWorld=stock;rack.updateMatrixWorld=stock;
  scene.updateMatrixWorld();
  assert.deepEqual(displayed,snapshot());
  scene.updateMatrixWorld=originalWorld;rack.updateMatrixWorld=originalRack;
}
parked.visible=false;
leaf.position.y+=3;
const old=leaf.matrixWorld.clone();
scene.updateMatrixWorld(true);
assert.ok(!old.equals(leaf.matrixWorld));
scene.matrixAutoUpdate=false;
scene.matrix.makeTranslation(11,12,13);
scene.updateMatrixWorld(true);
assert.equal(scene.matrixWorld.elements[12],11);
console.log('144 chapter and weapon swaps, hidden light target, custom updates and manual transforms OK');
