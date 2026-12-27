import assert from 'node:assert/strict';
import { THREE as T } from '../src/core.js';
import { vaporPair } from '../src/wing-fx.js';

// A long straight inlet wraps the ring at least once before a hard turn.
function run(hz){
  const parent=new T.Group(),jet=new T.Group();
  const wake=vaporPair({own:x=>x},parent,true),mesh=parent.children[0];
  const {position:p,wakeAxis:a}=mesh.geometry.attributes;
  const n=p.count/4,point=(side,i)=>new T.Vector3().fromBufferAttribute(p,2*(i+n*side));
  const radius=26,speed=radius*Math.PI/2;
  for(let frame=0;frame<=5*hz;frame++){
    const t=frame/hz,angle=Math.max(0,t-4)*Math.PI/2;
    jet.position.set(radius*(1-Math.cos(angle)),5,t<4?speed*(4-t):-radius*Math.sin(angle));
    jet.rotation.y=-angle;
    wake(jet,t,.4,60);
  }
  assert.equal(parent.children.length,1);
  assert.equal(mesh.visible,true);assert.equal(mesh.material.opacity,.4);
  for(const side of [0,1]){
    const head=point(side,0),tail=point(side,n-1);
    assert.ok(head.distanceTo(jet.localToWorld(new T.Vector3(side?6.95:-6.95,.127,4.043)))<1e-4);
    assert.ok(tail.z>6&&Math.abs(tail.x-(side?6.95:-6.95))<2,'old wake is still on the original heading');
    assert.ok(tail.y<head.y-1,'wake descends with age');
    for(let i=1;i<n;i++){
      const distance=point(side,i).distanceTo(point(side,i-1));
      assert.ok(distance>.97&&distance<1.22,'continuous knots '+distance);
      assert.ok(Math.abs(new T.Vector3().fromBufferAttribute(a,2*(i+n*side)).length()-1)<.00001);
    }
  }
  const path=p.array.slice();
  wake(jet,5,.4,60);assert.deepEqual(p.array,path);
  wake(jet,5,0,60);assert.equal(mesh.visible,false);
  jet.position.z+=400;wake(jet,.1,.4,60);
  assert.equal(mesh.material.opacity,0);
  assert.deepEqual(point(1,0),point(1,n-1));
  jet.position.z-=12;wake(jet,.28,.4,60);
  assert.ok(mesh.material.opacity>.39);
  wake(jet,.08,.4,60);assert.equal(mesh.material.opacity,0);
  return path;
}
const low=run(30),high=run(120);
const error=Math.max(...high.map((v,i)=>Math.abs(v-low[i])));
assert.ok(error<.1,'sampling error: '+error);
console.log('PASS wing vortices, reset, paused tick, wrapped turn, max 30 / 120 Hz deviation',error.toFixed(4),'m');
