// The mine's collapsed portal is visible from both standing and crouching.
// Check impacts against the final batched triangles, independently of the
// broad walking colliders. Run with node tools/test_mine_face.mjs.
import assert from 'node:assert/strict';
import { G,THREE as T } from '../src/core.js';
import { addBox,raycast,moveChar } from '../src/physics.js';
import { Builder } from '../src/geom.js';
import { brokenGallery } from '../src/mine-rubble.js';
const b=new Builder(),cols=[];
G.lvl=1;G.boxes=[];G.humans=[];G.groundFn=()=>0;
G.mineFall=brokenGallery(b,cols);
const group=new T.Group(),material=new T.MeshBasicMaterial();
b.build({default:material},group);
const ray=new T.Raycaster(),n=new T.Vector3();
for(const c of cols)addBox(...c);
addBox(-4,0,2,4,4.5,3,'rock');
let checked=0;
for(const x of [-2.84,-1.58,-.26,1.18,2.74]) {
  const walker={r:.32,h:1.75,grounded:true,pos:new T.Vector3(x,0,-3),vel:new T.Vector3()};
  for(let i=0;i<90;i++){walker.vel.z=4;moveChar(walker,1/60);}
  const toe=cols.find(c=>c[0]<x&&c[3]>x)[2];
  assert.ok(Math.abs(walker.pos.z+.32-toe)<.002);
  // Even oblique hits and marks on the snapped timber need the true normal.
  for (const y of [.62,.95,1.27,1.61,2,2.46,3.1])for (const d of [-.33,0,.33]){
    const eye=new T.Vector3(x,y,-3.81);
    n.set(d,0,1).normalize(); ray.set(eye,n);
    const model=ray.intersectObject(group)[0];
    if (!model || model.distance>=5.81/n.z || Math.abs(model.point.x)>3.45)continue;
    const h=raycast(eye,n,20);
    assert.ok(h && h.point.distanceTo(model.point)<.0001,[x,y,d,model.distance,h?.t].join(' '));
    assert.ok(h.normal.dot(model.face.normal)>.995);
    checked++;
  }
}
assert.ok(checked>=78,checked);
G.lvl=2;G.boxes.length=0;
assert.equal(raycast(new T.Vector3(0,1,-2),new T.Vector3(0,0,1),20),null);
console.log('PASS five walk approaches and',checked,'slate / timber / wire impact positions and normals');
